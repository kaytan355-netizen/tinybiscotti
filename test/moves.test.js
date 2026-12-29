import fs from "node:fs"; import test from "node:test"; import assert from "node:assert/strict";
import { MOVES, photoPlace, pickMove, moveAll, setMove, photoOf, frameFor, captionSpot } from "../site/moves.js"; import { buildScenes, editStyle } from "../site/plan.js";
const wide = { id: "a", kind: "image", name: "a.jpg", w: 1600, h: 1067 }, tall = { id: "b", kind: "image", name: "b.jpg", w: 1080, h: 1920 }, clip = { id: "v", kind: "video", length: 9 }; let k = 0; const uid = () => "x" + ++k;
const frame = [0, 0, 1080, 1920], base = (w, h) => Math.max(1080 / w, 1920 / h);
test("a moving photo always fills the frame, whatever its shape, and never jumps", () => {
  for (const [w, h] of [[1600, 1067], [1080, 1920], [1000, 1000], [4000, 1000], [600, 2400], [300, 200]]) for (const motion of Object.keys(MOVES)) for (const dur of [0.5, 4, 20]) for (const moveBack of [false, true]) for (const [moveX, moveY] of [[0, 0], [1, 1], [0.3, 0.7]]) {
    let was = null; for (let i = 0; i <= 60; i++) { const [x, y, a, b] = photoPlace({ dur, motion, moveBack, moveX, moveY, moveBy: 0.16 }, (dur * i) / 60, frame, w, h, base(w, h)), at = `${motion} ${w}x${h} ${i}`; assert.ok(x <= 0.01 && y <= 0.01 && x + a >= 1079.99 && y + b >= 1919.99, at); assert.ok(Math.abs(a / b - w / h) < 1e-6, "never stretched " + at); const mid = [(540 - x) / a, (960 - y) / b]; if (was && dur === 4) assert.ok(Math.abs(mid[0] - was[0]) * a < 50 && Math.abs(mid[1] - was[1]) * b < 80, "smooth " + at); was = mid; }
  }
});
test("projects made before this look the same", () => { const p = photoPlace({ dur: 4, motion: "in" }, 4, frame, 1080, 1920, 1); assert.ok(Math.abs(p[2] - 1080 * 1.08) < 0.01); assert.deepEqual(photoPlace({ dur: 4 }, 2, frame, 1080, 1920, 1), [0, 0, 1080, 1920]); });
test("each photo gets a move that suits it and differs from the last; choices and swipe posts are left alone", () => {
  const s = [{ media: wide }, { media: wide }, { media: clip }, { media: wide }, { media: tall }, { media: wide, motion: "none" }, { media: { ...wide, alpha: true } }]; assert.equal(moveAll(s, "reel"), 4); assert.deepEqual(s.map((x) => x.motion), ["across", "in", undefined, "across", "rise", "none", undefined]); assert.ok(s[3].moveBack);
  assert.equal(moveAll([{ media: wide }], "post"), 0); assert.equal(pickMove({}).motion, "in"); assert.equal(photoOf({ media: clip, cover: { media: wide } }), wide);
  const t = {}; setMove(t, "across"); assert.ok(!t.moveBack); setMove(t, "across"); assert.ok(t.moveBack); setMove(t, "across"); assert.ok(!t.moveBack);
});
test("edits made for the agent move their photos", () => {
  const scenes = [{ media: wide, start: 0, dur: 3, text: "" }, { media: wide, start: 0, dur: 3, text: "" }], x = { lines: [], clips: [{ id: "C1", media: wide }], style: editStyle("quick-tour-v1"), uid }; assert.deepEqual(buildScenes({ scenes }, x).map((s) => s.motion), ["across", "in"]); assert.equal(new Set(["clean-explainer-v1", "quick-tour-v1", "storyteller-v1"].map((k) => buildScenes({ scenes }, { ...x, style: editStyle(k) })[0].motion + (k === "clean-explainer-v1"))).size, 3, "the three versions open differently"); assert.ok(buildScenes({ scenes }, { ...x, format: "post" }).every((s) => !s.motion));
});
test("the presenter is centred and captions stay off the face", () => {
  const reel = { w: 1080, h: 1920 }, at = (x, top, chin) => ({ x, top, chin }), f = frameFor([at(0.7, 0.3, 0.4), at(0.72, 0.28, 0.42), at(0.1, 0.3, 0.4)], 1920, 1080, reel), wide = 1920 * (1920 / 1080); assert.ok(Math.abs(0.7 * wide - (wide - 1080) * f.focusX - 540) < 2, "one stray reading doesn't move it"); assert.deepEqual([f.top, f.chin], [0.28, 0.42]);
  assert.equal(frameFor([at(0.02, 0.3, 0.4)], 1920, 1080, reel).focusX, 0, "never past the edge"); assert.equal(frameFor([], 1920, 1080, reel), null); assert.equal(frameFor([at(0.9, 0.3, 0.4)], 1080, 1920, reel).focusX, 0.5);
  assert.equal(captionSpot(0.68, null), 0.68); assert.equal(captionSpot(0.68, { top: 0.2, chin: 0.4 }), 0.68); for (const face of [{ top: 0.5, chin: 0.64 }, { top: 0.6, chin: 0.72 }, { top: 0.66, chin: 0.9 }]) { const y = captionSpot(0.68, face); assert.ok(y - 0.06 >= face.chin || y + 0.06 <= face.top, JSON.stringify([face, y])); assert.ok(y <= 0.74); }
  assert.equal(captionSpot(0.68, { top: 0.1, chin: 0.9 }), 0.74, "a face that fills the frame: as low as is safe");
});
test("people using the studio only ever see the name tinybiscotti", () => {
  const dir = new URL("../site/", import.meta.url); for (const f of fs.readdirSync(dir).filter((x) => /\.(js|html)$/.test(x))) for (const line of fs.readFileSync(new URL(f, dir), "utf8").split("\n")) { if (/^(\/\/|\/\*\*| \*)/.test(line)) continue; const shown = line.replace(/\s\/\/ .*$/, "").replace(/\/\*\* .*$/, "").replace(/console\.error\("Claude:"/g, ""); assert.ok(!/(?<![A-Za-z])Claude\b|claude\.ai/.test(shown), f + ": " + shown.match(/.{0,40}(Claude\b|claude\.ai).{0,30}/)?.[0]); }
});

test("an arrow follows the picture, waits for the right shot, and leaves with it", async () => {
  const { slid, trackPath, along, tooTight } = await import("../site/moves.js"), W = 48, H = 80, pic = (ox, oy, seed) => Float32Array.from({ length: W * H }, (_, i) => { const x = (i % W) - ox, y = Math.floor(i / W) - oy; return 128 + 60 * Math.sin(x * 0.31 + seed) + 60 * Math.cos(y * 0.23 + x * 0.11 * seed); });
  const m = slid(pic(0, 0, 1), pic(3, -2, 1), W, H); assert.ok(Math.abs(m.dx - 3) < 0.6 && Math.abs(m.dy + 2) < 0.6);
  const shots = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ t: i / 5, a: i < 2 ? pic(0, 0, 5) : pic((i - 2) * 2, 0, 1) })), r = trackPath(shots, W, H, { tx: 0.5, ty: 0.5, until: 1.8 });
  assert.equal(r.delay, 0.4); assert.ok(Math.abs(r.path.at(-1)[1] - 14 / W) < 0.05); assert.deepEqual(along(r.path, 0), [0, 0]);
  assert.ok(tooTight({ kind: "video", w: 1920, h: 1080 }, { w: 1080, h: 1920 })); assert.ok(!tooTight({ kind: "video", w: 1080, h: 1920 }, { w: 1080, h: 1920 }));
});
