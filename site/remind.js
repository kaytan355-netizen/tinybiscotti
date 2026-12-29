// Reminders: planned posts plus anything else worth remembering, such as a filming day.
const DAY = 864e5, pad = (n) => String(n).padStart(2, "0");
export const REPEAT = { once: "Just once", daily: "Every day", weekly: "Every week" };
export const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** Everything still to do, soonest first. `at` is when to nudge, `when` is when it happens. */
export function agenda(projects, reminders) {
  const posts = projects.filter((p) => p.postAt && p.status !== "posted").map((p) => ({ kind: "post", id: p.id, title: p.title, when: +new Date(p.postAt), at: +new Date(p.postAt) - (p.remind ?? 30) * 6e4, p }));
  return [...posts, ...(reminders || []).filter((r) => !r.done).map((r) => ({ kind: "note", id: r.id, title: r.text, when: +new Date(r.at), at: +new Date(r.at), r }))].filter((x) => Number.isFinite(x.when)).sort((a, b) => a.when - b.when);
}
/** Ticks a reminder off. A repeating one moves to its next time instead, keeping the same clock time. */
export function finish(r, now = Date.now()) {
  if (r.repeat !== "daily" && r.repeat !== "weekly") { r.done = true; return r; }
  const d = new Date(r.at), step = r.repeat === "daily" ? 1 : 7; do d.setDate(d.getDate() + step); while (+d <= now); r.at = local(d); return r;
}
export function viewReminders({ main, $, $$, esc, opts, nice, state, save, uid, open, done, refresh, toast, calendarFile }) {
  const now = Date.now(), end = new Date().setHours(23, 59, 59, 999), all = agenda(Object.values(state.projects), state.reminders), soon = new Date(Math.ceil(now / 36e5) * 36e5 + 36e5);
  const groups = [["Late", all.filter((x) => x.when < now)], ["Today", all.filter((x) => x.when >= now && x.when <= end)], ["This week", all.filter((x) => x.when > end && x.when <= end + 6 * DAY)], ["Later", all.filter((x) => x.when > end + 6 * DAY)]].filter(([, l]) => l.length), old = (state.reminders || []).filter((r) => r.done).slice(-5).reverse();
  main.innerHTML = `<section class="band"><h1>Reminders</h1><p style="margin-top:8px;max-width:62ch">Your planned posts appear here by themselves. Add anything else you need to remember, such as a filming day.</p>
    <form id="r-form" class="rform"><label>Remind me to<input id="r-text" required maxlength="120" placeholder="Film the new listing"></label><label>When<input id="r-at" type="datetime-local" required value="${local(soon)}"></label><label>Repeat<select id="r-repeat">${opts(Object.entries(REPEAT), "once")}</select></label><button class="go">Add reminder</button></form></section>
  <section class="sec plan"><div>${groups.map(([n, l]) => `<h2${n === "Late" ? ` class="late"` : ""}>${n}</h2><ul class="up">${l.map((x) => `<li class="todo"><div><b>${esc(x.title)}</b><span class="note">${x.kind === "post" ? "Post, " : ""}${esc(nice(x.when))}${x.r && x.r.repeat !== "once" ? ", " + REPEAT[x.r.repeat]?.toLowerCase() : ""}</span></div><div class="row">${x.kind === "post" ? `<button data-go="${esc(x.id)}">Open</button><button data-posted="${esc(x.id)}">Mark as posted</button>` : `<button data-tick="${esc(x.id)}">Done</button><button class="bare" data-del="${esc(x.id)}">Delete</button>`}</div></li>`).join("")}</ul>`).join("") || `<p class="empty">Nothing to remember. Plan a post or add a reminder above.</p>`}
    ${old.length ? `<h3>Done</h3><ul class="up">${old.map((r) => `<li class="todo"><span class="note">${esc(r.text)}</span><button class="bare" data-back="${esc(r.id)}">Put back</button></li>`).join("")}</ul>` : ""}</div>
  <div><h2>Get them on your phone</h2><p class="note" style="margin-top:8px">Reminders pop up here while your studio is open. This page can't buzz your phone when it's closed, so add them to your calendar app and it will alert you. Do it again after you change the plan.</p><button id="r-ics" style="margin-top:12px"${all.some((x) => x.when > now) ? "" : " disabled"}>Add to my calendar app</button></div></section>`;
  const keep = () => { save("reminders"); refresh(); }, find = (id) => state.reminders.find((r) => r.id === id);
  $("#r-form").onsubmit = (e) => { e.preventDefault(); const text = $("#r-text").value.trim(), at = $("#r-at").value; if (!text || !at) return; (state.reminders ??= []).push({ id: uid(), text, at, repeat: $("#r-repeat").value }); keep(); toast(`Reminder set for ${nice(at)}`); };
  $$("[data-go]").forEach((b) => (b.onclick = () => open(b.dataset.go))); $$("[data-posted]").forEach((b) => (b.onclick = () => done(b.dataset.posted)));
  $$("[data-tick]").forEach((b) => (b.onclick = () => { finish(find(b.dataset.tick)); keep(); })); $$("[data-back]").forEach((b) => (b.onclick = () => { delete find(b.dataset.back).done; keep(); }));
  $$("[data-del]").forEach((b) => (b.onclick = () => { const r = find(b.dataset.del); state.reminders = state.reminders.filter((y) => y !== r); keep(); toast("Reminder deleted", "Undo", () => { state.reminders.push(r); keep(); }); })); $("#r-ics").onclick = calendarFile;
}
