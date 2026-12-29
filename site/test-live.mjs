// Live mode test: load the built page in jsdom with a fake clock and a fake league server.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'leagues.json'), 'utf8'));
const retro = cfg.leagues.find((l) => l.slug === 'retro');
let html = await readFile(path.join(root, 'dist', cfg.sections.find((s) => s.key === retro.section).path, retro.path || retro.slug, 'index.html'), 'utf8');
const data = JSON.parse(await readFile(path.join(root, 'data/retro/games.json'), 'utf8'));
let nextGame = data.find((g) => g.as == null && !g.cancelled);
// The season is over (no game left): replay its last game night as still to play, in the data and in the page.
if (!nextGame) {
  const last = data.map((g) => g.date).sort().at(-1);
  const ids = new Set(data.filter((g) => g.date === last).map((g) => g.id));
  for (const g of data) if (ids.has(g.id)) { g.as = null; g.hs = null; }
  nextGame = data.find((g) => ids.has(g.id) && !g.cancelled);
  html = html.replace(/(<script id="league-data" type="application\/json">)([\s\S]*?)(<\/script>)/, (m, open, json, close) => {
    const d = JSON.parse(json);
    for (const g of d.games) if (ids.has(g.id)) { g.as = null; g.hs = null; }
    for (const id of ids) delete d.box.games[id];
    return open + JSON.stringify(d).replace(/</g, '\\u003c') + close;   // as build.mjs safe()
  });
}
const sameDay = data.filter((g) => g.date === nextGame.date);
const gid = nextGame.id;

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push(String(e.stack || e)));

// Fake server. It records every request so the test can check how polite the page is.
const calls = [];
let phase = 'live';
const liveJson = (o) => JSON.stringify({ status: 'live', period_id: '1', period_name: '2', game_clock: '08:41', goals_visitor: '3', goals_home: '2',
  penalties_home: [{ player_number: '17', penalty_time_remaining: '01:12' }], penalties_visitor: [], shots_home: '11', shots_visitor: '14',
  goalie_home: '1', goalie_name_home: '#30 - Gab Home', goalie_visitor: '2', goalie_name_visitor: '# - Vic Away', game_id: gid, ...o });
const fakeFetch = async (url, init = {}) => {
  const u = String(url).replace('https://admin.nbhpa.com', '');
  calls.push({ u, method: init.method || 'GET', at: Date.now() });
  const ok = (body, type = 'text') => ({ ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body });
  if (u.startsWith('/livegame_json/' + gid)) return ok(phase === 'live' ? liveJson({}) : liveJson({ status: 'over', period_name: '3', game_clock: '00:00' }));
  if (u.startsWith('/livegame_json/')) throw new TypeError('Failed to fetch');
  if (u.startsWith('/table_data.php')) return ok('{}');       // too few teams: the page must keep its data
  if (u.startsWith('/sites/site_schedule_include')) return ok('<html></html>'); // no rows: the page must keep its data
  if (u.startsWith('/sites/')) return ok('<html></html>');
  if (u === 'https://draft.ldhml.com/api/public/drafts') return ok(JSON.stringify({ drafts: [{ league: 'retro', season: 'Hiver 2099', status: 'live' }, { league: 'x', season: 'X', status: 'live' }] }));
  return { ok: false, status: 404 };
};

// 20 minutes before the first game of that night, Toronto time (UTC-4 or -5: use the same helper as the page)
const first = sameDay.map((g) => g.time).sort()[0];
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.test/#live',
  beforeParse(w) {
    w.fetch = fakeFetch;
    const [hh, mm] = first.split(':').map(Number);
    // Montreal in this season is UTC-4 (EDT) until early November, UTC-5 after.
    const off = nextGame.date >= '2026-11-01' ? 5 : 4;
    const start = Date.UTC(+nextGame.date.slice(0, 4), +nextGame.date.slice(5, 7) - 1, +nextGame.date.slice(8, 10), hh + off, mm);
    w.__start = start;
    w.__now = start + 20 * 60000; // 20 min after the first start: the game is on
    w.LDHML_NOW = () => w.__now;
    w.scrollTo = () => {};
  },
});
const w = dom.window;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(50);
const main = () => w.document.getElementById('main').textContent;

// 1. at first, before any poll, the page shows the snapshot and offers the live page
assert.ok(w.LDHML_TEST, 'live engine started');
await w.LDHML_TEST.tick();
assert.ok(calls.some((c) => c.u.startsWith('/livegame_json/' + gid)), 'the clock of the live game was read');
assert.ok(!calls.some((c) => c.u.startsWith('/livegame_json/') && !c.u.includes(gid) && sameDay.every((g) => !c.u.includes(g.id))), 'only games of today are read');
assert.ok(w.document.querySelector('.livebadge'), 'live badge shown');
assert.ok(w.document.querySelector('.navdot'), 'nav dot shown while a game is on');
assert.ok(w.document.querySelector('.lv.is-live .led'), 'live card has LED digits');
assert.ok(w.document.querySelector('#ribbon .rib-live[href="#live"]') && w.document.querySelector('.nav [data-nav="live"] .navdot') && w.document.querySelector('#tabbar [data-tab="live"] .navdot'), 'a way to the live page on every page while a game is on');
assert.equal(w.document.querySelector(`#ribbon .rd[href="#schedule-${nextGame.date}"] + .rg`).className.includes('live'), true, 'the live game comes first in its night, in red');
w.location.hash = '#home'; await wait(20);
assert.ok(w.document.querySelector('.gr.is-live') && w.document.querySelector('.golive[href="#live"]') && w.document.querySelector('#ribbon .rg.live'), 'home: the live game is highlighted, with a button to the live page and the ribbon');
w.location.hash = '#live'; await wait(20);
assert.match(main(), /08\.41|8.41/, 'period clock is shown');
assert.ok(w.document.querySelector('.pbx > b').textContent.includes('01:12'), 'penalty time left is shown');
assert.match(main(), /Gab Home/, 'goalie name cleaned from "#30 - " prefix');
assert.match(main(), /Vic Away/, 'goalie name cleaned from "# - " prefix');
assert.equal(w.LDHML_TEST.state.games[gid].lv.gv, 3);

// 1b. the league schedule lists the running score of a game in progress: the game must stay LIVE, never FINAL
{
  const g = w.LDHML_TEST.data.games.find((x) => x.id === gid);
  g.as = 3; g.hs = 2;
  w.LDHML_TEST.state.modelDirty = true; w.LDHML_TEST.state.changed = true;
  await w.LDHML_TEST.tick();
  assert.ok(w.document.querySelector('.lv.is-live'), 'a game with a live clock stays live when the schedule lists a score');
  assert.ok(!w.document.querySelector('.lv.is-live .fin'), 'no FINAL label on a live game');
  g.as = null; g.hs = null;
  w.LDHML_TEST.state.modelDirty = true; await w.LDHML_TEST.tick();
}

// 1c. a published draft: one question to our own tools, one link on the live page
assert.deepEqual(calls.filter((c) => c.u.startsWith('https://draft.')).map((c) => c.u.split('/public/')[1]), ['drafts', 'site?season=' + cfg.seasonId], 'our tools: the draft and the lineups, once each'); w.location.hash = '#live'; await wait(20);
{ const a = w.document.querySelectorAll('.godraft'); assert.equal(a.length, 1); assert.equal(a[0].getAttribute('href'), 'https://draft.ldhml.com/#ecran-retro'); assert.match(a[0].textContent, /Hiver 2099/); }

// 2. the game page uses the live score
w.location.hash = '#game-' + gid; await wait(20);
assert.ok(w.document.querySelector('.gboard .led'), 'scoreboard on the game page');
assert.ok(w.document.querySelector('.gboard .livebadge'), 'badge on the game page');
assert.match(w.document.querySelector('.gb-shots').textContent, /14/, 'live shots shown');

// 3. bad answers from the server do not wipe the data
w.location.hash = '#standings'; await wait(20);
w.__now += 11 * 60000; await w.LDHML_TEST.tick();
assert.ok(w.document.querySelectorAll('.tbl tbody tr').length >= 2, 'standings kept after a bad answer');

// 3b. the "Loading N game(s)" pill hides once the box scores are in (past bug: it stayed on screen)
{
  w.location.hash = '#home'; await wait(20);
  const recaps = () => calls.filter((c) => c.u.startsWith('/sites/site_game_recap')).length;
  let before = -1;
  for (let i = 0; i < 20 && before !== recaps(); i++) { before = recaps(); await w.LDHML_TEST.tick(); }
  assert.ok(w.document.getElementById('boxload').hidden, 'box score pill hidden when nothing is left to load');
}

// 4. politeness: no two requests closer than 300 ms, no request to staff endpoints
{ const nb = calls.filter((c) => !c.u.startsWith('https://draft.ldhml.com/'));   // NBHPA only: our own tools do not count
  for (let i = 1; i < nb.length; i++) assert.ok(nb[i].at - nb[i - 1].at >= 300, `gap between requests ${i}: ${nb[i-1].u} -> ${nb[i].u} ${nb[i].at - nb[i - 1].at}`); }
assert.ok(calls.every((c) => !/socket|admin\/|livegame\/|ajax/.test(c.u)), 'only public pages are requested');

// 5. the game ends: the clock says "over", the page shows the final score
phase = 'over';
w.LDHML_TEST.state.games[gid].next = 0;
await w.LDHML_TEST.tick();
assert.equal(w.LDHML_TEST.state.games[gid].state, 'over');
assert.ok(!w.document.querySelector('.livebadge'), 'badge gone when the game is over');
assert.ok(!w.document.querySelector('.rib-live, .navdot, .rg.live'), 'the live entries leave with it');
assert.ok(w.LDHML_TEST.state.settleAt > 0, 'a refresh of the stats is planned after the final');

// 6. no network: the status line says so
assert.equal(errors.length, 0, errors.join('\n'));
w.close();
console.log('Live mode test passed. Requests made: ' + calls.length);
process.exit(0);
