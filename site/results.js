// How posts did. The numbers are typed in by hand: each platform's own app is where they come from.
import { HOOK_TYPES } from "./hooks.js";
import { EDITS } from "./plan.js";
const FIELDS = [["leads", "Enquiries"], ["views", "Views"], ["saves", "Saves"]], num = (p, k) => +p.results?.[k] || 0, has = (p) => FIELDS.some(([k]) => p.results?.[k] != null);
const name = (p) => [HOOK_TYPES[p.hookType], EDITS.find((e) => e.id === p.edit)?.name].filter(Boolean).join(", ");
export function viewResults({ main, state, esc, paint, save, open }) {
  const all = Object.values(state.projects), shown = all.filter((p) => p.status === "posted" || has(p)), sets = {}; for (const p of all) if (p.family) (sets[p.family] ??= []).push(p);
  const groups = Object.values(sets).filter((g) => g.length > 1), lone = shown.filter((p) => !groups.some((g) => g.includes(p))).sort((a, b) => num(b, "leads") - num(a, "leads") || num(b, "views") - num(a, "views"));
  const card = (p, lead) => `<article class="res" data-id="${esc(p.id)}"><button data-open aria-label="Open ${esc(p.title)}"><canvas></canvas></button><div><b>${esc(p.title)}</b>${lead ? `<span class="lead">Ahead so far</span>` : ""}<p class="note">${esc(name(p) || "No hook type noted")}${p.status === "posted" ? "" : ". Not posted yet"}</p><div class="nums">${FIELDS.map(([k, n]) => `<label>${n}<input type="number" min="0" inputmode="numeric" data-r="${k}" id="r-${esc(p.id)}-${k}" value="${esc(p.results?.[k] ?? "")}"></label>`).join("")}</div></div></article>`;
  const best = (g) => { const d = g.filter(has); if (d.length < 2) return null; const s = [...d].sort((a, b) => num(b, "leads") - num(a, "leads") || num(b, "views") - num(a, "views")); return num(s[0], "leads") === num(s[1], "leads") && num(s[0], "views") === num(s[1], "views") ? null : s[0]; };
  const tally = (label, key, names) => { const by = {}; for (const p of shown) if (p[key] && has(p)) (by[p[key]] ??= []).push(p); const rows = Object.entries(by).map(([k, g]) => [names(k), g.length, g.reduce((n, p) => n + num(p, "views"), 0) / g.length, g.reduce((n, p) => n + num(p, "leads"), 0) / g.length]).sort((a, b) => b[3] - a[3] || b[2] - a[2]);
    return rows.length ? `<div><h3>${label}</h3><table><thead><tr><th>${label.replace("By ", "").replace(/^./, (c) => c.toUpperCase())}</th><th>Posts</th><th>Average views</th><th>Average enquiries</th></tr></thead><tbody>${rows.map(([n, c, v, l]) => `<tr><td>${esc(n)}</td><td>${c}${c < 3 ? " (too few to tell)" : ""}</td><td>${Math.round(v).toLocaleString()}</td><td>${l.toFixed(1)}</td></tr>`).join("")}</tbody></table></div>` : ""; };
  const tallies = tally("By hook type", "hookType", (k) => HOOK_TYPES[k] || k) + tally("By editing style", "edit", (k) => EDITS.find((e) => e.id === k)?.name || k);
  main.innerHTML = `<section class="band"><h1>Results</h1><p style="margin-top:8px;max-width:62ch">Type in the numbers from each app a few days after posting. Enquiries count first, then views.</p></section>
  <section class="sec">${groups.length ? `<h2>Versions side by side</h2><p class="note" style="margin-top:6px">Post versions at similar times, on the same platform, for a fair comparison.</p>${groups.map((g) => { const b = best(g); return `<div class="set">${g.map((p) => card(p, p === b)).join("")}</div>`; }).join("")}` : ""}
  ${lone.length ? `<h2${groups.length ? ` style="margin-top:32px"` : ""}>Posted</h2><div class="set">${lone.map((p) => card(p)).join("")}</div>` : ""}
  ${!groups.length && !lone.length ? `<p class="empty">Nothing to compare yet. Mark a post as posted on the timetable, or choose "Make a version" on a hook in the editor's AI tab.</p>` : ""}
  ${tallies ? `<h2 style="margin-top:32px">What's working</h2><div class="tallies">${tallies}</div>` : ""}</section>`;
  main.querySelectorAll(".res").forEach((c) => { const p = state.projects[c.dataset.id]; paint(c.querySelector("canvas"), p, 220); c.querySelector("[data-open]").onclick = () => open(p.id);
    c.querySelectorAll("[data-r]").forEach((i) => { i.oninput = () => { const r = { ...p.results }; if (i.value === "") delete r[i.dataset.r]; else r[i.dataset.r] = Math.max(0, +i.value || 0); p.results = r; save(p.id); };
      i.onchange = () => setTimeout(() => { if (!main.contains(document.activeElement) || document.activeElement === document.body) viewResults({ main, state, esc, paint, save, open }); }); }); });
}
