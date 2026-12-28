// GET /api/public/sim?k=<the captains' key>[&check=1]: what the simulation (public/mock/) needs, and nothing of the real draft
// (tools/sim/CLAUDE.md; owner, 2026-12-28: "no overlap"). { state, past, leagues }: the players and the teams as they are before the draft,
// and the three seasons before last season of these players (the careers, careers.js), by our own ids (no NBHPA number).
// past: [{ season, who: { person: [[league key, player line, goalie line, 1 = playoffs]] }, all: { "<key>" or "<key> po": [points, games, goals against, games of the goalies] } }], the newest first.
// leagues: { key: [name, how many a side or null] }. { closed: true } when the real draft has started. check: only that.
// Reads, never writes. Nothing else calls it.
import { json, fail } from './http.js';
import { stateOf } from './drafts.js';
import { LINES, leagueOfList } from './careers.js';
import { seqOfKey } from './seasons.js';

const BACK = 3;   // seasons before last season (owner, 2026-12-27: "go 3 seasons back where available")
/** list: [[person, NBHPA number]]; before: the order of last season (202603). */
export async function pastOf(DB, list, before) {
  const { results: lists } = await DB.prepare('SELECT y.*, n.league FROM stat_lists y LEFT JOIN league_nbhpa n ON n.nb_category = y.nb_category WHERE y.seq < ? AND y.seq IN (SELECT DISTINCT seq FROM stat_lists WHERE seq < ? ORDER BY seq DESC LIMIT ?) ORDER BY y.seq DESC').bind(before, before, BACK).all();
  const past = [], leagues = {}, at = (seq) => past.find((y) => y.seq === seq), key = (r) => leagueOfList(r).key + (r.playoffs ? ' po' : '');
  for (const r of lists) { if (!at(r.seq)) past.push({ seq: r.seq, season: r.season_name, who: {}, all: {} }); const l = leagueOfList(r); leagues[l.key] = [l.name, l.format]; at(r.seq).all[key(r)] = [r.sk_p, r.sk_gp, r.gk_ga, r.gk_gp]; }
  if (past.length) {
    const { results } = await DB.prepare(LINES + ' WHERE y.seq < ? AND y.seq >= ? AND x.nid IN (SELECT value FROM json_each(?))').bind(before, past[past.length - 1].seq, JSON.stringify(list.map((x) => x[1]).filter(Boolean))).all(), ids = {};
    for (const [id, nid] of list) if (nid) (ids[nid] ??= []).push(id);
    for (const r of results) for (const id of ids[r.nid] || []) {
      const rows = (at(r.seq).who[id] ??= []), k = leagueOfList(r).key, po = r.playoffs ? 1 : 0; let row = rows.find((x) => x[0] === k && x[3] === po); if (!row) rows.push(row = [k, null, null, po]);
      row[r.pos === 'g' ? 2 : 1] = r.pos === 'g' ? { gp: r.gp, w: r.w, l: r.l, t: r.t, ga: r.ga, so: r.so } : { gp: r.gp, g: r.g, a: r.a, p: r.p, pim: r.pim };
    }
  }
  return { past: past.map(({ season, who, all }) => ({ season, who, all })), leagues };
}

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

const keyOf = (name) => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
export async function simData(env, url, seasonData) {
  const k = String(url.searchParams.get('k') || ''), d = /^[A-Za-z0-9_-]{24}$/.test(k) && await env.DB.prepare('SELECT * FROM drafts WHERE captain_key = ?').bind(k).first();
  if (!d) return fail(404, 'draft');
  if (d.status !== 'setup') return json({ closed: true });
  if (url.searchParams.get('check')) return json({ closed: false });
  const file = async (f) => { const r = await env.ASSETS.fetch(new Request(new URL('/data/' + f, url.origin))); return r.ok ? r.json() : null; };
  const data = await seasonData(); if (!data) return fail(500, 'server');
  const [s, site, who] = await Promise.all([stateOf(env, url, data, d, { salary: true, who: 'screen' }), file('people.json'),
    env.DB.prepare('SELECT p.id, p.nid, p.site_id FROM league_players u JOIN people p ON p.id = u.person_id WHERE u.season_id = ? AND u.league = ?').bind(d.season_id, d.league).all()]);
  const nidOf = new Map(((site && site.people) || []).map((p) => [p.id, p.nid])), list = who.results.map((p) => [p.id, String(p.nid || nidOf.get(p.site_id) || '')]);
  return json({
    state: { view: 'captain', now: s.now, season: s.season, stats_season: s.stats_season, league: s.league, cap: s.cap, rules: s.rules, salary: true, art: {}, up: ways(s.picks), teams: s.teams, players: s.players, picks: [], trades: [],
      draft: { id: s.draft.id, status: 'setup', rev: s.draft.rev, reveal: null, announce: null, current: null } },
    ...await pastOf(env.DB, list, seqOfKey(keyOf(data.seasonName)) || 999999)
  });
}
