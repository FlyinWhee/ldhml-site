// The live database, and a private copy of it in memory where a change is tried with the real admin code before anything is written.
//   pull(root)               an export of the live database in private/backups/ (git-ignored); the path. It is the backup too
//   openCopy(sqlFile)        { db, call } : the copy, and the admin API over it (the Worker of src/, with its checks)
//   changes(before, after)   { sql, rows } : what the trial changed, row by row, as SQL for the live database
//   run(root, sqlFile)       sends that SQL to the live database
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import worker from '../../src/worker.js';
import { overDb, makeAssets } from '../../test/d1-shim.mjs';

const WRANGLER = ['wrangler@4.165.0', 'd1'], CONFIG = 'tools/wrangler.jsonc', DBNAME = 'ldhml-tools', ORIGIN = 'http://localhost:8787';
const wrangler = (root, args) => execFileSync('npx', [...WRANGLER, ...args, '--remote', '-c', CONFIG], { cwd: root, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
export const stamp = () => new Date().toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');

export function pull(root, name = 'live') {
  const dir = path.join(root, 'private/backups'), file = `private/backups/${stamp()}-${name}.sql`;
  mkdirSync(dir, { recursive: true }); wrangler(root, ['export', DBNAME, '--output', file]);
  return path.join(root, file);
}
export const run = (root, file) => wrangler(root, ['execute', DBNAME, '--yes', '--file', path.relative(root, file).replace(/\\/g, '/')]);

/** A database in memory from an export (or from SQL text). */
export function load(sql) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF'); db.exec(sql); db.exec('PRAGMA foreign_keys = ON');
  const bad = db.prepare('PRAGMA foreign_key_check').all(); if (bad.length) throw new Error('the export is not whole: ' + JSON.stringify(bad[0]));
  return db;
}
export async function openCopy(sql, root) {
  const db = load(sql), DB = overDb(db), email = 'copy@example.test';
  db.prepare('INSERT INTO admins (email, name, created_at) VALUES (?, ?, 1)').run(email, 'Copy');
  const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'copy-only-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: email }; let jar = '';
  const send = async (p, body) => { const res = await worker.fetch(new Request(ORIGIN + '/api/admin' + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.9', Origin: ORIGIN, Cookie: jar, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), env, { waitUntil() {} }); return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') }; };
  const log = console.log; console.log = () => {};   // the sign-in code of the copy
  try { const c = (await send('/login/start', { email })).data.devCode; jar = (await send('/login/verify', { email, code: c })).cookie.split(';')[0]; } finally { console.log = log; }
  /** One call to the admin API of the copy; an answer that is not OK stops everything. */
  const call = async (p, body) => { const r = await send(p, body); if (r.status >= 300) throw new Error(`${p}: ${r.status} ${JSON.stringify(r.data)}\n  ${JSON.stringify(body || {}).slice(0, 400)}`); return r.data; };
  return { db, call };
}

const SKIP = new Set(['sessions', 'login_codes', 'admins', 'd1_migrations', 'sqlite_sequence']);
const ORDER = ['seasons', 'leagues', 'people', 'teams', 'season_leagues', 'section_players', 'ratings', 'league_players', 'rosters', 'inscriptions', 'captains', 'captain_access', 'drafts', 'draft_picks', 'audit'];
const rank = (t) => (ORDER.indexOf(t) + 1 || 50);
const tablesOf = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((x) => x.name).filter((n) => !SKIP.has(n) && !n.startsWith('_cf')).sort((a, b) => rank(a) - rank(b));
const lit = (v) => (v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : v instanceof Uint8Array ? `X'${Buffer.from(v).toString('hex')}'` : `'${String(v).replace(/'/g, "''")}'`);
const keyOf = (db, t) => db.prepare(`PRAGMA table_info(${t})`).all().filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
const keyed = (db, t) => { const pk = keyOf(db, t); if (!pk.length) throw new Error('no key: ' + t); return { pk, rows: new Map(db.prepare(`SELECT * FROM ${t}`).all().map((r) => [JSON.stringify(pk.map((k) => r[k])), { ...r }])) }; };
const same = (a, b) => a === b || (a instanceof Uint8Array && b instanceof Uint8Array && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0);

/** Every row that is different. The copy's own admin is never written: "by" stays as it was, and the journal says "system". */
export function changes(before, after) {
  const sql = [], gone = [], rows = [];
  for (const t of tablesOf(after)) {
    const A = keyed(before, t), B = keyed(after, t), where = (r) => B.pk.map((c) => `${c} = ${lit(r[c])}`).join(' AND ');
    for (const [k, r] of B.rows) {
      const old = A.rows.get(k);
      if (t === 'audit') { if (old || /^admin\.log/.test(r.action)) continue; r.actor_kind = 'system'; r.actor_id = null; delete r.id; }
      for (const c of Object.keys(r)) if (/_by$/.test(c)) r[c] = old ? old[c] : null;
      if (!old) { sql.push(`INSERT INTO ${t} (${Object.keys(r).join(', ')}) VALUES (${Object.values(r).map(lit).join(', ')});`); rows.push({ t, how: 'new', row: r }); continue; }
      const cols = Object.keys(r).filter((c) => !same(r[c], old[c])); if (!cols.length) continue;
      sql.push(`UPDATE ${t} SET ${cols.map((c) => `${c} = ${lit(r[c])}`).join(', ')} WHERE ${where(r)};`); rows.push({ t, how: 'changed', row: r, old, cols });
    }
    if (t !== 'audit') for (const [k, r] of A.rows) if (!B.rows.has(k)) { gone.unshift(`DELETE FROM ${t} WHERE ${where(r)};`); rows.push({ t, how: 'gone', row: r }); }
  }
  return { sql: [...gone, ...sql], rows };
}
const plain = (r) => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => !/_at$|_by$/.test(k)).map(([k, v]) => [k, v instanceof Uint8Array ? Buffer.from(v).toString('hex') : v])));
/** The changes in one text, without the hours: two trials that do the same thing give the same text. */
export const sameAs = (rows) => rows.filter((r) => r.t !== 'audit').map((r) => `${r.t} ${r.how} ${plain(r.row)}`).join('\n');
/** After the write: every row that had to change is in the live database as in the copy. The first one that is not, or null. */
export function missing(live, rows) {
  for (const x of rows.filter((r) => r.t !== 'audit')) {
    const pk = keyOf(live, x.t), hit = live.prepare(`SELECT * FROM ${x.t} WHERE ${pk.map((c) => `${c} = ?`).join(' AND ')}`).get(...pk.map((c) => x.row[c]));
    if (x.how === 'gone' ? hit : !hit || plain(hit) !== plain(x.row)) return `${x.t} ${x.how} ${plain(x.row).slice(0, 200)}`;
  }
  return null;
}
export const readSql = (f) => readFileSync(f, 'utf8');
