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
/** Finds light letters in a strip of picture and leaves only what should cover them: every other pixel turns clear. Changes d. */
export function lift(d, w, h, grow = Math.max(3, Math.round(w * 0.015))) {
  const m = strokes(d, w, h, Math.max(4, Math.round(w * 0.034)), 165), N = w * h, keep = new Uint8Array(N).fill(1); let any = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { any++; for (let b = 1 - grow; b <= grow + 1; b++) for (let a = 1 - grow; a <= grow; a++) if (a * a + b * b <= grow * grow + 1 && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) keep[(y + b) * w + x + a] = 0; }
  if (any < w * 0.2) return false; const was = keep.slice(), sum = new Float32Array(N * 4), cur = new Float32Array(N * 4);
  const pass = (from, to, dx, len, many, r) => { for (let j = 0; j < many; j++) { const s0 = dx === 1 ? j * w : j; for (let c = 0; c < 4; c++) { let t = 0; for (let k = 0; k <= r && k < len; k++) t += from[(s0 + k * dx) * 4 + c]; for (let k = 0; k < len; k++) { to[(s0 + k * dx) * 4 + c] = t; if (k + r + 1 < len) t += from[(s0 + (k + r + 1) * dx) * 4 + c]; if (k - r >= 0) t -= from[(s0 + (k - r) * dx) * 4 + c]; } } } };
  for (const r of [2, 4, 8, 16, 32]) { // fill from the clean pixels nearby, looking further each time
    for (let i = 0; i < N; i++) { const q = i * 4, on = keep[i]; cur[q] = on ? d[q] : 0; cur[q + 1] = on ? d[q + 1] : 0; cur[q + 2] = on ? d[q + 2] : 0; cur[q + 3] = on; } pass(cur, sum, 1, w, h, r); pass(sum, cur, w, h, w, r); let left = 0;
    for (let i = 0; i < N; i++) if (!keep[i]) { const q = i * 4, n = cur[q + 3]; if (n < (r * 2 + 1) * r * 0.5 && r < 32) { left++; continue; } if (n < 0.5) continue; d[q] = cur[q] / n; d[q + 1] = cur[q + 1] / n; d[q + 2] = cur[q + 2] / n; keep[i] = 1; } if (!left) break;
  }
  for (let i = 0; i < N; i++) if (was[i]) d[i * 4 + 3] = 0; return true;
}
let sheet, sx, soft, fx; const W = 360;
/** Draws the cover over a video's own captions. `place` is where the whole picture sits, and `mask` is the presenter's cut-out when it has been drawn on top again. */
export function coverBaked(ctx, media, place, spot, alpha = 1, mask = null) {
  const mw = media.videoWidth || media.naturalWidth || media.width, mh = media.videoHeight || media.naturalHeight || media.height, up = Math.max(0.035, spot.tall * 2.3), down = Math.max(0.03, spot.tall * 1.3), y0 = Math.max(0, spot.y - up), y1 = Math.min(1, spot.y + down), H = Math.round(((W * mh) / mw) * (y1 - y0)), x0 = 0.05, x1 = 0.905; if (!(H > 4) || !(mw > 0)) return;
  if (!sheet) { sheet = document.createElement("canvas"); sx = sheet.getContext("2d", { willReadFrequently: true }); soft = document.createElement("canvas"); fx = soft.getContext("2d"); } const w = Math.round(W * (x1 - x0)); if (sheet.width !== w || sheet.height !== H) { sheet.width = soft.width = w; sheet.height = soft.height = H; }
  sx.clearRect(0, 0, w, H); sx.drawImage(media, mw * x0, mh * y0, mw * (x1 - x0), mh * (y1 - y0), 0, 0, w, H); const im = sx.getImageData(0, 0, w, H); if (!lift(im.data, w, H)) return; sx.putImageData(im, 0, 0);
  if (mask) { const kw = mask.width, kh = mask.height; sx.globalCompositeOperation = "destination-in"; sx.drawImage(mask, kw * x0, kh * y0, kw * (x1 - x0), kh * (y1 - y0), 0, 0, w, H); sx.globalCompositeOperation = "source-over"; }
  fx.clearRect(0, 0, w, H); fx.filter = "blur(0.6px)"; fx.drawImage(sheet, 0, 0); fx.filter = "none"; fx.drawImage(sheet, 0, 0); ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingQuality = "high"; ctx.drawImage(soft, place[0] + place[2] * x0, place[1] + place[3] * y0, place[2] * (x1 - x0), place[3] * (y1 - y0)); ctx.restore();
}
/** Looks at a few frames of a video, at moments when someone talks. Runs on this device. Returns { y, tall }, or 0 when it has no captions of its own. */
export async function lookForBaked(el, times, signal) {
  const vw = el.videoWidth, vh = el.videoHeight; if (!vw || times.length < 5) return 0; const w = 384, h = Math.round((w * vh) / vw), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }), frames = [];
  for (const t of times) { if (signal?.aborted) return null; await new Promise((ok) => { const k = setTimeout(ok, 2500); el.onseeked = () => { clearTimeout(k); ok(); }; el.currentTime = t; }); g.drawImage(el, 0, 0, w, h); frames.push(g.getImageData(0, 0, w, h).data); await new Promise((ok) => setTimeout(ok)); }
  return findBaked(frames, w, h) || 0;
}
