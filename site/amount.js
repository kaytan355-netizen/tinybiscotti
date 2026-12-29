// How much of a video has effects on screen. Someone picks a few, half or lots, and this adds or takes away effects until it's about right. Every one follows the voice.
import { followVoice, saidIn, thoughts } from "./voice.js"; import { startEffect } from "./effects.js"; import { sellingWords } from "./phrases.js"; import { findSaid } from "./motion.js";
export const AMOUNTS = { few: ["A few", 0.2], half: ["About half", 0.45], lots: ["Lots", 0.7] };
export const amountOf = (p) => (AMOUNTS[p?.amount] ? p.amount : "half");
const shown = (s) => (s.layers || []).filter((l) => l.role !== "caption" && !l.cues), span = (l, s) => [l.delay || 0, Math.min(s.dur, l.until ?? s.dur)], PICTURES = { orbit: 3, wall: 3, folder: 2, popups: 2, slidepics: 2 }, OPENERS = ["popups", "floaties", "slidepics", "arc", "outline"];
const covered = (s) => { let n = 0, z = 0; for (const [a, b] of shown(s).map((l) => span(l, s)).sort((x, y) => x[0] - y[0])) { if (b > z) n += b - Math.max(a, z); z = Math.max(z, b); } return n; };
const body = (scenes) => scenes.filter((s) => !s.end && !s.hook);
/** The part of the video, from 0 to 1, that has an effect on screen. The hook and the end card don't count. */
export const shareOf = (scenes) => { const b = body(scenes), all = b.reduce((n, s) => n + s.dur, 0); return all ? b.reduce((n, s) => n + covered(s), 0) / all : 0; };
/** Which effects suit which kind of selling words, and which each editing style likes best. */
const FOR = { price: ["fill", "slide", "mix"], size: ["fill", "mix", "crayon"], distance: ["mix", "fill", "spark"], tenure: ["slide", "crayon", "title", "mix"], place: ["title", "pin", "mix"], scarce: ["blink", "spark", "crayon", "mix"], height: ["crayon", "title", "stack"], ensuite: ["typed", "crayon", "stack"], "light and view": ["wave", "spark", "stack", "crayon"], rooms: ["typed", "fill", "stack"], outdoors: ["wave", "typed", "stack", "spark"], land: ["crayon", "mix", "title"], condition: ["slide", "stack", "typed", "spark"], "softer plus": ["typed", "spark", "mix"], talk: ["mix", "stack", "typed"] };
const LIKES = { "show-v1": ["crayon", "spark", "glass", "orbit", "folder", "ticks"], "presenter-v1": ["title", "fill", "mix", "pin", "wall"], "rooms-v1": ["typed", "stack", "glass"], "clean-explainer-v1": ["typed", "mix"], "quick-tour-v1": ["slide", "mix", "title", "fill"], "storyteller-v1": ["spark", "stack"] };
const NUMBER = /^(?:just |only |over |under |about |almost |nearly |from |up to )?(?:s?\$ ?)?\d|^(?:two|three|four|five|six|seven|eight|nine|ten)\b/i;
function choices(scenes, lines) {
  const out = []; body(scenes).forEach((s) => { const cues = saidIn(s, lines), from = s.start || 0; if (!cues.length) return;
    for (const th of thoughts(cues)) { const hits = sellingWords(th).map((h) => ({ ...h, hit: findSaid(th.slice(h.cue, h.last + 1), h.text) })).filter((h) => h.hit && h.hit.at >= from - 0.05 && h.hit.at < from + s.dur - 0.6);
      for (const h of hits) out.push({ s, t: h.hit.at - from + 0.05, kind: h.kind, level: h.level, text: h.text, many: hits.length }); if (!hits.length) for (const c of th) if (c[0] >= from - 0.05 && c[0] < from + s.dur - 0.9 && c[2].split(/\s+/).length > 2) out.push({ s, t: c[0] - from + 0.05, kind: "talk", level: 0, text: c[2], many: 0 }); } }); return out;
}
/** Brings a video to the amount someone asked for. Safe to run again with another amount: what it added goes, and what it took away comes back. Returns the share it reached. */
export function dressUp(scenes, amount, { lines = [], style = "", photos = [], uid }) {
  const want = AMOUNTS[amount]?.[1] ?? 0.45, all = body(scenes), total = all.reduce((n, s) => n + s.dur, 0); if (!total) return 0;
  for (const s of all) { s.layers = [...s.layers.filter((l) => l.by !== "amount"), ...(s.spare || [])]; delete s.spare; for (const l of s.layers) if (l.cues && l.skipped) { l.skip = l.skipped.length ? l.skipped : undefined; delete l.skipped; if (!l.skip) delete l.skip; } }
  const worth = (l) => (sellingWords([[0, 1, String(l.text || "").replace(/[*~\n]/g, " ")]]).sort((a, b) => b.level - a.level)[0]?.level || 0) + (["point", "title", "pin"].includes(l.role) ? 2 : 0) + (/^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u.test(l.text || "") ? 2 : 0); // a pointed-at feature or a place name is worth keeping
  while (amount !== "lots" && shareOf(scenes) > want + 0.1) { const list = all.flatMap((s) => shown(s).filter((l) => l.by !== "hand" && l.auto !== false).map((l) => ({ s, l, v: worth(l) }))).sort((a, b) => a.v - b.v || span(b.l, b.s)[1] - span(b.l, b.s)[0] - (span(a.l, a.s)[1] - span(a.l, a.s)[0])); if (list.length < 2) break; const { s, l } = list[0]; s.layers = s.layers.filter((x) => x !== l); (s.spare ??= []).push(l); }
  const at = new Map(); let n = 0; for (const s of scenes) { at.set(s, n); n += s.dur; } const used = [], pool = choices(scenes, lines), likes = LIKES[style] || [], when = (c) => at.get(c.s) + c.t; let photoTurn = 0;
  for (const s of all) for (const l of shown(s)) used.push({ t: at.get(s) + (l.delay || 0), role: l.role });
  while (pool.length && shareOf(scenes) < want - 0.02) { // the best words first, spread out so effects don't bunch up
    const gap = (c) => used.reduce((d, u) => Math.min(d, Math.abs(u.t - when(c))), 8); pool.sort((a, b) => b.level + gap(b) * 0.45 - (a.level + gap(a) * 0.45)); const c = pool.shift(), s = c.s;
    const last = used.filter((u) => u.t <= when(c)).sort((a, b) => b.t - a.t)[0]?.role, next = used.filter((u) => u.t > when(c)).sort((a, b) => a.t - b.t)[0]?.role, times = (r) => used.filter((u) => u.role === r).length;
    let roles = [...(c.many > 1 ? ["glass"] : []), ...(FOR[c.kind] || FOR.talk)]; if (c.kind === "talk" || c.level < 2) for (const r of ["orbit", "popups", "folder", "slidepics", "wall"]) if (photos.length >= PICTURES[r]) roles.push(r);
    if (when(c) < 5 && !used.some((u) => OPENERS.includes(u.role))) { const open = OPENERS.filter((r) => !PICTURES[r] || photos.length >= PICTURES[r]), k = Math.max(0, Object.keys(LIKES).indexOf(style)) % open.length; roles = [open[k]]; } // the first seconds get something that stops the scroll
    const beside = (t, role) => { const by = [...used].sort((x, y) => x.t - y.t), k = by.findIndex((u) => u.t > t), j = k < 0 ? by.length : k; return by[j - 1]?.role === role || by[j]?.role === role; };
    roles = roles.filter((r) => (r !== "fill" || NUMBER.test(c.text)) && r !== last && r !== next && !(PICTURES[r] && (times(r) || photoTurn > 2)) && !(OPENERS.includes(r) && times(r)) && !(r === "glass" && times(r) > 1)); if (!roles.length) continue;
    const role = roles.sort((a, b) => times(a) - times(b) - (likes.includes(a) ? 1.5 : 0) + (likes.includes(b) ? 1.5 : 0))[0], l = { ...startEffect(role), id: uid(), by: "amount" }; if (PICTURES[role]) { const k = (photoTurn * 3) % photos.length; l.pics = [...photos.slice(k), ...photos.slice(0, k)].slice(0, role === "folder" || role === "slidepics" ? 3 : role === "popups" ? 4 : 6); photoTurn++; } else if (l.pics) l.pics = [];
    followVoice(l, s, c.t, { lines, words: !PICTURES[role] && role !== "floaties" }); if (l.role === "typed") Object.assign(l, { arrow: false, x: used.length % 2 ? 0.3 : 0.7 }); const [a, b] = span(l, s); if (b - a < 0.9 || beside(at.get(s) + a, role) || shown(s).some((o) => { const [x, y] = span(o, s); return a < y + 0.15 && b > x - 0.15; })) continue;
    s.layers.push(l); used.push({ t: at.get(s) + a, role: l.role }); const cap = s.layers.find((x) => x.cues && x.look); if (cap && ["crayon", "title", "fill", "spark", "slide", "wave", "blink", "arc", "outline"].includes(l.role)) { const hit = findSaid(saidIn(s, lines), l.say, (s.start || 0) + a - 0.1); if (hit) { cap.skipped ??= [...(cap.skip || [])]; cap.skip = [...(cap.skip || []), [hit.at, hit.end]]; } }
  }
  return shareOf(scenes);
}
