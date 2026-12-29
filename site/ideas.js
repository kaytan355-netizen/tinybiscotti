// What a content plan is made of: topics, starter ideas, dates and the checks on Claude's answer.
import { strayNumbers } from "./plan.js";
import { local } from "./remind.js";
/** What an agent can talk about. `slides` is the slide order used when it becomes a swipe post. Each starter: [format, hook, what to film]. */
export const PILLARS = {
  home: { name: "A home", slides: "listed", ideas: [["reel", "The first thing you notice in this home", "Start on the best room, then walk the way a visitor would. Finish on size and price."], ["post", "Why this home", "Five photos: the best room, a detail people miss, the layout, the facts, how to book."], ["reel", "What the photos don't show you", "Open a cupboard, stand on the balcony, let us hear the street."]] },
  owner: { name: "Owner advice", slides: "tips", ideas: [["reel", "Own a home here? Check this before you sell", "Name the area. Talk to camera and give one check they can do today."], ["post", "Before you list your home", "Three things to fix first, one a slide, with your own photos."], ["reel", "The question every seller asks me", "Say the question, then answer it in under 40 seconds."]] },
  place: { name: "Area talk", slides: "opinion", ideas: [["reel", "Would you live here?", "Name one area. Film the walk from the station to the front door."], ["post", "One area, four things to know", "Only include places and times you've checked yourself."], ["story", "This area or that one?", "Two photos and a poll."]] },
  market: { name: "Your view", slides: "opinion", ideas: [["reel", "What I'm seeing at viewings this month", "One thing you've noticed yourself. Say what it means for a buyer or a seller."], ["post", "The change I didn't expect", "State your view, show where it comes from, then ask theirs."]] },
  teach: { name: "Teach something", slides: "tips", ideas: [["reel", "Buying your first home? Start here", "One step only. Point to the next video for the next step."], ["post", "Words agents use, in plain English", "One word a slide."], ["reel", "The mistake I see at almost every viewing", "Show it in a real room, then show what to do instead."]] },
  you: { name: "Your story", slides: "lessons", ideas: [["reel", "Come with me to a viewing day", "Short clips through the day with your voice over them."], ["reel", "What I do before you arrive", "Film yourself opening curtains, checking lights and walking the route. Say why each one matters."], ["reel", "The part of this job nobody sees", "One honest moment: the waiting, the paperwork or the late calls. No sales talk."], ["post", "What this job taught me", "One honest lesson a slide. No sales talk."]] },
  proof: { name: "Client story", slides: "sold", ideas: [["post", "How they found the right one", "Tell the client's problem and how it was solved. Ask their permission first."], ["reel", "Key collection day", "Film the handover. Ask everyone in it first."]] },
};
const MIX = ["owner", "home", "market", "teach", "place", "you", "home", "owner", "proof", "place", "teach", "home"], DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5] }, FORMAT_NAMES = { reel: "Reel", post: "Carousel", story: "Story" };
/** The days to post on, spread through each week from the first date. */
export const slots = (start, weeks, each) => Array.from({ length: weeks }, (_, w) => DAYS[each].map((n) => { const d = new Date(start + "T19:00"); d.setDate(d.getDate() + w * 7 + n); return local(d); })).flat();
/** A balanced mix that needs no AI. No idea comes up twice until all of a topic's ideas are used. */
export function starterPosts(count, topics = Object.keys(PILLARS)) {
  const order = MIX.filter((k) => topics.includes(k)), used = {}; return Array.from({ length: count }, (_, i) => { const pillar = order[i % order.length], list = PILLARS[pillar].ideas, [format, hook, film] = list[(used[pillar] = (used[pillar] ?? -1) + 1) % list.length]; return { pillar, format, hook, film }; });
}
const str = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** Keeps only usable posts from Claude's answer, and points out numbers that weren't in the facts. */
export function checkPosts(raw, { count, topics, source }) {
  const posts = [], problems = [], seen = new Set();
  for (const x of Array.isArray(raw?.posts) ? raw.posts : []) {
    const hook = str(x?.hook, 80); if (!hook || !topics.includes(x.pillar) || !FORMAT_NAMES[x.format] || seen.has(hook.toLowerCase()) || posts.length >= count) continue; seen.add(hook.toLowerCase());
    const p = { pillar: x.pillar, format: x.format, hook, film: str(x.film, 300) }, odd = strayNumbers(p.hook + " " + p.film, source); if (odd.length) problems.push(`"${hook}": check "${odd.join(", ")}". It isn't in your facts.`); posts.push(p);
  }
  if (posts.length && posts.length < count) problems.push(`tinybiscotti gave ${posts.length} usable ideas, not ${count}.`); return { posts, problems };
}
export { FORMAT_NAMES };
