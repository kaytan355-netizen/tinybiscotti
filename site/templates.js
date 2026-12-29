// The editing styles as a gallery, from neat to bold. The one someone picks is part of their brand, and leads every edit.
export const SHELVES = [["Neat", "Simple words, hardly any effects", ["neat-v1", "clean-explainer-v1", "storyteller-v1"]], ["Lively", "Moving words and transitions", ["grand-v1", "rooms-v1", "quick-tour-v1"]], ["Bold", "Photos, props and pop-ups", ["presenter-v1", "show-v1"]]];
export const ORDER = SHELVES.flatMap((s) => s[2]), FIRST = "grand-v1";
/** The picked style, then the two closest to it, so the three versions are different but never a shock. */
export function trioFor(id) { const k = ORDER.indexOf(id); return k < 0 ? null : [...ORDER].sort((a, b) => Math.abs(ORDER.indexOf(a) - k) - Math.abs(ORDER.indexOf(b) - k) || ORDER.indexOf(a) - ORDER.indexOf(b)).slice(0, 3); }
/** The three to make: the picked style always leads. What was asked for this time ("fast paced") fills the other two places. */
export const versionsFor = (id, asked) => (ORDER.includes(id) ? [...new Set([id, ...(asked || []), ...trioFor(id)])].slice(0, 3) : asked || null);
