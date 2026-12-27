// One past season of our leagues, read once (owner, 2026-12-27): the stats rank of the draft simulation needs more games than one season.
// Three seasons back, the two draft leagues only ("go 3 seasons back where available. Since it's only for drafts now, only those 2 is fine").
//
//   node scraper/past.mjs 3834 "Hiver 2026" retro draft     -> data/past/3834.json, and new people in registry/people.json
//
// 2 requests per league (skaters, goalies), one at a time, with a pause. No schedule and no box score. It is never read again: the file
// stays, so nothing depends on NBHPA. Run it on a residential connection only (rule 1). A league with no list that season is left out.
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadLeagues, DATA_DIR } from './lib.mjs';
import { loadRegistry, syncRegistry, serializeRegistry, REGISTRY_FILE } from './registry.mjs';

/** lists: { slug: { players, goalies } }, as the parsers give them. Returns { file, reg, added }. The registry gets the people it does not
 *  have; the name and the sex of the others stay as they are (this season is older), only their NBHPA player_id aliases are added. */
export function pastSeason(lists, reg0, { seasonId, season, fetchedAt }) {
  const rows = Object.values(lists).flatMap((x) => [...x.players, ...x.goalies]), known = new Map(reg0.people.map((p) => [p.nid, p]));
  const res = syncRegistry(reg0, rows.map((p) => ({ nid: p.nid, pid: p.id, name: known.get(p.nid)?.name || p.name, sex: known.get(p.nid)?.sex || p.sex })), { since: season });
  if (res.problems.length) throw new Error('nothing saved:\n  ' + res.problems.join('\n  '));
  const pick = (list, keys) => list.filter((p) => p.gp > 0).map((p) => [p.nid, ...keys.map((k) => p[k] || 0)]);
  const leagues = Object.fromEntries(Object.entries(lists).filter(([, x]) => x.players.length).map(([slug, x]) => [slug, { players: pick(x.players, ['gp', 'g', 'a', 'p', 'pim']), goalies: pick(x.goalies, ['gp', 'w', 'l', 't', 'ga', 'so']) }]));
  if (!Object.keys(leagues).length) throw new Error('nothing saved: no player in season ' + seasonId);
  return { file: { meta: { seasonId, season, fetchedAt, source: 'admin.nbhpa.com' }, leagues }, reg: res.reg, added: res.added };
}
export async function savePast(r) {
  await mkdir(path.join(DATA_DIR, 'past'), { recursive: true });
  await writeFile(path.join(DATA_DIR, 'past', r.file.meta.seasonId + '.json'), JSON.stringify(r.file));
  await writeFile(REGISTRY_FILE, serializeRegistry(r.reg));
  console.log(`${r.file.meta.season}: ${Object.entries(r.file.leagues).map(([s, x]) => `${s} ${x.players.length} players, ${x.goalies.length} goalies`).join('; ')}. Registry: ${r.reg.people.length} people, ${r.added} new.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, season, ...only] = [Number(process.argv[2]), ...process.argv.slice(3)]; if (!id || !season || !only.length) { console.error('node scraper/past.mjs <NBHPA season no.> "<name>" <league> [<league>...]'); process.exit(1); }
  const cfg = await loadLeagues(), P = globalThis.LDParsers, lists = {};
  for (const lg of cfg.leagues.filter((x) => only.includes(x.slug))) for (const [k, page] of [['players', 'site_stats_players'], ['goalies', 'site_stats_goalies']]) {
    const res = await fetch(`https://admin.nbhpa.com/sites/${page}.php?lang=fr`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ season_id: id, category_id: lg.categoryId, league_id: cfg.leagueId }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let list = []; try { list = k === 'players' ? P.parsePlayers(await res.text()) : P.parseGoalies(await res.text()); } catch { /* this league did not play that season */ }
    (lists[lg.slug] ??= {})[k] = list; await new Promise((r) => setTimeout(r, 2000));
  }
  await savePast(pastSeason(lists, await loadRegistry(), { seasonId: id, season, fetchedAt: new Date().toISOString() }));
}
