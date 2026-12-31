// Tools Worker tests: sign-in security, admin API, and the admin page in jsdom. No network, no Cloudflare account.
// Runs the real Worker (tools/src/worker.js) on an in-memory SQLite that behaves like D1 (test/d1-shim.mjs).
// Needs Node 22.5+ (node:sqlite) and a build (npm run build makes dist-tools/).
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import worker from '../src/worker.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORIGIN = 'http://localhost:8787';
const season = JSON.parse(await readFile(path.join(root, 'dist-tools/data/season.json'), 'utf8'));
// A fixed "today" in the middle of the season (noon, Montréal), so the tests see past AND upcoming games in any month
// (2026-11-20: the season ended and every "upcoming game" test failed). The Worker, Node and both test pages use it.
const nights = [...new Set(season.leagues.flatMap((l) => (l.games || []).map((g) => g.date)))].sort();
const SHIFT = Date.parse(nights[Math.floor(nights.length / 2)] + 'T17:00:00Z') - Date.now();
const fixClock = (D) => class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + SHIFT); } static now() { return D.now() + SHIFT; } };
globalThis.Date = fixClock(Date);
const DB = await makeD1(path.join(root, 'tools/migrations'));
DB.raw.exec('UPDATE features SET enabled = 1');   // these tests walk through every part of the tools; the switches are tested in test-draft.mjs
const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test, Root@example.test' };
const quiet = console.log; console.log = () => {};   // the console email mode prints codes

const call = async (p, { method = 'GET', body, cookie, origin = ORIGIN, host = ORIGIN } = {}) => {
  const headers = { 'CF-Connecting-IP': '203.0.113.7' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (origin && method !== 'GET') headers.Origin = origin;
  const res = await worker.fetch(new Request(host + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }), env);
  let data = null; try { data = await res.clone().json(); } catch { /* not json */ }
  return { status: res.status, data, cookie: res.headers.get('Set-Cookie') };
};
const t0 = Math.floor(Date.now() / 1000);
await DB.prepare('INSERT INTO admins (email, name, created_at) VALUES (?, ?, ?)').bind('boss@example.test', 'Boss', t0).run();

// ---- sign-in ----
let r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'nobody@example.test' } });
assert.equal(r.status, 200); assert.equal(r.data.ok, true);
assert.equal(r.data.devCode, undefined, 'no code for an unknown email');
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'not-an-email' } });
assert.equal(r.status, 400);
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'BOSS@example.test ' } });
assert.equal(r.status, 200); assert.match(r.data.devCode, /^\d{6}$/, 'code for an admin (dev only), email is case-insensitive');
const code1 = r.data.devCode;
const wrong = code1 === '000000' ? '111111' : '000000';
for (let i = 0; i < 5; i++) assert.equal((await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: wrong } })).status, 401);
assert.equal((await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: code1 } })).status, 401, 'after 5 wrong tries the code is dead');
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } });
r = await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: r.data.devCode } });
assert.equal(r.status, 200);
assert.match(r.cookie, /^__Host-ldhml_admin=[A-Za-z0-9_-]{40,}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=\d+$/, 'safe session cookie');
const cookie = r.cookie.split(';')[0];
r = await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: r.data.devCode } });
assert.equal(r.status, 401, 'a code works once');

// stored data: no raw email, IP or code in login_codes; no raw token in sessions
const codesDump = JSON.stringify((await DB.prepare('SELECT * FROM login_codes').all()).results);
assert.ok(!/@|203\.0\.113/.test(codesDump), 'login_codes holds hashes only');
const token = cookie.split('=')[1];
assert.ok(!JSON.stringify((await DB.prepare('SELECT * FROM sessions').all()).results).includes(token), 'sessions hold a hash of the token, not the token');

// sessions
assert.equal((await call('/api/admin/me')).status, 401, 'no cookie: no session');
r = await call('/api/admin/me', { cookie });
assert.equal(r.status, 200); assert.equal(r.data.admin.email, 'boss@example.test');
assert.equal((await call('/api/admin/me', { cookie: '__Host-ldhml_captain=' + token })).status, 401, 'an admin token in the captain cookie does not open the admin area');

// writes from another site (CSRF) are refused
assert.equal((await call('/api/admin/seasons', { method: 'POST', body: { name: 'X' }, cookie, origin: 'https://evil.example' })).status, 403);
assert.equal((await call('/api/admin/seasons', { method: 'POST', body: { name: 'X' }, cookie, origin: null })).status, 403);

// rate limit: at most 5 codes per email per hour
for (let i = 0; i < 6; i++) r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } });
assert.equal(r.status, 200); assert.equal(r.data.devCode, undefined, 'too many codes: no new code, same answer');

// console email mode refuses to run on a real host (codes would go to logs)
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'other@example.test' }, host: 'https://tools.example.test', origin: 'https://tools.example.test' });
assert.equal(r.status, 200, 'unknown email: nothing is sent');
await DB.prepare('INSERT INTO admins (email, name, created_at) VALUES (?, ?, ?)').bind('ops@example.test', 'Ops', t0).run();
const logErr = console.error; console.error = () => {};   // the Worker logs this refusal; expected here
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'ops@example.test' }, host: 'https://tools.example.test', origin: 'https://tools.example.test' });
console.error = logErr;
assert.equal(r.status, 500, 'console mode is refused outside localhost');

// ---- seasons ----
r = await call('/api/admin/seasons', { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId) } });
assert.equal(r.status, 201); const seasonId = r.data.id;
assert.equal((await call('/api/admin/seasons', { method: 'POST', cookie, body: { name: season.seasonName } })).status, 409, 'same season twice');
assert.equal((await call('/api/admin/seasons', { method: 'POST', cookie, body: { name: '', nbhpa_season_id: 'abc' } })).status, 400);
r = await call('/api/admin/seasons', { method: 'POST', cookie, body: { name: 'Hiver 2027', status: 'upcoming' } });
const futureId = r.data.id;
r = await call('/api/admin/seasons', { cookie });
assert.equal(r.data.seasons.length, 2); assert.equal(r.data.seasons.find((s) => s.id === seasonId).key, season.seasonName.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'));
// ---- one live season (en cours); an archived season is read only; the public season ----
assert.equal((await call('/api/admin/seasons', { cookie })).data.seasons.find((x) => x.id === seasonId).status, 'active', 'the first season is the live one');
r = await call('/api/public/season');
assert.equal(r.data.season.nbhpa_season_id, season.seasonId, 'public: the live season'); assert.ok(!JSON.stringify(r.data).includes('@'), 'no personal data');
r = await call('/api/admin/seasons/' + futureId, { method: 'POST', cookie, body: { name: 'Hiver 2027', nbhpa_season_id: '', status: 'active' } });
assert.deepEqual(r.data.archived, [seasonId], 'making a season live archives the live one (one at a time)');
assert.equal((await call('/api/admin/teams', { method: 'POST', cookie, body: { season_id: seasonId, league: season.leagues[0].slug, name: 'X', abb: 'X' } })).data.error, 'season_archived', 'an archived season is read only');
assert.equal((await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', salary_cap: 5 } })).data.error, 'season_archived');
assert.equal((await call('/api/public/season')).data.season.name, 'Hiver 2027', 'the public season follows');
r = await call('/api/admin/seasons/' + seasonId, { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId), status: 'active' } });
assert.deepEqual(r.data.archived, [futureId], 'back');
// the playoffs (owner, 2026-11-25): their own NBHPA season, linked to the season; optional, kept when not sent
r = await call('/api/admin/seasons/' + seasonId, { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId), nbhpa_playoff_season_id: '4409', status: 'active' } });
assert.equal(r.status, 200, 'a playoff season no.');
assert.equal((await call('/api/public/season')).data.season.nbhpa_playoff_season_id, 4409, 'public: the playoff season of the live season');
assert.equal((await call('/api/admin/seasons/' + seasonId, { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId), nbhpa_playoff_season_id: String(season.seasonId), status: 'active' } })).status, 400, 'the playoffs are not the season itself');
assert.equal((await call('/api/admin/seasons/' + seasonId, { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId), nbhpa_playoff_season_id: 'x', status: 'active' } })).status, 400, 'a playoff no. is a number');
await call('/api/admin/seasons/' + seasonId, { method: 'POST', cookie, body: { name: season.seasonName, nbhpa_season_id: String(season.seasonId), status: 'active' } });
assert.equal((await call('/api/admin/seasons', { cookie })).data.seasons.find((x) => x.id === seasonId).nbhpa_playoff_season_id, 4409, 'kept when the form does not send it');
assert.ok(await DB.prepare("SELECT 1 FROM audit WHERE action = 'season.update' AND detail LIKE '%nbhpa_playoff_season_id%4409%'").first(), 'in the log');
assert.equal((await call('/api/admin/seasons/' + futureId, { method: 'POST', cookie, body: { name: 'Hiver 2027', status: 'upcoming' } })).status, 200, 'an archived season can change status again');
assert.equal((await call('/api/admin/seasons/' + futureId, { method: 'POST', cookie, body: { name: season.seasonName, status: 'upcoming' } })).data.error, 'season_exists', 'no two seasons with the same name');
r = await call('/api/admin/seasons', { method: 'POST', cookie, body: { name: 'Été 2027' } });
assert.equal((await call('/api/admin/seasons', { cookie })).data.seasons.find((x) => x.id === r.data.id).status, 'upcoming', 'a new season is upcoming once a season is live (preparing the next one never archives the current one)');
await call('/api/admin/seasons/' + r.data.id + '/delete', { method: 'POST', cookie, body: {} });
assert.ok((await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action = 'season.update'").first('n')) >= 3, 'season changes are logged');

// ---- captains ----
r = await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'Marco Normandin', email: 'Marco@Example.test', person_id: 'L0137' } });
assert.equal(r.status, 201); const capId = r.data.id;
assert.equal((await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'Twin', email: 'marco@example.test' } })).status, 409, 'one account per email');
assert.equal((await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'X', email: 'bad' } })).status, 400);
assert.equal((await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'X', email: 'x@example.test', person_id: 'DROP TABLE' } })).status, 400);

// ---- edit a captain (typo fix): a new email ends sessions and pending codes ----
r = await call('/api/admin/captains/' + capId, { method: 'POST', cookie, body: { name: 'Marco Normandin', email: 'marco@example.test', person_id: 'L0137' } });
assert.deepEqual(r.data.changed, [], 'no change: nothing written');
await DB.prepare("INSERT INTO sessions (token_h, kind, user_id, created_at, expires_at) VALUES ('edit', 'captain', ?, 0, 9999999999)").bind(capId).run();
await DB.prepare("INSERT INTO login_codes (kind, email_h, user_id, code_h, created_at, expires_at) VALUES ('captain', 'old', ?, 'x', 0, 9999999999)").bind(capId).run();
r = await call('/api/admin/captains/' + capId, { method: 'POST', cookie, body: { name: 'Marc Normandn', email: 'marc@example.test', person_id: 'L0137' } });
assert.equal(r.status, 200); assert.deepEqual(r.data.changed.sort(), ['email', 'name']);
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM sessions WHERE kind = 'captain' AND user_id = ?").bind(capId).first('n'), 0, 'new email: sessions end');
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM login_codes WHERE kind = 'captain' AND user_id = ?").bind(capId).first('n'), 0, 'new email: a code sent to the old address is cancelled');
await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'Other Captain', email: 'other-cap@example.test' } });
assert.equal((await call('/api/admin/captains/' + capId, { method: 'POST', cookie, body: { name: 'X', email: 'other-cap@example.test' } })).status, 409, 'cannot take the email of another captain');
assert.equal((await call('/api/admin/captains/' + capId, { method: 'POST', cookie, body: { name: '', email: 'bad' } })).status, 400);
assert.equal((await call('/api/admin/captains/99999', { method: 'POST', cookie, body: { name: 'X', email: 'x@example.test' } })).status, 404);
r = await call('/api/admin/captains/' + capId, { method: 'POST', cookie, body: { name: 'Marco Normandin', email: 'Marco@Example.test', person_id: 'L0137' } });
assert.deepEqual(r.data.changed.sort(), ['email', 'name'], 'fixed back');
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action = 'captain.update'").first('n'), 2, 'edits are logged');

// ---- our teams: imported from the stats data for the current season; created by hand for any season ----
const lg = season.leagues[0], team = lg.teams[0];
r = await call('/api/admin/teams/import', { method: 'POST', cookie, body: { season_id: seasonId } });
assert.equal(r.data.added, season.leagues.reduce((a, l) => a + l.teams.length, 0), 'every team of the data is imported');
assert.equal((await call('/api/admin/teams/import', { method: 'POST', cookie, body: { season_id: seasonId } })).data.added, 0, 'import twice: nothing new');
assert.equal((await call('/api/admin/teams/import', { method: 'POST', cookie, body: { season_id: futureId } })).data.error, 'no_season_data', 'no stats data for a future season');
assert.equal((await call('/api/admin/teams/import', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro' } })).data.added, 0, 'import one league: nothing new');
assert.equal((await call('/api/admin/teams/import', { method: 'POST', cookie, body: { season_id: seasonId, league: 'nope' } })).status, 400, 'import: unknown league');
const teamsNow = (await call('/api/admin/teams?season=' + seasonId, { cookie })).data.teams;
const ref = (l, t) => teamsNow.find((x) => x.league === l.slug && x.nbhpa_team_id === t.id).id;

// ---- our schedule: imported from the stats data (optional), or typed by hand; an import never overwrites a hand edit ----
const dataGames = season.leagues.reduce((a, l) => a + (l.games || []).length, 0);
r = await call('/api/admin/games/import?season=' + seasonId, { cookie });
assert.ok(r.data.available && r.data.add > 0 && r.data.add + r.data.unmatched === dataGames && r.data.update === 0, 'import preview: every game of the data, nothing written');
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM games').first('n'), 0, 'a preview writes nothing');
const addN = r.data.add;
r = await call('/api/admin/games/import', { method: 'POST', cookie, body: { season_id: seasonId } });
assert.equal(r.data.added, addN, 'the import adds the games');
assert.equal((await call('/api/admin/games/import', { method: 'POST', cookie, body: { season_id: seasonId } })).data.added, 0, 'import twice: nothing new');
assert.equal((await call('/api/admin/games/import', { method: 'POST', cookie, body: { season_id: futureId } })).data.error, 'no_season_data', 'no schedule data for a future season');
assert.equal((await call('/api/admin/games/import?season=' + futureId, { cookie })).data.available, false);
const gamesRetro = (await call('/api/admin/games?season=' + seasonId + '&league=retro', { cookie })).data.games;
const gref = (nbId) => gamesRetro.find((x) => x.nbhpa_game_id === String(nbId)).id;   // NBHPA game no. -> our game id
{
  const g0 = gamesRetro[0], same = { season_id: seasonId, league: 'retro', date: g0.date, time: g0.time, venue: 'Aréna test', court: g0.court, away_team: g0.away.id, home_team: g0.home.id };
  assert.equal((await call('/api/admin/games/' + g0.id, { method: 'POST', cookie, body: same })).status, 200, 'a game edited by hand');
  r = await call('/api/admin/games/import?season=' + seasonId, { cookie });
  assert.equal(r.data.kept, 1, 'the import leaves a hand-edited game alone');
  await call('/api/admin/games/import', { method: 'POST', cookie, body: { season_id: seasonId } });
  assert.equal(await DB.prepare('SELECT venue FROM games WHERE id = ?').bind(g0.id).first('venue'), 'Aréna test', 'still as edited');
  await DB.prepare('UPDATE games SET venue = ?, edited = 0 WHERE id = ?').bind(g0.venue, g0.id).run();
  const mk = (x) => call('/api/admin/games', { method: 'POST', cookie, body: { ...same, date: '2027-03-01', time: '20:00', ...x } });
  assert.equal((await mk({ home_team: g0.away.id })).data.error, 'game', 'two different teams');
  assert.equal((await mk({ date: 'mardi' })).data.error, 'game', 'a real date');
  assert.equal((await mk({ away_team: 999999 })).data.error, 'game', 'teams of the league');
  r = await mk({});
  assert.equal(r.status, 201, 'a game created by hand (no NBHPA)');
  assert.equal((await DB.prepare('SELECT edited, nbhpa_game_id FROM games WHERE id = ?').bind(r.data.id).first()).edited, 1);
  assert.equal((await call('/api/admin/games/' + r.data.id + '/delete', { method: 'POST', cookie, body: {} })).status, 200, 'an unused game can be deleted');
  assert.equal((await call('/api/admin/games', { method: 'POST', body: same })).status, 401, 'visitors: no schedule edits');
}
const teamRef = ref(lg, team);
r = await call('/api/admin/teams', { method: 'POST', cookie, body: { season_id: futureId, league: lg.slug, name: 'Équipe Future', abb: 'fut' } });
assert.equal(r.status, 201, 'a team can exist before NBHPA has it'); const futureTeam = r.data.id;

// ---- access per season and team (our team) ----
r = await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capId, team_ref: teamRef } });
assert.equal(r.status, 201); const accId = r.data.id;
assert.equal((await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capId, team_ref: teamRef } })).status, 409, 'same access twice');
assert.equal((await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capId, team_ref: 999999 } })).status, 400, 'unknown team');
r = await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capId, team_ref: futureTeam } });
assert.equal(r.status, 201, 'access to a team without NBHPA id (future season)');
await call('/api/admin/access/' + r.data.id + '/revoke', { method: 'POST', cookie, body: {} });
r = await call('/api/admin/captains', { cookie });
const cap = r.data.captains.find((c) => c.id === capId);
assert.equal(cap.email, 'marco@example.test'); assert.equal(cap.access.length, 1);
assert.equal(cap.access[0].team_ref, teamRef);
assert.deepEqual([cap.access[0].season_id, cap.access[0].league, cap.access[0].team_id, cap.access[0].team_abb], [seasonId, lg.slug, team.id, team.abb]);
assert.equal((await call('/api/admin/access/' + accId + '/revoke', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal((await call('/api/admin/access/' + accId + '/revoke', { method: 'POST', cookie, body: {} })).status, 404, 'revoked once');
r = await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capId, team_ref: teamRef } });
assert.equal(r.status, 201, 'access can be given again after a revoke (history stays)');
assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM captain_access WHERE captain_id = ?').bind(capId).first('n')), 3);

// disable a captain: their sessions end
await DB.prepare("INSERT INTO sessions (token_h, kind, user_id, created_at, expires_at) VALUES ('x', 'captain', ?, 0, 9999999999)").bind(capId).run();
assert.equal((await call('/api/admin/captains/' + capId + '/disable', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM sessions WHERE kind = 'captain' AND user_id = ?").bind(capId).first('n'), 0);
assert.equal((await call('/api/admin/captains/' + capId + '/enable', { method: 'POST', cookie, body: {} })).status, 200);

// ---- roster layer: the local seed from the stats data (safe to run twice) ----
const { seedSql } = await import('../scripts/seed-local.mjs');
const regJson = JSON.parse(await readFile(path.join(root, 'registry/people.json'), 'utf8'));
const count = async (tb) => DB.prepare(`SELECT COUNT(*) AS n FROM ${tb}`).first('n');
DB.raw.exec(seedSql(season, regJson));
const seeded = { people: await count('people'), lists: await count('section_players'), rosters: await count('rosters'), teams: await count('teams'), games: await count('games') };
assert.equal(seeded.people, season.people.length, 'one person per player of the data');
const secOf = Object.fromEntries(season.leagues.map((l) => [l.slug, l.section]));
assert.equal(seeded.lists, season.people.reduce((a, p) => a + new Set(Object.keys(p.lg).map((s) => secOf[s])).size, 0), 'each person on the list of each section they play in');
assert.equal(seeded.rosters, season.people.reduce((a, p) => a + Object.keys(p.lg).length, 0), 'each person on their main team, in each league');
DB.raw.exec(seedSql(season, regJson));
assert.deepEqual({ people: await count('people'), lists: await count('section_players'), rosters: await count('rosters'), teams: await count('teams'), games: await count('games') }, seeded, 'running the seed again changes nothing');
assert.equal(seeded.games, addN, 'the seed brings the schedule (the games imported above stay as they are)');
// demo salaries (local tests only): from the stats, 2 to 6 by 0.5, goalies 4, every Retro team under the 41 cap
{
  const { demoSalaries, demoSql } = await import('../scripts/seed-local.mjs');
  const stats = Object.fromEntries(await Promise.all(season.leagues.map(async (l) => [l.slug, { players: JSON.parse(await readFile(path.join(root, 'data', l.slug, 'players.json'), 'utf8')) }])));
  const sal = demoSalaries(season, regJson, stats), vals = [...sal.values()];
  assert.ok(vals.every((v) => v.s >= 2 && v.s <= 6 && v.s * 2 === Math.round(v.s * 2) && v.g === 4), 'demo salaries: 2 to 6 by 0.5, goalies 4');
  assert.ok(new Set(vals.map((v) => v.s)).size >= 5, 'demo salaries follow the stats (spread)');
  for (const t of season.leagues.find((l) => l.slug === 'retro').teams) {
    const pay = season.people.filter((p) => p.lg.retro && p.lg.retro[0] === t.abb).reduce((x, p) => x + sal.get('draft:' + p.id)[p.pos.retro === 'g' ? 'g' : 's'], 0);
    assert.ok(pay <= 41, 'demo: Retro team ' + t.abb + ' under the cap (' + pay + ')');
  }
  assert.ok(/UPDATE section_players SET salary_s = .* AND salary_s IS NULL AND salary_g IS NULL;/.test(demoSql(season, regJson, stats)), 'demo fills only empty salaries');
}
const marco = await DB.prepare("SELECT id FROM people WHERE site_id = 'L0137'").first('id');
const retro = season.leagues.find((l) => l.slug === 'retro');
const mainAbb = season.people.find((p) => p.id === 'L0137').lg.retro[0];

// people and the league player list
r = await call('/api/admin/people?season=' + seasonId + '&section=draft', { cookie });
assert.equal(r.data.players.length, await DB.prepare("SELECT COUNT(*) AS n FROM section_players WHERE section = 'draft'").first('n'));
const mp = r.data.players.find((p) => p.id === marco);
assert.ok(mp.rosters.some((x) => x.league === 'retro' && x.abb === mainAbb), 'Marco is on his main Retro team');
assert.ok(mp.rosters.every((x) => secOf[x.league] === 'draft'), 'the Draft list shows only rosters of Draft-section leagues');
const mpDraftPos = mp.rosters.find((x) => x.league === 'draft');
if (mpDraftPos) assert.equal(mpDraftPos.pos, season.people.find((p) => p.id === 'L0137').pos.draft === 'g' ? 'g' : 's', 'the seed keeps the position (a goalie stays a goalie)');
assert.equal((await call('/api/admin/people?season=' + seasonId + '&section=nope', { cookie })).status, 400);

// rosters: one team per league and season; removing keeps history
const tRef = (abb) => teamsNow.find((x) => x.league === 'retro' && x.abb === abb).id;
const otherAbb = retro.teams.find((x) => x.abb !== mainAbb).abb;
r = await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tRef(otherAbb), person_id: marco, pos: 's' } });
assert.equal(r.status, 409); assert.equal(r.data.error, 'already_on_roster'); assert.ok(r.data.team, 'says which team');
const marcoRow = await DB.prepare("SELECT id FROM rosters WHERE person_id = ? AND league = 'retro' AND removed_at IS NULL").bind(marco).first('id');
assert.equal((await call('/api/admin/rosters/' + marcoRow + '/remove', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tRef(otherAbb), person_id: marco, pos: 'g' } })).status, 201, 'moved to another team, as a goalie');
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM rosters WHERE person_id = ? AND league = 'retro'").bind(marco).first('n'), 2, 'the move keeps the history');
assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tRef(otherAbb), person_id: marco, pos: 'x' } })).status, 400);

// a new person (not in the NBHPA data yet), birth month and year, salaries per position
r = await call('/api/admin/people', { method: 'POST', cookie, body: { name: 'Nouvelle Joueuse', sex: 'f', birth_month: 3, birth_year: 1984 } });
assert.equal(r.status, 201); const nj = r.data.id;
assert.equal((await call('/api/admin/people', { method: 'POST', cookie, body: { name: 'X', birth_month: 3 } })).status, 400, 'a birth month needs a year');
assert.equal((await call('/api/admin/people', { method: 'POST', cookie, body: { name: 'X', site_id: 'L0137' } })).status, 409, 'site id taken');
assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tRef(mainAbb), person_id: nj, pos: 'g' } })).data.error, 'not_registered', 'must be on the section list first');
assert.equal((await call('/api/admin/section-players', { method: 'POST', cookie, body: { season_id: seasonId, section: 'draft', person_id: nj, salary_s: 4, salary_g: -1 } })).status, 400, 'salaries are positive');
assert.equal((await call('/api/admin/section-players', { method: 'POST', cookie, body: { season_id: seasonId, section: 'draft', person_id: nj, salary_s: 4, salary_g: 6.5 } })).status, 200);
assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tRef(mainAbb), person_id: nj, pos: 'g' } })).status, 201);
r = await call('/api/admin/teams?season=' + seasonId, { cookie });
const njRow = r.data.teams.find((x) => x.id === tRef(mainAbb)).roster.find((x) => x.person_id === nj);
assert.deepEqual([njRow.pos, njRow.salary_g, njRow.salary_s], ['g', 6.5, 4], 'the team view carries both salaries; the position decides which counts');
assert.equal((await call('/api/admin/section-players/' + (await DB.prepare("SELECT id FROM section_players WHERE person_id = ?").bind(nj).first('id')) + '/delete', { method: 'POST', cookie, body: {} })).data.error, 'on_roster');
assert.equal((await call('/api/admin/people/' + nj, { method: 'POST', cookie, body: { name: 'Nouvelle Joueuse', sex: 'f', birth_month: 4, birth_year: 1984 } })).status, 200, 'edit a person');

// league rules: one row per league and season (upsert)
assert.equal((await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', salary_cap: 25, min_age_m: 40, min_age_f: 35, min_age_g: 30, notes: 'Plafond et âge pour les remplaçants' } })).status, 200);
assert.equal((await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', salary_cap: 26, min_age_m: 40, min_age_f: 35, min_age_g: 30 } })).status, 200);
r = await call('/api/admin/rules?season=' + seasonId, { cookie });
assert.equal(r.data.rules.length, 1); assert.equal(r.data.rules[0].salary_cap, 26, 'the second save updates the same row');
assert.equal((await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', salary_cap: -5 } })).status, 400);
assert.equal((await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'nope', salary_cap: 5 } })).status, 400);

// ---- sign-ups: who plays in a league this season. Simple on purpose: no limits, no waiting list; admins manage ----
{
  const su = (league) => call('/api/admin/league-players?season=' + seasonId + '&league=' + league, { cookie });
  r = await su('retro');
  const openRetro = await DB.prepare("SELECT COUNT(*) AS n FROM rosters WHERE season_id = ? AND league = 'retro' AND removed_at IS NULL").bind(seasonId).first('n');
  assert.equal(r.data.counts.m + r.data.counts.f + r.data.counts.g, openRetro, 'everyone on a team plays in the league (the seed and a roster add write the sign-up)');
  assert.equal(r.data.pool, 0, 'nobody signed up without a team');
  // a draft league: an admin signs a new person up (no team yet = the draft pool)
  const pd = (await call('/api/admin/people', { method: 'POST', cookie, body: { name: 'Repêché Test', sex: 'm' } })).data.id;
  r = await call('/api/admin/league-players', { method: 'POST', cookie, body: { season_id: seasonId, league: 'draft', person_id: pd, pos: 's' } });
  assert.equal(r.status, 201); const suId = r.data.id;
  assert.ok(await DB.prepare("SELECT 1 FROM section_players WHERE season_id = ? AND section = 'draft' AND person_id = ?").bind(seasonId, pd).first(), 'a sign-up puts the person on the section list');
  assert.equal((await call('/api/admin/league-players', { method: 'POST', cookie, body: { season_id: seasonId, league: 'draft', person_id: pd, pos: 's' } })).data.error, 'signup_exists', 'one sign-up per league');
  assert.equal((await call('/api/admin/league-players', { method: 'POST', cookie, body: { season_id: seasonId, league: 'draft', person_id: pd, pos: 'x' } })).status, 400);
  r = await su('draft');
  assert.ok(r.data.signups[0].person_id === pd && !r.data.signups[0].team && r.data.pool === 1, 'the draft pool first');
  // the draft (or an admin) puts them on a team; off the team in a draft league = back in the pool
  const draftTeam = teamsNow.find((x) => x.league === 'draft').id;
  assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: draftTeam, person_id: pd, pos: 's' } })).status, 201);
  assert.ok((await su('draft')).data.signups.find((x) => x.person_id === pd).team, 'the sign-up shows the team');
  assert.equal((await call('/api/admin/league-players/' + suId + '/delete', { method: 'POST', cookie, body: {} })).data.error, 'on_roster', 'on a team: take them off the team first');
  const rosterOf = () => DB.prepare('SELECT id FROM rosters WHERE person_id = ? AND removed_at IS NULL').bind(pd).first('id');
  await call('/api/admin/rosters/' + await rosterOf() + '/remove', { method: 'POST', cookie, body: {} });
  assert.equal((await su('draft')).data.pool, 1, 'a draft league: off the team, back in the pool');
  r = await call('/api/admin/people?season=' + seasonId + '&section=draft', { cookie });
  assert.deepEqual(r.data.players.find((p) => p.id === pd).signups.map((u) => [u.league, u.pos, u.hold]), [['draft', 's', null]], 'the section list says where each person plays (none = a replacement player)');
  assert.equal((await call('/api/admin/league-players/' + suId + '/delete', { method: 'POST', cookie, body: {} })).status, 200, 'remove the sign-up');
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE person_id = ?').bind(pd).first('n'), 0);
  // the old way still works with no sign-up step: put a person on a team (here a team league), take them off
  const tl = season.leagues.find((l) => l.section !== 'draft'), tlTeam = teamsNow.find((x) => x.league === tl.slug).id;
  await call('/api/admin/section-players', { method: 'POST', cookie, body: { season_id: seasonId, section: tl.section, person_id: pd } });
  assert.equal((await call('/api/admin/rosters', { method: 'POST', cookie, body: { team_id: tlTeam, person_id: pd, pos: 's' } })).status, 201, 'teams and players, as before: no sign-up step');
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE person_id = ? AND league = ?').bind(pd, tl.slug).first('n'), 1, 'the roster add signs them up');
  await call('/api/admin/rosters/' + await rosterOf() + '/remove', { method: 'POST', cookie, body: {} });
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE person_id = ?').bind(pd).first('n'), 0, 'a team league: off the team = out of the league');
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action LIKE 'signup.%'").first('n'), 2, 'sign-ups are logged');
}

// ---- replacement requests: the builder data, each check, the captain flow and the admin flow ----
await DB.prepare("UPDATE section_players SET salary_s = 2, salary_g = 3 WHERE section = 'draft' AND season_id = ? AND salary_s IS NULL AND salary_g IS NULL").bind(seasonId).run();
const teamA = tRef(mainAbb), nbA = retro.teams.find((x) => x.abb === mainAbb).id;
const gamesA = retro.games.filter((g) => !g.cancelled && g.time && (g.away === nbA || g.home === nbA));
assert.ok(gamesA.length >= 2, 'the season export carries the schedule');
const gameA = gamesA[0], gameA2 = gamesA[1], oppNb = gameA.home === nbA ? gameA.away : gameA.home;
gameA.ref = gref(gameA.id); gameA2.ref = gref(gameA2.id);   // our ids of those games
const oppTeam = teamsNow.find((x) => x.league === 'retro' && x.nbhpa_team_id === oppNb).id;
r = await call('/api/admin/replacements/builder?team=' + teamA, { cookie });
assert.equal(r.status, 200); assert.equal(r.data.games.length, retro.games.filter((g) => !g.cancelled && (g.away === nbA || g.home === nbA)).length, 'builder: the team’s games');
assert.equal(r.data.candidates, null, 'no candidates before a game is chosen');
const rosterA = r.data.roster, payrollA = rosterA.reduce((a, x) => a + x.salary, 0);
assert.ok(rosterA.every((x) => x.salary != null) && !('birth_year' in rosterA[0]), 'roster with salaries, no birth dates');
await call('/api/admin/rules', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', salary_cap: payrollA, min_age_m: 40, min_age_f: 35, min_age_g: 30 } });
assert.equal((await call('/api/admin/replacements/builder?team=' + teamA + '&game=' + gameA.id, { cookie })).data.slot.ref, gameA.ref, 'builder: an NBHPA game no. maps to our game');
r = await call('/api/admin/replacements/builder?team=' + teamA + '&game=' + gameA.ref, { cookie });
const cands = r.data.candidates, onA = new Set(rosterA.map((x) => x.person_id));
assert.ok(cands.length > 0 && cands.every((c) => !onA.has(c.id)), 'candidates: the section list without the team’s own players');
assert.ok(cands.every((c) => !('birth_year' in c)), 'candidates carry no birth dates (only the age result)');
const oppIds = new Set((await DB.prepare('SELECT person_id FROM rosters WHERE team_id = ? AND removed_at IS NULL').bind(oppTeam).all()).results.map((x) => x.person_id));
assert.ok(cands.filter((c) => oppIds.has(c.id)).every((c) => c.busy && c.busy.abb), 'the opponents are busy at that time');
const free = cands.filter((c) => !c.busy);
const absentA = rosterA.find((x) => x.pos === 's' && x.salary === 2).person_id;
await DB.prepare("UPDATE people SET sex = 'm' WHERE id = ?").bind(absentA).run();
const [sub1, sub2, sub3, sub4, sub5] = free.slice(0, 5).map((c) => c.id);
const setP = (id, sex, y, mo) => DB.prepare('UPDATE people SET sex = ?, birth_year = ?, birth_month = ? WHERE id = ?').bind(sex, y, mo, id).run();
const gy = Number(gameA.date.slice(0, 4)), gm = Number(gameA.date.slice(5, 7));
await setP(sub1, 'm', 1970, 1); await setP(sub2, 'm', 1970, 1); await setP(sub3, 'f', 2000, 1); await setP(sub4, 'm', gy - 40, gm); await setP(sub5, null, null, null);
await DB.prepare("UPDATE section_players SET salary_s = 5 WHERE person_id = ? AND section = 'draft'").bind(sub2).run();
const body = (sub, extra = {}) => ({ team_id: teamA, game_id: gameA.id, lines: [{ absent_id: absentA, sub_id: sub, sub_pos: 's' }], ...extra });
const chk = async (b, c = cookie, area = 'admin') => (await call('/api/' + area + '/replacements/check', { method: 'POST', cookie: c, body: b })).data;
const st = (res, k) => (res.checks.find((x) => x.k === k) || {}).s;
r = { data: await chk(body(sub1)) };
assert.equal(r.data.result, 'ok', 'a fitting replacement passes every check: ' + JSON.stringify(r.data.checks.filter((x) => x.s !== 'ok')));
assert.deepEqual(['absent', 'listed', 'sex', 'own', 'busy', 'age', 'salary', 'cap'].map((k) => st(r.data, k)), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'], 'every check runs');
assert.equal(st(await chk(body(sub3)), 'sex'), 'fail', 'a replacement is always the same sex (every league)');
assert.equal(st(await chk(body(sub5)), 'sex'), 'warn', 'unknown sex: to check');
assert.deepEqual([r.data.payroll.before, r.data.payroll.after, r.data.payroll.cap], [payrollA, payrollA, payrollA], 'cap: payroll - absent + replacement');
let c2 = await chk(body(sub2));
assert.equal(st(c2, 'cap'), 'fail'); assert.equal(c2.payroll.after, payrollA + 3, 'over the cap by the salary difference');
assert.equal(st(await chk(body(sub3)), 'age'), 'fail', 'a woman under 35');
assert.equal(st(await chk(body(sub3, { lines: [{ absent_id: absentA, sub_id: sub3, sub_pos: 'g' }] })), 'age'), 'fail', 'under 30 as a goalie too');
assert.equal(st(await chk(body(sub4)), 'age'), 'ok', 'turns 40 in the year of the game: only the birth year counts (owner, 2026-12-29)');
assert.equal(st(await chk(body(sub5)), 'age'), 'warn', 'no birth date: to check, never a silent pass');
assert.equal(st(await chk(body([...oppIds][0])), 'busy'), 'fail', 'an opponent plays at that time');
const outsider = (await call('/api/admin/people', { method: 'POST', cookie, body: { name: 'Pas Inscrit', sex: 'm', birth_year: 1960, birth_month: 1 } })).data.id;
assert.equal(st(await chk(body(outsider)), 'listed'), 'fail', 'not on the section list');
assert.equal(st(await chk(body(rosterA.find((x) => x.person_id !== absentA).person_id)), 'own'), 'fail', 'already on the team');
assert.equal(st(await chk({ ...body(sub2), lines: [{ absent_id: sub1, sub_id: sub2, sub_pos: 's' }] }), 'absent'), 'fail', 'the absent player must be on the roster');
assert.equal((await call('/api/admin/replacements/check', { method: 'POST', cookie, body: { ...body(sub1), lines: [] } })).status, 400, 'at least one line');
assert.equal((await call('/api/admin/replacements/check', { method: 'POST', cookie, body: { ...body(sub1), lines: [{ absent_id: absentA, sub_id: absentA, sub_pos: 's' }] } })).status, 400, 'each person once');
assert.equal((await call('/api/admin/replacements/check', { method: 'POST', cookie, body: body(sub1, { game_id: gamesA.length ? '999999999' : '' }) })).data.error, 'game', 'a game of this team only');
assert.equal(st(await chk(body(sub1, { game_id: undefined, game_date: '2026-12-01' })), 'busy'), undefined, 'a date without a time: no schedule check');
// a player who is not on the list ("joueur hors-ligue"): never passes, note required; sex required, age and NBHPA no. optional
const gb = (guest) => ({ team_id: teamA, game_id: gameA.id, lines: [{ absent_id: absentA, guest, sub_pos: 's' }] });
let gc = await chk(gb({ name: 'Invité Test', sex: 'm', age: 45, nid: '987654' }));
assert.deepEqual([gc.result, st(gc, 'guest'), st(gc, 'sex'), st(gc, 'age'), st(gc, 'salary'), st(gc, 'cap')], ['fail', 'fail', 'ok', 'ok', 'warn', 'warn'], 'a guest: not on the list (fails), sex and age from what was given, salary unknown');
assert.equal(st(gc, 'busy'), undefined, 'no schedule check for a guest (no team)');
assert.equal(st(await chk(gb({ name: 'Invité Test', sex: 'm' })), 'age'), 'warn', 'age not given: to check (only in a league with an age rule)');
assert.equal(st(await chk(gb({ name: 'Invitée', sex: 'f', age: 50 })), 'sex'), 'fail', 'a guest of the other sex fails');
assert.equal((await call('/api/admin/replacements/check', { method: 'POST', cookie, body: gb({ name: 'Sans Sexe', age: 45 }) })).status, 400, 'sex is required');
assert.equal((await call('/api/admin/replacements/check', { method: 'POST', cookie, body: gb({ name: 'X', sex: 'm', nid: 'abc' }) })).status, 400, 'NBHPA no.: digits');
assert.equal((await call('/api/admin/replacements', { method: 'POST', cookie, body: gb({ name: 'Invité Test', sex: 'm', age: 45 }) })).data.error, 'note_required');
r = await call('/api/admin/replacements', { method: 'POST', cookie, body: { ...gb({ name: 'Invité Test', sex: 'm', age: 45, nid: '987654' }), note: 'Personne d’autre de libre' } });
assert.equal(r.status, 201); const rqG = r.data.id;
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM people WHERE name = 'Invité Test'").first('n'), 0, 'a guest is never added to people');
const qG = (await call('/api/admin/replacements?season=' + seasonId, { cookie })).data.replacements.find((x) => x.id === rqG);
assert.deepEqual([qG.lines[0].sub_id, qG.lines[0].sub_name, qG.lines[0].guest], [null, 'Invité Test', { name: 'Invité Test', sex: 'm', age: 45, nid: '987654' }], 'the guest is on the line');
assert.equal((await call('/api/admin/replacements/' + rqG + '/decide', { method: 'POST', cookie, body: { decision: 'refuse', note: 'Test' } })).data.status, 'refused', 'decided like any request (checks run again)');
// admin: a failing request needs a note
assert.equal((await call('/api/admin/replacements', { method: 'POST', cookie, body: body(sub2) })).data.error, 'note_required', 'a failing request needs a note');
r = await call('/api/admin/replacements', { method: 'POST', cookie, body: body(sub2, { note: 'Le capitaine paie la différence' }) });
assert.equal(r.status, 201); assert.equal(r.data.status, 'pending'); const rqA = r.data.id;
// captain: own sign-in, own team only
r = await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'Cap Retro', email: 'cap-retro@example.test' } });
const capRetro = r.data.id;
await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: capRetro, team_ref: teamA } });
r = await call('/api/captain/login/start', { method: 'POST', body: { email: 'cap-retro@example.test' } });
assert.match(r.data.devCode, /^\d{6}$/);
assert.equal((await call('/api/captain/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: r.data.devCode } })).status, 401, 'an admin email is not a captain account');
r = await call('/api/captain/login/verify', { method: 'POST', body: { email: 'cap-retro@example.test', code: r.data.devCode } });
assert.match(r.cookie, /^__Host-ldhml_captain=[A-Za-z0-9_-]{40,}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=\d+$/, 'captain cookie');
const ccookie = r.cookie.split(';')[0], ctoken = ccookie.split('=')[1];
assert.equal((await call('/api/captain/me', { cookie: ccookie })).data.captain.name, 'Cap Retro');
assert.equal((await call('/api/admin/me', { cookie: '__Host-ldhml_admin=' + ctoken })).status, 401, 'a captain session never opens the admin area');
// the captain page data: the account, every access (with who gave it), the player profile, the requests they declared, the log
r = await call('/api/admin/captains/' + capRetro, { cookie });
assert.ok(r.data.captain.name === 'Cap Retro' && r.data.access.some((a) => a.team_ref === teamA && a.granted_by) && Array.isArray(r.data.log) && r.data.log.some((a) => a.action === 'access.grant'), 'captain page: account, access with who gave it, log');
assert.ok(Array.isArray(r.data.requests) && r.data.person === null, 'captain page: requests list; no player profile linked');
assert.equal((await call('/api/admin/captains/999999', { cookie })).status, 404);
assert.equal((await call('/api/admin/captains/' + capRetro)).status, 401, 'admins only');

// a captain sees the section players (to find a replacement): nothing personal
{
  r = await call('/api/captain/players?team=' + teamA, { cookie: ccookie });
  const listN = await DB.prepare("SELECT COUNT(*) AS n FROM section_players WHERE season_id = ? AND section = 'draft'").bind(seasonId).first('n');
  assert.ok(r.data.players.length === listN && r.data.players.some((p) => p.rosters.length), 'captain: the section list with teams');
  assert.ok(r.data.players.every((p) => !('birth_year' in p) && !('nid' in p) && !('email' in p)), 'no birth dates, NBHPA numbers or emails for captains');
  assert.equal((await call('/api/captain/players?team=' + teamA)).status, 401, 'captains only');
}

// one request by id (the link a captain shares with the admins)
{
  const any = await DB.prepare('SELECT id FROM replacements ORDER BY id LIMIT 1').first('id');
  r = await call('/api/admin/replacements?id=' + any, { cookie });
  assert.ok(r.data.replacements.length === 1 && r.data.replacements[0].id === any && r.data.replacements[0].lines.length, 'one request by id, with its lines');
  assert.equal((await call('/api/admin/replacements?id=999999', { cookie })).data.replacements.length, 0);
}

// ---- admins: super admins (SUPER_ADMINS secret) manage the other admins ----
{
  assert.equal((await call('/api/admin/me', { cookie })).data.admin.super, true, 'boss is a super admin (SUPER_ADMINS)');
  // a super admin email signs in even before its row exists (the first admin of a new database)
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM admins WHERE email = 'root@example.test'").first('n'), 0);
  r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'root@example.test' } });
  const rootCookie = (await call('/api/admin/login/verify', { method: 'POST', body: { email: 'root@example.test', code: r.data.devCode } })).cookie.split(';')[0];
  assert.equal((await call('/api/admin/me', { cookie: rootCookie })).data.admin.super, true, 'first sign-in creates the super admin row');
  r = await call('/api/admin/admins', { method: 'POST', cookie, body: { name: 'Aide', email: 'aide@example.test' } });
  assert.equal(r.status, 201); const aideId = r.data.id;
  assert.equal((await call('/api/admin/admins', { method: 'POST', cookie, body: { name: 'Aide', email: 'aide@example.test' } })).data.error, 'admin_exists');
  assert.equal((await call('/api/admin/admins', { method: 'POST', cookie, body: { name: '', email: 'x' } })).status, 400);
  r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'aide@example.test' } });
  const aideCookie = (await call('/api/admin/login/verify', { method: 'POST', body: { email: 'aide@example.test', code: r.data.devCode } })).cookie.split(';')[0];
  assert.ok((await call('/api/admin/me', { cookie: aideCookie })).data.admin.super === false && (await call('/api/admin/admins', { cookie: aideCookie })).status === 403, 'a plain admin cannot see or manage admins');
  assert.equal((await call('/api/admin/admins', { method: 'POST', cookie: aideCookie, body: { name: 'X', email: 'x@example.test' } })).status, 403);
  r = await call('/api/admin/admins', { cookie });
  const rootRow = r.data.admins.find((a) => a.email === 'root@example.test'), meRow = r.data.admins.find((a) => a.me);
  assert.ok(rootRow.super && meRow.email === 'boss@example.test' && !r.data.admins.find((a) => a.id === aideId).super, 'the list says who is super and who you are');
  assert.equal((await call('/api/admin/admins/' + rootRow.id + '/disable', { method: 'POST', cookie, body: {} })).data.error, 'super_admin', 'a super admin is changed on the server only');
  assert.equal((await call('/api/admin/admins/' + rootRow.id + '/delete', { method: 'POST', cookie, body: {} })).data.error, 'super_admin');
  assert.equal((await call('/api/admin/admins/' + aideId, { method: 'POST', cookie, body: { name: 'Aide Corrigé' } })).status, 200, 'rename');
  assert.equal((await call('/api/admin/admins/' + aideId + '/disable', { method: 'POST', cookie, body: {} })).status, 200);
  assert.equal((await call('/api/admin/me', { cookie: aideCookie })).status, 401, 'disabled: out at once');
  assert.equal((await call('/api/admin/admins/' + aideId + '/enable', { method: 'POST', cookie, body: {} })).status, 200);
  assert.equal((await call('/api/admin/admins/' + aideId + '/delete', { method: 'POST', cookie, body: {} })).status, 200, 'delete for good');
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM admins WHERE id = ?').bind(aideId).first('n'), 0);
  assert.ok(await DB.prepare("SELECT 1 FROM audit WHERE action = 'admin.delete'").first() && await DB.prepare("SELECT 1 FROM audit WHERE action = 'admin.bootstrap'").first(), 'logged');
  // a super admin disabled by hand comes back at the next sign-in (the secret is the truth)
  await DB.prepare("UPDATE admins SET disabled_at = 1 WHERE email = 'root@example.test'").run();
  await call('/api/admin/login/start', { method: 'POST', body: { email: 'root@example.test' } });
  assert.equal(await DB.prepare("SELECT disabled_at FROM admins WHERE email = 'root@example.test'").first('disabled_at'), null);
  await DB.prepare('DELETE FROM login_codes').run();
}


assert.equal((await call('/api/captain/me', { cookie: '__Host-ldhml_captain=' + token })).status, 401, 'an admin session never opens the captain area');
assert.equal((await call('/api/captain/replacements', { method: 'POST', cookie: ccookie, body: body(sub1), origin: 'https://evil.example' })).status, 403, 'captain writes: origin check');
r = await call('/api/captain/teams', { cookie: ccookie });
assert.equal(r.data.teams.length, 1); assert.equal(r.data.teams[0].id, teamA); assert.equal(r.data.teams[0].roster.length, rosterA.length); assert.equal(r.data.teams[0].rules.salary_cap, payrollA);
assert.equal((await call('/api/captain/replacements/builder?team=' + oppTeam, { cookie: ccookie })).status, 404, 'not their team');
assert.equal((await call('/api/captain/replacements', { method: 'POST', cookie: ccookie, body: { ...body(sub1), team_id: oppTeam } })).status, 404, 'cannot ask for another team');
assert.deepEqual(await chk(body(sub1), ccookie, 'captain'), await chk(body(sub1)), 'the captain gets the same checks as an admin');
// a league switched off for the season: hidden from captains, no replacement; its data stays
assert.equal((await call('/api/admin/season-leagues', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', enabled: false } })).status, 200);
assert.equal((await call('/api/captain/teams', { cookie: ccookie })).data.teams.length, 0, 'a league switched off: its teams leave the captain page');
assert.equal((await call('/api/admin/replacements', { method: 'POST', cookie, body: body(sub1, { note: 'x' }) })).data.error, 'league_off', 'and it takes no replacement');
assert.deepEqual((await call('/api/public/season')).data.season.leagues_off, ['retro'], 'public: the leagues switched off this season');
assert.equal(await DB.prepare("SELECT salary_cap FROM season_leagues WHERE season_id = ? AND league = 'retro'").bind(seasonId).first('salary_cap'), payrollA, 'the rules stay (same row)');
assert.equal((await call('/api/admin/season-leagues', { method: 'POST', cookie, body: { season_id: seasonId, league: 'retro', enabled: true } })).status, 200, 'switched back on');
assert.equal((await call('/api/captain/teams', { cookie: ccookie })).data.teams.length, 1);
// ONE lineup per team and game (owner, 2026-11-20): a change merges into it (same id); every check passes = approved at once
r = await call('/api/captain/replacements', { method: 'POST', cookie: ccookie, body: body(sub1, { approve: true }) });
assert.equal(r.status, 200); assert.equal(r.data.id, rqA, 'the change merges into the game\'s lineup (same id: the shared link stays)');
assert.deepEqual([r.data.status, r.data.auto, r.data.result], ['approved', true, 'ok'], 'every check passes: approved at once, no admin needed');
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM replacement_lines WHERE replacement_id = ?').bind(rqA).first('n'), 1, 'the same absent player: the line is replaced, not added');
assert.equal((await call('/api/captain/replacements/' + rqA + '/decide', { method: 'POST', cookie: ccookie, body: { decision: 'approve' } })).status, 404, 'captains do not decide');
assert.equal(st(await chk(body(sub3), ccookie, 'captain'), 'dup'), undefined, 'a check of lines for this game: they go into its lineup, so the lineup on file is not "another" request');
r = await call('/api/captain/replacements', { cookie: ccookie });
assert.deepEqual(r.data.replacements.map((q) => q.id).sort(), [rqG, rqA].sort(), 'the captain sees every record of their team (also those made by the admins)');
assert.equal(r.data.replacements.find((q) => q.id === rqA).created_kind, 'admin');
assert.deepEqual((await call('/api/admin/replacements/pending?season=' + seasonId, { cookie })).data.counts, {}, 'nothing waits for the admins');
// a change with a problem goes back to the admins (no note needed on the lineup page)
const lineupSave = (lines, c = ccookie, area = 'captain', extra = {}) => call('/api/' + area + '/replacements/lineup', { method: 'POST', cookie: c, body: { team_id: teamA, game_id: gameA.id, lines, ...extra } });
r = await lineupSave([{ absent_id: absentA, sub_id: sub2, sub_pos: 's', sub_jersey: '91' }]);
assert.deepEqual([r.status, r.data.id, r.data.status, r.data.result, r.data.auto], [200, rqA, 'pending', 'fail', false], 'over the cap: waits for an admin');
assert.deepEqual((await call('/api/admin/replacements/pending?season=' + seasonId, { cookie })).data.counts, { retro: 1 });
r = await call('/api/admin/replacements?season=' + seasonId, { cookie });
const qA = r.data.replacements.find((q) => q.id === rqA);
assert.deepEqual([qA.lines.length, qA.lines[0].sub_id, qA.lines[0].sub_salary, qA.result], [1, sub2, 5, 'fail'], 'the admin sees the lineup change and its checks');
assert.equal((await call('/api/admin/replacements/' + rqA + '/decide', { method: 'POST', cookie, body: { decision: 'maybe' } })).status, 400);
assert.equal((await call('/api/admin/replacements/' + rqA + '/decide', { method: 'POST', cookie, body: { decision: 'approve' } })).data.status, 'approved');
assert.equal((await call('/api/admin/replacements/' + rqA + '/decide', { method: 'POST', cookie, body: { decision: 'refuse' } })).data.error, 'not_pending', 'decided once');
// the approved replacement is now busy at that time for the other team of the game
const oppAbsent = (await DB.prepare("SELECT person_id FROM rosters WHERE team_id = ? AND pos = 's' AND removed_at IS NULL").bind(oppTeam).first('person_id'));
c2 = await chk({ team_id: oppTeam, game_id: gameA.id, lines: [{ absent_id: oppAbsent, sub_id: sub2, sub_pos: 's' }] });
assert.deepEqual([st(c2, 'busy'), c2.checks.find((x) => x.k === 'busy').d.req], ['fail', rqA], 'already replacing at that time (another team\'s lineup)');
// a refusal: the lineup is back to the roster; the record stays in the history
r = await lineupSave([{ absent_id: absentA, sub_id: sub2, sub_pos: 's' }]);
assert.equal(r.data.status, 'pending', 'the same problem, changed again: back to the admins');
assert.equal((await call('/api/admin/replacements/' + rqA + '/decide', { method: 'POST', cookie, body: { decision: 'refuse', note: 'Plafond dépassé' } })).data.status, 'refused');
r = await call('/api/captain/replacements', { cookie: ccookie });
assert.equal(r.data.replacements.find((q) => q.id === rqA).decision_note, 'Plafond dépassé', 'the captain sees the decision and its note');
assert.equal((await call('/api/captain/replacements/' + rqA + '/hide', { method: 'POST', cookie: ccookie, body: {} })).status, 200, 'the captain hides a refused record');
assert.ok(!(await call('/api/captain/replacements', { cookie: ccookie })).data.replacements.some((q) => q.id === rqA), 'hidden from the captain');
assert.ok((await call('/api/admin/replacements?season=' + seasonId, { cookie })).data.replacements.some((q) => q.id === rqA), 'still in the admin history');
// after a refusal, the next change starts a new lineup record
r = await lineupSave([{ absent_id: absentA, sub_id: sub1, sub_pos: 's', sub_jersey: '42' }]);
const rqB = r.data.id;
assert.ok(rqB !== rqA && r.data.status === 'approved', 'a new record, approved at once');
assert.equal(await DB.prepare('SELECT sub_jersey FROM replacement_lines WHERE replacement_id = ?').bind(rqB).first('sub_jersey'), '42', 'the number the replacement wears that night');
{ // the builder checks the game's own lineup again: it is not "another" request, and its replacement is not busy elsewhere
  const own = await chk({ team_id: teamA, game_id: gameA.id, replace: true, lines: [{ absent_id: absentA, sub_id: sub1, sub_pos: 's' }] });
  assert.ok(!own.checks.some((x) => x.k === 'dup') && st(own, 'busy') !== 'fail', 'its own lineup: no duplicate, not busy');
  const bd = (await call('/api/captain/replacements/builder?team=' + teamA + '&game=' + gameA.ref, { cookie: ccookie })).data;
  assert.ok(!(bd.candidates.find((c) => c.id === sub1) || {}).busy, 'the builder: a replacement of this lineup is not busy');
}
assert.equal((await lineupSave([{ absent_id: absentA, sub_id: sub1, sub_pos: 's', sub_jersey: 'A1' }])).status, 400, 'a number is digits');
assert.equal((await call('/api/captain/replacements/' + rqB + '/hide', { method: 'POST', cookie: ccookie, body: {} })).data.error, 'not_refused', 'only a refused record can be hidden');
assert.equal((await call('/api/captain/replacements/' + rqB + '/cancel', { method: 'POST', cookie: ccookie, body: {} })).status, 200, 'the captain can cancel');
assert.equal(await DB.prepare('SELECT (SELECT COUNT(*) FROM replacements WHERE id = ?) + (SELECT COUNT(*) FROM replacement_lines WHERE replacement_id = ?) AS n').bind(rqB, rqB).first('n'), 0, 'a cancelled record is deleted, with its lines');
assert.equal((await call('/api/captain/replacements/' + rqB + '/cancel', { method: 'POST', cookie: ccookie, body: {} })).status, 404, 'gone');
assert.equal((await call('/api/admin/replacements/' + rqA + '/cancel', { method: 'POST', cookie, body: {} })).data.error, 'not_open', 'a refused record is not cancelled (it stays in the history)');
// absent, not replaced (the team plays short); and a goalie is required
{
  const goaliesA = rosterA.filter((x) => x.pos === 'g'), goalieA = goaliesA[0], noGoalie = goaliesA.map((g) => ({ absent_id: g.person_id, sub_pos: 'g' }));
  r = await lineupSave([{ absent_id: absentA, sub_pos: 's' }]);
  assert.deepEqual([r.data.status, r.data.result], ['approved', 'ok'], 'an absent player with nobody instead: fine (the team plays short)');
  assert.ok(goalieA, 'the roster has a goalie');
  r = await lineupSave([{ absent_id: absentA, sub_pos: 's' }, ...noGoalie]);
  assert.deepEqual([r.data.status, st(r.data, 'goalie')], ['pending', 'fail'], 'no goalie left: a problem, the admins decide');
  r = await lineupSave([{ absent_id: absentA, sub_pos: 's' }, ...noGoalie.slice(1), { absent_id: goalieA.person_id, sub_id: sub4, sub_pos: 'g' }]);
  assert.equal(st(r.data, 'goalie'), 'ok', 'a replacement playing goalie');
  const recId = r.data.id;
  r = await lineupSave([]);
  assert.deepEqual([r.status, r.data.id], [200, null], 'no change left: the lineup is the roster again');
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM replacements WHERE id = ?').bind(recId).first('n'), 0, 'its record goes');
}
// the regular numbers: pre-filled from NBHPA, set by the captain; games already played keep theirs
{
  r = await call('/api/captain/replacements/builder?team=' + teamA + '&game=' + gameA2.ref, { cookie: ccookie });
  const withNb = r.data.roster.filter((x) => x.jersey_nbhpa);
  assert.ok(withNb.length && withNb.every((x) => /^\d+$/.test(x.jersey)), 'the numbers come from the NBHPA box scores until someone sets them');
  const pj = rosterA.find((x) => x.pos === 's').person_id;
  assert.equal((await call('/api/captain/replacements/jersey', { method: 'POST', cookie: ccookie, body: { team_id: teamA, person_id: pj, jersey: 'x' } })).status, 400);
  assert.equal((await call('/api/captain/replacements/jersey', { method: 'POST', cookie: ccookie, body: { team_id: oppTeam, person_id: pj, jersey: '7' } })).status, 404, 'their own team only');
  const playedA = await DB.prepare('SELECT COUNT(*) AS n FROM games WHERE (away_team = ? OR home_team = ?) AND cancelled = 0 AND date < ?').bind(teamA, teamA, new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })).first('n');
  assert.equal((await call('/api/captain/replacements/jersey', { method: 'POST', cookie: ccookie, body: { team_id: teamA, person_id: pj, jersey: '77' } })).status, 200);
  assert.equal(await DB.prepare('SELECT jersey FROM rosters WHERE team_id = ? AND person_id = ? AND removed_at IS NULL').bind(teamA, pj).first('jersey'), '77');
  assert.ok(playedA > 0 && await DB.prepare('SELECT COUNT(DISTINCT game_ref) AS n FROM game_rosters WHERE team_id = ?').bind(teamA).first('n') === playedA, 'every game already played got its copy of the roster first');
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM game_rosters WHERE team_id = ? AND jersey = '77'").bind(teamA).first('n'), 0, 'the copies keep the old number');
  r = await call('/api/captain/replacements/builder?team=' + teamA + '&game=' + gameA2.ref, { cookie: ccookie });
  assert.deepEqual([r.data.roster.find((x) => x.person_id === pj).jersey, r.data.roster.find((x) => x.person_id === pj).jersey_nbhpa], ['77', false], 'the number set wins over NBHPA');
}
r = await call('/api/admin/replacements', { method: 'POST', cookie, body: { ...body(sub1), game_id: undefined, game_ref: gameA2.ref, approve: true, note: 'Fait pour le capitaine' } });
assert.equal(r.data.status, 'approved', 'an admin making the request for a captain can approve it at once');
assert.equal((await call('/api/admin/replacements?season=' + seasonId, { cookie })).data.replacements.find((q) => q.id === r.data.id).decided_name, 'Boss');
r = await call('/api/admin/audit', { cookie });
for (const a of ['replacement.create', 'replacement.approve', 'replacement.refuse', 'replacement.cancel', 'lineup.update', 'lineup.clear', 'roster.jersey']) assert.ok(r.data.audit.some((x) => x.action === a), 'audit has ' + a);
assert.ok(r.data.audit.some((x) => x.action === 'replacement.create' && x.actor_kind === 'captain' && x.actor_name === 'Cap Retro'), 'audit names the captain');
// deleting a person takes their request lines (and a request left empty) with them
await call('/api/admin/section-players', { method: 'POST', cookie, body: { season_id: seasonId, section: 'draft', person_id: outsider, salary_s: 1 } });
r = await call('/api/admin/replacements', { method: 'POST', cookie, body: { ...body(outsider), game_id: gamesA[2].id, note: 'Test' } });
assert.equal(r.status, 201);
assert.equal((await call('/api/admin/people/' + outsider + '/delete', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM replacements WHERE id = ?').bind(r.data.id).first('n'), 0, 'person delete: their request goes');
// ---- the actual lineup of a game: roster - absent players + replacements on file (approved or pending; refused ones do not count) ----
r = await call('/api/admin/lineups?season=' + seasonId + '&league=retro&date=' + gameA2.date, { cookie });
assert.ok(r.data.dates.includes(gameA2.date) && r.data.date === gameA2.date, 'the game nights of the league, the one asked');
const nightA = r.data.games.find((x) => x.game.id === gameA2.ref);
assert.equal(nightA.teams.length, 2, 'both teams of the game');
const luA = nightA.teams.find((x) => x.team.id === teamA), sub1Name = await DB.prepare('SELECT name FROM people WHERE id = ?').bind(sub1).first('name');
assert.ok(luA.absents.some((a) => a.person_id === absentA) && !luA.players.some((p) => p.person_id === absentA), 'the absent player is out');
assert.ok(luA.subs.some((x) => x.name === sub1Name && x.req.status === 'approved' && x.for), 'the replacement is in (approved, with who they replace)');
assert.equal(luA.counts.s + luA.counts.g, luA.players.length + luA.subs.length, 'the night\'s counts');
r = await call('/api/admin/lineups?season=' + seasonId + '&league=retro&date=' + gameA.date, { cookie });
assert.equal(r.data.games.find((x) => x.game.id === gameA.ref).teams.find((x) => x.team.id === teamA).subs.length, 0, 'a refused request does not change the lineup');
r = await call('/api/captain/lineups?team=' + teamA, { cookie: ccookie });
assert.equal(r.data.games.length, retro.games.filter((g) => !g.cancelled && (g.away === nbA || g.home === nbA)).length, 'captain: every game of their team');
assert.equal(r.data.games.find((x) => x.game.id === gameA2.ref).lineup.subs.length, 1, 'with the lineup of each');
assert.equal((await call('/api/captain/lineups?team=' + oppTeam, { cookie: ccookie })).status, 404, 'not another team');
assert.equal((await call('/api/captain/lineups', { cookie: ccookie })).status, 400, 'captains: one of their teams only');


// teams: a team with players cannot be deleted; a person delete takes their rows with them
assert.equal((await call('/api/admin/teams/' + tRef(mainAbb) + '/delete', { method: 'POST', cookie, body: {} })).data.error, 'team_in_use');
assert.equal((await call('/api/admin/people/' + nj + '/delete', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM rosters WHERE person_id = ?').bind(nj).first('n') + await DB.prepare('SELECT COUNT(*) AS n FROM section_players WHERE person_id = ?').bind(nj).first('n'), 0, 'person delete: lists and rosters gone');

// ---- full delete of a captain: account, access (every season), sessions; audit keeps the actions without personal details ----
r = await call('/api/admin/captains', { method: 'POST', cookie, body: { name: 'Test Record', email: 'test-record@example.test', person_id: 'L0001' } });
const delId = r.data.id;
await call('/api/admin/access', { method: 'POST', cookie, body: { captain_id: delId, team_ref: ref(lg, lg.teams[1]) } });
await DB.prepare("INSERT INTO sessions (token_h, kind, user_id, created_at, expires_at) VALUES ('del', 'captain', ?, 0, 9999999999)").bind(delId).run();
assert.equal((await call('/api/admin/captains/' + delId + '/delete', { method: 'POST', cookie, body: {} })).status, 200);
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM captains WHERE id = ?').bind(delId).first('n'), 0, 'captain row gone');
assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM captain_access WHERE captain_id = ?').bind(delId).first('n'), 0, 'access rows gone');
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM sessions WHERE kind = 'captain' AND user_id = ?").bind(delId).first('n'), 0, 'sessions gone');
const auditDump = JSON.stringify((await DB.prepare('SELECT * FROM audit').all()).results);
assert.ok(!auditDump.includes('Test Record') && !auditDump.includes('test-record@'), 'no personal data of a deleted captain left in the audit');
assert.ok((await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action = 'captain.delete' AND target = ?").bind('captain:' + delId).first('n')) === 1, 'the delete itself is logged');
assert.equal((await call('/api/admin/captains/' + delId + '/delete', { method: 'POST', cookie, body: {} })).status, 404, 'deleted once');
r = await call('/api/admin/captains', { cookie });
assert.ok(!r.data.captains.some((c) => c.id === delId), 'not listed any more');

// ---- delete a season: refused while active access exists, then allowed ----
assert.equal((await call('/api/admin/seasons/' + seasonId + '/delete', { method: 'POST', cookie, body: {} })).data.error, 'season_in_use');
assert.equal((await call('/api/admin/seasons/' + futureId + '/delete', { method: 'POST', cookie, body: {} })).status, 200, 'an unused season can be deleted');
assert.equal((await call('/api/admin/seasons', { cookie })).data.seasons.length, 1);

// ---- audit: every change is logged with its author ----
r = await call('/api/admin/audit', { cookie });
const actions = r.data.audit.map((a) => a.action);
for (const a of ['admin.login', 'season.create', 'captain.create', 'access.grant', 'access.revoke', 'captain.disable', 'captain.enable']) assert.ok(actions.includes(a), 'audit has ' + a);
assert.ok(r.data.audit.some((a) => a.actor_kind === 'admin' && a.actor_name === 'Boss') && r.data.audit.filter((a) => a.actor_kind === 'admin').every((a) => a.actor_name || a.action === 'admin.login'), 'audit names the admin (a deleted admin keeps the action, by number)');
assert.ok(r.data.audit.some((a) => a.action === 'seed.local' && a.actor_kind === 'system'), 'the seed logs itself as the system');
for (const a of ['roster.add', 'roster.remove', 'person.create', 'person.update', 'person.delete', 'list.set', 'rules.set', 'team.import', 'team.create']) assert.ok(actions.includes(a), 'audit has ' + a);

// ---- sessions end: logout, expiry, disabled admin ----
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'ops@example.test' } });
const cookie2 = (await call('/api/admin/login/verify', { method: 'POST', body: { email: 'ops@example.test', code: r.data.devCode } })).cookie.split(';')[0];
assert.equal((await call('/api/admin/me', { cookie: cookie2 })).status, 200);
await DB.prepare("UPDATE admins SET disabled_at = 1 WHERE email = 'ops@example.test'").run();
assert.equal((await call('/api/admin/me', { cookie: cookie2 })).status, 401, 'a disabled admin is out at once');
// ---- payments (owner, 2026-11-21): an inscription per player and league (made with the sign-up or the roster), payments against it ----
{
  const P = async (p, b) => call('/api/admin' + p, { method: 'POST', cookie, body: b });
  const pays = async (sid) => (await call('/api/admin/payments?season=' + sid + '&league=retro', { cookie })).data;
  const rowOf = async (sid, pid) => (await pays(sid)).rows.find((x) => x.person_id === pid);
  // the league price (not per season); the inscriptions with no amount yet take it
  assert.equal((await call('/api/admin/league-prices', { cookie })).data.default_price, 20000, 'a league with no price set: 200 $ (owner, 2026-11-22)');
  assert.equal((await P('/league-prices', { league: 'retro', season_price: 200, plan_on: true })).status, 400, 'a plan needs its price');
  r = await P('/league-prices', { league: 'retro', season_price: 200, plan_on: true, plan_price: 540, plan_seasons: 3 });
  assert.equal(r.status, 200);
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM inscriptions WHERE league = 'retro' AND amount IS NULL AND season_id = ?").bind(seasonId).first('n'), 0, 'the price fills the inscriptions without an amount');
  // a roster player has one (made when they went on the team)
  const capRow = await rowOf(seasonId, rosterA[0].person_id);
  assert.ok(capRow && capRow.ins && capRow.ins.amount === 20000 && capRow.team, 'a roster player: their inscription, at the league price');
  // a new sign-up (a draft league: no team yet) makes one at once
  const payer = (await P('/people', { name: 'Payeur Test', sex: 'm' })).data.id;
  r = await P('/league-players', { season_id: seasonId, league: 'retro', person_id: payer, pos: 's' });
  const suId = r.data.id;
  let row = await rowOf(seasonId, payer);
  assert.deepEqual([row.ins.amount, row.ins.seasons, row.ins.status, row.ins.balance, row.team], [20000, 1, 'due', 20000, null], 'added to the league: owes the season price (no team yet)');
  const insId = row.ins.id;
  // a partial payment (a deposit), method optional; the date is the entry time
  assert.equal((await P('/payments', { inscription_id: insId, amount: 0 })).status, 400, 'an amount is required');
  assert.equal((await P('/payments', { inscription_id: insId, amount: 100, method: 'Interac' })).status, 201);
  row = await rowOf(seasonId, payer);
  assert.deepEqual([row.ins.status, row.ins.paid, row.ins.balance, row.ins.payments[0].method, typeof row.ins.payments[0].created_at], ['partial', 10000, 10000, 'Interac', 'number'], 'a deposit: partial, the balance');
  // the league's plan (3 seasons): the inscription keeps its own amount and length
  assert.equal((await P('/inscriptions/' + insId, { plan: true })).status, 200);
  await P('/league-prices', { league: 'retro', season_price: 250, plan_on: true, plan_price: 600, plan_seasons: 3 });
  row = await rowOf(seasonId, payer);
  assert.deepEqual([row.ins.amount, row.ins.seasons, row.ins.k, row.ins.balance], [54000, 3, 1, 44000], 'the plan: 3 seasons, its price; a later price change does not touch it');
  const nextId = (await P('/seasons', { name: 'Hiver paiements', status: 'upcoming', seq: 209901 })).data.id;
  // the next season: the plan covers it, no new inscription; partial payments still go against the one amount
  { const rr = await P('/league-players', { season_id: nextId, league: 'retro', person_id: payer, pos: 's' }); assert.equal(rr.status, 201, JSON.stringify(rr.data) + ' ' + JSON.stringify(await DB.prepare('SELECT id, status FROM seasons').all())); }
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM inscriptions WHERE person_id = ? AND league = 'retro'").bind(payer).first('n'), 1, 'covered by the plan: nothing new');
  row = await rowOf(nextId, payer);
  assert.deepEqual([row.ins.id, row.ins.k, row.ins.seasons, row.ins.balance], [insId, 2, 3, 44000], 'next season: season 2 of 3, the same balance');
  // a plain player in the next season: a new one-season inscription at today's price
  const other = (await P('/people', { name: 'Autre Payeur', sex: 'm' })).data.id;
  await P('/league-players', { season_id: nextId, league: 'retro', person_id: other, pos: 's' });
  assert.equal((await rowOf(nextId, other)).ins.amount, 25000, 'the price of today');
  // removed from the league: nothing owed (deleted), unless money was received (kept, "left")
  const otherSu = await DB.prepare("SELECT id FROM league_players WHERE person_id = ? AND season_id = ?").bind(other, nextId).first('id');
  await P('/league-players/' + otherSu + '/delete', {});
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM inscriptions WHERE person_id = ?').bind(other).first('n'), 0, 'removed with nothing paid: no inscription');
  await P('/league-players/' + suId + '/delete', {});
  row = await rowOf(seasonId, payer);
  assert.ok(row && row.left && row.ins.paid === 10000, 'removed after paying: kept, shown as left, with what was paid');
  // a payment entered by mistake
  const payId = row.ins.payments[0].id;
  assert.equal((await P('/payments/' + payId + '/delete', {})).status, 200);
  assert.ok(!(await rowOf(seasonId, payer)), 'no payment any more, out of the league: gone from the list');
  assert.ok((await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action IN ('payment.add', 'payment.delete', 'inscription.update', 'price.set')").first('n')) >= 5, 'every change is logged');
  // captains see the amounts of their team (never the admins' notes)
  const ct = (await call('/api/captain/teams', { cookie: ccookie })).data.teams.find((x) => x.id === teamA);
  const cp = ct.roster.find((x) => x.person_id === rosterA[0].person_id).pay;
  assert.ok(cp && cp.amount === 20000 && cp.status && !('note' in cp), 'captain: each player\'s amount, paid, balance');
  // clean up: the person goes with their inscriptions and payments; the next season keeps its sign-up
  assert.equal((await P('/people/' + payer + '/delete', {})).status, 200);
  assert.equal(await DB.prepare('SELECT COUNT(*) AS n FROM inscriptions WHERE person_id = ?').bind(payer).first('n'), 0);
  await P('/people/' + other + '/delete', {});
  assert.equal((await P('/seasons/' + nextId + '/delete', {})).status, 200, 'a season deleted: its inscriptions go too');
}
r = await call('/api/admin/logout', { method: 'POST', cookie, body: {} });
assert.match(r.cookie, /Max-Age=0/);
assert.equal((await call('/api/admin/me', { cookie })).status, 401, 'logged out');
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } });
await DB.prepare('DELETE FROM login_codes').run();  // the rate limit above is still running; start again clean
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } });
const cookie3 = (await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: r.data.devCode } })).cookie.split(';')[0];
await DB.prepare('UPDATE sessions SET expires_at = 1').run();
assert.equal((await call('/api/admin/me', { cookie: cookie3 })).status, 401, 'an expired session is refused');

// ---- removing an admin (script): works with foreign keys on, even when the admin created seasons, captains and access ----
{
  const { removeAdminSql } = await import('../scripts/remove-admin.mjs');
  await DB.prepare("UPDATE admins SET disabled_at = NULL WHERE email = 'ops@example.test'").run();
  const opsId = await DB.prepare("SELECT id FROM admins WHERE email = 'ops@example.test'").first('id');
  await DB.prepare("INSERT INTO seasons (key, name, created_at, created_by) VALUES ('ops-season', 'Ops season', 0, ?)").bind(opsId).run();
  await DB.prepare("INSERT INTO captains (email, name, created_at, created_by) VALUES ('ops-cap@example.test', 'Ops cap', 0, ?)").bind(opsId).run();
  await DB.prepare("INSERT INTO people (name, created_at, created_by) VALUES ('Ops person', 0, ?)").bind(opsId).run();
  await DB.prepare('UPDATE replacements SET decided_by = ? WHERE id = (SELECT MIN(id) FROM replacements)').bind(opsId).run();
  DB.raw.exec(removeAdminSql('ops@example.test'));
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM admins WHERE email = 'ops@example.test'").first('n'), 0, 'admin removed');
  assert.equal(await DB.prepare("SELECT created_by FROM seasons WHERE key = 'ops-season'").first('created_by'), null, 'its rows keep existing, without the link');
  assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM audit WHERE action = 'admin.remove'").first('n'), 1, 'the removal is logged');
}

// ---- static pages and headers ----
r = await worker.fetch(new Request(ORIGIN + '/admin/'), env);
assert.equal(r.status, 200); assert.match(await r.text(), /admin\.js/);
assert.equal((await call('/api/nothing')).status, 404);

// ---- the online demo (DEMO=1): read only; the demo key opens a demo admin or a captain from a list ----
{
  const denv = { ...env, DEMO: '1', DEMO_KEY: 'demo-key-0123456789' };
  const dcall = async (pp, { method = 'GET', body, cookie: ck } = {}) => {
    const headers = { 'CF-Connecting-IP': '203.0.113.8' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (ck) headers.Cookie = ck;
    if (method !== 'GET') headers.Origin = ORIGIN;
    const res = await worker.fetch(new Request(ORIGIN + pp, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }), denv);
    let data = null; try { data = await res.clone().json(); } catch { /* not json */ }
    return { status: res.status, data, cookie: res.headers.get('Set-Cookie') };
  };
  assert.equal((await dcall('/api/public/season')).data.demo, true, 'the page can tell it is the demo');
  assert.equal((await call('/api/public/season')).data.demo, false);
  { // the demo may run on a simulated date (owner, 2026-11-20: a season over has no upcoming game to try); never the real tools
    const simEnv = { ...denv, DEMO_TODAY: '2026-10-20' }, sim = async (pp, e) => (await (await worker.fetch(new Request(ORIGIN + pp, { headers: { 'CF-Connecting-IP': '203.0.113.8' } }), e)).json());
    assert.equal((await sim('/api/public/season', simEnv)).simulated, '2026-10-20', 'the demo: its simulated date, for the banner');
    assert.equal((await sim('/api/public/season', { ...env, DEMO_TODAY: '2026-10-20' })).simulated, null, 'the real tools: never a simulated date');
    assert.equal((await dcall('/api/public/season')).data.simulated, null, 'the demo without DEMO_TODAY: the real date');
  }
  assert.equal((await dcall('/api/admin/refresh/publish', { method: 'POST', body: {} })).data.error, 'demo_readonly', 'the demo never publishes the stats site (its key is not a secret; 2026-12-17)');
  assert.equal((await dcall('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } })).data.error, 'demo_readonly', 'no email sign-in in the demo');
  assert.equal((await dcall('/api/admin/demo-login', { method: 'POST', body: { key: 'wrong-key-0123456' } })).status, 401, 'the demo key is required');
  r = await dcall('/api/admin/demo-login', { method: 'POST', body: { key: denv.DEMO_KEY } });
  assert.ok(r.status === 200 && r.data.admin.demo, 'the demo key opens the demo admin');
  const dck = r.cookie.split(';')[0];
  assert.equal((await dcall('/api/admin/me', { cookie: dck })).data.admin.demo, true);
  assert.equal((await dcall('/api/admin/teams?season=' + seasonId, { cookie: dck })).status, 200, 'everything can be read');
  for (const [pp, b] of [['/api/admin/teams', { season_id: seasonId, league: 'retro', name: 'X', abb: 'X' }], ['/api/admin/captains', { name: 'X', email: 'x@example.test' }], ['/api/admin/games/import', { season_id: seasonId }], ['/api/admin/seasons/' + seasonId + '/delete', {}]])
    assert.equal((await dcall(pp, { method: 'POST', cookie: dck, body: b })).data.error, 'demo_readonly', 'nothing can be changed: ' + pp);
  assert.notEqual((await dcall('/api/admin/replacements/check', { method: 'POST', cookie: dck, body: { team_id: teamA, game_id: gameA.id, lines: [] } })).data.error, 'demo_readonly', 'the replacement checks still run (they write nothing)');
  // a captain from the list
  assert.equal((await dcall('/api/captain/demo-accounts?key=nope-nope-nope-1')).status, 401);
  const statuses = (await DB.prepare('SELECT id, status FROM seasons').all()).results;   // the demo lists the captains of the live season
  await DB.prepare("UPDATE seasons SET status = CASE WHEN id = ? THEN 'active' WHEN status = 'active' THEN 'archived' ELSE status END").bind(seasonId).run();
  r = await dcall('/api/captain/demo-accounts?key=' + denv.DEMO_KEY);
  assert.ok(r.data.captains.some((c) => c.id === capRetro && c.teams.length), 'the captains with a team this season');
  r = await dcall('/api/captain/demo-login', { method: 'POST', body: { key: denv.DEMO_KEY, captain_id: capRetro } });
  const dcc = r.cookie.split(';')[0];
  assert.ok((await dcall('/api/captain/me', { cookie: dcc })).data.captain.demo && (await dcall('/api/captain/teams', { cookie: dcc })).status === 200, 'the captain view, read only');
  assert.equal((await dcall('/api/captain/replacements', { method: 'POST', cookie: dcc, body: { team_id: teamA, game_id: gameA.id, lines: [] } })).data.error, 'demo_readonly');
  for (const st of statuses) await DB.prepare('UPDATE seasons SET status = ? WHERE id = ?').bind(st.status, st.id).run();
  assert.equal((await call('/api/admin/demo-login', { method: 'POST', body: { key: denv.DEMO_KEY } })).status, 404, 'outside the demo, no demo sign-in');
  assert.equal((await call('/api/captain/demo-accounts?key=' + denv.DEMO_KEY)).status, 404);
  await DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM admins WHERE email = 'demo@demo.invalid') AND kind = 'admin'").run();
  await DB.prepare("DELETE FROM admins WHERE email = 'demo@demo.invalid'").run();
}

// the shared look: a team chip keeps its colour and full name with or without a link (fix the component, not the page)
{
  const look = await readFile(path.join(root, 'dist-tools/assets/look.js'), 'utf8'), g = {};
  new Function('globalThis', 'window', look)(g, undefined);
  const plain = g.LDLook.leagueBadge({ slug: 'retro', short: 'Retro', name: 'LDHML Retro' }, { teams: [{ abb: 'CAL', name: 'Câlinours' }] });
  const linked = g.LDLook.leagueBadge({ slug: 'retro', short: 'Retro', name: 'LDHML Retro' }, { teams: [{ abb: 'CAL', name: 'Câlinours', href: '#x' }] });
  for (const b of [plain, linked]) assert.ok(/class="tchip" style="--tc:[^"]+" title="Câlinours"/.test(b), 'team chip: colour and name, linked or not');
}

// ---- the real addresses (owner, 2026-11-20): admin.ldhml.com and capitaine.ldhml.com, one area each; sign-in codes by Cloudflare Email Service ----
{
  const sent = [];
  const penv = { ...env, ADMIN_URL: 'https://admin.ldhml.com/', CAPTAIN_URL: 'https://capitaine.ldhml.com/', EMAIL_MODE: 'cloudflare', EMAIL_FROM: 'no-reply@ldhml.com',
    EMAIL: { send: async (m) => { sent.push(m); return { messageId: 'm1' }; } } };
  delete penv.DEV;
  const get = (u) => worker.fetch(new Request(u, { redirect: 'manual' }), penv);
  let res = await get('https://admin.ldhml.com/');
  assert.ok(res.status === 200 && /\/admin\/admin\.js/.test(await res.text()), 'admin.ldhml.com/ is the admin page');
  res = await get('https://capitaine.ldhml.com/');
  assert.ok(res.status === 200 && /\/captain\/captain\.js/.test(await res.text()), 'capitaine.ldhml.com/ is the captain page');
  res = await get('https://admin.ldhml.com/admin/');
  assert.ok(res.status === 302 && res.headers.get('Location') === 'https://admin.ldhml.com/', 'the old /admin/ path goes to the root');
  res = await get('https://admin.ldhml.com/captain/');
  assert.ok(res.status === 302 && res.headers.get('Location') === 'https://capitaine.ldhml.com/', 'the captain area on the admin address goes to its own address');
  res = await get('https://capitaine.ldhml.com/admin/');
  assert.ok(res.status === 302 && res.headers.get('Location') === 'https://admin.ldhml.com/', 'and the other way');
  res = await get('https://admin.ldhml.com/admin/admin.js');
  assert.equal(res.status, 200, 'the page files still load');
  res = await get('https://ldhml-tools-demo.example.workers.dev/');
  assert.ok(res.status === 200 && /ta-door/.test(await res.text()), 'another address (the demo): both areas on one address, as before');
  const pub = await (await worker.fetch(new Request('https://capitaine.ldhml.com/api/public/season'), penv)).json();
  assert.equal(pub.urls.admin, 'https://admin.ldhml.com/', 'the captain page learns the admin address (for the request link)');
  // the code goes by the EMAIL binding, from no-reply@ldhml.com; never back in the answer
  res = await worker.fetch(new Request('https://admin.ldhml.com/api/admin/login/start', { method: 'POST', headers: { Origin: 'https://admin.ldhml.com', 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.77' }, body: JSON.stringify({ email: 'root@example.test' }) }), penv);
  const ans = await res.json();
  assert.ok(res.status === 200 && ans.ok && !ans.devCode, 'same answer, no code in it');
  assert.equal(sent.length, 1, 'one email sent');
  assert.ok(sent[0].to === 'root@example.test' && sent[0].from.email === 'no-reply@ldhml.com' && /\d{6}/.test(sent[0].text), 'to the person, from no-reply@ldhml.com, with the code');
  const mcode = sent[0].text.match(/: (\d{6})/)[1];
  assert.ok(sent[0].text.includes('https://admin.ldhml.com/#connexion=' + mcode + '-root%40example.test') && sent[0].html.includes('https://admin.ldhml.com/#connexion=' + mcode), 'and a sign-in link to the admin address (text and button)');
  await worker.fetch(new Request('https://capitaine.ldhml.com/api/captain/login/start', { method: 'POST', headers: { Origin: 'https://capitaine.ldhml.com', 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.79' }, body: JSON.stringify({ email: 'cap-retro@example.test' }) }), penv);
  assert.ok(sent.length < 2 || sent[1].text.includes('https://capitaine.ldhml.com/#connexion='), 'a captain gets the link to the captain address');
  const nSent = sent.length;
  res = await worker.fetch(new Request('https://admin.ldhml.com/api/admin/login/start', { method: 'POST', headers: { Origin: 'https://admin.ldhml.com', 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.78' }, body: JSON.stringify({ email: 'nobody@example.test' }) }), penv);
  assert.ok(res.status === 200 && sent.length === nSent, 'an unknown email: the same answer, and no email');
}

// ad blockers hide elements named like ads (EasyList: .ad-body, .ad-msg, .ad-panel, .ad-btn...): no ad- names in the tool pages
for (const f of ['admin/draft.js', 'admin/images.js', 'admin/import.js', 'admin/draft.css', 'draft/draft.js', 'draft/draft.css', 'mock/app.js', 'mock/app.css', 'mock/index.html', 'shared/playerfile.js', 'shared/draft-core.js', 'shared/player.js', 'shared/player.css', 'admin/admin.js', 'admin/admin.css', 'captain/captain.js', 'captain/captain.css', 'shared/builder.js', 'shared/builder.css', 'shared/guard.js', 'shared/scroll.js', 'shared/lineup.js', 'shared/lineup.css', 'admin/refresh-run.js', 'admin/index.html', 'captain/index.html', 'index.html'])
  assert.ok(!/(?<![\w-])ad-[a-z0-9'"]/.test(await readFile(path.join(root, 'dist-tools', f), 'utf8')), 'no ad- class or id in ' + f + ' (ad blockers hide them)');

// ---- the admin page in a browser (jsdom), wired to the Worker ----
await DB.prepare('DELETE FROM login_codes').run();
const html = await readFile(path.join(root, 'dist-tools/admin/index.html'), 'utf8');
const scripts = { '/assets/look.js': await readFile(path.join(root, 'dist-tools/assets/look.js'), 'utf8'), '/admin/admin.js': await readFile(path.join(root, 'dist-tools/admin/admin.js'), 'utf8'),
  '/shared/builder.js': await readFile(path.join(root, 'dist-tools/shared/builder.js'), 'utf8'),
  '/shared/guard.js': await readFile(path.join(root, 'dist-tools/shared/guard.js'), 'utf8'), '/shared/scroll.js': await readFile(path.join(root, 'dist-tools/shared/scroll.js'), 'utf8'),
  '/assets/parsers.js': await readFile(path.join(root, 'dist-tools/assets/parsers.js'), 'utf8'), '/assets/refresh.js': await readFile(path.join(root, 'dist-tools/assets/refresh.js'), 'utf8'),
  '/admin/refresh-run.js': await readFile(path.join(root, 'dist-tools/admin/refresh-run.js'), 'utf8') };
for (const f of ['/shared/playerfile.js', '/shared/value.js', '/shared/scale.js', '/shared/draft-core.js', '/shared/player.js', '/admin/images.js', '/admin/import.js', '/admin/draft.js', '/admin/pick.js', '/admin/pages.js', '/admin/teams.js', '/admin/careers.js', '/admin/site.js']) scripts[f] = await readFile(path.join(root, 'dist-tools' + f), 'utf8');
// The guard (shared/guard.js): a script of somebody else that does not load, or fails, is not our page that cannot start; ours is.
{
  const g = new JSDOM('<main id="main"><p>Chargement</p></main><script>' + scripts['/shared/guard.js'] + '</script>', { url: 'https://admin.example.test/', runScripts: 'dangerously', pretendToBeVisual: true }).window;
  const lost = (src) => { const s = g.document.createElement('script'); Object.defineProperty(s, 'src', { value: src }); s.setAttribute('src', src); g.document.body.appendChild(s); s.dispatchEvent(new g.Event('error')); };
  const main = () => g.document.getElementById('main').textContent;
  lost('https://static.cloudflareinsights.com/beacon.min.js/x'); lost('chrome-extension://abc/x.js');
  g.dispatchEvent(new g.ErrorEvent('error', { message: 'Script error.', filename: '' })); g.dispatchEvent(new g.ErrorEvent('error', { message: 'boom', filename: 'chrome-extension://abc/x.js' }));
  assert.equal(main(), 'Chargement', 'a script that is not ours never says that the page could not start');
  lost('https://admin.example.test/admin/admin.js'); assert.match(main(), /n’a pas pu démarrer \(script https:\/\/admin\.example\.test\/admin\/admin\.js\)/, 'our own script does');
  g.close();
}
const errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', (e) => errors.push(String(e.stack || e)));
const jar = {};
// Outside the Worker: raw.githubusercontent.com serves this checkout; admin.nbhpa.com is a fake league server (set per test).
const RAWBASE = 'https://raw.githubusercontent.com/FlyinWhee/ldhml-site/';
let nbhpa = async () => ({ ok: false, status: 404 });
const outside = async (u, init) => {
  if (u.startsWith(RAWBASE)) {
    const p = u.slice(RAWBASE.length).replace(/^[0-9a-f]{40}\//, '');
    try { const text = await readFile(path.join(root, p), 'utf8'); return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text }; }
    catch { return { ok: false, status: 404, json: async () => null, text: async () => '' }; }
  }
  return nbhpa(u, init);
};
let inFlight = 0;   // requests of the pages not answered yet (see `wait`)
const busy = async (p) => { inFlight++; try { return await p; } finally { inFlight--; } };
const dom = new JSDOM(html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => '<script>' + scripts[src] + '</script>'), {
  runScripts: 'dangerously', url: ORIGIN + '/admin/', virtualConsole: vc,
  beforeParse(w) {
    w.Date = fixClock(w.Date);
    w.confirm = () => true;
    // jsdom loads no file: a script added by the page (the newest refresh steps) runs from the build
    w.loaded = [];
    const add = w.Node.prototype.appendChild;
    w.Node.prototype.appendChild = function (n) {
      const src = n.tagName === 'SCRIPT' && n.getAttribute('src');
      if (!src) return add.call(this, n);
      w.loaded.push(src.split('?')[0]);
      setTimeout(() => { if (w.loadFails) return n.onerror(); w.eval(scripts[src.split('?')[0]]); n.onload(); }, 0);
      return n;
    };
    // jsdom has no layout: a scroll position the page can read and set (shared/scroll.js)
    let sy = 0; Object.defineProperty(w, 'scrollY', { get: () => sy, configurable: true });
    w.scrollTo = (x, y) => { sy = y || 0; w.dispatchEvent(new w.Event('scroll')); };
    w.fetch = async (u, init = {}) => {
      if (/^https:\/\/(admin\.nbhpa\.com|raw\.githubusercontent\.com)\//.test(String(u))) return outside(String(u), init);
      const headers = { ...(init.headers || {}), Origin: ORIGIN, 'CF-Connecting-IP': '198.51.100.9' };
      if (jar.c) headers.Cookie = jar.c;
      const res = await busy(worker.fetch(new Request(new URL(u, ORIGIN), { method: init.method || 'GET', headers, body: init.body }), env));
      const sc = res.headers.get('Set-Cookie'); if (sc) jar.c = /Max-Age=0/.test(sc) ? '' : sc.split(';')[0];
      const text = await res.text();
      return { ok: res.ok, status: res.status, json: async () => JSON.parse(text) };
    };
  }
});
const w = dom.window, d = w.document;
// A pause of `ms`, then until the requests of the page are answered (10 s at most): a fixed pause alone fails on a busy computer.
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const wait = async (ms = 30) => {
  await sleep(ms);
  for (let quiet = 0, end = Date.now() + 10000; quiet < 2 && Date.now() < end;) { quiet = inFlight ? 0 : quiet + 1; await sleep(5); }
};
// wait until the page shows a selector (a busy machine renders later than a fixed wait); gives up after `ms`
const waitSel = async (doc, sel, ms = 3000) => { for (let t = 0; t < ms && !doc.querySelector(sel); t += 25) await wait(25); };
const submit = async (sel) => { d.querySelector(sel).dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(80); };
await wait(100);
assert.ok(d.querySelector('#f-email'), 'page starts at the sign-in');
d.querySelector('#f-email [name=email]').value = 'boss@example.test'; await submit('#f-email');
const devHint = d.querySelector('.ta-dev').textContent.match(/\d{6}/)[0];
d.querySelector('#f-code [name=code]').value = devHint; await submit('#f-code');
assert.ok(/Boss|boss@example\.test/.test(d.getElementById('top').textContent), 'signed in');
await waitSel(d, '.wk-nights button, .wk-games');
assert.ok(/À valider/.test(d.getElementById('main').textContent) && d.querySelector('.wk-nights button[aria-pressed="true"]') && d.querySelector('.wk-games tbody tr') && !d.querySelector('.ta-kpis'), 'home first: what waits, then the next game nights with their games (no key-number tiles)');
// the context first: LDHML > section > league (owner, 2026-10-17); links #/, #/<section>, #/<section>/<league>[/<tab>]
const hL = (l, tab) => '#/' + l.sectionPath + '/' + l.path + (tab ? '/' + tab : '');
const hS = (key) => '#/' + season.sections.find((x) => x.key === key).path;
// two bars (owner, 2026-12-26): the global one never changes; the context one says where we are, with switchers and the league's tabs
const NAV5 = ['#/', '#/ligues', '#/joueurs', '#/saisons', '#/gestion'], navs = (s) => [...d.querySelectorAll(s)].map((a) => a.getAttribute('href')), tabs = () => navs('.wk-tabs a').map((h) => h.split('/')[3] || '');
assert.ok(d.querySelector('#ctx #wk-dseason summary') && !d.querySelector('#ta-acct select'), 'every page: the season first in the context bar, with its switcher');
assert.deepEqual([navs('#top .nav a'), navs('#tabbar a')], [NAV5, NAV5], 'the global bar: Accueil, Ligues, Joueurs, Saisons, Gestion (at the bottom on phones)');
assert.ok(d.querySelector('#top .ta-pill.wk-calm') && d.querySelector('#wk-q'), 'nothing to validate: said calmly, always there; a search beside it');
w.location.hash = hL(lg); await wait(250);
assert.ok(d.querySelector('.nav a[aria-current="page"]').getAttribute('href') === '#/ligues' && d.querySelector('.ld-dates'), 'a league of a live season opens on its games');
assert.deepEqual(tabs(), ['cal', 'subs', 'teams', 'players', 'pay', 'draft'], 'the tabs of a draft league, in the context bar');
assert.deepEqual(navs('#top .nav a'), NAV5, 'the global bar is the same in a league');
assert.ok(d.querySelector('.wk-crumbs a[href="#/ligues"]') && d.querySelectorAll('#wk-dleague [data-ctx-lg]').length === season.leagues.length && d.querySelector('#ctx [data-lg-set="' + lg.slug + '"]'), 'one step up: Ligues; the switcher lists every league; the settings one click away');
{ // Paiements (owner, 2026-11-21): every player of the league, what they owe and paid; a payment in one modal
  w.location.hash = hL(lg, 'pay'); await wait(300);
  const nPlayers = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(seasonId, lg.slug).first('n');
  assert.equal(d.querySelectorAll('.ta-paytbl tbody tr').length, nPlayers, 'Paiements: one row per player of the league');
  assert.ok(d.querySelector('.ta-kpis .ta-kpi') && d.querySelector('[data-payf="owing"]'), 'the totals, and a filter for who still owes');
  const addBtn = d.querySelector('[data-pay-add]'), insId = Number(addBtn.getAttribute('data-pay-add'));
  addBtn.click(); await wait(60);
  const mf = d.querySelector('#modal [data-pay-f]');
  assert.ok(mf && mf.elements.amount, 'a payment: one small form (amount, method, note)');
  mf.elements.amount.value = '50'; mf.elements.method.value = 'Comptant';
  mf.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(300);
  assert.deepEqual(Object.values(await DB.prepare('SELECT amount, method FROM payments WHERE inscription_id = ? ORDER BY id DESC').bind(insId).first()), [5000, 'Comptant'], 'saved in cents, with its method');
  assert.ok(!d.querySelector('#modal .ta-modal') && d.querySelector('.ta-msg.ta-ok'), 'saved: the modal closes');
  d.querySelector('[data-pay-open="' + insId + '"]').click(); await wait(60);
  assert.ok(d.querySelector('#modal .ta-paylist li') && d.querySelector('#modal [data-ins-f]'), 'details: the payments, the inscription (amount, seasons)');
  d.querySelector('#modal [data-act="close-modal"]').click(); await wait(30);
  w.location.hash = hL(lg, 'setup'); await wait(300);
  assert.ok(d.querySelector('[data-price="' + lg.slug + '"] [name=season_price]'), 'Réglages: the league price');
}
{ // payments switched off (owner, 2026-12-25): no tab, no price, and an old link opens the league
  DB.raw.exec("UPDATE features SET enabled = 0 WHERE key = 'pay'");
  w.location.hash = hL(lg, 'pay'); await wait(300);
  assert.ok(!d.querySelector('.ta-paytbl') && d.querySelector('.ld-dates') && !/Paiement/.test(['top', 'ctx', 'main', 'tabbar'].map((x) => d.getElementById(x).textContent).join(' ')), 'admin: nothing about payments');
  w.location.hash = hL(lg, 'setup'); await wait(300); assert.ok(d.querySelector('[data-rules]') && !d.querySelector('[data-price]') && !/Paiement/.test(['top', 'ctx', 'main', 'tabbar', 'modal'].map((x) => d.getElementById(x).textContent).join(' ')), 'Réglages: no price');
  DB.raw.exec("UPDATE features SET enabled = 1 WHERE key = 'pay'");
}
w.location.hash = hL(lg, 'teams'); await wait(200);
assert.ok(!d.querySelector('[data-act="edit-toggle"]') && d.querySelector('.wk-teams [data-cell]'), 'Équipes: a table with its cells changed in place, no edit mode (owner, 2026-12-26)');
assert.ok(d.querySelector('.wk-teams [data-sub-team]'), '"Remplacement…" on each line (daily work)');
// Teams tab: scoped to a league; one line per team, its roster under it; or every roster side by side
assert.ok(d.querySelector('[data-ctx-lg][aria-current][href="' + hL(lg, 'teams') + '"]'), 'the switcher keeps the tab: another league opens on its Teams');
assert.ok(!d.querySelector('.nav a[href="#captains"]'), 'no separate Captains tab');
const ateams = await DB.prepare('SELECT COUNT(*) AS n FROM teams WHERE season_id = ? AND league = ?').bind(seasonId, lg.slug).first('n');
assert.equal(d.querySelectorAll('.wk-teams tr[data-team]').length, ateams, 'one line per team of the league');
d.querySelector('[data-tm-view="s"]').click(); await wait(30);
assert.ok(d.querySelectorAll('.wk-side section[data-team]').length === ateams && d.querySelector('.wk-side li a[data-open-p]') && w.localStorage.getItem('ldhml-admin-teams') === 's', 'every roster side by side; the view is remembered');
d.querySelector('[data-tm-view="t"]').click(); await wait(30);
w.location.hash = '#/config'; await wait(200); await waitSel(d, '#ta-capsum a[href="#/config/captains"]');
assert.ok(d.querySelector('#ta-capsum a[href="#/config/captains"]') && !d.querySelector('#ta-accounts'), 'Configuration: a captains summary, not the whole list');
w.scrollTo(0, 700);   // the person scrolled down Configuration
w.location.hash = '#/config/captains'; await wait(200);
assert.equal(w.scrollY, 0, 'a new page opens at the top (owner, 2026-10-21), not where the old page was scrolled');
w.history.back(); await wait(200);
assert.ok(w.location.hash === '#/config' && d.querySelector('.nav a[href="#/gestion"][aria-current="page"]') && w.scrollY === 700, 'Back returns to the place left on the page before');
w.location.hash = '#/config/captains'; await wait(200);
assert.equal(w.scrollY, 0, 'a link to a page seen before is a new visit: the top');

// ---- Public site data (#/config/refresh): the stats site refresh, run in the browser, published to GitHub (owner, 2026-10-30) ----
{
  const SHA0 = 'a'.repeat(40), SHA1 = 'b'.repeat(40), gh = { trees: [], refs: [] };
  const realFetch = globalThis.fetch;
  // the Worker's fetch: the GitHub API (fake) and raw files (this checkout)
  globalThis.fetch = async (u, init = {}) => {
    u = String(u);
    const ok = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
    if (u.startsWith(RAWBASE)) { const r = await outside(u, init); return r.ok ? new Response(await r.text()) : new Response('', { status: 404 }); }
    assert.ok(u.startsWith('https://api.github.com/repos/FlyinWhee/ldhml-site/'), 'the Worker calls GitHub only: ' + u);
    assert.ok(!/nbhpa/.test(u), 'the Worker never fetches NBHPA');
    assert.equal(init.headers.Authorization, 'Bearer test-token', 'GitHub calls carry the token');
    const p = u.replace('https://api.github.com/repos/FlyinWhee/ldhml-site', ''), m = init.method || 'GET';
    if (m === 'GET' && p === '/git/ref/heads/main') return ok({ object: { sha: SHA0 } });
    if (m === 'GET' && p === '/git/commits/' + SHA0) return ok({ sha: SHA0, tree: { sha: 't0' } });
    if (m === 'POST' && p === '/git/trees') { gh.trees.push(JSON.parse(init.body)); return ok({ sha: 't1' }, 201); }
    if (m === 'POST' && p === '/git/commits') { const c = JSON.parse(init.body); assert.deepEqual(c.parents, [SHA0], 'the commit sits on the commit the browser read'); assert.ok(!/@/.test(c.message), 'no email in the commit'); return ok({ sha: SHA1 }, 201); }
    if (m === 'PATCH' && p === '/git/refs/heads/main') { const b = JSON.parse(init.body); gh.refs.push(b); return ok({ object: { sha: b.sha } }); }
    if (m === 'GET' && p.startsWith('/actions/runs?head_sha=' + SHA1)) return ok({ workflow_runs: [{ event: 'push', status: 'completed', conclusion: 'success', html_url: 'https://github.com/x/runs/1' }] });
    return ok({ message: 'not found' }, 404);
  };
  // a fake NBHPA league (the samples of scraper/test.mjs): 2 teams, 1 played game, 1 player, 1 goalie
  const nb = [];
  let inflight = 0, maxInflight = 0, good = true;
  const sv = (k, v) => ({ key: k, val: v });
  const team = (id, name, abb, pos) => ({ pk: null, values: [sv('team_id', id), sv('team_name', name), sv('team_abb', abb), sv('team_pic', ''), sv('position', pos), sv('gp', 1), sv('wins_tot', pos === 1 ? 1 : 0), sv('losses', pos === 1 ? 0 : 1), sv('ot', 0), sv('ot_loss', 0), sv('pts', pos === 1 ? 2 : 0), sv('gf', 10), sv('ga', 7), sv('diff', 3), sv('pts_gp', '1.00')] });
  const stats = (rows) => '<script>\n var stats_player = ' + JSON.stringify(rows) + ';\n</script>';
  const game = '<table><tr class=" position-relative schedule_container border "><td><div class="d-none d-md-inline-block"><div class="team_name d-inline-block"><a href="https://x/equipes/204339">TOP GUN</a></div><div class="team_name d-inline-block"><a href="https://x/equipes/204208">Flintstones</a></div></div></td>' +
    '<td><div class="game_date"> Mercredi<br> 2026-09-16 </div></td><td><div class="game_date"> 18:00 </div><div class="game_venue"> Surface(1) </div><span class="score">TOP 10, </span> <span class="score loser">FLI 7</span></td><td><a href="https://x/sommaire/9990001" title="SOMMAIRE"></a></td></tr></table>';
  nbhpa = async (u, init = {}) => {
    inflight++; maxInflight = Math.max(maxInflight, inflight);
    await wait(2); nb.push({ u: u.replace('https://admin.nbhpa.com', ''), body: String(init.body || '') });
    inflight--;
    const okText = (t) => ({ ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t });
    const q = u.replace('https://admin.nbhpa.com', '');
    if (q.startsWith('/table_data.php')) return okText(good ? JSON.stringify({ 0: team('204339', 'TOP GUN', 'TOP', 1), 1: team('204208', 'Flintstones', 'FLI', 2), length: 2 }) : '{}');
    if (q.startsWith('/sites/site_stats_players.php')) return okText(stats([{ player_id: '9990001', nbhpa_player_id: '99990001', full_name: 'Zz Testeur Refresh', sex: 'm', ranking: 'H8', teams: 'TOP', mj: '1', g: '1', a: '0', p: '1', pen: '0', bg: '0' }]));
    if (q.startsWith('/sites/site_stats_goalies.php')) return okText(stats([{ player_id: '9990002', nbhpa_player_id: '99990002', full_name: 'Zz Gardien Refresh', sex: 'f', ranking: 'H12', teams: 'FLI', mj: '1', w: '0', l: '1', t: '0', sa: '20', sv: '10', ga: '10', pct: '0.500', gaa: '10', gaat: '10', so: '0', mp: '2160', minutes_per_period: '12', periods_per_game: '3' }]));
    if (q.startsWith('/sites/site_schedule_include.php')) return okText(good ? game : '<html></html>');
    if (q.startsWith('/sites/site_game_recap.php')) return okText('<html></html>');   // an unreadable box score: skipped, the rest goes on
    return { ok: false, status: 404 };
  };
  env.GITHUB_TOKEN = 'test-token';
  // one live season here: the one of leagues.json, with its playoff season (set above, no. 4409, as in leagues.json)
  const otherLive = (await DB.prepare("SELECT id FROM seasons WHERE status = 'active' AND id <> ?").bind(seasonId).all()).results.map((x) => x.id);
  for (const id of otherLive) await DB.prepare("UPDATE seasons SET status = 'upcoming' WHERE id = ?").bind(id).run();
  w.LDHML_REFRESH_DELAY = 0; w.LDHML_REFRESH_POLL = 0;
  Object.defineProperty(d, 'hidden', { configurable: true, get: () => false });
  const lgs = season.leagues;
  w.location.hash = '#/config'; await wait(200);
  assert.ok(d.querySelector('#ta-rfsum a[href="#/config/refresh"]'), 'Configuration (super admin): the public site data card');
  w.location.hash = '#/config/refresh'; await wait(300);
  assert.equal(d.querySelectorAll('[data-rf-lg]').length, lgs.length, 'one checkbox per league, all checked');
  assert.ok(/\d{4}|20\d\d/.test(d.querySelector('.ta-rf-lg .note').textContent), 'each league shows the date of its saved data');
  for (const l of lgs.filter((x) => x.slug !== 'retro')) { const c = d.querySelector('[data-rf-lg="' + l.slug + '"]'); c.checked = false; c.dispatchEvent(new w.Event('change', { bubbles: true })); }
  await wait(20);
  const logText = () => d.getElementById('ta-rflog').textContent;
  // somebody on our lineup with an NBHPA number and no game yet: they get an id with everybody else
  const quiet = (await DB.prepare("INSERT INTO people (nid, name, sex, created_at) VALUES ('99990009', 'Aa Discret Alignement', 'f', 1)").run()).meta.last_row_id, qTeam = await DB.prepare("SELECT id FROM teams WHERE season_id = ? AND league = 'retro' LIMIT 1").bind(seasonId).first('id');
  await DB.prepare("INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at) VALUES (?, 'retro', ?, ?, 's', 1)").bind(seasonId, qTeam, quiet).run();
  // the newest steps do not load: nothing is read
  w.loadFails = true; d.querySelector('[data-rf-go]').click(); await wait(100);
  assert.ok(/dernière version des étapes/.test(logText()) && !nb.length && !gh.trees.length, 'no newest steps: no reading, no publish');
  w.loadFails = false; w.loaded.length = 0;
  // a tab opened long ago holds old steps: the run replaces them first (7 December 2026: no playoffs were read)
  w.LDRefreshRun = () => { throw new Error('old steps'); };
  d.querySelector('[data-rf-go]').click();
  for (let i = 0; i < 100 && !d.querySelector('[data-rf-go]'); i++) await wait(30);
  assert.deepEqual([...w.loaded], ['/assets/parsers.js', '/assets/refresh.js', '/admin/refresh-run.js'], 'each run loads the newest steps');
  assert.ok(/Le site public est à jour/.test(logText()), 'the run ends with the site up to date:\n' + logText());
  for (const x of ['Départ : commit aaaaaaa', 'Séries : saison NBHPA no 4409', 'Retro : lecture de NBHPA', 'classement', 'statistiques des joueurs', 'calendrier', 'séries : calendrier', 'Retro : 2 équipes, 1 matchs, 1 joueurs, 1 gardiens, 0 sommaires', 'Retro, séries : 1 matchs', 'box score 9990001 skipped', 'Registre des personnes', 'Envoi de 8 fichiers', 'Publié : commit bbbbbbb'])
    assert.ok(logText().includes(x), 'the log says: ' + x + '\n' + logText());
  // polite and public: the same public pages as the script, one at a time, this league only
  assert.ok(nb.length >= 4 && nb.every((c) => /^\/(table_data\.php|sites\/site_(stats_players|stats_goalies|schedule_include|game_recap)\.php)/.test(c.u)), 'only the public league pages: ' + nb.map((c) => c.u).join(' '));
  assert.ok(!nb.some((c) => /livegame|admin\/|socket|ajax/.test(c.u)), 'never a staff path');
  assert.equal(maxInflight, 1, 'one NBHPA request at a time');
  const retro = JSON.parse(await readFile(path.join(root, 'leagues.json'), 'utf8')).leagues.find((l) => l.slug === 'retro');
  assert.ok(nb.every((c) => !/category_id/.test(c.u + c.body) || (c.u + c.body).includes(String(retro.categoryId)) || /game_recap/.test(c.u)), 'only the league asked');
  assert.ok(nb.some((c) => /season_id=4409/.test(decodeURIComponent(c.u) + c.body)), 'the playoff season is read too');
  // the commit: the 6 files of Retro and the registry with the new people (next ids, never a changed one)
  assert.equal(gh.trees.length, 1, 'one commit');
  const paths = gh.trees[0].tree.map((x) => x.path).sort();
  assert.deepEqual(paths, ['data/retro/box.json', 'data/retro/games.json', 'data/retro/goalies.json', 'data/retro/meta.json', 'data/retro/players.json', 'data/retro/playoffs.json', 'data/retro/teams.json', 'registry/people.json'], 'leagues.json already has this playoff season: it stays out of the commit');
  const po1 = JSON.parse(gh.trees[0].tree.find((x) => x.path === 'data/retro/playoffs.json').content);
  assert.ok(po1.meta.seasonId === 4409 && po1.games.length === 1 && po1.teamMap['204339'] === '204339', 'the playoff file: its season, its games, the teams mapped to the season teams');
  const reg0 = JSON.parse(await readFile(path.join(root, 'registry/people.json'), 'utf8'));
  const reg1 = JSON.parse(gh.trees[0].tree.find((x) => x.path === 'registry/people.json').content);
  assert.equal(reg1.people.length, reg0.people.length + 3, 'two new people with numbers, and one of our lineup');
  assert.deepEqual([reg1.people.at(-3).nid, reg1.people.at(-3).pids], ['99990009', []]); assert.equal(await DB.prepare('SELECT site_id FROM people WHERE id = ?').bind(quiet).first('site_id'), reg1.people.at(-3).id, 'the id is on our person at once: no deploy needed');
  await DB.prepare('DELETE FROM rosters WHERE person_id = ?').bind(quiet).run(); await DB.prepare('DELETE FROM people WHERE id = ?').bind(quiet).run();
  assert.ok(reg0.people.every((p, i) => reg1.people[i].id === p.id && reg1.people[i].nid === p.nid), 'every id stays');
  assert.equal(reg1.people.find((p) => p.nid === '99990001').id, 'L' + String(reg0.next + 2).padStart(4, '0'), 'new ids follow "next" (in name order)');
  assert.deepEqual(gh.refs, [{ sha: SHA1, force: false }], 'main moves forward only (never forced)');
  assert.ok(await DB.prepare("SELECT 1 FROM audit WHERE action = 'data.publish' AND target = 'github:bbbbbbb'").first(), 'the publish is in the log');
  // the Worker's own checks (rule 4; registry rules), and the pace between publishes
  const files = Object.fromEntries(gh.trees[0].tree.map((x) => [x.path, x.content]));
  let r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files } });
  assert.equal(r.status, 429, 'one publish every 2 minutes at most');
  await DB.prepare("UPDATE audit SET at = at - 600 WHERE action = 'data.publish'").run();
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { base: SHA0, files } });
  assert.ok(r.status === 409 && r.data.error === 'reload_page', 'the steps of an old tab (before the playoffs): refused');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'data/retro/games.json': '[]' } } });
  assert.ok(r.status === 400 && r.data.problem === 'games', 'no games: refused');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { 'data/retro/games.json': files['data/retro/games.json'] } } });
  assert.ok(r.status === 400 && r.data.error === 'incomplete', 'a league goes with all its files');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'site/js/1-core.js': 'x' } } });
  assert.ok(r.status === 400 && r.data.error === 'path', 'only data/ and the registry');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'data/retro/playoffs.json': '{"meta":{}}' } } });
  assert.ok(r.status === 400 && r.data.problem === 'playoffs', 'a bad playoff file: refused');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'leagues.json': '{}' } } });
  assert.ok(r.status === 400 && r.data.error === 'path', 'the browser never sends leagues.json (the Worker writes the playoff line itself)');
  const regGone = JSON.parse(files['registry/people.json']); regGone.people.shift();
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'registry/people.json': JSON.stringify(regGone) } } });
  assert.ok(r.status === 400 && /^registry/.test(r.data.problem), 'a person removed from the registry: refused');
  const regMoved = JSON.parse(files['registry/people.json']); regMoved.people[0].nid = '1';
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files: { ...files, 'registry/people.json': JSON.stringify(regMoved) } } });
  assert.ok(r.status === 400 && /^registry\.changed/.test(r.data.problem), 'an id that changes person: refused');
  assert.equal(gh.trees.length, 1, 'nothing refused reached GitHub');
  // another playoff season in the tools: the publish writes it into leagues.json (one line), in the same commit
  await DB.prepare('UPDATE seasons SET nbhpa_playoff_season_id = 4410 WHERE id = ?').bind(seasonId).run();
  r = await call('/api/admin/refresh/base', { cookie: jar.c });
  assert.deepEqual(r.data.playoffs, { seasonId: 4410, seasonName: 'Séries ' + season.seasonName }, 'the refresh reads the playoff season of the tools');
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files } });
  assert.equal(r.status, 200, 'published with the new playoff season');
  const lj = gh.trees[1].tree.find((x) => x.path === 'leagues.json');
  const before = await readFile(path.join(root, 'leagues.json'), 'utf8');
  assert.ok(lj && JSON.parse(lj.content).playoffs.seasonId === 4410, 'leagues.json gets the new playoff season');
  assert.deepEqual(lj.content.split(/\r?\n/).filter((l) => !/"playoffs"/.test(l)), before.split(/\r?\n/).filter((l) => !/"playoffs"/.test(l)), 'only the playoff line changes');
  assert.ok(await DB.prepare("SELECT 1 FROM audit WHERE action = 'data.publish' AND detail LIKE '%4410%'").first(), 'the log says so');
  // no playoff no. on the season: the playoffs of leagues.json stay (an empty field never takes them off the site)
  await DB.prepare('UPDATE seasons SET nbhpa_playoff_season_id = NULL WHERE id = ?').bind(seasonId).run();
  r = await call('/api/admin/refresh/base', { cookie: jar.c });
  assert.ok(r.status === 200 && !('playoffs' in r.data), 'no playoff no.: the refresh keeps the playoff season of leagues.json');
  await DB.prepare("UPDATE audit SET at = at - 600 WHERE action = 'data.publish'").run();
  r = await call('/api/admin/refresh/publish', { method: 'POST', cookie: jar.c, body: { steps: 2, base: SHA0, files } });
  assert.ok(r.status === 200 && !gh.trees[2].tree.some((x) => x.path === 'leagues.json'), 'no playoff no.: leagues.json is not touched');
  await DB.prepare('UPDATE seasons SET nbhpa_playoff_season_id = 4409 WHERE id = ?').bind(seasonId).run();
  await DB.prepare("UPDATE audit SET at = at - 600 WHERE action = 'data.publish'").run();
  gh.trees.length = 1; gh.refs.length = 1;
  // a bad answer from NBHPA: the league is refused, nothing is published
  good = false; nb.length = 0;
  d.querySelector('[data-rf-go]').click();
  for (let i = 0; i < 100 && !d.querySelector('[data-rf-go]'); i++) await wait(30);
  assert.ok(/Retro : refusé, les données en place restent/.test(logText()) && /rien à publier/.test(logText()), 'bad NBHPA answer: refused, nothing published\n' + logText());
  assert.equal(gh.trees.length, 1, 'nothing published after a bad answer');
  // champions (owner, 2026-12-17): picked in Configuration, written into leagues.json by one commit (no NBHPA, no refresh)
  {
    const lg0 = season.leagues[0], t0 = lg0.teams[0];
    gh.trees.length = 0; gh.refs.length = 0;
    w.location.hash = '#/ligues'; await wait(300);
    const cellOf = (k) => d.querySelector('[data-cell="' + k + '"]'), key = 'c:' + seasonId + ':' + lg0.slug;
    cellOf(key).click();
    const sel = d.querySelector('select.wk-in');
    assert.ok(sel && sel.options.length === lg0.teams.length + 1, 'Ligues: the champion is a cell with the teams of the league');
    sel.value = String(t0.id); sel.dispatchEvent(new w.Event('change', { bubbles: true }));
    for (let i = 0; i < 100 && !gh.refs.length; i++) await wait(20);
    const lj = gh.trees[0] && gh.trees[0].tree;
    const before = await readFile(path.join(root, 'leagues.json'), 'utf8'), onSite = JSON.parse(before).champions || {};
    assert.ok(lj && lj.length === 1 && lj[0].path === 'leagues.json' && JSON.parse(lj[0].content).champions[lg0.slug] === String(t0.id), 'a pick: one commit, leagues.json only, with the champion');
    assert.deepEqual(JSON.parse(lj[0].content).champions, { ...onSite, [lg0.slug]: String(t0.id) }, 'one pick never takes the champion of another league off the site (owner, 2026-12-26)');
    assert.deepEqual(lj[0].content.split(/\r?\n/).filter((l) => !/"champions"/.test(l)), before.split(/\r?\n/).filter((l) => !/"champions"/.test(l)), 'only the champions line changes');
    assert.ok(await DB.prepare("SELECT 1 FROM audit WHERE action = 'champion.set' AND detail LIKE ?").bind('%' + t0.id + '%').first(), 'a pick is in the log');
    r = await call('/api/admin/champions', { cookie: jar.c });
    assert.ok(r.status === 200 && r.data.champions[seasonId][lg0.slug].team_id === String(t0.id) && r.data.siteSeason === seasonId, 'the pick is kept');
    { // any other season has its champions too; they never touch the site
      const old = (await DB.prepare("INSERT INTO seasons (key, name, status, created_at) VALUES ('champ-old', 'Vieille saison', 'archived', 1)").run()).meta.last_row_id;
      const ot = (await DB.prepare("INSERT INTO teams (season_id, league, name, abb, created_at) VALUES (?, ?, 'Anciens', 'ANC', 1)").bind(old, lg0.slug).run()).meta.last_row_id, commits = gh.trees.length;
      const r2 = await call('/api/admin/champions', { method: 'POST', cookie: jar.c, body: { season_id: old, league: lg0.slug, team_id: 't' + ot } });
      assert.ok(r2.status === 200 && r2.data.reason === 'other_season' && gh.trees.length === commits, 'a champion of another season: saved, no commit');
      assert.equal(await DB.prepare('SELECT team_name FROM champions WHERE season_id = ?').bind(old).first('team_name'), 'Anciens');
      assert.equal((await call('/api/admin/champions', { method: 'POST', cookie: jar.c, body: { season_id: old, league: lg0.slug, team_id: String(t0.id) } })).status, 400, 'a team of another season: refused');
      await DB.prepare('DELETE FROM champions WHERE season_id = ?').bind(old).run(); await DB.prepare('DELETE FROM teams WHERE season_id = ?').bind(old).run(); await DB.prepare('DELETE FROM seasons WHERE id = ?').bind(old).run();
    }
    assert.equal((await call('/api/admin/champions', { method: 'POST', cookie: jar.c, body: { league: lg0.slug, team_id: 'nope' } })).status, 400, 'a team of another league: refused');
    r = await call('/api/admin/champions', { method: 'POST', cookie: jar.c, body: { league: lg0.slug, team_id: '' } });
    // leagues.json of this checkout may already name champions
    if (onSite[lg0.slug]) { const left = { ...onSite }; delete left[lg0.slug]; assert.ok(r.status === 200 && r.data.commit); assert.deepEqual(JSON.parse(gh.trees[1].tree[0].content).champions || {}, left, 'no champion any more: only that league goes'); }
    else assert.ok(r.status === 200 && r.data.reason === 'same' && gh.trees.length === 1, 'no champion, and leagues.json has none: no commit');
    const { withChampions } = await import('../src/publish.js');
    const bare = withChampions(before, {}), withOne = withChampions(bare, { [lg0.slug]: String(t0.id) });
    assert.ok(bare && !/"champions"/.test(bare) && withOne && withChampions(withOne, {}) === bare, 'no champion any more: the line goes, the rest stays');
    assert.ok(!(await DB.prepare('SELECT 1 FROM champions').first()), 'no champion any more: the row goes');
    gh.trees.length = 1; gh.refs.length = 1;
  }
  // a captain or a plain admin cannot; no token: "not set up"
  const supers = env.SUPER_ADMINS; env.SUPER_ADMINS = 'root@example.test';
  r = await call('/api/admin/refresh/base', { cookie: jar.c }); env.SUPER_ADMINS = supers;
  assert.equal(r.status, 403, 'super admins only');
  delete env.GITHUB_TOKEN;
  r = await call('/api/admin/refresh/base', { cookie: jar.c });
  assert.ok(r.status === 200 && r.data.configured === false && r.data.last && r.data.last.commit === SHA1, 'no token: not set up (the last publish still shows)');
  globalThis.fetch = realFetch;
  for (const id of otherLive) await DB.prepare("UPDATE seasons SET status = 'active' WHERE id = ?").bind(id).run();
  w.location.hash = '#/config/captains'; await wait(200);   // back where the next tests start
}
d.querySelector('[data-act="new-cap"]').click(); await wait(20);
assert.ok(d.querySelector('#modal .ta-modal #f-cap') && d.documentElement.classList.contains('ta-modal-open'), 'New captain opens a modal');
d.querySelector('#f-cap [name=name]').value = 'Nouvelle Capitaine'; d.querySelector('#f-cap [name=email]').value = 'cap2@example.test';
await submit('#f-cap');
assert.ok(!d.querySelector('#modal .ta-modal') && !d.documentElement.classList.contains('ta-modal-open'), 'the modal closes after saving');
const nocap = () => [...d.querySelectorAll('#ta-accounts .ta-caprow')].find((li) => li.textContent.includes('Nouvelle Capitaine'));
assert.ok(nocap(), 'a new captain is in the captain accounts panel');
assert.ok(!nocap().querySelector('button'), 'the list rows have no buttons (the actions are on the captain page)');
{ // the captain page: everything about one captain (account, access with history, player profile, requests, log)
  const capLink = nocap().querySelector('a[href^="#/config/captain/"]');
  assert.ok(capLink, 'the name opens the captain page');
  w.location.hash = capLink.getAttribute('href'); await wait(250);
  assert.ok(d.querySelector('.ta-dl') && d.querySelector('[data-access-cap]') && d.querySelector('.nav a[href="#/gestion"][aria-current="page"]') && /Nouvelle Capitaine/.test(d.querySelector('h1').textContent), 'captain page: account, actions; Gestion stays lit');
}
d.querySelector('[data-access-cap]').click(); await wait(20);
const af = d.querySelector('#f-access');
const allTeams = await DB.prepare('SELECT COUNT(*) AS n FROM teams WHERE season_id = ?').bind(seasonId).first('n');
assert.ok(af && af.elements.team.options.length === allTeams + 1 && af.querySelectorAll('optgroup').length > 1, 'from the captain page: every team of the season, by league');
af.elements.team.value = String(teamRef);
await submit('#f-access');
w.location.hash = hL(lg, 'teams'); await wait(200);
assert.ok(d.querySelector('.wk-teams [data-team="' + teamRef + '"] a[href="' + hL(lg, 'teams') + '/' + teamRef + '"]'), 'a team of the table opens its admin page');
w.location.hash = hL(lg, 'teams') + '/' + teamRef; await wait(300);
const card = () => d.querySelector('.wk-tpage[data-team="' + teamRef + '"]');
assert.ok(card() && card().textContent.includes('Nouvelle Capitaine'), 'the captain account is listed on the page of the team');
card().querySelector('[data-access-team]').click(); await wait(20);
assert.ok(d.querySelector('#f-access select[name=captain]') && d.querySelector('#f-access input[name=team]').value === String(teamRef), 'team-side access modal: team fixed, captain to choose');
await submit('#f-access');
assert.ok(d.querySelector('#modal .ta-msg.ta-err'), 'no captain picked and no new one: an error in the modal');
d.querySelector('#f-access [name=name]').value = 'Capitaine Express'; d.querySelector('#f-access [name=email]').value = 'express@example.test';
await submit('#f-access');
assert.ok(card().textContent.includes('Capitaine Express') && !d.querySelector('#modal .ta-modal'), 'a new captain created from the team gets the access in the same step');
card().querySelector('[data-access-team]').click(); await wait(20);
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(20);
assert.ok(!d.querySelector('#modal .ta-modal'), 'Escape closes the modal');
const line = () => [...d.querySelectorAll('#ta-accounts .ta-caprow')].find((li) => li.textContent.includes('Nouvelle Capitaine'));
w.location.hash = '#/config/captains'; await wait(200);
d.querySelector('#ta-cq').value = 'nouvelle'; d.querySelector('#ta-cq').dispatchEvent(new w.Event('input', { bubbles: true })); await wait(30);
assert.ok(line() && [...d.querySelectorAll('#ta-accounts .ta-caprow')].every((tr) => /nouvelle/i.test(tr.textContent)), 'captains list: the search');
const capPage = line().querySelector('a[href^="#/config/captain/"]').getAttribute('href');
w.location.hash = capPage; await wait(250);
d.querySelector('[data-edit-cap]').click(); await wait(20);
const ef = d.querySelector('#modal [data-edit]');
assert.ok(ef && ef.elements.name.value === 'Nouvelle Capitaine', 'Edit opens a modal with the current values');
ef.elements.name.value = 'Nouvelle Capitaine Corrigée';
ef.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(80);
assert.ok(/Corrigée/.test(d.querySelector('h1').textContent) && !d.querySelector('#modal .ta-modal'), 'saved, modal closed');
d.querySelector('[data-edit-cap]').click(); await wait(20);
const ef2 = d.querySelector('#modal [data-edit]'); ef2.elements.email.value = 'other-cap@example.test';
ef2.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(80);
assert.ok(d.querySelector('#modal .ta-msg.ta-err'), 'an error (email taken) shows in the modal, which stays open');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
const lg2 = season.leagues.filter((l) => l.section === lg.section)[1];
d.querySelector('[data-delete-cap]').click(); await wait(300);
assert.ok(w.location.hash === '#/config/captains' && !line(), 'Delete removes the captain (back on the list)');
w.location.hash = hL(lg2, 'teams'); await wait(200);
assert.equal(d.querySelectorAll('.wk-teams tr[data-team]').length, await DB.prepare('SELECT COUNT(*) AS n FROM teams WHERE season_id = ? AND league = ?').bind(seasonId, lg2.slug).first('n'), 'another league: its own teams');
w.location.hash = hL(lg, 'teams'); await wait(200);
await DB.prepare('UPDATE people SET birth_year = 1970, birth_month = 1 WHERE birth_year IS NULL AND id <> ?').bind(sub5).run();   // eligible suggestions to pick from
// Replacements in the admin page: from a team card, the guided builder on its own page; then the queue and a decision
const cardA = () => d.querySelector('.wk-teams [data-team="' + teamA + '"]');
const q = (sel) => d.querySelector('#ta-builder ' + sel);
const pickGame = async (doc, root, ev, id) => {
  const card = doc.querySelector(root + ' [data-b-game="' + id + '"]');
  if (card) card.click(); else { const sel = doc.querySelector(root + ' [data-b-slot]'); sel.value = id; sel.dispatchEvent(new ev('change', { bubbles: true })); }
  await wait(200);
};
cardA().querySelector('[data-sub-team]').click(); await wait(250);
assert.equal(w.location.hash, hL(lg, 'subs') + '/new/' + teamA, 'the builder is a page of its own (in the league)');
assert.ok(!d.querySelector('#modal .ta-modal') && q('.bd-steps') && q('.bd-sp.bd-now [data-b-step="1"]'), 'a guided page: four steps, the first one open');
assert.ok(q('.bd-gcard') || q('[data-b-slot]'), 'step 1: the next games as cards (others in a fold)');
assert.ok(!q('.bd-rlist') && q('[data-b-rules]'), 'the league rules: a link, not a block of text');
q('[data-b-rules]').click(); await wait(30);
assert.ok(q('.bd-rmodal .bd-rlist li') && /même sexe/.test(q('.bd-rlist').textContent), 'the rules in a small window (same sex, cap, ages)');
q('[data-b-rules-close]').click(); await wait(30);
assert.ok(!q('.bd-rmodal'), 'closed');
assert.ok(q('[data-b-step="3"]').disabled, 'later steps wait');
await pickGame(d, '#ta-builder', w.Event, gameA2.ref);
assert.ok(q('.bd-sp.bd-now [data-b-step="2"]'), 'a game chosen: on to step 2');
{ // the game's lineup is loaded into the builder (owner, 2026-11-20: going back through the guided flow works with the current state)
  const cur = (await DB.prepare("SELECT l.absent_id FROM replacements r JOIN replacement_lines l ON l.replacement_id = r.id WHERE r.team_id = ? AND r.game_ref = ? AND r.status IN ('pending', 'approved')").bind(teamA, gameA2.ref).all()).results;
  assert.ok(cur.length && q('.bd-loaded'), 'a game with changes: the builder says they are loaded');
  assert.ok(cur.every((x) => q('[data-b-absent="' + x.absent_id + '"]').classList.contains('bd-on')), 'its absent players are already marked');
  if (q('[data-b-absent="' + absentA + '"]').classList.contains('bd-on')) { q('[data-b-absent="' + absentA + '"]').click(); await wait(80); }
}
q('[data-b-absent="' + absentA + '"]').click(); await wait(80);
assert.ok(q('[data-b-absent="' + absentA + '"]').classList.contains('bd-on'), 'tap a player: absent');
q('.bd-nav [data-b-step="3"]').click(); await wait(60);
assert.ok(q('[data-b-pick^="' + absentA + ':"]'), 'step 3: suggested replacements as cards');
assert.ok(q('.bd-cands').querySelectorAll('.bd-cand').length <= 6, 'a few suggestions, not the whole list');
assert.ok(!q('[data-b-pick="' + absentA + ':' + sub3 + '"]'), 'the other sex is never offered');
const sq3 = q('[data-b-q="' + absentA + '"]'); sq3.value = (await DB.prepare('SELECT name FROM people WHERE id = ?').bind(sub3).first('name')); sq3.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(40);
assert.ok(!q('[data-b-pick="' + absentA + ':' + sub3 + '"]'), 'not even in the search');
assert.ok(/hors-ligue/.test(q('.bd-line').textContent), 'no match: points to "Joueur hors-ligue"');
q('[data-b-guest-open="' + absentA + '"]').click(); await wait(30);
assert.ok(q('.bd-guest [data-b-gsex="' + absentA + ':m"][aria-pressed="true"]'), 'guest form: the sex of the absent player to start with');
q('[data-b-guest-save="' + absentA + '"]').click(); await wait(30);
assert.ok(q('.bd-guest .ta-msg.ta-err'), 'a name is required');
const gname = q('[data-b-gf="' + absentA + ':name"]'); gname.value = 'Invité Page'; gname.dispatchEvent(new w.Event('input', { bubbles: true }));
q('[data-b-guest-save="' + absentA + '"]').click(); await wait(150);
assert.ok(q('.bd-line.bd-gset') && /Invité Page/.test(q('.bd-gset').textContent) && q('.bd-gset .bd-gtag'), 'the guest is the replacement, marked off the list');
q('[data-b-unpick="' + absentA + '"]').click(); await wait(30);
const sq2 = q('[data-b-q="' + absentA + '"]'); sq2.value = ''; sq2.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(40);
q('.bd-cand.bd-ok').click(); await wait(200);
assert.ok(q('.bd-line.bd-set') && q('[data-b-unpick]'), 'chosen, can be changed');
q('.bd-nav [data-b-step="4"]').click(); await wait(150);
assert.ok(q('.bd-verdict .bd-res') && q('.bd-sum'), 'step 4: summary and the verdict');
assert.ok(q('[data-b-approve]').checked, 'admin builder: approve now, ticked by default');
const nb = q('[data-b-note]'); nb.value = 'Pour le capitaine'; nb.dispatchEvent(new w.Event('input', { bubbles: true }));
q('[data-b-approve]').checked = false; q('[data-b-approve]').dispatchEvent(new w.Event('change', { bubbles: true }));
q('[data-b-form]').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(300);
assert.equal(w.location.hash, hL(lg, 'teams'), 'saved: back where the admin came from');
assert.ok(d.querySelector('#main .ta-msg.ta-ok'), 'with a message');
assert.equal(await DB.prepare('SELECT status FROM replacements ORDER BY COALESCE(updated_at, created_at) DESC, id DESC LIMIT 1').first('status'), 'approved', 'every check passes: approved at once (the admin needs nothing more)');
// a lineup with a problem waits for the admins: no goalie left
assert.equal((await call('/api/admin/replacements/lineup', { method: 'POST', cookie: jar.c, body: { team_id: teamA, game_id: gameA.id, lines: (await DB.prepare("SELECT person_id FROM rosters WHERE team_id = ? AND pos = 'g' AND removed_at IS NULL").bind(teamA).all()).results.map((g) => ({ absent_id: g.person_id, sub_pos: 'g' })) } })).data.status, 'pending');
w.location.hash = hL(lg, 'cal'); await wait(250); w.location.hash = hL(lg, 'teams'); await wait(250);
assert.ok(/1/.test(d.querySelector('.wk-tabs a[href="' + hL(lg, 'subs') + '"] .ta-hcnt').textContent), 'the Replacements tab counts the pending request');
assert.ok(d.querySelector('[data-ctx-lg][href^="' + hL(lg) + '"] .ta-hcnt'), 'the switcher shows the league\'s pending count');
w.location.hash = '#/'; await wait(250);
assert.equal(d.querySelectorAll('.wk-wait tbody tr').length, 1, 'home: what waits, one line per request');
assert.ok(d.querySelector('.wk-wait .wk-fail') && d.querySelector('.wk-wait [data-decide="refuse"]') && !/à valider/.test(d.querySelector('.wk-nights').textContent), 'the line says what does not pass; its game is past, so no coming night shows it');
{ // the same game on a coming night: the night and the team say that something waits
  const q = await DB.prepare("SELECT game_ref FROM replacements WHERE status = 'pending' ORDER BY id DESC LIMIT 1").first(), was = await DB.prepare('SELECT date FROM games WHERE id = ?').bind(q.game_ref).first('date');
  const move = async (day) => { await DB.prepare('UPDATE games SET date = ? WHERE id = ?').bind(day, q.game_ref).run(); w.location.hash = hL(lg, 'teams'); await wait(250); w.location.hash = '#/'; await wait(300); };
  await move('2026-10-21');
  const chip = d.querySelector('.wk-nights [data-night="2026-10-21"]');
  assert.ok(/1 à valider/.test(chip.textContent), 'the game night shows what waits');
  chip.click(); await wait(50);
  assert.equal(d.querySelectorAll('.wk-games small.wk-warn').length, 1, 'the team of the request shows it in the list of games');
  await move(was);
}
{ // every request to validate, one tap from any page: the pill in the top bar, the #/valider page, the link of one request
  w.location.hash = hL(lg, 'teams'); await wait(250);
  assert.ok(d.querySelector('#top a.ta-pill[href="#/valider"] b') && d.querySelector('#top a.ta-pill b').textContent === '1', 'the top bar shows the requests to validate, from any page');
  w.location.hash = '#/valider'; await wait(300);
  assert.ok(d.querySelectorAll('.bd-req.bd-st-pending [data-decide="approve"]').length === 1 && d.querySelector('.ta-vday') && d.querySelector('.bd-req .lgb'), 'À valider: the pending requests by game night, with their league and actions');
  const qid = await DB.prepare("SELECT id FROM replacements WHERE status = 'pending' ORDER BY id DESC LIMIT 1").first('id');
  w.location.hash = '#/r/' + qid; await wait(300);
  assert.ok(d.querySelector('h1').textContent.includes(String(qid)) && d.querySelector('.bd-req [data-decide="approve"]') && d.querySelector('.wk-crumbs a[href="#/valider"]'), 'one request by its link: the card with its actions');
  w.location.hash = '#/r/999999'; await wait(300);
  assert.ok(d.querySelector('#main .empty'), 'a request that no longer exists: said so');
  w.location.hash = '#/'; await wait(250);
}
assert.ok(d.querySelector('.wk-wait [data-decide="approve"]') && d.querySelector('.wk-wait .lgb'), 'with its actions and its league');
const missBtn = d.querySelector('[data-home-miss]');
if (missBtn) { const kind = missBtn.getAttribute('data-home-miss').split(':')[1]; missBtn.click(); await wait(250);
  assert.ok(w.location.hash === hS(missBtn.getAttribute('data-home-miss').split(':')[0]) && d.querySelector('[data-pfmiss="' + kind + '"][aria-pressed="true"]'), 'a to-do item opens the section players with its filter');
  d.querySelector('[data-pfmiss=""]').click(); await wait(20); }
assert.ok(!d.getElementById('main').classList.contains('ta-editing'), 'edit mode never follows to another tab');
w.location.hash = hL(lg, 'subs'); await wait(200);
const pendingCards = d.querySelectorAll('.bd-req.bd-st-pending');
assert.equal(pendingCards.length, 1, 'Replacements tab: the pending queue of the league');
assert.ok(pendingCards[0].querySelector('.bd-lines li') && pendingCards[0].querySelector('details.bd-more'), 'a compact card: lines, the checks in a fold');
pendingCards[0].querySelector('[name=dnote]').value = 'OK pour ce match';
pendingCards[0].querySelector('[data-decide="approve"]').click(); await wait(200);
assert.equal(d.querySelectorAll('.bd-req.bd-st-pending').length, 0, 'approved: out of the pending queue');
d.querySelector('[data-sf="approved"]').click(); await wait(30);
assert.ok([...d.querySelectorAll('.bd-req.bd-st-approved')].some((c) => c.textContent.includes('OK pour ce match')), 'approved list, with the decision note');
d.querySelector('[data-act="sub-new"]').click(); await wait(200);
assert.ok(q('[data-b-team]'), 'from the tab: choose the team first');
w.location.hash = hL(lg, 'cal'); await wait(250);
assert.ok(d.querySelector('.wk-tabs a[href="' + hL(lg, 'cal') + '"][aria-current="page"]') && d.querySelector('.ld-dates button[aria-pressed="true"]'), 'Calendrier tab: the game nights of the league');
d.querySelector('[data-cal-date="' + gameA2.date + '"]').click(); await wait(250);
const calA = [...d.querySelectorAll('.ld-team')].find((x) => x.querySelector('[data-sub-game^="' + teamA + ':"]'));
assert.equal(d.querySelectorAll('.ld-game').length * 2, d.querySelectorAll('.ld-team').length, 'each game: both teams');
assert.ok(!d.querySelector('.ld-list li:not(.ld-sub)') && d.querySelector('.ld-none'), 'only the replacements, not the whole roster ("Aucun remplacement" otherwise)');
assert.ok(calA && calA.querySelector('.ld-sub.ld-approved') && calA.querySelector('.ld-abs s'), 'the actual lineup: the replacement in (approved), the absent player struck through');
assert.ok(!d.getElementById('main').classList.contains('ta-editing') && d.querySelector('[data-game-edit="' + gameA2.ref + '"]') && d.querySelector('[data-game-new]') && d.querySelector('[data-games-import]'), 'Calendrier: the schedule tools are there, hidden until Modifier');
d.querySelector('[data-act="edit-toggle"]').click(); await wait(30);
d.querySelector('[data-game-edit="' + gameA2.ref + '"]').click(); await wait(30);
{
  const gf = d.querySelector('#modal [data-game-f="' + gameA2.ref + '"]');
  assert.ok(gf && gf.elements.date.value === gameA2.date && gf.elements.away.value && gf.elements.home.value && gf.elements.away.value !== gf.elements.home.value, 'edit a game: the form holds the game');
  d.querySelector('#modal [data-act="close-modal"]').click(); await wait(30);
}
d.querySelector('[data-act="edit-toggle"]').click(); await wait(30);
d.querySelector('[data-sub-game^="' + teamA + ':"]').click(); await wait(250);
assert.ok(w.location.hash === hL(lg, 'subs') + '/new/' + teamA + '/' + gameA2.ref && q('.bd-sp.bd-now [data-b-step="2"]'), 'Remplacement… from the calendar: the builder with the game chosen (step 2)');
assert.ok(/Matchs/.test(d.querySelector('.ta-back').textContent), 'back to the calendar');

w.location.hash = hL(lg, 'teams'); await wait(150);
// players: the section list (the section level), with a league filter
w.location.hash = hS(lg.section); await wait(200);
assert.deepEqual([navs('.wk-tabs a'), d.querySelector('.nav a[aria-current="page"]').getAttribute('href')], [season.sections.map((x) => hS(x.key)), '#/joueurs'], 'Joueurs: the list of a section, the other section one click away');
const draftList = await DB.prepare("SELECT COUNT(*) AS n FROM section_players WHERE section = 'draft' AND season_id = ?").bind(seasonId).first('n');
const rowsN = () => d.querySelectorAll('.ta-tbl tbody tr').length;
assert.equal(rowsN(), draftList, 'Players tab lists the Draft section list');
const pq = d.getElementById('ta-pq'); pq.value = 'normandin'; pq.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(30);
assert.ok(rowsN() >= 1 && [...d.querySelectorAll('.ta-tbl tbody tr')].every((tr) => /normandin/i.test(tr.textContent)), 'name filter');
assert.ok(d.querySelector('.ta-tbl .lgb .abbs a'), 'rosters shown as league badges with team chips');
const th = [...d.querySelectorAll('.ta-players thead .ta-sort')].map((x) => x.textContent.replace(/[▲▼ ]/g, ''));
assert.ok(th.includes('NBHPA') && d.querySelector('.ta-sort[data-psort="nid"]').title.includes('2027'), 'an NBHPA no. column (required from 2027)');
assert.ok(th.includes('J$') && th.includes('G$') && d.querySelector('.ta-sort[data-psort="s"]').title.includes('millions'), 'short salary headers (J$, G$), full label on hover');
assert.ok([...d.querySelectorAll('.ta-players tbody tr')].every((tr) => /^(\d+(\.\d+)?M|—)$/.test(tr.children[4].textContent)), 'salaries in millions, one column per position');
const pq2 = d.getElementById('ta-pq'); pq2.value = ''; pq2.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(30);
const inLg = await DB.prepare('SELECT COUNT(DISTINCT person_id) AS n FROM rosters WHERE season_id = ? AND league = ? AND removed_at IS NULL').bind(seasonId, lg.slug).first('n');
d.querySelector('[data-plf="in"]').click(); await wait(20);
assert.equal(rowsN(), inLg, 'filter: on a team in this league');
d.querySelector('[data-plf="free"]').click(); await wait(20);
assert.equal(rowsN(), draftList - inLg, 'filter: without a team in this league');
{
  const subsN = await DB.prepare(`SELECT COUNT(*) AS n FROM section_players sp WHERE sp.season_id = ? AND sp.section = 'draft'
    AND NOT EXISTS (SELECT 1 FROM league_players u WHERE u.season_id = sp.season_id AND u.person_id = sp.person_id AND u.league IN ('retro', 'draft'))`).bind(seasonId).first('n');
  d.querySelector('[data-plf="sub"]').click(); await wait(20);
  assert.ok(subsN > 0 && rowsN() === subsN && d.querySelector('.ta-players .ta-chip-sub'), 'filter: replacement players (on the list, signed up nowhere)');
}
d.querySelector('[data-plf=""]').click(); await wait(20);
const salS = () => [...d.querySelectorAll('.ta-players tbody tr')].map((tr) => tr.children[4].textContent === '—' ? null : parseFloat(tr.children[4].textContent));
d.querySelector('[data-psort="s"]').click(); await wait(20);
const desc = salS().filter((v) => v != null);
assert.ok(desc.length > 1 && desc.every((v, i) => !i || v <= desc[i - 1]) && salS()[0] === Math.max(...desc), 'sort by J$: highest first');
d.querySelector('[data-psort="s"]').click(); await wait(20);
assert.equal(salS()[0], Math.min(...desc), 'click again: lowest first');
d.querySelector('[data-psort="name"]').click(); await wait(20);
d.querySelector('[data-pfsex="f"]').click(); await wait(20);
assert.ok(rowsN() > 0 && [...d.querySelectorAll('.ta-players tbody tr')].every((tr) => tr.children[2].textContent === 'F'), 'filter: women');
d.querySelector('[data-pfsex=""]').click(); await wait(20);
d.querySelector('[data-pfpos="s"]').click(); await wait(20);
const smin = d.getElementById('ta-smin'); smin.value = '3'; smin.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(20);
assert.ok(rowsN() > 0 && salS().every((v) => v >= 3) && d.activeElement && d.activeElement.id === 'ta-smin', 'filter: J$ from 3 (the field keeps the focus)');
const smin2 = d.getElementById('ta-smin'); smin2.value = ''; smin2.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(20);
const salG = () => [...d.querySelectorAll('.ta-players tbody tr')].map((tr) => tr.children[5].textContent === '—' ? null : parseFloat(tr.children[5].textContent));
const allN = rowsN();
d.querySelector('[data-pfpos="g"]').click(); await wait(20);
assert.ok(rowsN() > 0 && rowsN() < allN && d.querySelector('.ta-range').textContent.includes('G$'), 'filter: goalies; the salary range switches to G$');
const gmin = d.getElementById('ta-smin'); gmin.value = '3'; gmin.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(20);
assert.ok(salG().every((v) => v >= 3), 'the range filters on G$ for goalies');
const gmin2 = d.getElementById('ta-smin'); gmin2.value = ''; gmin2.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(20);
d.querySelector('[data-pfpos=""]').click(); await wait(20);
d.querySelector('.ta-players a[data-open-p]').click(); await wait(20);
assert.ok(w.location.hash === hS(lg.section) && d.querySelector('#modal .wk-panel') && d.querySelector('#modal .wk-panel a[href*="/players/"]') && d.querySelector('#modal [data-del-person]'), 'a name opens a panel over the page, with the link to the full page');
assert.ok(d.querySelector('#modal [data-edit-person] [name=birth_year]'), 'person edit in a modal (birth month and year)');
assert.ok(d.querySelector('#modal [data-edit-person] input[name=nid]:not([type=hidden])'), 'the NBHPA no. can be entered and edited');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
d.querySelector('[data-act="list-add"]').click(); await wait(20);
assert.ok(d.querySelector('#modal #f-addlist'), 'add an existing person: modal');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
w.location.hash = hS('teams'); await wait(200);
assert.equal(rowsN(), await DB.prepare("SELECT COUNT(*) AS n FROM section_players WHERE section = 'teams' AND season_id = ?").bind(seasonId).first('n'), 'switch to the Équipes section list');
// teams: the chosen league only
const firstTeamsLg = season.leagues.filter((l) => l.section === 'teams')[0].slug;
w.location.hash = hL(season.leagues.find((l) => l.slug === firstTeamsLg), 'teams'); await wait(200);
assert.ok(!tabs().includes('draft') && tabs().includes('teams'), 'a league of Équipes: no draft tab');
assert.equal(d.querySelectorAll('.wk-teams tr[data-team]').length, await DB.prepare('SELECT COUNT(*) AS n FROM teams WHERE season_id = ? AND league = ?').bind(seasonId, firstTeamsLg).first('n'), 'one line per team of the league');
assert.ok([...d.querySelectorAll('.wk-payc')].every((p) => /\d/.test(p.textContent)), 'each team shows its payroll');
for (const id of [...d.querySelectorAll('[data-tm-x]')].map((b) => b.getAttribute('data-tm-x'))) d.querySelector('[data-tm-x="' + id + '"]').click();
{ const rows = [...d.querySelectorAll('.ta-roster')].map((c) => [...c.querySelectorAll('tbody tr')]);
  const ok = rows.every((rs) => { const k = rs.map((tr) => [tr.children[2].textContent === 'Gardien' ? 2 : tr.children[1].textContent === 'F' ? 1 : 0, parseFloat(tr.children[3].textContent) || 0]); return k.every((x, i) => !i || x[0] > k[i - 1][0] || (x[0] === k[i - 1][0] && x[1] <= k[i - 1][1])); });
  assert.ok(rows.length > 1 && ok && d.querySelector('.ta-roster .ta-sx'), 'a team opened in the table: the sex shown; men, women, goalies, salary high to low'); }
assert.ok([...d.querySelectorAll('.ta-roster a.lnk')].every((x) => x.getAttribute('href').indexOf(hS('teams') + '/players/') === 0), 'team card: a name opens the admin player page (in the section)');
{ // entity pages: a player (from a roster) and a team; the stats site is only a secondary link there
  const pa = d.querySelector('.ta-roster a.lnk'), pname = pa.textContent;
  w.location.hash = pa.getAttribute('href'); await wait(300);
  assert.ok(d.querySelector('h1').textContent === pname && d.querySelector('.ta-dl') && d.querySelector('.ta-back a[href="' + hS('teams') + '"]'), 'a player page: who, this season in the section, replacements, history');
  const tl0 = season.leagues.find((l) => l.slug === firstTeamsLg), tid = await DB.prepare('SELECT id FROM teams WHERE season_id = ? AND league = ? LIMIT 1').bind(seasonId, firstTeamsLg).first('id');
  w.location.hash = hL(tl0, 'teams') + '/' + tid; await wait(300);
  assert.ok(d.querySelector('.wk-tpage[data-team="' + tid + '"] .ta-roster [data-cell]') && d.querySelector('.wk-tpage [data-addroster="' + tid + '"]') && d.querySelector('.wk-tabs a[href="' + hL(tl0, 'teams') + '"][aria-current="page"]') && d.querySelectorAll('#wk-dteam .wk-pop a').length > 1, 'a team page: its card, schedule and replacements; Teams stays lit');
  assert.ok(!d.querySelector('#main a[href*="#team-"]:not(.ta-ext)'), 'no plain link to the stats site; only the "Statistiques publiques" link');
  { // add a player: our own list under the field, the same on a phone (owner, 2026-12-28: nothing came up on a phone)
    const F = () => d.querySelector('[data-addroster="' + tid + '"]'), I = () => F().querySelector('[data-pkf]'), L = () => [...F().querySelectorAll('.wk-pkl [data-pk]')], type = (v) => { I().value = v; I().dispatchEvent(new w.Event('input', { bubbles: true })); }, key = (k) => I().dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const go = async () => { F().dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(300); }, on = (pid) => DB.prepare('SELECT id, pos FROM rosters WHERE team_id = ? AND person_id = ? AND removed_at IS NULL').bind(tid, pid).first();
    assert.ok(!d.querySelector('#main datalist'), 'never the list of the browser');
    const p0 = await DB.prepare("SELECT r.id, r.pos, p.id AS pid, p.name FROM rosters r JOIN people p ON p.id = r.person_id WHERE r.team_id = ? AND r.removed_at IS NULL AND r.pos = 's' ORDER BY r.id DESC LIMIT 1").bind(tid).first();
    await DB.prepare('UPDATE people SET name = ? WHERE id = ?').bind('Zoé Thébèrge-Essai', p0.pid).run();
    d.querySelector('[data-roster-remove="' + p0.id + '"]').click(); await wait(400); assert.equal(await on(p0.pid), null);
    I().dispatchEvent(new w.FocusEvent('focusin', { bubbles: true })); assert.ok(L().length && I().getAttribute('aria-expanded') === 'true', 'the names show before anything is typed');
    type('theberge zo'); assert.deepEqual(L().map((n) => n.querySelector('b').textContent), ['Zoé Thébèrge-Essai'], 'no accents, any order');
    key('Escape'); assert.ok(!L().length && I().value === 'theberge zo');
    type('zzz'); assert.match(F().querySelector('.wk-pkl').textContent, /Aucun joueur/); await go(); assert.equal(I().value, 'zzz', 'nothing sent, the text stays');
    type(''); type('e'); const many = L().length; assert.ok(many > 1); await go(); assert.match(F().querySelector('.wk-pkl').textContent, /Touchez le nom/);
    type('zoe theberge'); L()[0].click(); assert.ok(/#\d+$/.test(I().value) && !L().length, 'tapped: in the field, the list closes'); await go(); assert.equal((await on(p0.pid)).pos, 's', 'on the team');
    d.querySelector('[data-roster-remove="' + (await on(p0.pid)).id + '"]').click(); await wait(400); type('zoe theberge'); await go(); assert.ok(await on(p0.pid), 'one name fits: "Ajouter" is enough');
    await DB.prepare('UPDATE people SET name = ? WHERE id = ?').bind(p0.name, p0.pid).run();
  }
  w.location.hash = hL(tl0, 'teams'); await wait(200);
}
assert.ok(!d.querySelector('#main [data-del-team]'), 'a team is deleted from the settings only');
{ // teams and players changed in place (owner, 2026-12-26)
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), at = (k) => d.querySelector('[data-cell="' + k + '"]');
  const put = async (k, v) => { at(k).click(); const f = d.querySelector('.wk-in'); f.value = v; if (f.tagName === 'SELECT') f.dispatchEvent(new w.Event('change', { bubbles: true })); else key(f, 'Enter'); await wait(350); };
  const undo = async () => { d.querySelector('#wk-toast button').click(); await wait(350); }, one = (sql, ...b) => DB.prepare(sql).bind(...b).first();
  const l0 = season.leagues.find((l) => l.slug === firstTeamsLg), [ta, tb] = (await DB.prepare('SELECT id FROM teams WHERE season_id = ? AND league = ? ORDER BY id').bind(seasonId, firstTeamsLg).all()).results.map((x) => x.id);
  const r = await one("SELECT id, person_id, pos FROM rosters WHERE team_id = ? AND removed_at IS NULL AND pos = 's' ORDER BY id LIMIT 1", ta), pid = r.person_id, now1 = () => one('SELECT id, team_id, pos FROM rosters WHERE season_id = ? AND league = ? AND person_id = ? AND removed_at IS NULL', seasonId, firstTeamsLg, pid);
  await put('c:' + ta, String(r.id));
  assert.equal((await one('SELECT hold FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?', seasonId, firstTeamsLg, pid)).hold, 'captain', 'the captain is chosen in the table');
  await put('k:' + ta, 'ZZZ'); assert.equal((await one('SELECT abb FROM teams WHERE id = ?', ta)).abb, 'ZZZ', 'the code of a team'); await undo(); assert.notEqual((await one('SELECT abb FROM teams WHERE id = ?', ta)).abb, 'ZZZ', 'and back');
  const was = await one('SELECT * FROM section_players WHERE season_id = ? AND section = ? AND person_id = ?', seasonId, 'teams', pid), who = await one('SELECT * FROM people WHERE id = ?', pid);
  w.location.hash = hL(l0, 'players'); await wait(350);
  const inL = (await one('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?', seasonId, firstTeamsLg)).n;
  assert.equal(d.querySelectorAll('.wk-people tbody tr').length, inL, 'the players of the league, one line each');
  await put('s:s:' + pid, '7,5'); const sp = await one('SELECT * FROM section_players WHERE id = ?', was.id); assert.deepEqual([sp.salary_s, sp.salary_g], [7.5, was.salary_g], 'a salary, the other one does not move'); await undo();
  await put('b:' + pid, '05/1985'); let pp = await one('SELECT * FROM people WHERE id = ?', pid); assert.deepEqual([pp.birth_year, pp.birth_month, pp.name, pp.nid, pp.sex, pp.site_id], [1985, 5, who.name, who.nid, who.sex, who.site_id], 'a birth date; nothing else moves');
  await put('b:' + pid, 'mai 85'); pp = await one('SELECT * FROM people WHERE id = ?', pid); assert.ok(d.querySelector('#wk-toast.wk-bad') && pp.birth_year === 1985, 'not a date: refused, nothing changes');
  const own = JSON.stringify(await one('SELECT * FROM inscriptions WHERE season_id = ? AND league = ? AND person_id = ?', seasonId, firstTeamsLg, pid));
  await put('t:' + pid, String(tb)); let n = await now1(); assert.equal(n.team_id, tb, 'another team in one step');
  assert.ok((await one('SELECT removed_at FROM rosters WHERE id = ?', r.id)).removed_at && (await one('SELECT hold FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?', seasonId, firstTeamsLg, pid)).hold === null, 'the old line stays as history; the captain mark does not follow');
  assert.equal(JSON.stringify(await one('SELECT * FROM inscriptions WHERE season_id = ? AND league = ? AND person_id = ?', seasonId, firstTeamsLg, pid)), own, 'what they owe does not move');
  await undo(); n = await now1(); assert.deepEqual([n.team_id, (await one('SELECT hold FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?', seasonId, firstTeamsLg, pid)).hold], [ta, 'captain'], 'Annuler: the old team, captain again');
  await put('o:' + n.id, 'g'); assert.equal((await now1()).pos, 'g', 'the position'); await undo(); assert.equal((await now1()).pos, 's');
  assert.equal((await call('/api/admin/rosters/' + n.id + '/move', { method: 'POST', cookie: jar.c, body: { team_id: teamA } })).status, 400, 'never to a team of another league');
  // "+ Joueur": a new person goes on the section list and on the team in one step
  d.querySelector('[data-lg-addp]').click(); await wait(30); const f = d.querySelector('#modal [data-lg-newp]'); f.elements.name.value = 'Personne Inventée'; f.elements.sex.value = 'f';
  f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(100); assert.ok(d.querySelector('#modal .ta-msg.ta-err'), 'a league of teams: a team is needed');
  const f2 = d.querySelector('#modal [data-lg-newp]'); f2.elements.name.value = 'Personne Inventée'; f2.elements.sex.value = 'f'; f2.elements.team.value = String(tb);
  f2.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(500);
  const np = await one("SELECT p.id, r.team_id FROM people p JOIN rosters r ON r.person_id = p.id WHERE p.name = 'Personne Inventée' AND r.removed_at IS NULL"); assert.equal(np && np.team_id, tb, 'a new person on a team in one step');
  assert.equal((await call('/api/admin/people/' + np.id + '/delete', { method: 'POST', cookie: jar.c, body: {} })).status, 200);
  await DB.prepare('UPDATE people SET birth_year = ?, birth_month = ? WHERE id = ?').bind(who.birth_year, who.birth_month, pid).run();
  await DB.prepare('UPDATE league_players SET hold = NULL WHERE season_id = ? AND league = ? AND person_id = ?').bind(seasonId, firstTeamsLg, pid).run();
}
{ // Ligues: the whole season in one table, edited in place (owner, 2026-12-26)
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), cellOf = (k) => d.querySelector('[data-cell="' + k + '"]');
  const ruleOf = (l) => DB.prepare('SELECT * FROM season_leagues WHERE season_id = ? AND league = ?').bind(seasonId, l).first();
  w.location.hash = '#/ligues'; await wait(300);
  assert.deepEqual([d.querySelectorAll('#wk-leagues [data-league-on]').length, d.querySelectorAll('#wk-leagues .wk-gr').length], [season.leagues.length, season.sections.length], 'Ligues: one line per league, by section, with its switch');
  const was = await ruleOf('retro');
  cellOf('r:retro:min_age_g').click(); let f = d.querySelector('.wk-in'); f.value = '33'; key(f, 'Tab');
  assert.ok(d.querySelector('.wk-in') && d.querySelector('.wk-in').parentNode.querySelector('[data-cell]').getAttribute('data-cell') !== 'r:retro:min_age_g', 'Tab: saved, the next cell opens');
  await wait(300); assert.ok(d.querySelector('.wk-in'), 'the refresh of the page never takes away the cell being edited');
  key(d.querySelector('.wk-in'), 'Escape'); await wait(50);
  const now1 = await ruleOf('retro'); assert.deepEqual([now1.min_age_g, now1.salary_cap, now1.min_age_m, now1.notes], [33, was.salary_cap, was.min_age_m, was.notes], 'one cell saved: the other rules do not move');
  assert.equal(cellOf('r:retro:min_age_g').textContent, '33');
  d.querySelector('#wk-toast button').click(); await wait(300); assert.equal((await ruleOf('retro')).min_age_g, was.min_age_g, 'Annuler: the value of before');
  cellOf('r:retro:min_age_g').click(); f = d.querySelector('.wk-in'); f.value = 'abc'; key(f, 'Enter'); await wait(300);
  assert.ok(d.querySelector('#wk-toast.wk-bad') && (await ruleOf('retro')).min_age_g === was.min_age_g && cellOf('r:retro:min_age_g').textContent !== 'abc', 'a wrong value: said, and nothing changes');
  d.querySelector('#wk-leagues [data-lg-set="retro"]').click(); await wait(300);
  assert.ok(d.querySelector('#modal [data-league-setup="retro"] [data-champ="retro"]') && w.location.hash === '#/ligues', 'the settings of a league: a window over the page');
  key(d.body, 'Escape'); await wait(50); assert.ok(!d.querySelector('#modal .ta-modal'), 'Escape closes it');
  // the search of the global bar
  const sq = d.getElementById('wk-q'); sq.focus(); sq.value = 'normandin'; sq.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(250);
  const hit = d.querySelector('#wk-hits a'); assert.ok(hit && /normandin/i.test(hit.textContent) && /\/players\/\d+$/.test(hit.getAttribute('href')), 'the search finds a player and opens their page');
  key(sq, 'Escape'); assert.ok(d.getElementById('wk-hits').hidden);
  // the players of one league, and those with no team
  w.location.hash = hL(lg, 'players'); await wait(300);
  const upN = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(seasonId, lg.slug).first('n'); const lgRows = () => d.querySelectorAll('.wk-people tbody tr').length; assert.equal(lgRows(), upN, 'the Joueurs tab of a league: its players only');
  w.location.hash = hL(lg, 'players') + '/free'; await wait(300);
  assert.equal(lgRows(), await DB.prepare("SELECT COUNT(*) AS n FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND NOT EXISTS (SELECT 1 FROM rosters r WHERE r.season_id = u.season_id AND r.league = u.league AND r.person_id = u.person_id AND r.removed_at IS NULL)").bind(seasonId, lg.slug).first('n'), 'and those with no team');
}
w.location.hash = '#/gestion'; await wait(200);
assert.ok(!d.querySelector('[data-rules]') && d.querySelector('#ta-features') && d.querySelector('#wk-log tbody tr'), 'Gestion: the admins, the parts of the tools, the last actions; no league settings');
assert.ok(d.querySelector('#ta-admins [data-act="admin-new"]') && /Super admin/.test(d.getElementById('ta-admins').textContent), 'a super admin sees the admins (and who is super)');
w.location.hash = hL(lg, 'setup'); await wait(200);
assert.ok(d.querySelectorAll('[data-league-setup]').length === 1 && d.querySelectorAll('[data-rules]').length === 1, 'a league\'s settings: its own setup and rules only');
const setupRetro = d.querySelector('[data-league-setup="retro"]');
assert.equal(setupRetro.querySelectorAll('[data-edit-team-btn]').length, retro.teams.length, 'the Retro card lists its teams (with edit)');
assert.ok(!setupRetro.querySelector('[data-import-league]'), 'no import button when every team is already there');
setupRetro.querySelector('[data-team-new]').click(); await wait(20);
assert.ok(d.querySelector('#modal [data-newteam="retro"]'), 'new team: modal for that league');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
assert.ok(d.querySelector('#modal [data-league-setup="retro"]'), 'closing a form opened from the settings goes back to them');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
w.location.hash = '#/saisons'; await wait(250);
assert.equal(d.querySelectorAll('#wk-seasons tbody [data-cell^="c:' + seasonId + ':"]').length, season.leagues.length, 'Saisons: a champion for each league');
d.querySelector('[data-act="season-new"]').click(); await wait(20);
assert.ok(d.querySelector('#modal #f-season'), 'new season: modal');
assert.deepEqual([d.querySelector('#modal #f-season [name=status]'), !!d.querySelector('#modal #f-season [name=seq]')], [null, true], 'new season: a name and an order number; upcoming, as a season is live');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
d.querySelector('[data-edit-season]').click(); await wait(20);
assert.ok(d.querySelector('#modal [data-edit-season-f] [name=status]'), 'a season can be edited (name, NBHPA no., status)');
d.querySelector('#modal [data-act="close-modal"]').click(); await wait(20);
w.location.hash = '#rules'; await wait(120);
assert.ok(d.querySelector('[data-league-setup="retro"]'), 'an old #rules link opens the settings of the remembered league');
const rf = d.querySelector('[data-rules="retro"]');
assert.equal(rf.elements.salary_cap.value, String(payrollA), 'rules tab shows the saved row');
rf.elements.salary_cap.value = '30'; rf.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(80);
assert.equal(await DB.prepare("SELECT salary_cap FROM season_leagues WHERE league = 'retro' AND season_id = ?").bind(seasonId).first('salary_cap'), 30, 'rules saved from the page');
w.location.hash = '#audit'; await wait(80);
assert.ok(/access\.grant/.test(d.getElementById('main').textContent), 'log tab lists the grant');
d.querySelector('[data-act="logout"]').click(); await wait(80);
assert.ok(d.querySelector('#f-email'), 'signed out');
assert.deepEqual(errors, [], 'page errors:\n' + errors.join('\n'));

// ---- the captain page in a browser (jsdom): sign-in lands on the team; the switcher only with several teams ----
await DB.prepare('DELETE FROM login_codes').run();
r = await call('/api/admin/login/start', { method: 'POST', body: { email: 'boss@example.test' } });
const cookie3b = (await call('/api/admin/login/verify', { method: 'POST', body: { email: 'boss@example.test', code: r.data.devCode } })).cookie.split(';')[0];
const payNow = (await call('/api/admin/replacements/builder?team=' + teamA, { cookie: cookie3b })).data.roster.reduce((x, p) => x + (p.salary || 0), 0);
await call('/api/admin/rules', { method: 'POST', cookie: cookie3b, body: { season_id: seasonId, league: 'retro', salary_cap: payNow, min_age_m: 40, min_age_f: 35, min_age_g: 30 } });   // the team is at the cap
const cjar = {};   // one browser: the session cookie stays across page loads
const openCaptainPage = async (hash = '') => {
  const chtml = await readFile(path.join(root, 'dist-tools/captain/index.html'), 'utf8');
  const cscripts = { '/assets/look.js': scripts['/assets/look.js'], '/shared/scroll.js': scripts['/shared/scroll.js'], '/shared/guard.js': await readFile(path.join(root, 'dist-tools/shared/guard.js'), 'utf8'), '/assets/ranks.js': await readFile(path.join(root, 'dist-tools/assets/ranks.js'), 'utf8'), '/shared/builder.js': await readFile(path.join(root, 'dist-tools/shared/builder.js'), 'utf8'), '/shared/lineup.js': await readFile(path.join(root, 'dist-tools/shared/lineup.js'), 'utf8'), '/captain/captain.js': await readFile(path.join(root, 'dist-tools/captain/captain.js'), 'utf8') };
  const cdom = new JSDOM(chtml.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => '<script>' + cscripts[src] + '</script>'), {
    runScripts: 'dangerously', url: ORIGIN + '/captain/' + hash, virtualConsole: vc,
    beforeParse(cw) {
      cw.Date = fixClock(cw.Date);
      cw.confirm = () => true;
      let sy = 0; Object.defineProperty(cw, 'scrollY', { get: () => sy, configurable: true }); cw.scrollTo = (x, y) => { sy = y || 0; };
      cw.fetch = async (u, init = {}) => {
        const headers = { ...(init.headers || {}), Origin: ORIGIN, 'CF-Connecting-IP': '198.51.100.10' };
        if (cjar.c) headers.Cookie = cjar.c;
        const res = await busy(worker.fetch(new Request(new URL(u, ORIGIN), { method: init.method || 'GET', headers, body: init.body }), env));
        const sc = res.headers.get('Set-Cookie'); if (sc) cjar.c = /Max-Age=0/.test(sc) ? '' : sc.split(';')[0];
        const text = await res.text();
        return { ok: res.ok, status: res.status, json: async () => JSON.parse(text) };
      };
    }
  });
  await wait(100);
  return cdom.window;
};
let cw = await openCaptainPage(), cd = cw.document;
const csubmit = async (sel) => { cd.querySelector(sel).dispatchEvent(new cw.Event('submit', { bubbles: true, cancelable: true })); await wait(100); };
assert.ok(cd.querySelector('#f-email'), 'captain page starts at the sign-in');
cd.querySelector('#f-email [name=email]').value = 'cap-retro@example.test'; await csubmit('#f-email');
// the sign-in link of the email (owner, 2026-11-20): it opens the form filled in; one click signs in
const linkCode = cd.querySelector('.ta-dev').textContent.match(/\d{6}/)[0];
cw.close(); cw = await openCaptainPage('#connexion=' + linkCode + '-' + encodeURIComponent('cap-retro@example.test')); cd = cw.document;
assert.equal(cd.querySelector('#f-code [name=code]').value, linkCode, 'the link fills in the code');
assert.ok(/cap-retro@example\.test/.test(cd.querySelector('.lede').textContent) && /Se connecter/.test(cd.querySelector('.lede').textContent), 'it says who signs in, and what to click');
assert.equal(cw.location.hash, '', 'the code leaves the address bar at once');
await csubmit('#f-code');
await wait(100);
assert.ok(cd.querySelector('.cp-team') && cd.querySelector('.cp-team').textContent.includes(retro.teams.find((x) => x.abb === mainAbb).name), 'signed in: straight on their team');
assert.ok(!cd.querySelector('.cp-switch'), 'one team: no team switcher, no sections, no setup');
assert.ok(cd.querySelector('.cp-ask a.ta-btn[href^="#match/"]') && !cd.querySelector('.cp-ask [data-act="ask"]'), 'one main action: the next game\'s lineup (declaring is from there, or a game\'s "Remplacement…")');
assert.ok(!cd.querySelector('.cp-pays') && cd.querySelector('.cp-roster .cp-rh [data-paysum]') && cd.querySelector('.cp-roster td [data-payi]'), 'captain: payments in the roster as icons (owner, 2026-11-22): a "$" on who still owes, a "$ n" chip by the title; no separate panel');
assert.ok(cd.querySelector('.cp-roster .cp-owesum').hidden, 'the total line is closed at first (takes no room)');
{ const ic = cd.querySelector('.cp-roster td [data-payi]'); ic.click(); const det = ic.closest('tr').nextElementSibling;
  assert.ok(det && det.classList.contains('cp-paydet') && det.textContent.includes('$'), 'a tap on the icon opens the details under the row');
  ic.click(); assert.ok(!cd.querySelector('.cp-paydet'), 'a second tap closes them');
  cd.querySelector('[data-paysum]').click(); assert.ok(!cd.querySelector('.cp-roster .cp-owesum').hidden, 'the chip opens the total line'); cd.querySelector('[data-paysum]').click(); }
assert.equal(cd.querySelectorAll('.cp-roster [data-payi]').length, (await DB.prepare("SELECT COUNT(*) AS n FROM rosters r JOIN inscriptions i ON i.person_id = r.person_id AND i.league = r.league AND i.season_id = r.season_id WHERE r.team_id = ? AND r.removed_at IS NULL AND i.amount > (SELECT COALESCE(SUM(y.amount), 0) FROM payments y WHERE y.inscription_id = i.id)").bind(teamA).first('n')), 'an icon only for who still owes (nothing once paid)');
{ // payments switched off: the captain's page gets no payment data at all
  const roster = async () => (await (await cw.fetch('/api/captain/teams')).json()).teams[0].roster;
  assert.ok((await roster()).some((x) => x.pay), 'on: the amounts are there');
  DB.raw.exec("UPDATE features SET enabled = 0 WHERE key = 'pay'"); assert.ok((await roster()).length && (await roster()).every((x) => x.pay === null), 'off: nothing is sent');
  DB.raw.exec("UPDATE features SET enabled = 1 WHERE key = 'pay'");
}
assert.equal(cd.querySelectorAll('.bd-req').length, (await DB.prepare('SELECT COUNT(*) AS n FROM replacements WHERE team_id = ? AND captain_hidden_at IS NULL').bind(teamA).first('n')), 'their team’s requests (not the hidden ones)');
assert.equal(cd.querySelectorAll('.cp-game .bd-req').length, cd.querySelectorAll('.bd-req').length, 'every request is under its game (the timeline)');
assert.ok(!cd.querySelector('.cp-game .bd-req b.bd-game'), 'under a game, the card does not repeat the game');
assert.ok(cd.querySelector('.cp-roster .ta-roster tr'), 'the roster with salaries');
assert.ok([...cd.querySelectorAll('.cp-roster a.lnk')].some((x) => x.href.includes('/draft/retro/#player-L')), 'a roster name opens the player page in the league (not the section)');
const ordered = (rows, sx, pos, sal) => { const k = rows.map((tr) => [tr.children[pos].textContent === 'Gardien' ? 2 : tr.children[sx].textContent === 'F' ? 1 : 0, parseFloat(tr.children[sal].textContent) || 0]);
  return k.every((x, i) => !i || x[0] > k[i - 1][0] || (x[0] === k[i - 1][0] && x[1] <= k[i - 1][1])); };
const capRows = [...cd.querySelectorAll('.cp-roster .ta-roster tr')];
assert.ok(capRows.every((tr) => /^(H|F|—)$/.test(tr.children[1].textContent)) && ordered(capRows, 1, 2, 3), 'captain roster: the sex shown; men, women, goalies, salary high to low');
const totalGamesA = retro.games.filter((g) => !g.cancelled && (g.away === nbA || g.home === nbA)).length;
const todayT = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
assert.equal(cd.querySelectorAll('.cp-tl > .cp-games > .cp-game').length, retro.games.filter((g) => !g.cancelled && (g.away === nbA || g.home === nbA) && g.date >= todayT).length, 'one line per upcoming game; past games only with requests, folded');
assert.ok(cd.querySelectorAll('.cp-nextg').length <= 1, 'the next game marked');
assert.equal(cd.querySelectorAll('.cp-kpis .cp-kpi').length, 2, 'two key numbers: the next game and the payroll');
assert.equal(cd.querySelectorAll('.cp-tl > .cp-games > .cp-game a.cp-lu-g[href^="#match/"]').length, cd.querySelectorAll('.cp-tl > .cp-games > .cp-game').length, 'each game: its lineup');
assert.ok(!cd.querySelector('.cp-tl [data-ask-game]'), 'one button per game, its lineup (owner, 2026-11-20): declaring is from the lineup page');
assert.ok(![...cd.querySelectorAll('.cp-game > details')].some((x) => x.open), 'every game starts folded (one line per replacement); opened on demand');
assert.ok([...cd.querySelectorAll('.cp-game > details')].every((x) => x.querySelector('summary .cp-slim li')), 'folded, a game still shows each replacement on one line (absent → replacement)');
{ // the lineup of a game (#match/<game>; owner, 2026-11-20): the roster present or absent, numbers, replacements; saved at each change
  const mHref = cd.querySelector('.cp-tl a.cp-lu-g').getAttribute('href'), gRef = Number(mHref.split('/')[1]);
  cw.location.hash = mHref; await wait(400);
  assert.ok(cd.querySelector('#main [data-ask-game="' + gRef + '"]'), 'the lineup page: the guided builder for this game, one tap away');
  assert.ok(!cd.querySelector('#cp-lineup a'), 'the lineup page: no link out of the flow (names are plain text; owner, 2026-11-20)');
  const lq = (sel) => cd.querySelector('#cp-lineup ' + sel), rosterNow = await DB.prepare('SELECT COUNT(*) AS n FROM rosters WHERE team_id = ? AND removed_at IS NULL').bind(teamA).first('n');
  assert.equal(cd.querySelectorAll('#cp-lineup .lu-p').length, rosterNow, 'the lineup: every player of the roster');
  assert.ok(lq('.lu-state') && lq('.lu-no'), 'its state on top, a number per player');
  const pid = Number(lq('.lu-p [data-lu-out]').getAttribute('data-lu-out'));
  const lineRow = () => DB.prepare('SELECT l.sub_id, l.sub_jersey FROM replacements r JOIN replacement_lines l ON l.replacement_id = r.id WHERE r.team_id = ? AND r.game_ref = ? AND r.status IN (\'pending\', \'approved\') AND l.absent_id = ?').bind(teamA, gRef, pid).first();
  lq('[data-lu-out="' + pid + '"]').click(); await wait(300);
  assert.ok(lq('.lu-sheet [data-lu-q]') && cd.documentElement.classList.contains('lu-sheet-open'), 'absent: the picker opens at once, over the page (owner, 2026-11-20)');
  assert.equal(cd.activeElement && cd.activeElement.getAttribute('data-lu-q'), '', 'the search has the focus: the captain types the name');
  assert.ok(!lq('.lu-sheet .bd-cand') && lq('.lu-sheet .lu-who small').textContent.length > 3, 'no list before a search; who is replaced (sex, position, salary)');
  assert.ok(lq('.lu-sheet [data-lu-nobody]'), 'nobody (play short) is offered right there');
  assert.ok((await lineRow()) && (await lineRow()).sub_id === null, 'saved at once: absent, nobody yet (no submit)');
  lq('.lu-sheet [data-lu-nobody]').click(); await wait(300);
  assert.ok(!lq('.lu-sheet') && lq('.lu-p.lu-out [data-lu-pick="' + pid + '"]'), 'nobody: the picker closes, a replacement can still be added');
  lq('[data-lu-pick="' + pid + '"]').click(); await wait(60);
  lq('[data-lu-f="ok"]').click(); await wait(30);
  assert.ok(lq('[data-lu-f="ok"][aria-pressed="true"]'), 'a filter narrows the list');
  lq('[data-lu-f="ok"]').click(); await wait(30);
  const qi = lq('[data-lu-q]'); qi.value = 'a'; qi.dispatchEvent(new cw.Event('input', { bubbles: true })); await wait(30);
  assert.ok(lq('.lu-sheet .bd-cand'), 'a search: the matching candidates');
  const firstOk = lq('.lu-sheet .bd-cand.bd-ok') || lq('.lu-sheet .bd-cand');
  const pickedId = Number(firstOk.getAttribute('data-lu-sub'));
  firstOk.click(); await wait(350);
  assert.ok(lq('.lu-p.lu-has [data-lu-subno="' + pid + '"]') && !lq('.lu-sheet') && !lq('.lu-p.lu-has + .lu-sub'), 'the replacement is in, on one line (no line under), the picker closed');
  assert.equal((await lineRow()).sub_id, pickedId, 'saved');
  const sn = lq('[data-lu-subno="' + pid + '"]'); sn.value = '88'; sn.dispatchEvent(new cw.Event('change', { bubbles: true })); await wait(300);
  assert.equal((await lineRow()).sub_jersey, '88', 'the number the replacement wears tonight');
  assert.ok(lq('.lu-state.bd-ok, .lu-state.bd-warn, .lu-state.bd-fail'), 'the state says valid or what waits for an admin');
  lq('[data-lu-out="' + pid + '"]').click(); await wait(300);
  assert.ok(!(await lineRow()), 'present again: the line goes');
  // a regular's season number
  lq('[data-lu-noedit="' + pid + '"]').click(); await wait(30);
  const ni = lq('[data-lu-noin="' + pid + '"]'); ni.value = '12'; lq('[data-lu-nosave="' + pid + '"]').click(); await wait(300);
  assert.equal(await DB.prepare('SELECT jersey FROM rosters WHERE team_id = ? AND person_id = ? AND removed_at IS NULL').bind(teamA, pid).first('jersey'), '12', 'the season number, set from the lineup');
  assert.equal(lq('[data-lu-noedit="' + pid + '"]').textContent, '12');
  cw.location.hash = '#equipe'; await wait(250);
}
const nReq = cd.querySelectorAll('.bd-req').length, hideBtn = cd.querySelector('[data-hide]');
assert.ok(hideBtn, 'a refused request can be hidden');
hideBtn.click(); await wait(250);
assert.equal(cd.querySelectorAll('.bd-req').length, nReq - 1, 'Masquer: the refused request leaves the page');

cw.location.hash = '#remplacement'; await wait(250);
const cq = (sel) => cd.querySelector('#cp-builder ' + sel);
assert.equal(cw.location.hash, '#remplacement', 'the builder is a page of its own');
assert.ok(cq('.bd-steps') && !cq('[data-b-team]'), 'captain builder: their team, no team choice');
await pickGame(cd, '#cp-builder', cw.Event, gameA.ref);
for (const on of [...cd.querySelectorAll('#cp-builder [data-b-absent].bd-on')]) { on.click(); await wait(60); }   // loaded from the game's lineup: start from the regular lineup
cq('[data-b-absent="' + absentA + '"]').click(); await wait(80);
cq('.bd-nav [data-b-step="3"]').click(); await wait(60);
cq('[data-b-none="' + absentA + '"]').click(); await wait(60);
assert.ok(cq('.bd-nobody') && !cq('[data-b-jersey]') && !cq('.bd-nav [data-b-step="4"]').disabled, 'step 3: "Personne : on joue à court" completes the line (no number)');
cq('[data-b-unpick="' + absentA + '"]').click(); await wait(60);
const csq = cq('[data-b-q="' + absentA + '"]'); csq.value = (await DB.prepare('SELECT name FROM people WHERE id = ?').bind(sub2).first('name'));
csq.dispatchEvent(new cw.Event('input', { bubbles: true })); await wait(40);
const c2card = cq('[data-b-pick="' + absentA + ':' + sub2 + '"]');
assert.ok(c2card && c2card.classList.contains('bd-fail') && /plafond/.test(c2card.textContent), 'the search finds anyone of the same sex, with the reason they do not fit');
c2card.click(); await wait(200);
{ const ji = cq('[data-b-jersey="' + absentA + '"]'); assert.ok(ji, 'a replacement chosen: the number tonight, right there'); ji.value = '77'; ji.dispatchEvent(new cw.Event('change', { bubbles: true })); await wait(30); }
cq('.bd-nav [data-b-step="4"]').click(); await wait(150);
assert.ok(cq('.bd-verdict .bd-res.bd-fail') && cq('.bd-issues .bd-fail') && !cq('[data-b-approve]'), 'step 4: the failing check in words; no approve box for a captain');
cq('[data-b-form]').dispatchEvent(new cw.Event('submit', { bubbles: true, cancelable: true })); await wait(150);
assert.ok(cq('.ta-msg.ta-err'), 'failing without a note: refused, the builder stays');
const cnote = cq('[data-b-note]'); cnote.value = 'Seule disponible ce soir'; cnote.dispatchEvent(new cw.Event('input', { bubbles: true }));
cq('[data-b-form]').dispatchEvent(new cw.Event('submit', { bubbles: true, cancelable: true })); await wait(300);
assert.ok(cw.location.hash === '#equipe' && cd.querySelector('#main .ta-msg.ta-ok') && cd.querySelector('.cp-team'), 'sent: back on the team page, confirmation shown');
assert.deepEqual((await DB.prepare("SELECT l.absent_id FROM replacements r JOIN replacement_lines l ON l.replacement_id = r.id WHERE r.team_id = ? AND r.game_ref = ? AND r.status IN ('pending', 'approved')").bind(teamA, gameA.ref).all()).results.map((x) => x.absent_id), [absentA], 'the builder holds the whole lineup: an absent player unmarked there is in again');
assert.equal(await DB.prepare("SELECT l.sub_jersey FROM replacements r JOIN replacement_lines l ON l.replacement_id = r.id WHERE r.team_id = ? AND r.game_ref = ? AND l.absent_id = ? AND r.status IN ('pending', 'approved')").bind(teamA, gameA.ref, absentA).first('sub_jersey'), '77', 'the number tonight, saved with the line');
assert.ok(/\/admin\/#\/r\/\d+$/.test(cd.getElementById('cp-share-url').value) && cd.querySelector('[data-share-copy]'), 'sent: the link for the admins, to share or copy');
assert.ok([...cd.querySelectorAll('.cp-link .cp-link-url')].some((i) => i.value.indexOf('/admin/#/r/') > 0) && cd.querySelector('.cp-link [data-share-copy]'), 'each pending request: its link shown, with copy');
assert.ok(cd.querySelectorAll('#tabbar a').length === 2 && cd.querySelector('.nav a[href="#joueurs"]'), 'captain nav: Mon équipe, Joueurs');
{ // #joueurs: the section players, to find a replacement (rank, salary, teams, status), with filters
  cw.location.hash = '#joueurs'; await wait(300);
  const prow = () => cd.querySelectorAll('.cp-players tbody tr').length, all = prow();
  assert.ok(all > 0 && cd.querySelector('[data-cpsex]') && cd.querySelector('[data-cpsort="rank"]'), 'captain: the section players, with filters and sorting');
  cd.querySelector('[data-cpsex="f"]').click(); await wait(30);
  assert.ok(prow() > 0 && prow() < all && [...cd.querySelectorAll('.cp-players tbody tr')].every((tr) => tr.querySelector('.cp-sx').textContent === 'F'), 'filter: women');
  cd.querySelector('[data-cpsex=""]').click(); await wait(30);
  cd.querySelector('[data-cpst="team"]').click(); await wait(30);
  const onTeams = prow();
  cd.querySelector('[data-cpst="free"]').click(); await wait(30);
  assert.equal(onTeams + prow(), all, 'on a team, or not');
  cd.querySelector('[data-cpst=""]').click(); await wait(30);
  cw.location.hash = '#equipe'; await wait(250);
}
assert.ok(!cd.querySelector('.bd-req .bd-req-h .tcell'), 'compact cards on the team page (no team repeated)');
assert.equal(await DB.prepare("SELECT COUNT(*) AS n FROM replacements WHERE COALESCE(updated_kind, created_kind) = 'captain' AND status = 'pending' AND note = 'Seule disponible ce soir'").first('n'), 1, 'the request is in the queue (last changed by the captain)');
// a second team: now the switcher shows
await call('/api/admin/access', { method: 'POST', cookie: cookie3b, body: { captain_id: capRetro, team_ref: oppTeam } });
cw.close();
cw = await openCaptainPage(); cd = cw.document; await wait(100);
assert.equal(cd.querySelectorAll('.cp-switch [data-team]').length, 2, 'two teams: a switcher');
cd.querySelector('.cp-switch [data-team="' + oppTeam + '"]').click(); await wait(30);
assert.ok(cd.querySelector('.cp-team').textContent.includes(retro.teams.find((x) => x.id === oppNb).name), 'switch to the other team');
cd.querySelector('[data-act="logout"]').click(); await wait(80);
assert.ok(cd.querySelector('#f-email'), 'captain signed out');
cw.close();
assert.deepEqual(errors, [], 'captain page errors:\n' + errors.join('\n'));

console.log = quiet;
console.log('Tools test passed: sign-in security, sessions, seasons, captains, access per season, replacements (checks, captain and admin), audit, admin and captain pages.');
process.exit(0);
