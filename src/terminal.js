import { COLORS } from './languages.js';

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;

function rgb(hex, text) {
  if (!useColor) return text;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `\x1b[38;2;${r};${g};${b}m${text}\x1b[0m`;
}
const dim = (s) => (useColor ? `\x1b[2m${s}\x1b[0m` : s);
const bold = (s) => (useColor ? `\x1b[1m${s}\x1b[0m` : s);

const GREEN = '#71ad5e';
const DRY = '#8d7558';
const SOIL = '#6b4f3a';
const CAP = '#e0542b';

// Lift dark language colors so they show on a dark terminal.
function bright(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  if (lum > 0.45) return hex;
  const mix = c.map((v) => Math.round(v + (255 - v) * (0.55 - lum)));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function head(p) {
  const color = bright(COLORS[p.language] ?? '#ff9a4a');
  if (p.state === 'wilt') return rgb(DRY, p.kind === 'tests' ? '┃' : ',');
  switch (p.kind) {
    case 'tests':
      return rgb(GREEN, p.state === 'bloom' ? '✿' : '┃');
    case 'docs':
      return rgb(GREEN, p.state === 'bud' ? '§' : '❦');
    case 'config':
      return rgb(CAP, '◓');
    case 'styles':
      return rgb(color, p.state === 'bud' ? 'ɤ' : 'ψ');
    default:
      return rgb(color, p.state === 'bloom' ? '✿' : p.state === 'grow' ? '❀' : '•');
  }
}

function stem(p, row) {
  const dry = p.state === 'wilt';
  if (p.kind === 'tests') return rgb(dry ? DRY : GREEN, '┃');
  if (p.kind === 'config') return rgb('#ebdfcc', '╹');
  const leafy = row % 3 === 1 && !dry;
  return rgb(dry ? DRY : GREEN, leafy ? (row % 2 ? '╿' : '┃') : '│');
}

export function render(g, { width = process.stdout.columns || 80 } = {}) {
  const fits = Math.max(1, Math.floor((width - 4) / 2));
  // keep the biggest plants when the terminal is narrow, in planting order
  const keep = new Set([...g.plants].sort((a, b) => b.commits - a.commits).slice(0, fits));
  const plants = g.plants.filter((p) => keep.has(p));

  const ROWS = 9;
  const heights = plants.map((p) => {
    const max = p.kind === 'config' ? 3 : p.kind === 'docs' ? 5 : ROWS;
    const h = 1 + Math.round(p.size * (max - 1));
    return p.state === 'wilt' ? Math.max(1, Math.ceil(h * 0.6)) : h;
  });

  const lines = [];
  lines.push('');
  lines.push(`  ${dim('$ repo-garden')}  ${bold(g.name)}`);
  lines.push('');
  for (let row = ROWS; row >= 1; row--) {
    let line = '  ';
    plants.forEach((p, i) => {
      const h = heights[i];
      line += (row === h ? head(p) : row < h ? stem(p, row) : ' ') + ' ';
    });
    lines.push(line.trimEnd());
  }
  lines.push(`  ${rgb(SOIL, '▀'.repeat(plants.length * 2 - 1))}`);
  lines.push('');

  const flies = Math.min(30, g.recent);
  lines.push(
    `  ${bold(String(g.plants.length))} plants   ${rgb(GREEN, String(g.bloom))} in bloom   ${rgb(DRY, String(g.wilt))} wilting   ${rgb('#ffcf6a', String(flies))} fireflies`,
  );
  if (g.planted) lines.push(`  ${dim(`planted ${g.planted}, last watered ${g.watered}`)}`);
  if (g.tallest) lines.push(`  ${dim('busiest')} ${g.tallest.path} ${dim(`(${g.tallest.commits} commits)`)}`);

  const oldest = g.plants.filter((p) => p.state === 'wilt').sort((a, b) => b.daysSinceLast - a.daysSinceLast)[0];
  if (oldest) {
    lines.push(`  ${dim('thirstiest')} ${oldest.path} ${dim(`(untouched for ${oldest.daysSinceLast} days)`)}`);
  }
  if (plants.length < g.plants.length) {
    lines.push(dim(`  showing ${plants.length} of ${g.plants.length} plants, widen the terminal to see more`));
  }
  lines.push('');
  return lines.join('\n');
}
