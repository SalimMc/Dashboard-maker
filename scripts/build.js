/**
 * @file Entry point of the build, run by the reusable workflow (and locally with `npm run build`).
 *
 *   1. Copy site/ to the output folder.
 *   2. Read dashboard.config.json from the dashboard repository.
 *      - missing or blank   -> data.json says "not configured": the site shows the setup page.
 *      - invalid            -> same, with the error messages, so the person can fix the file.
 *      - valid              -> build the dashboard data (scripts/lib/dashboard.js).
 *   3. Write data.json, and with --history the updated history.json (snapshots of the Trends section).
 * Errors are reported as GitHub Actions annotations (::error::) and on the published page; the job still
 * succeeds so that the page explaining the problem gets deployed.
 *
 * Options: see scripts/lib/args.js.
 */

import { parseArgs } from './lib/args.js';
import { buildDashboard } from './lib/dashboard.js';
import { copySite, engineVersion, readConfigFile, writeData } from './lib/output.js';
import { readHistoryFile, writeHistoryFile } from './lib/snapshots.js';
import { normalizeConfig } from '../site/js/shared/config.js';

/**
 * Prints an error as a GitHub Actions annotation (plain text elsewhere).
 * @param {string} message - Error message.
 * @returns {void}
 */
function annotate(message) {
  console.log(process.env.GITHUB_ACTIONS ? `::error title=Dashboard::${message.replace(/\n/g, '%0A')}` : `Error: ${message}`);
}

/**
 * Runs the build.
 * @returns {Promise<void>} Resolves when data.json is written.
 */
async function main() {
  const opts = parseArgs(process.argv.slice(2), process.env);
  const engine = engineVersion();
  const host = { repo: opts.hostRepo, branch: opts.hostBranch };
  copySite(opts.out);

  const file = readConfigFile(opts.config);
  if (file.state === 'missing') {
    writeData(opts.out, { configured: false, engine, host, errors: [] });
    console.log(`No ${opts.config}: published the setup page.`);
    return;
  }
  const { ok, errors, config } = file.state === 'ok' ? normalizeConfig(file.value) : { ok: false, errors: [file.error] };
  if (!ok) {
    errors.forEach(annotate);
    writeData(opts.out, { configured: false, engine, host, errors });
    return;
  }
  const history = readHistoryFile(opts.history, config.target);
  const data = await buildDashboard(config, { token: opts.token, workDir: opts.work, host, engine, history, log: console.log });
  const trends = data.sections?.find((s) => s.id === 'trends' && s.data);
  if (opts.history && trends) {
    writeHistoryFile(opts.history, config.target, trends.data.snapshots);
    console.log(`History: ${trends.data.snapshots.length} snapshots (${history.length} before this build)`);
  }
  if (data.fatal) annotate(data.fatal);
  for (const s of data.sections || []) if (s.error) annotate(`Section "${s.id}" failed: ${s.error}`);
  console.log(`Wrote ${writeData(opts.out, data)}`);
}

main().catch((err) => {
  annotate(err.stack || err.message);
  process.exit(1);
});
