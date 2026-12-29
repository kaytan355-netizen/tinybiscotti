import { FORMATS, PLATFORMS, FONTS, STYLES, TEMPLATES, ROLE_SIZE } from "./data.js";
import { draw, thumb, total, sceneAt, loadFonts, timed } from "./engine.js";
import { Player, loadMedia } from "./player.js";
import { state, save, remove, connect, saveText, addFile, upload, download, mediaFile, star } from "./store.js";
import { transcribe, stopListening, retime, LANGUAGES } from "./speech.js";
import { viewHooks, HOOK_TYPES } from "./hooks.js";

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
function newProject(tpl, more = {}) {
  const t = tpl || { name: "New project", format: "reel", scenes: [{ dur: 5, backdrop: "window", layers: [] }] };
  const p = { id: uid(), title: t.name, format: t.format, status: "editing", style: copy(state.brand?.on ? state.brand.style : STYLES.find((s) => s.id === (t.style || "editorial"))), remind: 30, platforms: [], caption: "", updated: Date.now(),
    scenes: t.scenes.map((s) => ({ ...copy(s), id: uid(), layers: s.layers.map((l) => ({ ...copy(l), id: uid() })) })), ...more };
  state.projects[p.id] = p; save(p.id); return p;
}
const stills = new Map();
async function paintThumb(c, p, width) {
  const s = p.scenes[0]; thumb(c, p, s, null, width); await loadFonts({ ...p, scenes: [s] });
  let m = null;
  if (s.media) { const k = s.media.id + (s.start || 0); if (!stills.has(k)) stills.set(k, loadMedia(s.media, s.start || 0.05)); m = await stills.get(k); }
  thumb(c, p, s, m, width);
}
let shelf = "all", find = "";
function viewProjects() {
  main.innerHTML = `<section class="band"><div class="top"><div><h1>What are we making today?</h1><button class="go" id="rawvid" style="margin-top:14px">Upload raw videos and caption them</button></div><div class="row" role="group" aria-label="Type">${[["all", "All"], ...Object.entries(FORMATS).map(([k, f]) => [k, f.name])].map(([k, n]) => `<button data-shelf="${k}" aria-pressed="${shelf === k}">${n}</button>`).join("")}</div></div><div class="shelf" id="shelf"></div></section>
  <section class="sec"><div class="top"><h2>Your projects</h2><input class="search" id="find" type="search" placeholder="Search projects" aria-label="Search projects" value="${esc(find)}"></div><div id="list"></div></section>`;
  $("#shelf").innerHTML = TEMPLATES.filter((t) => shelf === "all" || t.format === shelf).map((t) => `<button data-tpl="${t.id}"><canvas></canvas><span>${esc(t.name)}<small>${FORMATS[t.format].name}, ${t.scenes.length} ${t.scenes.length > 1 ? "scenes" : "scene"}</small></span></button>`).join("") + `<button data-tpl=""><canvas></canvas><span>Start blank<small>Add your own clips</small></span></button>`;
  $$("[data-tpl]").forEach((b) => {
    const t = TEMPLATES.find((x) => x.id === b.dataset.tpl) || { format: shelf === "all" ? "reel" : shelf, scenes: [{ dur: 3, backdrop: "window", layers: [{ id: "a", role: "key", text: "+", x: 0.5, y: 0.45 }] }] };
    paintThumb($("canvas", b), { format: t.format, scenes: t.scenes, style: state.brand?.on ? state.brand.style : STYLES.find((s) => s.id === (t.style || "clean")) }, 360);
    b.onclick = () => { const f = shelf === "all" ? "reel" : shelf, p = newProject(b.dataset.tpl ? t : null, b.dataset.tpl ? {} : { format: f, title: "New " + FORMATS[f].name.toLowerCase() }); open(p.id); };
  });
  $$("[data-shelf]").forEach((b) => (b.onclick = () => { shelf = b.dataset.shelf; viewProjects(); }));
  $("#rawvid").onclick = rawDialog;
  $("#find").oninput = (e) => { find = e.target.value; listProjects(); };
  listProjects();
}
function listProjects() {
  const q = find.toLowerCase(), list = projects().filter((p) => (p.title + p.caption).toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated);
  $("#list").innerHTML = list.length ? `<div class="grid">${list.map((p) => `<article class="card" data-id="${esc(p.id)}"><button data-do="open" aria-label="Open ${esc(p.title)}"><canvas></canvas></button><b>${esc(p.title)}</b><small>${FORMATS[p.format].name}, ${p.postAt && p.status !== "posted" ? esc(nice(p.postAt)) : STATUS[p.status].toLowerCase()}</small><div class="row"><button class="bare" data-do="copy">Duplicate</button><button class="bare" data-do="del">Delete</button></div></article>`).join("")}</div>` : `<p class="empty">${q ? "No projects match that search." : "Nothing here yet. Pick a template above and it opens ready to edit."}</p>`;
  $$(".card").forEach((c) => {
    const p = state.projects[c.dataset.id]; paintThumb($("canvas", c), p, 300);
    c.onclick = (e) => {
      const a = e.target.closest("[data-do]")?.dataset.do;
      if (a === "open") open(p.id);
      if (a === "copy") { const n = { ...copy(p), id: uid(), title: p.title + " copy", postAt: null, status: "editing", updated: Date.now() }; state.projects[n.id] = n; save(n.id); listProjects(); }
      if (a === "del") { remove(p.id); listProjects(); toast(`Deleted ${p.title}`, "Undo", () => { state.projects[p.id] = p; save(p.id); if ($("#list")) listProjects(); }); }
    };
  });
}
function open(id) { pid = id; if (location.hash === "#editor") route(); else location.hash = "editor"; }

// Editor --------------------------------------------------------------
let pid = null, P = null, player = null, sel = 0, layer = null, tab = "scene", history = [], future = [], histTimer = 0;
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
function viewEditor() {
  P = state.projects[pid]; if (!P) return (location.hash = "projects");
  sel = 0; layer = null; history = [snapState()]; future = [];
  main.innerHTML = `<div class="ed"><div class="bar"><input id="title" aria-label="Project name" value="${esc(P.title)}"><select id="fmt" aria-label="Type" style="width:auto">${opts(Object.entries(FORMATS).map(([k, f]) => [k, f.name]), P.format)}</select><button class="bare" id="undo">Undo</button><button class="bare" id="redo">Redo</button><button class="go" id="export">Save video</button></div>
  <div class="stage"><div class="frame"><canvas id="cv"></canvas><p id="miss" hidden></p></div><div class="ctl"><button id="play">Play</button><input type="range" id="seek" min="0" step="0.01" aria-label="Position"><span id="clock"></span><button class="bare" id="guide" aria-pressed="false">Safe area</button></div></div>
  <div class="strip" id="strip"></div><aside class="panel"><div class="tabs" role="tablist">${[["scene", "Clip"], ["text", "Words"], ["style", "Style"], ["plan", "Plan"]].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join("")}</div><div class="tabbody" id="tab"></div></aside></div>`;
  const cv = $("#cv"); cv.width = FORMATS[P.format].w; cv.height = FORMATS[P.format].h;
  player = new Player(cv, (t, a) => {
    const s = $("#seek"); if (!s) return; s.max = total(P); s.value = t; $("#clock").textContent = `${t.toFixed(1)} / ${total(P).toFixed(1)}s`;
    if (player?.playing && a.i !== sel) { sel = a.i; layer = null; marks(); if (tab !== "style" && tab !== "plan") panel(); }
    const gone = player?.missing.has(a.scene.id); $("#miss").hidden = !gone; if (gone) $("#miss").textContent = `${a.scene.media?.name || "This clip"} isn't on this device. Add it again here.`;
  });
  player.setProject(P); player.prepare(); player.seek(0); strip(); panel(); undoButtons();
  $("#title").oninput = (e) => { P.title = e.target.value; changed(); };
  $("#fmt").onchange = (e) => { P.format = e.target.value; cv.width = FORMATS[P.format].w; cv.height = FORMATS[P.format].h; changed(true); player.paint(); };
  $("#undo").onclick = () => travel(true); $("#redo").onclick = () => travel(false); $("#export").onclick = exportDialog;
  $("#play").onclick = toggle; $("#seek").oninput = (e) => { const to = +e.target.value; stopPlay(); player.seek(to); const a = sceneAt(P, player.time); if (a.i !== sel) { sel = a.i; layer = null; marks(); panel(); } };
  $("#guide").onclick = (e) => { player.opt.guide = !player.opt.guide; e.target.setAttribute("aria-pressed", player.opt.guide); player.paint(); };
  $$("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; panel(); }));
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  let drag = null;
  cv.onpointerdown = (e) => {
    stopPlay(); const [x, y] = at(e), hit = [...player.boxes].reverse().find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
    layer = hit?.id || null; player.opt.selected = layer;
    if (hit) { const l = cur(); drag = { x, y, lx: l.x, ly: l.y, l }; cv.setPointerCapture(e.pointerId); tab = "text"; }
    panel(); player.paint();
  };
  cv.onpointermove = (e) => { if (!drag) return; const [x, y] = at(e); if (!drag.moved) { if (Math.hypot(x - drag.x, y - drag.y) < 8) return; if (drag.l.stack) for (const b of player.boxes) { const o = scene().layers.find((k) => k.id === b.id); if (o?.stack) { o.y = b.mid; delete o.stack; } } drag.ly = drag.l.y; drag.moved = true; } let nx = drag.lx + (x - drag.x) / cv.width; if (Math.abs(nx - 0.5) < 0.02) nx = 0.5; drag.l.x = Math.min(0.98, Math.max(0.02, nx)); drag.l.y = Math.min(0.97, Math.max(0.03, drag.ly + (y - drag.y) / cv.height)); player.paint(); };
  cv.onpointerup = cv.onpointercancel = () => { if (drag?.moved) changed(); drag = null; };
  main.ondragover = (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); };
  main.ondrop = (e) => { if (e.dataTransfer?.files.length && P) { e.preventDefault(); takeFiles([...e.dataTransfer.files]); } };
}
function toggle() { if (player.playing) stopPlay(); else { player.opt.selected = null; $("#play").textContent = "Pause"; player.play(() => ($("#play").textContent = "Play")); } }
function stopPlay() { player.pause(); if ($("#play")) $("#play").textContent = "Play"; player.paint(); }
function marks() { $$(".sc").forEach((b, i) => b.setAttribute("aria-pressed", i === sel)); $(`.sc[aria-pressed=true]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); }
function strip() {
  $("#strip").innerHTML = P.scenes.map((s, i) => `<button class="sc" data-i="${i}" aria-label="Scene ${i + 1}" aria-pressed="${i === sel}"><canvas></canvas><span>${s.dur.toFixed(1)}s</span></button>`).join("") + `<button id="addclips">Add clips</button><button id="addscene">Add blank scene</button>`;
  const paint = () => P && $$(".sc").forEach((b, i) => P.scenes[i] && thumb($("canvas", b), P, P.scenes[i], player.el(P.scenes[i].id), 120));
  paint(); setTimeout(paint, 700); setTimeout(paint, 2500);
  $$(".sc").forEach((b) => (b.onclick = () => go(+b.dataset.i)));
  $("#addclips").onclick = () => pick(null); $("#addscene").onclick = () => { P.scenes.splice(sel + 1, 0, { id: uid(), dur: 4, backdrop: "plain", layers: [] }); sel++; changed(true); go(sel); };
}
let soon; strip.soon = () => { clearTimeout(soon); soon = setTimeout(() => { const b = $$(".sc")[sel]; if (b && P) { thumb($("canvas", b), P, scene(), player.el(scene().id), 120); $("span", b).textContent = scene().dur.toFixed(1) + "s"; } }, 250); };
function go(i) { stopPlay(); sel = i; layer = null; player.opt.selected = null; player.seek(P.scenes.slice(0, i).reduce((n, s) => n + s.dur, 0) + 0.001); marks(); panel(); }

let target = null;
function pick(into) { target = into; $("#files").value = ""; $("#files").click(); }
$("#files").onchange = (e) => takeFiles([...e.target.files]);
$("#musicfile").onchange = async (e) => { const f = e.target.files[0]; if (f && P) { P.music = { ...(await addFile(f)), volume: 0.3 }; changed(true); panel(); } };
async function takeFiles(files) {
  files = files.filter((f) => /^(video|image)\//.test(f.type)); if (!files.length) return toast("Choose a video or a photo.");
  const proj = P, notes = new Set(); let first = null;
  for (const f of files) {
    const m = await addFile(f), el = await loadMedia(m);
    if (!el) { toast(`This browser can't open ${f.name}. Try an MP4 or JPG.`); continue; }
    const dur = m.kind === "video" ? Math.floor(el.duration * 10) / 10 || 5 : 4;
    if (m.kind === "video") m.length = +el.duration.toFixed(2);
    let s = first === null && (target || (!scene().media ? scene() : null));
    if (!s) { s = { id: uid(), layers: [], backdrop: "plain" }; proj.scenes.splice(++sel, 0, s); }
    Object.assign(s, { media: m, start: 0, dur, dim: s.dim ?? (s.layers.length ? 0.2 : 0) }); first ??= proj.scenes.indexOf(s);
    upload(m, f).then((why) => { save(proj.id); if (why && !notes.has(why)) { notes.add(why); toast(`${f.name}: ${why}`); } });
  }
  target = null; if (P === proj && first !== null) { changed(true); go(first); }
  return first !== null;
}

// Speech to captions ---------------------------------------------------
const speechLang = () => { try { return localStorage.getItem("studio.lang") || "english"; } catch { return "english"; } };
const langPick = () => `<label>Language spoken<select id="f-lang">${opts(LANGUAGES, speechLang())}</select></label>`;
const keepLang = () => { const v = $("#f-lang").value; try { localStorage.setItem("studio.lang", v); } catch { /* fine */ } return v; };
const SAMPLE = new Set(["type what you say\none line at a time", ...TEMPLATES.flatMap((t) => t.scenes.flatMap((s) => s.layers.map((l) => l.text)))]);
const spokenText = (l) => l.cues.map((c) => c[2]).join(" ");

function rawDialog() {
  dlg.innerHTML = `<h2>Upload raw videos</h2><p class="note" style="margin-top:6px">Each video becomes a scene, and what you say becomes captions timed to your voice.</p>${pickOne("project.format", "Make a", Object.entries(FORMATS).filter(([k]) => k !== "post").map(([k, f]) => [k, f.name]), "reel")}${langPick()}<div class="row"><button class="go" id="ok">Choose videos</button><button id="shut">Cancel</button></div>`;
  dlg.showModal(); dlg.onclose = null; $("#shut").onclick = () => dlg.close();
  $("#ok").onclick = () => {
    const format = $("#f-project-format").value, lang = keepLang(), input = document.createElement("input");
    input.type = "file"; input.accept = "video/*"; input.multiple = true; input.id = "rawfiles"; input.hidden = true; $("#rawfiles")?.remove(); document.body.append(input);
    input.onchange = async () => {
      const files = [...input.files]; input.remove(); if (!files.length) return; dlg.close();
      const p = newProject(null, { format, title: files[0].name.replace(/\.[^.]+$/, "") }); p.scenes[0].layers = [];
      open(p.id); await new Promise((r) => { const wait = () => (P?.id === p.id && $("#cv") ? r() : setTimeout(wait, 30)); wait(); });
      if (await takeFiles(files)) captionClips(p.scenes, lang);
    }; input.click();
  };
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
async function captionClips(scenes, lang) {
  const proj = P, clips = [...new Map(scenes.filter((s) => s.media?.kind === "video").map((s) => [s.media.id, s.media])).values()], ctl = new AbortController(), problems = []; let lines = 0;
  if (!clips.length) return;
  dlg.innerHTML = `<h2>Writing your captions</h2><p class="note" id="spname" style="margin-top:6px;overflow-wrap:anywhere"></p><progress id="spbar" max="1" value="0"></progress><p id="spmsg" role="status" style="margin-top:10px">Starting</p><div class="row"><button id="shut">Stop</button></div>`;
  await new Promise((r) => setTimeout(r)); dlg.showModal(); $("#shut").onclick = () => dlg.close(); dlg.onclose = () => { ctl.abort(); dlg.onclose = null; };
  for (const [i, m] of clips.entries()) {
    if (ctl.signal.aborted) break; $("#spname").textContent = clips.length > 1 ? `${i + 1} of ${clips.length}: ${m.name}` : m.name;
    try {
      const file = await mediaFile(m); if (!file) throw new Error("It isn't on this device. Add it again first.");
      const cues = await transcribe(file, lang, (what, v) => { if (!dlg.open) return; $("#spbar").value = v; $("#spmsg").textContent = { sound: "Reading the sound", load: "Getting the speech tool ready. This is slowest the first time", listen: "Listening" }[what]; }, ctl.signal);
      if (!cues) break; if (!cues.length) { problems.push(`No speech found in ${m.name}.`); continue; }
      lines += cues.length;
      for (const s of proj.scenes.filter((x) => x.media?.id === m.id && scenes.includes(x))) {
        let l = s.layers.find((x) => x.cues) || s.layers.find((x) => x.role === "caption" && SAMPLE.has(x.text));
        if (!l) s.layers.push((l = { id: uid(), role: "caption", x: 0.5, y: proj.format === "video" ? 0.84 : 0.62, align: "center" }));
        Object.assign(l, { anim: "words", cues: copy(cues), clip: m.id, text: cues.map((c) => c[2]).join("\n") }); if (s === scene()) layer = l.id;
      }
    } catch (e) { problems.push(`${m.name}: ${e.message}`); }
  }
  const stopped = ctl.signal.aborted; dlg.onclose = null; if (dlg.open) dlg.close(); stopListening();
  if (P !== proj) { if (lines) save(proj.id); return; }
  if (lines) { tab = "text"; changed(true); panel(); player.paint(); }
  if (problems.length) toast(problems.join(" ")); else if (!stopped) toast("Captions added. Check names and numbers before you post.");
}

const range = (k, name, v, min, max, step, unit = "") => `<label>${name}<output>${(+v).toFixed(step < 1 && max < 100 ? 1 : 0)}${unit}</output><input type="range" id="f-${k.replace(/\W/g, "-")}" data-k="${k}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const pct = (k, name, v) => `<label>${name}<output>${Math.round(v * 100)}%</output><input type="range" id="f-${k.replace(/\W/g, "-")}" data-k="${k}" data-unit="%" min="0" max="1" step="0.01" value="${v}"></label>`;
const pickOne = (k, name, list, v) => `<label>${name}<select id="f-${k.replace(/\W/g, "-")}" data-k="${k}">${opts(list, v)}</select></label>`;
const colour = (k, name, v) => `<label>${name}<br><input type="color" id="f-${k.replace(/\W/g, "-")}" data-k="${k}" value="${esc(v)}"></label>`;
const styleFields = (s) => `<div class="styles">${STYLES.map((x) => `<button data-style="${x.id}" aria-label="${x.name}" aria-pressed="${x.id === s.id}" title="${x.name}"><canvas></canvas></button>`).join("")}</div>
  ${pickOne("style.head", "Big word font", FONTS, s.head)}${pickOne("style.body", "Other words font", FONTS, s.body)}<label class="tick"><input type="checkbox" id="f-italic" data-k="style.italic"${s.italic ? " checked" : ""}>Big words in italics</label><label class="tick"><input type="checkbox" id="f-box" data-k="style.box"${s.box ? " checked" : ""}>Box behind words</label><label class="tick"><input type="checkbox" id="f-shadow" data-k="style.shadow"${s.shadow ? " checked" : ""}>Soft shadow</label>
  <div class="two">${colour("style.text", "Words", s.text)}${colour("style.accent", "Highlight", s.accent)}${colour("style.bgA", "Background top", s.bgA)}${colour("style.bgB", "Background bottom", s.bgB)}</div>`;
const planFields = (p) => `<label>When to post<input type="datetime-local" id="f-postAt" data-k="project.postAt" value="${esc(p.postAt || "")}"></label>${pickOne("project.remind", "Remind me", REMIND, p.remind ?? 30)}${pickOne("project.status", "Status", Object.entries(STATUS), p.status)}
  <h3>Where</h3><div class="two">${PLATFORMS.map((x) => `<label class="tick"><input type="checkbox" data-pf="${x}"${p.platforms?.includes(x) ? " checked" : ""}>${x}</label>`).join("")}</div><label>Caption<textarea id="f-caption" data-k="project.caption" placeholder="What goes under the post">${esc(p.caption)}</textarea></label><div class="row" style="margin-top:8px"><button data-copycap>Copy caption</button></div>`;

function panel() {
  if (!P || !$("#tab")) return; $$("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  const s = scene(), l = cur(), box = $("#tab"); player.opt.selected = player.playing ? null : layer;
  if (tab === "scene") box.innerHTML = `<div class="row" style="margin-top:8px"><button class="go" data-a="media">${s.media ? "Replace clip" : "Add a clip or photo"}</button>${s.media ? `<button data-a="nomedia">Remove</button>` : ""}</div>${s.media ? `<p class="note" style="margin-top:8px;overflow-wrap:anywhere">${esc(s.media.name)}</p>` : ""}
    ${s.media?.kind === "video" ? range("scene.start", "Start from", s.start || 0, 0, Math.max(0.1, (s.media.length || 60) - 0.5), 0.1, "s") : ""}${range("scene.dur", "Length", s.dur, 0.5, s.media?.kind === "video" ? Math.max(0.5, (s.media.length || 60) - (s.start || 0)) : 30, 0.1, "s")}
    ${s.media ? pct("scene.dim", "Darken behind words", s.dim || 0) + (s.media.kind === "video" ? pct("scene.volume", "Clip sound", s.volume ?? 1) : "") + pickOne("scene.fit", "Fit", [["fill", "Fill the frame"], ["whole", "Show it all"]], s.fit || "fill") + pct("scene.focusX", "Move left or right", s.focusX ?? 0.5) + pickOne("scene.motion", "Slow zoom", [["none", "None"], ["in", "Zoom in"], ["out", "Zoom out"]], s.motion || "none") : pickOne("scene.backdrop", "Background", [["plain", "Plain"], ["window", "Window light"], ["sun", "Sun"], ["arch", "Arches"]], s.backdrop)}
    ${pickOne("scene.enter", "How it starts", [["cut", "Straight cut"], ["fade", "Fade in"], ["zoom", "Quick zoom"]], s.enter || "cut")}
    <h3>This scene</h3><div class="row"><button data-a="left"${sel ? "" : " disabled"}>Move earlier</button><button data-a="right"${sel < P.scenes.length - 1 ? "" : " disabled"}>Move later</button><button data-a="split">Split here</button><button data-a="dup">Duplicate</button><button data-a="del"${P.scenes.length > 1 ? "" : " disabled"}>Delete</button></div>
    <h3>Music for the whole video</h3>${P.music ? `<p class="note" style="overflow-wrap:anywhere">${esc(P.music.name)}</p>${pct("music.volume", "Music volume", P.music.volume)}<button data-a="nomusic">Remove music</button>` : `<button data-a="music">Add music</button><p class="note" style="margin-top:6px">Only use music you have the rights to.</p>`}`;
  if (tab === "text") box.innerHTML = `<div class="row" style="margin-top:8px"><button data-add="key">Big word</button><button data-add="small">Small words</button><button data-add="caption">Captions</button><button class="go" data-a="speech">Captions from speech</button></div><div class="lay" style="margin-top:12px">${s.layers.map((x) => `<button data-layer="${x.id}" aria-pressed="${x.id === layer}">${esc(x.text.split("\n")[0] || "Empty")}</button>`).join("") || `<p class="note">No words on this scene yet.</p>`}</div>
    ${l ? `<label>Words<textarea id="f-text" data-k="layer.text">${esc(l.text)}</textarea></label>${l.anim === "words" && timed(s, l) ? `<p class="note">Each line shows when you say it. Press Enter to split a line. Check names and numbers.</p><div class="row" style="margin-top:8px"><button data-a="copywords">Copy all the words</button></div>` : l.anim === "words" ? `<p class="note">Each line shows on its own, spread evenly across the scene. Check it against what you say.</p>` : ""}<label>Second language, optional<input id="f-second" data-k="layer.second" value="${esc(l.second || "")}" placeholder="For example, Chinese"></label>
    ${pickOne("layer.font", "Font", [["", "Same as style"], ...FONTS], l.font || "")}${range("layer.size", "Size", l.size || ROLE_SIZE[l.role], 30, 340, 2)}<div class="two">${colour("layer.color", "Colour", l.color || (l.accent ? P.style.accent : P.style.text))}<label class="tick" style="margin-top:36px"><input type="checkbox" id="f-accent" data-k="layer.accent"${l.accent ? " checked" : ""}>Highlight</label></div>
    ${pickOne("layer.align", "Line up", [["left", "Left"], ["center", "Centre"], ["right", "Right"]], l.align)}${pickOne("layer.anim", "How it appears", [["rise", "Rise up"], ["fade", "Fade in"], ["words", "One line at a time"], ["none", "Already there"]], l.anim)}<div class="row" style="margin-top:14px"><button data-a="dellayer">Delete words</button></div>` : s.layers.length ? `<p class="note" style="margin-top:12px">Tap words on the video to edit them. Drag to move them.</p>` : ""}`;
  if (tab === "style") { box.innerHTML = `<h3>Pick a style</h3>${styleFields(P.style)}<div class="row" style="margin-top:16px"><button data-a="tobrand">Save as my brand</button>${state.brand ? `<button data-a="frombrand">Use my brand</button>` : ""}</div>`; styleThumbs(box); }
  if (tab === "plan") box.innerHTML = planFields(P);
  wire(box, { project: P, scene: s, layer: l, style: P.style, music: P.music }, (k) => {
    if (k === "scene.start") { s.dur = Math.min(s.dur, Math.max(0.5, s.media.length - s.start)); player.seek(P.scenes.slice(0, sel).reduce((n, x) => n + x.dur, 0)); }
    if (k === "layer.text" && l.cues) l.cues = retime(l.cues, l.text);
    if (k === "layer.accent") { delete l.color; } if (k === "layer.font" && !l.font) delete l.font;
    changed(false); if (k === "layer.anim" || k === "layer.accent") panel();
    if (k === "layer.text") { const b = $(`[data-layer="${layer}"]`); if (b) b.textContent = l.text.split("\n")[0] || "Empty"; }
  });
  $$("[data-style]", box).forEach((b) => (b.onclick = () => { P.style = copy(STYLES.find((x) => x.id === b.dataset.style)); changed(true); panel(); }));
  $$("[data-layer]", box).forEach((b) => (b.onclick = () => { stopPlay(); layer = b.dataset.layer; panel(); player.paint(); }));
  $$("[data-add]", box).forEach((b) => (b.onclick = () => { stopPlay(); const r = b.dataset.add, n = { id: uid(), role: r, text: { key: "Big word", small: "small words", caption: "type what you say\none line at a time" }[r], x: 0.5, y: { key: 0.35, small: 0.45, caption: 0.62 }[r], align: "center", anim: r === "caption" ? "words" : "rise" }; s.layers.push(n); layer = n.id; changed(true); panel(); player.paint(); }));
  $$("[data-a]", box).forEach((b) => (b.onclick = () => act(b.dataset.a)));
}
function act(a) {
  const s = scene(), move = (d) => { P.scenes.splice(sel, 1); sel += d; P.scenes.splice(sel, 0, s); changed(true); go(sel); };
  if (a === "speech") return speechDialog(); if (a === "copywords") return navigator.clipboard.writeText(spokenText(cur())).then(() => toast("Words copied"), () => toast("Couldn't copy. Select the words and copy them instead."));
  if (a === "media") return pick(s); if (a === "left") return move(-1); if (a === "right") return move(1);
  if (a === "nomedia") { delete s.media; s.dur = Math.min(s.dur, 30); } if (a === "music") return $("#musicfile").click(); if (a === "nomusic") delete P.music;
  const twin = () => ({ ...copy(s), id: uid(), layers: s.layers.map((l) => ({ ...copy(l), id: uid() })) });
  if (a === "dup") P.scenes.splice(++sel, 0, twin());
  if (a === "split") { const t = +sceneAt(P, player.time).t.toFixed(1); if (t < 0.3 || s.dur - t < 0.3) return toast("Move the slider to where you want the cut first."); const b = twin(); b.dur = +(s.dur - t).toFixed(1); b.start = +((s.start || 0) + t).toFixed(1); b.enter = "cut"; s.dur = t; P.scenes.splice(++sel, 0, b); }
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
    things[t][f] = v; const o = e.type === "range" && $("output", e.parentElement);
    if (o) o.textContent = e.dataset.unit === "%" ? Math.round(v * 100) + "%" : v.toFixed(e.step < 1 ? 1 : 0) + e.dataset.unit; after(e.dataset.k);
  }));
  $$("[data-pf]", box).forEach((e) => (e.onchange = () => { things.project.platforms = $$("[data-pf]:checked", box).map((x) => x.dataset.pf); after("project.platforms"); }));
  const c = $("[data-copycap]", box); if (c) c.onclick = () => navigator.clipboard.writeText(things.project.caption || "").then(() => toast("Caption copied"), () => toast("Couldn't copy. Select the caption and copy it instead."));
}
function styleThumbs(box) { $$("[data-style]", box).forEach((b) => paintThumb($("canvas", b), { format: "post", style: STYLES.find((x) => x.id === b.dataset.style), scenes: [{ dur: 3, backdrop: "window", layers: [{ role: "key", text: "Aa", x: 0.5, y: 0.3, size: 340 }, { role: "small", text: b.title, x: 0.5, y: 0.72, size: 170 }] }] }, 180)); }

function exportDialog() {
  stopPlay(); commit(); const name = (P.title || "studio").replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "studio", gone = P.scenes.some((s) => player.missing.has(s.id)); let result = null, ctl = null;
  dlg.innerHTML = `<h2>Save ${esc(P.title)}</h2><p class="note" style="margin-top:6px">${gone ? "Some clips aren't on this device, so they will be missing from the file. " : ""}Making a video takes as long as it plays: about ${Math.ceil(total(P))} seconds. Keep this page in front until it finishes.</p><progress id="prog" max="1" value="0" hidden></progress><p id="exmsg" role="status" style="margin-top:10px"></p><div class="row"><button class="go" id="mk">Make video</button><button id="pic">Save this frame as a picture</button><button id="shut">Close</button></div>`;
  dlg.showModal(); const msg = $("#exmsg");
  $("#shut").onclick = () => dlg.close(); dlg.onclose = () => { ctl?.abort(); player?.seek(0); dlg.onclose = null; };
  $("#pic").onclick = () => { const f = FORMATS[P.format], c = document.createElement("canvas"), a = sceneAt(P, player.time); c.width = f.w; c.height = f.h; draw(c.getContext("2d"), P, a.scene, a.t, player.el(a.scene.id), { still: true }); c.toBlob(async (b) => (msg.textContent = b ? await download(name + ".png", b) : "Couldn't make the picture."), "image/png"); };
  $("#mk").onclick = async (e) => {
    if (result) return (msg.textContent = await download(`${name}.${result.ext}`, result.blob));
    e.target.disabled = $("#pic").disabled = true; $("#prog").hidden = false; ctl = new AbortController(); msg.textContent = "Making your video";
    try { result = await player.record((v) => $("#prog") && ($("#prog").value = v), ctl.signal); if (!result) return; e.target.textContent = "Save to my device"; msg.textContent = `Ready, ${(result.blob.size / 1048576).toFixed(1)} MB${result.ext === "webm" ? ". This browser makes WebM files. Use Safari or the latest Chrome for MP4." : ""}`; }
    catch (x) { msg.textContent = x.message; } finally { if (dlg.open) { e.target.disabled = $("#pic").disabled = false; } }
  };
}

// Timetable -----------------------------------------------------------
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
function viewTimetable() {
  const start = new Date(month); start.setDate(1 - ((month.getDay() + 6) % 7)); const today = day(new Date()), by = {};
  planned().forEach((p) => (by[p.postAt.slice(0, 10)] ??= []).push(p));
  const chip = (p, t) => `<button class="chip ${p.format}${p.status === "posted" ? " posted" : ""}" draggable="true" data-p="${esc(p.id)}" title="${esc(p.title)}">${t ? new Date(p.postAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + " " : ""}${esc(p.title)}</button>`;
  const weeks = Math.ceil((((month.getDay() + 6) % 7) + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7), loose = projects().filter((p) => !p.postAt && p.status !== "posted"), next = planned().filter((p) => p.status !== "posted").slice(0, 8);
  main.innerHTML = `<section class="band"><div class="top" style="margin:0"><h1>${month.toLocaleString([], { month: "long", year: "numeric" })}</h1><div class="row"><button id="prev" aria-label="Previous month">Back</button><button id="now">Today</button><button id="next" aria-label="Next month">Next</button><button class="go" id="plan">Plan a post</button></div></div>${loose.length ? `<h3>Not planned yet. Drag onto a day, or tap to set a time</h3><div class="tray" style="margin:0">${loose.map((p) => chip(p)).join("")}</div>` : ""}</section>
  <section class="sec plan"><div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<b>${d}</b>`).join("")}${Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const k = day(d); return `<div class="day${d.getMonth() !== month.getMonth() ? " off" : ""}${k === today ? " now" : ""}" data-d="${k}"><button class="num" aria-label="Plan a post on ${esc(d.toDateString())}">${d.getDate()}</button>${(by[k] || []).map((p) => chip(p, true)).join("")}</div>`; }).join("")}</div>
  <div><h2>Coming up</h2>${next.length ? `<ul class="up">${next.map((p) => `<li><b>${esc(p.title)}</b><br><span class="note">${esc(nice(p.postAt))}${p.platforms?.length ? ", " + esc(p.platforms.join(", ")) : ""}</span><div class="row" style="margin-top:6px"><button data-open="${esc(p.id)}">Edit</button><button data-done="${esc(p.id)}">Mark as posted</button></div></li>`).join("")}</ul>` : `<p class="note" style="margin-top:8px">Nothing planned. Pick a day to add a post.</p>`}
  <h3>Phone and computer reminders</h3><p class="note">Adds your planned posts to your own calendar app, with an alert for each, so you are reminded even when this page is closed. Do it again after you change the plan.</p><button id="ics" style="margin-top:10px"${next.length ? "" : " disabled"}>Add to my calendar</button></div></section>`;
  const shift = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); viewTimetable(); };
  $("#prev").onclick = () => shift(-1); $("#next").onclick = () => shift(1); $("#now").onclick = () => { month = new Date(new Date().getFullYear(), new Date().getMonth(), 1); viewTimetable(); };
  $("#plan").onclick = () => planDialog(null, today); $("#ics").onclick = async () => toast(await download("posting-plan.ics", ics()));
  $$("[data-open]").forEach((b) => (b.onclick = () => open(b.dataset.open))); $$("[data-done]").forEach((b) => (b.onclick = () => done(b.dataset.done)));
  $$("[data-p]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); planDialog(b.dataset.p); }; b.ondragstart = (e) => e.dataTransfer.setData("text/plain", b.dataset.p); });
  $$(".day").forEach((d) => {
    d.onclick = () => planDialog(null, d.dataset.d); d.ondragover = (e) => { e.preventDefault(); d.classList.add("over"); }; d.ondragleave = () => d.classList.remove("over");
    d.ondrop = (e) => { e.preventDefault(); const p = state.projects[e.dataTransfer.getData("text/plain")]; if (!p) return; p.postAt = d.dataset.d + "T" + (p.postAt?.slice(11) || "19:00"); if (p.status === "posted") p.status = "ready"; save(p.id); viewTimetable(); toast(`${p.title}: ${nice(p.postAt)}`); };
  });
}
function done(id) { const p = state.projects[id], was = p.status; p.status = "posted"; save(id); refresh(); due(); toast("Marked as posted", "Undo", () => { p.status = was; save(id); refresh(); }); }
function planDialog(id, date) {
  if (!id && date === day(new Date()) && new Date().getHours() >= 19) date = day(new Date(Date.now() + 864e5));
  const p = id ? copy(state.projects[id]) : { title: "", format: "reel", status: "idea", remind: 30, platforms: [], caption: "", postAt: date + "T19:00" };
  dlg.innerHTML = `<h2>${id ? "Plan this post" : "Plan a post"}</h2><label>Name<input id="f-title" data-k="project.title" value="${esc(p.title)}" placeholder="What is it about?"></label>${id ? "" : pickOne("project.format", "Type", Object.entries(FORMATS).map(([k, f]) => [k, f.name]), p.format)}${planFields(p)}<div class="row"><button class="go" id="ok">Save</button>${id ? `<button id="edit">Open in editor</button>${p.postAt ? `<button id="unplan">Take off timetable</button>` : ""}` : ""}<button id="shut">Cancel</button></div>`;
  wire(dlg, { project: p }, () => {}); dlg.showModal(); dlg.onclose = null;
  const keep = () => { p.title = p.title.trim() || "Untitled " + FORMATS[p.format].name.toLowerCase(); p.updated = Date.now(); if (id) state.projects[id] = p; else return newProject(null, { ...p }); save(id); return p; };
  $("#ok").onclick = () => { keep(); dlg.close(); refresh(); due(); }; $("#shut").onclick = () => dlg.close();
  if (id) { $("#edit").onclick = () => { keep(); dlg.close(); open(id); }; if ($("#unplan")) $("#unplan").onclick = () => { p.postAt = null; keep(); dlg.close(); refresh(); }; }
}
function ics() {
  const t = (s) => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => "\\" + c), f = (d) => day(d).replace(/-/g, "") + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
  // Calendar files allow 75 bytes a line, so longer lines are folded.
  const fold = (l) => { const e = new TextEncoder(); let out = "", n = 0; for (const c of l) { const b = e.encode(c).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += c; n += b; } return out; };
  const now = new Date(), stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Studio//Posting plan//EN", ...planned().filter((p) => p.status !== "posted" && new Date(p.postAt) > now).flatMap((p) => { const d = new Date(p.postAt); return ["BEGIN:VEVENT", `UID:${p.id}@studio`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(p.updated / 60000)}`, `DTSTART:${f(d)}`, `DTEND:${f(new Date(+d + 9e5))}`, `SUMMARY:${t("Post: " + p.title)}`, `DESCRIPTION:${t([p.platforms?.join(", "), p.caption].filter(Boolean).join("\n"))}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("Time to post " + p.title)}`, `TRIGGER:-PT${p.remind ?? 30}M`, "END:VALARM", "END:VEVENT"]; }), "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
const snooze = {};
function due() {
  const now = Date.now(), p = planned().find((x) => x.status !== "posted" && +new Date(x.postAt) - (x.remind ?? 30) * 6e4 <= now && (snooze[x.id] || 0) < now), box = $("#due");
  if (!p) return (box.textContent = ""); const key = p.id + p.postAt + p.title; if (box.dataset.key === key && box.childElementCount) return; box.dataset.key = key;
  box.innerHTML = `<span>${new Date(p.postAt) < now ? "Did you post this?" : "Coming up:"} ${esc(p.title)}, ${esc(nice(p.postAt))}</span><button data-x="open">Open</button><button data-x="done">Mark as posted</button><button data-x="later">Remind me in an hour</button>`;
  box.onclick = (e) => { const x = e.target.dataset.x; if (x === "open") open(p.id); if (x === "done") done(p.id); if (x === "later") { snooze[p.id] = Date.now() + 36e5; due(); } };
}
setInterval(due, 20000);

// Brand ---------------------------------------------------------------
function viewBrand() {
  const b = copy(state.brand || { name: "", handle: "", on: false, style: STYLES[0] });
  main.innerHTML = `<section class="band"><h1>My brand</h1><p style="margin-top:8px;max-width:60ch">Set your look once. Turn it on and every new project starts with it. Older projects stay as they are.</p></section><section class="sec brand"><div><label class="tick"><input type="checkbox" id="f-on" data-k="brand.on"${b.on ? " checked" : ""}>Use my brand on new projects</label><div class="two"><label>Name<input id="f-name" data-k="brand.name" value="${esc(b.name)}"></label><label>Handle<input id="f-handle" data-k="brand.handle" value="${esc(b.handle)}" placeholder="@yourname"></label></div><h3>Start from a style</h3>${styleFields(b.style)}</div><canvas id="bp"></canvas></section>`;
  const show = () => paintThumb($("#bp"), { format: "reel", style: b.style, scenes: [{ dur: 4, backdrop: "window", layers: [{ role: "small", text: b.name || "your name", x: 0.5, y: 0.27 }, { role: "key", text: "Your big idea", x: 0.5, y: 0.38 }, { role: "caption", text: "and your captions", x: 0.5, y: 0.6, accent: true }, { role: "small", text: b.handle || "@yourname", x: 0.5, y: 0.74, size: 56 }] }] }, 540);
  const keep = () => { state.brand = copy(b); save("brand"); show(); };
  show(); styleThumbs(main); wire(main, { brand: b, style: b.style }, keep);
  $$("[data-style]").forEach((x) => (x.onclick = () => { b.style = copy(STYLES.find((s) => s.id === x.dataset.style)); state.brand = copy(b); save("brand"); viewBrand(); }));
}

// Moving around -------------------------------------------------------
const views = { projects: viewProjects, timetable: viewTimetable, brand: viewBrand, editor: viewEditor, hooks: hooksPage };
let at = null;
// Hook vault ----------------------------------------------------------
function hooksPage() { return viewHooks({ main, state, esc, opts,
  star: (id, on) => star(id, on).then((ok) => ok || toast("Couldn't save that on Claude. Try again.")),
  copyLine: (t) => navigator.clipboard.writeText(t).then(() => toast("Line copied"), () => toast("Couldn't copy. Select the line and copy it instead.")),
  useHook: (h) => {
    const n = h.line.length, p = newProject({ name: (HOOK_TYPES[h.type] || "Hook") + " reel", format: "reel", scenes: [
      { dur: 3, backdrop: "window", layers: [{ role: "key", text: h.line, x: 0.5, y: 0.36, align: "center", anim: "none", size: n > 60 ? 92 : n > 36 ? 112 : 140 }] },
      { dur: 8, backdrop: "plain", layers: [{ role: "caption", text: "type what you say\none line at a time", x: 0.5, y: 0.62, align: "center", anim: "words" }] },
      { dur: 3, backdrop: "plain", layers: [{ role: "key", text: "your call to action", x: 0.5, y: 0.42, align: "center", anim: "rise", size: 130 }] }] });
    tab = "text"; open(p.id); setTimeout(() => { if (P?.id === p.id) { layer = P.scenes[0].layers[0].id; panel(); player.paint(); toast("Fill in the blanks, then add your clip."); } }, 60);
  } }); }
function route() {
  let h = location.hash.slice(1); if (!views[h] || (h === "editor" && !state.projects[pid])) h = "projects";
  if (dlg.open) dlg.close();
  if (player) { clearTimeout(histTimer); player.stop(); player = null; } P = null; main.ondrop = main.ondragover = null; at = h;
  $$("nav a").forEach((a) => (a.hash === "#" + (h === "editor" ? "projects" : h) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  views[h](); scrollTo(0, 0);
}
const refresh = () => { if (at === "projects") listProjects(); if (at === "timetable") viewTimetable(); };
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
  connect((what) => { $("#saved").textContent = saveText(); if (what === "projects") { if (!dlg.open && !document.activeElement?.closest("#find")) refresh(); due(); } if (what === "hooks" && at === "hooks" && !main.contains(document.activeElement)) hooksPage(); if (what === "brand" && at === "brand" && !main.contains(document.activeElement)) viewBrand(); });
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
