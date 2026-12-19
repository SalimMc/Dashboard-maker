# Dashboard-maker

Build a dashboard for **any public GitHub repository, profile or group of repositories** (a list, or a whole
organization), hosted for free on GitHub Pages and
refreshed automatically by GitHub Actions. No server, no database, no secret.

The dashboard adapts to the project: it detects what kind of project the repository is (about 70 types: Android app,
web front end or back end, game, data science, course notes, command-line tool…) and adds the sections that make
sense for it, such as **Screens** for an MVVM mobile app, **Routes & API** for a website, **Data model** when
there is a database, or **Game content** for a game. A profile gets its own dashboard: repositories,
languages and contribution calendar. Each visitor reads it in English, French, Spanish, Czech or Arabic, in one of 21 themes, light or
dark. A **second screen** mode turns it into a page to leave open next to the code: what happens on GitHub now, the state of
the checks, the pull requests to review, a focus timer. A **playlist** of YouTube lives, videos and channels, chosen in the setup, plays on every page.

## Create your dashboard

1. Create a repository from the template **[Dashboard-starter](https://github.com/SalimMc/Dashboard-starter)**
   (**Use this template**, keep it public).
2. **Settings → Pages → Source: GitHub Actions**.
3. **Actions → Build dashboard → Run workflow**, then open your site: it shows a setup page.
4. Paste a repository link, a profile or organization link, or several repository links, choose what to show, click
   **Save on GitHub**, then **Commit changes**.

A few minutes later your dashboard is live, and it rebuilds every two hours. Step by step, with
troubleshooting: [docs/getting-started.md](docs/getting-started.md).

## What it shows

| For a repository | For a group of repositories | For a profile |
|---|---|---|
| Overview, Contributors, Activity, Pull requests, Issues, Code (hotspots, languages, folders), Badges, Trends | Projects (one row per repository), then Contributors, Activity, Pull requests, Issues, Code, Badges and Trends over all of them; for a person, a Profile page with their work and their achievements | Profile, Repositories, Languages, Contributions, Trends |
| plus, depending on the project: Screens, Routes & API, Data model, Game content, Notebooks, Courses, Components, Versions, Infrastructure, Documents, Exercises, Gallery | plus **By repository**: the pages of each one, with the tabs its code calls for | |

Details: [docs/sections.md](docs/sections.md). Configuration reference:
[docs/configuration.md](docs/configuration.md).

## How it works

Your dashboard repository contains only two short workflows and its configuration (`dashboard-configs/`). Its workflow calls
this repository's reusable workflow (`build.yml@v1`), which checks out this engine, clones the target
read-only, analyzes it, and deploys the static site to your Pages. Everything runs with your repository's own
automatic token. Read [docs/architecture.md](docs/architecture.md) and
[docs/decisions.md](docs/decisions.md).

## Developing the engine

```bash
cp examples/profile.config.json dashboard.config.json
npm run build && npm run serve   # http://localhost:8080
npm test
```

No dependencies to install (Node 20+). Code rules, tests and layout: [docs/development.md](docs/development.md).
All documentation: [docs/](docs/README.md).
