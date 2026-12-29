// The league's data from its files (scripts/league/): the workbook with its colours, the comparison in three ways, the changes made on a
// private copy by the admin's own code, the fence, the SQL for the live database. Invented people and teams only. Node 22.5+; run after node build.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync } from 'node:fs';
import '../public/shared/playerfile.js';
import '../public/shared/scale.js';
import { openBook, inscription, isInscription, isAlignement, numbers } from '../scripts/league/workbook.mjs';
import { load, openCopy, changes, sameAs, missing } from '../scripts/league/copy.mjs';
import { make, outside, teamIn } from '../scripts/league/changes.mjs';
import { compare, shirts } from '../scripts/league/compare.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), F = globalThis.LDFile, Y = 'FFFFFF00', G = 'FF92D050', R = 'FFFF0000';

// ---------- the scale is only a suggestion, from the league's own list ----------
const sc = globalThis.LDScale;
assert.deepEqual(['H12C', 'H7A', 'H6', 'H1', 'W8C', 'W1A', 'h10b', 'X1', '', null].map((c) => sc.salaryOf(c)), [1, 18, 21, 36, 1, 24, sc.salaryOf('H10B'), null, null, null]);

// ---------- the workbook ----------
const sheet = (name, cells) => { const m = new Map(cells.map(([r, c, v, fill]) => [r + ':' + c, { v: String(v), fill: fill || null }])); return { name, hidden: false, rows: Math.max(...cells.map((x) => x[0])) + 1, at: (r, c) => m.get(r + ':' + c) }; };
const block = (r, c, title, men, women, goalie) => { const out = [[r, c + 1, title]]; let n = r + 1; const part = (h, list, tag) => { out.push([n++, c + 1, h]); list.forEach((p, i) => { out.push([n, c, tag || i + 1], [n, c + 1, p[0], p[4]], [n, c + 2, p[1] || ''], [n, c + 3, p[2] || ''], [n, c + 4, p[3] ?? '']); n++; }); }; part('HOMMES', men); part('FEMMES', women); part('GARDIEN', goalie, 'G'); out.push([n, c, 'DIV']); return out; };
const bookOf = (o = {}) => [
  sheet('ÉQUIPES', [[1, 1, 1], [1, 2, '3vs3 DIVISION -A-'], [2, 2, 'NOM'], [3, 2, 'LYNX', G], [4, 2, 'HIBOUX', Y], [5, 2, 'CERFS', R]]),
  sheet('3A', [...block(2, 1, 'LYNX', [['LÉO CAPITAINE', '900001', 'H10B', o.leo ?? 8, Y], ['LUC INVENTÉ', '900002', o.luc || 'H11A', 6], ['0']], [['ODILE FICTIVE', '', 'W7C', 4]], [['GUY FILET - G', '900003', 'H10C', 7]]),
    ...block(12, 1, 'HIBOUX', [['HUGO PREMIER', '', 'H12A', 3]], [], []), ...block(12, 10, 'HIBOUX', [['HUGO DEUXIÈME', '', 'H12B', 2, Y], ...(o.more || [])], [], []), ...block(22, 1, 'CERFS', [['REMI PARTI', '', 'H12C', 1]], [], [])]),
  sheet('D3C LISTE', [[2, 1, 'JOUEUSES'], [2, 2, 'COTE'], [2, 3, 'SALAIRE'], [2, 5, 'JOUEURS'], [2, 6, 'COTE'], [2, 7, 'SALAIRE'], [3, 1, 'EVE LISTE'], [3, 2, 'W8A'], [3, 3, 3], [3, 5, 'LUC INVENTÉ'], [3, 6, 'H11A'], [3, 7, 6], [4, 1, 'TOTAL'], [5, 1, 'ANCIENNE JOUEUSE']])];
const f = inscription(bookOf()); assert.ok(isInscription(bookOf()) && !isAlignement(bookOf()));
assert.deepEqual(f.leagues['3v3-a'].teams.map((t) => [t.name, t.state, t.players.map((p) => p.name + (p.captain ? '*' : '')).join()]), [['Lynx', 'yes', 'Léo Capitaine*,Luc Inventé,Odile Fictive,Guy Filet'], ['Hiboux', 'maybe', 'Hugo Deuxième*'], ['Cerfs', 'no', 'Remi Parti']], 'colours, and the version at the right');
assert.deepEqual(f.twice, ['3v3-a:hiboux']); assert.equal(inscription(bookOf(), { left: ['3v3-a:hiboux'] }).leagues['3v3-a'].teams[1].players[0].name, 'Hugo Premier');
assert.deepEqual(f.leagues.draft.list.map((p) => [p.name, p.sex, p.salary]), [['Eve Liste', 'f', 3], ['Luc Inventé', 'm', 6]], 'the sign-ups stop at the total');
assert.equal(openBook(F.xlsx([{ name: 'Un', widths: [10], rows: [['Été', 3]] }]))[0].at(1, 1).v, 'Été', 'a real .xlsx is read');

// ---------- a database: last season with two teams, the season to prepare, a draft league beside it ----------
const schema = readdirSync(path.join(root, 'tools/migrations')).filter((x) => x.endsWith('.sql')).sort().map((x) => readFileSync(path.join(root, 'tools/migrations', x), 'utf8')).join('\n');
const start = schema + `
INSERT INTO seasons (id, key, name, seq, status, created_at) VALUES (1, 'automne-2026', 'Automne 2026', 202603, 'active', 1), (3, 'hiver-2027', 'Hiver 2027', 202701, 'upcoming', 1);
INSERT INTO people (id, name, sex, nid, created_at) VALUES (1, 'Léo Capitaine', 'm', '900001', 1), (2, 'Luc Inventé', 'm', '900002', 1), (3, 'Guy Filet', 'm', NULL, 1), (4, 'Eve Liste', 'f', NULL, 1), (5, 'Odyle Fictive', 'f', NULL, 1);
INSERT INTO teams (id, season_id, league, name, abb, created_at) VALUES (1, 1, '3v3-a', 'LYNX', 'LYN', 1), (2, 1, '3v3-a', 'Hiboux', 'HIB', 1), (3, 3, 'draft', 'Draft Loups', 'LOU', 1);
INSERT INTO section_players (season_id, section, person_id, salary_s, created_at) VALUES (3, 'draft', 2, 9, 1), (3, 'draft', 4, 3, 1);
INSERT INTO league_players (season_id, league, person_id, pos, created_at) VALUES (3, 'draft', 2, 's', 1), (3, 'draft', 4, 's', 1);
INSERT INTO drafts (id, season_id, league, status, screen_key, captain_key, created_at) VALUES (1, 3, 'draft', 'setup', 'k1', 'k2', 1);`;
const sectionOf = (l) => ({ draft: 'draft', retro: 'draft', '3v3-a': 'teams', '3v3-b': 'teams' })[l], season = 'hiver-2027', leagues = ['3v3-a'], site = [];
const look = (db, file, o = {}) => compare({ db, sitePeople: site, season, file, leagues, sectionOf, ...o });
let a = load(start), c = look(a, f);
assert.deepEqual(c.asks.map((x) => x.key), ['who|fictive odile'], 'a close name is a question'); assert.ok(c.fresh.includes('Hugo Deuxième'), 'nobody close: a new person');
const choices = { 'who|fictive odile': 5 }; c = look(a, f, { choices }); assert.equal(c.asks.length, 0);
assert.ok(c.news.some((x) => /Cerfs does not come back/.test(x.text)) && !c.ops.some((o) => o.name === 'Cerfs'), 'a red team is not loaded');

// ---------- the changes, on a private copy ----------
const doIt = async (sql, ops) => { const before = load(sql), { db, call } = await openCopy(sql, root); await make(ops, { db, call, season, source: 'test', sectionOf }); return { db, before, ...changes(before, db) }; };
let t = await doIt(start, c.ops); const db1 = t.db, q = (db, s, ...v) => { const r = db.prepare(s).get(...v); return r ? Object.values(r)[0] : null; };
assert.deepEqual(outside(t.rows, c.ops, sectionOf, 3), [], 'nothing moved outside the league');
assert.equal(teamIn(db1, 3, '3v3-a', 'Lynx').prev_team, 1, 'the team of last season comes along, with its name'); assert.equal(teamIn(db1, 3, '3v3-a', 'Lynx').name, 'LYNX');
assert.deepEqual([teamIn(db1, 3, '3v3-a', 'Lynx').to_confirm, teamIn(db1, 3, '3v3-a', 'Hiboux').to_confirm], [0, 1]);
assert.equal(q(db1, "SELECT COUNT(*) FROM rosters WHERE season_id = 3 AND league = '3v3-a'"), 5); assert.equal(q(db1, "SELECT GROUP_CONCAT(person_id) FROM league_players WHERE season_id = 3 AND league = '3v3-a' AND hold = 'captain' AND person_id < 6"), '1');
assert.equal(q(db1, 'SELECT nid FROM people WHERE id = 3'), '900003', 'a missing NBHPA number is filled'); assert.equal(q(db1, 'SELECT name FROM people WHERE id = 5'), 'Odyle Fictive', 'our spelling stays');
assert.equal(q(db1, "SELECT salary_s FROM section_players WHERE season_id = 3 AND section = 'draft' AND person_id = 2"), 9, 'the salary of the other section does not move');
assert.equal(q(db1, 'SELECT salary_g FROM section_players WHERE season_id = 3 AND section = ? AND person_id = 3', 'teams'), 7); assert.equal(q(db1, "SELECT cote FROM ratings WHERE person_id = 1 AND pos = 's'"), 'H10B');
assert.equal(q(db1, 'SELECT COUNT(*) FROM inscriptions WHERE amount IS NOT NULL'), 0, 'no price is invented');
assert.equal(q(db1, "SELECT COUNT(*) FROM rosters WHERE league = 'draft'"), 0);
// the SQL gives the live database the same rows, and says "system" in the journal
const live = load(start); live.exec(t.sql.join('\n')); assert.equal(missing(live, t.rows), null); assert.deepEqual([...live.prepare('SELECT DISTINCT actor_kind AS k FROM audit').all()].map((x) => x.k), ['system']);
assert.equal(q(live, 'SELECT COUNT(*) FROM admins') + q(live, 'SELECT COUNT(*) FROM sessions'), 0, 'the admin of the copy stays in the copy');
assert.equal(sameAs((await doIt(start, c.ops)).rows), sameAs(t.rows), 'the same plan twice gives the same rows');
live.exec("UPDATE teams SET to_confirm = 0"); assert.match(missing(live, t.rows), /^teams new/, 'a row that is not as planned is seen');

// ---------- the next file: three ways ----------
const now = start + '\n' + t.sql.join('\n'), base = look(load(now), f, { choices }).base;
assert.equal(look(load(now), f, { choices, baseline: base }).ops.length, 0, 'the same file again: nothing to do');
const hand = now + "\nUPDATE section_players SET salary_s = 7 WHERE section = 'teams' AND person_id = 1;";
c = look(load(hand), f, { choices, baseline: base }); assert.deepEqual([c.ops.length, c.kept.length, c.asks.length], [0, 1, 0], 'the file did not move: the correction made in the admin stays');
c = look(load(hand), inscription(bookOf({ leo: 9 })), { choices, baseline: base }); assert.deepEqual([c.ops.length, c.asks.map((x) => [x.file, x.ours, x.before])], [0, [[9, 7, 8]]], 'both moved: a question');
c = look(load(now), inscription(bookOf({ leo: 9 })), { choices, baseline: base }); assert.deepEqual(c.ops.map((o) => [o.do, o.value]), [['salary', 9]], 'only the file moved: a change');
c = look(load(hand), inscription(bookOf({ leo: 9 })), { choices: { ...choices, [`salary|teams|1|s`]: 'file' }, baseline: base }); assert.deepEqual(c.ops.map((o) => o.value), [9], 'the answer');
const less = inscription(bookOf()); less.leagues['3v3-a'].teams[0].players = less.leagues['3v3-a'].teams[0].players.filter((p) => p.name !== 'Luc Inventé');
c = look(load(now), less, { choices, baseline: base }); assert.deepEqual([c.ops.length, c.asks.map((x) => [x.ask, x.key])], [0, [['gone', 'gone|3v3-a|2']]], 'nobody is removed without a yes');
c = look(load(now), less, { choices: { ...choices, 'gone|3v3-a|2': 'file' }, baseline: base }); assert.deepEqual(c.ops.map((o) => o.do), ['off']);
t = await doIt(now, c.ops); assert.deepEqual([q(t.db, "SELECT COUNT(*) FROM league_players WHERE season_id = 3 AND league = '3v3-a' AND person_id = 2"), q(t.db, "SELECT COUNT(*) FROM league_players WHERE season_id = 3 AND league = 'draft' AND person_id = 2")], [0, 1], 'out of this league only');
const live2 = load(now); live2.exec(t.sql.join('\n')); assert.equal(missing(live2, t.rows), null, 'a removal too');

// ---------- changes said in a sentence ----------
t = await doIt(now, [{ do: 'on', league: '3v3-a', team: 'Hiboux', player: 'Luc Inventé' }, { do: 'captain', league: '3v3-a', player: 'Luc Inventé' }, { do: 'number', league: '3v3-a', player: 'Luc Inventé', value: '14' }, { do: 'salary', league: '3v3-a', player: 'Luc Inventé', value: 5 }, { do: 'confirm', league: '3v3-a', team: 'Hiboux', maybe: false }, { do: 'rule', league: '3v3-a', salary_cap: 50 }, { do: 'person', player: 'Eve Liste', year: 1990 }]);
assert.deepEqual({ ...t.db.prepare("SELECT t.name, r.jersey FROM rosters r JOIN teams t ON t.id = r.team_id WHERE r.season_id = 3 AND r.person_id = 2 AND r.removed_at IS NULL AND r.league = '3v3-a'").get() }, { name: 'Hiboux', jersey: '14' });
assert.deepEqual([q(t.db, "SELECT salary_cap FROM season_leagues WHERE season_id = 3 AND league = '3v3-a'"), q(t.db, 'SELECT birth_year FROM people WHERE id = 4')], [50, 1990]);
await assert.rejects(doIt(now, [{ do: 'salary', league: '3v3-a', player: 'Luk Inventé', value: 5 }]), /nobody is "Luk Inventé": Luc Inventé/, 'a name that is not ours: the close ones, nothing done');
await assert.rejects(doIt(now, [{ do: 'on', league: '3v3-a', team: 'Aigles', player: 'Luc Inventé' }]), /no team Aigles/);
// two records of one person (owner, 2026-12-29): one stays with its lists, and takes the numbers and the rating of the other
{
  const two = start + "\nINSERT INTO people (id, site_id, nid, name, sex, created_at) VALUES (8, 'L0777', '900008', 'Évelyne Liste', 'f', 1); INSERT INTO ratings (person_id, pos, cote, salary, updated_at) VALUES (4, 's', 'W8A', 3, 1), (8, 's', 'W9C', 1, 1), (8, 'g', 'W9B', 5, 1);", ops = [{ do: 'merge', player: 'Eve Liste', same: { id: 8 } }];
  const x = await doIt(two, ops); assert.deepEqual(outside(x.rows, ops, sectionOf, 3), []); assert.equal(outside(x.rows, [{ do: 'person' }], sectionOf, 3).length, 1, 'a person who goes with no merge is stopped');
  assert.deepEqual({ ...x.db.prepare('SELECT name, site_id, nid FROM people WHERE id = 4').get() }, { name: 'Eve Liste', site_id: 'L0777', nid: '900008' }); assert.equal(q(x.db, 'SELECT COUNT(*) FROM people WHERE id = 8'), 0);
  assert.deepEqual(x.db.prepare('SELECT pos, cote, salary FROM ratings WHERE person_id = 4 ORDER BY pos').all().map((r) => Object.values(r)), [['g', 'W9B', 5], ['s', 'W8A', 3]], 'ours stays'); assert.equal(q(x.db, 'SELECT salary_s FROM section_players WHERE person_id = 4'), 3); assert.equal(q(x.db, 'SELECT COUNT(*) FROM league_players WHERE person_id = 4'), 1);
  const live = load(two); live.exec(x.sql.join('\n')); assert.equal(q(live, 'SELECT nid FROM people WHERE id = 4'), '900008', 'the same as SQL');
  await assert.rejects(doIt(two, [{ do: 'merge', player: { id: 8 }, same: 'Eve Liste' }]), /is used in/, 'never the record that is on a list'); await assert.rejects(doIt(two, [{ do: 'merge', player: 'Luc Inventé', same: { id: 8 } }]), /two different values of nid/);
}
// the fence, and a draft that runs
t = await doIt(now, [{ do: 'salary', league: 'draft', player: 'Eve Liste', value: 6 }]); assert.equal(outside(t.rows, [{ do: 'salary', league: '3v3-a' }], sectionOf, 3).length, 1, 'a row of another section is seen');
await assert.rejects(doIt(now + "\nUPDATE drafts SET status = 'live';", [{ do: 'salary', league: 'draft', player: 'Eve Liste', value: 6 }]), /is running/, 'nothing moves in a league whose draft runs');

// ---------- the shirt numbers ----------
const game = [sheet('LDHML', [[2, 1, 'LYNX'], [2, 9, '3A'], [3, 2, 'HOMMES'], [4, 1, '9'], [4, 2, 'LUC INVENTÉ'], [4, 3, '900002'], [5, 1, '12'], [5, 2, 'HUGO DEUXIÈME'], [6, 2, 'REMPLAÇANT'], [7, 1, '99'], [7, 2, 'EVE LISTE']])];
assert.ok(isAlignement(game)); const nums = numbers(game); assert.deepEqual(nums.map((x) => [x.team, x.name, x.number]), [['LYNX', 'Luc Inventé', '9'], ['LYNX', 'Hugo Deuxième', '12']], 'not the replacements');
const sh = shirts({ db: load(now), sitePeople: site, season, list: nums }); assert.deepEqual([sh.ops.map((o) => o.value), sh.left.length], [['9'], 1], 'only a player of that very team');
console.log('OK: the league\'s data (workbook, three-way comparison, changes on a private copy, fence, SQL).');
