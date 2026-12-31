// What a season takes from the last one (owner, 2026-12-25: "seeing what was there last season and copying it over if we so chose"):
// league by league, never on its own. The teams with the league's settings, the captains, a whole team, or one player.
//   GET  /api/admin/seasons/:id/carry?league=&from=   last season's teams and players, and who is already in this season
//   POST /api/admin/seasons/:id/carry { from?, leagues?, teams?, captains?, players?, team_ids?, person_ids?, as? }  -> what was added
//        team_ids = only these teams of last season; as = 'protected' (draft leagues: on their team, not in the pool)
// Safe to run again: what the season already has stays as it is. Team leagues: a player goes on the same team. Draft leagues:
// a player goes to the pool (no team), a captain or a protected player on their team. The salary comes along; the league's file still replaces it.
import { json, fail, readJson, now } from './http.js';
import { isArchived, seasonBefore } from './seasons.js';
import { ensureInscriptions } from './payments.js';
import { freezePast } from './lineups.js';

const RULES = ['salary_cap', 'min_age_m', 'min_age_f', 'min_age_g', 'age_on', 'team_m', 'team_f', 'max_trades', 'notes'];

/** The teams (names, codes, logos; the NBHPA no. changes every season, so it stays empty) and the settings of one league. */
export async function copyTeams(DB, { from, to, league, ids = null }, by) {
  const at = now();
  const [r] = await DB.batch([
    DB.prepare(`INSERT INTO teams (season_id, league, name, abb, logo, prev_team, created_at, created_by) SELECT ?1, t.league, t.name, t.abb, t.logo, t.id, ?2, ?3 FROM teams t WHERE t.season_id = ?4 AND t.league = ?5 AND (?6 IS NULL OR t.id IN (SELECT value FROM json_each(?6)))
      AND NOT EXISTS (SELECT 1 FROM teams x WHERE x.season_id = ?1 AND x.league = t.league AND (x.prev_team = t.id OR x.abb = t.abb)) ORDER BY t.id`).bind(to, at, by, from, league, ids && JSON.stringify([...ids])),
    // a setting the new season already has stays
    DB.prepare(`INSERT INTO season_leagues (season_id, league, enabled, ${RULES}, updated_at, updated_by) SELECT ?, league, enabled, ${RULES}, ?, ? FROM season_leagues WHERE season_id = ? AND league = ?
      ON CONFLICT (season_id, league) DO UPDATE SET ${RULES.map((c) => `${c} = COALESCE(${c}, excluded.${c})`)}`).bind(to, at, by, from, league)]);
  return r.meta.changes;
}

/** One league of both seasons: the teams of `from` with their team in `to`, and its people (team_id null = signed up, no team). */
async function look(DB, { from, to, league, section }) {
  const [a, b, who, there] = (await Promise.all([
    DB.prepare('SELECT id, name, abb, logo FROM teams WHERE season_id = ? AND league = ? ORDER BY name COLLATE NOCASE').bind(from, league),
    DB.prepare('SELECT id, name, abb, prev_team FROM teams WHERE season_id = ? AND league = ?').bind(to, league),
    DB.prepare(`SELECT p.id, p.name, p.sex, COALESCE(r.pos, u.pos) AS pos, u.hold, r.team_id, CASE COALESCE(r.pos, u.pos) WHEN 'g' THEN sp.salary_g ELSE sp.salary_s END AS salary FROM people p
      LEFT JOIN rosters r ON r.person_id = p.id AND r.season_id = ?1 AND r.league = ?2 AND r.removed_at IS NULL
      LEFT JOIN league_players u ON u.person_id = p.id AND u.season_id = ?1 AND u.league = ?2
      LEFT JOIN section_players sp ON sp.person_id = p.id AND sp.season_id = ?1 AND sp.section = ?3
      WHERE r.id IS NOT NULL OR u.id IS NOT NULL ORDER BY p.name COLLATE NOCASE`).bind(from, league, section),
    DB.prepare(`SELECT person_id, MAX(team_id) AS team_id FROM (SELECT person_id, NULL AS team_id FROM league_players WHERE season_id = ?1 AND league = ?2
      UNION ALL SELECT person_id, team_id FROM rosters WHERE season_id = ?1 AND league = ?2 AND removed_at IS NULL) GROUP BY person_id`).bind(to, league)
  ].map((q) => q.all()))).map((r) => r.results);
  const low = (s) => String(s).toLowerCase(), has = new Map(there.map((x) => [x.person_id, x.team_id]));
  const next = (t) => b.find((x) => x.prev_team === t.id) || b.find((x) => !x.prev_team && x.abb === t.abb) || b.find((x) => !x.prev_team && low(x.name) === low(t.name)) || null;
  return { teams: a.map((t) => ({ ...t, to: (next(t) || {}).id || null })), people: who.map((p) => ({ ...p, captain: p.hold === 'captain' && !!p.team_id, here: has.has(p.id), here_team: has.get(p.id) || null })) };
}

/** Teams, captains and players of the leagues given. what = { teams, captains, players, team_ids, person_ids (Set, or null = all), as }. */
export async function carry(DB, data, { from, to, leagues, what }, by) {
  const sum = { teams: 0, captains: 0, players: 0, access: 0, no_team: 0 };
  for (const lg of leagues) {
    if (what.teams) sum.teams += await copyTeams(DB, { from, to, league: lg.slug, ids: what.team_ids }, by);
    if (!what.captains && !what.players) continue;
    const { teams, people } = await look(DB, { from, to, league: lg.slug, section: lg.section }), home = new Map(teams.map((t) => [t.id, t.to])), rows = [];
    const draft = lg.section === 'draft', keep = draft && what.as === 'protected';
    for (const p of people) {
      if (what.team_ids && !what.team_ids.has(p.team_id)) continue;
      if (what.person_ids && !what.person_ids.has(p.id)) continue;
      const cap = p.captain && what.captains, take = cap || what.players;
      const team = home.get(p.team_id) || null, pool = draft && !cap && !keep;
      if (!take || p.here_team || (p.here && pool)) continue;   // on a team already (or in the pool, when it is for the pool)
      if (!team && !pool) { sum.no_team++; continue; }   // their team is not in the new season
      rows.push({ p: p.id, pos: p.pos, team: pool ? null : team, hold: pool ? null : cap || (p.captain && !draft) ? 'captain' : keep ? 'protected' : null });
      if (cap) sum.captains++; else sum.players++;
    }
    for (const id of new Set(rows.map((r) => r.team).filter(Boolean))) await freezePast(DB, id);   // the games already played keep the roster they had
    const at = now(), J = JSON.stringify(rows), stmts = [];
    if (rows.length) {
      const owe = await ensureInscriptions(DB, { season_id: to, league: lg.slug, person_ids: rows.map((r) => r.p) }, by);
      stmts.push(
        DB.prepare(`INSERT INTO section_players (season_id, section, person_id, salary_s, salary_g, created_at, created_by)
          SELECT ?, ?, j.value ->> 'p', o.salary_s, o.salary_g, ?, ? FROM json_each(?) j LEFT JOIN section_players o ON o.season_id = ? AND o.section = ? AND o.person_id = j.value ->> 'p' WHERE true
          ON CONFLICT (season_id, section, person_id) DO UPDATE SET salary_s = COALESCE(salary_s, excluded.salary_s), salary_g = COALESCE(salary_g, excluded.salary_g)`).bind(to, lg.section, at, by, J, from, lg.section),
        DB.prepare(`INSERT INTO league_players (season_id, league, person_id, pos, hold, created_at, created_by) SELECT ?, ?, j.value ->> 'p', j.value ->> 'pos', j.value ->> 'hold', ?, ? FROM json_each(?) j WHERE true
          ON CONFLICT (season_id, league, person_id) DO UPDATE SET hold = excluded.hold, updated_at = excluded.created_at, updated_by = excluded.created_by`).bind(to, lg.slug, at, by, J),
        DB.prepare(`INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by) SELECT ?, ?, j.value ->> 'team', j.value ->> 'p', j.value ->> 'pos', ?, ? FROM json_each(?) j WHERE j.value ->> 'team' IS NOT NULL`).bind(to, lg.slug, at, by, J));
      if (owe) stmts.push(owe);
    }
    if (what.captains) {   // the captain accounts too: the same team in the new season (a disabled account does not come along)
      const map = JSON.stringify(teams.filter((t) => t.to && (!what.team_ids || what.team_ids.has(t.id))).map((t) => ({ a: t.id, b: t.to })));
      const accessAt = stmts.length;
      stmts.push(DB.prepare(`INSERT INTO captain_access (captain_id, season_id, league, team_id, team_abb, team_name, team_ref, created_at, created_by)
        SELECT DISTINCT a.captain_id, t.season_id, t.league, COALESCE(t.nbhpa_team_id, ''), t.abb, t.name, t.id, ?, ? FROM json_each(?) j JOIN captain_access a ON a.team_ref = j.value ->> 'a' AND a.revoked_at IS NULL
        JOIN captains c ON c.id = a.captain_id AND c.disabled_at IS NULL JOIN teams t ON t.id = j.value ->> 'b'
        WHERE NOT EXISTS (SELECT 1 FROM captain_access x WHERE x.captain_id = a.captain_id AND x.team_ref = t.id AND x.revoked_at IS NULL)`).bind(at, by, map));
      stmts.push(DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(to, lg.slug));
      const res = await DB.batch(stmts);
      sum.access += res[accessAt].meta.changes;
    } else if (stmts.length) await DB.batch([...stmts, DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(to, lg.slug)]);
  }
  return sum;
}

export async function carryApi({ req, env, url, path, m, admin, audit, seasonData }) {
  const x = path.match(/^\/seasons\/(\d+)\/carry$/), h = path.match(/^\/rosters\/(\d+)\/captain$/), DB = env.DB;
  if (!x && !h) return null;
  // The captain of a team, marked on the roster (owner: the teams and their captains carry over): POST { on }
  if (h) {
    if (m !== 'POST') return null;
    const r = await DB.prepare('SELECT r.id, r.season_id, r.league, r.team_id, r.person_id, r.pos, p.name FROM rosters r JOIN people p ON p.id = r.person_id WHERE r.id = ? AND r.removed_at IS NULL').bind(Number(h[1])).first();
    if (!r) return fail(404, 'roster');
    if (await isArchived(DB, r.season_id)) return fail(409, 'season_archived');
    const on = !!(await readJson(req) || {}).on, at = now();
    await DB.batch([
      DB.prepare(`INSERT INTO league_players (season_id, league, person_id, pos, hold, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (season_id, league, person_id) DO UPDATE SET hold = excluded.hold, updated_at = excluded.created_at, updated_by = excluded.created_by`).bind(r.season_id, r.league, r.person_id, r.pos, on ? 'captain' : null, at, admin.id),
      DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(r.season_id, r.league)]);
    await audit(on ? 'roster.captain' : 'roster.captain-off', 'person:' + r.person_id, { season: r.season_id, league: r.league, team: r.team_id, name: r.name });
    return json({ ok: true });
  }
  const data = await seasonData();
  if (!data) return fail(503, 'snapshot');
  const to = await DB.prepare('SELECT id, name, seq, status FROM seasons WHERE id = ?').bind(Number(x[1])).first();
  if (!to) return fail(404, 'season');
  const pick = async (id) => (id ? DB.prepare('SELECT id, name, seq, status FROM seasons WHERE id = ? AND id <> ?').bind(Number(id), to.id).first() : seasonBefore(DB, to));
  if (m === 'GET') {
    const from = await pick(url.searchParams.get('from')), lg = data.leagues.find((l) => l.slug === url.searchParams.get('league'));
    if (!lg) return fail(400, 'league');
    return json({ to, from: from || null, league: lg.slug, ...(from ? await look(DB, { from: from.id, to: to.id, league: lg.slug, section: lg.section }) : { teams: [], people: [] }) });
  }
  if (m === 'POST') {
    if (to.status === 'archived') return fail(409, 'season_archived');
    const b = await readJson(req, 200000) || {}, from = await pick(b.from);
    if (!from) return fail(400, 'carry_from');
    const leagues = data.leagues.filter((l) => !Array.isArray(b.leagues) || b.leagues.includes(l.slug));
    const ids = (v) => (Array.isArray(v) ? new Set(v.map(Number)) : null);
    const sum = await carry(DB, data, { from: from.id, to: to.id, leagues, what: { teams: !!b.teams, captains: !!b.captains, players: !!b.players, team_ids: ids(b.team_ids), person_ids: ids(b.person_ids), as: b.as } }, admin.id);
    await audit('season.carry', 'season:' + to.id, { from: from.id, leagues: leagues.map((l) => l.slug), ...sum });
    return json({ ok: true, from, ...sum });
  }
  return null;
}
