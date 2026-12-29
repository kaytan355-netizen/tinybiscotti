// Ways to go from one scene to the next. Each plays over the first moments of the new scene, with the last picture of the old one underneath.
/** name, what it's good for, seconds, the sound it makes. */
export const TURNS = {
  burn: ["Film burn", "Warm light sweeps across", 0.66, "whoosh"], glitch: ["Mask glitch", "The next room flashes in white", 0.42, "glitch"], flash: ["Camera flash", "A quick burst of light", 0.32, "shutter"], blackout: ["Blackout", "A hand covers the lens", 0.74, "thump"], whip: ["Whip pan", "A fast blur sideways", 0.42, "whoosh"],
  bloom: ["Soft white", "The picture melts into light, then the next one", 0.6, "swish"], rush: ["Rush in", "A fast blur forwards", 0.42, "whoosh"], slide: ["Slide across", "", 0.38, ""], push: ["Push up", "", 0.42, ""], zoom: ["Quick zoom", "", 0.3, ""], fade: ["Fade in", "", 0.3, ""], wipe: ["Before and after", "", 1.1, ""], cut: ["Straight cut", "", 0, ""],
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
let sheet, mini; const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
/** What is on the canvas now, kept so it can be drawn again. */
function grab(ctx, W) { const c = ctx.canvas, h = Math.round((c.height * W) / c.width); sheet ??= make(1, 1); if (sheet.width !== W || sheet.height !== h) { sheet.width = W; sheet.height = h; } const g = sheet.getContext("2d"); g.clearRect(0, 0, W, h); g.drawImage(c, 0, 0, W, h); return sheet; }
/** The main shapes of the new picture as a white cut-out: the person if they were found, otherwise what stands out from the walls. */
function shapes(ctx, W, person, place) {
  const pic = grab(ctx, W), w = 108, h = Math.round((pic.height * w) / W); mini ??= make(1, 1); mini.width = w; mini.height = h; const g = mini.getContext("2d", { willReadFrequently: true }); if (person && place) { const k = w / W; g.drawImage(person, place[0] * k, place[1] * k, place[2] * k, place[3] * k); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); return [mini, h]; }
  g.drawImage(pic, 0, 0, w, h); const im = g.getImageData(0, 0, w, h), d = im.data, v = new Float32Array(w * h); let mean = 0; for (let i = 0; i < v.length; i++) { v[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; mean += v[i]; } mean /= v.length;
  for (let i = 0; i < v.length; i++) { const x = i % w, y = (i / w) | 0, edge = Math.min(1, Math.min(x, w - x) / 14, Math.min(y, h - y) / 14); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = clamp((mean - 26 - v[i]) / 10) * edge * 255; } g.putImageData(im, 0, 0); return [mini, h];
}
/** Draws a transition over the new scene. `k` goes from 0 to 1. `prev` is the last picture of the scene before; without it only the light or dark shows. */
export function drawTurn(ctx, kind, k, { W, H, prev, person, place }) {
  const old = (a = 1) => { if (!prev) return; ctx.globalAlpha = a; ctx.drawImage(prev, 0, 0, W, H); ctx.globalAlpha = 1; }; ctx.save(); ctx.shadowColor = "transparent"; ctx.globalCompositeOperation = "source-over";
  if (kind === "flash") { if (k < 0.34) old(); const a = k < 0.34 ? 0.35 + 0.5 * soft(k / 0.34) : 0.88 * (1 - soft((k - 0.34) / 0.66)); ctx.fillStyle = `rgba(255,253,248,${a})`; ctx.fillRect(0, 0, W, H); }
  if (kind === "bloom") { // the old picture glows until it is white, then the new one comes through
    if (k < 0.42) { old(); if (prev) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = soft(k / 0.42) * 0.7; ctx.drawImage(prev, -W * 0.015, -H * 0.015, W * 1.03, H * 1.03); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; } }
    const a = k < 0.42 ? soft(k / 0.42) : 1 - soft((k - 0.42) / 0.58); ctx.fillStyle = `rgba(255,252,246,${a})`; ctx.fillRect(0, 0, W, H); }
  if (kind === "burn") { // light leaks in from the left over the old picture, fills the frame, then drains away and leaves the new one
    const turn = 0.42; if (k < turn) old(); const x = k < turn ? soft(k / turn) * W * 1.35 : W * 1.35 * (1 - soft((k - turn) / (1 - turn))), wob = Math.sin(k * 23) * W * 0.03, edge = W * 0.34;
    const light = (mode, stops, a) => { const g = ctx.createLinearGradient(x + wob - W * 1.4, 0, x + wob, H * 0.05); for (const [at, c] of stops) g.addColorStop(at, c); ctx.globalCompositeOperation = mode; ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
    light("screen", [[0, "#ff8a3c"], [0.45, "#ff7a2e"], [0.72, "#ffb27a"], [0.86, "#ff6a1f"], [1, "rgba(120,20,0,0)"]], 0.95); light("lighter", [[0, "rgba(255,210,180,.2)"], [0.6, "rgba(255,170,150,.34)"], [0.88, "rgba(255,140,60,.3)"], [1, "rgba(0,0,0,0)"]], 0.8);
    ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = 0.6; for (const [cx, cy, r, c] of [[x - edge * 0.5, H * 0.22, 0.42, "255,214,140"], [x - edge * 0.9, H * 0.7, 0.5, "255,120,90"]]) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * r); g.addColorStop(0, `rgba(${c},.9)`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  if (kind === "glitch") { // the old picture, a white shape of what comes next, the old one again with its colours pulled apart, then the shape once more on the new one
    const step = Math.floor(k * 7), flash = step === 1 || step === 2 || step === 5; const [m, mh] = flash ? shapes(ctx, W, person, place) : []; if (step < 5) old();
    if (step === 3 || step === 4) { if (prev) for (let i = 0; i < 7; i++) { const y = (((i * 37 + step * 53) % 100) / 100) * H, h = H * (0.02 + ((i * 13) % 5) * 0.012), dx = (i % 2 ? 1 : -1) * W * (0.03 + ((i * 7) % 4) * 0.02), sy = (y / H) * prev.height, sh = (h / H) * prev.height; ctx.drawImage(prev, 0, sy, prev.width, sh, dx, y, W, h); } ctx.globalCompositeOperation = "screen"; ctx.fillStyle = step === 3 ? "rgba(0,190,220,.22)" : "rgba(240,40,110,.2)"; ctx.fillRect(0, 0, W, H); }
    if (flash) { ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = step === 5 ? 0.75 : 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(m, 0, 0, W, (mh * W) / m.width); }
  }
  if (kind === "blackout") { // a palm comes up to the lens, everything goes dark, then it lifts away
    const shut = 0.36, open = 0.6; if (k < (shut + open) / 2) old(); const e = k < shut ? soft(k / shut) : k < open ? 1 : 1 - soft((k - open) / (1 - open)), lift = k >= open;
    if (e >= 1) { ctx.fillStyle = "#050303"; ctx.fillRect(0, 0, W, H); } else if (e > 0) { // out of focus, as something that close to the lens would be: a soft dark edge, not a drawing of a hand
      const cx = W * (lift ? 0.72 : 0.3), top = H * (1.12 - 1.5 * e), g = ctx.createRadialGradient(cx, top + H * 1.35, H * 1.02, cx, top + H * 1.35, H * 1.36); g.addColorStop(0, "#050303"); g.addColorStop(0.55, "rgba(12,6,5,.93)"); g.addColorStop(0.8, "rgba(20,10,8,.5)"); g.addColorStop(1, "rgba(20,10,8,0)"); ctx.fillStyle = `rgba(5,3,3,${0.7 * e * e})`; ctx.fillRect(0, 0, W, H); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  ctx.restore();
}
const ROOM = /\b(living|dining|kitchen|master|bed ?rooms?|bath ?rooms?|toilet|ensuite|balcony|patio|garden|yard|pool|study|garage|porch|outdoors?|outside|alfresco|roof ?top|terrace|hallway|entrance|lobby|upstairs|downstairs|basement|gym|laundry|store ?room|wardrobe|level \w+|floor above)\b/i;
/** The part of the home a scene talks about, or "". */
export const roomOf = (s) => (ROOM.exec((s.layers || []).filter((l) => l.role === "caption").map((l) => l.text).join(" ").replace(/\*/g, ""))?.[1] || "").toLowerCase().replace(/s$|\s/g, "");
const SETS = { "neat-v1": ["fade", "bloom"], "grand-v1": ["bloom", "whip", "burn", "rush", "flash"], "presenter-v1": ["whip", "burn", "glitch", "blackout"], "rooms-v1": ["burn", "flash", "blackout"], "show-v1": ["flash", "burn", "glitch"], "quick-tour-v1": ["whip", "flash", "glitch", "rush"], "storyteller-v1": ["burn", "bloom", "fade"], "clean-explainer-v1": ["fade", "bloom"] };
/** How far the footage jumps between two scenes of the same clip, in seconds. Playing straight on is 0. */
export const leap = (was, s) => (was?.media && was.media.id === s.media?.id && Number.isFinite(was.start) && Number.isFinite(s.start) ? Math.abs(s.start - was.start - was.dur) : 0);
/** The scenes that start in another part of the home, on other footage, or well away from where the last one stopped. */
export function roomChanges(scenes) {
  let room = ""; return scenes.filter((s, i) => { const here = roomOf(s), was = scenes[i - 1], moved = was && !was.hook && !s.end && ((here && room && here !== room) || (s.media && was.media && s.media.id !== was.media.id) || leap(was, s) > 4); if (here) room = here; return moved; });
}
/** Puts a transition where the video moves to another part of the home or to other footage. Never the same one twice running, and never two close together. After six seconds without one, the next cut gets one. */
export function turnRooms(scenes, style) {
  const set = SETS[style] || SETS["show-v1"], moved = new Set(roomChanges(scenes)); let next = 0, since = 9, plain = 0, last = ""; for (const [i, s] of scenes.entries()) {
    if (s.enter && s.enter !== "cut") { last = s.enter; since = plain = 0; } else if ((moved.has(s) && since >= (style === "grand-v1" ? 2.2 : 3)) || (plain >= 6 && i && !s.end && !scenes[i - 1].hook && leap(scenes[i - 1], s) > 0.35)) { let k = set[next++ % set.length]; if (k === last && set.length > 1) k = set[next++ % set.length]; s.enter = last = k; since = plain = 0; } since += s.dur; plain += s.dur; } return scenes;
}
