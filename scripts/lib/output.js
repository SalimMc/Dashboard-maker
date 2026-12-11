/**
 * @file Build output: the config file reader and the writer of the published folder (site files + data.json).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Root folder of the engine (this repository), whatever the current directory is. */
export const ENGINE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Engine version, from package.json.
 * @returns {string} Semantic version such as "1.0.0".
 */
export function engineVersion() {
  return JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, 'package.json'), 'utf8')).version;
}

/**
 * Reads the config file without validating its content.
 * A missing or blank file means "not configured yet": the setup page is published.
 * @param {string} file - Path of dashboard.config.json.
 * @returns {{state: 'missing'} | {state: 'invalid', error: string} | {state: 'ok', value: unknown}} What was found.
 */
export function readConfigFile(file) {
  if (!fs.existsSync(file)) return { state: 'missing' };
  const text = fs.readFileSync(file, 'utf8');
  if (!text.trim()) return { state: 'missing' };
  try {
    return { state: 'ok', value: JSON.parse(text) };
  } catch (err) {
    return { state: 'invalid', error: `dashboard.config.json is not valid JSON: ${err.message}` };
  }
}

/**
 * Creates the output folder with a fresh copy of the site.
 * @param {string} out - Output folder (emptied first).
 * @returns {void}
 */
export function copySite(out) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(ENGINE_ROOT, 'site'), out, { recursive: true });
  fs.writeFileSync(path.join(out, '.nojekyll'), ''); // serve files as they are, no Jekyll processing
}

/**
 * Writes data.json into the output folder.
 * @param {string} out - Output folder.
 * @param {object} data - Dashboard data (see docs/data-format.md).
 * @returns {string} Path of the written file.
 */
export function writeData(out, data) {
  const file = path.join(out, 'data.json');
  fs.writeFileSync(file, JSON.stringify(data));
  return file;
}
