// A new season from the last one (owner, 2026-12-25): a free name and an order number, then league by league what the admin takes
// from last season (teams, captains, a whole team, one player, protected players), a practice season, the admin pages. Invented people only. Node 22.5+; run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import worker from '../src/worker.js';
import { seqOfKey, seqOf } from '../src/seasons.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ORIGIN = 'http://localhost:8787', quiet = console.log;
assert.deepEqual(['automne-2026', 'hiver-2027', 'ete-2027', 'printemps-2028', 'pratique', 'automne'].map(seqOfKey), [202603, 202701, 202702, 202802, null, null]);
assert.deepEqual([seqOf('202701'), seqOf(''), seqOf(null), seqOf(202700), seqOf('x'), seqOf(202714), seqOf(undefined, 'hiver-2029')], [202701, null, null, false, false, 202714, 202901]);

const DB = await makeD1(path.join(root, 'tools/migrations'));
const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test' };
let jar = '';
const call = async (p, body) => {
  const res = await worker.fetch(new Request(ORIGIN + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: jar, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') };
};
const A = (p, b) => call('/api/admin' + p, b), one = (q, ...v) => DB.prepare(q).bind(...v).first(), n = (q, ...v) => DB.prepare(q).bind(...v).first('n');
await DB.prepare("INSERT INTO admins (email, name, created_at) VALUES ('boss@example.test', 'Boss', 1)").run();
console.log = () => {}; { const c = (await A('/login/start', { email: 'boss@example.test' })).data.devCode; jar = (await A('/login/verify', { email: 'boss@example.test', code: c })).cookie.split(';')[0]; } console.log = quiet;

// ---------- last season: a draft league and a team league, their captains, their players ----------
let r = await A('/seasons', { name: 'Automne 2026', status: 'active' }); const old = r.data.id;
assert.equal((await one('SELECT seq FROM seasons WHERE id = ?', old)).seq, 202603, 'the order is read from the name');
const T = {}; for (const [lg, name, abb] of [['retro', 'Lynx', 'LYN'], ['retro', 'Hiboux', 'HIB'], ['vintage', 'Ours', 'OUR'], ['vintage', 'Cerfs', 'CER']]) T[abb] = (await A('/teams', { season_id: old, league: lg, name, abb })).data.id;
await A('/rules', { season_id: old, league: 'retro', salary_cap: 41, team_m: 4, team_f: 4 }); await A('/season-leagues', { season_id: old, league: '4v4-b', enabled: false });
const put = async (league, abb, name, salary, o = {}) => { const x = await A('/import/players', { season_id: old, league, source: 'test', rows: [{ name, sex: 'm', pos: o.g ? 'g' : 's', [o.g ? 'salary_g' : 'salary']: salary, team_id: T[abb] }] }); assert.equal(x.status, 200, JSON.stringify(x.data)); return n('SELECT id AS n FROM people WHERE name = ?', name); };
const lc = await put('retro', 'LYN', 'Léo Capitaine', 6), l1 = await put('retro', 'LYN', 'Luc Inventé', 5), h1 = await put('retro', 'HIB', 'Hugo Fictif', 4, { g: 1 }), oc = await put('vintage', 'OUR', 'Odile Capitaine', 3), o1 = await put('vintage', 'OUR', 'Omar Exemple', 2), c1 = await put('vintage', 'CER', 'Carl Modèle', 2);
const ros = async (pid, season) => one('SELECT r.id, t.abb, r.pos FROM rosters r JOIN teams t ON t.id = r.team_id WHERE r.person_id = ? AND r.season_id = ? AND r.removed_at IS NULL', pid, season);
for (const p of [lc, oc]) assert.equal((await A('/rosters/' + (await ros(p, old)).id + '/captain', { on: true })).status, 200);
assert.equal((await A('/teams?season=' + old)).data.teams.find((t) => t.abb === 'LYN').roster.find((x) => x.person_id === lc).captain, 1, 'the captain shows on the team');
const acc = (await A('/captains', { name: 'Léo Capitaine', email: 'leo@example.test' })).data.id; await A('/access', { captain_id: acc, team_ref: T.LYN });

// ---------- a new season is empty; then a league takes last season's teams and captains ----------
r = await A('/seasons', { name: 'Hiver 2027', nbhpa_season_id: '5000', carry: { from: old, teams: true } });
const sid = r.data.id; assert.equal(r.status, 201); assert.equal(await n('SELECT COUNT(*) AS n FROM teams WHERE season_id = ?', sid), 0, 'nothing is copied when a season is made');
r = await A('/seasons/' + sid + '/carry', { leagues: ['retro'], teams: true, captains: true }); assert.deepEqual([r.data.teams, r.data.captains, r.data.players, r.data.access], [2, 1, 0, 1]);
assert.equal(await n("SELECT COUNT(*) AS n FROM teams WHERE season_id = ? AND league <> 'retro'", sid), 0, 'one league at a time');
r = await A('/seasons/' + sid + '/carry', { leagues: ['vintage'], teams: true, captains: true, team_ids: [T.OUR] }); assert.deepEqual([r.data.teams, r.data.captains], [1, 1], 'one team only');
await A('/seasons/' + sid + '/carry', { leagues: ['vintage', '4v4-b'], teams: true });
assert.deepEqual([(await ros(lc, sid)).abb, (await ros(oc, sid)).abb, await n('SELECT COUNT(*) AS n FROM rosters WHERE season_id = ?', sid)], ['LYN', 'OUR', 2], 'each captain on their own team, nobody else');
assert.deepEqual(await one('SELECT salary_s FROM section_players WHERE season_id = ? AND person_id = ?', sid, lc), { salary_s: 6 }, 'with the salary');
assert.deepEqual(await one("SELECT salary_cap, team_m, team_f FROM season_leagues WHERE season_id = ? AND league = 'retro'", sid), { salary_cap: 41, team_m: 4, team_f: 4 });
assert.equal((await one("SELECT enabled FROM season_leagues WHERE season_id = ? AND league = '4v4-b'", sid)).enabled, 0, 'a league that was off stays off');
assert.equal(await n('SELECT COUNT(*) AS n FROM teams WHERE season_id = ? AND nbhpa_team_id IS NOT NULL', sid), 0, 'the NBHPA team numbers change every season');
assert.equal(await n('SELECT COUNT(*) AS n FROM rosters WHERE season_id = ?', old), 6, 'last season is not touched');

// ---------- the players after: some of them, a renamed team, twice ----------
const lyn2 = await n("SELECT id AS n FROM teams WHERE season_id = ? AND abb = 'OUR'", sid);
await A('/teams/' + lyn2, { name: 'Ours Blancs', abb: 'OBL' });
r = await A('/seasons/' + sid + '/carry?league=vintage'); assert.equal(r.data.from.id, old, 'the last season is found by the order');
assert.equal(r.data.teams.find((t) => t.abb === 'OUR').to, lyn2, 'a team with a new name is still the same team');
assert.deepEqual(r.data.people.filter((p) => p.here).map((p) => p.id), [oc]);
r = await A('/seasons/' + sid + '/carry', { leagues: ['vintage'], players: true, person_ids: [o1] }); assert.deepEqual([r.data.players, r.data.captains, r.data.teams], [1, 0, 0]);
assert.equal((await ros(o1, sid)).abb, 'OBL'); assert.equal(await ros(c1, sid), null, 'not chosen: not there');
r = await A('/seasons/' + sid + '/carry', { leagues: ['vintage', 'retro'], teams: true, captains: true, players: true }); assert.deepEqual([r.data.players, r.data.teams, r.data.captains], [3, 0, 0], 'again: only what is missing');
assert.equal((await A('/seasons/' + sid + '/carry', { teams: true, captains: true, players: true })).data.players, 0);
assert.equal(await ros(l1, sid), null, 'a draft league: the player goes to the pool'); assert.equal((await one('SELECT pos FROM league_players WHERE season_id = ? AND person_id = ?', sid, h1)).pos, 'g');
// a draft league: a player of the list is protected on their old team; the captain and a protected player are not taken twice
r = await A('/seasons/' + sid + '/carry', { leagues: ['retro'], players: true, as: 'protected', person_ids: [l1] }); assert.equal(r.data.players, 1);
assert.equal((await ros(l1, sid)).abb, 'LYN'); assert.deepEqual(await one('SELECT hold, (SELECT COUNT(*) FROM league_players y WHERE y.season_id = x.season_id AND y.person_id = x.person_id) AS n FROM league_players x WHERE season_id = ? AND person_id = ?', sid, l1), { hold: 'protected', n: 1 });
assert.equal((await A('/seasons/' + sid + '/carry', { leagues: ['retro'], players: true, as: 'protected', person_ids: [l1, lc] })).data.players, 0);
assert.equal((await one('SELECT hold FROM league_players WHERE season_id = ? AND person_id = ?', sid, lc)).hold, 'captain');
{ const x = (await A('/seasons/' + sid + '/carry?league=retro')).data.people.find((p) => p.id === l1); assert.deepEqual([x.here, !!x.here_team, x.salary], [true, true, 5]); }
assert.equal(await n("SELECT COUNT(*) AS n FROM audit WHERE action = 'season.carry'"), 8, 'every change is logged');
{ // the captain mark is about a team: off the team, it is gone everywhere, and it does not come back with the player (owner, 2026-12-28)
  const row = () => one("SELECT id, team_id FROM rosters WHERE season_id = ? AND league = 'retro' AND person_id = ? AND removed_at IS NULL", sid, lc), hold = async () => (await one("SELECT hold FROM league_players WHERE season_id = ? AND league = 'retro' AND person_id = ?", sid, lc)).hold;
  const seen = async () => (await A('/people?season=' + sid + '&section=draft')).data.players.find((p) => p.id === lc).signups.find((u) => u.league === 'retro').hold, was = await row(); assert.equal(await seen(), 'captain');
  assert.equal((await A('/rosters/' + was.id + '/remove', {})).status, 200); assert.deepEqual([await hold(), await seen()], [null, null], 'off the team: no captain mark');
  await DB.prepare("UPDATE league_players SET hold = 'captain' WHERE season_id = ? AND league = 'retro' AND person_id = ?").bind(sid, lc).run(); assert.equal(await seen(), null, 'an old mark is never shown with no team');
  assert.equal((await A('/rosters', { team_id: was.team_id, person_id: lc, pos: 's' })).status, 201); assert.equal(await hold(), null, 'nor taken to the next team');
  assert.equal((await A('/rosters/' + (await row()).id + '/captain', { on: true })).status, 200); assert.equal(await seen(), 'captain'); }

// ---------- the order, and a practice season outside it ----------
assert.equal((await A('/seasons', { name: 'Autre hiver', seq: 202701 })).data.error, 'season_seq_used'); assert.equal((await A('/seasons', { name: 'Autre hiver', seq: 12 })).data.error, 'season_seq');
const pra = (await A('/seasons', { name: 'Pratique', seq: null })).data.id; await A('/seasons/' + pra + '/carry', { teams: true, captains: true, players: true });
assert.equal(await n('SELECT COUNT(*) AS n FROM inscriptions WHERE season_id = ?', pra), 0, 'nobody owes anything for a practice'); assert.ok(await n('SELECT COUNT(*) AS n FROM inscriptions WHERE season_id = ?', sid) > 0);
const aut = (await A('/seasons', { name: 'Automne 2027' })).data.id;
assert.deepEqual((await A('/seasons')).data.seasons.map((s) => s.name), ['Automne 2027', 'Hiver 2027', 'Automne 2026', 'Pratique']);
assert.equal((await A('/seasons/' + aut + '/carry?league=retro')).data.from.id, sid, 'the last season is never the practice one');
assert.equal((await A('/seasons/' + aut, { name: 'Automne 2027', status: 'upcoming' })).status, 200); assert.equal((await one('SELECT seq FROM seasons WHERE id = ?', aut)).seq, 202703, 'kept when the form does not send it');
// a 2-season plan bought in fall 2026 covers winter 2027, whatever was created in between
const ins = await n("SELECT id AS n FROM inscriptions WHERE person_id = ? AND season_id = ?", l1, old); await A('/inscriptions/' + ins, { amount: 300, seasons: 2 });
const pay = async (s) => { const x = (await A('/payments?season=' + s + '&league=retro')).data.rows.find((y) => y.person_id === l1); return x && x.ins && [x.ins.k, x.ins.seasons]; };
assert.deepEqual([await pay(old), await pay(pra)], [[1, 2], null]);
await A('/seasons/' + old, { name: 'Automne 2026', status: 'archived' });
assert.equal((await A('/seasons/' + old + '/carry', { from: sid, teams: true })).data.error, 'season_archived');

// ---------- the admin pages ----------
const wait = async (f, what) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((x) => setTimeout(x, 20)); } throw new Error('timeout: ' + what); };
const html = readFileSync(path.join(root, 'dist-tools/admin/index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + readFileSync(path.join(root, 'dist-tools', x), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
const page = (kept) => new JSDOM(html, { runScripts: 'dangerously', url: ORIGIN + '/admin/#/saisons', virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
  if (kept) x.localStorage.setItem('ldhml-admin-season', String(kept));
  x.confirm = () => true; x.scrollTo = () => {}; x.matchMedia = x.matchMedia || (() => ({ matches: false, addEventListener() {} }));
  x.fetch = async (u, o = {}) => worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: jar, 'CF-Connecting-IP': '203.0.113.7' } }), env);
} }).window, w = page(), d = w.document, $ = (q) => d.querySelector(q), ev = (el, k) => el.dispatchEvent(new w.Event(k, { bubbles: true, cancelable: true }));
await wait(() => $('[data-act="season-new"]'), 'Configuration'); assert.match(d.body.textContent, /2026-03/);
assert.match($('#main').textContent, /sans numéro d’ordre est une saison de pratique/, 'the list says what an empty order number means');
$('[data-act="season-new"]').click(); const f = $('#f-season').elements;
assert.deepEqual([f.name.value, f.seq.value, d.querySelectorAll('#f-season input, #f-season select').length], ['', '2028-01', 2], 'a name and an order number, nothing else');
f.name.value = 'La grosse saison'; f.seq.value = '2028'; ev($('#f-season'), 'submit'); await wait(() => /Numéro d’ordre invalide/.test(d.body.textContent) && $('#f-season'), 'a wrong number is explained');
await DB.prepare('DELETE FROM seasons WHERE id = ?').bind(aut).run();   // so the last season is winter 2027
{ const g = $('#f-season').elements; g.name.value = 'La grosse saison'; g.seq.value = '2028-2'; ev($('#f-season'), 'submit'); }
await wait(() => /La grosse saison » créée/.test($('#main').textContent), 'the season is made');
const last = (await one("SELECT id, seq, status FROM seasons WHERE name = 'La grosse saison'")); assert.deepEqual([last.seq, last.status], [202802, 'active']); const L = last.id;
await A('/seasons/' + L, { name: 'La grosse saison', status: 'upcoming' }); assert.equal(await n('SELECT COUNT(*) AS n FROM teams WHERE season_id = ?', L), 0);
// a team league with no team: the three choices, then the panel, one player, a whole team
const go = async (h, sel, what) => { w.location.hash = h; await wait(() => $(sel), what); }, click = async (sel, f2, what) => { assert.ok($(sel), 'no ' + sel); $(sel).click(); await wait(f2, what); };
await go('#/teams/vintage/teams', '.ta-start', 'the start of the league'); assert.match($('.ta-start').textContent, /Hiver 2027 avait 2 équipes et 1 capitaine/);
await click('[data-lg-on="0"]', () => $('[data-lg-on="1"]'), 'not played'); await click('[data-lg-on="1"]', () => $('[data-last-do="teams"]'), 'played');
await click('[data-last-do="teams"]', () => /Repris : 2 équipes, 1 capitaine\./.test($('#main').textContent), 'the teams and the captains');
assert.equal($('.ta-start'), null); assert.equal($('.ta-last'), null, 'the panel opens when asked'); await click('[data-last-open]', () => $('.ta-last'), 'the panel');
assert.equal($('.ta-last a'), null, 'no links in an editing flow'); assert.match($('.ta-last').textContent, /Ours Blancs/); assert.equal($('[data-last-do="protect"]'), null, 'nobody is protected in a team league');
await click('[data-last-do="player"][data-id="' + o1 + '"]', () => /Repris : 1 joueur\./.test($('.ta-last').textContent), 'one player'); assert.equal((await ros(o1, L)).abb, 'OBL'); assert.equal(await ros(c1, L), null);
const cer = (await one("SELECT id FROM teams WHERE season_id = ? AND abb = 'CER'", sid)).id;
await A('/section-players', { patch: true, season_id: L, section: 'teams', person_id: o1, salary_s: null }); await A('/import/ratings', { source: 'test', rows: [{ id: o1, name: 'Omar Exemple', cote: 'H11A', salary: 6 }] });
await click('[data-last-do="whole"][data-id="' + cer + '"]', () => !$('[data-last-do="whole"]'), 'a whole team'); assert.equal((await ros(c1, L)).abb, 'CER');
// from one team: the panel shows the same team of last season
const cer2 = (await one("SELECT id FROM teams WHERE season_id = ? AND abb = 'CER'", L)).id;
await go('#/teams/vintage/teams/' + cer2, '.ta-last .ta-lteam', 'the team page'); await wait(() => d.querySelectorAll('.ta-lteam').length === 1, 'one team'); assert.match($('.ta-lteam').textContent, /Cerfs/);
// the league's scale offers a salary only where there is none (owner, 2026-12-29); a team of a coming season can be to confirm
const obl = (await one("SELECT id FROM teams WHERE season_id = ? AND abb = 'OBL'", L)).id, paid = () => one("SELECT salary_s AS s FROM section_players WHERE season_id = ? AND section = 'teams' AND person_id = ?", L, o1);
await go('#/teams/vintage/teams/' + obl, '[data-offer="s:s:' + o1 + '"]', 'the salary of the rating is offered'); assert.equal((await paid()).s, null, 'offered, never written alone'); assert.equal(d.querySelectorAll('[data-offer]').length, 1, 'no offer beside a salary in place');
await click('[data-offer]', () => !$('[data-offer]'), 'one tap takes it'); assert.equal((await paid()).s, 6);
await A('/teams/' + obl, { patch: true, to_confirm: true }); assert.equal((await one('SELECT name, to_confirm FROM teams WHERE id = ?', obl)).to_confirm, 1); await A('/teams/' + obl, { patch: true, abb: 'OBL' }); assert.equal((await one('SELECT to_confirm FROM teams WHERE id = ?', obl)).to_confirm, 1, 'it stays when not sent');
await go('#/teams/vintage/teams', '[data-cell="m:' + obl + '"]', 'the column of the teams');
// a draft league: protect one player, the others go to the list
await go('#/draft/retro/teams', '.ta-start', 'the draft league'); assert.ok($('.ta-last'), 'the panel stays open from league to league');
await click('.ta-start [data-last-do="teams"]', () => !$('.ta-start'), 'its teams'); assert.equal($('[data-last-do="whole"]'), null, 'never a whole team in a draft league');
await click('[data-last-do="protect"][data-id="' + l1 + '"]', () => !$('[data-last-do="protect"][data-id="' + l1 + '"]'), 'protected'); assert.equal((await one('SELECT hold FROM league_players WHERE season_id = ? AND person_id = ?', L, l1)).hold, 'protected');
await click('[data-last-do="rest"]', () => !$('[data-last-do="rest"]'), 'the others'); assert.equal(await ros(h1, L), null); assert.ok(await one('SELECT 1 AS x FROM league_players WHERE season_id = ? AND person_id = ?', L, h1));
// the season being prepared opens again at the next visit, named in the bar; a season that is not upcoming is not remembered
assert.equal(w.localStorage.getItem('ldhml-admin-season'), String(L)); { const act = await one("SELECT id FROM seasons WHERE status = 'active'"); if (!act) await A('/seasons/' + sid, { name: 'Hiver 2027', status: 'active' }); }
for (const [kept, chip] of [[L, true], [old, false]]) { const p = page(kept); await wait(() => p.document.querySelector('[data-act="season-new"]'), 'a new visit'); assert.equal(!!p.document.querySelector('#wk-dseason summary .wk-st-upcoming'), chip); assert.equal(p.localStorage.getItem('ldhml-admin-season'), chip ? String(L) : null); p.close(); }
// the season is active: the button leaves the Teams page and stays in the league's settings
await A('/seasons/' + L, { name: 'La grosse saison', status: 'active' });
if ($('[data-last-close]')) $('[data-last-close]').click();
await go('#/audit', 'code', 'the log'); await go('#/draft/retro/setup', '[data-last-go]', 'the settings'); await go('#/draft/retro/teams', '.wk-teams', 'the teams'); await wait(() => !$('.ta-modal'), 'the settings closed'); assert.equal($('[data-last-open]'), null); assert.equal($('.ta-last'), null);
await go('#/draft/retro/setup', '[data-last-go]', 'the settings'); $('[data-last-go]').click(); await wait(() => $('.ta-last'), 'the panel from the settings');
assert.deepEqual(errors, []); w.close();
console.log('Season test passed: the order of the seasons, an empty new season, the teams and captains, a whole team, one player, protected players, a practice season, the admin pages.');
process.exit(0);
