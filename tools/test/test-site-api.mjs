// What the public stats site reads from the tools (src/site-api.js; owner, 2026-12-29): the lineups of a season, the career of a player,
// and above all what must never be in there. Invented people only, except the ids and numbers of the public registry. Run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DB = await makeD1(path.join(root, 'tools/migrations'));
const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', EMAIL_MODE: 'console', ADMIN_URL: 'https://admin.example.test/', CAPTAIN_URL: 'https://cap.example.test/', DRAFT_URL: 'https://draft.example.test/' };
const get = async (p, o) => { const r = await worker.fetch(new Request('https://draft.example.test/api/public' + p, o), env), text = await r.text(); return { status: r.status, text, data: JSON.parse(text), h: r.headers }; };
const run = (q, ...v) => DB.prepare(q).bind(...v).run();
const [one, two] = JSON.parse(readFileSync(path.join(root, 'registry/people.json'), 'utf8')).people;

await run("INSERT INTO seasons (id, key, name, status, nbhpa_season_id, seq, created_at) VALUES (1, 'a', 'Automne 2026', 'active', 4307, 202603, 1), (2, 'b', 'Hiver 2027', 'upcoming', 4443, 202701, 1)");
await run(`INSERT INTO people (id, site_id, nid, name, sex, birth_year, birth_month, created_at) VALUES (901, ?, '99887701', 'Zoé Premier', 'f', 1987, 11, 1), (902, NULL, ?, 'Bob Second', 'm', 1955, 12, 1), (903, NULL, '99887703', 'Ada Inconnue', 'f', 1966, 10, 1), (904, NULL, NULL, 'Parti Ailleurs', 'm', 1977, 9, 1)`, one.id, two.nid);
await run(`INSERT INTO teams (id, season_id, league, name, abb, nbhpa_team_id, logo, created_at) VALUES (801, 1, 'retro', 'Les Uns', 'UNS', '555001', 'img/aaaaaaaaaaaaaaaaaaaaaaaa', 1), (802, 1, 'retro', 'Les Autres', 'AUT', '555002', 'team_pics_small/x.jpg', 1),
  (803, 1, 'retro', 'Sans Numéro', 'SAN', NULL, NULL, 1), (804, 1, 'vintage', 'Ligue Fermée', 'FER', '555004', NULL, 1), (805, 2, 'retro', 'Secret Hiver', 'SEC', '555005', NULL, 1)`);
await run("INSERT INTO season_leagues (season_id, league, enabled, salary_cap, updated_at) VALUES (1, 'vintage', 0, 4242, 1)");
await run(`INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at, removed_at) VALUES (1, 'retro', 801, 901, 's', 1, NULL), (1, 'retro', 801, 902, 's', 1, NULL), (1, 'retro', 801, 903, 'g', 1, NULL), (1, 'retro', 801, 904, 's', 1, 2), (2, 'retro', 805, 901, 's', 1, NULL), (1, 'vintage', 804, 901, 's', 1, NULL)`);
await run("INSERT INTO section_players (season_id, section, person_id, salary_s, created_at) VALUES (1, 'draft', 901, 7654.5, 1)");
await run("INSERT INTO league_players (season_id, league, person_id, pos, hold, created_at, updated_at) VALUES (1, 'retro', 902, 's', 'captain', 1, 1), (1, 'retro', 901, 's', 'protected', 1, 1)");

// ---------- the lineups: exactly this and nothing more ----------
let r = await get('/site?season=4307');
assert.equal(r.status, 200); assert.equal(r.h.get('access-control-allow-origin'), '*'); assert.match(r.h.get('cache-control'), /max-age=60/);
assert.deepEqual(r.data, { season: { no: 4307, name: 'Automne 2026' }, leagues: { retro: [
  { id: '555002', name: 'Les Autres', logo: null, players: [] },
  { id: '555001', name: 'Les Uns', logo: 'img/aaaaaaaaaaaaaaaaaaaaaaaa', players: [{ id: null, name: 'Ada Inconnue', pos: 'g' }, { id: two.id, name: 'Bob Second', pos: 's', c: 1 }, { id: one.id, name: 'Zoé Premier', pos: 's' }] }] } },
  'in the order of the alphabet; a person with only a number gets our id; not the league that is off, the team with no number, the player who left');
for (const secret of [/7654/, /4242/, /salary|birth|sex|nid|email|hold|protected|person/i, /1987|1955|1966/, /998877/, new RegExp('"' + two.nid + '"'), /\b90[1-4]\b/, /\b80[1-5]\b/, /Secret|Hiver|Fermée|Ailleurs/]) assert.doesNotMatch(r.text, secret);

// ---------- an id given after our last deploy: on the person, with the NBHPA number; the career follows ----------
{ const mine = async () => (await get('/site?season=4307')).data.leagues.retro[1].players[0].id;
  await run("UPDATE people SET site_id = 'L8001' WHERE id = 903"); assert.equal(await mine(), 'L8001'); r = await get('/career?id=L8001&season=4307'); assert.deepEqual(r.data, { id: 'L8001', rows: [] }); assert.doesNotMatch(r.text, /99887703/);
  await run("UPDATE people SET nid = NULL WHERE id = 903"); assert.equal(await mine(), null, 'an id the site does not know, with no number: no link'); await run("UPDATE people SET nid = '99887703', site_id = NULL WHERE id = 903"); }

// ---------- which season ----------
for (const [p, st] of [['/site?season=4443', 404], ['/site?season=1', 404], ['/site', 400], ['/site?season=4307%20OR%201=1', 400], ['/site?season=-1', 400]]) { r = await get(p); assert.equal(r.status, st, p); assert.doesNotMatch(r.text, /Secret/); }
await run("UPDATE seasons SET status = 'archived' WHERE id = 1"); await run("UPDATE seasons SET status = 'active' WHERE id = 2");
assert.equal((await get('/site?season=4307')).data.season.name, 'Automne 2026', 'the next season is current: a page built for the last one still gets its own lineups'); assert.equal((await get('/site?season=4443')).data.leagues.retro[0].name, 'Secret Hiver');

// ---------- the career: before the season of the page, never the page's own ----------
const list = (nb, seq, name) => run('INSERT INTO stat_lists (nb_season, nb_category, season_name, seq, name, sk_gp, sk_p, gk_gp, gk_ga, read_at) VALUES (?, 6796, ?, ?, ?, 10, 10, 1, 1, 1)', nb, name, seq, 'LDHML RETRO');
await list(4307, 202603, 'Automne 2026'); await list(4100, 202602, 'Été 2026');
for (const [nb, p] of [[4307, 50], [4100, 7]]) await run("INSERT INTO stat_lines (nid, nb_season, nb_category, pos, gp, g, a, p, pim) VALUES (?, ?, 6796, 's', 9, 3, 4, ?, 120)", one.nid, nb, p);
r = await get(`/career?id=${one.id}&season=4307`); assert.deepEqual(r.data, { id: one.id, rows: [{ season: 'Été 2026', league: 'retro', name: 'RETRO', pos: 's', po: 0, gp: 9, g: 3, a: 4, p: 7, pim: 120 }] }); assert.doesNotMatch(r.text, new RegExp(one.nid));
assert.equal((await get(`/career?id=${one.id}&season=4443`)).data.rows.length, 2, 'the next season: the last one is a past season'); assert.deepEqual((await get(`/career?id=${two.id}&season=4307`)).data.rows, []);
for (const [p, st] of [['/career?id=L9999&season=4307', 404], [`/career?id=${one.id}&season=9`, 404], [`/career?id=${one.id}`, 400], [`/career?id=${one.nid}&season=4307`, 400], ['/career?id=901&season=4307', 400]]) assert.equal((await get(p)).status, st, p);

// ---------- kept at the edge: one question to the database, and the browser never told to keep it longer than we say ----------
{
  const box = new Map(); let asked = 0; const real = DB.batch; DB.batch = (l) => { asked++; return real(l); };
  // as Cloudflare does: what comes back has the browser time of the zone, whatever was put
  globalThis.caches = { default: { match: async (q) => { const t = box.get(q.url); return t && new Response(t, { headers: { 'Cache-Control': 'public, max-age=14400', 'CF-Cache-Status': 'HIT' } }); }, put: async (q, x) => { box.set(q.url, await x.text()); } } };
  const a = await get('/site?season=4307'), b = await get('/site?season=4307&x=1');
  assert.equal(asked, 1, 'the second answer is the kept one, also with something added to the address'); assert.deepEqual(b.data, a.data);
  for (const y of [a, b]) { assert.equal(y.h.get('cache-control'), 'public, max-age=60'); assert.equal(y.h.get('access-control-allow-origin'), '*'); }
  assert.equal((await get('/site?season=1')).status, 404); assert.equal(box.size, 1, 'a refusal is never kept'); delete globalThis.caches; DB.batch = real;
}

// ---------- read only, and nothing else opened ----------
for (const p of ['/site?season=4307', `/career?id=${one.id}&season=4307`]) assert.equal((await get(p, { method: 'POST', headers: { Origin: 'https://draft.example.test' } })).status, 404);
console.log('site api ok');
process.exit(0);
