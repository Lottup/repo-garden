import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHistory } from '../src/git.js';
import { fileStats, grow, pick, stateOf, hash } from '../src/garden.js';
import { kindOf } from '../src/languages.js';
import { renderGarden } from '../src/svg.js';
import { render } from '../src/terminal.js';

const RS = '\x1e';
const US = '\x1f';
const DAY = 86_400_000;
const NOW = Date.parse('2026-12-15T12:00:00Z');
const ago = (days) => new Date(NOW - days * DAY).toISOString();

// newest first, like git log
const raw = [
  `${RS}c4${US}${ago(2)}${US}Ana\n\nM\tsrc/app.ts\nM\ttest/app.test.ts\n`,
  `${RS}c3${US}${ago(40)}${US}Rui\n\nR100\tsrc/main.ts\tsrc/app.ts\nA\tREADME.md\n`,
  `${RS}c2${US}${ago(200)}${US}Ana\n\nM\tsrc/main.ts\nA\t"caf\\303\\251.js"\n`,
  `${RS}c1${US}${ago(800)}${US}Ana\n\nA\tsrc/main.ts\nA\tpackage.json\nA\tlogo.png\nA\ttest/app.test.ts\n`,
].join('');
const tracked = ['src/app.ts', 'test/app.test.ts', 'README.md', 'café.js', 'package.json', 'logo.png'];

test('parseHistory reads commits, renames and quoted paths', () => {
  const commits = parseHistory(raw);
  assert.equal(commits.length, 4);
  assert.deepEqual(commits[1].changes[0], { status: 'R', from: 'src/main.ts', path: 'src/app.ts' });
  assert.equal(commits[2].changes[1].path, 'café.js');
  assert.equal(commits[0].author, 'Ana');
});

test('renamed files keep their whole history', () => {
  const files = fileStats(parseHistory(raw), tracked);
  const app = files.find((f) => f.path === 'src/app.ts');
  assert.equal(app.commits, 4);
  assert.equal(app.authors.size, 2);
  assert.equal(files.find((f) => f.path === 'src/main.ts'), undefined);
});

test('stateOf follows the last touch', () => {
  assert.equal(stateOf(0), 'bloom');
  assert.equal(stateOf(30), 'bloom');
  assert.equal(stateOf(90), 'grow');
  assert.equal(stateOf(300), 'bud');
  assert.equal(stateOf(400), 'wilt');
});

test('kindOf decides what grows', () => {
  assert.equal(kindOf('src/app.ts').kind, 'code');
  assert.equal(kindOf('test/app.test.ts').kind, 'tests');
  assert.equal(kindOf('src/app.spec.js').kind, 'tests');
  assert.equal(kindOf('pkg/server_test.go').kind, 'tests');
  assert.equal(kindOf('docs/guide.md').kind, 'docs');
  assert.equal(kindOf('LICENSE').kind, 'docs');
  assert.equal(kindOf('package.json').kind, 'config');
  assert.equal(kindOf('.gitignore').kind, 'config');
  assert.equal(kindOf('styles/main.scss').kind, 'styles');
  assert.equal(kindOf('logo.png'), null);
  assert.equal(kindOf('package-lock.json'), null);
  assert.equal(kindOf('node_modules/x/index.js'), null);
});

test('grow builds a garden in planting order', () => {
  const g = grow(parseHistory(raw), tracked, { now: NOW, name: 'me/repo' });
  assert.equal(g.plants.length, 5); // logo.png does not grow
  assert.equal(g.commits, 4);
  assert.equal(g.planted, ago(800).slice(0, 10));
  assert.equal(g.watered, ago(2).slice(0, 10));
  assert.equal(g.recent, 1);
  const app = g.plants.find((p) => p.path === 'src/app.ts');
  assert.equal(app.state, 'bloom');
  assert.equal(app.size, 1);
  assert.equal(g.plants.find((p) => p.path === 'package.json').state, 'wilt');
  assert.equal(g.plants.find((p) => p.path === 'café.js').state, 'bud');
  assert.equal(g.tallest.path, 'src/app.ts');
  // oldest first
  const firsts = g.plants.map((p) => p.first);
  assert.deepEqual(firsts, [...firsts].sort());
});

test('pick keeps the garden varied and weighs down release noise', () => {
  const files = [
    ...Array.from({ length: 10 }, (_, i) => ({ path: `src/f${i}.js`, kind: 'code', commits: 50 })),
    { path: 'package.json', kind: 'config', commits: 100 },
    { path: 'docs/a.md', kind: 'docs', commits: 5 },
  ];
  const picked = pick(files, 5);
  assert.equal(picked.length, 5);
  // two code files hit the 40% cap, config and docs get in, then one more code file refills
  assert.equal(picked.filter((f) => f.kind === 'code').length, 3);
  assert.ok(picked.some((f) => f.kind === 'docs'));
  assert.ok(picked.some((f) => f.kind === 'config'));
  assert.equal(pick(files, 100).length, files.length);
});

test('the same repo always grows the same garden', () => {
  const a = renderGarden(grow(parseHistory(raw), tracked, { now: NOW, name: 'me/repo' }));
  const b = renderGarden(grow(parseHistory(raw), tracked, { now: NOW, name: 'me/repo' }));
  assert.equal(a, b);
  assert.equal(hash('x'), hash('x'));
});

test('renderGarden escapes names and paths', () => {
  const tricky = ['src/<script>.js'];
  const history = `${RS}c1${US}${ago(1)}${US}x\n\nA\tsrc/<script>.js\n`;
  const svg = renderGarden(grow(parseHistory(history), tricky, { now: NOW, name: 'a"&<b>' }), { theme: 'light' });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('a&quot;&amp;&lt;b&gt;'));
  assert.ok(svg.startsWith('<svg'));
});

test('terminal view fits narrow terminals', () => {
  const g = grow(parseHistory(raw), tracked, { now: NOW, name: 'me/repo' });
  const out = render(g, { width: 10 });
  assert.match(out, /showing 3 of 5 plants/);
});
