// Every picture in a group is a different one. Doubles go, and the gaps are filled with other photos, then with stills from other parts of the video.
import { loadMedia } from "./player.js"; import { coverBaked } from "./baked.js"; import { peopleSeen } from "./faces.js"; import { apart, different, ENOUGH } from "./alike.js";
export const WANT = { orbit: 6, wall: 5, folder: 3, popups: 4, slidepics: 3 }; const prints = new Map(), pools = new Map();
/** A tiny copy of a picture, to tell whether two look alike. */
const print = (el, c = document.createElement("canvas")) => { c.width = c.height = 8; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(el, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data, out = []; for (let i = 0; i < d.length; i += 4) out.push(d[i], d[i + 1], d[i + 2]); return out; };
const seek = (el, t) => new Promise((ok) => { const k = setTimeout(ok, 2500); el.onseeked = () => { clearTimeout(k); ok(); }; el.currentTime = t; });
async function photoPrint(m) { if (!prints.has(m.id)) { const el = await loadMedia(m, 0.05); prints.set(m.id, el ? print(el) : null); } return prints.get(m.id); }
/** Moments from a video worth using as stills. Shots with the presenter in are marked, because they are already on screen. */
async function poolOf(m) {
  if (pools.has(m.id)) return pools.get(m.id); const el = await loadMedia(m); if (!el) return []; const len = m.length || el.duration || 0, step = Math.max(1.3, len / 36), people = peopleSeen(m.id), out = [];
  for (let t = 0.6; t < len - 0.2; t += step) { await seek(el, t); out.push({ media: m, at: +t.toFixed(2), print: print(el), person: !!people?.some((p) => Math.abs(p - t) < step * 0.75), plus: 0 }); await new Promise((ok) => setTimeout(ok)); } el.removeAttribute("src"); el.load(); pools.set(m.id, out); return out;
}
async function still(x, spot) {
  const el = await loadMedia(x.media); if (!el) return null; await seek(el, x.at); const k = Math.min(1, 960 / Math.max(el.videoWidth, el.videoHeight)), c = document.createElement("canvas"); c.width = Math.round(el.videoWidth * k); c.height = Math.round(el.videoHeight * k); const g = c.getContext("2d"); g.drawImage(el, 0, 0, c.width, c.height); if (spot) coverBaked(g, el, [0, 0, c.width, c.height], spot); el.removeAttribute("src"); el.load();
  const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.86)); return b && new File([b], `${x.media.name.replace(/\.[^.]+$/, "")} at ${Math.round(x.at)}s.jpg`, { type: "image/jpeg" });
}
const made = new Map();
/** Goes through scenes and gives each photo effect a full set of different pictures. `keep` saves a file and returns its media. Returns true when something changed. */
export async function varyPhotos(scenes, clips, { keep, baked = {} }) {
  let changed = false; const used = new Map(), count = (id) => used.get(id) || 0;
  for (const s of scenes) for (const l of s.layers || []) {
    const want = WANT[l.role]; if (!want || !l.pics || l.myPics || (l.role === "popups" && l.text?.trim() && l.pics.length > 1)) continue;
    try {
      const have = []; for (const m of l.pics) { const p = await photoPrint(m); if (!p || (!have.some((h) => h.m.id === m.id) && !have.some((h) => apart(h.print, p) < ENOUGH * 0.6))) have.push({ m, print: p || new Array(192).fill(0) }); }
      if (have.length < want) { const photos = []; for (const { media: m } of clips) if (m.kind === "image" && !m.alpha && m.id !== s.media?.id && !have.some((h) => h.m.id === m.id)) { const p = await photoPrint(m); if (p) photos.push({ m, print: p, plus: 8 - count(m.id) * 6 }); } have.push(...different(photos, want - have.length, have)); }
      if (have.length < want) { const films = []; for (const { media: m } of clips) if (m.kind === "video") films.push(...(await poolOf(m)).filter((x) => (!x.person || have.length < 3) && !(m.id === s.media?.id && x.at > (s.start || 0) - 1.5 && x.at < (s.start || 0) + s.dur + 1 && s.dur < (m.length || 0) * 0.5)).map((x) => ({ ...x, plus: x.plus - count(m.id + "@" + x.at) * 8 }))); for (const x of different(films, want - have.length, have)) { const key = x.media.id + "@" + x.at; if (!made.has(key)) { const f = await still(x, baked[x.media.id]), m = f && (await keep(f)); made.set(key, m || null); if (m) prints.set(m.id, x.print); } const m = made.get(key); if (m) { have.push({ m, print: x.print }); used.set(key, count(key) + 1); } } }
      const pics = have.map((h) => h.m); for (const m of pics) used.set(m.id, count(m.id) + 1); if (pics.map((m) => m.id).join() !== l.pics.map((m) => m.id).join()) { l.pics = pics; changed = true; }
    } catch (e) { console.error("Photos:", e); }
  } return changed;
}
