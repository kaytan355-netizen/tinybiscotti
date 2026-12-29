// Draws a project onto a canvas. The preview, the thumbnails and the exported file all use this.
import { FORMATS, ROLE_SIZE } from "./data.js";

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
export function layerFont(p, l) {
  const s = p.style, key = l.role === "key";
  const family = l.font || (key ? s.head : s.body), px = l.size || ROLE_SIZE[l.role];
  const weight = l.font ? 700 : key ? s.headWeight : s.bodyWeight, italic = l.italic ?? (key && s.italic);
  return { px, css: (size) => `${italic ? "italic " : ""}${weight} ${size}px "${family}", "Noto Sans SC", sans-serif` };
}
export const loadFonts = (p) => Promise.all(p.scenes.flatMap((s) => s.layers.map((l) => document.fonts.load(layerFont(p, l).css(40), l.text || "a").catch(() => {}))));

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
function spoken(cues, at) { // each line stays up through a short pause, then clears
  let i = cues.length - 1; while (i >= 0 && cues[i][0] > at + 0.02) i--;
  return i >= 0 && at < Math.min(cues[i][1] + 0.6, cues[i + 1]?.[0] ?? Infinity) ? cues[i][2] : "";
}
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

/** Draws one moment. Returns the text boxes so the editor can select and drag them. */
export function draw(ctx, p, scene, t, media, opt = {}) {
  const { w: W, h: H } = FORMATS[p.format], st = p.style, boxes = [];
  ctx.save();
  backdrop(ctx, W, H, scene, st);
  const mw = media && (media.videoWidth || media.naturalWidth), mh = media && (media.videoHeight || media.naturalHeight);
  const inT = opt.still ? 1 : t / 0.3;
  if (mw) {
    let k = Math.max(W / mw, H / mh);
    if (scene.fit === "whole") k = Math.min(W / mw, H / mh);
    if (scene.motion === "in") k *= 1 + 0.08 * (t / scene.dur);
    if (scene.motion === "out") k *= 1.08 - 0.08 * (t / scene.dur);
    if (scene.enter === "zoom") k *= 1 + 0.18 * (1 - ease(inT));
    const px = scene.focusX ?? 0.5, py = scene.focusY ?? 0.5;
    ctx.drawImage(media, (W - mw * k) * px, (H - mh * k) * py, mw * k, mh * k);
    if (scene.dim) { ctx.fillStyle = `rgba(15,8,10,${scene.dim})`; ctx.fillRect(0, 0, W, H); }
  }
  const items = [];
  for (const l of scene.layers) {
    let text = l.text, a = 1, dy = 0;
    if (l.anim === "words" && timed(scene, l)) text = spoken(l.cues, (scene.start || 0) + t);
    else if (l.anim === "words") {
      const c = captionChunks(text); text = c[Math.min(c.length - 1, Math.floor((t / scene.dur) * c.length))] || "";
    } else if (l.anim !== "none" && !opt.still) { const e = ease((t - (l.delay || 0)) / 0.45); a = e; dy = l.anim === "rise" ? (1 - e) * 46 : 0; }
    if (!text) continue;
    const f = layerFont(p, l), size = f.px, lh = size * (l.role === "key" ? 1.06 : 1.22), sub = l.second ? size * 0.7 : 0;
    ctx.font = f.css(size);
    const lines = wrap(ctx, text, W * 0.84), tw = Math.max(...lines.map((x) => ctx.measureText(x).width));
    items.push({ l, a, dy, f, size, lh, sub, lines, tw, h: lines.length * lh + (sub ? sub * 1.35 : 0), y: l.y * H });
  }
  const pile = items.filter((x) => x.l.stack);
  if (pile.length > 1) {
    const gap = Math.min(W, H) * (st.box ? 0.05 : 0.012), all = pile.reduce((n, x) => n + x.h, gap * (pile.length - 1));
    let y = Math.max(pile.reduce((n, x) => n + x.y, 0) / pile.length - all / 2, H * 0.05);
    for (const x of pile) { x.y = y + x.h / 2; y += x.h + gap; }
  }
  for (const { l, a, dy, f, size, lh, sub, lines, tw, h, y: mid } of items) {
    ctx.font = f.css(size); ctx.textBaseline = "middle"; ctx.textAlign = l.align || "center";
    const x = l.x * W, y = mid + dy, top = y - h / 2;
    const left = l.align === "left" ? x : l.align === "right" ? x - tw : x - tw / 2, pad = st.box ? size * 0.32 : 0;
    ctx.globalAlpha = a;
    if (st.box) { ctx.fillStyle = "rgba(255,255,255,.93)"; ctx.beginPath(); ctx.roundRect(left - pad, top - pad * 0.6, tw + pad * 2, h + pad * 1.2, size * 0.16); ctx.fill(); }
    if (st.shadow) { ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = size * 0.2; ctx.shadowOffsetY = size * 0.025; }
    ctx.fillStyle = l.color || (l.accent ? st.accent : st.text);
    lines.forEach((s, i) => ctx.fillText(s, x, top + lh * (i + 0.52)));
    if (sub) { ctx.font = `600 ${sub}px "Noto Sans SC", "Inter", sans-serif`; ctx.fillText(l.second, x, top + lines.length * lh + sub * 0.75); }
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.globalAlpha = 1;
    boxes.push({ id: l.id, mid: mid / H, x: left - 24, y: top - 16, w: tw + 48, h: h + 32 });
  }
  if (scene.enter === "fade" && inT < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - ease(inT)})`; ctx.fillRect(0, 0, W, H); }
  if (opt.guide && FORMATS[p.format].safe) {
    ctx.fillStyle = "rgba(214,31,92,.22)";
    ctx.fillRect(0, 0, W, 250); ctx.fillRect(0, H - 400, W, 400); ctx.fillRect(W - 150, 250, 150, H - 650);
  }
  const sel = opt.selected && boxes.find((b) => b.id === opt.selected);
  if (sel) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 9; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h); ctx.strokeStyle = "#d61f5c"; ctx.lineWidth = 5; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h); }
  ctx.restore();
  return boxes;
}
export function thumb(canvas, p, scene, media, width = 270) {
  const f = FORMATS[p.format]; canvas.width = width; canvas.height = Math.round((width * f.h) / f.w);
  const c = canvas.getContext("2d"); c.scale(width / f.w, width / f.w);
  draw(c, p, scene, Math.min(1.2, scene.dur / 2), media, { still: true });
}
