import test from "node:test"; import assert from "node:assert/strict";
import { MOVES, photoPlace, pickMove, moveAll, setMove, photoOf } from "../site/moves.js"; import { buildScenes, editStyle } from "../site/plan.js";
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
