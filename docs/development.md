# Development

## Requirements

- Node.js 20 or newer (the workflows use 24). No `npm install`: there are no dependencies.
- Git.

## Build a dashboard locally

```bash
# 1. a config at the root (ignored by git)
cp examples/profile.config.json dashboard.config.json

# 2. build into dist/ (clones go to .work/, reused on the next run)
npm run build

# 3. serve it
npm run serve          # http://localhost:8080
```

Without `GITHUB_TOKEN`, the GitHub API allows 60 requests per hour: lower `limits` in the config for big
repositories, or export a token with no scope (`export GITHUB_TOKEN=…`). The token is read from the
environment only, never from the command line.

To preview the setup page, build without a config (`rm dashboard.config.json && npm run build`).
Options of `scripts/build.js`: see the header of `scripts/lib/args.js`.

## Tests

```bash
npm test
```

`node:test`, no framework. Suites:

| File | Covers |
|---|---|
| `tests/targets.test.js`, `tests/config.test.js` | target parsing, config validation, setup output |
| `tests/detect.test.js` | detection on one fictional repository per type |
| `tests/registry.test.js` | catalog, analyzers and renderers stay in sync; recommendations |
| `tests/lib.test.js` | git log parser, GitHub client (fake fetch), identities, time, histories, options |
| `tests/parsers.test.js` | routes, endpoints, SQL, Prisma, ORM models, Firestore |
| `tests/analyzers.test.js` | pure helpers of every analyzer |
| `tests/integration.test.js` | a real temporary git repository through the context and every repository analyzer, with a fake API |
| `tests/quality.test.js` | the code rules below |

## Code rules

They are enforced by `tests/quality.test.js` where a machine can check them:

1. **Short files**: no `.js`, `.css` or `.html` file over 220 lines. Split by responsibility.
2. **Modular**: one responsibility per module; follow the boundaries in [architecture.md](architecture.md).
3. **Documented**: every JavaScript file starts with a `@file` JSDoc comment explaining its role; every
   export has a JSDoc comment with its parameters and return value. Analyzers document their output.
4. **Tested**: new logic comes with tests. Keep logic in pure exported functions so it can be tested
   without the network or the DOM.
5. **No dependencies, no bundler**: Node built-ins on the build side; plain ES modules and Chart.js (CDN)
   on the site.
6. **Shared code is environment-free**: `site/js/shared/` uses neither the DOM nor Node built-ins.
7. **Safe by default**: escape GitHub data in HTML, never execute analyzed code ([security.md](security.md)).
8. **English** for code, comments and documentation.

## Style

Two-space indentation, single quotes, semicolons, trailing commas in multi-line literals, `const` by default,
arrow functions for short callbacks. Names say what things are (`weeklySeries`, not `ws`).
