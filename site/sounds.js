// Short sounds that go with moving words. They are made here from maths, so there is nothing to download and no licence to clear.
export const SOUNDS = { pencil: "Pencil writing", typing: "Keyboard typing", shutter: "Camera clicks", magic: "Magic chime", whoosh: "Whoosh", pop: "Pop", swish: "Swish" };
const GOES_WITH = { crayon: "pencil", typed: "typing", search: "typing", comment: "typing", blink: "shutter", wave: "magic", spark: "magic", slide: "whoosh", popups: "pop", floaties: "pop", slidepics: "swish", outline: "pencil" };
/** Seconds between things that arrive one after another. */
export const STEP = 0.3;
/** The sound an effect makes: the one someone chose, or the one that suits it. "" for none. */
export const soundOf = (l) => (l.sfx === "none" ? "" : SOUNDS[l.sfx] ? l.sfx : GOES_WITH[l.role] || "");
export const BLINKS = 6, BLINK = 0.15;
/** When a sound starts after its effect does, and how long it lasts, so it keeps step with the movement. */
export function soundTime(l) {
  const kind = soundOf(l), all = String(l.text || "").replace(/[*~]/g, ""), n = Math.max(1, (l.role === "comment" ? all.split("\n")[0] : all).replace(/\n/g, "").length), room = Math.max(0.4, (l.until ?? 99) - (l.delay || 0));
  if (kind === "pop" || kind === "swish") { const many = l.role === "floaties" ? (l.things || [1, 1, 1]).length : (l.pics || []).length || 1; return { kind, at: 0.05, secs: +Math.min(room, many * STEP).toFixed(2) }; }
  const [at, secs] = kind === "pencil" ? [0.15, l.role === "crayon" ? Math.min(0.9, Math.max(0.5, n * 0.09)) : Math.min(1.1, Math.max(0.6, n * 0.09))] : kind === "typing" ? (l.role === "search" ? [0.4, n / 16] : l.role === "comment" ? [0.45, n * 0.09] : [0, n / 17]) : kind === "shutter" ? [0, BLINKS * BLINK] : kind === "magic" ? [0, 1.5] : [0, 0.75];
  return { kind, at, secs: +Math.min(room, Math.max(0.25, secs)).toFixed(2) };
}
const TAU = Math.PI * 2, dice = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
/** A filter that lets one band of pitch through. `at` can change as it goes. */
const band = (rate) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x, f, q) => { const w = (TAU * Math.min(f, rate * 0.45)) / rate, a = Math.sin(w) / (2 * q), y = (a * x - a * x2 + 2 * Math.cos(w) * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const LOUD = { pencil: 0.5, typing: 0.55, shutter: 0.6, magic: 0.42, whoosh: 0.75, pop: 0.55, swish: 0.45, glitch: 0.4, thump: 0.7 };
/** Makes one sound. Returns samples from -1 to 1, the same every time. */
export function makeSound(kind, secs, rate = 44100) {
  const tail = { magic: 0, whoosh: 0, shutter: 0.08, typing: 0.12, pencil: 0.05, pop: 0.08, swish: 0.12, thump: 0.1 }[kind] ?? 0, N = Math.round((secs + tail) * rate), out = new Float32Array(N), r = dice(kind.length * 977 + Math.round(secs * 100)), hiss = () => r() * 2 - 1;
  const hit = (t, len, make) => { const a = Math.round(t * rate), n = Math.round(len * rate); for (let i = 0; i < n && a + i < N; i++) if (a + i >= 0) out[a + i] += make(i / rate); };
  if (kind === "pencil") { // quick strokes of graphite on paper, each a little different
    for (let t = 0; t < secs - 0.04; ) { const len = 0.06 + r() * 0.08, f = 4300 + r() * 1900, v = 0.55 + r() * 0.45, hi = band(rate), lo = band(rate); let rough = 1; hit(t, len, (s) => { if (r() < 0.02) rough = 0.45 + r() * 0.55; const x = hiss(); return (hi(x, f + 900 * (s / len), 1.6) + lo(x, 1500, 1.2) * 0.35) * rough * v * Math.sin((Math.PI * s) / len) ** 0.7; }); t += len + 0.012 + r() * 0.035; }
  } else if (kind === "typing") {
    const n = Math.max(2, Math.round(secs * 11)); for (let i = 0; i < n; i++) { const t = (i / n) * secs + r() * 0.025, v = 0.6 + r() * 0.4, f = 2600 + r() * 1500, thud = 190 + r() * 90, a = band(rate), b = band(rate); hit(t, 0.07, (s) => v * (a(hiss(), f, 1.1) * Math.exp(-s / 0.005) * 1.5 + Math.sin(TAU * thud * s) * Math.exp(-s / 0.012) * 0.2)); hit(t + 0.055 + r() * 0.015, 0.03, (s) => v * 0.4 * b(hiss(), f * 1.3, 1.4) * Math.exp(-s / 0.004)); }
  } else if (kind === "shutter") {
    const n = Math.max(1, Math.round(secs / BLINK)); for (let i = 0; i < n; i++) for (const [d, v, f] of [[0, 1, 5200], [0.045, 0.75, 3600]]) { const a = band(rate), b = band(rate); hit(i * BLINK + d, 0.06, (s) => { const x = hiss(); return v * (a(x, f, 0.9) * Math.exp(-s / 0.007) * 1.4 + b(x, 1100, 2) * Math.exp(-s / 0.016) * 0.8); }); }
  } else if (kind === "magic") { // bells that climb, with a glitter of small high ones behind
    const notes = [0, 4, 7, 11, 12, 16, 19, 24], bell = (t, f, v, d) => hit(t, Math.min(secs - t, d * 5), (s) => v * Math.min(1, s / 0.003) * Math.exp(-s / d) * (Math.sin(TAU * f * s) + 0.35 * Math.sin(TAU * f * 2.01 * s) * Math.exp(-s / (d * 0.5)) + 0.16 * Math.sin(TAU * f * 3.9 * s) * Math.exp(-s / (d * 0.25))));
    notes.forEach((n, i) => bell(i * 0.055, 1046.5 * 2 ** (n / 12), 0.42 + i * 0.03, 0.2 + i * 0.018)); for (let i = 0; i < 16; i++) bell(0.18 + r() * 0.65, 4200 + r() * 4600, 0.07 + r() * 0.07, 0.07 + r() * 0.07);
  } else if (kind === "whoosh") { // air rushing past: low and wide, loudest as the words land
    const a = band(rate), b = band(rate), c = band(rate), top = 0.3; hit(0, secs, (s) => { const u = s < top ? (s / top) ** 2.2 : Math.exp(-(s - top) / 0.13), x = hiss(), f = s < top ? 220 + 1500 * (s / top) ** 1.5 : 350 + 1370 * Math.exp(-(s - top) / 0.12); return u * (a(x, f, 0.8) * 1.1 + b(x, 110, 0.7) * 3.2 + c(x, f * 3.4, 0.9) * 0.3); });
  } else if (kind === "pop") { // a small bubble for each thing that lands, a little higher each time
    const n = Math.max(1, Math.round(secs / STEP)); for (let i = 0; i < n; i++) { let turn = 0; const f = 420 * 1.09 ** i; hit(i * STEP, 0.09, (s) => { turn += (TAU * (f + 900 * Math.min(1, s / 0.05))) / rate; return Math.sin(turn) * Math.min(1, s / 0.002) * Math.exp(-s / 0.022); }); }
  } else if (kind === "swish") {
    const n = Math.max(1, Math.round(secs / STEP)); for (let i = 0; i < n; i++) { const a = band(rate); hit(i * STEP, 0.26, (s) => a(hiss(), 900 + 3200 * Math.sin(Math.min(1, s / 0.2) * Math.PI * 0.6), 1.1) * Math.sin(Math.min(1, s / 0.26) * Math.PI) ** 2); }
  } else if (kind === "glitch") { // short bursts of broken signal
    for (const [t, len, f] of [[0, 0.05, 1900], [0.075, 0.03, 3400], [0.13, 0.07, 1300], [0.24, 0.045, 2600], [0.31, 0.03, 4200]]) { let keep = 0; const every = Math.round(rate / f); let i = 0; hit(t, len, (s) => { if (i++ % every === 0) keep = r() * 2 - 1; return keep * 0.7 + Math.sign(Math.sin(TAU * 110 * s)) * 0.18; }); }
  } else if (kind === "thump") { // a palm on the lens: soft and low
    for (const [t, v] of [[0.2, 1], [0.44, 0.35]]) { const a = band(rate); hit(t, 0.2, (s) => v * (Math.sin(TAU * (95 - 160 * s) * s) * Math.exp(-s / 0.05) + a(hiss(), 420, 0.8) * Math.exp(-s / 0.03) * 0.5)); }
  } else return out;
  let most = 0; for (const v of out) most = Math.max(most, Math.abs(v)); const k = most ? LOUD[kind] / most : 0, fade = Math.min(N, Math.round(rate * 0.02)); for (let i = 0; i < N; i++) out[i] *= k * Math.min(1, (N - i) / fade); return out;
}
const ready = new Map();
/** Plays one sound into `to`, `from` seconds in. Returns the thing playing, so it can be stopped. */
export function playSound(audio, to, { kind, secs }, volume = 0.5, from = 0) {
  const key = [kind, secs, audio.sampleRate].join(); if (!ready.has(key)) { const d = makeSound(kind, secs, audio.sampleRate), b = audio.createBuffer(1, d.length, audio.sampleRate); b.copyToChannel(d, 0); ready.set(key, b); }
  const src = audio.createBufferSource(), g = audio.createGain(); src.buffer = ready.get(key); g.gain.value = volume * 1.4; src.connect(g); g.connect(to); src.start(0, Math.max(0, from)); return src;
}
