// Speech to captions. Reads a clip's sound, sends it to speech/worker.js, and turns the words into timed lines.
export const LANGUAGES = [["english", "English"], ["chinese", "Chinese"], ["malay", "Malay"], ["tamil", "Tamil"], ["hindi", "Hindi"], ["indonesian", "Indonesian"], ["japanese", "Japanese"], ["korean", "Korean"], ["thai", "Thai"], ["vietnamese", "Vietnamese"], ["spanish", "Spanish"], ["french", "French"]];
let worker = null, seq = 0;
export function stopListening() { worker?.terminate(); worker = null; }

async function soundOf(file) {
  if (file.size > 1.5 * 1024 ** 3) throw new Error("This clip is over 1.5 GB, which is too big to listen to here. Trim it on your phone first.");
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext; let buf;
  try { buf = await new Ctx(1, 1, 16000).decodeAudioData(await file.arrayBuffer()); } catch { throw new Error("Couldn't find any sound in this clip."); }
  const out = new Float32Array(buf.length), n = buf.numberOfChannels;
  for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / n; }
  return out;
}
/** Resolves with cues: [start, end, words], in seconds from the start of the clip. */
export async function transcribe(file, language, onProgress, signal) {
  onProgress("sound", 0); const audio = await soundOf(file); if (signal.aborted) return null;
  worker ??= new Worker(new URL("speech/worker.js", import.meta.url), { type: "module" });
  const id = ++seq, w = worker;
  return new Promise((ok, no) => {
    signal.addEventListener("abort", () => { stopListening(); ok(null); }, { once: true });
    w.onerror = () => { stopListening(); no(new Error("The speech tool couldn't start in this browser. Try the latest Chrome or Safari.")); };
    w.onmessage = ({ data: d }) => {
      if (d.load !== undefined) return onProgress("load", d.load);
      if (d.id !== id) return;
      if (d.error) { console.error("Speech:", d.error); stopListening(); no(new Error("The speech tool stopped working. Reload the page and try again.")); } else if (d.words) ok(toCues(d.words)); else onProgress("listen", d.step);
    };
    w.postMessage({ id, audio, language }, [audio.buffer]);
  });
}
const size = (t) => [...t].reduce((n, c) => n + (/[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 2 : 1), 0);
export function toCues(words) {
  const cues = []; let c = null;
  for (let [s, e, raw] of words) {
    const lead = raw.match(/^\s*[,，、。.!?！？;；:：]+/)?.[0]; // punctuation belongs to the line before
    if (lead) { if (cues.length) cues.at(-1)[2] += lead.trim(); raw = raw.slice(lead.length); }
    if (!raw.trim() || /^\s*[[(♪*]/.test(raw)) continue;
    if (c && (s - c[1] > 0.6 || /[.!?。！？]$/.test(c[2]) || (/[,，、;]$/.test(c[2]) && size(c[2]) > 11) || size(c[2] + raw) > 25)) c = null;
    if (c) { c[1] = e; c[2] += raw; if (/^\s/.test(raw)) c[3].push(s); } else cues.push((c = [s, e, raw.trimStart(), [s]]));
  }
  return cues.map(([s, e, t, w]) => { t = t.trim(); return [+s.toFixed(2), +Math.max(e, s + 0.3).toFixed(2), t, ...(w.length > 1 && w.length === t.split(/\s+/).length ? [w.map((x) => +x.toFixed(2)).join(" ")] : [])]; }); // the last part is when each word starts
}
/** After the words are edited, keeps every unchanged line's time and shares out the time of the changed ones. */
export function retime(cues, text) {
  const lines = text.split("\n").map((x) => x.trim()).filter(Boolean), n = cues.length;
  if (lines.length === n) return cues.map(([s, e, , ...w], i) => [s, e, lines[i], ...w]);
  let a = 0, z = 0;
  while (a < n && a < lines.length && cues[a][2] === lines[a]) a++;
  while (z < n - a && z < lines.length - a && cues[n - 1 - z][2] === lines[lines.length - 1 - z]) z++;
  const fresh = lines.slice(a, lines.length - z); if (!fresh.length) return [...cues.slice(0, a), ...cues.slice(n - z)];
  if (a === n - z) { if (a) { a--; fresh.unshift(cues[a][2]); } else if (z) { z--; fresh.push(cues[0][2]); } else return fresh.map((t, i) => [i * 2, i * 2 + 2, t]); }
  const s = cues[a][0], span = cues[n - z - 1][1] - s, all = fresh.reduce((k, t) => k + size(t), 0); let at = s;
  const mid = fresh.map((t) => { const c = [+at.toFixed(2), +(at += (span * size(t)) / all).toFixed(2), t]; return c; });
  return [...cues.slice(0, a), ...mid, ...cues.slice(n - z)];
}
