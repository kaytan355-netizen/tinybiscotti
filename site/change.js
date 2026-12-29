// Changes asked for in plain words. Claude answers with a list of small steps; each one is checked here and applied to a copy,
// so a bad answer can never damage the project. All times are seconds in the video as it was when the change was asked for.
import { inThousands } from "./numbers.js"; import { FORMATS, STYLES, FONTS, ROLE_SIZE } from "./data.js";
import { draw, total, loadFonts } from "./engine.js";
import { loadMedia } from "./player.js";
import { assistant } from "./assist.js";
import { MOVES as PHOTO_MOVES, setMove, photoOf } from "./moves.js";
import { PROPS } from "./props.js";
import { TURNS, roomChanges } from "./transitions.js"; import { momentLayers, starCues, findSaid, SHOWS } from "./motion.js";
import { linesOf, clipsOf, strayNumbers } from "./plan.js";
import { startEffect } from "./effects.js"; import { SOUNDS } from "./sounds.js"; import { AMOUNTS } from "./amount.js";
const WORDY = ["mix", "crayon", "spark", "slide", "wave", "blink", "typed", "title", "arc", "outline", "stack"], PICTURED = ["popups", "slidepics", "orbit", "wall", "folder"];
export const ELEVATE = "Elevate this finished video. Keep its message, its sound and its order. Give it a stronger first 3 seconds, a few well-timed titles and moves where they help, and cut only what is clearly dead time.";
const r2 = (n) => +n.toFixed(2), num = (v, a, b, d) => (v !== null && v !== "" && Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), str = (v, n) => String(v ?? "").replace(/[^\S\n]+/g, " ").trim().slice(0, n), hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : null);
const PLACE = { top: 0.22, middle: 0.45, bottom: 0.68 }, SIZE = { small: 0.72, normal: 1, large: 1.3 }, MOVES = Object.keys(TURNS), KINDS = { big: "key", small: "small", mix: "mix", search: "search", pin: "pin", count: "key" };
const secs = (n) => `${(+n).toFixed(1)}s`;

/** Cuts a scene in two at `t` seconds in. Words, zooms and b-roll carry on where they were. */
export function cutScene(s, t, uid) {
  const a = { ...s, dur: r2(t) }, b = { ...JSON.parse(JSON.stringify(s)), id: uid(), dur: r2(s.dur - t), enter: "cut" }; delete b.hook; if (s.media?.kind === "video") b.start = r2((s.start || 0) + t); if (b.cover?.media.kind === "video") b.cover.start = r2((s.cover.start || 0) + t);
  a.layers = s.layers.filter((l) => (l.delay || 0) < t).map((l) => { const n = { ...l }; if (n.until >= t) delete n.until; return n; });
  b.layers = b.layers.filter((l) => !l.until || l.until > t).map((l) => { const d = l.delay || 0; if (d >= t) l.delay = r2(d - t); else { delete l.delay; if (l.anim !== "words") l.anim = "none"; } if (l.until) l.until = r2(l.until - t); l.id = uid(); return l; });
  if (s.zooms) { a.zooms = s.zooms.filter((z) => z.at < t).map((z) => ({ ...z, dur: r2(Math.min(z.dur, t - z.at)) })); b.zooms = s.zooms.filter((z) => z.at + z.dur > t).map((z) => ({ ...z, at: r2(Math.max(0, z.at - t)), dur: r2(z.at + z.dur - Math.max(t, z.at)) })); }
  return [a, b];
}
const spans = (p) => { let at = 0; return p.scenes.map((s) => { const x = { s, a: at, z: at + s.dur }; at = x.z; return x; }); };
/** Where each spoken line falls in the finished video. */
export function spokenAt(p) {
  const lines = linesOf(p); return spans(p).flatMap(({ s, a, z }) => (s.media?.kind !== "video" || s.volume === 0 ? [] : lines.filter((l) => l.media === s.media.id && l.e > (s.start || 0) && l.s < (s.start || 0) + s.dur).map((l) => ({ a: Math.max(a, a + l.s - (s.start || 0)), z: Math.min(z, a + l.e - (s.start || 0)), text: l.text }))));
}
export const itemsOf = (p) => { let n = 0; return spans(p).flatMap(({ s, a }, i) => s.layers.map((l) => ({ id: "T" + ++n, l, s, a, i }))); };
/** The project written out so Claude can refer to its parts. */
export function outline(p) {
  const items = itemsOf(p); return spans(p).map(({ s, a, z }, i) => `Scene ${i + 1}, ${secs(a)}-${secs(z)}: ${s.media ? `${s.media.kind} "${str(s.media.name, 60)}"${s.media.kind === "video" ? `, sound ${Math.round((s.volume ?? 1) * 100)}%` : ""}` : s.end ? "end card" : "plain background"}, starts with ${s.enter || "cut"}${s.motion && s.motion !== "none" ? `, ${photoOf(s) ? "photo moves: " + s.motion : "slow zoom " + s.motion}` : ""}${s.cover ? ", other footage shown over the voice" : ""}${s.zooms?.length ? `, zooms at ${s.zooms.map((q) => secs(a + q.at)).join(", ")}` : ""}.${items.filter((x) => x.s === s).map(({ id, l }) => `\n  ${id}: ${l.anim === "words" ? "captions" : l.role}${l.pics?.length ? ` with ${l.pics.length} ${l.pics.length === 1 ? "picture" : "pictures"}` : ""} "${str(l.text, 90).replace(/\n/g, " / ")}", ${secs(a + (l.delay || 0))}-${secs(l.until ? a + l.until : z)}`).join("")}`).join("\n");
}
/** Small pictures of the finished video, evenly spread, with everything already on it. */
export async function gatherLook(p, onStep, signal) {
  const sample = await assistant(); if (!sample) throw new Error("tinybiscotti can't be reached from here. Open your studio from its own link.");
  const max = Math.min(10, (await sample.limits().catch(() => null))?.images?.maxCount || 0), len = total(p), n = Math.min(max, Math.max(1, Math.ceil(len / 1.5))), images = [], times = [], { w, h } = FORMATS[p.format], k = 640 / Math.max(w, h), els = new Map(); await loadFonts(p).catch(() => {});
  for (let i = 0; i < n; i++) {
    if (signal.aborted) return null; onStep(`Watching your video, ${i + 1} of ${n}`); const t = i ? r2((len * (i + 0.5)) / n) : 0.4, x = spans(p).find((q) => t < q.z) || spans(p).at(-1), src = x.s.cover?.media || x.s.media, at = t - x.a + (x.s.cover ? x.s.cover.start || 0 : x.s.start || 0); let el = null;
    if (src) { el = els.get(src.id) ?? (await loadMedia(src, src.kind === "video" ? at : 0)); els.set(src.id, el); if (el?.play && Math.abs(el.currentTime - at) > 0.05) await new Promise((ok) => { const w = setTimeout(ok, 5000); el.onseeked = () => { clearTimeout(w); ok(); }; el.currentTime = at; }); }
    const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.scale(k, k); draw(g, p, x.s, Math.max(0.01, t - x.a), el); const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8)); if (b) { images.push(b); times.push(t); }
  }
  for (const el of els.values()) if (el?.play) { el.removeAttribute("src"); el.load(); }
  return { images, times, facts: p.facts || "", lines: spokenAt(p), outline: outline(p), length: len, clips: clipsOf(p), pictures: clipsOf(p) };
}

/** Applies Claude's steps to a copy. Returns { project, done, problems }. */
export function applyChanges(raw, p, { uid, ask = "", brand = null, endCard = null }) {
  const q = JSON.parse(JSON.stringify(p)), done = [], problems = [], len = total(p), items = itemsOf(q), said = spokenAt(p), source = [ask, p.facts, linesOf(p).map((l) => l.text).join(" "), ...items.map((x) => x.l.text)].join(" ");
  q.scenes.forEach((s, i) => (s._o = i + 1)); const list = (Array.isArray(raw?.changes) ? raw.changes : []).filter((c) => c && typeof c === "object").slice(0, 40), of = (k) => list.filter((c) => c.do === k);
  const find = (t) => spans(q).find((x) => t >= x.a - 0.001 && t < x.z - 0.001) || spans(q).at(-1), check = (t) => { const odd = strayNumbers(t, source); if (odd.length) problems.push(`Check "${odd.join(", ")}". It isn't in your video, your facts or your request.`); };
  const known = new Set(["text", "edit", "fix", "zoom", "move", "cut", "scene", "look", "words", "moment", "music", "endcard", "order", "amount", "clear", "sounds", "captions", "cover", "shot"]); for (const c of list) if (!known.has(c.do)) problems.push("One step wasn't something the studio can do, so it was skipped.");
  for (const c of of("look")) {
    const s = STYLES.find((x) => x.id === c.style); if (s) q.style = { ...s }; else if (c.style === "brand" && brand?.style) q.style = JSON.parse(JSON.stringify(brand.style)); if (FONTS.includes(c.font)) q.style.head = c.font; if (hex(c.color)) q.style.text = c.color; if (hex(c.accent)) q.style.accent = c.accent; done.push("Changed the look");
  }
  for (const c of of("edit")) {
    const x = items.find((y) => y.id === c.item); if (!x) { problems.push("One step was about words that aren't there, so it was skipped."); continue; } const { l, s } = x, cap = l.anim === "words", name = cap ? "the captions" : `"${str(l.text.replace(/\*/g, ""), 30)}"`;
    if (c.remove === true) { s.layers = s.layers.filter((y) => y !== l); done.push(`Took off ${name}`); continue; } const was = JSON.stringify(l);
    if (typeof c.text === "string" && c.text.trim() && !cap) { l.text = str(c.text, 120); check(l.text); } if (SIZE[c.size]) l.size = Math.round(Math.min(340, (l.size || ROLE_SIZE[l.role] || 84) * (c.size === "normal" ? 1 : SIZE[c.size]))); if (hex(c.color)) l.color = c.color;
    if (FONTS.includes(c.font)) l.font = c.font; if (c.sound === "none" || SOUNDS[c.sound]) l.sfx = c.sound;
    if (c.as && c.as !== l.role && !cap) { const kind = [WORDY, PICTURED].find((k) => k.includes(c.as)); if (kind === PICTURED ? l.pics?.length : kind && l.text?.trim()) { const { id, text, delay, until, by, auto, say, pics, color, sfx } = l, n = { ...startEffect(c.as), id, delay, until, by, auto, say, sfx }; if (kind === PICTURED) n.pics = pics; else Object.assign(n, { text: text.replace(/[*~]/g, ""), color }); for (const k of Object.keys(l)) delete l[k]; for (const [k, v] of Object.entries(n)) if (v !== undefined) l[k] = v; if (!s.media) { delete l.behind; delete l.clear; } } else problems.push(`${name} couldn't be turned into that effect.`); }
    if (Array.isArray(c.clips) && l.pics) { const all = clipsOf(p), pics = c.clips.map((id) => all.find((q) => q.id === id)?.media).filter((m) => m?.kind === "image"); if (pics.length) { l.pics = pics; l.myPics = true; } }
    if (PLACE[c.place]) { l.y = PLACE[c.place]; delete l.stack; delete s.flow; } if (cap && typeof c.light === "boolean") l.hot = c.light; if (typeof c.behind === "boolean" && s.media) l.behind = c.behind;
    if (c.at !== undefined || c.seconds !== undefined) { const d = r2(num(c.at, x.a, x.a + s.dur - 0.5, x.a + (l.delay || 0)) - x.a), u = num(c.seconds, 0.5, 60, null); l.delay = d; if (u) { l.until = r2(d + u); if (l.until >= s.dur) delete l.until; } }
    if (JSON.stringify(l) !== was) done.push(`Changed ${name}`);
  }
  for (const c of of("fix")) { // a misheard word in the captions
    const from = str(c.from, 60), to = str(c.to, 60); if (!from || !to) continue; const re = new RegExp(`(?<![\\p{L}\\p{N}])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu"); let hit = 0;
    const swap = (t) => t.replace(re, () => (hit++, to)); for (const s of q.scenes) for (const l of s.layers) if (l.anim === "words") { if (l.cues) l.cues = l.cues.map(([a, b, t, ...w]) => [a, b, swap(t), ...w]); l.text = l.cues ? l.cues.map((k) => k[2]).join("\n") : swap(l.text); } if (hit) { for (const l of q.script?.lines || []) l.text = l.text.replace(re, () => to); check(to); done.push(`Captions: "${from}" is now "${to}"`); } else problems.push(`"${from}" isn't in your captions.`);
  }
  for (const c of of("captions")) { // all the captions at once
    if (["studio", "video"].includes(c.whose)) { q.ownCaps = c.whose === "studio" ? "studio" : undefined; done.push(c.whose === "studio" ? "The video's own captions are covered" : "The video's own captions are back"); } const all = q.scenes.flatMap((s) => s.layers.filter((l) => l.anim === "words").map((l) => ({ s, l }))); if (!all.length) { if (!c.whose) problems.push("There are no captions to change yet. Use Read what I say first."); continue; }
    if (c.remove === true) { for (const s of q.scenes) s.layers = s.layers.filter((l) => l.anim !== "words"); done.push("Took off the captions"); continue; } const was = JSON.stringify(all.map((x) => x.l));
    for (const { s, l } of all) { if (SIZE[c.size]) l.size = Math.round((ROLE_SIZE.caption || 84) * SIZE[c.size]); if (PLACE[c.place]) { l.y = PLACE[c.place]; delete l.stack; delete s.flow; } if (hex(c.color)) l.color = c.color; if (FONTS.includes(c.font)) l.font = c.font; if (["duo", "kinetic"].includes(c.look)) l.look = c.look; else if (c.look === "plain") delete l.look; } if (JSON.stringify(all.map((x) => x.l)) !== was) done.push("Changed all the captions");
  }
  const caps = q.scenes.flatMap((s) => s.layers.filter((l) => l.anim === "words").map((l) => ({ s, l })));
  for (const c of of("words")) {
    if (!caps.length) { problems.push("There are no captions to change yet. Use Read what I say first."); continue; } const strong = (Array.isArray(c.strong) ? c.strong : []).filter((x) => typeof x === "string").slice(0, 60);
    for (const { l } of caps) { if (c.moving === false) { delete l.look; delete l.skip; } else { if (l.look !== "kinetic") l.look = "duo"; l.hot = false; } if (strong.length && l.cues) { l.cues = starCues(l.cues, strong); l.text = l.cues.map((k) => k[2]).join("\n"); } } done.push(c.moving === false ? "Captions are plain again" : "Captions now move with your voice");
  }
  for (const c of of("moment")) {
    if (!SHOWS.includes(c.show) || typeof c.say !== "string") continue; const x = caps.find(({ s, l }) => { const h = l.cues && findSaid(l.cues, c.say); return h && h.at >= (s.start || 0) - 0.05 && h.at < (s.start || 0) + s.dur - 0.3; }); if (!x) { problems.push(`"${str(c.say, 40)}" isn't something you say, so nothing was shown for it.`); continue; }
    check([c.text, c.title, c.big, ...[c.lines, c.items].flatMap((v) => (Array.isArray(v) ? v : [])).map((l) => l?.text)].filter((v) => typeof v === "string").join(" ")); const m = momentLayers([c], x.l.cues, { start: x.s.start || 0, dur: x.s.dur, clips: clipsOf(p), uid }); problems.push(...m.problems); if (!m.layers.length) continue; const n = m.layers[0]; for (const o of x.s.layers) if (n.y < 0.3 && o.y < 0.3 && o.anim !== "words" && (o.until ?? x.s.dur) > n.delay && (o.delay || 0) < n.delay) o.until = n.delay; x.s.layers.push(n); if (m.skip.length && x.l.look === "kinetic") (x.l.skip ??= []).push(...m.skip); done.push(`${{ title: "Big title", number: "Picture number", sketch: "Drawing", photo: "Photo across the top", object: "Picture", label: "Typed label", stack: "Stacked lines" }[c.show] || PROPS[c.show][0]} on "${str(c.say, 40)}"`);
  }
  for (const c of of("scene")) {
    const s = q.scenes[c.scene - 1]; if (!s) { problems.push("One step was about a scene that isn't there, so it was skipped."); continue; } const was = JSON.stringify(s);
    if (c.dim !== undefined) s.dim = num(c.dim, 0, 0.7, s.dim); if (c.volume !== undefined && s.media?.kind === "video") s.volume = num(c.volume, 0, 1, s.volume); if (["none", "in", "out"].includes(c.motion) || (PHOTO_MOVES[c.motion] && photoOf(s))) { const was = s.motion; if (photoOf(s)) { if (was !== c.motion) setMove(s, c.motion); } else s.motion = c.motion; if (c.motion === "detail") { s.moveX = num(c.x, 0, 1, s.moveX ?? 0.5); s.moveY = num(c.y, 0, 1, s.moveY ?? 0.5); } } if (["fill", "whole"].includes(c.fit)) s.fit = c.fit;
    for (const k of ["light", "warm"]) if (c[k] !== undefined && s.media) s[k === "light" ? "lightness" : "warmth"] = num(c[k], -1, 1, 0); if (c.remove === true && q.scenes.length > 1) { s._gone = true; done.push(`Removed scene ${c.scene}`); } else if (JSON.stringify(s) !== was) done.push(`Changed scene ${c.scene}`);
  }
  for (const c of of("text")) {
    const text = str(c.text, 90), kind = KINDS[c.kind] ? c.kind : "big"; if (!text) continue; const at = num(c.at, 0, len - 0.5, 0), x = find(at), d = r2(at - x.a), room = x.s.dur - d; if (x.s._gone) continue; const long = num(c.seconds, 1, 30, 3), role = KINDS[kind], n = text.length, size = role === "key" ? (n > 44 ? 84 : n > 26 ? 104 : 132) : ROLE_SIZE[role];
    x.s.layers.push({ id: uid(), role, text: role === "mix" ? text : text.replace(/\*/g, ""), x: 0.5, y: role === "pin" && c.place !== "bottom" ? 0.42 : PLACE[c.place] || PLACE.top, align: "center", anim: kind === "count" && /\d/.test(text) ? "count" : role === "small" ? "rise" : "pop", size: Math.round(size * (SIZE[c.size] || 1)), ...(d > 0.05 ? { delay: d } : {}), ...(long < room - 0.1 ? { until: r2(d + long) } : {}), ...(hex(c.color) ? { color: c.color } : {}), ...(c.behind === true && x.s.media ? { behind: true } : {}) });
    check(text); done.push(`${secs(at)}: added "${text.replace(/\*/g, "")}"`);
  }
  for (const c of of("zoom")) { const at = num(c.at, 0, len - 0.4, null), x = at === null ? null : find(at); if (!x?.s.media) continue; const d = r2(at - x.a); (x.s.zooms ??= []).push({ at: d, dur: r2(Math.min(num(c.seconds, 0.6, 12, 2), x.s.dur - d)), k: c.amount === "strong" ? 1.35 : 1.16, x: num(c.x, 0, 1, 0.5), y: num(c.y, 0, 1, 0.45) }); done.push(`${secs(at)}: ${c.amount === "strong" ? "strong" : "gentle"} zoom`); }
  if (of("clear").length) { for (const s of q.scenes) if (!s.end && !s.hook) { s.layers = s.layers.filter((l) => l.anim === "words"); delete s.spare; for (const l of s.layers) delete l.skip, delete l.skipped; } done.push("Took off every effect"); }
  for (const c of of("amount")) if (AMOUNTS[c.level]) { q.amount = c.level; done.push(`Effects: ${AMOUNTS[c.level][0].toLowerCase()}`); }
  for (const c of of("sounds")) if (c.volume !== undefined) { q.sfx = num(c.volume, 0, 1, q.sfx ?? 0.5); done.push(q.sfx ? `Effect sounds at ${Math.round(q.sfx * 100)}%` : "Effect sounds off"); }
  const split = (t) => { const x = find(t), d = t - x.a; if (d < 0.25) return q.scenes.indexOf(x.s); if (x.z - t < 0.25) return Math.min(q.scenes.length - 1, q.scenes.indexOf(x.s) + 1); const i = q.scenes.indexOf(x.s); q.scenes.splice(i, 1, ...cutScene(x.s, d, uid)); return i + 1; };
  for (const c of of("cover")) { // other footage over the voice, for part of the video
    const a = num(c.at, 0, len - 0.5, null), pic = clipsOf(p).find((x) => x.id === c.clip)?.media; if (a === null || (c.clip && !pic)) { problems.push("One step asked for a clip that isn't in this project."); continue; } const z = Math.min(len, a + num(c.seconds, 0.5, 30, 3));
    if (!pic) { const hit = spans(q).filter((x) => x.s.cover && x.z > a + 0.05 && x.a < z - 0.05); hit.forEach((x) => delete x.s.cover); if (hit.length) done.push(`${secs(a)}: back to the main footage`); continue; }
    const i = split(a), j = z > len - 0.25 ? q.scenes.length : split(z); let from = pic.kind === "video" ? num(c.from, 0, Math.max(0, (pic.length || 60) - 0.5), 0) : 0; for (const s of q.scenes.slice(i, j)) if (!s.end) { s.cover = { media: pic, start: r2(from) }; if (pic.kind === "video") from = from + s.dur >= (pic.length || 60) ? 0 : from + s.dur; } done.push(`${secs(a)}: shows ${str(pic.name, 40)}`);
  }
  const shots = []; for (const c of of("shot")) { // a new silent shot, put in once the cuts are made
    const pic = clipsOf(p).find((x) => x.id === c.clip)?.media, at = num(c.at, 0, len, null); if (!pic || at === null) { problems.push("One step asked for a clip that isn't in this project."); continue; } const from = pic.kind === "video" ? num(c.from, 0, Math.max(0, (pic.length || 60) - 0.5), 0) : 0;
    let t = at; for (const l of said) if (t > l.a + 0.05 && t < l.z - 0.05) t = l.z; const next = t > len - 0.25 ? q.scenes.find((s) => s.end) || null : q.scenes[split(t)]; shots.push([next, { id: uid(), dur: r2(Math.min(num(c.seconds, 0.5, 15, 3), pic.kind === "video" ? (pic.length || 60) - from : 15)), backdrop: "plain", enter: "cut", media: pic, start: r2(from), volume: 0, dim: 0, layers: [] }]); done.push(`${secs(t)}: added ${str(pic.name, 40)}`);
  }
  for (const c of of("move")) if (c.at === "rooms" && MOVES.includes(c.type)) { const all = roomChanges(q.scenes); all.forEach((s) => (s.enter = c.type)); all.length ? done.push(`${TURNS[c.type][0]} at ${all.length} room ${all.length === 1 ? "change" : "changes"}`) : problems.push("No change of room was found, so no transition was added."); }
  for (const c of of("move")) { if (c.at === "rooms") continue; const at = num(c.at, 0, len - 0.3, null); if (at === null || !MOVES.includes(c.type)) continue; q.scenes[split(at)].enter = c.type; done.push(`${secs(at)}: ${TURNS[c.type][0].toLowerCase()}`); }
  const gone = []; for (const c of of("cut")) { // never through the middle of a sentence
    let a = num(c.from, 0, len, null), z = num(c.to, 0, len, null); if (a === null || z === null) continue; const wasA = a, wasZ = z; for (const l of said) { if (a > l.a + 0.05 && a < l.z - 0.05) a = l.z; } for (const l of [...said].reverse()) if (z > l.a + 0.05 && z < l.z - 0.05) z = l.a;
    if (z - a < 0.25) { problems.push(`${secs(wasA)} to ${secs(wasZ)} is in the middle of something you say, so it was kept.`); continue; } gone.push([a, z]);
  }
  gone.sort((a, b) => a[0] - b[0]); const merged = []; for (const g of gone) { const last = merged.at(-1); if (last && g[0] <= last[1]) last[1] = Math.max(last[1], g[1]); else merged.push([...g]); }
  const left = len - merged.reduce((n, [a, z]) => n + z - a, 0) - q.scenes.filter((s) => s._gone).reduce((n, s) => n + s.dur, 0);
  if (merged.length && left < 1) problems.push("Those cuts would leave almost nothing, so none were made.");
  else for (const [a, z] of merged.reverse()) { const i = a < 0.25 ? 0 : split(a), j = z > len - 0.25 ? q.scenes.length : split(z); if (j > i) { q.scenes.splice(i, j - i); done.push(`Cut ${secs(a)} to ${secs(z)}`); } }
  if (q.scenes.some((s) => !s._gone)) q.scenes = q.scenes.filter((s) => !s._gone);
  for (const c of of("scene")) { // a longer, shorter or later piece of the same clip
    const s = q.scenes.find((x) => x._o === c.scene); if (!s || (c.start === undefined && c.seconds === undefined)) continue; const video = s.media?.kind === "video", most = video ? s.media.length || 60 : 30; if (c.start !== undefined && video) s.start = r2(num(c.start, 0, most - 0.5, s.start || 0)); s.dur = r2(num(c.seconds, 0.5, Math.max(0.5, most - (video ? s.start || 0 : 0)), Math.min(s.dur, most - (video ? s.start || 0 : 0)))); for (const l of s.layers) { if (l.until > s.dur) delete l.until; if (l.delay > s.dur - 0.3) l._late = true; } s.layers = s.layers.filter((l) => !l._late); done.push(`Scene ${c.scene} is now ${secs(s.dur)}`);
  }
  for (const [next, s] of shots) { const i = next ? q.scenes.indexOf(next) : -1; q.scenes.splice(i < 0 ? q.scenes.length - (q.scenes.at(-1)?.end ? 1 : 0) : i, 0, s); }
  for (const c of of("order")) { const part = q.scenes.filter((s) => s._o === c.scene), rest = q.scenes.filter((s) => s._o !== c.scene); if (!part.length || !rest.length) continue; const to = c.before == null ? rest.length : rest.findIndex((s) => s._o === c.before); if (to < 0) continue; rest.splice(to, 0, ...part); q.scenes = rest; done.push(`Moved scene ${c.scene}`); }
  for (const c of of("music")) if (q.music && c.volume !== undefined) { q.music.volume = num(c.volume, 0, 1, q.music.volume); done.push("Changed the music volume"); } else problems.push("There is no music track to change. Add one in the Clip tab.");
  if (of("endcard").length) { if (brand?.name && endCard) { q.scenes = [...q.scenes.filter((s) => !s.end), endCard(brand)]; done.push("Added your end card"); } else problems.push("Add your details in My brand to get an end card."); }
  q.scenes.forEach((s) => delete s._o); inThousands(q.scenes); return { project: q, done, problems: [...new Set(problems)] };
}
