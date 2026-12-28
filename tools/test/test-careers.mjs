// The careers (tools/src/careers.js, tools/public/admin/careers.js; owner, 2026-12-28): the read, the checks, the numbers beside the average,
// the admin pages, and the script for the old seasons. Invented numbers and names only. Node 22.5+; run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import '../../scraper/lib.mjs';
import worker from '../src/worker.js';
import { careerSql, careerOf } from '../src/careers.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ORIGIN = 'http://localhost:8787', quiet = console.log;
const DB = await makeD1(path.join(root, 'tools/migrations')), env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test' };
let jar = '';
const call = async (p, body, cookie = jar) => {
  const res = await worker.fetch(new Request(ORIGIN + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: cookie, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') };
};
const A = (p, b) => call('/api/admin' + p, b), n = (q, ...v) => DB.prepare(q).bind(...v).first('n');
await DB.prepare("INSERT INTO admins (email, name, created_at) VALUES ('boss@example.test', 'Boss', 1)").run();
console.log = () => {}; { const c = (await A('/login/start', { email: 'boss@example.test' })).data.devCode; jar = (await A('/login/verify', { email: 'boss@example.test', code: c })).cookie.split(';')[0]; } console.log = quiet;

// ---------- the read: two requests, summary lines only ----------
const page = (rows) => 'x stats_player = ' + JSON.stringify(rows) + ';', who = (nid, o) => ({ player_id: 'p' + nid, nbhpa_player_id: nid, full_name: 'Nom Inventé', sex: 'm', ranking: 'H9', teams: 'AAA', ...o });
const sample = readFileSync(path.join(root, 'shared/parsers.js'), 'utf8'); assert.match(sample, /stats_player/);
const seen = [], fake = (sk, gk) => ({ delay: 0, sleep: async () => {}, get: async (url, init) => { seen.push([url.replace(/^.*\/sites\//, ''), String(init.body)]); return url.includes('goalies') ? gk : sk; } });
const P = globalThis.LDParsers, keepP = [P.parsePlayers, P.parseGoalies];
P.parsePlayers = (h) => { if (h === 'none') throw new Error('stats_player block not found'); return JSON.parse(h); }; P.parseGoalies = P.parsePlayers;
{
  const r = await globalThis.LDRefresh.readLines(5, 6, 10, fake(JSON.stringify([{ nid: '71', gp: 4, g: 2, a: 1, p: 3, pim: 120 }, { nid: '71', gp: 1, g: 1, a: 0, p: 1, pim: 0 }, { nid: '0', gp: 2, g: 0, a: 0, p: 0, pim: 0 }, { nid: null, gp: 3, g: 3, a: 0, p: 3, pim: 0 }, { nid: '72', gp: 0, g: 0, a: 0, p: 0, pim: 0 }]), 'none'));
  assert.deepEqual(r, { players: [['71', 5, 3, 1, 4, 120], ['0', 2, 0, 0, 0, 0], ['0', 3, 3, 0, 3, 0]], goalies: [] }, 'one line per person; no number: kept for the average; no game: no line');
  assert.deepEqual(seen, [['site_stats_players.php?lang=fr', 'season_id=5&category_id=6&league_id=10'], ['site_stats_goalies.php?lang=fr', 'season_id=5&category_id=6&league_id=10']], 'the public pages, nothing else');
}
[P.parsePlayers, P.parseGoalies] = keepP;

// ---------- the numbers of the leagues ----------
assert.equal((await call('/api/admin/careers', undefined, '')).status, 401); let r = await A('/careers'); assert.deepEqual(r.data, { numbers: { retro: 6796, vintage: 3661, draft: 2433, '3v3-a': 1896, '3v3-b': 1909, '4v4-b': 1913 }, kept: {} });
for (const [b, e] of [[{ league: 'nope', nb_category: 5 }, 'league'], [{ league: 'retro', nb_category: 'x' }, 'nb_no'], [{ league: 'retro', nb_category: 2433 }, 'nb_used']]) assert.equal((await A('/league-nb', b)).data.error, e);
await A('/league-nb', { league: 'vintage', nb_category: '' }); assert.ok(!('vintage' in (await A('/careers')).data.numbers)); assert.equal((await A('/league-nb', { league: 'vintage', nb_category: '3661' })).status, 200);

// ---------- a season is kept, checked, and never replaced by less ----------
const S = {}; for (const [k, b] of [['old', { name: 'Automne 2026', status: 'active', nbhpa_season_id: 4307 }], ['next', { name: 'Hiver 2027', nbhpa_season_id: 4443 }]]) S[k] = (await A('/seasons', b)).data.id;
await A('/seasons/' + S.old, { name: 'Automne 2026', status: 'active', nbhpa_season_id: 4307, nbhpa_playoff_season_id: 4409 });
const list = (nb, cat, players, goalies = []) => ({ nb_season: nb, nb_category: cat, players, goalies }), keep = (lists, s = S.old) => A('/careers', { season_id: s, lists });
const full = [list(4307, 6796, [['71', 10, 12, 8, 20, 120], ['72', 10, 5, 5, 10, 0], ['0', 10, 0, 0, 0, 0]], [['73', 10, 6, 3, 1, 30, 1], ['74', 10, 3, 6, 1, 50, 0]]), list(4409, 6796, [['71', 2, 1, 1, 2, 0], ['72', 2, 0, 0, 0, 0]])];
for (const [l, e, s] of [[full, 'career_season', S.next], [[list(1, 6796, [['71', 1, 0, 0, 0, 0]])], 'career_lists'], [[list(4307, 99, [['71', 1, 0, 0, 0, 0]])], 'career_lists'], [[list(4307, 6796, [['71', 1, 0, 0, -1, 0]])], 'career_lists'], [[list(4307, 6796, [['7x', 1, 0, 0, 0, 0]])], 'career_lists'], [[full[0], full[0]], 'career_lists'], [[list(4307, 6796, [])], 'career_empty'], [[], 'career_empty']]) assert.equal((await keep(l, s)).data.error, e);
assert.equal(await n('SELECT COUNT(*) AS n FROM stat_lines'), 0); r = await keep(full); assert.deepEqual(r.data, { ok: true, lists: 2, kept: [] });
assert.equal(await n('SELECT COUNT(*) AS n FROM stat_lines'), 6, 'no line for a person with no number'); assert.equal(await n('SELECT sk_gp AS n FROM stat_lists WHERE nb_season = 4307'), 30, 'but they count in the average');
assert.equal((await keep([list(4307, 6796, [['71', 1, 0, 0, 0, 0]])])).data.error, 'career_empty', 'a poor answer never replaces good data'); assert.equal(await n("SELECT p AS n FROM stat_lines WHERE nid = '71' AND nb_season = 4307"), 20);
assert.equal((await keep(full)).status, 200, 'the same season again'); assert.equal(await n('SELECT COUNT(*) AS n FROM stat_lines'), 6); assert.equal(await n("SELECT COUNT(*) AS n FROM audit WHERE action = 'career.save'"), 2);

// ---------- the script for the old seasons writes the same thing ----------
const old = { nb_season: 1833, nb_category: 1912, playoffs: 0, season_name: 'Hiver 2023', seq: 202301, name: "LDHML 4vs4 A d'essai", players: [['71', 5, 1, 1, 2, 0], ['0', 5, 4, 4, 8, 0]], goalies: [] };
for (let i = 0; i < 2; i++) for (const q of careerSql(old, 9)) await DB.prepare(q).run();
for (const q of careerSql({ ...old, nb_category: 1911, name: 'LDHML 3vs3 -D-', players: [['71', 2, 1, 0, 1, 0], ['75', 2, 0, 1, 1, 0]] }, 9)) await DB.prepare(q).run();
assert.throws(() => careerSql({ ...old, players: [["1'", 1, 0, 0, 0, 0]] }, 9));

// ---------- the career of a player: one row per season and league, beside the average of the same games ----------
const me = await careerOf(DB, '71'); assert.deepEqual(me.map((x) => [x.season, x.league, x.gp, x.po, x.p, x.exp]), [['Automne 2026', 'retro', 12, 2, 22, 11], ['Hiver 2023', null, 2, 0, 1, 1], ['Hiver 2023', null, 5, 0, 2, 5]], 'the season and its playoffs together, each with its own average');
assert.deepEqual((await careerOf(DB, '73')).map((x) => [x.pos, x.gp, x.w, x.ga, x.exp]), [['g', 10, 6, 30, 40]]); assert.deepEqual(await careerOf(DB, ''), []);
const id = (await A('/people', { name: 'Zoé Inventée', sex: 'f', nid: '71' })).data.id, none = (await A('/people', { name: 'Léo Inventé', sex: 'm' })).data.id;
assert.equal((await A('/people/' + id)).data.career.length, 3, 'a new player has their career at once'); assert.deepEqual((await A('/people/' + none)).data.career, []);

// ---------- the admin pages ----------
const wait = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await new Promise((x) => setTimeout(x, 20)); } throw new Error('timeout: ' + what); };
const html = readFileSync(path.join(root, 'dist-tools/admin/index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + readFileSync(path.join(root, 'dist-tools', x), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const errors = [], vc = new VirtualConsole(), nb = [], asked = []; vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
const w = new JSDOM(html, { runScripts: 'dangerously', url: ORIGIN + '/admin/#/draft/players/' + id, virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
  for (const k of ['TextEncoder', 'TextDecoder', 'DecompressionStream', 'Response', 'Blob', 'Uint8Array', 'ArrayBuffer', 'DataView']) x[k] = globalThis[k];
  x.LDHML_REFRESH_DELAY = 0; x.confirm = (m) => { asked.push(m); return true; }; x.scrollTo = () => {}; x.matchMedia = x.matchMedia || (() => ({ matches: false, addEventListener() {} }));
  x.fetch = async (u, o = {}) => {
    if (/nbhpa/.test(u)) { nb.push(u + ' ' + o.body); const b = new URLSearchParams(String(o.body)), sk = /players/.test(u); return new Response(JSON.stringify(b.get('category_id') === '6796' ? (sk ? [{ nid: '71', gp: b.get('season_id') === '4307' ? 30 : 4, g: 30, a: 10, p: 40, pim: 0 }, { nid: '72', gp: 30, g: 1, a: 1, p: 2, pim: 0 }] : [{ nid: '73', gp: 20, w: 9, l: 9, t: 2, ga: 60, so: 0 }]) : [])); }
    return worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: jar, 'CF-Connecting-IP': '203.0.113.7' } }), env);
  };
} }).window, d = w.document, $ = (q) => d.querySelector(q);
w.LDParsers.parsePlayers = w.LDParsers.parseGoalies = (h) => JSON.parse(h);
await wait(() => $('.cr-t'), 'the career'); { const c = () => [...d.querySelectorAll('.cr-t tbody tr')].filter((y) => !y.hidden).map((y) => y.textContent); assert.equal(c().length, 2, 'one line per season'); assert.match(c()[0], /Automne 2026.*dont 2 PJ en séries12.*221,830,92\+100 %/); assert.match(c()[1], /▸?Hiver 2023 2 ligues7.*0,430,86−50 %/); assert.match($('.cr-t tfoot').textContent, /Total 2 saisons19/);
  $('[data-cr-x]').click(); assert.equal(c().length, 4, 'the leagues of the season open under it'); assert.match(c()[2] + c()[3], /4vs4 A d'essai5.*0,401,00−60 %/); $('[data-cr-x]').click(); assert.equal(c().length, 2); }
w.location.hash = '#/draft/players/' + none; await wait(() => $('.cr-p') && !$('.cr-t'), 'nobody with that number'); assert.match($('.cr-p').textContent, /Il faut le no NBHPA/);
w.location.hash = '#/ligues'; await wait(() => $('[data-lg-row="retro"] [data-cell="n:retro"]'), 'the numbers'); assert.equal($('[data-cell="n:retro"]').textContent, '6796');
w.location.hash = '#/saisons'; await wait(() => $('[data-cr-keep]'), 'the seasons'); assert.equal(d.querySelectorAll('[data-cr-keep]').length, 1, 'not for a season in preparation'); assert.match($('[data-cr-keep]').textContent, /1 ligue/);
$('[data-cr-keep]').click(); assert.match(asked[0], /séries sont-elles terminées/); await wait(() => /Statistiques gardées : 2 listes/.test(($('#wk-toast') || {}).textContent || ''), 'kept'); assert.equal(nb.length, 24, 'six leagues, the season and its playoffs, two pages each'); assert.ok(nb.every((u) => /^https:\/\/admin\.nbhpa\.com\/sites\/site_stats_(players|goalies)\.php/.test(u)));
assert.equal(await n("SELECT p AS n FROM stat_lines WHERE nid = '71' AND nb_season = 4307"), 40); assert.deepEqual(errors, []); w.close();
console.log('careers ok');
process.exit(0);
