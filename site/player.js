// Plays a project in the preview, and records it to a video file.
import { draw, sceneAt, total, loadFonts, hidden } from "./engine.js";
import { mediaUrl } from "./store.js"; import { soundTime, playSound } from "./sounds.js"; import { TURNS } from "./transitions.js";
import { loadCutout, cutoutReady, cutout } from "./cutout.js";

export function loadMedia(m, start = 0) {
  return mediaUrl(m).then((url) => new Promise((ok) => {
    if (!url) return ok(null);
    const image = m.kind === "image", el = image ? new Image() : document.createElement(m.kind === "audio" ? "audio" : "video");
    const wait = setTimeout(() => ok(null), 15000), done = (v) => { clearTimeout(wait); ok(v); };
    el.onerror = () => done(null);
    if (image) el.onload = () => done(el);
    else {
      el.preload = "auto"; el.playsInline = true;
      el.onloadeddata = () => { if (m.kind === "audio" || !start) return done(el); el.onseeked = () => done(el); el.currentTime = start; };
    }
    el.src = url; if (!image) el.load();
  }));
}

export class Player {
  constructor(canvas, onTick) { this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.onTick = onTick; this.els = new Map(); this.time = 0; this.opt = {}; this.boxes = []; this.missing = new Set(); }
  setProject(p) { this.p = p; }
  async prepare() {
    const p = this.p, jobs = [], want = new Set();
    const need = (key, m, start) => {
      want.add(key); const old = this.els.get(key);
      if (old?.id === m.id) return;
      old?.el?.pause?.(); const slot = { id: m.id, el: null }; this.els.set(key, slot);
      jobs.push(loadMedia(m, start).then((el) => { slot.el = el; el ? this.missing.delete(key) : this.missing.add(key); if (this.p === p && !this.playing) this.paint(); }));
    };
    for (const s of p.scenes) { if (s.media) need(s.id, s.media, s.start || 0); if (s.cover) need(s.id + ":b", s.cover.media, s.cover.start || 0); for (const l of s.layers) (l.pics || []).forEach((m, i) => need(l.id + ":" + i, m, 0)); }
    if (!cutoutReady() && p.scenes.some((s) => s.enter === "glitch" || s.layers.some((l) => l.behind))) jobs.push(loadCutout().catch((e) => { console.error("Cut-out:", e); this.onCutFail?.(); }));
    if (p.music) need("music", p.music, 0);
    for (const [k, v] of this.els) if (!want.has(k)) { v.el?.pause?.(); this.els.delete(k); this.missing.delete(k); }
    await Promise.all([...jobs, loadFonts(p)]);
    if (this.p === p && !this.playing) this.paint();
  }
  el(key) { return this.els.get(key)?.el; }
  /** What the viewer sees: b-roll if the scene has some, otherwise its own clip. */
  view(s) { return (s.cover && this.el(s.id + ":b")) || this.el(s.id); }
  paint() {
    if (!this.p) return;
    const a = sceneAt(this.p, this.time), quiet = this.playing || this.recording, el = this.view(a.scene);
    if (quiet && this.last && this.last !== a.scene.id) { const c = (this.prev ??= document.createElement("canvas")); c.width = this.canvas.width; c.height = this.canvas.height; c.getContext("2d").drawImage(this.canvas, 0, 0); this.hasPrev = true; }
    if (!quiet) this.hasPrev = false; this.last = quiet ? a.scene.id : null;
    let person = null; if (el && ((a.scene.enter === "glitch" && quiet && a.t < 0.5) || a.scene.layers.some((l) => l.behind && !hidden(l, a.t) && a.t >= (quiet ? l.delay || 0 : 0)))) try { person = cutout(el); } catch (e) { console.error("Cut-out:", e); }
    this.boxes = draw(this.ctx, this.p, a.scene, a.t, el, { pic: (l, i) => this.el(l.id + ":" + i), person, prev: this.hasPrev ? this.prev : null, aim: this.opt.aim && !quiet, guide: this.opt.guide && !this.recording, selected: quiet ? null : this.opt.selected, still: !quiet });
    this.onTick?.(this.time, a);
  }
  seek(time) {
    this.time = Math.min(Math.max(0, time), total(this.p) - 0.01);
    const a = sceneAt(this.p, this.time), el = this.el(a.scene.id);
    this.paint();
    if (el?.play) { el.onseeked = () => { if (!this.playing) this.paint(); }; el.currentTime = (a.scene.start || 0) + a.t; }
    const b = a.scene.cover && this.el(a.scene.id + ":b");
    if (b?.play) { b.onseeked = () => { if (!this.playing) this.paint(); }; b.currentTime = (a.scene.cover.start || 0) + a.t; }
  }
  sound() {
    if (!this.audio) { this.audio = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.audio.createGain(); this.master.connect(this.audio.destination); }
    this.audio.resume();
    const hook = (key, vol) => {
      const slot = this.els.get(key); if (!slot?.el?.play) return;
      if (!slot.gain) { slot.gain = this.audio.createGain(); this.audio.createMediaElementSource(slot.el).connect(slot.gain); slot.gain.connect(this.master); }
      slot.gain.gain.value = vol;
    };
    for (const s of this.p.scenes) hook(s.id, s.volume ?? 1);
    if (this.p.music) hook("music", this.p.music.volume ?? 0.3);
  }
  /** Starts the sound of each effect as it arrives. `now` is the scene on screen; an effect sounds once each time it plays. */
  effectSounds({ scene, t }) {
    const vol = this.p.sfx ?? 0.5; if (!vol) return; const [, , secs, turn] = TURNS[scene.enter] || []; if (turn && this.hasPrev && t < 0.12 && !this.heard.has(scene.id)) { this.heard.add(scene.id); const x = playSound(this.audio, this.master, { kind: turn, secs: turn === "shutter" ? 0.15 : Math.max(0.4, secs) }, vol * 0.8, t); this.ringing.add(x); x.onended = () => this.ringing.delete(x); }
    for (const l of scene.layers) { if (hidden(l, t) || this.heard.has(l.id)) continue; const s = soundTime(l); if (!s.kind) continue; const late = t - (l.delay || 0) - s.at; if (late < 0) continue; this.heard.add(l.id); if (late < 0.12) { const x = playSound(this.audio, this.master, s, vol, late); this.ringing.add(x); x.onended = () => this.ringing.delete(x); } }
  }
  hush() { for (const x of this.ringing || []) try { x.stop(); } catch { /* already over */ } this.ringing = new Set(); this.heard = new Set(); }
  /** Lets someone hear a sound on its own. */
  hear(l) { const s = soundTime(l); if (!s.kind) return; this.sound(); this.hush(); this.ringing.add(playSound(this.audio, this.master, s, this.p.sfx || 0.5)); }
  play(onEnd) {
    this.sound(); this.hush(); this.playing = true;
    if (this.time >= total(this.p) - 0.05) this.time = 0;
    let last = performance.now(), current = null, held = 0; const music = this.el("music");
    if (music) { music.loop = true; music.currentTime = this.time % (music.duration || 1); music.play().catch(() => {}); }
    const step = (now) => {
      if (!this.playing) return;
      const a = sceneAt(this.p, this.time), el = this.el(a.scene.id), over = a.scene.cover && this.el(a.scene.id + ":b");
      if (current !== a.scene.id) {
        this.el(current)?.pause?.(); this.el(current + ":b")?.pause?.(); current = a.scene.id;
        if (el?.play) { const at = (a.scene.start || 0) + a.t; if (Math.abs(el.currentTime - at) > 0.08) el.currentTime = at; el.play().catch(() => {}); }
        if (over?.play) { over.muted = true; const at = (a.scene.cover.start || 0) + a.t; if (Math.abs(over.currentTime - at) > 0.08) over.currentTime = at; over.play().catch(() => {}); }
        const next = this.p.scenes[a.i + 1], n = next && this.el(next.id);
        if (n?.play) n.currentTime = next.start || 0;
        const nb = next?.cover && this.el(next.id + ":b"); if (nb?.play) nb.currentTime = next.cover.start || 0;
      }
      // If a clip isn't ready, wait for it rather than skipping ahead. Give up after 5 seconds.
      const late = (v) => v?.play && !v.ended && (v.seeking || v.readyState < 3), stuck = (late(el) || late(over)) && held < 5000;
      if (stuck) { held += now - last; this.onHold?.(true); } else { this.onHold?.(false); this.time += (now - last) / 1000; if (!el?.seeking && !over?.seeking) held = 0; }
      last = now;
      if (this.time >= total(this.p)) { this.time = total(this.p) - 0.001; this.paint(); this.pause(); return onEnd?.(); }
      this.paint(); if (!stuck) this.effectSounds(sceneAt(this.p, this.time)); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  pause() { this.playing = false; this.hush(); for (const { el } of this.els.values()) el?.pause?.(); }
  stop() { this.pause(); for (const { el } of this.els.values()) if (el?.play) el.removeAttribute("src"); this.els.clear(); }

  /** Records in real time: a 20 second reel takes 20 seconds. */
  async record(onProgress, signal) {
    const type = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => window.MediaRecorder?.isTypeSupported(t));
    if (!type || !this.canvas.captureStream) throw new Error("This browser can't make videos. Try the latest Chrome or Safari on a computer.");
    this.pause(); await this.prepare(); this.time = 0; this.sound(); this.recording = true; this.paint();
    const out = this.audio.createMediaStreamDestination(), parts = [];
    this.master.disconnect(); this.master.connect(out);
    const stream = this.canvas.captureStream(30); out.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 });
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const tick = this.onTick; this.onTick = (t) => onProgress(t / total(this.p));
    this.onHold = (h) => { if (h && rec.state === "recording") rec.pause(); if (!h && rec.state === "paused") rec.resume(); };
    try {
      await new Promise((ok, no) => {
        rec.onstop = ok; rec.onerror = () => no(new Error("Recording stopped unexpectedly."));
        signal.onabort = () => { this.pause(); rec.state !== "inactive" ? rec.stop() : ok(); };
        rec.start(1000); this.play(() => setTimeout(() => rec.state !== "inactive" && rec.stop(), 120));
      });
    } finally { this.recording = false; this.onHold = null; this.onTick = tick; this.master.disconnect(); this.master.connect(this.audio.destination); stream.getTracks().forEach((t) => t.stop()); }
    if (signal.aborted) return null;
    return { blob: new Blob(parts, { type }), ext: type.startsWith("video/mp4") ? "mp4" : "webm" };
  }
}
