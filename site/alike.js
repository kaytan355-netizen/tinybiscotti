// Tells whether two pictures look alike, from tiny copies of them.
export const ENOUGH = 17;
/** How different two tiny copies are, from 0 up. Their overall brightness doesn't count for much. */
export function apart(a, b) { const m = (x) => x.reduce((n, v) => n + v, 0) / x.length, ma = m(a), mb = m(b); return a.reduce((n, v, i) => n + Math.abs(v - ma - (b[i] - mb)), 0) / a.length + Math.abs(ma - mb) * 0.15; }
/** Picks up to `want` that all look different, the most different first. Each item has a `print`; `have` are already chosen. */
export function different(items, want, have = [], enough = ENOUGH) {
  const out = [], all = [...have], left = [...items]; while (out.length < want && left.length) { let best = -1, far = -1; left.forEach((x, i) => { const d = (all.length ? Math.min(...all.map((y) => apart(x.print, y.print))) : 50) + (x.plus || 0); if (d > far) { far = d; best = i; } }); const [x] = left.splice(best, 1); if (far - (x.plus || 0) < enough) { if (!x.plus) break; continue; } out.push(x); all.push(x); } return out;
}
