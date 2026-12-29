// The editor's timeline and script: what is on screen when, in colour, with the film frames and the sound underneath.
import { captionChunks, timed, total } from "./engine.js"; import { loadMedia } from "./player.js"; import { mediaUrl } from "./store.js";
export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const PICTURES = ["band", "cards", "wall", "folder", "orbit", "pick", "float", "spot", "popups", "slidepics"], short = (n) => String(n || "").replace(/\.[^.]+$/, "");
/** Everything shown, as blocks on the whole video's clock: { kind, scene, layer, from, to, text }. */
export function blocks(p, nameOf) {
  const out = []; let at = 0; p.scenes.forEach((s, scene) => {
    const add = (kind, from, to, text, layer, raw) => { from = Math.max(0, from); to = Math.min(s.dur, to); if (to - from > 0.04) out.push({ kind, scene, layer, from: at + from, to: at + to, text, raw }); };
    if (s.media?.kind === "image") add("photos", 0, s.dur, short(s.media.name)); if (s.cover) add("photos", 0, s.dur, short(s.cover.media.name));
    for (const l of s.layers) {
      if (l.role === "caption" && timed(s, l)) for (const c of l.cues) add("words", c[0] - (s.start || 0), c[1] - (s.start || 0), c[2].replace(/[*~]/g, ""), l.id, c[2]);
      else if (l.role === "caption") { const c = captionChunks(l.text), each = s.dur / Math.max(1, c.length); c.forEach((t, i) => add("words", i * each, (i + 1) * each, t.replace(/[*~]/g, ""), l.id)); }
      else add(["key", "small"].includes(l.role) ? "words" : PICTURES.includes(l.role) ? "photos" : "effects", l.delay || 0, l.until ?? s.dur, nameOf(l), l.id);
    } at += s.dur;
  }); return out;
}
/** Puts blocks that overlap on separate lines, two at most. */
export function lanes(list) { const ends = []; return list.sort((a, b) => a.from - b.from).map((b) => { let i = ends.findIndex((e) => e <= b.from + 0.02); if (i < 0) i = ends.length < 2 ? ends.length : ends.indexOf(Math.min(...ends)); ends[i] = Math.max(ends[i] || 0, b.to); return { ...b, lane: i }; }); }
const step = (len) => [1, 2, 5, 10, 15, 30, 60, 120].find((s) => len / s <= 9) || 300;
const ROWS = { words: "Captions", photos: "Photos", effects: "Effects" };
export function timelineHtml(p, nameOf, esc, { sel, layer }) {
  const len = total(p), pc = (t) => ((t / len) * 100).toFixed(3) + "%", all = blocks(p, nameOf), s = step(len), marks = []; for (let t = 0; t < len; t += s) marks.push(`<i style="left:${pc(t)}">${clock(t)}</i>`);
  const rows = Object.entries(ROWS).map(([k, name]) => { const list = lanes(all.filter((b) => b.kind === k)); return list.length ? `<div class="tl-row ${k}${list.some((b) => b.lane) ? " two" : ""}"><b>${name}</b><div>${list.map((b) => `<button data-block="${b.scene}" data-of="${b.layer || ""}" data-t="${b.from.toFixed(2)}" aria-pressed="${!!b.layer && b.layer === layer}" title="${esc(b.text)}" style="left:${pc(b.from)};width:${pc(b.to - b.from)};--lane:${b.lane}">${esc(b.text)}</button>`).join("")}</div></div>` : ""; }).join("");
  let at = 0; const clips = p.scenes.map((x, i) => { const from = at; at += x.dur; return `<button class="sc" data-i="${i}" aria-label="Scene ${i + 1}" aria-pressed="${i === sel}" style="left:${pc(from)};width:${pc(x.dur)}"><canvas></canvas><canvas class="film" hidden></canvas><span>${x.dur.toFixed(1)}s</span></button>`; }).join("");
  return `<div class="tl-in" style="min-width:${Math.round(len * 15 + 84)}px"><div class="tl-row ruler"><b></b><div>${marks.join("")}</div></div>${rows}<div class="tl-row film"><b>Clips</b><div>${clips}</div></div><div class="tl-row sound"><b>Sound</b><div><canvas id="wave" aria-hidden="true"></canvas></div></div><div class="tl-head" aria-hidden="true"><i></i></div></div>`;
}
/** The words being said, with their times. */
export const scriptLines = (p) => blocks(p, () => "").filter((b) => b.kind === "words" && b.text);

// Film frames and sound, read once for each clip on this device.
const film = new Map(), waves = new Map();
async function framesOf(m) {
  const el = await loadMedia(m); if (!el?.videoWidth) return []; const len = m.length || el.duration || 1, n = Math.min(40, Math.max(3, Math.ceil(len / 1.5))), out = [];
  for (let i = 0; i < n; i++) { await new Promise((ok) => { const w = setTimeout(ok, 2000); el.onseeked = () => { clearTimeout(w); ok(); }; el.currentTime = Math.min(len - 0.05, ((i + 0.5) / n) * len); }); const c = document.createElement("canvas"); c.height = 88; c.width = Math.round((88 * el.videoWidth) / el.videoHeight); c.getContext("2d").drawImage(el, 0, 0, c.width, c.height); out.push(c); }
  el.removeAttribute("src"); el.load(); out.len = len; return out;
}
async function waveOf(m) {
  const url = await mediaUrl(m); if (!url) return null; const file = await (await fetch(url)).blob(); if (file.size > 2e8) return null;
  const buf = await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 8000).decodeAudioData(await file.arrayBuffer()), d = buf.getChannelData(0), hop = Math.round(buf.sampleRate / 40), out = []; let top = 0.02;
  for (let i = 0; i < d.length; i += hop) { let v = 0; for (let k = i; k < i + hop && k < d.length; k += 4) v = Math.max(v, Math.abs(d[k])); out.push(v); top = Math.max(top, v); } return out.map((v) => v / top);
}
const once = (map, m, job) => { if (!map.has(m.id)) map.set(m.id, job(m).catch(() => null)); return map.get(m.id); };
/** Fills in the film frames and the sound wave. Stops as soon as the timeline is redrawn. */
export async function fillTimeline(box, p) {
  const alive = () => box.isConnected && box.querySelector(".tl-in") === root, root = box.querySelector(".tl-in"), k = Math.min(2, devicePixelRatio || 1), len = total(p), cv = root.querySelector("#wave"), W = Math.min(4000, cv.parentNode.clientWidth * k), H = 30 * k; cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), css = getComputedStyle(cv); let at = 0;
  for (const s of p.scenes) { const from = at; at += s.dur; const m = s.media?.kind === "video" && s.media, w = m && (await once(waves, m, waveOf)); if (!alive()) return; g.fillStyle = css.color; const x0 = (from / len) * W, x1 = (at / len) * W, bar = 3 * k; for (let x = x0; x < x1 - 1; x += bar) { const v = w ? (w[Math.floor(((s.start || 0) + ((x - x0) / (x1 - x0)) * s.dur) * 40)] || 0) * (s.volume ?? 1) : 0, h = Math.max(k, v * H * 0.94); g.fillRect(x, (H - h) / 2, bar * 0.6, h); } }
  const strips = [...root.querySelectorAll(".sc")]; for (const [i, s] of p.scenes.entries()) {
    if (s.media?.kind !== "video") continue; const f = await once(film, s.media, framesOf); if (!alive()) return; if (!f?.length) continue;
    const c = strips[i].querySelector(".film"), w = Math.min(4000, strips[i].clientWidth * k), h = 44 * k, one = (h * f[0].width) / f[0].height; c.width = w; c.height = h; const x = c.getContext("2d"); for (let q = 0; q < w; q += one) { const t = (s.start || 0) + ((q + one / 2) / w) * s.dur; x.drawImage(f[Math.min(f.length - 1, Math.max(0, Math.floor((t / f.len) * f.length)))], q, 0, one, h); } c.hidden = false;
  }
}
