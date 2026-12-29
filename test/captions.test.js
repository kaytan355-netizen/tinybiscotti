import test from "node:test"; import assert from "node:assert/strict"; import { chunksOf, MOVES_FX } from "../site/motion.js"; import { oneSpot } from "../site/moves.js";
const w = (t, step = 0.35) => { let on = false; return t.split(" ").map((x, i) => { if (x.startsWith("*")) on = true; const r = { w: x.replace(/\*/g, ""), strong: on, at: i * step }; if (x.endsWith("*")) on = false; return r; }); }, says = (t, step) => chunksOf(w(t, step)).map((c) => c.map((x) => x.w).join(" "));
test("captions come in chunks that end on the key words", () => {
  assert.deepEqual(says("we have this *triple volume ceiling*"), ["we have this triple volume ceiling"]); assert.deepEqual(says("leads you directly to your outdoor area"), ["leads you directly to", "your outdoor area"]); assert.deepEqual(says("*full height* glass windows"), ["full height", "glass windows"]);
  for (const t of ["one two three four five six seven eight nine", "a *b* c *d* e", "hello", "with *four metre* floor to ceiling *height* here"]) { const got = chunksOf(w(t)); assert.equal(got.flat().length, w(t).length, t); assert.ok(got.every((c) => c.length <= 7), t); }
});
test("no chunk flashes past", () => { for (const t of ["six *cars* now", "*full height* glass windows that the owners made", "a *b* c *d* e *f* g"]) for (const step of [0.1, 0.2, 0.35]) { const c = chunksOf(w(t, step)); for (let i = 0; i + 1 < c.length; i++) assert.ok(c[i + 1][0].at - c[i][0].at >= 0.5 - 1e-9, `${t} ${step}`); } });
test("a chunk is drawn whole, stays still and doesn't cover its place twice", () => {
  const draw = (now, more = {}) => { const got = []; let font = ""; const ctx = { canvas: {}, save() {}, restore() {}, measureText: (x) => ({ width: x.length * 50 }), fillText: (x, a, b) => got.push([x, Math.round(a), Math.round(b), font.split(" ")[0], ctx.fillStyle]), set font(f) { font = f; }, get font() { return font; }, globalAlpha: 1 }; MOVES_FX.duo({ ctx, W: 1080, H: 1920, st: { id: "x", accent: "#fff" }, l: { x: 0.5, y: 0.68, ...more }, t: now, scene: { layers: [] }, cue: [0, 2.45, "we have this *full height* glass windows", null], now, still: false, end: 2.9 }); return got; };
  const a = draw(0.3), b = draw(0.9); assert.deepEqual(a.map((x) => x[0]), ["we", "have", "this", "full", "height"]); assert.deepEqual(a, b); assert.equal(a[0][3], "500"); assert.equal(a[3][3], "800"); assert.notEqual(a[0][4], a[3][4]); assert.deepEqual(draw(2.1).map((x) => x[0]), ["glass", "windows"]); assert.equal(draw(2.9).length, 0);
});
test("one height for the whole video, off faces and away from effects", () => {
  const s = (more = []) => ({ dur: 4, layers: [{ role: "caption", y: 0.68 }, ...more] }), clear = (y, h) => y - 0.07 >= h.chin || y + 0.07 <= h.top;
  assert.equal(oneSpot([s(), s()], [null, null]), 0.68); const low = { top: 0.6, chin: 0.72 }, high = { top: 0.4, chin: 0.5 };
  for (const heads of [[low, null], [high, high], [{ top: 0.55, chin: 0.66 }, high]]) { const y = oneSpot([s(), s()], heads); for (const h of heads) if (h) assert.ok(clear(y, h), JSON.stringify([y, h])); }
  const busy = s([{ role: "stack", y: 0.24, until: 4 }]), y = oneSpot([busy, busy], [high, high]); assert.ok(Math.abs(y - 0.24) >= 0.17 && clear(y, high), String(y));
});
import { wholeNames, stressCues } from "../site/phrases.js"; import { wordTimes, lineEnd, saidBy, findSaid } from "../site/motion.js"; import { toCues, relined } from "../site/speech.js"; import { withoutTaken } from "../site/once.js"; import { checkPlan, buildScenes, editStyle } from "../site/plan.js";
test("a place name is never cut over two captions", () => {
  assert.deepEqual(wholeNames([[6, 7.5, "Welcome to Tai Keng", "6 6.4 6.9 7.2"], [7.54, 10.24, "Gardens."]], wordTimes).map((c) => c[2]), ["Welcome to Tai Keng Gardens."]);
  const long = wholeNames([[0, 2, "Hello everyone and welcome to Maple"], [2, 4, "Hill Residences today"]], wordTimes); assert.ok(long.some((c) => /Maple Hill Residences/.test(c[2])), JSON.stringify(long));
  const heard = toCues([" Welcome", " to", " Tai", " Keng", " Gardens."].map((w, i) => [i * 0.4, i === 4 ? 4.5 : i * 0.4 + 0.38, w])); assert.ok(heard.some((c) => /Tai Keng Gardens/.test(c[2])), JSON.stringify(heard)); assert.ok(relined([[0, 1, "Welcome to Tai"], [1, 2, "Keng Gardens."]], wordTimes).some((c) => /Tai Keng Gardens/.test(c[2])));
  const same = [[0, 1, "This is nice"], [1, 2, "and so is that"]]; assert.equal(wholeNames(same, wordTimes), same); for (const c of long) if (c[3]) assert.equal(c[3].split(" ").length, c[2].split(" ").length);
});
test("words leave once they have been said, even if the speech tool drags the last one out", () => {
  const c = [6, 10.24, "Welcome to Tai Keng Gardens.", "6.02 6.42 6.9 7.2 7.54"]; assert.ok(lineEnd(c) < 8.7, String(lineEnd(c))); assert.ok(lineEnd(c) > 8.2); assert.ok(findSaid([c], "Tai Keng Gardens").end < 8.6); assert.ok(lineEnd([0, 0.8, "six cars", "0 0.4"]) <= 0.93); assert.ok(saidBy("3552", 0) > 1.5);
});
test("in a tour the place name is a big title over 'Welcome to', and both leave on time", () => {
  const lines = [[0, 2, "See this hidden gem."], [6, 7.5, "Welcome to Tai Keng"], [7.54, 10.24, "Gardens."], [10.3, 12, "This is the living room."]].map(([s, e, text], i) => ({ n: i + 1, media: "v", s, e, text })), clips = [{ id: "C1", media: { id: "v", kind: "video", name: "a.mp4", length: 40 } }], x = { lines, clips, style: editStyle("rooms-v1"), source: "" }; let k = 0;
  const out = buildScenes(checkPlan({ kind: "home", scenes: [{ part: "hook", lines: [1] }, { part: "name", lines: [2, 3] }, { part: "room", lines: [4] }] }, x), { ...x, uid: () => "u" + ++k }), s = out.find((y) => y.layers.some((l) => l.role === "title")), t = s.layers.find((l) => l.role === "title"); assert.equal(t.text, "Tai Keng Gardens"); assert.ok(s.start + t.until < 9.2, String(s.start + t.until)); assert.equal(out.flatMap((y) => y.layers).filter((l) => /Tai Keng Gardens/.test(l.text) && l.role !== "caption").length, 1);
  const cap = s.layers.find((l) => l.role === "caption"), left = cap.cues.map((c) => withoutTaken(c, [[s.start + t.delay, 8.5]])).filter(Boolean).map((c) => c[2]); assert.deepEqual(left, ["Welcome to"]);
});
test("a number isn't stressed with a word from the next line", async () => { const { numbersIn } = await import("../site/motion.js"); assert.deepEqual(numbersIn([[0, 1, "in District 19"], [1, 2, "when you're right there"]]), ["19"]); assert.deepEqual(numbersIn([[0, 1, "park six or 6 cars"]]), ["6 cars"]); });
