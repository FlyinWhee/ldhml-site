// The simulation of the draft (tools/public/mock/, a page of its own): the automatic picks, then the page in jsdom.
// Invented players only. No Worker: the page gets its answers from here, and any write is a failure. Needs a build.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import '../public/shared/draft-core.js';
import '../public/shared/value.js';
import '../public/mock/engine.js';
import { ways } from '../src/sim.js';
import { simOnlyIds } from '../sim/build.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), M = globalThis.LDDraftSim, K = globalThis.LDDraftCore;

/* 4 teams of 3 men, 2 women and a goalie; each team has its captain already. */
const make = (o = {}) => {
  const players = [], add = (n, sex, pos, sal) => { for (let i = 0; i < n; i++) { const id = players.length + 1; players.push({ id, name: 'Joueur ' + id, sex, pos, team_id: null, hold: null, site_id: 'L' + id, rank: null, more: false, salary: sal(i), last: null }); } };
  add(4, 'm', 's', () => 5); players.forEach((p, i) => { p.team_id = i + 1; p.hold = 'captain'; }); add(8, 'm', 's', (i) => 8 - (i >> 1)); add(8, 'f', 's', (i) => 5 - (i >> 1)); add(4, null, 'g', () => 4);
  return { view: 'captain', now: 1000, season: { name: 'Essai' }, stats_season: 'Avant', art: {}, salary: true, league: { slug: 'retro', name: 'Retro', short: 'Retro', theme: 'default' }, cap: 28, rules: { m: 3, f: 2 },
    draft: { id: 7, status: 'setup', pick_seconds: 120, show_salary: true, rev: 1, reveal: null, clock_at: null, clock_left: null, announce: null, current: null, picks_on: true, sub: null },
    teams: [1, 2, 3, 4].map((id) => ({ id, name: 'Équipe ' + id, abb: 'EQ' + id, logo: null, pay: { total: 5, missing: 0 } })), players, picks: [], trades: [], ...o };
};
/* The careers as the server gives them (tools/src/sim.js): one season, one league. v: the value; got: points, or goals against. */
const RULE = { near: [1, .75, .5], past: [1, .5, .35, .25], min: 3, add: 5 }, sk = (v, got, gp, y = 0, lg = 'retro', k = 1) => ({ v: { s: v, g: null }, rows: [[y, lg, 's', k, 0, gp * 2, gp, got, 0, got, 0]] }), gk = (v, ga, gp) => ({ v: { s: null, g: v }, rows: [[0, 'retro', 'g', 1, 0, gp * 5, gp, 8, 2, 0, ga, 0]] });
const careers = (who) => ({ seasons: ['Avant', 'Ete', 'Hiver'], rule: RULE, side: 4, leagues: { retro: 'Retro', '3v3-b': '3v3 B' }, who }), run = (real, sim) => { let s = M.build(real, sim); while (s.draft.current) { sim.acts.push(['p', M.choose(s).p.id, 1]); s = M.build(real, sim); } return s; };

// ---------- the order, and a whole draft that plays by itself ----------
{
  const real = make(), before = JSON.stringify(real), o = M.order(real); { const r = (n) => o.filter((k) => k[0] === n).map((k) => k[1]); assert.deepEqual(r(2), r(1).reverse(), 'a snake'); assert.deepEqual(r(3), r(1)); }
  assert.equal(o.length, 20, '5 players missing in each of the 4 teams');
  { // the league's order gives the directions of the rounds, nothing else: the teams are drawn again each time
    const pk = (rows) => rows.flatMap((row, r) => row.map((id) => ({ round: r + 1, team_id: id, orig_team: null }))), dn = [3, 1, 4, 2], up = [2, 4, 1, 3], picks = pk([dn, up, dn, dn]); Object.assign(picks[5], { team_id: 1, orig_team: 4 });
    assert.deepEqual([ways([]), ways(picks), ways(pk([dn, up, dn, up]))], [null, { 1: 0, 2: 1, 3: 0, 4: 0 }, { 1: 0, 2: 1, 3: 0, 4: 1 }]);
    const st = make({ up: ways(picks) }), firsts = new Set(); assert.ok(!M.snake(st) && M.snake(real) && M.snake(make({ up: ways(pk([dn, up, dn, up])) })));
    for (let i = 0; i < 40; i++) { const z = M.order(st), r = (n) => z.filter((k) => k[0] === n).map((k) => k[1]); firsts.add(r(1).join()); assert.deepEqual([r(2), r(3), r(4), r(5)], [r(1).reverse(), r(1), r(1), r(1)]); assert.ok(z.every((k) => !k[2])); }
    assert.ok(firsts.size > 5, 'drawn again');
  }
  const seen = new Set();
  for (let i = 0; i < 20; i++) {
    const sim = { mode: 'all', team: 1, order: M.order(real), acts: [] }, s = run(real, sim); seen.add(s.picks.map((k) => k.team_id + ':' + k.person_id).join());
    assert.equal(s.draft.status, 'done'); for (const t of s.teams) { assert.deepEqual(K.count(K.roster(s, t.id)), { m: 3, f: 2, g: 1 }, 'every team is complete'); assert.equal(t.pay.total, K.payroll(K.roster(s, t.id)).total); }
  }
  assert.ok(seen.size > 10, 'two simulations are not the same'); assert.equal(JSON.stringify(real), before, 'the real draft never changes');
}
// ---------- the same salary: the stats decide; no stats goes last; a cap that is almost used ----------
{
  const real = make({ cap: null }); real.draft.rev = 5; const men = real.players.filter((p) => p.sex === 'm' && !p.team_id); men.forEach((p) => { p.salary = 5; }); M.use(careers({ [men[1].id]: sk(60, 6, 10), [men[4].id]: sk(120, 25, 10), [men[6].id]: sk(80, 12, 10) }));
  const mk = M.marks(real); assert.ok(mk[men[4].id].score > mk[men[6].id].score && mk[men[6].id].score > mk[men[1].id].score && mk[men[1].id].score > mk[men[0].id].score && mk[men[0].id].score === 0);
  const s = M.build(real, { mode: 'all', team: 1, order: M.order(real), acts: [] });
  for (let i = 0; i < 30; i++) { const l = M.ranked(s, Math.random).filter((x) => K.group(x.p) === 'm').map((x) => x.p.id); assert.deepEqual(l.slice(0, 3), [men[4].id, men[6].id, men[1].id], 'luck never goes against the stats at one salary'); }
  assert.deepEqual(M.suggest(s).map((x) => K.group(x.p)).sort(), ['f', 'g', 'm'], 'one suggestion per group'); assert.ok(M.suggest(s).find((x) => x.p.id === men[4].id).why.some((y) => y[0] === 'pts' && y[1] === 2.5), 'and it says why'); assert.ok(M.suggest(s).find((x) => x.p.id === men[4].id).why.some((y) => y[0] === 'val' && y[1] === 120));
  // goalies: fewer goals against is better; the ranks; no save percentage anywhere
  const r2 = make({ cap: null }), g = r2.players.filter((p) => p.pos === 'g'); M.use(careers({ [g[0].id]: gk(85, 60, 10), [g[2].id]: gk(130, 30, 10) })); r2.draft.rev = 2; { const m = M.marks(r2); assert.deepEqual([m[g[2].id].place, m[g[0].id].place, m[g[1].id].place], [1, 2, null]); assert.deepEqual(m[g[2].id].num, { val: 130, at: 0, gp: 10, pts: null, gaa: 3, win: .8 }); }
  assert.deepEqual([K.level({ sex: 'm', rank: 'H8' }), K.level({ sex: 'f', rank: 'W7+' }), K.level({ sex: 'm', rank: 'N/C' }), K.level({ sex: 'f', rank: 'H9' })], [8, 6.5, null, null]);
  // every reason has its text, in both languages
  const js = await readFile(path.join(root, 'tools/public/mock/app.js'), 'utf8'); for (const k of ['val', 'pts', 'gaa', 'rare', 'top', 'deal', 'none', 'few', 'room']) assert.equal(js.split(' y_' + k + ': ').length, 3, 'the text of ' + k);
}
// ---------- the rank: the order of the values, nothing else (they are made on the server: test-careers.mjs) ----------
{
  const real = make({ cap: null }), [a, b, c, d, e] = real.players.filter((p) => p.sex === 'm' && !p.team_id); real.draft.rev = 9; d.rank = 'H1'; c.rank = 'H15';
  M.use(careers({ [a.id]: sk(150, 30, 10), [b.id]: sk(90, 40, 10), [c.id]: sk(90, 5, 10), [d.id]: sk(null, 9, 2), [e.id]: { v: { s: 100, g: null }, rows: [...sk(0, 10, 10, 1).rows, ...sk(0, 5, 5, 2, '3v3-b', .175).rows] } }));
  const m = M.marks(real); assert.deepEqual([a, e, b, c, d].map((p) => m[p.id].place), [1, 2, 3, 3, null], 'the same value: the same rank; not the NBHPA rank'); assert.deepEqual(m[e.id].num, { val: 100, at: 1, gp: 15, pts: 1, gaa: null, win: null }, 'the numbers of every season together, and how old they are'); assert.ok(m[c.id].score > 0 && m[a.id].score < 1);
  assert.deepEqual(M.ranked(M.build(real, { mode: 'all', team: 1, order: M.order(real), acts: [] })).find((x) => x.p.id === d.id).why.filter((y) => /few|none|pts|val/.test(y[0])), [['few', 2, 0]], 'two games are not enough');
  M.use({}); assert.equal(M.marks(real)[a.id].place, null, 'no careers: no rank, and the simulation still works');
}
// ---------- the explanation: the numbers of the server, in both languages ----------
{
  const V = globalThis.LDValue, o = { rule: RULE, seasons: ['Avant', 'Ete'], side: 4, league: 'Retro', rank: true }, fr = V.how({ ...o, lang: 'fr' }).replace(/<[^>]+>/g, ' '), en = V.how({ ...o, lang: 'en', side: null, league: '', rank: false }).replace(/<[^>]+>/g, ' ');
  assert.deepEqual(Object.keys(V.STR.fr).sort(), Object.keys(V.STR.en).sort()); assert.match(fr, /Cette ligue \(Retro\)\s+100 %\s+Autre ligue à 4 contre 4\s+75 %\s+Les autres ligues\s+50 %/); assert.match(fr, /Avant\s+100 %\s+Ete\s+50 %/); assert.match(fr, /un match à 75 % dans une saison à 50 % compte pour 38 %/); assert.match(fr, /5 matchs moyens de plus.*Moins de 3 matchs/); assert.match(fr, /Femme n° 3/);
  assert.match(en, /Another league with as many players a side\s+75%/); assert.ok(!/The rank/.test(en) && !/[{}]|undefined|NaN/.test(fr + en));
}
// ---------- the steps: undo, a trade, a list that changed since ----------
{
  const real = make(), sim = { mode: 'one', team: 1, order: [[1, 2, 0], [1, 1, 0], [1, 3, 0], [2, 2, 0], [2, 1, 0]], acts: [['p', 5, 1], ['p', 6, 0], ['p', 13, 1], ['p', 14, 1]] };
  let s = M.build(real, sim); assert.ok(M.mine(s, sim)); assert.equal(K.player(s, 6).team_id, 1);
  assert.ok(M.undo(sim)); assert.equal(sim.acts.length, 1, 'my pick, and what the page chose after it'); assert.ok(!M.undo(sim), 'nothing of mine is left'); assert.equal(sim.acts.length, 1);
  sim.acts.push(['p', 6, 0], ['t', 1, 2, [6], [5], [5], []]); s = M.build(real, sim); assert.deepEqual([K.player(s, 6).team_id, K.player(s, 5).team_id, s.picks[4].team_id, s.picks[4].orig_team], [2, 1, 2, 1]); assert.equal(K.trade(s, s.trades[0])[0].players[0].id, 6);
  assert.ok(M.undo(sim)); assert.equal(M.build(real, sim).picks[4].team_id, 1, 'the trade is taken back');
  real.players.find((p) => p.id === 6).left = true; s = M.build(real, sim); assert.equal(sim.acts.length, 1, 'a player who left the league: the simulation goes on from there'); assert.ok(s.draft.current);
}

// ---------- the simulation is a guest: nothing else depends on it, it writes nothing (owner, 2026-12-28; tools/sim/CLAUDE.md) ----------
{
  const files = async (dir, re) => (await readdir(path.join(root, dir), { recursive: true })).filter((f) => re.test(f)).map((f) => path.join(dir, f).replace(/\\/g, '/')), read = (f) => readFile(path.join(root, f), 'utf8');
  const own = (f) => f === 'tools/src/sim.js' || f.startsWith('tools/public/mock/'), code = async (f) => (await read(f)).replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, ''), uses = [];
  for (const f of [...await files('site', /\.m?js$/), ...await files('shared', /\.js$/), ...await files('scraper', /\.mjs$/), ...await files('tools/src', /\.js$/), ...await files('tools/public', /\.(js|html|css)$/)]) if (!own(f) && /draft-sim|LDDraftSim|public\/sim|tools\/sim|simData|\bsim\.js|\/mock\/|\bds-/.test(await code(f))) uses.push(f);
  assert.deepEqual(uses.sort(), ['tools/public/draft/draft.js', 'tools/src/worker.js'], 'who knows the simulation: the link of the draft page, and its one address'); assert.deepEqual((await code('tools/public/draft/draft.js')).match(/\/mock[^' ]*|draft-sim|sim-/g), ['/mock/#'], 'one link, nothing else');
  const app = await code('tools/public/mock/app.js'), page = await read('tools/public/mock/index.html'); assert.ok(!/(src|href)="\/draft\//.test(page), 'no file of the draft page'); assert.deepEqual([...new Set(app.match(/'\/(api|data)\/[^'?]*/g))].sort(), ["'/api/public/draft/code", "'/api/public/sim", "'/data/player-stats.json"]); assert.ok(!/ldhml-draft-(team|mine|still)/.test(app), 'it keeps nothing under the names of the draft page');
  assert.ok(!/\b(INSERT|UPDATE|DELETE|audit)\b/.test(await code('tools/src/sim.js')), 'its address reads only'); assert.ok(!/fetch|localStorage/.test(await code('tools/public/mock/engine.js')));
  const people = JSON.parse(await read('dist-tools/data/people.json')), ids = await simOnlyIds(), st = JSON.parse(await read('dist-tools/data/player-stats.json'));
  assert.ok(ids.size === 100 && !('pastNames' in people) && !('past' in st) && people.people.every((p) => !('old' in p) && (Object.keys(p.st).length || !ids.has(p.id))), 'the files of the admin and of the draft know no older season, and nobody who came with one');
}

// ---------- the page ----------
const wait = async (f, what) => { for (let i = 0; i < 500; i++) { if (f()) return; await new Promise((z) => setTimeout(z, 10)); } assert.fail('timeout: ' + what); };
const withStats = make(); withStats.draft = { id: 7, status: 'setup', rev: 1, reveal: null, announce: null, current: null }; withStats.players.forEach((p) => { if (p.pos === 's' && !p.team_id) { p.last = { league: 'retro', gp: 10, g: 60 - p.id, a: 0, p: 60 - p.id }; p.more = true; } }); const KEY = 'k'.repeat(24), writes = [], gets = [], server = { state: withStats };
server.careers = careers(Object.fromEntries(withStats.players.filter((p) => p.last).map((p) => [p.id, { v: { s: 200 - p.id, g: null }, rows: [...sk(0, p.last.p, 10).rows, ...sk(0, 4, 2, 1, '3v3-b', .25).rows] }])));
{ const two = (p) => ({ st: [['retro', [], p.last, null], ['3v3-b', [], { ...p.last, gp: 2 }, null]], log: [] }); server.stats = { season: 'Avant', leagues: {}, site: '', who: Object.fromEntries(withStats.players.filter((p) => p.last).map((p) => [p.site_id, two(p)])) }; }
const open = async (keep = {}) => {
  const html = await readFile(path.join(root, 'dist-tools/mock/index.html'), 'utf8'), src = {}; for (const m of html.matchAll(/<script src="([^"]+)"/g)) src[m[1]] = await readFile(path.join(root, 'dist-tools' + m[1]), 'utf8');
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(String(e))) errors.push(String(e.stack || e)); });
  const w = new JSDOM(html.replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + src[x] + '</script>'), { runScripts: 'dangerously', url: 'https://draft.example.test/mock/#' + (keep.key == null ? KEY : keep.key), virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
    x.scrollTo = () => {}; for (const [k, v] of Object.entries(keep.local || {})) x.localStorage.setItem(k, v); for (const [k, v] of Object.entries(keep.session || {})) x.sessionStorage.setItem(k, v);
    x.fetch = async (u, o = {}) => { if (o.method && o.method !== 'GET' && !/draft\/code$/.test(u)) writes.push(u); const ok = (d) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(d)) }); gets.push(u); return /check=1/.test(u) ? ok({ closed: !!server.closed }) : /public\/sim\?/.test(u) ? ok(server.closed ? { closed: true } : { state: server.state, ...server.careers }) : /player-stats/.test(u) ? ok(server.stats) : /draft\/code/.test(u) && JSON.parse(o.body).code === '1234' ? ok({ key: KEY }) : { ok: false, status: 404, json: async () => ({}) }; };
  } }).window, d = w.document;
  return { w, d, errors, $: (q) => d.querySelector(q), txt: (q) => (d.querySelector(q) || {}).textContent || '', all: (q) => [...d.querySelectorAll(q)], poll: () => d.dispatchEvent(new w.Event('visibilitychange')) };
};
{
  const p = await open(), click = (q) => { assert.ok(p.$(q), q); p.$(q).click(); };
  await wait(() => p.$('.ds-start'), 'the first page'); assert.ok(!p.$('[data-a="ask"]') && p.$('[data-a="sim-go"][data-v="one"]').disabled, 'my team first'); { const n = p.$('[data-f="team"]'); n.value = '2'; n.dispatchEvent(new p.w.Event('change', { bubbles: true })); assert.ok(!p.$('[data-a="sim-go"][data-v="one"]').disabled); } assert.match(p.txt('.dc-l1'), /Simulation/);
  assert.match(p.txt('.ds-bar'), /Simulation.*Rien n’est envoyé/); assert.equal(p.$('.ds-end a').getAttribute('href'), '/draft/#' + KEY, 'the way out'); assert.match(p.txt('.ds-start'), /4 équipes · 20 joueurs à repêcher · 5 rondes/); assert.match(p.txt('.ds-start'), /au hasard/); assert.equal(p.all('[data-a="sim-go"]').length, 2); assert.match(p.txt('.ds-start'), /100 = un joueur moyen/); assert.ok(!gets.some((u) => /player-stats/.test(u)), 'the big file is not asked before a window needs it');
  click('.ds-start [data-a="how"]'); assert.match(p.txt('.dc-inf'), /Comment la valeur est calculée.*Cette ligue \(Retro\)100 %.*Hiver35 %/); click('.dc-inf [data-x]'); assert.ok(!p.$('.dc-inf'));
  // my team only: the others pick by themselves on the big screen, with their reasons; my turn has suggestions
  click('[data-a="sim-go"][data-v="one"]'); if (p.$('[data-s="skip"]')) click('[data-s="skip"]'); await wait(() => p.$('[data-a="ask"]'), 'my turn'); assert.match(p.txt('.ds-line'), /Autres : auto/); assert.equal(p.all('.ds-sug li').length, 3); assert.match(p.txt('.ds-sug'), /par choix/); assert.match(p.txt('main'), /Homme n° \d/, 'the stats rank'); await wait(() => /PTS\/PJ/.test(p.txt('.ds-sug')) && /12/.test(p.txt('.ds-tbl tbody td.ds-val + td')), 'the numbers, every league together');
  { const col = (n) => p.all('.ds-tbl tbody tr').map((r) => r.children[n].textContent), nums = (l) => l.filter((x) => x !== '—').map(Number); click('.ds-tbl [data-v="n_val"]'); const z = nums(col(2)); assert.ok(z.length > 5 && z[0] > 100); assert.deepEqual(z, [...z].sort((x, y) => y - x), 'sorted by value'); click('.ds-tbl [data-v="n_pts"]'); const c = nums(col(4)); assert.ok(c.length > 5); assert.deepEqual(c, [...c].sort((x, y) => y - x), 'sorted by points per game'); assert.equal(col(4).at(-1), '—', 'no number: last'); click('.ds-tbl [data-v="salary"]');
    click('.ds-tbl .dc-i'); await wait(() => p.$('.dc-inf .ds-mk'), 'the numbers in the window'); assert.match(p.txt('.ds-v'), /1\d\dValeur · (Homme|Femme) n° \d+ sur 8/); assert.match(p.txt('.ds-mk tbody'), /^RetroAvant10\d\.\d\d2\.00100 %3v3 BEte22\.002\.0025 %Avec ces poids, plus 5 matchs moyens12/); assert.match(p.txt('.ds-how'), /Comment c’est calculé \?.*Un joueur moyen|100 = un joueur moyen/i); assert.ok(!/séries/.test(p.txt('.ds-mk'))); await wait(() => /Statistiques|Avant/.test(p.txt('.dc-inf-c h3')) && gets.some((u) => /player-stats/.test(u)), 'the file comes with the window'); click('.dc-inf [data-x]'); }
  const id = Number(p.$('.ds-sug [data-a="ask"]').getAttribute('data-v')); click('.ds-sug [data-a="ask"]'); assert.match(p.txt('.dc-inf'), /Après ce choix.*sur votre appareil seulement/); click('.dc-inf [data-send]'); assert.ok(!p.$('.dc-inf'));
  const saved = () => JSON.parse(p.w.localStorage.getItem('ldhml-draft-sim-7')); assert.ok(saved().acts.some((a) => a[1] === id && !a[2]), 'the pick is made at once, and kept on this device');
  { const n = saved().acts.length; assert.ok(p.$('.dn-is-pick') && !p.$('[data-a="ask"]'), 'my pick is on the big screen'); await wait(() => p.$('.dn-is-clock') || p.$('[data-a="ask"]'), 'it leaves by itself'); if (!p.$('[data-a="ask"]')) { await wait(() => saved().acts.length > n, 'the next team picks by itself'); assert.ok(p.$('.dn-is-pick')); click('[data-s="view"]'); if (p.$('.ds-line') && !p.$('[data-a="ask"]')) assert.match(p.txt('.ds-line'), /Choix \d+ · EQ\d : Joueur \d+/); } }
  // the history: by round, the last pick first; mine is marked, what is new since is over a line; one team only
  { if (p.$('[data-s="skip"]')) click('[data-s="skip"]');   /* two picks in a row: a snake */ const n = saved().acts.length, nos = () => p.all('.dc-hi li > i').map((x) => Number(x.textContent)), since = Number(p.txt('.dc-two em')); click('.dc-two [data-v="picks"]'); assert.ok(!p.$('.dc-tbl')); assert.deepEqual(nos(), Array.from({ length: n }, (_, i) => n - i)); assert.equal(p.txt('.dc-hist h3'), 'Ronde ' + Math.ceil(n / 4)); assert.equal(p.all('.dc-hm').length, saved().acts.filter((x) => !x[2]).length);
    if (since) { assert.ok(p.txt('.dc-hn').includes(since + ' choix depuis le vôtre')); assert.ok(p.$('.dc-hn').nextElementSibling.classList.contains('dc-hm')); } assert.match(p.txt('.dc-hist'), /PTS\/PJ|Plus haut|Il en reste|par choix/); click('.dc-hf [data-v="2"]'); assert.ok(p.all('.dc-hi li').every((x) => x.matches('.dc-hm')) && !p.$('.dc-hn')); click('.dc-hf [data-v="0"]'); assert.equal(nos().length, n); click('.dc-two [data-v="pool"]'); assert.ok(p.$('[data-a="ask"]')); }
  // the other captains by hand: the page waits; then automatic again
  click('[data-a="sim-mode"]'); assert.match(p.txt('.ds-line'), /à la main/); { const n = saved().acts.length; assert.ok(p.$('[data-a="ask"]')); await new Promise((z) => setTimeout(z, 1100)); assert.equal(saved().acts.length, n, 'nobody picks for them'); click('[data-s="auto"]'); assert.equal(saved().acts.length, n + 1, 'one pick by the page, on demand'); await wait(() => p.$('.dn-is-pick'), 'on the big screen'); click('[data-s="undo"]'); assert.equal(saved().acts.length, n); assert.ok(p.$('[data-a="ask"]')); }
  // a trade, from the big screen too
  click('[data-s="trade"]'); assert.ok(p.$('[data-do]').disabled); const tick = (q) => { const n = p.all(q)[0]; n.checked = true; n.dispatchEvent(new p.w.Event('change', { bubbles: true })); }; assert.ok(!/Joueur [1-4]\b/.test(p.txt('.ds-cols')), 'the captains are not traded'); tick('.ds-col:first-child [data-on^="k"]'); tick('.ds-col:last-child [data-on^="k"]'); click('[data-do]'); assert.equal(saved().acts.at(-1)[0], 't');
  assert.ok(p.$('.dn-scene') && p.$('.dn-is-trade') && !p.$('.ds-bar').hidden, 'the trade is on the big screen, under the band'); click('[data-s="next"]'); assert.ok(!p.$('.dn-is-trade'), 'at once'); click('[data-s="undo"]'); assert.ok(p.$('.dc-two') && !p.$('[data-s="view"]'), 'my turn: the players, nothing to toggle');
  // my pick goes to the big screen, then every pick of the others, and the players are back on my turn, all by itself (owner, 2026-12-28)
  click('[data-a="sim-mode"]'); if (!p.$('[data-a="ask"]')) click('[data-s="skip"]'); assert.match(p.txt('.ds-line'), /Autres : auto/);
  { const pickOne = () => { /* the first player of the list can be "Impossible" */ p.all('.dc-tbl [data-a="ask"]').find((x) => x.textContent === 'Choisir').click(); click('.dc-inf [data-send]'); }, n = saved().acts.length, order = () => saved().order, mineAt = order().findIndex((k, i) => i > n && k[1] === 2);
    pickOne(); assert.ok(p.$('.dn-is-pick') && p.$('.dn-scene'), 'my pick is on the big screen'); assert.equal(saved().acts.length, n + 1); assert.deepEqual(p.all('.ds-act button').map((x) => x.getAttribute('data-s')), ['undo', 'view', 'next', 'skip']);
    let seen = 0; for (let i = 0; i < 60 && !p.$('[data-a="ask"]') && mineAt > 0; i++) { if (p.$('.dn-is-pick')) seen++; else assert.ok(p.$('.dn-is-clock'), 'the next team is on the clock'); click('[data-s="next"]'); }
    if (mineAt > 0) { assert.equal(seen, mineAt - n, 'each pick has its moment'); assert.equal(saved().acts.length, mineAt); assert.ok(p.$('.dc-two [data-v="pool"][aria-pressed="true"]') && !p.$('.dn-scene'), 'my turn: the players are back'); }
    // the players during the picks of the others, then the big screen again after my next pick
    if (mineAt > 0) { pickOne(); if (p.$('.dn-is-pick')) { click('[data-s="view"]'); if (!/C’est à vous/.test(p.txt('main'))) { assert.ok(p.$('.dc-two') && !p.$('.dn-scene'), 'the players while I wait'); click('[data-s="view"]'); assert.ok(p.$('.dn-scene')); } } } }
  for (let i = 0; i < 80 && !p.$('.dn-final'); i++) (p.$('[data-s="skip"]') || p.$('[data-s="auto"]')).click(); assert.equal(p.all('.dn-rosters article').length, 4, 'it ends on the big screen, with every team'); assert.match(p.txt('.dn-final'), /Repêchage terminé/);
  click('[data-s="view"]'); assert.match(p.txt('.dc-l1'), /Repêchage terminé/); click('[data-s="view"]'); assert.ok(p.$('.dn-final'));
  // the page loaded again: the same simulation, and the last one can go on after "Recommencer"
  const keep = Object.fromEntries(Object.entries({ ...p.w.localStorage })), oldOne = JSON.parse(keep['ldhml-draft-sim-7']); oldOne.acts.filter((x) => x[0] === 'p' && x[3]).forEach((x) => x[3].unshift(['win', .8, 10])); keep['ldhml-draft-sim-7'] = JSON.stringify(oldOne);   /* reasons of an older version of the page */
  const again = await open({ local: keep }); await wait(() => again.$('.dn-final') && !again.$('.ds-bar').hidden, 'the same simulation'); again.$('[data-s="view"]').click(); again.$('.dc-two [data-v="picks"]').click(); assert.ok(again.$('.dc-hi li') && !/y_win/.test(again.txt('.dc-hist')), 'an old reason is left out'); again.$('[data-s="new"]').click(); assert.ok(again.$('[data-a="sim-on"]'), 'the last one can go on'); assert.match(again.txt('.dc-team'), /Équipe 2/); assert.deepEqual(again.errors, []); again.w.close();
  // the real draft starts during a simulation: the captain is told, with the way there; the simulation is closed for the next one
  server.closed = true; { const now = p.w.Date.now; p.w.Date.now = () => now() + 61000; p.poll(); p.w.Date.now = now; } await wait(() => p.$('.ds-began'), 'the captain is told'); assert.match(p.txt('.ds-bar'), /Le vrai repêchage a commencé/); assert.equal(p.$('a.ds-join').getAttribute('href'), '/draft/#' + KEY); assert.ok(p.$('.dn-rosters'), 'it stays there until then');
  { const x = await open(); await wait(() => /Elle est fermée/.test(x.txt('main')), 'closed'); assert.equal(x.$('a.dh-b').getAttribute('href'), '/draft/#' + KEY); assert.ok(x.$('.ds-bar').hidden); assert.deepEqual(x.errors, []); x.w.close(); } server.closed = false;
  { const x = await open({ key: '' }); await wait(() => x.$('[data-c]'), 'no key: the code'); assert.match(x.txt('main'), /Simulation.*code à 4 chiffres/); assert.deepEqual(x.errors, []); x.w.close(); const y = await open({ key: '1234' }); await wait(() => y.w.location.hash === '#' + KEY, 'the code in the link'); y.w.close(); }
  assert.deepEqual(writes, [], 'a simulation never writes to the server'); assert.deepEqual(p.errors, []); p.w.close();
}
console.log('simulation ok');
process.exit(0);
