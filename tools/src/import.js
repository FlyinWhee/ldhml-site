// Player lists from the league's own files: Excel, or the answers of the sign-up form (owner, 2026-12-25). Read docs/draft.md "Import".
// The browser reads the file and matches each row to a known person (public/shared/playerfile.js); the admin settles the
// doubtful ones; this module checks what comes back and writes it in ONE transaction, with a few statements over JSON
// (D1 limits the number of queries per request: never one query per player).
//   GET  /api/admin/import/base?season&league   the known people, who is on the list, the teams
//   POST /api/admin/import/players              { season_id, league, source, rows: [...] }
// A row: { id | site_id | neither (a new person), name, nid, sex, pos, salary, salary_g, birth_year, birth_month, list: 'in' | 'sub', team_id, hold: 'captain' | 'protected' }
//   pos null = the file does not say it (a known position stays)
//   'in'  = signed up in the league (the draft pool when no team)      'sub' = on the section list only (a replacement player)
// THE LEAGUE'S FILE IS THE TRUTH (owner, 2026-12-25): what it says (name, sex, birth, position, salary, team) replaces what we have.
// What it does not say stays. The NBHPA no. and the stats site id only fill a blank: they are links to NBHPA, not our data.
// The same list can come in again and again while people sign up: nobody is added twice, nobody is taken out.
// b.carry: no salary in the file and none this season yet -> the one of the evaluation list (ratings), else of the last season they
// had one in the section.
//   POST /api/admin/import/ratings              { source, rows } the evaluation list: { ...person, cote, salary, cote_g, salary_g }. Signs nobody up.
//   GET  /api/admin/export/ratings, /export/teams?season&league   the same data back, for the league's own Excel layouts (public/admin/import.js)
// A new person whose exact name we already have is that person (a second try after a lost connection adds nobody twice), unless the
// admin said it is somebody else: namesake = true.
import { json, fail, readJson, cleanText, now } from './http.js';
import { isArchived } from './seasons.js';
import { freezePast } from './lineups.js';
import { ensureInscriptions } from './payments.js';

const MAX_ROWS = 600, MAX_RATINGS = 3000;
// a season o before the one of section_players, in the calendar (seasons.seq); a practice season is never "last season"
const BEFORE = '(SELECT z.seq FROM seasons z WHERE z.id = o.season_id) < COALESCE((SELECT z.seq FROM seasons z WHERE z.id = section_players.season_id), 999999)';
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();   // as LDFile.fold
const blank = (v) => v === '' || v == null;
const inInt = (v, lo, hi) => (blank(v) ? null : Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : NaN);
const salary = (v) => (blank(v) ? null : Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 999 ? Number(v) : NaN);

const coteOf = (v) => (/^[HW]\d{1,2}[A-C]?$/.test(String(v || '').toUpperCase()) ? String(v).toUpperCase() : null);

/** One row of the request, cleaned; null when something in it is not valid. */
function rowOf(r) {
  if (!r || typeof r !== 'object') return null;
  const o = { id: blank(r.id) ? null : Number(r.id), site_id: blank(r.site_id) ? null : String(r.site_id), nid: blank(r.nid) ? null : String(r.nid), name: cleanText(r.name, 80),
    sex: ['m', 'f'].includes(r.sex) ? r.sex : null, pos: r.pos === 'g' ? 'g' : r.pos === 's' ? 's' : null, list: r.list === 'sub' ? 'sub' : 'in',
    s: salary(r.salary), g: salary(r.salary_g), by: inInt(r.birth_year, 1900, 2100), bm: inInt(r.birth_month, 1, 12), cote: coteOf(r.cote), cote_g: coteOf(r.cote_g), namesake: r.namesake === true, team: blank(r.team_id) ? null : Number(r.team_id), hold: r.hold === 'captain' || r.hold === 'protected' ? r.hold : null };
  if (!o.name || [o.s, o.g, o.by, o.bm].some(Number.isNaN) || (o.id !== null && !Number.isInteger(o.id)) || (o.team !== null && !Number.isInteger(o.team))) return null;
  if ((o.site_id && !/^L\d{4,}$/.test(o.site_id)) || (o.nid && !/^\d{1,12}$/.test(o.nid))) return null;
  if (o.by === null) o.bm = null;
  return o;
}

/** Who each row is (r.pid): a known person, or a new one with the next id. add, fill = what to write in people. */
async function resolve(DB, rows) {
  // who each row is: a known person (by our row id, the site id, or an NBHPA no. already there), or a new one with the next id
  const { results: people } = await DB.prepare('SELECT id, site_id, nid, name, sex, birth_year, birth_month FROM people').all();
  const byName = new Map(); for (const p of people) { const k = fold(p.name); byName.set(k, [...(byName.get(k) || []), p]); }
  const byId = new Map(people.map((p) => [p.id, p])), bySite = new Map(people.filter((p) => p.site_id).map((p) => [p.site_id, p])), byNid = new Map(people.filter((p) => p.nid).map((p) => [p.nid, p]));
  let next = people.reduce((a, p) => Math.max(a, p.id), 0) + 1;
  const add = [], fill = [], seen = new Map();
  let renamed = 0;
  for (const r of rows) {
    let p = r.id !== null ? byId.get(r.id) : (r.site_id && bySite.get(r.site_id)) || (r.nid && byNid.get(r.nid)) || null;
    if (r.id === null && !p && !r.namesake) {
      const same = (byName.get(fold(r.name)) || []).filter((c) => !(c.nid && r.nid && c.nid !== r.nid) && !(c.sex && r.sex && c.sex !== r.sex) && !(c.site_id && r.site_id));
      if (same.length > 1) return { error: fail(409, 'import_stale', { name: r.name }) };
      p = same[0] || null;
    }
    if (r.id !== null && !p) return { error: fail(400, 'person') };
    const freeNid = r.nid && !byNid.has(r.nid) ? r.nid : null, freeSite = r.site_id && !bySite.has(r.site_id) ? r.site_id : null;
    if (p) {
      r.pid = p.id;
      const other = (a, b) => (a !== null && a !== b ? a : null);
      const f = { id: p.id, nid: p.nid ? null : freeNid, site: p.site_id ? null : freeSite, name: other(r.name, p.name), sex: other(r.sex, p.sex), by: r.by, bm: r.by === null ? null : r.bm ?? (r.by === p.birth_year ? p.birth_month : null) };
      if (f.nid || f.site || f.name || f.sex || (r.by !== null && (f.by !== p.birth_year || f.bm !== p.birth_month))) fill.push(f);
      if (f.name) renamed++;
    } else {
      r.pid = next++;
      add.push({ id: r.pid, site: freeSite, nid: freeNid, name: r.name, sex: r.sex, by: r.by, bm: r.bm });
    }
    const known = p || { id: r.pid };
    if (freeNid) byNid.set(freeNid, known);
    if (freeSite) bySite.set(freeSite, known);
    if (seen.has(r.pid)) return { error: fail(409, 'import_twice', { a: seen.get(r.pid), b: r.name }) };   // two rows on one person: the admin decides
    seen.set(r.pid, r.name);
  }
  return { add, fill, renamed };
}
/** The writes of resolve(): new people, and what the file corrects on known ones. */
function peopleStmts(DB, { add, fill }, at, admin) {
  const stmts = [], J = (list) => JSON.stringify(list);
  if (add.length) stmts.push(DB.prepare(`INSERT INTO people (id, site_id, nid, name, sex, birth_year, birth_month, created_at, created_by)
    SELECT j.value ->> 'id', j.value ->> 'site', j.value ->> 'nid', j.value ->> 'name', j.value ->> 'sex', j.value ->> 'by', j.value ->> 'bm', ?, ? FROM json_each(?) j`).bind(at, admin.id, J(add)));
  if (fill.length) stmts.push(DB.prepare(`UPDATE people SET nid = COALESCE(people.nid, j.value ->> 'nid'), site_id = COALESCE(people.site_id, j.value ->> 'site'),
    name = COALESCE(j.value ->> 'name', people.name), sex = COALESCE(j.value ->> 'sex', people.sex),
    birth_month = CASE WHEN j.value ->> 'by' IS NULL THEN people.birth_month ELSE j.value ->> 'bm' END, birth_year = COALESCE(j.value ->> 'by', people.birth_year) FROM json_each(?) j WHERE people.id = j.value ->> 'id'`).bind(J(fill)));
  return stmts;
}

export async function importApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (!/^\/(import|export)\//.test(path)) return null;
  const DB = env.DB, data = await seasonData();
  const leagueOf = (slug) => data && data.leagues.find((l) => l.slug === slug);

  if (m === 'GET' && path === '/import/base') {
    const sid = Number(url.searchParams.get('season')) || 0, lg = leagueOf(url.searchParams.get('league'));
    if (!lg || !await DB.prepare('SELECT 1 FROM seasons WHERE id = ?').bind(sid).first()) return fail(400, 'season');
    const { results: people } = await DB.prepare('SELECT id, site_id, nid, name, sex FROM people').all();
    const { results: list } = await DB.prepare('SELECT person_id FROM section_players WHERE season_id = ? AND section = ?').bind(sid, lg.section).all();
    const { results: signed } = await DB.prepare('SELECT person_id FROM league_players WHERE season_id = ? AND league = ?').bind(sid, lg.slug).all();
    const { results: teams } = await DB.prepare('SELECT id, name, abb, logo FROM teams WHERE season_id = ? AND league = ? ORDER BY name COLLATE NOCASE').bind(sid, lg.slug).all();
    return json({ people, listed: list.map((r) => r.person_id), signed: signed.map((r) => r.person_id), teams });
  }

  if (m === 'POST' && path === '/import/players') {
    const b = await readJson(req, 400000) || {}, sid = Number(b.season_id) || 0, lg = leagueOf(b.league);
    if (!lg || !await DB.prepare('SELECT 1 FROM seasons WHERE id = ?').bind(sid).first()) return fail(400, 'season');
    if (await isArchived(DB, sid)) return fail(409, 'season_archived');
    if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > MAX_ROWS) return fail(400, 'import_rows');
    const rows = [];
    for (const [i, r] of b.rows.entries()) { const o = rowOf(r); if (!o) return fail(400, 'import_row', { n: i + 1, name: String((r && r.name) || '').slice(0, 80) }); rows.push(o); }
    const teams = new Set((await DB.prepare('SELECT id FROM teams WHERE season_id = ? AND league = ?').bind(sid, lg.slug).all()).results.map((t) => t.id));
    if (rows.some((r) => r.team !== null && !teams.has(r.team))) return fail(400, 'team');

    const { add, fill, renamed, error } = await resolve(DB, rows); if (error) return error;
    const ins = rows.filter((r) => r.list === 'in' || r.team !== null), on = rows.filter((r) => r.team !== null);
    // a team that already has players keeps the roster of its past games
    const hold = new Set(on.map((r) => r.team));
    if (on.length) for (const r of (await DB.prepare('SELECT DISTINCT team_id FROM rosters WHERE season_id = ? AND league = ? AND removed_at IS NULL').bind(sid, lg.slug).all()).results) hold.add(r.team_id);
    for (const t of hold) await freezePast(DB, t);
    const at = now(), J = (list) => JSON.stringify(list), slim = J(rows.map((r) => ({ p: r.pid, s: r.s, g: r.g })));
    const owe = await ensureInscriptions(DB, { season_id: sid, league: lg.slug, person_ids: ins.map((r) => r.pid) }, admin.id);
    const before = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(sid, lg.slug).first('n');
    const stmts = peopleStmts(DB, { add, fill }, at, admin);
    stmts.push(DB.prepare(`INSERT INTO section_players (season_id, section, person_id, salary_s, salary_g, created_at, created_by)
      SELECT ?, ?, j.value ->> 'p', j.value ->> 's', j.value ->> 'g', ?, ? FROM json_each(?) j WHERE true
      ON CONFLICT (season_id, section, person_id) DO UPDATE SET salary_s = COALESCE(excluded.salary_s, salary_s), salary_g = COALESCE(excluded.salary_g, salary_g)`).bind(sid, lg.section, at, admin.id, slim));
    const ratedAt = stmts.length, pids = J(rows.map((r) => r.pid));   // the evaluation list first, for the position they sign up at
    if (b.carry) stmts.push(DB.prepare(`UPDATE section_players SET
        salary_s = COALESCE(salary_s, (SELECT q.salary FROM ratings q WHERE q.person_id = section_players.person_id AND q.pos = 's')),
        salary_g = COALESCE(salary_g, (SELECT q.salary FROM ratings q WHERE q.person_id = section_players.person_id AND q.pos = 'g'))
      WHERE season_id = ? AND section = ? AND person_id IN (SELECT value FROM json_each(?))
        AND EXISTS (SELECT 1 FROM ratings q WHERE q.person_id = section_players.person_id AND q.salary IS NOT NULL AND ((q.pos = 's' AND section_players.salary_s IS NULL) OR (q.pos = 'g' AND section_players.salary_g IS NULL)))`).bind(sid, lg.section, pids));
    const carryAt = stmts.length;
    if (b.carry) stmts.push(DB.prepare(`UPDATE section_players SET
        salary_s = COALESCE(salary_s, (SELECT o.salary_s FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND ${BEFORE} AND o.salary_s IS NOT NULL ORDER BY (SELECT z.seq FROM seasons z WHERE z.id = o.season_id) DESC LIMIT 1)),
        salary_g = COALESCE(salary_g, (SELECT o.salary_g FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND ${BEFORE} AND o.salary_g IS NOT NULL ORDER BY (SELECT z.seq FROM seasons z WHERE z.id = o.season_id) DESC LIMIT 1))
      WHERE season_id = ? AND section = ? AND salary_s IS NULL AND salary_g IS NULL AND person_id IN (SELECT value FROM json_each(?))
        AND EXISTS (SELECT 1 FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND ${BEFORE} AND (o.salary_s IS NOT NULL OR o.salary_g IS NOT NULL))`)
      .bind(sid, lg.section, pids));
    if (ins.length) stmts.push(DB.prepare(`INSERT INTO league_players (season_id, league, person_id, pos, created_at, created_by)
      SELECT ?1, ?2, j.value ->> 'p', COALESCE(j.value ->> 'pos', (SELECT u.pos FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = j.value ->> 'p'), 's'), ?3, ?4 FROM json_each(?5) j WHERE true
      ON CONFLICT (season_id, league, person_id) DO UPDATE SET pos = excluded.pos, updated_at = excluded.created_at, updated_by = excluded.created_by`)
      .bind(sid, lg.slug, at, admin.id, J(ins.map((r) => ({ p: r.pid, pos: r.pos })))));
    if (owe) stmts.push(owe);
    // the file says another team: the player moves (the old row stays as history). A player picked in the draft stays: undo the pick first.
    const off = J(on.map((r) => ({ t: r.team, p: r.pid })));
    if (on.length) stmts.push(DB.prepare(`UPDATE rosters SET removed_at = ?, removed_by = ? WHERE season_id = ? AND league = ? AND removed_at IS NULL AND id NOT IN (SELECT roster_id FROM draft_picks WHERE roster_id IS NOT NULL)
      AND EXISTS (SELECT 1 FROM json_each(?) j WHERE j.value ->> 'p' = rosters.person_id AND j.value ->> 't' <> rosters.team_id)`).bind(at, admin.id, sid, lg.slug, off));
    // the captain mark is about the team they leave; the file gives the new captains below
    if (on.length) stmts.push(DB.prepare(`UPDATE league_players SET hold = NULL WHERE season_id = ?1 AND league = ?2 AND hold IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM rosters r WHERE r.season_id = ?1 AND r.league = ?2 AND r.person_id = league_players.person_id AND r.removed_at IS NULL)`).bind(sid, lg.slug));
    const rosterAt = stmts.length;
    if (on.length) stmts.push(DB.prepare(`INSERT OR IGNORE INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by)
      SELECT ?1, ?2, j.value ->> 't', j.value ->> 'p', COALESCE(j.value ->> 'pos', (SELECT u.pos FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = j.value ->> 'p'), 's'), ?3, ?4 FROM json_each(?5) j`).bind(sid, lg.slug, at, admin.id, J(on.map((r) => ({ t: r.team, p: r.pid, pos: r.pos })))));
    const held = on.filter((r) => r.hold).map((r) => ({ p: r.pid, t: r.team, h: r.hold }));   // the captains of the file (not a player taken with a pick)
    if (held.length) stmts.push(DB.prepare(`UPDATE league_players SET hold = j.value ->> 'h' FROM json_each(?) j WHERE league_players.season_id = ? AND league_players.league = ? AND league_players.person_id = j.value ->> 'p'
      AND NOT EXISTS (SELECT 1 FROM draft_picks k JOIN drafts d ON d.id = k.draft_id WHERE d.season_id = league_players.season_id AND d.league = league_players.league AND k.person_id = league_players.person_id)`).bind(J(held), sid, lg.slug));
    stmts.push(DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(sid, lg.slug));
    const res = await DB.batch(stmts);
    const after = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(sid, lg.slug).first('n');
    const out = { rows: rows.length, created: add.length, matched: rows.length - add.length, renamed, carried: b.carry ? res[carryAt].meta.changes : 0, rated: b.carry ? res[ratedAt].meta.changes : 0, signed: after - before, on_team: on.length ? res[rosterAt].meta.changes : 0 };
    await audit('import.players', 'season:' + sid, { league: lg.slug, source: cleanText(b.source, 80), ...out });   // counts only: no names in the log
    return json({ ok: true, ...out });
  }
  if (m === 'POST' && path === '/import/ratings') {
    const b = await readJson(req, 1000000) || {}, rows = [];
    if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > MAX_RATINGS) return fail(400, 'import_rows');
    for (const [i, r] of b.rows.entries()) { const o = rowOf(r); if (!o) return fail(400, 'import_row', { n: i + 1, name: String((r && r.name) || '').slice(0, 80) }); rows.push(o); }
    const who = await resolve(DB, rows); if (who.error) return who.error;
    const at = now(), rate = rows.flatMap((r) => [{ p: r.pid, k: 's', c: r.cote, m: r.s }, { p: r.pid, k: 'g', c: r.cote_g, m: r.g }]).filter((x) => x.c !== null || x.m !== null);
    const stmts = [...peopleStmts(DB, who, at, admin), DB.prepare(`INSERT INTO ratings (person_id, pos, cote, salary, updated_at, updated_by)
      SELECT j.value ->> 'p', j.value ->> 'k', j.value ->> 'c', j.value ->> 'm', ?, ? FROM json_each(?) j WHERE true
      ON CONFLICT (person_id, pos) DO UPDATE SET cote = COALESCE(excluded.cote, cote), salary = COALESCE(excluded.salary, salary), updated_at = excluded.updated_at, updated_by = excluded.updated_by
        WHERE COALESCE(excluded.cote, cote, '') <> COALESCE(cote, '') OR COALESCE(excluded.salary, salary, -1) <> COALESCE(salary, -1)`).bind(at, admin.id, JSON.stringify(rate))];
    const res = await DB.batch(stmts), out = { rows: rows.length, created: who.add.length, matched: rows.length - who.add.length, renamed: who.renamed, ratings: res[res.length - 1].meta.changes };
    await audit('import.ratings', null, { source: cleanText(b.source, 80), ...out });   // counts only
    return json({ ok: true, ...out });
  }

  if (m === 'GET' && path === '/export/ratings') {
    const { results } = await DB.prepare(`SELECT p.name, p.nid, p.sex, p.birth_year, p.birth_month, q.pos, q.cote, q.salary FROM people p LEFT JOIN ratings q ON q.person_id = p.id`).all();
    return json({ rows: results });
  }
  if (m === 'GET' && path === '/export/teams') {
    const sid = Number(url.searchParams.get('season')) || 0, lg = leagueOf(url.searchParams.get('league'));
    if (!lg || !await DB.prepare('SELECT 1 FROM seasons WHERE id = ?').bind(sid).first()) return fail(400, 'season');
    const { results: teams } = await DB.prepare('SELECT id, name FROM teams WHERE season_id = ? AND league = ? ORDER BY name COLLATE NOCASE').bind(sid, lg.slug).all();
    const { results: rows } = await DB.prepare(`SELECT r.team_id, r.pos, p.name, p.nid, p.sex, q.cote, COALESCE(CASE r.pos WHEN 'g' THEN sp.salary_g ELSE sp.salary_s END, q.salary) AS salary
      FROM rosters r JOIN people p ON p.id = r.person_id LEFT JOIN ratings q ON q.person_id = p.id AND q.pos = r.pos
      LEFT JOIN section_players sp ON sp.person_id = p.id AND sp.season_id = r.season_id AND sp.section = ?
      WHERE r.season_id = ? AND r.league = ? AND r.removed_at IS NULL`).bind(lg.section, sid, lg.slug).all();
    return json({ teams, rows });
  }
  return null;
}
