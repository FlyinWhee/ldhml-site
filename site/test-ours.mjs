// Our own data on a league page, read live from the tools (askOurs, askCareer in site/js/3-live.js; owner, 2026-12-29): the lineups, the
// captain, the substitutes, our names and logos, the past seasons; and that a wrong, late or missing answer changes nothing.
// Invented names over the real page of Retro. Run after node build.mjs.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), cfg = JSON.parse(await readFile(path.join(root, 'leagues.json'), 'utf8')), lg = cfg.leagues.find((l) => l.slug === 'retro');
const html = await readFile(path.join(root, 'dist', cfg.sections.find((s) => s.key === lg.section).path, lg.path || lg.slug, 'index.html'), 'utf8'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
/** The page with an answer of the tools per address (null: no answer). asked: every address of the tools it read. */
async function open(site, career, hash = '#home') {
  const asked = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(String(e.stack || e)); });
  const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.test/' + hash, beforeParse(x) {
    x.scrollTo = () => {};
    x.fetch = async (u) => {
      u = String(u); if (!u.startsWith('https://draft.ldhml.com/')) throw new TypeError('no network');   // NBHPA does not answer: our data must not need it
      asked.push(u.slice('https://draft.ldhml.com'.length)); const a = u.includes('/public/site?') ? site : u.includes('/public/career?') ? (typeof career === 'function' ? career(u) : career) : null;
      return a ? { ok: true, status: 200, json: async () => a } : { ok: false, status: 404, json: async () => ({}) };
    };
  } }).window;
  await wait(60);
  const go = async (h) => { w.location.hash = h; await wait(40); }, q = (s) => w.document.querySelector(s), all = (s) => [...w.document.querySelectorAll(s)], text = (s) => (q(s) || { textContent: '' }).textContent;
  return { w, go, q, all, text, asked };
}
const names = (p) => p.all('.p-roster .tbl tbody tr').map((r) => r.querySelector('.who').textContent.replace(/^\d+/, ''));

// ---------- the page as it is today: no answer from the tools ----------
const base = await open(null, null), D = base.w.LDHML_TEST.data, team = D.teams[0], other = D.teams[1], season = { no: cfg.seasonId, name: cfg.seasonName };
await base.go('#team-' + team.id); const before = names(base), ids = base.all('.p-roster .tbl tbody tr a.tl').map((a) => a.getAttribute('href').slice(8)); assert.ok(before.length >= 4);
assert.ok(!base.q('.cap, .nil, .nolnk'), 'no lineup: the page is what it was');
await base.go('#player-' + ids[0]); await wait(40); assert.match(base.text('.career'), /Saisons passées.*ne sont pas disponibles/);

// ---------- our lineups ----------
const [cap, reg, gone] = ids, mate = (id, more) => ({ id, name: 'Nom ' + id, pos: 's', ...more });
const site = { season, leagues: { retro: [{ id: team.id, name: 'Notre Nom', logo: 'img/aaaaaaaaaaaaaaaaaaaaaaaa', players: [mate(cap, { c: 1 }), mate(reg), mate(null, { name: 'Zed Invisible' }), mate(null, { name: 'Gus Filet', pos: 'g' })] }, { id: other.id, name: other.name, logo: null, players: [mate('L9998')] }, { id: '1', name: 'Inconnue', logo: null, players: [] }] } };
const rows = [{ season: 'Été 2026', league: 'retro', name: 'RETRO', pos: 's', po: 2, gp: 12, g: 5, a: 7, p: 12, pim: 240 }, { season: 'Été 2026', league: null, name: '3vs3 D', pos: 's', po: 0, gp: 8, g: 1, a: 1, p: 2, pim: 0 }, { season: 'Hiver 2026', league: '4v4-b', name: '4vs4 B', pos: 'g', po: 0, gp: 4, w: 3, l: 1, t: 0, ga: 10, so: 1 }];
const p = await open(site, (u) => ({ id: /id=(L\d+)/.exec(u)[1], rows }));
assert.deepEqual(p.asked.filter((u) => u.includes('/site')), ['/api/public/site?season=' + cfg.seasonId], 'one question, for the season of the page');
await p.go('#team-' + team.id);
assert.equal(p.text('h1'), 'Notre Nom'); assert.equal(p.q('.crest-lg.crest-own img').getAttribute('src'), 'https://draft.ldhml.com/img/aaaaaaaaaaaaaaaaaaaaaaaa');
assert.equal(names(p).length, 4, 'the four of our lineup, and nobody else'); assert.ok(names(p).includes('Zed Invisible') && names(p).includes('Gus Filet'));
assert.deepEqual(p.all('.p-roster .cap').map((c) => c.closest('.who').querySelector('a').getAttribute('href')), ['#player-' + cap], 'one captain');
{ const tr = p.all('.p-roster .tbl tbody tr').find((r) => /Zed Invisible/.test(r.textContent)); assert.ok(!tr.querySelector('a'), 'nobody to link to'); assert.match(tr.textContent, /^\d+Zed Invisible–+$/, 'dashes, never a zero'); assert.match(p.text('.p-roster'), /la NBHPA n’a pas de statistiques/); }
assert.equal(p.text('.grp [data-set="team.group=reg"] small'), '4'); p.q('.p-roster [data-sort^="team-skaters|name"]').click(); assert.equal(p.all('.p-roster .tbl')[0].querySelector('tbody tr:last-child .who').textContent.replace(/^\d+/, ''), 'Zed Invisible', 'always last');
p.q('[data-set="team.group=sub"]').click(); assert.ok(names(p).length >= before.length - 2 && !names(p).includes('Zed Invisible')); assert.match(p.text('.p-roster .note'), /Hors de l’alignement/); assert.ok(p.q(`.p-roster a[href="#player-${gone}"]`), 'not on the lineup: a substitute, with their numbers');
await p.go('#player-' + cap); assert.match(p.text('.kick'), /Capitaine/); await p.go('#player-' + gone); assert.match(p.text('.pteams'), /^SUB:/); assert.ok(!p.q('.pteams .is-main'));

// ---------- the numbers of NBHPA are the same with and without our data ----------
for (const h of ['#standings', '#players', '#goalies']) { await base.go(h); await p.go(h); const nums = (x) => x.all('.tbl tbody tr').map((r) => [...r.querySelectorAll('td.num')].map((c) => c.textContent).join()); assert.ok(nums(p).length); assert.deepEqual(nums(p), nums(base), h); }

// ---------- on our lineup, with an id and no numbers at NBHPA: a page too ----------
{ const quiet = structuredClone(site); quiet.leagues.retro[0].players.push(mate('L9901', { name: 'Yan Discret' }), mate('L9902', { name: 'Eve Mitaine', pos: 'g' }));
  const x = await open(quiet, (u) => ({ id: /id=(L\d+)/.exec(u)[1], rows }), '#player-L9901'); await wait(40);
  assert.equal(x.text('h1'), 'Yan Discret', 'opened on that page: it comes with our answer'); assert.match(x.text('.kick'), /Joueur/); assert.ok(x.q(`.pteams a[href="#team-${team.id}"]`)); assert.match(x.text('.pmain'), /pas de statistiques pour ce joueur dans cette ligue cette saison/); assert.ok(x.q('.pxl a[href$="#player-L9901"]'), 'and their section page'); assert.equal(x.all('.career .tbl').length, 2, 'the past seasons');
  await x.go('#team-' + team.id); assert.ok(x.q('.p-roster .nil a[href="#player-L9901"]') || x.q('.p-roster a[href="#player-L9901"]'), 'a link in the lineup'); await x.go('#player-L9902'); assert.match(x.text('.kick'), /Gardien/);
  for (const h of ['#players', '#goalies', '#home', '#leaders', '#standings']) { await x.go(h); assert.ok(!/Discret|Mitaine/.test(x.text('main')), 'no numbers: in no ranking, ' + h); }
  await x.go('#player-L9903'); assert.match(x.text('main'), /introuvable/); x.w.close();
  const late = await open({ season, leagues: {} }, null, '#player-L9901'); assert.match(late.text('main'), /introuvable/, 'answered, and not there'); late.w.close(); }

// ---------- the past seasons ----------
await p.go('#player-' + reg); assert.equal(p.all('.career .tbl').length, 2); assert.equal(p.all('.career tbody tr').length, 2, 'one line per season'); assert.match(p.text('.career tbody tr'), /Été 2026 2 ligues dont 2 MJ en séries206814/);
p.q('[data-career]').click(); assert.equal(p.all('.career tbody tr').length, 4, 'its leagues open under it'); assert.match(p.text('.career .cin'), /Retro dont 2 MJ en séries125712/); assert.equal(p.q('[data-career]').getAttribute('aria-expanded'), 'true');
assert.match(p.text('.career tfoot'), /1 saison206814/); assert.match(p.all('.career tfoot')[1].textContent, /1 saison4310102[.,]501/); { const old = p.all('.career .lgb').find((b) => /3v3 D/.test(b.textContent)); assert.ok(old.querySelector('.lg-logo-dek') && !old.querySelector('a'), 'a league that no longer runs: the same badge, with a logo and no link'); } assert.ok(p.q('.career a.lgb-l[href$="draft/retro/"]')); assert.match(p.text('.career'), /La saison en cours n’est pas comptée/);
{ const n = () => p.asked.filter((u) => u.includes('/career') && u.includes(reg)).length; await p.go('#home'); await p.go('#player-' + reg); assert.equal(n(), 1, 'asked once per person'); assert.ok(p.q('.career .tbl')); }
{ const e = await open(site, (u) => ({ id: /id=(L\d+)/.exec(u)[1], rows: [] }), '#player-' + reg); assert.match(e.text('.career'), /Aucune saison passée/, 'opened on the player page'); e.w.close(); }

// ---------- a wrong answer changes nothing ----------
for (const bad of [{ ...site, season: { no: 1, name: 'x' } }, { ...site, leagues: {} }, { season, leagues: { retro: 'x' } }, { season, leagues: { retro: [{ id: '1', name: 'Autre', players: [mate(cap)] }] } }, { season, leagues: { retro: [{ id: team.id, name: 'Vide', logo: null, players: [] }] } }, {}]) {
  const x = await open(bad, { id: 'L0000', rows }); await x.go('#team-' + team.id); assert.deepEqual(names(x), before, JSON.stringify(bad).slice(0, 80)); await x.go('#player-' + cap); assert.match(x.text('.career'), /ne sont pas disponibles/, 'the career of somebody else is refused'); x.w.close();
}
assert.deepEqual(errors, []); base.w.close(); p.w.close();
console.log('Our data on the site: passed (lineups, captain, substitutes, names and logos, past seasons, wrong answers).');
process.exit(0);
