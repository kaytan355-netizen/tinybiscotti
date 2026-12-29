// Small moving samples of each editing style and effect, drawn by the same code as the real video. Only the chosen one, or the one being pointed at, moves.
import { FORMATS, STYLES } from "./data.js"; import { startEffect } from "./effects.js"; import { draw, loadFonts, total, sceneAt } from "./engine.js";
const w = (role, text, y, more = {}) => ({ id: role + y, role, text, y, x: 0.5, align: "center", anim: "rise", ...more }), moving = { anim: "words", look: "kinetic", size: 118 };
const SAMPLES = {
  "clean-explainer-v1": ["editorial", [2.6, "window", w("key", "Room to grow", 0.4, { size: 190 }), w("small", "one clear idea", 0.62, { size: 84 })]],
  "presenter-v1": ["showtime", [2.2, "sun", w("title", "Street name", 0.35, { size: 230 }), w("caption", "*look* at this", 0.7, moving)], [2.4, "arch", w("fill", "6 cars", 0.3, { size: 560, pics: [] }), w("sketch", "", 0.76, { what: "car", many: 2 })]],
  "rooms-v1": ["roombyroom", [2.8, "window", w("stack", "this is\n*WHAT YOU GET*\n~at home~", 0.36, { size: 100 })], [2.4, "arch", w("typed", "living area", 0.34, { size: 165, arrow: true, tx: 0.68, ty: 0.68 })]],
  "quick-tour-v1": ["clean", [0.9, "arch", w("key", "Kitchen", 0.5, { size: 220, anim: "pop" })], [0.9, "sun", w("key", "Bedroom", 0.5, { size: 220, anim: "pop" })], [0.9, "window", w("key", "Balcony", 0.5, { size: 220, anim: "pop" })]],
  "storyteller-v1": ["editorial", [3.4, "sun", w("small", "They almost\ngave up looking.", 0.5, { size: 124, anim: "words" })]],
};
SAMPLES["show-v1"] = ["showtell", [2.4, "sun", w("wall", "", 0.2, { pics: [] }), w("caption", "*look* at this", 0.72, moving)], [2.2, "arch", w("crayon", "HOME", 0.42, { scale: 1.1 })], [2.6, "window", w("points", "Before you buy\nCheck the light\nWalk the area", 0.3)]];
const sample = (role) => ({ high: true, format: "reel", style: STYLES.find((s) => s.id === "showtell"), scenes: [{ dur: 3.4, backdrop: "arch", layers: [{ ...startEffect(role === "float" ? "sketch" : role), ...(role === "float" ? { what: "sofa", x: 0.5, y: 0.35, scale: 1.4 } : {}), id: "x", ...(["cards"].includes(role) ? { y: 0.5 } : {}) }] }] });
const project = (id) => { if (!SAMPLES[id]) return sample(id); const [style, ...scenes] = SAMPLES[id]; return { format: "reel", style: STYLES.find((s) => s.id === style) || STYLES[0], scenes: scenes.map(([dur, backdrop, ...layers]) => ({ dur, backdrop, layers })) }; };
let run = 0;
/** Draws a sample on every canvas in `box`, then plays one at a time until the panel is redrawn. */
export async function playSamples(box) {
  const mine = ++run, { w: W } = FORMATS.reel, items = [...box.querySelectorAll("[data-sample]")].map((b) => ({ b, c: b.querySelector("canvas"), p: project(b.dataset.sample) })); if (!items.length) return;
  const paint = ({ c, p }, t) => { const g = c.getContext("2d"), at = sceneAt(p, t); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.scale(c.width / W, c.width / W); if (!p.high) g.translate(0, (c.height * W) / c.width / 2 - FORMATS.reel.h / 2); draw(g, p, at.scene, at.t, null, {}); }, rest = (x) => paint(x, x.p.scenes[0].dur * 0.8);
  for (const x of items) { const k = Math.min(2, devicePixelRatio || 1); x.c.width = 100 * k; x.c.height = 124 * k; rest(x); } await Promise.all(items.map((x) => loadFonts(x.p))); if (mine !== run) return; items.forEach(rest);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let point = null, now = null, from = 0, last = 0; for (const x of items) { x.b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") point = x; }); x.b.addEventListener("pointerleave", () => (point = null)); x.b.addEventListener("focus", () => (point = x)); x.b.addEventListener("blur", () => (point = null)); }
  const step = (ms) => { if (mine !== run || !items[0].c.isConnected) return; requestAnimationFrame(step); if (ms - last < 32) return; last = ms; const x = point || items.find((i) => i.b.getAttribute("aria-pressed") === "true" || i.b.dataset.swap === "0"); if (x !== now) { if (now) rest(now); now = x; from = ms; } if (x) paint(x, ((ms - from) / 1000) % total(x.p)); }; requestAnimationFrame(step);
}
