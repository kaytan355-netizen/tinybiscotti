import test from "node:test"; import assert from "node:assert/strict"; import { followVoice, moveToWords, settle, thoughts } from "../site/voice.js"; import { startEffect, EFFECTS } from "../site/effects.js";
const cues = [[40.2, 41.6, "This living room has dual exposures"], [41.6, 43.4, "with full height glass windows"], [43.4, 45.6, "that the owners have thoughtfully created."], [46.6, 48.4, "You have a dry kitchen,"], [48.4, 50, "and parking for 6 cars."], [52, 54, "And here we go upstairs."]];
const make = () => { const s = { media: { id: "m", kind: "video" }, start: 40, dur: 31.6, layers: [{ id: "c", role: "caption", clip: "m", cues }] }; return s; }, add = (role, t) => { const s = make(), l = { ...startEffect(role), id: "x" }, got = followVoice(l, s, t); return { l, s, got }; };
test("an added effect says what is being said, then leaves", () => {
  const { l } = add("crayon", 3.2); assert.equal(l.text, "FULL HEIGHT"); assert.ok(l.delay > 1.5 && l.delay < 2.5, String(l.delay)); assert.ok(l.until < 4, String(l.until));
  assert.equal(add("point", 2).l.text, "FULL HEIGHT\nglass windows");
});
test("a picture number only shows a number that is said", () => {
  const { l, got } = add("fill", 5); assert.match(l.text, /^6 cars/i); assert.ok(l.delay > 8 && l.until < 11.5); assert.match(got.note, /Moved/);
  const s = make(); s.layers[0].cues = cues.slice(0, 3); const n = startEffect("fill"); followVoice(n, s, 5); assert.equal(n.role, "title"); assert.doesNotMatch(n.text, /3 bedrooms/);
});
test("no effect outlives the sentence it belongs to", () => { for (const role of Object.values(EFFECTS).flatMap((g) => Object.keys(g))) for (const t of [0, 3, 5.4, 9, 13, 30]) { const { l } = add(role, t); assert.ok(l.until && l.until - (l.delay || 0) <= 6.6, `${role} at ${t}: ${l.delay} to ${l.until}`); assert.ok(l.until > (l.delay || 0)); } });
test("typing words that are said moves the effect to them, but not after setting the time by hand", () => { const { l, s } = add("crayon", 3); l.text = "DRY KITCHEN"; assert.match(moveToWords(l, s), /dry kitchen/i); assert.ok(l.delay > 6.5 && l.delay < 8.5); l.auto = false; l.text = "FULL HEIGHT"; assert.equal(moveToWords(l, s), ""); });
test("old projects: effects with no end are fixed, and hand-set ones are kept", () => {
  const s = make(); s.layers.push({ id: "a", ...startEffect("fill") }, { id: "b", role: "key", text: "Dry kitchen" }, { id: "d", role: "key", text: "My name", auto: false }); assert.equal(settle([s]), 2); assert.match(s.layers[1].text, /6 cars/i); assert.ok(s.layers[2].delay > 6 && s.layers[2].until < 10); assert.equal(s.layers[2].text, "Dry kitchen"); assert.equal(s.layers[3].until, undefined); assert.equal(settle([s]), 0);
});
test("with no speech read yet, an effect shows for a few seconds and waits for the voice", () => { const s = make(), l = startEffect("crayon"); s.layers = []; followVoice(l, s, 3); assert.equal(l.auto, "wait"); assert.equal(l.until, 5.5); s.layers = [make().layers[0], l]; assert.equal(settle([s]), 1); assert.equal(l.text, "FULL HEIGHT"); });
test("pauses and full stops end a thought", () => assert.deepEqual(thoughts(cues).map((x) => x.length), [3, 2, 1]));
