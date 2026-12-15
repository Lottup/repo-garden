<div align="center">

# repo-garden

Grow a garden from your git history. Busy files bloom, forgotten ones wilt.

```bash
npx @lottup/repo-garden
```

<img src="./assets/hono.svg" width="100%" alt="A night garden grown from the Hono repository: tall flowers for its busiest TypeScript files, cacti for tests, ferns for docs and red mushrooms for config, with fireflies for recent commits" />

<sub>The Hono repository's garden, grown in December 2026.</sub>

</div>

## How the garden grows

Every file in the repo is a seed. The ones you work on most grow into plants, planted from left to right in the order they were first committed.

| File | Grows into |
| --- | --- |
| Code | a flower, with petals in the language's color |
| Tests | a cactus |
| Docs | a fern |
| Config | a mushroom |
| Styles | a tulip |

The more commits a file has, the taller it grows. How it looks depends on when someone last touched it:

* **Bloom**: changed in the last 30 days
* **Growing**: changed in the last four months, petals still opening
* **Bud**: quiet for up to a year
* **Wilting**: untouched for more than a year, brown and bent over

Each commit from the last 30 days adds a firefly. Renamed files keep their history, and release noise such as `package.json` and `CHANGELOG.md` counts for less, so the garden shows where the real work happens.

An old project tells a different story:

<img src="./assets/express.svg" width="100%" alt="A garden grown from the Express repository, planted in 2009: most flowers have wilted, a few stems still stand among rows of cacti" />

## Usage

Run it inside a repo. It draws the garden in the terminal and saves `repo-garden.svg`:

```bash
npx @lottup/repo-garden
npx @lottup/repo-garden ~/code/my-project --theme light -o garden.svg
```

| Option | What it does |
| --- | --- |
| `-o, --out <file>` | Where to save the SVG. Defaults to `repo-garden.svg` |
| `--no-svg` | Only draw the garden in the terminal |
| `-t, --theme <name>` | `dark` or `light` |
| `-m, --max <n>` | How many plants to grow, from 1 to 200. Defaults to 60 |
| `--title <text>` | Name shown on the garden. Defaults to `owner/repo` |
| `--json` | Print the garden as JSON |
| `-q, --quiet` | Don't draw in the terminal |

Node 18.3 or newer is required. It has no dependencies.

## Keep it growing in your README

The GitHub Action regrows the garden on a schedule and commits the SVG, so your README always shows the current season. Add `.github/workflows/garden.yml`:

```yaml
name: garden

on:
  schedule:
    - cron: '0 6 * * 1' # every Monday
  workflow_dispatch:

permissions:
  contents: write

jobs:
  garden:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # the garden needs the whole history
      - uses: Lottup/repo-garden@v1
```

Then show it in your README:

```markdown
![My repo's garden](.github/garden.svg)
```

| Input | Default |
| --- | --- |
| `output` | `.github/garden.svg` |
| `theme` | `dark` |
| `max` | `60` |
| `title` | `owner/repo` |
| `commit` | `true`. Set it to `false` to only generate the file |
| `message` | `Water the garden [skip ci]` |

The SVG only changes when the garden does, so quiet weeks add no commits.

## How it works

repo-garden reads `git log --name-status` with rename detection, then credits every commit to the file's current name. It picks the busiest files and keeps any one kind of plant under 40% of the garden, so a repo full of tests still gets some flowers.

Every plant's shape comes from a hash of its path, so the same repo always grows the same garden. The SVG is hand drawn with plain shapes and CSS animation, and it respects `prefers-reduced-motion`.

See [SECURITY.md](./SECURITY.md) for how it stays safe when you run it on repos you cloned from elsewhere.

## Ideas for later

* A garden for your whole GitHub profile, one plant per repo
* Seasons: autumn colors in November, snow in December
* Weeds for files full of `TODO` comments

Issues and pull requests are welcome.

## Development

```bash
git clone https://github.com/Lottup/repo-garden
cd repo-garden
npm test
node bin/repo-garden.js ~/code/some-repo
```

## License

[MIT](./LICENSE)
