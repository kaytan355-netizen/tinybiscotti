// Splits one scene into two. Used by typed changes and by the planner.
const r2 = (n) => +n.toFixed(2);
/** Cuts a scene in two at `t` seconds in. Words, zooms and b-roll carry on where they were. */
export function cutScene(s, t, uid) {
  const a = { ...s, dur: r2(t) }, b = { ...JSON.parse(JSON.stringify(s)), id: uid(), dur: r2(s.dur - t), enter: "cut" }; delete b.hook; if (s.media?.kind === "video") b.start = r2((s.start || 0) + t); if (b.cover?.media.kind === "video") b.cover.start = r2((s.cover.start || 0) + t);
  a.layers = s.layers.filter((l) => (l.delay || 0) < t).map((l) => { const n = { ...l }; if (n.until >= t) delete n.until; return n; });
  b.layers = b.layers.filter((l) => !l.until || l.until > t).map((l) => { const d = l.delay || 0; if (d >= t) l.delay = r2(d - t); else { delete l.delay; if (l.anim !== "words") l.anim = "none"; } if (l.until) l.until = r2(l.until - t); l.id = uid(); return l; });
  if (s.zooms) { a.zooms = s.zooms.filter((z) => z.at < t).map((z) => ({ ...z, dur: r2(Math.min(z.dur, t - z.at)) })); b.zooms = s.zooms.filter((z) => z.at + z.dur > t).map((z) => ({ ...z, at: r2(Math.max(0, z.at - t)), dur: r2(z.at + z.dur - Math.max(t, z.at)) })); }
  return [a, b];
}
