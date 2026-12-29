// Little stickers that float round the presenter. Drawn by us, so there is nothing to license. They set a mood and never claim to show the home.
export const STICKERS = {
  key: ["Key", [["#f5c542", "M34 18a18 18 0 1 0 6 35l8 8h9v9h9v9h16V66L52 37A18 18 0 0 0 34 18z"], ["#fff6d8", "M30 28a6 6 0 1 0 .1 0z"]]],
  house: ["House", [["#f7efe4", "M20 48h60v36H20z"], ["#e4573d", "M50 14 90 50H10z"], ["#7a4a2b", "M43 60h14v24H43z"], ["#8fd0ea", "M26 56h11v11H26zM63 56h11v11H63z"]]],
  plant: ["Plant", [["#3f9b5b", "M50 58C22 56 14 34 20 18c18 2 30 16 30 40zM50 58c28-2 36-22 32-38-20 0-32 14-32 38z"], ["#5fc07c", "M50 60C38 44 40 20 51 8c12 14 12 36-1 52z"], ["#c9703f", "M31 58h38l-6 30H37z"]]],
  star: ["Star", [["#ffd84d", "M50 8l12 27 29 3-22 20 7 29-26-15-26 15 7-29L9 38l29-3z"]]],
  heart: ["Heart", [["#f4688f", "M50 86C20 64 10 48 12 32c2-18 28-22 38-4 10-18 36-14 38 4 2 16-8 32-38 54z"]]],
  lamp: ["Lamp", [["#ffd98a", "M32 12h36l14 36H18z"], ["#8a6a4a", "M47 48h6v30h-6zM32 78h36v8H32z"]]],
  coffee: ["Coffee", [["#fffaf2", "M20 36h48v26c0 14-10 22-24 22S20 76 20 62z"], ["#fffaf2", "M68 42h8c14 0 14 24-2 24h-8v-7h7c7 0 7-10 1-10h-6z"], ["#7b4a2c", "M25 40h38v7H25z"], ["#c9d3da", "M35 12c6 8-6 10 0 18h-5c-6-8 6-10 0-18zM52 12c6 8-6 10 0 18h-5c-6-8 6-10 0-18z"]]],
  pin: ["Map pin", [["#e8483f", "M50 8c20 0 32 14 32 31 0 22-32 51-32 51S18 61 18 39C18 22 30 8 50 8z"], ["#fff", "M50 26a13 13 0 1 0 .1 0z"]]],
  car: ["Car", [["#4b8fe0", "M10 50l12-4 10-18h32l14 18 12 6v18H10z"], ["#d8efff", "M36 34h12v12H29zM52 34h10l9 12H52z"], ["#26343a", "M27 60a10 10 0 1 0 .1 0zM72 60a10 10 0 1 0 .1 0z"]]],
  sun: ["Sun", [["#ffb938", "M50 28a22 22 0 1 0 .1 0zM46 6h8v14h-8zM46 80h8v14h-8zM6 46h14v8H6zM80 46h14v8H80zM18 23l6-6 10 10-6 6zM66 71l6-6 10 10-6 6zM76 17l6 6-10 10-6-6zM28 65l6 6-10 10-6-6z"]]],
};
export const USUAL = ["key", "house", "plant", "star", "heart"];
const made = new Map();
/** Draws a sticker round its middle, `s` wide, with a white edge like something cut out of paper. */
export function sticker(ctx, name, s) {
  const list = STICKERS[name]?.[1]; if (!list) return; if (!made.has(name)) made.set(name, list.map(([c, d]) => [c, new Path2D(d)])); ctx.save(); ctx.scale(s / 100, s / 100); ctx.translate(-50, -50); ctx.lineJoin = "round"; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6; ctx.strokeStyle = "#fff"; ctx.lineWidth = 11; for (const [, p] of made.get(name)) ctx.stroke(p); ctx.shadowColor = "transparent"; for (const [c, p] of made.get(name)) { ctx.fillStyle = c; ctx.fill(p, "evenodd"); } ctx.restore();
}
