/**
 * @file "Data model" section for projects with a database.
 *
 * Entities come from schema files (Prisma, SQL) and from models in code (Django, SQLAlchemy, Room, JPA,
 * Mongoose); collections from Firestore calls; migrations from files in migrations/ folders.
 *
 * Output:
 *   { technologies: [string] (from the detection),
 *     entities: [{ name, source, file, fields: [{ name, type }] }],
 *     collections: [{ name, refs, files }] (Firestore, most referenced first),
 *     migrations: { count, weeks: [YYYY-MM-DD], added: [number], latest: [{ file, created, creator }] } }
 */

import { prismaModels, sqlTables } from '../../lib/schema/declarative.js';
import { firestoreCollections, jvmEntities, mongooseModels, pythonModels, stringConstants } from '../../lib/schema/orm.js';
import { periodSeries } from '../../lib/time.js';
import { isTestPath } from '../../../site/js/shared/languages.js';

const MAX_SCANNED = 1500;
const MIGRATION = /(^|\/)(migrations?|db\/migrate|migrate)\/[^/]+\.(sql|py|rb|php|js|ts|kt|java|go)$/;

/**
 * Picks the entity readers that apply to a file.
 * @param {string} path - Repository-relative path.
 * @returns {((text: string) => object[])[]} Readers.
 */
export function readersFor(path) {
  if (/\.prisma$/.test(path)) return [prismaModels];
  if (/\.sql$/.test(path)) return [sqlTables];
  if (/\.py$/.test(path)) return [pythonModels];
  if (/\.(kt|java)$/.test(path)) return [jvmEntities];
  if (/\.(m|c)?[jt]s$/.test(path)) return [mongooseModels];
  return [];
}

/**
 * Builds the data model section.
 * @param {object} ctx - Repository context.
 * @param {object} detection - Detection result (for the technology list).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const paths = ctx.ownFiles().filter((p) => !isTestPath(p));
  const entities = [];
  const collections = new Map();
  const sources = paths.filter((p) => /\.(prisma|sql|py|kt|java|m?[jt]s|cjs|dart|swift)$/.test(p))
    .filter((p) => !MIGRATION.test(p) || /\.sql$/.test(p)) // migration code repeats the models
    .slice(0, MAX_SCANNED)
    .map((file) => ({ file, text: ctx.readText(file) }))
    .filter((s) => s.text);
  const constants = Object.assign({}, ...sources.map((s) => stringConstants(s.text)));
  for (const { file, text } of sources) {
    for (const read of readersFor(file)) for (const e of read(text)) entities.push({ ...e, file });
    for (const name of firestoreCollections(text, constants)) {
      const c = collections.get(name) || collections.set(name, { name, refs: 0, files: new Set() }).get(name);
      c.refs++;
      c.files.add(file);
    }
  }
  const histories = await ctx.histories();
  const migrations = paths.filter((p) => MIGRATION.test(p))
    .map((file) => ({ file, created: histories.get(file)?.created ?? null, creator: histories.get(file)?.creator ?? null }));
  const dated = migrations.filter((m) => m.created);
  const series = periodSeries(dated.map((m) => ({ t: m.created })), {}, ctx.period);
  return {
    technologies: detection?.traits?.database || [],
    entities: entities.slice(0, 300),
    collections: [...collections.values()].map((c) => ({ name: c.name, refs: c.refs, files: c.files.size })).sort((a, b) => b.refs - a.refs),
    migrations: {
      count: migrations.length,
      weeks: series.map((p) => p.start),
      added: series.map((p) => p.v),
      latest: dated.sort((a, b) => b.created - a.created).slice(0, 15),
    },
  };
}
