// Leagues made and renamed in the admin (owner, 2026-12-26): a new league starts in a season, a name counts from a season on, the seasons
// before keep theirs; the draft page and the import know the new names; the admin pages. Invented names only. Node 22.5+; run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import worker from '../src/worker.js';
import { makeD1, makeAssets } from './d1-shim.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ORIGIN = 'http://localhost:8787', quiet = console.log;
const DB = await makeD1(path.join(root, 'tools/migrations'));
const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test' };
let jar = '';
const call = async (p, body) => {
  const res = await worker.fetch(new Request(ORIGIN + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: jar, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') };
};
const A = (p, b) => call('/api/admin' + p, b), n = (q, ...v) => DB.prepare(q).bind(...v).first('n');
await DB.prepare("INSERT INTO admins (email, name, created_at) VALUES ('boss@example.test', 'Boss', 1)").run();
console.log = () => {}; { const c = (await A('/login/start', { email: 'boss@example.test' })).data.devCode; jar = (await A('/login/verify', { email: 'boss@example.test', code: c })).cookie.split(';')[0]; } console.log = quiet;
const S = {}; for (const [k, name, status] of [['old', 'Automne 2026', 'active'], ['cur', 'Hiver 2027', 'upcoming'], ['next', 'Été 2027', 'upcoming']]) S[k] = (await A('/seasons', { name, status })).data.id;
const lg = async (season, slug) => (await A('/seasons')).data.leagues[S[season]].find((l) => l.slug === slug), shorts = async (slug) => [await lg('old', slug), await lg('cur', slug), await lg('next', slug)].map((l) => l && l.short);

// ---------- a new name: from a season on ----------
assert.deepEqual(await shorts('vintage'), ['Vintage', 'Vintage', 'Vintage']);
assert.equal((await A('/leagues/vintage', { season_id: S.cur, name: 'Division Ours', short: 'Ours', theme: 'coral', logo: 'dek' })).status, 200);
assert.deepEqual(await shorts('vintage'), ['Vintage', 'Ours', 'Ours'], 'the season before keeps its name, the next one takes the new name');
assert.deepEqual([(await lg('old', 'vintage')).theme, (await lg('next', 'vintage')).theme, (await lg('next', 'vintage')).logo, (await lg('cur', 'vintage')).aka], ['vintage', 'coral', 'dek', ['Vintage', 'Ours']]);
await A('/leagues/vintage', { season_id: S.next, short: 'Lynx' }); assert.deepEqual(await shorts('vintage'), ['Vintage', 'Ours', 'Lynx']);
assert.equal((await lg('next', 'vintage')).name, 'Division Ours', 'only what is sent changes');
await A('/leagues/vintage', { season_id: S.next, short: '' }); assert.deepEqual(await shorts('vintage'), ['Vintage', 'Ours', 'Ours'], 'empty: as in the season before');
await A('/leagues/vintage', { season_id: S.cur, name: 'LDHML Vintage', short: 'Vintage', theme: 'vintage', logo: 'vintage' }); assert.equal(await n("SELECT COUNT(*) AS n FROM season_leagues WHERE COALESCE(name, short, theme, logo) IS NOT NULL"), 0, 'the old name back leaves nothing behind');
await A('/rules', { season_id: S.cur, league: 'draft', salary_cap: 40 }); await A('/leagues/draft', { season_id: S.cur, name: 'Draft Loups 3x3', short: 'Draft Loups' });
assert.equal(await n("SELECT salary_cap AS n FROM season_leagues WHERE season_id = ? AND league = 'draft'", S.cur), 40, 'the rules stay'); await A('/rules', { season_id: S.cur, league: 'draft', salary_cap: 41, patch: true }); assert.equal((await lg('cur', 'draft')).short, 'Draft Loups', 'and a rule keeps the name');
for (const [b, e] of [[{ theme: 'nope' }, 'league_look'], [{ logo: 'nope' }, 'league_look'], [{ short: 'Rétro' }, 'league_exists']]) assert.equal((await A('/leagues/vintage', { season_id: S.cur, ...b })).data.error, e);

// ---------- a new league: it starts in a season ----------
const mk = (o) => A('/leagues', { season_id: S.cur, section: 'draft', name: 'Draft Récré 3x3', short: 'Draft Récré', theme: 'mint', logo: 'draft', ...o });
for (const [o, e] of [[{ name: '', short: '' }, 'league_look'], [{ section: 'x' }, 'league_look'], [{ short: 'Draft Loups' }, 'league_exists'], [{ season_id: 99 }, 'season']]) assert.equal((await mk(o)).data.error, e);
let r = await mk(); assert.deepEqual([r.status, r.data.slug], [201, 'draft-recre']); assert.deepEqual(await shorts('draft-recre'), [undefined, 'Draft Récré', 'Draft Récré'], 'not in the season before');
assert.equal((await mk({ name: 'Players', short: 'Players' })).data.slug, 'players-2', 'never a word of the addresses');
assert.equal((await A('/leagues/players-2/delete', {})).status, 200); assert.equal((await A('/leagues/retro/delete', {})).data.error, 'league_site');
// it works like the others: a team, a player, a rule, a draft; then it cannot be deleted
r = await A('/teams', { season_id: S.cur, league: 'draft-recre', name: 'Castors', abb: 'CAS' }); assert.equal(r.status, 201);
assert.equal((await A('/import/players', { season_id: S.cur, league: 'draft-recre', source: 't', rows: [{ name: 'Zoé Inventée', sex: 'f', pos: 's', salary: 3 }] })).status, 200);
assert.equal((await A('/rules', { season_id: S.cur, league: 'draft-recre', team_m: 4, team_f: 0 })).status, 200);
r = await A('/drafts', { season_id: S.cur, league: 'draft-recre' }); assert.equal(r.status, 200); const st = (await A('/drafts?season=' + S.cur + '&league=draft-recre')).data.state; assert.deepEqual([st.league.name, st.league.theme, st.teams.length, st.players.length, st.players[0].salary], ['Draft Récré 3x3', 'mint', 1, 1, 3]);
const key = await n('SELECT screen_key AS n FROM drafts WHERE id = ?', st.draft.id); await A('/leagues/draft-recre', { season_id: S.cur, name: 'Draft Récré', short: 'Draft Récré' });
r = await call('/api/public/draft?k=' + key + '&rev=' + st.draft.rev); assert.equal(r.data.league.name, 'Draft Récré', 'an open big screen takes the new name');
assert.equal((await A('/leagues/draft-recre/delete', {})).data.error, 'league_used');
await A('/seasons/' + S.old, { name: 'Automne 2026', status: 'archived' }); assert.equal((await A('/leagues/vintage', { season_id: S.old, short: 'X' })).data.error, 'season_archived');
// a captain sees the league as it is in the season of the team
{ const tm = (await A('/teams?season=' + S.cur)).data.teams[0].id, cap = (await A('/captains', { name: 'Zoé Inventée', email: 'zoe@example.test' })).data.id; await A('/access', { captain_id: cap, team_ref: tm }); const keep = jar;
  console.log = () => {}; const c = (await call('/api/captain/login/start', { email: 'zoe@example.test' })).data.devCode; jar = (await call('/api/captain/login/verify', { email: 'zoe@example.test', code: c })).cookie.split(';')[0]; console.log = quiet;
  assert.equal((await call('/api/captain/teams')).data.leagues[S.cur].find((l) => l.slug === 'draft-recre').theme, 'mint'); jar = keep; }

// ---------- the admin pages ----------
const wait = async (f, what) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((x) => setTimeout(x, 20)); } throw new Error('timeout: ' + what); };
const html = readFileSync(path.join(root, 'dist-tools/admin/index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + readFileSync(path.join(root, 'dist-tools', x), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
const w = new JSDOM(html, { runScripts: 'dangerously', url: ORIGIN + '/admin/#/draft/draft-recre/teams', virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
  x.localStorage.setItem('ldhml-admin-season', String(S.cur)); for (const k of ['TextEncoder', 'TextDecoder', 'DecompressionStream', 'Response', 'Blob', 'Uint8Array', 'ArrayBuffer', 'DataView']) x[k] = globalThis[k];
  x.confirm = () => true; x.scrollTo = () => {}; x.matchMedia = x.matchMedia || (() => ({ matches: false, addEventListener() {} }));
  x.fetch = async (u, o = {}) => worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: jar, 'CF-Connecting-IP': '203.0.113.7' } }), env);
} }).window, d = w.document, $ = (q) => d.querySelector(q), row = (s) => $('[data-lg-row="' + s + '"]');
await wait(() => $('.wk-lg') && /Draft Récré/.test($('.wk-lg').textContent) && /Castors/.test($('#main').textContent), 'the address of a new league opens it'); assert.equal(w.location.hash, '#/draft/draft-recre/teams');
w.location.hash = '#/ligues'; await wait(() => row('draft-recre') && /Draft Loups/.test(row('draft').textContent), 'the leagues');
const send = (o) => { const f = $('[data-look]'); for (const k in o) { const c = f.querySelector('[type="radio"][name="' + k + '"][value="' + o[k] + '"]'); if (c) c.checked = true; else f.elements[k].value = o[k]; } f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); };
$('[data-act="league-new"]').click(); assert.equal(d.querySelectorAll('[data-look] [name="theme"]').length, 9); send({ name: 'Division Hiboux', short: 'Hiboux', section: 'teams', theme: 'coral', logo: '' });
await wait(() => row('hiboux') && !$('.ta-modal'), 'made'); assert.match($('#main').textContent, /Ligue créée : Hiboux/); assert.ok(row('hiboux').querySelector('[data-t="coral"]'));
row('vintage').querySelector('[data-lg-set]').click(); await wait(() => $('[data-look="vintage"]'), 'its settings'); assert.equal($('[data-look="vintage"]').elements.short.value, 'Vintage'); assert.equal($('[data-lg-del]'), null, 'a league of the public site is never deleted here');
send({ short: 'Ours' }); await wait(() => /Ours/.test(row('vintage').textContent), 'renamed'); $('.ta-modal .ta-x').click();
row('hiboux').querySelector('[data-lg-set]').click(); await wait(() => $('[data-lg-del="hiboux"]'), 'an empty league can go'); $('[data-lg-del]').click(); await wait(() => !row('hiboux'), 'deleted');
// the public site refresh only knows the leagues of the public site
w.location.hash = '#/config/refresh'; await wait(() => $('[data-rf-lg]'), 'the refresh page'); assert.equal(d.querySelectorAll('[data-rf-lg]').length, 6);
// the season before: the old names, no new league, and the page of the new league gives way to the list
w.location.hash = '#/draft/draft-recre/teams'; await wait(() => /Castors/.test($('#main').textContent), 'back in the new league'); $('[data-go-season="' + S.old + '"]').click();
await wait(() => row('vintage'), 'the leagues of the season before'); assert.equal(w.location.hash, '#/ligues'); assert.equal(row('draft-recre'), null); assert.match(row('vintage').textContent, /Vintage/); assert.equal($('[data-act="league-new"]'), null, 'archived: read only');
// one workbook for the three draft leagues: each finds its own list, by its name now or before
{ const F = w.LDFile, head = ['#', 'JOUEUSE(S)', 'SALAIRE'], sh = (name, title, who) => ({ name, rows: [[title], head, ...who.map((x, i) => [i + 1, x, 3])], widths: [5, 30, 8] });
  const bytes = F.xlsx([sh('D3R LISTE', 'LIGUE DRAFT RÉCRÉ - SAISON #1 - HIVER 2027', ['EVA CINQ', 'FLO SIX', 'GIA SEPT', 'HUA HUIT']), sh('D3C LISTE', 'LIGUE DRAFT - SAISON #18 - HIVER 2027', ['ANNE UN', 'BÉA DEUX', 'CAM TROIS', 'DIA QUATRE'])]);
  $('[data-go-season="' + S.cur + '"]').click(); await wait(() => row('draft-recre'), 'the new season');
  for (const [at, want] of [['draft-recre', /RÉCRÉ/], ['ldhml', /#18/]]) { w.location.hash = '#/draft/' + at + '/import'; await wait(() => $('input[type="file"]') && w.location.hash.includes(at), 'the import page'); const inp = $('input[type="file"]');
    Object.defineProperty(inp, 'files', { value: [{ name: 'x.xlsx', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) }] }); inp.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(() => $('[data-im="compare"]') && want.test($('.im-lists').textContent), 'its list, ' + at); } }
assert.deepEqual(errors, []); w.close();
console.log('Leagues test passed: a new name from a season on, a new league, the draft page, the captains, the admin pages, the import.');
process.exit(0);
