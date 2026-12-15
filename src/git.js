import { execFileSync } from 'node:child_process';

const RS = '\x1e'; // one per commit
const US = '\x1f'; // between fields

// repo-garden may run on repos you cloned from anywhere.
// These settings stop a repo's own config from making git run external programs.
const SAFE_CONFIG = [
  '-c', 'core.quotepath=off',
  '-c', 'core.fsmonitor=false',
  '-c', 'diff.external=',
];

function git(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...SAFE_CONFIG, ...args], {
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

function tryGit(cwd, args) {
  try {
    return git(cwd, args).trim();
  } catch {
    return '';
  }
}

export function repoRoot(dir) {
  return tryGit(dir, ['rev-parse', '--show-toplevel']) || null;
}

export function isShallow(dir) {
  return tryGit(dir, ['rev-parse', '--is-shallow-repository']) === 'true';
}

/** "owner/name" for GitHub, GitLab and similar remotes, or null. */
export function remoteName(dir) {
  const url = tryGit(dir, ['config', '--get', 'remote.origin.url']);
  const m = url.match(/[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/);
  return m ? m[1] : null;
}

export function trackedFiles(dir) {
  return tryGit(dir, ['ls-files', '-z']).split('\0').filter(Boolean);
}

// git quotes odd paths as C strings: "caf\303\251.txt"
function unquote(p) {
  if (!p.startsWith('"') || !p.endsWith('"')) return p;
  const bytes = [];
  const s = p.slice(1, -1);
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') {
      bytes.push(...Buffer.from(s[i]));
      continue;
    }
    const next = s[++i];
    if (/[0-7]/.test(next)) {
      bytes.push(parseInt(s.slice(i, i + 3), 8));
      i += 2;
    } else {
      bytes.push({ n: 10, t: 9, '"': 34, '\\': 92 }[next] ?? next.charCodeAt(0));
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

/** Parse `git log --name-status` output into commits, newest first. */
export function parseHistory(raw) {
  const commits = [];
  for (const record of raw.split(RS)) {
    if (!record.trim()) continue;
    const [head, ...rest] = record.split('\n');
    const [hash, date, author] = head.split(US);
    if (!hash || !date) continue;
    const changes = [];
    for (const line of rest) {
      const parts = line.split('\t');
      if (parts.length < 2) continue;
      const status = parts[0][0];
      if (status === 'R' || status === 'C') {
        changes.push({ status, from: unquote(parts[1]), path: unquote(parts[2]) });
      } else {
        changes.push({ status, path: unquote(parts[1]) });
      }
    }
    commits.push({ hash, date, author: author ?? '', changes });
  }
  return commits;
}

export function readHistory(dir) {
  try {
    return parseHistory(
      git(dir, [
        'log',
        'HEAD',
        '--no-merges',
        `--format=${RS}%H${US}%aI${US}%an`,
        '--name-status',
        '-M',
        '--no-ext-diff',
        '--no-textconv',
      ]),
    );
  } catch {
    return []; // empty repo, no commits yet
  }
}
