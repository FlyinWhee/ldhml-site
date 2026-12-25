// Player lists from the league's own files: Excel, or the answers of the sign-up form (owner, 2026-12-25). Read docs/draft.md "Import".
// The browser reads the file and matches each row to a known person (public/shared/playerfile.js); the admin settles the
// doubtful ones; this module checks what comes back and writes it in ONE transaction, with a few statements over JSON
// (D1 limits the number of queries per request: never one query per player).
//   GET  /api/admin/import/base?season&league   the known people, who is on the list, the teams
//   POST /api/admin/import/players              { season_id, league, source, rows: [...] }
// A row: { id | site_id | neither (a new person), name, nid, sex, pos, role, salary, salary_g, birth_year, birth_month, list: 'in' | 'sub', team_id, hold: 'captain' | 'protected' }
//   pos null = the file does not say it (a known position stays)
//   'in'  = signed up in the league (the draft pool when no team)      'sub' = on the section list only (a replacement player)
// THE LEAGUE'S FILE IS THE TRUTH (owner, 2026-12-25): what it says (name, sex, birth, position, salary, team) replaces what we have.
// What it does not say stays. The NBHPA no. and the stats site id only fill a blank: they are links to NBHPA, not our data.
// The same list can come in again and again while people sign up: nobody is added twice, nobody is taken out.
// b.carry: no salary in the file and none this season yet -> the salary of the last season they had one in the section.
import { json, fail, readJson, cleanText, now } from './http.js';
import { isArchived } from './seasons.js';
import { freezePast } from './lineups.js';
import { ensureInscriptions } from './payments.js';

const MAX_ROWS = 600;
const blank = (v) => v === '' || v == null;
const inInt = (v, lo, hi) => (blank(v) ? null : Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : NaN);
const salary = (v) => (blank(v) ? null : Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 999 ? Number(v) : NaN);

/** One row of the request, cleaned; null when something in it is not valid. */
function rowOf(r) {
  if (!r || typeof r !== 'object') return null;
  const o = { id: blank(r.id) ? null : Number(r.id), site_id: blank(r.site_id) ? null : String(r.site_id), nid: blank(r.nid) ? null : String(r.nid), name: cleanText(r.name, 80),
    sex: ['m', 'f'].includes(r.sex) ? r.sex : null, pos: r.pos === 'g' ? 'g' : r.pos === 's' ? 's' : null, role: ['A', 'D', 'AD'].includes(r.role) ? r.role : null, list: r.list === 'sub' ? 'sub' : 'in',
    s: salary(r.salary), g: salary(r.salary_g), by: inInt(r.birth_year, 1900, 2100), bm: inInt(r.birth_month, 1, 12), team: blank(r.team_id) ? null : Number(r.team_id), hold: r.hold === 'captain' || r.hold === 'protected' ? r.hold : null };
  if (!o.name || [o.s, o.g, o.by, o.bm].some(Number.isNaN) || (o.id !== null && !Number.isInteger(o.id)) || (o.team !== null && !Number.isInteger(o.team))) return null;
  if ((o.site_id && !/^L\d{4,}$/.test(o.site_id)) || (o.nid && !/^\d{1,12}$/.test(o.nid))) return null;
  if (o.by === null) o.bm = null;
  return o;
}

export async function importApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (!path.startsWith('/import/')) return null;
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

    // who each row is: a known person (by our row id, the site id, or an NBHPA no. already there), or a new one with the next id
    const { results: people } = await DB.prepare('SELECT id, site_id, nid, name, sex, birth_year, birth_month FROM people').all();
    const byId = new Map(people.map((p) => [p.id, p])), bySite = new Map(people.filter((p) => p.site_id).map((p) => [p.site_id, p])), byNid = new Map(people.filter((p) => p.nid).map((p) => [p.nid, p]));
    let next = people.reduce((a, p) => Math.max(a, p.id), 0) + 1;
    const add = [], fill = [], seen = new Map();
    let renamed = 0;
    for (const r of rows) {
      const p = r.id !== null ? byId.get(r.id) : (r.site_id && bySite.get(r.site_id)) || (r.nid && byNid.get(r.nid)) || null;
      if (r.id !== null && !p) return fail(400, 'person');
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
      if (seen.has(r.pid)) return fail(409, 'import_twice', { a: seen.get(r.pid), b: r.name });   // two rows on one person: the admin decides
      seen.set(r.pid, r.name);
    }
    const ins = rows.filter((r) => r.list === 'in' || r.team !== null), on = rows.filter((r) => r.team !== null);
    // a team that already has players keeps the roster of its past games
    const hold = new Set(on.map((r) => r.team));
    if (on.length) for (const r of (await DB.prepare('SELECT DISTINCT team_id FROM rosters WHERE season_id = ? AND league = ? AND removed_at IS NULL').bind(sid, lg.slug).all()).results) hold.add(r.team_id);
    for (const t of hold) await freezePast(DB, t);
    const at = now(), J = (list) => JSON.stringify(list), slim = J(rows.map((r) => ({ p: r.pid, s: r.s, g: r.g })));
    const owe = await ensureInscriptions(DB, { season_id: sid, league: lg.slug, person_ids: ins.map((r) => r.pid) }, admin.id);
    const before = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(sid, lg.slug).first('n');
    const stmts = [];
    if (add.length) stmts.push(DB.prepare(`INSERT INTO people (id, site_id, nid, name, sex, birth_year, birth_month, created_at, created_by)
      SELECT j.value ->> 'id', j.value ->> 'site', j.value ->> 'nid', j.value ->> 'name', j.value ->> 'sex', j.value ->> 'by', j.value ->> 'bm', ?, ? FROM json_each(?) j`).bind(at, admin.id, J(add)));
    if (fill.length) stmts.push(DB.prepare(`UPDATE people SET nid = COALESCE(people.nid, j.value ->> 'nid'), site_id = COALESCE(people.site_id, j.value ->> 'site'),
      name = COALESCE(j.value ->> 'name', people.name), sex = COALESCE(j.value ->> 'sex', people.sex),
      birth_month = CASE WHEN j.value ->> 'by' IS NULL THEN people.birth_month ELSE j.value ->> 'bm' END, birth_year = COALESCE(j.value ->> 'by', people.birth_year) FROM json_each(?) j WHERE people.id = j.value ->> 'id'`).bind(J(fill)));
    stmts.push(DB.prepare(`INSERT INTO section_players (season_id, section, person_id, salary_s, salary_g, created_at, created_by)
      SELECT ?, ?, j.value ->> 'p', j.value ->> 's', j.value ->> 'g', ?, ? FROM json_each(?) j WHERE true
      ON CONFLICT (season_id, section, person_id) DO UPDATE SET salary_s = COALESCE(excluded.salary_s, salary_s), salary_g = COALESCE(excluded.salary_g, salary_g)`).bind(sid, lg.section, at, admin.id, slim));
    const carryAt = stmts.length;
    if (b.carry) stmts.push(DB.prepare(`UPDATE section_players SET
        salary_s = COALESCE(salary_s, (SELECT o.salary_s FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND o.season_id < section_players.season_id AND o.salary_s IS NOT NULL ORDER BY o.season_id DESC LIMIT 1)),
        salary_g = COALESCE(salary_g, (SELECT o.salary_g FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND o.season_id < section_players.season_id AND o.salary_g IS NOT NULL ORDER BY o.season_id DESC LIMIT 1))
      WHERE season_id = ? AND section = ? AND salary_s IS NULL AND salary_g IS NULL AND person_id IN (SELECT value FROM json_each(?))
        AND EXISTS (SELECT 1 FROM section_players o WHERE o.section = section_players.section AND o.person_id = section_players.person_id AND o.season_id < section_players.season_id AND (o.salary_s IS NOT NULL OR o.salary_g IS NOT NULL))`)
      .bind(sid, lg.section, J(rows.map((r) => r.pid))));
    if (ins.length) stmts.push(DB.prepare(`INSERT INTO league_players (season_id, league, person_id, pos, role, created_at, created_by)
      SELECT ?1, ?2, j.value ->> 'p', COALESCE(j.value ->> 'pos', (SELECT u.pos FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = j.value ->> 'p'), 's'), j.value ->> 'role', ?3, ?4 FROM json_each(?5) j WHERE true
      ON CONFLICT (season_id, league, person_id) DO UPDATE SET pos = excluded.pos, role = COALESCE(excluded.role, role), updated_at = excluded.created_at, updated_by = excluded.created_by`)
      .bind(sid, lg.slug, at, admin.id, J(ins.map((r) => ({ p: r.pid, pos: r.pos, role: r.role })))));
    if (owe) stmts.push(owe);
    // the file says another team: the player moves (the old row stays as history). A player picked in the draft stays: undo the pick first.
    const off = J(on.map((r) => ({ t: r.team, p: r.pid })));
    if (on.length) stmts.push(DB.prepare(`UPDATE rosters SET removed_at = ?, removed_by = ? WHERE season_id = ? AND league = ? AND removed_at IS NULL AND id NOT IN (SELECT roster_id FROM draft_picks WHERE roster_id IS NOT NULL)
      AND EXISTS (SELECT 1 FROM json_each(?) j WHERE j.value ->> 'p' = rosters.person_id AND j.value ->> 't' <> rosters.team_id)`).bind(at, admin.id, sid, lg.slug, off));
    const rosterAt = stmts.length;
    if (on.length) stmts.push(DB.prepare(`INSERT OR IGNORE INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by)
      SELECT ?1, ?2, j.value ->> 't', j.value ->> 'p', COALESCE(j.value ->> 'pos', (SELECT u.pos FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = j.value ->> 'p'), 's'), ?3, ?4 FROM json_each(?5) j`).bind(sid, lg.slug, at, admin.id, J(on.map((r) => ({ t: r.team, p: r.pid, pos: r.pos })))));
    const held = on.filter((r) => r.hold).map((r) => ({ p: r.pid, t: r.team, h: r.hold }));   // the captains of the file (not a player taken with a pick)
    if (held.length) stmts.push(DB.prepare(`UPDATE league_players SET hold = j.value ->> 'h' FROM json_each(?) j WHERE league_players.season_id = ? AND league_players.league = ? AND league_players.person_id = j.value ->> 'p'
      AND NOT EXISTS (SELECT 1 FROM draft_picks k JOIN drafts d ON d.id = k.draft_id WHERE d.season_id = league_players.season_id AND d.league = league_players.league AND k.person_id = league_players.person_id)`).bind(J(held), sid, lg.slug));
    stmts.push(DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(sid, lg.slug));
    const res = await DB.batch(stmts);
    const after = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(sid, lg.slug).first('n');
    const out = { rows: rows.length, created: add.length, matched: rows.length - add.length, renamed, carried: b.carry ? res[carryAt].meta.changes : 0, signed: after - before, on_team: on.length ? res[rosterAt].meta.changes : 0 };
    await audit('import.players', 'season:' + sid, { league: lg.slug, source: cleanText(b.source, 80), ...out });   // counts only: no names in the log
    return json({ ok: true, ...out });
  }
  return null;
}
