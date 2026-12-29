import { COLOURS, FORMATS, PLATFORMS, FONTS, FONT_SETS, STYLES, TEMPLATES, ROLE_SIZE } from "./data.js";
import { draw, thumb, total, sceneAt, loadFonts, timed, placed } from "./engine.js";
import { Player, loadMedia } from "./player.js";
import { state, save, remove, connect, saveText, addFile, upload, download, mediaFile, star } from "./store.js";
import { transcribe, stopListening, retime, LANGUAGES, relined } from "./speech.js";
import { viewHooks, HOOK_TYPES } from "./hooks.js";
import { viewResults } from "./results.js";
import { simplePlan, EDITS, editStyle, clipsOf, linesOf, checkPlan, buildScenes, hookScene, endCard, missingDetails, strayNumbers, mediaIn } from "./plan.js";
import { hooksPrompt, planPrompt, repurposePrompt, partsPrompt, changePrompt, VERSIONS } from "./prompts.js";
import { gather, claude, why, frame } from "./assist.js"; import { FEELS, readBrief, atPace } from "./brief.js"; import { SHELVES, FIRST, versionsFor, trioFor } from "./templates.js"; import { PLAN_FOR, guideOf, firstFor, linesFor, clipsIn, planNote, factsOf } from "./guides.js"; import { guideCards, viewGuide } from "./guide.js"; import { lookAtPeople, framePeople, steadyCaptions } from "./faces.js"; import { followPoints } from "./follow.js"; import { followVoice, moveToWords, settle, saidIn } from "./voice.js"; import { AMOUNTS, amountOf, dressUp, shareOf } from "./amount.js"; import { wordTimes } from "./motion.js"; import { SOUNDS, soundOf } from "./sounds.js"; import { varyPhotos, WANT } from "./variety.js"; import { lookForBaked } from "./baked.js"; import { stressCues, sellingWords, claimNotes, wholeNames } from "./phrases.js";
import { viewMaker, editSlides } from "./maker.js";
import { SKETCH, tones } from "./motion.js"; import { playSamples } from "./preview.js"; import { TRIO, showStoryboards, scenePicture } from "./storyboard.js"; import { tooTight, MOVES, photoOf, pickMove, moveAll, setMove } from "./moves.js"; import { timelineHtml, fillTimeline, scriptLines, clock } from "./timeline.js"; import { EFFECTS, effect, startEffect, effectCommand } from "./effects.js"; import { PROPS, manyPics } from "./props.js"; import { TURNS, roomChanges } from "./transitions.js"; import { STICKERS, USUAL } from "./stickers.js";
import { inThousands } from "./numbers.js"; import { isClip, hasFiles, addVideos, sizeOf, needWords, sameLook } from "./upload.js"; import { ELEVATE, gatherLook, applyChanges, cutScene } from "./change.js";
import { viewPlanner } from "./planner.js";
import { PILLARS } from "./ideas.js";
import { splitLines, markPart, HOOK_MAX } from "./plan.js";
import { zip, starter, GALLERY, layoutSlide } from "./slides.js";
import { viewReminders, agenda, finish } from "./remind.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const uid = () => crypto.randomUUID().slice(0, 13), copy = (o) => JSON.parse(JSON.stringify(o));
const main = $("#main"), dlg = $("#dlg"), pad = (n) => String(n).padStart(2, "0");
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nice = (s) => new Date(s).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const projects = () => Object.values(state.projects), planned = () => projects().filter((p) => p.postAt).sort((a, b) => a.postAt.localeCompare(b.postAt));
const REMIND = [[0, "At posting time"], [30, "30 minutes before"], [60, "1 hour before"], [180, "3 hours before"], [1440, "1 day before"]], STATUS = { idea: "Idea", editing: "Editing", ready: "Ready to post", posted: "Posted" };
const opts = (list, v) => list.map((x) => { const [k, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v) ? " selected" : ""}>${esc(n)}</option>`; }).join("");
let toastTimer;
function toast(text, label, fn) {
  const t = $("#toast"); t.textContent = text; clearTimeout(toastTimer);
  if (label) { const b = document.createElement("button"); b.textContent = label; b.onclick = () => { t.textContent = ""; fn(); }; t.append(b); }
  toastTimer = setTimeout(() => (t.textContent = ""), label ? 9000 : 5000);
}

// Projects ------------------------------------------------------------
function newProject(tpl, more) { const p = makeProject(tpl, more); state.projects[p.id] = p; save(p.id); return p; }
function makeProject(tpl, more = {}) {
  const t = tpl || { name: "New project", format: "reel", scenes: [{ dur: 5, backdrop: "window", layers: [] }] };
  const p = { id: uid(), title: t.name, format: t.format, status: "editing", style: copy(state.brand?.on ? state.brand.style : STYLES.find((s) => s.id === (t.style || "editorial"))), remind: 30, platforms: [], caption: "", updated: Date.now(),
    scenes: t.scenes.map((s) => s.end && state.brand?.name ? endCard(state.brand, { uid, format: t.format }) : ({ ...copy(s), id: uid(), layers: s.layers.map((l) => ({ ...copy(l), id: uid() })) })), ...more };
  return p;
}
const stills = new Map();
async function paintThumb(c, p, width) {
  const s = p.scenes[0]; thumb(c, p, s, null, width); await loadFonts({ ...p, scenes: [s] });
  let m = null;
  if (s.media) { const v = s.cover || s, k = v.media.id + (v.start || 0); if (!stills.has(k)) stills.set(k, loadMedia(v.media, v.start || 0.05)); m = await stills.get(k); }
  const pics = await layerPics(s); thumb(c, p, s, m, width, (l, i) => pics.get(l.id + ":" + i));
}
let shelf = "all", find = "", blankOpen = false;
function viewProjects() {
  main.innerHTML = `<section class="band"><div class="top"><div><h1>What are we making today?</h1><button class="go" id="rawvid" style="margin-top:14px">Upload raw videos and edit them</button> <a class="btn" href="#carousel">Design a carousel</a> <a class="btn" href="#story">Make a story</a></div></div></section>
  <section class="sec"><h2>Not filmed yet? Start with a plan</h2><p class="note" style="margin:6px 0 16px">Each plan tells you what to film and what to say. Add your clips and the studio edits them.</p><div class="gcards">${guideCards(esc)}</div>
  <details class="more blank"${blankOpen ? " open" : ""}><summary>Start from an empty layout</summary><div class="row" role="group" aria-label="Type" style="margin:12px 0">${[["all", "All"], ...Object.entries(FORMATS).map(([k, f]) => [k, f.name])].map(([k, n]) => `<button data-shelf="${k}" aria-pressed="${shelf === k}">${n}</button>`).join("")}</div><div class="shelf" id="shelf"></div></details></section>
  <section class="sec"><div class="top"><h2>Your projects</h2><input class="search" id="find" type="search" placeholder="Search projects" aria-label="Search projects" value="${esc(find)}"></div><div id="list"></div></section>`;
  $("#shelf").innerHTML = TEMPLATES.filter((t) => shelf === "all" || t.format === shelf).map((t) => `<button data-tpl="${t.id}"><canvas></canvas><span>${esc(t.name)}<small>${FORMATS[t.format].name}, ${t.scenes.length} ${t.scenes.length > 1 ? "scenes" : "scene"}</small></span></button>`).join("") + `<button data-tpl=""><canvas></canvas><span>Start blank<small>Add your own clips</small></span></button>`;
  $$("[data-tpl]").forEach((b) => {
    const t = TEMPLATES.find((x) => x.id === b.dataset.tpl) || { format: shelf === "all" ? "reel" : shelf, scenes: [{ dur: 3, backdrop: "window", layers: [{ id: "a", role: "key", text: "+", x: 0.5, y: 0.45 }] }] };
    paintThumb($("canvas", b), { format: t.format, scenes: t.scenes, style: state.brand?.on ? state.brand.style : STYLES.find((s) => s.id === (t.style || "clean")) }, 360);
    b.onclick = () => { const f = shelf === "all" ? "reel" : shelf, p = newProject(b.dataset.tpl ? t : null, b.dataset.tpl ? {} : { format: f, title: "New " + FORMATS[f].name.toLowerCase() }); open(p.id); };
  });
  $$("[data-shelf]").forEach((b) => (b.onclick = () => { shelf = b.dataset.shelf; viewProjects(); }));
  $("#rawvid").onclick = () => rawDialog(); $(".blank").ontoggle = (e) => (blankOpen = e.target.open); $$("[data-guide]").forEach((b) => (b.onclick = () => startGuide({ id: b.dataset.guide })));
  dropOn(main, rawDialog, $(".band"));
  $("#find").oninput = (e) => { find = e.target.value; listProjects(); };
  listProjects();
}
function listProjects() {
  const q = find.toLowerCase(), list = projects().filter((p) => (p.title + p.caption).toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated);
  $("#list").innerHTML = list.length ? `<div class="grid">${list.map((p) => `<article class="card" data-id="${esc(p.id)}"><button data-do="open" aria-label="Open ${esc(p.title)}"><canvas></canvas></button><b>${esc(p.title)}</b><small>${FORMATS[p.format].name}, ${p.postAt && p.status !== "posted" ? esc(nice(p.postAt)) : STATUS[p.status].toLowerCase()}</small><div class="row"><button class="bare" data-do="copy">Duplicate</button><button class="bare" data-do="del">Delete</button></div></article>`).join("")}</div>` : `<p class="empty">${q ? "No projects match that search." : "Nothing here yet. Upload your videos or pick a plan above."}</p>`;
  $$(".card").forEach((c) => {
    const p = state.projects[c.dataset.id]; paintThumb($("canvas", c), p, 300);
    c.onclick = (e) => {
      const a = e.target.closest("[data-do]")?.dataset.do;
      if (a === "open") openBest(p.id);
      if (a === "copy") { const n = { ...copy(p), id: uid(), title: p.title + " copy", postAt: null, status: "editing", updated: Date.now() }; state.projects[n.id] = n; save(n.id); listProjects(); }
      if (a === "del") { remove(p.id); listProjects(); toast(`Deleted ${p.title}`, "Undo", () => { state.projects[p.id] = p; save(p.id); if ($("#list")) listProjects(); }); }
    };
  });
}
function open(id) { const g = state.projects[id]?.guide; if (g && !g.done) { G = state.projects[id]; return location.hash === "#guide" ? route() : void (location.hash = "guide"); } pid = id; if (location.hash === "#editor") route(); else location.hash = "editor"; }

// Filming plans -------------------------------------------------------
let forPlan = null, G = null; // the project whose plan is open. It is only saved once something is typed or added
function makeGuide(d, more = {}) {
  const g = guideOf(d.id); return makeProject({ name: g.name, format: "reel", scenes: [{ dur: 4, backdrop: "window", layers: [{ role: "key", text: linesFor(d)[0], x: 0.5, y: 0.34, align: "center", anim: "none", size: 116 }] }] }, { status: "idea", guide: { facts: {}, says: {}, clips: {}, extra: [], ...d }, hookText: linesFor(d)[0], ...more });
}
function startGuide(d, more) {
  G = makeGuide(d, more); location.hash === "#guide" ? route() : (location.hash = "guide");
}
/** A line picked in the hook vault: it goes into the plan they came from, or starts a new one. */
function lineToPlan(kind, d, type) { const p = forPlan; if (!p) return startGuide({ id: firstFor(kind).id, ...d }, { hookType: type }); delete p.guide.film; Object.assign(p.guide, d); delete p.guide.says[0]; p.hookType = type; G = p; p.updated = Date.now(); state.projects[p.id] = p; save(p.id); location.hash = "guide"; }
function guidePage() {
  const p = G, d = p.guide, pics = new Map(), keepIt = () => { const g = guideOf(d.id), line = linesFor(d)[0], own = d.facts?.area?.trim(); if (!p.brief) p.title = (own ? `${g.name}, ${own}` : g.name).slice(0, 80); if (p.scenes[0]?.layers[0]) p.scenes[0].layers[0].text = line; p.hookText = line; p.updated = Date.now(); state.projects[p.id] = p; save(p.id); };
  viewGuide({ main, d, esc, opts, toast, dropOn, keep: keepIt, feels: feelsHtml(), hooks: () => { forPlan = p; location.hash = "hooks"; },
    copy: (t) => navigator.clipboard.writeText(t).then(() => toast("Script copied. Paste it into your notes."), () => toast("Couldn't copy. Try again.")),
    ready: async (f) => { const r = await readyMedia(f); if (r) sendUp(r.m, f, p.id); return r?.m; },
    still: async (m) => { if (!pics.has(m.id)) { const b = await frame(m, Math.min(1, (m.length || 2) / 2), 240).catch(() => null); pics.set(m.id, b && URL.createObjectURL(b)); } return pics.get(m.id); },
    edit: () => { const picks = $$("[name=feel]:checked", main).map((e) => e.value), go = () => { if (dlg.open) dlg.close(); editGuide(p, readBrief(picks, "")); }; state.brand?.edit ? go() : pickLook(go); } });
}
/** The clips go in filming order, then the usual automatic edit runs, told what each one was filmed for. */
async function editGuide(p, asked) {
  const d = p.guide, g = guideOf(d.id), secs = g.shots.reduce((n, s) => n + s.secs, 0), near = [15, 30, 45, 60].reduce((a, b) => (Math.abs(b - secs) < Math.abs(a - secs) ? b : a)); p.scenes = [];
  for (const { media } of clipsIn(d)) { const s = { id: uid(), layers: [], backdrop: "plain" }; p.scenes.push(s); putMedia(s, media, p); }
  d.done = true; p.status = "editing"; p.facts = [p.facts, factsOf(d)].filter(Boolean).join("\n"); p.asked = { ...asked, text: [asked.text, planNote(d)].filter(Boolean).join(". ") }; if (asked.amount) p.amount = asked.amount; p.updated = Date.now(); state.projects[p.id] = p; save(p.id);
  aiPick = { ...aiPick, trio: versionsFor(state.brand?.edit, asked.trio), target: asked.target || near }; tab = "ai"; open(p.id); await shown(p.id);
  const how = await captionClips(P.scenes, speechLang(), true); if (P?.id !== p.id || how === "stopped") return; if (how === "none") P.heard = true; if (how !== "failed") editForMe();
}
const shown = (id) => new Promise((r) => { const wait = () => (P?.id === id && $("#cv") ? r() : setTimeout(wait, 30)); wait(); });

// Editor --------------------------------------------------------------
let pid = null, P = null, player = null, sel = 0, layer = null, tab = "ai", history = [], future = [], histTimer = 0;
const scene = () => P.scenes[sel], cur = () => scene().layers.find((l) => l.id === layer);
const snapState = () => JSON.stringify(P);
function changed(structural) {
  P.updated = Date.now(); save(P.id); player.setProject(P);
  if (structural) { player.prepare(); strip(); } else { loadFonts(P).then(() => player && !player.playing && player.paint()); if (!player.playing) player.paint(); strip.soon(); }
  clearTimeout(histTimer); histTimer = setTimeout(commit, structural ? 0 : 450);
}
function commit() { const s = snapState(); if (P && s !== history.at(-1)) { history.push(s); if (history.length > 80) history.shift(); future = []; undoButtons(); } }
function undoButtons() { if ($("#undo")) { $("#undo").disabled = history.length < 2; $("#redo").disabled = !future.length; } }
function travel(back) {
  clearTimeout(histTimer); if (back) { const s = snapState(); if (s !== history.at(-1)) history.push(s); if (history.length < 2) return; future.push(history.pop()); } else { if (!future.length) return; history.push(future.pop()); }
  P = JSON.parse(history.at(-1)); state.projects[P.id] = P; sel = Math.min(sel, P.scenes.length - 1); if (!cur()) layer = null;
  player.setProject(P); save(P.id); player.canvas.width = FORMATS[P.format].w; player.canvas.height = FORMATS[P.format].h; $("#title").value = P.title; $("#fmt").value = P.format; player.prepare(); player.seek(Math.min(player.time, total(P) - 0.01)); strip(); panel(); undoButtons();
}
const PLAY = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="go-on" d="M8 4v16l13-8z"/><path class="hold" d="M6.5 4h4v16h-4zM13.5 4h4v16h-4z"/></svg>`;
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function viewEditor() {
  P = state.projects[pid]; if (!P) return (location.hash = "projects");
  sel = 0; layer = null; history = [snapState()]; future = [];
  main.innerHTML = `<div class="ed"><div class="bar"><input id="title" aria-label="Project name" value="${esc(P.title)}"><select id="fmt" aria-label="Type" style="width:auto">${opts(Object.entries(FORMATS).map(([k, f]) => [k, f.name]), P.format)}</select><button class="bare" id="undo">Undo</button><button class="bare" id="redo">Redo</button><button class="go" id="export">Save video</button></div>
  <section class="script" aria-label="Script"><h2>Script</h2><div id="script"></div></section>
  <div class="stage"><div class="frame"><canvas id="cv"></canvas><p id="miss" hidden></p></div><div class="tools"><button id="addclips">Add clips</button><button id="addscene">Add blank scene</button><button id="guide" aria-pressed="false">Safe area</button></div></div>
  <section class="tl" aria-label="Timeline"><div class="ctl"><button id="play" aria-label="Play">${PLAY}</button><span id="clock"></span><i></i><button data-do="split">${icon("M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4")}Split</button><button data-do="media">${icon("M4 9h14l-3-3M20 15H6l3 3")}Swap</button><button data-do="volume">${icon("M5 10v4h3l4 3V7l-4 3zM16 9a4 4 0 0 1 0 6")}Volume</button><button data-do="effects">${icon("M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z")}Effects</button><button class="glow" id="askhere">Ask tinybiscotti</button></div><div class="tl-scroll"><input type="range" id="seek" min="0" step="0.01" aria-label="Position"><div id="strip"></div></div></section>
  <aside class="side"><div class="panel"><div class="tabs" role="tablist">${[["ai", "Edit"], ["scene", "Clip"], ["text", "Words"], ["style", "Look"], ["plan", "Plan"]].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join("")}</div><div class="tabbody" id="tab"></div></div><form class="ask" id="ask"><input id="asktext" maxlength="600" autocomplete="off" aria-label="Say what to change" placeholder="Say what to change"><button class="go">Change it</button><button type="button" id="elevate">Elevate this video</button></form></aside></div>`;
  const cv = $("#cv"); cv.width = FORMATS[P.format].w; cv.height = FORMATS[P.format].h;
  player = new Player(cv, (t, a) => {
    if (watchEnd && player?.playing && t >= watchEnd.at) { const w = watchEnd; watchEnd = null; return w.back(); }
    const s = $("#seek"); if (!s) return; s.max = total(P); s.value = t; $("#clock").textContent = `${clock(t)} / ${clock(total(P))}`; follow(t);
    if (player?.playing && a.i !== sel) { sel = a.i; layer = null; marks(); if (tab === "scene" || tab === "text") panel(); }
    const gone = player?.missing.has(a.scene.id) || (a.scene.cover && player?.missing.has(a.scene.id + ":b")); $("#miss").hidden = !gone; if (gone) $("#miss").textContent = `${a.scene.media?.name || "This clip"} isn't on this device. Add it again here.`;
  });
  player.onCutFail = () => toast("The cut-out tool didn't load, so those words show in front."); player.setProject(P); player.prepare(); player.seek(0); strip(); panel(); undoButtons();
  if (P.scenes.some((s) => s.layers.some((l) => WANT[l.role] && l.pics))) varyNow();
  if (!P.clean) { P.clean = true; let n = 0; const plain = (l) => l.role === "caption" && l.cues && (!l.look || l.look === "kinetic") && !l.font; if (!P.versions?.length) for (const l of P.scenes.flatMap((s) => s.layers).filter(plain)) { l.cues = stressCues(relined(l.cues, wordTimes)); l.text = l.cues.map((c) => c[2]).join("\n"); } for (const l of [...P.scenes, ...(P.versions || []).flatMap((v) => v.scenes)].flatMap((s) => s.layers).filter(plain)) { l.look = "duo"; delete l.quiet; delete l.size; l.hot = false; n++; } save(P.id); if (n) { panel(); player.prepare(); } } // captions from before the clean style
  if (!P.commas) { P.commas = true; for (const list of [P.scenes, ...(P.versions || []).map((v) => v.scenes)]) inThousands(list); save(P.id); } // 3000 becomes 3,000 in projects from before
  if (!P.whole) { P.whole = true; let n = 0; for (const l of [...P.scenes, ...(P.versions || []).flatMap((v) => v.scenes)].flatMap((s) => s.layers)) if (l.role === "caption" && l.cues) { const c = wholeNames(l.cues, wordTimes); if (c !== l.cues) { l.cues = stressCues(c); l.text = l.cues.map((x) => x[2]).join("\n"); n++; } } save(P.id); if (n) { panel(); player.prepare(); } } // place names cut over two lines, in projects from before they were kept whole
  if (!P.named) { P.named = true; for (const l of [...P.scenes, ...(P.versions || []).flatMap((v) => v.scenes)].flatMap((s) => s.layers)) if (l.cues && /welcome/i.test(l.text)) { l.cues = stressCues(l.cues, true); l.text = l.cues.map((c) => c[2]).join("\n"); } save(P.id); } // place names after "welcome to", in projects from before they were spotted
  if (linesOf(P).length) { const mine = P; checkBaked().then((n) => { if (n && P === mine) bakedToast(); }); }
  if (!P.voiced && linesOf(P).length) { const mine = P, n = settle(P.scenes, linesOf(P)); P.voiced = true; if (n) { commit(); changed(true); panel(); toast(`${n === 1 ? "One effect was" : n + " effects were"} staying on too long. ${n === 1 ? "It now follows" : "They now follow"} your voice.`, "Undo", () => { if (P !== mine) return; travel(true); P.voiced = true; save(P.id); }); } }
  $("#title").oninput = (e) => { P.title = e.target.value; changed(); };
  $("#fmt").onchange = (e) => { P.format = e.target.value; cv.width = FORMATS[P.format].w; cv.height = FORMATS[P.format].h; changed(true); player.paint(); };
  $("#undo").onclick = () => travel(true); $("#redo").onclick = () => travel(false); $("#export").onclick = exportDialog;
  $("#ask").onsubmit = (e) => { e.preventDefault(); const t = $("#asktext").value.trim(); const fx = effectCommand(t); if (fx !== null) { $("#asktext").value = ""; return fx ? (addLayer(fx)) : effectsDialog(); } t ? askFor(t) : $("#asktext").focus(); }; $("#elevate").onclick = () => askFor(ELEVATE, "Elevate this video");
  $("#play").onclick = toggle; $("#seek").oninput = (e) => { const to = +e.target.value; stopPlay(); player.seek(to); const a = sceneAt(P, player.time); if (a.i !== sel) { sel = a.i; layer = null; marks(); panel(); } };
  $("#askhere").onclick = () => { const b = $("#asktext"); if (!b.value) b.value = `At ${clock(player.time)}, `; b.focus(); };
  $$("[data-do]", $(".tl")).forEach((b) => (b.onclick = () => { const a = b.dataset.do; if (a !== "volume") return act(a); tab = "scene"; panel(); const v = $("#f-scene-volume"); v ? (v.scrollIntoView({ block: "center" }), v.focus()) : toast("This scene has no sound of its own."); }));
  $("#guide").onclick = (e) => { player.opt.guide = !player.opt.guide; e.target.setAttribute("aria-pressed", player.opt.guide); player.paint(); };
  $$("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; panel(); $(".panel").scrollTop = 0; }));
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  let drag = null;
  cv.onpointerdown = (e) => {
    stopPlay(); const was = cur(), [x, y] = at(e), hit = [...player.boxes].reverse().find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
    layer = hit?.id || null; player.opt.selected = layer;
    if (hit) { const l = cur(); drag = { x, y, lx: l.x, ly: l.y, l }; cv.setPointerCapture(e.pointerId); tab = "text"; }
    const aimed = !hit && was?.role === "point" && tab === "text" && was; if (aimed) { layer = aimed.id; player.opt.selected = layer; const dx = (aimed.ex ?? aimed.tx) - aimed.tx, dy = (aimed.ey ?? aimed.ty) - aimed.ty, in01 = (v) => +Math.min(0.98, Math.max(0.02, v)).toFixed(3); aimed.tx = in01(x / cv.width); aimed.ty = in01(y / cv.height); if (aimed.ex !== undefined) { aimed.ex = in01(aimed.tx + dx); aimed.ey = in01(aimed.ty + dy); } delete aimed.path; changed(true); trackArrow(scene()); }
    const s = scene(), pl = placed.get(cv); if (!hit && tab === "scene" && s.motion === "detail" && photoOf(s) && pl) { s.moveX = Math.min(1, Math.max(0, (x - pl[0]) / pl[2])); s.moveY = Math.min(1, Math.max(0, (y - pl[1]) / pl[3])); changed(true); panel(); return watchScene(); }
    panel(); player.paint();
  };
  cv.onpointermove = (e) => { if (!drag) return; const [x, y] = at(e); if (!drag.moved) { if (Math.hypot(x - drag.x, y - drag.y) < 8) return; if (drag.l.stack) for (const b of player.boxes) { const o = scene().layers.find((k) => k.id === b.id); if (o?.stack) { o.y = b.mid; delete o.stack; } delete scene().flow; } drag.ly = drag.l.y; delete drag.l.clear; drag.l.by = "hand"; drag.moved = true; } let nx = drag.lx + (x - drag.x) / cv.width; if (Math.abs(nx - 0.5) < 0.02) nx = 0.5; drag.l.x = Math.min(0.98, Math.max(0.02, nx)); drag.l.y = Math.min(0.97, Math.max(0.03, drag.ly + (y - drag.y) / cv.height)); player.paint(); };
  cv.onpointerup = cv.onpointercancel = () => { if (drag?.moved) changed(); drag = null; };
  dropOn(main, (files) => P && addClips(files), $(".frame"));
}
let watchEnd = null;
function playing(on) { const b = $("#play"); if (b) { b.setAttribute("aria-label", on ? "Pause" : "Play"); b.dataset.on = on; } }
function toggle() { watchEnd = null; if (player.playing) stopPlay(); else { player.opt.selected = null; playing(true); player.play(() => playing(false)); } }
function stopPlay() { watchEnd = null; player.pause(); playing(false); player.paint(); }
function marks() { $$(".sc").forEach((b, i) => b.setAttribute("aria-pressed", i === sel)); $$("[data-block]").forEach((b) => b.setAttribute("aria-pressed", !!layer && b.dataset.of === layer)); }
/** Moves the playhead and lights up the line being said. */
let spoken = [];
function follow(t) {
  const h = $(".tl-head"), len = total(P); if (h) { h.style.setProperty("--at", Math.min(1, t / len)); const box = $(".tl-scroll"); if (player?.playing && box.scrollWidth > box.clientWidth + 4) { const x = 76 + (box.scrollWidth - 84) * (t / len); if (x < box.scrollLeft + 80 || x > box.scrollLeft + box.clientWidth - 40) box.scrollLeft = x - 120; } }
  const i = spoken.findLastIndex((b) => b.from <= t + 0.05), rows = $$("#script button"); rows.forEach((b, k) => { const on = k === i; if ((b.getAttribute("aria-current") === "true") !== on) { b.setAttribute("aria-current", on); if (on) { const q = b.parentNode; q.scrollTop = b.offsetTop - q.clientHeight / 2 + b.clientHeight / 2; } } });
}
function strip() {
  $("#strip").innerHTML = timelineHtml(P, nameOf, esc, { sel, layer }); $(".tl-scroll").style.setProperty("--w", $(".tl-in").style.minWidth); $("#seek").max = total(P); fillTimeline($("#strip"), P);
  spoken = scriptLines(P); $("#script").innerHTML = spoken.map((b, i) => `<button data-line="${i}"><small>${clock(b.from)}</small><span>${esc(b.raw || b.text).replace(/\*([^*]+)\*/g, "<mark>$1</mark>")}</span></button>`).join("") || `<p class="note">Your words show here, line by line, once your video has been read.</p>${P.scenes.some((s) => s.media?.kind === "video") ? `<button id="readme">Read what I say</button>` : ""}`; if ($("#readme")) $("#readme").onclick = () => act("speech");
  const jump = (t, i, l) => { stopPlay(); sel = i; layer = l || null; if (l) tab = "text"; else tab = "scene"; player.seek(t + 0.02); marks(); panel(); player.paint(); };
  $$("[data-line]").forEach((b) => (b.onclick = () => { const x = spoken[+b.dataset.line]; jump(x.from, x.scene, x.layer); })); $$("[data-block]").forEach((b) => (b.onclick = () => jump(+b.dataset.t, +b.dataset.block, b.dataset.of))); follow(player.time);
  const paint = () => P && $$(".sc").forEach((b, i) => P.scenes[i] && thumb($("canvas", b), P, P.scenes[i], player.view(P.scenes[i]), 120, (l, k) => player.el(l.id + ":" + k)));
  paint(); setTimeout(paint, 700); setTimeout(paint, 2500);
  $$(".sc").forEach((b) => (b.onclick = () => go(+b.dataset.i)));
  $("#addclips").onclick = () => pick(null); $("#addscene").onclick = () => { P.scenes.splice(sel + 1, 0, { id: uid(), dur: 4, backdrop: "plain", layers: [] }); sel++; changed(true); go(sel); };
}
let soon; strip.soon = () => { clearTimeout(soon); soon = setTimeout(() => { const b = $$(".sc")[sel]; if (b && P) { thumb($("canvas", b), P, scene(), player.view(scene()), 120, (l, k) => player.el(l.id + ":" + k)); strip(); } }, 400); };
function go(i) { stopPlay(); sel = i; layer = null; player.opt.selected = null; player.seek(P.scenes.slice(0, i).reduce((n, s) => n + s.dur, 0) + 0.001); marks(); panel(); }

let target = null;
function pick(into) { target = into; $("#files").value = ""; $("#files").click(); }
$("#files").onchange = (e) => addClips([...e.target.files]);
/** Lets files be dropped on `area`, lighting up `mark` while they are held over it. */
function dropOn(area, take, mark) {
  let off; area.ondragover = (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; mark.classList.add("over"); clearTimeout(off); off = setTimeout(() => mark.classList.remove("over"), 250); };
  area.ondrop = (e) => { if (!hasFiles(e)) return; e.preventDefault(); clearTimeout(off); mark.classList.remove("over"); take([...e.dataTransfer.files]); };
}
for (const k of ["dragover", "drop"]) addEventListener(k, (e) => { if (hasFiles(e) && !e.defaultPrevented) { e.preventDefault(); e.dataTransfer.dropEffect = "none"; } }); // a file dropped beside the target must not replace the studio
async function addClips(files) { const mine = P, fresh = await takeFiles(files); if (P === mine) askWords(fresh); }
$("#musicfile").onchange = async (e) => { const f = e.target.files[0]; if (f && P) { P.music = { ...(await addFile(f)), volume: 0.3 }; changed(true); panel(); } };
/** True for a picture with a see-through background, such as a logo or a cut-out. */
function clear(el) { if (!el?.naturalWidth) return false; const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d"); g.drawImage(el, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 40) n++; return n > 40; }
/** Stores a file and reads its size and length. Nothing when this browser can't open it. */
async function readyMedia(f) {
  const m = await addFile(f), el = await loadMedia(m); if (!el) { toast(`This browser can't open ${f.name}. Try an MP4 or JPG.`); return null; }
  const dur = m.kind === "video" ? Math.floor(el.duration * 10) / 10 || 5 : 4; if (clear(el)) m.alpha = true; m.w = el.naturalWidth || el.videoWidth; m.h = el.naturalHeight || el.videoHeight;
  if (m.kind === "video") m.length = +el.duration.toFixed(2); return { m, dur };
}
function putMedia(s, m, proj, dur = m.kind === "video" ? Math.floor((m.length || 5) * 10) / 10 : 4) {
  Object.assign(s, { media: m, start: 0, dur, dim: s.dim ?? (s.layers.length ? 0.2 : 0) }); if (tooTight(m, FORMATS[proj.format])) { s.fit = "whole"; s.soft = true; } if (photoOf(s) && !s.motion && proj.format !== "post") Object.assign(s, pickMove(m, proj.scenes.slice(0, proj.scenes.indexOf(s)).findLast(photoOf)));
}
const sendUp = (m, f, id, notes = new Set()) => upload(m, f).then((reason) => { if (state.projects[id]) save(id); if (reason && !notes.has(reason)) { notes.add(reason); toast(`${f.name}: ${reason}`); } shareAsset(m); });
async function takeFiles(files) {
  files = files.filter(isClip); if (!files.length) return toast("Choose a video or a photo."), [];
  const proj = P, notes = new Set(), fresh = []; let first = null;
  for (const [i, f] of files.entries()) {
    if (files.length > 1) toast(`Adding ${i + 1} of ${files.length}`);
    const r = await readyMedia(f); if (!r) continue; const { m, dur } = r;
    let s = first === null && (target || (!scene().media ? scene() : null));
    if (!s) { s = { id: uid(), layers: [], backdrop: "plain" }; proj.scenes.splice(++sel, 0, s); }
    putMedia(s, m, proj, dur); first ??= proj.scenes.indexOf(s); fresh.push(s);
    sendUp(m, f, proj.id, notes);
  }
  target = null; if (P === proj && first !== null) { changed(true); go(first); }
  return fresh;
}

// Speech to captions ---------------------------------------------------
const speechLang = () => { try { return localStorage.getItem("studio.lang") || "english"; } catch { return "english"; } };
const langPick = () => `<label>Language spoken<select id="f-lang">${opts(LANGUAGES, speechLang())}</select></label>`;
const keepLang = () => { const v = $("#f-lang").value; try { localStorage.setItem("studio.lang", v); } catch { /* fine */ } return v; };
const SAMPLE = new Set(["type what you say\none line at a time", ...TEMPLATES.flatMap((t) => t.scenes.flatMap((s) => s.layers.map((l) => l.text)))]);
const spokenText = (l) => l.cues.map((c) => c[2]).join(" ").replace(/\*/g, "");

/** The style gallery. It comes before the footage, so the studio knows how to edit it, and the choice is kept in My brand. */
function pickLook(then) {
  let id = state.brand?.edit || FIRST; const first = !state.brand?.edit; dlg.onclose = null;
  dlg.innerHTML = `<i class="look-wide" hidden></i><h2>Pick your editing style</h2><p class="note" style="margin-top:6px">Every video starts with this one. Two others close to it are made as well, so you can compare.</p>${SHELVES.map(([n, about, ids]) => `<h3>${n}</h3><p class="note">${about}</p><div class="looks" role="group" aria-label="${n}">${ids.map((k) => `<button data-look="${k}" data-sample="${k}" aria-pressed="${k === id}"><canvas aria-hidden="true"></canvas><b>${editStyle(k).name}</b><span class="note">${editStyle(k).about}</span></button>`).join("")}</div>`).join("")}<div class="row"><button class="go" id="ok">${first ? "Next" : "Use this style"}</button><button id="shut">Cancel</button></div>`;
  if (!then && first) $("#ok").textContent = "Use this style"; if (!dlg.open) dlg.showModal(); $(`[data-look="${id}"]`, dlg).focus({ preventScroll: true }); dlg.scrollTop = 0; $("#shut").onclick = () => (then && !first ? then() : dlg.close());
  $$("[data-look]", dlg).forEach((b) => (b.onclick = () => { id = b.dataset.look; $$("[data-look]", dlg).forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  $("#ok").onclick = () => { state.brand = { ...(state.brand || { name: "", handle: "", on: false, style: copy(STYLES[0]) }), edit: id }; save("brand"); if (then) then(); else { dlg.close(); if (location.hash.startsWith("#brand")) viewBrand(); toast("Saved. New videos start with this style."); } }; playSamples(dlg);
}
const feelsHtml = () => `<fieldset class="feels"><legend>How should it feel?</legend><div>${Object.entries(FEELS).map(([k, n]) => `<label><input type="checkbox" name="feel" value="${k}"><span>${n}</span></label>`).join("")}</div></fieldset>`;
/** The way in for raw footage: pick from the gallery, or drop files, as many as you like and as often as you like, before anything starts. */
function rawDialog(first = []) {
  if (!state.brand?.edit) return pickLook(() => rawDialog(first)); let list = []; dlg.onclose = null;
  dlg.innerHTML = `<div id="upbox"><h2>Upload raw videos</h2><p class="note" style="margin-top:6px">The studio cuts the pauses and stutters, keeps the best parts and edits them in your style. You see the plan first.</p>
    <div class="drop" id="drop"><button class="go" id="choose">Choose from gallery</button><p id="drophint"><span class="mouse">or drop your videos here</span><span class="touch">You can pick several at once</span></p></div>
    <ol class="picked" id="picked"></ol><p class="note" id="pickmsg" role="status"></p>
    ${pickOne("project.format", "Make a", Object.entries(FORMATS).filter(([k]) => k !== "post").map(([k, f]) => [k, f.name]), "reel")}${langPick()}
    <div class="mystyle"><p><span class="note">Your style</span><b>${editStyle(state.brand.edit).name}</b></p><button id="restyle">Change</button></div>
    ${feelsHtml()}
    <label>Anything else? Optional<textarea id="wishes" rows="2" maxlength="400" placeholder="For example, fast paced, 30 seconds, start with the kitchen"></textarea></label><div class="row"><button class="go" id="ok" disabled>Upload</button><button id="shut">Cancel</button></div><input type="file" id="rawfiles" accept="video/*" multiple hidden></div>`;
  const show = (msg = "") => {
    const n = list.length; $("#picked").innerHTML = list.map((f, i) => `<li><span>${esc(f.name)}</span><small>${sizeOf(f.size)}</small><button class="bare" data-out="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></li>`).join("");
    $$("[data-out]", dlg).forEach((b) => (b.onclick = () => { list.splice(+b.dataset.out, 1); show(); $("#choose").focus(); }));
    $("#choose").textContent = n ? "Add more videos" : "Choose from gallery"; $("#choose").classList.toggle("go", !n); $("#ok").disabled = !n; $("#ok").textContent = n > 1 ? `Edit ${n} videos` : "Edit my video"; $("#pickmsg").textContent = msg;
  };
  const add = (files) => { const r = addVideos(list, files); list = r.list; show(r.left ? (r.left === 1 ? "One file isn't a video, so it was left out." : `${r.left} files aren't videos, so they were left out.`) + " You can add photos once your project is open." : ""); };
  $("#choose").onclick = () => { $("#rawfiles").value = ""; $("#rawfiles").click(); }; $("#rawfiles").onchange = (e) => add([...e.target.files]); $("#shut").onclick = () => dlg.close();
  $("#restyle").onclick = () => { const kept = [$$("[name=feel]:checked", dlg).map((e) => e.value), $("#wishes").value, $("#f-project-format").value]; pickLook(() => { rawDialog(list); $$("[name=feel]", dlg).forEach((e) => (e.checked = kept[0].includes(e.value))); $("#wishes").value = kept[1]; $("#f-project-format").value = kept[2]; }); };
  dropOn($("#upbox"), add, $("#drop")); show(); if (first.length) add(first); if (!dlg.open) dlg.showModal();
  $("#ok").onclick = async () => {
    const format = $("#f-project-format").value, lang = keepLang(), files = list, asked = readBrief($$("[name=feel]:checked", dlg).map((e) => e.value), $("#wishes").value); if (!files.length) return; dlg.close();
    const p = newProject(null, { format, title: files[0].name.replace(/\.[^.]+$/, "") }); p.scenes[0].layers = []; p.asked = asked; if (asked.amount) p.amount = asked.amount; aiPick = { ...aiPick, trio: versionsFor(state.brand?.edit, asked.trio), target: asked.target || 30 }; tab = "ai";
    open(p.id); await shown(p.id);
    if (!(await takeFiles(files)).length || P?.id !== p.id) return; const how = await captionClips(P.scenes, lang, true); if (P?.id !== p.id || how === "stopped") return; if (how === "none") P.heard = true; if (how !== "failed") editForMe(); // straight on to the edit: captions alone are not a finished video
  };
}
/** Clips added to a video that is already open: offers to caption just those. */
function askWords(scenes) {
  const list = needWords(scenes), n = list.length, mine = P; if (!n || P.format === "post" || dlg.open) return;
  stopPlay(); dlg.innerHTML = `<h2>${n > 1 ? `Add captions to your ${n} new clips?` : "Add captions to your new clip?"}</h2><p class="note" style="margin-top:6px">The studio listens to ${n > 1 ? "them" : "it"} and writes what is said, timed to the voice. Your other captions stay as they are.</p>${langPick()}<div class="row"><button class="go" id="ok">Add captions</button><button id="shut">Not now</button></div>`;
  dlg.onclose = null; dlg.showModal(); $("#shut").onclick = () => dlg.close();
  $("#ok").onclick = () => { const lang = keepLang(); dlg.close(); if (P === mine) captionClips(mine.scenes.filter((s) => list.some((x) => x.media.id === s.media?.id)), lang); };
}
function speechDialog() {
  stopPlay(); const clips = P.scenes.filter((s) => s.media?.kind === "video"), one = scene().media?.kind === "video";
  if (!clips.length) return toast("Add a video with speech first.");
  dlg.innerHTML = `<h2>Captions from speech</h2><p class="note" style="margin-top:6px">Listens to your video and writes what you say, timed to your voice. Your video stays on this device.</p>${langPick()}<div class="row">${one ? `<button class="go" id="one">This scene</button>` : ""}${clips.length > 1 || !one ? `<button id="all">All ${clips.length} video scenes</button>` : ""}<button id="shut">Cancel</button></div>`;
  dlg.showModal(); dlg.onclose = null; $("#shut").onclick = () => dlg.close();
  const run = (list) => { const lang = keepLang(); dlg.close(); captionClips(list, lang); };
  if (one) $("#one").onclick = () => run([scene()]); if ($("#all")) $("#all").onclick = () => run(clips);
}
/** Listens to each clip once, then puts its captions on every scene that uses it. */
async function captionClips(scenes, lang, more = false) {
  const proj = P, clips = [...new Map(scenes.filter((s) => s.media?.kind === "video").map((s) => [s.media.id, s.media])).values()], ctl = new AbortController(), problems = [], like = sameLook(proj.scenes, scenes); let lines = 0, silent = 0;
  if (!clips.length) return "none";
  dlg.innerHTML = `<h2>Writing your captions</h2><p class="note" id="spname" style="margin-top:6px;overflow-wrap:anywhere"></p><progress id="spbar" max="1" value="0"></progress><p id="spmsg" role="status" style="margin-top:10px">Starting</p><div class="row"><button id="shut">Stop</button></div>`;
  await new Promise((r) => setTimeout(r)); dlg.showModal(); $("#shut").onclick = () => dlg.close(); dlg.onclose = () => { ctl.abort(); dlg.onclose = null; };
  for (const [i, m] of clips.entries()) {
    if (ctl.signal.aborted) break; $("#spname").textContent = clips.length > 1 ? `${i + 1} of ${clips.length}: ${m.name}` : m.name;
    try {
      const file = await mediaFile(m); if (!file) throw new Error("It isn't on this device. Add it again first.");
      const cues = await transcribe(file, lang, (what, v) => { if (!dlg.open) return; $("#spbar").value = v; $("#spmsg").textContent = { sound: "Reading the sound", load: "Getting the speech tool ready. This is slowest the first time", listen: "Listening" }[what]; }, ctl.signal);
      if (!cues) break; if (!cues.length) { silent++; problems.push(`No speech found in ${m.name}.`); continue; }
      lines += cues.length; if (cues.quiet) (proj.quiet ??= {})[m.id] = cues.quiet;
      for (const s of proj.scenes.filter((x) => x.media?.id === m.id && scenes.includes(x))) {
        let l = s.layers.find((x) => x.cues) || s.layers.find((x) => x.role === "caption" && SAMPLE.has(x.text));
        if (!l) s.layers.push((l = { id: uid(), role: "caption", x: 0.5, y: proj.format === "video" ? 0.84 : 0.62, align: "center" }));
        Object.assign(l, { anim: "words", cues: stressCues(copy(cues)), clip: m.id, look: "duo", hot: false, ...like }); l.text = l.cues.map((c) => c[2]).join("\n"); if (s === scene()) layer = l.id;
      }
    } catch (e) { problems.push(`${m.name}: ${e.message}`); }
  }
  const stopped = ctl.signal.aborted; dlg.onclose = null; if (dlg.open) dlg.close(); stopListening();
  if (P !== proj) { if (lines) save(proj.id); return "stopped"; }
  if (lines) settle(proj.scenes, linesOf(proj)); if (lines) { delete proj.script; if (tab !== "ai") tab = "text"; changed(true); panel(); player.paint(); }
  if (problems.length) return toast(problems.join(" ")), stopped ? "stopped" : lines ? "ok" : silent === clips.length ? "none" : "failed"; if (lines && (await checkBaked(proj)) && P === proj) bakedToast(); else if (!stopped && !more) toast("Captions added. Check names and numbers before you post."); return stopped ? "stopped" : lines ? "ok" : silent === clips.length ? "none" : "failed";
}

const range = (k, name, v, min, max, step, unit = "") => `<label>${name}<output>${(+v).toFixed(step < 1 && max < 100 ? 1 : 0)}${unit}</output><input type="range" id="f-${k.replace(/\W/g, "-")}" data-k="${k}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const pct = (k, name, v) => `<label>${name}<output>${Math.round(v * 100)}%</output><input type="range" id="f-${k.replace(/\W/g, "-")}" data-k="${k}" data-unit="%" min="0" max="1" step="0.01" value="${v}"></label>`;
const pickOne = (k, name, list, v) => `<label>${name}<select id="f-${k.replace(/\W/g, "-")}" data-k="${k}">${opts(list, v)}</select></label>`;
const fontName = (v) => Object.values(FONT_SETS).flat().find(([f]) => f === v)?.[1] || v || "Same as style";
/** A font list that shows each font as it really looks. The files are only fetched once it is opened. */
const fontPick = (k, name, v, same) => { const one = (f, n) => `<label><input type="radio" name="f-${k.replace(/\W/g, "-")}" data-k="${k}" value="${esc(f)}"${f === v ? " checked" : ""}><span style="font-family:'${esc(f || "Figtree")}'">${esc(n)}</span></label>`; return `<p class="fl">${name}</p><details class="fonts"><summary><span style="font-family:'${esc(v || "Figtree")}'">${esc(fontName(v))}</span></summary>${same ? `<div>${one("", "Same as style")}</div>` : ""}${Object.entries(FONT_SETS).map(([g, l]) => `<h4>${g}</h4><div>${l.map(([f, n]) => one(f, n)).join("")}</div>`).join("")}</details>`; };
const colour = (k, name, v) => { const now = String(v || "").toLowerCase(), known = COLOURS.some(([, c]) => c === now); return `<fieldset class="dots"><legend>${name}</legend>${[...(now && !known ? [["As it is now", now]] : []), ...COLOURS].map(([n, c]) => `<label title="${n}"><input type="radio" name="f-${k.replace(/\W/g, "-")}" data-k="${k}" value="${esc(c)}" aria-label="${n}"${c === now ? " checked" : ""}><i style="background:${esc(c)}"></i></label>`).join("")}</fieldset>`; };
const styleFields = (s) => `<div class="styles">${STYLES.map((x) => `<button data-style="${x.id}" aria-label="${x.name}" aria-pressed="${x.id === s.id}" title="${x.name}"><canvas></canvas></button>`).join("")}</div>
  ${fontPick("style.head", "Big word font", s.head)}${fontPick("style.body", "Other words font", s.body)}<label class="tick"><input type="checkbox" id="f-italic" data-k="style.italic"${s.italic ? " checked" : ""}>Big words in italics</label><label class="tick"><input type="checkbox" id="f-box" data-k="style.box"${s.box ? " checked" : ""}>Box behind words</label><label class="tick"><input type="checkbox" id="f-shadow" data-k="style.shadow"${s.shadow ? " checked" : ""}>Soft shadow</label>
  ${colour("style.text", "Words", s.text)}${colour("style.accent", "Stressed words", s.accent)}${colour("style.bgA", "Background top", s.bgA)}${colour("style.bgB", "Background bottom", s.bgB)}`;
const planFields = (p) => `${p.brief ? `<div class="flag" style="margin-top:14px"><b>${esc(p.brief.hook)}</b><p style="margin-top:4px">${esc(p.brief.film)}</p></div>` : ""}<label>When to post<input type="datetime-local" id="f-postAt" data-k="project.postAt" value="${esc(p.postAt || "")}"></label>${pickOne("project.remind", "Remind me", REMIND, p.remind ?? 30)}${pickOne("project.status", "Status", Object.entries(STATUS), p.status)}
  <h3>Where</h3><div class="two">${PLATFORMS.map((x) => `<label class="tick"><input type="checkbox" data-pf="${x}"${p.platforms?.includes(x) ? " checked" : ""}>${x}</label>`).join("")}</div><label>Caption<textarea id="f-caption" data-k="project.caption" placeholder="What goes under the post">${esc(p.caption)}</textarea></label><div class="row" style="margin-top:8px"><button data-copycap>Copy caption</button></div>`;

function panel() {
  if (!P || !$("#tab")) return; $$("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  const s = scene(), l = cur(), box = $("#tab"); player.opt.selected = player.playing ? null : layer; player.opt.aim = tab === "scene";
  if (tab === "scene") box.innerHTML = `<div class="row" style="margin-top:8px"><button class="go" data-a="media">${s.media ? "Replace clip" : "Add a clip or photo"}</button>${s.media ? `<button data-a="nomedia">Remove</button>` : ""}</div>${s.media ? `<p class="note" style="margin-top:8px;overflow-wrap:anywhere">${esc(s.media.name)}</p>` : ""}
    ${photoOf(s) ? `<h3>How the photo moves</h3><div class="moves" role="group" aria-label="How the photo moves">${Object.entries(MOVES).map(([k, n]) => `<button data-move="${k}" aria-pressed="${(s.motion || "none") === k}">${n}</button>`).join("")}</div>${s.motion === "detail" ? `<p class="note" style="margin-top:8px">Tap the photo where it should end.</p>` : ["across", "rise"].includes(s.motion) ? `<p class="note" style="margin-top:8px">Tap it again to go the other way.</p>` : ""}${P.format !== "post" && P.scenes.filter((x) => photoOf(x) && !x.motion).length > 1 ? `<button data-a="moveall" style="margin-top:8px">Move every photo</button>` : ""}` : ""}
    ${s.media?.kind === "video" ? range("scene.start", "Start from", s.start || 0, 0, Math.max(0.1, (s.media.length || 60) - 0.5), 0.1, "s") : ""}${range("scene.dur", "Length", s.dur, 0.5, s.media?.kind === "video" ? Math.max(0.5, (s.media.length || 60) - (s.start || 0)) : 30, 0.1, "s")}
    ${s.media ? pct("scene.dim", "Darken behind words", s.dim || 0) + (s.media.kind === "video" ? pct("scene.volume", "Clip sound", s.volume ?? 1) : "") + pickOne("scene.fit", "Fit", [["fill", "Fill the frame"], ["whole", "Show it all"]], s.fit || "fill") + pct("scene.focusX", "Move left or right", s.focusX ?? 0.5) + (photoOf(s) ? "" : pickOne("scene.motion", "Slow zoom", [["none", "None"], ["in", "Zoom in"], ["out", "Zoom out"]], s.motion || "none")) + `<div class="two">${range("scene.lightness", "Brightness", s.lightness || 0, -1, 1, 0.1)}${range("scene.warmth", "Warmth", s.warmth || 0, -1, 1, 0.1)}</div>${s.zooms?.length ? `<button data-a="nozooms" style="margin-top:10px">Remove ${s.zooms.length} added ${s.zooms.length === 1 ? "zoom" : "zooms"}</button>` : ""}` : pickOne("scene.backdrop", "Background", [["plain", "Plain"], ["window", "Window light"], ["sun", "Sun"], ["arch", "Arches"]], s.backdrop)}
    <h3>${sel ? "Change from the last scene" : "How it starts"}</h3><button class="turn" data-a="turns"><b>${TURNS[s.enter || "cut"]?.[0] || "Straight cut"}</b><span>Change</span></button>
    ${coverFields(s)}<h3>This scene</h3><div class="row"><button data-a="left"${sel ? "" : " disabled"}>Move earlier</button><button data-a="right"${sel < P.scenes.length - 1 ? "" : " disabled"}>Move later</button><button data-a="split">Split here</button><button data-a="dup">Duplicate</button><button data-a="del"${P.scenes.length > 1 ? "" : " disabled"}>Delete</button></div>
    <h3>End card</h3><div class="row"><button data-a="endcard">${P.scenes.some((x) => x.end) ? "Refresh my end card" : "Add my end card"}</button></div><h3>Music for the whole video</h3>${P.music ? `<p class="note" style="overflow-wrap:anywhere">${esc(P.music.name)}</p>${pct("music.volume", "Music volume", P.music.volume)}<button data-a="nomusic">Remove music</button>` : `<button data-a="music">Add music</button><p class="note" style="margin-top:6px">Only use music you have the rights to.</p>`}${pct("project.sfx", "Effect sounds", P.sfx ?? 0.5)}`;
  if (tab === "text") box.innerHTML = `<div class="row" style="margin-top:8px"><button data-add="key">Big word</button><button data-add="small">Small words</button><button data-add="caption">Captions</button><button class="go" data-a="speech">Captions from speech</button></div><div class="row" style="margin-top:8px"><button class="wide" data-a="effects" style="margin-top:0">Add an effect</button></div>${hasBaked(s) ? `<div class="flag" style="margin-top:12px"><p>${P.ownCaps === "studio" ? "The captions that came with this video are covered." : "This video came with captions, so the studio's stay off."}</p><button data-a="whosecaps" style="margin-top:8px">${P.ownCaps === "studio" ? "Go back to the video's own" : "Use the studio's instead"}</button></div>` : ""}<div class="lay" style="margin-top:12px">${s.layers.map((x) => `<button data-layer="${x.id}" aria-pressed="${x.id === layer}">${esc(nameOf(x))}</button>`).join("") || `<p class="note">No words on this scene yet.</p>`}</div>
    ${l && PROPS[l.role] ? propFields(l) : l && ["cards", "spot", "band", "float", "sketch"].includes(l.role) ? fxFields(l) : l ? `<label>Words<textarea id="f-text" data-k="layer.text">${esc(l.text)}</textarea></label>${l.anim === "words" && timed(s, l) ? `<p class="note">Each line shows when you say it. Press Enter to split a line. Check names and numbers.</p><div class="row" style="margin-top:8px"><button data-a="stress">${/\*/.test(l.text) ? "Remove the stress" : "Stress the selling words"}</button><button data-a="copywords">Copy all the words</button></div>` : l.anim === "words" ? `<p class="note">Each line shows on its own, spread evenly across the scene. Check it against what you say.</p>` : ""}<label>Second language, optional<input id="f-second" data-k="layer.second" value="${esc(l.second || "")}" placeholder="For example, Chinese"></label>
    ${fontPick("layer.font", "Font", l.font || "", true)}${range("layer.size", "Size", l.size || ROLE_SIZE[l.role], 30, 340, 2)}${colour("layer.color", "Word colour", l.color || (l.accent ? P.style.accent : P.style.text))}${/\*/.test(l.text) && l.role === "caption" ? colour("style.accent", "Stressed words", P.style.accent) : ""}<label class="tick"><input type="checkbox" id="f-accent" data-k="layer.accent"${l.accent ? " checked" : ""}>Highlight</label>
    ${pickOne("layer.align", "Line up", [["left", "Left"], ["center", "Centre"], ["right", "Right"]], l.align)}${pickOne("layer.anim", "How it appears", [["rise", "Rise up"], ["fade", "Fade in"], ["words", "One line at a time"], ["pop", "Pop in, word by word"], ["count", "Count up the number"], ["none", "Already there"]], l.anim)}${l.anim === "words" ? pickOne("layer.look", "Caption style", [["duo", "Clean"], ["build", "Building"], ["kinetic", "Lively"], ["", "Plain"]], l.look || "") + (l.look ? `<p class="note">Put *stars* round the words to stress. They change colour and get their own line.</p>` : "") : ""}${l.anim === "words" && !l.look ? `<label class="tick"><input type="checkbox" id="f-hot" data-k="layer.hot"${l.hot ? " checked" : ""}>Light up each word as you say it</label>` : ""}${s.media ? `<label class="tick"><input type="checkbox" id="f-behind" data-k="layer.behind"${l.behind ? " checked" : ""}>Put behind the person</label>${l.behind ? `<p class="note">Works on clips and photos with a person in them. The first time takes a moment to load.</p>` : ""}` : ""}${l.role === "mix" ? `<p class="note" style="margin-top:8px">Put *stars* round the words you want big.</p>` : ""}${l.role === "stack" ? `<p class="note">One idea on each line. *Stars* make a line big, and ~waves~ make it handwritten.</p>` : ""}${l.role === "typed" ? `<label class="tick"><input type="checkbox" id="f-arrow" data-k="layer.arrow"${l.arrow ? " checked" : ""}> Arrow</label>${l.arrow ? range("layer.tx", "Arrow points across", l.tx ?? 0.5, 0.05, 0.95, 0.01) + range("layer.ty", "Arrow points down", l.ty ?? 0.6, 0.05, 0.95, 0.01) : ""}` : ""}${l.role === "fill" ? `<h3>Picture inside</h3><button id="fx-add">${l.pics?.length ? "Change photo" : "Choose a photo"}</button>` : ""}${soundField(l)}${windowFields(l)}<div class="row" style="margin-top:14px"><button data-a="dellayer">Delete words</button></div>` : s.layers.length ? `<p class="note" style="margin-top:12px">Tap words on the video to edit them. Drag to move them.</p>` : ""}`;
  if (tab === "style") { box.innerHTML = `<h3>Pick a style</h3>${styleFields(P.style)}<div class="row" style="margin-top:16px"><button data-a="tobrand">Save as my brand</button>${state.brand ? `<button data-a="frombrand">Use my brand</button>` : ""}</div>`; styleThumbs(box); }
  if (tab === "plan") box.innerHTML = planFields(P) + `<h3>Try another version</h3><p class="note">Makes a linked copy you can change, then compare on the Results page.</p><button data-a="version" style="margin-top:8px">Make a version</button>`;
  if (tab === "ai") { box.innerHTML = aiPanel(); wireAi(box); }
  if (l && $("#f-text", box)) $("#f-text", box).onchange = () => { const said = P.scenes.includes(s) && moveToWords(l, s, linesOf(P)); if (!said) return; changed(true); showLayer(l); panel(); if (l.role === "point") trackArrow(s); toast(`Moved to where you say "${said}".`); };
  wire(box, { project: P, scene: s, layer: l, style: P.style, music: P.music, cover: s.cover }, (k) => {
    if (k === "layer.sfx") { changed(true); player.hear(l); return; }
    if (k === "layer.delay" || k === "layer.until") { l.auto = false; l.by = "hand"; $("[data-a=voice]", box)?.setAttribute("aria-pressed", "false"); }
    if (k === "cover.start") player.seek(P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0));
    if (k === "scene.start") { s.dur = Math.min(s.dur, Math.max(0.5, s.media.length - s.start)); player.seek(P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0)); }
    if (k === "layer.behind") { changed(true); return panel(); }
    if (k === "layer.text" && l.cues) l.cues = retime(l.cues, l.text);
    if (k === "style.accent") P.style.accent2 = P.style.accent; if (k === "layer.accent") { delete l.color; } if (k === "layer.font" && !l.font) delete l.font;
    if (k === "project.facts") return changed(false); changed(false); if (k === "layer.anim" || k === "layer.accent" || k === "layer.look" || k === "layer.arrow") panel();
    if (k === "layer.text") { const b = $(`[data-layer="${layer}"]`); if (b) b.textContent = nameOf(l); }
  });
  $$("[data-style]", box).forEach((b) => (b.onclick = () => { P.style = copy(STYLES.find((x) => x.id === b.dataset.style)); changed(true); panel(); }));
  $$("[data-layer]", box).forEach((b) => (b.onclick = () => { stopPlay(); layer = b.dataset.layer; panel(); player.paint(); }));
  $$("[data-add]", box).forEach((b) => (b.onclick = () => addLayer(b.dataset.add)));
  if ($("#fx-add")) $("#fx-add").onclick = () => pickPhotos((ms) => { l.pics = l.role !== "cards" && !manyPics(l.role) ? [ms[0]] : [...(l.pics || []), ...ms].slice(0, PROPS[l.role]?.[2] || 8); l.myPics = true; changed(true); panel(); });
  $$("[data-unpic]", box).forEach((b) => (b.onclick = () => { l.pics.splice(+b.dataset.unpic, 1); l.myPics = true; changed(true); panel(); }));
  if ($("#f-cover")) $("#f-cover").onchange = (e) => { const c = clipsOf(P).find((x) => x.media.id === e.target.value); keepScript(P); if (c) s.cover = { media: c.media, start: 0 }; else delete s.cover; changed(true); panel(); };
  $$("[data-thing]", box).forEach((b) => (b.onclick = () => { const k = b.dataset.thing, was = l.things || USUAL, now = was.includes(k) ? was.filter((x) => x !== k) : [...was, k]; if (!now.length) return toast("Keep at least one."); if (now.length > 7) return toast("Seven is the most that fits."); l.things = now; changed(true); panel(); player.paint(); $(`[data-thing="${k}"]`)?.focus({ preventScroll: true }); }));
  $$("[data-move]", box).forEach((b) => (b.onclick = () => { stopPlay(); setMove(s, b.dataset.move); changed(true); panel(); $(`[data-move="${b.dataset.move}"]`)?.focus({ preventScroll: true }); s.motion === "none" ? player.paint() : watchScene(); }));
  $$("[data-a]", box).forEach((b) => (b.onclick = () => act(b.dataset.a)));
}
/** Plays just this scene, then goes back to its start. */
function watchScene() { const from = P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0) + 0.001, mine = P; player.time = from; player.opt.selected = null; watchEnd = { at: from + scene().dur - 0.05, back: () => { stopPlay(); if (P === mine) { player.seek(from); } } }; playing(true); player.play(() => { playing(false); if (P === mine) player.seek(from); }); }
const PLAIN = { key: ["Big word", 0.35], small: ["small words", 0.45], caption: ["type what you say\none line at a time", 0.62] };
function addLayer(r) {
  stopPlay(); const s = scene(), n = { ...(PLAIN[r] ? { role: r, text: PLAIN[r][0], x: 0.5, y: PLAIN[r][1], align: "center", anim: r === "caption" ? "words" : "rise" } : startEffect(r)), id: uid(), by: "hand" }, most = PROPS[r]?.[2] || (r === "cards" ? 6 : 0);
  if (!s.media) { delete n.behind; delete n.clear; } if (most) n.pics = clipsOf(P).filter((c) => c.media.kind === "image" && c.media.id !== s.media?.id).slice(0, most).map((c) => c.media);
  let back = ""; if (r !== "caption" && s.media?.kind === "video") { const t = sceneAt(P, player.time).t, got = followVoice(n, s, t, { lines: linesOf(P) }); back = got.note || (got.said ? `Shows while you say "${got.said}".` : n.auto === "wait" ? "Shows for a few seconds. Use Read what I say and it will follow your voice." : "Shows until you finish that sentence."); }
  s.layers.push(n); layer = n.id; tab = "text"; changed(true); if (n.auto) showLayer(n); panel(); player.paint(); if (back) toast(back + (n.role === "point" ? " Tap the video where the arrow should go." : ""));
  player.hear(n); if (WANT[r]) varyNow(); if (n.role === "point" && s.media?.kind === "video") trackArrow(s);
}
/** Moves the playhead to where an effect can be seen. */
function showLayer(l) { const from = P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0), a = l.delay || 0; player.seek(from + Math.min(a + 0.6, ((l.until ?? scene().dur) + a) / 2)); }
/** Watches the picture so an arrow stays on what it points at. */
function trackArrow(s) { const mine = P; followPoints([s]).then(() => P === mine && changed(true)); }
/** Every effect in one place, each shown moving, so the panel itself stays short. */
const NEW_TURNS = ["burn", "glitch", "flash", "blackout", "whip"], turnTiles = (list, now) => `<div class="looks">${list.map((k) => `<button data-turn="${k}" data-sample="turn:${k}"${now ? ` aria-pressed="${k === now}"` : ""}><canvas aria-hidden="true"></canvas><b>${TURNS[k][0]}</b></button>`).join("")}</div>`;
/** Every way to change scene. The pick goes on this scene, or on every change of room. */
function turnsDialog() {
  stopPlay(); const s = scene(), all = Object.keys(TURNS), rooms = roomChanges(P.scenes); dlg.innerHTML = `<h2>${sel ? "Change from the last scene" : "How it starts"}</h2><i class="fx-wide" hidden></i><p class="note" style="margin:6px 0 14px">Pick one and it plays.</p>${turnTiles(all, s.enter || "cut")}${rooms.length > 1 ? `<label class="tick"><input type="checkbox" id="turn-all">Use it at all ${rooms.length} room changes</label>` : ""}<div class="row"><button id="shut">Cancel</button></div>`;
  dlg.showModal(); dlg.onclose = null; dlg.scrollTop = 0; $("#shut").onclick = () => dlg.close(); $$("[data-turn]", dlg).forEach((b) => (b.onclick = () => { const every = $("#turn-all")?.checked; dlg.close(); for (const x of new Set(every ? [s, ...rooms] : [s])) x.enter = b.dataset.turn; changed(true); panel(); watchTurn(); })); playSamples(dlg);
}
/** Plays from just before this scene to just after, so the change can be seen. */
function watchTurn() { const from = P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0), mine = P; player.time = Math.max(0, from - 1); player.opt.selected = null; watchEnd = { at: from + Math.min(1.4, scene().dur - 0.05), back: () => { stopPlay(); if (P === mine) { player.seek(from + 0.01); panel(); } } }; playing(true); player.play(() => playing(false)); }
/** Puts a transition where the slider is: on the nearest scene change, or on a new cut made there. */
function turnHere(k) {
  const at = sceneAt(P, player.time), i = P.scenes.indexOf(at.scene), s = at.scene; if (i && at.t < 0.6) sel = i; else if (s.dur - at.t < 0.6 && P.scenes[i + 1]) sel = i + 1; else if (at.t >= 0.6 && s.dur - at.t >= 0.6) { P.scenes.splice(i, 1, ...cutScene(s, +at.t.toFixed(1), uid)); sel = i + 1; } else if (P.scenes[1]) sel = 1; else return toast("Move the slider to where the room changes first.");
  scene().enter = k; tab = "scene"; layer = null; changed(true); panel(); watchTurn(); toast(`${TURNS[k][0]} added at ${clock(P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0))}.`);
}
function effectsDialog() {
  stopPlay(); dlg.innerHTML = `<h2>Add an effect</h2><i class="fx-wide" hidden></i><p class="note" style="margin-top:6px">Pick one, then change its words and photos.</p>${Object.entries(EFFECTS).map(([g, list], n) => `<h3>${g}</h3><div class="looks">${Object.entries(list).map(([k, [name]]) => `<button data-add="${k}" data-sample="${k}"><canvas aria-hidden="true"></canvas><b>${name}</b></button>`).join("")}</div>${n ? "" : `<h3>Between rooms</h3>${turnTiles(NEW_TURNS)}`}`).join("")}<div class="row"><button id="shut">Cancel</button></div>`;
  dlg.showModal(); dlg.onclose = null; dlg.scrollTop = 0; $("#shut").onclick = () => dlg.close(); $$("[data-turn]", dlg).forEach((b) => (b.onclick = () => { dlg.close(); turnHere(b.dataset.turn); })); $$("[data-add]", dlg).forEach((b) => (b.onclick = () => { dlg.close(); addLayer(b.dataset.add); })); playSamples(dlg);
}
const nameOf = (l) => l.text.split("\n")[0] || (l.role === "sketch" ? "Drawing: " + (SKETCH[l.what]?.[0] || "") : effect(l.role)?.[0]) || "Empty";
const PROP_HELP = { popups: "A short name for each photo, one on each line, in the same order. Leave it empty for none.", arc: "Up to six words read best.", outline: "One to three words read best.", map: "First line is the middle. Then one place on each line, in the same order as the photos.", pick: "First line is the question. Then a name for each photo, with *stars* round the winner.", points: "First line is the heading. Then one point on each line.", ticks: "First line is the heading. Then one job on each line.", window: "First line goes above your video, the second goes big below it.", folder: "A word for the front of the folder, if you want one.", point: "First line is big, second is small. Tap the video where the arrow should go.", glass: "One thing on each line. Start with a number to make it big, use a % for a ring, and put *stars* round your next step. Only use facts you can back up.", comment: "First line is the word people should comment. The second is your reply.", mono: "Good for the old problem. The colour comes back when it ends." };
const soundField = (l) => (effect(l.role) ? pickOne("layer.sfx", "Sound", [["none", "No sound"], ...Object.entries(SOUNDS)], soundOf(l) || "none") : "");
const propFields = (l) => { const most = PROPS[l.role][2], n = l.pics?.length || 0; return `${["wall", "orbit", "mono", "slidepics", "floaties"].includes(l.role) ? "" : `<label>Words<textarea id="f-text" data-k="layer.text">${esc(l.text)}</textarea></label>`}${PROP_HELP[l.role] ? `<p class="note" style="margin-top:6px">${PROP_HELP[l.role]}</p>` : ""}${most ? `<h3>Photos</h3><div class="row">${(l.pics || []).map((m, i) => `<button data-unpic="${i}">Remove ${esc(m.name.slice(0, 18))}</button>`).join("")}${n < most ? `<button class="go" id="fx-add">Add photos</button>` : ""}</div>` : ""}${l.role === "floaties" ? `<h3>What floats</h3><div class="moves" role="group" aria-label="What floats">${Object.entries(STICKERS).map(([k, [n]]) => `<button data-thing="${k}" aria-pressed="${(l.things || USUAL).includes(k)}">${n}</button>`).join("")}</div>` : ""}${["point", "crayon", "spark", "slide", "wave", "blink", "arc", "outline"].includes(l.role) ? colour("layer.color", "Colour", l.color || (["slide", "wave", "blink"].includes(l.role) ? P.style.text : ["spark", "arc", "outline"].includes(l.role) ? "#ffffff" : tones(P.style)[2])) : ""}${l.role === "point" ? `<h3>Arrow</h3>${pct("layer.tx", "Across", l.tx ?? 0.5)}${pct("layer.ty", "Down", l.ty ?? 0.5)}${l.ex !== undefined ? pct("layer.ex", "Other end, across", l.ex) + pct("layer.ey", "Other end, down", l.ey) : ""}` : ""}${soundField(l)}${windowFields(l)}<div class="row" style="margin-top:14px"><button data-a="dellayer">Delete effect</button></div>`; };
const fxFields = (l) => l.role === "sketch" ? `${pickOne("layer.what", "What to draw", Object.entries(SKETCH).map(([k, v]) => [k, v[0]]), l.what)}${range("layer.many", "How many", l.many || 1, 1, 8, 1)}<p class="note" style="margin-top:8px">A drawing shows an idea. It never looks like part of the home.</p>${range("layer.scale", "Size", l.scale || 1, 0.5, 2, 0.1, "x")}${soundField(l)}${windowFields(l)}<div class="row" style="margin-top:14px"><button data-a="dellayer">Delete effect</button></div>` : `<h3>Photos</h3><div class="row">${(l.pics || []).map((m, i) => `<button data-unpic="${i}">Remove ${esc(m.name.slice(0, 18))}</button>`).join("")}<button class="go" id="fx-add">${l.role !== "cards" ? (l.pics?.length ? "Change photo" : "Choose a photo") : "Add photos"}</button></div>${l.role === "spot" ? `<label>Label, optional<input id="f-text" data-k="layer.text" value="${esc(l.text)}"></label>${pct("layer.tx", "Points at, left to right", l.tx ?? 0.5)}${pct("layer.ty", "Points at, top to bottom", l.ty ?? 0.6)}` : `<p class="note" style="margin-top:8px">${{ cards: "Three or more photos keep gliding past.", band: "Your video carries on below it.", float: "Best with a PNG that has a clear background." }[l.role]}</p>`}${range("layer.scale", "Size", l.scale || 1, 0.5, 2, 0.1, "x")}${soundField(l)}${windowFields(l)}<div class="row" style="margin-top:14px"><button data-a="dellayer">Delete effect</button></div>`;
const windowFields = (l) => (saidIn(scene(), linesOf(P)).length ? `<div class="row" style="margin-top:14px"><button data-a="voice" aria-pressed="${l.auto === true}">Follow my voice</button></div>` : "") + range("layer.delay", "Appears after", l.delay || 0, 0, Math.max(0.1, scene().dur - 0.3), 0.1, "s") + range("layer.until", "Goes away at (0 means it stays)", l.until || 0, 0, scene().dur, 0.1, "s");
const coverFields = (s) => { const list = clipsOf(P).filter((c) => c.media.id !== s.media?.id); return !s.media || (!list.length && !s.cover) ? "" : `<label>Show over the voice<select id="f-cover">${opts([["", "Nothing, show this clip"], ...list.map((c) => [c.media.id, c.media.name])], s.cover?.media.id || "")}</select></label>${s.cover?.media.kind === "video" ? range("cover.start", "Start b-roll from", s.cover.start || 0, 0, Math.max(0.1, (s.cover.media.length || 60) - 0.5), 0.1, "s") : ""}`; };
function act(a) {
  if (a === "addclips") return pick(null); if (a === "effects") return effectsDialog(); if (a === "turns") return turnsDialog(); if (a === "always" && lastAsk?.always) { keepTaste(lastAsk.always); lastAsk.always = ""; panel(); return toast("Remembered. New videos will follow it. See the list in My brand."); } if (a === "moveall") { stopPlay(); const n = moveAll(P.scenes, P.format); changed(true); panel(); player.paint(); return toast(`${n} photos now move. Play it through.`, "Undo", () => { travel(true); panel(); }); }
  const s = scene(), move = (d) => { P.scenes.splice(sel, 1); sel += d; P.scenes.splice(sel, 0, s); changed(true); go(sel); };
  if (a === "whosecaps") { P.ownCaps = P.ownCaps === "studio" ? undefined : "studio"; changed(true); player.paint(); panel(); return toast(P.ownCaps ? "The studio's captions show now. The ones in your video are covered as well as they can be." : "Your video's own captions show now."); } if (a === "speech") return speechDialog(); if (a === "voice") { const l = cur(), at = sceneAt(P, player.time).t, on = at >= (l.delay || 0) && at <= (l.until ?? Infinity); const got = followVoice(l, s, on || l.delay ? at : 0, { lines: linesOf(P) }); changed(true); showLayer(l); panel(); if (l.role === "point") trackArrow(s); return toast(got.said ? `Shows while you say "${got.said}".` : "Shows until you finish that sentence."); } if (a === "stress") { const l = cur(); if (/\*/.test(l.text)) l.cues = l.cues.map((c) => [c[0], c[1], c[2].replace(/\*/g, ""), ...c.slice(3)]); else { l.cues = stressCues(l.cues); if (!sellingWords(l.cues).length) toast("No selling words found here. Put *stars* round any words you want to stress."); } l.text = l.cues.map((c) => c[2]).join("\n"); changed(true); panel(); return player.paint(); } if (a === "copywords") return navigator.clipboard.writeText(spokenText(cur())).then(() => toast("Words copied"), () => toast("Couldn't copy. Select the words and copy them instead."));
  if (a === "version") return makeVersion(P);
  if (a === "endcard") { const miss = missingDetails(state.brand); if (!state.brand?.name) return toast("Add your name and CEA details in My brand first.", "Open My brand", () => (location.hash = "brand")); setEnd(P); changed(true); go(P.scenes.length - 1); return miss.length ? toast("Added. Still missing from My brand: " + miss.join(", ") + ".") : toast("End card added."); }
  if (a === "media") return pick(s); if (a === "left") return move(-1); if (a === "right") return move(1);
  if (a === "nomedia") { delete s.media; s.dur = Math.min(s.dur, 30); } if (a === "music") return $("#musicfile").click(); if (a === "nomusic") delete P.music; if (a === "nozooms") delete s.zooms;
  const twin = () => ({ ...copy(s), id: uid(), layers: s.layers.map((l) => ({ ...copy(l), id: uid() })) });
  if (a === "dup") P.scenes.splice(++sel, 0, twin());
  if (a === "split") { const t = +sceneAt(P, player.time).t.toFixed(1); if (t < 0.3 || s.dur - t < 0.3) return toast("Move the slider to where you want the cut first."); P.scenes.splice(sel++, 1, ...cutScene(s, t, uid)); }
  if (a === "del") { P.scenes.splice(sel, 1); sel = Math.max(0, sel - 1); toast("Scene deleted", "Undo", () => travel(true)); }
  if (a === "dellayer") { s.layers = s.layers.filter((l) => l.id !== layer); layer = null; }
  if (a === "tobrand") { state.brand = { ...(state.brand || { name: "", handle: "" }), style: copy(P.style), on: true }; save("brand"); toast("Saved. New projects will use this style."); return panel(); }
  if (a === "frombrand") P.style = copy(state.brand.style);
  changed(true); if (["dup", "split", "del"].includes(a)) go(sel); else { panel(); player.paint(); }
}
/** Connects every field with data-k="thing.field" to the thing it edits. */
function wire(box, things, after) {
  $$("[data-k]", box).forEach((e) => (e.oninput = () => {
    const [t, f] = e.dataset.k.split("."); let v = e.type === "checkbox" ? e.checked : e.type === "range" || f === "remind" ? +e.value : e.value;
    things[t][f] = v; if (t === "layer" && things[t]) things[t].by = "hand"; const d = e.closest(".fonts"); if (d) { const n = $("summary span", d); n.textContent = fontName(v); n.style.fontFamily = `"${v || "Figtree"}"`; } const o = e.type === "range" && $("output", e.parentElement);
    if (o) o.textContent = e.dataset.unit === "%" ? Math.round(v * 100) + "%" : v.toFixed(e.step < 1 ? 1 : 0) + e.dataset.unit; after(e.dataset.k);
  }));
  $$("[data-pf]", box).forEach((e) => (e.onchange = () => { things.project.platforms = $$("[data-pf]:checked", box).map((x) => x.dataset.pf); after("project.platforms"); }));
  const c = $("[data-copycap]", box); if (c) c.onclick = () => navigator.clipboard.writeText(things.project.caption || "").then(() => toast("Caption copied"), () => toast("Couldn't copy. Select the caption and copy it instead."));
}
function styleThumbs(box) { $$("[data-style]", box).forEach((b) => paintThumb($("canvas", b), { format: "post", style: STYLES.find((x) => x.id === b.dataset.style), scenes: [{ dur: 3, backdrop: "window", layers: [{ role: "key", text: "Aa", x: 0.5, y: 0.3, size: 340 }, { role: "small", text: b.title, x: 0.5, y: 0.72, size: 170 }] }] }, 180)); }

// AI tab ---------------------------------------------------------------
let aiPick = { trio: null, target: 30, parts: 3 }, aiNotes = [], aiNotesFor = null; const aiOpen = {};
/** Remembers every clip and spoken line before the scenes are cut up, so a new plan can still use all of them. */
function keepScript(p, lines = linesOf(p)) { p.script = { lines: lines.map(({ media, s, e, text, w, jump }) => ({ media, s, e, text, ...(w ? { w } : {}), ...(jump ? { jump } : {}) })), media: clipsOf(p).map((c) => c.media) }; }
/** Notes which clips came with captions in the picture, so the same words aren't written twice. Each clip is looked at once. */
async function checkBaked(p = P) {
  let found = 0; for (const { media: m } of clipsOf(p)) { if (m.kind !== "video" || p.baked?.[m.id] !== undefined) continue; const said = linesOf(p).filter((l) => l.media === m.id); if (said.length < 5) continue; const step = said.length / Math.min(16, said.length), times = Array.from({ length: Math.min(16, said.length) }, (_, i) => { const l = said[Math.floor(i * step)]; return (l.s + l.e) / 2; });
    try { const el = await loadMedia(m); if (!el) continue; const spot = await lookForBaked(el, times); el.removeAttribute("src"); el.load(); (p.baked ??= {})[m.id] = spot; if (spot) found++; save(p.id); } catch (e) { console.error("Captions in the video:", e); } }
  if (P === p && found) { panel(); player?.paint(); } return found;
}
const bakedToast = () => toast("Your video already has captions, so the studio's stay off. No words show twice.", "Use the studio's", () => act("whosecaps"));
const hasBaked = (s = scene()) => !!(s?.media && P.baked?.[s.media.id]);
/** Brings a set of scenes to the amount of effects this project asks for. */
const dress = (scenes, style, p = P) => editStyle(style).neat ? 0 : dressUp(scenes, style === "grand-v1" && amountOf(p) === "half" ? "few" : amountOf(p), { /* in this style the words themselves are the show */ lines: linesOf(p), style, photos: clipsOf(p).filter((c) => c.media.kind === "image").map((c) => c.media), uid });
const amountPick = () => `<fieldset class="amount"><legend>How many effects?</legend>${Object.entries(AMOUNTS).map(([k, [n]]) => `<label><input type="radio" name="f-amount" value="${k}"${amountOf(P) === k ? " checked" : ""}><span>${n}</span></label>`).join("")}</fieldset>`;
/** Changes the amount on every version already made, keeping anything the person did by hand. */
function setAmount(k) {
  P.amount = k; const made = P.versions?.length || P.dressed; if (!made) return changed(); stopPlay(); dress(P.scenes, P.edit); for (const v of P.versions || []) if (v.id !== P.edit) dress(v.scenes, v.id); if (!cur()) layer = null; changed(true); panel(); player.paint(); varyNow(); $(`[name=f-amount][value=${k}]`)?.focus({ preventScroll: true }); toast(`Effects now show for about ${Math.round(shareOf(P.scenes) * 100)}% of this video.`);
}
function setEnd(p) { p.scenes = p.scenes.filter((s) => !s.end); if (state.brand?.name) p.scenes.push(endCard(state.brand, { uid, format: p.format })); }
const bigIdea = (h) => `<b>${esc(h.text)}</b><small>${esc(HOOK_TYPES[h.type] || "Hook")}${h.why ? ". " + esc(h.why) : ""}</small>${h.say ? `<small>To film later: "${esc(h.say)}"</small>` : ""}${h.stray?.length ? `<small class="warn">Check "${esc(h.stray.join(", "))}". It isn't in what you said or your facts.</small>` : ""}`;
/** The three styles to make: the person's picks, or ones that suit footage with or without talking. */
const STYLE_FOR = { "quick-tour-v1": "clean", "clean-explainer-v1": "bold" };
const trio = () => aiPick.trio || (P && linesOf(P).length && trioFor(state.brand?.edit)) || (P && !linesOf(P).length && (P.heard || !clipsOf(P).some((c) => c.media.kind === "video")) && clipsOf(P).length ? TRIO.quiet : TRIO.talk);
function swapStyle(i) {
  const now = trio(), rest = EDITS.filter((e) => !now.includes(e.id)); dlg.innerHTML = `<h2>Swap ${editStyle(now[i]).name} for</h2><div class="looks" style="margin-top:14px">${rest.map((e) => `<button data-to="${e.id}" data-sample="${e.id}"><canvas aria-hidden="true"></canvas><b>${e.name}</b><span class="note">${e.about}</span></button>`).join("")}</div><div class="row"><button id="shut">Cancel</button></div>`;
  dlg.showModal(); dlg.onclose = () => { if (dlg.open) return; dlg.onclose = null; panel(); }; $("#shut").onclick = () => dlg.close(); $$("[data-to]", dlg).forEach((b) => (b.onclick = () => { aiPick.trio = now.map((k, n) => (n === i ? b.dataset.to : k)); dlg.close(); })); playSamples(dlg);
}
/** Puts one version on screen. Changes made to the one before it are kept with it. */
function showVersion(id) {
  const to = P.versions?.find((v) => v.id === id), was = P.versions?.find((v) => v.id === P.edit); if (!to || to === was) return; stopPlay(); if (was) { was.scenes = P.scenes; was.style = P.style; } P.scenes = copy(to.scenes); P.style = copy(to.style); P.edit = id; layer = null; changed(true); go(0); panel();
}
function aiPanel() {
  const lines = linesOf(P), clips = clipsOf(P), video = clips.some((c) => c.media.kind === "video"), hooks = P.ai?.hooks || [];
  const ask = lastAsk?.id === P.id ? `<div class="flag"><b>${esc(lastAsk.label)}</b>${lastAsk.reply ? `<p style="margin-top:4px">${esc(lastAsk.reply)}</p>` : ""}${lastAsk.done.length ? `<ul class="checks">${lastAsk.done.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${lastAsk.notes.length ? `<b>Check these</b><ul class="checks">${lastAsk.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${lastAsk.always ? `<p style="margin-top:10px">Do this in every video? <b>${esc(lastAsk.always)}</b></p><button data-a="always" style="margin-top:8px">Remember it</button>` : ""}</div>` : "";
  const unheard = video && !lines.length && !P.heard, more = (id, name, inside, open) => !name ? inside : `<details class="more" data-more="${id}"${aiOpen[id] ?? open ? " open" : ""}><summary>${name}</summary>${inside}</details>`;
  const plan = !clips.length ? "Add your raw clips and photos to start." : unheard ? "First your words are read from the video, on this device. Then tinybiscotti plans the best parts." : lines.length ? `tinybiscotti will use ${lines.length} lines you said, your facts and one still from each clip.` : "tinybiscotti will use your facts and one still from each clip.";
  return ask + (aiNotes.length && aiNotesFor === P.id ? `<div class="flag"><b>Check these before you post</b><ul class="checks">${aiNotes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : "") + `${P.versions?.length > 1 ? `<h3 style="margin-top:0">Your ${P.versions.length} videos</h3><div class="looks" role="group" aria-label="Your videos">${P.versions.map((v) => `<button data-version="${v.id}" aria-pressed="${P.edit === v.id}"><canvas aria-hidden="true"></canvas><b>${editStyle(v.id).name}</b></button>`).join("")}</div><p class="note" style="margin-top:8px">Tap one to watch it. Save video saves the one you're watching.</p>` : ""}${P.versions?.length || P.dressed ? amountPick() + `<p class="note" style="margin-top:8px">Effects show for about ${Math.round(shareOf(P.scenes) * 100)}% of this video.</p>` : ""}${more("make", P.versions?.length > 1 ? "Make new ones" : "", `${P.versions?.length > 1 ? "" : `<h3 style="margin-top:0">Get 3 videos to choose from</h3>`}
    <div class="looks" role="group" aria-label="Editing styles">${trio().map((k, i) => `<button data-swap="${i}" data-sample="${k}" aria-label="${editStyle(k).name}. Swap for another style"><canvas aria-hidden="true"></canvas><b>${editStyle(k).name}</b></button>`).join("")}</div><p class="note" style="margin-top:8px">One of each. Tap a style to swap it.</p>
    <label>Facts about this property<textarea id="f-facts" data-k="project.facts" rows="2" placeholder="Area, type, size, price. Only write what you can prove.">${esc(P.facts || "")}</textarea></label>
    <div class="two"><label>Length<select id="f-target">${opts([[15, "15 seconds"], [30, "30 seconds"], [45, "45 seconds"], [60, "60 seconds"]], aiPick.target)}</select></label>${unheard ? `<label>Language spoken<select id="f-ailang">${opts(LANGUAGES, speechLang())}</select></label>` : ""}</div>
    ${P.versions?.length || P.dressed ? "" : amountPick()}<button class="go wide" ${clips.length ? `data-ai="plan"` : `data-a="addclips"`}>${clips.length ? "Make my storyboard" : "Add your clips"}</button><p class="note" style="margin-top:8px">${plan}${clips.length ? " You see the plan before anything is made." : ""}</p>`, !(P.versions?.length > 1))}
    ${more("hooks", "Write an opening line", `<p class="note">Five first lines to choose from, for your own video.</p><button data-ai="hooks" style="margin-top:8px"${lines.length || P.facts?.trim() || clips.length ? "" : " disabled"}>${hooks.length ? "Write 5 more" : "Write 5 hooks"}</button><div class="ideas">${hooks.map((h, i) => `<div class="idea" aria-current="${P.hookText === h.text}">${bigIdea(h)}<div class="row"><button data-use="${i}">Use</button><button data-ver="${i}">Make a version</button></div></div>`).join("")}</div>`, hooks.length > 0)}
    ${more("three", "Make three posts from one shoot", `<p class="note">Makes a reel, a story and a swipe post as new projects. This one stays as it is.</p><button data-ai="three" style="margin-top:8px"${clips.length ? "" : " disabled"}>Make three posts</button>`)}
    ${more("parts", "Split a long or training video", `<p class="note">Turns one talk into a series. Each part gets a label, and all but the last point to the next one.</p><label>Split into<select id="f-parts">${opts([2, 3, 4, 5].map((n) => [n, n + " parts"]), aiPick.parts)}</select></label><div class="row" style="margin-top:8px"><button data-ai="parts"${lines.length > 1 ? "" : " disabled"}>Split by topic</button><button data-ai="even"${lines.length > 1 ? "" : " disabled"}>Split by length</button></div>${lines.length > 1 ? "" : `<p class="note" style="margin-top:6px">This needs your words first.</p>${video ? `<button data-a="speech" style="margin-top:8px">Read what I say</button>` : ""}`}`)}`;
}
function wireAi(box) {
  playSamples(box); $$("[data-version]", box).forEach((b) => { const v = P.versions.find((x) => x.id === b.dataset.version), on = v.id === P.edit, s = (on ? P.scenes : v.scenes).find((x) => !x.hook && x.media) || v.scenes[0]; scenePicture($("canvas", b), { ...P, style: on ? P.style : v.style }, s, 200).catch(() => {}); b.onclick = () => { showVersion(v.id); $(`[data-version="${v.id}"]`)?.focus({ preventScroll: true }); }; }); $$("[data-swap]", box).forEach((b) => (b.onclick = () => swapStyle(+b.dataset.swap))); $$("[data-more]", box).forEach((d) => (d.ontoggle = () => (aiOpen[d.dataset.more] = d.open))); if ($("#f-ailang")) $("#f-ailang").onchange = (e) => { try { localStorage.setItem("studio.lang", e.target.value); } catch { /* fine */ } };
  $$("[name=f-amount]", box).forEach((e) => (e.onchange = () => setAmount(e.value))); $("#f-target").onchange = (e) => (aiPick.target = +e.target.value); $("#f-parts").onchange = (e) => (aiPick.parts = +e.target.value);
  $$("[data-ai]", box).forEach((b) => (b.onclick = () => ({ hooks: writeHooks, plan: editForMe, three: makeThree, parts: () => makeParts(true), even: () => makeParts(false) })[b.dataset.ai]()));
  $$("[data-use]", box).forEach((b) => (b.onclick = () => { useHookOn(P, P.ai.hooks[b.dataset.use]); changed(true); go(0); toast("Hook added to the start."); }));
  $$("[data-ver]", box).forEach((b) => (b.onclick = () => makeVersion(P, P.ai.hooks[b.dataset.ver])));
}
function useHookOn(p, h) {
  keepScript(p); const s = hookScene(h, { lines: linesOf(p), clips: clipsOf(p), uid }); if (p.scenes[0]?.hook) p.scenes[0] = s; else if (p.scenes.length === 1 && !p.scenes[0].media) p.scenes = [s]; else p.scenes.unshift(s);
  if (p.format === "video") s.layers[0].size = Math.round(s.layers[0].size * 0.8); p.hookType = h.type; p.hookText = h.text;
}
function makeVersion(p, h) {
  p.family ||= p.id; save(p.id); const n = { ...copy(p), id: uid(), title: `${p.title}, version ${projects().filter((x) => x.family === p.family).length + 1}`, postAt: null, status: "editing", results: null, updated: Date.now() };
  if (h) useHookOn(n, h); state.projects[n.id] = n; save(n.id); pid = n.id; route(); toast("This is the new version. The first one is unchanged.");
}
/** Runs one request to Claude behind a dialog with a Stop button. */
async function withClaude(title, job, src = P, collect = gather) {
  if (P) { stopPlay(); commit(); } const proj = src, page = at, ctl = new AbortController(); let result = null, problem = "";
  dlg.innerHTML = `<h2>${title}</h2><p id="aimsg" role="status" style="margin-top:10px">Starting</p><progress></progress><p class="note" style="margin-top:10px">This can take a minute or two.</p><div class="row"><button id="shut">Stop</button></div>`;
  dlg.showModal(); $("#shut").onclick = () => dlg.close(); dlg.onclose = () => { if (dlg.open) return; /* the box before this one closing */ ctl.abort(); dlg.onclose = null; };
  const say = (t) => { if ($("#aimsg")) $("#aimsg").textContent = t; };
  try { const m = await collect(proj, say, ctl.signal); if (m) { say("tinybiscotti is thinking"); result = await job(m, ctl.signal); } } catch (e) { if (e?.code !== "cancelled") { problem = why(e); console.error("Claude:", e); } }
  const stopped = ctl.signal.aborted; dlg.onclose = null; if (dlg.open) dlg.close(); if (problem) toast(problem);
  return stopped || (P || proj) !== proj || at !== page ? null : result;
}
const list = (v) => (Array.isArray(v) ? v : []).filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 240));
const tidyHook = (h, source) => ({ type: HOOK_TYPES[h?.type] ? h.type : "claim", text: String(h?.text || "").trim().slice(0, 70), line: Number.isInteger(h?.line) ? h.line : null, say: String(h?.say || "").trim().slice(0, 120), why: String(h?.why || "").trim().slice(0, 160), stray: strayNumbers(`${h?.text} ${h?.say || ""}`, source) });
/** Changes the open video from a request in plain words. One Undo takes it all back. */
let lastAsk = null;
/** What the agent likes in every video. Each is a short style rule they agreed to keep, used in every plan and change. */
const TASTES = 12, newTaste = (v) => { const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 120) : ""; return t && !(state.brand?.taste || []).some((x) => x.toLowerCase() === t.toLowerCase()) ? t : ""; };
function keepTaste(t) { state.brand = { ...(state.brand || { name: "", handle: "", on: false, style: copy(P?.style || STYLES[0]) }) }; state.brand.taste = [...(state.brand.taste || []), t].slice(-TASTES); save("brand"); }
/** Effects can use stills from the agent's own videos. This takes them, once each, and drops any that can't be read. */
/** Gives photo effects a full set of different pictures. */
const vary = (scenes, p = P) => varyPhotos(scenes, clipsOf(p), { baked: p.baked, keep: async (f) => { const m = await addFile(f); if (m) upload(m, f).then(() => shareAsset(m)); return m; } });
async function varyNow() { const mine = P; for (const v of [{ scenes: P.scenes }, ...(P.versions || []).filter((x) => x.id !== P.edit)]) if ((await vary(v.scenes, mine)) && P === mine) { changed(true); player.setProject(P); player.prepare(); panel(); } }
async function takeStills(scenes) {
  settle(scenes); await followPoints(scenes);
  const made = new Map(); for (const s of scenes) { for (const l of s.layers || []) if (l.pics?.some((x) => x.still)) { const out = []; for (const x of l.pics) { if (!x.still) { out.push(x); continue; } const key = x.media.id + "@" + x.at; if (!made.has(key)) { const b = await frame(x.media, x.at, 960).catch(() => null), f = b && new File([b], `${x.media.name.replace(/\.[^.]+$/, "")} at ${Math.round(x.at)}s.jpg`, { type: "image/jpeg" }), m = f && (await addFile(f)); made.set(key, m || null); if (m) upload(m, f).then(() => shareAsset(m)); } if (made.get(key)) out.push(made.get(key)); } l.pics = out; if (!out.length && !["map", "fill"].includes(l.role)) l._gone = true; } s.layers = (s.layers || []).filter((l) => !l._gone); } return scenes;
}
async function askFor(ask, label = ask) {
  if (!P.scenes.some((s) => s.media || s.layers.length)) return toast("Add your video first.");
  const before = P.asks || [], r = await withClaude("Changing your video", async (m, signal) => ({ m, a: await claude(changePrompt({ ...m, taste: state.brand?.taste, ask, before, styles: [...STYLES.map((s) => s.id), ...(state.brand ? ["brand"] : [])], fonts: FONTS }), m.images, signal) }), P, gatherLook); if (!r) return;
  const asked = P; keepScript(P); const c = applyChanges(r.a, P, { uid, ask, brand: state.brand, endCard: (b) => endCard(b, { uid, format: P.format }) }), quiet = !linesOf(P).length && clipsOf(P).some((x) => x.media.kind === "video");
  lastAsk = { id: P.id, label, always: ask === ELEVATE ? "" : newTaste(r.a?.always), reply: String(r.a?.reply || "").trim().slice(0, 300), done: c.done, notes: [...c.problems, ...list(r.a?.cannot), ...(quiet ? ["tinybiscotti hasn't heard this video. Use Read what I say, then ask again for cuts and captions that follow your words."] : [])] };
  tab = "ai"; if (!c.done.length && ask !== ELEVATE) { panel(); $(".panel").scrollTop = 0; return toast("Nothing was changed. See why in the Edit tab."); }
  await takeStills(c.project.scenes); if (P !== asked) return; if (ask === ELEVATE) { dress(c.project.scenes, P.edit); await vary(c.project.scenes); if (P !== asked) return; c.project.dressed = true; c.done.push(`Effects follow the voice for about ${Math.round(shareOf(c.project.scenes) * 100)}% of the video`); } else if (c.done.some((x) => x.startsWith("Effects: "))) { dress(c.project.scenes, P.edit, c.project); await vary(c.project.scenes); if (P !== asked) return; } P = Object.assign(state.projects[P.id], c.project); P.scenes = c.project.scenes; P.asks = [...before, label].slice(-4); $("#asktext").value = ""; changed(true); go(0); $(".panel").scrollTop = 0; toast("Changed. Play it through.", "Undo", () => { if (P?.id === lastAsk?.id) { travel(true); lastAsk = null; panel(); } });
}
async function writeHooks() {
  const r = await withClaude("Writing hooks", async (m, signal) => ({ m, a: await claude(hooksPrompt(m), m.images, signal) })); if (!r) return;
  const hooks = (Array.isArray(r.a?.hooks) ? r.a.hooks : []).map((h) => tidyHook(h, r.m.source)).filter((h) => h.text); aiNotesFor = P.id; aiNotes = list(r.a?.warnings);
  if (!hooks.length) { panel(); return toast("tinybiscotti couldn't find a hook in this. Add a few facts and try again."); }
  keepScript(P); P.ai = { hooks, prompt: VERSIONS.hooks }; changed(false); commit(); panel();
}
async function editForMe() {
  const talks = P.scenes.filter((s) => s.media?.kind === "video"); if (talks.length && !linesOf(P).length && !P.heard) { const proj = P, how = await captionClips(talks, speechLang()); if (P !== proj || how === "stopped") return; if (how === "failed") return toast("Your words couldn't be read, so nothing was edited yet.", "Edit without them", () => { proj.heard = true; if (P === proj) editForMe(); }); if (how === "none") proj.heard = true; }
  if (P.scenes[0]?.hook && (!P.scenes[0].media || P.scenes[0].dur > HOOK_MAX) && P.hookText && clipsOf(P).length) useHookOn(P, { type: P.hookType, text: P.hookText, line: linesOf(P)[0]?.n ?? null }); // a planned hook gets real footage behind it
  await checkBaked(); const mine = P, styles = trio().map((k) => atPace(editStyle(k), P.asked)), target = aiPick.target, opening = P.scenes[0]?.hook ? P.scenes[0] : null, end = state.brand?.name ? 4 : 0, room = Math.max(8, Math.round(target - (opening?.dur || 0) - end)); let wish = "";
  for (;;) { // plan, show the storyboard, and plan again for as long as they ask for changes
    const r = await withClaude("Drawing your storyboard", async (m, signal) => { const faces = lookAtPeople(m.clips.map((c) => c.media), signal), got = await Promise.allSettled(styles.map((style) => claude(planPrompt({ ...m, taste: state.brand?.taste, style, share: AMOUNTS[amountOf(P)][1], target: room, hook: opening && P.hookText, brief: P.asked?.text, wish }), m.images, signal))), bad = got.find((x) => x.status === "rejected"); if (signal.aborted) throw bad?.reason || Object.assign(new Error("Stopped"), { code: "cancelled" }); let alone = ""; if (got.every((x) => x.status === "rejected")) { if (!m.lines.length || wish) throw bad.reason; console.error("Plan:", bad.reason); alone = why(bad.reason); got.forEach((_, i) => (got[i] = { status: "fulfilled", value: simplePlan(m.lines, room, m.clips) })); } if (m.lines.length) await faces; return { m, got, alone }; }, P, (p, say, signal) => gather(p, say, signal, true)); if (!r || P !== mine) return;
    const versions = [], notes = r.alone ? [`${r.alone} So the studio picked the lines itself. Tap Make new ones later for a smarter edit.`] : []; for (const [i, style] of styles.entries()) {
      const g = r.got[i], c = g.status === "fulfilled" && checkPlan(g.value, { ...r.m, style, target: room }); if (!c?.scenes?.length) { notes.push(`${style.name} couldn't be planned this time.`); continue; }
      const x = { format: P.format, scenes: framePeople(await takeStills(buildScenes(c, { ...r.m, style, uid, format: P.format })), P.format) }; dress(x.scenes, style.id); await vary(x.scenes); steadyCaptions(x.scenes, P.format); if (opening) x.scenes.unshift({ ...copy(opening), id: uid() }); setEnd(x);
      const plain = !state.brand?.on && ["editorial", ...EDITS.map((e) => e.look)].includes(P.style.id); // an untouched look gets the one made for each edit; a chosen look stays
      versions.push({ id: style.id, name: style.name, scenes: x.scenes, style: copy(plain ? STYLES.find((s) => s.id === (style.look || STYLE_FOR[style.id] || "editorial")) : P.style) }); notes.push(...c.problems, ...list(g.value?.notes));
    }
    if (P !== mine) return; if (!versions.length) return toast("tinybiscotti's plan didn't match your clips, so nothing was changed. Try again.");
    const miss = missingDetails(state.brand), check = [...new Set([...claimNotes(r.m.lines.map((l) => [l.s, l.e, l.text])), ...notes, ...(miss.length ? ["Your end card is missing: " + miss.join(", ") + ". Add them in My brand."] : [])])];
    const say = await showStoryboards({ dlg, esc, versions, baked: P.baked, ownCaps: P.ownCaps, notes: check, wish, format: P.format }); if (!say || P !== mine) return; if (say.wish) { wish = say.wish; continue; }
    keepScript(P, r.m.lines); P.versions = versions.map(({ id, scenes, style }) => ({ id, scenes, style })); P.edit = versions[0].id; P.scenes = copy(versions[0].scenes); P.style = copy(versions[0].style); aiNotesFor = P.id; aiNotes = check; aiOpen.make = false; layer = null;
    changed(true); go(0); panel(); $(".panel").scrollTop = 0; return toast(versions.length > 1 ? `${versions.length} videos made. Tap each one to watch it.` : "Your video is made. Play it through.", "Undo", () => { if (P?.id === mine.id) { travel(true); panel(); } });
  }
}
async function makeThree() {
  const from = P, r = await withClaude("Making three posts", async (m, signal) => { const [a] = await Promise.all([claude(repurposePrompt(m), m.images, signal), lookAtPeople(m.clips.map((c) => c.media), signal)]); return { m, a }; }); if (!r) return;
  keepScript(from); const made = [], notes = list(r.a?.notes);
  for (const x of Array.isArray(r.a?.pieces) ? r.a.pieces : []) {
    if (!["reel", "story", "post"].includes(x?.format) || made.some((p) => p.format === x.format)) continue;
    const style = editStyle(x.format === "story" ? "quick-tour-v1" : trio()[0]), c = checkPlan(x, { ...r.m, style }), h = x.format !== "post" && x.hook ? tidyHook({ type: x.type, text: x.hook, line: x.hookLine }, r.m.source) : null; if (!c.scenes.length) continue;
    const p = newProject({ name: String(x.title || from.title).slice(0, 80), format: x.format, scenes: [] }, { style: copy(from.style), facts: from.facts || "", caption: String(x.caption || "").slice(0, 1500), edit: style.id, hookType: HOOK_TYPES[x.type] ? x.type : null, hookText: h?.text || "", script: copy(from.script), scenes: framePeople(await takeStills(buildScenes(c, { ...r.m, style, uid, format: x.format })), x.format) });
    steadyCaptions(p.scenes, x.format); if (h) p.scenes.unshift(hookScene(h, { ...r.m, uid })); setEnd(p); save(p.id); made.push(p);
    const stray = [...new Set([...(h?.stray || []), ...strayNumbers(p.caption, r.m.source)])]; notes.push(...c.problems.map((t) => `${FORMATS[p.format].name}. ${t}`), ...(stray.length ? [`${FORMATS[p.format].name}: check "${stray.join(", ")}". It isn't in what you said or your facts.`] : []));
  }
  if (!made.length) return toast("tinybiscotti's ideas didn't match your clips. Try again."); aiNotesFor = P.id; aiNotes = notes; save(from.id); panel();
  showMade(made, notes);
}
function showMade(made, notes, series) {
  dlg.innerHTML = `<h2>${made.length === 1 ? "One post is ready" : `${made.length} ${series ? "parts" : "posts"} are ready`}</h2><p class="note" style="margin-top:6px">They're saved in Projects${series ? "" : ", each with a caption"}. Play each one before you post.</p><div class="ideas" style="margin-top:14px">${made.map((p) => `<button data-go="${p.id}"><b>${esc(p.title)}</b><small>${FORMATS[p.format].name}, ${Math.round(total(p))} seconds</small></button>`).join("")}</div>${notes.length ? `<h3>Check these</h3><ul class="checks">${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}<div class="row">${series ? `<button class="go" id="daily">Plan one a day from tomorrow</button>` : ""}<button id="shut">Stay here</button></div>`;
  dlg.showModal(); $("#shut").onclick = () => dlg.close(); $$("[data-go]", dlg).forEach((b) => (b.onclick = () => { dlg.close(); pid = b.dataset.go; route(); }));
  if (series) $("#daily").onclick = () => { made.forEach((p, i) => { const d = new Date(); d.setDate(d.getDate() + 1 + i); p.postAt = day(d) + "T19:00"; save(p.id); }); dlg.close(); toast(`Planned from ${nice(made[0].postAt)}`); };
}
/** One long talk becomes a series. With Claude it breaks by topic; without, by length at the ends of sentences. */
async function makeParts(smart) {
  const from = P, count = aiPick.parts; let r = null;
  if (smart) { r = await withClaude("Splitting your video", async (m, signal) => { const [a] = await Promise.all([claude(partsPrompt({ ...m, count }), m.images, signal), lookAtPeople(m.clips.map((c) => c.media), signal)]); return { m, a }; }); if (!r) return; }
  else r = { m: { lines: linesOf(P), clips: clipsOf(P), source: linesOf(P).map((l) => l.text).join(" ") + " " + (P.facts || "") }, a: { parts: splitLines(linesOf(P), count).map((l) => ({ scenes: [{ lines: l.map((x) => x.n) }] })) } };
  keepScript(from); const style = editStyle(trio()[0]), notes = list(r.a?.notes), skip = [], parts = [];
  for (const x of (Array.isArray(r.a?.parts) ? r.a.parts : []).slice(0, count)) {
    const c = checkPlan(x, { ...r.m, style, skip }), said = c.scenes.flatMap((s) => (s.run || []).map((l) => l.n)); if (!said.length) continue;
    skip.push(...said); parts.push({ x, c, h: x.hook ? tidyHook({ type: "claim", text: x.hook, line: x.hookLine }, r.m.source) : null, title: String(x.title || "").replace(/\s+/g, " ").trim().slice(0, 60) });
  }
  if (!parts.length) return toast("tinybiscotti's plan didn't match what you said. Try again, or split by length."); if (parts.length < count) notes.push(`This made ${parts.length} ${parts.length === 1 ? "part" : "parts"}, not ${count}.`);
  if (smart) { const time = (l) => l.reduce((n, y) => n + y.e - y.s, 0), cut = 1 - time(r.m.lines.filter((l) => skip.includes(l.n))) / time(r.m.lines); if (cut > 0.25) notes.push(`About ${Math.round(cut * 100)}% of what you said was left out. Check nothing important is missing.`); }
  for (const q of parts) { q.scenes = framePeople(await takeStills(buildScenes(q.c, { ...r.m, style, uid, format: "reel" })), "reel"); dress(q.scenes, style.id); await vary(q.scenes); steadyCaptions(q.scenes, "reel"); }
  const series = uid(), made = parts.map(({ x, c, h, title, scenes }, i) => {
    const p = newProject({ name: `${from.title}, part ${i + 1}${title ? ": " + title : ""}`.slice(0, 100), format: "reel", scenes: [] }, { style: copy(from.style), facts: from.facts || "", caption: String(x.caption || "").slice(0, 1500), edit: style.id, series, hookType: h ? h.type : null, hookText: h?.text || "", script: copy(from.script), scenes });
    if (h?.text) p.scenes.unshift(hookScene(h, { ...r.m, uid })); markPart(p.scenes, { n: i + 1, of: parts.length, next: parts[i + 1]?.title, uid }); setEnd(p); save(p.id);
    const stray = [...new Set([...(h?.stray || []), ...strayNumbers(`${title} ${p.caption}`, r.m.source)])]; notes.push(...c.problems.map((t) => `Part ${i + 1}. ${t}`), ...(stray.length ? [`Part ${i + 1}: check "${stray.join(", ")}". It isn't in what you said or your facts.`] : [])); return p;
  });
  aiNotesFor = P.id; aiNotes = notes; save(from.id); panel(); showMade(made, notes, true);
}
function beforePosting() {
  const miss = missingDetails(state.brand), todo = [...(P.scenes.some((s) => s.end) ? [] : ["There is no end card with your agent details."]), ...(miss.length ? [`Missing from My brand: ${miss.join(", ")}.`] : []), "Check every price, size and number.", "Check the owner agreed to this video, and that your agency allows it."];
  return `<h3>Before you post</h3><ul class="checks">${todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
}

function exportDialog() {
  stopPlay(); commit(); const name = (P.title || "studio").replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "studio", gone = P.scenes.some((s) => player.missing.has(s.id)); let result = null, ctl = null;
  dlg.innerHTML = `<h2>Save ${esc(P.title)}</h2><p class="note" style="margin-top:6px">${gone ? "Some clips aren't on this device, so they will be missing from the file. " : ""}Making a video takes as long as it plays: about ${Math.ceil(total(P))} seconds. Keep this page in front until it finishes.</p>${beforePosting()}<progress id="prog" max="1" value="0" hidden></progress><p id="exmsg" role="status" style="margin-top:10px"></p><div class="row"><button class="go" id="mk">Make video</button><button id="pic">Save this frame as a picture</button><button id="shut">Close</button></div>`;
  dlg.showModal(); const msg = $("#exmsg");
  $("#shut").onclick = () => dlg.close(); dlg.onclose = () => { ctl?.abort(); player?.seek(0); dlg.onclose = null; };
  $("#pic").onclick = () => { const f = FORMATS[P.format], c = document.createElement("canvas"), a = sceneAt(P, player.time); c.width = f.w; c.height = f.h; draw(c.getContext("2d"), P, a.scene, a.t, player.view(a.scene), { still: true, pic: (l, i) => player.el(l.id + ":" + i) }); c.toBlob(async (b) => (msg.textContent = b ? await download(name + ".png", b) : "Couldn't make the picture."), "image/png"); };
  $("#mk").onclick = async (e) => {
    if (result) return (msg.textContent = await download(`${name}.${result.ext}`, result.blob));
    e.target.disabled = $("#pic").disabled = true; $("#prog").hidden = false; ctl = new AbortController(); msg.textContent = "Making your video";
    try { result = await player.record((v) => $("#prog") && ($("#prog").value = v), ctl.signal); if (!result) return; e.target.textContent = "Save to my device"; msg.textContent = `Ready, ${(result.blob.size / 1048576).toFixed(1)} MB${result.ext === "webm" ? ". This browser makes WebM files. Use Safari or the latest Chrome for MP4." : ""}`; }
    catch (x) { msg.textContent = x.message; } finally { if (dlg.open) { e.target.disabled = $("#pic").disabled = false; } }
  };
}

// Calendar ------------------------------------------------------------
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1), calMode = "month", week = new Date(), only = "all";
const monday = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
function viewTimetable() {
  const wk = calMode === "week", start = monday(wk ? week : month), today = day(new Date()), by = {}, show = (p) => only === "all" || p.format === only;
  planned().filter(show).forEach((p) => (by[p.postAt.slice(0, 10)] ??= []).push(p));
  const chip = (p, t) => `<button class="chip ${p.format}${p.status === "posted" ? " posted" : ""}" draggable="true" data-p="${esc(p.id)}" title="${esc(p.title)}"><canvas></canvas><span>${t ? `<i>${new Date(p.postAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</i> ` : ""}${esc(p.title)}</span></button>`;
  const count = wk ? 7 : 7 * Math.ceil((((month.getDay() + 6) % 7) + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7), loose = projects().filter((p) => !p.postAt && p.status !== "posted" && show(p)), next = planned().filter((p) => p.status !== "posted").slice(0, 6), last = new Date(start); last.setDate(start.getDate() + 6);
  const title = wk ? `${start.toLocaleDateString([], { day: "numeric", month: "short" })} to ${last.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}` : month.toLocaleString([], { month: "long", year: "numeric" });
  main.innerHTML = `<section class="band"><div class="top" style="margin:0"><h1>${title}</h1><div class="row"><button id="prev" aria-label="Previous ${calMode}">Back</button><button id="now">Today</button><button id="next" aria-label="Next ${calMode}">Next</button><a class="btn" href="#planner">Plan my month</a><button class="go" id="plan">Plan a post</button></div></div>
    <div class="top" style="margin:16px 0 0"><div class="row" role="group" aria-label="Show">${[["all", "All"], ["reel", "Reels"], ["post", "Posts"], ["story", "Stories"], ["video", "Videos"]].map(([k, n]) => `<button class="tag ${k}" data-only="${k}" aria-pressed="${only === k}">${n}</button>`).join("")}</div><div class="row" role="group" aria-label="View">${[["month", "Month"], ["week", "Week"]].map(([k, n]) => `<button data-mode="${k}" aria-pressed="${calMode === k}">${n}</button>`).join("")}</div></div>
    ${loose.length ? `<h3>Not planned yet. Drag onto a day, or tap to set a time</h3><div class="tray" style="margin:0">${loose.map((p) => chip(p)).join("")}</div>` : ""}</section>
  <section class="sec plan"><div class="cal${wk ? " week" : ""}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<b>${d}</b>`).join("")}${Array.from({ length: count }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const k = day(d); return `<div class="day${!wk && d.getMonth() !== month.getMonth() ? " off" : ""}${k === today ? " now" : ""}" data-d="${k}"><button class="num" aria-label="Plan a post on ${esc(d.toDateString())}">${d.getDate()}</button>${(by[k] || []).map((p) => chip(p, true)).join("")}</div>`; }).join("")}</div>
  <div><h2>Coming up</h2>${next.length ? `<ul class="up">${next.map((p) => `<li><b>${esc(p.title)}</b><br><span class="note">${esc(nice(p.postAt))}${p.platforms?.length ? ", " + esc(p.platforms.join(", ")) : ""}</span><div class="row" style="margin-top:6px"><button data-open="${esc(p.id)}">Edit</button><button data-done="${esc(p.id)}">Mark as posted</button></div></li>`).join("")}</ul>` : `<p class="note" style="margin-top:8px">Nothing planned. Pick a day to add a post.</p>`}<div class="row" style="margin-top:14px"><a class="btn" href="#ready">Ready to post</a><a class="btn" href="#reminders">Reminders</a></div></div></section>`;
  const shift = (n) => { if (wk) week = new Date(week.getFullYear(), week.getMonth(), week.getDate() + 7 * n); else month = new Date(month.getFullYear(), month.getMonth() + n, 1); viewTimetable(); };
  $("#prev").onclick = () => shift(-1); $("#next").onclick = () => shift(1); $("#now").onclick = () => { week = new Date(); month = new Date(week.getFullYear(), week.getMonth(), 1); viewTimetable(); };
  $$("[data-only]").forEach((b) => (b.onclick = () => { only = b.dataset.only; viewTimetable(); })); $$("[data-mode]").forEach((b) => (b.onclick = () => { if (b.dataset.mode === "week" && calMode !== "week") { const n = new Date(); week = n.getMonth() === month.getMonth() && n.getFullYear() === month.getFullYear() ? n : month; } else if (b.dataset.mode === "month" && wk) month = new Date(week.getFullYear(), week.getMonth(), 1); calMode = b.dataset.mode; viewTimetable(); }));
  $("#plan").onclick = () => planDialog(null, today);
  $$("[data-open]").forEach((b) => (b.onclick = () => openBest(b.dataset.open))); $$("[data-done]").forEach((b) => (b.onclick = () => done(b.dataset.done)));
  $$("[data-p]").forEach((b) => { paintThumb($("canvas", b), state.projects[b.dataset.p], 220); b.onclick = (e) => { e.stopPropagation(); planDialog(b.dataset.p); }; b.ondragstart = (e) => e.dataTransfer.setData("text/plain", b.dataset.p); });
  $$(".day").forEach((d) => {
    d.onclick = () => planDialog(null, d.dataset.d); d.ondragover = (e) => { e.preventDefault(); d.classList.add("over"); }; d.ondragleave = () => d.classList.remove("over");
    d.ondrop = (e) => { e.preventDefault(); const p = state.projects[e.dataTransfer.getData("text/plain")]; if (!p) return; p.postAt = d.dataset.d + "T" + (p.postAt?.slice(11) || "19:00"); if (p.status === "posted") p.status = "ready"; p.updated = Date.now(); save(p.id); viewTimetable(); toast(`${p.title}: ${nice(p.postAt)}`); };
  });
}
const isSlides = (p) => ["post", "story"].includes(p.format) && p.scenes.some((s) => s.slide);
/** Slides open in the designer; everything else opens in the video editor. */
function openBest(id) { const p = state.projects[id]; if (!isSlides(p)) return open(id); editSlides(p); const h = p.format === "story" ? "story" : "carousel"; location.hash === "#" + h ? route() : (location.hash = h); }
function viewReady() {
  const list = projects().filter((p) => p.status !== "posted" && (p.status === "ready" || p.postAt)).sort((a, b) => (a.postAt || "9").localeCompare(b.postAt || "9"));
  main.innerHTML = `<section class="band"><h1>Ready to post</h1><p style="margin-top:8px;max-width:62ch">Save the file, copy the caption, post it in the app, then mark it as posted.</p></section><section class="sec">${list.length ? `<div class="set">${list.map((p) => `<article class="res" data-id="${esc(p.id)}"><button data-x="open" aria-label="Open ${esc(p.title)}"><canvas></canvas></button><div><b>${esc(p.title)}</b><p class="note">${FORMATS[p.format].name}, ${p.postAt ? esc(nice(p.postAt)) : "no date yet"}${p.platforms?.length ? ", " + esc(p.platforms.join(", ")) : ""}</p><p class="cap">${esc(p.caption || "No caption yet.")}</p><div class="row"><button data-x="copy"${p.caption ? "" : " disabled"}>Copy caption</button>${isSlides(p) ? `<button data-x="pics">Save pictures</button>` : `<button data-x="open">Open to save video</button>`}<button data-x="plan">${p.postAt ? "Change time" : "Set a time"}</button><button data-x="done">Mark as posted</button></div></div></article>`).join("")}</div>` : `<p class="empty">Nothing here yet. Give a post a date on the calendar, or set its status to ready.</p>`}</section>`;
  $$(".res").forEach((c) => { const p = state.projects[c.dataset.id]; paintThumb($("canvas", c), p, 220); c.onclick = (e) => { const x = e.target.closest("[data-x]")?.dataset.x; if (x === "open") openBest(p.id); if (x === "copy") copyText(p.caption, "Caption"); if (x === "pics") savePictures(p); if (x === "plan") planDialog(p.id); if (x === "done") done(p.id); }; });
}
const copyText = (t, what) => navigator.clipboard.writeText(t || "").then(() => toast(`${what} copied`), () => toast(`Couldn't copy. Select the ${what.toLowerCase()} and copy it instead.`));
/** One slide as a picture, or all of them in a zip. */
async function savePictures(p, only) {
  const f = FORMATS[p.format], base = (p.title || "slides").replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "slides", files = [], scenes = p.scenes.map((s, i) => [s, i]).filter(([, i]) => only === undefined || i === only); await loadFonts(p); let missing = 0;
  for (const [s, i] of scenes) { const v = s.cover || s, m = v.media ? await loadMedia(v.media, v.start || 0.05) : null; if (v.media && !m) missing++; const c = document.createElement("canvas"); c.width = f.w; c.height = f.h; const pics = await layerPics(s); draw(c.getContext("2d"), p, s, Math.min(1.2, s.dur / 2), m, { still: true, pic: (l, k) => pics.get(l.id + ":" + k) }); const b = await new Promise((r) => c.toBlob(r, "image/png")); if (!b) return toast("Couldn't make the picture."); files.push([`${base} ${i + 1}.png`, b]); }
  const said = files.length === 1 ? await download(files[0][0], files[0][1]) : await download(base + ".zip", zip(await Promise.all(files.map(async ([n, b]) => [n, new Uint8Array(await b.arrayBuffer())])))); toast(missing ? `${said}. ${missing} ${missing === 1 ? "photo isn't" : "photos aren't"} on this device, so ${missing === 1 ? "it is" : "they are"} missing.` : said);
}
const layerPics = async (s) => new Map((await Promise.all(s.layers.flatMap((l) => (l.pics || []).map(async (m, i) => { if (!stills.has(m.id + 0)) stills.set(m.id + 0, loadMedia(m, 0.05)); return [l.id + ":" + i, await stills.get(m.id + 0)]; })))).filter((x) => x[1]));
/** Asks for photos or clips and adds them without making scenes. */
function pickPhotos(then) {
  const input = document.createElement("input"); input.type = "file"; input.accept = "image/*"; input.multiple = true; input.id = "photofiles"; input.hidden = true; $("#photofiles")?.remove(); document.body.append(input);
  input.onchange = async () => { const files = [...input.files].filter((f) => f.type.startsWith("image/")); input.remove(); const ms = []; for (const f of files) { const m = await addFile(f); if (await loadMedia(m)) { ms.push(m); upload(m, f).then((reason) => { if (reason) toast(`${f.name}: ${reason}`); shareAsset(m); }); } else toast(`This browser can't open ${f.name}. Try a JPG or PNG.`); } if (ms.length) then(ms); };
  input.click();
}
function shareAsset(m) { if (m.asset) for (const p of projects()) { let hit = false; for (const x of mediaIn(p)) if (x.id === m.id) { if (!x.asset) x.asset = m.asset; hit = true; } if (hit) save(p.id); } }
function done(id) { const p = state.projects[id], was = p.status; p.updated = Date.now(); p.status = "posted"; save(id); refresh(); due(); toast("Marked as posted", "Undo", () => { p.status = was; save(id); refresh(); }); }
function planDialog(id, date) {
  if (!id && date === day(new Date()) && new Date().getHours() >= 19) date = day(new Date(Date.now() + 864e5));
  const p = id ? copy(state.projects[id]) : { title: "", format: "reel", status: "idea", remind: 30, platforms: [], caption: "", postAt: date + "T19:00" };
  const planning = id && !p.postAt; if (planning) p.postAt = day(new Date(Date.now() + (new Date().getHours() >= 19 ? 864e5 : 0))) + "T19:00";
  dlg.innerHTML = `<h2>${id ? "Plan this post" : "Plan a post"}</h2><label>Name<input id="f-title" data-k="project.title" value="${esc(p.title)}" placeholder="What is it about?"></label>${id ? "" : pickOne("project.format", "Type", Object.entries(FORMATS).map(([k, f]) => [k, f.name]), p.format)}${planFields(p)}<div class="row"><button class="go" id="ok">Save</button>${id ? "" : `<button id="okgo">Save and design it</button>`}${id ? `<button id="edit">Open in editor</button>${p.postAt && !planning ? `<button id="unplan">Take off timetable</button>` : ""}` : ""}<button id="shut">Cancel</button></div>`;
  wire(dlg, { project: p }, () => {}); dlg.showModal(); dlg.onclose = null;
  const keep = () => { p.title = p.title.trim() || "Untitled " + FORMATS[p.format].name.toLowerCase(); p.updated = Date.now(); if (id) state.projects[id] = p; else return newProject(null, { ...p }); save(id); return p; };
  $("#ok").onclick = () => { keep(); dlg.close(); refresh(); due(); }; $("#shut").onclick = () => dlg.close();
  if ($("#okgo")) $("#okgo").onclick = () => { const q = keep(); if (["post", "story"].includes(q.format)) { q.scenes = starter("house", q.format === "story" ? 4 : 5).map((v) => layoutSlide(v, { uid, format: q.format })); save(q.id); } dlg.close(); openBest(q.id); };
  if (id) { $("#edit").onclick = () => { if (planning) p.postAt = null; keep(); dlg.close(); openBest(id); }; if ($("#unplan")) $("#unplan").onclick = () => { p.postAt = null; keep(); dlg.close(); refresh(); }; }
}
function ics() {
  const t = (s) => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => "\\" + c), f = (d) => day(d).replace(/-/g, "") + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
  // Calendar files allow 75 bytes a line, so longer lines are folded.
  const fold = (l) => { const e = new TextEncoder(); let out = "", n = 0; for (const c of l) { const b = e.encode(c).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += c; n += b; } return out; };
  const now = new Date(), stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Studio//Posting plan//EN", ...planned().filter((p) => p.status !== "posted" && new Date(p.postAt) > now).flatMap((p) => { const d = new Date(p.postAt); return ["BEGIN:VEVENT", `UID:${p.id}@studio`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(p.updated / 60000)}`, `DTSTART:${f(d)}`, `DTEND:${f(new Date(+d + 9e5))}`, `SUMMARY:${t("Post: " + p.title)}`, `DESCRIPTION:${t([p.platforms?.join(", "), p.caption].filter(Boolean).join("\n"))}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("Time to post " + p.title)}`, `TRIGGER:-PT${p.remind ?? 30}M`, "END:VALARM", "END:VEVENT"]; }), ...state.reminders.filter((r) => !r.done && new Date(r.at) > now).flatMap((r) => ["BEGIN:VEVENT", `UID:${r.id}@studio`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 60000)}`, `DTSTART:${f(new Date(r.at))}`, `DTEND:${f(new Date(+new Date(r.at) + 9e5))}`, `SUMMARY:${t(r.text)}`, ...(repeatRule[r.repeat] || []), "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t(r.text)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"]), "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
const snooze = {}, repeatRule = { daily: ["RRULE:FREQ=DAILY"], weekly: ["RRULE:FREQ=WEEKLY"] };
const calendarFile = async () => toast(await download("posting-plan.ics", ics()));
function due() {
  const now = Date.now(), all = agenda(projects(), state.reminders), late = all.filter((x) => x.at <= now), x = late.find((y) => (snooze[y.id] || 0) < now), box = $("#due"), n = $("#bell"); n.textContent = late.length || ""; n.hidden = !late.length; n.setAttribute("aria-label", `${late.length} due`);
  if (!x) { box.textContent = ""; return; } const key = x.id + x.when + x.title; if (box.dataset.key === key && box.childElementCount) return; box.dataset.key = key;
  box.innerHTML = `<span>${x.kind === "note" ? "Reminder:" : x.when < now ? "Did you post this?" : "Coming up:"} ${esc(x.title)}, ${esc(nice(x.when))}</span>${x.kind === "post" ? `<button data-x="open">Open</button><button data-x="done">Mark as posted</button>` : `<button data-x="tick">Done</button>`}<button data-x="later">Remind me in an hour</button>`;
  box.onclick = (e) => { const a = e.target.dataset.x; if (a === "open") openBest(x.id); if (a === "done") done(x.id); if (a === "tick") { finish(x.r); save("reminders"); refresh(); due(); } if (a === "later") { snooze[x.id] = Date.now() + 36e5; due(); } };
}
setInterval(due, 20000);

// Brand ---------------------------------------------------------------
function viewBrand() {
  const b = copy(state.brand || { name: "", handle: "", on: false, style: STYLES[0] });
  main.innerHTML = `<section class="band"><h1>My brand</h1><p style="margin-top:8px;max-width:60ch">Set your look and your agent details once. Turn it on and every new project starts with it. Older projects stay as they are.</p></section><section class="sec brand"><div><label class="tick"><input type="checkbox" id="f-on" data-k="brand.on"${b.on ? " checked" : ""}>Use my brand on new projects</label><div class="two"><label>Name<input id="f-name" data-k="brand.name" value="${esc(b.name)}"></label><label>Handle<input id="f-handle" data-k="brand.handle" value="${esc(b.handle)}" placeholder="@yourname"></label><label>CEA registration number<input id="f-cea" data-k="brand.cea" value="${esc(b.cea || "")}" placeholder="R000000A"></label><label>Phone<input id="f-phone" data-k="brand.phone" type="tel" value="${esc(b.phone || "")}"></label><label>Agency<input id="f-agency" data-k="brand.agency" value="${esc(b.agency || "")}"></label><label>Agency licence number<input id="f-licence" data-k="brand.licence" value="${esc(b.licence || "")}" placeholder="L0000000A"></label></div><p class="note" style="margin-top:10px">These go on your end card exactly as you type them. Check them against your CEA record.</p><h3>Start from a style</h3>${styleFields(b.style)}</div><canvas id="bp"></canvas></section>`;
  const show = () => paintThumb($("#bp"), { format: "reel", style: b.style, scenes: [{ dur: 4, backdrop: "window", layers: [{ role: "small", text: b.name || "your name", x: 0.5, y: 0.27 }, { role: "key", text: "Your big idea", x: 0.5, y: 0.38 }, { role: "caption", text: "and your captions", x: 0.5, y: 0.6, accent: true }, { role: "small", text: b.handle || "@yourname", x: 0.5, y: 0.74, size: 56 }] }] }, 540);
  const keep = () => { state.brand = copy(b); save("brand"); show(); };
  $(".brand > div").insertAdjacentHTML("beforeend", `<h3>What you like in every video</h3>${b.taste?.length ? `<ul class="taste">${b.taste.map((t, i) => `<li><span>${esc(t)}</span><button data-forget="${i}" aria-label="Forget: ${esc(t)}">Forget</button></li>`).join("")}</ul>` : ""}<label>Add one<input id="f-taste" maxlength="120" placeholder="For example, keep the captions small"></label><button id="taste-add" style="margin-top:8px">Remember it</button>`);
  const add = () => { const t = newTaste($("#f-taste").value); if (!t) return $("#f-taste").focus(); keepTaste(t); viewBrand(); }; $("#taste-add").onclick = add; $("#f-taste").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }; $$("[data-forget]").forEach((x) => (x.onclick = () => { b.taste.splice(+x.dataset.forget, 1); state.brand = copy(b); save("brand"); viewBrand(); }));
  $(".brand > div").insertAdjacentHTML("afterbegin", `<div class="mystyle"><p><span class="note">Editing style</span><b>${b.edit ? editStyle(b.edit).name : "Not picked yet"}</b></p><button id="restyle">${b.edit ? "Change" : "Pick one"}</button></div>`); $("#restyle").onclick = () => pickLook();
  show(); styleThumbs(main); wire(main, { brand: b, style: b.style }, keep);
  $$("[data-style]").forEach((x) => (x.onclick = () => { b.style = copy(STYLES.find((s) => s.id === x.dataset.style)); state.brand = copy(b); save("brand"); viewBrand(); }));
}

// Moving around -------------------------------------------------------
const resultsPage = () => viewResults({ main, state, esc, paint: paintThumb, save, open: openBest });
const makerHelp = { main, $, $$, esc, opts, state, save, uid, copy, paint: paintThumb, newProject, open: (id) => open(id), plan: (p) => planDialog(p.id), savePictures, pickPhotos, withClaude, toast, copyText };
const remindPage = () => viewReminders({ main, $, $$, esc, opts, nice, state, save, uid, open: openBest, done, toast, calendarFile, refresh: () => { due(); refresh(); } });
/** Puts a content plan on the calendar as real projects, ready to film or design. */
function makePosts(posts, facts, undo) {
  const made = posts.map((x) => {
    const slides = PILLARS[x.pillar].slides, more = { postAt: x.at, status: "idea", platforms: ["Instagram"], facts, brief: { hook: x.hook, film: x.film, slides }, hookText: x.hook }; if (x.format === "reel") { const p = makeGuide({ id: PLAN_FOR[x.pillar] || "tips", line: x.hook, film: x.film }, { ...more, title: x.hook }); state.projects[p.id] = p; save(p.id); return p; }
    const list = starter(slides, x.format === "story" ? 4 : 5); list[0] = { ...list[0], head: x.hook }; return newProject({ name: x.hook, format: x.format, scenes: [] }, { ...more, ...(state.brand?.on ? {} : { style: copy(GALLERY) }), scenes: list.map((v) => layoutSlide(v, { uid, format: x.format })) });
  });
  const first = new Date(made[0].postAt), mid = new Date(made[made.length >> 1].postAt); month = new Date(mid.getFullYear(), mid.getMonth(), 1); week = first; only = "all"; location.hash = "timetable"; due();
  setTimeout(() => toast(`${made.length} ${made.length === 1 ? "post" : "posts"} added to your calendar`, "Undo", () => { const same = made.filter((p) => state.projects[p.id]?.status === "idea"); same.forEach((p) => remove(p.id)); if (same.length === made.length) undo(); refresh(); due(); }), 60);
}
const plannerPage = () => viewPlanner({ main, $, $$, esc, opts, state, withClaude, toast, make: makePosts });
const views = { planner: plannerPage, carousel: () => viewMaker("post", makerHelp), story: () => viewMaker("story", makerHelp), ready: viewReady, reminders: remindPage, results: resultsPage, projects: viewProjects, timetable: viewTimetable, brand: viewBrand, editor: viewEditor, hooks: hooksPage, guide: guidePage };
let at = null;
// Hook vault ----------------------------------------------------------
function hooksPage() { return viewHooks({ main, state, esc, opts,
  star: (id, on) => star(id, on).then((ok) => ok || toast("Couldn't save that on tinybiscotti. Try again.")),
  copyLine: (t) => navigator.clipboard.writeText(t).then(() => toast("Line copied"), () => toast("Couldn't copy. Select the line and copy it instead.")),
  useOpener: (kind, line, type) => lineToPlan(kind, { line }, type), verb: forPlan ? "Use as my first line" : "Plan a video with this",
  useHook: (h, kind) => lineToPlan(kind, { line: h.line, film: h.film }, h.type) }); }
function route() {
  let h = location.hash.slice(1); if (!views[h] || (h === "editor" && !state.projects[pid]) || (h === "guide" && !G)) h = "projects";
  if (h !== "hooks") forPlan = null; if (dlg.open) dlg.close();
  if (player) { clearTimeout(histTimer); player.stop(); player = null; } P = null; main.ondrop = main.ondragover = null; at = h;
  $$("nav a").forEach((a) => (a.hash === "#" + (h === "editor" || h === "guide" ? "projects" : h) ? (a.setAttribute("aria-current", "page"), a.parentElement.scrollTo?.({ left: a.offsetLeft - 60 })) : a.removeAttribute("aria-current")));
  views[h](); scrollTo(0, 0);
}
const refresh = () => { if (at === "projects") listProjects(); if (at === "timetable") viewTimetable(); if (at === "ready") viewReady(); if (at === "reminders") remindPage(); };
addEventListener("hashchange", route);
addEventListener("keydown", (e) => {
  if (!P || dlg.open || e.target.closest("input,textarea,select")) return;
  if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); toggle(); }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); travel(!e.shiftKey); }
  if ((e.key === "Backspace" || e.key === "Delete") && layer) act("dellayer");
});
window.claude?.hot?.snapshot(() => ({ pid, project: P && copy(P) }));
const boot = (d = {}) => {
  if (d.project && (state.projects[d.pid]?.updated || 0) < d.project.updated) { state.projects[d.pid] = d.project; save(d.pid); } if (d.pid) pid = d.pid;
  route(); due(); $("#saved").textContent = saveText();
  connect((what) => { $("#saved").textContent = saveText(); if (what === "projects" || what === "reminders") { if (!dlg.open && !document.activeElement?.closest("#find,#r-form")) refresh(); due(); if (what === "projects" && ["carousel", "story"].includes(at) && !dlg.open && !main.contains(document.activeElement)) views[at](); } if (what === "hooks" && at === "hooks" && !main.contains(document.activeElement)) hooksPage(); if (what === "brand" && at === "brand" && !main.contains(document.activeElement)) viewBrand(); });
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
