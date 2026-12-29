// The storyboard: every version laid out shot by shot, so someone can see and change the plan before any video is made.
import { thumb, loadFonts } from "./engine.js"; import { frame } from "./assist.js"; import { loadMedia } from "./player.js"; import { PROPS } from "./props.js"; import { effect } from "./effects.js";
export const TRIO = { talk: ["grand-v1", "show-v1", "presenter-v1"], quiet: ["clean-explainer-v1", "quick-tour-v1", "storyteller-v1"] };
const picture = async (blob) => { const i = new Image(), u = URL.createObjectURL(blob); i.src = u; try { await i.decode(); return i; } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } };
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make().catch(() => null)); return kept.get(key); };
/** A picture of what a scene looks like part-way through. */
export async function scenePicture(canvas, p, scene, width = 132) {
  const v = scene.cover || scene, m = v.media, busy = scene.layers.filter((l) => PROPS[l.role] || effect(l.role)).sort((a, b) => (a.delay || 0) - (b.delay || 0))[0], t = busy ? Math.min(scene.dur - 0.05, (busy.delay || 0) + 1) : Math.min(1.2, scene.dur / 2), at = +((v.start || 0) + t).toFixed(1);
  const still = m && (await once(m.id + "@" + (m.kind === "video" ? at : 0), async () => { const b = await frame(m, at, 480); return b && picture(b); })), pics = new Map();
  for (const l of scene.layers) for (const [i, x] of (l.pics || []).entries()) pics.set(l.id + ":" + i, await once(x.id, () => loadMedia(x)));
  const one = { ...p, scenes: [scene] }; await loadFonts(one); thumb(canvas, p, scene, still, width, (l, i) => pics.get(l.id + ":" + i), t);
}
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, brief = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "..." : t);
/** What happens in a scene, in words. */
export function describe(s) {
  const cap = s.layers.find((l) => l.anim === "words"), words = s.end ? "Your end card" : (cap ? (cap.cues || []).filter((c) => c[1] > (s.start || 0) && c[0] < (s.start || 0) + s.dur).map((c) => c[2]).join(" ") || cap.text : s.layers.map((l) => l.text).find(Boolean) || "").replace(/[*~]/g, "").replace(/\s+/g, " ").trim();
  return { words: brief(words, 64), shows: [...new Set(s.layers.map((l) => (PROPS[l.role] || effect(l.role))?.[0]).filter(Boolean))] };
}
/** Shows the storyboards. Resolves to { go: true }, { wish } to plan again, or null. */
export function showStoryboards({ dlg, esc, versions, notes = [], wish = "", format, baked, ownCaps }) {
  return new Promise((ok) => {
    let answer = null; const long = (v) => v.scenes.reduce((n, s) => n + s.dur, 0);
    dlg.innerHTML = `<i class="sb-wide" hidden></i><h2>Your storyboard</h2><p class="note" style="margin-top:6px">${versions.length === 1 ? "Here's the plan." : `${["", "", "Two", "Three"][versions.length]} ways to tell it.`} Nothing is made until you say so.</p>
      ${versions.map((v, n) => { let at = 0; return `<section class="board"><h3>${esc(v.name)} <span class="note">${Math.round(long(v))} seconds</span></h3><ol class="frames" tabindex="0" aria-label="${esc(v.name)} storyboard">${v.scenes.map((s, i) => { const d = describe(s), from = clock(at); at += s.dur; return `<li><canvas data-f="${n}:${i}" aria-hidden="true"></canvas><b>${from}</b><span>${esc(d.words)}</span>${d.shows.length ? `<small>${d.shows.map(esc).join(", ")}</small>` : ""}</li>`; }).join("")}</ol></section>`; }).join("")}
      ${notes.length ? `<details class="more"><summary>${notes.length} ${notes.length === 1 ? "thing" : "things"} to check</summary><ul class="checks">${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></details>` : ""}
      <label>Want something different?<input id="sb-wish" maxlength="300" value="${esc(wish)}" placeholder="For example, start with the view"></label><button id="sb-again" style="margin-top:8px">Redo the storyboard</button>
      <div class="row sb-bar"><button class="go" id="sb-go">${versions.length === 1 ? "Make this video" : `Make ${versions.length} videos`}</button><button id="shut">Cancel</button></div>`;
    dlg.showModal(); dlg.scrollTop = 0; dlg.onclose = () => { if (dlg.open) return; /* the progress box closing, not this */ dlg.onclose = null; ok(answer); };
    dlg.querySelector("#sb-go").onclick = () => { answer = { go: true }; dlg.close(); }; dlg.querySelector("#shut").onclick = () => dlg.close();
    const w = dlg.querySelector("#sb-wish"), again = () => { if (!w.value.trim()) return w.focus(); answer = { wish: w.value.trim() }; dlg.close(); }; dlg.querySelector("#sb-again").onclick = again; w.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); again(); } };
    (async () => { for (const c of dlg.querySelectorAll("[data-f]")) { if (!c.isConnected || !dlg.open) return; const [n, i] = c.dataset.f.split(":"); await scenePicture(c, { format, style: versions[n].style, scenes: versions[n].scenes, baked, ownCaps }, versions[n].scenes[i]).catch((e) => console.error("Storyboard:", e)); } })();
  });
}
