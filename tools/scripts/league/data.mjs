// The league's data, kept up to date from its files or from a sentence (owner, 2026-12-29). The method is in .claude/skills/league-data/SKILL.md.
//   node tools/scripts/league/data.mjs plan  --season hiver-2027 --file "private/…/Inscription….xlsx" [--leagues a,b] [--left 4v4-b:chiefs]
//   node tools/scripts/league/data.mjs plan  --season hiver-2027 --do changes.json        changes written by hand (changes.mjs)
//   node tools/scripts/league/data.mjs apply private/updates/<stamp> --yes                writes the plan to the live database
//   node tools/scripts/league/data.mjs show  --season hiver-2027 [--leagues a,b]          what the admin has
// plan writes nothing live: it takes an export, makes the changes on a private copy with the code of the admin, and shows the differences.
// The answers to its questions go in private/league-files/<season>/choices.json: { "<key>": "file" | "ours" | a person id | "new" | a value }.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pull, run, load, openCopy, changes, sameAs, missing, readSql, stamp } from './copy.mjs';
import { make, outside, seasonOf } from './changes.mjs';
import { compare, shirts } from './compare.mjs';
import { openBook, inscription, isInscription, isAlignement, numbers } from './workbook.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), [cmd, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1]; }, list = (k) => (opt(k) ? opt(k).split(',') : null), read = (f, none) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : none), abs = (f) => path.resolve(root, f);
const sitePeople = () => read(path.join(root, 'dist-tools/data/people.json'), { people: [] }).people, sections = read(path.join(root, 'dist-tools/data/season.json'), null);
const save = (f, x) => writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x, null, 1));
const stop = (s) => { console.error('STOP: ' + s); process.exit(1); };
if (!sections) stop('run node build.mjs first');
const leagueSections = (db) => { const m = new Map(sections.leagues.map((l) => [l.slug, l.section])); for (const l of db.prepare('SELECT slug, section FROM leagues').all()) m.set(l.slug, l.section); return (lg) => m.get(lg); };

/** The changes on a private copy: { rows, sql }; stops when something outside the leagues of the plan moved. */
async function trial(sql, { ops, season, source }) {
  const before = load(sql), { db, call } = await openCopy(sql, root), sectionOf = leagueSections(db);
  await make(ops, { db, call, season, source, sectionOf });
  const c = changes(before, db), out = outside(c.rows, ops, sectionOf, seasonOf(db, season).id);
  if (out.length) stop('a change outside the leagues of this plan: ' + JSON.stringify(out[0]).slice(0, 300));
  return { ...c, db };
}
const count = (rows) => Object.entries(rows.reduce((o, r) => { const k = `${r.t} ${r.how}`; o[k] = (o[k] || 0) + 1; return o; }, {})).map(([k, n]) => `${k} ${n}`).join(', ');

/** A file against a database, with the answers and the last time. */
function against(db, { file, season, leagues, left, home }) {
  const book = openBook(readFileSync(file)), o = { db, sitePeople: sitePeople(), season, leagues, choices: read(path.join(home, 'choices.json'), {}), baseline: read(path.join(home, 'baseline.json'), {}) };
  if (isInscription(book)) { const f = inscription(book, { left: left || [] }); return { ...compare({ ...o, file: f, sectionOf: leagueSections(db) }), twice: f.twice, unread: f.unread }; }
  if (isAlignement(book)) return shirts({ ...o, list: numbers(book) });
  return stop('this file is not an Inscription nor an Alignement workbook');
}

if (cmd === 'plan') {
  const season = opt('season') || stop('--season'), sql = readSql(opt('export') ? abs(opt('export')) : pull(root)), db = load(sql), dir = path.join(root, 'private/updates', stamp());
  const from = { season, leagues: list('leagues'), left: list('left'), home: path.join(root, 'private/league-files', seasonFolder(season)), file: opt('do') ? null : abs(opt('file') || stop('--file or --do')) };
  const source = from.file ? path.basename(from.file) : 'changes', r = from.file ? against(db, from) : { ops: read(abs(opt('do')), null) || stop('no file ' + opt('do')), kept: [], asks: [], fresh: [] };
  if (!from.file) r.news = r.ops.map((o) => ({ text: JSON.stringify(o) }));
  if (r.twice && r.twice.length) console.log('two versions side by side, the right one counts: ' + r.twice.join(', '));
  if (r.unread && r.unread.length) console.log('sheets not read: ' + r.unread.join(', '));
  console.log(`\nCHANGES (${r.news.length})`); for (const x of r.news) console.log(`  ${x.text}${x.file === undefined || typeof x.file === 'object' || x.skip ? '' : `: ${x.ours == null ? '' : x.ours + ' -> '}${x.file}`}`);
  if (r.fresh.length) console.log(`\nNEW PEOPLE (${r.fresh.length})\n  ${r.fresh.join('\n  ')}`);
  if (r.kept.length) console.log(`\nKEPT: corrected in the admin, the file did not move (${r.kept.length})\n  ${r.kept.map((x) => `${x.text}: ours ${JSON.stringify(x.ours)}, file ${JSON.stringify(x.file)}`).join('\n  ')}`);
  if (r.left && r.left.length) console.log(`\nLEFT: not on that team this season (${r.left.length})\n  ${r.left.join('\n  ')}`);
  if (r.asks.length) console.log(`\nQUESTIONS (${r.asks.length})\n  ${r.asks.map((x) => `[${x.key}] ${x.text || `${x.file} (${x.how}): ${x.ours.join(' | ')}`}${x.ask === 'value' ? `: file ${JSON.stringify(x.file)}, ours ${JSON.stringify(x.ours)}` : ''}`).join('\n  ')}`);
  if (!r.ops.length) { console.log('\nNothing to write.'); process.exit(0); }
  const t = await trial(sql, { ops: r.ops, season, source });
  mkdirSync(dir, { recursive: true }); save(path.join(dir, 'plan.json'), { ...from, source, ops: r.ops, same: sameAs(t.rows) }); save(path.join(dir, 'report.json'), r); save(path.join(dir, 'changes.sql'), t.sql.join('\n'));
  console.log(`\nTried on a private copy: ${count(t.rows)}\nThe plan: ${path.relative(root, dir)}   (nothing is live yet)`);
} else if (cmd === 'apply') {
  const dir = abs(rest[0] || stop('which plan?')), plan = read(path.join(dir, 'plan.json'), null) || stop('no plan in ' + dir);
  if (!rest.includes('--yes')) stop('apply writes to the live database: add --yes after the owner said yes');
  const backup = pull(root, 'before-update'), t = await trial(readSql(backup), plan);
  if (sameAs(t.rows) !== plan.same) stop('the live data changed since the plan: make the plan again');
  const f = path.join(dir, 'live.sql'); save(f, t.sql.join('\n')); run(root, f);
  const now = load(readSql(pull(root, 'after-update'))), bad = missing(now, t.rows); if (bad) stop('written, but one row is not as planned: ' + bad + '\nThe backup: ' + backup);
  if (plan.file) {   // the values of this file are "the last time" of the next one; an answer serves once, except who somebody is and who stays
    const bf = path.join(plan.home, 'baseline.json'), cf = path.join(plan.home, 'choices.json'), base = { ...read(bf, {}), ...against(now, plan).base }, said = read(cf, {});
    mkdirSync(plan.home, { recursive: true }); save(bf, base); save(cf, Object.fromEntries(Object.entries(said).filter(([k, v]) => k.startsWith('who|') || (/^(gone|team)\|/.test(k) && v === 'ours'))));
  }
  console.log(`Live, and checked row by row: ${count(t.rows)}\nThe backup before it: ${path.relative(root, backup)}`);
} else if (cmd === 'show') {
  const db = load(readSql(opt('export') ? abs(opt('export')) : pull(root))), S = seasonOf(db, opt('season') || stop('--season')), want = list('leagues'), sectionOf = leagueSections(db);
  for (const t of db.prepare('SELECT * FROM teams WHERE season_id = ? ORDER BY league, name').all(S.id).filter((x) => !want || want.includes(x.league))) {
    console.log(`\n${t.league} · ${t.name}${t.to_confirm ? ' (to confirm)' : ''}`);
    for (const p of db.prepare(`SELECT p.id, p.name, p.sex, r.pos, r.jersey, u.hold, CASE r.pos WHEN 'g' THEN s.salary_g ELSE s.salary_s END AS sal FROM rosters r JOIN people p ON p.id = r.person_id LEFT JOIN league_players u ON u.season_id = r.season_id AND u.league = r.league AND u.person_id = r.person_id
      LEFT JOIN section_players s ON s.season_id = r.season_id AND s.section = ? AND s.person_id = r.person_id WHERE r.team_id = ? AND r.removed_at IS NULL ORDER BY r.pos DESC, p.sex DESC, p.name`).all(sectionOf(t.league), t.id)) console.log(`  ${p.id} ${p.name}${p.hold === 'captain' ? ' (C)' : ''} ${p.pos === 'g' ? 'G' : p.sex || '?'} ${p.sal ?? '-'}${p.jersey ? ' #' + p.jersey : ''}`);
  }
} else stop('plan, apply or show');

function seasonFolder(key) { const m = /^(\w+)-(\d{4})$/.exec(key); return m ? `${m[2]}-${m[1]}` : key; }
