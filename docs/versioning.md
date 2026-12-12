# Versioning and releases

Dashboard repositories call the engine with a **major version tag**:

```yaml
uses: SalimMc/Dashboard-maker/.github/workflows/build.yml@v1
```

`v1` is a *moving* tag: it always points to the latest release of major version 1. Moving it is how every
dashboard receives a new version at its next build, without any change on its side.

## What may change within a major version

| May change in v1 | Needs v2 |
|---|---|
| new sections, new detection rules, new frameworks | removing or renaming a config key or a section id |
| new optional config keys | changing the meaning of an existing key |
| `data.json` (site and build ship together) | changing the inputs of the reusable workflows incompatibly |
| look and feel of the site | requiring new permissions from callers |

## Releasing

1. Develop on `main`. `main` is never used by dashboards, so it may be broken for a while.
2. When it is ready: tests pass (`npm test`), a local build of a repository and a profile works. After moving
   `v1` (step 4), check that the next run of a real dashboard succeeds: a workflow that GitHub refuses to start
   shows nothing in the engine's own tests.
3. Bump `version` in `package.json` (semantic versioning), commit.
4. Tag the exact version and move the major tag:

   ```bash
   git tag v1.2.0
   git tag -f v1
   git push origin v1.2.0
   git push -f origin v1
   ```

   Every dashboard picks the release up at its next build (two hours at most with the refresh loop).

## Starting v2

1. In `.github/workflows/build.yml` and `refresh.yml`, change the default of `engine-ref` to `v2`.
2. Bump `CONFIG_VERSION` in `site/js/shared/config.js` if the config format changed, and accept or migrate
   version 1 files where possible.
3. Tag `v2.0.0` and `v2`. Update the starter to call `@v2`.

Dashboards on `@v1` keep working on the last v1 release, until their owner switches.
