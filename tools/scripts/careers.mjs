// The past seasons of our leagues for the careers (owner, 2026-12-28): read ONCE from NBHPA, one summary line per player, league and season.
// A season that ends now is kept from the admin (Saisons, "Garder les statistiques"); this script is only for the seasons before the tools.
//   node tools/scripts/careers.mjs read <file.json>             about 10 minutes, on a residential connection (rule 1); run again = goes on where it stopped
//   node tools/scripts/careers.mjs sql  <file.json> <file.sql>  then: wrangler d1 execute ldhml-tools --remote --file <file.sql>
// Keep both files out of git (private/). One request at a time, with a pause.
import { readFile, writeFile } from 'node:fs/promises';
import { loadLeagues } from '../../scraper/lib.mjs';
import { careerSql } from '../src/careers.js';
import { seqOfKey } from '../src/seasons.js';

const [cmd, file, to] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DELAY = 1500;
const key = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
/** "LDHML AUTOMNE 2025_SÉRIES" -> { name: "Automne 2025", seq: 202503, playoffs: 1 }, or null. */
export function seasonOf(raw) {
  const m = /(hiver|printemps|été|automne)\s+(20\d\d)/i.exec(raw); if (!m) return null;
  const name = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + ' ' + m[2];
  return { name, seq: seqOfKey(key(name)), playoffs: /s[ée]ries/i.test(raw) ? 1 : 0 };
}
if (cmd === 'read') {
  const cfg = await loadLeagues(), old = JSON.parse(await readFile(file, 'utf8').catch(() => '{"lists":[]}')), have = new Set(old.lists.map((x) => x.nb_season + '/' + x.nb_category));
  const get = async (url, init, kind) => { for (let i = 1; ; i++) { const r = await fetch(url, init).catch(() => null); if (r && r.ok) return kind === 'json' ? r.json() : r.text(); if (r && r.status < 500) throw new Error('HTTP ' + r.status); if (i === 3) throw new Error('no answer'); await sleep(DELAY * i * 2); } };
  const f = await get('https://admin.nbhpa.com/app.php', { method: 'POST', body: new URLSearchParams({ action: 'league_filters', leagueId: cfg.leagueId }) }, 'json');
  const names = new Map([...f.archived_seasons, ...f.seasons].map((s) => [s.season_id, s.season_name])), todo = [];
  for (const c of [...f.archived_categories, ...f.categories].filter((x) => /ldhml/i.test(x.category_name))) for (const s of c.season_ids) {
    const y = /ldhml/i.test(names.get(s) || '') && seasonOf(names.get(s));
    if (y && y.seq <= 202603 && !have.has(s + '/' + c.category_id) && !todo.some((x) => x.nb_season === s && x.nb_category === c.category_id)) todo.push({ nb_season: s, nb_category: c.category_id, playoffs: y.playoffs, season_name: y.name, seq: y.seq, name: c.category_name.trim() });
  }
  todo.sort((a, b) => b.nb_season - a.nb_season || a.nb_category - b.nb_category); console.log(todo.length + ' lists to read');
  for (const x of todo) {
    const who = {}, r = await globalThis.LDRefresh.readLines(x.nb_season, x.nb_category, cfg.leagueId, { get, sleep, delay: DELAY, seen: (a, b) => [...a, ...b].forEach((p) => { if (Number(p.nid)) who[p.nid] = p.name; }) });
    old.lists.push({ ...x, ...r }); old.names = { ...old.names, ...who }; await writeFile(file, JSON.stringify(old));
    console.log(x.season_name + (x.playoffs ? ' (series)' : ''), x.name, r.players.length, r.goalies.length); await sleep(DELAY);
  }
  console.log('done');
} else if (cmd === 'sql') {
  const { lists } = JSON.parse(await readFile(file, 'utf8')), at = Math.floor(Date.now() / 1000), out = lists.filter((x) => x.players.length || x.goalies.length).flatMap((x) => careerSql(x, at));
  await writeFile(to, out.join('\n') + '\n'); console.log(out.length + ' statements');
} else { console.error('node tools/scripts/careers.mjs read <file.json> | sql <file.json> <file.sql>'); process.exit(1); }
