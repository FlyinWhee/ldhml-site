// The simulation of the draft (tools/public/mock/, a page of its own): the automatic picks, then the page in jsdom.
// Invented players only. No Worker: the page gets its answers from here, and any write is a failure. Needs a build.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import '../public/shared/draft-core.js';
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
const skater = (p, gp) => ({ league: 'retro', gp, g: p, a: 0, p }), run = (real, sim) => { let s = M.build(real, sim); while (s.draft.current) { sim.acts.push(['p', M.choose(s).p.id, 1]); s = M.build(real, sim); } return s; };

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
  const real = make({ cap: null }); real.draft.rev = 5; const men = real.players.filter((p) => p.sex === 'm' && !p.team_id); men.forEach((p) => { p.salary = 5; }); men[1].last = skater(6, 10); men[4].last = skater(25, 10); men[6].last = skater(12, 10);
  const mk = M.marks(real); assert.ok(mk[men[4].id].score > mk[men[6].id].score && mk[men[6].id].score > mk[men[1].id].score && mk[men[1].id].score > mk[men[0].id].score && mk[men[0].id].score === 0);
  const s = M.build(real, { mode: 'all', team: 1, order: M.order(real), acts: [] });
  for (let i = 0; i < 30; i++) { const l = M.ranked(s, Math.random).filter((x) => K.group(x.p) === 'm').map((x) => x.p.id); assert.deepEqual(l.slice(0, 3), [men[4].id, men[6].id, men[1].id], 'luck never goes against the stats at one salary'); }
  assert.deepEqual(M.suggest(s).map((x) => K.group(x.p)).sort(), ['f', 'g', 'm'], 'one suggestion per group'); assert.ok(M.suggest(s).find((x) => x.p.id === men[4].id).why.some((y) => y[0] === 'pts' && y[1] === 2.5), 'and it says why');
  // goalies: fewer goals against is better; the ranks; no save percentage anywhere
  const r2 = make({ cap: null }), g = r2.players.filter((p) => p.pos === 'g'); g[0].last = { gp: 10, ga: 60, w: 2, l: 8 }; g[2].last = { gp: 10, ga: 30, w: 8, l: 2 }; r2.draft.rev = 2; assert.ok(M.marks(r2)[g[2].id].score > M.marks(r2)[g[0].id].score);
  assert.deepEqual([K.level({ sex: 'm', rank: 'H8' }), K.level({ sex: 'f', rank: 'W7+' }), K.level({ sex: 'm', rank: 'N/C' }), K.level({ sex: 'f', rank: 'H9' })], [8, 6.5, null, null]); assert.ok(!/save|shot|sv/i.test(M.METRICS.map((m) => m.k + m.get).join()));
  // every metric and every reason has its text, in both languages
  const js = await readFile(path.join(root, 'tools/public/mock/app.js'), 'utf8'); for (const k of [...M.METRICS.map((m) => m.k), 'rare', 'top', 'deal', 'none', 'few', 'room']) assert.equal(js.split(' y_' + k + ': ').length, 3, 'the text of ' + k);
}
// ---------- the stats rank: the format of the draft, the average of each league ----------
{
  const real = make({ cap: null }), [a, b, c, d] = real.players.filter((p) => p.sex === 'm' && !p.team_id), line = (gp, p) => ({ gp, g: p, a: 0, p, pim: 0 }), st = (...l) => ({ st: l.map(([lg, gp, p]) => [lg, [], line(gp, p), null]), log: [] }); real.draft.rev = 9;
  const who = { [a.site_id]: st(['retro', 10, 30], ['3v3-b', 10, 10]), [b.site_id]: st(['retro', 10, 10], ['3v3-b', 10, 30]), [c.site_id]: st(['retro', 10, 20], ['3v3-b', 10, 20]) }; for (let i = 0; i < 9; i++) who['X' + i] = st(['retro', 10, 20], ['3v3-b', 10, 20]);
  d.rank = 'H1'; c.rank = 'H15'; Object.values(who).forEach((x) => { x.log = [['retro', '2026-12-01', 0, 'A', 'B', 9, 0, 's', 9, 9]]; }); M.use({ who });   // not in the rank (owner, 2026-12-27): the NBHPA rank, the last games
  const m = M.marks(real), n = (p) => m[p.id].place; assert.deepEqual([a, c, b, d].map(n), [1, 2, 3, null], 'in a 4 on 4 draft, the 4 on 4 games count more; no game: no rank'); assert.deepEqual(M.METRICS.map((x) => x.k), ['pts', 'gaa', 'win', 'gp']);
  who[d.site_id] = st(['retro', 1, 9], ['3v3-b', 1, 9]); M.use({ who }); real.draft.rev = 11; assert.deepEqual([a, c, b, d].map((p) => M.marks(real)[p.id].place), [1, 2, 3, null], 'two games are not enough'); assert.deepEqual(M.ranked(M.build(real, { mode: 'all', team: 1, order: M.order(real), acts: [] })).find((x) => x.p.id === d.id).why.filter((y) => /few|none|pts/.test(y[0])), [['few', 2, 0]]);
  who[d.site_id] = st(['retro', 2, 18], ['3v3-b', 1, 9]); M.use({ who }); real.draft.rev = 12; assert.equal(M.marks(real)[d.id].place, 1, 'three are');
  { // the older seasons: they count less and less, the numbers on the page are every season together, and the page knows how old they are
    const old = (id, p, lg = 'retro') => ({ who: { [id]: [[lg, line(10, p), null]] }, all: { [lg]: [160 + p, 90, 0, 0] } }), v = (rev, past, x) => { real.draft.rev = rev; M.use({ who }, past); return M.marks(real)[x.id]; }; delete who[d.site_id];
    assert.deepEqual([v(13, [], d).num.gp, v(14, [{ season: 'Ete', who: {}, all: {} }, { season: 'Hiver', ...old(d.id, 60) }], d).num], [undefined, { at: 2, gp: 10, pts: 6, gaa: null, win: null }]); assert.equal(M.marks(real)[d.id].place, 1);
    who[d.site_id] = st(['retro', 10, 30]); who[a.site_id] = st(['retro', 10, 20]); const hot = [{ season: 'Ete', ...old(a.id, 30) }]; assert.ok(v(15, hot, d).place < v(16, hot, a).place, 'the same numbers, but last season counts more'); assert.deepEqual([v(17, hot, a).num.gp, v(18, hot, a).num.pts, v(19, hot, a).num.at], [20, 2.5, 0]);
  }
  { // a playoff game counts the same as a season game, beside the average of the playoffs (owner, 2026-12-28); this league first, then the same number of players a side, then the others
    const go = (rev, w, past, lgs) => { real.draft.rev = rev; M.use({ who: w }, past, lgs); return M.marks(real); }, game = (lg, g) => [lg, '2026-12-01', 1, 'A', 'B', 3, 2, 's', g, 0], field = (o) => { for (let i = 0; i < 9; i++) o['Y' + i] = { st: [['retro', [], line(10, 20), null], ['3v3-b', [], line(10, 20), null]], log: Array.from({ length: 5 }, () => game('retro', 1)) }; return o; };
    const far = go(30, field({ [a.site_id]: { ...st(['retro', 10, 20]), log: Array.from({ length: 5 }, () => game('retro', 1)) }, [b.site_id]: st(['retro', 10, 20]), [c.site_id]: st(['retro', 10, 19]), [d.site_id]: st(['retro', 10, 21]) })); assert.equal(far[a.id].num.gp, 15); assert.equal(far[a.id].num.pts, 25 / 15); assert.ok(far[a.id].place <= far[b.id].place && far[b.id].place < far[c.id].place, 'fewer goals in the playoffs: nobody loses their place for playing there');
    const y = (lg, po) => ({ [lg]: [160, 80, 0, 0], ...(po ? { [lg + ' po']: [80, 80, 0, 0] } : {}) }), old1 = go(31, {}, [{ season: 'Ete', all: y('retro', 1), who: { [a.id]: [['retro', line(10, 20), null, 0], ['retro', line(10, 10), null, 1]], [b.id]: [['retro', line(20, 40), null, 0]] } }]); assert.equal(old1[a.id].num.gp, 20); assert.equal(old1[a.id].score, old1[b.id].score, 'the same in an older season');
    const lgs = { n1: ['4vs4 A', 4], n2: ['3vs3 C', 3] }, mix = (lg, hi) => [[lg, line(10, hi ? 30 : 10), null, 0], ['retro', line(10, hi ? 10 : 30), null, 0]], all = { ...y('retro'), ...y('n1'), ...y('n2') }, near = go(32, {}, [{ season: 'Ete', all, who: { [a.id]: mix('n1', 1), [b.id]: mix('n2', 1), [c.id]: mix('n1', 0) } }], lgs); assert.ok(near[c.id].score > near[a.id].score && near[a.id].score > near[b.id].score, 'the league of the draft counts the most');
  }
  M.use({ who: {} }); real.draft.rev = 10; assert.equal(M.marks(real)[a.id].place, null);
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
const withStats = make(); withStats.draft = { id: 7, status: 'setup', rev: 1, reveal: null, announce: null, current: null }; withStats.players.forEach((p) => { if (p.pos === 's' && !p.team_id) { p.last = skater(60 - p.id, 10); p.more = true; } }); const KEY = 'k'.repeat(24), writes = [], gets = [], server = { state: withStats };
{ const two = (p) => ({ st: [['retro', [], p.last, null], ['3v3-b', [], { ...p.last, gp: 2 }, null]], log: [] }); server.stats = { season: 'Avant', leagues: {}, site: '', who: Object.fromEntries(withStats.players.filter((p) => p.last).map((p) => [p.site_id, two(p)])) }; }
const open = async (keep = {}) => {
  const html = await readFile(path.join(root, 'dist-tools/mock/index.html'), 'utf8'), src = {}; for (const m of html.matchAll(/<script src="([^"]+)"/g)) src[m[1]] = await readFile(path.join(root, 'dist-tools' + m[1]), 'utf8');
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(String(e))) errors.push(String(e.stack || e)); });
  const w = new JSDOM(html.replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + src[x] + '</script>'), { runScripts: 'dangerously', url: 'https://draft.example.test/mock/#' + (keep.key == null ? KEY : keep.key), virtualConsole: vc, pretendToBeVisual: true, beforeParse(x) {
    x.scrollTo = () => {}; for (const [k, v] of Object.entries(keep.local || {})) x.localStorage.setItem(k, v); for (const [k, v] of Object.entries(keep.session || {})) x.sessionStorage.setItem(k, v);
    x.fetch = async (u, o = {}) => { if (o.method && o.method !== 'GET' && !/draft\/code$/.test(u)) writes.push(u); const ok = (d) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(d)) }); gets.push(u); return /check=1/.test(u) ? ok({ closed: !!server.closed }) : /public\/sim\?/.test(u) ? ok(server.closed ? { closed: true } : { state: server.state, past: server.past || [] }) : /player-stats/.test(u) ? ok(server.stats) : /draft\/code/.test(u) && JSON.parse(o.body).code === '1234' ? ok({ key: KEY }) : { ok: false, status: 404, json: async () => ({}) }; };
  } }).window, d = w.document;
  return { w, d, errors, $: (q) => d.querySelector(q), txt: (q) => (d.querySelector(q) || {}).textContent || '', all: (q) => [...d.querySelectorAll(q)], poll: () => d.dispatchEvent(new w.Event('visibilitychange')) };
};
{
  const p = await open(), click = (q) => { assert.ok(p.$(q), q); p.$(q).click(); };
  await wait(() => p.$('.ds-start'), 'the first page'); assert.ok(!p.$('[data-a="ask"]') && p.$('[data-a="sim-go"][data-v="one"]').disabled, 'my team first'); { const n = p.$('[data-f="team"]'); n.value = '2'; n.dispatchEvent(new p.w.Event('change', { bubbles: true })); assert.ok(!p.$('[data-a="sim-go"][data-v="one"]').disabled); } assert.match(p.txt('.dc-l1'), /Simulation/);
  assert.match(p.txt('.ds-bar'), /Simulation.*Rien n’est envoyé/); assert.equal(p.$('.ds-end a').getAttribute('href'), '/draft/#' + KEY, 'the way out'); assert.match(p.txt('.ds-start'), /4 équipes · 20 joueurs à repêcher · 5 rondes/); assert.match(p.txt('.ds-start'), /au hasard/); assert.equal(p.all('[data-a="sim-go"]').length, 2); assert.match(p.txt('.ds-start'), /Rang stats.*4 contre 4/);
  // my team only: the others pick by themselves, with their reasons; my turn has suggestions
  click('[data-a="sim-go"][data-v="one"]'); if (p.$('[data-s="skip"]')) click('[data-s="skip"]'); await wait(() => p.$('[data-a="ask"]'), 'my turn'); assert.match(p.txt('.ds-line'), /Autres : auto/); assert.equal(p.all('.ds-sug li').length, 3); assert.match(p.txt('.ds-sug'), /par choix/); assert.match(p.txt('main'), /Homme n° \d/, 'the stats rank'); await wait(() => /PTS\/PJ/.test(p.txt('.ds-sug')) && /12/.test(p.txt('.ds-tbl tbody td.num')), 'the numbers, every league together');
  { const col = (n) => p.all('.ds-tbl tbody tr').map((r) => r.children[n].textContent), nums = (l) => l.filter((x) => x !== '—').map(Number); click('.ds-tbl [data-v="n_pts"]'); const c = nums(col(3)); assert.ok(c.length > 5); assert.deepEqual(c, [...c].sort((x, y) => y - x), 'sorted by points per game'); assert.equal(col(3).at(-1), '—', 'no number: last'); click('.ds-tbl [data-v="salary"]');
    click('.ds-tbl .dc-i'); await wait(() => p.$('.dc-inf .ds-mk'), 'the numbers in the window'); assert.match(p.txt('.ds-mk'), /Points par match\d\.\d\dn° \d+ sur 84/); assert.ok(!/séries/.test(p.txt('.ds-mk')), 'the playoffs are in the same number'); assert.equal(p.all('.ds-mk tbody tr').length, 2); click('.dc-inf [data-x]'); }
  const id = Number(p.$('.ds-sug [data-a="ask"]').getAttribute('data-v')); click('.ds-sug [data-a="ask"]'); assert.match(p.txt('.dc-inf'), /Après ce choix.*sur votre appareil seulement/); click('.dc-inf [data-send]'); assert.ok(!p.$('.dc-inf'));
  const saved = () => JSON.parse(p.w.localStorage.getItem('ldhml-draft-sim-7')); assert.ok(saved().acts.some((a) => a[1] === id && !a[2]), 'the pick is made at once, and kept on this device');
  { const n = saved().acts.length; if (!p.$('[data-a="ask"]')) { await wait(() => saved().acts.length > n, 'the next team picks by itself'); assert.match(p.txt('.ds-line'), /Choix \d+ · EQ\d : Joueur \d+/); } }
  // the history: by round, the last pick first; mine is marked, what is new since is over a line; one team only
  { if (p.$('[data-s="skip"]')) click('[data-s="skip"]');   /* two picks in a row: a snake */ const n = saved().acts.length, nos = () => p.all('.dc-hi li > i').map((x) => Number(x.textContent)), since = Number(p.txt('.dc-two em')); click('.dc-two [data-v="picks"]'); assert.ok(!p.$('.dc-tbl')); assert.deepEqual(nos(), Array.from({ length: n }, (_, i) => n - i)); assert.equal(p.txt('.dc-hist h3'), 'Ronde ' + Math.ceil(n / 4)); assert.equal(p.all('.dc-hm').length, saved().acts.filter((x) => !x[2]).length);
    if (since) { assert.ok(p.txt('.dc-hn').includes(since + ' choix depuis le vôtre')); assert.ok(p.$('.dc-hn').nextElementSibling.classList.contains('dc-hm')); } assert.match(p.txt('.dc-hist'), /PTS\/PJ|Plus haut|Il en reste|par choix/); click('.dc-hf [data-v="2"]'); assert.ok(p.all('.dc-hi li').every((x) => x.matches('.dc-hm')) && !p.$('.dc-hn')); click('.dc-hf [data-v="0"]'); assert.equal(nos().length, n); click('.dc-two [data-v="pool"]'); assert.ok(p.$('[data-a="ask"]')); }
  // the other captains by hand: the page waits; then automatic again
  click('[data-a="sim-mode"]'); assert.match(p.txt('.ds-line'), /à la main/); { const n = saved().acts.length; assert.ok(p.$('[data-a="ask"]')); await new Promise((z) => setTimeout(z, 1100)); assert.equal(saved().acts.length, n, 'nobody picks for them'); click('[data-s="auto"]'); assert.equal(saved().acts.length, n + 1, 'one pick by the page, on demand'); click('[data-s="undo"]'); assert.equal(saved().acts.length, n); }
  // a trade, from the big screen too
  click('[data-s="trade"]'); assert.ok(p.$('[data-do]').disabled); const tick = (q) => { const n = p.all(q)[0]; n.checked = true; n.dispatchEvent(new p.w.Event('change', { bubbles: true })); }; assert.ok(!/Joueur [1-4]\b/.test(p.txt('.ds-cols')), 'the captains are not traded'); tick('.ds-col:first-child [data-on^="k"]'); tick('.ds-col:last-child [data-on^="k"]'); click('[data-do]'); assert.match(p.txt('.dn-told'), /Échange/); assert.equal(saved().acts.at(-1)[0], 't');
  click('[data-s="view"]'); assert.ok(p.$('.dn-scene') && p.$('.dn-is-trade') && !p.$('.ds-bar').hidden, 'the real big screen, under the band'); click('[data-s="undo"]'); assert.ok(p.$('.dn-is-clock')); click('[data-s="pick"]'); assert.ok(p.$('[data-a="ask"]')); /* the order is random: the first player of the list can be "Impossible" */ p.all('.dc-tbl [data-a="ask"]').find((x) => x.textContent === 'Choisir').click(); click('.dc-inf [data-send]'); assert.ok(p.$('.dn-is-pick'), 'back on the big screen with the pick'); click('[data-s="view"]');
  click('[data-a="sim-mode"]'); for (let i = 0; i < 40 && !/terminé/.test(p.txt('.dc-l1')); i++) (p.$('[data-s="skip"]') || p.$('[data-s="auto"]')).click(); assert.match(p.txt('.dc-l1'), /Repêchage terminé/); click('[data-s="view"]'); assert.equal(p.all('.dn-rosters article').length, 4, 'every team at the end');
  // the page loaded again: the same simulation, and the last one can go on after "Recommencer"
  const again = await open({ local: Object.fromEntries(Object.entries({ ...p.w.localStorage })) }); await wait(() => /Repêchage terminé/.test(again.txt('.dc-l1')) && !again.$('.ds-bar').hidden, 'the same simulation'); again.$('[data-s="new"]').click(); assert.ok(again.$('[data-a="sim-on"]'), 'the last one can go on'); assert.match(again.txt('.dc-team'), /Équipe 2/); assert.deepEqual(again.errors, []); again.w.close();
  // the real draft starts during a simulation: the captain is told, with the way there; the simulation is closed for the next one
  server.closed = true; { const now = p.w.Date.now; p.w.Date.now = () => now() + 61000; p.poll(); p.w.Date.now = now; } await wait(() => p.$('.ds-began'), 'the captain is told'); assert.match(p.txt('.ds-bar'), /Le vrai repêchage a commencé/); assert.equal(p.$('a.ds-join').getAttribute('href'), '/draft/#' + KEY); assert.ok(p.$('.dn-rosters'), 'it stays there until then');
  { const x = await open(); await wait(() => /Elle est fermée/.test(x.txt('main')), 'closed'); assert.equal(x.$('a.dh-b').getAttribute('href'), '/draft/#' + KEY); assert.ok(x.$('.ds-bar').hidden); assert.deepEqual(x.errors, []); x.w.close(); } server.closed = false;
  { const x = await open({ key: '' }); await wait(() => x.$('[data-c]'), 'no key: the code'); assert.match(x.txt('main'), /Simulation.*code à 4 chiffres/); assert.deepEqual(x.errors, []); x.w.close(); const y = await open({ key: '1234' }); await wait(() => y.w.location.hash === '#' + KEY, 'the code in the link'); y.w.close(); }
  assert.deepEqual(writes, [], 'a simulation never writes to the server'); assert.deepEqual(p.errors, []); p.w.close();
}
console.log('simulation ok');
process.exit(0);
