import { COLORS } from './languages.js';
import { random, hash } from './garden.js';

export const W = 1200;
export const H = 500;
const GROUND = 392;
const LEFT = 72;
const RIGHT = 1128;
const MAX_HEIGHT = 230;
const MONO = "ui-monospace,'SF Mono','Cascadia Code',Menlo,Consolas,monospace";

export const THEMES = {
  dark: {
    skyTop: '#0d0b13', skyBottom: '#1f1828', text: '#f3eee6', muted: '#8f8a9c',
    soilTop: '#2b2019', soilBottom: '#120d0a', pebble: '#3a2c22', grass: '#3d6a3a',
    stem: '#5f9a52', leaf: '#71ad5e', wilt: '#7d6650', wiltLeaf: '#6b5944',
    glow: '#ffcf6a', moon: '#f3e3c3', stars: true, center: '#ffb347', soilText: '#8f8a9c',
    cactus: '#4f9461', cactusDry: '#8d8659', cap: '#e0542b', capDry: '#7d5949', stipe: '#ebdfcc',
    lightness: [0.58, 0.78],
  },
  light: {
    skyTop: '#f8f3ea', skyBottom: '#efe4d1', text: '#1d1922', muted: '#7b7384',
    soilTop: '#cdb592', soilBottom: '#a88c66', pebble: '#bba17d', grass: '#7aa864',
    stem: '#4d8a42', leaf: '#5d9c4c', wilt: '#a38a69', wiltLeaf: '#ae9674',
    glow: '#ff9a4a', moon: '#f4b45c', stars: false, center: '#e0542b', soilText: '#4f3d2b',
    cactus: '#4b8a58', cactusDry: '#a59d6a', cap: '#d9482a', capDry: '#a07f6c', stipe: '#fbf6ec',
    lightness: [0.42, 0.62],
  },
};

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const n = (v) => Math.round(v * 10) / 10;

// Keep petals readable on the background: clamp the color's lightness.
function petalColor(language, theme) {
  const hex = COLORS[language] ?? '#ff9a4a';
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  const [lo, hi] = theme.lightness;
  l = Math.min(hi, Math.max(lo, l));
  s = Math.max(s, 0.45);
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

// Point on a quadratic curve from (0,0) through control c to end e.
function onCurve(c, e, u) {
  return [2 * (1 - u) * u * c[0] + u * u * e[0], 2 * (1 - u) * u * c[1] + u * u * e[1]];
}

function leaf(x, y, side, len, droop, fill) {
  const dy = droop ? 1 : -1;
  return `<path d="M${n(x)} ${n(y)}q${n(side * len * 0.45)} ${n(dy * len * 0.55)} ${n(side * len)} ${n(dy * len * 0.2)}q${n(-side * len * 0.5)} ${n(-dy * len * 0.05)} ${n(-side * len)} ${n(-dy * len * 0.2)}z" fill="${fill}"/>`;
}

function stemWithLeaves(p, tall, rnd, t) {
  const wilt = p.state === 'wilt';
  const h = wilt ? tall * 0.6 : tall; // wilted stems sag
  const dir = rnd() < 0.5 ? -1 : 1;
  const bend = (rnd() - 0.5) * h * 0.22;
  const c = wilt ? [bend * 0.4, -h * 1.05] : [bend * 0.3, -h * 0.55];
  const e = wilt ? [bend + dir * h * 0.32, -h * 0.74] : [bend, -h];
  const stroke = wilt ? t.wilt : t.stem;
  const width = n(1.4 + p.size * 1.8);
  let out = `<path d="M0 0Q${n(c[0])} ${n(c[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
  const leaves = 1 + Math.round(p.size * 2);
  for (let i = 0; i < leaves; i++) {
    const u = 0.22 + (i / Math.max(1, leaves)) * 0.45;
    const [x, y] = onCurve(c, e, u);
    out += leaf(x, y, i % 2 ? 1 : -1, 7 + p.size * 9, wilt, wilt ? t.wiltLeaf : t.leaf);
  }
  return { out, top: e, dir };
}

function flowerHead(p, t, rnd) {
  const color = petalColor(p.language, t);
  const R = 5 + p.size * 10;
  const k = 5 + Math.floor(rnd() * 4);
  const turn = Math.floor(rnd() * 360);
  if (p.state === 'bud') {
    return `<ellipse cx="0" cy="${n(-R * 0.35)}" rx="${n(2.5 + R * 0.2)}" ry="${n(3.5 + R * 0.35)}" fill="${color}" opacity=".75"/><path d="M${n(-R * 0.35)} 0q${n(R * 0.35)} ${n(-R * 0.4)} ${n(R * 0.7)} 0" fill="${t.leaf}"/>`;
  }
  if (p.state === 'wilt') {
    let petals = '';
    for (let i = 0; i < 3; i++) {
      petals += `<ellipse cx="0" cy="${n(R * 0.45)}" rx="${n(R * 0.22)}" ry="${n(R * 0.45)}" transform="rotate(${-30 + i * 30})" fill="${t.wilt}"/>`;
    }
    return `${petals}<circle r="${n(R * 0.25)}" fill="${t.wiltLeaf}"/>`;
  }
  const scale = p.state === 'grow' ? 0.72 : 1;
  const r = R * scale;
  let petals = '';
  for (let i = 0; i < k; i++) {
    petals += `<ellipse cx="0" cy="${n(-r * 0.55)}" rx="${n(r * 0.3)}" ry="${n(r * 0.55)}" transform="rotate(${turn + (i * 360) / k})" fill="${color}"/>`;
  }
  return `${petals}<circle r="${n(r * 0.3)}" fill="${t.center}"/>`;
}

function tulipHead(p, t) {
  const color = p.state === 'wilt' ? t.wilt : petalColor(p.language, t);
  const R = 6 + p.size * 9;
  const sx = p.state === 'bud' ? 0.6 : 1;
  const flip = p.state === 'wilt' ? ' rotate(150)' : '';
  return `<path transform="scale(${sx} 1)${flip}" d="M${n(-R * 0.6)} 0C${n(-R * 0.75)} ${n(-R * 1.1)} ${n(-R * 0.35)} ${n(-R * 1.35)} ${n(-R * 0.28)} ${n(-R * 1.2)}L0 ${n(-R * 0.85)}L${n(R * 0.28)} ${n(-R * 1.2)}C${n(R * 0.35)} ${n(-R * 1.35)} ${n(R * 0.75)} ${n(-R * 1.1)} ${n(R * 0.6)} 0Z" fill="${color}"/>`;
}

function stemPlant(p, h, t, rnd, head) {
  const { out, top, dir } = stemWithLeaves(p, h, rnd, t);
  const tilt = p.state === 'wilt' ? ` rotate(${dir * 35})` : '';
  return `${out}<g transform="translate(${n(top[0])} ${n(top[1])})${tilt}">${head(p, t, rnd)}</g>`;
}

function cactus(p, h, t, rnd) {
  const dry = p.state === 'wilt';
  const fill = dry ? t.cactusDry : t.cactus;
  const body = Math.min(96, 16 + h * 0.36) * (0.8 + rnd() * 0.3);
  const w = 9 + p.size * 8;
  const lean = dry ? ` transform="rotate(${rnd() < 0.5 ? -9 : 9})"` : '';
  let out = `<g${lean}>`;
  const arm = (side, at, len) =>
    `<path d="M${n((side * w) / 2)} ${n(-body * at)}h${n(side * w * 0.55)}v${n(-body * len)}" fill="none" stroke="${fill}" stroke-width="${n(w * 0.55)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const first = rnd() < 0.5 ? -1 : 1;
  if (p.size > 0.3) out += arm(first, 0.35 + rnd() * 0.15, 0.22 + rnd() * 0.12);
  if (p.size > 0.6) out += arm(-first, 0.55 + rnd() * 0.12, 0.15 + rnd() * 0.1);
  out += `<rect x="${n(-w / 2)}" y="${n(-body)}" width="${n(w)}" height="${n(body)}" rx="${n(w / 2)}" fill="${fill}"/>`;
  out += `<path d="M0 ${n(-body + w / 2)}V-2" stroke="#000" stroke-opacity=".18" stroke-width="1"/>`;
  if (p.state === 'bloom') {
    const c = petalColor(p.language, t);
    out += `<g transform="translate(0 ${n(-body)})"><circle cx="-3" cy="-1" r="2.6" fill="${c}"/><circle cx="3" cy="-1" r="2.6" fill="${c}"/><circle cx="0" cy="-4" r="2.6" fill="${c}"/><circle cx="0" cy="-1.6" r="1.4" fill="${t.center}"/></g>`;
  }
  return `${out}</g>`;
}

function fern(p, h, t, rnd) {
  const dry = p.state === 'wilt';
  const color = dry ? t.wiltLeaf : t.leaf;
  const tall = Math.min(120, 20 + h * 0.5);
  const fronds = 3 + Math.round(p.size * 3);
  let out = '';
  for (let i = 0; i < fronds; i++) {
    const a = (-55 + (110 * (i + 0.5)) / fronds + (rnd() - 0.5) * 12) * (Math.PI / 180);
    const len = tall * (0.7 + rnd() * 0.3);
    const tip = dry
      ? [Math.sin(a) * len * 1.1, -len * 0.35]
      : [Math.sin(a) * len * 0.85, -Math.cos(a) * len];
    const c = [Math.sin(a) * len * 0.15, -len * (dry ? 0.75 : 0.85)];
    const d = `M0 0Q${n(c[0])} ${n(c[1])} ${n(tip[0])} ${n(tip[1])}`;
    out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(5 + p.size * 4)}" stroke-dasharray="1.6 2.2"/>`;
    out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.2"/>`;
    if (p.state === 'bud') {
      out += `<circle cx="${n(tip[0])}" cy="${n(tip[1] - 3)}" r="3" fill="none" stroke="${color}" stroke-width="1.6"/>`;
    }
  }
  return out;
}

function mushroom(p, h, t, rnd) {
  const dry = p.state === 'wilt';
  const one = (x, scale, tilt) => {
    const stalk = (8 + p.size * 16) * scale;
    const R = (6 + p.size * 9) * scale * (p.state === 'bud' ? 0.75 : 1);
    const cap = dry ? t.capDry : t.cap;
    let g = `<g transform="translate(${n(x)} 0) rotate(${tilt})">`;
    g += `<rect x="${n(-R * 0.24)}" y="${n(-stalk)}" width="${n(R * 0.48)}" height="${n(stalk)}" rx="2" fill="${t.stipe}"/>`;
    g += `<path d="M${n(-R)} ${n(-stalk)}Q${n(-R)} ${n(-stalk - R * 1.15)} 0 ${n(-stalk - R * 1.15)}Q${n(R)} ${n(-stalk - R * 1.15)} ${n(R)} ${n(-stalk)}Z" fill="${cap}"/>`;
    if (!dry) {
      g += `<circle cx="${n(-R * 0.4)}" cy="${n(-stalk - R * 0.45)}" r="${n(R * 0.13)}" fill="${t.stipe}"/><circle cx="${n(R * 0.3)}" cy="${n(-stalk - R * 0.7)}" r="${n(R * 0.1)}" fill="${t.stipe}"/>`;
    }
    return `${g}</g>`;
  };
  const tilt = dry ? (rnd() < 0.5 ? -14 : 14) : Math.round((rnd() - 0.5) * 8);
  let out = one(0, 1, tilt);
  if (p.size > 0.5) out += one(9 + p.size * 6, 0.6, -tilt);
  return out;
}

function plant(p, x, t) {
  const rnd = random(p.seed);
  const h = 26 + p.size * MAX_HEIGHT;
  let body;
  if (p.kind === 'tests') body = cactus(p, h, t, rnd);
  else if (p.kind === 'docs') body = fern(p, h, t, rnd);
  else if (p.kind === 'config') body = mushroom(p, h, t, rnd);
  else if (p.kind === 'styles') body = stemPlant(p, h * 0.8, t, rnd, tulipHead);
  else body = stemPlant(p, h, t, rnd, flowerHead);
  const sway = p.state === 'wilt' ? '' : ` class="sway" style="animation-duration:${n(4 + rnd() * 3)}s;animation-delay:-${n(rnd() * 5)}s"`;
  const title = `${p.path}: ${p.commits} commit${p.commits === 1 ? '' : 's'}, last ${p.last}`;
  return `<g transform="translate(${n(x)} ${GROUND})"><title>${esc(title)}</title><g${sway}>${body}</g></g>`;
}

function shorten(path, max) {
  return path.length <= max ? path : `...${path.slice(-(max - 3))}`;
}

export function renderGarden(g, { theme = 'dark' } = {}) {
  const t = THEMES[theme] ?? THEMES.dark;
  const rnd = random(hash(g.name));
  const parts = [];

  // sky
  if (t.stars) {
    for (let i = 0; i < 60; i++) {
      const x = rnd() * W;
      const y = 12 + rnd() * (GROUND - 120);
      const cls = i % 4 === 0 ? ` class="twinkle" style="animation-delay:-${n(rnd() * 4)}s"` : '';
      parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.5 + rnd() * 0.9)}" fill="${t.text}" opacity="${n(0.25 + rnd() * 0.5)}"${cls}/>`);
    }
    parts.push(
      `<mask id="crescent"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="1104" cy="60" r="21" fill="#000"/></mask><circle cx="1116" cy="66" r="22" fill="${t.moon}" mask="url(#crescent)"/>`,
    );
  } else {
    parts.push(`<circle cx="1110" cy="70" r="26" fill="${t.moon}" opacity=".9"/>`);
  }

  // fireflies: one for every commit in the last 30 days (up to 30)
  const flies = Math.min(30, g.recent);
  for (let i = 0; i < flies; i++) {
    const x = LEFT + rnd() * (RIGHT - LEFT);
    const y = GROUND - 40 - rnd() * 210;
    parts.push(
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(1.4 + rnd() * 1.2)}" fill="${t.glow}" class="fly" style="animation-duration:${n(5 + rnd() * 5)}s;animation-delay:-${n(rnd() * 8)}s"/>`,
    );
  }

  // plants
  const count = g.plants.length;
  const step = count > 1 ? (RIGHT - LEFT - 20) / (count - 1) : 0;
  const placed = g.plants.map((p, i) => {
    const jitter = (random(p.seed ^ 0x9e3779b9)() - 0.5) * step * 0.6;
    const x = count > 1 ? LEFT + 10 + i * step + jitter : W / 2;
    return { p, x };
  });
  // tall plants behind, small ones in front
  for (const { p, x } of [...placed].sort((a, b) => b.p.size - a.p.size)) parts.push(plant(p, x, t));

  // grass along the horizon
  let grass = '';
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W;
    const h = 3 + rnd() * 10;
    grass += `M${n(x)} ${GROUND + 1}q${n((rnd() - 0.5) * 4)} ${n(-h / 2)} ${n((rnd() - 0.5) * 7)} ${n(-h)}`;
  }
  parts.push(`<path d="${grass}" fill="none" stroke="${t.grass}" stroke-width="1.2" stroke-linecap="round"/>`);

  // soil
  parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="url(#soil)"/>`);
  for (let i = 0; i < 40; i++) {
    parts.push(
      `<ellipse cx="${n(rnd() * W)}" cy="${n(GROUND + 8 + rnd() * (H - GROUND - 14))}" rx="${n(1 + rnd() * 2.5)}" ry="${n(0.8 + rnd() * 1.2)}" fill="${t.pebble}"/>`,
    );
  }

  const plural = (v, word) => `${v} ${word}${v === 1 ? '' : 's'}`;
  const stats = [
    plural(count, 'plant'),
    `${g.bloom} in bloom`,
    `${g.wilt} wilting`,
    plural(flies, 'firefly').replace('flys', 'flies'),
  ].join('  ·  ');
  const history = g.planted ? `planted ${g.planted}  ·  last watered ${g.watered}` : 'nothing planted yet';
  const tallest = g.tallest ? `busiest: ${shorten(g.tallest.path, 46)} (${g.tallest.commits} commits)` : '';

  const label = `A garden grown from ${g.name}: ${count} plants, ${g.bloom} in bloom, ${g.wilt} wilting.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.skyTop}"/><stop offset="1" stop-color="${t.skyBottom}"/></linearGradient>
<radialGradient id="glow" cx=".5" cy="1" r=".6"><stop offset="0" stop-color="${t.glow}" stop-opacity="${t.stars ? '.10' : '.18'}"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.soilTop}"/><stop offset="1" stop-color="${t.soilBottom}"/></linearGradient>
<style>
.sway{transform-box:fill-box;transform-origin:50% 100%;animation:sway ease-in-out infinite alternate}
@keyframes sway{from{transform:rotate(-1.6deg)}to{transform:rotate(1.6deg)}}
.fly{animation:fly ease-in-out infinite alternate}
@keyframes fly{0%{transform:translate(0,0);opacity:.15}50%{opacity:1}100%{transform:translate(14px,-18px);opacity:.3}}
.twinkle{animation:twinkle 3s ease-in-out infinite alternate}
@keyframes twinkle{to{opacity:.05}}
text{font-family:${MONO}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
</style>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect y="${GROUND - 220}" width="${W}" height="220" fill="url(#glow)"/>
<text x="${LEFT}" y="46" font-size="14" fill="${t.muted}">$ repo-garden</text>
<text x="${LEFT}" y="84" font-size="30" font-weight="700" fill="${t.text}">${esc(g.name)}</text>
${parts.join('\n')}
<text x="${LEFT}" y="${GROUND + 34}" font-size="14" fill="${t.text}">${esc(stats)}</text>
<text x="${LEFT}" y="${GROUND + 58}" font-size="12" fill="${t.soilText}">${esc(history)}</text>
<text x="${LEFT}" y="${GROUND + 80}" font-size="12" fill="${t.soilText}">${esc(tallest)}</text>
<text x="${RIGHT}" y="${GROUND + 34}" font-size="12" fill="${t.soilText}" text-anchor="end">flowers code  ·  cacti tests  ·  ferns docs</text>
<text x="${RIGHT}" y="${GROUND + 58}" font-size="12" fill="${t.soilText}" text-anchor="end">mushrooms config  ·  tulips styles</text>
<text x="${RIGHT}" y="${GROUND + 80}" font-size="12" fill="${t.soilText}" text-anchor="end">npx @lottup/repo-garden</text>
</svg>
`;
}
