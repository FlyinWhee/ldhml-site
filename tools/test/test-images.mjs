// Our own pictures (owner, 2026-12-27; src/images.js): what is taken and refused, the address, who uses them (team, league, draft
// night), the cleaning of what is not used, and the forms of the admin pages. Node 22.5+; run after node build.mjs.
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
const go = (p, body) => worker.fetch(new Request(ORIGIN + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: jar, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
const call = async (p, b) => { const r = await go(p, b); return { status: r.status, data: await r.json(), cookie: r.headers.get('Set-Cookie') }; }, A = (p, b) => call('/api/admin' + p, b), n = (q, ...v) => DB.prepare(q).bind(...v).first('n');
const pic = (kind, seed, size = 400) => { const b = Buffer.alloc(size, seed); Buffer.from({ webp: 'RIFF0000WEBP', png: '\x89PNG\r\n\x1a\n', jpg: '\xff\xd8\xff\xe0', svg: '<svg onload="x()">' }[kind], 'latin1').copy(b); return b.toString('base64'); };

// ---------- the pictures ----------
assert.equal((await A('/images', { data: pic('webp', 1) })).status, 401, 'admins only');
await DB.prepare("INSERT INTO admins (email, name, created_at) VALUES ('boss@example.test', 'Boss', 1), ('old@example.test', 'Old', 1)").run();
console.log = () => {}; { const c = (await A('/login/start', { email: 'boss@example.test' })).data.devCode; jar = (await A('/login/verify', { email: 'boss@example.test', code: c })).cookie.split(';')[0]; } console.log = quiet;
const up = async (...a) => (await A('/images', { data: pic(...a), small: pic(a[0], a[1], 60) })).data.ref, one = await up('webp', 1), two = await up('png', 2), bg = await up('jpg', 3);
for (const r of [one, two, bg]) assert.match(r, /^img\/[0-9a-f]{24}$/); assert.equal(await up('webp', 1), one, 'the same picture is kept once'); assert.equal(await n('SELECT COUNT(*) AS n FROM images'), 3);
for (const [b, e, st] of [[{ data: pic('svg', 1) }, 'image', 400], [{ data: '***' }, 'image', 400], [{}, 'image', 400], [{ data: pic('webp', 9), small: pic('png', 9, 60) }, 'image', 400], [{ data: pic('webp', 9, 1.6e6) }, 'image_big', 413]]) { const r = await A('/images', b); assert.deepEqual([r.status, r.data.error], [st, e]); }
{ const keep = jar; jar = ''; let r = await go('/' + one); assert.deepEqual([r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength], [200, 'image/webp', 400], 'public'); assert.match(r.headers.get('cache-control'), /immutable/);
  r = await go('/' + one + '.s'); assert.equal((await r.arrayBuffer()).byteLength, 60); for (const p of ['/img/' + 'a'.repeat(24), '/img/x', '/img/']) assert.equal((await go(p)).status, 404); jar = keep; }

// ---------- a team, a league, the draft night ----------
const S1 = (await A('/seasons', { name: 'Automne 2026', status: 'active' })).data.id, S2 = (await A('/seasons', { name: 'Hiver 2027', status: 'upcoming' })).data.id;
const mk = async (league, name, abb) => { await A('/teams', { season_id: S2, league, name, abb }); return n('SELECT id AS n FROM teams WHERE season_id = ? AND abb = ?', S2, abb); }, T = await mk('retro', 'Castors', 'CAS'); await mk('draft', 'Hiboux', 'HIB');
const D = {}; for (const l of ['retro', 'draft']) { await A('/drafts', { season_id: S2, league: l }); D[l] = (await A('/drafts?season=' + S2 + '&league=' + l)).data.state.draft; }
const logo = () => n('SELECT logo AS n FROM teams WHERE id = ?', T), rev = (l) => n('SELECT rev AS n FROM drafts WHERE id = ?', D[l].id);
const r0 = await rev('retro'); assert.equal((await A('/teams/' + T, { name: 'Castors', abb: 'CAS', logo: one })).status, 200); assert.equal(await logo(), one); assert.ok(await rev('retro') > r0, 'an open draft page takes it');
await A('/teams/' + T, { patch: true, name: 'Les Castors' }); await A('/teams/' + T, { name: 'Castors', abb: 'CAS' }); assert.equal(await logo(), one, 'not sent: it stays');
for (const bad of ['img/' + 'a'.repeat(24), 'https://example.test/x.png', 'x']) assert.equal((await A('/teams/' + T, { name: 'Castors', abb: 'CAS', logo: bad })).data.error, 'image');
await DB.prepare("UPDATE teams SET logo = '/old.png' WHERE id = ?").bind(T).run(); assert.equal((await A('/teams/' + T, { name: 'Castors', abb: 'CAS', logo: '/old.png' })).status, 200, 'the NBHPA one can stay'); await A('/teams/' + T, { name: 'Castors', abb: 'CAS', logo: null }); assert.equal(await logo(), null); await A('/teams/' + T, { patch: true, logo: one });
assert.equal((await A('/leagues/retro', { season_id: S2, logo: 'img/' + 'a'.repeat(24) })).data.error, 'league_look'); assert.equal((await A('/leagues/retro', { season_id: S2, logo: two })).status, 200);
const lg = (await A('/seasons')).data.leagues; assert.equal(lg[S2].find((l) => l.slug === 'retro').logo, two); assert.notEqual(lg[S1].find((l) => l.slug === 'retro').logo, two, 'the season before keeps its own');
const rd = await rev('draft'); assert.equal((await A('/drafts/' + D.retro.id + '/art', { logo: 'x' })).data.error, 'image'); let r = await A('/drafts/' + D.retro.id + '/art', { logo: two, bg }); assert.deepEqual(r.data.state.art, { logo: two, bg }); assert.ok(await rev('draft') > rd, 'both drafts of the season');
for (const l of ['retro', 'draft']) { const s = (await call('/api/public/draft?k=' + await n('SELECT screen_key AS n FROM drafts WHERE id = ?', D[l].id))).data; assert.deepEqual(s.art, { logo: two, bg }); assert.equal(s.season.draft_logo, undefined); if (l === 'retro') assert.deepEqual([s.league.logo, s.teams[0].logo], [two, one]); }

// what nothing uses goes after a day, at the next upload; an admin who added pictures and leagues can be deleted
await up('webp', 7); await DB.prepare('UPDATE images SET created_at = 5, created_by = 2').run(); await A('/leagues', { season_id: S2, section: 'draft', name: 'Lynx', short: 'Lynx' }); await DB.prepare('UPDATE leagues SET created_by = 2').run();
await up('webp', 8); assert.equal(await n('SELECT COUNT(*) AS n FROM images'), 4, 'three in use, and the new one'); for (const x of [one, two, bg]) assert.equal((await go('/' + x)).status, 200);
assert.equal((await A('/admins/2/delete', {})).status, 200);
env.DEMO = '1'; assert.equal((await A('/images', { data: pic('webp', 9) })).status, 403, 'the demo writes nothing'); delete env.DEMO;

// ---------- the forms ----------
const wait = async (f, what) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((x) => setTimeout(x, 20)); } throw new Error('timeout: ' + what); };
const html = readFileSync(path.join(root, 'dist-tools/admin/index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + readFileSync(path.join(root, 'dist-tools', x), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
const w = new JSDOM(html, { runScripts: 'dangerously', url: ORIGIN + '/admin/#/draft/retro/teams/' + T, virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
  x.localStorage.setItem('ldhml-admin-season', String(S2)); for (const k of ['TextEncoder', 'TextDecoder', 'DecompressionStream', 'Response', 'Blob', 'Uint8Array', 'ArrayBuffer', 'DataView']) x[k] = globalThis[k];
  x.confirm = () => true; x.scrollTo = () => {}; x.matchMedia = x.matchMedia || (() => ({ matches: false, addEventListener() {} }));
  x.fetch = async (u, o = {}) => worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: jar, 'CF-Connecting-IP': '203.0.113.7' } }), env);
} }).window, d = w.document, $ = (q) => d.querySelector(q), submit = (f) => f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
const choose = async (inp, ref) => { w.LDImages.send = async () => { if (!ref) throw new Error('bad'); return { ref }; }; Object.defineProperty(inp, 'files', { value: [{ name: 'x.png' }], configurable: true }); inp.dispatchEvent(new w.Event('change', { bubbles: true })); await new Promise((x) => setTimeout(x, 20)); };   // the sizes need a real browser
await wait(() => $('.wk-crest .crest-own img'), 'the team page'); assert.equal($('.wk-crest img').getAttribute('src'), '/' + one + '.s'); $('.wk-crest').click(); await wait(() => $('[data-edit-team] .pi'), 'the window'); assert.equal($('.pi-p img').getAttribute('src'), '/' + one);
await choose($('.pi [type=file]'), null); assert.ok($('.pi-bad'), 'a bad file says so'); assert.equal($('[data-edit-team] [name=logo]').value, one); await choose($('.pi [type=file]'), two); submit($('[data-edit-team]')); await wait(() => !$('.ta-modal'), 'saved'); assert.equal(await logo(), two);
$('.wk-crest').click(); await wait(() => $('[data-pi-x]'), 'again'); $('[data-pi-x]').click(); submit($('[data-edit-team]')); await wait(() => !$('.ta-modal'), 'removed'); assert.equal(await logo(), null);
w.location.hash = '#/ligues'; await wait(() => $('[data-lg-set="retro"]'), 'the leagues'); await new Promise((x) => setTimeout(x, 150)); $('[data-lg-set="retro"]').click(); await wait(() => $('[data-look="retro"] .pi-add'), 'the look'); assert.equal($('[data-look] [name=logo]:checked').value, two, 'its own logo is one of the choices');
await choose($('.pi-add [type=file]'), one); submit($('[data-look="retro"]')); for (let i = 0; i < 100 && await n("SELECT logo AS n FROM season_leagues WHERE season_id = ? AND league = 'retro'", S2) !== one; i++) await new Promise((x) => setTimeout(x, 20)); assert.equal(await n("SELECT logo AS n FROM season_leagues WHERE season_id = ? AND league = 'retro'", S2), one);
$('.ta-modal .ta-x').click(); w.location.hash = '#/draft/retro/draft'; await wait(() => $('[data-dr="clock-dlg"]'), 'the draft page'); $('[data-dr="clock-dlg"]').click(); await wait(() => $('.dr-art'), 'its pictures'); assert.equal($('[name="dr-bg"]').value, bg);
await choose($('.dr-art .pi-logo [type=file]'), one); $('[data-dr="art"]').click(); await wait(() => !$('.ta-modal'), 'saved'); assert.deepEqual([await n('SELECT draft_logo AS n FROM seasons WHERE id = ?', S2), await n('SELECT draft_bg AS n FROM seasons WHERE id = ?', S2)], [one, bg]);

// ---------- the big screen before the start: the logo of the night, the teams, then their order ----------
{ const scr = async () => { const h = readFileSync(path.join(root, 'dist-tools/draft/index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + readFileSync(path.join(root, 'dist-tools', x), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
    const key = await n('SELECT screen_key AS n FROM drafts WHERE id = ?', D.retro.id), q = new JSDOM(h, { runScripts: 'dangerously', url: ORIGIN + '/draft/#' + key, virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) { x.innerWidth = 1920; x.fetch = async (u) => worker.fetch(new Request(new URL(u, ORIGIN)), env); } }).window;
    await wait(() => q.document.querySelector('.dn-scene'), 'the big screen'); return q; };
  let q = await scr(); assert.equal(q.document.querySelector('.dn-splash-l').getAttribute('src'), '/' + one); assert.match(q.document.querySelector('#main').style.getPropertyValue('--art'), new RegExp(bg)); assert.equal(q.document.querySelectorAll('.dn-line li').length, 1); assert.equal(q.document.querySelector('.dn-line li > i'), null, 'no order yet: no number'); q.close();
  await A('/drafts/' + D.retro.id + '/order', { picks: [{ round: 1, team_id: T }] }); q = await scr(); assert.equal(q.document.querySelector('.dn-line li > i'), null, 'an order that is ready stays in the admin until the start (owner, 2026-12-28)'); q.close();
  await A('/drafts/' + D.retro.id + '/art', {}); q = await scr(); assert.equal(q.document.querySelector('.dn-splash-l'), null); assert.ok(q.document.querySelector('.dn-wait .dn-splash .dn-dia'), 'no logo of the night: the same page, with the league in the diamond'); q.close(); }
assert.deepEqual(errors, []); w.close();
console.log('Images test passed: what is taken, the public address, a team, a league, the draft night, the cleaning, the forms.');
process.exit(0);
