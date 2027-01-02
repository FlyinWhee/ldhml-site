// The draft night (docs/draft.md): the file reader, the import, the draft engine, the pages. Invented players only.
// Same setup as test-tools.mjs: the real Worker on an in-memory SQLite, the pages in jsdom. Needs a build.
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { JSDOM, VirtualConsole } from 'jsdom';
import worker from '../src/worker.js';
import { makeD1, makeAssets } from './d1-shim.mjs';
import '../public/shared/playerfile.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), F = globalThis.LDFile, ORIGIN = 'http://localhost:8787';
const quiet = console.log;

// ---------- the reader ----------
{
  // several lists side by side, a goalie list, numbers as text, a title over them
  const g = F.paste(['LIGUE TEST AUTOMNE', '', '# NBHPA\tFEMMES\tSALAIRE\t\t# NBHPA\tHOMMES\tSALAIRE\t\t# NBHPA\tGARDIEN\tSALAIRE',
    '1001\tALICE EXEMPLE\t3,5\t\t1002\tMARC-ANDRÉ FICTIF\t8.25\t\t1003\tPAUL BUTOIR\t4', '\tBÉA MODÈLE\t0\t\t\tLUC INVENTÉ\t\t\t\t\t', 'TOTAL\t\t3.5'].join('\n'));
  const l = F.lists(g), p = l.flatMap((x) => x.people), by = Object.fromEntries(p.map((x) => [x.name, x]));
  assert.equal(p.length, 5, 'five players, no title, no total');
  assert.deepEqual([by['Alice Exemple'].sex, by['Alice Exemple'].salary, by['Alice Exemple'].nid], ['f', 3.5, '1001']);
  assert.deepEqual([by['Marc-André Fictif'].sex, by['Marc-André Fictif'].salary], ['m', 8.25]);
  assert.deepEqual([by['Paul Butoir'].pos, by['Paul Butoir'].salary_g], ['g', 4]);
  assert.equal(by['Béa Modèle'].salary, null, '0 = not rated');
  assert.ok(!l[0].team, 'one league list is not a team');
  // one list per team
  const tm = F.lists(F.paste('LYNX\n#\tJOUEURS\tSALAIRE\n1\tJean Un\t2\n2\tJean Deux\t3\n\nHIBOUX\n#\tJOUEURS\tSALAIRE\n1\tJean Trois\t2\n2\tJean Quatre - G\t3'));
  assert.deepEqual(tm.map((x) => [x.title, x.team, x.people.length]), [['LYNX', true, 2], ['HIBOUX', true, 2]]);
  assert.equal(tm[1].people[1].pos, 'g', '"- G" marks a goalie');
  // the answers of a sign-up form: free questions, two leagues, the last answer of a person counts; e-mails never read
  const f = F.lists(F.paste(['Horodateur,Adresse courriel,Prénom,Nom de famille,Êtes-vous un homme ou une femme ?,Date de naissance,Quelle est votre position ?,Dans quelle ligue ?',
    '2026-12-01 10:00,a@example.test,Alice,Exemple,Femme,1990-05-02,Attaquant,Rétro', '2026-12-02 10:00,b@example.test,Luc,Inventé,Homme,1988-01-20,"Attaquant, Défenseur",Rétro', '2026-12-03 10:00,a@example.test,Alice,Exemple,Femme,1990-05-02,Gardien,Rétro', '2026-12-03 11:00,c@example.test,Zoé,Autre,Femme,1999-05-02,Défenseur,Draft'].join('\n')));
  assert.deepEqual(f.map((x) => [x.title, x.people.length, x.form]), [['Draft', 1, true], ['Rétro', 3, true]]);
  const m = F.merge(f[1].people), al = m.find((x) => x.name === 'Alice Exemple');
  assert.equal(m.length, 2); assert.deepEqual([al.pos, al.sex, al.birth_year, al.birth_month], ['g', 'f', 1990, 5]);
  assert.ok(m.find((x) => x.name === 'Luc Inventé').pos === 's' && !('role' in m[0]), 'players and goalies only: "Attaquant, Défenseur" is a player');
  assert.ok(!JSON.stringify(f).includes('example.test'), 'no e-mail in what the reader returns');
  // a real .xlsx (zip, deflate, shared strings)
  const zip = (files) => { const parts = [], dir = []; let at = 0; for (const [n, t] of Object.entries(files)) { const raw = Buffer.from(t), d = deflateRawSync(raw), nm = Buffer.from(n), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42); parts.push(h, nm, d); dir.push(c, nm); at += 30 + nm.length + d.length; } const cd = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16); const b = Buffer.concat([...parts, cd, e]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const sheets = await F.read(zip({ 'xl/workbook.xml': '<workbook><sheets><sheet name="Liste &amp; co" sheetId="1" r:id="rId1"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>', 'xl/sharedStrings.xml': '<sst><si><t>NOM</t></si><si><t>SALAIRE</t></si><si><r><t>Jean </t></r><r><t>Test</t></r></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>4.5</v></c></row></sheetData></worksheet>' }), 'x.xlsx');
  assert.equal(sheets[0].name, 'Liste & co'); assert.deepEqual(F.lists(sheets[0].grid)[0].people.map((x) => [x.name, x.salary]), [['Jean Test', 4.5]]);
  await assert.rejects(F.read(new Uint8Array([0xd0, 0xcf, 0, 0]).buffer, 'x.xls'), /old_xls/);
  // matching: the NBHPA no., then the name, then a close name to approve
  const ix = F.index([{ id: 1, nid: '1001', name: 'Alice Exemple', sex: 'f' }, { id: 2, nid: '55', name: 'Luc Inventé', sex: 'm' }, { id: 3, name: 'Jean Test' }, { id: 4, name: 'Jean Test' }]);
  const how = (o) => F.match(o, ix).how;
  assert.equal(how({ name: 'ALICE EXEMPLE', nid: '1001' }), 'nid'); assert.equal(how({ name: 'Luc Invente' }), 'name');
  assert.equal(how({ name: 'Luc Inventer' }), 'close'); assert.equal(how({ name: 'Tout Autre', nid: '1001' }), 'nid_name');
  assert.equal(how({ name: 'Luc Inventé', nid: '99' }), 'name_nid'); assert.equal(how({ name: 'Jean Test' }), 'many'); assert.equal(how({ name: 'Personne Connue' }), 'new');
  // a draft order, in its usual shapes
  const T = [{ id: 7, name: 'Draft Lynx', abb: 'LYN' }, { id: 8, name: 'Hiboux', abb: 'HIB' }], ord = (x) => F.order(F.paste(x), T).picks.map((k) => [k.round, k.team]);
  const want = [[1, 7], [1, 8], [2, 8], [2, 7]];
  assert.deepEqual(ord('Ronde\tChoix\tÉquipe\n1\t1\tLYNX\n1\t2\tHIBOUX\n2\t3\tHIB\n2\t4\tDraft Lynx'), want, 'a table');
  assert.deepEqual(ord('Ronde 1\tLynx\tHiboux\nRonde 2\tHiboux\tLynx'), want, 'one row per round');
  assert.deepEqual(ord('Ronde 1\tRonde 2\nLynx\tHiboux\nHiboux\tLynx'), [[1, 7], [1, 8], [2, 8], [2, 7]], 'one column per round');
  assert.deepEqual(ord('Ronde 1\n1. Lynx\n2. Hiboux\nRonde 2\nHiboux\nLynx'), want, 'a plain list');
  assert.deepEqual(F.order(F.paste('Ronde 1\tLynx\tCastors'), T).unknown, ['Castors']);
}

// ---------- the templates: what we give out, we can read back ----------
{
  const book = F.xlsx([{ name: 'Joueurs', rows: [['NO NBHPA', 'PRENOM', 'NOM', 'SEXE', 'NAISSANCE', 'POSITION', 'SALAIRE', 'EQUIPE', 'CAPITAINE'], ['12345', 'Marc', 'Exemple', 'H', '1990-05-14', 'Attaque', 7.5, 'Lynx', 'x'], ['', 'Julie', 'Inventée', 'F', '1988', 'Défense', 4, '', ''], ['', 'Paul', 'Fictif', 'H', '', 'Gardien', '6,5', '', '']], widths: [9, 9, 9, 9, 9, 9, 9, 9, 9], choices: { 3: ['H', 'F'] } }, { name: 'Aide & notes', rows: [['Colonne'], ['NOM']], widths: [9] }]);
  const back = await F.read(book.buffer, 'modele.xlsx'); assert.deepEqual(back.map((x) => x.name), ['Joueurs', 'Aide & notes']); assert.equal(F.lists(back[1].grid).length, 0);
  const ls = F.lists(back[0].grid); assert.deepEqual(ls.map((l) => [l.title, l.team, !!l.rest, l.people.map((p) => [p.name, p.sex, p.pos, p.salary, p.salary_g, p.nid, p.birth_year, !!p.cap])]), [['Lynx', true, false, [['Marc Exemple', 'm', 's', 7.5, null, '12345', 1990, true]]], ['', false, true, [['Julie Inventée', 'f', 's', 4, null, null, 1988, false], ['Paul Fictif', 'm', 'g', null, 6.5, null, null, false]]]], 'only the captains have a team');
  const ord = await F.read(F.xlsx([{ name: 'Ordre', rows: [['RONDE', 'CHOIX', 'EQUIPE'], [1, 1, 'Lynx'], [1, 2, 'Hiboux'], [2, 3, 'Hiboux']], widths: [9, 9, 9] }]).buffer, 'o.xlsx'); assert.deepEqual(F.order(ord[0].grid, [{ id: 1, name: 'Lynx', abb: 'LYN' }, { id: 2, name: 'Hiboux', abb: 'HIB' }]).picks.map((k) => [k.round, k.team]), [[1, 1], [1, 2], [2, 2]]);
}

// a player's row is not a header: sex "M" (also a salary header, "M" for millions) beside the position "Joueur" or "Gardien"
{
  const p = F.lists(F.paste('PRENOM\tNOM\tSEXE\tPOSITION\tSALAIRE\nMarc\tExemple\tM\tJoueur\t7,5\nPaul\tFictif\tM\tGardien\t4')).flatMap((l) => l.people);
  assert.deepEqual(p.map((x) => [x.name, x.sex, x.pos, x.salary, x.salary_g]), [['Marc Exemple', 'm', 's', 7.5, null], ['Paul Fictif', 'm', 'g', null, 4]]);
  assert.equal(F.lists(F.paste('JOUEUR\tM\tJOUEUSE\tM\nMarc Exemple\t7\tJulie Inventée\t3')).flatMap((l) => l.people).length, 2, 'M is still a salary header');
}
// the rules and the history, from any page (shared/draft-core.js)
{
  await import('../public/shared/draft-core.js'); const K = globalThis.LDDraftCore, P = (id, sex, team_id, salary, pos = 's') => ({ id, name: 'P' + id, sex, pos, salary, team_id });
  const s = { draft: {}, cap: 20, rules: { m: 2, f: 1 }, teams: [{ id: 1, name: 'Un', abb: 'UN' }, { id: 2, name: 'Deux', abb: 'DE' }], players: [P(1, 'm', 1, 8), P(2, 'm', 1, 8), P(3, 'm', null, 5), P(4, 'f', null, 3), P(5, 'm', null, 1, 'g'), P(6, 'f', 2, 9), P(7, null, null, 1), P(9, 'm', 1, 0, 'g'), P(10, 'm', 2, 0, 'g')],
    picks: [{ id: 11, no: 1, team_id: 1, person_id: 1, at: 50 }, { id: 12, no: 2, team_id: 1, person_id: null }, { id: 13, no: 3, team_id: 2, passed: true, at: 60 }, { id: 14, no: 4, team_id: 2, person_id: null }], trades: [{ id: 1, at: 55 }, { id: 2, at: 60 }] };
  assert.deepEqual(K.after(s, { 3: 1 }, {}, 12), [{ team: s.teams[0], issues: [{ k: 'cap', total: 21, over: 1 }, { k: 'm', n: 3, max: 2 }, { k: 'short', m: 0, f: 1, g: 0, left: 0 }] }]);
  assert.deepEqual(K.after(s, { 4: 1 }, {}, 12), [], 'the woman who was missing'); assert.deepEqual(K.after(s, { 9: null }, {}, 12)[0].issues, [{ k: 'short', m: 0, f: 1, g: 1, left: 0 }], 'a goalie is needed too'); assert.deepEqual(K.after(s, { 5: 1 }, {}, 12)[0].issues.map((x) => x.k), ['g', 'short'], 'a goalie is not a man of the team, and one is enough');
  assert.deepEqual(K.after(s, { 7: 1 }, {}).length, 0, 'sex not known: not counted'); assert.deepEqual(K.after(s, {}, { 12: 2 }).map((x) => [x.team.id, x.issues.map((y) => y.k)]), [[1, ['short']]], 'a pick given away');
  assert.deepEqual(K.after({ ...s, cap: null, rules: { m: null, f: null } }, { 3: 1 }, {}, 12), [], 'no rule, no warning');
  { // what stops a captain: the cap always; another rule only when this pick makes it worse; and a team that could never end under the cap
    const T = (o, list, picks) => ({ draft: { current: 1 }, cap: 20, rules: { m: 2, f: 1 }, teams: [{ id: 1, name: 'Un', abb: 'UN' }], players: list, picks: Array.from({ length: picks }, (_, i) => ({ id: i + 1, no: i + 1, team_id: 1, person_id: null })), trades: [], ...o }), why = (st, id) => K.breaks(st, id, 1, 1).map((x) => x.k);
    const G = P(20, 'm', 1, 0, 'g'), a = T({}, [G, P(1, 'm', 1, 6), P(2, 'm', null, 9), P(3, 'f', null, 8), P(4, 'f', null, 5), P(5, 'm', null, 5), P(6, 'm', null, 15)], 2); assert.deepEqual([2, 5, 3, 4, 6].map((x) => why(a, x)), [[], [], [], [], ['cap']]);
    assert.deepEqual(why({ ...a, cap: 19 }, 2), ['finish'], '6 + 9 = 15, and the last woman costs 5'); assert.deepEqual(K.would({ ...a, cap: 19 }, 2, 1, 1), [{ k: 'finish', left: 1, min: 5, room: 4 }]); assert.deepEqual(why({ ...a, cap: null }, 6), []);
    const b = T({}, [P(3, 'f', null, 8), P(5, 'm', null, 5), P(7, 'm', null, 1, 'g')], 2); assert.deepEqual([3, 5, 7].map((x) => why(b, x)), [[], [], []], 'too few picks since before: the missing players are still allowed'); assert.deepEqual(K.would(b, 3, 1, 1).map((x) => x.k), ['short'], 'the warning stays');
    const c = T({}, [G, P(1, 'm', 1, 1), P(2, 'm', 1, 1), P(3, 'm', null, 1), P(4, 'f', null, 1), P(5, 'f', null, 1, 'g'), P(6, null, null, 1)], 2); assert.deepEqual([3, 4, 5, 6].map((x) => K.full(c, x, 1)), [true, false, true, false], 'two men and a goalie: complete; the sex not known: not counted');
    assert.deepEqual(K.tooMany(c, { 3: 1, 2: null }), [], 'one for one'); assert.equal(K.full({ ...c, rules: {} }, 5, 1), false, 'no rule'); { const d = { ...c, rules: { m: 1, f: 1 } }; assert.deepEqual([K.full(d, 3, 1), K.full(d, 4, 1)], [true, false], 'over since before: only what makes it worse'); }
    const x = (ap, as, bp, bs) => K.balanced({ a_players: ap, a_slots: as, b_players: bp, b_slots: bs }); assert.deepEqual([x([1], [2], [], [3, 4]), x([1], [], [], []), x([], [], [], []), x([1], [2], [3], [])], [true, false, false, false], 'one player and one pick for two picks');
  }
  assert.deepEqual([K.gaa({ gp: 4, ga: 10, sa: 10, sv: 0 }), K.gaa({ gp: 0, ga: 0 }), K.pct], [2.5, null, undefined], 'a goalie: goals against per game, never a save percentage');
  assert.deepEqual(K.events(s).map((e) => (e.trade ? 't' + e.trade.id : 'p' + e.pick.no)), ['t2', 'p3', 't1', 'p1'], 'picks, passed turns and trades in the order they happened');
}

// ---------- the API ----------
const DB = await makeD1(path.join(root, 'tools/migrations'));
const env = { DB, ASSETS: makeAssets(path.join(root, 'dist-tools')), CODE_PEPPER: 'test-pepper-0123456789', DEV: '1', EMAIL_MODE: 'console', SUPER_ADMINS: 'boss@example.test' };
const call = async (p, body, cookie = jar) => {
  const res = await worker.fetch(new Request(ORIGIN + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: ORIGIN, Cookie: cookie, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json(), cookie: res.headers.get('Set-Cookie') };
};
const A = (p, b) => call('/api/admin' + p, b), one = async (q, ...v) => DB.prepare(q).bind(...v).first();
let jar = '';
const signIn = async (email) => { console.log = () => {}; const c = (await call('/api/admin/login/start', { email }, '')).data.devCode, r = await call('/api/admin/login/verify', { email, code: c }, ''); console.log = quiet; return r.cookie.split(';')[0]; };
for (const [e, n] of [['boss@example.test', 'Boss'], ['aide@example.test', 'Aide']]) await DB.prepare('INSERT INTO admins (email, name, created_at) VALUES (?, ?, 1)').bind(e, n).run();
const aide = await signIn('aide@example.test'); jar = await signIn('boss@example.test');
let r; const K0 = (s) => s.picks.find((k) => k.id === s.draft.current);
// the switches: everything off at the start; only a super admin changes them
assert.deepEqual((await A('/features')).data.features, { subs: false, cal: false, pay: false, captains: false });
assert.equal((await call('/api/admin/features', { key: 'pay', enabled: true }, aide)).status, 403);
assert.equal((await A('/features', { key: 'pay', enabled: true })).status, 200); assert.equal((await A('/features')).data.features.pay, true); await A('/features', { key: 'pay', enabled: false });

const old = (await A('/seasons', { name: 'Automne 2026', status: 'active' })).data.id, sid = (await A('/seasons', { name: 'Hiver 2027', status: 'upcoming' })).data.id;   // the next season is not in NBHPA
for (const [n, a] of [['Lynx', 'LYN'], ['Hiboux', 'HIB'], ['Castors', 'CAS']]) await A('/teams', { season_id: old, league: 'retro', name: n, abb: a });
// the rules of the league: cap, men and women per team; they come with the teams of the old season, a rule already set stays
assert.equal((await A('/rules', { season_id: old, league: 'retro', salary_cap: 41, team_m: 4, team_f: 'x' })).data.error, 'rules');
assert.equal((await A('/rules', { season_id: old, league: 'retro', salary_cap: 41, team_m: 4, team_f: 4 })).status, 200); await A('/rules', { season_id: sid, league: 'retro', team_m: 5 });
r = await A('/teams/copy', { from_season: old, season_id: sid, league: 'retro' }); assert.equal(r.data.added, 3);
assert.deepEqual(await one('SELECT salary_cap, team_m, team_f FROM season_leagues WHERE season_id = ? AND league = ?', sid, 'retro'), { salary_cap: 41, team_m: 5, team_f: 4 });
assert.equal((await A('/teams/copy', { from_season: old, season_id: sid, league: 'retro' })).data.added, 0, 'copying twice adds nothing');
const teams = (await A('/import/base?season=' + sid + '&league=retro')).data.teams, [CAS, HIB, LYN] = teams.map((x) => x.id);

// import: last season first (with salaries), then the sign-ups of the new one, twice
const imp = (rows, o = {}) => A('/import/players', { season_id: sid, league: 'retro', source: 'test', rows, ...o });
r = await imp([{ name: 'Luc Inventé', sex: 'm', pos: 's', salary: 6 }, { name: 'Paul Butoir', sex: 'm', pos: 'g', salary_g: 4 }], { season_id: old }); assert.equal(r.data.created, 2);
const id = async (n) => one('SELECT id FROM people WHERE name = ?', n).then((x) => x && x.id);
const luc = await id('Luc Inventé'), paul = await id('Paul Butoir');
r = await imp([{ id: luc, name: 'Luc Inventé', pos: null }, { id: paul, name: 'Paul Butoir', pos: null, birth_year: 1985, birth_month: 3 }, { name: 'Alice Exemple', sex: 'f', pos: 's', salary: 3 }, { name: 'Zoé Autre', sex: 'f', pos: 's' }], { carry: true });
assert.deepEqual([r.data.rows, r.data.created, r.data.matched, r.data.signed, r.data.carried], [4, 2, 2, 4, 2]);
assert.equal((await one('SELECT salary_s FROM section_players WHERE season_id = ? AND person_id = ?', sid, luc)).salary_s, 6, 'the salary of last season, when the file has none');
const alice = await id('Alice Exemple'), zoe = await id('Zoé Autre');
// the file is the truth: a corrected name, sex, position and salary replace ours; an empty cell keeps them; nobody twice, nobody out
r = await imp([{ id: paul, name: 'Paul Butoir', pos: 'g' }, { id: luc, name: 'Lucas Inventé', sex: 'm', pos: null, salary: 7 }, { name: 'Marc Nouveau', sex: 'm', pos: 's', salary: 5 }]);
assert.deepEqual([r.data.signed, r.data.created, r.data.renamed], [1, 1, 1]);
assert.equal(await id('Lucas Inventé'), luc); assert.equal((await one('SELECT salary_s FROM section_players WHERE season_id = ? AND person_id = ?', sid, luc)).salary_s, 7);
await imp([{ id: paul, name: 'Paul Butoir', pos: null }]);
assert.equal((await one('SELECT pos FROM league_players WHERE season_id = ? AND person_id = ?', sid, paul)).pos, 'g', 'no position in the file: the known one stays');
assert.deepEqual(await one('SELECT birth_year, birth_month FROM people WHERE id = ?', paul), { birth_year: 1985, birth_month: 3 });
const marc = await id('Marc Nouveau');
r = await imp([{ id: luc, name: 'X' }, { id: luc, name: 'Y' }]); assert.deepEqual([r.status, r.data.error], [409, 'import_twice']);
r = await imp([{ name: '' }]); assert.equal(r.data.error, 'import_row'); assert.equal((await imp([])).data.error, 'import_rows');
assert.equal((await one('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ?', sid)).n, 5);
// rosters by import, then the file says another team: the player moves, the history stays
await imp([{ id: marc, name: 'Marc Nouveau', pos: 's', team_id: LYN }]); await imp([{ id: marc, name: 'Marc Nouveau', pos: 's', team_id: HIB }]);
assert.deepEqual((await DB.prepare('SELECT team_id, removed_at IS NULL AS open FROM rosters WHERE person_id = ? AND season_id = ? ORDER BY id').bind(marc, sid).all()).results, [{ team_id: LYN, open: 0 }, { team_id: HIB, open: 1 }]);

// ---- the draft ----
assert.equal((await A('/drafts', { season_id: sid, league: '3v3-a' })).status, 400, 'draft leagues only');
r = await A('/drafts', { season_id: sid, league: 'retro' }); let s = r.data.state; const keys = r.data.keys, did = s.draft.id, D = async (a, b = {}) => { const x = await A('/drafts/' + did + '/' + a, b); if (x.data.state) s = x.data.state; return x; };
assert.equal((await A('/drafts', { season_id: sid, league: 'retro' })).data.state.draft.id, did, 'one draft per league and season');
assert.deepEqual([s.draft.pick_seconds, s.cap, s.rules], [null, 41, { m: 5, f: 4 }], 'no clock unless the admin wants one; the rules of the league');
assert.equal((await D('status', { status: 'live' })).data.error, 'draft_no_order');
await D('order', { picks: [{ round: 2, team_id: HIB }, { round: 1, team_id: LYN }, { round: 1, team_id: HIB }, { round: 2, team_id: LYN }, { round: 3, team_id: LYN }] });
assert.deepEqual(s.picks.map((k) => [k.no, k.round, k.team_id]), [[1, 1, LYN], [2, 1, HIB], [3, 2, HIB], [4, 2, LYN], [5, 3, LYN]]);
assert.equal((await D('order', { picks: [{ round: 1, team_id: 999 }] })).data.error, 'draft_order');
assert.equal((await D('pick', { person_id: alice })).data.error, 'draft_not_live');
await D('options', { pick_seconds: 60, show_salary: false }); assert.equal((await D('options', { pick_seconds: 5 })).data.error, 'draft_clock');
await D('status', { status: 'live' }); assert.equal(s.draft.current, s.picks[0].id);
const team = async (p) => (await one('SELECT team_id FROM rosters WHERE season_id = ? AND person_id = ? AND removed_at IS NULL', sid, p) || {}).team_id;
await D('pick', { person_id: alice, pick_id: s.picks[0].id });
assert.equal(await team(alice), LYN, 'a pick puts the player on the team at once'); assert.equal(s.draft.reveal, s.picks[0].id);
assert.equal((await D('pick', { person_id: zoe, pick_id: s.picks[0].id })).data.error, 'draft_slot_used', 'two admins on the same slot: the second is refused');
assert.equal((await D('pick', { person_id: alice })).data.error, 'already_on_roster');
await D('next'); assert.equal(s.draft.reveal, null); assert.equal(s.draft.current, s.picks[1].id);
await D('undo'); assert.equal(await team(alice), undefined, 'undo: back to the pool'); assert.equal(s.draft.current, s.picks[0].id);
await D('pick', { person_id: alice }); await D('next'); await D('pick', { person_id: luc }); await D('next');
// a trade is balanced: what a team gives back when the test is about something else = its last coming pick, else a player
const spare = (st, tm, side = 'b') => {
  const k = st.picks.filter((x) => !x.person_id && !x.passed && x.team_id === tm && x.id !== st.draft.current).at(-1), p = st.players.find((x) => x.team_id === tm && x.hold !== 'captain'); assert.ok(k || p, 'something of ' + tm);
  return k ? { [side + '_slots']: [k.id] } : { [side + '_players']: [p.id] };
};
assert.equal((await D('order', { picks: [] })).data.error, 'draft_locked');
await D('options', { pick_seconds: null }); assert.equal((await D('clock', { do: 'pause' })).data.error, 'draft_clock', 'no clock'); await D('options', { pick_seconds: 60 }); assert.ok(s.now - s.draft.clock_at < 5, 'switched on: a full clock'); assert.ok(s.picks[0].at && !s.picks[4].at);
await D('clock', { do: 'pause' }); assert.ok(s.draft.clock_left > 0 && s.draft.clock_at === null); await D('clock', { do: 'resume' }); assert.ok(s.draft.clock_at);
{ // one more minute: running, paused, and from zero when the time is over
  const C = globalThis.LDDraftCore, left = () => C.clock(s, Date.now()), set = (a, l) => DB.prepare('UPDATE drafts SET clock_at = ?, clock_left = ? WHERE id = ?').bind(a, l, did).run(), t0 = () => Math.floor(Date.now() / 1000), near = (x, y, m) => assert.ok(Math.abs(x - y) <= 2, m + ': ' + x);
  await set(t0() - 20, null); await D('clock', { do: 'add' }); near(left(), 100, 'running'); assert.ok(s.draft.clock_at); await set(t0() - 500, null); await D('clock', { do: 'add' }); near(left(), 60, 'time over'); await set(null, 12); await D('clock', { do: 'add' }); assert.deepEqual([s.draft.clock_at, s.draft.clock_left], [null, 72], 'paused: stays paused');
  // a trade holds the draft (owner, 2026-12-26): the clock stops and the trade stays on the screens until an admin goes on
  await set(t0() - 20, null); await D('trade', { a: LYN, b: HIB, a_players: [alice], ...spare(s, HIB) }); assert.deepEqual([s.draft.announce.hold, s.draft.announce.trade, s.draft.clock_at], [true, s.trades[0].id, null]); near(s.draft.clock_left, 40, 'stopped where it was');
  await D('continue', { clock: 'left' }); assert.equal(s.draft.announce, null); near(left(), 40, 'the time that was left'); assert.ok(s.draft.clock_at); const at0 = s.draft.clock_at; await D('continue', { clock: 'full' }); assert.equal(s.draft.clock_at, at0, 'a second click changes nothing');
  // the pick on the clock is traded: no new clock by itself; the same when that trade is taken back
  const cur = s.picks.find((k) => k.id === s.draft.current), to = [LYN, HIB, CAS].find((x) => x !== cur.team_id); await D('trade', { a: cur.team_id, b: to, a_slots: [cur.id], ...spare(s, to) }); assert.deepEqual([s.draft.clock_at, s.picks.find((k) => k.id === cur.id).team_id], [null, to]); await D('continue', { clock: 'full' }); near(left(), 60, 'a full clock, when asked');
  await D('trade-undo', { trade_id: s.trades.at(-1).id }); assert.deepEqual([s.draft.clock_at, s.draft.announce, s.picks.find((k) => k.id === cur.id).team_id], [null, null, cur.team_id]); await D('clock', { do: 'resume' });
  await D('trade-undo', { trade_id: s.trades[0].id }); assert.ok(s.draft.clock_at, 'a trade taken back that does not touch the pick on the clock: the clock goes on');
  // a step of the draft ends the hold too; an announcement asked again does not stop the clock
  await D('trade', { a: LYN, b: HIB, a_players: [alice], ...spare(s, HIB) }); const x = s.trades[0].id; await D('pass'); assert.equal(s.draft.announce, null); assert.ok(s.draft.clock_at); await D('announce', { trade_id: x }); assert.equal(s.draft.announce.hold, false); assert.ok(s.draft.clock_at); await D('undo'); await D('trade-undo', { trade_id: x });
}

// a trade: a drafted player for a drafted player and a slot; both rosters change; the pick keeps who drafted the player
assert.equal((await D('trade', { a: LYN, b: LYN, a_players: [alice] })).data.error, 'draft_trade'); assert.equal((await D('trade', { a: LYN, b: HIB })).data.error, 'draft_trade');
assert.equal((await D('trade', { a: LYN, b: HIB, a_players: [luc], b_players: [alice] })).data.error, 'draft_trade_moved', 'a player of the other team');
{ // as many things on each side (owner, 2026-12-28), players and picks together; never a captain, on either side
  const bad = async (o) => (await A('/drafts/' + did + '/trade', { a: LYN, b: HIB, ...o })).data.error, mark = (h) => DB.prepare("UPDATE league_players SET hold = ? WHERE person_id = ? AND season_id = (SELECT season_id FROM drafts WHERE id = ?)").bind(h, alice, did).run(), n = s.trades.length;
  for (const o of [{ a_players: [alice] }, { b_slots: [s.picks[2].id] }, { a_players: [alice], b_players: [luc], b_slots: [s.picks[2].id] }]) assert.equal(await bad(o), 'draft_trade_balance');
  await mark('captain'); assert.equal(await bad({ a_players: [alice], b_players: [luc] }), 'draft_trade_captain'); assert.equal((await A('/drafts/' + did + '/trade', { a: HIB, b: LYN, a_players: [luc], b_players: [alice] })).data.error, 'draft_trade_captain'); await mark(null); assert.equal(s.trades.length, n);
}
await D('trade', { a: LYN, b: HIB, a_players: [alice], ...spare(s, LYN, 'a'), b_players: [luc], b_slots: [s.picks[2].id] });
assert.deepEqual([await team(alice), await team(luc), s.picks[2].team_id, s.picks[2].orig_team, s.picks[0].team_id], [HIB, LYN, LYN, HIB, LYN]); assert.equal(s.trades.length, 1);
await D('trade-undo', { trade_id: s.trades[0].id });
assert.deepEqual([await team(alice), await team(luc), s.picks[2].team_id, s.picks[2].orig_team, s.trades.length], [LYN, HIB, HIB, null, 0]);
await D('trade', { a: LYN, b: HIB, a_players: [alice], b_players: [luc] });
await D('undo', { pick_id: s.picks[0].id }); assert.equal(await team(alice), undefined, 'undo the pick of a traded player: off the new team');
assert.equal((await D('trade-undo', { trade_id: s.trades[0].id })).data.error, 'draft_trade_moved');
await D('pick', { person_id: alice, pick_id: s.picks[0].id }); await D('next');
await D('pass'); const passed = s.picks.find((k) => k.passed); assert.ok(passed); await D('pick', { person_id: zoe, pick_id: passed.id }); assert.ok(!s.picks.find((k) => k.id === passed.id).passed, 'a passed turn can be used later');
// the draft has started: the order is locked, only trades (owner, 2026-12-26)
{ const was = s.picks.map((k) => [k.id, k.no, k.round, k.team_id]), c = s.draft.current; for (const [a, b] of [['order', { picks: s.picks.map((k) => ({ round: k.round, team_id: k.team_id, id: k.id })).reverse() }], ['slot', { pick_id: c, team_id: CAS }], ['slot-add', { before: c, team_id: CAS }], ['slot-del', { pick_id: c }], ['round-add', { teams: [CAS, HIB, LYN] }]]) { const x = await A('/drafts/' + did + '/' + a, b); assert.deepEqual([x.status, x.data.error], [409, 'draft_locked'], a); }
  s = (await A('/drafts?season=' + sid + '&league=retro')).data.state; assert.deepEqual(s.picks.map((k) => [k.id, k.no, k.round, k.team_id]), was); }
// off the team from the Équipes page while the draft runs: the slot opens again
const ro = await one('SELECT id FROM rosters WHERE person_id = ? AND season_id = ? AND removed_at IS NULL', zoe, sid); await A('/rosters/' + ro.id + '/remove', {}); s = (await A('/drafts?season=' + sid + '&league=retro')).data.state; assert.equal(s.picks.find((k) => k.id === passed.id).person_id, null);

// ---- anything can be corrected at any time ----
{
  const st = async () => (s = (await A('/drafts?season=' + sid + '&league=retro')).data.state), P = (pid) => s.players.find((p) => p.id === pid), slotOf = (pid) => s.picks.find((k) => k.person_id === pid);
  await st(); const before = s.picks.map((k) => [k.id, k.team_id]);
  // the wrong name was typed: another player on the same pick, the first one is back in the pool; nothing else moves
  const k = slotOf(alice), cur = s.draft.current; await D('fix', { pick_id: k.id, person_id: zoe }); assert.deepEqual([await team(zoe), await team(alice), slotOf(zoe).id, s.draft.current], [LYN, undefined, k.id, cur]);
  // the team of a pick never changes in a correction: that is a trade
  await D('fix', { pick_id: k.id, team_id: CAS }); assert.deepEqual([await team(zoe), slotOf(zoe).team_id, slotOf(zoe).orig_team], [LYN, LYN, null]); await D('fix', { pick_id: k.id, person_id: alice }); assert.deepEqual([await team(alice), await team(zoe)], [LYN, undefined]);
  assert.equal((await D('fix', { pick_id: k.id, person_id: luc })).data.error, 'already_on_roster'); assert.equal((await D('fix', { pick_id: cur, person_id: zoe })).data.error, 'draft_slot');
  // the player was traded since: the right one takes their place on the new team, and in the trade
  await D('trade', { a: LYN, b: HIB, a_players: [alice], ...spare(s, HIB) }); const tr = s.trades.at(-1); await D('fix', { pick_id: k.id, person_id: zoe }); assert.deepEqual([await team(zoe), await team(alice), s.trades.at(-1).a_players], [HIB, undefined, [zoe]]);
  assert.equal(s.draft.announce.trade, tr.id, 'a trade is announced'); await D('announce', { trade_id: tr.id }); assert.equal(s.draft.announce.trade, tr.id); assert.equal((await D('announce', { trade_id: 999 })).status, 404);
  await D('trade-undo', { trade_id: tr.id }); assert.equal(s.draft.announce, null); assert.equal(await team(zoe), LYN); await D('fix', { pick_id: k.id, person_id: alice });
  // a pick out of turn
  const later = s.picks.at(-1); await D('pick', { pick_id: later.id, person_id: zoe }); await D('next'); assert.equal(s.draft.current, cur, 'the team on the clock keeps its turn'); await D('undo', { pick_id: later.id });
  // a late player, then the captain without a pick, then out of the league
  await imp([{ name: 'Éric Retardataire', sex: 'm', pos: 's', salary: 8 }]); const eric = await id('Éric Retardataire'); await D('place', { person_id: eric, team_id: CAS, hold: 'captain' });
  assert.deepEqual([await team(eric), P(eric).hold, P(eric).salary], [CAS, 'captain', 8], 'the captain is on the team and their salary counts'); assert.equal((await D('leave', { person_id: eric })).data.error, 'already_on_roster');
  assert.equal((await D('pick', { person_id: eric })).data.error, 'already_on_roster'); assert.equal((await D('place', { person_id: alice, team_id: CAS })).data.error, 'draft_is_pick');
  await D('place', { person_id: eric, team_id: HIB, hold: 'protected' }); assert.deepEqual([await team(eric), P(eric).hold], [HIB, 'protected']); await D('place', { person_id: eric, team_id: null }); assert.deepEqual([await team(eric), P(eric).hold], [undefined, null]);
  await D('leave', { person_id: eric }); assert.ok(!P(eric)); assert.equal((await one('SELECT COUNT(*) AS n FROM inscriptions WHERE person_id = ?', eric)).n, 0, 'nothing owed');
  assert.deepEqual(s.picks.map((x) => [x.id, x.team_id]), before, 'the order is as before');
}

// ---- the public page: by key only; salaries for the captains, on the screen only when chosen; nothing personal ----
const pub = (k, x = '') => call('/api/public/draft?k=' + k + x, undefined, '');
assert.equal((await pub('x')).status, 404); assert.equal((await pub('A'.repeat(24))).status, 404);
const scr = (await pub(keys.screen)).data, cap = (await pub(keys.captain)).data;
assert.deepEqual([scr.view, cap.view], ['screen', 'captain']); assert.ok(scr.cap === null && scr.players.length && scr.players.every((p) => !('salary' in p)), 'no salary of a player on the public page unless chosen'); assert.ok(cap.players.some((p) => p.salary === 7));
for (const tm of scr.teams) { const on = cap.players.filter((p) => p.team_id === tm.id); assert.deepEqual(tm.pay, { total: on.reduce((a, p) => a + (p.salary || 0), 0), missing: on.filter((p) => p.salary == null).length }, 'what a team costs is always there'); }
assert.ok(scr.teams.some((x) => x.pay.total > 0));
for (const x of [scr, cap]) assert.ok(!/birth|email|"nid"|picked_by|_key/.test(JSON.stringify(x)), 'no birth date, e-mail, NBHPA no., admin or key on the public pages');
assert.deepEqual(Object.keys((await pub(keys.screen, '&rev=' + scr.draft.rev)).data).sort(), ['now', 'same']);
await D('options', { pick_seconds: 60, show_salary: true }); assert.ok((await pub(keys.screen)).data.players.some((p) => p.salary === 7));
await D('status', { status: 'done' }); assert.equal((await D('pick', { person_id: zoe })).data.error, 'draft_not_live');
assert.equal((await A('/drafts?season=' + (await one("SELECT id FROM seasons WHERE status = 'active'")).id + '&league=retro')).data.other, sid, 'a finished draft of a season to come is still found from the live season');
// after the draft the rosters are normal rosters: still editable
assert.equal((await A('/rosters', { team_id: CAS, person_id: zoe, pos: 's' })).status, 201); await D('status', { status: 'live' });
await D('code'); assert.deepEqual([(await pub(keys.captain)).status, (await pub(keys.screen)).status], [404, 200], 'a new code: the captains come in again, the big screen goes on');
{ // ---- the captains send their picks (owner, 2026-12-27): a 4-digit code, one pick at a time, presented by an admin ----
  const P = (p, b) => call('/api/public/' + p, b, ''), k = (await A('/drafts?season=' + sid + '&league=retro')).data.keys, st = async () => (await A('/drafts?season=' + sid + '&league=retro')).data.state;
  assert.match(k.code, /^\d{4}$/); assert.notEqual(k.code, keys.code); assert.equal((await P('draft/code', { code: keys.code })).status, 404, 'the old code'); assert.equal((await P('draft/code', { code: k.code })).data.key, k.captain); assert.equal((await P('draft/code', { code: "1' OR 1=1" })).status, 404);
  // the big screens: only what an admin has published; no key and no code in the list
  assert.deepEqual((await P('drafts')).data.drafts, []); assert.equal((await P('draft?league=retro')).status, 404);
  await D('options', { public: true }); const list = (await P('drafts')).data; assert.deepEqual(list.drafts.map((x) => [x.league, x.season, x.status]), [['retro', 'Hiver 2027', 'live']]); assert.ok(!JSON.stringify(list).includes(k.code) && !JSON.stringify(list).includes(k.screen));
  assert.equal((await one('SELECT pick_seconds FROM drafts WHERE id = ?', did)).pick_seconds, 60, 'only what is sent changes'); assert.equal((await P('draft?league=retro')).data.view, 'screen');
  if (s.draft.reveal) await D('next'); await imp([{ name: 'Rita Choix', sex: 'f', pos: 's', salary: 2 }, { name: 'Rémi Choix', sex: 'm', pos: 's', salary: 2 }]); const rita = await id('Rita Choix'), remi = await id('Rémi Choix');
  while (!K0(s)) await D('undo'); await D('next'); const cur = K0(s), other = s.teams.find((x) => x.id !== cur.team_id).id, sub = (o) => P('draft/submit', { k: k.captain, team_id: cur.team_id, pick_id: cur.id, person_id: rita, ...o });
  assert.equal((await sub({ team_id: other })).data.error, 'sub_turn', 'only the team on the clock'); assert.equal((await sub({ k: k.screen })).status, 404, 'never from the big screen'); assert.equal((await sub({ person_id: s.players.find((p) => p.team_id).id })).data.error, 'sub_taken'); assert.equal((await sub({ person_id: 99999 })).data.error, 'sub_taken');
  assert.ok((await st()).draft.clock_at); assert.equal((await sub()).status, 200); s = await st();
  assert.deepEqual([s.draft.sub.person_id, s.draft.sub.team_id, s.draft.current, s.draft.clock_at], [rita, cur.team_id, cur.id, null], 'it waits, nothing is picked, the clock stops'); assert.ok(s.draft.clock_left > 50);
  const see = async (key, x = '') => (await pub(key, x)).data.draft; assert.ok(!('sub' in await see(k.screen)) && !('picks_on' in await see(k.screen)), 'the big screen knows nothing'); assert.equal((await see(k.captain, '&t=' + other)).sub, null, 'nor the other teams'); assert.equal((await see(k.captain)).sub, null); assert.equal((await see(k.captain, '&t=' + cur.team_id)).sub.person_id, rita);
  // once sent it stays (owner, 2026-12-28): not changed, not taken back; the same one again is fine (its answer was lost); only the presenter gives it back
  for (const x of [remi, null, 99999]) assert.equal((await sub({ person_id: x })).data.error, 'sub_sent'); assert.equal((await sub()).status, 200); s = await st(); assert.deepEqual([s.draft.sub.person_id, s.draft.clock_at], [rita, null]);
  await D('refuse'); assert.ok(s.draft.sub === null && s.draft.clock_at && s.draft.current === cur.id, 'refused: the clock goes on'); await sub({ person_id: remi }); assert.equal((await st()).draft.sub.person_id, remi, 'another one, after a refusal'); await D('refuse'); await D('clock', { do: 'pause' }); await sub(); await D('refuse'); assert.equal(s.draft.clock_at, null, 'a clock that an admin had stopped stays stopped');
  // closed by the admin: read only; what waits can still be presented
  await D('options', { captain_picks: false }); assert.equal((await sub()).data.error, 'sub_off'); assert.equal((await see(k.captain)).picks_on, false); await D('options', { captain_picks: true });
  // a trade of that very pick: void; back with its team, a pick that waits keeps the clock stopped
  await sub(); await D('trade', { a: cur.team_id, b: other, a_slots: [cur.id], ...spare(s, other) }); assert.equal(s.draft.sub, null, 'the pick has another team now'); await D('trade-undo', { trade_id: s.trades.at(-1).id }); await sub(); await D('continue', { clock: 'full' });
  // another player taken by an admin on that slot, then undone: nothing is left waiting
  await sub(); await D('pick', { person_id: remi }); assert.equal(s.draft.sub, null); assert.equal((await sub()).data.error, 'sub_turn', 'a pick is on the screen'); await D('undo'); assert.equal(s.draft.sub, null); assert.ok(s.draft.clock_at);
  // presented: an ordinary pick
  await sub(); await D('pick', { person_id: rita, pick_id: cur.id }); assert.deepEqual([s.draft.reveal, s.players.find((p) => p.id === rita).team_id], [cur.id, cur.team_id]); assert.equal((await one('SELECT sub_person FROM drafts WHERE id = ?', did)).sub_person, null); await D('undo');
  assert.ok((await one("SELECT COUNT(*) AS n FROM audit WHERE actor_kind = 'captain' AND action = 'draft.submit'")).n >= 5, 'in the log');
  // draft.ldhml.com: the entry page at its root, the public API only
  const denv = { ...env, ADMIN_URL: 'https://admin.ldhml.com/', CAPTAIN_URL: 'https://capitaine.ldhml.com/', DRAFT_URL: 'https://draft.ldhml.com/' }, at = (p, o) => worker.fetch(new Request('https://draft.ldhml.com' + p, o), denv);
  assert.match(await (await at('/')).text(), /\/draft\/draft\.js/); assert.equal((await at('/admin/')).headers.get('Location'), 'https://admin.ldhml.com/'); assert.equal((await at('/api/admin/me')).status, 404); const pl = await at('/api/public/drafts'); assert.deepEqual([pl.status, pl.headers.get('Access-Control-Allow-Origin')], [200, '*']);
  assert.equal((await at('/api/public/draft/submit', { method: 'POST', headers: { Origin: 'https://example.test', 'Content-Type': 'application/json' }, body: '{}' })).status, 403, 'our own pages only');
}
const k2 = (await A('/drafts?season=' + sid + '&league=retro')).data.keys;
assert.equal((await A('/teams/' + LYN + '/delete', {})).data.error, 'team_in_use');
assert.ok((await one("SELECT COUNT(*) AS n FROM audit WHERE action LIKE 'draft.%'")).n > 15, 'every step is in the log');

// ---------- the pages ----------
const wait = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await new Promise((z) => setTimeout(z, 10)); } assert.fail('timeout: ' + what); };
const open = async (file, hash, cookie) => {
  const html = await readFile(path.join(root, 'dist-tools', file), 'utf8'), src = {}; for (const m of html.matchAll(/<script src="([^"]+)"/g)) src[m[1]] = await readFile(path.join(root, 'dist-tools' + m[1]), 'utf8');
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Not implemented/.test(String(e))) errors.push(String(e.stack || e)); });
  const dom = new JSDOM(html.replace(/<script src="([^"]+)"><\/script>/g, (m, x) => '<script>' + src[x] + '</script>'), { runScripts: 'dangerously', url: ORIGIN + '/' + file.replace('index.html', '') + hash, virtualConsole: vc, pretendToBeVisual: true, beforeParse(w) {
    w.confirm = () => true; w.scrollTo = () => {}; w.Response = Response; w.Blob = Blob; w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.DecompressionStream = DecompressionStream;
    w.fetch = async (u, o = {}) => { const res = await worker.fetch(new Request(new URL(u, ORIGIN), { method: o.method || 'GET', body: o.body, headers: { ...(o.headers || {}), Origin: ORIGIN, Cookie: cookie, 'CF-Connecting-IP': '203.0.113.7' } }), env); return { ok: res.ok, status: res.status, json: () => res.json() }; };
  } });
  return { tab: (v) => dom.window.document.querySelector('[data-dr="tab"][data-v="' + v + '"]').click(), w: dom.window, d: dom.window.document, errors, $: (q) => dom.window.document.querySelector(q), txt: (q) => (dom.window.document.querySelector(q) || {}).textContent || '' };
};
{ // the big screen, then the captains' view with its filters
  const p = await open('draft/index.html', '#' + k2.screen, ''); await wait(() => p.$('.dn-hero'), 'the screen'); assert.match(p.txt('.dn-rc'), /Ronde.*Choix/); assert.match(p.txt('.dn-hero'), /Au tour de/); assert.ok(p.$('.dn-up li') && p.$('.dn-counts') && p.$('.dn-ev') && !p.$('.dn-top'), 'no top bar'); assert.equal(p.d.querySelectorAll('.dn-under .dn-mini span').length, 6, 'what the team has, around the clock');
  { const st0 = scr.picks.find((x) => !x.person_id && !x.passed); assert.equal(p.txt('.dn-rc span:last-child b'), String(st0.no)); assert.ok(!p.$('[data-a="still"]'), 'no movement here: the page is complete without it'); }
  p.w.innerWidth = 400; p.w.dispatchEvent(new p.w.Event('resize')); const pays = scr.teams.map((x) => p.txt('.dn-counts').includes(x.name) && x.pay.total); assert.ok(pays.every((x) => x !== false)); assert.equal(p.d.querySelectorAll('.dn-counts .dn-tpay').length, scr.teams.length); assert.match(p.txt('.dn-counts'), /\dM/, 'the players and the payroll of every team'); assert.deepEqual(p.errors, []); p.w.close();
  const c = await open('draft/index.html', '#' + k2.captain, ''); await wait(() => c.$('.dc-who'), 'which team'); assert.equal(c.d.querySelectorAll('.dc-who [data-a="team"]').length, 3); c.$('[data-a="look"]').click(); await wait(() => c.$('.dc-tbl'), 'the captains view'); assert.match(c.txt('.dc-tbl'), /Paul Butoir/); assert.deepEqual([...c.d.querySelectorAll('[data-scr]')].map((x) => x.getAttribute('data-scr')), ['mine', 'pool', 'teams'], 'three columns on a computer');
  c.$('[data-a="more"]').click();
  c.$('[data-a="grp"][data-v="f"]').click(); assert.ok(!/Paul Butoir/.test(c.txt('[data-pool]'))); c.$('[data-f="taken"]').click(); assert.match(c.txt('[data-pool]'), /Alice Exemple/);
  assert.match(c.txt('.dc-teams'), /reste.*Masse salariale.*Choix à venir/); assert.equal(c.d.querySelectorAll('.dc-teams details').length, 3); assert.match(c.txt('.dc-teams'), /\/4/);
  { const q = c.$('[data-f="q"]'); q.value = 'butoir'; q.dispatchEvent(new c.w.Event('input', { bubbles: true })); assert.ok(!/Alice/.test(c.txt('[data-pool]'))); c.$('[data-a="clear"]').click(); assert.equal(q.value, ''); assert.match(c.txt('[data-pool]'), /Alice Exemple/); assert.equal(c.d.activeElement, q, 'cleared, ready to type again'); }
  c.$('[data-a="reset"]').click(); const mx = c.$('[data-f="max"]'); mx.value = '3'; mx.dispatchEvent(new c.w.Event('input', { bubbles: true })); assert.ok(!/Paul Butoir/.test(c.txt('[data-pool]')), 'the salary range');
  // a phone: the players first, the other parts in tabs at the bottom, my team in one line at the top; a refresh keeps the search
  c.$('[data-a="reset"]').click(); c.w.innerWidth = 390; c.w.dispatchEvent(new c.w.Event('resize')); assert.equal(c.d.querySelectorAll('.dc-tabs button').length, 4); { const bd = c.$('.dc-body'); c.$('[data-a="grp"][data-v="m"]').click(); c.$('[data-a="grp"][data-v=""]').click(); assert.equal(c.$('.dc-body'), bd, 'the box of the list stays the same one'); const css = (await readFile(path.join(root, 'dist-tools/draft/draft.css'), 'utf8')) + (await readFile(path.join(root, 'dist-tools/mock/app.css'), 'utf8')) + (await readFile(path.join(root, 'dist-tools/admin/draft.css'), 'utf8')); assert.ok(!/(html|body|dc-app|dc-lock|dr-hosting)[^{},]*\{[^}]*overflow: hidden/.test(css) && !/overscroll-behavior: none/.test(css), 'never a locked page on a phone: it cannot come back when a keyboard has moved it (owner, 2026-12-28)'); }
  { const q = c.$('[data-f="q"]'), li = c.$('.dc-pl li'); q.dispatchEvent(new c.w.Event('change', { bubbles: true })); assert.equal(c.$('.dc-pl li'), li, 'the search field that loses the focus does not draw the list again: the tap on a player counts'); }
  assert.ok(c.$('ul.dc-pl') && !c.$('.dc-tbl') && c.$('.dc-me [data-f="team"]'));
  const sel = c.$('[data-f="team"]'); sel.value = String(scr.teams[0].id); sel.dispatchEvent(new c.w.Event('change', { bubbles: true })); assert.match(c.txt('button.dc-me'), /H \d.*F \d.*G \d/); c.$('button.dc-me').click(); assert.ok(c.txt('.dc-big').includes(scr.teams[0].name)); assert.equal(c.$('.dc-tabs [aria-pressed="true"]').getAttribute('data-v'), 'mine');
  c.$('[data-a="tab"][data-v="teams"]').click(); assert.equal(c.d.querySelectorAll('.dc-teams details').length, 3); c.$('[data-a="tab"][data-v="picks"]').click(); assert.ok(c.$('.dc-hi li')); assert.match(c.txt('.dc-hist h3'), /Ronde \d/); c.$('[data-a="tab"][data-v="pool"]').click();
  assert.deepEqual(c.errors, []); c.w.close();
  { // one player in full: only for those with stats; every league, every game; a refresh and the Back button
    const st = JSON.parse(await readFile(path.join(root, 'dist-tools/data/player-stats.json'), 'utf8')), w = Object.entries(st.who).find(([, v]) => v.st.length > 1 && v.log.length > 3 && v.st[0][2]), was = cap.players.find((p) => !p.team_id);
    assert.ok(!/"nid"|"name":"[A-Z][a-z]+ [A-Z]/.test(JSON.stringify(st.who)), 'our ids only: no name, no NBHPA number'); for (const v of Object.values(st.who)) for (const g of v.log) assert.ok(st.leagues[g[0]].teams[g[3]] && st.leagues[g[0]].teams[g[4]] && g.length === (g[7] === 's' ? 11 : 9));
    const old = await env.DB.prepare('SELECT site_id FROM people WHERE id = ?').bind(was.id).first('site_id'); await env.DB.prepare('UPDATE people SET site_id = NULL WHERE site_id = ?').bind(w[0]).run(); await env.DB.prepare('UPDATE people SET site_id = ? WHERE id = ?').bind(w[0], was.id).run();
    const i = await open('draft/index.html', '#' + k2.captain, ''); await wait(() => i.$('[data-a="look"]'), 'the teams'); i.$('[data-a="look"]').click(); await wait(() => i.$('.dc-tbl .dc-i'), 'the icon'); { const now = (await pub(k2.captain)).data.players.filter((p) => !p.team_id && !p.left); assert.ok(now.some((p) => p.more)); assert.deepEqual([...i.d.querySelectorAll('.dc-tbl .dc-i')].map((x) => Number(x.getAttribute('data-v'))).sort(), now.filter((p) => p.more).map((p) => p.id).sort(), 'the icon only for the players with stats'); }
    i.$('.dc-tbl .dc-i[data-v="' + was.id + '"]').click(); await wait(() => i.$('.dc-log'), 'every game'); assert.ok(i.txt('.dc-inf h2').includes(was.name)); assert.equal(i.d.querySelectorAll('.dc-log tbody tr').length, w[1].log.length); assert.ok(i.$('.dc-tot') && i.$('.dc-full').href.endsWith('#player-' + w[0]) && i.$('.dc-full').href.startsWith('https://ldhml.com/'));
    i.d.dispatchEvent(new i.w.Event('visibilitychange')); await new Promise((z) => setTimeout(z, 150)); assert.ok(i.$('.dc-log'), 'a refresh of the draft does not close it'); i.w.history.back(); await wait(() => !i.$('.dc-inf'), 'closed by Back'); assert.ok(i.$('.dc-tbl'));
    i.$('.dc-tbl tr[data-v="' + was.id + '"]').click(); assert.ok(i.$('.dc-log'), 'a tap on the row, at once this time'); i.$('.dc-inf [data-x]').click(); assert.ok(!i.$('.dc-inf')); assert.deepEqual(i.errors, []); i.w.close();
    await env.DB.prepare('UPDATE people SET site_id = ? WHERE id = ?').bind(old, was.id).run();
    { // before the start (owner, 2026-12-28): the players and the teams, never the order, a pick number or a trade, on the captains' view and on the big screen
      const row = await env.DB.prepare('SELECT id, status FROM drafts WHERE captain_key = ?').bind(k2.captain).first(), to = (x) => env.DB.prepare('UPDATE drafts SET status = ?, rev = rev + 1 WHERE id = ?').bind(x, row.id).run(); assert.equal(row.status, 'live'); assert.equal((await call('/api/public/sim?k=' + k2.captain, undefined, '')).data.closed, true, 'the simulation is closed once the draft has started'); await to('setup');
      for (const k of [k2.captain, k2.screen]) { const q = (await pub(k)).data; assert.deepEqual([q.draft.status, q.picks, q.trades, q.draft.current, q.draft.announce], ['setup', [], [], null, null]); assert.ok(q.players.length && q.teams.length === 3); }
      const n = await open('draft/index.html', '#' + k2.captain, ''); await wait(() => n.$('[data-a="look"]'), 'the teams'); n.$('.dc-who [data-a="team"]').click(); await wait(() => n.$('.dc-tbl'), 'the players'); assert.ok(!n.$('.dc-two') && !n.$('.dc-upc') && !n.$('.dc-hist') && !n.$('[data-a="ask"]') && !n.$('.dc-now')); assert.ok(!/\bchoix \d|Choix à|prochain|Ronde|R\d · /.test(n.txt('main')), 'nothing of the order: ' + n.txt('main').match(/.{0,30}(choix \d|Choix à|prochain|Ronde|R\d · ).{0,20}/)); assert.equal(n.d.querySelectorAll('.dc-teams details').length, 3); assert.equal(n.$('a.dc-simu').getAttribute('href'), '/mock/#' + k2.captain);
      n.w.innerWidth = 390; n.w.dispatchEvent(new n.w.Event('resize')); assert.deepEqual([...n.d.querySelectorAll('.dc-tabs button')].map((x) => x.getAttribute('data-v')), ['pool', 'mine', 'teams'], 'no history yet');
      const b = await open('draft/index.html', '#' + k2.screen, ''); await wait(() => b.$('.dn-splash'), 'the waiting screen'); assert.equal(b.d.querySelectorAll('.dn-line li').length, 3); assert.ok(!b.$('.dn-line i') && !b.$('.dn-ev') && !b.$('a.dc-simu')); b.w.innerWidth = 390; b.w.dispatchEvent(new b.w.Event('resize')); assert.ok(b.$('.dn-splash') && !b.$('.dn-ev'));
      await to('live'); for (const x of [n, b]) x.d.dispatchEvent(new x.w.Event('visibilitychange')); await wait(() => n.$('.dc-tabs [data-v="picks"]') && !n.$('a.dc-simu') && !b.$('.dn-splash'), 'the start shows it all'); assert.ok(!n.$('.dn-told') && !b.$('.dn-is-trade'), 'a trade made before the start is not news'); for (const x of [n, b]) { assert.deepEqual(x.errors, []); x.w.close(); }
    }
    { // the simulation (tools/sim/CLAUDE.md) has its own address, for the captains' key only: the players and the teams, the older seasons by our ids; nothing of the real order. The draft never has an older season
      const nid = '99000001', put = (nb, cat, po, name, seq, sk) => env.DB.batch([env.DB.prepare("INSERT INTO stat_lists (nb_season, nb_category, playoffs, season_name, seq, name, sk_gp, sk_p, gk_gp, gk_ga, read_at) VALUES (?, ?, ?, ?, ?, 'LDHML 4vs4 -A-', 80, 160, 0, 0, 1)").bind(nb, cat, po, name, seq), env.DB.prepare("INSERT INTO stat_lines (nid, nb_season, nb_category, pos, gp, g, a, p, pim) VALUES (?, ?, ?, 's', ?, ?, 0, ?, 0)").bind(nid, nb, cat, sk[0], sk[1], sk[1])]);
      await put(50, 6796, 0, 'Été 2026', 202602, [10, 20]); await put(49, 6796, 0, 'Hiver 2026', 202601, [8, 9]); await put(48, 6796, 1, 'Hiver 2026', 202601, [2, 3]); await put(47, 1912, 0, 'Automne 2025', 202503, [5, 5]); await put(46, 6796, 0, 'Été 2025', 202502, [5, 5]);
      const keep0 = await env.DB.prepare('SELECT nid, site_id FROM people WHERE id = ?').bind(was.id).first(), taken = await env.DB.prepare('SELECT id FROM people WHERE nid = ?').bind(nid).first('id'); if (taken) await env.DB.prepare('UPDATE people SET nid = NULL WHERE id = ?').bind(taken).run(); await env.DB.prepare('UPDATE people SET nid = ? WHERE id = ?').bind(nid, was.id).run(); await env.DB.prepare("UPDATE drafts SET status = 'setup' WHERE captain_key = ?").bind(k2.captain).run();
      const got = (await pub(k2.captain)).data; assert.ok(!('past_seasons' in got) && !JSON.stringify(got).includes('"' + nid + '"')); const r = await call('/api/public/sim?k=' + k2.captain, undefined, ''); assert.equal(r.status, 200); assert.deepEqual(r.data.seasons, ['Été 2026', 'Hiver 2026', 'Automne 2025', 'Été 2025'], 'the four newest seasons'); assert.deepEqual([r.data.side, r.data.leagues.n1912, r.data.rule.near], [4, '4vs4 A', [1, .75, .5]]);
      assert.deepEqual(r.data.who[was.id], { v: { s: 85, g: null }, rows: [[0, 'retro', 's', 1, 0, 20, 10, 20, 0, 20, 0], [1, 'retro', 's', .5, 2, 20, 10, 12, 0, 12, 0], [2, 'n1912', 's', .75 * .35, 0, 10, 5, 5, 0, 5, 0], [3, 'retro', 's', .25, 0, 10, 5, 5, 0, 5, 0]] }, 'the playoffs in their season; what each game counts for'); assert.ok(!('past' in r.data) && !JSON.stringify(r.data).includes('"' + nid + '"'));
      { const z = r.data.state; assert.deepEqual([z.picks, z.trades, Object.keys(z.draft).sort()], [[], [], ['announce', 'current', 'id', 'rev', 'reveal', 'status']]); assert.ok(Object.values(z.up).every((x) => x === 0 || x === 1)); assert.equal(z.players.length, got.players.length); assert.deepEqual((await call('/api/public/sim?check=1&k=' + k2.captain, undefined, '')).data, { closed: false }); }
      for (const k of [k2.screen, 'x'.repeat(24), '']) assert.equal((await call('/api/public/sim?k=' + k, undefined, '')).status, 404); await env.DB.prepare('UPDATE people SET nid = ? WHERE id = ?').bind(keep0.nid, was.id).run(); if (taken) await env.DB.prepare('UPDATE people SET nid = ? WHERE id = ?').bind(nid, taken).run(); await env.DB.prepare("UPDATE drafts SET status = 'live', rev = rev + 1 WHERE captain_key = ?").bind(k2.captain).run(); }
  }
  { // the entry page: the code, the big screens; a bad link comes here too
    const h = await open('draft/index.html', '#nope', ''); await wait(() => h.$('.dn-msg') && h.$('a.dh-b'), 'the entry page'); assert.equal(h.$('a.dh-b').getAttribute('href'), '#ecran-retro'); const put = (v) => { const n = h.$('[data-c]'); n.value = v; n.dispatchEvent(new h.w.Event('input', { bubbles: true })); };
    put('12'); assert.ok(h.$('.dh form button:not([disabled])')); put(k2.code === '1111' ? '2222' : '1111'); await wait(() => /ne fonctionne pas/.test(h.txt('.dc-err')), 'a wrong code'); put(k2.code); await wait(() => h.w.location.hash === '#' + k2.captain, 'the code opens the draft'); assert.deepEqual(h.errors, []); h.w.close();
    const big = await open('draft/index.html', '#ecran-retro', ''); await wait(() => big.$('.dn-scene'), 'the big screen by its league'); big.w.close();
  }
  { // a captain on a phone: my team, my turn, submit, the admin presents it
    let z = (await A('/drafts?season=' + sid + '&league=retro')).data.state; if (z.draft.reveal) z = (await A('/drafts/' + did + '/next', {})).data.state; const cur = K0(z), mine = z.teams.find((x) => x.id === cur.team_id), free = z.players.find((p) => !p.team_id && !p.left && !globalThis.LDDraftCore.breaks(z, p.id, mine.id, cur.id).length); assert.ok(free, 'somebody who fits');
    const c = await open('draft/index.html', '#' + k2.captain, ''); await wait(() => c.$('.dc-who'), 'which team'); c.w.innerWidth = 390; c.w.dispatchEvent(new c.w.Event('resize')); assert.ok(!c.$('[data-a="ask"]'));
    c.$('[data-a="team"][data-v="' + mine.id + '"]').click(); await wait(() => c.$('[data-a="ask"]'), 'my turn'); c.$('[data-a="ask"][data-v="' + free.id + '"]').click(); assert.match(c.txt('.dc-inf'), /Après ce choix/); assert.ok(c.txt('.dc-inf h2').includes(free.name)); c.$('.dc-inf [data-send]').click();
    await wait(() => c.$('.dc-wait') && !c.$('.dc-inf'), 'sent'); assert.ok(c.txt('.dc-wait').includes(free.name));
    { // a captain cannot make an invalid team (owner, 2026-12-28): refused on the page and by the server; the presenter sees a warning and can go on
      const cap0 = await env.DB.prepare("SELECT salary_cap FROM season_leagues WHERE season_id = ? AND league = 'retro'").bind(sid).first('salary_cap'), cap = async (v) => { await env.DB.prepare("UPDATE season_leagues SET salary_cap = ? WHERE season_id = ? AND league = 'retro'").bind(v, sid).run(); await env.DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE id = ?').bind(did).run(); }, sub = (person_id) => call('/api/public/draft/submit', { k: k2.captain, team_id: mine.id, pick_id: cur.id, person_id }, '');
      await A('/drafts/' + did + '/refuse', {}); await cap(0); const dear = z.players.find((p) => !p.team_id && !p.left && p.salary > 0); assert.equal((await sub(dear.id)).data.error, 'sub_rules'); const h = await open('admin/index.html', '#/draft/retro/draft/presenter', jar); c.d.dispatchEvent(new c.w.Event('visibilitychange'));
      await wait(() => /Aucun joueur ne respecte/.test(c.txt('.dc-sent')) && c.$('.dc-nogo[data-v="' + dear.id + '"]'), 'nobody fits: see the presenter'); assert.match(c.txt('.dc-nogo'), /Impossible/); c.$('.dc-nogo[data-v="' + dear.id + '"]').click(); assert.match(c.txt('.dc-warn'), /de trop/); assert.match(c.txt('.dc-inf'), /ne respecte pas les règles/); assert.ok(c.$('.dc-inf [data-send]').disabled); c.$('.dc-inf [data-x]').click(); await wait(() => !c.$('.dc-inf'), 'closed');
      await wait(() => h.$('[data-dr="host-choose"]'), 'the presenter'); h.$('[data-dr="host-choose"]').click(); assert.ok(h.$('.dr-hlist [data-id="' + dear.id + '"] .dr-hno'), 'marked'); h.$('.dr-hlist [data-id="' + dear.id + '"]').click(); assert.match(h.txt('.dr-hmid .dr-warn'), /de trop/); assert.match(h.txt('.dr-hfoot'), /quand même/); assert.deepEqual(h.errors, []); h.w.close();
      { // one man too many is not possible for anybody (owner, 2026-12-28: "that's just not an option"): the captain, the presenter, the admin, a trade
        await cap(cap0); const rules = (m, f) => env.DB.prepare("UPDATE season_leagues SET team_m = ?, team_f = ? WHERE season_id = ? AND league = 'retro'").bind(m, f, sid).run(), r0 = await env.DB.prepare("SELECT team_m AS m, team_f AS f FROM season_leagues WHERE season_id = ? AND league = 'retro'").bind(sid).first(), isMan = (p) => p.pos === 's' && p.sex === 'm', men = z.players.filter((p) => p.team_id === mine.id && isMan(p)).length, man = z.players.find((p) => !p.team_id && !p.left && isMan(p)); assert.ok(man);
        await rules(men, 9); await cap(cap0); assert.equal((await sub(man.id)).data.error, 'sub_rules'); { const q = await A('/drafts/' + did + '/pick', { person_id: man.id }); assert.deepEqual([q.status, q.data.error, q.data.team], [409, 'draft_full', mine.name]); }
        const f = await open('admin/index.html', '#/draft/retro/draft/presenter', jar), g = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => f.$('[data-dr="host-choose"]') && g.$('.dr-pool'), 'both pages'); f.$('[data-dr="host-choose"]').click(); assert.ok(!f.$('.dr-hlist [data-id="' + man.id + '"]'), 'not in the list'); const q = f.$('.dr-host [data-dr-q]'); q.value = man.name; q.dispatchEvent(new f.w.Event('input', { bubbles: true })); assert.ok(f.$('.dr-hlist [data-id="' + man.id + '"]').disabled); assert.match(f.txt('.dr-hlist'), /complet/);
        const row = g.$('.dr-pool [data-dr="choose"][data-id="' + man.id + '"]'); assert.match(row.textContent, /complet/); row.click(); assert.ok(g.$('.ta-modal [data-go]').disabled); assert.match(g.txt('[data-dr-warn]'), /Pas possible/); c.d.dispatchEvent(new c.w.Event('visibilitychange')); await wait(() => /Complet/.test((c.$('.dc-nogo[data-v="' + man.id + '"]') || {}).textContent), 'the captain sees it'); for (const w of [f, g]) { assert.deepEqual(w.errors, []); w.w.close(); }
        const him = z.players.find((p) => p.team_id && p.team_id !== mine.id && p.hold !== 'captain' && isMan(p)); if (him) { const tr = { a: mine.id, b: him.team_id, a_slots: [cur.id], b_players: [him.id] }; assert.equal((await A('/drafts/' + did + '/trade', tr)).data.error, 'draft_full'); const y = await A('/drafts/' + did + '/trade', { ...tr, steps: true }); assert.equal(y.status, 200, 'the full admin page, for a trade in steps'); await A('/drafts/' + did + '/trade-undo', { trade_id: y.data.state.trades.at(-1).id }); await A('/drafts/' + did + '/clock', { do: 'resume' }); } else assert.fail('no man to trade');
        await rules(r0.m, r0.f);
      }
      await cap(cap0); assert.equal((await sub(free.id)).status, 200); c.d.dispatchEvent(new c.w.Event('visibilitychange')); await wait(() => c.$('.dc-wait'), 'sent again');
    }
    const a = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => a.$('.dr-sent'), 'the card of the admin'); assert.ok(a.txt('.dr-sent').includes(free.name) && a.txt('.dr-sent').includes(mine.name)); assert.ok(a.txt('.dr-code').includes(k2.code));
    // my pick stays in front until it is announced (owner, 2026-12-28); nothing else to do there: no tabs, no button
    assert.ok(c.$('.dc-wait') && !c.$('.dc-pl') && !c.$('.dc-inf')); assert.match(c.txt('.dc-wait'), /Choix envoyé/); assert.ok(!c.$('.dc-tabs') && !c.$('main button') && !c.$('.dc-sent'));
    a.$('[data-dr="refuse"]').click(); await wait(() => !a.$('.dr-sent'), 'refused'); c.d.dispatchEvent(new c.w.Event('visibilitychange')); await wait(() => /remis votre choix/.test(c.txt('.dc-sent')), 'the captain is told'); assert.ok(c.$('.dc-tabs') && c.$('.dc-pl'));
    { const i = c.$('[data-f="q"]'); i.value = free.name; i.dispatchEvent(new c.w.Event('input', { bubbles: true })); }   // a search is over once the pick is sent
    c.$('[data-a="ask"][data-v="' + free.id + '"]').click(); c.$('.dc-inf [data-send]').click(); await wait(() => c.$('.dc-wait'), 'sent again'); await wait(() => a.$('[data-dr="present"]'), 'the card again'); a.$('[data-dr="present"]').click(); await wait(() => a.$('[data-dr="next"]'), 'presented'); assert.ok(!a.$('.dr-sent')); c.d.dispatchEvent(new c.w.Event('visibilitychange')); await wait(() => !c.$('.dc-sent') && c.txt('.dc-l1').includes(free.name), 'on every page'); assert.match(c.txt('.dc-wait'), /Choix confirmé/); assert.ok(!c.$('.dc-wait button') && c.$('.dc-tabs'), 'announced: the tabs are back'); c.$('.dc-tabs [data-v="pool"]').click(); assert.equal(c.$('[data-f="q"]').value, '', 'the old search is gone'); assert.ok(c.d.querySelectorAll('.dc-pl li, .dc-pl > *').length > 1);
    { // the presenter's page: the same draft on a phone, one big button; a double tap does nothing twice
      await A('/drafts/' + did + '/undo', {}); const h = await open('admin/index.html', '#/draft/retro/draft/presenter', jar), slow = () => new Promise((y) => setTimeout(y, 720)); await wait(() => h.$('.dr-host'), 'the presenter page'); assert.ok(h.txt('.dr-ht').includes(mine.name) && !h.$('.dr-top') && h.d.documentElement.classList.contains('dr-hosting')); assert.match(h.txt('.dr-hw'), /En attente/);
      const other = z.players.find((p) => !p.team_id && !p.left && p.id !== free.id); h.$('.dr-hfoot [data-dr="host-choose"]').click(); const q = h.$('.dr-host [data-dr-q]'); q.value = other.name; q.dispatchEvent(new h.w.Event('input', { bubbles: true })); assert.equal(h.d.querySelectorAll('.dr-hlist button').length, 1); h.$('.dr-hlist button').click(); assert.ok(h.txt('.dr-hmid').includes(other.name) && h.$('[data-dr="present"]')); h.$('[data-dr="host-clear"]').click(); assert.match(h.txt('.dr-hw'), /En attente/);
      await call('/api/public/draft/submit', { k: k2.captain, team_id: mine.id, pick_id: cur.id, person_id: free.id }, ''); await wait(() => h.$('[data-dr="present"]'), 'the pick that came in'); assert.ok(h.txt('.dr-hmid h2').includes(free.name)); await slow(); h.$('[data-dr="present"]').click(); await wait(() => h.$('.dr-hon'), 'on the screen'); h.$('[data-dr="next"]').click(); await new Promise((y) => setTimeout(y, 60)); assert.ok(h.$('.dr-hon'), 'a double tap does not skip the pick');
      await slow(); h.$('[data-dr="next"]').click(); await wait(() => !h.$('.dr-hon'), 'the next team');
      { // a trade on the turn of a team: that team is one side; it holds here, on the full page and on the big screen until one click (owner, 2026-12-28)
        const st = async () => (await A('/drafts?season=' + sid + '&league=retro')).data.state, y0 = await st(), now0 = K0(y0), me = y0.teams.find((x) => x.id === now0.team_id), o = y0.teams.find((x) => x.id !== me.id && y0.players.some((p) => p.team_id === x.id)), his = y0.players.find((p) => p.team_id === o.id), quick = () => new Promise((y) => setTimeout(y, 370)), big = (a) => h.$('.dr-hfoot [data-dr="' + a + '"]');
        h.$('[data-dr="host-trade"]').click(); assert.match(h.txt('.dr-htop'), /Avec quelle équipe/); assert.equal(h.d.querySelectorAll('.dr-hto').length, y0.teams.length - 1); assert.ok(!h.$('.dr-hto[data-id="' + me.id + '"]')); h.$('.dr-hto[data-id="' + o.id + '"]').click(); assert.ok(h.txt('.dr-htop h2').includes(me.name + ' donne'));
        const mineRow = () => h.$('.dr-htk[data-kind="a_slots"][data-id="' + now0.id + '"]'); mineRow().click(); assert.equal(mineRow().getAttribute('aria-pressed'), 'false', 'a double tap on the team ticks nothing'); await quick(); mineRow().click(); assert.equal(mineRow().getAttribute('aria-pressed'), 'true'); assert.match(mineRow().textContent, /maintenant/); await slow(); big('ht-next').click();
        assert.ok(h.txt('.dr-htop h2').includes(o.name + ' donne')); await slow(); h.$('.dr-htk[data-kind="b_players"][data-id="' + his.id + '"]').click(); assert.match(big('ht-next').textContent, /Suivant \(1\/1\)/); big('ht-back').click(); assert.ok(h.txt('.dr-htop h2').includes(me.name)); await slow(); big('ht-next').click(); assert.match(big('ht-next').textContent, /\(1\/1\)/, 'Back keeps what was ticked'); assert.match(h.txt('.dr-htop'), /cochez-en 1/); await quick(); { const two = () => h.$('.dr-htk[data-id="' + his.id + '"]'); two().click(); assert.match(big('ht-next').textContent, /\(0\/1\)/); assert.ok(big('ht-next').disabled, 'nothing for one is not possible'); two().click(); assert.ok(!big('ht-next').disabled); } assert.ok(![...h.d.querySelectorAll('.dr-htk')].some((x) => /Capitaine/.test(x.textContent)), 'never a captain'); await slow(); big('ht-next').click();
        assert.match(h.txt('.dr-hrev'), /donne/); assert.ok(h.txt('.dr-hrev').includes(his.name)); assert.equal((await st()).trades.length, y0.trades.length, 'nothing is sent before the last button'); await slow(); big('ht-go').click(); await wait(() => h.$('.dr-hgo [data-dr="go-on"]'), 'the trade holds'); assert.ok(!h.$('[data-dr="host-trade"]') && h.txt('.dr-hmid').includes(his.name)); assert.match(h.txt('.dr-hw'), new RegExp(o.name));
        let y1 = await st(); assert.ok(y1.draft.announce.hold); assert.equal(y1.picks.find((x) => x.id === now0.id).team_id, o.id); assert.equal(y1.players.find((p) => p.id === his.id).team_id, me.id); const f = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => f.$('.ta-modal .dr-hold'), 'the same trade on the full page'); const w = await open('draft/index.html', '#' + k2.screen, ''); await wait(() => w.$('.dn-is-trade'), 'and on the big screen');
        await slow(); f.$('.ta-modal [data-dr="go-on"]').click(); h.d.dispatchEvent(new h.w.Event('visibilitychange')); await wait(() => !h.$('.dr-hgo') && h.txt('.dr-ht').includes(o.name), 'one click there frees the phone too, with the new team on the clock'); f.w.close(); w.w.close();
        await A('/drafts/' + did + '/trade-undo', { trade_id: (await st()).trades.at(-1).id }); await wait(() => h.txt('.dr-ht').includes(me.name), 'taken back'); y1 = await st(); assert.equal(y1.trades.length, y0.trades.length);
        h.$('[data-dr="host-trade"]').click(); h.$('.dr-hto').click(); await A('/drafts/' + did + '/pick', { person_id: y1.players.find((p) => !p.team_id && !p.left).id, pick_id: now0.id }); await wait(() => h.$('.dr-hon') && !h.$('.dr-htop'), 'the turn is over: no trade any more'); assert.ok(!h.$('[data-dr="host-trade"]')); await A('/drafts/' + did + '/undo', {}); await A('/drafts/' + did + '/clock', { do: 'reset' });
      }
      assert.deepEqual(h.errors, []); h.w.close(); assert.equal((await A('/drafts?season=' + sid + '&league=retro')).data.state.players.find((p) => p.id === free.id).team_id, mine.id);
    }
    await A('/drafts/' + did + '/undo', {}); await A('/drafts/' + did + '/options', { captain_picks: false }); c.d.dispatchEvent(new c.w.Event('visibilitychange')); await wait(() => /Dites votre choix/.test(c.txt('.dc-sent')), 'closed'); assert.ok(!c.$('[data-a="ask"]')); await A('/drafts/' + did + '/options', { captain_picks: true }); assert.deepEqual([...a.errors, ...c.errors], []); a.w.close(); c.w.close();
  }
}
await imp([{ name: 'Olive Réserve', sex: 'f', pos: 's', salary: 2 }, { name: 'Omar Réserve', sex: 'm', pos: 's', salary: 2 }]);
{ // the draft pages announce a trade: the big screen and the captains' view; again when an admin asks for it
  const x = (await A('/drafts?season=' + sid + '&league=retro')).data.state, k = x.picks.find((y) => y.person_id), o = x.teams.find((y) => y.id !== k.team_id && y.id !== x.players.find((z) => z.id === k.person_id).team_id), from = x.players.find((z) => z.id === k.person_id).team_id;
  assert.equal((await A('/drafts/' + did + '/trade', { a: from, b: o.id, a_players: [k.person_id], ...spare(x, o.id) })).status, 200);
  const big = await open('draft/index.html', '#' + k2.screen, ''); await wait(() => big.$('.dn-is-trade'), 'the trade on the big screen'); assert.deepEqual(big.errors, []); big.w.close();
  const c = await open('draft/index.html', '#' + k2.captain, ''); await wait(() => c.$('[data-a="look"]'), 'the teams'); c.$('[data-a="look"]').click(); await wait(() => c.$('.dn-told'), 'the trade in the captains view'); assert.match(c.txt('.dn-told'), /donne/); c.w.close();
}
{ // the admin: hidden features, a pick, a trade, then the import page with a pasted list
  const p = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => p.$('.dr-pool'), 'the draft page'); 
  assert.deepEqual([...p.d.querySelectorAll('.wk-tabs a')].map((x) => x.textContent.replace(/[ \d]/g, '')), ['Équipes', 'Joueurs', 'Repêchage'], 'the unused parts are hidden');
  const q = p; assert.equal(Number(q.$('#wk-dseason [data-go-season][aria-current]').getAttribute('data-go-season')), sid, 'the page opens the season that has a draft, not the live one');
  q.$('[data-dr="choose"]').click(); assert.match(q.txt('.ta-modal'), /Confirmer/); q.$('[data-dr="pick"]').click(); await wait(() => q.$('[data-dr="next"]'), 'the pick on screen');
  q.$('[data-dr="next"]').click(); await wait(() => !q.$('[data-dr="next"]'), 'the next team');
  q.tab('hist'); assert.match(q.txt('.dr-hist'), /⇄/); assert.ok(q.$('.dr-hist [data-dr="slot"]') && q.$('.dr-hist [data-dr="trade-undo"]'), 'picks and trades in one history, each with its corrections'); q.tab('players');
  // a rule is broken: a warning, and the pick still goes through
  await A('/rules', { season_id: sid, league: 'retro', salary_cap: 1, team_m: 4, team_f: 4 }); await A('/drafts/' + did + '/options', { pick_seconds: null }); q.$('[data-dr="clock-dlg"]').click(); assert.ok(q.$('.ta-modal [data-dr-clk]')); q.$('.ta-modal [data-dr="options"]').click(); await wait(() => !q.$('.ta-modal'), 'the clock saved');
  q.$('[data-dr="choose"]').click(); assert.match(q.txt('.dr-warn'), /ne respecte pas les règles/); assert.match(q.txt('.dr-warn'), /de trop/); assert.equal(q.txt('.ta-modal [data-go]'), 'Confirmer quand même'); q.$('[data-dr="close"]').click();
  await A('/rules', { season_id: sid, league: 'retro', salary_cap: 41, team_m: 4, team_f: 4 });
  q.$('[data-dr="trade-new"]').click(); assert.ok(q.$('.dr-tcols')); q.$('[data-dr="close"]').click(); assert.ok(!q.$('.ta-modal'));
  // correct an old pick from the board, add a late player from the page (somebody known is asked about, never made twice), the captain, announce again
  const set = (sel, v) => { const n = q.$(sel); n.value = String(v); assert.equal(n.value, String(v), sel); }, api = async () => (await A('/drafts?season=' + sid + '&league=retro')).data.state;
  let now0 = await api(); const pk = now0.picks.find((k) => k.person_id), free = now0.players.find((x) => !x.team_id);
  q.tab('rounds'); assert.ok(!q.$('[data-dr="slot-new"]') && !q.$('[data-dr="round-rev"]') && !q.$('.dr-board [data-dg]') && !q.$('[data-dr="ord-file"]') && !q.$('[data-dr-grip]'), 'the order is locked');
  q.$('.dr-board [data-dr="slot"][data-id="' + now0.draft.current + '"]').click(); assert.ok(q.$('.ta-modal [data-dr="trade-new"]') && !q.$('[data-dr-slot-team]') && !q.$('[data-dr="slot-del"]') && !q.$('[data-dr="slot-before"]') && !q.$('[data-dr="slot-save"]'), 'a coming pick: only its trade'); q.$('[data-dr="close"]').click();
  q.$('.dr-board [data-dr="slot"][data-id="' + pk.id + '"]').click(); set('[data-dr-slot-p]', free.id); q.$('[data-dr="slot-save"]').click(); await wait(() => !q.$('.ta-modal'), 'the corrected pick'); now0 = await api(); assert.equal(now0.picks.find((k) => k.id === pk.id).person_id, free.id);
  q.tab('rounds'); q.$('.dr-board [data-dr="slot"][data-id="' + pk.id + '"]').click(); set('[data-dr-slot-p]', pk.person_id); q.$('[data-dr="slot-save"]').click(); await wait(() => !q.$('.ta-modal'), 'the pick as it was');
  const people0 = (await one('SELECT COUNT(*) AS n FROM people')).n;
  q.tab('players'); q.$('[data-dr="player-new"]').click(); q.$('[data-dr="player-save"]').click(); assert.match(q.txt('.ta-modal .ta-err'), /nom/); set('[data-dr-p="name"]', 'Tardif Inventé'); set('[data-dr-p="sex"]', 'm'); set('[data-dr-p="pos"]', 's'); set('[data-dr-p="sal"]', '5,5'); q.$('[data-dr="player-save"]').click();
  await wait(() => /Tardif Inventé/.test(q.txt('.dr-pool')), 'the late player in the pool'); const late = (await api()).players.find((x) => x.name === 'Tardif Inventé'); assert.deepEqual([late.sex, late.pos, late.salary], ['m', 's', 5.5]);
  q.$('[data-dr="player-new"]').click(); set('[data-dr-p="name"]', 'Tardiff Inventé'); q.$('[data-dr="player-save"]').click(); await wait(() => q.$('[data-dr-p="who"]'), 'the question about a known name'); q.$('[data-dr="player-save"]').click(); await wait(() => !q.$('.ta-modal'), 'the known person'); assert.equal((await one('SELECT COUNT(*) AS n FROM people')).n, people0 + 1);
  q.$('.dr-pool [data-id="' + late.id + '"]').click(); q.$('.ta-modal [data-dr="player"]').click(); q.$('.ta-modal [data-dr="place-new"]').click(); set('[data-dr-pl-team]', CAS); assert.equal(q.$('[data-dr-pl-hold]').value, 'other'); set('[data-dr-pl-hold]', 'captain'); q.$('[data-dr="place"]').click(); await wait(() => !q.$('.ta-modal'), 'the captain'); q.tab('teams'); assert.match(q.txt('.dr-teams tr[data-team="' + CAS + '"]'), /Tardif Inventé/);
  q.$('.dr-who[data-id="' + late.id + '"]').click(); q.$('[data-dr="place-off"]').click(); await wait(() => !q.$('.ta-modal'), 'off the team'); assert.equal((await api()).players.find((x) => x.id === late.id).team_id, null);
  if (!(await api()).trades.length) assert.fail('a trade is needed here'); q.tab('hist'); q.$('[data-dr="announce"]').click(); await wait(() => /annoncé/.test(q.txt('.ta-msg')), 'announced again');
  q.$('[data-dr="reset-ask"]').click(); assert.match(q.txt('.ta-modal'), /seront annulés/); q.$('[data-dr="close"]').click();
  q.w.location.hash = '#/draft/retro/import'; await wait(() => q.$('[data-im-paste]'), 'the import page');
  assert.ok(!q.$('[data-im="season"]'), 'the season being prepared: no warning');
  assert.match(q.txt('.im-guide'), /CAPITAINE/); let file = null; q.w.URL.createObjectURL = (b) => { file = b; return 'blob:x'; }; q.w.URL.revokeObjectURL = () => {}; q.$('[data-im="template"]').click(); const tpl = await F.read(await file.arrayBuffer(), 'x.xlsx'); assert.deepEqual([tpl[0].name, tpl[0].grid.length, tpl[0].grid[0].length, F.lists(tpl[1].grid).length], ['Joueurs', 1, 9, 0], 'the template');
  q.$('[data-im-paste]').value = 'NOM\tSEXE\tSALAIRE\nLucas Inventer\tH\t7\nAlice Exemple\tF\t3\nNora Toute-Neuve\tF\t2'; q.$('[data-im="paste"]').click(); await wait(() => q.$('[data-im="compare"]'), 'the lists'); q.$('[data-im="compare"]').click();
  assert.ok(q.$('[data-im="send"]').disabled, 'a doubtful name blocks the import until the admin decides'); q.$('[data-im="accept"]').click(); assert.ok(!q.$('[data-im="send"]').disabled); q.$('[data-im="send"]').click(); await wait(() => /Import terminé/.test(q.txt('#ta-import')), 'the import');
  assert.ok(await id('Nora Toute-Neuve')); assert.equal(await id('Lucas Inventer'), luc, 'the name of the file wins'); assert.deepEqual(q.errors, []); q.w.close();
  // one workbook for three draft leagues, with tabs that do not have the names of ours (Hiver 2027): the title inside the sheet says which one
  { const x = await open('admin/index.html', '#/draft/retro/import', jar); await wait(() => x.$('[data-im-paste]'), 'the import page'); const head = ['#', 'JOUEUSE(S)', 'SALAIRE'], sh = (name, title, who) => ({ name, rows: [[title], head, ...who.map((w, i) => [i + 1, w, 3])], widths: [5, 30, 8] });
    const bytes = F.xlsx([sh('D3C LISTE', 'LIGUE DRAFT - SAISON #18 - HIVER 2027', ['ANNE UN', 'BÉA DEUX', 'CAM TROIS', 'DIA QUATRE']), sh('D3R LISTE', 'LIGUE DRAFT RÉCRÉ - SAISON #1 - HIVER 2027', ['EVA CINQ', 'FLO SIX', 'GIA SEPT', 'HUA HUIT']), sh('D4R LISTE', 'LIGUE DRAFT RÉTRO - SAISON #6 - HIVER 2027', ['IDA NEUF', 'JADE DIX', 'KIM ONZE', 'LEA DOUZE'])]);
    const inp = x.$('input[type="file"]'); Object.defineProperty(inp, 'files', { value: [{ name: 'x.xlsx', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) }] }); inp.dispatchEvent(new x.w.Event('change', { bubbles: true })); await wait(() => x.$('[data-im="compare"]'), 'the sheets');
    assert.match(x.txt('.im-lists'), /RÉTRO/); assert.ok(!/RÉCRÉ|#18/.test(x.txt('.im-lists'))); assert.deepEqual(x.errors, []); x.w.close(); }
  // one form for two leagues: only the list of this league is chosen
  const f = await open('admin/index.html', '#/draft/retro/import', jar); await wait(() => f.$('[data-im-paste]'), 'the import page');
  f.$('[data-im-paste]').value = 'Horodatage\tPrénom et nom\tSexe\tLigue\n2026-12-01 10:00:00\tZacharie Fictif\tHomme\tDraft\n2026-12-01 11:00:00\tMia Inventée\tFemme\tRétro\n2026-12-01 12:00:00\tNoé Fictif\tHomme\tDraft, Rétro'; f.$('[data-im="paste"]').click(); await wait(() => f.$('[data-im="compare"]'), 'the lists of the form');
  assert.deepEqual([...f.d.querySelectorAll('[data-im-use]')].map((x) => [x.getAttribute('aria-label'), x.value]).sort(), [['Draft, Rétro', 'in'], ['Draft', 'skip'], ['Rétro', 'in']], 'the other league is not imported here; two leagues ticked is'); assert.deepEqual(f.errors, []); f.w.close();
}
// after a rehearsal: everything is taken back, the captain stays on their team, the order is the first one
{
  const D2 = async (a, b = {}) => (await A('/drafts/' + did + '/' + a, b)).data.state || {}; let q = (await A('/drafts?season=' + sid + '&league=retro')).data.state;
  const cap = q.players.find((p) => !p.team_id && p.id !== alice); q = await D2('place', { person_id: cap.id, team_id: LYN, hold: 'captain' }); assert.equal((await A('/drafts/' + did + '/trade', { a: LYN, b: CAS, a_players: [cap.id], ...spare(q, CAS) })).data.error, 'draft_trade_captain'); await D2('trade', { a: HIB, b: CAS, ...spare(q, HIB, 'a'), ...spare(q, CAS) });
  // every pick is made and players are left: another round, at the end
  for (q = await D2('next'); q.draft.current;) q = await D2('pass'); { const n = q.picks.length; q = await D2('round-add', { teams: [CAS, HIB, LYN] }); assert.deepEqual(q.picks.slice(n).map((k) => [k.no, k.team_id]), [[n + 1, CAS], [n + 2, HIB], [n + 3, LYN]]); }
  await D2('status', { status: 'done' }); assert.equal((await A('/drafts/' + did + '/reset', {})).status, 409, 'a finished draft is never reset by mistake');
  const hand = q.players.filter((p) => p.team_id && !q.picks.some((k) => k.person_id === p.id)).map((p) => p.id); q = await D2('reset', { done: true });
  assert.deepEqual([q.draft.status, q.trades.length, q.picks.filter((k) => k.person_id || k.passed || k.orig_team).length, q.picks.length > 4], ['setup', 0, 0, true]);
  assert.deepEqual(q.players.filter((p) => p.team_id).map((p) => p.id).sort(), hand.sort()); assert.deepEqual([q.players.find((p) => p.id === cap.id).team_id, q.players.find((p) => p.id === cap.id).hold], [LYN, 'captain']);
}
const one0 = one;
// the order before the draft: a pattern, a round turned by hand, a pick swapped; then last season's players, and an empty list again
{
  await A('/drafts/' + did + '/order', { picks: [] });
  const query = one0, p = await open('admin/index.html', '#/draft/retro/draft', jar), st = async () => (await A('/drafts?season=' + sid + '&league=retro')).data.state; await wait(() => p.$('[data-dr-mode]'), 'the order editor');
  const set = (q, v, ev = 'change') => { const n = p.$(q); n.value = String(v); n.dispatchEvent(new p.w.Event(ev, { bubbles: true })); }, rows = async () => { const x = await st(), by = {}; x.picks.forEach((k) => { (by[k.round] = by[k.round] || []).push(k.team_id); }); return Object.values(by); };
  // every change saves itself (owner, 2026-12-31): no button to create or replace the order
  const make = async () => { await wait(() => p.$('.dr-board') && /Ordre enregistré/.test(p.txt('.dr-osave')), 'the saved order'); return rows(); };
  assert.ok(!p.$('[data-dr="start"]').disabled && /« Démarrer » prend l’ordre affiché/.test(p.txt('.dr-osave')), 'nothing set yet: the draft can start with what is shown');
  assert.equal(p.$('[data-dr-mode]').value, 'snake', 'a new order is a snake'); set('[data-dr-rounds]', '', 'input'); await new Promise((z) => setTimeout(z, 1200)); assert.equal((await st()).picks.length, 0, 'an empty number of rounds is not saved'); set('[data-dr-rounds]', 4, 'input'); set('[data-dr-mode]', 'same'); assert.equal(p.d.querySelectorAll('.dr-prow').length, 4, 'a preview while it is saved'); let o = await make(); const one = o[0], up = [...one].reverse(); assert.deepEqual(o, [one, one, one, one]);
  set('[data-dr-mode]', 'bounce'); assert.match(p.txt('.dr-osave'), /…/); o = await make(); assert.deepEqual(o, [one, up, one, one], 'round 2 from the bottom, then always from the top');
  assert.equal(p.$('[data-dr-mode]').value, 'bounce', 'the page reads the pattern back'); set('[data-dr-mode]', 'snake'); assert.deepEqual(await make(), [one, up, one, up]);
  p.$('[data-dr="round-rev"][data-r="3"]').click(); await wait(() => p.$('[data-dr-mode]').value === 'custom', 'a round turned'); assert.equal(p.$('[data-dr-mode]').value, 'custom'); assert.deepEqual(await make(), [one, up, up, up], 'round by round');
  p.$('[data-dr="round-rev"][data-r="4"]').click(); for (let i = 0; i < 50 && (await rows())[3].join() !== one.join(); i++) await new Promise((z) => setTimeout(z, 10)); assert.deepEqual((await rows())[3], one);
  await wait(() => p.$('.dr-board'), 'the board'); const k = (await st()).picks; p.$('.dr-board [data-id="' + k[0].id + '"]').click(); set('[data-dr-swap]', k[1].id); p.$('[data-dr="slot-save"]').click(); await wait(() => !p.$('.ta-modal'), 'the swap'); assert.deepEqual((await rows())[0], [one[1], one[0], one[2]]);
  // the list of the teams: a grip moves with the arrow keys too. A pick changed by hand is never lost without a question; "Annuler" brings the last order back
  const list = () => [...p.d.querySelectorAll('.dr-list [data-dg]')].map((x) => Number(x.getAttribute('data-dg'))), first = list(), saved = await rows();
  p.$('.dr-list [data-dr-grip="0"]').dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); assert.deepEqual(list(), [first[1], first[0], first[2]]);
  { const said = []; p.w.confirm = (x) => { said.push(x); return false; }; await wait(() => said.length, 'the question'); assert.match(said[0], /un par un/); await wait(() => list().join() === first.join(), 'no: as before'); assert.deepEqual(await rows(), saved);
    const key = () => p.$('.dr-list [data-dr-grip="0"]').dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })), same = async (x) => { for (let i = 0; i < 100 && (await rows()).flat().join() !== x.join(); i++) await new Promise((z) => setTimeout(z, 20)); assert.deepEqual((await rows()).flat(), x); };
    p.w.confirm = (x) => { said.push(x); return true; }; key(); await same([first[1], first[0], first[2], ...[1, 2].flatMap(() => [first[2], first[0], first[1]]), first[1], first[0], first[2]]); assert.equal(said.length, 2);
    const plain = (await rows()).flat(), now = list(); await wait(() => p.$('[data-dr="ord-undo"]'), 'undo'); key(); await wait(() => /Ordre enregistré/.test(p.txt('.dr-osave')) && list()[0] === now[1], 'saved'); assert.equal(said.length, 2, 'a plain order: no question'); p.$('[data-dr="ord-undo"]').click(); await same(plain); await wait(() => !p.$('[data-dr="ord-undo"]'), 'undone'); }
  // the players: a quick filter, a sort by a header; then start over = the order is cleared, the players stay
  p.tab('players'); const names = () => [...p.d.querySelectorAll('.dr-pool .dr-nm')].map((x) => x.textContent), all = names().length; p.$('[data-dr="sort"][data-v="name"]').click(); assert.deepEqual(names(), [...names()].sort((a, b) => a.localeCompare(b, 'fr'))); p.$('[data-dr="grp"][data-v="g"]').click(); assert.ok(names().length < all); p.$('[data-dr="grp"][data-v=""]').click(); p.tab('rounds');
  const keep = (await st()).picks.map((x) => ({ round: x.round, team_id: x.team_id })), count = (await st()).players.length; p.$('[data-dr="reset-ask"]').click(); p.$('[data-dr="ord-clear"]').click(); await wait(() => p.$('[data-dr="make"]') && !p.$('.ta-modal'), 'the order cleared'); assert.deepEqual([(await st()).picks.length, (await st()).players.length], [0, count]); assert.ok(p.$('[data-dr="reset-ask"]').disabled);
  { // "Démarrer" with nothing set: a question with the order, then this order is saved and the draft runs
    const said = [], want = list(); p.w.confirm = (x) => { said.push(x); return said.length > 1; }; p.$('[data-dr="start"]').click(); assert.match(said[0], /1\. .+\n2\. /); assert.equal((await st()).picks.length, 0, 'no: nothing happens');
    p.$('[data-dr="start"]').click(); await wait(() => p.$('[data-dr="finish"]'), 'it runs'); const x = await st(); assert.equal(x.draft.status, 'live'); assert.deepEqual(x.picks.filter((k) => k.round === 1).map((k) => k.team_id), want); assert.deepEqual(x.picks.filter((k) => k.round === 2).map((k) => k.team_id), [...want].reverse(), 'a snake'); await A('/drafts/' + did + '/status', { status: 'setup' }); }
  await A('/drafts/' + did + '/order', { picks: keep });
  assert.deepEqual(p.errors, []); p.w.close();
  assert.equal((await A('/drafts/' + did + '/players-copy', { from_season: old })).data.error, 'draft_no_players', 'they are all here already');
  r = await A('/drafts/' + did + '/players-clear', {}); assert.deepEqual([r.status, r.data.state.players.length, r.data.state.picks.length], [200, 0, 12]); assert.equal((await query('SELECT COUNT(*) AS n FROM rosters WHERE season_id = ?', sid)).n, 0);
  assert.ok((await query('SELECT COUNT(*) AS n FROM people')).n > 5, 'the people stay'); assert.equal((await query('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ?', old)).n, 2, 'the old season stays');
  r = await A('/drafts/' + did + '/players-copy', { from_season: old }); assert.equal(r.data.added, 2); assert.deepEqual(r.data.state.players.map((x) => [x.id, x.pos, x.salary, x.team_id]).sort((a, b) => a[0] - b[0]), [[luc, 's', 6, null], [paul, 'g', 4, null]], 'last season, with the salaries, in the pool');
  // the captain owns the team: flagged; the next button of that team adds a protected player
  const q = await open('admin/index.html', '#/draft/retro/draft', jar), b = (id, h) => q.$('.dr-teams [data-dr="place-new"][data-team="' + id + '"][data-hold="' + h + '"]'), put = async (who) => { q.$('[data-dr-pl]').value = String(who); q.$('.ta-modal [data-dr="place"]').click(); await wait(() => !q.$('.ta-modal'), 'placed'); };
  await wait(() => q.$('.dr-ws'), 'the workspace'); assert.match(q.txt('.dr-facts'), /équipes sans capitaine/); q.tab('teams'); assert.match(b(LYN, 'captain').textContent, /Capitaine/); b(LYN, 'captain').click(); assert.match(q.txt('#dr-dt'), /Capitaine de l’équipe Lynx/); await put(luc); assert.ok(!b(LYN, 'captain') && b(CAS, 'captain')); b(LYN, 'protected').click(); assert.equal(q.$('[data-dr-pl-hold]').value, 'protected'); await put(paul); assert.equal(q.d.querySelectorAll('.dr-prot .dr-who').length, 1); q.$('.dr-teams [data-dr="tm-open"][data-id="' + LYN + '"]').click(); assert.match(q.txt('.dr-sub'), /Capitaine.*Protégé|Protégé.*Capitaine/);
  const on = (await A('/drafts?season=' + sid + '&league=retro')).data.state.players; assert.deepEqual([luc, paul].map((x) => on.find((y) => y.id === x).hold), ['captain', 'protected']); assert.deepEqual(q.errors, []); q.w.close(); await A('/drafts/' + did + '/place', { person_id: paul, team_id: null });
}
// trades before the draft starts (owner, 2026-12-26): a pick keeps its new team when the order is made again; from the team list and the rounds
{
  const st = async () => (await A('/drafts?season=' + sid + '&league=retro')).data.state, D4 = (a, b = {}) => A('/drafts/' + did + '/' + a, b), first = (k) => k.orig_team || k.team_id;
  const s0 = await st(), keep = s0.picks.map((k) => ({ round: k.round, team_id: k.team_id })), k = s0.picks.find((x) => x.round === 2 && x.team_id === LYN); assert.equal(s0.draft.status, 'setup');
  const get = async () => { const x = (await st()).picks.find((y) => y.id === k.id); return x && [x.round, x.team_id, x.orig_team]; };
  r = await D4('trade', { a: LYN, b: CAS, a_slots: [k.id], b_slots: [s0.picks.find((x) => x.round === 1 && x.team_id === CAS).id] }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.deepEqual(await get(), [2, CAS, LYN]);
  assert.equal((await D4('pick', { person_id: paul })).data.error, 'draft_not_live', 'only trades, no pick yet'); assert.equal((await D4('players-clear')).data.error, 'draft_has_trades');
  assert.equal((await D4('order', { picks: [...keep].reverse() })).status, 200); assert.deepEqual(await get(), [2, CAS, LYN], 'the order made again: the traded pick stays traded'); assert.equal((await st()).picks.length, keep.length);
  { const x = await st(), list = x.picks.map((y) => ({ round: y.round, team_id: y.team_id, id: y.id })), i = list.findIndex((y) => y.id === k.id); list.push({ ...list.splice(i, 1)[0], round: 4 }); assert.equal((await D4('order', { picks: list })).status, 200); assert.deepEqual(await get(), [4, CAS, LYN], 'moved by hand: the trade follows the pick'); }
  assert.equal((await D4('order', { picks: keep.filter((x) => x.round === 1) })).status, 200); assert.equal(await get(), undefined); assert.equal((await D4('trade-undo', { trade_id: (await st()).trades[0].id })).status, 200, 'the pick is gone: the trade can still be taken back'); assert.equal((await st()).trades.length, 0);
  await D4('order', { picks: keep });
  const p = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => p.$('.dr-ws'), 'the page'); assert.ok(!p.$('[data-dr="tab"][data-v="hist"]')); p.tab('teams'); p.$('[data-dr="tm-open"][data-id="' + LYN + '"]').click();
  const cap = (await st()).players.find((x) => x.team_id === LYN); assert.equal(cap.hold, 'captain'); assert.ok(p.$('.dr-two') && !p.$('.dr-two [data-dr="trade-new"][data-person="' + cap.id + '"]'), 'a captain has no trade'); const go = p.$('.dr-two [data-dr="trade-new"][data-id]'), kid = Number(go.getAttribute('data-id')); go.click();
  assert.match(p.txt('[data-dr-sum]'), /Lynx donne R1 · choix \d+.*autre équipe/); assert.ok(p.$('[data-dr-tk="a_slots"][value="' + kid + '"]').checked); const b = p.$('[data-dr-tteam="b"]'); b.value = String(CAS); b.dispatchEvent(new p.w.Event('change', { bubbles: true })); assert.match(p.txt('[data-dr-sum]'), /Castors donne/); assert.ok(p.$('.ta-modal [data-go]').disabled); assert.match(p.txt('[data-dr-warn]'), /1 contre 0/); { const y = p.$('[data-dr-tk="b_slots"]'); y.checked = true; y.dispatchEvent(new p.w.Event('change', { bubbles: true })); } assert.ok(!p.$('.ta-modal [data-go]').disabled && !/contre/.test(p.txt('[data-dr-warn]'))); assert.ok(!p.$('.ta-modal [data-dr-tk="a_players"][value="' + cap.id + '"]'), 'nor in the window');
  p.$('.ta-modal [data-dr="trade"]').click(); await wait(() => /Échange enregistré/.test(p.txt('.ta-msg')), 'the trade'); p.tab('hist'); assert.match(p.txt('.dr-hist'), /Lynx donne/); p.tab('rounds'); assert.match(p.txt('.dr-board [data-id="' + kid + '"]'), /CAS⇄/);
  p.$('.dr-board [data-id="' + kid + '"]').click(); assert.equal(Number(p.$('.ta-modal [data-dr="trade-new"]').getAttribute('data-team')), CAS, 'the pick has its trade too'); p.$('[data-dr="close"]').click();
  p.$('.dr-list [data-dr-grip="0"]').dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); assert.equal((p.txt('.dr-prev').match(/CAS⇄|LYN⇄/g) || []).length, 2, 'the preview keeps both picks of the trade'); await wait(() => p.$('[data-dr="ord-undo"]'), 'saved'); assert.equal((await st()).picks.filter((x) => x.orig_team).length, 2, 'and the saved order too'); p.$('[data-dr="ord-undo"]').click(); await wait(() => !p.$('[data-dr="ord-undo"]'), 'as before');
  p.tab('hist'); p.$('[data-dr="trade-undo"]').click(); await wait(() => !p.$('[data-dr="tab"][data-v="hist"]'), 'undone'); assert.equal((await st()).picks.find((x) => x.id === kid).team_id, LYN); assert.deepEqual(p.errors, []); p.w.close();
}
// two trades in a row: both are announced, one after the other
{
  const D3 = async (a, b = {}) => (await A('/drafts/' + did + '/' + a, b)).data.state; await D3('status', { status: 'live' }); const x = await open('draft/index.html', '#' + k2.screen, ''); await wait(() => x.$('.dn-hero'), 'the screen'); assert.ok(!x.$('.dn-is-trade'));
  { await DB.prepare('UPDATE league_players SET hold = NULL WHERE person_id = ?').bind(luc).run(); let y = (await A('/drafts?season=' + sid + '&league=retro')).data.state; y = await D3('trade', { a: LYN, b: HIB, a_players: [luc], ...spare(y, HIB) }); await D3('trade', { a: HIB, b: CAS, a_players: [luc], ...spare(y, CAS) }); } x.d.dispatchEvent(new x.w.Event('visibilitychange'));
  await wait(() => x.$('.dn-is-trade'), 'the first trade'); assert.match(x.txt('.dn-is-trade'), /Lynx donne/); assert.equal(x.d.querySelectorAll('.dn-ev .dn-ev-x').length, 2, 'both are in the history'); assert.match(x.txt('.dn-ev .dn-ev-x'), /HIB → .*Luc.*CAS → .*#\d/, 'with what each team gives'); assert.deepEqual(x.errors, []);
  await new Promise((z) => setTimeout(z, 7300)); assert.match(x.txt('.dn-is-trade'), /Hiboux donne.*Castors donne/, 'then the second one');
  // the admin: the trade in a window; closed, its buttons are in the action bar; going on takes it off the big screen
  await A('/drafts/' + did + '/options', { pick_seconds: 90 }); const p = await open('admin/index.html', '#/draft/retro/draft', jar); await wait(() => p.$('.dr-hold'), 'the window of the trade'); assert.match(p.txt('.dr-hold'), /Hiboux donne.*Castors donne/); assert.ok(p.$('.ta-modal [data-dr="go-on"]') && p.$('.ta-modal [data-dr="trade-undo"]'));
  p.$('.ta-modal .ta-x').click(); assert.ok(!p.$('.ta-modal') && p.$('.dr-heldbar [data-dr="go-on"]') && !p.$('[data-dr="clock"]'), 'the window is closed: the draft still waits'); p.$('.dr-heldbar [data-dr="go-on"][data-clock="full"]').click(); await wait(() => !p.$('.dr-heldbar'), 'gone on');
  assert.deepEqual([...p.d.querySelectorAll('[data-dr="clock"]')].map((b) => b.getAttribute('data-do')), ['pause', 'add', 'reset']); p.$('[data-do="add"]').click(); assert.match(p.txt('[data-dr-clock]'), /2:(30|29|28)/, 'one more minute, at once'); p.$('[data-do="pause"]').click(); assert.ok(p.$('[data-do="resume"]') && p.$('.dr-paused'), 'paused at once'); assert.ok(!p.$('.dr-now [data-dr="pass"]') && p.$('.dr-menu [data-dr="pass"]'), 'to skip a turn is in the menu');
  { let z; for (let i = 0; i < 200; i++) { z = (await A('/drafts?season=' + sid + '&league=retro')).data.state.draft; if (!z.clock_at) break; await new Promise((q) => setTimeout(q, 10)); } assert.ok(z.clock_left >= 147 && z.clock_left <= 150, 'the server follows, in the order of the clicks'); await new Promise((q) => setTimeout(q, 60)); assert.ok(p.$('[data-do="resume"]')); await D3('clock', { do: 'resume' }); } assert.deepEqual(p.errors, []); p.w.close();
  x.d.dispatchEvent(new x.w.Event('visibilitychange')); await wait(() => !x.$('.dn-is-trade'), 'off the big screen'); assert.deepEqual(x.errors, []); x.w.close();
}
// a season with players on teams is not wiped by mistake; once they are off, it goes with its draft and trades
assert.equal((await A('/seasons/' + sid + '/delete', {})).data.error, 'season_in_use');
await DB.prepare('UPDATE rosters SET removed_at = 1 WHERE season_id = ? AND removed_at IS NULL').bind(sid).run();
r = await A('/seasons/' + sid + '/delete', {}); assert.equal(r.status, 200, JSON.stringify(r.data));
for (const tb of ['drafts', 'draft_picks', 'draft_trades']) assert.equal((await one('SELECT COUNT(*) AS n FROM ' + tb)).n, 0, tb);
// ---------- the league's own files, in and out (owner, 2026-12-25: their Excel files must keep working) ----------
{
  const sid = (await A('/seasons', { name: 'Hiver 2028', status: 'upcoming' })).data.id; await A('/teams', { season_id: sid, league: 'retro', name: 'Lynx', abb: 'LYN' });
  // a tab of the Inscription file: numbered teams, HOMMES / FEMMES / GARDIEN, a second version of a team beside the first, an extra list
  const H = (x) => '#\t' + x + '\t# NBHPA\tCOTE\tSALAIRE\tDÉPÔT\t$ DÛ\tTOTAL', tab = F.lists(F.paste(['1\tLYNX', H('HOMMES'), '1\tMARC UN\t7001\tH9A\t12\t100\t80\t180', '2\tLUC DEUX\t0\tH10B\t8', H('FEMMES'), '3\tÈVE TROIS\t7003\tW7A\t6', '4\t\t0\t0\t0', H('GARDIEN'), 'G\tPAUL QUATRE - G\t7004\tH11C\t4', 'DIV\tTEST\t\tTOTAL\t30', '', '',
    '2\tHIBOUX\t\t\t\t\t\t\t\t2\tHIBOUX', H('HOMMES') + '\t\t' + H('HOMMES'), '1\tJEAN CINQ\t0\tH11A\t6\t\t\t\t\t1\tJEAN SIX\t0\tH11B\t5', 'DIV\tTEST\t\tTOTAL\t6'].join('\n')));
  assert.deepEqual(tab.map((l) => [l.title, l.team, l.people.map((x) => x.name + ' ' + (x.cote || x.cote_g) + ' ' + (x.salary ?? x.salary_g))]), [['LYNX', true, ['Marc Un H9A 12', 'Luc Deux H10B 8', 'Ève Trois W7A 6', 'Paul Quatre H11C 4']], ['HIBOUX', true, ['Jean Cinq H11A 6']], ['HIBOUX (2)', true, ['Jean Six H11B 5']]]);
  // a full second version whose last woman is just above the goalie: she is a player, not the name of a team (Hiver 2027)
  const two = F.lists(F.paste(['1\tLYNX\t\t\t\t\t1\tLYNX', H('FEMMES').split('\t').slice(0, 5).join('\t') + '\t\t' + H('FEMMES').split('\t').slice(0, 5).join('\t'), '1\tANNE UN\t\tW7A\t6\t\t1\tANNE UN\t\tW7A\t6', '\t\t\t\t\t\t2', '\t\t\t\t\t\t3\tBÉA DEUX\t\tW7B\t5', H('GARDIEN').split('\t').slice(0, 5).join('\t') + '\t\t' + H('GARDIEN').split('\t').slice(0, 5).join('\t'), 'G\tCAM TROIS - G\t\tH11A\t6\t\tG\tDAN QUATRE - G\t\tH11B\t5', 'DIV\tTEST'].join('\n')));
  assert.deepEqual(two.map((l) => [l.title, l.people.map((x) => x.name)]), [['LYNX', ['Anne Un', 'Cam Trois']], ['LYNX (2)', ['Anne Un', 'Béa Deux', 'Dan Quatre']]]);
  // the draft list, then, under the totals, last season's players who have not signed up: another list, not chosen
  const h3 = '#\tJOUEUSE(S)\tCOTE\tSALAIRE\t#\tJOUEUR(S)\tCOTE\tSALAIRE', low = F.lists(F.paste(['LIGUE TEST - HIVER', h3, '1\tANNE UN\tW7A\t6\t1\tBOB DEUX\tH9A\t12', 'TOTAL FEMME\t\t\t6\tTOTAL HOMME\t\t\t12', '', 'MASSE SALARIALE\t18', '', h3, '1\tCAM TROIS\tW7B\t5\t1\tDAN QUATRE\tH9B\t11', 'TOTAL FEMME\t\t\t5'].join('\n')));
  assert.deepEqual(low.map((l) => [l.title, l.team, l.people.map((x) => x.name)]), [['LIGUE TEST - HIVER', false, ['Anne Un', 'Bob Deux']], ['LIGUE TEST - HIVER (2)', false, ['Cam Trois', 'Dan Quatre']]]);
  // the evaluation list: ratings and salaries, nobody signed up; the same request again (a lost connection) adds nobody twice
  const ev = F.merge(F.lists(F.paste('NOM\tCOTE\tSALAIRE\t# NBHPA\tPOSITION\tDATE DE NAISSANCE\tSEXE\tSTATUT\nROSE COTÉE\tW6C\t7\t8001\t\t\t\t\nGUY COTÉ\tH10B\t8\t\t\t\t\t\nGUY COTÉ - G\tH11C\t4\t\tG\t\t\t'))[0].people);
  assert.deepEqual(ev.map((x) => [x.name, x.sex, x.cote, x.salary, x.cote_g, x.salary_g]), [['Rose Cotée', 'f', 'W6C', 7, null, null], ['Guy Coté', 'm', 'H10B', 8, 'H11C', 4]]);
  const n0 = (await one('SELECT COUNT(*) AS n FROM league_players')).n, rate = () => A('/import/ratings', { source: 'test', rows: ev });
  r = await rate(); assert.deepEqual([r.status, r.data.created, r.data.ratings], [200, 2, 3]); r = await rate(); assert.deepEqual([r.data.created, r.data.matched, r.data.ratings], [0, 2, 0], 'the same list twice');
  assert.equal((await one('SELECT COUNT(*) AS n FROM league_players')).n, n0, 'the evaluation list signs nobody up'); assert.equal((await call('/api/admin/import/ratings', { rows: ev }, '')).status, 401);
  // a sign-up with no salary takes it from the list, before last season's; the salary of the file wins
  r = await A('/import/players', { season_id: sid, league: 'draft', carry: true, rows: [{ name: 'Rose Cotée', sex: 'f', pos: 's' }, { name: 'Guy Coté', pos: 's', salary: 9 }] }); assert.deepEqual([r.status, r.data.created, r.data.matched], [200, 0, 2]);
  const sal = async (n) => { const x = await one("SELECT sp.salary_s FROM section_players sp JOIN people p ON p.id = sp.person_id WHERE p.name = ? AND sp.season_id = ? AND sp.section = 'draft'", n, sid); return x.salary_s; };
  assert.deepEqual([await sal('Rose Cotée'), await sal('Guy Coté')], [7, 9]);
  // the same name, and the admin says it is somebody else: a new person; then the name alone is not enough any more
  r = await A('/import/ratings', { rows: [{ name: 'Guy Coté', cote: 'H12A', salary: 3, namesake: true }] }); assert.equal(r.data.created, 1);
  r = await A('/import/ratings', { rows: [{ name: 'Guy Coté', cote: 'H12A', salary: 3 }] }); assert.deepEqual([r.status, r.data.error], [409, 'import_stale']);
  // out, and back in: nothing changes
  const out = (await A('/export/ratings')).data.rows, back = F.lists((await F.read(F.xlsx([F.evaluation(out)]).buffer, 'e.xlsx'))[0].grid)[0].people; assert.equal(back.length, out.length); assert.deepEqual(back.filter((x) => x.name === 'Rose Cotée').map((x) => [x.cote, x.salary, x.nid, x.sex]), [['W6C', 7, '8001', 'f']]);
  const T3 = [{ id: 1, name: 'Lynx' }, { id: 2, name: 'Hiboux' }], who = [['Marc Un', 1, 's', 'm', 'H9A', 12], ['Ève Trois', 1, 's', 'f', 'W7A', 6], ['Paul Quatre', 1, 'g', null, 'H11C', 4], ['Jean Cinq', 2, 's', 'm', 'H11A', 6]].map((x) => ({ name: x[0], team_id: x[1], pos: x[2], sex: x[3], cote: x[4], salary: x[5], nid: null }));
  const sheet = await F.read(F.xlsx([F.teamSheet('DR4', 'RETRO', T3, who, 4, 4)]).buffer, 't.xlsx'); assert.deepEqual([sheet[0].name, sheet[0].grid[1].slice(0, 8)], ['DR4', ['#', 'HOMMES', '# NBHPA', 'COTE', 'SALAIRE', 'DÉPÔT', '$ DÛ', 'TOTAL']], 'the columns of the league’s file');
  assert.deepEqual(F.lists(sheet[0].grid).map((l) => [l.title, l.team, l.people.map((x) => x.name)]), [['LYNX', true, ['Marc Un', 'Ève Trois', 'Paul Quatre']], ['HIBOUX', true, ['Jean Cinq']]]);
  await A('/import/players', { season_id: sid, league: 'retro', carry: true, rows: [{ name: 'Rose Cotée', pos: 's', team_id: (await A('/import/base?season=' + sid + '&league=retro')).data.teams[0].id }] });
  r = await A('/export/teams?season=' + sid + '&league=retro'); assert.deepEqual(r.data.rows.map((x) => [x.name, x.nid, x.cote, x.salary]), [['Rose Cotée', '8001', 'W6C', 7]]); assert.equal((await A('/export/teams?season=999&league=retro')).status, 400); assert.equal((await call('/api/admin/export/ratings', undefined, '')).status, 401, 'admins only');
  // the page: the list is recognized, goes alone, and signs nobody up; the export buttons give a file
  const p = await open('admin/index.html', '#/draft/retro/import', jar); await wait(() => p.$('[data-im="x-rate"]'), 'the export buttons');
  let file = null; p.w.URL.createObjectURL = (b) => { file = b; return 'blob:x'; }; p.w.URL.revokeObjectURL = () => {}; p.$('[data-im="x-rate"]').click(); await wait(() => file, 'the exported list');
  const buf = await file.arrayBuffer(), inp = p.$('[data-im-file]'); Object.defineProperty(inp, 'files', { value: [{ name: 'Évaluation.xlsx', arrayBuffer: async () => buf }] }); inp.dispatchEvent(new p.w.Event('change', { bubbles: true }));
  await wait(() => p.$('[data-im="compare"]'), 'the list'); assert.equal(p.$('[data-im-use]').value, 'rate'); assert.match(p.txt('.im-lists + .note'), /Évaluation/); p.$('[data-im="compare"]').click(); assert.ok(!p.$('[data-im-opt="carry"]'));
  while (p.$('.im-ask select')) { const x = p.$('.im-ask select'); x.value = 'skip'; x.dispatchEvent(new p.w.Event('change', { bubbles: true })); }
  p.$('[data-im="send"]').click(); await wait(() => /Import terminé/.test(p.txt('#ta-import')), 'the ratings import'); assert.match(p.txt('#ta-import'), /Personne n’a été inscrit/); assert.deepEqual(p.errors, []); p.w.close();
  // deleting the person takes the ratings with them
  assert.equal((await A('/people/' + (await one("SELECT id FROM people WHERE name = 'Rose Cotée'")).id + '/delete', {})).status, 200);
}

// ---------- the rehearsal of 2026-12-28: the end with turns left over, the start seen on every page, an answer that never comes ----------
{
  const s9 = (await A('/seasons', { name: 'Répétition 2028', status: 'upcoming' })).data.id; await A('/teams/copy', { from_season: old, season_id: s9, league: 'retro' }); await A('/rules', { season_id: s9, league: 'retro', salary_cap: null, team_m: 1, team_f: 1 });
  const row = (n, sex, pos = 's') => ({ name: n + ' Répété', sex, pos, ...(pos === 'g' ? { salary_g: 2 } : { salary: 2 }) }), T9 = (await A('/import/base?season=' + s9 + '&league=retro')).data.teams.map((x) => x.id);
  assert.equal((await A('/import/players', { season_id: s9, league: 'retro', source: 'test', rows: ['Abel', 'Boris', 'Carl', 'Denis', 'Émile'].map((n) => row(n, 'm')).concat(['Flore', 'Gisèle', 'Huguette'].map((n) => row(n, 'f')), ['Igor', 'Jules', 'Karl'].map((n) => row(n, 'm', 'g'))) })).status, 200);
  let g = (await A('/drafts', { season_id: s9, league: 'retro' })).data; const d9 = g.state.draft.id, keys = g.keys, D = async (a, b = {}) => { const x = await A('/drafts/' + d9 + '/' + a, b); assert.equal(x.status, 200, a + ' ' + JSON.stringify(x.data).slice(0, 80)); g = x.data; return g.state; }, now9 = async () => (await A('/drafts?season=' + s9 + '&league=retro')).data.state;
  await D('order', { picks: [1, 2, 3, 4].flatMap((q) => T9.map((t) => ({ round: q, team_id: t }))) });   // one round too many: a team has three places
  const kept = (w) => w.localStorage.setItem('ldhml-admin-season', String(s9)), page = async (h) => { const p = await open('admin/index.html', '', jar); kept(p.w); p.w.location.hash = h; return p; };
  const adm = await page('#/draft/retro/draft'); await wait(() => adm.$('.dr-st-setup') && adm.$('[data-dr="start"]'), 'the admin page before the start');
  // the presenter starts on a phone: the other admin page sees it; "Démarrer" there, a moment too late, does not lose the pick a captain sent
  let q = await D('status', { status: 'live' }); const first = q.players.find((p) => p.sex === 'f'), K = globalThis.LDDraftCore;
  assert.equal((await call('/api/public/draft/submit', { k: keys.captain, team_id: K.current(q).team_id, pick_id: q.draft.current, person_id: first.id }, '')).status, 200); await D('status', { status: 'live' }); assert.equal((await now9()).draft.sub.person_id, first.id, 'a second start changes nothing');
  await wait(() => adm.$('.dr-st-live') && adm.$('.dr-sent'), 'the start made on another device');
  // an answer that never comes: the page of the presenter says so and works again
  const pre = await page('#/draft/retro/draft/presenter'); await wait(() => pre.$('[data-dr="present"]'), 'the pick on the presenter page'); const real = pre.w.fetch, timer = pre.w.setTimeout.bind(pre.w); let lost = 0;
  pre.w.setTimeout = (f2, ms, ...a) => timer(f2, ms === 8000 ? 60 : ms, ...a); pre.w.fetch = (u, o = {}) => (o.method === 'POST' && !lost ? (lost++, real(u, o), new Promise((z, no) => o.signal.addEventListener('abort', () => no(new Error('aborted'))))) : real(u, o)); await new Promise((z) => setTimeout(z, 720));
  pre.$('[data-dr="present"]').click(); await wait(() => /ne répond pas/.test(pre.txt('.dr-hostmsg')) && pre.$('[data-dr="next"]'), 'a message, and the true state: the pick was made'); assert.equal(lost, 1); assert.ok(!pre.$('.dr-busy')); await new Promise((z) => setTimeout(z, 720)); pre.$('[data-dr="next"]').click(); await wait(() => pre.$('[data-dr="host-choose"]'), 'the button works again');
  // the same for a captain who sends a pick
  const c = await open('draft/index.html', '#' + keys.captain, ''); await wait(() => c.$('.dc-who'), 'which team'); q = await now9(); c.$('.dc-who [data-v="' + K.current(q).team_id + '"]').click(); await wait(() => c.$('[data-a="ask"]'), 'my turn');
  { const r1 = c.w.fetch, t1 = c.w.setTimeout.bind(c.w); c.w.setTimeout = (f2, ms, ...a) => t1(f2, ms === 8000 ? 60 : ms, ...a); c.w.fetch = (u, o = {}) => (o.method === 'POST' ? new Promise((z, no) => o.signal.addEventListener('abort', () => no(new Error('aborted')))) : r1(u, o)); c.$('[data-a="ask"]').click(); c.d.querySelector('[data-send]').click(); await wait(() => /Pas de connexion/.test(c.txt('.dc-err')), 'the captain is told'); assert.ok(!c.d.querySelector('[data-send]').disabled, 'and can send again'); c.w.fetch = r1; }
  // every team is complete, turns and players are left: the end, on every page
  for (q = await now9(); q.draft.current; q = await D('next')) { const k = K.current(q), p = K.pool(q).find((x) => !K.full(q, x.id, k.team_id)); q = await D('pick', { pick_id: k.id, person_id: p.id }); }
  assert.deepEqual([K.made(q).length, q.picks.filter((k) => !K.used(k)).length, K.pool(q).length, K.upcoming(q).length, q.draft.status], [9, 3, 2, 0, 'live']);
  const big = await open('draft/index.html', '#' + keys.screen, ''); await wait(() => big.$('.dn-is-end'), 'the end on the big screen'); assert.match(big.txt('.dn-is-end'), /Plus de joueur à repêcher/); assert.ok(!big.$('.dn-up li'), 'no turn to come');
  await wait(() => pre.$('[data-dr="finish"]') && /Plus aucun joueur/.test(pre.txt('.dr-hmid')), 'the presenter can end it'); await wait(() => /Plus aucun joueur/.test(adm.txt('.dr-now')) && !adm.$('[data-dr="round-add"]'), 'the admin page');
  // a late player that a team can take opens the turns again; no player left at all: the end again
  q = await D('undo', { pick_id: K.made(q)[8].id }); assert.equal(K.current(q).no, 9, 'a pick taken back: the draft goes on'); const free9 = K.pool(q).map((p) => p.id); for (const p of free9) q = await D('leave', { person_id: p }); assert.deepEqual([q.draft.current, K.pool(q).length], [null, 0], 'nobody left');
  await A('/import/players', { season_id: s9, league: 'retro', source: 'draft', rows: [row('Léon', 'm'), row('Mona', 'f'), row('Noël', 'm', 'g')] }); q = await now9(); assert.equal(K.current(q).no, 9, 'a late player: the draft goes on');
  q = await D('status', { status: 'done' }); assert.equal(q.draft.status, 'done'); for (const p of [adm, pre, c, big]) { assert.deepEqual(p.errors, []); p.w.close(); }
}

// ---------- a practice season (no order number): the flag on every page, one person who plays every captain, the presenter's link ----------
{
  const sp = (await A('/seasons', { name: 'Essai', status: 'upcoming', seq: null })).data.id; assert.equal((await one('SELECT seq FROM seasons WHERE id = ?', sp)).seq, null);
  await A('/teams/copy', { from_season: old, season_id: sp, league: 'retro' }); await A('/rules', { season_id: sp, league: 'retro', salary_cap: null, team_m: 3, team_f: 3 });
  const row = (n) => ({ name: n + ' Essayé', sex: 'm', pos: 's', salary: 2 }); assert.equal((await A('/import/players', { season_id: sp, league: 'retro', source: 'test', rows: ['Ali', 'Bob', 'Cid', 'Dan', 'Eli', 'Fil'].map(row) })).status, 200);
  const g = (await A('/drafts', { season_id: sp, league: 'retro' })).data, dp = g.state.draft.id, T = g.state.teams.map((x) => x.id), K = globalThis.LDDraftCore; assert.equal(g.state.season.practice, true);
  const D = async (a, b = {}) => { const x = await A('/drafts/' + dp + '/' + a, b); assert.equal(x.status, 200, a); return x.data.state; }; await D('order', { picks: [1, 2].flatMap((r) => T.map((t) => ({ round: r, team_id: t }))) });
  const sr = (await A('/seasons', { name: 'Hiver 2030', status: 'upcoming' })).data.id; assert.ok(sr); await A('/teams/copy', { from_season: old, season_id: sr, league: 'retro' }); const rl = (await A('/drafts', { season_id: sr, league: 'retro' })).data; assert.equal(rl.state.season.practice, false, 'a season of the calendar is the real thing');
  // published by mistake: never on the public site, not even in the place of the real one
  await D('options', { public: true }); assert.ok(!(await call('/api/public/drafts', undefined, '')).data.drafts.some((x) => x.season === 'Essai')); const eb = await call('/api/public/draft?league=retro', undefined, ''); assert.ok(eb.status === 404 || eb.data.season.name !== 'Essai');
  const kept = (n) => (w) => w.localStorage.setItem('ldhml-admin-season', String(n));
  // the presenter's link names its season: this draft, also in a browser that works in another season
  const h = await open('admin/index.html', '', jar); await wait(() => h.$('.wk-crumbs'), 'the admin'); kept(sr)(h.w); h.w.location.hash = '#/saison/' + sp + '/draft/retro/draft/presenter'; await wait(() => h.$('.dr-host [data-dr="start"]'), 'the presenter of the practice');
  assert.match(h.txt('.dr-hprac'), /Pratique/); assert.equal(h.w.location.hash, '#/draft/retro/draft/presenter'); assert.equal(h.w.localStorage.getItem('ldhml-admin-season'), String(sp));
  const a = await open('admin/index.html', '', jar); await wait(() => a.$('.wk-crumbs'), 'the admin'); a.w.location.hash = '#/saison/' + sp + '/draft/retro/draft'; await wait(() => a.$('.dr-st-setup'), 'the draft page'); assert.match(a.txt('.wk-prac'), /« Essai » sert à s’exercer/); assert.ok(a.$('.wk-crumbs .wk-st-prac'));
  a.$('[data-dr="clock-dlg"]').click(); assert.ok(!a.$('[data-dr-pub]'), 'no public screen for a practice'); assert.ok(a.$('[data-kind="host"]') && [...a.d.querySelectorAll('.dr-links a')].some((x) => x.href.endsWith('#/saison/' + sp + '/draft/retro/draft/presenter')));
  // the captains' view: the band, the switch off until asked, then the page goes to the team on the clock by itself
  const c = await open('draft/index.html', '#' + g.keys.captain, ''); await wait(() => c.$('.dc-who'), 'which team'); assert.match(c.txt('.dn-prac'), /Pratique/); assert.equal(c.$('[data-f="every"]').checked, false); const beat = () => c.d.dispatchEvent(new c.w.Event('visibilitychange'));
  c.$('.dc-who [data-v="' + T[2] + '"]').click(); await D('status', { status: 'live' }); beat(); await wait(() => /Au tour de/.test(c.txt('.dc-l1')), 'started'); await new Promise((z) => setTimeout(z, 60)); assert.ok(c.txt('.dc-big').includes(g.state.teams[2].name) && !c.$('[data-a="ask"]'), 'off: my team stays mine');
  const mine = (i) => c.txt('.dc-big h2') === g.state.teams[i].name, sw = c.$('[data-f="every"]'); sw.click(); await wait(() => mine(0) && c.$('[data-a="ask"]'), 'the team on the clock'); assert.match(c.txt('.dc-my'), /Vous jouez toutes les équipes/);
  for (const i of [0, 1, 2]) {   // send, present (still that team), next: the next team
    await wait(() => mine(i) && c.$('[data-a="ask"]'), 'team ' + i); c.$('[data-a="ask"]').click(); c.d.querySelector('[data-send]').click(); await wait(() => /Choix envoyé/.test(c.txt('.dc-wait')), 'sent'); const q = (await A('/drafts?season=' + sp + '&league=retro')).data.state; assert.equal(q.draft.sub.team_id, T[i]);
    await D('pick', { pick_id: q.draft.current, person_id: q.draft.sub.person_id }); beat(); await wait(() => /Choix confirmé/.test(c.txt('.dc-wait')), 'confirmed'); assert.ok(mine(i)); await D('next'); beat();
  }
  await wait(() => mine(0), 'round 2'); const sel = c.$('.dc-ch [data-f="team"]'); sel.value = String(T[1]); sel.dispatchEvent(new c.w.Event('change', { bubbles: true })); beat(); await new Promise((z) => setTimeout(z, 60)); assert.ok(mine(1) && !c.$('[data-f="every"]').checked, 'a team chosen by hand switches it off');
  const big = await open('draft/index.html', '#' + g.keys.screen, ''); await wait(() => big.$('.dn-prac-s'), 'the band on the big screen'); assert.ok(!big.$('[data-f="every"]'));
  const real = await open('draft/index.html', '#' + rl.keys.captain, ''); await wait(() => real.$('.dc-top'), 'the real draft'); assert.ok(!real.$('.dn-prac') && !real.$('[data-f="every"]'), 'nothing of this in a real draft');
  for (const p of [h, a, c, big, real]) { assert.deepEqual(p.errors, []); p.w.close(); }
}

// ---------- the most trades of a team (owner, 2026-12-31): a rule of the league, changed in Réglages or in the draft; both teams of a trade count ----------
{
  const sl = (await A('/seasons', { name: 'Hiver 2031', status: 'upcoming' })).data.id; await A('/teams/copy', { from_season: old, season_id: sl, league: 'retro' });
  await A('/import/players', { season_id: sl, league: 'retro', source: 'test', rows: ['Ada', 'Bea', 'Cléo', 'Dom', 'Eve', 'Fay'].map((n) => ({ name: n + ' Limite', sex: 'f', pos: 's', salary: 2 })) });
  const g = (await A('/drafts', { season_id: sl, league: 'retro' })).data, dl = g.state.draft.id, T = g.state.teams.map((x) => x.id), D = (a, b = {}) => A('/drafts/' + dl + '/' + a, b), st = async () => (await A('/drafts?season=' + sl + '&league=retro')).data.state;
  await D('order', { picks: [1, 2, 3].flatMap((q) => T.map((t) => ({ round: q, team_id: t }))) }); const max = async () => (await one("SELECT max_trades AS n FROM season_leagues WHERE season_id = ? AND league = 'retro'", sl)).n;
  const swap = async (a, b) => { const x = await st(), k = (t) => x.picks.filter((y) => y.team_id === t && !y.person_id && !y.passed && y.id !== x.draft.current).pop().id; return D('trade', { a, b, a_slots: [k(a)], b_slots: [k(b)] }); };
  assert.equal((await st()).max_trades, null, 'no limit by default'); assert.equal((await A('/rules', { season_id: sl, league: 'retro', max_trades: 'x' })).data.error, 'rules');
  await A('/rules', { season_id: sl, league: 'retro', max_trades: 1 }); await A('/rules', { season_id: sl, league: 'retro', salary_cap: 41 }); assert.equal(await max(), 1, 'a page that does not know the limit leaves it');
  assert.equal((await D('options', { max_trades: 100 })).data.error, 'draft_trade_max'); await D('options', { max_trades: 2 }); assert.equal(await max(), 2, 'the draft changes the same value'); await D('options', { show_salary: true }); assert.equal(await max(), 2); await D('options', { max_trades: 1 });
  assert.equal((await swap(T[0], T[1])).status, 200); for (const x of [[T[0], T[2]], [T[2], T[1]]]) assert.equal((await swap(...x)).data.error, 'draft_trade_limit');
  assert.ok(!('max_trades' in (await call('/api/public/draft?k=' + g.keys.captain, undefined, '')).data), 'for the admins only');
  // the full page: the field, the line of the rules, the teams that cannot be chosen
  const p = await open('admin/index.html', '#/saison/' + sl + '/draft/retro/draft', jar); await wait(() => p.$('.dr-st-setup') && p.$('.dr-facts'), 'the draft page'); assert.match(p.txt('.dr-facts'), /1 échange par équipe/); p.$('[data-dr="clock-dlg"]').click(); assert.equal(p.$('[data-dr-max]').value, '1'); p.$('[data-dr="close"]').click();
  p.$('.dr-menu [data-dr="trade-new"]').click(); const off = (side) => [...p.d.querySelectorAll('[data-dr-tteam="' + side + '"] option')].filter((o) => o.disabled).map((o) => Number(o.value)); assert.deepEqual([off('a'), off('b')], [[T[0], T[1]], [T[0], T[1]]]); assert.match(p.txt('[data-dr-tteam="a"]'), /limite atteinte/); p.$('[data-dr="close"]').click();
  p.tab('teams'); for (const t of [T[0], T[2]]) p.$('[data-dr="tm-open"][data-id="' + t + '"]').click(); assert.ok(p.$('.dr-two [data-dr="trade-new"][data-team="' + T[0] + '"]').disabled && !p.$('.dr-two [data-dr="trade-new"][data-team="' + T[2] + '"]').disabled);
  // the presenter: no trade on the turn of a team that made its own; on another turn, that team cannot be chosen
  await D('status', { status: 'live' }); const h = await open('admin/index.html', '#/saison/' + sl + '/draft/retro/draft/presenter', jar); await wait(() => h.$('[data-dr="host-trade"]'), 'the presenter'); assert.ok(h.$('[data-dr="host-trade"]').disabled); assert.match(h.txt('[data-dr="host-trade"]'), /limite atteinte/);
  await D('pass'); await D('pass'); h.d.dispatchEvent(new h.w.Event('visibilitychange')); await wait(() => h.$('[data-dr="host-trade"]') && !h.$('[data-dr="host-trade"]').disabled, 'the turn of the third team'); h.$('[data-dr="host-trade"]').click(); assert.deepEqual([...h.d.querySelectorAll('.dr-hto')].map((x) => x.disabled), [true, true]); assert.match(h.txt('.dr-hto'), /limite atteinte/);
  // raised during the night: the open page follows. A trade taken back does not count. Another season starts with the same rule
  await A('/rules', { patch: true, season_id: sl, league: 'retro', max_trades: 2 }); h.d.dispatchEvent(new h.w.Event('visibilitychange')); await wait(() => [...h.d.querySelectorAll('.dr-hto')].every((x) => !x.disabled), 'the new limit'); await A('/rules', { patch: true, season_id: sl, league: 'retro', max_trades: 1 });
  assert.equal((await D('trade-undo', { trade_id: (await st()).trades[0].id })).status, 200); assert.equal((await swap(T[0], T[2])).status, 200); assert.equal((await swap(T[1], T[2])).data.error, 'draft_trade_limit'); await D('options', { max_trades: null }); assert.equal((await swap(T[1], T[2])).status, 200, 'no limit'); await D('options', { max_trades: 1 });
  const sn = (await A('/seasons', { name: 'Été 2031', status: 'upcoming' })).data.id; await A('/teams/copy', { from_season: sl, season_id: sn, league: 'retro' }); assert.equal((await one("SELECT max_trades AS n FROM season_leagues WHERE season_id = ? AND league = 'retro'", sn)).n, 1);
  for (const x of [p, h]) { assert.deepEqual(x.errors, []); x.w.close(); }
}

// ---------- the presenter: the numbers of a player, the team of last season, what one can say (owner, 2026-12-31) ----------
{
  await import('../public/shared/player.js'); const P = globalThis.LDPlayer, was = { league: 'retro', abb: 'AAA', name: 'Anciens' }, keep = globalThis.fetch;
  const sc = { league: { slug: 'retro' }, players: [{ id: 1, site_id: 'X1', pos: 's', was, last: { league: 'retro', teams: ['AAA', 'CCC'], gp: 3, g: 4, a: 3, p: 7 } }, { id: 2, name: 'Un Ami', team_id: 9, was }, { id: 3, name: 'Une Amie', team_id: 9, was }, { id: 4, name: 'Autre', team_id: 9, was: { ...was, league: '4v4-b' } }, { id: 5, site_id: 'X2', pos: 'g', was: null, last: { league: 'retro', gp: 2, w: 1, l: 1, ga: 5 } }] };
  const B = { id: 9, abb: 'BBB', name: 'Bleus' }, keys = (p, tm) => P.talk(sc, p, tm).map((x) => x.k), log = (d, po, me, opp, a, b, pos, ...n) => ['retro', d, po, me, opp, a, b, pos, ...n];
  assert.deepEqual(P.talk(sc, sc.players[0], B), [{ k: 'mates', names: ['Un Ami', 'Une Amie'], more: 0, team: 'Anciens' }], 'without the stats file: what the rosters say'); assert.deepEqual(keys(sc.players[0], { id: 8, abb: 'ZZZ', name: 'ANCIENS' }), ['back'], 'the same team with a new code');
  globalThis.fetch = async () => ({ ok: false }); await new Promise((z) => P.load(z)); assert.ok(!P.ready() && /ne se chargent pas/.test(P.card(sc.players[0], 'retro', 'fr')));
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ season: 'Avant', site: 'https://x.test/', leagues: { retro: { name: 'Retro', url: 'r/', teams: { AAA: 'Anciens', BBB: 'Bleus', CCC: 'Chats' } } }, who: {
    X1: { st: [['retro', ['AAA', 'CCC'], { gp: 3, g: 4, a: 3, p: 7, pim: 0 }, null]], log: [log('2026-12-01', 1, 'AAA', 'BBB', 3, 2, 's', 1, 0, 0), log('2026-11-01', 0, 'AAA', 'BBB', 5, 2, 's', 2, 2, 0), log('2026-10-08', 0, 'AAA', 'CCC', 1, 2, 's', 1, 0, 0), log('2026-10-01', 0, 'CCC', 'BBB', 4, 2, 's', 1, 1, 0)] },
    X2: { st: [['retro', ['BBB'], null, { gp: 2, w: 1, l: 1, t: 0, ga: 5, so: 0 }]], log: [log('2026-11-02', 0, 'BBB', 'CCC', 6, 1, 'g', 1), log('2026-10-02', 0, 'BBB', 'AAA', 1, 4, 'g', 4)] }, X3: { st: [], log: [log('2026-10-01', 0, 'AAA', 'BBB', 9, 2, 's', 6, 0, 0)] } } }) });
  await new Promise((z) => P.load(z)); globalThis.fetch = keep; const all = P.talk(sc, sc.players[0], B);
  assert.deepEqual(all.slice(1), [{ k: 'best', g: 2, a: 2, us: 5, them: 2, opp: 'Bleus', day: '2026-11-01', po: false }, { k: 'po', gp: 1, g: 1, a: 0 }, { k: 'rank', n: 2, tie: false, team: 'Anciens' }], 'the points made for another team do not count in the rank on theirs');
  assert.ok(!JSON.stringify(all).includes('Chats'), 'never the team where they replaced somebody'); sc.players[0].last.gp = 4; assert.ok(!keys(sc.players[0], B).includes('rank'), 'a sheet is missing: no rank'); assert.deepEqual(P.talk(sc, sc.players[4], B).map((x) => [x.k, x.us, x.them]), [['bestG', 6, 1]]);

  // the page: before "Présenter" and after it, from our own rosters
  const sv = (await A('/seasons', { name: 'Hiver 2035', status: 'upcoming' })).data.id; await A('/teams/copy', { from_season: old, season_id: sv, league: 'retro' });
  const from = await one("SELECT id, name FROM seasons WHERE seq IS NOT NULL AND status <> 'upcoming' AND id <> ? AND seq < (SELECT seq FROM seasons WHERE id = ?) ORDER BY seq DESC LIMIT 1", sv, sv), tl = await one("SELECT id, name, abb FROM teams WHERE season_id = ? AND league = 'retro' ORDER BY id LIMIT 1", from.id);
  await A('/import/players', { season_id: sv, league: 'retro', source: 'test', rows: ['Gil', 'Hal', 'Ivy', 'Jan'].map((n) => ({ name: n + ' Présenté', sex: 'm', pos: 's', salary: 3 })) });
  const v = (await A('/drafts', { season_id: sv, league: 'retro' })).data, dv = v.state.draft.id, D = (a, b = {}) => A('/drafts/' + dv + '/' + a, b), who = v.state.players.filter((p) => /Présenté/.test(p.name)), T = v.state.teams; assert.equal(who[0].was, null, 'on no team before');
  for (const p of who.slice(0, 2)) await env.DB.prepare("INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at) VALUES (?, 'retro', ?, ?, 's', 1)").bind(from.id, tl.id, p.id).run();
  await D('order', { picks: [1, 2].flatMap((q) => T.map((t) => ({ round: q, team_id: t.id }))) }); await D('place', { person_id: who[1].id, team_id: T[0].id }); await D('status', { status: 'live' });
  const now = (await A('/drafts?season=' + sv + '&league=retro')).data.state.players.find((p) => p.id === who[0].id); assert.deepEqual([now.was.abb, now.was.name, now.was.season, now.was.lg], [tl.abb, tl.name, from.name, null]);
  for (const k of [v.keys.screen, v.keys.captain]) assert.ok(!('was' in (await call('/api/public/draft?k=' + k, undefined, '')).data.players[0]), 'for the presenter only');
  const h = await open('admin/index.html', '#/saison/' + sv + '/draft/retro/draft/presenter', jar); await wait(() => h.$('[data-dr="host-choose"]'), 'the presenter'); h.$('[data-dr="host-choose"]').click(); h.$('.dr-hlist [data-id="' + who[0].id + '"]').click();
  const says = () => { assert.equal(h.txt('.dr-hmid h2'), who[0].name); assert.match(h.txt('.dr-hnum'), /3MSalaire/); assert.ok(h.txt('.dr-hwas').includes(from.name) && h.txt('.dr-hwas').includes(tl.name)); assert.ok(h.txt('.dr-hsay').includes(who[1].name)); assert.ok(h.txt('.dr-hside').includes(T[0].name)); };
  says(); await new Promise((y) => setTimeout(y, 720)); h.$('[data-dr="present"]').click(); await wait(() => h.$('.dr-hon'), 'on the screen'); says();
  // the whole card, over the page: Back closes it, the page stays
  const st = JSON.parse(await readFile(path.join(root, 'dist-tools/data/player-stats.json'), 'utf8')), w = Object.entries(st.who).find(([, x]) => x.log.length > 3 && x.st[0][2])[0]; await env.DB.prepare('UPDATE people SET site_id = NULL WHERE site_id = ?').bind(w).run(); await env.DB.prepare('UPDATE people SET site_id = ? WHERE id = ?').bind(w, who[0].id).run(); await D('options', { show_salary: false });
  h.d.dispatchEvent(new h.w.Event('visibilitychange')); await wait(() => h.$('[data-dr="host-card"]'), 'the stats are there'); assert.match(h.txt('.dr-hnum'), /PJ.*PTS/); await wait(() => h.txt('.dr-hsay').match(/Meilleur match|Séries|rang/), 'what the stats say'); h.$('[data-dr="host-card"]').click(); await wait(() => h.$('.dr-hcard .dc-log'), 'every game');
  h.d.dispatchEvent(new h.w.Event('visibilitychange')); await new Promise((z) => setTimeout(z, 120)); assert.ok(h.$('.dr-hcard .dc-log')); h.w.history.back(); await wait(() => !h.$('.dr-hcard'), 'closed by Back'); assert.ok(h.$('.dr-hon')); assert.deepEqual(h.errors, []); h.w.close();
}

// ---------- a turn that is skipped (owner, 2027-01-01: "a fallback in case something unexpected happens"): a team with no money left never stops the draft ----------
{
  const sk = (await A('/seasons', { name: 'Hiver 2037', status: 'upcoming' })).data.id; await A('/teams/copy', { from_season: old, season_id: sk, league: 'retro' });
  await A('/import/players', { season_id: sk, league: 'retro', source: 'test', rows: ['Kim', 'Lou', 'Max', 'Noa', 'Oli', 'Pia', 'Rae', 'Sam', 'Ted'].map((n) => ({ name: n + ' Passé', sex: 'm', pos: 's', salary: 5 })) });
  const g = (await A('/drafts', { season_id: sk, league: 'retro' })).data, dk = g.state.draft.id, T = g.state.teams, D = (a, b = {}) => A('/drafts/' + dk + '/' + a, b), st = async () => (await A('/drafts?season=' + sk + '&league=retro')).data.state, who = g.state.players.filter((p) => / Passé$/.test(p.name)).map((p) => p.id);
  await D('order', { picks: [1, 2].flatMap((q) => T.map((t) => ({ round: q, team_id: t.id }))) }); await A('/rules', { season_id: sk, league: 'retro', salary_cap: 6 }); await D('place', { person_id: who[0], team_id: T[0].id }); await D('options', { captain_picks: true }); await D('status', { status: 'live' });
  const send = async (id) => { const x = await st(); return call('/api/public/draft/submit', { k: g.keys.captain, team_id: x.picks.find((k) => k.id === x.draft.current).team_id, pick_id: x.draft.current, person_id: id }, ''); };
  for (const id of who.slice(1)) assert.ok((await send(id)).status >= 400, 'over the cap: the captain can send nobody');
  const h = await open('admin/index.html', '#/saison/' + sk + '/draft/retro/draft/presenter', jar), beat = () => h.d.dispatchEvent(new h.w.Event('visibilitychange')), calm = () => new Promise((z) => setTimeout(z, 720)), said = []; let yes = false; h.w.confirm = (m) => { said.push(m); return yes; };
  const turn = (i) => h.txt('.dr-ht h1') === T[i].name, tap = async (q) => { await calm(); h.$(q).click(); };
  await wait(() => h.$('.dr-hsmall [data-dr="pass"]') && turn(0), 'the presenter can skip'); const first = (await st()).draft.current; await tap('[data-dr="pass"]'); assert.match(said[0], /repris plus tard/); assert.equal((await st()).draft.current, first, 'asked first: "no" changes nothing');
  yes = true; await tap('[data-dr="pass"]'); await wait(() => turn(1), 'the next team'); assert.ok(h.txt('.dr-hskip').includes(T[0].name), 'the skipped turn stays in sight');
  // the next captain works as usual; the skipped turn waits. A pick on the page: no "Reprendre" beside it (it would throw that pick away)
  assert.equal((await send(who[1])).status, 200); beat(); await wait(() => h.$('[data-dr="present"]'), 'a pick came in'); assert.ok(!h.$('[data-dr="retake"]') && h.$('[data-dr="pass"]')); await tap('[data-dr="present"]'); await wait(() => h.$('.dr-hon'), 'on the screen'); assert.ok(!h.$('[data-dr="pass"]'), 'nothing to skip: the pick is made'); await tap('[data-dr="next"]');
  await wait(() => turn(2) && h.$('[data-dr="retake"]'), 'the third team'); await tap('[data-dr="retake"]'); await wait(() => turn(0), 'the skipped team again'); assert.ok(!h.$('.dr-hskip')); assert.equal((await st()).draft.current, first);
  // the presenter goes over the cap, with the warning, then the draft is back where it was
  assert.equal((await D('pick', { pick_id: first, person_id: who[2] })).status, 200); await D('next'); beat(); await wait(() => turn(2), 'back to the team that waited');
  // at the end: the turn is still offered, and "Terminer" says it
  for (let i = 3, x = await st(); x.draft.current; x = await st()) { if (x.picks.filter((k) => !k.person_id && !k.passed).length === 1) await D('pass'); else { assert.equal((await D('pick', { person_id: who[i++] })).status, 200); await D('next'); } }
  const left = (await st()).picks.filter((k) => k.passed); assert.equal(left.length, 1); beat(); await wait(() => h.$('[data-dr="finish"]') && h.$('.dr-hskip'), 'the end, with one turn skipped');
  yes = false; await tap('[data-dr="finish"]'); assert.match(said.at(-1), /1 tour\(s\) passé\(s\)/); assert.ok(said.at(-1).includes(T.find((t) => t.id === left[0].team_id).name)); assert.equal((await st()).draft.status, 'live');
  await tap('[data-dr="retake"]'); await wait(() => h.$('.dr-ht h1') && h.$('[data-dr="host-choose"]'), 'the last turn is open again'); assert.equal((await st()).draft.current, left[0].id); assert.deepEqual(h.errors, []); h.w.close();
}

console.log('Draft test passed: file reader, import, draft engine, trades, public pages, admin pages.');
process.exit(0);
