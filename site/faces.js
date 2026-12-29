// Keeps the presenter in shot and the captions off their face. It looks at a few frames of each clip on this device; no footage is sent anywhere.
import { loadMedia } from "./player.js"; import { loadCutout, personAt } from "./cutout.js"; import { FORMATS } from "./data.js";
import { frameFor, captionSpot, tooTight } from "./moves.js";
const seen = new Map();
/** When a person is in the picture, for a clip already looked at. */
export const peopleSeen = (id) => seen.get(id)?.spots.map((p) => p.t);
/** Where the head is in each clip, now and then: [{ t, x, top, chin }], as parts of the picture. Clips already looked at are quick. */
export async function lookAtPeople(clips, signal) {
  try {
    await loadCutout(); for (const m of clips.filter((x) => x.kind === "video" && !seen.has(x.id))) {
      const el = await loadMedia(m); if (!el) continue; const len = m.length || el.duration || 0, step = Math.max(1, len / 60), spots = [];
      for (let t = 0.2; t < len && !signal?.aborted; t += step) { await new Promise((ok) => { const w = setTimeout(ok, 2500); el.onseeked = () => { clearTimeout(w); ok(); }; el.currentTime = t; }); const p = personAt(el); if (p) spots.push({ t, w: el.videoWidth, h: el.videoHeight, ...p }); await new Promise((ok) => setTimeout(ok)); }
      el.removeAttribute("src"); el.load(); if (signal?.aborted) return seen; seen.set(m.id, { spots, step });
    }
  } catch (e) { console.error("Faces:", e); } return seen;
}
/** Applies both to scenes that were just made. A framing someone chose is kept. */
export function framePeople(scenes, format) {
  let last = null; for (const s of scenes) {
    const film = s.cover && s.media?.kind === "video" && seen.get(s.media.id), there = film && film.spots.filter((p) => p.t >= (s.start || 0) - 0.2 && p.t <= (s.start || 0) + s.dur + 0.2).length; if (there) delete s.cover; // never swap out a shot the presenter is in
    const look = s.media?.kind === "video" && !s.cover && seen.get(s.media.id); if (!look) continue; const from = s.start || 0, spots = look.spots.filter((p) => p.t >= from - look.step / 2 && p.t <= from + s.dur + look.step / 2), size = look.spots[0], tight = !s.fit && size && tooTight({ kind: "video", w: size.w, h: size.h }, FORMATS[format]); if (tight) { s.fit = "whole"; s.soft = true; } const f = frameFor(spots, size?.w, size?.h, FORMATS[format], s.fit === "whole"); if (!f) continue;
    if (s.focusX === undefined && s.fit !== "whole") s.focusX = last && last.id === s.media.id && Math.abs(last.x - f.focusX) < 0.08 ? last.x : f.focusX; last = { id: s.media.id, x: s.focusX ?? 0.5 };
    if (s.layout !== "top") for (const l of s.layers || []) if (l.role === "caption") l.y = captionSpot(l.y, f);
  } return scenes;
}
