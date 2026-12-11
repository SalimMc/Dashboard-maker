# Workflows

The engine ships two **reusable workflows** (`on: workflow_call`). A dashboard repository calls them from
its own workflows; they then run in the dashboard repository, with its token and permissions.

## `build.yml`: build and deploy

Caller (in the starter, `.github/workflows/dashboard.yml`):

```yaml
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  dashboard:
    uses: SalimMc/Dashboard-maker/.github/workflows/build.yml@v1
```

| Input | Default | Meaning |
|---|---|---|
| `engine-ref` | `v1` | Engine version to check out. Keep it equal to the ref after `@`. |
| `engine-repository` | `SalimMc/Dashboard-maker` | Engine repository; change it only to run a fork of the engine. |
| `config-path` | `dashboard.config.json` | Config file in the caller's repository. |

Jobs:

1. **build**: check out the caller's repository into `host/` and the engine into `engine/` (both without
   persisted credentials), set up Node 24, run `node engine/scripts/build.js --out public`, upload `public/`
   as the Pages artifact.
2. **deploy**: `actions/deploy-pages` into the `github-pages` environment.

Why `engine-ref` exists: a called workflow cannot know which ref it was called with, so it cannot check out
"its own" code by itself. The default is set to the major tag the file is published under (see
[versioning.md](versioning.md)).

### Permissions

| Permission | Why |
|---|---|
| `contents: read` | check out the caller's repository |
| `pages: write` | deploy to Pages |
| `id-token: write` | required by `actions/deploy-pages` to prove the deployment's origin |

The analyzed repository needs no permission at all: it is public and only read.

## `refresh.yml`: rebuild loop

GitHub delays or drops `schedule` runs (often down to one a day) and disables them after 60 days without a
commit. So the rhythm does not rely on cron: each run **waits**, **starts the build workflow**, then
**starts itself again** with `workflow_dispatch`, which the automatic token is allowed to trigger.

Caller (in the starter, `.github/workflows/refresh.yml`):

```yaml
on:
  push:
    branches: [main]
  schedule:
    - cron: '23 5 * * *'   # restarts the loop if it ever stopped
  workflow_dispatch:
permissions:
  actions: write
concurrency:
  group: refresh
  cancel-in-progress: false
jobs:
  refresh:
    uses: SalimMc/Dashboard-maker/.github/workflows/refresh.yml@v1
```

| Input | Default | Meaning |
|---|---|---|
| `interval-minutes` | `120` | Minutes between builds, clamped to 5–340 (a job lasts 6 hours at most). |
| `build-workflow` | `dashboard.yml` | File name of the caller's build workflow. |
| `refresh-workflow` | `refresh.yml` | File name of the caller's refresh workflow. |

**Exactly one loop is alive**: with `cancel-in-progress: false`, a concurrency group keeps one running run
and one pending run, and a newer pending run replaces the older one. Pushes and crons therefore never reset
the timer of a running loop, and they revive the loop if it stopped (a failed dispatch, an outage).

The waiting job uses Actions minutes, which are free and unlimited on public repositories.

## `ci.yml`

Runs `npm test` on every push and pull request of the engine.
