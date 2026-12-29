// Big numbers are written in thousands: 3000 becomes 3,000 and 3000000 becomes 3,000,000. Years, phone numbers, postcodes, unit numbers and licence numbers are left alone.
const UNIT = /^\*?\s*(?:(?:-|to )\s*\$?[\d,]+\s*)?\*?(?:sq|square|psf|f(?:ee|oo)?t\b|met(?:re|er)|dollars?|sgd|per (?:month|year|sq)|a month|\/ ?m|units?\b|homes?\b|people|families|households|residents|buyers|views)/i, MONEY = /(?:\$|\bsgd)\s?\*?$/i;
const LABEL = /(?:\b(?:blk|block|unit|no\.?|number|call|whats ?app|text|sms|phone|tel|mobile|contact|reg|registration|licence|license|cea|postal|code|postcode|singapore|s)|\+\d{2})\s*[:(]?\s*\*?$/i;
export function thousands(text) {
  return String(text ?? "").replace(/\d{4,}/g, (d, i, all) => {
    const before = all.slice(0, i), after = all.slice(i + d.length); if (/[\d.,#\/_+]$|#\d+-$|\p{L}$/u.test(before.replace(/s?\$$/i, "")) || /^,\d|^\//.test(after) || d[0] === "0") return d;
    const sure = MONEY.test(before) || UNIT.test(after); if (!sure) {
      if (LABEL.test(before) || /^\p{L}/u.test(after) || (d.length === 8 && /[3689]/.test(d[0])) || /\d{4}[ -]$/.test(before) || /^[ -]\d{4}(?!\d)/.test(after)) return d;
      if (d.length === 4 && +d >= 1900 && +d < 2100) return d; } // most likely a year
    return d.replace(/\B(?=(?:\d{3})+$)/g, ",");
  });
}
/** The same for every word on some scenes. The end card holds phone and licence numbers, so it is left as it is. */
export function inThousands(scenes) {
  for (const s of scenes) if (!s.end) for (const l of s.layers || []) { if (l.cues) l.cues = l.cues.map((c) => { const t = thousands(c[2]); return t === c[2] ? c : [c[0], c[1], t, ...c.slice(3)]; }); if (l.text) l.text = l.cues ? l.cues.map((c) => c[2]).join("\n") : thousands(l.text); if (l.say) l.say = thousands(l.say); } return scenes;
}
