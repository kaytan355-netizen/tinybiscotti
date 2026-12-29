// Saving. Projects go to the site's database on Claude; a copy stays in this browser in case the connection drops.
const KEY = "studio.v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const local = read();
export const state = { projects: local.projects || {}, brand: local.brand || null, reminders: local.reminders || [], hooks: local.hooks || {}, cloud: "connecting" };
const dirty = new Set(local.dirty || []), busy = new Set();
let db = null, assets = null, downloads = null, loaded = false, timer = 0, onChange = () => {};

const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ projects: state.projects, brand: state.brand, reminders: state.reminders, hooks: state.hooks, dirty: [...dirty] })); } catch { /* storage full or blocked */ } };
const status = () => (state.cloud === "off" ? "Saved in this browser only" : state.cloud === "error" ? "Not saved to tinybiscotti yet. Kept in this browser" : dirty.size || busy.size ? "Saving" : state.cloud === "connecting" ? "Connecting" : "Saved");
export const saveText = status;

export function save(id) { dirty.add(id); keep(); onChange("status"); clearTimeout(timer); timer = setTimeout(flush, 900); }
const starring = new Set();
/** Saves or unsaves a hook. Returns false if it could not be stored on Claude. */
export async function star(id, fav) {
  state.hooks[id].fav = fav; keep(); if (!db) return true;
  if (starring.has(id)) return true; starring.add(id);
  try { let sent; do { sent = state.hooks[id].fav; await db.doc("hooks/" + id).update({ fav: sent }); } while (state.hooks[id] && state.hooks[id].fav !== sent); return true; }
  catch { return false; } finally { starring.delete(id); }
}
export function remove(id) { delete state.projects[id]; save(id); }
async function flush() {
  if (!db || !loaded) return;
  for (const id of [...dirty]) {
    if (busy.has(id)) continue;
    dirty.delete(id); busy.add(id);
    const ref = id === "brand" || id === "reminders" ? db.doc("settings/" + id) : db.doc("projects/" + id), body = id === "brand" ? state.brand : id === "reminders" ? { list: state.reminders } : state.projects[id];
    try { body ? await ref.set(JSON.parse(JSON.stringify(body))) : await ref.delete(); state.cloud = "on"; }
    catch (e) { dirty.add(id); state.cloud = "error"; if (e?.code === "unavailable" || e?.code === "resource_exhausted") { clearTimeout(timer); timer = setTimeout(flush, 6000); } }
    busy.delete(id);
  }
  keep(); onChange("status");
  if (dirty.size && state.cloud === "on") { clearTimeout(timer); timer = setTimeout(flush, 400); }
}
export async function connect(cb) {
  onChange = cb;
  const use = (n) => (window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
  use("assets").then((a) => (assets = a)); use("downloads").then((d) => { downloads = d; onChange("downloads"); });
  db = await use("db");
  if (!db) { state.cloud = "off"; return onChange("status"); }
  const slow = setTimeout(() => { if (!loaded) { state.cloud = "error"; onChange("status"); } }, 10000);
  const dead = () => { clearTimeout(slow); state.cloud = "error"; onChange("status"); };
  db.collection("projects").onSnapshot((snap) => {
    const seen = new Set();
    for (const d of snap.docs) { seen.add(d.id); if (!dirty.has(d.id) && !busy.has(d.id)) state.projects[d.id] = JSON.parse(JSON.stringify(d.data())); }
    if (!snap.metadata.fromCache) {
      for (const id of Object.keys(state.projects)) if (!seen.has(id) && !dirty.has(id) && !busy.has(id)) delete state.projects[id];
      clearTimeout(slow); loaded = true; state.cloud = "on"; flush();
    }
    keep(); onChange("projects");
  }, dead);
  db.collection("hooks").onSnapshot((snap) => { // Claude adds hooks; the page only changes "fav"
    const next = {}; for (const d of snap.docs) next[d.id] = { ...JSON.parse(JSON.stringify(d.data())), id: d.id, ...(starring.has(d.id) ? { fav: state.hooks[d.id]?.fav } : {}) };
    if (!snap.metadata.fromCache || snap.docs.length) { state.hooks = next; keep(); onChange("hooks"); }
  }, () => {});
  db.doc("settings/reminders").onSnapshot((s) => { if (s.exists && !dirty.has("reminders") && !busy.has("reminders")) { const l = JSON.parse(JSON.stringify(s.data()))?.list; state.reminders = Array.isArray(l) ? l : []; keep(); onChange("reminders"); } }, () => {});
  db.doc("settings/brand").onSnapshot((s) => { if (s.exists && !dirty.has("brand") && !busy.has("brand")) { state.brand = JSON.parse(JSON.stringify(s.data())); keep(); onChange("brand"); } }, dead);
}

// Clips. Every file is kept in this browser; ones Claude can store are uploaded too, so they open on other devices.
const idb = new Promise((ok) => { try { const r = indexedDB.open("studio-media", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const tx = async (mode, fn) => { const d = await idb; return d ? new Promise((ok) => { try { const q = fn(d.transaction("files", mode).objectStore("files")); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } }) : null; };
const urls = new Map();
export async function addFile(file) {
  const id = crypto.randomUUID();
  urls.set(id, URL.createObjectURL(file));
  tx("readwrite", (s) => s.put(file, id));
  return { id, name: file.name, kind: file.type.startsWith("image") ? "image" : file.type.startsWith("audio") ? "audio" : "video", asset: null };
}
/** Returns "" when uploaded, or the reason it stays on this device. */
export async function upload(m, file) {
  if (!assets) return "It is on this device only.";
  if (m.kind === "audio") return "Music stays on this device.";
  if (file.size > 32 * 1048576) return "It is over 32 MB, so it stays on this device.";
  try { m.asset = (await assets.upload(file)).id; return ""; }
  catch (e) { return e?.code === "unsupported_type" ? "tinybiscotti can't store this file type, so it stays on this device. An MP4 would open anywhere." : "The upload didn't work, so it stays on this device."; }
}
/** The clip itself, for reading its sound. */
export async function mediaFile(m) { const f = await tx("readonly", (s) => s.get(m.id)); if (f) return f; const u = await mediaUrl(m); return u ? fetch(u).then((r) => (r.ok ? r.blob() : null)).catch(() => null) : null; }
export async function mediaUrl(m) {
  if (urls.has(m.id)) return urls.get(m.id);
  const f = await tx("readonly", (s) => s.get(m.id));
  const u = f ? URL.createObjectURL(f) : m.asset && /^[\w-]+$/.test(m.asset) ? "/_blob/" + m.asset : null;
  if (u) urls.set(m.id, u);
  return u;
}
export const canDownload = () => !!downloads;
export async function download(filename, data) {
  if (downloads) {
    try { await downloads.save({ filename, data }); return "Saved"; }
    catch (e) { return e?.code === "declined" ? "Save cancelled" : "Couldn't save the file: " + (e?.message || "try again"); }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click();
  return "Download started";
}
