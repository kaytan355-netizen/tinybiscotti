// Effects follow the voice. An effect someone adds takes its words from what is being said at that moment, arrives with them, and leaves when they've been said.
import { findSaid, unstar, wordTimes } from "./motion.js"; import { sellingWords } from "./phrases.js"; import { effect } from "./effects.js";
const r2 = (n) => +n.toFixed(2), LISTS = ["glass", "points", "ticks"], TIMED = ["wall", "folder", "orbit", "cards", "band", "spot", "float", "mono", "sketch", "map", "pick", "comment", "popups", "slidepics", "floaties"];
const SAMPLES = { key: "Big word", small: "small words" }, HAS_NUMBER = /^(?!district)(?:.*[^\w])?(?:\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b)/i, SMALL = /^(?:a|an|the|and|or|but|so|to|of|in|on|at|for|with|that|this|is|are|was|we|you|i|it|they|he|she|have|has|had|your|our|my|as|by|from|also|just|then|here|there|which|where|when|who|can|will|be|do|does|if|not|no|all|into|these|those|its|it's|been|very|really)$/i;
/** What is said in a scene, in seconds from the start of its clip. Captions win, because someone may have corrected them. */
export function saidIn(s, lines = []) {
  if (!s?.media) return []; const from = s.start || 0, to = from + s.dur, own = (s.layers || []).filter((l) => l.cues && l.clip === s.media.id).flatMap((l) => l.cues), all = own.length ? own : lines.filter((l) => l.media === s.media.id).map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]);
  return all.filter((c) => c[1] > from + 0.05 && c[0] < to - 0.05).sort((a, b) => a[0] - b[0]);
}
/** Splits speech into thoughts: a sentence, or what comes between two pauses. None is longer than about six seconds. */
export function thoughts(cues) {
  const out = []; for (const c of cues) { const last = out.at(-1), z = last?.at(-1); last && c[0] - z[1] < 0.6 && !/[.!?]["']?$/.test(unstar(z[2]).trim()) && c[1] - last[0][0] < 6 ? last.push(c) : out.push([c]); } return out;
}
const near = (list, t, a, z) => list.reduce((best, x) => { const d = t < a(x) ? a(x) - t : t > z(x) ? t - z(x) : 0; return !best || d < best.d - 0.01 ? { x, d } : best; }, null)?.x;
/** The selling phrases in some speech, with the times they are said. */
const phrases = (cues) => sellingWords(cues).map((h) => { const hit = findSaid(cues.slice(h.cue, h.last + 1), h.text); return hit && { ...hit, level: h.level }; }).filter(Boolean);
/** A few plain words from one caption line, for when nothing in it sells. */
function plainWords(c, t) {
  const at = wordTimes(c), list = unstar(c[2]).split(/\s+/).filter(Boolean).map((w, i) => ({ w, at: at[i], end: at[i + 1] ?? c[1] })), bare = (x) => x.w.replace(/[^\p{L}\p{N}'-]/gu, "");
  while (list.length > 1 && SMALL.test(bare(list[0]))) list.shift(); while (list.length > 1 && SMALL.test(bare(list.at(-1)))) list.pop();
  const now = Math.max(0, list.findIndex((x) => x.end > t)), from = Math.max(0, Math.min(now, list.length - 4)), keep = list.slice(from, from + 4); return { at: keep[0].at, end: keep.at(-1).end, text: keep.map((x) => x.w).join(" ").replace(/[.,!?;:]+$/, "") };
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** The words an effect shows for a spoken phrase, in the shape that effect needs. */
function wording(role, hit, thought) {
  const said = thought.map((c) => unstar(c[2])).join(" "), low = said.toLowerCase(), k = low.indexOf(hit.text.toLowerCase()), clean = (t) => t.trim().replace(/[.,!?;:]+$/, ""), after = k < 0 ? [] : clean(said.slice(k + hit.text.length).split(/[.,!?;:]/)[0]).split(/\s+/).filter(Boolean).slice(0, 2), before = k < 0 ? [] : said.slice(0, k).split(/[.,!?;:]/).at(-1).trim().split(/\s+/).filter(Boolean).slice(-3);
  while (after.length && SMALL.test(after.at(-1))) after.pop(); const next = after.length && !SMALL.test(after[0]) ? after.join(" ") : "";
  if (role === "point") return [hit.text.toUpperCase(), next].filter(Boolean).join("\n"); if (role === "window") return [before.join(" "), hit.text.toUpperCase()].filter(Boolean).join("\n") + (before.length ? "" : "\n ");
  const figure = /^(.+ (?:of|to|is) )(\S*\d.*)$/i.exec(hit.text); // "land size of *3552 square feet*": the figure is the big part
  if (role === "mix") return [before.join(" "), figure ? `${figure[1]}*${figure[2]}*` : `*${hit.text}*`, next].filter(Boolean).join(" "); if (role === "stack") return [before.join(" "), `*${hit.text}*`, next].filter(Boolean).join("\n");
  return ["crayon", "slide", "blink", "outline"].includes(role) ? hit.text.toUpperCase() : hit.text;
}
const setTime = (l, s, from, to, least) => { const at = r2(Math.min(Math.max(0, from), Math.max(0, s.dur - 0.5))), end = r2(Math.max(at + least, to)); if (at > 0.02) l.delay = at; else delete l.delay; if (end < s.dur - 0.05) l.until = end; else l.until = r2(s.dur - 0.02); delete l.path; };
export const isSample = (l) => l.text === (SAMPLES[l.role] ?? effect(l.role)?.[1]?.text);
/** Fits an effect to the voice at `t` seconds into its scene. With `words`, it also says what is being said there. Returns { said, note }. */
export function followVoice(l, s, t, { lines = [], words = isSample(l) } = {}) {
  const cues = saidIn(s, lines), start = s.start || 0; l.auto = true; if (!cues.length) { l.auto = "wait"; setTime(l, s, t, t + 2.5, 0.5); return { said: "" }; }
  if (!cues.some((c) => c[0] - start - t < 2 && t - (c[1] - start) < 2)) { setTime(l, s, t, t + 2.5, 0.5); return { said: "", note: "Nobody is talking here, so this shows for a few seconds. Change its words below." }; }
  const list = thoughts(cues), now = start + t, first = (x) => x[0][0], last = (x) => x.at(-1)[1]; let th = near(list, now, first, last), note = "";
  if (!words || TIMED.includes(l.role)) { const own = l.text && !isSample(l) && nearestSaid(cues, l.text, now, start, s.dur), a = own ? own.at : Math.min(now, last(th) - 1.2), to = own ? own.end + 0.35 : last(th) + 0.2; setTime(l, s, Math.max(own ? 0 : first(th) - start, a - start), Math.min(to - start, a - start + 6), ["wall", "orbit", "folder", "map", "pick", "popups", "slidepics", "floaties"].includes(l.role) ? 2.2 : 1.2); if (own) l.say = own.text; return { said: own?.text || "" }; }
  const busy = (h) => (s.layers || []).some((o) => o !== l && o.role !== "caption" && !o.cues && h.at - start < (o.until ?? s.dur) && h.end - start > (o.delay || 0)); let found = phrases(th);
  if (found.length && found.every(busy)) { const free = phrases(cues).filter((h) => !busy(h) && Math.abs(h.at - now) < 5); if (free.length) { found = free; th = near(list, near(free, now, (x) => x.at, (x) => x.end).at, first, last); } }
  if (l.role === "fill") { found = found.filter((h) => HAS_NUMBER.test(h.text)); if (!found.length) { const far = phrases(cues).filter((h) => HAS_NUMBER.test(h.text) && h.at >= start && h.at < start + s.dur - 0.5), h = near(far, now, (x) => x.at, (x) => x.end); if (h) { found = [h]; th = near(list, h.at, first, last); note = `Moved to where you say "${h.text}".`; } else { l.role = "title"; delete l.pics; note = "Nobody says a number here, so this is a stretch title instead."; found = phrases(th); } } }
  found = found.filter((h) => h.at >= start - 0.05 && h.at < start + s.dur - 0.4); const best = [...found].sort((a, b) => { const d = (h) => (now < h.at ? h.at - now : now > h.end ? now - h.end : 0) - h.level * 0.4 + (busy(h) ? 6 : 0); return d(a) - d(b); })[0];
  const hit = best || plainWords(near(th, now, (c) => c[0], (c) => c[1]), now); l.say = hit.text;
  if (LISTS.includes(l.role) && found.length > 1) { const some = found.slice(0, 4); l.text = some.map((h) => cap(h.text)).join("\n"); setTime(l, s, some[0].at - start, some.at(-1).end - start + 0.5, 1.6); return { said: hit.text, note }; }
  l.text = LISTS.includes(l.role) ? cap(hit.text) : l.role === "fill" ? hit.text.replace(/^(?:just|only|over|under|about|almost|nearly|from|up to|for|with) /i, "") : wording(l.role, hit, th); if (l.size) l.size = Math.min(l.size, 132);
  setTime(l, s, hit.at - start, hit.end - start + 0.35, 1.2); return { said: hit.text, note };
}
/** Where some words are said, nearest to a moment, trying the big part first. */
function nearestSaid(cues, text, now, start, dur) {
  const tries = [...new Set([text.replace(/\n/g, " "), ...(/\*([^*]+)\*/.exec(text)?.slice(1) || []), ...text.split("\n")].map((x) => x.replace(/[*~]/g, "").trim()).filter(Boolean))];
  for (const x of tries) { const hits = []; let h, after = -1; while ((h = findSaid(cues, x, after))) { hits.push(h); after = h.at; } const ok = hits.filter((q) => q.at >= start - 0.05 && q.at < start + dur - 0.3); if (ok.length) return near(ok, now, (q) => q.at, (q) => q.end); } return null;
}
/** After someone types new words into an effect: moves it to where they're said. Times set by hand are left alone. */
export function moveToWords(l, s, lines = []) {
  if (!l || l.auto === false || l.cues || l.role === "caption") return ""; const cues = saidIn(s, lines), start = s.start || 0, hit = cues.length && l.text && nearestSaid(cues, l.text, start + (l.delay || 0), start, s.dur); if (!hit || hit.text === l.say) return ""; l.say = hit.text; l.auto = true; setTime(l, s, hit.at - start, hit.end - start + 0.35, 1.2); return hit.text;
}
/** Finds effects that would hang about while the talk moves on, and gives them the voice's timing. Returns how many it changed. */
export function settle(scenes, lines = []) {
  let n = 0; for (const s of scenes) { if (s.hook || s.end || !s.media) continue; if (!saidIn(s, lines).length) continue;
    for (const l of s.layers || []) { if (l.role === "caption" || l.cues || l.auto === false) continue; const stays = !l.until && s.dur - (l.delay || 0) > 4; if (!stays && l.auto !== "wait") continue; followVoice(l, s, l.delay || 0, { lines }); n++; } } return n;
}
