import test from "node:test"; import assert from "node:assert/strict";
import { checkPlan, buildScenes, hookScene, endCard, strayNumbers, linesOf, clipsOf, missingDetails, editStyle } from "../site/plan.js";
let k = 0; const uid = () => "u" + ++k;
const voice = { id: "v", kind: "video", name: "talk.mp4", length: 20 }, broll = { id: "b", kind: "video", name: "kitchen.mp4", length: 5 };
const cues = [[0.5, 2, "This home has two bedrooms"], [2.1, 4, "and a park view."], [6, 8, "Um, so"], [8.1, 10, "Call me to see it."]];
const project = { scenes: [{ id: "s", media: voice, start: 0, dur: 20, layers: [{ role: "caption", clip: "v", cues }] }, { id: "t", media: broll, dur: 5, layers: [] }] };
const ctx = () => ({ lines: linesOf(project), clips: clipsOf(project), style: editStyle("clean-explainer-v1"), source: cues.map((c) => c[2]).join(" ") });

test("made-up lines and clips never reach the edit", () => {
  const c = checkPlan({ scenes: [{ lines: [1, 99], cover: "C9" }, { clip: "C7", seconds: 3 }] }, ctx());
  assert.equal(c.scenes.length, 1); assert.deepEqual(c.scenes[0].run.map((l) => l.n), [1]); assert.equal(c.scenes[0].cover, null); assert.equal(c.problems.length, 3);
});
test("a long pause becomes a cut, and a line is used once", () => {
  const c = checkPlan({ scenes: [{ lines: [1, 2, 3] }, { lines: [2, 4] }] }, ctx()); assert.deepEqual(c.scenes.map((s) => s.run.map((l) => l.n)), [[1, 2], [3], [4]]);
});
test("cuts stay inside the clip and never clip a spoken line", () => {
  const x = ctx(), out = buildScenes(checkPlan({ scenes: [{ lines: [1, 2], cover: "C2" }, { lines: [4] }] }, x), { ...x, uid });
  assert.ok(out[0].start <= 0.5 && out[0].start + out[0].dur >= 4); assert.ok(out[1].start <= 8.1 && out[1].start >= 8 && out[1].start + out[1].dur >= 10); assert.equal(out[0].cover.media.id, "b");
  for (const s of out) assert.ok(s.start >= 0 && s.start + s.dur <= s.media.length + 0.001);
  assert.deepEqual(out[1].layers.find((l) => l.cues).cues, [cues[3]]);
});
test("silent shots are kept inside the clip", () => { const x = ctx(), [s] = checkPlan({ scenes: [{ clip: "C2", start: 90, seconds: 99 }] }, x).scenes; assert.ok(s.start + s.dur <= 5); });
test("numbers nobody said are flagged", () => { assert.deepEqual(strayNumbers("2 bedrooms, $1,200,000", "two bedrooms"), [1200000]); assert.deepEqual(strayNumbers("$1,200,000", "price 1200000"), []); });
test("the hook plays a whole sentence or plays silent", () => {
  const x = ctx(), a = hookScene({ text: "Park view", line: 1 }, { ...x, uid }); assert.equal(a.volume, 1); assert.ok(a.start + a.dur >= 4);
  const long = [{ n: 1, media: "v", s: 0, e: 3, text: "This goes on" }, { n: 2, media: "v", s: 3, e: 7, text: "for a long time." }]; assert.equal(hookScene({ text: "x", line: 1 }, { lines: long, clips: x.clips, uid }).volume, 0);
});
test("the end card never guesses a missing detail", () => {
  const e = endCard({ name: "A Tan", cea: "R1" }, { uid }); assert.deepEqual(e.layers.map((l) => l.text), ["A Tan", "CEA Reg. No. R1"]); assert.deepEqual(missingDetails({ name: "A Tan", cea: "R1" }), ["phone number", "agency name", "agency licence number"]);
});
test("lines left out of one plan are still there for the next", () => {
  const p = { scenes: [{ media: voice, layers: [{ clip: "v", cues: [[8.1, 10, "Call me today."]] }] }], script: { media: [voice, broll], lines: cues.map(([s, e, text]) => ({ media: "v", s, e, text })) } };
  assert.deepEqual(linesOf(p).map((l) => l.text), [cues[0][2], cues[1][2], cues[2][2], "Call me today."]); assert.equal(clipsOf(p).length, 2);
});
test("rubbish answers don't crash it", () => { for (const r of [null, {}, { scenes: "x" }, { scenes: [null, 3, { lines: ["a"] }] }]) assert.deepEqual(checkPlan(r, ctx()).scenes, []); });
