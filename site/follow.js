// Keeps a pointed-at thing pointed at. It watches how the picture moves while the arrow is up, on this device, and takes the arrow away when the shot changes or the thing leaves the frame.
import { loadMedia } from "./player.js"; import { trackPath } from "./moves.js";
const W = 96, known = new Map();
export async function followPoints(scenes) {
  for (const s of scenes) for (const l of s.layers || []) {
    if (l.role !== "point" || l.path || s.media?.kind !== "video" || s.cover) continue;
    const key = [s.media.id, s.start || 0, s.dur, l.delay || 0, l.until, l.tx, l.ty].join(), had = known.get(key); if (had) { Object.assign(l, structuredClone(had)); continue; }
    try {
      const el = await loadMedia(s.media); if (!el?.videoWidth) continue; const H = Math.round((W * el.videoHeight) / el.videoWidth), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }), from = l.delay || 0, to = Math.min(s.dur, (l.until ?? s.dur) + 0.4), step = Math.max(0.1, (to - from) / 40), shots = [];
      for (let t = from; t <= to; t += step) { await new Promise((ok) => { const w = setTimeout(ok, 2000); el.onseeked = () => { clearTimeout(w); ok(); }; el.currentTime = (s.start || 0) + t; }); g.drawImage(el, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, a = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] + d[i * 4 + 1] * 2 + d[i * 4 + 2]) / 4; shots.push({ t, a }); }
      el.removeAttribute("src"); el.load(); const got = trackPath(shots, W, H, l); known.set(key, structuredClone(got)); Object.assign(l, got); if (l.until > s.dur - 0.05) delete l.until;
    } catch (e) { console.error("Follow:", e); }
  } return scenes;
}
