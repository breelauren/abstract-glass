// The settings a person can tune, and the limits that keep the result looking like glass.

export const DIALS = {
  noise:   { label: 'Noise',        about: 'Fine grain in the frosted areas',          default: 30 },
  grain:   { label: 'Grain size',   about: 'From dust to film stock',                  default: 0 },
  frost:   { label: 'Frost',        about: 'Clear at one end, milky at the other',     default: 50 },
  depth:   { label: 'Color depth', about: 'How strongly thick glass holds its color', default: 45 },
  bend:    { label: 'Bend',         about: 'How far the glass shifts what is behind',  default: 40 },
  rainbow: { label: 'Rainbow',      about: 'Thin-film color on the turning edges',    default: 30 },
  shine:   { label: 'Shine',        about: 'Highlights and the bright edge line',      default: 45 }
};

export const COLORS = {
  body:   { label: 'Body',       about: 'The deep color inside the glass' },
  frost:  { label: 'Frost',      about: 'The milky areas' },
  edge:   { label: 'Edge',       about: 'Where the glass turns' },
  ground: { label: 'Background', about: 'The page behind it' }
};

export const PRESETS = {
  smoke:  { label: 'Smoke',  colors: { body: '#4f7a80', frost: '#b9c6c6', edge: '#e6ebea', ground: '#0f1212' }, dials: {} },
  sea:    { label: 'Sea',    colors: { body: '#0a8f84', frost: '#bcd3c8', edge: '#c9f5e6', ground: '#071615' }, dials: { frost: 42 } },
  amber:  { label: 'Amber',  colors: { body: '#e06a00', frost: '#e8cfae', edge: '#ffe0a8', ground: '#f3ede4' }, dials: { noise: 45, depth: 55 } },
  cherry: { label: 'Cherry', colors: { body: '#d3122f', frost: '#eac4bd', edge: '#ffd0c4', ground: '#1b0709' }, dials: { rainbow: 15, noise: 55, grain: 30 } },
  moss:   { label: 'Moss',   colors: { body: '#76852a', frost: '#e6dfc0', edge: '#e3e8a4', ground: '#f4f3ea' }, dials: { rainbow: 50, frost: 35, bend: 55 } },
  citrus: { label: 'Citrus', colors: { body: '#ffcc00', frost: '#ffb066', edge: '#fff09a', ground: '#fef8e8' }, dials: { depth: 18, frost: 70 } }
};

const HEX = /^#[0-9a-f]{6}$/i;
export const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
export const toHex = rgb => '#' + rgb.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
export function luminance(hex) {
  const [r, g, b] = toRgb(hex).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return r * .2126 + g * .7152 + b * .0722;
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

export const DEFAULTS = {
  version: 1, shape: 'discs', colors: { ...PRESETS.smoke.colors },
  dials: Object.fromEntries(Object.entries(DIALS).map(([k, d]) => [k, d.default]))
};

// Accepts anything, returns complete settings. Unknown keys and bad values fall back to `base`.
export function readSettings(input, base = DEFAULTS) {
  const from = input && typeof input === 'object' ? input : {};
  const colors = {}, dials = {};
  for (const k in COLORS) colors[k] = HEX.test(from.colors?.[k]) ? from.colors[k].toLowerCase() : base.colors[k];
  for (const k in DIALS) {
    const v = from.dials?.[k];
    dials[k] = typeof v === 'number' && isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : base.dials[k];
  }
  return { version: 1, shape: typeof from.shape === 'string' ? from.shape : base.shape, colors, dials };
}

// Colors that stop looking like glass are lifted here. The notes say so in words a person can read.
export function guard(settings) {
  const { colors } = settings, body = toRgb(colors.body), notes = [];
  let safeBody = body;
  const top = Math.max(...body);
  if (top < .34) {
    safeBody = top < .02 ? [.34, .34, .34] : body.map(v => v * .34 / top);
    notes.push(`A body this dark reads as solid plastic, so it is drawn as ${toHex(safeBody)}.`);
  }
  if (contrast(toHex(safeBody), colors.ground) < 1.3 && contrast(colors.edge, colors.ground) < 1.3) notes.push('Body and edge both nearly match the background, so the glass fades into it. Change one of them.');
  return { body: safeBody, frost: toRgb(colors.frost), edge: toRgb(colors.edge), ground: toRgb(colors.ground), notes };
}

// Dials run 0 to 100. This maps them to shader values that have been checked at both ends.
export function toUniforms({ dials: d }) {
  const mix = (a, b, v) => a + (b - a) * v / 100;
  const curve = (low, mid, high, v, at) => v < at ? low + (mid - low) * v / at : mid + (high - mid) * (v - at) / (100 - at);
  const frost = curve(.22, 1, 1.22, d.frost, 50);
  return {
    noise: curve(0, .048, .17, d.noise, 30),
    grain: mix(1, 2.8, d.grain),
    frost,
    depth: curve(.25, 1, 2.1, d.depth, 45),
    bend: curve(.15, 1, 2.2, d.bend, 40),
    rainbow: curve(0, 1, 2.8, d.rainbow, 30),
    // Strong highlights on milky glass read as metal, so frost holds shine back.
    shine: curve(0, 1, 1.9, d.shine, 45) * (1 - Math.max(0, frost - 1) * 1.4)
  };
}
