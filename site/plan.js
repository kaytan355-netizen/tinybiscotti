// Turns Claude's edit plan into scenes. Nothing here trusts the plan: every line number, clip and time is checked
// against what is really in the project, and anything that doesn't exist is dropped and reported.
import { turnRooms } from "./transitions.js"; import { PARTS, tourOrder, tourLayers } from "./tour.js";
import { thousands, inThousands } from "./numbers.js"; import { stressCues, wholeNames, sellingWords } from "./phrases.js"; import { pickMove, photoOf, tooTight } from "./moves.js"; import { FORMATS } from "./data.js"; import { cutScene } from "./cut.js";
import { momentLayers, starCues, numbersIn, findSaid, unstar, wordTimes, SKETCH, SHOWS } from "./motion.js";
const round = (n) => +n.toFixed(2);
export const HOOK_MAX = 4;

// Editing styles set the pace. The look (fonts and colours) stays separate, in STYLES. Raise the version when you change one.
export const EDITS = [
  { id: "presenter-v1", tour: true, look: "showtime", name: "Presenter tour", about: "Words, numbers and pictures land as they're said.", gap: 0.4, maxScene: 4, zoom: true, enter: "whip", moves: ["cut", "whip", "burn", "glitch", "blackout", "rush", "wipe"], kinetic: true, cap: 100, rules: ["Open with the presenter, then change what is on screen every 2 to 4 seconds", "Cut to b-roll the moment a room or feature is named, then back to the presenter", "Use \"whip\" or \"rush\" when the place changes, and a plain cut inside a room", "Give every named place, big number and possible use a moment"] },
  { id: "rooms-v1", tour: true, look: "roombyroom", name: "Room by room", about: "Each room's name types itself on. The price waits until the end.", gap: 0.42, maxScene: 7, zoom: false, enter: "cut", moves: ["cut", "burn", "flash", "blackout", "rush"], kinetic: true, quiet: true, cap: 90, rules: ["Open on the best promise the video keeps", "Follow the natural path through the home, one room after another", "Give each room or feature a \"label\" the moment it is named, and cut to it", "Stress few words, only the ones that change a buyer's mind", "If there is no price, end on the best view and leave it out"] },
  { id: "show-v1", look: "showtell", name: "Show and tell", about: "Photos, lists and handwriting pop up around you as you talk.", gap: 0.42, maxScene: 7, zoom: false, enter: "cut", moves: ["cut", "flash", "burn", "glitch"], kinetic: true, quiet: true, cap: 94, rules: ["Keep the presenter on screen talking. The props around them do the showing", "Give almost every sentence one prop, the moment it is said, and never the same prop twice in a row", "Open with a \"wall\" or a \"stack\"", "Use \"mono\" on the old problem, then bring the colour back with the answer", "Use \"window\" at most once"] },
  { id: "clean-explainer-v1", name: "Clean explainer", about: "Calm and clear. Clean cuts, few effects.", gap: 0.45, maxScene: 5, zoom: true, enter: "cut", moves: ["cut", "fade", "slide", "wipe"], cap: 92, rules: ["Keep one idea per scene", "Use b-roll for about a quarter of the video", "End on the call to action"] },
  { id: "quick-tour-v1", tour: true, name: "Quick tour", about: "Fast cuts and big captions, for new listings.", gap: 0.32, maxScene: 3, zoom: false, enter: "zoom", moves: ["cut", "zoom", "slide", "push", "whip", "flash", "glitch", "wipe"], hot: true, cap: 108, rules: ["Prefer short, punchy lines and cut anything slow", "Open on the strongest shot, then take a natural path through the home", "Use b-roll for about half of the video"] },
  { id: "storyteller-v1", name: "Storyteller", about: "Slower and personal, for client stories.", gap: 0.9, maxScene: 7, zoom: true, enter: "fade", moves: ["cut", "fade", "burn", "wipe"], cap: 88, rules: ["Keep the story in the order it was told", "Keep natural pauses", "Use b-roll only where it shows what is being described"] },
  { id: "grand-v1", tour: true, look: "grandtour", name: "Grand tour", about: "Words stack up as they're said, in mixed fonts, over quick cuts.", gap: 0.36, maxScene: 3, zoom: false, enter: "cut", moves: ["cut", "bloom", "whip", "burn", "rush", "flash"], words: "build", cap: 100, rules: ["Open on the presenter with the biggest true promise, such as the price, the size or the street", "Change what is on screen about every 2 seconds. When one line runs longer, add \"cutaways\" of the thing being named", "Keep only lines that sell or show something new, and take the shortest clear version of each", "Use \"bloom\", \"whip\", \"burn\" or \"rush\" when the place changes, and a plain cut inside a room", "Give every scene one or two \"strong\" phrases of 1 to 4 words, copied exactly from its lines: the room, feature, size or number being shown. They turn big and yellow", "Finish on what to do next"] },
  { id: "neat-v1", look: "clean", name: "Neat and simple", about: "Small words at the bottom. No pop-ups.", gap: 0.42, maxScene: 6, zoom: false, enter: "cut", moves: ["cut", "fade"], neat: true, cap: 70, rules: ["Let the footage do the work. Never add \"text\" or an \"effect\": the only words are the captions", "Keep one idea per scene and cut anything slow", "Cut plainly, and use \"fade\" only when the place changes", "End on what to do next"] },
];
export const editStyle = (id) => EDITS.find((e) => e.id === id) || EDITS.find((e) => e.id === "clean-explainer-v1");

const pics = (m) => m && (m.kind === "video" || m.kind === "image");
/** Every use of a clip or photo in a project, repeats included. */
export const mediaIn = (p) => [...(p.script?.media || []), ...Object.values(p.guide?.clips || {}), ...(p.guide?.extra || []), ...[...p.scenes, ...(p.versions || []).flatMap((v) => v.scenes)].flatMap((s) => [s.media, s.cover?.media, ...s.layers.flatMap((l) => l.pics || [])])].filter(Boolean);
/** Every clip in a project, including ones an earlier plan left out. */
export function clipsOf(p) {
  const all = new Map(); for (const m of mediaIn(p)) if (pics(m)) all.set(m.id, m);
  return [...all.values()].map((media, i) => ({ id: "C" + (i + 1), media }));
}
/** What was said, one numbered line per caption. Words corrected in the captions win over the first transcript. */
export function linesOf(p) {
  const now = []; for (const s of p.scenes) for (const l of s.layers) if (l.cues && s.media && l.clip === s.media.id) for (const [a, b, text, w] of l.cues) now.push({ media: l.clip, s: a, e: b, text: unstar(text), ...(w ? { w } : {}) });
  const key = (x) => x.media + "@" + x.s, seen = new Map(now.map((x) => [key(x), x]));
  const list = p.script?.lines?.length ? p.script.lines.map((x) => ({ ...x, text: seen.get(key(x))?.text ?? x.text })) : [...seen.values()];
  const order = [...new Set(list.map((x) => x.media))];
  return list.sort((x, y) => order.indexOf(x.media) - order.indexOf(y.media) || x.s - y.s).map((x, i) => ({ ...x, n: i + 1 }));
}

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numbers = (t) => (String(t).toLowerCase().replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?/g) || []).map(Number);
/** Numbers in `text` that appear nowhere in what was said or in the facts. These are what an AI is most likely to make up. */
export function strayNumbers(text, source) {
  const known = new Set([...numbers(source), ...(String(source).toLowerCase().match(/[a-z]+/g) || []).map((w) => WORDS[w]).filter(Boolean)]);
  return [...new Set(numbers(text))].filter((n) => !known.has(n));
}

const sizeFor = (t) => (t.length > 44 ? 84 : t.length > 26 ? 104 : 132);
const words = (text, more = {}) => ({ role: "key", text, x: 0.5, y: 0.24, align: "center", anim: "rise", size: sizeFor(text), ...more });
const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** "C2@40" as a clip and a time in it, or null. */
function spotIn(v, clip) { const m = /^(C\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(String(v || "").trim()), media = m && clip.get(m[1]); return media ? { media, at: m[2] !== undefined && media.kind === "video" ? Math.min(+m[2], Math.max(0, (media.length || 60) - 1)) : null } : null; }
/** Keeps the parts of a plan that are real. Returns { scenes, problems }. */
export function checkPlan(raw, { lines, clips, style, source = "", target = 0, skip = [] }) {
  const problems = [], scenes = [], used = new Set(skip), clip = new Map(clips.map((c) => [c.id, c.media])), line = new Map(lines.map((l) => [l.n, l]));
  for (const [i, s] of (Array.isArray(raw?.scenes) ? raw.scenes : []).entries()) {
    const at = `Scene ${i + 1}`, text = str(s?.text, 70), out = { text, cover: null, effect: ["big", "search", "pin", "count"].includes(s?.effect) && !(s.effect === "count" && !/\d/.test(text)) ? s.effect : null, move: style.moves.includes(s?.move) ? s.move : null, ...(PARTS.includes(s?.part) ? { part: s.part } : {}) };
    if (s?.cover) { const c = spotIn(s.cover, clip); if (c) { out.cover = c.media; if (c.at !== null) out.coverAt = c.at; } else problems.push(`${at} asked for a clip that isn't here, so it was left out.`); }
    out.cutaways = arr(s?.cutaways).map((x) => ({ say: str(x?.say, 80), seconds: Math.min(4, Math.max(0.8, +x?.seconds || 2)), spot: spotIn(x?.clip, clip) })).filter((x) => x.say && x.spot).slice(0, 4);
    out.strong = arr(s?.strong).filter((x) => typeof x === "string").slice(0, 8); out.moments = arr(s?.moments).filter((x) => x && typeof x.say === "string" && SHOWS.includes(x.show) && (x.show !== "sketch" || SKETCH[x.what])).slice(0, 6)
      .filter((x) => { const odd = strayNumbers([x.text, x.title, x.big, ...arr(x.lines).map((l) => l?.text), ...arr(x.items).map((l) => l?.text)].filter(Boolean).join(" "), source); if (odd.length) problems.push(`${at}: "${odd.join(", ")}" isn't in what you said or your facts, so it wasn't shown.`); return !odd.length; });
    { const cues = arr(s?.lines).map((n) => line.get(+n)).filter(Boolean).map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]); out.moments = out.moments.filter((x) => findSaid(cues, x.say) || (problems.push(`${at}: "${str(x.say, 40)}" isn't what was said there, so nothing was shown for it.`), false)); }
    const stray = strayNumbers(text, source); if (stray.length) problems.push(`${at}: check "${stray.join(", ")}". It isn't in what you said or your facts.`);
    if (Array.isArray(s?.lines) && s.lines.length) {
      const real = s.lines.map(Number).filter((n) => line.has(n)); if (real.length < s.lines.length) problems.push(`${at} used words you didn't say, so they were left out.`);
      const fresh = real.filter((n) => !used.has(n)); fresh.forEach((n) => used.add(n)); if (!fresh.length) continue;
      const runs = []; // lines that follow on play as one cut; a pause or a jump starts a new one
      for (const n of fresh) { const l = line.get(n), last = runs.at(-1)?.at(-1); last && last.n === n - 1 && last.media === l.media && !l.jump && (l.s - last.e <= style.gap || (l.s - last.e < 0.8 && last.e - runs.at(-1)[0].s < 0.7)) ? runs.at(-1).push(l) : runs.push([l]); }
      runs.forEach((run, k) => scenes.push({ ...out, text: k ? "" : text, move: k ? null : out.move, cover: out.cover && (out.cover.id !== run[0].media || (out.coverAt !== undefined && (out.coverAt > run.at(-1).e + 1 || out.coverAt < run[0].s - 4))) ? out.cover : null, run, cutaways: out.cutaways.filter((x) => findSaid(run.map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]), x.say)) }));
    } else if (clip.has(s?.clip)) {
      const media = clip.get(s.clip), len = media.kind === "video" ? media.length || 60 : 30, dur = Math.min(Math.max(1, +s.seconds || 3), 8, len);
      scenes.push({ ...out, cover: null, media, start: media.kind === "video" ? round(Math.min(Math.max(0, +s.start || 0), Math.max(0, len - dur))) : 0, dur: round(dur) });
    } else if (text) scenes.push({ ...out, dur: 3 });
    else problems.push(`${at} had nothing real in it, so it was left out.`);
  }
  const length = scenes.reduce((n, s) => n + (s.run ? s.run.at(-1).e - s.run[0].s : s.dur), 0);
  if (target && scenes.length && (length > target * 1.25 || length < target * 0.6)) problems.push(`This came out at about ${Math.round(length)} seconds, not ${target}.`);
  const done = { scenes, problems, length }; return style.tour ? tourOrder(done, raw, source) : done;
}

/** Makes editor scenes from a checked plan. */
export function buildScenes(checked, { lines, clips, style, uid, format = "reel" }) {
  const speech = (s, out, layers) => { // the captions, with the stressed words marked and anything shown big left out of them
    let cues = s.run.map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]); cues = wholeNames(cues, wordTimes); const look = style.words || "duo", kinetic = style.kinetic || (!style.words && s.moments?.some((m) => m.by === "tour")); if (!kinetic) { const say = [...(s.strong || []), ...(style.words ? (s.moments || []).filter((x) => x.by === "tour").map((x) => x.say) : [])]; cues = stressCues(say.length ? starCues(cues, say) : cues); if (style.words && !cues.some((c) => c[2].includes("*"))) { const f = FEATURE.exec(cues.map((c) => c[2]).join(" ")); if (f) cues = starCues(cues, [f[0]]); } return { cues, text: cues.map((c) => c[2]).join("\n"), look, hot: false }; } const strong = s.strong?.length ? s.strong : numbersIn(cues); cues = stressCues(starCues(cues, strong));
    const m = momentLayers(style.kinetic ? s.moments || [] : s.moments.filter((m) => m.by === "tour"), cues, { start: out.start, dur: out.dur, clips, uid }); layers.push(...m.layers.map((l) => (wide && l.role === "sketch" ? { ...l, y: 0.6 } : l))); (checked.problems ||= []).push(...m.problems); return { cues, text: cues.map((c) => c[2]).join("\n"), look, hot: false, ...(m.skip.length ? { skip: m.skip } : {}) }; };
  const from = new Map(), media = new Map(clips.map((c) => [c.media.id, c.media])), wide = format === "video";
  let lastMove = null; return inThousands(turnRooms(checked.scenes.flatMap((s, i) => {
    const fx = { big: { role: "mix", size: s.text.length > 30 ? 118 : 146 }, search: { role: "search", size: 50 }, pin: { role: "pin", size: 50, y: 0.42 }, count: { anim: "count" } }[s.effect], layers = s.text && !style.neat ? [words(s.effect === "big" ? s.text : s.text.replace(/\*/g, ""), { anim: "pop", ...(wide ? { y: 0.2 } : {}), ...fx })] : [], out = { id: uid(), backdrop: "plain", enter: s.move ? s.move : i ? (style.enter === "whip" && s.cover === null && s.run && i % 4 === 2 ? "whip" : style.enter === "zoom" && i % 2 ? "zoom" : style.enter === "fade" ? "fade" : "cut") : "cut" };
    if (s.run) {
      const a = s.run[0], z = s.run.at(-1), before = lines.find((l) => l.n === a.n - 1 && l.media === a.media), after = lines.find((l) => l.n === z.n + 1 && l.media === z.media);
      out.media = media.get(a.media); out.start = round(Math.max(0, before?.e ?? 0, a.s - 0.08)); if (out.start > a.s) out.start = a.s;
      const end = Math.min(z.e + 0.14, after ? Math.max(z.e, after.s) : Infinity, out.media.length || Infinity);
      out.dur = round(Math.max(0.5, end - out.start));
      layers.push({ role: "caption", x: 0.5, y: wide ? 0.84 : style.neat ? 0.75 : 0.68, align: "center", anim: "words", hot: !!style.hot, ...(style.neat ? { size: 70, low: true } : {}), clip: a.media, ...speech(s, out, layers) });
      if (s.cover) { // b-roll carries on from where it last stopped
        const len = s.cover.length || 60, video = s.cover.kind === "video"; let at = s.coverAt ?? from.get(s.cover.id) ?? 0; if (at + out.dur > len) at = 0;
        out.cover = { media: s.cover, start: video ? round(at) : 0 }; from.set(s.cover.id, at + out.dur);
      }
    } else { out.dur = s.dur; if (s.media) { out.media = s.media; out.start = s.start; out.volume = 0; } else out.backdrop = "window"; }
    if (style.words && s.facts) { const told = numbers((s.run || []).map((l) => l.text).join(" ")); s = { ...s, facts: s.facts.filter((f) => !numbers(f).some((n) => told.includes(n))) }; if (!s.facts.length) s.facts = null; } // the words already show it big as it's said
    if (style.tour) tourLayers(s, out, layers, uid);
    if (photoOf(out) && format !== "post") { Object.assign(out, pickMove(photoOf(out), lastMove, Math.max(0, Object.values(EDITS).indexOf(style)))); lastMove = out; } if (tooTight(out.media, FORMATS[format])) { out.fit = "whole"; out.soft = true; } // video is never zoomed by itself: it costs sharpness and pushes people out of the picture
    out.dim = s.text && out.media ? 0.2 : 0; out.layers = layers.map((l) => ({ ...l, id: uid() })); return cutAway(out, s, uid);
  }), style.id));
}

/** Cuts a scene where something is named, and shows that thing there while the voice carries on. */
function cutAway(scene, s, uid) {
  if (!s.run || scene.cover || !s.cutaways?.length) return [scene]; const cues = s.run.map((l) => [l.s, l.e, l.text, ...(l.w ? [l.w] : [])]), out = [scene]; let free = 0;
  for (const c of s.cutaways.map((x) => ({ ...x, at: (findSaid(cues, x.say)?.at ?? -9) - scene.start })).sort((a, b) => a.at - b.at)) {
    const last = out.at(-1), begun = scene.dur - last.dur, from = Math.max(1, c.at); /* never a blink of a shot first */ if (c.at < -1 || from < free || scene.dur - from < 0.7) continue; const at = c.spot.at ?? 0; if (c.spot.media.id === scene.media.id && at < scene.start + scene.dur + 1 && at > scene.start - 4) continue;
    const [a, b] = cutScene(last, from - begun, uid), much = scene.dur - from - c.seconds < 0.6 ? scene.dur - from : c.seconds, [mid, rest] = b.dur - much > 0.3 ? cutScene(b, much, uid) : [b]; mid.cover = { media: c.spot.media, start: c.spot.media.kind === "video" ? round(at) : 0 }; mid.cutaway = true; out.splice(-1, 1, a, mid, ...(rest ? [rest] : [])); free = from + much + 0.8; if (!rest) break;
  }
  return out;
}

/** The opening: a real moment from the footage with the hook on screen. A sentence is never cut short; if it runs long, it plays silent. */
export function hookScene(hook, { lines, clips, uid }) {
  const text = thousands(str(hook.text, 70)), size = text.length > 50 ? 96 : text.length > 30 ? 116 : 144, scene = { id: uid(), hook: true, backdrop: "window", dur: 3, dim: 0.25, enter: "cut", layers: [{ id: uid(), role: "key", text, x: 0.5, y: 0.34, align: "center", anim: "pop", size }] };
  const first = lines.find((l) => l.n === +hook.line), media = first ? clips.find((c) => c.media.id === first.media)?.media : clips[0]?.media; if (!media) return scene;
  scene.media = media; scene.start = 0; if (media.kind === "video") { scene.dur = Math.min(3, media.length || 3); scene.volume = 0; }
  if (first) {
    let end = first; while (!/[.!?。！？]$/.test(end.text)) { const n = lines.find((l) => l.n === end.n + 1 && l.media === end.media); if (!n || n.e - first.s > HOOK_MAX) break; end = n; }
    const whole = /[.!?。！？]$/.test(end.text) || !lines.some((l) => l.n === end.n + 1 && l.media === end.media), len = end.e - first.s;
    scene.start = round(Math.max(0, first.s - 0.08)); if (whole && len <= HOOK_MAX) { scene.volume = 1; scene.dur = round(Math.max(1.6, len + 0.2)); }
    if (media.length) scene.dur = round(Math.max(0.5, Math.min(scene.dur, media.length - scene.start)));
  }
  return scene;
}

/** Name, CEA number, phone and agency. Lines the agent hasn't filled in are left off, never guessed. */
export function endCard(brand, { uid, format = "reel" }) {
  const b = brand || {}, u = format === "video" ? 0.62 : 1, row = (role, text, y, size) => text && { id: uid(), role, text, x: 0.5, y, align: "center", anim: "rise", stack: true, size: Math.round(size * u) };
  return { id: uid(), end: true, dur: 4, backdrop: "plain", enter: "fade", layers: [row("key", str(b.name, 40), 0.36, 124), row("small", b.cea && "CEA Reg. No. " + str(b.cea, 20), 0.44, 56), row("small", str(b.phone, 30), 0.5, 72), row("small", str(b.agency, 60), 0.57, 52), row("small", b.licence && "Licence No. " + str(b.licence, 20), 0.62, 46)].filter(Boolean) };
}
export const missingDetails = (b) => [["name", "name"], ["cea", "CEA registration number"], ["phone", "phone number"], ["agency", "agency name"], ["licence", "agency licence number"]].filter(([k]) => !String(b?.[k] || "").trim()).map(([, n]) => n);

/** Shares lines out into `count` parts of similar length, breaking at the ends of sentences and at long pauses. */
export function splitLines(lines, count) {
  const n = Math.min(count, lines.length), ends = []; let sum = 0; for (const l of lines) ends.push((sum += l.e - l.s));
  const cuts = [0];
  for (let k = 1; k < n; k++) {
    let best = null, low = Infinity; for (let i = cuts[k - 1]; i < lines.length - (n - k); i++) { const a = lines[i], b = lines[i + 1], gap = a.media !== b.media ? 3 : b.s - a.e, cost = Math.abs(ends[i] - (sum * k) / n) + (/[.!?。！？]$/.test(a.text) ? 0 : sum * 0.12) - Math.min(3, Math.max(0, gap)) * sum * 0.01; if (cost < low) { low = cost; best = i + 1; } }
    cuts.push(best);
  }
  return cuts.map((a, i) => lines.slice(a, cuts[i + 1] ?? lines.length)).filter((p) => p.length);
}
/** Marks a video as part of a series: a label at the start, and a card pointing to the next part. */
export function markPart(scenes, { n, of, next, uid }) {
  scenes[0].layers.push({ id: uid(), role: "small", text: `Part ${n} of ${of}`, x: 0.5, y: 0.15, align: "center", anim: "rise", size: 54, tag: true });
  if (n < of) scenes.push({ id: uid(), dur: 2.5, backdrop: "plain", enter: "slide", layers: [{ id: uid(), role: "small", text: `Next, part ${n + 1}`, x: 0.5, y: 0.38, align: "center", anim: "rise", stack: true, size: 64 }, ...(next ? [{ id: uid(), role: "key", text: next, x: 0.5, y: 0.47, align: "center", anim: "pop", stack: true, size: sizeFor(next) }] : [])] });
  return scenes;
}

const SMALLS = /^(?:(?:and|but|so|or|we|i|you|it|it's|a|an|the|to|of|is|are|for|with|that|this|also|have|has|here|there)[ ,]*)+$/i;
// What a room shot is usually about. In a style where the words are the show, each shot stresses at least one of these.
const FEATURE = /\b(?:(?:walk(?:ing)?[- ]?in |walking |dark wooden |full height |queen size |king size |double )?(?:wardrobe|mirror|bed)(?: space)?|jewell?ery|island|vanity|hair ?dryer|storage|projector|balcony|desk|monitor|curtains?|lights?|kitchen|living room|dining (?:room|area)|study|bath ?room|toilet|shower|bath ?tub|garden|pool|patio|terrace|yard|garage|gym|lift|drawers|shelves|view)\b/i;
/** A plain edit made without tinybiscotti: whole sentences that sell, in the order they were said, up to the length asked for. Used when it can't be reached, so nobody is left with only captions. */
export function simplePlan(lines, target = 30, clips = []) {
  const parts = []; for (const l of lines) { const p = parts.at(-1), was = p?.at(-1); if (!p || was.media !== l.media || /[.!?。！？]["')]*$/.test(was.text) || l.jump || l.s - was.e > 1.2 || l.e - p[0].s > 8 || (/^(?:And|But|So|We|It|It's|Here|There|For|This|These)\b/.test(l.text) && !SMALLS.test(was.text))) parts.push([l]); else p.push(l); }
  while (parts.some((p, i) => p.length > 1 && SMALLS.test(p.at(-1).text) && p.pop())); // never end on "and we"
  const long = (p) => p.reduce((n, l) => n + l.e - l.s, 0), list = parts.map((p, i) => ({ p, i, v: sellingWords(p.map((l) => [l.s, l.e, l.text])).reduce((n, h) => n + 1 + h.level, 0) / Math.max(1.5, long(p)) + (i ? 0 : 9) + (p.length > 1 ? 0.3 : 0) - (long(p) < 1.2 || SMALLS.test(p[0].text) && p.length < 2 ? 4 : 0) })), keep = []; let n = 0;
  for (const x of [...list].sort((a, b) => b.v - a.v || a.i - b.i)) { if (n >= target * 0.9) break; if (n + long(x.p) > target * 1.15) continue; keep.push(x); n += long(x.p); }
  const scenes = keep.sort((a, b) => a.i - b.i).map((x) => ({ lines: x.p.map((l) => l.n), p: x.p })), at = (id) => clips.findIndex((c) => c.media.id === id);
  clips.forEach((c, i) => { if (lines.some((l) => l.media === c.media.id)) return; const s = scenes.filter((x) => !x.cutaways && long(x.p) >= 2.4 && (scenes.length < 2 || x !== scenes[0])).sort((a, b) => Math.abs(at(a.p[0].media) - i) - Math.abs(at(b.p[0].media) - i))[0]; if (!s) return; const words = s.p.flatMap((l) => l.text.split(/\s+/)), k = Math.max(1, Math.floor(words.length / 2)); s.cutaways = [{ say: words.slice(k, k + 3).join(" "), clip: c.id, seconds: 2 }]; }); // a silent shot plays under the talking nearest to where it was filmed
  return { scenes: scenes.map(({ p, ...x }) => x), notes: [] };
}
