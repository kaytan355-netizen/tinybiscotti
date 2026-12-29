// The effects someone can add by hand, in three small groups. `make` gives the starting words and place.
const top = { y: 0.24, behind: true, clear: true };
export const EFFECTS = {
  Words: {
    mix: ["Mixed title", { text: "a home *worth* seeing", y: 0.3 }], stack: ["Stacked lines", { text: "this is\n*what you get*\nnear the park", y: 0.24, behind: true }], title: ["Stretch title", { text: "Street name", y: 0.2, behind: true }], typed: ["Typed label", { text: "living area", x: 0.32, y: 0.42, arrow: true, tx: 0.6, ty: 0.62 }], fill: ["Picture number", { text: "3 bedrooms", y: 0.22, behind: true, pics: [] }],
    crayon: ["Crayon word", { text: "HOME", ...top }], spark: ["Starry handwriting", { text: "worth the view", ...top }], search: ["Search bar", { text: "a home near the park", y: 0.36 }], pin: ["Map pin", { text: "Street or area name", y: 0.5 }],
  },
  Photos: {
    wall: ["Photo wall", { pics: [], behind: true }], folder: ["Folder", { pics: [], ...top }], orbit: ["Circling photos", { pics: [], behind: true, y: 0.5 }], map: ["What's nearby", { text: "This home\nPark\nSchool\nMRT", behind: true, pics: [] }], pick: ["Pick the best", { text: "Which one is you?\nCity view\n*Park view*", pics: [], ...top }],
    cards: ["Gliding photos", { y: 0.6, pics: [] }], band: ["Photo across top", { y: 0.18, pics: [] }], spot: ["Close-up", { x: 0.28, y: 0.28, tx: 0.6, ty: 0.55, pics: [] }], float: ["Cut-out picture", { y: 0.22, pics: [] }],
  },
  "Lists and moods": {
    points: ["Star list", { text: "Before you buy\nCheck the light\nListen for noise\nWalk the area", ...top }], ticks: ["Checklist", { text: "Viewing day\nLights on\nWindows open\nShoes off", ...top }], window: ["Little window", { text: "my day in a\nLITTLE WINDOW", y: 0.44 }], mono: ["Black and white", {}], sketch: ["Drawing", { what: "car", many: 1, x: 0.76, y: 0.56, behind: true }],
  },
};
export const effect = (role) => Object.values(EFFECTS).map((g) => g[role]).find(Boolean);
export const startEffect = (role) => ({ role, text: "", x: 0.5, y: 0.22, align: "center", anim: "rise", ...structuredClone(effect(role)?.[1] || {}) });
