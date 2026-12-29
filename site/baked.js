// Captions that are already part of a video's picture. Finds the line they sit on, and lifts the words off the picture where something else says them.
const L = (d, i) => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
/** Marks thin, light, nearly white strokes: letters, but not walls or lamps. d is RGBA. Returns one byte a pixel. */
export function strokes(d, w, h, reach = Math.max(4, Math.round(w * 0.026)), light = 188) {
  const lum = new Uint8Array(w * h), out = new Uint8Array(w * h); for (let i = 0; i < lum.length; i++) lum[i] = L(d, i * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, v = lum[p]; if (v < light) continue; const q = p * 4, hi = Math.max(d[q], d[q + 1], d[q + 2]), lo = Math.min(d[q], d[q + 1], d[q + 2]); if (hi - lo > 40) continue; const need = v - 34; let a = 0, b = 0;
    for (let k = 1; k <= reach && !(a && b); k++) { if (!a && (x - k < 0 || lum[p - k] < need)) a = k; if (!b && (x + k >= w || lum[p + k] < need)) b = k; } let thin = a && b && a + b <= reach;
    if (!thin) { a = b = 0; for (let k = 1; k <= reach && !(a && b); k++) { if (!a && (y - k < 0 || lum[p - k * w] < need)) a = k; if (!b && (y + k >= h || lum[p + k * w] < need)) b = k; } thin = a && b && a + b <= reach; } if (thin) out[p] = 1;
  }
  return out;
}
/** Looks for a line of captions in frames taken while someone talks, all w by h. Returns { y, tall } as parts of the height, or null. */
export function findBaked(frames, w, h) {
  if (frames.length < 5) return null; const masks = frames.map((d) => strokes(d, w, h)), often = new Uint8Array(w * h); for (const m of masks) for (let i = 0; i < m.length; i++) often[i] += m[i]; const still = Math.ceil(frames.length * 0.6), found = [];
  for (const m of masks) { // rows with many separate strokes, gathered round the middle
    const row = new Float32Array(h), from = Math.round(w * 0.06), to = Math.round(w * 0.86); for (let y = 0; y < h; y++) { let n = 0, was = 0; for (let x = from; x < to; x++) { const on = m[y * w + x] && often[y * w + x] < still ? 1 : 0; if (on && !was) n++; was = on; } row[y] = n; }
    for (let y = Math.round(h * 0.35); y < h * 0.92; y++) { if (row[y] < 5) continue; let e = y; while (e < h && row[e] >= 3) e++; const tall = e - y; if (tall >= h * 0.009 && tall <= h * 0.05) { let a = w, b = 0, n = 0; for (let r = y; r < e; r++) for (let x = from; x < to; x++) if (m[r * w + x] && often[r * w + x] < still) { a = Math.min(a, x); b = Math.max(b, x); n++; } const mid = (a + b) / 2 / w, full = n / (tall * (b - a + 1)); if (Math.abs(mid - 0.5) < 0.09 && full > 0.14 && b - a > w * 0.1) found.push({ f: m, y: (y + e) / 2 / h, tall: tall / h }); } y = e; }
  }
  let best = null; for (const c of found) { const near = found.filter((x) => Math.abs(x.y - c.y) < 0.016), n = new Set(near.map((x) => x.f)).size; if (!best || n > best.n) best = { n, y: near.reduce((s, x) => s + x.y, 0) / near.length, tall: near.map((x) => x.tall).sort((a, b) => a - b)[near.length >> 1] }; }
  return best && best.n >= Math.max(4, frames.length * 0.4) ? { y: +best.y.toFixed(3), tall: +best.tall.toFixed(3), sure: +(best.n / frames.length).toFixed(2) } : null;
}
/** Marks dark letters, grey to teal, the colours many caption styles use for the phrase that matters. */
export function darkStrokes(d, w, h, reach = Math.max(5, Math.round(w * 0.045))) {
  const v = new Int16Array(w * h), out = new Uint8Array(w * h); for (let i = 0; i < v.length; i++) { const q = i * 4; v[i] = L(d, q) - 1.2 * ((d[q + 1] + d[q + 2]) / 2 - d[q]); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, q = p * 4; if (v[p] > 92 || L(d, q) < 34 || Math.abs(d[q + 1] - d[q + 2]) > 26 || d[q] - d[q + 2] > 30) continue; const need = v[p] + 26; let a = 0, b = 0;
    for (let k = 1; k <= reach && !(a && b); k++) { if (!a && (x - k < 0 || v[p - k] > need)) a = k; if (!b && (x + k >= w || v[p + k] > need)) b = k; } let thin = a && b && a + b <= reach;
    if (!thin) { a = b = 0; for (let k = 1; k <= reach && !(a && b); k++) { if (!a && (y - k < 0 || v[p - k * w] > need)) a = k; if (!b && (y + k >= h || v[p + k * w] > need)) b = k; } thin = a && b && a + b <= reach; } if (thin) out[p] = 1;
  }
  return out;
}
/** Keeps only marks on rows that read like a line of words: separate strokes over some width and, with `mid`, gathered round the middle. */
export function onLines(m, w, h, least = 5, wide = 0.16, mid = 1) {
  const ok = new Uint8Array(h), pad = Math.round(w * 0.03); for (let y = 0; y < h; y++) { let n = 0, was = 0, a = w, b = 0; for (let x = 0; x < w; x++) { const on = m[y * w + x]; if (on && !was) n++; if (on) { a = Math.min(a, x); b = x; } was = on; } if (n >= least && b - a > w * wide && Math.abs((a + b) / 2 / w - 0.53) < mid) ok[y] = 1; }
  let run = 0; const good = new Uint8Array(h); for (let y = 0; y <= h; y++) { if (y < h && ok[y]) { run++; continue; } if (run >= w * 0.018) for (let k = y - run - pad; k < y + pad; k++) if (k >= 0 && k < h) good[k] = 1; run = 0; }
  for (let y = 0; y < h; y++) if (!good[y]) m.fill(0, y * w, (y + 1) * w); return m;
}
/** Finds letters in a strip of picture and leaves only what should cover them and their shadow: every other pixel turns clear. `core` is the part of the strip, in rows, where any light stroke counts. Changes d. */
export function lift(d, w, h, core = [0, h], grow = Math.max(3, Math.round(w * 0.015))) {
  const m = strokes(d, w, h, Math.max(4, Math.round(w * 0.034)), 165), sure = onLines(m.slice(), w, h, 6, 0.16, 0.1), from = Math.round(core[0] + (core[1] - core[0]) * 0.24), inky = darkStrokes(d, w, h).fill(0, 0, from * w), dark = onLines(inky.slice(), w, h, 6, 0.25, 0.1).fill(0, 0, from * w), N = w * h, keep = new Uint8Array(N).fill(1), low = Math.round(w * 0.012), near = onLines(m.slice(), w, h, 2, 0.03); let any = 0;
  { // a coloured line still arriving word by word is short and off to one side, so it counts when a full line of captions sits just above
    const some = onLines(inky, w, h, 3, 0.05).fill(0, 0, from * w), has = (y) => { for (let x = 0; x < w; x++) if (sure[y * w + x]) return true; return false; }; let last = -999; for (let y = 0; y < h; y++) { if (has(y)) last = y; if (y - last < w * 0.17) for (let x = 0; x < w; x++) if (some[y * w + x]) dark[y * w + x] = 1; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (!((y >= core[0] && y < core[1] ? near[p] : y >= core[1] && sure[p]) || dark[p])) continue; any++; for (let b = -grow; b <= grow + low; b++) for (let a = -grow; a <= grow + low; a++) { const u = a - low / 2, v = b - low / 2, r = grow + low / 2; if (u * u + v * v <= r * r + 1 && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) keep[(y + b) * w + x + a] = 0; } }
  // a coloured line is covered whole, with the shadow it throws
  for (let y = 0; y < h; y++) { let a = w, b = -1; for (let k = Math.max(0, y - grow * 2); k <= Math.min(h - 1, y + grow); k++) for (let x = 0; x < w; x++) if (dark[k * w + x]) { a = Math.min(a, x); b = Math.max(b, x); } if (b > a) keep.fill(0, y * w + Math.max(0, a - grow), y * w + Math.min(w, b + grow + low)); }
  if (any < w * 0.2) return false; const gap = Math.round(w * 0.03); // specks left between letters go too
  for (let y = 0; y < h; y++) { let last = -99; for (let x = 0; x < w; x++) if (!keep[y * w + x]) { if (x - last > 1 && x - last <= gap) keep.fill(0, y * w + last + 1, y * w + x); last = x; } }
  for (let x = 0; x < w; x++) { let last = -99; for (let y = 0; y < h; y++) if (!keep[y * w + x]) { if (y - last > 1 && y - last <= gap * 0.6) for (let k = last + 1; k < y; k++) keep[k * w + x] = 0; last = y; } }
  // each covered pixel is mixed from the nearest clean picture above, below, left and right of it, so legs, tiles and walls carry on through
  const sum = new Float32Array(N * 4), sweep = (many, len, step, jump, dir) => { for (let j = 0; j < many; j++) { let c0 = 0, c1 = 0, c2 = 0, seen = 0, far = 0; for (let k = 0; k < len; k++) { const p = j * jump + (dir > 0 ? k : len - 1 - k) * step, q = p * 4; if (keep[p]) { const f = seen && !far ? 0.4 : 1; c0 += (d[q] - c0) * f; c1 += (d[q + 1] - c1) * f; c2 += (d[q + 2] - c2) * f; seen = 1; far = 0; } else if (seen) { far++; const g = 1 / (far * far); sum[q] += c0 * g; sum[q + 1] += c1 * g; sum[q + 2] += c2 * g; sum[q + 3] += g; } } } };
  sweep(h, w, 1, w, 1); sweep(h, w, 1, w, -1); sweep(w, h, w, 1, 1); sweep(w, h, w, 1, -1);
  for (let i = 0; i < N; i++) if (!keep[i] && sum[i * 4 + 3]) { const q = i * 4, n = sum[q + 3]; d[q] = sum[q] / n; d[q + 1] = sum[q + 1] / n; d[q + 2] = sum[q + 2] / n; }
  for (let round = 0; round < 2; round++) for (const [step, len, many, jump] of [[1, w, h, w], [w, h, w, 1]]) for (let j = 0; j < many; j++) { let a0 = 0, a1 = 0, a2 = 0, on = 0; for (let k = 0; k < len; k++) { const q = (j * jump + k * step) * 4; if (!on) { a0 = d[q]; a1 = d[q + 1]; a2 = d[q + 2]; on = 1; } const n = k + 1 < len ? q + step * 4 : q, b0 = d[q], b1 = d[q + 1], b2 = d[q + 2]; if (!keep[q >> 2]) { d[q] = (a0 + b0 * 2 + d[n]) / 4; d[q + 1] = (a1 + b1 * 2 + d[n + 1]) / 4; d[q + 2] = (a2 + b2 * 2 + d[n + 2]) / 4; } a0 = b0; a1 = b1; a2 = b2; } }
  for (let i = 0; i < N; i++) if (keep[i]) d[i * 4 + 3] = 0; return true;
}
let sheet, sx, soft, fx; const W = 360;
/** Draws the cover over a video's own captions. `place` is where the whole picture sits. */
export function coverBaked(ctx, media, place, spot, alpha = 1) {
  const mw = media.videoWidth || media.naturalWidth || media.width, mh = media.videoHeight || media.naturalHeight || media.height, near = Math.max(0.035, spot.tall * 2.3), under = Math.max(0.03, spot.tall * 1.3), up = near + 0.055, down = under + 0.075, y0 = Math.max(0, spot.y - up), y1 = Math.min(1, spot.y + down), H = Math.round(((W * mh) / mw) * (y1 - y0)), x0 = 0.02, x1 = 0.97; if (!(H > 4) || !(mw > 0)) return;
  if (!sheet) { sheet = document.createElement("canvas"); sx = sheet.getContext("2d", { willReadFrequently: true }); soft = document.createElement("canvas"); fx = soft.getContext("2d"); } const w = Math.round(W * (x1 - x0)); if (sheet.width !== w || sheet.height !== H) { sheet.width = soft.width = w; sheet.height = soft.height = H; }
  sx.clearRect(0, 0, w, H); sx.drawImage(media, mw * x0, mh * y0, mw * (x1 - x0), mh * (y1 - y0), 0, 0, w, H); const im = sx.getImageData(0, 0, w, H); const row = (y) => Math.round(((y - y0) / (y1 - y0)) * H); if (!lift(im.data, w, H, [row(spot.y - near), row(spot.y + under + 0.045)])) return; sx.putImageData(im, 0, 0);
  fx.clearRect(0, 0, w, H); fx.filter = "blur(0.6px)"; fx.drawImage(sheet, 0, 0); fx.filter = "none"; fx.drawImage(sheet, 0, 0); ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingQuality = "high"; ctx.drawImage(soft, place[0] + place[2] * x0, place[1] + place[3] * y0, place[2] * (x1 - x0), place[3] * (y1 - y0)); ctx.restore();
}
let still, tx, cut, cx;
/** One frame of the video with its own captions taken off. The frame is held still first: a playing video can move on between two draws, and old words would flash through. */
export function cleanFrame(media, spot, alpha = 1) {
  const mw = media.videoWidth || media.width, mh = media.videoHeight || media.height, k = Math.min(1, 1920 / Math.max(mw, mh)), w = Math.round(mw * k), h = Math.round(mh * k); if (!still) { still = document.createElement("canvas"); tx = still.getContext("2d"); cut = document.createElement("canvas"); cx = cut.getContext("2d"); }
  if (still.width !== w || still.height !== h) { still.width = cut.width = w; still.height = cut.height = h; } tx.drawImage(media, 0, 0, w, h); coverBaked(tx, still, [0, 0, w, h], spot, alpha); return still;
}
/** The presenter, cut out of the frame `cleanFrame` just made. */
export function cleanPerson(mask) { cx.globalCompositeOperation = "copy"; cx.drawImage(still, 0, 0); cx.globalCompositeOperation = "destination-in"; cx.drawImage(mask, 0, 0, cut.width, cut.height); return cut; }
/** Looks at a few frames of a video, at moments when someone talks. Runs on this device. Returns { y, tall }, or 0 when it has no captions of its own. */
export async function lookForBaked(el, times, signal) {
  const vw = el.videoWidth, vh = el.videoHeight; if (!vw || times.length < 5) return 0; const w = 384, h = Math.round((w * vh) / vw), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }), frames = [];
  for (const t of times) { if (signal?.aborted) return null; await new Promise((ok) => { const k = setTimeout(ok, 2500); el.onseeked = () => { clearTimeout(k); ok(); }; el.currentTime = t; }); g.drawImage(el, 0, 0, w, h); frames.push(g.getImageData(0, 0, w, h).data); await new Promise((ok) => setTimeout(ok)); }
  return findBaked(frames, w, h) || 0;
}
