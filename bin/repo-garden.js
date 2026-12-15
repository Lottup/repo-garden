#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { repoRoot, isShallow, remoteName, trackedFiles, readHistory } from '../src/git.js';
import { grow } from '../src/garden.js';
import { renderGarden, THEMES } from '../src/svg.js';
import { render } from '../src/terminal.js';

const HELP = `
repo-garden: grow a garden from your git history

Usage
  npx @lottup/repo-garden [path] [options]

Options
  -o, --out <file>    where to save the SVG (default: repo-garden.svg)
      --no-svg        only draw the garden in the terminal
  -t, --theme <name>  dark or light (default: dark)
  -m, --max <n>       how many plants to grow (default: 60)
      --title <text>  name shown on the garden (default: owner/repo)
      --json          print the garden as JSON
  -q, --quiet         do not draw the garden in the terminal
  -h, --help          show this help
  -v, --version       show the version

Code grows flowers, tests grow cacti, docs grow ferns, config grows mushrooms
and styles grow tulips. Files you touched recently bloom; files nobody has
touched in a year wilt.
`;

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string', short: 'o', default: 'repo-garden.svg' },
      'no-svg': { type: 'boolean', default: false },
      theme: { type: 'string', short: 't', default: 'dark' },
      max: { type: 'string', short: 'm', default: '60' },
      title: { type: 'string' },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', short: 'q', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });
} catch (err) {
  console.error(`${err.message}\nRun repo-garden --help to see the options.`);
  process.exit(2);
}

const { values, positionals } = args;

if (values.help) {
  console.log(HELP);
  process.exit(0);
}
if (values.version) {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  console.log(pkg.version);
  process.exit(0);
}

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

if (!THEMES[values.theme]) fail(`Unknown theme "${values.theme}". Use dark or light.`);
const max = Number(values.max);
if (!Number.isInteger(max) || max < 1 || max > 200) fail('--max must be a whole number from 1 to 200.');
if (positionals.length > 1) fail('Point repo-garden at one repository at a time.');

const root = repoRoot(resolve(positionals[0] ?? '.'));
if (!root) fail('That folder is not inside a git repository.');

if (isShallow(root)) {
  console.error(
    'This is a shallow clone, so most of the history is missing and the garden will look young.\n' +
      'Run git fetch --unshallow, or use fetch-depth: 0 in actions/checkout.',
  );
}

const name = (values.title ?? remoteName(root) ?? basename(root)).slice(0, 60);
const garden = grow(readHistory(root), trackedFiles(root), { max, name });

if (values.json) {
  console.log(JSON.stringify(garden, null, 2));
} else if (!values.quiet) {
  if (garden.plants.length === 0) {
    console.log('\n  Nothing has grown here yet. Commit some files and come back.\n');
  } else {
    console.log(render(garden));
  }
}

if (!values['no-svg']) {
  const out = resolve(values.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderGarden(garden, { theme: values.theme }));
  if (!values.json && !values.quiet) console.log(`  Saved ${out}\n`);
}
