// Which files the studio takes, and what it says about a pile of them. Some phones and cameras give a video no type, so its name is checked too.
const VIDEO = /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mts)$/i, PHOTO = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;
export const isVideo = (f) => /^video\//.test(f.type) || (!f.type && VIDEO.test(f.name));
export const isClip = (f) => isVideo(f) || /^image\//.test(f.type) || (!f.type && PHOTO.test(f.name));
export const hasFiles = (e) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
const key = (f) => [f.name, f.size, f.lastModified].join("|");
/** Adds more videos to the ones already chosen, in order, never the same one twice. `left` counts the files that aren't videos. */
export function addVideos(have, more) {
  const seen = new Set(have.map(key)), list = [...have]; let left = 0;
  for (const f of more) { if (!isVideo(f)) left++; else if (!seen.has(key(f))) { seen.add(key(f)); list.push(f); } } return { list, left };
}
export const sizeOf = (n) => (n < 1e6 ? "under 1 MB" : n < 1e9 ? Math.round(n / 1e6).toLocaleString("en-US") + " MB" : (n / 1e9).toFixed(1) + " GB");
/** The videos among newly added scenes that still need captions: their own sound, not yet read. */
export const needWords = (scenes) => [...new Map(scenes.filter((s) => s.media?.kind === "video" && !s.layers.some((l) => l.cues && l.clip === s.media.id)).map((s) => [s.media.id, s])).values()];
/** New captions look like the ones already in the video. Only the looks are copied, never the words. */
export function sameLook(scenes, fresh) {
  const old = scenes.filter((s) => !fresh.includes(s)).flatMap((s) => s.layers).find((l) => l.role === "caption" && l.cues); if (!old) return {};
  return Object.fromEntries(["look", "hot", "font", "size", "color", "x", "y", "align", "by"].filter((k) => old[k] !== undefined).map((k) => [k, old[k]]));
}
