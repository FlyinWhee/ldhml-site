// Champions (owner, 2026-12-17): NBHPA gives no playoff winner, so an admin picks it (Ligues, Saisons, a league's settings).
// One per league and season, any season (owner, 2026-12-26: they live in the database, the public site shows them from there).
// A pick for the season of the stats site is also written into leagues.json ("champions": { slug: team id }) by one commit on
// GitHub (src/publish.js), so the stats site shows it with no request of its own. The commit changes that league only: a
// champion of leagues.json that the tools do not know stays.
// Team ids: those of the stats site (NBHPA). A team of the tools with no NBHPA no. is "t<our id>" (never sent to the site).
//   GET  /api/admin/champions   { siteSeason, configured, champions: { season id: { slug: row } }, options: { season id: { slug: [team] } } }
//   POST /api/admin/champions   { season_id?, league, team_id | '' }  ->  { ok, commit, url, reason }   (no season_id: the site's season)
import { json, fail, readJson, now } from './http.js';
import { writeLeagues, withChampions, championsFor, mergeChampions, seasonOfNb } from './publish.js';

export async function championsApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (path !== '/champions' || (m !== 'GET' && m !== 'POST')) return null;
  const DB = env.DB, snap = await seasonData(env, url);
  if (!snap) return fail(503, 'snapshot');
  const site = await seasonOfNb(env, snap.seasonId), configured = !!env.GITHUB_TOKEN;
  /** The teams that can be the champion of a season: the tools' teams, and those of the stats site for its season. */
  const optionsOf = async (sid) => {
    const { results } = await DB.prepare(`SELECT season_id, league, COALESCE(nbhpa_team_id, 't' || id) AS id, abb, name FROM teams${sid ? ' WHERE season_id = ?' : ''} ORDER BY name COLLATE NOCASE`).bind(...(sid ? [sid] : [])).all();
    const out = {}, add = (s, lg, t) => { const l = ((out[s] = out[s] || {})[lg] = out[s][lg] || []); if (!l.some((x) => x.id === String(t.id))) l.push({ id: String(t.id), abb: t.abb || '', name: t.name || '' }); };
    for (const t of results) add(t.season_id, t.league, t);
    if (site && (!sid || sid === site.id)) for (const l of snap.leagues || []) for (const t of l.teams || []) add(site.id, l.slug, t);
    return out;
  };
  if (m === 'GET') {
    const { results } = await DB.prepare('SELECT season_id, league, team_id, team_abb, team_name, set_at FROM champions').all(), champions = {};
    for (const r of results) (champions[r.season_id] = champions[r.season_id] || {})[r.league] = r;
    return json({ siteSeason: site ? site.id : null, configured, champions, options: await optionsOf() });
  }
  const b = await readJson(req) || {}, sid = b.season_id == null ? site && site.id : Number(b.season_id);
  if (!sid) return fail(409, 'champ_season', { no: snap.seasonId, name: snap.seasonName });
  const season = await DB.prepare('SELECT id, name FROM seasons WHERE id = ?').bind(sid).first();
  if (!season) return fail(400, 'season');
  const lg = (snap.leagues || []).find((l) => l.slug === b.league);
  if (!lg) return fail(400, 'league');
  const tid = b.team_id == null || b.team_id === '' ? null : String(b.team_id);
  const team = tid ? (((await optionsOf(sid))[sid] || {})[lg.slug] || []).find((t) => t.id === tid) : null;
  if (tid && !team) return fail(400, 'team');
  // an archived season keeps its champions editable: the champion is often known, or corrected, after the season closed
  const was = await DB.prepare('SELECT team_id, team_name FROM champions WHERE season_id = ? AND league = ?').bind(sid, lg.slug).first();
  if (team) await DB.prepare(`INSERT INTO champions (season_id, league, team_id, team_abb, team_name, set_at, set_by) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (season_id, league) DO UPDATE SET team_id = excluded.team_id, team_abb = excluded.team_abb, team_name = excluded.team_name, set_at = excluded.set_at, set_by = excluded.set_by`)
    .bind(sid, lg.slug, tid, team.abb, team.name, now(), admin.id).run();
  else await DB.prepare('DELETE FROM champions WHERE season_id = ? AND league = ?').bind(sid, lg.slug).run();
  await audit('champion.set', 'season:' + sid, { league: lg.slug, team_id: tid, team: team ? team.name : null, was: was ? was.team_name : null });
  if (!site || sid !== site.id) return json({ ok: true, commit: null, reason: 'other_season' });
  if (!configured) return json({ ok: true, commit: null, reason: 'not_configured' });
  const map = await championsFor(env, snap.seasonId);
  const msg = 'Champion ' + lg.short + ': ' + (team ? team.name : 'none') + ' (' + season.name + ')\n\nFrom the LDHML tools (admin, Ligues).';
  const w = await writeLeagues(env, (text, cfg) => cfg.seasonId === snap.seasonId ? withChampions(text, mergeChampions(cfg.champions, map, team ? null : lg.slug)) : null, msg);
  if (w.error) return json({ ok: true, commit: null, reason: w.error });
  return json({ ok: true, commit: w.commit, url: w.url, reason: w.commit ? undefined : 'same' });
}
