// "Mettre la saison sur le site" (tools/src/site-season.js, tools/public/admin/site.js; owner, 2026-12-29): the whole way in the admin page, with a
// fake NBHPA and a fake GitHub that keeps files like the real one. Then the files of the commit are BUILT: the site must open on the new season.
// Invented teams and people only. Node 22.5+; run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync, cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import worker from '../src/worker.js';
import { nextConfig, layout, logoKey } from '../src/site-season.js';
import { withChampions, withPlayoffs } from '../src/publish.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ORIGIN = 'http://localhost:8787', quiet = console.log;
const DB = await makeD1(path.join(root, 'tools/migrations')), env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test', GITHUB_TOKEN: 'test-token' };

// ---------- a GitHub that keeps files: path -> { sha, body } per commit ----------
const shaOf = (b) => createHash('sha1').update(b).digest('hex'), blobs = new Map(), put = (b) => { const s = shaOf(b); blobs.set(s, b); return s; };
const start = new Map(execFileSync('git', ['ls-files', 'data', 'leagues.json', 'registry', 'assets'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean).map((f) => [f, put(readFileSync(path.join(root, f)))]));
const commits = new Map([['a'.repeat(40), start]]), trees = new Map(), messages = []; let head = 'a'.repeat(40), broken = '';
const RAW = 'https://raw.githubusercontent.com/FlyinWhee/ldhml-site/', API = 'https://api.github.com/repos/FlyinWhee/ldhml-site';
const github = async (u, init = {}) => {
  u = String(u); const ok = (o, status = 200) => new Response(JSON.stringify(o), { status }), m = init.method || 'GET', no = () => ok({}, 404);
  if (u.startsWith(RAW)) { const [, sha, p] = /^([0-9a-f]{40})\/(.+)$/.exec(u.slice(RAW.length)), f = commits.get(sha).get(p); return f ? new Response(blobs.get(f)) : no(); }
  assert.ok(u.startsWith(API), 'the Worker calls GitHub only: ' + u); assert.equal(init.headers.Authorization, 'Bearer test-token');
  const p = u.slice(API.length), b = init.body && JSON.parse(init.body); let x;
  if (broken && p.startsWith(broken) && m !== 'GET') return ok({}, 500);
  if (p === '/git/ref/heads/main') return ok({ object: { sha: head } });
  if (m === 'GET' && (x = /^\/git\/trees\/([0-9a-f]{40})\?recursive=1$/.exec(p))) return ok({ truncated: false, tree: [...commits.get(x[1])].map(([q, sha]) => ({ path: q, type: 'blob', mode: '100644', sha })) });
  if (m === 'GET' && (x = /^\/git\/commits\/([0-9a-f]{40})$/.exec(p))) return ok({ sha: x[1], tree: { sha: x[1] } });
  if (m === 'POST' && p === '/git/blobs') return ok({ sha: put(Buffer.from(b.content, b.encoding)) }, 201);
  if (m === 'POST' && p === '/git/trees') { const t = new Map(commits.get(b.base_tree)); for (const e of b.tree) { if (e.sha === null) { assert.ok(t.delete(e.path), 'only a file that is there can leave: ' + e.path); continue; } if (e.sha) assert.ok(blobs.has(e.sha)); t.set(e.path, e.sha || put(Buffer.from(e.content))); } const s = shaOf(JSON.stringify([...t])); trees.set(s, t); return ok({ sha: s }, 201); }
  if (m === 'POST' && p === '/git/commits') { assert.deepEqual(b.parents, [head]); assert.ok(!/@/.test(b.message)); messages.push(b.message); const s = shaOf(b.tree + messages.length); commits.set(s, trees.get(b.tree)); return ok({ sha: s }, 201); }
  if (m === 'PATCH' && p === '/git/refs/heads/main') { assert.equal(b.force, false); head = b.sha; return ok({}); }
  if (p.startsWith('/actions/runs')) return ok({ workflow_runs: [{ event: 'push', status: 'completed', conclusion: 'success', html_url: 'https://github.com/x' }] });
  return no();
};
globalThis.fetch = github;
const file = (p, c = head) => { const s = commits.get(c).get(p); return s ? blobs.get(s).toString('utf8') : null; }, J = (p, c) => JSON.parse(file(p, c));

// ---------- the tools: the season on the site, a season in preparation with its teams ----------
let jar = '';
const call = async (p, body, cookie = jar) => { const res = await worker.fetch(new Request(ORIGIN + '/api/admin' + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: cookie, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env); return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') }; };
const signIn = async (email) => { console.log = () => {}; const c = (await call('/login/start', { email }, '')).data.devCode, r = await call('/login/verify', { email, code: c }, ''); console.log = quiet; return r.cookie.split(';')[0]; };
for (const e of ['boss', 'other']) await DB.prepare('INSERT INTO admins (email, name, created_at) VALUES (?, ?, 1)').bind(e + '@example.test', e).run();
jar = await signIn('boss@example.test'); const other = await signIn('other@example.test');
const old = (await call('/seasons', { name: 'Automne 2026', nbhpa_season_id: 4307, status: 'active' })).data.id, next = (await call('/seasons', { name: 'Hiver 2027' })).data.id;
const n = (q, ...v) => DB.prepare(q).bind(...v).first('n'), team = async (league, name, abb) => (await DB.prepare('INSERT INTO teams (season_id, league, name, abb, created_at) VALUES (?, ?, ?, ?, 1)').bind(next, league, name, abb).run()).meta.last_row_id;
const recre = (await call('/leagues', { season_id: next, section: 'draft', name: 'Draft Essai 3x3', short: 'Draft Essai', theme: 'mint', logo: 'draft' })).data.slug;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'), IMG = 'img/' + 'c'.repeat(24);
await DB.prepare("INSERT INTO images (id, mime, data, small, created_at) VALUES (?, 'image/png', ?, NULL, ?)").bind('c'.repeat(24), png, Math.floor(Date.now() / 1000)).run();
assert.equal((await call('/leagues/retro', { season_id: next, name: 'Draft Rétro 4x4', short: 'Draft Rétro', logo: IMG })).status, 200);
await DB.prepare("INSERT INTO drafts (season_id, league, screen_key, captain_key, created_at) VALUES (?, 'retro', 'a', 'b', 1)").bind(next).run();
const T = { eagles: await team('retro', 'Les Aigles', 'AIG'), bears: await team('retro', 'Ours', 'OUR'), one: await team('3v3-b', 'Étoiles', 'ETO'), two: await team('3v3-b', 'Vieille Garde', 'VIE'), wait: await team('vintage', 'Doyens', 'DOY') };

// on the lineups of the coming season: one with an NBHPA number (gets an id with the switch), one without; one in a league that waits
const person = async (nid, name, league, t) => { const id = (await DB.prepare("INSERT INTO people (nid, name, sex, created_at) VALUES (?, ?, 'f', 1)").bind(nid, name).run()).meta.last_row_id; await DB.prepare("INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at) VALUES (?, ?, ?, ?, 's', 1)").bind(next, league, t, id).run(); return id; };
const P = { one: await person('99980001', 'Ada Nouvelle', 'retro', T.eagles), none: await person(null, 'Bob Sans Numéro', 'retro', T.eagles), wait: await person('99980002', 'Cléo Attend', 'vintage', T.wait) }, siteId = (id) => DB.prepare('SELECT site_id FROM people WHERE id = ?').bind(id).first('site_id');

// ---------- NBHPA before the first game: teams at 0, no stats block. Vintage has no team yet, 3v3 A answers badly ----------
const sv = (k, v) => ({ key: k, val: v }), rowOf = (id, name, abb, i) => ({ values: [sv('team_id', id), sv('team_name', name), sv('team_abb', abb), sv('team_pic', ''), sv('position', i + 1), ...['gp', 'wins_tot', 'losses', 'ot', 'ot_loss', 'pts', 'gf', 'ga', 'diff', 'pts_gp'].map((k) => sv(k, 0))] });
const NB = { 6796: [['900001', 'LES AIGLES', 'AIG'], ['900002', 'Les Ours', 'OUR']], 3661: [], 2433: [['900011', 'Alpha', 'ALP'], ['900012', 'Bravo', 'BRA']], 1896: [['900021', 'Seule', 'SEU']], 1909: [['900031', 'etoiles', 'ETO'], ['900032', 'VG', 'VGA'], ['900033', 'Nouveaux', 'NOU']], 1913: [['900041', 'Un', 'UN'], ['900042', 'Deux', 'DEU']], 777: [['900051', 'Neuf', 'NEU'], ['900052', 'Dix', 'DIX']] };
const game = '<table><tr class="schedule_container"><td><div class="team_name"><a href="https://x/equipes/900001">AIG</a></div><div class="team_name"><a href="https://x/equipes/900002">OUR</a></div></td><td><div class="game_date"> 2027-01-13 </div></td><td><div class="game_date"> 18:00 </div><div class="game_venue"> Surface(1) </div></td><td><a href="https://x/sommaire/9990001"></a></td></tr></table>';
const asked = [], nb = []; let busy = 0, most = 0, limited = false;
const nbhpa = async (u, init = {}) => {
  busy++; most = Math.max(most, busy); await new Promise((r) => setTimeout(r, 1)); busy--; if (limited) return new Response('', { status: 429 });
  const q = u + '&' + String(init.body || ''), cat = /category_id=(\d+)/.exec(q)[1]; nb.push(q); assert.match(q, /season_id(%5D)?=4443/, 'the new season only');
  if (u.includes('/table_data.php')) return new Response(JSON.stringify(Object.fromEntries((NB[cat] || []).map((t, i) => [i, rowOf(...t, i)]))));
  return new Response(u.includes('site_schedule_include') && cat === '6796' ? game : '<html></html>');
};

// ---------- the page ----------
const html = readFileSync(path.join(root, 'dist-tools/admin/index.html'), 'utf8').replace(/<link rel="stylesheet"[^>]*>/g, '').replace(/<script src="([^"]+)"><\/script>/g, (_, s) => '<script>' + readFileSync(path.join(root, 'dist-tools', s), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.detail || e.message); });
const w = new JSDOM(html, { runScripts: 'dangerously', url: ORIGIN + '/admin/#/saisons', virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
  for (const k of ['TextEncoder', 'TextDecoder', 'Response', 'Blob', 'Uint8Array', 'ArrayBuffer', 'DataView']) x[k] = globalThis[k];
  x.LDHML_REFRESH_DELAY = 0; x.LDHML_REFRESH_POLL = 0; x.confirm = (m) => { asked.push(m); return x.sayYes !== false; }; x.scrollTo = () => {}; x.matchMedia = () => ({ matches: false, addEventListener() {} });
  Object.defineProperty(x.document, 'hidden', { get: () => false });
  // the pictures: jsdom draws nothing, so every size is the same small PNG
  x.Image = class { set src(v) { this.naturalWidth = 40; this.naturalHeight = 30; x.drawn = v; setTimeout(() => this.onload(), 0); } };
  x.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} }); x.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,' + png.toString('base64');
  x.fetch = async (u, o = {}) => {
    u = String(u); if (/admin\.nbhpa\.com/.test(u)) return nbhpa(u, o); if (u.startsWith(RAW)) return github(u);
    return worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: jar, 'CF-Connecting-IP': '203.0.113.7' } }), env);
  };
} }).window, d = w.document, $ = (q) => d.querySelector(q), main = () => $('#main').textContent;
// the newest steps are loaded again before a read (admin.js rfLatest): here they are in the page already
{ const add = d.head.appendChild.bind(d.head); d.head.appendChild = (s) => { if (s.tagName === 'SCRIPT') { setTimeout(() => s.onload(), 0); return s; } return add(s); }; }
const wait = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error('never: ' + what + '\n' + main().slice(0, 1500) + '\n' + errors.join('\n')); };
const go = (h) => { w.location.hash = h; };

await wait(() => $('#wk-seasons'), 'the seasons'); assert.equal(d.querySelectorAll('a[href$="/site"]').length, 2, 'both seasons with an order'); assert.match($(`a[href="#/saisons/${next}/site"]`).textContent, /Mettre sur le site/); assert.match($(`a[href="#/saisons/${old}/site"]`).textContent, /Sur le site/);
assert.equal((await call('/site-season?season=' + next, undefined, other)).data.error, 'super_only'); assert.equal((await call('/site-season', { season_id: next }, other)).status, 403);

// 1. what is missing is said, and nothing can be read without the season number
go(`#/saisons/${next}/site`); await wait(() => $('.sw-list'), 'the checks');
assert.match(main(), /Mettre Hiver 2027 sur le site.*Le site montre Automne 2026\. Rien ne change/); assert.match($('.sw-bad').textContent, /no NBHPA de la saison manque/); assert.match(main(), /Pas de no NBHPA : Draft Essai/); assert.match(main(), /Automne 2026 : les statistiques des joueurs ne sont pas gardées/); assert.ok(!$('[data-sw-read]')); assert.match(main(), /Repêchage pas terminé : Draft Rétro/);
assert.equal((await call('/site-season', { season_id: next, base: head, leagues: [], files: {} })).data.error, 'site_no_number');
await call('/seasons/' + next, { name: 'Hiver 2027', status: 'upcoming', nbhpa_season_id: 4443, seq: 202701 }); await call('/league-nb', { league: recre, nb_category: 777 });
go('#/saisons'); await wait(() => $('#wk-seasons'), 'back'); go(`#/saisons/${next}/site`); await wait(() => $('[data-sw-read]'), 'the read button'); assert.match(main(), /7 ligues, environ \d+ secondes/); assert.ok(!$('[data-sw-go]'), 'no switch before the read');

// 2. NBHPA asks to slow down: said, nothing kept. Then the read: ready, waiting, bad
limited = true; $('[data-sw-read]').click(); await wait(() => /demande de ralentir/.test(main()), 'the 429'); limited = false; nb.length = 0;
$('[data-sw-read]').click(); await wait(() => $('[data-sw-go]'), 'the read'); assert.equal(most, 1, 'one request at a time');
assert.ok(nb.every((u) => /^https:\/\/admin\.nbhpa\.com\/(table_data\.php|sites\/site_(stats_players|stats_goalies|schedule_include)\.php)/.test(u)) && nb.length === 28, 'the public pages, four per league');
const row = (s) => $(`[data-sw-row="${s}"]`).textContent;
assert.match(row('retro'), /Draft RétroPrête2 équipes · 1 matchs/); assert.match(row('retro'), /toutes liées/, 'by name, and by code when the name differs'); assert.match(row('draft'), /Prête2 équipes · aucun match au calendrier/); assert.match(row(recre), /Prête/);
assert.match(row('vintage'), /Attend.*pas encore les équipes/); assert.match(row('3v3-a'), /Attend.*fewer than 2 teams/); assert.match(row('3v3-b'), /À la NBHPA, mais pas chez nous : VG, Nouveaux/i); assert.equal(d.querySelectorAll('[data-sw-pick]').length, 1);
{ const s = $(`[data-sw-pick="${T.two}"]`); s.value = '900032'; s.dispatchEvent(new w.Event('change', { bubbles: true })); assert.match(row('3v3-b'), /pas chez nous : Nouveaux\./, 'a choice takes the team off the others'); }

// 3. "Non": nothing. GitHub fails: nothing on the site, the season stays in preparation
w.sayYes = false; $('[data-sw-go]').click(); await new Promise((r) => setTimeout(r, 30)); assert.equal(messages.length, 0); w.sayYes = true;
assert.match(asked[0], /va montrer Hiver 2027 : Draft Rétro.*Automne 2026 quitte le site\. Ses données sont gardées.*Pas encore sur le site : Vintage, 3v3 A/s);
const before = head; broken = '/git/trees'; $('[data-sw-go]').click(); await wait(() => /Rien n’a changé sur le site/.test(main()), 'GitHub fails'); assert.equal(head, before); assert.equal(await DB.prepare('SELECT status FROM seasons WHERE id = ?').bind(next).first('status'), 'upcoming'); broken = '';

// 4. the switch: one commit, the old season kept whole, the seasons of the tools
$('[data-sw-go]').click(); await wait(() => /Le site public est à jour/.test(main()), 'the switch');
assert.equal(messages.length, 1); assert.match(messages[0], /^The site shows Hiver 2027 \(.*\); Automne 2026 goes to data\/archive\/4307/);
const cfg = J('leagues.json'), was = J('leagues.json', before);
assert.deepEqual(cfg.leagues.map((l) => l.slug), ['retro', 'draft', '3v3-b', '4v4-b', recre], 'the order of the site, the new league last'); assert.equal(cfg.seasonId, 4443); assert.equal(cfg.seasonName, 'Hiver 2027'); assert.ok(!cfg.champions && !cfg.playoffs, 'they belong to their season');
assert.deepEqual(cfg.leagues[0], { slug: 'retro', section: 'draft', logo: logoKey(IMG), categoryId: 6796, theme: 'retro', short: 'Draft Rétro', name: 'Draft Rétro 4x4' }); assert.equal(cfg.leagues[1].path, 'ldhml', 'the address of a league never moves'); assert.deepEqual(cfg.sections, was.sections);
for (const [p, s] of start) { const m = /^data\/([a-z0-9-]+)\/([a-z]+\.json)$/.exec(p); if (m || p === 'leagues.json') assert.equal(commits.get(head).get('data/archive/4307/' + (m ? m[1] + '/' + m[2] : p)), s, 'kept as it was: ' + p); else if (p !== 'registry/people.json') assert.equal(commits.get(head).get(p), s, 'not touched: ' + p); }
{ const r0 = J('registry/people.json', before), r1 = J('registry/people.json'), l = r1.people.at(-1); assert.deepEqual(r1.people.slice(0, -1), r0.people); assert.deepEqual([l.nid, l.name, l.since, r1.next], ['99980001', 'Ada Nouvelle', 'Hiver 2027', r0.next + 1], 'our lineup: an id, only for a league that goes on the site');
  assert.deepEqual([await siteId(P.one), await siteId(P.none), await siteId(P.wait)], [l.id, null, null]); }
for (const s of ['vintage', '3v3-a']) assert.ok(![...commits.get(head).keys()].some((p) => p.startsWith('data/' + s + '/')), 'a league that waits leaves no old data in the new season'); assert.ok(!file('data/retro/playoffs.json'), 'nor old playoffs');
assert.equal(J('data/retro/meta.json').seasonId, 4443); assert.deepEqual(J('data/retro/players.json'), []); assert.deepEqual(J('data/retro/box.json'), { names: {}, games: {} }, 'no old box score');
for (const p of ['assets/logos/i%.webp', 'assets/logos/i%-icon.png', 'assets/pwa/i%-192.png', 'assets/pwa/i%-512.png', 'assets/pwa/i%-maskable.png']) assert.ok(file(p.replace('%', 'c'.repeat(12))), 'the logo: ' + p);
const nbOf = async (id) => DB.prepare('SELECT nbhpa_team_id AS n FROM teams WHERE id = ?').bind(id).first('n'); assert.deepEqual([await nbOf(T.eagles), await nbOf(T.bears), await nbOf(T.one), await nbOf(T.two), await nbOf(T.wait)], ['900001', '900002', '900031', '900032', null]);
assert.deepEqual((await DB.prepare('SELECT status FROM seasons WHERE id IN (?, ?) ORDER BY id').bind(old, next).all()).results.map((x) => x.status), ['archived', 'active']); assert.equal(await n("SELECT COUNT(*) AS n FROM audit WHERE action = 'season.site'"), 1); assert.equal((await call('/seasons')).data.site, 4443, 'the admin knows what the site shows, with no deploy');
{ const r = await worker.fetch(new Request(ORIGIN + '/api/public/site?season=4443'), env), l = (await r.json()).leagues; assert.equal(r.status, 200); assert.deepEqual(l.retro.map((t) => t.id), ['900001', '900002'], 'the site reads our lineups of the new season'); assert.deepEqual(l.retro[0].players.map((p) => p.id), [await siteId(P.one), null], 'with the new id, and no deploy of the tools'); }

// 5. a league that was not ready is added later; the others do not move. A new name reaches the site the same way
NB[3661] = [['900061', 'Doyens', 'DOY'], ['900062', 'Cadets', 'CAD']]; const second = head; nb.length = 0;
go('#/saisons'); await wait(() => $('#wk-seasons'), 'the list'); go(`#/saisons/${next}/site`); await wait(() => $('[data-sw-read]'), 'the same page'); assert.match(main(), /Hiver 2027 sur le site public/); assert.match(main(), /2 ligues, environ/);
$('[data-sw-read]').click(); await wait(() => $('[data-sw-go]'), 'the second read'); assert.equal(nb.length, 8, 'only the leagues that are missing'); assert.match($('[data-sw-go]').textContent, /Ajouter au site/); $('[data-sw-go]').click(); await wait(() => /Le site public est à jour/.test(main()), 'added');
assert.deepEqual(J('leagues.json').leagues.map((l) => l.slug), ['retro', 'draft', '3v3-b', '4v4-b', recre, 'vintage'].sort((a, b) => { const o = ['retro', 'draft', '3v3-b', '4v4-b', recre, 'vintage']; return o.indexOf(a) - o.indexOf(b); })); assert.equal(commits.get(head).get('data/retro/teams.json'), commits.get(second).get('data/retro/teams.json')); assert.equal(await nbOf(T.wait), '900061'); assert.equal(await siteId(P.wait), J('registry/people.json').people.at(-1).id, 'its lineup comes with it');
await call('/leagues/draft', { season_id: next, name: 'Draft Compé 3x3', short: 'Draft Compé' }); go('#/saisons'); await wait(() => $('#wk-seasons'), 'the list'); go(`#/saisons/${next}/site`); await wait(() => $('[data-sw-go]'), 'a new name'); assert.match($('[data-sw-go]').textContent, /noms et les logos/);
$('[data-sw-go]').click(); await wait(() => /Le site public est à jour/.test(main()), 'renamed'); assert.equal(J('leagues.json').leagues[1].name, 'Draft Compé 3x3');

// 6. the Worker's own checks: another season, another league, a link used twice, an archived season
{ const meta = file('data/retro/meta.json'), six = (s, over = {}) => Object.fromEntries(['meta', 'teams', 'games', 'players', 'goalies', 'box'].map((k) => [`data/${s}/${k}.json`, over[k] || file(`data/retro/${k}.json`).replace('"slug":"retro"', `"slug":"${s}"`).replace('"categoryId":6796', '"categoryId":1896')]));
  const send = async (files, more = {}) => (await call('/site-season', { season_id: next, base: head, leagues: ['3v3-a'], files, ...more })).data, h = head;
  assert.equal((await send(six('3v3-a', { meta: meta.replace('"slug":"retro"', '"slug":"3v3-a"') }))).problem, 'meta.seasonId', 'the numbers of another league'); assert.equal((await send(six('3v3-a', { teams: '[]' }))).error, 'check'); assert.equal((await send({})).error, 'incomplete');
  const played = JSON.stringify(J('data/retro/teams.json').map((t) => ({ ...t, gp: 3 }))); assert.equal((await send(six('3v3-a', { teams: played }))).problem, 'players', 'games were played: an empty list is a bad answer');
  assert.equal((await send({ ...six('3v3-a'), 'site/js/1-core.js': 'x' })).error, 'path'); assert.equal((await send(six('retro'), { leagues: ['retro'] })).error, 'league', 'a league on the site is never replaced here'); assert.equal((await send(six('3v3-a'), { links: [{ team: T.wait, nb: '900001' }] })).error, 'site_links');
  assert.equal((await call('/site-season', { season_id: old, base: head, leagues: [], files: {} })).data.error, 'season_archived'); assert.equal(head, h, 'nothing was written'); }

// 7. leagues.json stays easy to change by one line (the champions, the playoffs), and the playoffs of the season come with it
{ const t = file('leagues.json'); assert.equal(layout(JSON.parse(t)), t); assert.equal(JSON.parse(withChampions(t, { retro: '900001' })).champions.retro, '900001'); assert.equal(JSON.parse(withPlayoffs(t, { seasonId: 5, seasonName: 'Séries' })).playoffs.seasonId, 5);
  const c = nextConfig(was, { nbhpa_season_id: 4443, name: 'Hiver 2027', nbhpa_playoff_season_id: 4500 }, [{ slug: 'vintage', section: 'teams', path: 'vintage', nb: 3661, name: 'V', short: 'V', theme: 'coral', logo: null }], ['vintage']); assert.deepEqual([c.playoffs.seasonId, c.default, c.leagues[0].logo], [4500, 'vintage', 'dek']); }
assert.deepEqual(errors, []); w.close();

// 8. what was committed builds, and every page opens on the season that has not started
const tmp = mkdtempSync(path.join(os.tmpdir(), 'ldhml-season-'));
try {
  for (const f of execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'build.mjs', 'package.json', 'shared', 'site', 'tools', 'scraper'], { cwd: root, encoding: 'utf8' }).split('\n').filter((x) => x && existsSync(path.join(root, x)))) { mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); cpSync(path.join(root, f), path.join(tmp, f)); }
  for (const [p, s] of commits.get(head)) { mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true }); writeFileSync(path.join(tmp, p), blobs.get(s)); }
  const said = execFileSync(process.execPath, ['build.mjs'], { cwd: tmp, encoding: 'utf8' }); assert.match(said, /2 sections .* and 6 leagues/);
  for (const [f, hashes, has] of [['index.html', [''], /Hiver 2027.*la saison va commencer/], ['draft/retro/index.html', ['#home', '#schedule', '#standings', '#players', '#goalies', '#leaders', '#team-900001'], null], ['draft/' + recre + '/index.html', ['#home', '#standings', '#schedule'], null]]) {
    const bad = [], v = new VirtualConsole(); v.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) bad.push(e.detail || e.message); });
    const p = new JSDOM(readFileSync(path.join(tmp, 'dist', f), 'utf8'), { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: v, url: 'https://x.test/', beforeParse(x) { x.scrollTo = () => {}; x.fetch = async () => { throw new TypeError('offline'); }; } }).window;
    for (const h of hashes) { p.location.hash = h; await new Promise((r) => setTimeout(r, 30)); const s = p.document.body.querySelector('main').textContent.replace(/\s+/g, ' '); assert.ok(s.length > 20 && !/undefined|NaN|introuvable/.test(s), f + h + ': ' + s.slice(0, 200)); if (has) assert.match(s, has); }
    assert.deepEqual(bad, [], f); p.close();
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log('site season ok');
process.exit(0);
