// The rules for a home tour, used by the editing styles marked `tour` in plan.js: one order, the key facts first, the price last, and each room named as it is reached.
// tinybiscotti says what each part is. This makes sure of it, and only ever shows a fact that was said or typed in.
import { findSaid, unstar } from "./motion.js"; import { sellingWords } from "./phrases.js";
export const PARTS = ["hook", "area", "name", "size", "fits", "nearby", "room", "price", "ask"];
const N = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, UNIT = "(sq(?:uare)?\\.? ?(?:ft|feet|foot|m(?:et(?:er|re)s?)?\\b)|sqft|sqm)";
const flat = (t) => String(t ?? "").toLowerCase().replace(/(\d),(?=\d{3})/g, "$1").replace(/\s+/g, " "), digits = (t) => flat(t).replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) => N[w]), text = (v) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const ROOMS = { beds: "(?:bed ?rooms?|bedders?|beds?)", baths: "(?:bath ?rooms?|baths?)" }, metric = (u) => /m/.test(u.replace(/^square/, "sq"));
/** Every sum of money in some words, as numbers. Prices for each square foot don't count. */
const sums = (t) => [...flat(t).matchAll(/(\$ ?)?(\d+(?:\.\d+)?) ?(k|m|mil|million|thousand)?\b(?! ?(?:psf|per square|\/ ?sq))/g)].filter((m) => m[1] || m[3]).map((m) => +(m[2] * ({ k: 1e3, thousand: 1e3, m: 1e6, mil: 1e6, million: 1e6 }[m[3]] || 1)).toFixed(0));
/** The facts that can be shown: only those found, with the right unit beside them, in what was said or typed in. */
export function keyFacts(raw, source) {
  const out = {}, src = digits(source); if (!raw || typeof raw !== "object") return out;
  for (const [k, room] of Object.entries(ROOMS)) { const n = parseInt(digits(text(raw[k]))); if (n > 0 && new RegExp(`(?<![\\d.])${n} ?(?:[a-z-]+ ){0,2}?${room}\\b`).test(src)) out[k] = n; }
  const s = new RegExp(`(\\d+(?:\\.\\d+)?) ?${UNIT}`).exec(digits(text(raw.size))); if (s) for (const m of src.matchAll(new RegExp(`(?<![\\d.])(\\d+(?:\\.\\d+)?) ?${UNIT}`, "g"))) { if (+m[1] !== +s[1] || metric(m[2]) !== metric(s[2])) continue; const land = /\bland(?: size| area)?(?: of| is|:)? ?$/.test(src.slice(0, m.index)) || /^ ?(?:of )?land\b/.test(src.slice(m.index + m[0].length)); out.size = `${(+m[1]).toLocaleString("en-US")} ${metric(m[2]) ? "sqm" : "sq ft"}${land ? " land" : ""}`; break; }
  const price = text(raw.price).replace(/[*~\n]/g, " ").trim().slice(0, 24), sum = sums(price); if (sum.length === 1 && sums(source).includes(sum[0])) out.price = price; return out;
}
const rows = (f) => { const r = [f.beds && `${f.beds} BED`, f.baths && `${f.baths} BATH`].filter(Boolean).join(", "); return f.size || f.beds ? [f.size, r].filter(Boolean).map((t) => `*${t}*`) : []; };

const cuesOf = (s) => (s.run || []).map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]), long = (s) => (s.run ? s.run.at(-1).e - s.run[0].s : s.dur || 0), ends = (t) => /[.!?。！？]["')]*$/.test(unstar(t).trim());
const OTHER_MONEY = /renovat|spent|maintenance|rebate|deposit|stamp|absd|loan|\bfees?\b|worth of/i, MONEY = /\$|million|\bmil\b|thousand|\d ?[mk]\b|dollar|psf|per square/i;
const priced = (t) => sums(t).length > 0 && !OTHER_MONEY.test(t);
/** Takes the sentence with the asking price out of the middle of a scene, so it can wait for the end. */
function apart(scenes) {
  return scenes.flatMap((s) => {
    if (!s.run || s.part === "price" || s.part === "ask") return [s]; const cues = cuesOf(s), groups = [[]]; s.run.forEach((l, i) => { groups.at(-1).push(i); if (ends(l.text) && i < s.run.length - 1) groups.push([]); });
    const hits = sellingWords(cues).filter((h) => h.kind === "price" && MONEY.test(h.text)), money = groups.map((g) => g.some((i) => hits.some((h) => h.cue <= i && h.last >= i)) && !OTHER_MONEY.test(g.map((i) => s.run[i].text).join(" "))); if (!money.includes(true)) return [s];
    const out = []; groups.forEach((g, k) => { const last = out.at(-1), part = money[k] ? "price" : s.part; if (last && last.money === money[k]) last.run.push(...g.map((i) => s.run[i])); else out.push({ ...s, part, money: money[k], run: g.map((i) => s.run[i]) }); });
    const first = out.find((x) => !x.money) || out[0]; return out.map(({ money: _, ...x }) => ({ ...x, moments: (s.moments || []).filter((m) => findSaid(cuesOf(x), m.say)), ...(x.run === first.run ? {} : { text: "", move: null, cover: null }) }));
  });
}

const PLACE = "(?:(?:dry|wet|open|enclosed|main|indoor|outdoor|guest|common|junior|master|family|private|swimming|roof|front|helper'?s) )*(?:(?:living|dining|family|guest|powder|study|laundry|utility|helper'?s|outdoor) (?:room|area|hall)|(?:in|out)door dining|kitchen|master suite|bed ?room|bath ?room|toilet|balcony|patio|garden|backyard|courtyard|pool|home office|garage|car porch|roof ?(?:top )?terrace|basement|attic|gym|store ?room|service yard|walk in wardrobe|foyer|hallway|wet bar)";
const NAMED = new RegExp(`(?<![\\w'-])${PLACE}(?![\\w'-])(?! (?:view|views|facing|access|side|table|island|mall)\\b)`, "gi"), PASSING = /\b(?:no|not|without|near|nearby|beside|overlooking|opposite|facing|next to|close to|\d+|two|three|four|five|six|seven|eight|nine|ten)(?: (?:a|an|the|your|own))?$/i;
/** The rooms named in some captions, as they were said. A street with a room's name in it, a view of one or a count of them isn't a room. */
export function roomsSaid(cues) {
  const said = cues.map((c) => unstar(c[2])).join(" ").replace(/\s+/g, " "), out = []; for (const m of said.matchAll(NAMED)) { const before = said.slice(0, m.index).trim(); if (PASSING.test(before.replace(/[,;:]$/, "")) || (/^\p{Lu}/u.test(m[0]) && /\p{Lu}\p{Ll}+$/u.test(before))) continue; const hit = findSaid(cues, m[0], out.at(-1)?.at ?? -1); if (hit) out.push({ ...hit, text: m[0].toLowerCase() }); } return out;
}

const KEEP = new Set(["title", "number", "label", "point", "photo", "object", "stack"]), BIG = 3;
const shownBy = (m) => [m.text, m.title, m.big, ...[m.lines, m.items].flatMap((l) => (Array.isArray(l) ? l.map((x) => x?.text) : []))].filter((t) => typeof t === "string").join(" ");
/** Puts a checked plan into the order of a home tour. Adds what buildScenes then draws: `facts` on the first shot, `price` on the last, and a label for each room. */
export function tourOrder(checked, raw, source) {
  if (raw?.kind !== "home" || !checked.scenes.length) return checked; let at = checked.scenes.some((s) => s.part) ? "hook" : "", scenes = checked.scenes.map((s) => ({ ...s, part: (at = s.part || at) })); const labelled = !!at;
  scenes = apart(scenes).map((s, i) => [s, PARTS.indexOf(s.part || (i ? "room" : "hook")), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([s]) => s);
  const facts = keyFacts(raw.facts, source), last = scenes.at(-1), open = rows(facts), told = scenes.some((s) => s.part === "price" && s.run) || scenes.some((s) => s.run && priced(s.run.map((l) => l.text).join(" ")));
  for (const s of scenes) if (s !== last && s.part !== "price" && s.part !== "ask") { if (priced(s.text || "")) s.text = ""; s.moments = (s.moments || []).filter((m) => !priced(shownBy(m))); }
  if (open.length) { const s = scenes.slice(0, 2).find((x) => long(x) >= 1.8) || scenes[0], cues = cuesOf(s); s.facts = open; s.text = ""; s.moments = (s.moments || []).filter((m) => { const h = findSaid(cues, m.say); return !h || h.at - cues[0][0] >= BIG - 0.2; }); }
  if (facts.price && !told && !(last.moments || []).some((m) => priced(shownBy(m))) && !priced(last.text || "") && !last.facts) { const cues = cuesOf(last), from = Math.max(0, long(last) - BIG); last.price = facts.price; last.text = ""; last.moments = (last.moments || []).filter((m) => { const h = findSaid(cues, m.say); return h && h.at - cues[0][0] < from - 1.2; }); }
  for (const s of scenes) { if (!s.run) continue; const cues = cuesOf(s), h = sellingWords(cues).find((x) => x.name), hit = h && findSaid(cues, h.text); if (!hit || (s.facts && hit.at - cues[0][0] < BIG) || (s.moments || []).some((m) => { const o = findSaid(cues, m.say); return o && o.at < hit.end + 1 && o.end > hit.at - 1; })) continue; s.moments = [...(s.moments || []), { say: h.text, show: "title", by: "tour" }]; }
  const done = []; scenes.forEach((s, i) => {
    if (!s.run || (labelled ? s.part !== "room" : !i)) return; const cues = cuesOf(s), near = (t) => (s.moments || []).filter((m) => { const h = findSaid(cues, m.say); return h && Math.abs(h.at - t) < 1.6; });
    for (const r of roomsSaid(cues)) { if (done.some((d) => d === r.text || d.endsWith(" " + r.text)) || (s.facts && r.at - cues[0][0] < BIG) || (s.price && r.at - cues[0][0] > long(s) - BIG - 1)) continue; const by = near(r.at), own = by.find((m) => m.show === "label"); if (own) { done.push(r.text); continue; } if (by.some((m) => KEEP.has(m.show) || m.by === "tour")) continue; s.moments = [...(s.moments || []).filter((m) => !by.includes(m)), { say: r.text, show: "label", by: "tour" }]; done.push(r.text); }
  });
  return { ...checked, scenes };
}
/** Draws the facts, the price and the room names onto a finished scene. They keep the times given here, and changing the amount of effects leaves them alone. */
export function tourLayers(s, out, layers, uid) {
  const stack = (t, delay, until) => { for (const l of layers) if (l.role !== "caption" && (l.until ?? out.dur) > delay && (l.delay || 0) < (until ?? out.dur)) l.until = Math.max((l.delay || 0) + 0.3, delay - 0.05); layers.push({ id: uid(), role: "stack", text: t, x: 0.5, y: 0.24, align: "center", anim: "rise", behind: true, clear: true, by: "tour", auto: false, ...(delay ? { delay } : {}), ...(until && until < out.dur - 0.15 ? { until } : {}) }); };
  if (s.facts) stack(s.facts.join("\n"), 0, BIG); if (s.price) stack(`asking ${/month|rent/i.test(s.price) ? "rent" : "price"}\n*${s.price}*`, Math.max(0, +(out.dur - BIG).toFixed(2)));
  for (const l of layers) if (l.by === "tour" && l.role === "typed" && (l.until ?? out.dur) - (l.delay || 0) < 1) l.delay = Math.max(0, +((l.until ?? out.dur) - 1).toFixed(2));
}
