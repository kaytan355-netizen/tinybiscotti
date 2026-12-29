// Turns speech into words with Whisper, on this device. The sound is never sent anywhere.
// The model's files sit beside this one. The decoder is in two parts because one published file can be 32 MB at most.
const here = new URL("./", self.location.href).href, realFetch = self.fetch.bind(self);
const PARTS = { "encoder_model_quantized.onnx": ["encoder.bin"], "decoder_model_merged_quantized.onnx": ["decoder1.bin", "decoder2.bin"] };
const ALL = 103.7e6; let got = 0;
async function bytes(name) {
  const store = await caches.open("studio-speech-1").catch(() => null), url = here + name;
  let res = await store?.match(url).catch(() => null); const fresh = !res;
  if (!res) res = await realFetch(url);
  if (!res.ok) throw new Error("Couldn't load " + name);
  const parts = [], r = res.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; got += value.length; postMessage({ load: Math.min(1, got / ALL) }); }
  const blob = new Blob(parts);
  if (fresh) store?.put(url, new Response(blob, { headers: { "content-length": String(n) } })).catch(() => {});
  return blob;
}
self.fetch = async (input, init) => {
  const url = String(input?.url || input), name = url.split("?")[0].split("/").pop();
  if (PARTS[name]) { const b = []; for (const p of PARTS[name]) b.push(await bytes(p)); const blob = new Blob(b); return new Response(blob, { headers: { "content-length": String(blob.size) } }); }
  return url.includes("/whisper/") ? realFetch(here + name) : realFetch(input, init);
};
let ready = null;
async function start() {
  const { pipeline, env } = await import("./transformers.min.js");
  Object.assign(env, { allowRemoteModels: false, allowLocalModels: true, localModelPath: new URL(here).pathname, /* a full address makes the library skip its settings files */ useBrowserCache: false, useWasmCache: false, fetch: self.fetch });
  const w = env.backends.onnx.wasm; w.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; w.proxy = false;
  w.wasmPaths = { mjs: here + "ort.mjs" }; w.wasmBinary = await (await bytes("ort.wasm")).arrayBuffer();
  return pipeline("automatic-speech-recognition", "whisper", { dtype: "q8", device: "wasm" });
}
/** Cuts the sound into pieces under 28 seconds, each at the quietest moment nearby, so no word is split. */
function pieces(a) {
  const rate = 16000, win = 1600, out = []; let at = 0;
  const loud = (i) => { let s = 0; for (let k = i; k < i + win && k < a.length; k++) s += a[k] * a[k]; return s; };
  while (at < a.length) {
    let end = Math.min(a.length, at + 28 * rate);
    if (end < a.length) { let best = Infinity, cut = end; for (let i = at + 18 * rate; i < end; i += win) { const v = loud(i); if (v < best) { best = v; cut = i + win / 2; } } end = cut; }
    out.push([at, end]); at = end;
  }
  return out;
}
onmessage = async ({ data: { id, audio, language } }) => {
  try {
    ready ??= start(); const listen = await ready, words = [], list = pieces(audio);
    for (let i = 0; i < list.length; i++) {
      const [a, b] = list[i], part = audio.slice(a, b); postMessage({ id, step: i / list.length });
      let peak = 0; for (let k = 0; k < part.length; k += 7) peak = Math.max(peak, Math.abs(part[k]));
      if (peak < 0.012 || part.length < 1600) continue; // silence makes Whisper invent words
      const r = await listen(part, { language, task: "transcribe", return_timestamps: "word" });
      for (const w of r.chunks || []) { const s = w.timestamp[0] ?? 0, e = w.timestamp[1] ?? s + 0.4; words.push([a / 16000 + s, Math.min(a / 16000 + e, b / 16000), w.text]); }
    }
    postMessage({ id, words });
  } catch (e) { ready = null; postMessage({ id, error: String(e?.message || e) }); }
};
