// Asks Claude for hooks, edit plans and post ideas. The answers are checked in plan.js before anything is used.
import { clipsOf, linesOf } from "./plan.js"; import { tidyLines } from "./tidy.js"; import { pauseLimit } from "./brief.js";
import { loadMedia } from "./player.js";
let ask;
export const assistant = () => (ask ??= window.claude?.use ? window.claude.use("sample").catch(() => null) : Promise.resolve(null));
const SAY = { not_granted: "tinybiscotti wasn't allowed to help on this page. Reload the page to be asked again.", rate_limited: "tinybiscotti is busy or you've reached your usage limit. Try again in a little while.", session_expired: "Your sign-in has run out. Reload this page, sign in, then try again.", invalid_json: "tinybiscotti's answer came back garbled. Try again.", refused: "tinybiscotti declined this one. Try changing the facts or the words.", prompt_too_large: "There is too much speech here for one go. Use fewer clips.", sampling_disabled: "tinybiscotti isn't available on this account." };
export const why = (e) => SAY[e?.code] || (e instanceof Error ? e.message : "Something went wrong reaching tinybiscotti. Try again.");

/** One small still per clip, so Claude can see what the b-roll shows. */
export async function frame(m, at = Math.min((m.length || 2) / 2, 5), size = 640) {
  const el = await loadMedia(m, m.kind === "video" ? at : 0), w = el?.videoWidth || el?.naturalWidth, h = el?.videoHeight || el?.naturalHeight; if (!w) return null;
  const k = Math.min(1, size / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(el, 0, 0, c.width, c.height);
  if (el.play) { el.removeAttribute("src"); el.load(); }
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.8));
}
/** Everything a plan needs. Pauses, "um"s and stutters are taken out of the words here, so no plan can bring them back. With `alone` it carries on when tinybiscotti can't be reached. */
export async function gather(p, onStep, signal, alone = false) {
  const clips = clipsOf(p), { lines, cut } = tidyLines(linesOf(p), p.quiet, { gap: pauseLimit(p.asked) }), frames = [], images = [], sample = await assistant(); if (!sample && !alone) throw new Error("tinybiscotti can't be reached from here. Open your studio from its own link.");
  const max = sample && (await sample.limits().catch(() => null))?.images?.maxCount || 0;
  for (const c of clips.slice(0, max)) { if (signal.aborted) return null; onStep("Looking at your clips"); const b = await frame(c.media); if (b) { frames.push(c.id); images.push(b); } }
  const spoken = lines.map((l) => l.text).join(" ");
  return { clips, lines, cut, frames, images, facts: p.facts || "", source: spoken + " " + (p.facts || "") };
}
export async function claude(prompt, images, signal) {
  const sample = await assistant(); if (!sample) throw new Error("tinybiscotti can't be reached from here."); return sample.json(prompt, { signal, cache: false, ...(images.length ? { images } : {}) });
}
