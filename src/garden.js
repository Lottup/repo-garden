import { kindOf } from './languages.js';

const DAY = 86_400_000;

/**
 * Walk the history newest first and credit every commit to the file's
 * current name, so renamed files keep their roots.
 */
export function fileStats(commits, tracked) {
  const alive = new Set(tracked);
  const alias = new Map();
  const current = (p) => alias.get(p) ?? p;
  const files = new Map();

  for (const c of commits) {
    const time = Date.parse(c.date);
    if (Number.isNaN(time)) continue;
    for (const ch of c.changes) {
      const name = current(ch.path);
      if (ch.status === 'R') alias.set(ch.from, name);
      if (!alive.has(name)) continue;
      let f = files.get(name);
      if (!f) {
        f = { path: name, commits: 0, first: time, last: time, authors: new Set() };
        files.set(name, f);
      }
      f.commits++;
      f.first = Math.min(f.first, time);
      f.last = Math.max(f.last, time);
      if (c.author) f.authors.add(c.author);
    }
  }
  return [...files.values()];
}

/** How a plant looks depends on how long ago its file was last touched. */
export function stateOf(daysSinceLast) {
  if (daysSinceLast <= 30) return 'bloom';
  if (daysSinceLast <= 120) return 'grow';
  if (daysSinceLast <= 365) return 'bud';
  return 'wilt';
}

// Small, fast, deterministic: the same repo always grows the same garden.
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Release commits touch package.json and CHANGELOG.md every time,
// so config and changelogs count for less when choosing what to plant.
const NOISY = /(^|\/)(changelog|history|releases?)(\.md)?$/i;
function weight(f) {
  if (f.kind === 'config' || NOISY.test(f.path)) return 0.3;
  return 1;
}

/** The busiest files, with no kind taking more than 40% of the garden. */
export function pick(files, max) {
  const ranked = [...files].sort(
    (a, b) => b.commits * weight(b) - a.commits * weight(a) || a.path.localeCompare(b.path),
  );
  const cap = Math.max(1, Math.ceil(max * 0.4));
  const perKind = {};
  const picked = [];
  const skipped = [];
  for (const f of ranked) {
    if (picked.length >= max) break;
    if ((perKind[f.kind] ?? 0) >= cap) {
      skipped.push(f);
      continue;
    }
    perKind[f.kind] = (perKind[f.kind] ?? 0) + 1;
    picked.push(f);
  }
  // a repo that is nearly all one kind still fills the garden
  for (const f of skipped) {
    if (picked.length >= max) break;
    picked.push(f);
  }
  return picked;
}

/**
 * Turn a repo's history into a garden: the most worked-on files become plants,
 * planted left to right in the order they were first committed.
 */
export function grow(commits, tracked, { now = Date.now(), max = 60, name = 'repo' } = {}) {
  const all = fileStats(commits, tracked)
    .map((f) => ({ ...f, ...kindOf(f.path) }))
    .filter((f) => f.kind);

  const picked = pick(all, max);
  const most = Math.max(1, ...picked.map((f) => f.commits));

  const plants = picked
    .sort((a, b) => a.first - b.first || a.path.localeCompare(b.path))
    .map((f) => {
      const days = Math.max(0, Math.floor((now - f.last) / DAY));
      return {
        path: f.path,
        kind: f.kind,
        language: f.language,
        commits: f.commits,
        authors: f.authors.size,
        first: new Date(f.first).toISOString().slice(0, 10),
        last: new Date(f.last).toISOString().slice(0, 10),
        daysSinceLast: days,
        state: stateOf(days),
        size: Math.log1p(f.commits) / Math.log1p(most),
        seed: hash(f.path),
      };
    });

  const times = commits.map((c) => Date.parse(c.date)).filter((t) => !Number.isNaN(t));
  // reduce, not Math.min(...times): big repos have more commits than a call can take arguments
  const oldest = times.reduce((a, b) => Math.min(a, b), Infinity);
  const newest = times.reduce((a, b) => Math.max(a, b), -Infinity);
  const day = (t) => (Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null);
  const count = (state) => plants.filter((p) => p.state === state).length;
  const score = (p) => p.commits * weight(p);
  const tallest = plants.reduce((a, b) => (!a || score(b) > score(a) ? b : a), null);

  return {
    name,
    plants,
    files: all.length,
    commits: commits.length,
    planted: day(oldest),
    watered: day(newest),
    recent: times.filter((t) => now - t <= 30 * DAY).length,
    bloom: count('bloom'),
    grow: count('grow'),
    bud: count('bud'),
    wilt: count('wilt'),
    tallest,
  };
}
