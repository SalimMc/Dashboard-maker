# `data.json`

`data.json` is the only contract between the build (`scripts/`) and the site (`site/`). The build writes it
next to the site files; both pages read it.

## Not configured

```json
{ "configured": false, "engine": "1.0.0", "host": { "repo": "me/my-dashboard", "branch": "main" }, "errors": [] }
```

- `host`: the dashboard repository and its default branch, used by the setup page for its GitHub links.
- `errors`: validation messages when a config file exists but is invalid (empty when there is no file).

## Configured

```jsonc
{
  "configured": true,
  "engine": "1.0.0",                         // engine version (package.json)
  "host": { "repo": "me/my-dashboard", "branch": "main" },
  "generatedAt": "2026-12-11T20:00:00.000Z",
  "target": { "kind": "repo", "repo": "owner/name" },
  "settings": { "title": null, "timezone": "UTC", "hideBots": true },
  "fatal": "…",                              // only when the target could not be prepared; nothing below exists then
  "detection": { … } | null,                 // repositories only, see below
  "people": { "<login>": { "login", "name", "avatar", "url", "bot" } },
  "sections": [
    { "id": "overview", "title": "Overview", "data": { … } },
    { "id": "code", "title": "Code", "error": "message" }   // a failed analyzer
  ]
}
```

### `detection`

```jsonc
{
  "type": "android", "label": "Android app", "confidence": "high",
  "reasons": ["Gradle applies the Android plugin", "AndroidManifest.xml found"],
  "scores": { "android": 10, "ios": 0, … },
  "frameworks": ["Jetpack Compose"],
  "traits": { "database": ["Firebase"], "mvvm": true, "tests": true, "ci": true, "docker": false, "notebooks": 0 },
  "languages": [{ "language": "Kotlin", "files": 734 }],
  "detectedType": "library"                  // only when the config forced another type
}
```

### `people`

Every person seen in commits, pull requests and issues, keyed by identifier. `url` is null for git authors
GitHub could not link to an account; their identifier is then their git name.

### `sections[].data`

Each analyzer documents its output at the top of its file, under "Output":

| Section | File |
|---|---|
| overview, contributors, activity, pull-requests, issues, code | `scripts/analyzers/repo/<id>.js` |
| screens, routes, data-model, game, notebooks | `scripts/analyzers/repo/<id>.js` |
| profile, repositories, languages, contributions | `scripts/analyzers/user/<id>.js` |

Conventions: timestamps are unix seconds unless the field holds an ISO string from the API (`created`,
`pushed`…); weekly series are parallel arrays (`weeks[i]` is the Monday of `values[i]`).

## Compatibility

The site and the build always come from the same engine version (both are deployed together), so
`data.json` can change freely between versions. Only `dashboard.config.json` must stay compatible within a
major version ([versioning.md](versioning.md)).
