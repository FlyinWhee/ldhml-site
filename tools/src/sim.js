// GET /api/public/sim?k=<the captains' key>[&check=1]: what the simulation (public/mock/) needs, and nothing of the real draft
// (tools/sim/CLAUDE.md; owner, 2026-12-28: "no overlap"). { state, past }: the players and the teams as they are before the draft, and the
// older seasons of these players by our own ids (no NBHPA number). { closed: true } when the real draft has started. check: only that.
// Reads, never writes. Nothing else calls it.
import { json, fail } from './http.js';
import { stateOf } from './drafts.js';

/* The direction of each round in the saved order: { round: 1 when it goes from the last team to the first, else 0 }. Not the order itself.
 * A round goes back when more of its pairs of teams are in the reverse order of round 1. No order yet: null (a snake). */
export function ways(picks) {
  if (!picks.length) return null;
  const by = {}; for (const k of picks) (by[k.round] = by[k.round] || []).push(k.orig_team || k.team_id);
  const rounds = Object.keys(by).map(Number).sort((a, b) => a - b), one = by[rounds[0]];
  return Object.fromEntries(rounds.map((r) => {
    const at = by[r].map((id) => one.indexOf(id)).filter((x) => x >= 0); let c = 0;
    at.forEach((x, n) => at.slice(n + 1).forEach((y) => { c += Math.sign(x - y); }));
    return [r, c > 0 ? 1 : 0];
  }));
}

export async function simData(env, url, seasonData) {
  const k = String(url.searchParams.get('k') || ''), d = /^[A-Za-z0-9_-]{24}$/.test(k) && await env.DB.prepare('SELECT * FROM drafts WHERE captain_key = ?').bind(k).first();
  if (!d) return fail(404, 'draft');
  if (d.status !== 'setup') return json({ closed: true });
  if (url.searchParams.get('check')) return json({ closed: false });
  const file = async (f) => { const r = await env.ASSETS.fetch(new Request(new URL('/data/' + f, url.origin))); return r.ok ? r.json() : null; };
  const data = await seasonData(); if (!data) return fail(500, 'server');
  const [s, sim, site, who] = await Promise.all([stateOf(env, url, data, d, { salary: true, who: 'screen' }), file('draft-sim.json'), file('people.json'),
    env.DB.prepare('SELECT p.id, p.nid, p.site_id FROM league_players u JOIN people p ON p.id = u.person_id WHERE u.season_id = ? AND u.league = ?').bind(d.season_id, d.league).all()]);
  const nidOf = new Map(((site && site.people) || []).map((p) => [p.id, p.nid])), list = who.results.map((p) => [p.id, String(p.nid || nidOf.get(p.site_id) || '')]);
  return json({
    state: { view: 'captain', now: s.now, season: s.season, stats_season: s.stats_season, league: s.league, cap: s.cap, rules: s.rules, salary: true, art: {}, up: ways(s.picks), teams: s.teams, players: s.players, picks: [], trades: [],
      draft: { id: s.draft.id, status: 'setup', rev: s.draft.rev, reveal: null, announce: null, current: null } },
    past: ((sim && sim.past) || []).map((y) => ({ season: y.season, all: y.all, who: Object.fromEntries(list.filter(([, n]) => y.who[n]).map(([id, n]) => [id, y.who[n]])) }))
  });
}
