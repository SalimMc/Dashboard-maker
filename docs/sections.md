# Sections

Each section is one tab of the dashboard. Its numbers are computed at build time by an analyzer
(`scripts/analyzers/`) and drawn by a renderer (`site/js/sections/`). The exact output of each analyzer is
documented at the top of its file.

Common rules:

- **Merge commits** are left out of per-person counts: they carry no work of their own.
- **Commits are dated when they were written** (author date), not when they reached the default branch.
- **Bots** are hidden from rankings when `settings.hideBots` is on.
- **People** are GitHub logins when GitHub links the commit email to an account, otherwise the git name
  (see `scripts/lib/identities.js`).
- **Charts count per week or per month** (`settings.period`), in UTC. A week starts on `settings.weekStart` (Monday by
  default). "Per week" below means the chosen period.

## Repository sections

| Section | Shows | Sources |
|---|---|---|
| **Overview** | description, topics, license, stars, totals, languages by bytes, detected type with its reasons, frameworks and traits | `GET /repos`, `/languages`, git log |
| **Contributors** | per person: commits, lines added/deleted, PRs opened and merged, issues opened, first and last commit; weekly commits of the 8 most active people | git log, pull requests, issues |
| **Activity** | commits and lines per week, weekday × hour heatmap in `settings.timezone`, active days, busiest day, 15 latest commits | git log |
| **Pull requests** | open / draft / merged / closed counts, median time to merge, opened and merged per week, open PRs, top mergers | `GET /pulls` |
| **Issues** | open / completed / not planned, median time to close, opened and closed per week, labels, open issues | `GET /issues` |
| **Code** | source files and lines, share of test code, lines per language and per folder, biggest files, **hotspots** | clone, git log |
| **Screens** | screen + ViewModel units grouped by feature, with creator, size, commits and tests | clone, git log |
| **Routes & API** | pages and API routes from file-based routing, endpoints declared in code | clone |
| **Data model** | database technologies, entities with fields, Firestore collections, migrations over time | clone, git log |
| **Game content** | engine, scenes, scripts per language, assets per category with sizes | clone, git log |
| **Notebooks** | notebooks with their cells and kernel, data files per format | clone, git log |

### Hotspots

A file's heat is the sum over the commits touching it of `0.5 ^ (age in days / 30)`: a commit today counts
1, a commit 30 days ago 0.5, 60 days ago 0.25. The score is the heat as a percentage of the hottest file.
Hot files change often *and* recently: they deserve the most care.

### Folders

The "Lines per folder" chart starts where the code branches out: from the root, it goes down while one
subfolder holds 80% of the production lines. In an Android app it lands on
`app/src/main/java/com/company/app/`, so the bars are `ui`, `model`, `data`… instead of a single `app`.

### Screens

A screen is `<Key><Suffix>.<ext>` with a UI suffix (`Screen`, `Fragment`, `Activity`, `Page`,
`ViewController`, or `View` for Swift); its ViewModel is `<Key>ViewModel.<ext>`. The feature is the folder
after `ui/` when there is one, otherwise the screen's parent folder. Test files whose name starts with the
key are counted as its tests.

### Routes & API

File-based conventions: Next.js (app and pages routers), SvelteKit, Nuxt, Remix flat routes, Astro.
Declarations in code: Express-like routers, Flask, FastAPI, Django `urls.py`, Spring mappings, Ktor routing,
Laravel. At most 800 source files are scanned and 500 endpoints kept.

Recommended for full-stack and back-end projects, and for front ends that use a framework: a plain HTML site
has no routes to find. When nothing is found, the tab shows a single explanation instead of empty tables.

### Data model

Prisma models, SQL `CREATE TABLE`, Django and SQLAlchemy models, Room and JPA `@Entity` classes, Mongoose
models. Firestore collections are counted from `collection("name")` calls, including names passed through
upper-case string constants (`collection(USERS)` with `const val USERS = "users"`).

## Group sections

A group dashboard (several repositories, or every repository of a person or organization) shows:

| Section | Shows | Sources |
|---|---|---|
| **Projects** | totals; one row per repository with its detected type, language, commits, people, open PRs and issues, lines and last commit; commits per week stacked by repository; repositories that could not be analyzed and why | each member |
| **Contributors, Activity, Pull requests, Issues, Code, Trends** | the repository sections above, computed on all members together | every member merged |
| **By repository** | one page per repository, with its own sub-pages: Overview, Contributors, Activity, Pull requests, Issues, Code, and Screens, Routes & API, Data model, Game content or Notebooks when it has some | that member only |

Which sub-pages a repository has is set by `repoSections` ([configuration.md](configuration.md#keys)), by default the
ones recommended for its type. Switching to another repository keeps the same sub-page open. When a group has a single
repository, the sub-pages that would repeat the group-wide tabs are left out.

How members are merged (`scripts/lib/group-context.js`): file paths start with their repository
(`owner/name/src/a.kt`), so hotspots, biggest files and folders compare repositories (the Code folders chart
usually shows one bar per repository); a person is the same GitHub login in every repository; stars, forks and
watchers are summed. Each member reads at most 500 commits from the API to link authors to accounts (3000 for
a single repository) to keep big groups within the API quota. Star dates are not read for groups: the Trends
stars chart comes from the daily snapshots.

## Trends (repositories, groups and profiles)

| Part | Shows | Sources |
|---|---|---|
| **KPIs** | today's value of each metric, with its change over about 30 days | daily snapshots |
| **Rebuilt series** (repository, group) | lines of production code and tests per week, open pull requests and issues, contributors so far, stars (up to 1000) | commits, pull requests, issues, star dates |
| **Rebuilt series** (profile) | repositories created so far, own and forks | `/users/{login}/repos` |
| **Snapshot charts** | one chart per metric that changed (watchers, followers…) | `history.json` ([workflows.md](workflows.md#history)) |

Rebuilt series are complete from the first build. Lines are rebuilt **backwards** from today's count, minus the
net changes of later commits, so levels stay right even when `limits.commits` cuts the history (weeks before
the cut are flat). Open pull requests and issues only count the `limits.pulls` / `limits.issues` most recent
ones. Snapshot metrics start at the first build that includes the section.

## Profile sections

| Section | Shows | Sources |
|---|---|---|
| **Profile** | avatar, bio, company, location, followers, public repositories, stars and forks earned | `GET /users`, `/users/{login}/repos` |
| **Repositories** | most starred (forks excluded), recently pushed, repositories created per year, topics | `/users/{login}/repos` |
| **Languages** | main language of every repository; bytes per language of the 15 most recently pushed | `/repos/{repo}/languages` |
| **Contributions** | contribution calendar of the last year, totals per kind, streaks | GraphQL `contributionsCollection` (public events of the last 90 days without a token) |
