// Cuts the person out of a frame so words can sit behind them. Runs on this device; no footage is sent anywhere.
let tool = null, stamp = 0, last = null, head = 1;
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
    ok = sum > f.length * 0.01; let top = 1; for (let y = 1, run = 0; y < b; y++) { let n = 0; for (let x = 0; x < a; x++) if (f[y * a + x] > 0.6) n++; run = n > 3 ? run + 1 : 0; if (run === 3) { top = (y - 2) / b; break; } } head = last === el && Math.abs(top - head) < 0.2 ? head + (top - head) * 0.06 : top; last = el; // follows the top of the head slowly, so words above it don't shake
    mx.putImageData(d, 0, 0);
  }); if (!ok) return null;
  out.width = Math.round(w * big); out.height = Math.round(h * big); ox.globalCompositeOperation = "source-over"; ox.drawImage(el, 0, 0, out.width, out.height); ox.globalCompositeOperation = "destination-in"; ox.imageSmoothingQuality = "high"; ox.drawImage(mask, 0, 0, out.width, out.height); out.head = head; return out;
}
/** Where the head is in a frame, as parts of the picture: { x, top, chin }, or null. */
export function personAt(el) {
  if (!cutout(el)) return null; const a = mask.width, b = mask.height, d = mx.getImageData(0, 0, a, b).data, wides = []; let top = -1, sum = 0;
  for (let y = 1; y < b; y++) {
    let best = 0, at = 0, run = 0; for (let x = 0; x <= a; x++) { if (x < a && d[(y * a + x) * 4 + 3] > 160) run++; else { if (run > best) { best = run; at = x - run / 2; } run = 0; } } // the widest solid stretch in this row
    if (best < 3) { if (top >= 0 && y - top < 5) { top = -1; wides.length = 0; sum = 0; } if (top < 0) continue; } if (top < 0) top = y; wides.push(best); sum += at;
    const typical = [...wides].sort((p, q) => p - q)[wides.length >> 1]; if (y - top > 4 && y - top >= typical * 1.45) return { x: sum / wides.length / a, top: top / b, chin: y / b };
  } return null;
}
