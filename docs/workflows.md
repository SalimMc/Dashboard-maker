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
  contents: write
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
| `config-path` | `dashboard.config.json` | Config file in the caller's repository. The newest file of `dashboard-configs/` next to it wins ([configuration.md](configuration.md#where-the-build-finds-it)). |

Jobs, each with only the permissions it needs:

| Job | Permissions | Does |
|---|---|---|
| **build** | `contents: read` | check out the caller's repository into `host/` and the engine into `engine/` (both without persisted credentials), set up Node 24, read the history ([below](#history)), run `node engine/scripts/build.js --out public --history history/history.json`, upload `public/` as the Pages artifact and `history.json` as the `dashboard-history` artifact (kept one day) |
| **save-history** | the caller's | only when the build produced `history.json`: commit it to the `data` branch and push. A few shell lines, no engine code |
| **deploy** | `pages: write`, `id-token: write` | `actions/configure-pages` then `actions/deploy-pages` into the `github-pages` environment |

All engine code runs in **build**, whose token cannot write anything, even to the dashboard repository. The
only job able to write runs no code from the engine or from the analyzed repository.

Why `engine-ref` exists: a called workflow cannot know which ref it was called with, so it cannot check out
"its own" code by itself. The default is set to the major tag the file is published under (see
[versioning.md](versioning.md)).

### Permissions

| Permission | Why |
|---|---|
| `contents: write` | check out the caller's repository (build, read-only); push `history.json` to its `data` branch (save-history only). With `contents: read`, everything works except the history |
| `pages: write` | deploy to Pages |
| `id-token: write` | required by `actions/deploy-pages` to prove the deployment's origin |

The caller grants the union of what its jobs need; the build and deploy jobs of `build.yml` then narrow it down.
`save-history` declares nothing and gets what the caller grants: GitHub refuses to start the whole workflow when
a job asks for more than that, and dashboards created before v1.1.0 grant `contents: read`
(`tests/workflows.test.js` checks that no job asks for more than they do). The analyzed
repository needs no permission at all: it is public and only read.

### History

The Trends section saves one snapshot per day (stars, open issues, lines of code, followers…) for the whole dashboard and
for each repository, and the Achievements section the day of each level reached, in `history.json` on a `data` branch **of the dashboard repository**, created by the first build. Nothing is
written to the engine, to the starter or to the analyzed repository.

- *Read* (build job): `history.json` of the `data` branch through the contents API; none on the first build. When GitHub
  answers with an error, the dashboard is built without history and nothing is saved, so that the file is never replaced by an empty one.
- *Build*: `--history history/history.json` reads the previous snapshots and writes them back with today's
  (the last build of a day replaces the earlier one). The snapshots of another target are ignored.
- *Save* (save-history job): fetch `data` (or start an orphan branch), replace `history.json`, commit as
  `github-actions[bot]` and push, only when the file changed. The push is never forced; when it fails (missing
  `contents: write`, or a concurrent push) the dashboard is deployed anyway, a warning explains it, and the next
  build tries again.

The token is passed per command with `http.extraheader`, never stored in `.git/config`. Pushes made with
the automatic token start no workflow, so saving the history cannot loop. Without the Trends and Achievements sections, no
branch is created. Format of the file: [data-format.md](data-format.md#history-file).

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
