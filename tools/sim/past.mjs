// One past season of our leagues, read once (owner, 2026-12-27): the stats rank of the draft simulation needs more games than one season.
// Three seasons back, the two draft leagues only ("go 3 seasons back where available. Since it's only for drafts now, only those 2 is fine").
//
//   node tools/sim/past.mjs 3834 "Hiver 2026" retro draft     -> tools/sim/3834.json, and nothing else (CLAUDE.md here)
//
// 2 requests per league (skaters, goalies), one at a time, with a pause. No schedule and no box score. It is never read again: the file
// stays, so nothing depends on NBHPA. Run it on a residential connection only (rule 1). A league with no list that season is left out.
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadLeagues } from '../../scraper/lib.mjs';

/** lists: { slug: { players, goalies } }, as the parsers give them. Returns the file: NBHPA person numbers and lines, no name. */
export function pastSeason(lists, { seasonId, season, fetchedAt }) {
  const pick = (list, keys) => list.filter((p) => p.gp > 0).map((p) => [p.nid, ...keys.map((k) => p[k] || 0)]);
  const leagues = Object.fromEntries(Object.entries(lists).filter(([, x]) => x.players.length).map(([slug, x]) => [slug, { players: pick(x.players, ['gp', 'g', 'a', 'p', 'pim']), goalies: pick(x.goalies, ['gp', 'w', 'l', 't', 'ga', 'so']) }]));
  if (!Object.keys(leagues).length) throw new Error('nothing saved: no player in season ' + seasonId);
  return { meta: { seasonId, season, fetchedAt, source: 'admin.nbhpa.com' }, leagues };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, season, ...only] = [Number(process.argv[2]), ...process.argv.slice(3)]; if (!id || !season || !only.length) { console.error('node tools/sim/past.mjs <NBHPA season no.> "<name>" <league> [<league>...]'); process.exit(1); }
  const cfg = await loadLeagues(), P = globalThis.LDParsers, lists = {};
  for (const lg of cfg.leagues.filter((x) => only.includes(x.slug))) for (const [k, page] of [['players', 'site_stats_players'], ['goalies', 'site_stats_goalies']]) {
    const res = await fetch(`https://admin.nbhpa.com/sites/${page}.php?lang=fr`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ season_id: id, category_id: lg.categoryId, league_id: cfg.leagueId }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let list = []; try { list = k === 'players' ? P.parsePlayers(await res.text()) : P.parseGoalies(await res.text()); } catch { /* this league did not play that season */ }
    (lists[lg.slug] ??= {})[k] = list; await new Promise((r) => setTimeout(r, 2000));
  }
  const file = pastSeason(lists, { seasonId: id, season, fetchedAt: new Date().toISOString() });
  await writeFile(path.join(path.dirname(fileURLToPath(import.meta.url)), id + '.json'), JSON.stringify(file));
  console.log(`${season}: ${Object.entries(file.leagues).map(([k, x]) => `${k} ${x.players.length} players, ${x.goalies.length} goalies`).join('; ')}`);
}
