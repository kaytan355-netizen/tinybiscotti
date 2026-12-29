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
export function frameFor(spots, mw, mh, { w: W, h: H }) {
  if (!spots.length || !mw) return null; const k = Math.max(W / mw, H / mh), wide = mw * k, tall = mh * k, spare = wide - W, focusX = spare > 1 ? clamp((mid(spots.map((p) => p.x)) * wide - W / 2) / spare, 0, 1) : 0.5;
  const down = (v) => ((H - tall) * 0.5 + v * tall) / H, top = down(Math.min(...spots.map((p) => p.top))), chin = down(Math.max(...spots.map((p) => p.chin))); return { focusX: +focusX.toFixed(3), top, chin };
}
/** Where to centre captions `half` tall each way: the usual place, else just under the chin, else above the head. */
export function captionSpot(y, face, half = 0.06, low = 0.74) {
  if (!face || y - half > face.chin || y + half < face.top) return y; const under = face.chin + half + 0.01; if (under <= low) return +under.toFixed(3); const over = face.top - half - 0.02; return over > 0.42 ? +over.toFixed(3) : low;
}
