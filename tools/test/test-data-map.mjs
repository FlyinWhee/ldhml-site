// The map of our data model (docs/data-map/model.mjs) says what the database really is (owner, 2026-12-29: "to be maintained"). A new table, column,
// link or migration that is not on the map fails here; so does a map that was changed and not built again. Node 22.5+.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { makeD1 } from './d1-shim.mjs';
import { TABLES, SUPPORT, DRAWINGS, CHANGES, FEATURES } from '../../docs/data-map/model.mjs';
import { FILES, markdown, page, layoutProblems } from '../../docs/data-map/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), dir = path.join(root, 'tools/migrations'), db = (await makeD1(dir)).raw, all = (q) => db.prepare(q).all();
const HOW = '\nChange docs/data-map/model.mjs, then run "node docs/data-map/build.mjs", and tell the owner what changed in the model.';
/** Who made or changed a line, and when: never on the map, except where a field names it. */
const HOUSE = new Set(['id', 'created_at', 'created_by', 'created_kind', 'updated_at', 'updated_by', 'updated_kind', 'set_at', 'set_by', 'added_by', 'removed_by', 'revoked_by', 'picked_by']);
const problems = [], bad = (x) => problems.push(x), real = all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((x) => x.name);

const fks = new Set();   // "many>one", of the real database
for (const t of real) {
  const map = TABLES[t]; if (!map) { bad(`the table ${t} is not on the map`); continue; }
  const cols = all(`PRAGMA table_info('${t}')`).map((c) => c.name), said = map[2].flatMap(([text, c]) => c.split(',').map((x) => [x, text]));
  for (const c of cols) if (!HOUSE.has(c) && !said.some(([x]) => x === c)) bad(`${t}.${c} is not on the map`);
  for (const [c] of said) if (!cols.includes(c)) bad(`${t}.${c} is on the map, not in the database`);
  if (new Set(said.map(([c]) => c)).size !== said.length) bad(`${t}: a column twice`);
  for (const f of all(`PRAGMA foreign_key_list('${t}')`)) { fks.add(t + '>' + f.table); if (f.table !== 'admins' && !said.some(([c, text]) => c === f.from && text.startsWith('> '))) bad(`${t}.${f.from} is a link to ${f.table}: its field starts with "> "`); }
  if (!SUPPORT[t] && !Object.values(DRAWINGS).some((d) => d.at[t])) bad(`${t} is in no drawing`);
}
for (const t of Object.keys(TABLES)) if (!real.includes(t)) bad(`the table ${t} is on the map, not in the database`);
for (const [k, d] of Object.entries(DRAWINGS)) for (const [a, , b, , , , dashed] of d.links) {
  if (!d.at[a] || !d.at[b]) bad(`${k}: a line to a table that is not drawn (${a}, ${b})`);
  if (!dashed !== fks.has(b + '>' + a)) bad(`${k}: ${a} - ${b} is ${dashed ? 'dashed, but the database checks it' : 'a full line, but the database does not check it (dashed: 1)'}`);
}

// one line of history per migration, newest first, with the tables it touches
const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort().reverse();
for (const f of files) {
  const c = CHANGES.find((x) => x[0] === f.slice(0, 4)); if (!c) { bad(`${f} is not in CHANGES`); continue; }
  const sql = (await readFile(path.join(dir, f), 'utf8')).replace(/--.*$/gm, '');
  for (const m of sql.matchAll(/(?:CREATE TABLE(?: IF NOT EXISTS)?|ALTER TABLE)\s+(\w+)/g)) { const t = { league_rules: 'season_leagues' }[m[1]] || m[1]; if (TABLES[t] && !c[3].split(',').includes(t)) bad(`CHANGES ${c[0]}: ${t} is missing`); }
}
// every feature: tables that exist; every migration and every file that adds lines belongs to a feature, and the feature says so
for (const [n, , f] of FEATURES) for (const t of (f.reads + ',' + f.writes).split(',')) if (t && !TABLES[t]) bad(`FEATURES "${n}": no table ${t}`);
for (const [m] of CHANGES) if (!FEATURES.some(([, , f]) => f.since.split(',').includes(m))) bad(`the migration ${m} belongs to no feature (FEATURES, since)`);
for (const t of Object.keys(TABLES)) if (!FEATURES.some(([, , f]) => f.writes.split(',').includes(t))) bad(`no feature writes ${t}`);
for (const f of (await readdir(path.join(root, 'tools/src'))).filter((x) => x.endsWith('.js'))) {
  const adds = new Set([...(await readFile(path.join(root, 'tools/src', f), 'utf8')).matchAll(/INSERT(?: OR \w+)? INTO\s+(\w+)/g)].map((m) => m[1])), mine = FEATURES.filter(([, , x]) => x.src.split(',').includes(f));
  for (const t of adds) if (TABLES[t] && t !== 'audit' && !mine.some(([, , x]) => x.writes.split(',').includes(t))) bad(`tools/src/${f} writes ${t}: ${mine.length ? `"${mine.map((x) => x[0]).join('", "')}" does not say it` : 'the file belongs to no feature'} (FEATURES)`);
}
assert.deepEqual(problems, [], problems.join('\n') + HOW);
assert.deepEqual(CHANGES.map((c) => c[0]), files.map((f) => f.slice(0, 4)), 'CHANGES: every migration, newest first' + HOW);
assert.deepEqual(layoutProblems(), []);
const lf = (s) => s.replace(/\r\n/g, '\n');
assert.ok(lf(await readFile(FILES.md, 'utf8')) === markdown() && lf(await readFile(FILES.page, 'utf8')) === await page(), 'the map was changed and not built again' + HOW);
console.log(`data map ok: ${real.length} tables, ${files.length} changes, ${FEATURES.length} features`);
