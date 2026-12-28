// The data of the draft simulation (read CLAUDE.md here): the newest three past seasons, by NBHPA person number. The Worker gives a captain
// only the players of their draft, by our own ids (tools/src/sim.js). all = the totals of each league: { slug: [points, games, goals against, games of the goalies] }.
import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SK = ['gp', 'g', 'a', 'p', 'pim'], GK = ['gp', 'w', 'l', 't', 'ga', 'so'];
/** One file -> { season, who: { nid: [[league, skater line or null, goalie line or null]] }, all }. */
export function seasonLines(file) {
  const who = {}, all = {}, line = (keys, r) => Object.fromEntries(keys.map((k, i) => [k, r[i + 1]]));
  for (const [slug, x] of Object.entries(file.leagues)) {
    const sum = all[slug] = [0, 0, 0, 0];
    for (const [list, at, keys] of [[x.players, 1, SK], [x.goalies, 2, GK]]) for (const r of list) {
      const l = (who[r[0]] ??= []), o = line(keys, r); let row = l.find((y) => y[0] === slug); if (!row) l.push(row = [slug, null, null]); row[at] = o;
      sum[at === 1 ? 0 : 2] += at === 1 ? o.p : o.ga; sum[at === 1 ? 1 : 3] += o.gp;
    }
  }
  return { season: file.meta.season, who, all };
}
export async function simData(currentSeasonId) {
  const ids = (await readdir(HERE)).filter((f) => /^\d+\.json$/.test(f)).map((f) => parseInt(f, 10)).filter((n) => n !== currentSeasonId).sort((a, b) => b - a).slice(0, 3);
  return { past: await Promise.all(ids.map(async (n) => seasonLines(JSON.parse(await readFile(path.join(HERE, n + '.json'), 'utf8'))))) };
}
/** The people of the registry that came with these seasons only. */
export const simOnlyIds = async () => new Set(JSON.parse(await readFile(path.join(HERE, 'registry-ids.json'), 'utf8')));
