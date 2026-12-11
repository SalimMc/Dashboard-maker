# Project types and detection

The project type decides which project-specific sections are recommended. It is detected by
[`site/js/shared/detect.js`](../site/js/shared/detect.js) from two inputs:

- **every path** of the repository (from the clone in the build, from the Git Trees API on the setup page);
- **the content of a few manifest files** (`package.json`, `build.gradle(.kts)`, `pom.xml`,
  `requirements*.txt`, `pyproject.toml`, `Gemfile`, `composer.json`, `go.mod`, `Cargo.toml`, `pubspec.yaml`…),
  at most 15, at most 3 folders deep, shallowest first (`manifestPaths()` in `frameworks.js`).

Dependency and build folders (`node_modules/`, `vendor/`, `dist/`, `build/`, `Pods/`…) and lock files are
ignored everywhere (`isIgnoredPath()` in `languages.js`).

## How the vote works

Each rule of `RULES` adds a weight to one type when it matches. The type with the highest total wins; ties
go to the type listed first in `project-types.js`. "Library" always gets 1 point, so it wins when
nothing else matched; packages and command-line tools also earn it points, but only when no application
framework (front end, server, game, mobile, data) was found, so a Flask app with a `[project.scripts]` entry
stays a back end.

| Type (`projectType`) | Main signals (weight) |
|---|---|
| `android` | Gradle applies the Android plugin (6), `AndroidManifest.xml` (4), Flutter (3) |
| `ios` | `.xcodeproj` / `.xcworkspace` (6), `Package.swift` (3), 3+ Swift files (2) |
| `web-fullstack` | Next.js, Nuxt, SvelteKit or Remix (7); also front end ≥ 5 **and** back end ≥ 5 |
| `web-frontend` | React, Vue, Svelte, Angular, Solid, Preact, Astro (5), HTML + CSS files (2) |
| `web-backend` | Express, Fastify, Koa, NestJS, Django, Flask, FastAPI, Spring Boot, Ktor, Rails, Sinatra, Laravel, Symfony, Gin, Echo, Fiber, Actix, Axum (5), `manage.py` (3) |
| `game` | Unity, Godot or Unreal project files (8), libGDX, LWJGL, Pygame, Phaser or Bevy (6), scene files (2) |
| `data-science` | notebooks (3), 5+ notebooks (3), pandas / NumPy / scikit-learn / PyTorch / TensorFlow (3) |
| `library` | command-line entry point: `[project.scripts]` / `console_scripts`, `"bin"` in `package.json`, `[[bin]]` in `Cargo.toml` (3); package manifest: `[project]` or `setup(` in Python, `[package]` in Cargo, a `.gemspec` (2); fallback (1) |

**Confidence**: high from 6 points, medium from 3, low below.

The person can always override the type, on the setup page or with `projectType` in the config. The
dashboard then shows both the chosen and the detected type.

## Traits

Traits are facts independent of the type ([`traits.js`](../site/js/shared/traits.js)):

| Trait | Detected from | Enables |
|---|---|---|
| `database` | Prisma schema, `.sql` files, `migrations/` folders, Firebase files or SDK, Room, MongoDB, PostgreSQL, MySQL, SQLite, Supabase, SQLAlchemy, Sequelize, TypeORM, Drizzle, Django ORM, JPA | **Data model** |
| `mvvm` | any `*ViewModel.(kt|java|swift|dart|ts|cs)` file | **Screens** |
| `tests` | test folders and test file names of the common ecosystems | shown on Overview |
| `ci` | `.github/workflows/`, GitLab CI, CircleCI, Jenkins, Travis, Azure | shown on Overview |
| `docker` | `Dockerfile`, compose files | shown on Overview |
| `notebooks` | number of `.ipynb` files | **Notebooks** |

## Recommended sections

Generic sections (Overview, Contributors, Activity, Pull requests, Issues, Code) are always recommended.
Project-specific ones follow `recommended()` in [`sections.js`](../site/js/shared/sections.js):

| Section | Recommended when |
|---|---|
| Screens | type is `android` or `ios`, or the `mvvm` trait |
| Routes & API | type starts with `web-` |
| Data model | at least one database technology |
| Game content | type is `game` |
| Notebooks | type is `data-science`, or the repository has notebooks |

## Adding a type or a framework

- A framework: add an entry to `FRAMEWORKS` in `frameworks.js` with its `kind`. Existing rules already score
  every kind.
- A type: add it to `PROJECT_TYPES`, add rules to `RULES`, decide which sections it recommends, and add a
  fixture to `tests/detect.test.js`.
