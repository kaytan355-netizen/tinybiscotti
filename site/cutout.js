// Cuts the person out of a frame so words can sit behind them. Runs on this device; no footage is sent anywhere.
let tool = null, stamp = 0;
export const cutoutReady = () => tool && typeof tool.then !== "function";
export function loadCutout() {
  return (tool ??= (async () => {
    const at = (f) => new URL("person/" + f, import.meta.url).href, { ImageSegmenter } = await import(at("vision.mjs")), model = await fetch(at("model.bin")); if (!model.ok) throw new Error("The cut-out tool didn't load.");
    tool = await ImageSegmenter.createFromOptions({ wasmLoaderPath: at("engine.js"), wasmBinaryPath: at("engine.wasm") }, { baseOptions: { modelAssetBuffer: new Uint8Array(await model.arrayBuffer()), delegate: "CPU" }, runningMode: "VIDEO", outputConfidenceMasks: true, outputCategoryMask: false }); return tool;
  })().catch((e) => { tool = null; throw e; }));
}
const make = () => { const c = document.createElement("canvas"); return [c, c.getContext("2d", { willReadFrequently: false })]; };
const [small, sx] = make(), [mask, mx] = make(), [out, ox] = make();
/** A canvas with only the person on it, or null. */
export function cutout(el) {
  const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight; if (!cutoutReady() || !w || (el.play && el.readyState < 2)) return null;
  const k = 256 / Math.max(w, h), a = Math.round(w * k), b = Math.round(h * k), big = Math.min(1, 1280 / Math.max(w, h));
  small.width = mask.width = a; small.height = mask.height = b; sx.drawImage(el, 0, 0, a, b); stamp = Math.max(stamp + 1, Math.round(performance.now()));
  let ok = false; tool.segmentForVideo(small, stamp, (r) => {
    const m = r.confidenceMasks?.at(-1); if (!m) return; const f = m.getAsFloat32Array(), d = mx.createImageData(a, b); let sum = 0;
    for (let i = 0; i < f.length; i++) { const v = Math.min(1, Math.max(0, (f[i] - 0.35) / 0.4)); d.data[i * 4 + 3] = v * 255; sum += v; }
    ok = sum > f.length * 0.01; mx.putImageData(d, 0, 0);
  }); if (!ok) return null;
  out.width = Math.round(w * big); out.height = Math.round(h * big); ox.globalCompositeOperation = "source-over"; ox.drawImage(el, 0, 0, out.width, out.height); ox.globalCompositeOperation = "destination-in"; ox.imageSmoothingQuality = "high"; ox.drawImage(mask, 0, 0, out.width, out.height); return out;
}
