// Cleans up raw speech before anything is planned: silences, "um"s, repeated words and false starts go. It works on the sound and the time of each word, never on what is meant.
import { saidBy, wordTimes, unstar } from "./motion.js";
const r2 = (n) => +n.toFixed(2);
/** The silences in some sound (one number per sample): [[from, to]], in seconds. What counts as silent depends on how noisy the room is. */
export function silences(audio, rate = 16000, least = 0.28) {
  const step = Math.round(rate * 0.02), n = Math.floor(audio.length / step), loud = new Float32Array(n); if (n < 10) return [];
  for (let i = 0; i < n; i++) { let sum = 0; for (let k = i * step; k < (i + 1) * step; k++) sum += audio[k] * audio[k]; loud[i] = 10 * Math.log10(sum / step + 1e-9); }
  const order = [...loud].sort((a, b) => a - b), floor = order[Math.floor(n * 0.1)], voice = order[Math.floor(n * 0.93)]; if (voice - floor < 9) return []; // a steady noise all through, so nothing can be told apart
  const line = floor + (voice - floor) * 0.38, out = []; let from = -1, noise = 0;
  for (let i = 0; i <= n; i++) { const quiet = i < n && loud[i] < line; if (quiet) { if (from < 0) from = i; noise = 0; } else if (from >= 0 && (++noise > 3 || i === n)) { const to = i - noise + 1; if ((to - from) * 0.02 >= least) out.push([r2(from * 0.02), r2(to * 0.02)]); from = -1; noise = 0; } } // a click of up to 0.06 seconds doesn't end a silence
  return out;
}
const bare = (w) => unstar(w).toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']/gu, ""), FILLER = /^(?:u+m+|u+h+|e+r+m*|h+m+|a+h+m|mm+)$/, MEANT = /^(?:very|really|so|no|yes|bye|ha|many|much|more|way|far|long|big|knock|tsk|\d+)$/;
const SMALL = /^(?:a|an|the|and|or|but|so|to|of|in|on|at|for|with|that|this|is|are|was|we|you|i|it|as|like|then|also|just|well|okay|ok|right|here|there|now|because|which|have|has|can)$/, ends = (w) => /[.!?。！？]["')]*$/.test(unstar(w));
/** Takes the lines of a project and gives back clean ones: { lines, cut } where cut is the seconds taken out. `quiet` has the silences of each clip, by its id. A line with `jump` had words taken out just before it, so it never plays on from the one before. */
export function tidyLines(lines, quiet = {}, { gap = 0.42 } = {}) {
  const out = [], clips = [...new Set(lines.map((l) => l.media))]; let cut = 0;
  for (const id of clips) {
    const own = lines.filter((l) => l.media === id), hush = quiet[id] || [], words = own.flatMap((l, li) => { const at = wordTimes([l.s, l.e, l.text, l.w]), list = l.text.split(/\s+/).filter(Boolean); return list.map((w, k) => ({ w, li, at: at[k] ?? l.s, next: at[k + 1] ?? l.e })); });
    words.forEach((x, i) => { const inside = hush.find(([a, b]) => x.at > a - 0.1 && x.at < b - 0.05); if (inside && inside[1] < (words[i + 1]?.at ?? Infinity) + 0.3) x.at = r2(inside[1] - 0.03); }); // a word heard in a silence, or a hair before it, really starts when the silence ends
    for (let i = 1; i < words.length; i++) if (words[i].at < words[i - 1].at) words[i].at = words[i - 1].at;
    words.forEach((x, i) => { const next = words[i + 1]?.at ?? Math.max(x.next, saidBy(x.w, x.at)), /* the last word is never clipped */ stop = hush.find(([a, b]) => a > x.at + 0.06 && a < next && b >= next - 0.2 && b - a >= gap); const guess = saidBy(x.w, x.at, next); x.end = stop ? r2(stop[0] + 0.08) : /\d/.test(x.w) ? next : !hush.length ? guess : next - guess > 0.7 ? Math.min(next, r2(guess + 0.25)) : next; });
    const drop = new Set(); words.forEach((x, i) => { if (FILLER.test(bare(x.w))) drop.add(i); });
    const left = () => words.map((x, i) => i).filter((i) => !drop.has(i));
    for (let size = 4; size >= 1; size--) for (let again = true; again; ) { again = false; const k = left(); for (let i = 0; i + size * 2 <= k.length; i++) { const a = k.slice(i, i + size), b = k.slice(i + size, i + size * 2), same = a.every((x, j) => bare(words[x].w) && bare(words[x].w) === bare(words[b[j]].w)); if (!same || (size === 1 && MEANT.test(bare(words[a[0]].w))) || a.some((x) => ends(words[x].w)) || words[b[0]].at - words[a[0]].at > 3.5) continue; a.forEach((x) => drop.add(x)); again = true; break; } }
    const left2 = left(), parts = []; let last = -1; for (const i of left2) {
      const x = words[i], p = parts.at(-1), was = p?.at(-1), pause = was ? r2(x.at - was.end) : 0, skipped = last >= 0 && i !== last + 1, fresh = was && (ends(was.w) || (/^\p{Lu}/u.test(x.w) && !/^I\b/.test(x.w) && SMALL.test(bare(x.w)))); x.jump = skipped || (x.li !== words[i - 1]?.li && !!own[x.li].jump); x.pause = pause;
      const stub = was && p.length === 1 && SMALL.test(bare(was.w)) && pause < 0.8 && !ends(was.w); // a lone "we" joins what comes after it
      if (!p || x.jump || (!stub && (pause >= gap || fresh || x.li !== was.li))) parts.push([x]); else p.push(x); last = i;
    }
    parts.forEach((p, i) => { if (p.length > 3 || !p.every((x) => SMALL.test(bare(x.w))) || ends(p.at(-1).w)) return; const next = parts[i + 1]; if ((!i || p[0].pause >= gap) && (!next || (next[0].pause >= 0.7 && SMALL.test(bare(next[0].w))))) { p.dead = true; if (next) next[0].jump = true; } }); // "and a..." left hanging before a fresh start
    for (const p of parts) if (!p.dead) out.push({ media: id, s: r2(p[0].at), e: r2(Math.max(p.at(-1).end, p[0].at + 0.2)), text: p.map((x) => x.w).join(" "), ...(p.length > 1 ? { w: p.map((x) => r2(x.at)).join(" ") } : {}), ...(p[0].jump ? { jump: true } : {}) });
    const said = out.filter((l) => l.media === id).reduce((n, l) => n + l.e - l.s, 0); if (own.length) cut += Math.max(0, own.at(-1).e - own[0].s - said);
  }
  return { lines: out.map((l, i) => ({ ...l, n: i + 1 })), cut: r2(cut) };
}
