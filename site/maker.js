// The carousel designer and the story maker. One page, two shapes. Everything it makes is a normal project.
import { STYLES, FORMATS } from "./data.js";
import { STRUCTURES, GOALS, LAYOUTS, starter, layoutSlide, slideOf, checkSlides, rowsText, GALLERY, matchLook } from "./slides.js";
import { slidesPrompt } from "./prompts.js";
import { claude } from "./assist.js";
import { loadMedia } from "./player.js";
const blank = (format) => ({ topic: "", facts: "", goal: "enquire", structure: "house", count: format === "story" ? 4 : 5, style: null, photos: [], pid: null, notes: [] }), drafts = {};
const KEY = (f) => "studio.make." + f;
const load = (f) => (drafts[f] ??= (() => { try { return { ...blank(f), ...JSON.parse(localStorage.getItem(KEY(f))) }; } catch { return blank(f); } })());
const keep = (f) => { try { localStorage.setItem(KEY(f), JSON.stringify(drafts[f])); } catch { /* fine */ } };
export const editSlides = (p) => { const d = load(p.format); d.pid = p.id; d.notes = []; keep(p.format); };

export function viewMaker(format, x) { // x: helpers from app.js
  const { main, $, $$, esc, opts, state, save, uid, copy, paint, newProject, open, plan, savePictures, pickPhotos, withClaude, toast } = x, d = load(format), story = format === "story";
  const p = state.projects[d.pid]?.format === format ? state.projects[d.pid] : null, looks = [["match", "Match my photos"], ["gallery", "White gallery"], ...(state.brand ? [["brand", "My brand"]] : []), ...STYLES.map((s) => [s.id, s.name])]; d.style ??= state.brand?.on ? "brand" : "match";
  const tone = async (m) => { const el = m && (await loadMedia(m, 0.05)), c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); if (el) g.drawImage(el, 0, 0, 32, 32); return matchLook(g.getImageData(0, 0, 32, 32).data); };
  const look = async () => d.style === "gallery" ? copy(GALLERY) : d.style === "match" ? tone(p?.scenes.find((s) => s.media)?.media || d.photos[0]) : copy(d.style === "brand" && state.brand ? state.brand.style : STYLES.find((s) => s.id === d.style) || STYLES[0]), contact = () => [state.brand?.name, state.brand?.cea && "CEA Reg. No. " + state.brand.cea, state.brand?.phone, state.brand?.agency, state.brand?.licence && "Licence No. " + state.brand.licence].filter(Boolean).join("\n");
  const photosOf = (q) => { const m = new Map(d.photos.map((a) => [a.id, a])); for (const a of q?.script?.media || []) m.set(a.id, a); for (const s of q?.scenes || []) if (s.media) m.set(s.media.id, s.media); return [...m.values()]; }, photos = photosOf(p);
  const list = Object.values(state.projects).filter((q) => q.format === format && q.scenes.some((s) => s.slide)).sort((a, b) => b.updated - a.updated), noun = story ? "story" : "carousel";
  main.innerHTML = `<section class="band make"><div><h1>${story ? "Story maker" : "Carousel designer"}</h1><p style="margin-top:8px;max-width:56ch">${story ? "Add your photos and a few facts. Get a story people tap through and reply to." : "Add your photos and a few facts. Get 4 to 6 designed slides and a caption."}</p>
    <h3>Your photos</h3><div class="pics">${d.photos.map((m) => `<button data-drop="${esc(m.id)}" aria-label="Remove ${esc(m.name)}" title="Remove ${esc(m.name)}"><canvas data-pic="${esc(m.id)}"></canvas></button>`).join("")}<button id="m-add">Add photos</button></div>
    <label>What is it about? Optional if you added photos<textarea id="m-topic" placeholder="For example, a story on this house: why this one, who it suits, the size, and how to book">${esc(d.topic)}</textarea></label>
    <label>Facts Claude can use<textarea id="m-facts" placeholder="Area, type, size, rooms, price, what's special">${esc(d.facts)}</textarea></label></div>
    <div><div class="two"><label>Goal<select id="m-goal">${opts(Object.entries(GOALS).map(([k, g]) => [k, g[0]]), d.goal)}</select></label><label>Slides<select id="m-count">${opts([4, 5, 6].map((n) => [n, n + " slides"]), d.count)}</select></label><label>Order<select id="m-structure">${opts(Object.entries(STRUCTURES).map(([k, g]) => [k, g.name]), d.structure)}</select></label><label>Look<select id="m-style">${opts(looks, d.style)}</select></label></div>
    <p class="note" id="m-hint" style="margin-top:8px">${STRUCTURES[d.structure].hint}</p>
    <div class="row" style="margin-top:18px"><button class="go" id="m-write">Design it with Claude</button><button id="m-blank">Start with blanks</button></div></div></section>
  ${p ? `<section class="sec"><div class="top"><input id="m-title" aria-label="Name" value="${esc(p.title)}" style="max-width:340px;font-weight:600"><div class="row"><button class="go" id="m-save">Save all pictures</button><button id="m-plan">Add to calendar</button><button id="m-open">Animate or save as video</button></div></div>
    ${d.notes.length ? `<div class="flag"><b>Check these before you post</b><ul class="checks">${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
    <div class="slides" id="slides">${p.scenes.map((s, i) => slideCard(s, i)).join("")}${p.scenes.length < 10 ? `<button class="more" id="m-more">Add a slide</button>` : ""}</div>
    <label style="max-width:640px">Caption<textarea id="m-caption" placeholder="What goes under the post">${esc(p.caption)}</textarea></label><div class="row" style="margin-top:8px"><button id="m-copy">Copy caption</button></div></section>` : ""}
  ${list.length ? `<section class="sec"><h2>Your ${story ? "stories" : "carousels"}</h2><div class="grid" style="margin-top:16px">${list.map((q) => `<article class="card"><button data-edit-p="${esc(q.id)}" aria-label="Design ${esc(q.title)}"><canvas></canvas></button><b>${esc(q.title)}</b><small>${q.scenes.length} slides</small></article>`).join("")}</div></section>` : ""}`;
  function slideCard(s, i) {
    const v = slideOf(s), f = (k, name, tag = "input") => `<label>${name}${tag === "input" ? `<input id="s-${i}-${k}" data-f="${k}" value="${esc(v[k])}">` : `<textarea id="s-${i}-${k}" data-f="${k}">${esc(k === "rows" ? rowsText(v.rows) : v[k])}</textarea>`}</label>`;
    return `<article class="slide" data-i="${i}"><canvas></canvas><div class="row"><b>${i + 1} of ${p.scenes.length}</b><button class="bare" data-s="left"${i ? "" : " disabled"}>Earlier</button><button class="bare" data-s="right"${i < p.scenes.length - 1 ? "" : " disabled"}>Later</button><button class="bare" data-s="png">Save</button><button class="bare" data-s="del"${p.scenes.length > 1 ? "" : " disabled"}>Delete</button></div>
      ${f("head", "Big words", "textarea")}${v.layout === "list" ? f("rows", "Facts, one a line, with | before the value", "textarea") : f("body", "Small words", "textarea")}<details${s.showmore ? " open" : ""}><summary>Layout, photo and label</summary><label>Layout<select id="s-${i}-layout" data-set="layout">${opts(Object.entries(LAYOUTS), v.layout)}</select></label>${v.layout !== "text" ? `<label>Photo<select id="s-${i}-photo" data-set="photo">${opts([["", "No photo"], ...photos.map((m) => [m.id, m.name])], s.media?.id || "")}</select></label>` : ""}${f("kicker", "Small label on top")}</details></article>`;
  }
  const again = () => { keep(format); const at = $("#slides")?.scrollLeft; viewMaker(format, x); if (at && $("#slides")) $("#slides").scrollLeft = at; }, touch = () => { p.updated = Date.now(); save(p.id); };
  const build = async (slides, extra) => { // makes the project, giving photos out in order when Claude didn't choose
    let k = 0; const pics = d.photos, scenes = slides.map((v) => layoutSlide(v, { uid, format, contact: contact(), media: v.media || (pics.length && v.layout !== "text" ? pics[k++ % pics.length] : null) })); scenes[0].enter = "cut";
    const style = d.style === "match" ? await tone(scenes.find((s) => s.media)?.media) : await look(), q = newProject({ name: extra.title, format, scenes: [] }, { style, scenes, facts: d.facts, caption: extra.caption || "", platforms: ["Instagram"], script: { lines: [], media: [...pics] } }); d.pid = q.id; d.notes = extra.notes || []; again(); $("#slides")?.scrollIntoView({ block: "center" }); };
  for (const k of ["topic", "facts"]) $("#m-" + k).oninput = (e) => { d[k] = e.target.value; keep(format); };
  $("#m-goal").onchange = (e) => { d.goal = e.target.value; keep(format); }; $("#m-count").onchange = (e) => { d.count = +e.target.value; keep(format); }; $("#m-structure").onchange = (e) => { d.structure = e.target.value; $("#m-hint").textContent = STRUCTURES[d.structure].hint; keep(format); };
  $("#m-style").onchange = async (e) => { d.style = e.target.value; keep(format); if (p) { p.style = await look(); touch(); } if (location.hash === "#" + (story ? "story" : "carousel")) again(); };
  $("#m-add").onclick = () => pickPhotos((ms) => { d.photos.push(...ms); if (p) { p.script ??= { lines: [], media: [] }; p.script.media.push(...ms); touch(); } keep(format); if (location.hash === "#" + (story ? "story" : "carousel")) again(); });
  $$("[data-drop]").forEach((b) => (b.onclick = () => { d.photos = d.photos.filter((m) => m.id !== b.dataset.drop); again(); }));
  $$("[data-pic]").forEach((c) => paint(c, { format: "post", style: STYLES[0], scenes: [{ dur: 1, layers: [], media: d.photos.find((m) => m.id === c.dataset.pic) }] }, 120));
  $("#m-blank").onclick = () => build(starter(d.structure, d.count), { title: d.topic.trim().slice(0, 60) || STRUCTURES[d.structure].name, notes: ["These are starter words. Replace them with your own."] });
  $("#m-write").onclick = async () => {
    if (!d.topic.trim() && !d.facts.trim() && !d.photos.length) { toast("Add photos or say what it's about first."); return $("#m-topic").focus(); }
    const from = { facts: d.facts, scenes: [], script: { lines: [], media: d.photos } }, r = await withClaude(`Writing your ${noun}`, async (m, signal) => ({ m, a: await claude(slidesPrompt({ ...m, topic: d.topic, format, count: d.count, goal: GOALS[d.goal], structure: d.structure === "auto" ? null : starter(d.structure, d.count) }), m.images, signal) }), from); if (!r) return;
    const c = checkSlides(r.a, { clips: r.m.clips, source: `${d.topic} ${d.facts}`, count: d.count, format }); if (!c.slides.length) return toast("Claude's answer had no usable slides. Try again with a few more facts.");
    build(c.slides, { title: String(r.a.title || d.topic || STRUCTURES[d.structure].name).trim().slice(0, 60), caption: String(r.a.caption || "").slice(0, 1500), notes: [...c.problems, ...(Array.isArray(r.a.notes) ? r.a.notes : []).filter((n) => typeof n === "string").map((n) => n.slice(0, 240))] });
  };
  $$("[data-edit-p]").forEach((b) => { const q = state.projects[b.dataset.editP]; paint($("canvas", b), q, 300); b.onclick = () => { d.pid = q.id; d.notes = []; again(); scrollTo(0, 0); $("#slides")?.scrollIntoView({ block: "center" }); }; });
  if (!p) return;
  const draw = (i) => paint($(`.slide[data-i="${i}"] canvas`), { ...p, scenes: [p.scenes[i]] }, 540); p.scenes.forEach((_, i) => draw(i));
  const relay = (i, more = {}, media = p.scenes[i].media) => { const old = p.scenes[i], n = layoutSlide({ ...slideOf(old), ...more }, { uid, format, media, contact: contact() }); if (old.media && media && old.media.id === media.id) n.focusX = old.focusX; if (more.layout === "list" && !slideOf(old).rows.length) { n.layers = layoutSlide({ ...slideOf(old), layout: "list", rows: [["Size", ""], ["Price", ""]] }, { uid, format }).layers; } p.scenes[i] = { ...n, id: old.id, dur: old.dur, enter: old.enter, pick: old.media || old.pick }; touch(); };
  $$(".slide").forEach((c) => { const i = +c.dataset.i;
    $$("[data-f]", c).forEach((e) => (e.oninput = () => { const k = e.dataset.f, l = p.scenes[i].layers.find((y) => y.slot === k); if (l && e.value.trim()) { l.text = e.value; touch(); } else relay(i, { [k]: k === "rows" ? e.value.split("\n").filter(Boolean).map((r) => r.split("|").map((t) => t.trim())) : e.value }); draw(i); }));
    $$("[data-set]", c).forEach((e) => (e.onchange = () => { const s = p.scenes[i]; if (e.dataset.set === "layout") relay(i, { layout: e.value }, s.media || s.pick || photos[0] || null); else relay(i, {}, photos.find((m) => m.id === e.value) || null); p.scenes[i].showmore = true; again(); delete p.scenes[i].showmore; }));
    c.onclick = (e) => { const a = e.target.closest("[data-s]")?.dataset.s; if (!a) return; if (a === "png") return savePictures(p, i); const s = p.scenes[i];
      if (a === "del") { p.scenes.splice(i, 1); toast("Slide deleted", "Undo", () => { p.scenes.splice(i, 0, s); touch(); if ($("#slides")) again(); }); } else { p.scenes.splice(i, 1); p.scenes.splice(i + (a === "left" ? -1 : 1), 0, s); } touch(); again(); };
  });
  if ($("#m-more")) $("#m-more").onclick = () => { p.scenes.splice(Math.max(1, p.scenes.length - 1), 0, layoutSlide({ layout: "photo", kicker: "", head: "One more thing", body: "Say it in one line.", rows: [] }, { uid, format, media: photos[p.scenes.length % Math.max(1, photos.length)] || null })); touch(); again(); };
  $("#m-title").oninput = (e) => { p.title = e.target.value; touch(); }; $("#m-caption").oninput = (e) => { p.caption = e.target.value; touch(); };
  $("#m-copy").onclick = () => x.copyText(p.caption, "Caption"); $("#m-save").onclick = () => savePictures(p); $("#m-plan").onclick = () => plan(p); $("#m-open").onclick = () => open(p.id);
}
