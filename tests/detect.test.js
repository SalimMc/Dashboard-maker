/**
 * @file Tests of the project type detection (site/js/shared/detect.js, frameworks.js, traits.js) on small
 * fictional repositories, one per supported type.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectProject } from '../site/js/shared/detect.js';
import { manifestPaths } from '../site/js/shared/frameworks.js';
import { isIgnoredPath } from '../site/js/shared/languages.js';

const pkg = (deps) => JSON.stringify({ dependencies: deps });

/**
 * Detects a fictional project.
 * @param {string[]} paths - Repository paths.
 * @param {Record<string, string>} [manifests] - Manifest contents.
 * @returns {object} Detection result.
 */
const detect = (paths, manifests = {}) => detectProject({ paths, manifests });

test('Android MVVM app with Firebase', () => {
  const d = detect(['app/build.gradle.kts', 'app/src/main/AndroidManifest.xml', 'app/src/main/java/a/ui/home/HomeScreen.kt',
    'app/src/main/java/a/ui/home/HomeViewModel.kt', 'app/google-services.json', 'app/src/test/java/a/HomeViewModelTest.kt', '.github/workflows/ci.yml'],
  { 'app/build.gradle.kts': 'plugins { id("com.android.application") }\nimplementation("androidx.compose.ui:ui")' });
  assert.equal(d.type, 'android');
  assert.equal(d.confidence, 'high');
  assert.deepEqual(d.frameworks, ['Jetpack Compose']);
  assert.ok(d.traits.mvvm && d.traits.tests && d.traits.ci);
  assert.deepEqual(d.traits.database, ['Firebase']);
});

test('Next.js app is full stack', () => {
  const d = detect(['package.json', 'app/page.tsx', 'app/api/users/route.ts', 'prisma/schema.prisma'], { 'package.json': pkg({ next: '15', react: '19' }) });
  assert.equal(d.type, 'web-fullstack');
  assert.ok(d.traits.database.includes('Prisma'));
});

test('React alone is a front end, Express alone a back end, both together full stack', () => {
  assert.equal(detect(['package.json', 'src/App.jsx'], { 'package.json': pkg({ react: '19' }) }).type, 'web-frontend');
  assert.equal(detect(['package.json', 'server.js'], { 'package.json': pkg({ express: '5' }) }).type, 'web-backend');
  const both = detect(['client/package.json', 'server/package.json'], { 'client/package.json': pkg({ vue: '3' }), 'server/package.json': pkg({ express: '5', pg: '8' }) });
  assert.equal(both.type, 'web-fullstack');
  assert.ok(both.traits.database.includes('PostgreSQL'));
});

test('Django back end with its ORM', () => {
  const d = detect(['manage.py', 'requirements.txt', 'shop/models.py', 'shop/urls.py'], { 'requirements.txt': 'Django==5.0\npsycopg[binary]\n' });
  assert.equal(d.type, 'web-backend');
  assert.ok(d.traits.database.includes('Django ORM'));
});

test('games: Unity, Godot, libGDX, Pygame', () => {
  assert.equal(detect(['ProjectSettings/ProjectVersion.txt', 'Assets/Scenes/Main.unity', 'Assets/Scripts/Player.cs']).type, 'game');
  assert.equal(detect(['project.godot', 'scenes/level.tscn']).type, 'game');
  assert.equal(detect(['build.gradle', 'core/src/Game.java'], { 'build.gradle': 'api "com.badlogicgames.gdx:gdx:$gdxVersion"' }).type, 'game');
  assert.equal(detect(['main.py', 'requirements.txt'], { 'requirements.txt': 'pygame==2.5\n' }).type, 'game');
});

test('notebooks and data libraries mean data science', () => {
  const d = detect(['analysis.ipynb', 'train.ipynb', 'requirements.txt', 'data/x.csv'], { 'requirements.txt': 'pandas\nscikit-learn\n' });
  assert.equal(d.type, 'data-science');
  assert.equal(d.traits.notebooks, 2);
});

test('iOS app', () => {
  assert.equal(detect(['App.xcodeproj/project.pbxproj', 'App/ContentView.swift', 'App/AppViewModel.swift']).type, 'ios');
});

test('anything else is a library with low confidence', () => {
  const d = detect(['src/lib.rs', 'README.md']);
  assert.equal(d.type, 'library');
  assert.equal(d.confidence, 'low');
  assert.deepEqual(d.languages, [{ language: 'Rust', files: 1 }]);
});

test('a package with a command-line entry point is a tool, even when it ships HTML and CSS', () => {
  const paths = ['pyproject.toml', 'tool/cli.py', 'tool/site/template.html', 'tool/site/css/a.css'];
  const d = detect(paths, { 'pyproject.toml': '[project]\nname = "tool"\n\n[project.scripts]\ntool = "tool.cli:main"\n' });
  assert.equal(d.type, 'library');
  assert.equal(d.confidence, 'high');
});

test('package rules never override an application framework', () => {
  const d = detect(['pyproject.toml', 'app.py'], { 'pyproject.toml': '[project]\ndependencies = [\n  "flask>=3",\n]\n[project.scripts]\nrun = "app:main"\n' });
  assert.equal(d.type, 'web-backend');
});

test('dependencies and build output never count', () => {
  const d = detect(['index.js', 'node_modules/react/index.js', 'node_modules/x/a.ipynb', 'dist/app.min.js']);
  assert.equal(d.traits.notebooks, 0);
  assert.deepEqual(d.languages, [{ language: 'JavaScript', files: 1 }]);
});

test('manifestPaths keeps shallow manifests outside dependency folders', () => {
  const paths = ['package.json', 'node_modules/a/package.json', 'a/b/c/d/e/package.json', 'app/build.gradle.kts', 'README.md'];
  assert.deepEqual(manifestPaths(paths, isIgnoredPath), ['package.json', 'app/build.gradle.kts']);
});
