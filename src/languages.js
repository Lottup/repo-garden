// File extension → language name.
const EXT = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript',
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  py: 'Python', ipynb: 'Jupyter',
  java: 'Java', kt: 'Kotlin', kts: 'Kotlin', scala: 'Scala', groovy: 'Groovy',
  c: 'C', h: 'C', cpp: 'C++', cc: 'C++', cxx: 'C++', hpp: 'C++', hh: 'C++',
  cs: 'C#', fs: 'F#', vb: 'Visual Basic',
  go: 'Go', rs: 'Rust', zig: 'Zig', nim: 'Nim', v: 'V',
  rb: 'Ruby', php: 'PHP', pl: 'Perl', lua: 'Lua', r: 'R', jl: 'Julia',
  swift: 'Swift', m: 'Objective-C', mm: 'Objective-C', dart: 'Dart',
  ex: 'Elixir', exs: 'Elixir', erl: 'Erlang', hs: 'Haskell', ml: 'OCaml', clj: 'Clojure',
  html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'Less',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', fish: 'Shell', ps1: 'PowerShell', bat: 'Batch', cmd: 'Batch',
  sql: 'SQL', graphql: 'GraphQL', gql: 'GraphQL', proto: 'Protobuf',
  md: 'Markdown', mdx: 'Markdown', rst: 'reStructuredText', tex: 'TeX',
  json: 'JSON', yml: 'YAML', yaml: 'YAML', toml: 'TOML', xml: 'XML',
  gd: 'GDScript', glsl: 'GLSL', hlsl: 'HLSL', wgsl: 'WGSL', shader: 'ShaderLab',
  sol: 'Solidity', tf: 'Terraform', nix: 'Nix', cmake: 'CMake',
};

const NAMES = { dockerfile: 'Dockerfile', makefile: 'Makefile' };

// Generated or vendored files we never want to count.
const IGNORE = [
  /(^|\/)(node_modules|vendor|dist|build|out|target|\.next|coverage|__pycache__)\//,
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|Cargo\.lock|poetry\.lock|composer\.lock|Gemfile\.lock|go\.sum)$/,
  /\.min\.(js|css)$/,
  /\.map$/,
];

// Language colors, used for petals.
export const COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219', Kotlin: '#A97BFF',
  'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', Ruby: '#701516',
  PHP: '#4F5D95', Swift: '#F05138', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#563d7c', SCSS: '#c6538c',
  Vue: '#41b883', Svelte: '#ff3e00', Shell: '#89e051', PowerShell: '#012456', Lua: '#000080',
  Markdown: '#083fa1', JSON: '#cbcb41', YAML: '#cb171e', SQL: '#e38c00', Elixir: '#6e4a7e',
  Haskell: '#5e5086', GDScript: '#355570', Jupyter: '#DA5B0B', Zig: '#ec915c',
};

export function languageOf(path) {
  const p = path.replace(/\\/g, '/');
  if (IGNORE.some((re) => re.test(p))) return null;
  const base = p.split('/').pop().toLowerCase();
  if (NAMES[base]) return NAMES[base];
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  return EXT[base.slice(dot + 1)] ?? null;
}

const TEST = [
  /(^|\/)(test|tests|__tests__|spec|specs|e2e|playground)\//,
  /\.(test|spec|e2e)\.\w+$/,
  /_test\.\w+$/,
  /(^|\/)test_[^/]+\.py$/,
];
const DOCS = new Set(['Markdown', 'reStructuredText', 'TeX']);
const DOC_NAMES = /(^|\/)(license|licence|copying|authors|contributors|changelog|readme|notice)(\.txt)?$/i;
const CONFIG = new Set(['JSON', 'YAML', 'TOML', 'XML', 'Dockerfile', 'Makefile', 'CMake', 'Nix', 'Terraform']);
const STYLES = new Set(['CSS', 'SCSS', 'Less']);

/**
 * What grows from a file: code is a flower, tests are cacti, docs are ferns,
 * config is mushrooms, styles are tulips. Returns null for files we skip
 * (images, lockfiles, generated output).
 */
export function kindOf(path) {
  const p = path.replace(/\\/g, '/');
  const base = p.split('/').pop();
  if (IGNORE.some((re) => re.test(p))) return null;
  if (DOC_NAMES.test(p)) return { kind: 'docs', language: 'Text' };
  if (/^\.[\w.-]+$/.test(base) && !/\.(js|ts|json)$/.test(base)) return { kind: 'config', language: 'Config' };
  const language = languageOf(p);
  if (!language) return null;
  if (DOCS.has(language)) return { kind: 'docs', language };
  if (CONFIG.has(language)) return { kind: 'config', language };
  if (TEST.some((re) => re.test(p))) return { kind: 'tests', language };
  if (STYLES.has(language)) return { kind: 'styles', language };
  return { kind: 'code', language };
}
