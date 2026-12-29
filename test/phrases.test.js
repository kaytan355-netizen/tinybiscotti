import test from "node:test"; import assert from "node:assert/strict";
import { stressCues, sellingPart, claimNotes, isHype } from "../site/phrases.js"; import { FORMATS } from "../site/data.js";
const one = (t) => stressCues([[0, 1, t]])[0][2];
test("the part that sells is stressed, and nothing else", () => {
  for (const [a, b] of [["with full height glass windows", "with *full height* glass windows"], ["all four bedrooms are ensuite", "all four bedrooms are *ensuite*"], ["it has an on suite bathroom", "it has an *on suite bathroom*"], ["4.5 metre high ceilings", "*4.5 metre high ceilings*"], ["one point five million dollars", "*one point five million dollars*"], ["two thousand one hundred square feet of land", "*two thousand one hundred square feet of land*"], ["there's no west sun", "there's *no west sun*"], ["in District 19", "in *District 19*"], ["it's freehold", "it's *freehold*"], ["just 3 minutes walk to the MRT", "*just 3 minutes walk* to the MRT"], ["at $2,156 psf", "at *$2,156 psf*"], ["a high ceiling in the living room", "a *high ceiling* in the living room"]]) assert.equal(one(a), b);
  for (const t of ["there's no balcony", "it's not high floor", "we study the market", "call me at 9123 4567", "one of my favourite homes", "this stunning home", "I have two things to say", "for 20 years I lived here", "come with me"]) assert.equal(one(t), t);
});
test("a phrase can run over two captions, praise loses its stress, and other choices stay", () => {
  assert.deepEqual(stressCues([[0, 1, "with full"], [1, 2, "height windows"]]).map((c) => c[2]), ["with *full*", "*height* windows"]);
  assert.equal(one("Discover this *hidden gem*"), "Discover this hidden gem"); assert.equal(one("near *Paya Lebar* today"), "near *Paya Lebar* today"); assert.equal(one("*glass windows* at full height"), "glass windows at *full height*");
  assert.deepEqual(stressCues([[0, 1, "freehold", "0"]])[0], [0, 1, "*freehold*", "0"]); assert.equal(sellingPart("full height glass windows"), "full height"); assert.ok(isHype("absolutely stunning") && !isHype("freehold")); assert.ok(FORMATS.reel);
});
test("claims to check are listed", () => { const n = claimNotes([[0, 1, "*3 minutes* walk to the MRT"], [1, 2, "guaranteed returns"]]); assert.equal(n.length, 2); assert.match(n[0], /guaranteed/); assert.deepEqual(claimNotes([[0, 1, "a lovely home"]]), []); });
