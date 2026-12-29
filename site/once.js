// Words show once. When an effect shows what is being said, the caption gives those words up, and so do captions that are already part of the video.
import { findSaid, starWords, wordTimes } from "./motion.js";
const kept = new WeakMap(), r2 = (n) => +n.toFixed(2);
/** When each effect's words are said: [[from, to]] in seconds of the clip. */
export function takenOver(s) {
  const cap = (s.layers || []).filter((l) => l.role === "caption" && l.cues), fx = (s.layers || []).filter((l) => l.role !== "caption" && !l.cues && l.text); if (!cap.length || !fx.length) return [];
  const sign = [s.start, s.dur, ...cap.map((l) => l.text), ...fx.map((l) => [l.text, l.delay, l.until])].join("|"), old = kept.get(s); if (old?.sign === sign) return old.out;
  const from = s.start || 0, cues = cap.flatMap((l) => l.cues).sort((a, b) => a[0] - b[0]), out = []; for (const l of fx) {
    const a = from + (l.delay || 0) - 0.7, z = from + Math.min(s.dur, l.until ?? s.dur) + 0.3; for (const line of String(l.text).split("\n")) { if (!line.trim()) continue; const whole = line.replace(/[*~|]/g, " "); let hit = findSaid(cues, whole, a - 0.01); if (!hit) { const main = /\*([^*]+)\*/.exec(line); hit = main && findSaid(cues, main[1], a - 0.01); } if (hit && hit.at < z) out.push([hit.at, hit.end]); }
  }
  out.sort((a, b) => a[0] - b[0]); kept.set(s, { sign, out }); return out;
}
/** A caption line without the words an effect shows. What's left stays only if it still reads as a phrase; otherwise the line goes. */
export function withoutTaken(cue, taken) {
  if (!taken.length || !taken.some(([a, b]) => a < cue[1] && b > cue[0] - 0.02)) return cue; const at = wordTimes(cue), list = starWords(cue[2]).map((x, i) => ({ ...x, at: at[i] ?? cue[0] })), gone = list.map((x) => taken.some(([a, b]) => x.at >= a - 0.03 && x.at < b - 0.02)); if (!gone.includes(true)) return cue;
  const first = gone.indexOf(true), last = gone.lastIndexOf(true), head = list.slice(0, first), tail = list.slice(last + 1), left = tail.length > head.length ? tail : head; if (left.length < 3 && !/^welcome$/i.test(left[0]?.w)) return null; // "Welcome to" stays, under the name of the place
  return [left === head ? cue[0] : left[0].at, left === head ? r2(Math.max(cue[0] + 0.3, list[first].at - 0.05)) : cue[1], left.map((x) => (x.strong ? `*${x.w}*` : x.w)).join(" "), left.map((x) => x.at).join(" ")];
}
const lines = new WeakMap();
export function cuesLeft(l, taken) { if (!taken.length) return l.cues; const old = lines.get(l.cues); if (old?.taken === taken) return old.out; const out = l.cues.map((c) => withoutTaken(c, taken)).filter(Boolean); lines.set(l.cues, { taken, out }); return out; }
