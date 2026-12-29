// The "Building" captions: a phrase stacks up line by line as it is said, then clears for the next. Facts are big yellow italics, mood words are a thin italic serif in soft white, the rest stays small and white.
import { starWords, wordTimes, saidBy } from "./motion.js"; import { sellingWords } from "./phrases.js"; import { leap } from "./transitions.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v) => 1 - (1 - clamp(v)) ** 3, over = (v) => { v = clamp(v); return 1 + 2 * (v - 1) ** 3 + (v - 1) ** 2; };
const MOOD = /^(?:beautiful|lovely|gorgeous|elegant|luxur(?:y|ious)|cosy|cozy|calm|quiet|serene|bright|airy|dreamy|secret|amazing|stunning|home)[.,!?]*$/i; // these set a feeling, so they get the thin serif in soft white. They are never coloured: praise isn't a selling point
const ROWS = 4, LONG = 3.6, PAUSE = 0.7, parsed = new WeakMap(), TINY = /^(?:(?:a|an|the|all|and|or|to|of|in|on|it|is|this|that|very|we|you)\s*)+$/i, OPENS = /^(?:And|But|So|We|It|It's|Here|There|For|This|These|Now|Then|Moving)\b/, ends = (w) => /[.!?。！？]["')]*$/.test(w);
/** The rows in one caption line: [{ kind: "fact" | "mood" | "plain", text, at, end, last }]. A stressed phrase always gets a row to itself. */
export function rowsOf(cue) {
  if (parsed.has(cue)) return parsed.get(cue); const at = wordTimes(cue), list = starWords(cue[2]).map((x, i) => ({ ...x, at: at[i] ?? cue[0], end: saidBy(x.w, at[i] ?? cue[0], at[i + 1] ?? cue[1]) })), sells = new Set(sellingWords([cue]).filter((h) => h.level > 1).flatMap((h) => Array.from({ length: h.to - h.from + 1 }, (_, i) => h.from + i))), rows = [];
  list.forEach((x, i) => { const kind = !x.strong ? (MOOD.test(x.w) ? "mood" : "plain") : sells.has(i) || /\d/.test(x.w) || !MOOD.test(x.w) ? "fact" : "mood", r = rows.at(-1); if (r && r.kind === kind) { r.text += " " + x.w; r.end = x.end; } else rows.push({ kind, text: x.w, at: x.at, end: x.end }); });
  for (const [i, r] of rows.entries()) { if (r.kind === "fact" && TINY.test(r.text)) r.kind = "plain"; r.first = !i && OPENS.test(r.text); r.last = ends(r.text); r.text = r.text.replace(/[.,;:]+$/, ""); } parsed.set(cue, rows); return rows;
}
/** Rows put into phrases. Each phrase only depends on what came before it, so a line never moves once it is on screen. */
export function phrasesOf(rows) {
  const out = []; for (const r of rows) { const p = out.at(-1), was = p?.at(-1); if (!p || was.last || r.first || r.fresh || r.at - was.end > PAUSE || p.length >= ROWS || r.at - p[0].at > LONG) out.push([r]); else p.push(r); } return out;
}
/** A scene's rows on the clock of the video being drawn, starting with what the scenes just before it were still saying. */
function around(p, scene, l, own) {
  const rows = own.flatMap((c) => rowsOf(c)).filter((r) => !(l.skip || []).some(([a, b]) => r.at >= a - 0.05 && r.at < b)).map((r) => ({ ...r, at: r.at - (scene.start || 0), end: r.end - (scene.start || 0) })), i = (p.scenes || []).indexOf(scene); let back = 0;
  for (let k = i - 1; k >= 0 && back < LONG + 2; k--) { const s = p.scenes[k], c = s.layers.find((x) => x.look === "build" && x.cues && x.clip === s.media?.id); if (!c || s.end || s.hook || (p.scenes[k + 1].enter || "cut") !== "cut" || p.scenes[k + 1].media?.id !== s.media?.id || leap(s, p.scenes[k + 1]) > 1) break; back += s.dur; rows.unshift(...c.cues.filter((q) => q[1] > (s.start || 0) + 0.05 && q[0] < (s.start || 0) + s.dur - 0.02).flatMap((q) => rowsOf(q)).filter((r) => !(c.skip || []).some(([a, b]) => r.at >= a - 0.05 && r.at < b)).map((r) => ({ ...r, at: r.at - (s.start || 0) - back, end: r.end - (s.start || 0) - back })).filter((r) => r.at < -0.02)); }
  return rows.filter((r, n) => r.at < scene.dur + 0.02 && !rows.some((o, m) => m < n && o.text === r.text && Math.abs(o.at - r.at) < 0.12)); // a line cut in two is still one line
}
const LOOK = { fact: ["italic 700", "Inter", 168, 1.02, -0.045], mood: ["italic 400", "Instrument Serif", 142, 0.98, -0.01], plain: ["600", "Inter", 82, 1.26, -0.02] };
const COMES = ["drop", "rise", "left", "grow"];
export function drawBuild({ ctx, W, H, st, l, t, p, scene, cues, still }) {
  const all = phrasesOf(around(p, scene, l, cues)); if (!all.length) return; let k = all.findLastIndex((x) => x[0].at <= t + 0.08); if (k < 0) { if (!still) return; k = 0; }
  const rows = all[k], next = all[k + 1]?.[0].at ?? Infinity, gone = Math.min(next, rows.at(-1).end + 0.55), out = still ? 1 : clamp((gone - t) / 0.14); if (out <= 0) return;
  const size = (l.size || 124) / 124, wide = W * 0.84, fits = rows.map((r) => { const [w, f, px, lh, sp] = LOOK[r.kind], s = px * size; ctx.font = `${w} ${s}px "${l.font && r.kind !== "mood" ? l.font : f}", "Noto Sans SC", sans-serif`; ctx.letterSpacing = `${(sp * s).toFixed(1)}px`; const m = ctx.measureText(r.text).width, z = Math.min(1, wide / m); return { css: ctx.font.replace(/[\d.]+px/, `${(s * z).toFixed(1)}px`), sp: sp * s * z, w: m * z, h: s * z * lh, s: s * z }; });
  const room = ROWS_H * size, tall = fits.reduce((n, f) => n + f.h, 0), top = l.y * H - Math.max(room, tall) / 2; let y = top, seen = 0; const come = COMES[Math.abs(Math.round((all[k][0].at + (scene.start || 0)) * 7)) % COMES.length], most = Math.max(...fits.map((f) => f.w)); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  rows.forEach((r, i) => { const f = fits[i], mid = y + f.h / 2; y += f.h; const e = still ? 1 : clamp((t - r.at + 0.08) / (r.kind === "plain" ? 0.2 : 0.34)); if (e <= 0) return; seen = y; ctx.save(); ctx.globalAlpha *= Math.min(1, e * 2.2) * out; ctx.translate(l.x * W, mid);
    const go = 1 - ease(e); if (r.kind === "plain") ctx.translate(0, 26 * go); else if (come === "drop") ctx.translate(0, -90 * go); else if (come === "rise") ctx.translate(0, 90 * go); else if (come === "left") ctx.translate(-W * 0.3 * go, 0); else { const z = 0.6 + 0.4 * over(e); ctx.scale(z, z); }
    ctx.font = f.css; ctx.letterSpacing = `${f.sp.toFixed(1)}px`; ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = f.s * 0.2; ctx.shadowOffsetY = f.s * 0.03; ctx.fillStyle = r.kind === "fact" ? st.accent : r.kind === "mood" ? "#fff6e6" : l.color || "#ffffff"; ctx.fillText(r.text, 0, 0); ctx.restore(); });
  ctx.letterSpacing = "0px"; return [l.x * W - most / 2, top, most, Math.max(1, seen - top)];
}
const ROWS_H = 330;
/** The rows on screen at `t` seconds into a scene. For tests. */
export function shownAt(p, i, t) { const s = p.scenes[i], l = s.layers.find((x) => x.look === "build"); return phrasesOf(around(p, s, l, l.cues)).findLast((x) => x[0].at <= t + 0.08)?.filter((r) => r.at <= t + 0.08) || []; }
