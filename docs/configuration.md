# Configuration: `dashboard.config.json`

The config file sits at the root of your dashboard repository. It is validated by
[`site/js/shared/config.js`](../site/js/shared/config.js), the same module the setup page uses to write it.

- **Missing or blank file**: the build publishes the setup page.
- **Invalid file**: the build publishes the setup page with the list of problems, and adds them as
  annotations on the workflow run. Nothing is guessed: every mistake is reported at once.
- **Valid file**: the build publishes the dashboard.

## Complete example

```json
{
  "version": 1,
  "target": { "kind": "repo", "repo": "owner/name" },
  "projectType": "web-fullstack",
  "sections": ["overview", "contributors", "activity", "pull-requests", "issues", "code", "routes", "data-model"],
  "settings": { "title": "My project", "timezone": "Europe/Paris", "hideBots": true },
  "limits": { "commits": 20000, "pulls": 1000, "issues": 1000, "repoSizeMb": 1500, "repos": 300 }
}
```

More examples: [`examples/`](../examples).

## Keys

| Key | Required | Default | Meaning |
|---|---|---|---|
| `version` | no | `1` | Version of the config format. Only `1` exists. |
| `target` | **yes** | | What the dashboard is about, see below. |
| `projectType` | no | detected | Forces the project type (repositories only). One of the ids in [project-types.md](project-types.md). |
| `sections` | no | recommended | Tabs to show, in this order. Without it, the sections recommended for the detected type are shown. |
| `settings.title` | no | the target | Title in the top bar and the browser tab (120 characters at most). |
| `settings.timezone` | no | `UTC` | IANA time zone (`Europe/Zurich`) used for "when people commit". |
| `settings.hideBots` | no | `true` | Leaves bots (Dependabot, Renovate, `*[bot]`) out of rankings and charts. |
| `limits.commits` | no | `20000` | Most recent commits analyzed. Older commits are ignored. |
| `limits.pulls` | no | `1000` | Most recent pull requests read from the API. |
| `limits.issues` | no | `1000` | Most recent issues read from the API (the API mixes in pull requests, which are then dropped). |
| `limits.repoSizeMb` | no | `1500` | Repositories bigger than this are refused instead of cloned. |
| `limits.repos` | no | `300` | Repositories of a profile read from the API. |

Unknown keys in `settings` are ignored; unknown keys in `limits` are errors (they usually are typos).

## `target`

Two forms are accepted:

```json
{ "target": { "kind": "repo", "repo": "owner/name" } }
{ "target": { "kind": "user", "login": "name" } }
```

or simply a link or name, parsed like the setup page does:

```json
{ "target": "https://github.com/owner/name" }
{ "target": "octocat" }
```

`user` works for people and organizations. The target must be public: the build reads it with the
automatic `GITHUB_TOKEN`, which cannot see private repositories of other accounts.

## `sections`

| Target | Section ids |
|---|---|
| `repo` | `overview`, `contributors`, `activity`, `pull-requests`, `issues`, `code`, `screens`, `routes`, `data-model`, `game`, `notebooks`, `trends` |
| `user` | `profile`, `repositories`, `languages`, `contributions`, `trends` |

A section of the wrong target kind is an error. What each one shows: [sections.md](sections.md).
