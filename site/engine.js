// Draws a project onto a canvas. The preview, the thumbnails and the exported file all use this.
import { FORMATS, ROLE_SIZE, ONE_WEIGHT } from "./data.js";

import { MOVES_FX, bandNow, smear, starWords, lineEnd } from "./motion.js"; import { photoPlace } from "./moves.js"; import { takenOver, cuesLeft } from "./once.js"; import { TURNS, drawTurn } from "./transitions.js"; import { drawBuild } from "./build.js"; import { cleanFrame, cleanPerson } from "./baked.js"; import { PROPS_FX, windowNow, windowSpot, monoNow } from "./props.js";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => 1 - (1 - clamp(v)) ** 3;
export const total = (p) => p.scenes.reduce((n, s) => n + s.dur, 0);
export function sceneAt(p, time) {
  let at = 0;
  for (let i = 0; i < p.scenes.length; i++) {
    if (time < at + p.scenes[i].dur || i === p.scenes.length - 1) return { i, scene: p.scenes[i], t: clamp(time - at, 0, p.scenes[i].dur), start: at };
    at += p.scenes[i].dur;
  }
}
/** Dark letters need a light edge over video, and light ones a dark edge. */
const isDark = (c) => { const m = /^#(..)(..)(..)$/.exec(c || ""); return !!m && m.slice(1).reduce((n, x, i) => n + parseInt(x, 16) * [0.3, 0.59, 0.11][i], 0) < 95; };
export function layerFont(p, l) {
  const s = p.style, key = l.role === "key";
  const family = l.font || (key ? s.head : s.body), px = l.size || ROLE_SIZE[l.role];
  const weight = ONE_WEIGHT.has(family) ? 400 : l.font ? 700 : key ? s.headWeight : s.bodyWeight, italic = l.italic ?? (key && s.italic);
  return { px, css: (size) => `${italic ? "italic " : ""}${weight} ${size}px "${family}", "Noto Sans SC", sans-serif` };
}
export const loadFonts = (p) => Promise.all(p.scenes.flatMap((s) => s.layers.flatMap((l) => [layerFont(p, l).css(40), ...(l.look === "build" ? ['italic 700 40px "Inter"', '600 40px "Inter"', 'italic 400 40px "Instrument Serif"'] : []), ...(l.look === "duo" ? ['500 40px "Inter"', '800 40px "Inter"'] : []), ...((["typed", "stack"].includes(l.role) || PROPS_FX[l.role]) ? ['400 40px "Bebas Neue"', '700 40px "Caveat"'] : []), ...(["mix", "title", "fill", "typed", "stack"].includes(l.role) || PROPS_FX[l.role] || l.look === "kinetic" ? [layerFont(p, { ...l, role: "key" }).css(40)] : [])].map((f) => document.fonts.load(f, l.text || "a").catch(() => {})))));

// Captions: one line of typing is one caption. With no line breaks, they split every three words.
export function captionChunks(text) {
  const lines = text.split("\n").map((x) => x.trim()).filter(Boolean);
  if (lines.length > 1) return lines;
  const words = text.trim().split(/\s+/), out = [];
  for (let i = 0; i < words.length; i += 3) out.push(words.slice(i, i + 3).join(" "));
  return out;
}
/** True when a caption has timings from the speech in the clip that is on this scene. */
export const timed = (scene, l) => !!(l.cues && scene.media && l.clip === scene.media.id);
function spoken(cues, at) { // each line clears once it has been said
  let i = cues.length - 1; while (i >= 0 && cues[i][0] > at + 0.02) i--;
  return i >= 0 && at < Math.min(lineEnd(cues[i]), cues[i + 1]?.[0] ?? Infinity) ? cues[i][2] : "";
}
/** True when a layer only shows for part of its scene, and this is not that part. */
export const hidden = (l, t) => !!l.until && (t < (l.delay || 0) || t > l.until);
function wrap(ctx, text, max) {
  const out = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const part of para.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+|\s+/g) || [""]) {
      if (line.trim() && ctx.measureText(line + part).width > max) { out.push(line.trim()); line = part.trimStart(); } else line += part;
    }
    out.push(line.trim());
  }
  return out;
}

function backdrop(ctx, W, H, scene, st) {
  const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
  g.addColorStop(0, scene.bgA || st.bgA); g.addColorStop(1, scene.bgB || st.bgB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const u = Math.min(W, H);
  ctx.save(); ctx.fillStyle = "#fff";
  if (scene.backdrop === "window") { // sunlight falling through a window
    ctx.globalAlpha = 0.17; ctx.transform(1, 0.22, -0.32, 1, W * 0.42, H * 0.12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) ctx.fillRect(c * u * 0.33, r * H * 0.21, u * 0.3, H * 0.19);
  } else if (scene.backdrop === "sun") {
    ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.3, u * 0.36, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.12; ctx.beginPath(); ctx.ellipse(W * 0.3, H * 1.02, W * 0.9, H * 0.27, -0.12, 0, 7); ctx.fill();
  } else if (scene.backdrop === "arch") {
    ctx.globalAlpha = 0.13;
    for (const k of [0.42, 0.31, 0.2]) { ctx.beginPath(); ctx.arc(W / 2, H * 0.42, u * k, Math.PI, 0); ctx.lineTo(W / 2 + u * k, H); ctx.lineTo(W / 2 - u * k, H); ctx.fill(); }
  }
  ctx.restore();
}

// How long each way of starting a scene takes, in seconds. slide, push and wipe need the last frame of the scene before.
export const ENTER = Object.fromEntries(Object.entries(TURNS).map(([k, x]) => [k, x[2]]));
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const pill = (ctx, x, y, w, h, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
/** Counts the first number in some words up to its real value. The last frame always shows it exactly as typed. */
export function countUp(text, k) {
  if (k >= 1) return text; const m = text.match(/\d[\d,]*(?:\.\d+)?/); if (!m) return text;
  const places = m[0].split(".")[1]?.length || 0, n = +m[0].replace(/,/g, "") * ease(k), out = n.toFixed(places);
  return text.replace(m[0], m[0].includes(",") ? out.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : out);
}
/** *Stars* mark the big words in a mixed title. With no stars, the longest word is the big one. */
export function mixWords(text) {
  const list = text.trim().split(/\s+/).filter(Boolean); let on = false, big = list.map((w) => { const was = on, n = (w.match(/\*/g) || []).length; if (n % 2) on = !on; return n > 0 || was; }); if (on) big = list.map((w) => /^\*.+\*\W*$/.test(w)); // *stars* can go round one word or several
  if (!big.includes(true) && list.length) { const top = list.reduce((m, w, i) => (w.length > list[m].length ? i : m), 0); big = list.map((_, i) => i === top); }
  return list.map((w, i) => ({ w: w.replace(/\*/g, ""), big: big[i] }));
}

let haze, hz;
/** Fills the space round a whole picture with its own soft, darkened colours. */
function softFill(ctx, media, mw, mh, x, y, w, h) { haze ??= document.createElement("canvas"); hz ??= haze.getContext("2d"); haze.width = 18; haze.height = 32; const k = Math.max(18 / mw, 32 / mh); hz.drawImage(media, (18 - mw * k) / 2, (32 - mh * k) / 2, mw * k, mh * k); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(haze, 1, 1, 16, 30, x, y, w, h); ctx.fillStyle = "rgba(20,18,24,.38)"; ctx.fillRect(x, y, w, h); }
/** Where the picture was last drawn on a canvas, so a tap can be matched to a point in it. */
export const placed = new WeakMap();
/** Draws one moment. Returns the boxes so the editor can select and drag them.
 *  opt.pic(layer, i) gives a layer's photo, opt.person the cut-out person, opt.prev the last frame of the scene before. */
export function draw(ctx, p, scene, t, media, opt = {}) {
  placed.delete(ctx.canvas);
  const { w: W, h: H } = FORMATS[p.format], st = p.style, boxes = [], u = Math.min(W, H), enter = scene.enter || "cut", inT = opt.still ? 1 : clamp(t / (ENTER[enter] || 0.3)), moving = opt.prev && inT < 1 && !opt.still;
  // Words show once: an effect takes its words from the caption, and a video that came with captions keeps only one set.
  const taken = takenOver(scene), film = scene.cover?.media || scene.media, spot = film?.kind === "video" && p.baked?.[film.id] || null, theirs = !!(p.baked?.[scene.media?.id] && !scene.cover && p.ownCaps !== "studio"), say = (scene.start || 0) + t, wipe = !spot ? 0 : !theirs ? 1 : taken.reduce((n, [a, b]) => Math.max(n, Math.min(clamp((say - a + 0.32) / 0.12), clamp((b + 0.22 - say) / 0.12))), 0);
  ctx.save();
  if (moving && enter === "slide") { const e = ease(inT); ctx.drawImage(opt.prev, -W * e, 0, W, H); ctx.translate(W * (1 - e), 0); }
  if (moving && enter === "push") { const e = ease(inT); ctx.drawImage(opt.prev, 0, -H * e, W, H); ctx.translate(0, H * (1 - e)); }
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  backdrop(ctx, W, H, scene, st);
  const mw = media && (media.videoWidth || media.naturalWidth), mh = media && (media.videoHeight || media.naturalHeight), top = scene.layout === "top", m = top && st.frame ? W * 0.08 : 0, band = bandNow(scene, t, opt.still), win = windowNow(scene, t, opt.still), mono = monoNow(scene, t, opt.still); let RX = m, RY = m + H * 0.36 * band, RW = W - m * 2, RH = (top ? H * (scene.photoH || 0.52) : H) - RY;
  if (win) { const to = windowSpot(W, H), mix = (a, b) => a + (b - a) * win; [RX, RY, RW, RH] = [mix(RX, to[0]), mix(RY, to[1]), mix(RW, to[2]), mix(RH, to[3])]; ctx.fillStyle = "#f1eeea"; ctx.fillRect(0, 0, W, H); }
  let place = null; // brighter or darker, warmer or cooler
  const tone = () => { const wash = (v, up, down) => { if (!v) return; ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = Math.abs(v) * 0.6; ctx.fillStyle = v > 0 ? up : down; ctx.fillRect(RX, RY, RW, RH); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }; wash(scene.lightness, "#fff", "#000"); wash(scene.warmth, "#ff9a3c", "#3c8cff"); if (mono) { ctx.globalCompositeOperation = "saturation"; ctx.globalAlpha = mono; ctx.fillStyle = "#808080"; ctx.fillRect(RX, RY, RW, RH); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = mono * 0.16; ctx.fillStyle = "#000"; ctx.fillRect(RX, RY, RW, RH); ctx.globalAlpha = 1; } };
  const off = (l) => l.id !== opt.selected && (hidden(l, t) || ((MOVES_FX[l.role] || PROPS_FX[l.role]) && !opt.thumb && t < (l.delay || 0))), kinetic = (l) => (l.look === "kinetic" || l.look === "duo" || l.look === "build") && l.anim === "words";
  if (mw) {
    let k = Math.max(RW / mw, RH / mh);
    if (scene.fit === "whole") k = Math.min(RW / mw, RH / mh);
    if (enter === "zoom") k *= 1 + 0.18 * (1 - ease(inT));
    const px = scene.focusX ?? 0.5, py = scene.focusY ?? 0.5 - 0.3 * band - 0.24 * win; place = photoPlace(scene, t, [RX, RY, RW, RH], mw, mh, k, py, px); placed.set(ctx.canvas, place);
    for (const z of scene.zooms || []) { const e = Math.min(ease((t - z.at) / 0.35), ease((z.at + z.dur - t) / 0.35)); if (e <= 0) continue; const f = 1 + (z.k - 1) * e, cx = RX + RW * z.x, cy = RY + RH * z.y; place = [cx + (place[0] - cx) * f, cy + (place[1] - cy) * f, place[2] * f, place[3] * f]; }
    ctx.save(); ctx.beginPath(); ctx.rect(RX, RY, RW, RH); ctx.clip(); if (scene.soft && scene.fit === "whole") softFill(ctx, media, mw, mh, RX, RY, RW, RH); ctx.drawImage(wipe ? cleanFrame(media, spot, wipe) : media, ...place); if (!opt.person) tone();
    if (scene.dim) { ctx.fillStyle = `rgba(15,8,10,${scene.dim})`; ctx.fillRect(RX, RY, RW, RH); }
    if (scene.shade) { const g = ctx.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(15,8,10,0)"); g.addColorStop(0.6, "rgba(15,8,10,.72)"); g.addColorStop(1, "rgba(15,8,10,.86)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  const shadow = (size, colour, font) => { const neon = font === "Tilt Neon"; if ((st.shadow || neon) && !scene.flat) { const dark = isDark(colour); ctx.shadowColor = neon ? colour : dark ? "rgba(255,255,255,.9)" : "rgba(0,0,0,.5)"; ctx.shadowBlur = size * (neon ? 0.42 : dark ? 0.26 : 0.2); ctx.shadowOffsetY = neon || dark ? 0 : size * 0.025; } }, plain = () => { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };
  const boxed = st.box && !scene.flat, ink = (l) => l.color || (l.tag ? "#211a16" : scene.light && mw ? (l.accent ? "#ffe6c2" : "#fff") : l.accent ? st.accent : st.text);

  // Words that sit in the pile together, or anywhere on their own.
  const measure = (fit) => {
    const items = [];
    for (const l of scene.layers) {
      if (FX[l.role] || kinetic(l) || off(l) || (theirs && timed(scene, l))) continue; let text = l.text, a = 1, dy = 0, cue = null; const age = opt.still ? 99 : t - (l.delay || 0);
      if (l.anim === "words" && timed(scene, l)) { const at = (scene.start || 0) + t; const left = l.role === "caption" ? cuesLeft(l, taken) : l.cues; text = spoken(left, at); if (l.role !== "caption") text = text.replace(/\*/g, ""); cue = left.findLast((c) => c[0] <= at + 0.02); }
      else if (l.anim === "words") { const c = captionChunks(text.replace(/\*/g, "")), i = Math.min(c.length - 1, Math.floor((t / scene.dur) * c.length)); text = c[i] || ""; cue = [(i * scene.dur) / c.length, ((i + 1) * scene.dur) / c.length]; }
      else if (l.anim === "count") { text = countUp(text, age / 1.1); a = ease(age / 0.3); }
      else if (l.anim !== "none" && l.anim !== "pop" && l.role !== "rows" && !opt.still) { const e = ease(age / 0.45); a = e; dy = l.anim === "rise" ? (1 - e) * 46 : 0; }
      let stars = null; if (!text) continue; if (l.role === "caption" && text.includes("*")) { const ws = starWords(text); stars = ws.map((x) => x.strong); text = text.replace(/\*/g, ""); } if (l.until && !opt.still) a *= clamp((l.until - t) / 0.2);
      const f = layerFont(p, l), size = f.px * (l.stack ? fit : 1), lh = size * (l.role === "key" ? 1.06 : 1.22), sub = l.second ? size * 0.7 : 0;
      ctx.font = f.css(size);
      if (l.role === "rows") { const rows = text.split("\n").map((r) => r.split("|").map((c) => c.trim())).filter((r) => r[0]); items.push({ l, a, dy, f, size, rows, age, tw: W * 0.84, h: rows.length * size * 2.1, y: l.y * H }); continue; }
      const lines = wrap(ctx, text, W * 0.84), final = l.anim === "count" ? wrap(ctx, l.text, W * 0.84) : lines, tw = Math.max(...final.map((x) => ctx.measureText(x).width));
      items.push({ l, stars, a, dy, f, size, lh, sub, lines, tw, cue, age, h: lines.length * lh + (sub ? sub * 1.35 : 0), y: l.y * H });
    }
    return items;
  };
  let fit = 1, items = measure(1), pile = items.filter((x) => x.l.stack); const flow = scene.flow, gap = u * (boxed ? 0.05 : flow ? 0.03 : 0.012), tall = () => pile.reduce((n, x) => n + x.h, gap * Math.max(0, pile.length - 1));
  while (flow && tall() > flow.max * H && fit > 0.4) { fit *= 0.94; items = measure(fit); pile = items.filter((x) => x.l.stack); }
  if (pile.length && (flow || pile.length > 1)) {
    const all = tall(); let y = flow ? (flow.edge === "bottom" ? flow.y * H - all : flow.y * H) : Math.max(pile.reduce((n, x) => n + x.y, 0) / pile.length - all / 2, H * 0.05);
    for (const x of pile) { x.y = y + x.h / 2; y += x.h + gap; }
  }
  const drawWords = ({ l, stars, a, dy, f, size, lh, sub, lines, tw, h, y: mid, cue, age, rows }) => {
    ctx.font = f.css(size); ctx.textBaseline = "middle"; const y = mid + dy, top = y - h / 2; ctx.globalAlpha = a;
    if (rows) {
      const x0 = W * 0.08, x1 = W * 0.92, rh = size * 2.1;
      rows.forEach(([name, value = ""], i) => { const e = ease((age - i * 0.14) / 0.4), ry = top + rh * i; ctx.globalAlpha = e; ctx.fillStyle = ink(l); ctx.fillRect(x0, ry + rh - 3, (x1 - x0) * e, 2);
        ctx.textAlign = "right"; ctx.font = f.css(size * 1.18); const vw = Math.min(ctx.measureText(value).width, W * 0.5); ctx.fillText(value, x1, ry + rh * 0.52, W * 0.5); ctx.textAlign = "left"; ctx.font = f.css(size); ctx.globalAlpha = e * 0.85; ctx.fillText(name, x0, ry + rh * 0.52, x1 - x0 - vw - size * 0.6); });
      ctx.globalAlpha = 1; return boxes.push({ id: l.id, mid: mid / H, x: x0 - 24, y: top - 16, w: x1 - x0 + 48, h: h + 32 });
    }
    const x = l.x * W, left = l.align === "left" ? x : l.align === "right" ? x - tw : x - tw / 2, pad = boxed ? size * 0.32 : 0;
    if (boxed) pill(ctx, left - pad, top - pad * 0.6, tw + pad * 2, h + pad * 1.2, size * 0.16, "rgba(255,255,255,.93)");
    if (l.tag) pill(ctx, left - (l.align === "center" ? size * 0.55 : 0), top - size * 0.35, tw + size * 1.1, h + size * 0.7, 6, "#fff"), ctx.translate(l.align === "center" ? 0 : size * 0.55, 0);
    else shadow(size, ink(l), l.font || (l.role === "key" ? st.head : st.body)); ctx.fillStyle = ink(l);
    const each = l.anim === "pop" && !opt.still, hot = l.hot && cue;
    if (each || hot || stars) { // one word at a time, so each can move or light up by itself
      ctx.textAlign = "left"; const letters = lines.join("").replace(/\s/g, "").length, now = hot ? clamp(((timed(scene, l) ? (scene.start || 0) : 0) + t - cue[0]) / Math.max(0.1, cue[1] - cue[0])) * letters : 0; let n = 0, seen = 0;
      lines.forEach((s, i) => { const wide = ctx.measureText(s).width, x0 = l.align === "left" ? x : l.align === "right" ? x - wide : x - wide / 2, cy = top + lh * (i + 0.52);
        for (const m of s.matchAll(/\S+/g)) {
          const wx = x0 + ctx.measureText(s.slice(0, m.index)).width, ww = ctx.measureText(m[0]).width; let k = 1, al = a; if (each) { const e = clamp((age - n * 0.11) / 0.26); al = Math.min(1, e * 2); k = 0.6 + 0.4 * back(e); }
          const lit = stars?.[n] || hot && now >= seen && (now < seen + m[0].length || (now >= letters && seen + m[0].length >= letters)); seen += m[0].length; n++;
          ctx.save(); ctx.globalAlpha = al; ctx.translate(wx + ww / 2, cy); ctx.scale(k, k); ctx.fillStyle = lit ? st.accent : ink(l); if (lit && st.accent.toLowerCase() === ink(l).toLowerCase()) ctx.fillStyle = "#ffe14d"; if (stars && !boxed && !l.tag) shadow(size, ctx.fillStyle, l.font || st.body); if (stars?.[n - 1]) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = size * 0.055; ctx.lineJoin = "round"; ctx.strokeText(m[0], -ww / 2, 0); } ctx.fillText(m[0], -ww / 2, 0); ctx.restore(); // bolder, without moving the words around it
        } });
    } else { ctx.textAlign = l.align || "center"; lines.forEach((s, i) => ctx.fillText(s, x, top + lh * (i + 0.52))); }
    if (sub) { ctx.textAlign = l.align || "center"; ctx.font = `600 ${sub}px "Noto Sans SC", "Inter", sans-serif`; ctx.fillText(l.second, x, top + lines.length * lh + sub * 0.75); }
    if (l.tag && l.align !== "center") ctx.translate(-size * 0.55, 0); plain(); ctx.globalAlpha = 1; boxes.push({ id: l.id, mid: mid / H, x: left - 24, y: top - 16, w: tw + 48, h: h + 32 });
  };
  const person = opt.person && place;
  const drawFx = (l, half) => { if (l.look === "duo" && spot && !theirs && place && l.by !== "hand" && timed(scene, l)) l = { ...l, y: clamp((place[1] + place[3] * (spot.y - spot.tall * 0.4)) / H, 0.2, 0.84) }; /* sits where the video's own captions were */ if (off(l) || (theirs && kinetic(l) && timed(scene, l))) return; if (l.look === "build" && kinetic(l)) { const busy = !opt.still && scene.layers.some((o) => o !== l && o.role !== "caption" && !hidden(o, t) && t >= (o.delay || 0) && Math.abs((o.y ?? 0.3) - l.y) < 0.24); if (busy) return; const own = timed(scene, l) ? cuesLeft(l, taken).filter((c) => c[1] > (scene.start || 0) + 0.02 && c[0] < (scene.start || 0) + scene.dur) : (() => { const c = captionChunks(l.text), each = scene.dur / c.length, s = scene.start || 0; return c.map((x, i) => [s + i * each, s + i * each + each * 0.8, x]); })(); ctx.save(); const b = drawBuild({ ctx, W, H, st, l, t, p, scene, cues: own, still: opt.still }); ctx.restore(); if (b) boxes.push({ id: l.id, mid: l.y, x: b[0] - 16, y: b[1] - 16, w: b[2] + 32, h: b[3] + 32 }); return; } let cue = null, end = 0; const now = (timed(scene, l) ? scene.start || 0 : 0) + t;
    if (kinetic(l)) { if (timed(scene, l)) { const left = cuesLeft(l, taken), i = left.findLastIndex((c) => c[0] <= now + 0.06); end = i < 0 ? 0 : Math.min(lineEnd(left[i]), left[i + 1]?.[0] ?? Infinity); cue = now < end ? left[i] : null; } else { const c = captionChunks(l.text), each = scene.dur / c.length, i = Math.min(c.length - 1, Math.floor(t / each)); cue = [i * each, i * each + each * 0.8, c[i] || ""]; end = (i + 1) * each; } if (!cue) return; }
    const age = opt.still ? 99 : t - (l.delay || 0); if (age < 0) return; ctx.save(); const b = (kinetic(l) ? FX[l.look] : FX[l.role])({ ctx, W, H, u, p, st, l, age, t, cue, now, end, scene, media, card: cover, half, count: countUp, place, head: l.clear && l.behind && person ? place[1] + (opt.person.head ?? 1) * place[3] : null, left: l.until ? l.until - t : 9, dur: scene.dur, still: opt.still, ink: ink(l), shadow, plain, pic: (i) => opt.pic?.(l, i) }); ctx.restore(); if (b) boxes.push({ id: l.id, mid: l.y, x: b[0] - 16, y: b[1] - 16, w: b[2] + 32, h: b[3] + 32 }); };
  const one = (l, half) => { if (win > 0.25 && l.role !== "window") return; if (FX[l.role] || kinetic(l)) return drawFx(l, half); const it = items.find((x) => x.l === l); if (it) drawWords(it); };
  for (const l of scene.layers) if (l.behind && person) one(l, "back");
  if (person) { ctx.save(); ctx.beginPath(); ctx.rect(RX, RY, RW, RH); ctx.clip(); ctx.drawImage(wipe ? cleanPerson(opt.person) : opt.person, ...place); tone(); ctx.restore(); }
  for (const l of [...scene.layers].sort((a, b) => (a.role === "caption") - (b.role === "caption"))) { const round = l.behind && person && ["orbit", "map"].includes(l.role); if (!(l.behind && person) || round) one(l, round ? "front" : null); }
  if (enter === "fade" && inT < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - ease(inT)})`; ctx.fillRect(0, 0, W, H); }
  if (moving && (enter === "whip" || enter === "rush")) { // the old picture blurs away, then the new one lands
    const first = inT < 0.45, k = first ? inT / 0.45 : 1 - ease((inT - 0.45) / 0.55); let img = opt.prev; if (!first) { img = still.canvas; still.canvas.width = W; still.canvas.height = H; still.drawImage(ctx.canvas, 0, 0, W, (ctx.canvas.height * W) / ctx.canvas.width); }
    ctx.shadowColor = "transparent"; if (enter === "whip") { const go = (first ? -1 : 1) * k * W * 0.35; smear(ctx, () => { ctx.drawImage(img, go, 0, W, H); ctx.drawImage(img, go + (go < 0 ? W : -W), 0, W, H); }, k * W * 0.6, 0, 10); }
    else for (let i = 0; i < 9; i++) { const z = 1 + k * (0.12 + i * 0.05); ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(img, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z); } ctx.globalAlpha = 1;
  }
  if (inT < 1 && !opt.still && ["burn", "glitch", "flash", "blackout", "bloom"].includes(enter)) drawTurn(ctx, enter, inT, { W, H, prev: opt.prev, person: opt.person, place });
  if (moving && enter === "wipe") { const x = W * smooth(inT); ctx.save(); ctx.beginPath(); ctx.rect(x, 0, W - x, H); ctx.clip(); ctx.drawImage(opt.prev, 0, 0, W, H); ctx.restore(); ctx.fillStyle = "#fff"; ctx.fillRect(x - 5, 0, 10, H); }
  if (opt.aim && place && scene.motion === "detail") { const x = place[0] + (scene.moveX ?? 0.5) * place[2], y = place[1] + (scene.moveY ?? 0.5) * place[3]; ctx.save(); ctx.lineWidth = 14; ctx.strokeStyle = "rgba(42,17,23,.6)"; ctx.beginPath(); ctx.arc(x, y, u * 0.055, 0, 7); ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.restore(); }
  if (opt.guide && FORMATS[p.format].safe) {
    ctx.fillStyle = "rgba(214,31,92,.22)";
    ctx.fillRect(0, 0, W, 250); ctx.fillRect(0, H - 400, W, 400); ctx.fillRect(W - 150, 250, 150, H - 650);
  }
  const sel = opt.selected && boxes.find((b) => b.id === opt.selected);
  if (sel) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 9; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h); ctx.strokeStyle = "#d61f5c"; ctx.lineWidth = 5; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h); }
  ctx.restore();
  return boxes;
}
const back = (v) => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
const cover = (ctx, el, x, y, w, h, r) => { // a photo that fills a rounded card
  const a = el?.videoWidth || el?.naturalWidth, b = el?.videoHeight || el?.naturalHeight; ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip(); ctx.fillStyle = "#cbb3a8"; ctx.fillRect(x, y, w, h);
  if (a) { const k = Math.max(w / a, h / b); ctx.drawImage(el, x + (w - a * k) / 2, y + (h - b * k) / 2, a * k, b * k); } ctx.restore();
};
/** Moving effects. Each draws itself and returns the box it takes up: [x, y, width, height]. */
let stillSheet; const still = { get canvas() { return (stillSheet ??= document.createElement("canvas")); }, drawImage: (...a) => still.canvas.getContext("2d").drawImage(...a) };
const FX = { ...MOVES_FX, ...PROPS_FX,
  mix({ ctx, W, H, p, st, l, age, still, ink, shadow, plain }) { // big and small words set tightly together
    let base = l.size || ROLE_SIZE.mix; const body = l.font || st.body, head = l.font || st.head, font = (b) => (b ? `${st.italic ? "italic " : ""}${st.headWeight} ${base * 1.25}px "${head}", "Noto Sans SC", sans-serif` : `${st.bodyWeight} ${base * 0.58}px "${body}", "Noto Sans SC", sans-serif`), rows = []; let row = null;
    for (const x of mixWords(l.text)) { ctx.font = font(x.big); base *= Math.min(1, (W * 0.88) / ctx.measureText(x.w).width); }
    for (const x of mixWords(l.text)) { ctx.font = font(x.big); const w = ctx.measureText(x.w).width, g = base * 0.2; if (!row || row.w + g + w > W * 0.84) rows.push((row = { w: -g, big: false, words: [] })); row.words.push({ ...x, at: row.w + g, w: w, s: x.w }); row.w += g + w; row.big ||= x.big; }
    const tall = (r) => base * (r.big ? 1.12 : 0.66), h = rows.reduce((n, r) => n + tall(r), 0), wide = Math.max(1, ...rows.map((r) => r.w)); let y = l.y * H - h / 2, n = 0; const x0 = l.x * W; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; shadow(base);
    for (const r of rows) { y += tall(r); const left = l.align === "left" ? x0 : l.align === "right" ? x0 - r.w : x0 - r.w / 2;
      for (const w of r.words) { const e = still ? 1 : clamp((age - n++ * 0.16) / 0.32), k = 0.7 + 0.3 * back(e); ctx.save(); ctx.globalAlpha = Math.min(1, e * 1.8); ctx.font = font(w.big); ctx.fillStyle = w.big && !l.color ? st.accent : ink; ctx.translate(left + w.at + w.w / 2, y - base * 0.16 + (1 - e) * 40); ctx.scale(k, k); ctx.fillText(w.s, -w.w / 2, 0); ctx.restore(); } }
    plain(); return [l.align === "left" ? x0 : l.align === "right" ? x0 - wide : x0 - wide / 2, l.y * H - h / 2, wide, h];
  },
  search({ ctx, W, H, p, l, age, still }) { // a search bar that types itself
    const s = l.size || ROLE_SIZE.search, w = W * 0.84, h = s * 2.3, x = l.x * W - w / 2, y = l.y * H - h / 2, e = still ? 1 : ease(age / 0.35), chars = [...l.text], n = still ? chars.length : clamp(Math.floor((age - 0.4) * 16), 0, chars.length);
    ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 40); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 40; pill(ctx, x, y, w, h, h / 2, "rgba(255,255,255,.96)"); ctx.shadowColor = "transparent";
    ctx.strokeStyle = ctx.fillStyle = "#2a1218"; ctx.lineWidth = s * 0.11; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x + s * 1.25, y + h / 2 - s * 0.06, s * 0.34, 0, 7); ctx.moveTo(x + s * 1.5, y + h / 2 + s * 0.19); ctx.lineTo(x + s * 1.74, y + h / 2 + s * 0.43); ctx.stroke();
    ctx.font = layerFont(p, l).css(s); ctx.textBaseline = "middle"; ctx.textAlign = "left"; const words = chars.slice(0, n).join(""), room = w - s * 3.2, k = Math.min(1, room / Math.max(1, ctx.measureText(l.text).width)); ctx.save(); ctx.translate(x + s * 2.2, y + h / 2 + s * 0.04); ctx.scale(k, k); ctx.fillText(words, 0, 0); if (!still && (n < chars.length || Math.floor(age * 2) % 2)) ctx.fillRect(ctx.measureText(words).width + s * 0.1, -s * 0.55, s * 0.07, s * 1.1); ctx.restore(); return [x, y, w, h];
  },
  pin({ ctx, W, H, u, p, st, l, age, still }) { // a map pin that drops, with rings and a label
    const x = l.x * W, y = l.y * H, r = u * 0.055, e = still ? 1 : clamp(age / 0.5), lift = (1 - (e < 1 ? back(e) : 1)) * H * 0.25, after = age - 0.45;
    for (let i = 0; i < 2; i++) { const k = still ? 0.35 + i * 0.35 : after > 0 ? ((after * 0.6 + i / 2) % 1) : -1; if (k < 0) continue; ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, y, r * (0.6 + k * 2.6), r * (0.25 + k * 1.05), 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = Math.min(1, e * 2); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 24; ctx.fillStyle = "#fff"; const cy = y - r * 2.1 - lift; ctx.beginPath(); ctx.arc(x, cy, r, Math.PI * 0.86, Math.PI * 2.14); ctx.quadraticCurveTo(x + r * 0.55, cy + r * 1.1, x, cy + r * 2.1); ctx.quadraticCurveTo(x - r * 0.55, cy + r * 1.1, x - r * 0.905, cy + r * 0.42); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = "#c8174f"; ctx.beginPath(); ctx.arc(x, cy, r * 0.42, 0, 7); ctx.fill();
    const s = l.size || ROLE_SIZE.pin, le = still ? 1 : ease((age - 0.5) / 0.4); ctx.font = layerFont(p, l).css(s); const lines = wrap(ctx, l.text, W * 0.7), tw = Math.max(...lines.map((q) => ctx.measureText(q).width)), lh = s * 1.25, bw = tw + s * 1.3, bh = lines.length * lh + s * 0.8, bx = clamp(x - bw / 2, W * 0.04, W * 0.96 - bw), by = cy - r * 1.5 - bh;
    ctx.globalAlpha = le; pill(ctx, bx, by + (1 - le) * 24, bw, bh, s * 0.45, "rgba(255,255,255,.96)"); ctx.fillStyle = "#2a1218"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; lines.forEach((q, i) => ctx.fillText(q, bx + bw / 2, by + (1 - le) * 24 + s * 0.4 + lh * (i + 0.52))); return [Math.min(bx, x - r), by, Math.max(bw, r * 2), y - by];
  },
  cards({ ctx, W, H, u, l, age, t, still, pic }) { // photos that glide past in a gentle arc
    const n = l.pics?.length || 0, w = u * 0.34 * (l.scale || 1), h = w * 1.35, step = w * 1.14, y = l.y * H, span = Math.max(n, 1) * step, drift = still ? 0 : t * w * 0.32, show = n || 3;
    for (let i = 0; i < show; i++) { let x = (i - (show - 1) / 2) * step - drift; const loop = Math.max(span, W + step * 1.2); if (n > 2) x = ((((x + loop / 2) % loop) + loop) % loop) - loop / 2; const e = still ? 1 : clamp((age - i * 0.1) / 0.4), q = x / W, cy = y + q * q * H * 0.09 + (1 - ease(e)) * H * 0.2;
      ctx.save(); ctx.globalAlpha = Math.min(1, e * 2); ctx.translate(l.x * W + x, cy); ctx.rotate(q * 0.3); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 36; pill(ctx, -w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 30, "#fff"); ctx.shadowColor = "transparent"; cover(ctx, pic(i), -w / 2, -h / 2, w, h, 24); ctx.restore(); }
    return [W * 0.04, y - h / 2, W * 0.92, h];
  },
  spot({ ctx, W, H, u, p, l, age, still, pic }) { // a close-up tied to a spot in the main picture
    const s = u * 0.3 * (l.scale || 1), x = l.x * W, y = l.y * H, tx = (l.tx ?? 0.5) * W, ty = (l.ty ?? 0.6) * H, a = still ? 1 : ease(age / 0.3), b = still ? 1 : ease((age - 0.25) / 0.35), c = still ? 1 : clamp((age - 0.5) / 0.35), m = u * 0.035;
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 6; ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 14; ctx.globalAlpha = a; ctx.strokeRect(tx - m * a, ty - m * a, m * 2 * a, m * 2 * a); if (b > 0) { ctx.beginPath(); ctx.moveTo(tx, ty + (y > ty ? m : -m)); ctx.lineTo(tx + (x - tx) * b, ty + (y - ty) * b); ctx.stroke(); }
    if (c > 0) { ctx.globalAlpha = Math.min(1, c * 2); ctx.translate(x, y); ctx.scale(0.7 + 0.3 * back(c), 0.7 + 0.3 * back(c)); pill(ctx, -s / 2 - 6, -s / 2 - 6, s + 12, s + 12, 18, "#fff"); ctx.shadowColor = "transparent"; cover(ctx, pic(0), -s / 2, -s / 2, s, s, 12);
      if (l.text) { const f = ROLE_SIZE.spot; ctx.font = layerFont(p, l).css(l.size || f); ctx.textAlign = "center"; ctx.textBaseline = "middle"; const tw = ctx.measureText(l.text).width + 36, th = (l.size || f) * 1.7; pill(ctx, -tw / 2, s / 2 - th / 2, tw, th, th / 2, "#fff"); ctx.fillStyle = "#2a1218"; ctx.fillText(l.text, 0, s / 2 + 2); } }
    return [x - s / 2, y - s / 2, s, s];
  },
};
export function thumb(canvas, p, scene, media, width = 270, pic = null, at = null) {
  const f = FORMATS[p.format]; canvas.width = width; canvas.height = Math.round((width * f.h) / f.w);
  const c = canvas.getContext("2d"); c.scale(width / f.w, width / f.w);
  draw(c, p, scene, at ?? Math.min(1.2, scene.dur / 2), media, { still: true, thumb: at == null, pic });
}
