// GET /api/public/sim?k=<the captains' key>: the past seasons of the players of this draft, for the simulation only (tools/sim/CLAUDE.md).
// Reads, never writes. Nothing else calls it. Our own person ids: no name, no NBHPA number.
import { json, fail } from './http.js';

export async function simPast(env, url) {
  const k = String(url.searchParams.get('k') || ''), d = /^[A-Za-z0-9_-]{24}$/.test(k) && await env.DB.prepare('SELECT season_id, league FROM drafts WHERE captain_key = ?').bind(k).first();
  if (!d) return fail(404, 'draft');
  const file = async (f) => { const r = await env.ASSETS.fetch(new Request(new URL('/data/' + f, url.origin))); return r.ok ? r.json() : null; };
  const [sim, site, who] = await Promise.all([file('draft-sim.json'), file('people.json'),
    env.DB.prepare('SELECT p.id, p.nid, p.site_id FROM league_players u JOIN people p ON p.id = u.person_id WHERE u.season_id = ? AND u.league = ?').bind(d.season_id, d.league).all()]);
  const nidOf = new Map(((site && site.people) || []).map((p) => [p.id, p.nid])), list = who.results.map((p) => [p.id, String(p.nid || nidOf.get(p.site_id) || '')]);
  return json({ past: ((sim && sim.past) || []).map((y) => ({ season: y.season, all: y.all, who: Object.fromEntries(list.filter(([, n]) => y.who[n]).map(([id, n]) => [id, y.who[n]])) })) });
}
