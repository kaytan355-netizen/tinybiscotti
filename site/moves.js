// How a photo moves. It only ever travels across the agent's real photo, so nothing is added to the room or changed in it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (u) => u * u * (3 - 2 * u);
export const MOVES = { in: "Push in", out: "Pull out", across: "Slide", rise: "Rise up", detail: "To a detail", none: "Keep still" };
/** Where the picture sits in its frame [x, y, w, h], `t` seconds into a scene. `base` is the size that fills the frame, `py` how far down it is centred. */
export function photoPlace(s, t, [RX, RY, RW, RH], mw, mh, base, py = 0.5, px = 0.5) {
  const u = clamp(t / s.dur, 0, 1), kind = s.fit === "whole" && ["across", "rise", "detail"].includes(s.motion) ? "in" : s.motion, by = s.moveBy || 0.08; let k = base;
  if (kind === "in") k *= 1 + by * u; if (kind === "out") k *= 1 + by - by * u;
  if (kind === "across" || kind === "rise") { // travels as far as the photo and the time allow, so it never rushes
    const wide = kind === "across", size = wide ? RW : RH; k *= Math.max(1, ((wide ? 1.14 : 1.12) * size) / ((wide ? mw : mh) * base)); const over = (wide ? mw : mh) * k - size, trip = Math.min(over, size * (wide ? 0.13 : 0.07) * s.dur, size * 0.7), from = clamp((wide ? px : 0.5) * over - trip / 2, 0, over - trip), back = wide ? s.moveBack : !s.moveBack, v = from + trip * (back ? 1 - soft(u) : soft(u));
    return wide ? [RX - v, RY + (RH - mh * k) * py, mw * k, mh * k] : [RX + (RW - mw * k) * px, RY - v, mw * k, mh * k];
  }
  const spot = [RX + (RW - mw * k) * px, RY + (RH - mh * k) * py, mw * k, mh * k]; if (kind !== "detail") return spot;
  const e = soft(clamp(u / 0.8, 0, 1)), z = 1 + (clamp(1.7 / base, 1.25, 1.7) - 1) * e, w = spot[2] * z, h = spot[3] * z, x = clamp(RX + RW / 2 - (s.moveX ?? 0.5) * w, RX + RW - w, RX), y = clamp(RY + RH / 2 - (s.moveY ?? 0.5) * h, RY + RH - h, RY); // a small photo is enlarged less, so it stays sharp
  const near = (v, end, R, size, full, zoomed) => { const to = (R + size / 2 - end) / zoomed, from = (R + size / 2 - v) / full, most = (size * 0.6) / full; return clamp(R + size / 2 - clamp(from, to - most, to + most) * full, R + size - full, R); }; // on a very wide photo, start closer, so it glides rather than races
  spot[0] = near(spot[0], x, RX, RW, spot[2], w); spot[1] = near(spot[1], y, RY, RH, spot[3], h);
  return [spot[0] * (1 - e) + x * e, spot[1] * (1 - e) + y * e, w, h];
}
const ORDER = { wide: [["across"], ["in"], ["across", true], ["out"]], tall: [["rise"], ["in"], ["out"]], other: [["in"], ["across"], ["out"], ["rise"]] };
/** A move that suits the photo's shape and differs from the last one. `seed` lets each version start on a different move. */
export function pickMove(m, last, seed = 0) {
  const list = ORDER[!m?.w || !m?.h ? "other" : m.w / m.h > 1.15 ? "wide" : m.w / m.h < 0.7 ? "tall" : "other"], i = list.findIndex(([k, b]) => k === last?.motion && !!b === !!last?.moveBack), [motion, back] = list[(i < 0 ? seed : i + 1) % list.length]; return { motion, ...(back ? { moveBack: true } : {}), moveBy: 0.16 };
}
/** The photo a scene shows, if it shows one that can move. */
export const photoOf = (s) => { const m = (s.cover || s).media; return m?.kind === "image" && !m.alpha ? m : null; };
/** Gives every photo without a chosen move one of its own. Returns how many changed. Swipe posts stay still. */
export function moveAll(scenes, format) {
  let last = null, n = 0; if (format === "post") return 0; for (const s of scenes) { const m = photoOf(s); if (!m) continue; if (!s.motion) { Object.assign(s, pickMove(m, last)); n++; } last = s; } return n;
}
/** Sets the move someone picked. Picking the slide or the rise again turns it round. */
export function setMove(s, motion) { const turn = s.motion === motion && ["across", "rise"].includes(motion) && !s.moveBack; if (turn) s.moveBack = true; else delete s.moveBack; s.motion = motion; s.moveBy = 0.16; }
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** The part of a clip to show, and where captions can go, for one scene. `spots` are the heads seen while it plays. */
export function frameFor(spots, mw, mh, { w: W, h: H }, whole = false) {
  if (!spots.length || !mw) return null; const k = (whole ? Math.min : Math.max)(W / mw, H / mh), wide = mw * k, tall = mh * k, spare = wide - W, focusX = spare > 1 ? clamp((mid(spots.map((p) => p.x)) * wide - W / 2) / spare, 0, 1) : 0.5;
  const down = (v) => ((H - tall) * 0.5 + v * tall) / H, top = down(Math.min(...spots.map((p) => p.top))), chin = down(Math.max(...spots.map((p) => p.chin))); return { focusX: +focusX.toFixed(3), top, chin };
}
/** Where to centre captions `half` tall each way: the usual place, else just under the chin, else above the head. */
export function captionSpot(y, face, half = 0.06, low = 0.74) {
  if (!face || y - half > face.chin || y + half < face.top) return y; const under = face.chin + half + 0.01; if (under <= low) return +under.toFixed(3); const over = face.top - half - 0.02; return over > 0.42 ? +over.toFixed(3) : low;
}
/** One height for every caption in a video, so they don't jump about: off faces first, then away from effects, then off hands and body. `heads` holds { top, chin } or nothing for each scene. */
export function oneSpot(scenes, heads, usual = 0.68, half = 0.07) {
  const has = scenes.map((s, i) => [s, heads[i]]).filter(([s]) => s.layout !== "top" && s.layers?.some((l) => l.role === "caption")), cost = (y) => has.reduce((n, [s, h]) => {
    if (h) { const tall = h.chin - h.top; if (y + half > h.top && y - half < h.chin) n += 10 * s.dur; else if (y > h.chin) n += (y - half < h.chin + tall * 2.5 ? 1.5 : 0.5) * s.dur; }
    for (const l of s.layers) if (l.role !== "caption" && Math.abs((l.y ?? 0.2) - y) < 0.17) n += 3 * Math.max(0, (l.until ?? s.dur) - (l.delay || 0)); return n; }, 0);
  let best = usual, least = cost(usual); for (let y = 0.3; y <= 0.741; y += 0.02) { const c = cost(y) + Math.abs(y - usual) * 0.5; if (c < least - 0.01) { least = c; best = y; } } return +best.toFixed(2);
}
/** True when filling the frame would cut away more than a fifth of a video. It is shown whole instead, so nobody is lost and nothing is enlarged for no reason. */
export const tooTight = (m, f) => !!(m?.kind === "video" && m.w && m.h && f && Math.min(m.w / m.h / (f.w / f.h), (f.w / f.h) / (m.w / m.h)) < 0.8);
/** How far the picture slid between two small grey pictures, and how different they still are afterwards. */
export function slid(a, b, W, H, reach = 8) {
  let best = [0, 0, Infinity]; const cost = (dx, dy) => { let n = 0, sum = 0; for (let y = reach; y < H - reach; y += 3) for (let x = reach; x < W - reach; x += 3) { sum += Math.abs(a[y * W + x] - b[(y + dy) * W + x + dx]); n++; } return sum / n; };
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const c = cost(dx, dy) + (Math.abs(dx) + Math.abs(dy)) * 0.02; if (c < best[2]) best = [dx, dy, c]; }
  const [dx, dy, c] = best, fine = (m, p) => { const d = m + p - 2 * c; return d > 0 && Number.isFinite(d) ? Math.max(-0.5, Math.min(0.5, (m - p) / (2 * d))) : 0; };
  return { dx: dx + (Math.abs(dx) < reach ? fine(cost(dx - 1, dy), cost(dx + 1, dy)) : 0), dy: dy + (Math.abs(dy) < reach ? fine(cost(dx, dy - 1), cost(dx, dy + 1)) : 0), diff: c };
}
/** Follows a point through some pictures. Gives when to show it, when to take it away, and where it goes: { delay, until, path: [[t, dx, dy]] }. */
export function trackPath(shots, W, H, l) {
  if (shots.length < 2) return {}; const moves = shots.slice(1).map((s, i) => slid(shots[i].a, s.a, W, H)), runs = [[0]]; moves.forEach((m, i) => (m.diff > 24 ? runs.push([i + 1]) : runs.at(-1).push(i + 1)));
  const last = l.until ?? shots.at(-1).t, len = (r) => Math.min(last, shots[r.at(-1)].t) - shots[r[0]].t, run = runs.reduce((a, b) => (len(b) > len(a) + 0.05 ? b : a)), start = shots[run[0]].t, cut = run.at(-1) < shots.length - 1 ? shots[run.at(-1)].t : Infinity;
  let x = 0, y = 0, until = Math.min(cut, Math.max(last, start + 1.2)); const path = [[start, 0, 0]]; for (const i of run.slice(1)) { x += moves[i - 1].dx / W; y += moves[i - 1].dy / H; const at = (l.tx ?? 0.5) + x, down = (l.ty ?? 0.5) + y; if (at < 0.02 || at > 0.98 || down < -0.15 || down > 1) { until = Math.min(until, shots[i].t); break; } path.push([+shots[i].t.toFixed(2), +x.toFixed(4), +y.toFixed(4)]); }
  return { delay: +start.toFixed(2), until: +until.toFixed(2), path };
}
/** Where the followed point has got to at one moment. */
export function along(path, t) { if (!path?.length) return [0, 0]; const i = path.findIndex((p) => p[0] >= t); if (i < 0) return path.at(-1).slice(1); if (!i) return path[0].slice(1); const a = path[i - 1], b = path[i], k = (t - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
