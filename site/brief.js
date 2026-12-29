// What someone asked for when they added their footage, turned into settings the studio understands. The full words also go to tinybiscotti.
export const FEELS = { fast: "Fast paced", more: "More animations", calm: "Calm and elegant", best: "Only the best bits", pauses: "Keep my pauses" };
const SAYS = { fast: /\b(?:fast|faster|quick|quicker|snappy|punchy|energetic|upbeat|hype)\b/i, more: /\b(?:more|lots of|plenty of|extra|add|many)\b[^.,;]{0,20}\b(?:animations?|effects?|transitions?|motion|graphics)\b/i, calm: /\b(?:calm|slow|slower|elegant|luxur\w+|classy|gentle|cinematic|relaxed)\b/i, best: /\b(?:best (?:bits|parts)|highlights?|short and sweet|only the best)\b/i, pauses: /\b(?:keep|leave)\b[^.,;]{0,20}\bpauses?\b/i }, LESS = /\b(?:no|less|fewer|without|minimal|not too many)\b[^.,;]{0,20}\b(?:animations?|effects?)\b/i, NOT = /\b(?:not|don't|dont|never|isn't|too|less)\s+(?:\w+\s+)?$/i;
/** Reads the picked buttons and the typed words. Returns { text, pace, pauses, amount, target, trio }; anything not asked for is left out. */
export function readBrief(picks = [], typed = "") {
  const words = String(typed).replace(/\s+/g, " ").trim().slice(0, 400), asked = (k) => { if (picks.includes(k)) return true; const m = SAYS[k].exec(words); return !!m && !NOT.test(words.slice(0, m.index)); }, out = { text: [...picks.map((k) => FEELS[k]).filter(Boolean), words].filter(Boolean).join(". ") };
  const calm = asked("calm"), fast = asked("fast") && !picks.includes("calm") || picks.includes("fast"), long = /\b(\d{1,3})\s*(?:s|secs?|seconds?)\b/i.exec(words), mins = /\b(?:a|one|1)[ -]minute\b/i.test(words);
  if (fast) out.pace = "fast"; else if (calm) out.pace = "calm"; if (asked("pauses")) out.pauses = true;
  if (LESS.test(words)) out.amount = "few"; else if (asked("more")) out.amount = "lots"; else if (out.pace === "calm") out.amount = "few";
  const want = long ? +long[1] : mins ? 60 : 0; if (want >= 10) out.target = [15, 30, 45, 60].reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)); else if (asked("best")) out.target = 30;
  if (out.pace === "fast") out.trio = ["grand-v1", "quick-tour-v1", "presenter-v1"]; else if (out.pace === "calm") out.trio = ["grand-v1", "rooms-v1", "storyteller-v1"]; return out;
}
/** How long a silence may be before it is cut, in seconds. */
export const pauseLimit = (b) => (b?.pauses ? 1.5 : b?.pace === "fast" ? 0.32 : 0.42);
/** An editing style at the pace someone asked for. */
export const atPace = (style, b) => (b?.pauses ? { ...style, gap: Math.max(style.gap, 1.5) } : b?.pace === "fast" ? { ...style, gap: Math.min(style.gap, 0.3) } : style);
