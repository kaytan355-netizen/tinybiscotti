// The Hook vault: what real breakout posts do in their first 3 seconds. Claude fills it; see README.md.
// Every card's words come from the database, so everything goes through esc().
import { KINDS, openersFor } from "./openers.js";
export const HOOK_TYPES = { question: "Question", claim: "Bold claim", mistake: "Mistake or warning", result: "Result first", story: "Story opener", number: "Number or list", callout: "Calls out a viewer", contrast: "Contrast or surprise", action: "Straight into action", secret: "Insider detail", feeling: "Honest feeling", suspense: "Suspense", opinion: "Hot take", lesson: "Hard-won advice" };
const LOOK = { question: ["#f3b7c4", "#4a1022"], claim: ["#c8174f", "#ffffff"], mistake: ["#e4572e", "#1f0a05"], result: ["#24705f", "#ffffff"], story: ["#5d3a6e", "#ffffff"], number: ["#ffd15c", "#33210a"], callout: ["#3553b5", "#ffffff"], contrast: ["#6e1f3c", "#ffd48a"], action: ["#f0956a", "#2b0f07"], secret: ["#8fc7c0", "#0d2b2b"], feeling: ["#5d3a6e", "#ffffff"], suspense: ["#2a1117", "#ffd48a"], opinion: ["#c8174f", "#ffffff"], lesson: ["#24705f", "#ffffff"] };
const f = { q: "", topic: "", platform: "", type: "", fav: false, sort: "times" }, say = { kind: "home", turn: 0 };
export const compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(".0", "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n));

export function viewHooks({ main, state, esc, opts, useHook, star, copyLine, useOpener, verb }) {
  const all = Object.values(state.hooks), uniq = (k) => [...new Set(all.map((h) => h[k]).filter(Boolean))].sort();
  const pick = (id, label, any, list) => `<select id="${id}" aria-label="${label}">${opts([["", any], ...list], f[id.slice(3)])}</select>`;
  main.innerHTML = `<section class="band"><div class="top"><div><h1>Hook vault</h1><p style="margin-top:8px;max-width:62ch">The first thing you say decides if people stay. Pick a line and get the whole plan with it: what to film and what to say next.</p></div></div>
    <div class="row" role="group" aria-label="What are you making?">${Object.entries(KINDS).map(([k, v]) => `<button data-kind="${k}" aria-pressed="${say.kind === k}">${v.name}</button>`).join("")}</div></section>
    <section class="sec"><div class="openers" id="op-list"></div><div class="row" style="margin-top:16px"><button id="op-more">Show other lines</button></div><p class="note" style="margin-top:10px">Only use a line if it's true for you.</p></section>
    <section class="sec"><h2>From real breakout posts</h2><p class="note" style="margin:6px 0 14px">What they did in their first 3 seconds.</p><div class="hf"><input id="hk-q" type="search" placeholder="Search hooks" aria-label="Search hooks" value="${esc(f.q)}">${pick("hk-type", "Hook type", "All hook types", Object.entries(HOOK_TYPES).filter(([k]) => all.some((h) => h.type === k)))}${pick("hk-topic", "Topic", "All topics", uniq("topic"))}${pick("hk-platform", "Platform", "All platforms", uniq("platform"))}<select id="hk-sort" aria-label="Order">${opts([["times", "Biggest breakout"], ["views", "Most views"], ["checked", "Newest added"]], f.sort)}</select><button id="hk-fav" aria-pressed="${f.fav}">Favourites</button></div><p class="note" id="hk-n" style="margin-top:14px" role="status"></p><div class="hooks" id="hk-list"></div></section>`;
  const lines = () => { main.querySelector("#op-list").innerHTML = openersFor(say.kind, say.turn).map((o) => { const [bg, ink] = LOOK[o.type]; return `<article class="opener" style="background:${bg};color:${ink}"><small>${o.name}</small><p>${esc(o.line)}</p><span>${o.tip}</span><button data-say="${esc(o.line)}" data-type="${o.type}">${verb}</button></article>`; }).join(""); };
  main.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => { say.kind = b.dataset.kind; say.turn = 0; main.querySelectorAll("[data-kind]").forEach((x) => x.setAttribute("aria-pressed", x === b)); lines(); }));
  main.querySelector("#op-more").onclick = () => { say.turn++; lines(); }; main.querySelector("#op-list").onclick = (e) => { const b = e.target.closest("[data-say]"); if (b) useOpener(say.kind, b.dataset.say, b.dataset.type); }; lines();
  const list = () => {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    const show = all.filter((h) => (!f.topic || h.topic === f.topic) && (!f.platform || h.platform === f.platform) && (!f.type || h.type === f.type) && (!f.fav || h.fav) && words.every((w) => [h.line, h.opening, h.why, h.film, h.topic, h.platform, h.account, HOOK_TYPES[h.type]].join(" ").toLowerCase().includes(w)))
      .sort((a, b) => (f.sort === "checked" ? String(b.checked).localeCompare(String(a.checked)) || b.times - a.times : b[f.sort] - a[f.sort]));
    main.querySelector("#hk-n").textContent = all.length ? `${show.length} ${show.length === 1 ? "hook" : "hooks"}. High views don't prove the hook was the reason, so "why" is a best guess.` : "";
    main.querySelector("#hk-list").innerHTML = show.map((h) => { const [bg, ink] = LOOK[h.type] || LOOK.claim; return `<article class="hook" data-id="${esc(h.id)}"><div class="say" style="background:${bg};color:${ink}"><small>${esc(HOOK_TYPES[h.type] || "Hook")}</small><p>${esc(h.line)}</p></div>
      <div class="hb"><p><b>First 3 seconds</b> ${esc(h.opening)}</p><p><b>Likely why it worked</b> ${esc(h.why)}</p><p><b>How to film it</b> ${esc(h.film)}</p>
      <p class="note">${esc(h.platform)}, ${esc(h.topic.toLowerCase())}. ${compact(+h.views || 0)} views, about ${Math.round(+h.times) || "?"} times what ${esc(h.account)} usually gets. Checked ${esc(new Date(h.checked + "T12:00").toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }))}.${/^https:\/\//.test(h.url) ? ` <a href="${esc(h.url)}" target="_blank" rel="noopener">Watch the original</a>` : ""}</p>
      <div class="row"><button class="go" data-h="use">${verb}</button><button data-h="copy">Copy line</button><button data-h="fav" aria-pressed="${!!h.fav}">${h.fav ? "Saved" : "Save"}</button></div></div></article>`; }).join("")
      || `<p class="empty">${all.length ? "No hooks match. Try fewer filters." : state.cloud === "connecting" ? "Opening the vault" : "The vault is empty. Ask tinybiscotti to find hooks on a topic."}</p>`;
  };
  for (const k of ["type", "topic", "platform", "sort"]) main.querySelector("#hk-" + k).onchange = (e) => { f[k] = e.target.value; list(); };
  main.querySelector("#hk-q").oninput = (e) => { f.q = e.target.value; list(); };
  main.querySelector("#hk-fav").onclick = (e) => { f.fav = !f.fav; e.target.setAttribute("aria-pressed", f.fav); list(); };
  main.querySelector("#hk-list").onclick = (e) => {
    const b = e.target.closest("[data-h]"), h = b && state.hooks[b.closest(".hook").dataset.id]; if (!h) return;
    if (b.dataset.h === "use") useHook(h, say.kind); if (b.dataset.h === "copy") copyLine(h.line);
    if (b.dataset.h === "fav") { star(h.id, !h.fav); b.setAttribute("aria-pressed", !!h.fav); b.textContent = h.fav ? "Saved" : "Save"; if (f.fav) list(); }
  };
  list();
}
