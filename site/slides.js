// Carousel and story slides: what goes on each, how it is laid out, and checks on what Claude writes.
import { thousands } from "./numbers.js"; import { strayNumbers } from "./plan.js";
export const LAYOUTS = { cover: "Full photo", photo: "Photo and words", text: "Words only", list: "List of facts", cta: "Call to action" };
export const GOALS = { enquire: ["Get enquiries", "Make a buyer or seller want to message the agent."], teach: ["Teach something", "Give one useful thing people will save or share."], trust: ["Build trust", "Show how the agent works, honestly."], stand: ["Stand out", "Take a clear, fair point of view."] };
const s = (layout, kicker, head, body = "", rows = []) => ({ layout, kicker, head, body, rows });
// `extra` slides are added in order when more than four are wanted. They go in just before the last slide.
export const STRUCTURES = {
  house: { name: "House story", hint: "Why this house, who it suits, the measurements, then what to do next.", slides: [s("cover", "", "Why this house?", "Say the one thing you can't get elsewhere."), s("photo", "A good fit", "Who does it suit?", "Describe how someone would use the home."), s("list", "The details", "The measurements", "", [["Size", ""], ["Bedrooms", ""], ["Bathrooms", ""], ["Price", ""]]), s("cta", "", "Want to see it?", "Message me to book a viewing.")], extra: [s("photo", "Inside", "The best room", "Say what makes it good."), s("photo", "Nearby", "What's around it", "Name places you have checked.")] },
  listed: { name: "Just listed", hint: "The home, the best room, the facts, then what to do next.", slides: [s("cover", "Just listed", "Project or street name", "The one thing that makes it different."), s("photo", "Inside", "The best room", "Say what makes it good."), s("list", "The facts", "At a glance", "", [["Type", ""], ["Size", ""], ["Floor", ""], ["Price", ""]]), s("cta", "", "Come and see it", "Message me to book a viewing.")], extra: [s("photo", "Look closer", "A detail people miss", "Say it in one line."), s("photo", "Nearby", "What's around it", "Name places you have checked.")] },
  recap: { name: "Year or month recap", hint: "Your moments, one a slide, told like a person.", slides: [s("cover", "The recap", "What this year taught me", "Swipe for the real version."), s("photo", "January", "The first moment", "What happened, in your own words."), s("photo", "June", "The hard one", "What went wrong, and what you did."), s("cta", "", "What's your plan next year?", "Tell me and we'll work it out.")], extra: [s("photo", "September", "The one I won't forget", "Only share what the client agreed to."), s("text", "The lesson", "What I'd do again", "One honest line.")] },
  opinion: { name: "Your view", hint: "What you think, where it comes from, what it means, then ask theirs.", slides: [s("cover", "My view", "Say what you think in one line", "Swipe for why."), s("photo", "What I'm seeing", "The thing you noticed", "Say where: a viewing, a client, a street."), s("text", "So what?", "What it means for you", "One line for a buyer or an owner."), s("cta", "", "Do you agree?", "Tell me what you're seeing.")], extra: [s("photo", "For example", "One real case", "Only share what you're allowed to."), s("text", "The other side", "Where I could be wrong", "Say it honestly.")] },
  lessons: { name: "Lessons", hint: "What the job taught you, one honest line a slide.", slides: [s("cover", "", "What this job taught me", "It isn't really about property."), s("text", "One", "The first lesson", "What happened, in one line."), s("photo", "Two", "The second lesson", "What you do differently now."), s("cta", "", "What would you add?", "Tell me in the comments.")], extra: [s("text", "Three", "The hard one", "What it cost you."), s("photo", "Four", "The one I tell everyone", "Keep it short.")] },
  tips: { name: "Tips", hint: "A promise, one tip a slide, then what to do next.", slides: [s("cover", "", "Your promise in a few words", "Swipe for the tips."), s("photo", "Tip 1", "First tip", "Explain it in one line."), s("photo", "Tip 2", "Second tip", "Explain it in one line."), s("cta", "", "Save this for later", "Message me with your question.")], extra: [s("photo", "Tip 3", "Third tip", "Explain it in one line."), s("text", "Tip 4", "Fourth tip", "Explain it in one line.")] },
  sold: { name: "Sold, rented or bought", hint: "The result, the problem, what you did, then what to do next.", slides: [s("cover", "Sold", "Project or street name", ""), s("text", "The start", "What the owner needed", "Only share what they agreed to."), s("photo", "The work", "What we did", "Say what changed."), s("cta", "", "Thinking of selling?", "Message me for a chat.")], extra: [s("list", "The result", "How it went", "", [["Days on the market", ""], ["Viewings", ""]]), s("text", "The lesson", "What helped most", "One honest line.")] },
  auto: { name: "Let tinybiscotti pick", hint: "tinybiscotti chooses the best order for your topic." },
};
/** Starter slides for a structure, 4 to 6 of them. */
export function starter(id, count) { const t = STRUCTURES[id]?.slides ? STRUCTURES[id] : STRUCTURES.tips; return [...t.slides.slice(0, -1), ...t.extra.slice(0, Math.max(0, count - 4)), t.slides.at(-1)].map((x) => ({ ...x, rows: x.rows.map((r) => [...r]) })); }

const cut = (v, n) => String(v ?? "").replace(/[^\S\n]+/g, " ").trim().slice(0, n);
export const rowsText = (rows) => (rows || []).map(([a, b]) => `${a} | ${b || ""}`).join("\n");
/** Makes one editor scene from a slide. Words flow from a fixed edge and shrink to fit, so long text never runs off. */
export function layoutSlide(x, { uid, format, media = null, contact = "" }) {
  const story = format === "story", id = LAYOUTS[x.layout] ? x.layout : "text", big = story ? 1.06 : 1;
  const pic = id === "text" ? null : media, half = pic && (id === "photo" || id === "list"), over = pic && !half, photoH = id === "list" ? 0.36 : story ? 0.52 : 0.58;
  const flow = over ? { edge: "bottom", y: story ? 0.78 : 0.92, max: 0.62 } : half ? { edge: "top", y: photoH + (story ? 0.035 : 0.045), max: story ? 0.8 - photoH : 0.9 - photoH } : { edge: "top", y: story ? 0.2 : 0.13, max: story ? 0.58 : 0.76 };
  const size = { cover: 150, photo: 104, text: 156, list: half ? 92 : 128, cta: 150 }[id] * big * (String(x.head).length > 34 ? 0.8 : 1), out = [];
  const add = (slot, role, text, px, more = {}) => { if (String(text || "").trim()) out.push({ id: uid(), slot, role, text, size: Math.round(px), x: 0.08, y: 0.5, align: "left", stack: true, anim: "rise", delay: out.length * 0.18, ...more }); };
  add("kicker", "small", x.kicker, (id === "cover" ? 40 : 42) * big, id === "cover" ? { tag: true } : { accent: true }); add("head", "key", x.head, size, id === "cover" ? { anim: "pop" } : {}); add("body", "small", x.body, (id === "photo" ? 46 : 52) * big);
  if (id === "list") add("rows", "rows", rowsText(x.rows), (half ? 42 : 50) * big, { x: 0.5 }); if (id === "cta") add("contact", "small", contact, 38 * big, { accent: true });
  return { id: uid(), slide: id, dur: id === "list" ? 6 : 4.5, backdrop: "plain", enter: "slide", flat: !over, flow, layers: out, ...(pic ? { media: pic, start: 0, volume: 0, motion: "in", ...(half ? { layout: "top", photoH } : { shade: true, light: true }) } : {}) };
}
const base = { head: "DM Serif Display", headWeight: 400, italic: false, body: "Poppins", bodyWeight: 500, box: false, shadow: false };
/** A white page with framed photos, like a property magazine. */
export const GALLERY = { ...base, id: "gallery", name: "White gallery", text: "#1c1a17", accent: "#8b4a2b", bgA: "#ffffff", bgB: "#ffffff", frame: true };
/** Takes a deep ground colour and a pale accent from the photo's own pixels, so the words always belong with the picture. */
export function matchLook(px) {
  let x = 0, y = 0, weight = 0;
  for (let i = 0; i < px.length; i += 4) { const [r, g, b] = [px[i], px[i + 1], px[i + 2]].map((v) => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; if (d < 0.06) continue; const h = (hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * (Math.PI / 3); x += Math.cos(h) * d; y += Math.sin(h) * d; weight += d; }
  const hue = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360), sat = weight ? Math.min(0.42, Math.max(0.16, (weight / (px.length / 4)) * 1.6)) : 0.06;
  const hex = (s, l) => "#" + [0, 8, 4].map((n) => { const k = (n + hue / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("");
  const bg = hex(sat, 0.17); return { ...base, id: "match", name: "Match my photos", text: "#ffffff", accent: hex(Math.min(0.7, sat * 1.7), 0.8), bgA: bg, bgB: bg };
}
/** Reads a slide back from its scene, so words changed in the editor are kept. */
export function slideOf(scene) { const t = (k) => scene.layers.find((l) => l.slot === k)?.text || ""; return { layout: scene.slide || "text", kicker: t("kicker"), head: t("head"), body: t("body"), rows: t("rows").split("\n").filter(Boolean).map((r) => { const [a, ...b] = r.split("|"); return [a.trim(), b.join("|").trim()]; }) }; }

/** Keeps only what is usable from Claude's answer: real layouts, real photos, 4 to 6 slides (3 or more for a story). */
export function checkSlides(raw, { clips, source, count, format }) {
  const problems = [], ids = new Map(clips.map((c) => [c.id, c.media])), max = Math.min(6, count || 6), all = Array.isArray(raw?.slides) ? raw.slides.filter((x) => x && typeof x === "object") : [];
  const slides = all.map((x, i) => {
    const rows = (Array.isArray(x.rows) ? x.rows : []).filter((r) => Array.isArray(r) && cut(r[0], 40) && cut(r[1], 40)).slice(0, 7).map((r) => [cut(r[0], 40), cut(r[1], 40)]), out = { layout: LAYOUTS[x.layout] ? x.layout : "text", kicker: cut(x.kicker, 32), head: cut(x.head, 80), body: cut(x.body, 200), rows, media: ids.get(x.photo) || null };
    if (x.photo && !out.media) problems.push(`Slide ${i + 1} asked for a photo that isn't here.`); if (out.layout === "list" && !rows.length) out.layout = "text";
    const stray = strayNumbers([out.kicker.replace(/^(tip|step|reason|no\.?)\s*\d+$/i, ""), out.head, out.body, ...rows.flat()].join(" "), `${source} ${all.length} ${all.length - 1} ${all.length - 2}`); if (stray.length) problems.push(`Slide ${i + 1}: check "${stray.join(", ")}". It isn't in your topic or facts.`); return out;
  }).filter((x) => x.head || x.body || x.rows.length);
  const kept = slides.length > max ? [...slides.slice(0, max - 1), slides.at(-1)] : slides; if (kept.length && kept.length < (format === "story" ? 3 : 4)) problems.push(`tinybiscotti only had enough for ${kept.length} slides. Add more facts for a longer post.`);
  for (const x of kept) { for (const k of ["kicker", "head", "body"]) x[k] = thousands(x[k]); x.rows = x.rows.map((r) => r.map(thousands)); }
  return { slides: kept, problems };
}

/** A plain zip file with no compression, which suits pictures. files: [name, Uint8Array]. */
export function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const parts = [], dir = []; let at = 0; const enc = new TextEncoder();
  for (const [name, data] of files) { const n = enc.encode(name), h = new DataView(new ArrayBuffer(30)), sum = crc(data); [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [12, 0x21, 2], [14, sum, 4], [18, data.length, 4], [22, data.length, 4], [26, n.length, 2]].forEach(([o, v, z]) => (z === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)));
    const d = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 0x21, 2], [16, sum, 4], [20, data.length, 4], [24, data.length, 4], [28, n.length, 2], [42, at, 4]].forEach(([o, v, z]) => (z === 4 ? d.setUint32(o, v, true) : d.setUint16(o, v, true))); parts.push(h, n, data); dir.push(d, n); at += 30 + n.length + data.length; }
  const size = dir.reduce((n, x) => n + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, at, 4]].forEach(([o, v, z]) => (z === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true))); return new Blob([...parts, ...dir, e], { type: "application/zip" });
}
