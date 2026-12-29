// Everything there is to choose from. Add a font, style or template here and it appears on the site.
export const FORMATS = {
  reel: { name: "Reel", w: 1080, h: 1920, safe: true },
  story: { name: "Story", w: 1080, h: 1920, safe: true },
  post: { name: "Post", w: 1080, h: 1350 },
  video: { name: "Video", w: 1920, h: 1080 },
};
export const PLATFORMS = ["Instagram", "TikTok", "YouTube", "Facebook", "LinkedIn", "Xiaohongshu"];

// All from Google Fonts, which are open licence and fine for commercial work.
/** Fonts by feel: [family, the name people know the look by]. Instagram's and CapCut's own fonts are private, so these are the closest free ones. TikTok's is its real one. */
export const FONT_SETS = {
  Clean: [["TikTok Sans", "TikTok"], ["Instrument Sans", "Classic"], ["Gabarito", "Modern"], ["Inter", "Inter"], ["Poppins", "Poppins"], ["Montserrat", "Montserrat"], ["Space Grotesk", "Space"]],
  Bold: [["Anton", "Loud"], ["Racing Sans One", "Strong"], ["Fjalla One", "Squeeze"], ["Bebas Neue", "Tall"], ["Archivo Black", "Block"], ["Gravitas One", "Poster"], ["Bowlby One", "Chunky"]],
  Elegant: [["Antic Didone", "Elegant"], ["Playfair Display", "Playfair"], ["Instrument Serif", "Magazine"], ["DM Serif Display", "Serif"], ["Cormorant Garamond", "Classic serif"], ["Lora", "Book"], ["Abril Fatface", "Glossy"]],
  Handwritten: [["Caveat", "Note"], ["Permanent Marker", "Marker"], ["Pacifico", "Brush"], ["Dancing Script", "Script"], ["Lobster", "Signboard"]],
  Fun: [["Tilt Neon", "Neon"], ["Coiny", "Bubble"], ["Bangers", "Comic"], ["Luckiest Guy", "Cartoon"], ["Fredoka", "Soft"], ["Shrikhand", "Groovy"]],
  Retro: [["Courier Prime", "Typewriter"], ["Special Elite", "Worn type"], ["JetBrains Mono", "Editor"], ["Quicksand", "Deco"], ["Poiret One", "Art deco"]],
  Chinese: [["Noto Sans SC", "黑体"], ["Noto Serif SC", "宋体"]],
};
export const FONTS = Object.values(FONT_SETS).flat().map(([f]) => f);
/** Fonts that come in one weight. Asking for bold would smear them. */
export const ONE_WEIGHT = new Set(["Anton", "Racing Sans One", "Fjalla One", "Bebas Neue", "Archivo Black", "Gravitas One", "Bowlby One", "Antic Didone", "Instrument Serif", "DM Serif Display", "Abril Fatface", "Permanent Marker", "Pacifico", "Lobster", "Tilt Neon", "Coiny", "Bangers", "Luckiest Guy", "Shrikhand", "Special Elite", "Poiret One"]);

const st = (id, name, head, headWeight, italic, body, bodyWeight, text, accent, bgA, bgB, box = false) =>
  ({ id, name, head, headWeight, italic, body, bodyWeight, text, accent, bgA, bgB, box, shadow: !box });
export const STYLES = [
  st("editorial", "Editorial", "Playfair Display", 700, true, "Inter", 700, "#ffffff", "#ffd48a", "#b98f73", "#5d4037"),
  st("clean", "Clean", "Inter", 800, false, "Inter", 600, "#ffffff", "#ffffff", "#8fa7a3", "#3c5552"),
  st("soft", "Soft", "Instrument Serif", 400, true, "Poppins", 500, "#fffaf5", "#ffc9d2", "#d9a5a0", "#8f5b62"),
  st("bold", "Bold", "Archivo Black", 400, false, "Montserrat", 700, "#ffffff", "#ffe14d", "#e4572e", "#8c1f28"),
  st("poster", "Poster", "Bebas Neue", 400, false, "Montserrat", 600, "#ffffff", "#9ef0d0", "#2f6f73", "#12343b"),
  st("handmade", "Handmade", "Caveat", 700, false, "Poppins", 500, "#fffdf6", "#ffe08a", "#7c9a72", "#3f5a42"),
  { ...st("showtell", "Show and tell", "Inter", 800, false, "Inter", 700, "#ffffff", "#ffb3cb", "#a9794f", "#4a3226"), accent2: "#ffe7ae", accent3: "#ffb3cb" },
  { ...st("roombyroom", "Room by room", "Inter", 800, false, "Poppins", 500, "#ffffff", "#f7e36a", "#8a6f5c", "#3a2d28"), accent2: "#a5f3dc", accent3: "#f3bdec" },
  { ...st("showtime", "Showtime", "Montserrat", 800, false, "Inter", 700, "#ffffff", "#ffd23f", "#2f5d62", "#152c33"), accent2: "#7ff0dc" },
  { ...st("grandtour", "Grand tour", "Inter", 800, true, "Inter", 600, "#ffffff", "#ffe45c", "#8d7a63", "#2f2a26"), accent2: "#ffe45c", accent3: "#fff6e6" },
  st("label", "Label", "Montserrat", 800, false, "Montserrat", 600, "#2a1218", "#d61f5c", "#f3c8bd", "#d98f87", true),
];

// stack: these words sit under each other and make room when one wraps. Dragging one sets them all free.
// role: small, key (the big word) or caption. x and y are fractions of the frame; y is the middle of the text.
const T = (role, text, y, more = {}) => ({ role, text, x: 0.5, y, align: "center", anim: role === "caption" ? "words" : "rise", stack: role !== "caption", ...more });
const S = (dur, backdrop, layers) => ({ dur, backdrop, layers });
const END = { ...S(4, "plain", [T("key", "your name", 0.36, { size: 124 }), T("small", "CEA number, phone and agency", 0.46, { size: 56 })]), end: true };
export const TEMPLATES = [
  { id: "listing", name: "Just listed", format: "reel", style: "clean", scenes: [
    S(3, "window", [T("small", "just listed", 0.27), T("key", "Project or street name", 0.35, { size: 132 })]),
    S(3, "arch", [T("key", "the best room", 0.24, { size: 104 })]), S(3, "window", [T("key", "one true detail", 0.24, { size: 104 })]), S(3, "sun", [T("key", "size and price", 0.24, { size: 104 })]), END] },
  { id: "walk", name: "Home walkthrough", format: "reel", style: "editorial", scenes: [
    S(3, "arch", [T("small", "come inside", 0.27), T("key", "this home", 0.34)]),
    ...["living room", "kitchen", "bedroom", "the view"].map((t, i) => S(3, ["window", "sun", "arch", "window"][i], [T("small", t, 0.7, { size: 84 })])), END] },
  { id: "advice", name: "Agent advice", format: "reel", style: "bold", scenes: [
    S(3, "sun", [T("key", "Before you sell, check this", 0.34, { size: 116 })]), S(10, "window", [T("caption", "type what you say\none line at a time", 0.68)]), END] },
  { id: "rooms", name: "Room by room", format: "reel", style: "roombyroom", scenes: [
    S(5, "window", [T("stack", "this is\n*what you get*\nnear the park", 0.24, { behind: true, stack: false }), T("caption", "come *inside*", 0.68, { look: "kinetic", quiet: true })]), S(5, "arch", [T("typed", "living area", 0.4, { stack: false, x: 0.34, arrow: true, tx: 0.62, ty: 0.6 }), T("caption", "it opens to\nthe *balcony*", 0.72, { look: "kinetic", quiet: true })]), S(5, "sun", [T("stack", "the asking price is\n*[?]*", 0.24, { behind: true, stack: false })]), END] },
  { id: "presenter", name: "Presenter tour", format: "reel", style: "showtime", scenes: [
    S(5, "arch", [T("title", "Your street", 0.2, { behind: true, stack: false }), T("caption", "come and see\nthis *corner home*", 0.68, { look: "kinetic" })]), { ...S(5, "window", [T("fill", "6 rooms", 0.22, { behind: true, stack: false, pics: [] }), T("caption", "say it out loud\nand it *lands here*", 0.68, { look: "kinetic" })]), enter: "whip" }, { ...S(5, "sun", [T("sketch", "", 0.5, { what: "dining", stack: false, behind: true }), T("caption", "imagine *dinner* outside", 0.74, { look: "kinetic" })]), enter: "rush" }, END] },
  { id: "opinion", name: "One opinion", format: "reel", style: "editorial", scenes: [
    S(4, "window", [T("small", "your area, this year", 0.2, { size: 52 }), T("mix", "say the *one thing* you think", 0.33, { behind: true })]), { ...S(8, "arch", [T("caption", "type what you say\none line at a time", 0.68, { hot: true })]), enter: "fade" }, END] },
  { id: "area", name: "One area, one question", format: "reel", style: "bold", scenes: [
    S(4, "sun", [T("pin", "Your area", 0.22), T("mix", "would you *live here?*", 0.38, { stack: false })]), { ...S(8, "window", [T("caption", "type what you say\none line at a time", 0.68, { hot: true })]), enter: "push" }, END] },
  { id: "facts", name: "Facts first", format: "reel", style: "clean", scenes: [
    S(4, "window", [T("mix", "*Street name* and home type", 0.2, { behind: true }), T("rows", "Bedrooms | \nSize | \nPrice | ", 0.72, { stack: false })]), { ...S(4, "arch", [T("key", "the room that sold me", 0.24, { size: 104, anim: "pop" })]), enter: "slide" }, END] },
  { id: "search", name: "Search opener", format: "reel", style: "clean", scenes: [
    S(4, "window", [T("small", "are you looking for", 0.34, { stack: false, size: 64, anim: "pop" }), T("search", "a home near the park", 0.42)]), S(4, "arch", [T("key", "I found one", 0.24, { size: 116, anim: "pop" })]), END] },
  { id: "pin", name: "On the map", format: "reel", style: "poster", scenes: [
    S(4, "sun", [T("pin", "Street or area name", 0.5)]), { ...S(4, "window", [T("key", "10 minutes to the station", 0.3, { size: 130, anim: "count" })]), enter: "push" }, END] },
  { id: "title", name: "Title behind you", format: "reel", style: "bold", scenes: [
    S(4, "sun", [T("mix", "what this *home* really has", 0.27, { behind: true })]), { ...S(8, "window", [T("caption", "type what you say\none line at a time", 0.68, { hot: true })]), enter: "flash" }, END] },
  { id: "cards", name: "Photo cards", format: "reel", style: "soft", scenes: [
    S(5, "window", [T("mix", "every *room* in one minute", 0.22), T("cards", "Photo cards", 0.58, { pics: [] })]), { ...S(4, "arch", [T("key", "come and see it", 0.3, { size: 120, anim: "pop" })]), enter: "slide" }, END] },
  { id: "before", name: "Before and after", format: "reel", style: "clean", scenes: [
    S(3, "plain", [T("key", "before", 0.24, { anim: "none" })]), { ...S(4, "window", [T("key", "after", 0.24, { anim: "none" })]), enter: "wipe" }, END] },
  { id: "sold", name: "Just sold", format: "story", style: "poster", scenes: [
    S(4, "arch", [T("key", "Sold", 0.36, { size: 240 }), T("small", "project or street name", 0.48)]), END] },
  { id: "talk", name: "Talking to camera", format: "reel", style: "editorial", scenes: [
    S(4, "window", [T("small", "three things I", 0.24), T("key", "wish I knew", 0.31, { delay: 0.3 }), T("small", "before I started", 0.385, { delay: 0.7 })]),
    S(8, "window", [T("caption", "type what you say here\nand each line\nshows on its own", 0.62)]),
    S(3, "plain", [T("key", "save this", 0.42), T("small", "for later", 0.5)])] },
  { id: "tour", name: "Show and tell", format: "reel", style: "clean", scenes: [
    S(3, "arch", [T("small", "come and see", 0.27), T("key", "this place", 0.34)]),
    S(4, "window", [T("caption", "start with the\nbest part", 0.62)]),
    S(4, "sun", [T("caption", "then show\none more detail", 0.62)]),
    S(3, "plain", [T("key", "message me", 0.42), T("small", "to find out more", 0.5)])] },
  { id: "tips", name: "Three quick tips", format: "reel", style: "bold", scenes: [
    S(3, "sun", [T("key", "3 quick tips", 0.32), T("small", "for your topic", 0.42)]),
    ...["First tip", "Second tip", "Third tip"].map((t) => S(4, "plain", [T("key", t, 0.3), T("caption", "explain it\nin one line", 0.62)]))] },
  { id: "day", name: "A day in my life", format: "reel", style: "soft", scenes: [
    S(3, "sun", [T("small", "a day in", 0.27), T("key", "my life", 0.34)]),
    ...["morning", "afternoon", "evening"].map((t, i) => S(3, ["window", "arch", "sun"][i], [T("key", t, 0.62, { size: 120 })]))] },
  { id: "news", name: "Announcement", format: "story", style: "poster", scenes: [
    S(5, "arch", [T("small", "it's here", 0.3), T("key", "Big news", 0.38), T("small", "add the date and details", 0.48)])] },
  { id: "ask", name: "Question story", format: "story", style: "label", scenes: [
    S(5, "sun", [T("key", "This or that?", 0.34), T("small", "tell me which one", 0.44)])] },
  { id: "quote", name: "Quote post", format: "post", style: "handmade", scenes: [
    S(5, "plain", [T("key", "Say one thing people will remember", 0.46), T("small", "your name", 0.76, { stack: false })])] },
  { id: "carousel", name: "Swipe post", format: "post", style: "editorial", scenes: [
    S(3, "window", [T("key", "How I plan a week", 0.42), T("small", "swipe", 0.72, { stack: false })]),
    ...["Pick one topic", "Film it all at once", "Schedule the lot"].map((t) => S(3, "plain", [T("key", t, 0.45, { size: 130 })]))] },
  { id: "wide", name: "Video intro", format: "video", style: "clean", scenes: [
    S(5, "window", [T("small", "in this video", 0.38), T("key", "Your title", 0.52)]),
    S(10, "plain", [T("caption", "type what you say here\none line at a time", 0.84)])] },
];
export const ROLE_SIZE = { small: 76, key: 176, caption: 84, mix: 150, search: 50, pin: 50, spot: 34, rows: 46, title: 210, typed: 92, stack: 62, fill: 430, band: 60, float: 60, sketch: 60 };
/** The colours on offer everywhere: five soft ones that read well over video, then five deeper or quieter ones. */
export const COLOURS = [["Pink", "#ffb3cb"], ["Yellow", "#ffe38f"], ["Blue", "#aed6f6"], ["White", "#ffffff"], ["Green", "#bfe5b4"], ["Burgundy", "#420d14"], ["Cherry blossom", "#d0afb0"], ["Moss", "#564f2e"], ["Sky blue", "#b6c1c5"], ["Sand", "#e2d9d2"]];
