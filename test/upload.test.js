import test from "node:test"; import assert from "node:assert/strict"; import { isVideo, isClip, addVideos, sizeOf, needWords, sameLook } from "../site/upload.js";
const f = (name, type = "video/mp4", size = 5e6) => ({ name, type, size, lastModified: 1 });
test("videos and photos are known, even when the phone gives no type", () => { assert.ok(isVideo(f("a.mp4"))); assert.ok(isVideo(f("IMG_1.MOV", ""))); assert.ok(!isVideo(f("a.jpg", "image/jpeg"))); assert.ok(isClip(f("a.jpg", "image/jpeg"))); assert.ok(isClip(f("a.HEIC", ""))); assert.ok(!isClip(f("notes.pdf", "application/pdf"))); assert.ok(!isClip(f("folder", ""))); });
test("several videos pile up in order, without doubles", () => { const a = addVideos([], [f("1.mp4"), f("2.mp4"), f("x.pdf", "application/pdf")]); assert.deepEqual(a.list.map((x) => x.name), ["1.mp4", "2.mp4"]); assert.equal(a.left, 1); const b = addVideos(a.list, [f("2.mp4"), f("3.mp4")]); assert.deepEqual(b.list.map((x) => x.name), ["1.mp4", "2.mp4", "3.mp4"]); assert.equal(b.left, 0); });
test("sizes read plainly", () => { assert.equal(sizeOf(400), "under 1 MB"); assert.equal(sizeOf(48e6), "48 MB"); assert.equal(sizeOf(2.34e9), "2.3 GB"); });
test("only new videos without their own captions are asked about", () => {
  const v = (id, layers = []) => ({ media: { id, kind: "video" }, layers }), photo = { media: { id: "p", kind: "image" }, layers: [] }, done = v("a", [{ cues: [[0, 1, "hi"]], clip: "a" }]), swapped = v("b", [{ cues: [[0, 1, "old"]], clip: "a" }]);
  assert.deepEqual(needWords([v("n"), v("n"), photo, done, swapped, { layers: [] }]).map((s) => s.media.id), ["n", "b"]);
});
test("new captions match the look of the old ones", () => { const old = { layers: [{ role: "caption", cues: [[0, 1, "hi"]], text: "hi", clip: "a", look: "kinetic", y: 0.7, size: 80 }] }, fresh = { layers: [] }; assert.deepEqual(sameLook([old, fresh], [fresh]), { look: "kinetic", size: 80, y: 0.7 }); assert.deepEqual(sameLook([fresh], [fresh]), {}); });
