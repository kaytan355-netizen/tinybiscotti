// Words and pictures that move with the voice. Everything is placed by finding the exact words that were said, so nothing shows that wasn't.
import { ONE_WEIGHT } from "./data.js"; import { propLayer, picFrom } from "./props.js"; import { sellingWords } from "./phrases.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v) => 1 - (1 - clamp(v)) ** 3, back = (v) => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const tokens = (t) => String(t || "").split(/\s+/).filter(Boolean), plain = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/(\d),(?=\d{3})/g, "$1").replace(/[^\p{L}\p{N}'.]/gu, "").replace(/^[.']+|[.']+$/g, ""), same = (a, b) => a === b || String(NUM[a] ?? a) === String(NUM[b] ?? b);
export const clean = (t, n) => String(t ?? "").replace(/[*~\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), PLACES = { left: [0.25, 0.42], right: [0.75, 0.42], top: [0.5, 0.2], middle: [0.5, 0.55] };
export const unstar = (t) => String(t || "").replace(/\*/g, "");
export const SHOWS = ["title", "number", "sketch", "photo", "object", "label", "stack", "wall", "folder", "map", "orbit", "pick", "crayon", "spark", "points", "ticks", "window", "mono", "glass", "comment", "point", "slide", "wave", "blink", "popups", "slidepics", "floaties", "arc", "outline"], ON_TOP = ["title", "fill", "band", "stack", "wall", "folder", "map", "pick", "crayon", "spark", "points", "ticks", "window", "glass", "comment", "slide", "wave", "blink", "popups", "slidepics", "floaties", "arc", "outline"];

/** When each word of a caption starts. Uses the times from the speech tool, or shares the line out by length if the words were edited. */
export function wordTimes([a, b, text, w]) {
  const list = tokens(text), known = typeof w === "string" ? w.split(" ").map(Number) : []; if (known.length === list.length && known.every(Number.isFinite)) return known;
  const all = list.reduce((n, x) => n + unstar(x).length + 1, 0) || 1; let at = a; return list.map((x) => { const t = at; at += ((b - a) * (unstar(x).length + 1)) / all; return +t.toFixed(2); });
}
/** When a word has really been said. The speech tool often stretches the last word of a sentence across the pause after it, so no word lasts longer than it takes to say. */
export const saidBy = (word, at, end = Infinity) => { const w = unstar(word), n = (w.match(/\d/g) || []).length; return +Math.min(end, at + (n ? 0.4 + n * 0.32 : 0.35 + [...w].length * 0.07)).toFixed(2); };
/** When a caption line has been said, plus a blink. */
export function lineEnd(c) { const w = tokens(c[2]), at = wordTimes(c); return w.length ? Math.max(c[0] + 0.3, saidBy(w.at(-1), at.at(-1), c[1])) + 0.12 : c[1]; }
/** Splits words and says which are between *stars*. */
export function starWords(text) { let on = false; return tokens(text).map((w) => { const was = on, n = (w.match(/\*/g) || []).length; if (n % 2) on = !on; return { w: unstar(w), strong: was || n > 0 }; }).filter((x) => x.w); }
const flat = (cues) => cues.flatMap((c, i) => { const at = wordTimes(c), list = tokens(c[2]); return list.map((w, k) => ({ w, i, k, at: at[k], end: saidBy(w, at[k], at[k + 1] ?? c[1]) })); });
/** Finds words as they were said. Returns { at, end, text } in clip seconds, or null. */
export function findSaid(cues, phrase, after = -1) {
  const want = tokens(unstar(phrase)).map(plain).filter(Boolean), all = flat(cues).filter((x) => plain(x.w)); if (!want.length) return null;
  for (let i = 0; i <= all.length - want.length; i++) if (all[i].at > after && want.every((w, k) => same(plain(all[i + k].w), w))) { const hit = all.slice(i, i + want.length); return { at: hit[0].at, end: hit.at(-1).end, text: hit.map((x) => unstar(x.w)).join(" ").replace(/[,.;:!?]+$/, "") }; } return null;
}
/** Puts *stars* round chosen phrases in the captions, even when one runs over two lines. */
export function starCues(cues, phrases) {
  const all = flat(cues), words = all.filter((x) => plain(x.w)); for (const x of all) x.on = false;
  for (const p of phrases) { const want = tokens(unstar(p)).map(plain).filter(Boolean); if (!want.length || want.length > 6) continue; for (let i = 0; i <= words.length - want.length; i++) if (want.every((w, k) => same(plain(words[i + k].w), w))) for (let k = 0; k < want.length; k++) words[i + k].on = true; }
  return cues.map((c, i) => { const list = all.filter((x) => x.i === i); let out = ""; list.forEach((x, k) => { const w = unstar(x.w); out += (k ? " " : "") + (x.on && !list[k - 1]?.on ? "*" : "") + w + (x.on && !list[k + 1]?.on ? "*" : ""); }); return [c[0], c[1], out, ...c.slice(3)]; });
}
/** Numbers with the word after them, for when nobody chose what to stress. */
export const numbersIn = (cues) => { const all = flat(cues); return all.flatMap((x, i) => (/\d/.test(x.w) ? [[x.w, ...(all[i + 1]?.i === x.i && !/[.,;!?]$/.test(x.w) ? [all[i + 1].w] : []), ...(/^(square|sq)\b/i.test(all[i + 1]?.w || "") && all[i + 2] ? [all[i + 2].w] : [])].join(" ")] : [])); };
export const showNumber = (t) => { const [a, ...r] = tokens(t); return [NUM[plain(a || "")] ?? a, ...r].join(" "); };

/** Turns "when they say this, show that" into layers on one scene. `cues` are the scene's captions; `start` and `dur` its place in the clip. */
export function momentLayers(moments, cues, { start, dur, clips, uid }) {
  const layers = [], skip = [], problems = []; let side = 0;
  for (const m of moments) {
    const hit = findSaid(cues, m.say); if (!hit || hit.at < start - 0.05 || hit.at > start + dur - 0.3) continue; const at = Math.max(0, +(hit.at - start).toFixed(2)), media = picFrom(m.clip, clips), base = { id: uid(), text: "", x: 0.5, align: "center", anim: "rise", delay: at };
    const hold = (least, after = 0.9) => { const u = +Math.max(at + least, hit.end - start + after).toFixed(2); return u < dur - 0.15 ? { until: u } : {}; };
    if (m.show === "title") { layers.push({ ...base, role: "title", text: hit.text, y: 0.2, behind: true, clear: true, ...(m.by === "tour" ? { by: "tour" } : {}), ...hold(1.2, 0.2) }); skip.push([hit.at, hit.end]); }
    if (m.show === "number") { const text = showNumber(hit.text); if (!/\d/.test(text)) { problems.push(`"${m.say}" has no number in it, so it wasn't shown as one.`); continue; } layers.push({ ...base, role: "fill", text, y: 0.22, behind: true, clear: true, pics: media ? [media] : [], ...hold(1.4, 0.3) }); skip.push([hit.at, hit.end]); }
    if (m.show === "sketch") { if (!SKETCH[m.what]) continue; const n = clamp(parseInt(showNumber(hit.text)) || 1, 1, 8); layers.push({ ...base, role: "sketch", what: m.what, many: n, x: n > 1 ? 0.5 : side++ % 2 ? 0.22 : 0.78, y: n > 1 ? 0.8 : 0.56, behind: true, ...hold(2.2) }); }
    if (m.show === "photo" || m.show === "object") { if (!media) { problems.push(`There's no photo to show for "${m.say}". Add one, or leave it out.`); continue; } layers.push(m.show === "photo" && !media.alpha ? { ...base, role: "band", text: "", y: 0.18, pics: [media], ...hold(1.4) } : { ...base, role: "float", pics: [media], ...(m.show === "photo" ? { y: 0.2 } : { x: side++ % 2 ? 0.24 : 0.76, y: 0.56, scale: 1.3, behind: true }), ...hold(1.6) }); }
  }
  for (const m of moments) { // names typed on beside the thing, and lines of mixed lettering
    if (!["label", "stack"].includes(m.show)) continue; const hit = findSaid(cues, m.say); if (!hit || hit.at < start - 0.05 || hit.at > start + dur - 0.3) continue; const at = Math.max(0, +(hit.at - start).toFixed(2)), base = { id: uid(), align: "center", anim: "rise", delay: at };
    if (m.show === "label") { const own = clean(m.text, 40), to = Array.isArray(m.arrow) && m.arrow.length === 2 && m.arrow.every((v) => Number.isFinite(+v)) ? m.arrow.map((v) => clamp(+v, 0.05, 0.95)) : null, spot = to && ["left", "right"].includes(m.place) ? (to[0] < 0.5 ? "left" : "right") : m.place, [x, y] = PLACES[spot] || PLACES[["right", "left"][side++ % 2]], u = Math.max(at + 1.2, hit.end - start + 0.35); layers.push({ ...base, ...(m.by === "tour" ? { by: "tour" } : {}), role: "typed", text: own || hit.text.toLowerCase(), x, y, tone: layers.length + Math.round(hit.at), ...(to ? { arrow: true, tx: to[0], ty: to[1] } : {}), ...(u < dur - 0.15 ? { until: +u.toFixed(2) } : {}) }); if (!own) skip.push([hit.at, hit.end]); }
    if (m.show === "stack") { const text = (Array.isArray(m.lines) ? m.lines : []).map((l) => [clean(l?.text, 34), l?.look]).filter(([t]) => t).slice(0, 4).map(([t, k]) => (k === "big" ? `*${t}*` : k === "script" ? `~${t}~` : t)).join("\n"); if (!text) continue; const n = text.split("\n").length, u = at + n * 0.5 + 1.8; layers.push({ ...base, role: "stack", text, x: 0.5, y: 0.24, behind: true, clear: true, ...(u < dur - 0.15 ? { until: +u.toFixed(2) } : {}) }); if (plain(text.replace(/\s/g, "")).includes(plain(hit.text.replace(/\s/g, "")))) skip.push([hit.at, hit.end]); }
  }
  for (const m of moments) if (SHOWS.indexOf(m.show) > 6) { const r = propLayer(m, { cues, start, dur, clips, uid }); if (r?.problem) problems.push(r.problem); if (r?.layer) { layers.push(r.layer); if (r.skip) skip.push(r.skip); } }
  const top = layers.filter((l) => ON_TOP.includes(l.role) || (l.role === "float" && l.y < 0.3)).sort((a, b) => a.delay - b.delay); top.forEach((l, i) => { const n = top[i + 1]; if (n && (l.until ?? dur) > n.delay) l.until = Math.max(l.delay + 0.3, n.delay); });
  return { layers, skip, problems };
}

/** How much of the top is taken by a photo right now, from 0 to 1, and whether it follows straight on from another. */
export function bandNow(scene, t, still = false) {
  const all = scene.layers.filter((l) => l.role === "band"), touch = (a, b) => Math.abs(a - b) < 0.06; let k = 0; for (const l of all) { const a = l.delay || 0, z = l.until ?? Infinity; if (t < a || t > z) continue; if (still) return 1; const from = all.some((o) => o !== l && touch(o.until ?? -9, a)), to = all.some((o) => o !== l && touch(o.delay || 0, z)); k = Math.max(k, Math.min(from ? 1 : ease((t - a) / 0.35), to ? 1 : ease((z - t) / 0.25))); } return k;
}
/** Draws something several times along a path, which reads as motion blur. */
export function smear(ctx, paint, dx, dy = 0, n = 9) { const a = ctx.globalAlpha; for (let i = 0; i < n; i++) { ctx.save(); ctx.globalAlpha = a / (i + 1); ctx.translate(dx * (i / (n - 1) - 0.5), dy * (i / (n - 1) - 0.5)); paint(); ctx.restore(); } }

// Line drawings, 100 by 100. They show an idea ("park here"), and plainly aren't part of the home.
export const SKETCH = {
  car: ["Car", "M6 66V54q0-6 7-8l13-3 11-15q3-4 9-4h17q6 0 9 4l10 15 8 3q5 2 5 8v12H86", "M31 66h38M6 66h8", "M22.500 57a9 9 0 1 0 .1 0M77.500 57a9 9 0 1 0 .1 0", "M34 42l8-11h9v11zM56 42V31h8l7 11z"],
  dining: ["Table and parasol", "M50 8v78M36 86h28", "M10 32Q50-10 90 32Q80 26 70 32Q60 26 50 32Q40 26 30 32Q20 26 10 32", "M22 58h56M30 58v28M70 58v28", "M10 44v42M10 66h12v20M90 44v42M90 66H78v20"],
  tent: ["Tent", "M50 16L6 84h88z", "M50 16v20M50 36L34 84M50 36l16 48", "M50 16l6-8M50 16l-6-8", "M6 84l-4 6M94 84l4 6"],
  sofa: ["Sofa", "M18 48V34q0-8 8-8h48q8 0 8 8v14", "M8 52q0-7 7-7t7 7v10h56V52q0-7 7-7t7 7v22q0 4-4 4H12q-4 0-4-4z", "M50 26v36M16 78v7M84 78v7"],
  bed: ["Bed", "M8 24v62M8 52h84v34M8 74h84", "M14 52v-8q0-5 5-5h16q5 0 5 5v8", "M44 52q22-14 48 0"],
  desk: ["Desk", "M8 54h84M16 54v34M84 54v34", "M34 22h34v22H34zM51 44v10M42 54h18", "M62 54v18h22"],
  plant: ["Plant", "M34 66h32l-5 24H39z", "M50 66V34M50 50Q28 50 24 26Q48 26 50 50M50 42Q54 16 78 14Q80 40 50 42"],
  bar: ["Bar", "M10 44h80M16 44v44h68V44", "M30 14h18l-9 13zM39 27v13M33 40h12", "M62 40V22q0-4 3-6V9h6v7q3 2 3 6v18z", "M28 56h16v20H28zM56 56h16v20H56z"],
  pool: ["Pool", "M8 52q8-8 16 0t16 0 16 0 16 0 16 0M8 68q8-8 16 0t16 0 16 0 16 0 16 0M8 84q8-8 16 0t16 0 16 0 16 0 16 0", "M36 48V20q0-8 8-8M60 48V20q0-8 8-8M36 26h24M36 38h24"],
  bbq: ["Barbecue", "M16 40h68q-2 26-34 26T16 40zM16 40Q18 18 50 18T84 40", "M36 64L26 90M64 64l10 26M44 18v-6h12v6"],
};
const sizes = new Map(), lengthOf = (d) => { if (!sizes.has(d)) { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); sizes.set(d, [new Path2D(d), p.getTotalLength()]); } return sizes.get(d); };
function sketchOne(ctx, what, x, y, size, k, wobble) { // drawn on, line by line, with a second loose stroke
  const lines = SKETCH[what].slice(1); ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 100, size / 100); ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 16;
  lines.forEach((d, i) => { const e = clamp(k * (lines.length + 1) * 0.75 - i * 0.6); if (!e) return; const [path, len] = lengthOf(d), dash = len / 1; for (let j = 0; j < 2; j++) { ctx.save(); ctx.globalAlpha *= j ? 0.5 : 1; if (j) ctx.translate(0.9 + wobble, -0.7); ctx.lineWidth = j ? 1 : 2.1; ctx.setLineDash([dash, dash + 5]); ctx.lineDashOffset = dash * (1 - ease(e)); ctx.stroke(path); ctx.restore(); } }); ctx.restore();
}
/** Finds room for big words over the presenter's head. With no room, they go lower down at a smaller size. Returns [top, scale]. */
export function clearHead(top, h, head, H, over = 0.1) { if (head == null || top + h <= head + h * over) return [top, 1]; const room = head + h * over - H * 0.075; return room >= h * 0.5 ? [Math.max(H * 0.075, head + h * over - h), Math.min(1, room / h)] : [H * 0.47, 0.6]; }
export const tones = (st) => [st.accent.toLowerCase() === st.text.toLowerCase() ? "#f7e36a" : st.accent, st.accent2 || "#a5f3dc", st.accent3 || "#f3bdec"];
/** Coloured letters with a dark edge below, so they read on any footage. */
export function slab(ctx, t, x, y, s, colour) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = s * 0.25; ctx.fillStyle = "rgba(38,30,30,.92)"; ctx.fillText(t, x + s * 0.045, y + s * 0.05); ctx.shadowColor = "transparent"; ctx.fillText(t, x + s * 0.022, y + s * 0.025); ctx.fillStyle = colour; ctx.fillText(t, x, y); ctx.restore(); }
let sheet = null; export const HEAVY = (st, font) => `${st.italic ? "italic " : ""}${ONE_WEIGHT.has(font || st.head) ? 400 : Math.max(st.headWeight, 700)}`; export const fam = (f) => `"${f}", "Noto Sans SC", sans-serif`;

const shades = new WeakMap(); let dot;
/** How bright the picture is behind some words, from 0 to 1. Asked once for each line, so its colour never flickers. */
function brightness(ctx, cue, x, y, w, h) {
  if (shades.has(cue)) return shades.get(cue); let v = 0.6; try { dot ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true }); dot.canvas.width = 8; dot.canvas.height = 4; const m = ctx.getTransform(), k = m.a || 1; dot.drawImage(ctx.canvas, x * k + m.e, y * k + m.f, w * k, h * k, 0, 0, 8, 4); const d = dot.getImageData(0, 0, 8, 4).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; v = n / 32 / 255; } catch { /* keeps the usual tone */ }
  shades.set(cue, v); return v;
}
/** Rows for a caption: the stressed phrase gets a row to itself, and long rows are split in two even ones. */
export function duoRows(words) {
  const runs = []; for (const x of words) { const r = runs.at(-1); r && r[0].strong === x.strong ? r.push(x) : runs.push([x]); }
  if (runs.length > 1 && words.reduce((n, x) => n + x.w.length + 1, 0) <= 20) for (let i = 0; i < runs.length; i++) if (!runs[i][0].strong && runs[i].reduce((n, x) => n + x.w.length, 0) < 5 && runs.length === 2) return [words]; // "in District 19" stays together
  while (runs.length > 3) { let k = 0; const long = (r) => r.reduce((n, x) => n + x.w.length + 1, 0); for (let i = 1; i < runs.length - 1; i++) if (long(runs[i]) + long(runs[i + 1]) < long(runs[k]) + long(runs[k + 1])) k = i; runs.splice(k, 2, [...runs[k], ...runs[k + 1]]); }
  return runs.flatMap((r) => { const all = r.reduce((n, x) => n + x.w.length + 1, 0); if (all <= 22 || r.length < 3 || runs.length > 2) return [r]; let best = 1, gap = 99, n = 0; r.forEach((x, i) => { n += x.w.length + 1; const d = Math.abs(all - 2 * n); if (i < r.length - 1 && d <= gap) { gap = d; best = i + 1; } }); return [r.slice(0, best), r.slice(best)]; });
}
/** Splits a caption into chunks of 2 to 4 words that arrive together, each ending on its stressed phrase. Nothing flashes past: a chunk that would last under half a second joins its neighbour. */
export function chunksOf(words) {
  const out = []; let open = false; const run = (strong, i) => { let n = i; while (n < words.length && words[n].strong === strong) n++; return words.slice(i, n); };
  for (let i = 0; i < words.length; ) { const r = run(words[i].strong, i); i += r.length; if (r[0].strong) { if (open && out.at(-1).length <= 3) out.at(-1).push(...r); else out.push([...r]); open = false; } else { const parts = Math.ceil(r.length / 4); for (let k = 0; k < parts; k++) out.push(r.slice(Math.round((k * r.length) / parts), Math.round(((k + 1) * r.length) / parts))); open = true; } }
  for (let k = 0; k < out.length && out.length > 1; k++) { const last = k === out.length - 1, stays = last ? (out[k].length < 2 ? 0 : 9) : out[k + 1][0].at - out[k][0].at; if (stays >= 0.5) continue; const into = last ? k - 1 : k; out.splice(into, 2, [...out[into], ...out[into + 1]]); k = into - 1; }
  return out;
}
const softer = new WeakMap(); /* stressed phrases that are only a softer plus: bold, but not in colour */
const soft = (cue) => { if (!softer.has(cue)) softer.set(cue, new Set(sellingWords([cue]).filter((h) => h.level === 1).flatMap((h) => Array.from({ length: h.to - h.from + 1 }, (_, i) => h.from + i)))); return softer.get(cue); };
export const MOVES_FX = {
  /** Clean captions: big, close-set lines in warm white, with the selling phrase on its own line in see-through teal. Joining words are lighter, key words bold, the biggest points bold in colour. Words come in as a chunk, stay still, and leave together. */
  duo({ ctx, W, H, st, l, t, scene, cue, now, still, end }) {
    if (!cue) return; const at = wordTimes(cue); let raw = 0; const all = starWords(cue[2]).map((x, n) => ({ ...x, n, at: at[raw++] ?? cue[0] })).filter((x) => !(l.skip || []).some(([a, b]) => x.at >= a - 0.02 && x.at < b - 0.02)); if (!all.length || (l.skip?.length && all.length < Math.min(3, raw) && !/^welcome$/i.test(all[0].w))) return;
    const chunks = chunksOf(all), pick = still && !(now > cue[0]) ? 0 : Math.max(0, chunks.findLastIndex((c) => c[0].at <= now + 0.08)), words = chunks[pick], from = pick ? words[0].at : Math.min(words[0].at, cue[0] + 0.5), to = chunks[pick + 1]?.[0].at ?? end + 0.08; if (!still && now < from - 0.08) return;
    const base = l.size || 124, face = (s, bold) => { ctx.font = `${bold ? 800 : 500} ${s}px ${fam(l.font || "Inter")}`; ctx.letterSpacing = `${(-0.045 * s).toFixed(1)}px`; }, gap = base * 0.21, rows = duoRows(words); while (rows.length > 2) rows.splice(-2, 2, rows.slice(-2).flat()); ctx.save(); for (const x of words) { face(base, x.strong); x.wide = ctx.measureText(x.w).width; } const long = (r) => r.reduce((n, x) => n + x.wide, 0) + gap * (r.length - 1), fit = Math.min(1, ...rows.map((r) => (W * 0.8) / long(r))), s = base * fit, line = s * 0.93, h = line * rows.length, mid = Math.min(H * 0.86, (l.y + Math.max(0, 0.68 - l.y) * bandNow(scene, t, still)) * H), most = Math.max(...rows.map(long)) * fit;
    const box = [l.x * W - most / 2, mid - h / 2, most, h], at0 = Math.max(0, rows.findIndex((r) => r.some((x) => x.strong))), tone = brightness(ctx, cue, l.x * W - (long(rows[at0]) * fit) / 2, box[1] + line * at0, long(rows[at0]) * fit, line), light = tone > 0.46, ink = tone > 0.8 ? "#26343a" : "#fffaf0", key = st.id === "brand" ? st.accent : light ? "#214e5a" : "#a5e0e3"; const e = still ? 1 : clamp((now - from + 0.08) / 0.12), out = still ? 1 : clamp((to - 0.08 - now) / 0.1), quiet = soft(cue); ctx.textAlign = "center"; ctx.textBaseline = "middle"; let y = mid - h / 2 + line / 2;
    for (const r of rows) { let x0 = l.x * W - (long(r) * fit) / 2; for (const x of r) {
      const w = x.wide * fit, colour = x.strong && !quiet.has(x.n); if (e > 0 && out > 0) { ctx.save(); ctx.globalAlpha *= e * out * (colour ? 0.86 : 1); face(s, x.strong); ctx.fillStyle = colour ? key : l.color || ink; ctx.fillText(x.w, x0 + w / 2, y); ctx.restore(); } x0 += w + gap * fit;
    } y += line; }
    ctx.restore(); return box;
  },
  /** Captions that arrive one word at a time, with stressed words bigger, in another colour and font. */
  kinetic({ ctx, W, H, st, l, t, scene, cue, now, still, end, shadow, plain }) {
    if (!cue) return; const at = wordTimes(cue); let raw = 0; const words = starWords(cue[2]).map((x) => ({ ...x, at: at[raw++] ?? cue[0] })).filter((x) => !(l.skip || []).some(([a, b]) => x.at >= a - 0.02 && x.at < b - 0.02)); if (!words.length) return;
    const turn = Math.round(cue[0] * 7), look = l.quiet ? 0 : turn % 3, base = l.size || (l.quiet ? 66 : 84), colours = [st.accent.toLowerCase() === st.text.toLowerCase() ? "#ffe14d" : st.accent, st.accent2 || "#8ff0de"], colour = colours[turn % 2];
    const font = (s, strong) => (strong ? `${HEAVY(st, l.font)} ${s}px ${fam(l.font || st.head)}` : `${l.quiet ? (base > 80 ? 700 : 600) : Math.max(st.bodyWeight, 600)} ${s}px ${fam(l.font || st.body)}`), big = l.quiet ? 1.12 : words.length > 1 ? 1.42 : 1.6, size = (x) => base * (x.strong ? big : 1), gap = base * 0.24, rows = [];
    for (const x of words) { ctx.font = font(size(x), x.strong); x.wide = ctx.measureText(x.w).width; let r = rows.at(-1); const run = r && r.at(-1).strong === x.strong, wide = r ? r.reduce((n, y) => n + y.wide + gap, 0) : 0; if (!r || wide + x.wide > W * 0.84 || (!run && words.length > 2 && !l.quiet)) rows.push((r = [])); r.push(x); }
    const fit = Math.min(1, ...rows.map((r) => (W * 0.88) / (r.reduce((n, x) => n + x.wide, 0) + gap * (r.length - 1)))), tall = (r) => (r.some((x) => x.strong) ? big * 1.08 : 1.16) * base * fit, h = rows.reduce((n, r) => n + tall(r), 0); const mid = Math.min(H * 0.86, (l.y + 0.14 * bandNow(scene, t, still)) * H); let y = mid - h / 2, i = 0, most = 0; ctx.textBaseline = "middle"; ctx.textAlign = "center";
    const count = words.length; for (const r of rows) {
      const wide = (r.reduce((n, x) => n + x.wide, 0) + gap * (r.length - 1)) * fit, th = tall(r); most = Math.max(most, wide); let x0 = l.x * W - wide / 2; y += th;
      for (const x of r) { const s = size(x) * fit, w = x.wide * fit, e = still ? 1 : clamp((now - x.at + 0.06) / 0.3), out = still ? 1 : clamp((end - now - ((count - 1 - i) / count) * 0.1) / 0.12), kind = l.quiet ? 4 : (turn + (x.strong ? 2 : 0)) % 4; i++; if (e <= 0 || out <= 0) { x0 += w + gap * fit; continue; }
        const p = 1 - back(e), q = 1 - ease(e); ctx.save(); ctx.globalAlpha = Math.min(1, e * 2.5) * out; ctx.translate(x0 + w / 2 + (kind === 3 ? p * W * 0.16 : 0), y - th / 2 + (kind === 0 ? p * base * 0.9 : kind === 1 ? -q * base * 0.6 : 0)); if (kind === 1) ctx.rotate(q * 0.42); const k = (kind === 2 ? 1 - p * 0.75 : 1) * (0.7 + 0.3 * out) * (x.strong && !still ? 1 + 0.07 * Math.sin(clamp((now - x.at - 0.2) / 0.35) * Math.PI) : 1); ctx.scale(k, k);
        if (x.strong && look === 2) { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(-w / 2 - s * 0.14, -s * 0.52, w + s * 0.28, s * 1.02, s * 0.14); ctx.fill(); ctx.fillStyle = "#1d1410"; } else { ctx.fillStyle = x.strong ? colour : l.color || "#fff"; shadow(s * 1.2, ctx.fillStyle, l.font || (x.strong ? st.head : st.body)); }
        ctx.font = font(s, x.strong); if (l.quiet && base > 80) ctx.fillText(x.w, 0, s * 0.03); ctx.fillText(x.w, 0, s * 0.03); plain(); ctx.restore(); x0 += w + gap * fit; }
    }
    return [l.x * W - most / 2, mid - h / 2, most, h];
  },
  /** A place name that stretches in, filling the width. */
  title({ ctx, W, H, st, l, head, age, still, left, shadow, plain }) {
    const list = tokens(l.text), rows = list.length > 1 ? (list.length === 2 && list.join(" ").length < 9 ? [list.join(" ")] : [list.slice(0, Math.ceil(list.length / 2)).join(" "), list.slice(Math.ceil(list.length / 2)).join(" ")]) : list, font = (s) => `${HEAVY(st, l.font)} ${s}px ${fam(l.font || st.head)}`; if (!rows.length) return; ctx.font = font(100);
    let size = Math.min(l.size || 210, ...rows.map((r) => ((W * 0.86) / ctx.measureText(r).width) * 100)); const tall = size * 0.98 * rows.length, [top, fit] = clearHead(l.y * H - tall / 2, tall, head, H); size *= fit; const lh = size * 0.98, out = still ? 1 : clamp(left / 0.18); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = font(size); let wide = 0;
    rows.forEach((r, i) => { const e = still ? 1 : clamp((age - i * 0.13) / 0.42); wide = Math.max(wide, ctx.measureText(r).width); if (!e) return; const v = 1 + (1 - back(e)) * 0.9; ctx.save(); ctx.globalAlpha = Math.min(1, e * 3) * out; ctx.translate(l.x * W, top + lh * (i + 0.84) + (1 - ease(e)) * size * 0.5); ctx.scale(2 - out, Math.max(0.1, v)); shadow(size); ctx.fillStyle = l.color || st.text; ctx.fillText(r, 0, 0); plain(); ctx.restore(); }); return [l.x * W - wide / 2, top, wide, rows.length * lh];
  },
  /** A giant number with a picture inside it, counting up, and its label underneath. */
  fill({ ctx, W, H, st, l, head, age, still, left, media, pic, shadow, plain, count }) {
    const m = l.text.match(/^(\S*\d\S*)\s*(.*)$/s) || [0, l.text, ""], full = m[1], label = m[2], font = (s) => `${HEAVY({ ...st, italic: false })} ${s}px ${fam(l.font || st.head)}`; ctx.font = font(100); let size = Math.min(l.size || 430, ((W * 0.84) / Math.max(1, ctx.measureText(full).width)) * 100); const whole = size * 0.8 + (label ? Math.min(size * 0.42, 150) * 1.15 : 0), [top, fit] = clearHead(l.y * H - whole / 2, whole, head, H, -0.02); size *= fit; const e = still ? 1 : clamp(age / 0.4), out = still ? 1 : clamp(left / 0.18), shown = count(full, still ? 1 : age / 0.8), under = label ? Math.min(size * 0.42, 150 * fit) : 0; if (!e) return;
    sheet ??= document.createElement("canvas"); const w = Math.ceil(W), h = Math.ceil(size * 1.1); sheet.width = w; sheet.height = h; const g = sheet.getContext("2d"); g.font = font(size); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.fillText(shown, w / 2, size * 0.86); g.globalCompositeOperation = "source-in"; const src = pic(0) || media, a = src?.videoWidth || src?.naturalWidth, b = src?.videoHeight || src?.naturalHeight, tw = Math.min(w, g.measureText(shown).width);
    if (a) { const k = Math.max(tw / a, h / b) * (1.15 + Math.min(age, 6) * 0.03); g.drawImage(src, (w - a * k) / 2, (h - b * k) * 0.4, a * k, b * k); g.globalCompositeOperation = "source-atop"; const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, st.accent2 || "#8ff0de"); c.addColorStop(1, st.accent); g.globalAlpha = pic(0) ? 0.18 : 0.5; g.fillStyle = c; g.fillRect(0, 0, w, h); } else { g.fillStyle = st.accent; g.fillRect(0, 0, w, h); }
    ctx.save(); ctx.globalAlpha = Math.min(1, e * 2) * out; const k = 1 + (1 - back(e)) * 0.5; ctx.translate(l.x * W, top + size * 0.4); ctx.scale(k, k); ctx.font = font(size); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.strokeStyle = "#fff"; ctx.lineJoin = "round"; ctx.lineWidth = size * 0.045; ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 40; ctx.strokeText(shown, 0, size * 0.36); plain(); ctx.drawImage(sheet, -w / 2, -size * 0.5); ctx.restore();
    if (under) { const q = still ? 1 : clamp((age - 0.18) / 0.35); ctx.save(); ctx.globalAlpha = q * out; ctx.font = font(under); ctx.font = font(under * Math.min(1, (W * 0.84) / ctx.measureText(label).width)); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; shadow(under * 1.4); ctx.fillStyle = l.color || "#fff"; ctx.fillText(label, l.x * W, top + size * 0.82 + under * 0.98 - (1 - back(q)) * under * 0.5); plain(); ctx.restore(); }
    return [W * 0.08, top, W * 0.84, size * 0.8 + under * 1.2];
  },
  /** A name that types itself on, with a hand-drawn arrow to the thing it names. */
  typed({ ctx, W, H, st, l, age, still, left, plain }) {
    const lines = l.text.split("\n").flatMap((t) => { const w = tokens(t); return w.length > 1 && t.length > 11 ? [w.slice(0, Math.floor(w.length / 2)).join(" "), w.slice(Math.floor(w.length / 2)).join(" ")] : [t]; }), caps = l.text === l.text.toUpperCase() && /[A-Z]{3}/.test(l.text), font = (s) => (caps ? `400 ${s * 1.35}px ${fam("Bebas Neue")}` : `${HEAVY(st, l.font)} ${s}px ${fam(l.font || st.head)}`), out = still ? 1 : clamp(left / 0.15), all = lines.join("").length, shown = still ? all : Math.floor(age * 17); ctx.font = font(l.size || 92); const wide = Math.max(1, ...lines.map((t) => ctx.measureText(t).width)), s = (l.size || 92) * Math.min(1, (W * 0.8) / wide), w = Math.min(wide, W * 0.8), lh = s * 1.02, h = lh * lines.length, cx = clamp(l.x * W, w / 2 + W * 0.05, W * 0.95 - w / 2), top = l.y * H - h / 2;
    ctx.font = font(s); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.globalAlpha = out; let n = 0; lines.forEach((t, i) => { const part = t.slice(0, Math.max(0, shown - n)), x = cx - ctx.measureText(t).width / 2, y = top + lh * (i + 0.5), here = shown >= n && shown < n + t.length + (i === lines.length - 1 ? 5 : 0); n += t.length; slab(ctx, part, x, y, s, l.color || tones(st)[(l.tone || 0) % 3]); if (here && !still) { ctx.fillStyle = "#fff"; ctx.fillRect(x + ctx.measureText(part).width + s * 0.06, y - s * 0.48, s * 0.05, s * 0.92); } });
    if (l.arrow) { const tx = (l.tx ?? 0.5) * W, ty = (l.ty ?? 0.6) * H, down = ty > l.y * H, sx = cx + clamp((tx - cx) * 0.5, -w * 0.3, w * 0.3), sy = down ? top + h + s * 0.2 : top - s * 0.2, k = still ? 1 : ease((age - all / 17 - 0.05) / 0.5), bend = (tx >= sx ? 1 : -1) * Math.max(60, Math.hypot(tx - sx, ty - sy) * 0.3), mx = (sx + tx) / 2 + bend * (down ? 1 : -1) * 0.8, my = (sy + ty) / 2; if (k > 0) { const at = (v) => [(1 - v) ** 2 * sx + 2 * v * (1 - v) * mx + v * v * tx, (1 - v) ** 2 * sy + 2 * v * (1 - v) * my + v * v * ty]; ctx.strokeStyle = "#fff"; ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = "round"; ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(sx, sy); for (let v = 0.05; v <= k + 0.001; v += 0.05) ctx.lineTo(...at(v)); ctx.stroke(); if (k > 0.85) { const [ax, ay] = at(k), [bx, by] = at(k - 0.08), a = Math.atan2(ay - by, ax - bx), r = 34; ctx.beginPath(); ctx.moveTo(ax - r * Math.cos(a - 0.55), ay - r * Math.sin(a - 0.55)); ctx.lineTo(ax, ay); ctx.lineTo(ax - r * Math.cos(a + 0.55), ay - r * Math.sin(a + 0.55)); ctx.stroke(); } plain(); } }
    return [cx - w / 2, top, w, h];
  },
  /** Lines of mixed lettering, one after another. *big*, ~script~, and plain small lines. A price drops in digit by digit. */
  stack({ ctx, W, H, st, l, head, age, still, left, shadow, plain }) {
    const base = l.size || 62, out = still ? 1 : clamp(left / 0.15), rows = l.text.split("\n").map((t) => t.trim()).filter(Boolean).map((raw) => { const big = /^\*.*\*$/.test(raw), script = /^~.*~$/.test(raw), t = raw.replace(/[*~]/g, ""), caps = big && t === t.toUpperCase() && /[A-Z]{3}/.test(t), want = base * (script ? 1.9 : big ? (caps ? 3.1 : 2) : 1), font = (s) => (script ? `700 ${s}px ${fam("Caveat")}` : caps ? `400 ${s}px ${fam("Bebas Neue")}` : big ? `${HEAVY(st, l.font)} ${s}px ${fam(l.font || st.head)}` : `600 ${s}px ${fam(st.body)}`); ctx.font = font(want); const s = want * Math.min(1, (W * 0.88) / Math.max(1, ctx.measureText(t).width)); return { t, big, script, font, s, h: s * (script ? 0.82 : big ? 0.96 : 1.12) }; }); if (!rows.length) return;
    const tall = rows.reduce((n, r) => n + r.h, 0), [top, fit] = clearHead(l.y * H - tall / 2, tall, head, H, 0.02), cols = tones(st); let y = top, at = 0, wide = 0, tone = 0; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.globalAlpha = out;
    for (const r of rows) { const s = r.s * fit, money = r.big && /^\W*\d[\d,.]*\w?$/.test(r.t), k = age - at, cy = y + (r.h * fit) / 2; at += r.big ? 0.75 : 0.4; ctx.font = r.font(s); const w = ctx.measureText(r.t).width, x = l.x * W - w / 2, colour = r.script ? cols[1] : r.big ? cols[tone++ % 3] : "#fff"; wide = Math.max(wide, w); y += r.h * fit; if (!still && k <= 0) continue;
      if (money && !still) [...r.t].forEach((c, i) => { const e = clamp((k - i * 0.05) / 0.4); if (!e) return; ctx.globalAlpha = Math.min(1, e * 1.6) * out; slab(ctx, c, x + ctx.measureText(r.t.slice(0, i)).width, cy - (1 - back(e)) * s * 0.9, s, colour); ctx.globalAlpha = out; });
      else if (r.big) slab(ctx, still ? r.t : r.t.slice(0, Math.ceil(k * 26)), x, cy, s, colour);
      else { ctx.save(); if (r.script && !still) { ctx.beginPath(); ctx.rect(x - s, cy - s, (w + s * 2) * ease(k / 0.55), s * 2); ctx.clip(); } else ctx.globalAlpha = (still ? 1 : clamp(k / 0.25)) * out; shadow(s * 1.4); ctx.fillStyle = colour; ctx.fillText(r.t, x, cy); plain(); ctx.restore(); } }
    return [l.x * W - wide / 2, top, wide, tall * fit];
  },
  sketch({ ctx, W, H, u, l, age, still, left }) {
    const what = SKETCH[l.what] ? l.what : "car", n = clamp(l.many || 1, 1, 8), s = u * (n > 1 ? 0.4 : 0.46) * (l.scale || 1); ctx.globalAlpha = still ? 1 : clamp(left / 0.2);
    if (n === 1) { sketchOne(ctx, what, l.x * W, l.y * H, s, still ? 1 : age / 0.9, 0); return [l.x * W - s / 2, l.y * H - s / 2, s, s]; }
    const rows = Math.ceil(n / 2); for (let i = n - 1; i >= 0; i--) { const r = Math.floor(i / 2), f = 0.76 ** r, x = l.x * W + (n % 2 && i === n - 1 ? 0 : (i % 2 ? 1 : -1) * W * 0.29 * f), y = l.y * H - (H * 0.13 * (1 - f)) / 0.24; sketchOne(ctx, what, x, y, s * f, still ? 1 : (age - i * 0.13) / 0.7, 0); } return [W * 0.05, l.y * H - H * 0.14 * rows, W * 0.9, H * 0.14 * rows + s / 2];
  },
  /** A photo across the top while the presenter carries on below. */
  band({ ctx, W, H, l, t, age, still, scene, pic, card }) {
    const h = H * 0.36, k = still ? 1 : bandNow(scene, t), q = still ? 1 : ease(age / 0.32), el = pic(0); ctx.beginPath(); ctx.rect(0, 0, W, h * k); ctx.clip(); const paint = () => card(ctx, el, -W * 0.06, -h * 0.06, W * 1.12, h * 1.12, 0); ctx.translate((1 - q) * W * 0.5, h * (k - 1) * 0.5); if (q < 0.98) smear(ctx, paint, (1 - q) * W * 0.7); else { const z = 1 + Math.min(age, 5) * (still ? 0 : 0.012); ctx.translate(W / 2, h / 2); ctx.scale(z, z); ctx.translate(-W / 2, -h / 2); paint(); } return [0, 0, W, h];
  },
  /** A cut-out picture with no frame round it. */
  float({ ctx, W, H, u, l, age, still, left, pic }) {
    const el = pic(0), a = el?.naturalWidth || el?.videoWidth || 1, b = el?.naturalHeight || el?.videoHeight || 1, k = Math.min((u * 0.6) / a, (H * 0.2) / b) * (l.scale || 1), w = a * k, h = b * k, e = still ? 1 : clamp(age / 0.36), out = still ? 1 : clamp(left / 0.16), q = 1 - ease(e); if (!el) return; ctx.globalAlpha = Math.min(1, e * 2) * out; ctx.translate(l.x * W + (q - (1 - out)) * W * 0.4, l.y * H); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 30; const paint = () => ctx.drawImage(el, -w / 2, -h / 2, w, h); if (q > 0.04 || out < 0.96) smear(ctx, paint, (q + 1 - out) * W * 0.45); else { const z = 1 - 0.06 * Math.sin(clamp((age - 0.36) / 0.3) * Math.PI); ctx.scale(z, z); paint(); } return [l.x * W - w / 2, l.y * H - h / 2, w, h];
  },
};
