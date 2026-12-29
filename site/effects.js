// The effects someone can add by hand, in three small groups. `make` gives the starting words and place.
const top = { y: 0.24, behind: true, clear: true };
export const EFFECTS = {
  "Stop the scroll": {
    popups: ["Pop-up photos", { text: "", pics: [], behind: true }], slidepics: ["Slide-in photos", { text: "", pics: [], behind: true }], floaties: ["Floating things", { things: ["key", "house", "plant", "star", "heart"], ...top, y: 0.28 }], arc: ["Curved words", { text: "wait till you see this", ...top, y: 0.2 }], outline: ["Hollow title", { text: "HOME\nTOUR", ...top }],
  },
  Words: {
    mix: ["Mixed title", { text: "a home *worth* seeing", y: 0.3 }], stack: ["Stacked lines", { text: "this is\n*what you get*\nnear the park", y: 0.24, behind: true, clear: true }], title: ["Stretch title", { text: "Street name", y: 0.2, behind: true, clear: true }], point: ["Point it out", { text: "FULL HEIGHT\nglass windows", tx: 0.72, ty: 0.14, ex: 0.72, ey: 0.6 }], typed: ["Typed label", { text: "living area", x: 0.32, y: 0.42, arrow: true, tx: 0.6, ty: 0.62 }], fill: ["Picture number", { text: "3 bedrooms", y: 0.22, behind: true, clear: true, pics: [] }],
    crayon: ["Crayon word", { text: "HOME", ...top }], spark: ["Starry handwriting", { text: "worth the view", ...top }], search: ["Search bar", { text: "a home near the park", y: 0.36 }], pin: ["Map pin", { text: "Street or area name", y: 0.5 }],
    slide: ["Whoosh in", { text: "JUST LISTED", ...top }], wave: ["Wavy words", { text: "come see", ...top }], blink: ["Camera flash", { text: "LOOK", ...top }],
  },
  Photos: {
    wall: ["Photo wall", { pics: [], behind: true }], folder: ["Folder", { pics: [], ...top }], orbit: ["Orbit", { pics: [], ...top, y: 0.46 }], map: ["What's nearby", { text: "This home\nPark\nSchool\nMRT", behind: true, pics: [] }], pick: ["Pick the best", { text: "Which one is you?\nCity view\n*Park view*", pics: [], ...top }],
    cards: ["Gliding photos", { y: 0.6, pics: [] }], band: ["Photo across top", { y: 0.18, pics: [] }], spot: ["Close-up", { x: 0.28, y: 0.28, tx: 0.6, ty: 0.55, pics: [] }], float: ["Cut-out picture", { y: 0.22, pics: [] }],
  },
  "Lists and moods": {
    glass: ["Glass widgets", { text: "3 bedrooms\nYour area\nHigh floor\n*Message me to view*", pics: [], ...top }], comment: ["Comment box", { text: "VIEWING\nSent you the details", ...top }],
    points: ["Star list", { text: "Before you buy\nCheck the light\nListen for noise\nWalk the area", ...top }], ticks: ["Checklist", { text: "Viewing day\nLights on\nWindows open\nShoes off", ...top }], window: ["Little window", { text: "my day in a\nLITTLE WINDOW", y: 0.44 }], mono: ["Black and white", {}], sketch: ["Drawing", { what: "car", many: 1, x: 0.76, y: 0.56, behind: true }],
  },
};
export const effect = (role) => Object.values(EFFECTS).map((g) => g[role]).find(Boolean);
export const startEffect = (role) => ({ role, text: "", x: 0.5, y: 0.22, align: "center", anim: "rise", ...structuredClone(effect(role)?.[1] || {}) });
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
/** "/effects glass-widgets" typed in the ask box. Returns a role, "" for the whole list, or null when it isn't a command. */
export function effectCommand(text) {
  const m = /^\/effects?\b\s*(.*)$/i.exec(text.trim()); if (!m) return null; const want = slug(m[1]); if (!want) return ""; const all = Object.values(EFFECTS).flatMap((g) => Object.entries(g)); return (all.find(([k, [n]]) => k === want || slug(n) === want) || all.find(([k, [n]]) => slug(n).startsWith(want) || want.startsWith(k)))?.[0] || "";
}
