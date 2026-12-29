import test from "node:test"; import assert from "node:assert/strict";
import { wordTimes, starWords, findSaid, starCues, numbersIn, showNumber, momentLayers, bandNow } from "../site/motion.js";
import { windowNow } from "../site/props.js"; import { checkPlan, buildScenes, editStyle, linesOf, clipsOf } from "../site/plan.js"; import { toCues } from "../site/speech.js";
let k = 0; const uid = () => "m" + ++k, photo = { id: "ph", kind: "image", name: "mall.jpg" }, clips = [{ id: "C1", media: { id: "v", kind: "video", length: 20 } }, { id: "C2", media: photo }];
const cues = [[1, 2, "Welcome to", "1 1.6"], [2, 3, "Maple Gardens.", "2 2.5"], [4, 6, "You can park up to six cars.", "4 4.2 4.4 4.7 4.9 5 5.5"]], show = (m, at = { start: 0, dur: 10 }) => momentLayers(m, cues, { ...at, clips, uid });

test("word times come from the voice, or are shared out when the words change", () => {
  assert.deepEqual(wordTimes(cues[0]), [1, 1.6]); const t = wordTimes([0, 4, "a new longer line", "1 2"]); assert.equal(t.length, 4); assert.ok(t[0] === 0 && t.every((x, i) => !i || x > t[i - 1]) && t[3] < 4);
  assert.equal(toCues([[0, 0.4, " Hello"], [0.5, 0.9, " there."]])[0][3], "0 0.5");
});
test("phrases are found only if they were said", () => {
  assert.deepEqual(findSaid(cues, "maple gardens"), { at: 2, end: 3, text: "Maple Gardens" }); assert.equal(findSaid(cues, "6 cars").at, 5); assert.equal(findSaid(cues, "to Maple").at, 1.6); assert.equal(findSaid(cues, "7 cars"), null); assert.equal(findSaid(cues, ""), null); assert.equal(findSaid([[0, 1, "3,552 square feet"]], "3552 square feet").at, 0);
});
test("stressing words keeps the words", () => {
  const s = starCues(cues, ["Maple Gardens", "six cars", "not said"]); assert.equal(s[1][2], "*Maple Gardens.*"); assert.equal(s[2][2], "You can park up to *six cars.*"); assert.equal(s[2][3], cues[2][3]); assert.deepEqual(starWords(s[2][2]).filter((x) => x.strong).map((x) => x.w), ["six", "cars."]);
  assert.deepEqual(starCues(s, []).map((c) => c[2]), cues.map((c) => c[2])); assert.deepEqual(numbersIn([[0, 1, "It is 3,552 square feet big"]]), ["3,552 square feet"]); assert.equal(showNumber("six cars"), "6 cars");
});
test("moments land on the word and never overlap at the top", () => {
  const m = show([{ say: "Maple Gardens", show: "title" }, { say: "six cars", show: "number" }, { say: "six cars", show: "sketch", what: "car" }]); const [a, b, c] = m.layers; assert.equal(a.delay, 2); assert.equal(b.text, "6 cars"); assert.equal(b.delay, 5); assert.ok(a.until <= 5); assert.equal(c.many, 6); assert.equal(m.skip.length, 2);
  assert.equal(show([{ say: "six cars", show: "number" }], { start: 0, dur: 5 }).layers.length, 0); assert.equal(show([{ say: "six cars", show: "number" }], { start: 4, dur: 5 }).layers[0].delay, 1);
});
test("a photo has to exist, and a number has to be one", () => {
  assert.equal(show([{ say: "Welcome", show: "photo", clip: "C9" }]).problems.length, 1); assert.ok(show([{ say: "Welcome", show: "photo", clip: "C1" }]).layers[0].pics[0].still, "a video gives a still"); assert.equal(show([{ say: "Welcome", show: "number" }]).problems.length, 1); const [l] = show([{ say: "Welcome", show: "photo", clip: "C2" }]).layers; assert.equal(l.role, "band"); assert.equal(l.pics[0].id, "ph");
  const s = { layers: [{ role: "band", delay: 1, until: 3 }, { role: "band", delay: 3, until: 5 }] }; assert.equal(bandNow(s, 0.5), 0); assert.equal(bandNow(s, 2), 1); assert.equal(bandNow(s, 2.99), 1); assert.equal(bandNow(s, 3.02), 1); assert.ok(bandNow(s, 4.95) < 0.7);
});
test("a Presenter tour is built from real words only", () => {
  const p = { scenes: [{ id: "s", media: clips[0].media, start: 0, dur: 20, layers: [{ role: "caption", clip: "v", cues }] }, { id: "t", media: photo, dur: 4, layers: [] }] }, x = { lines: linesOf(p), clips: clipsOf(p), style: editStyle("presenter-v1"), source: "" };
  const c = checkPlan({ scenes: [{ lines: [1, 2], strong: ["Maple Gardens"], moments: [{ say: "Maple Gardens", show: "title" }, { say: "rooftop pool", show: "sketch", what: "pool" }, { say: "Welcome", show: "sketch", what: "rocket" }] }, { lines: [3], move: "whip" }] }, x), out = buildScenes(c, { ...x, uid });
  assert.match(c.problems.join(), /rooftop pool/); assert.ok(out[0].layers.some((l) => l.role === "title" && l.text === "Maple Gardens")); assert.ok(!out.some((s) => s.layers.some((l) => l.role === "sketch"))); const cap = out[0].layers.find((l) => l.cues); assert.equal(cap.look, "kinetic"); assert.equal(cap.skip.length, 1); assert.equal(cap.cues[1][2], "*Maple Gardens.*"); assert.equal(out.find((s) => s.enter === "whip") !== undefined, true);
  assert.equal(linesOf({ scenes: out }).map((l) => l.text).join(" ").includes("*"), false, "stars never reach the next plan");
});
test("labels, arrows and stacked lines", () => {
  const { layers: [a, b], skip } = show([{ say: "park", show: "label", text: "the *driveway*", place: "left", arrow: [0.9, 0.6] }, { say: "Maple Gardens", show: "stack", lines: [{ text: "this is", look: "small" }, { text: "MAPLE GARDENS", look: "big" }, { text: "~home~", look: "script" }] }]);
  assert.equal(a.text, "the driveway"); assert.ok(a.x > 0.5, "an arrow never crosses the middle"); assert.equal(b.text, "this is\n*MAPLE GARDENS*\n~home~"); assert.deepEqual(skip, [[2, 3]], "only repeated words leave the captions");
  const p = { scenes: [{ id: "s", media: clips[0].media, start: 0, dur: 20, layers: [{ role: "caption", clip: "v", cues }] }] }, c = checkPlan({ scenes: [{ lines: [3], moments: [{ say: "park", show: "stack", lines: [{ text: "$2,000,000", look: "big" }] }, { say: "park", show: "stack", lines: [{ text: "6 cars", look: "big" }] }] }] }, { lines: linesOf(p), clips: clipsOf(p), style: editStyle("rooms-v1"), source: "six cars, 6" }); assert.equal(c.scenes[0].moments.length, 1); assert.match(c.problems.join(), /2000000|2,000,000/);
});
test("props need real words, enough pictures, and never overlap", () => {
  const pics = (n) => Array.from({ length: n }, () => ({ clip: "C1" }));
  assert.equal(show([{ say: "Welcome", show: "wall", items: pics(2) }]).problems.length, 1); assert.equal(show([{ say: "Welcome", show: "ticks", items: [{ text: "One" }] }]).problems.length, 1); assert.equal(show([{ say: "rooftop pool", show: "crayon" }]).layers.length, 0);
  const wall = show([{ say: "Welcome", show: "wall", items: pics(4) }]).layers[0]; assert.equal(wall.pics.length, 4); assert.equal(new Set(wall.pics.map((x) => x.at)).size, 4, "different moments of the same video");
  assert.equal(show([{ say: "Welcome", show: "photo", clip: "C1@8" }]).layers[0].pics[0].at, 8); assert.equal(show([{ say: "Welcome", show: "photo", clip: "C1@80" }]).layers[0].pics[0].at, 19.9);
  const map = show([{ say: "Welcome", show: "map", title: "Here", items: [{ text: "Park" }, { clip: "C2", text: "Mall" }] }]).layers[0]; assert.equal(map.text, "Here\nMall\nPark");
  const [a, b] = show([{ say: "Welcome", show: "wall", items: pics(3) }, { say: "Maple Gardens", show: "crayon" }]).layers; assert.ok(a.until <= b.delay); assert.equal(windowNow({ layers: [{ role: "window", delay: 1, until: 3 }] }, 0.5), 0); assert.equal(windowNow({ layers: [{ role: "window", delay: 1, until: 3 }] }, 2), 1);
  const c = checkPlan({ scenes: [{ lines: [1], moments: [{ say: "Welcome", show: "points", items: [{ text: "99 pools" }, { text: "Light" }] }] }] }, { lines: linesOf({ scenes: [{ id: "s", media: clips[0].media, start: 0, dur: 20, layers: [{ role: "caption", clip: "v", cues }] }] }), clips, style: editStyle("show-v1"), source: "Welcome to" }); assert.match(c.problems.join(), /99/); assert.equal(c.scenes[0].moments.length, 0);
});
