// Captain API: /api/captain/...  Every route except sign-in needs a captain session (cookie __Host-ldhml_captain).
// A captain sees and acts for their own teams only: open access rows (captain_access, team_ref) in seasons not archived.
// Every change writes an audit row (actor_kind 'captain').
import { json, fail, readJson, cleanEmail, isLocal, now } from './http.js';
import { startLogin, verifyLogin, sessionUser, endSession, sessionCookie, clearCookie } from './auth.js';
import { isDemo, demoCaptainApi } from './demo.js';
import { sendCode, signInLink } from './email.js';
import { replacementApi } from './replacements.js';
import { lineupApi } from './lineups.js';
import { teamPayments } from './payments.js';
import { isOn } from './features.js';
import { seasonData, leaguesBySeason } from './leagues.js';

const audit = (env, cap, action, target, detail) =>
  env.DB.prepare('INSERT INTO audit (at, actor_kind, actor_id, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(now(), 'captain', cap.id, action, target, detail ? JSON.stringify(detail) : null).run();

/** The captain's teams: open access, seasons not archived, newest season first. */
const myTeams = (env, cap) => env.DB.prepare(`SELECT t.id, t.season_id, t.league, t.name, t.abb, t.logo, t.nbhpa_team_id, s.name AS season_name, s.status AS season_status
  FROM captain_access a JOIN teams t ON t.id = a.team_ref JOIN seasons s ON s.id = t.season_id
  LEFT JOIN season_leagues sl ON sl.season_id = t.season_id AND sl.league = t.league
  WHERE a.captain_id = ? AND a.revoked_at IS NULL AND s.status <> 'archived' AND COALESCE(sl.enabled, 1) = 1 ORDER BY s.created_at DESC, s.id DESC, t.league, t.name COLLATE NOCASE`).bind(cap.id).all().then((r) => r.results);

export async function captainApi(req, env, url) {
  const path = url.pathname.replace(/^\/api\/captain/, '') || '/';
  const m = req.method;

  // ---- sign-in (no session needed): same rules as the admin sign-in ----
  // The online demo (DEMO=1): the demo key, then a captain picked from a list (src/demo.js).
  if (path === '/demo-accounts' || path === '/demo-login') {
    if (!isDemo(env)) return fail(404, 'not_found');
    const r = await demoCaptainApi(req, env, url, path);
    if (!r) return fail(404, 'not_found');
    if (r instanceof Response) return r;
    return json({ ok: true, captain: { name: r.user.name, demo: true } }, 200, { 'Set-Cookie': sessionCookie('captain', r.token) });
  }
  if (m === 'POST' && path === '/login/start') {
    const body = await readJson(req), email = body && cleanEmail(body.email);
    if (!email) return fail(400, 'email');
    const r = await startLogin(env, 'captain', email, req.headers.get('CF-Connecting-IP'));
    if (r.code) await sendCode(env, url, email, r.code, signInLink(env.CAPTAIN_URL || url.origin + '/captain/', email, r.code));
    return json({ ok: true, ...(env.DEV === '1' && isLocal(url) && r.code ? { devCode: r.code } : {}) });
  }
  if (m === 'POST' && path === '/login/verify') {
    const body = await readJson(req), email = body && cleanEmail(body.email);
    const r = email && await verifyLogin(env, 'captain', email, String(body.code || '').trim());
    if (!r) return fail(401, 'code');
    await audit(env, r.user, 'captain.login', 'captain:' + r.user.id);
    return json({ ok: true, captain: { name: r.user.name } }, 200, { 'Set-Cookie': sessionCookie('captain', r.token) });
  }

  const cap = await sessionUser(env, req, 'captain');
  if (!cap) return fail(401, 'session');

  if (m === 'POST' && path === '/logout') {
    await endSession(env, req, 'captain');
    return json({ ok: true }, 200, { 'Set-Cookie': clearCookie('captain') });
  }
  if (m === 'GET' && path === '/me') return json({ captain: { name: cap.name, email: cap.email, demo: isDemo(env) } });

  // My teams, each with its roster (salaries of its section's list) and its league rules.
  if (m === 'GET' && path === '/teams') {
    const data = await seasonData(env, url), teams = await myTeams(env, cap);
    const out = [], payOn = await isOn(env, 'pay');   // payments switched off: nothing about them reaches a captain (owner, 2026-12-25)
    for (const t of teams) {
      const lg = data && data.leagues.find((l) => l.slug === t.league);
      const { results: roster } = await env.DB.prepare(`SELECT r.person_id, r.pos, p.name, p.site_id, p.sex, sp.salary_s, sp.salary_g FROM rosters r JOIN people p ON p.id = r.person_id
        LEFT JOIN section_players sp ON sp.season_id = r.season_id AND sp.section = ? AND sp.person_id = r.person_id
        WHERE r.team_id = ? AND r.removed_at IS NULL ORDER BY r.pos DESC, p.name COLLATE NOCASE`).bind(lg ? lg.section : '', t.id).all();
      const rules = await env.DB.prepare('SELECT salary_cap, min_age_m, min_age_f, min_age_g, age_on, notes FROM season_leagues WHERE season_id = ? AND league = ?').bind(t.season_id, t.league).first();
      // what each player owes (owner, 2026-11-21: captains see the amounts, to know how much to ask); never the admins' notes
      const pays = !payOn ? {} : await teamPayments(env.DB, t, roster.map((r) => r.person_id));
      const payOf = (id) => { const y = pays[id]; return y ? { amount: y.amount, paid: y.paid, balance: y.balance, status: y.status, seasons: y.seasons, k: y.k, payments: y.payments.map((z) => ({ amount: z.amount, method: z.method, created_at: z.created_at })) } : null; };
      out.push({ ...t, rules, roster: roster.map((r) => ({ person_id: r.person_id, name: r.name, site_id: r.site_id, sex: r.sex, pos: r.pos, salary: (r.pos === 'g' ? r.salary_g : r.salary_s) ?? null, pay: payOf(r.person_id) })) });
    }
    // the leagues as they are in the seasons of these teams (names, colours: src/leagues.js)
    const by = data ? await leaguesBySeason(env, data) : {};
    return json({ teams: out, leagues: Object.fromEntries(teams.map((t) => [t.season_id, by[t.season_id] || []])) });
  }

  // The player list of my team's section, this season, to find a replacement: name, sex, salaries, teams, sign-ups.
  // Never birth dates, emails or NBHPA numbers (a captain sees what a replacement needs, nothing personal).
  if (m === 'GET' && path === '/players') {
    const mine = await myTeams(env, cap), team = mine.find((x) => x.id === Number(url.searchParams.get('team'))) || mine[0];
    const data = team && await seasonData(env, url), lg = data && data.leagues.find((l) => l.slug === team.league);
    if (!lg) return json({ players: [] });
    const leagues = data.leagues.filter((l) => l.section === lg.section).map((l) => l.slug);
    const { results: list } = await env.DB.prepare(`SELECT p.id, p.site_id, p.name, p.sex, sp.salary_s, sp.salary_g FROM section_players sp JOIN people p ON p.id = sp.person_id
      WHERE sp.season_id = ? AND sp.section = ? ORDER BY p.name COLLATE NOCASE`).bind(team.season_id, lg.section).all();
    const { results: ros } = await env.DB.prepare(`SELECT r.person_id, r.league, r.pos, t.abb, t.name AS team_name, t.nbhpa_team_id FROM rosters r JOIN teams t ON t.id = r.team_id
      WHERE r.season_id = ? AND r.removed_at IS NULL`).bind(team.season_id).all();
    const { results: ups } = await env.DB.prepare('SELECT person_id, league FROM league_players WHERE season_id = ?').bind(team.season_id).all();
    return json({ section: lg.section, players: list.map((p) => ({ ...p,
      rosters: ros.filter((r) => r.person_id === p.id && leagues.includes(r.league)).map((r) => ({ league: r.league, pos: r.pos, abb: r.abb, name: r.team_name, nbhpa_team_id: r.nbhpa_team_id })),   // this section only
      signups: ups.filter((u) => u.person_id === p.id && leagues.includes(u.league)).map((u) => u.league) })) });
  }
  const lu = await lineupApi({ env, path, m, url, isAdmin: false, teamIds: async () => (await myTeams(env, cap)).map((t) => t.id), seasonData: () => seasonData(env, url) });
  if (lu) return lu;
  const rep = await replacementApi({ req, env, url, path, m, actor: { kind: 'captain', id: cap.id },
    teamIds: async () => (await myTeams(env, cap)).map((t) => t.id),
    audit: (action, target, detail) => audit(env, cap, action, target, detail), seasonData: () => seasonData(env, url) });
  if (rep) return rep;
  return fail(404, 'not_found');
}
