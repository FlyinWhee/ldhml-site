// Smoke test: load the built page in jsdom, visit every route, follow every internal link.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const slug = process.argv[2] || 'retro';
const cfg = JSON.parse(await readFile(path.join(root, 'leagues.json'), 'utf8'));
const lgc = cfg.leagues.find((l) => l.slug === slug);
const rel = cfg.sections.find((s) => s.key === lgc.section).path + '/' + (lgc.path || lgc.slug);
// Retro: a champion picked in the tools (leagues.json "champions"), to test the card; the other leagues have none.
// A league that already has a champion in leagues.json keeps it.
const html0 = await readFile(path.join(root, 'dist', rel, 'index.html'), 'utf8'), had = (html0.match(/"champion":"([^"]+)"/) || [])[1];
const champId = had || (slug === 'retro' ? JSON.parse(await readFile(path.join(root, 'data', slug, 'teams.json'), 'utf8')).at(-1).id : null);
const html = html0.replace('"champion":null', JSON.stringify({ champion: champId }).slice(1, -1));
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push(String(e.stack || e)));
vc.on('error', (e) => errors.push(String(e)));

// The clock of the test: noon of the next game night of the data (or the day after the last game), so the result does not depend on today.
const D0 = JSON.parse(html.match(/<script id="league-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const everyGame = [...D0.games, ...(D0.po?.games ?? [])];
const isFinal = (g) => g.as != null && g.hs != null;
const openDays = everyGame.filter((g) => !isFinal(g) && !g.cancelled).map((g) => g.date).sort();
const doneDays = everyGame.filter(isFinal).map((g) => g.date).sort();
const today = openDays[0] ?? new Date(Date.parse(doneDays.at(-1) + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
const now = Date.parse(today + 'T17:00:00Z');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.test/' + rel + '/', beforeParse(win) { win.LDHML_NOW = () => now; } });
const w = dom.window;
w.scrollTo = () => {};
const wait = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const go = async (hash) => { w.location.hash = hash; await wait(); };
const main = () => w.document.getElementById('main').textContent;
const hrefs = () => [...w.document.querySelectorAll('#app a[href^="#"]')].map((a) => a.getAttribute('href'));

await wait(50);
const data = JSON.parse(w.document.getElementById('league-data').textContent);

// 1. every top-level route renders something
const seen = new Set();
for (const h of ['#home', '#standings', '#schedule', '#players', '#goalies', '#leaders', '#live', '#teams']) {
  await go(h);
  assert.ok(main().length > 200, `${h} rendered too little`);
  hrefs().forEach((x) => seen.add(x));
}
// 1b. calendar: one night at a time. Every night of the season (and playoffs) is in the strip and lists all its games.
await go('#schedule');
const nights = [...new Set(everyGame.map((g) => g.date))].sort();
assert.deepEqual([...w.document.querySelectorAll('.nt')].map((a) => a.getAttribute('href')), nights.map((n) => '#schedule-' + n), 'the strip has every game night');
assert.equal(w.document.querySelector('.nt[aria-current]').getAttribute('href'), '#schedule-' + (openDays[0] ?? nights.at(-1)), 'the calendar opens on the next night');
for (const n of nights) {
  await go('#schedule-' + n);
  assert.equal(w.document.querySelectorAll('#main .gr').length, everyGame.filter((g) => g.date === n).length, 'every game of ' + n);
  hrefs().forEach((x) => seen.add(x));
}
await go('#schedule');
w.document.querySelector(`[data-set="sched.team=${data.teams[0].id}"]`).click(); await wait();
assert.ok([...w.document.querySelectorAll('#main .gr')].every((a) => a.textContent.includes(data.teams[0].abb)), 'team filter of the calendar');
w.document.querySelector('[data-set="sched.team="]').click(); await wait();
// 1c. ribbon: on every page; the last night with scores, then the next one
for (const h of ['#home', '#standings']) { await go(h); assert.ok(w.document.querySelectorAll('#ribbon .rg').length >= 1, 'ribbon on ' + h); }
const ribDays = [...w.document.querySelectorAll('#ribbon .rd')].map((a) => a.getAttribute('href').slice(10));
assert.ok(ribDays.includes(doneDays.filter((x) => x < today).at(-1)), 'ribbon shows the last night');
if (openDays.length) assert.equal(w.document.querySelector('#ribbon .rd.nx').getAttribute('href'), '#schedule-' + openDays[0], 'ribbon marks the next night');
const nightsAll = new Set([...data.games, ...((data.po && data.po.games) || [])].map((g) => g.date));
assert.equal(ribDays.length, nightsAll.size, 'ribbon holds every night');
assert.equal(w.document.querySelectorAll('#ribbon button[data-rib]').length, 2, 'ribbon has an arrow at each end');
{ const sc = w.document.querySelector('#ribbon .rib-sc'); let by = 0; sc.scrollBy = (o) => { by = o.left; }; Object.defineProperty(sc, 'clientWidth', { value: 1000 });
  w.document.querySelector('[data-rib="1"]').click(); assert.ok(by > 0, 'right arrow moves the ribbon'); w.document.querySelector('[data-rib="-1"]').click(); assert.ok(by < 0, 'left arrow moves it back'); }
// 1e. the champion: a card on the home and playoffs pages that opens the team page, a chip on that team page; nothing without one
await go('#home');
if (champId) {
  assert.ok(w.document.querySelector('#main a.champ[href="#team-' + champId + '"]'), 'champion card on the home page');
  if (D0.po) { await go('#playoffs'); assert.ok(w.document.querySelector('#main a.champ'), 'champion card on the playoffs page'); }
  await go('#team-' + champId); assert.ok(w.document.querySelector('#main .champ-chip'), 'champion chip on its team page');
  await go('#team-' + D0.teams[0].id); assert.ok(D0.teams[0].id === champId || !w.document.querySelector('#main .champ-chip'), 'no chip on another team');
} else assert.ok(!w.document.querySelector('#main .champ'), 'no champion: no card');
// 1d. "#teams" (old links) opens the standings, which are the team list
await go('#teams');
assert.equal(w.document.querySelectorAll('#main .tbl tbody tr').length, data.teams.length, 'the standings list every team');
assert.ok([...w.document.querySelectorAll('#main .tbl tbody tr')].every((tr) => tr.querySelector('a.tchip[href^="#team-"]') && tr.querySelector('a.tl[href^="#team-"]')), 'a team row has its chip and its name, both links');
// 2. every team and every person page renders
for (const t of data.teams) { await go('#team-' + t.id); assert.ok(main().toLowerCase().includes(t.name.toLowerCase()), `team page ${t.name}`); hrefs().forEach((x) => seen.add(x)); }
// People have our own ids (registry/people.json). One person can have several NBHPA player_id rows: they are one person.
const rowsAll = [...data.players, ...data.goalies];
const uidOf = (p) => data.ids.nids[p.nid];
assert.deepEqual(rowsAll.filter((p) => !uidOf(p)).map((p) => p.name), [], 'every person has an id of ours (run "npm run registry")');
const ids = new Set(rowsAll.map(uidOf));
for (const id of ids) {
  await go('#player-' + id);
  const name = rowsAll.find((p) => uidOf(p) === id).name;
  assert.ok(main().toLowerCase().includes(name.toLowerCase().replace(/\s+/g, ' ')), `player page ${name}`);
  hrefs().forEach((x) => seen.add(x));
}
// an old link with an NBHPA player_id still opens the person
await go('#player-' + data.players[0].id);
assert.ok(main().toLowerCase().includes(data.players[0].name.toLowerCase().replace(/\s+/g, ' ')), 'old player_id link opens the person');
// skater lines per person (rows of one person added together)
const merged = {};
for (const p of data.players) {
  const m = merged[uidOf(p)] ??= { id: uidOf(p), name: p.name, teams: [], rows: 0, gp: 0, g: 0, a: 0 };
  p.teams.forEach((a) => { if (!m.teams.includes(a)) m.teams.push(a); });
  m.rows++; m.gp += p.gp; m.g += p.g; m.a += p.a;
}
// 2b. every game page renders (played games show a box score)
for (const g of data.games) {
  await go('#game-' + g.id);
  assert.ok(main().length > 100, `game page ${g.id}`);
  if (data.box.games[g.id]) {
    assert.ok(w.document.querySelector('.gboard .led'), `scoreboard digits on game ${g.id}`);
    assert.ok(w.document.querySelectorAll('.boxes .tbl').length >= 2, `box score tables on game ${g.id}`);
  }
  hrefs().forEach((x) => seen.add(x));
}
// 2c. the playoffs (D.po, a playoff season in leagues.json): their page, their games, the regular numbers untouched
const poGames = data.po?.games ?? [];
if (data.po) {
  await go('#playoffs');
  assert.ok(main().length > 100, '#playoffs renders');
  hrefs().forEach((x) => seen.add(x));
  for (const g of poGames) {
    await go('#game-' + g.id);
    assert.ok(w.document.querySelector('.gboard .potag'), `playoff game ${g.id} carries the playoff label`);
    hrefs().forEach((x) => seen.add(x));
  }
  if (poGames.length) {
    // every team of a playoff game is a team of the season (the refresh maps the new NBHPA team ids)
    const tids = new Set(data.teams.map((t) => t.id));
    assert.deepEqual(poGames.flatMap((g) => [g.away, g.home]).filter((id) => !tids.has(id)), [], 'playoff teams are the season teams');
    assert.ok(w.document.querySelector('.nav a[href="#playoffs"]'), 'the nav has a playoffs link');
    // the regular standings count only regular games
    await go('#standings');
    const gpSum = data.teams.reduce((n, t) => n + t.gp, 0);
    assert.ok(gpSum <= data.games.filter((g) => g.as != null).length * 2, 'standings games are regular games only');
    // the calendar says which nights are playoff nights
    await go('#schedule');
    assert.equal(w.document.querySelectorAll('.nt.po').length, new Set(poGames.map((g) => g.date)).size, 'calendar: every playoff night labelled');
    await go('#schedule-' + poGames[0].date);
    assert.ok(/Séries/.test(w.document.querySelector('.ntag').textContent) && w.document.querySelector('.night1 a[href="#playoffs"]'), 'a playoff night says so and links to the playoff page');
  }
} else assert.ok(!w.document.querySelector('.nav a[href="#playoffs"]'), 'no playoffs link without playoffs');
// 2c-2. season or playoffs: one switch at the top of the team, player and Stats pages; the two are never on the page together
if (poGames.some((g) => g.as != null)) {
  const press = async (v) => { w.document.querySelector(`[data-set="comp.v=${v}"]`).click(); await wait(); };
  const poG = poGames.find((g) => g.as != null && data.po.box.games[g.id]);
  await go('#team-' + poG.away);
  const mine = (list) => list.filter((g) => g.away === poG.away || g.home === poG.away).length;
  assert.ok(w.document.querySelector('[data-set="comp.v=all"][aria-pressed="true"]'), 'during the playoffs a team page starts with the total');
  assert.equal(w.document.querySelectorAll('.tg').length, mine(data.games) + mine(poGames), 'team page, total: every game');
  const gpOf = () => Object.fromEntries([...w.document.querySelectorAll('.p-roster tbody tr')].map((tr) => [tr.querySelector('a').getAttribute('href') + tr.closest('[data-keepx]').dataset.keepx, +tr.children[1].textContent]));
  const tot = gpOf();
  await press('season'); const se = gpOf(); await press('po'); const pl = gpOf();
  assert.ok(Object.keys(tot).length && Object.keys(tot).every((k) => tot[k] === (se[k] || 0) + (pl[k] || 0)), 'team page: games of the total = season + playoffs, for each person');
  await press('season');
  assert.equal(w.document.querySelectorAll('.tg').length, mine(data.games), 'team page, season: the season games only');
  assert.ok(!w.document.querySelector('.p-roster [data-scope]'), 'team page: no substitute-games switch (every number is for this team)');
  const reg = w.document.querySelector('[data-set="team.group=reg"]'), sub = w.document.querySelector('[data-set="team.group=sub"]');
  if (reg && sub) {
    const names = () => [...w.document.querySelectorAll('.p-roster tbody a.tl')].map((a) => a.getAttribute('href'));
    const a = names(); sub.click(); await wait(); const b = names();
    assert.ok(a.length && b.length && !a.some((x) => b.includes(x)), 'regulars and substitutes are two separate lists');
    w.document.querySelector('[data-set="team.group=reg"]').click(); await wait();
  }
  await press('po');
  assert.equal(w.document.querySelectorAll('.tg').length, mine(poGames), 'team page, playoffs: the playoff games only');
  const one = data.po.box.games[poG.id].t.flatMap((x) => x.sk).map((x) => data.ids.pids[x[0]]).find((u) => ids.has(u));   // somebody with season numbers too
  await go('#player-' + one); hrefs().forEach((x) => seen.add(x));
  const logDates = () => [...w.document.querySelectorAll('.pmain .tbl tbody a[href^="#game-"]')].map((a) => a.getAttribute('href').slice(6));
  assert.ok(logDates().length && logDates().every((id) => poGames.some((g) => g.id === id)), 'player page follows the choice: playoff games only');
  // the total of a person = season + playoffs (tiles: games, goals, assists, points)
  const tiles = () => [...w.document.querySelectorAll('.pside .tiles .led')].map((x) => Number(x.getAttribute('aria-label')));
  const pkind = [...w.document.querySelectorAll('.pside .tiles dt')].slice(0, 4).map((x) => x.textContent).join();
  const tp = tiles(); await press('season'); const ts = tiles(); await press('all'); const ta = tiles();
  if (ta.length === 4 && ts.length === 4 && tp.length === 4) assert.deepEqual(ta, ts.map((x, i) => x + tp[i]), 'player page: total = season + playoffs');
  // "Ta saison" (home, "C'est moi"): the season and the playoffs, both, each with its label
  const meClick = async (v) => { const b = w.document.createElement('button'); b.setAttribute('data-me', v); w.document.getElementById('main').append(b); b.click(); await wait(); };
  await meClick(one); await go('#home');
  const grp = [...w.document.querySelectorAll('.myse .myse-c')], led = (g) => [...g.querySelectorAll('.led')].map((x) => Number(x.getAttribute('aria-label')));
  assert.equal(grp.length, 2, '"Ta saison": two groups, the season and the playoffs');
  const kind = (g) => [...g.querySelectorAll('dt')].map((x) => x.textContent).join();
  if (ts.length === 4 && tp.length === 4 && kind(grp[0]) === pkind) assert.deepEqual([led(grp[0]), led(grp[1])], [ts, tp], '"Ta saison": the season numbers, then the playoff numbers');
  await meClick('');
  await go('#players'); assert.ok(!w.document.querySelector('[data-set="comp.v=all"]') && w.document.querySelector('[data-set="comp.v=season"][aria-pressed="true"]'), 'Stats: no total, the season instead');
  await press('po');
  for (const h of ['#players', '#goalies', '#leaders']) { await go(h); assert.ok(main().length > 100 && w.document.querySelector('[data-set="comp.v=po"][aria-pressed="true"]'), h + ' shows the playoffs'); }
  await press('season');
  await go('#player-' + one);
  assert.ok(logDates().every((id) => !poGames.some((g) => g.id === id)), 'back to the season');
}
// 2d. menus: five tabs on phones, the same in the header (with "Séries" during the playoffs); stats are one page with three segments
assert.deepEqual([...w.document.querySelectorAll('#tabbar a')].map((a) => a.getAttribute('href')), ['#home', '#live', '#schedule', ...(poGames.length ? ['#playoffs'] : []), '#standings', '#leaders', '#me'], 'phone tabs, with Séries during the playoffs');
assert.deepEqual([...w.document.querySelectorAll('.nav a')].map((a) => a.getAttribute('href')).filter((h) => h !== '#playoffs'), ['#home', '#live', '#schedule', '#standings', '#leaders', '#me'], 'header links');
for (const h of ['#leaders', '#players', '#goalies']) {
  await go(h);
  assert.equal(w.document.querySelector('#main .seg [aria-current]').getAttribute('href'), h, 'the segment of ' + h + ' is marked');
  assert.equal(w.document.querySelector('#tabbar [aria-current]').getAttribute('href'), '#leaders', 'Stats is marked on ' + h);
}
// 2d-2. the home page stays short (owner, 2026-12-15): two game nights at most, no standings, no leaders
{
  await go('#home');
  const secs = [...w.document.querySelectorAll('.home > .nsec')];
  assert.ok(secs.length >= 1 && secs.length <= 2, 'home: one or two nights');
  assert.ok(!w.document.querySelector('.home .tbl, .home ol'), 'home: no table, no ranking');
  assert.ok(secs.every((s) => s.querySelector('.gr') && s.querySelector('.sec-h a[href^="#schedule-"]')), 'each night has its games and a link to the night');
}
// 2e. "C'est moi": the visitor picks a player; the home page, the tab and the rows of that person follow. Nothing is sent.
{
  await go('#home');
  assert.ok(w.document.querySelector('.meban a[href="#me"]') && !w.document.getElementById('who'), 'home: a small banner to "Moi", not the picker');
  w.document.querySelector('[data-mehide]').click(); await wait();
  assert.ok(!w.document.querySelector('.meban') && w.localStorage.getItem('ldhml-me-hide') === '1', 'the banner closes and stays closed');
  await go('#player-' + uidOf(data.players[0]));
  assert.ok(!w.document.querySelector('#main [data-me]'), 'no link button on the player pages');
  await go('#me');
  const inp = w.document.getElementById('who');
  assert.ok(inp, 'no player yet: the picker');
  const p = data.players[0], id = uidOf(p);
  inp.value = p.name; inp.dispatchEvent(new w.Event('input', { bubbles: true })); await wait();
  w.document.querySelector(`[data-me="${id}"]`).click(); await wait();
  assert.equal(JSON.parse(w.localStorage.getItem('ldhml-me')).id, id, 'the choice is kept in this browser');
  assert.ok(w.document.querySelector('.mebtn') && main().toLowerCase().includes(p.name.toLowerCase().replace(/\s+/g, ' ')), '"Moi" is now the page of that person, with the unlink button');
  assert.ok(w.document.querySelector('#tabbar .av'), 'the tab shows the initials');
  await go('#home');
  assert.ok(w.document.querySelector('.mestrip a[href="#me"]') && !w.document.getElementById('who'), 'the home page starts with the player');
  await go('#players');
  assert.ok(w.document.querySelector(`tr.me a[href="#player-${id}"]`), 'the row of the player is marked');
  await go('#me');
  w.document.querySelector('.mebtn').click(); await wait();
  assert.equal(w.localStorage.getItem('ldhml-me'), null, 'the button drops the choice');
  assert.ok(w.document.getElementById('who'), '"Moi" shows the picker again');
  await go('#home');
  assert.ok(!w.document.querySelector('.meban'), 'a closed banner does not come back');
}
// 2f. calendar file: one event per game to play, in UTC
if (openDays.length) {
  let blob = null;
  w.URL.createObjectURL = (b) => { blob = b; return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = () => {};
  await go('#schedule');
  w.document.querySelector('[data-ics="all"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait();
  const txt = await new Promise((ok) => { const fr = new w.FileReader(); fr.onload = () => ok(fr.result); fr.readAsText(blob); });
  assert.equal((txt.match(/BEGIN:VEVENT/g) || []).length, everyGame.filter((g) => !isFinal(g) && !g.cancelled).length, 'one event per game to play');
  assert.ok(/DTSTART:\d{8}T\d{6}Z\r\n/.test(txt) && /UID:game-\d+@ldhml\.com/.test(txt), 'events have a UTC start and a stable id');
}
// 3. every internal link found on any page points to a page that exists
const known = new Set(data.teams.map((t) => 'team-' + t.id));
data.games.forEach((g) => known.add('game-' + g.id));
poGames.forEach((g) => known.add('game-' + g.id));
ids.forEach((i) => known.add('player-' + i));
// people seen only in the playoffs have a page too
const poFile = data.po ? JSON.parse(await readFile(new URL(`../data/${data.league.slug}/playoffs.json`, import.meta.url), 'utf8')) : { players: [], goalies: [] };
for (const i of new Set([...poFile.players, ...poFile.goalies].map((p) => data.ids.nids[p.nid]).filter(Boolean))) if (!ids.has(i)) { await go('#player-' + i); assert.ok(!/introuvable/i.test(main()), 'playoff-only person ' + i); known.add('player-' + i); }
['home', 'standings', 'schedule', 'players', 'goalies', 'leaders', 'live', 'me', ...nights.map((n) => 'schedule-' + n)].forEach((r) => known.add(r));
if (data.po) known.add('playoffs');
const broken = [...seen].filter((h) => !known.has(h.slice(1)));
assert.deepEqual(broken, [], 'broken internal links: ' + broken.join(', '));

// 4. checks that hold for every league
assert.equal(w.document.documentElement.getAttribute('data-league'), data.league.theme, 'theme attribute follows the league');
await go('#home');
assert.ok(w.document.getElementById('top').textContent.includes(data.league.short), 'brand shows the league name');
const menu = [...w.document.querySelectorAll('.lgsw-m a[data-t]')];
assert.equal(menu.length, cfg.leagues.length, 'the league menu lists every league of every section');
assert.equal(menu.find((a) => a.getAttribute('aria-current')).getAttribute('href'), '../../' + rel + '/', 'the menu marks the current league');
assert.equal(w.document.querySelectorAll('.lgsw-m a').length, cfg.leagues.length, 'the menu lists every league, and nothing else');
assert.ok(w.document.querySelector('.lgsw-m a[aria-current="page"]'), 'the menu marks this league');
assert.ok(data.registry.every((l) => l.path && cfg.leagues.find((c) => c.slug === l.slug).section === lgc.section), 'the menu lists only the leagues of this section');
assert.ok(w.document.querySelector('#foot a[href="../../"]') && w.document.querySelector('#foot [data-lang]'), 'the footer has LDHML.com (the entry page) and the language');
// a person with several NBHPA player_id rows in this league is listed once
await go('#players');
w.document.querySelector('[data-scope="all"]') && w.document.querySelector('[data-scope="all"]').click(); await wait();
for (const m of Object.values(merged).filter((x) => x.rows > 1)) {
  const n = [...w.document.querySelectorAll('.tbl tbody tr')].filter((tr) => tr.querySelector(`a[href="#player-${m.id}"]`)).length;
  assert.equal(n, 1, m.name + ' is listed once');
}
w.document.querySelector('[data-scope="main"]') && w.document.querySelector('[data-scope="main"]').click(); await wait();
// main team: most games (skater + goalie), a tie goes to the team of the latest game. The section pages use the same rule (site/people.mjs).
{
  const dateOf = Object.fromEntries(data.games.map((g) => [g.id, g.date]));
  const per = {};
  for (const [gid, b] of Object.entries(data.box.games)) {
    if (!dateOf[gid] || b.t.length !== 2) continue;
    for (const side of b.t) for (const r of [...side.sk, ...side.gk]) {
      const u = data.ids.pids[r[0]]; if (!u) continue;
      const z = ((per[u] ??= {})[side.id] ??= { gp: 0, last: '' }); z.gp++; if (dateOf[gid] > z.last) z.last = dateOf[gid];
    }
  }
  for (const [u, byTeam] of Object.entries(per)) {
    const ids = Object.keys(byTeam).sort((a, b) => byTeam[b].gp - byTeam[a].gp || byTeam[b].last.localeCompare(byTeam[a].last));
    if (ids.length < 2 || (byTeam[ids[0]].gp === byTeam[ids[1]].gp && byTeam[ids[0]].last === byTeam[ids[1]].last)) continue;
    await go('#player-' + u);
    const main = w.document.querySelector('.pteams a.is-main');
    assert.equal(main && main.getAttribute('href'), '#team-' + ids[0], `main team of ${u} (most games, then latest game)`);
    assert.ok(w.document.querySelector('.pteams a') === main && main.nextElementSibling && main.nextElementSibling.classList.contains('also'), `main team of ${u} comes first, then "SUB:"`);
  }
}
// cross links: the section profile of the person
const cross = [...ids].find((k) => data.ids.who[k]?.lg.length) || [...ids].find((k) => data.ids.who[k]);
await go('#player-' + cross);
assert.ok(w.document.querySelector(`.pxl a[href="../#player-${cross}"]`), 'player page links to the section profile');
for (const x of data.ids.who[cross].lg) {
  const l = data.registry.find((r) => r.slug === x.slug);
  assert.ok(w.document.querySelector(`.pxl .lgb-l[href="../${l.path}/#player-${cross}"]`), 'league badge opens the person in the other league');
}
for (const k of data.ids.who[cross].xs) assert.ok(w.document.querySelector(`.pxl a[href="../../${data.sections[k].path}/#player-${cross}"]`), 'player page links to the other section');
await go('#standings');
const lead = [...data.teams].sort((x, y) => x.pos - y.pos)[0];
assert.ok(w.document.querySelector('.tbl tbody tr').textContent.toLowerCase().includes(lead.name.toLowerCase()), 'standings start with the leader');
assert.ok(![...w.document.querySelectorAll('a')].some((a) => /cphjoliette/.test(a.href)), 'no link to the old site');

// 4b. names: no all-capital team or player name is left (acronyms of 1 to 3 letters and words without vowels are allowed)
const teamNames = [...w.document.querySelectorAll('#main .tbl .tcell a.tl')].map((x) => x.textContent);
assert.equal(teamNames.length, data.teams.length);
for (const n of teamNames) assert.ok(!/^[A-ZÀ-Ý][A-ZÀ-Ý ]{3,}$/.test(n) || !/[AEIOUY]/.test(n.replace(/ /g, '')), 'team name still in capitals: ' + n);
// 4c. one dark look: no theme switch (owner, December 2026)
assert.ok(!w.document.querySelector('[data-theme-toggle]'), 'no theme switch');
// 4d. goal tooltip on the timeline of a played game with goals
const gp = data.games.find((g) => data.box.games[g.id] && data.box.games[g.id].goals.length);
await go('#game-' + gp.id);
const goal = w.document.querySelector('.timeline g.goal');
assert.ok(goal && goal.getAttribute('data-tip-who'), 'timeline goals carry tooltip data');
goal.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true })); await wait();
const tip = w.document.querySelector('.tip');
assert.ok(tip && !tip.hidden && /\d/.test(tip.textContent) && tip.textContent.includes(goal.getAttribute('data-tip-who')), 'tooltip shows scorer and time');
goal.dispatchEvent(new w.MouseEvent('mouseout', { bubbles: true })); await wait();
assert.ok(w.document.querySelector('.tip').hidden, 'tooltip hides');

// 5. Retro-only checks (numbers from the supplied data)
if (slug === 'retro') {
await go('#standings');
const firstRow = w.document.querySelector('.tbl tbody tr').textContent;
assert.ok(/Ghostbusters/.test(firstRow), 'Ghostbusters lead the standings');
await go('#players');
const rows = w.document.querySelectorAll('.tbl tbody tr').length;
assert.equal(rows, Object.keys(merged).length, 'all skaters listed, once per person');

// 5. interactions: sort, filter, language, search
w.document.querySelector('[data-sort="players|g|desc"]').click(); await wait();
const maxG = Math.max(...data.players.map((p) => p.g));
const topNames = data.players.filter((p) => p.g === maxG).map((p) => p.name.toLowerCase());
const firstName = w.document.querySelector('.tbl tbody tr').textContent.toLowerCase();
assert.ok(topNames.some((n) => firstName.includes(n)), 'sort by goals works (first row should be one of: ' + topNames.join(', ') + ')');
const q = w.document.getElementById('pq'); q.value = 'lévesque'; q.dispatchEvent(new w.Event('input', { bubbles: true })); await wait();
assert.equal(w.document.querySelectorAll('.tbl tbody tr').length, 2, 'accent-insensitive name filter finds both Lévesques');
w.document.querySelector('[data-set="players.sex=f"]').click(); await wait();
assert.equal(w.document.querySelectorAll('.tbl tbody tr').length, 2, 'women filter keeps both');
w.document.querySelector('[data-search]').click(); await wait();
assert.ok(!w.document.getElementById('ov').hidden, 'the search panel opens');
const gs = w.document.getElementById('gs'); gs.value = 'gagnon'; gs.dispatchEvent(new w.Event('input', { bubbles: true })); await wait();
assert.ok(w.document.querySelector('.gs-item') && /Martin Gagnon/.test(w.document.querySelector('.gs-item').textContent), 'global search finds a player');
w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait();
assert.ok(w.document.getElementById('ov').hidden, 'Escape closes the search');
assert.ok(/Classement/.test(w.document.getElementById('top').textContent), 'French is the default language');
assert.equal(w.document.documentElement.lang, 'fr');
w.document.querySelector('[data-lang]').click(); await wait();
assert.ok(/Standings/.test(w.document.getElementById('top').textContent), 'language toggle switches nav to English');
assert.equal(w.document.documentElement.lang, 'en');
// player page shows the game log; totals match the season stats
const jobin = data.players.find((p) => p.name === 'Michael Jobin');
await go('#player-' + jobin.id);
assert.ok(w.document.querySelectorAll('.tbl tbody tr').length === 2 || w.document.querySelectorAll('.tbl tbody tr').length >= 2, 'game log rows');
const foot = [...w.document.querySelectorAll('.tbl tfoot td')].map((td) => td.textContent.trim());
assert.ok(foot.includes(String(jobin.g)) && foot.includes(String(jobin.p)), 'game log totals equal season goals and points: ' + foot.join('|'));
assert.match(w.document.querySelector('.kick .no').textContent, /#\d/, 'jersey number shown');
assert.ok(![...w.document.querySelectorAll('a')].some((a) => /cphjoliette/.test(a.href)), 'no link to the old site');
// game page content
await go('#game-2539180');
assert.ok(/BELLEROSE|Bellerose/.test(main()), 'scorers on the game page');
assert.ok(w.document.querySelector('.timeline svg circle'), 'goal timeline drawn');
await go('#nonsense'); assert.ok(main().length > 200, 'unknown hash falls back to home');
await go('#team-999'); assert.ok(/introuvable|not found/i.test(main()), 'unknown team shows not-found page');

// 6. main team / all teams scope
await go('#players');
w.document.querySelector('[data-set="players.sex="]').click(); await wait();
const pq2 = w.document.getElementById('pq'); pq2.value = ''; pq2.dispatchEvent(new w.Event('input', { bubbles: true })); await wait();
const gsx = w.document.getElementById('gs'); gsx.value = ''; gsx.dispatchEvent(new w.Event('input', { bubbles: true })); await wait();
const rowOf = (name) => [...w.document.querySelectorAll('.tbl tbody tr')].find((tr) => tr.textContent.includes(name));
// cells by column title: the order of the columns can change
const cells = (tr) => { const heads = [...tr.closest('table').querySelectorAll('thead th')].map((h) => h.textContent.trim()); return Object.fromEntries([...tr.children].map((c, i) => [heads[i], c.textContent.trim()])); };
const GP = 'GP', G = 'G', TEAMS = 'Teams';   // the page is in English here
assert.ok(w.document.querySelector('.sw[data-scope="all"][aria-checked="false"]'), 'main team is the default scope');
// a skater who played for several teams (the data decides who)
const multi = Object.values(merged).filter((x) => x.teams.length > 1).sort((x, y) => y.gp - x.gp)[0];
if (multi) {
  const mrow = rowOf(multi.name);
  assert.ok(mrow && /sub/i.test(cells(mrow)[TEAMS]), 'main team shown first, other teams tagged');
  assert.ok(Number(cells(mrow)[GP]) <= multi.gp, 'main team games do not exceed league games');
  w.document.querySelector('[data-scope="all"]').click(); await wait();
  const mrow2 = rowOf(multi.name);
  assert.equal(cells(mrow2)[GP], String(multi.gp), multi.name + ': games in the league');
  assert.equal(cells(mrow2)[G], String(multi.g), multi.name + ': goals in the league (matches the official site)');
}
// every team row of a person adds up to the league total
if (multi) {
await go('#player-' + multi.id);
const tfoot = [...w.document.querySelectorAll('.tbl tfoot td')].map((c) => c.textContent.trim());
assert.ok(w.document.querySelector('.sw[data-scope]'), 'scope switch on the player page');
}
for (const p of Object.values(merged).filter((x) => x.teams.length > 1)) {
  await go('#player-' + p.id);
  const sec = [...w.document.querySelectorAll('.sec')].find((x) => x.querySelector('h2')?.textContent === 'By team'), f = sec && sec.querySelector('tfoot');
  const t = f ? [...f.querySelectorAll('td')].map((c) => c.textContent.trim()) : [];
  assert.equal(t[1], String(p.gp), p.name + ': games add up');
  assert.equal(t[2], String(p.g), p.name + ': goals add up');
  assert.equal(t[3], String(p.a), p.name + ': assists add up');
}
// team page: substitutes appear in main-team scope only
w.document.querySelector('[data-scope="main"]').click(); await wait();
await go('#players');
const mainOfRow = multi && rowOf(multi.name) ? rowOf(multi.name).querySelector('.tchip').textContent : '';
if (multi) {
  const subAbb = multi.teams.find((a) => a !== (mainOfRow));
  if (subAbb) {
    await go('#team-' + data.teams.find((x) => x.abb === subAbb).id);
    assert.ok(/Remplaçants|Substitutes/.test(w.document.getElementById('main').textContent), 'substitutes section');
  }
}
// goalies: goals against per game, never a save percentage, shots or saves (owner, 2026-12-26: the shots are not recorded well); a game page keeps its shots
for (const h of ['#goalies', '#leaders', '#player-' + uidOf(data.goalies[0]), '#team-' + data.teams.find((x) => data.goalies.some((g) => g.teams.includes(x.abb))).id, ...Object.keys(data.box.games).slice(-3).map((i) => '#game-' + i)]) {
  await go(h); assert.ok(!/%ARR|SV%|d’arrêt|Save %/.test(main()), h + ': no save percentage');
  if (!h.startsWith('#game-')) assert.match(main(), /MOY|Buts contre par match|GAA|Goals against per game/, h + ': goals against per game');
  if (!h.startsWith('#game-')) assert.deepEqual([...w.document.querySelectorAll('#main th')].map((x) => x.textContent.trim()).filter((x) => /^(TC|ARR|SA|SV)$/.test(x)), [], h + ': no shots or saves of a goalie');
}
// goalie who played for several teams: all-scope games equal the league total
const gm = data.goalies.filter((x) => x.teams.length > 1)[0];
if (gm) {
  await go('#goalies');
  w.document.querySelector('[data-scope="all"]').click(); await wait();
  assert.equal(cells(rowOf(gm.name))[GP], String(gm.gp), 'goalie: games in the league');
  w.document.querySelector('[data-scope="main"]').click(); await wait();
}
}

assert.deepEqual(errors, [], 'page errors:\n' + errors.join('\n'));
console.log(`UI smoke test passed (${slug}): ${data.teams.length} team pages, ${ids.size} player pages, ${seen.size} distinct internal links.`);
w.close(); process.exit(0);
