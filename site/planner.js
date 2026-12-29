// Content plan: decides what to post and when, then puts it on the calendar as projects ready to design.
import { planPostsPrompt } from "./prompts.js";
import { claude } from "./assist.js";
import { PILLARS, FORMAT_NAMES as TYPES, slots, starterPosts, checkPosts } from "./ideas.js";
import { local } from "./remind.js";
const KEY = "studio.planner"; let d = null;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* fine */ } };

export function viewPlanner({ main, $, $$, esc, opts, state, withClaude, toast, make }) {
  const soon = new Date(); soon.setDate(soon.getDate() + 1);
  if (!d) { d = { facts: "", who: "", weeks: 4, each: 3, start: "", topics: Object.keys(PILLARS), posts: [], notes: [] }; try { Object.assign(d, JSON.parse(localStorage.getItem(KEY))); } catch { /* fresh start */ } }
  const today = local(new Date()).slice(0, 10); if (!d.start || d.start < today) d.start = local(soon).slice(0, 10);
  const again = () => { keep(); viewPlanner({ main, $, $$, esc, opts, state, withClaude, toast, make }); }, weekOf = (p) => Math.max(0, Math.floor((new Date(p.at) - new Date(d.start + "T00:00")) / 6048e5));
  d.posts.sort((a, b) => a.at.localeCompare(b.at)); const weeks = [...new Set(d.posts.map(weekOf))];
  main.innerHTML = `<section class="band make"><div><h1>Content plan</h1><p style="margin-top:8px;max-width:56ch">Say what you're working on. Get posts with an opening line, what to film and a date.</p>
    <label>What are you working on?<textarea id="p-facts" placeholder="Your areas, homes you're marketing, events coming up, questions clients keep asking">${esc(d.facts)}</textarea></label>
    <label>Who do you want to hear from?<input id="p-who" value="${esc(d.who)}" placeholder="For example, owners in one area, or first-time buyers"></label></div>
    <div><div class="two"><label>How long<select id="p-weeks">${opts([[1, "1 week"], [2, "2 weeks"], [4, "4 weeks"]], d.weeks)}</select></label><label>How often<select id="p-each">${opts([2, 3, 4, 5].map((n) => [n, n + " posts a week"]), d.each)}</select></label><label>Starting<input id="p-start" type="date" min="${today}" value="${d.start}"></label></div>
    <h3>What to talk about</h3><div class="row" role="group" aria-label="What to talk about">${Object.entries(PILLARS).map(([k, v]) => `<button data-topic="${k}" aria-pressed="${d.topics.includes(k)}">${v.name}</button>`).join("")}</div>
    <div class="row" style="margin-top:18px"><button class="go" id="p-write">Plan it with tinybiscotti</button><button id="p-mix">Use a ready-made mix</button></div></div></section>
  ${d.posts.length ? `<section class="sec"><div class="top"><h2>${d.posts.length} ${d.posts.length === 1 ? "post" : "posts"}</h2><div class="row"><button class="go" id="p-add">Add to calendar</button><button id="p-clear">Clear</button></div></div>
    ${d.notes.length ? `<div class="flag"><b>Check these</b><ul class="checks">${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
    ${weeks.map((w) => `<h3>Week ${w + 1}</h3>${d.posts.map((p, i) => weekOf(p) !== w ? "" : `<article class="idea-row" data-i="${i}"><div class="when"><input type="datetime-local" aria-label="When" data-f="at" value="${esc(p.at)}"><select aria-label="Type" data-f="format">${opts(Object.entries(TYPES), p.format)}</select><small>${PILLARS[p.pillar].name}</small></div><div><textarea class="hookline" aria-label="Opening line" data-f="hook" maxlength="80">${esc(p.hook)}</textarea><textarea aria-label="What to film" data-f="film">${esc(p.film)}</textarea></div><button class="bare" data-no="${i}">Remove</button></article>`).join("")}`).join("")}</section>` : ""}`;
  for (const k of ["facts", "who"]) $("#p-" + k).oninput = (e) => { d[k] = e.target.value; keep(); };
  for (const k of ["weeks", "each"]) $("#p-" + k).onchange = (e) => { d[k] = +e.target.value; keep(); };
  $("#p-start").onchange = (e) => { if (e.target.value) { d.start = e.target.value; again(); } };
  $$("[data-topic]").forEach((b) => (b.onclick = () => { const k = b.dataset.topic, on = d.topics.includes(k); if (on && d.topics.length === 1) return toast("Keep at least one topic."); d.topics = on ? d.topics.filter((x) => x !== k) : [...d.topics, k]; b.setAttribute("aria-pressed", !on); keep(); }));
  const put = (posts, notes) => { const old = [d.posts, d.notes], had = d.posts.length, at = slots(d.start, d.weeks, d.each); d.posts = posts.map((p, i) => ({ ...p, at: at[i] })); d.notes = notes; again(); $("#p-add").scrollIntoView({ block: "center" }); if (had) toast("New plan made", "Undo", () => { [d.posts, d.notes] = old; if (location.hash === "#planner") again(); else keep(); }); };
  $("#p-mix").onclick = () => put(starterPosts(d.weeks * d.each, d.topics), ["These are starter lines. Swap in your own areas and homes."]);
  $("#p-write").onclick = async () => {
    if (!d.facts.trim()) { toast("Say what you're working on first."); return $("#p-facts").focus(); }
    const count = d.weeks * d.each, topics = [...d.topics], recent = Object.values(state.projects).sort((a, b) => b.updated - a.updated).slice(0, 20).map((p) => p.title);
    const r = await withClaude("Planning your posts", async (m, signal) => ({ a: await claude(planPostsPrompt({ facts: d.facts, who: d.who, count, each: d.each, recent, pillars: topics.map((k) => [k, PILLARS[k].name]) }), [], signal) }), { facts: d.facts, scenes: [] }); if (!r) return;
    const c = checkPosts(r.a, { count, topics, source: d.facts + " " + d.who }); if (!c.posts.length) return toast("tinybiscotti's answer had no usable posts. Try again with a few more details.");
    put(c.posts, [...c.problems, ...(Array.isArray(r.a.notes) ? r.a.notes : []).filter((n) => typeof n === "string").map((n) => n.slice(0, 240))]);
  };
  $$(".idea-row [data-f]").forEach((e) => (e.onchange = () => { const p = d.posts[e.closest(".idea-row").dataset.i], k = e.dataset.f; if ((k === "at" || k === "hook") && !e.value.trim()) { e.value = p[k]; return; } p[k] = k === "hook" ? e.value.replace(/\s+/g, " ").trim() : e.value; k === "at" ? again() : keep(); }));
  $$("[data-no]").forEach((b) => (b.onclick = () => { const [p] = d.posts.splice(b.dataset.no, 1); again(); toast("Post removed", "Undo", () => { d.posts.push(p); if (location.hash === "#planner") again(); else keep(); }); }));
  if ($("#p-add")) { $("#p-add").onclick = () => { const posts = d.posts; d.posts = []; d.notes = []; keep(); make(posts, d.facts, () => { d.posts = posts; keep(); }); }; $("#p-clear").onclick = () => { const old = d.posts; d.posts = []; again(); toast("Plan cleared", "Undo", () => { d.posts = old; if (location.hash === "#planner") again(); else keep(); }); }; }
}
