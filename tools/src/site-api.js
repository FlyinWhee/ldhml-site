// What the public stats site reads from the tools, live (owner, 2026-12-29: "go for live data"; docs/tools.md "What the public site reads").
// Read only, no sign-in, for everybody: so ONLY what is listed here leaves the database. Never a salary, a birth date, a sex, an email, a
// payment, an NBHPA person number, or a number of our database. The order of the players is the alphabet: any other order could say a salary.
//   GET /api/public/site?season=<NBHPA season no.>            the teams and lineups of that season:
//       { season: { no, name }, leagues: { slug: [{ id: NBHPA team no., name, logo: 'img/<id>' | null, players: [{ id: 'L0001' | null, name, pos, c? }] }] } }
//   GET /api/public/career?id=L0001&season=<NBHPA season no.>  the seasons of a player before that one: { id, rows: [{ season, league, name, pos, po, gp, … }] }
// The page asks for the season it was built for, so a change of season in the tools never mixes two seasons on the site.
// A season in preparation is refused (a draft stays private until its season is "en cours"); a closed one stays readable.
import { json, fail } from './http.js';
import { careersOf } from './careers.js';

const NO = /^\d{1,9}$/, UID = /^L\d{4,8}$/, OPEN = { 'Access-Control-Allow-Origin': '*' };
const seasonNo = (url) => { const v = url.searchParams.get('season') || ''; return NO.test(v) ? Number(v) : 0; };

/** The people of the stats site, from our snapshot: { byNid, byId }. Read once: it only changes with a deploy. An id given after it is on the person
 *  in our database (publish.js, linkPeople), so nothing waits for a deploy. */
const known = new WeakMap();
async function sitePeople(env, url) {
  if (!known.has(env.ASSETS)) {
    const r = await env.ASSETS.fetch(new Request(new URL('/data/people.json', url.origin))); if (!r.ok) return null;
    const list = (await r.json()).people;
    known.set(env.ASSETS, { byNid: new Map(list.filter((p) => p.nid).map((p) => [String(p.nid), p.id])), byId: new Map(list.map((p) => [p.id, String(p.nid || '')])) });
  }
  return known.get(env.ASSETS);
}

/** One answer kept at the edge for a short time, so a crowd of visitors is one question to the database. key: only what we understood of the address. */
async function kept(url, key, seconds, make) {
  const store = globalThis.caches && globalThis.caches.default, at = new Request(new URL(key, url.origin)), hit = store && await store.match(at);
  // Always our own headers: Cloudflare gives a kept answer back with the zone's browser time (4 hours, seen 2026-12-29), and a browser would show an old lineup that long.
  const headers = { ...OPEN, 'Cache-Control': 'public, max-age=' + seconds };
  if (hit) return json(await hit.json(), 200, headers);
  const data = await make(); if (!data) return fail(404, 'not_found', {});
  const res = json(data, 200, headers);
  if (store) await store.put(at, res.clone());
  return res;
}

async function lineups(env, url, no) {
  const DB = env.DB, s = await DB.prepare("SELECT id, name FROM seasons WHERE nbhpa_season_id = ? AND status IN ('active', 'archived') ORDER BY status = 'active' DESC, id DESC LIMIT 1").bind(no).first();
  const who = s && await sitePeople(env, url); if (!who) return null;
  const [{ results: teams }, { results: players }] = await DB.batch([
    DB.prepare(`SELECT t.id, t.league, t.nbhpa_team_id AS nb, t.name, t.logo FROM teams t LEFT JOIN season_leagues l ON l.season_id = t.season_id AND l.league = t.league
      WHERE t.season_id = ? AND t.nbhpa_team_id IS NOT NULL AND COALESCE(l.enabled, 1) = 1 ORDER BY t.league, t.name COLLATE NOCASE`).bind(s.id),
    DB.prepare(`SELECT r.team_id, r.pos, p.name, p.site_id, p.nid, lp.hold = 'captain' AS c FROM rosters r JOIN people p ON p.id = r.person_id
      LEFT JOIN league_players lp ON lp.season_id = r.season_id AND lp.league = r.league AND lp.person_id = r.person_id
      WHERE r.season_id = ? AND r.removed_at IS NULL ORDER BY p.name COLLATE NOCASE, r.id`).bind(s.id)]);
  const leagues = {}, by = new Map();
  for (const t of teams) { const o = { id: String(t.nb), name: t.name, logo: /^img\//.test(t.logo || '') ? t.logo : null, players: [] }; by.set(t.id, o); (leagues[t.league] ??= []).push(o); }
  for (const p of players) { const t = by.get(p.team_id); if (t) t.players.push({ id: (who.byId.has(p.site_id) || (p.nid && UID.test(p.site_id || '')) ? p.site_id : who.byNid.get(String(p.nid || ''))) || null, name: p.name, pos: p.pos, ...(p.c ? { c: 1 } : {}) }); }
  return { season: { no, name: s.name }, leagues };
}

const LINE = { s: ['gp', 'g', 'a', 'p', 'pim'], g: ['gp', 'w', 'l', 't', 'ga', 'so'] };
async function career(env, url, id, no) {
  const who = await sitePeople(env, url); if (!who) return null;
  const nid = who.byId.get(id) || await env.DB.prepare('SELECT nid FROM people WHERE site_id = ?').bind(id).first('nid'); if (!nid && !who.byId.has(id)) return null;
  // the order of the season on the page: its own numbers are there already, live
  const seq = await env.DB.prepare('SELECT seq FROM seasons WHERE nbhpa_season_id = ?1 AND seq IS NOT NULL UNION SELECT seq FROM stat_lists WHERE nb_season = ?1 LIMIT 1').bind(no).first('seq'); if (!seq) return null;
  const rows = (nid && (await careersOf(env.DB, [nid], 0, seq))[nid]) || [];
  return { id, rows: rows.map((r) => ({ season: r.season, league: r.league, name: r.name, pos: r.pos, po: r.po, ...Object.fromEntries(LINE[r.pos].map((k) => [k, r[k]])) })) };
}

export async function siteApi(req, env, url) {
  if (req.method !== 'GET') return null;
  const p = url.pathname.slice('/api/public'.length), no = seasonNo(url), id = url.searchParams.get('id') || '';
  if (p === '/site') return no ? kept(url, '/api/public/site?season=' + no, 60, () => lineups(env, url, no)) : fail(400, 'season');
  if (p === '/career') return no && UID.test(id) ? kept(url, `/api/public/career?id=${id}&season=${no}`, 300, () => career(env, url, id, no)) : fail(400, 'career');
  return null;
}
