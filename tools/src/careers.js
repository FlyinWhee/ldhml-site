// The careers (owner, 2026-12-28: "keep a snapshot of completed season as career data on the player"): one summary line per player, league
// and finished season, the playoffs too, never a game (that is NBHPA's job). Tables stat_lists, stat_lines, league_nbhpa (migration 0023).
// Every line of our leagues is kept by NBHPA number, with no name: a new player of ours has their career as soon as we have their number.
// The admin's browser reads NBHPA when a season ends (public/admin/career-run.js); the Worker never does.
//   GET  /api/admin/careers      { numbers: { league: NBHPA no. }, kept: { NBHPA season no.: { leagues: [NBHPA league no.], at } } }
//   POST /api/admin/careers      { season_id, lists: [{ nb_season, nb_category, players, goalies }] }   rows: LDRefresh.readLines
//   POST /api/admin/league-nb    { league, nb_category | '' }
import { json, fail, readJson, now } from './http.js';

const SK = ['gp', 'g', 'a', 'p', 'pim'], GK = ['gp', 'w', 'l', 't', 'ga', 'so'], KEYS = ['gp', 'g', 'a', 'p', 'pim', 'w', 'l', 't', 'ga', 'so'];
/** null when the rows are not two lists of [NBHPA number, whole numbers…]. */
function checked(x) {
  const ok = (list, n) => Array.isArray(list) && list.length <= 1000 && list.every((r) => Array.isArray(r) && r.length === n + 1 && /^\d{1,12}$/.test(r[0]) && r.slice(1).every((v) => Number.isInteger(v) && v >= 0 && v < 1e6) && r[1] > 0);
  if (!x || !ok(x.players, SK.length) || !ok(x.goalies, GK.length)) return null;
  const sum = (l, i) => l.reduce((a, r) => a + r[i], 0), known = (l, pos, keys) => l.filter((r) => Number(r[0])).map((r) => [r[0], pos, ...KEYS.map((k) => (keys.includes(k) ? r[keys.indexOf(k) + 1] : null))]);
  return { sums: [sum(x.players, 1), sum(x.players, 4), sum(x.goalies, 1), sum(x.goalies, 5)], lines: [...known(x.players, 's', SK), ...known(x.goalies, 'g', GK)] };
}
const LIST = 'INSERT OR REPLACE INTO stat_lists (nb_season, nb_category, playoffs, season_name, seq, name, sk_gp, sk_p, gk_gp, gk_ga, read_at) VALUES ';
const FIELDS = `INSERT INTO stat_lines (nb_season, nb_category, nid, pos, ${KEYS.join(', ')}) `;
const head = (x, c, at) => [x.nb_season, x.nb_category, x.playoffs ? 1 : 0, x.season_name, x.seq, x.name, ...c.sums, at];

/** The SQL text of one list (scripts/careers.mjs): it replaces what was there. */
export function careerSql(x, at) {
  const c = checked(x), v = (y) => (y === null ? 'NULL' : typeof y === 'number' ? String(y) : `'${String(y).replace(/'/g, "''")}'`), row = (r) => `(${r.map(v).join(', ')})`;
  if (!c) throw new Error('not valid: ' + x.nb_season + '/' + x.nb_category);
  return [`DELETE FROM stat_lines WHERE nb_season = ${Number(x.nb_season)} AND nb_category = ${Number(x.nb_category)};`, LIST + row(head(x, c, at)) + ';', FIELDS + 'VALUES ' + c.lines.map((l) => row([x.nb_season, x.nb_category, ...l])).join(', ') + ';'];
}

const cleanName = (s) => String(s).replace(/^LDHML\s*/i, '').replace(/\s*-([A-Z]+)-\s*$/, ' $1').trim();
/** How many a side: 3, 4 or null (the name says it, or our league). */
export const formatOf = (name) => { const m = /\b([34])\s*vs?\s*[34]/i.exec(name); return m ? Number(m[1]) : null; };
/** A list as we show it: { league: our league or null, key, name, format }. */
export const leagueOfList = (r) => ({ league: r.league || null, key: r.league || 'n' + r.nb_category, name: cleanName(r.name), format: formatOf(r.name) });
export const LINES = `SELECT x.nid, x.pos, ${KEYS.map((k) => 'x.' + k).join(', ')}, y.nb_season, y.nb_category, y.playoffs, y.season_name, y.seq, y.name, y.sk_gp, y.sk_p, y.gk_gp, y.gk_ga, n.league
  FROM stat_lines x JOIN stat_lists y ON y.nb_season = x.nb_season AND y.nb_category = x.nb_category LEFT JOIN league_nbhpa n ON n.nb_category = y.nb_category`;

/** The NBHPA number of a person of ours: their own, else the one of the stats site for their id. '' = none. */
export async function nidOf(env, url, p) {
  if (p.nid || !p.site_id) return String(p.nid || '');
  const r = await env.ASSETS.fetch(new Request(new URL('/data/people.json', url.origin))), one = r.ok && (await r.json()).people.find((x) => x.id === p.site_id);
  return String((one && one.nid) || '');
}
/** The career of one NBHPA number: one row per season, league and position, the newest first, the season and its playoffs together (a playoff
 * game counts the same). po = the playoff games in it. exp = what an average player of these same games would have (points, or goals against for
 * a goalie): the season and the playoffs each have their own average, so a player who goes far does not lose for it. */
export async function careerOf(DB, nid) {
  if (!nid) return [];
  const { results } = await DB.prepare(LINES + ' WHERE x.nid = ? ORDER BY y.seq DESC, y.nb_category, x.pos DESC, y.playoffs').bind(String(nid)).all(), by = new Map();
  for (const r of results) {
    const lg = leagueOfList(r), id = [r.seq, r.nb_category, r.pos].join(), g = r.pos === 'g', n = g ? r.gk_gp : r.sk_gp;
    if (!by.has(id)) by.set(id, { season: r.season_name, seq: r.seq, league: lg.league, name: lg.name, pos: r.pos, po: 0, exp: 0, ...Object.fromEntries((g ? GK : SK).map((k) => [k, 0])) });
    const o = by.get(id); for (const k of g ? GK : SK) o[k] += r[k] || 0;
    if (r.playoffs) o.po += r.gp; o.exp += n ? r.gp * (g ? r.gk_ga : r.sk_p) / n : 0;
  }
  return [...by.values()].map((o) => ({ ...o, exp: Math.round(o.exp * 100) / 100 }));
}

export async function careersApi({ req, env, path, m, audit, seasonData }) {
  const DB = env.DB;
  if (path === '/careers' && m === 'GET') {
    const [{ results: nb }, { results: lists }] = await DB.batch([DB.prepare('SELECT league, nb_category FROM league_nbhpa'), DB.prepare('SELECT nb_season, nb_category, read_at FROM stat_lists ORDER BY nb_season, nb_category')]), kept = {};
    for (const l of lists) { const o = (kept[l.nb_season] ??= { leagues: [], at: 0 }); o.leagues.push(l.nb_category); o.at = Math.max(o.at, l.read_at); }
    return json({ numbers: Object.fromEntries(nb.map((x) => [x.league, x.nb_category])), kept });
  }
  if (path === '/league-nb' && m === 'POST') {
    const b = await readJson(req) || {}, data = await seasonData(), lg = data && data.leagues.find((l) => l.slug === b.league), no = b.nb_category === '' || b.nb_category == null ? null : Number(b.nb_category);
    if (!lg) return fail(400, 'league');
    if (no !== null && !(Number.isInteger(no) && no > 0)) return fail(400, 'nb_no');
    if (no && await DB.prepare('SELECT 1 FROM league_nbhpa WHERE nb_category = ? AND league <> ?').bind(no, lg.slug).first()) return fail(409, 'nb_used');
    await (no ? DB.prepare('INSERT INTO league_nbhpa (league, nb_category) VALUES (?, ?) ON CONFLICT (league) DO UPDATE SET nb_category = excluded.nb_category').bind(lg.slug, no) : DB.prepare('DELETE FROM league_nbhpa WHERE league = ?').bind(lg.slug)).run();
    await audit('league.nbhpa', 'league:' + lg.slug, { no });
    return json({ ok: true });
  }
  if (path !== '/careers' || m !== 'POST') return null;
  const b = await readJson(req) || {}, s = await DB.prepare('SELECT id, name, seq, status, nbhpa_season_id AS nb, nbhpa_playoff_season_id AS po FROM seasons WHERE id = ?').bind(Number(b.season_id) || 0).first();
  if (!s || !s.nb || !s.seq || s.status === 'upcoming') return fail(400, 'career_season');
  const data = await seasonData(), { results: nb } = await DB.prepare('SELECT league, nb_category FROM league_nbhpa').all(), { results: old } = await DB.prepare('SELECT nb_season, nb_category, name, sk_gp + gk_gp AS gp FROM stat_lists WHERE nb_season IN (?, ?)').bind(s.nb, s.po || 0).all();
  const todo = [], kept = [], seen = new Set();
  for (const x of Array.isArray(b.lists) ? b.lists.slice(0, 60) : []) {
    const c = checked(x), lg = nb.find((y) => y.nb_category === (x && x.nb_category)), id = x && x.nb_season + '/' + x.nb_category;
    if (!c || !lg || (x.nb_season !== s.nb && x.nb_season !== s.po) || seen.has(id)) return fail(400, 'career_lists');
    seen.add(id);
    const was = old.find((o) => o.nb_season === x.nb_season && o.nb_category === x.nb_category), gp = c.sums[0] + c.sums[2];
    if (!gp || (was && gp < was.gp)) { kept.push(lg.league); continue; }   // a bad answer never replaces good data (rule 4)
    const own = data && data.leagues.find((l) => l.slug === lg.league), row = head({ nb_season: x.nb_season, nb_category: x.nb_category, playoffs: x.nb_season === s.po, season_name: s.name, seq: s.seq, name: (was && was.name) || (own && own.name) || lg.league }, c, now());
    todo.push(DB.prepare('DELETE FROM stat_lines WHERE nb_season = ? AND nb_category = ?').bind(x.nb_season, x.nb_category), DB.prepare(LIST + '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...row),
      DB.prepare(FIELDS + `SELECT ?1, ?2, ${['nid', 'pos', ...KEYS].map((k, i) => `json_extract(value, '$[${i}]')`).join(', ')} FROM json_each(?3)`).bind(x.nb_season, x.nb_category, JSON.stringify(c.lines)));
  }
  if (!todo.length) return fail(409, 'career_empty');
  await DB.batch(todo);
  await audit('career.save', 'season:' + s.id, { lists: todo.length / 3, kept: kept.length });
  return json({ ok: true, lists: todo.length / 3, kept });
}
