// Filming plans: what to film, what to say and in what order, for the videos agents make most. {key} is a fact the agent types once; ___ is something only they know. Never put a made-up fact in a line.
const F = { area: ["Area or street", "Where is it?"], type: ["Kind of home", "For example, 3-bedroom condo"], size: ["Size", "For example, 1,200 sq ft"], best: ["Best thing about it", "For example, the open view"], price: ["Price", "Exactly as advertised"], who: ["Who it suits", "For example, a family of four"], near: ["What's close by", "For example, the MRT"], topic: ["Your topic", "For example, viewing a resale flat"], question: ["What the client asked", "In their own words"] };
/** One shot: [what to draw, its name, how to film it, what to say, seconds]. No words means it plays under the talking. */
const S = (art, name, film, say, secs = 5) => ({ art, name, film, say, secs });
export const GUIDES = [
  { id: "tour", kind: "home", name: "Home tour", when: "You want people to feel like they've visited", ask: ["area", "type", "size", "best", "price"], shots: [
    S("you", "Say hello at the door", "Stand at the front door with your arms open, then walk towards the camera.", "Come inside this {type} in {area}.", 4),
    S("room", "Living room", "Start in the doorway and walk in slowly. Hold the phone at chest height.", "It's {size}, and this is the first thing you see."),
    S("kitchen", "Kitchen", "Show the whole kitchen first, then open one drawer or cupboard.", "Here's the kitchen. What I like most is ___."),
    S("bed", "Main bedroom", "Film from the corner, so people can see what fits.", "The main bedroom fits ___."),
    S("detail", "Close-ups", "Film three quick close-ups: a tap, a door handle, the light on the floor.", "", 4),
    S("view", "The best part", "Walk up to it, then hold still for 3 seconds.", "But this is why I'd come and see it: {best}."),
    S("price", "Price and next step", "Look into the camera. Stop talking, then keep filming for 1 more second.", "It's asking {price}. Message me to come and see it.")] },
  { id: "listed", kind: "home", name: "Just listed", when: "A new home is on the market and you need it seen today", ask: ["price", "area", "type", "best"], shots: [
    S("price", "Lead with the price", "Walk up to the home with your arms open. Say the price clearly.", "This is what {price} gets you in {area}.", 4),
    S("walk", "Walk in", "Open the door and step inside without stopping.", "It's a {type}, and it just came on the market."),
    S("view", "The best part", "Go straight to the best spot. Hold still for 3 seconds.", "The first thing I noticed was {best}."),
    S("detail", "Close-ups", "Film three quick close-ups of what looks good.", "", 4),
    S("you", "Next step", "Stand in the best room and look into the camera.", "Want to see it this week? Message me.", 4)] },
  { id: "buyer", kind: "home", name: "Who it's for", when: "A home suits one kind of buyer really well", ask: ["who", "area", "best"], shots: [
    S("you", "Call them out", "Look straight into the camera. Say it to one person.", "If you're looking for a home for {who}, stop here.", 4),
    S("room", "Their first reason", "Film the space they would use most.", "First, there's {best}."),
    S("room", "Their second reason", "Show how they would use it. Sit down, open it or walk through it.", "Then there's ___, which matters when ___."),
    S("outside", "What's around it", "Film the street or the walk outside.", "", 4),
    S("you", "Be honest", "Come closer to the camera.", "It's not for everyone. If you need ___, skip this one."),
    S("you", "Next step", "Smile, then hold for 1 more second.", "It's in {area}. Know someone like this? Send it to them.", 4)] },
  { id: "area", kind: "home", name: "Area guide", when: "You want to be known for one neighbourhood", ask: ["area", "near"], shots: [
    S("outside", "Ask the question", "Stand on a street people will recognise.", "Would you live in {area}?", 3),
    S("walk", "Walk the street", "Walk and talk. Let people see the shops and trees behind you.", "You're ___ minutes on foot from {near}."),
    S("detail", "Your favourite spot", "Film the sign, the food or the bench.", "My favourite spot here is ___, because ___."),
    S("outside", "Everyday life", "Film the park, the market or the walk home. No talking needed.", "", 4),
    S("you", "The honest part", "Look into the camera.", "One thing to know before you move here: ___."),
    S("ask", "Start a chat", "Ask it, then wait.", "So, would you live here? Tell me in the comments.", 4)] },
  { id: "tips", kind: "teach", name: "Three tips", when: "You want people to trust you and save the video", ask: ["topic"], shots: [
    S("you", "Say what they'll get", "Hold up three fingers and start talking straight away.", "Three things to know about {topic}.", 4),
    S("one", "Tip one", "One idea only. Point at the thing if you can.", "One. ___."),
    S("two", "Tip two", "Move to a different spot, so the picture changes.", "Two. ___."),
    S("three", "Tip three", "Keep your best tip for last.", "Three, the one most people miss. ___."),
    S("detail", "Show it", "Film what you're talking about up close.", "", 4),
    S("you", "Next step", "Look into the camera.", "Save this for later, and send me your questions.", 4)] },
  { id: "question", kind: "teach", name: "A client asked me", when: "You keep getting the same question", ask: ["question"], shots: [
    S("ask", "Read the question", "Hold your phone as if you're reading a message.", "A client asked me: {question}", 5),
    S("you", "The short answer", "Answer in one sentence. No build-up.", "The short answer is ___."),
    S("why", "The reason", "Explain it like you would to a friend.", "Here's why. ___.", 8),
    S("work", "Show it", "Film your notes, a floor plan or the home. Hide any names and numbers.", "", 4),
    S("you", "Next step", "Look into the camera.", "Got a question like this? Send it to me.", 4)] },
  { id: "day", kind: "day", name: "A day in my life", when: "You want people to know the person behind the listings", ask: [], shots: [
    S("you", "Leaving home", "Film yourself at the door or in the lift.", "Come with me for a day of viewings.", 4),
    S("walk", "On the way", "Film the car, the train or your shoes walking. No talking needed.", "", 4),
    S("room", "At the viewing", "Film the empty home before anyone arrives.", "I get here early, because ___."),
    S("work", "The part nobody sees", "Film the calls, the keys or the paperwork. Hide any names.", "This is the part nobody sees: ___."),
    S("detail", "A small moment", "Film your coffee, your lunch or the last door you lock.", "", 3),
    S("you", "What today taught you", "Sit down. Talk quietly.", "What I learnt today: ___.", 6)] },
  { id: "sold", kind: "day", name: "How it sold", when: "You just closed a sale and want more sellers", note: "Ask the owner before you share their sale, and only say what they agree to.", ask: ["area", "type"], shots: [
    S("outside", "Share the news", "Stand outside the home.", "This {type} in {area} just sold. Here's how.", 4),
    S("you", "Where it started", "Say what the owner was worried about, with no names.", "When we met, the owner was worried about ___."),
    S("work", "What you changed", "Film the home, the photos or the work you did.", "So the first thing we did was ___."),
    S("room", "How it looked", "Film the best room. No talking needed.", "", 4),
    S("you", "What made the difference", "Give one reason, not five.", "What made the difference was ___."),
    S("you", "Next step", "Look into the camera.", "Thinking of selling? Ask me what I'd do first.", 4)] },
];
/** Which plan suits each topic of the content plan. */
export const PLAN_FOR = { home: "tour", owner: "tips", place: "area", market: "tips", teach: "tips", you: "day", proof: "sold" };
export const guideOf = (id) => GUIDES.find((g) => g.id === id) || GUIDES[0], fieldsOf = (g) => g.ask.map((k) => [k, ...F[k]]), firstFor = (kind) => GUIDES.find((g) => g.kind === kind) || GUIDES[0];
export const secsOf = (g) => g.shots.reduce((n, s) => n + s.secs, 0);
/** A line with the agent's facts in it. A fact they haven't typed shows as a gap, such as [price], never as a guess. */
export const fill = (line, facts = {}) => line.replace(/\{(\w+)\}/g, (_, k) => String(facts[k] || "").trim().replace(/[.!]+$/, "") || `[${F[k][0].toLowerCase()}]`).replace(/([?!])\.$/, "$1");
export const GAP = /\[[^\]]+\]|_{2,}/g;
/** What to say in each shot: the agent's own words where they changed them. */
export const linesFor = (d) => guideOf(d.id).shots.map((s, i) => d.says?.[i] ?? (i === 0 && d.line ? d.line : fill(s.say, d.facts)));
export const gapsIn = (d) => linesFor(d).join(" ").match(GAP)?.length || 0;
export const filmFor = (d, i) => (i === 0 && d.film ? d.film : guideOf(d.id).shots[i].film);
/** The whole plan as plain words, to copy or read from a phone. */
export const scriptOf = (d) => { const g = guideOf(d.id), says = linesFor(d); return `${g.name}\n\n` + g.shots.map((s, i) => `${i + 1}. ${s.name}\nFilm: ${filmFor(d, i)}\n${says[i].trim() ? "Say: " + says[i].trim() : "No talking"}`).join("\n\n"); };
/** Puts new clips in the empty shots, in order. Any left over are kept as extras. */
export function place(d, media, from = 0) { d.clips ??= {}; d.extra ??= []; const n = guideOf(d.id).shots.length; for (const m of media) { let i = from; while (i < n && d.clips[i]) i++; if (i < n) d.clips[i] = m; else d.extra.push(m); } return d; }
/** Every clip in filming order: [{ media, shot }]. Extras come last, with no shot. */
export const clipsIn = (d) => [...guideOf(d.id).shots.map((_, i) => ({ media: d.clips?.[i], shot: i })).filter((x) => x.media), ...(d.extra || []).map((media) => ({ media, shot: null }))];
/** What tinybiscotti is told, so each clip is used for what it was filmed for. */
export function planNote(d) {
  const g = guideOf(d.id), list = clipsIn(d); if (!list.length) return "";
  return `They filmed to a plan called "${g.name}". Keep this order unless a clip doesn't fit: ${list.map((x, i) => `C${i + 1} is ${x.shot === null ? "an extra" : `"${g.shots[x.shot].name}"${g.shots[x.shot].say || d.says?.[x.shot] ? "" : ", silent, to show while they talk"}`}`).join("; ")}. Open on C1${list[0].shot === 0 ? ", the hook" : ""}.`;
}
/** The facts they typed, for the rules that need them. */
export const factsOf = (d) => fieldsOf(guideOf(d.id)).filter(([k]) => ["area", "type", "size", "price", "best", "near"].includes(k) && d.facts?.[k]?.trim()).map(([k, n]) => `${n}: ${d.facts[k].trim()}`).join("\n");

const P = (d) => `<path d="${d}"/>`, HEAD = '<circle cx="45" cy="62" r="13"/>';
const BUBBLE = P("M12 44h66v52H44l-14 16V96H12z"), say = (t) => BUBBLE + `<text x="45" y="83" text-anchor="middle">${t}</text>`;
const ART = {
  one: say("1"), two: say("2"), three: say("3"), ask: say("?"), price: say("$"), why: BUBBLE + P("M24 60h42M24 72h42M24 84h22"),
  kitchen: P("M10 88h70v40H10zM45 88v40M10 60V36h30v24zM62 88V64c0-10-16-10-16 0v6M56 104h10M24 104h10"),
  bed: P("M10 128V62M10 84h70v44M10 110h70M18 84V72h22v12M10 62h8M80 84c0-8-4-12-12-12H40"),
  you: HEAD + P("M20 128c0-28 10-42 25-42s25 14 25 42M22 100L10 78M68 100l12-22"),
  walk: P("M24 132V44h42v88M10 132h70M58 90v6") + '<circle cx="42" cy="70" r="7"/>' + P("M42 78v24l-8 20M42 102l9 20M32 90l10-6 9 8"),
  room: P("M8 128l18-24h38l18 24M26 104V44h38v60M26 44L8 26M64 44l18-18M34 94h22v10M34 94v-8h22v8"),
  detail: '<circle cx="45" cy="76" r="24"/>' + P("M62 94l16 20M36 76h18M45 67v18"),
  view: P("M16 40h58v72H16zM45 40v72M16 92l16-18 13 12 12-16 17 20M8 120h74") + '<circle cx="60" cy="56" r="5"/>',
  outside: P("M16 128V72l29-26 29 26v56zM38 128v-26h14v26M26 82h10M54 82h10M6 128h78"),
  work: P("M22 36h46v88H22zM32 54h26M32 68h26M32 82h16M34 104l6 6 14-14"),
};
/** A small drawing of the shot, in the shape of a phone screen. */
export const art = (k) => `<svg class="shot" viewBox="0 0 90 160" aria-hidden="true">${ART[k] || ART.you}</svg>`;
