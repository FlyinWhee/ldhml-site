// "Mettre la saison sur le site" (owner, 2026-12-29): the guided switch of the public site to a season of the tools, or a league added
// to the season it shows. The admin's BROWSER reads NBHPA (public/admin/site.js; rule 1), this Worker checks everything and writes ONE
// commit: the old data moves to data/archive/<NBHPA season no.>/, leagues.json is written from our seasons and leagues, the new data
// goes in. Then the season becomes "en cours". Before that commit nothing on the site has changed. Super admins only.
//   GET  /api/admin/site-season?season=   what is known before the read: the season, its leagues and teams, what the site shows
//   POST /api/admin/site-season           { season_id, base, leagues: [slug], files: { path: text }, links: [{ team, nb }], logos: { key: { page, icon, p192, p512, mask } } }
import { json, fail, readJson } from './http.js';
import { isSuper } from './admins.js';
import { archiveOthers, playoffsOf } from './seasons.js';
import { leaguesBySeason } from './leagues.js';
import { mimeOf } from './images.js';
import { FILE, NEEDED, REGISTRY, MAX_FILE, repoOf, branchOf, gh, rawUrl, rawJson, checkLeagueFile, checkRegistry, freshLeague, lineupPeople, linkPeople } from './publish.js';

const MAX_BODY = 16 * 1024 * 1024, SHA = /^[0-9a-f]{40}$/;
/** The files of a league logo on the site: name in `logos` -> path. */
const LOGO = { page: (k) => `assets/logos/${k}.webp`, icon: (k) => `assets/logos/${k}-icon.png`, p192: (k) => `assets/pwa/${k}-192.png`, p512: (k) => `assets/pwa/${k}-512.png`, mask: (k) => `assets/pwa/${k}-maskable.png` };
/** Our own logo ("img/<id>") as a logo key of the site; a key of the site stays; none: the LDHML logo. */
export const logoKey = (logo) => /^img\/[0-9a-f]{24}$/.test(logo || '') ? 'i' + logo.slice(4, 16) : logo || 'dek';

/** leagues.json as text: one line per value, one line per league (withPlayoffs and withChampions change one line of it). */
export function layout(cfg) {
  const line = (v) => Array.isArray(v) && v.length ? '[\n' + v.map((x) => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : JSON.stringify(v);
  return '{\n' + Object.entries(cfg).map(([k, v]) => `  ${JSON.stringify(k)}: ${line(v)}`).join(',\n') + '\n}\n';
}
/** The next leagues.json. s: our season; looks: its leagues as they are in that season (with nb, the NBHPA no.); go: the slugs that go on the site. */
export function nextConfig(cfg, s, looks, go) {
  const same = cfg.seasonId === s.nbhpa_season_id, on = new Set([...(same ? cfg.leagues.map((l) => l.slug) : []), ...go]);
  const entry = (slug) => {
    const l = looks.find((x) => x.slug === slug), old = cfg.leagues.find((x) => x.slug === slug);
    return l && l.nb ? { slug, section: l.section, ...(l.path && l.path !== slug ? { path: l.path } : {}), logo: logoKey(l.logo), categoryId: l.nb, theme: l.theme || 'default', short: l.short, name: l.name } : old;
  };
  const order = [...cfg.leagues.map((l) => l.slug), ...looks.map((l) => l.slug)].filter((x, i, z) => on.has(x) && z.indexOf(x) === i);
  const leagues = order.map(entry), po = playoffsOf(s) || (same ? cfg.playoffs : null), out = {};
  for (const [k, v] of Object.entries(cfg)) {
    if (k === 'playoffs' || (k === 'champions' && !same)) continue;   // the champions and the playoffs belong to their season
    out[k] = k === 'seasonId' ? s.nbhpa_season_id : k === 'seasonName' ? s.name : k === 'leagues' ? leagues : k === 'default' ? (on.has(v) ? v : order[0]) : v;
    if (k === 'seasonName' && po) out.playoffs = po;
  }
  return out;
}
/** The changes of the old data in a git tree: every file of data/<league>/ and leagues.json go to data/archive/<no.>/. */
export function archiveTree(files, cfg, written) {
  const old = new Set(cfg.leagues.map((l) => l.slug)), to = `data/archive/${cfg.seasonId}/`, out = [];
  for (const f of files) {
    const m = /^data\/([a-z0-9-]+)\/([a-z]+\.json)$/.exec(f.path);
    if (f.path === 'leagues.json') out.push({ path: to + f.path, mode: '100644', type: 'blob', sha: f.sha });
    if (!m || !old.has(m[1])) continue;
    out.push({ path: to + m[1] + '/' + m[2], mode: '100644', type: 'blob', sha: f.sha });
    if (!written.has(f.path)) out.push({ path: f.path, mode: '100644', type: 'blob', sha: null });   // moved: it leaves its place
  }
  return out;
}

export async function siteSeasonApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (path !== '/site-season' || (m !== 'GET' && m !== 'POST')) return null;
  if (!isSuper(env, admin)) return fail(403, 'super_only');
  const DB = env.DB, b = m === 'POST' ? await readJson(req, MAX_BODY) : null;
  if (m === 'POST' && !b) return fail(400, 'body');
  const s = await DB.prepare('SELECT * FROM seasons WHERE id = ?').bind(Number(b ? b.season_id : url.searchParams.get('season')) || 0).first();
  if (!s) return fail(404, 'season');
  if (s.status === 'archived') return fail(409, 'season_archived');
  const data = await seasonData(); if (!data) return fail(503, 'snapshot');
  const [{ results: nbs }, { results: off }, { results: teams }] = await DB.batch([DB.prepare('SELECT league, nb_category FROM league_nbhpa'),
    DB.prepare('SELECT league FROM season_leagues WHERE season_id = ? AND enabled = 0').bind(s.id), DB.prepare('SELECT id, league, name, abb, nbhpa_team_id AS nb FROM teams WHERE season_id = ? ORDER BY name COLLATE NOCASE').bind(s.id)]);
  const nbOf = Object.fromEntries(nbs.map((x) => [x.league, x.nb_category]));
  const looks = ((await leaguesBySeason(env, data))[s.id] || []).filter((l) => !off.some((o) => o.league === l.slug)).map((l) => ({ ...l, nb: nbOf[l.slug] || null }));

  if (m === 'GET') {
    const season = { id: s.id, name: s.name, nb: s.nbhpa_season_id, status: s.status };
    if (!env.GITHUB_TOKEN) return json({ configured: false, season });
    const ref = await gh(env, 'GET', '/git/ref/heads/' + branchOf(env)), base = ref.ok && ref.data && ref.data.object && ref.data.object.sha;
    const cfg = base && await rawJson(env, base, 'leagues.json'), tree = cfg && await gh(env, 'GET', '/git/trees/' + base + '?recursive=1');
    if (!tree || !tree.ok) return fail(502, 'github');
    const same = cfg.seasonId === s.nbhpa_season_id, old = same ? null : await DB.prepare('SELECT id, name FROM seasons WHERE nbhpa_season_id = ? ORDER BY id DESC LIMIT 1').bind(cfg.seasonId).first();
    const champs = old ? (await DB.prepare('SELECT league FROM champions WHERE season_id = ?').bind(old.id).all()).results.map((r) => r.league) : [];
    const kept = !old || !!await DB.prepare('SELECT 1 AS n FROM stat_lists WHERE nb_season = ? LIMIT 1').bind(cfg.seasonId).first('n');
    const undrafted = (await DB.prepare("SELECT league FROM drafts WHERE season_id = ? AND status <> 'done'").bind(s.id).all()).results.map((r) => r.league);   // their lineups are not whole yet
    const there = new Set(tree.data.tree.map((f) => f.path)), site = cfg.leagues.map((l) => l.slug);
    const logos = [...new Set(looks.map((l) => l.logo).filter((l) => /^img\//.test(l || '') && !Object.values(LOGO).every((p) => there.has(p(logoKey(l))))))];
    return json({ configured: true, season, base, raw: rawUrl(env, base), siteUrl: cfg.siteUrl || '', same, site: { no: cfg.seasonId, name: cfg.seasonName, leagues: cfg.leagues.map((l) => ({ slug: l.slug, short: l.short })) },
      old: old && { id: old.id, name: old.name, kept, noChampion: cfg.leagues.filter((l) => !champs.includes(l.slug) && !(cfg.champions || {})[l.slug]).map((l) => l.short) },
      cfg: { leagueId: cfg.leagueId, seasonId: s.nbhpa_season_id, seasonName: s.name, ...(playoffsOf(s) ? { playoffs: playoffsOf(s) } : {}) },
      changed: same && layout(nextConfig(cfg, s, looks, [])) !== layout(cfg),   // a name, a colour or a logo changed since
      lineup: await lineupPeople(DB, s.id, looks.map((l) => l.slug)),
      leagues: looks.map((l) => ({ slug: l.slug, section: l.section, short: l.short, name: l.name, nb: l.nb, on: same && site.includes(l.slug), undrafted: undrafted.includes(l.slug), teams: teams.filter((t) => t.league === l.slug).map(({ id, name, abb, nb }) => ({ id, name, abb, nb })) })),
      logos: logos.map((l) => ({ ref: l, key: logoKey(l), leagues: looks.filter((x) => x.logo === l).map((x) => x.slug) })) });
  }

  // ---- the switch: check everything, then one commit, then the season ----
  if (!env.GITHUB_TOKEN) return fail(409, 'not_configured');
  if (!s.nbhpa_season_id) return fail(409, 'site_no_number');
  const files = b.files && typeof b.files === 'object' && !Array.isArray(b.files) ? b.files : null, go = Array.isArray(b.leagues) ? [...new Set(b.leagues.map(String))] : null, links = Array.isArray(b.links) ? b.links : [], logos = b.logos || {};
  if (!SHA.test(String(b.base)) || !files || !go) return fail(400, 'body');
  const cfg = await rawJson(env, b.base, 'leagues.json');
  if (!cfg || !Array.isArray(cfg.leagues)) return fail(502, 'github_leagues');
  const same = cfg.seasonId === s.nbhpa_season_id;
  if (!same && !go.length) return fail(400, 'no_league');
  for (const g of go) if (!looks.some((l) => l.slug === g && l.nb) || (same && cfg.leagues.some((l) => l.slug === g))) return fail(400, 'league', { league: g });

  const got = {}, nbTeams = {}, tree = []; let reg = null;
  for (const [p, text] of Object.entries(files)) {
    const f = FILE.exec(p);
    if (p !== REGISTRY && (!f || !go.includes(f[1]))) return fail(400, 'path', { path: p });
    if (typeof text !== 'string' || text.length > MAX_FILE) return fail(400, 'file', { path: p });
    let v; try { v = JSON.parse(text); } catch { return fail(400, 'json', { path: p }); }
    const problem = p === REGISTRY ? checkRegistry(await rawJson(env, b.base, REGISTRY), v) : checkLeagueFile(f[1], f[2], v, freshLeague(files, f[1]));
    if (problem) return fail(400, 'check', { path: p, problem });
    if (!f) reg = v;
    if (f) {
      // the read of THIS season and league, not of another one
      if (f[2] === 'meta' && (v.seasonId !== s.nbhpa_season_id || v.categoryId !== nbOf[f[1]])) return fail(400, 'check', { path: p, problem: 'meta.seasonId' });
      if (f[2] === 'teams') nbTeams[f[1]] = new Set(v.map((t) => String(t.id)));
      if (f[2] !== 'playoffs') got[f[1]] = (got[f[1]] || 0) + 1;
    }
    tree.push({ path: p, mode: '100644', type: 'blob', content: text });
  }
  for (const g of go) if (got[g] !== NEEDED) return fail(400, 'incomplete', { league: g });

  // our teams and those of NBHPA: one to one, in the same league
  const link = new Map();
  for (const x of links) {
    const t = teams.find((y) => y.id === Number(x && x.team)), nb = String((x && x.nb) || '');
    if (!t || link.has(t.id) || !nbTeams[t.league] || !nbTeams[t.league].has(nb)) return fail(400, 'site_links');
    link.set(t.id, nb);
  }
  const ends = teams.map((t) => t.league + '/' + (link.get(t.id) || t.nb || 'none' + t.id));
  if (new Set(ends).size !== ends.length) return fail(400, 'site_links');

  // the league logos made in the tools that the site does not have yet
  const next = nextConfig(cfg, s, looks, go), list = await gh(env, 'GET', '/git/trees/' + b.base + '?recursive=1');
  if (!list.ok || list.data.truncated) return fail(502, 'github', { step: 'list' });
  const there = new Set(list.data.tree.map((f) => f.path));
  for (const key of new Set(next.leagues.map((l) => l.logo))) for (const [k, at] of Object.entries(LOGO)) {
    if (there.has(at(key))) continue;
    const b64 = String((logos[key] || {})[k] || ''); let head = null;
    try { head = Uint8Array.from(atob(b64.slice(0, 64)), (c) => c.charCodeAt(0)); } catch { /* not a picture */ }
    const mime = mimeOf(head); if (b64.length > 1.5e6 || !(mime === 'image/png' || (k === 'page' && mime === 'image/webp'))) return fail(400, 'site_logo', { logo: key });
    const blob = await gh(env, 'POST', '/git/blobs', { content: b64, encoding: 'base64' });
    if (!blob.ok) return fail(502, 'github', { step: 'logo', status: blob.status });
    tree.push({ path: at(key), mode: '100644', type: 'blob', sha: blob.data.sha });
  }
  const text = layout(next), textChanged = text !== layout(cfg);
  if (textChanged) tree.push({ path: 'leagues.json', mode: '100644', type: 'blob', content: text });
  if (!same) tree.push(...archiveTree(list.data.tree, cfg, new Set(tree.map((x) => x.path))));

  // The links first: until the season is "en cours" nobody outside sees them, and they stay right if the commit fails.
  if (link.size) await DB.batch([...link].map(([id, nb]) => DB.prepare('UPDATE teams SET nbhpa_team_id = ? WHERE id = ?').bind(nb, id)));
  let commit = null;
  if (tree.length) {
    const base = await gh(env, 'GET', '/git/commits/' + b.base); if (!base.ok) return fail(502, 'github', { step: 'base', status: base.status });
    const t = await gh(env, 'POST', '/git/trees', { base_tree: base.data.tree.sha, tree }); if (!t.ok) return fail(502, 'github', { step: 'tree', status: t.status });
    const names = next.leagues.filter((l) => go.includes(l.slug)).map((l) => l.short).join(', ');
    const message = (same ? `${s.name}: ${names || 'names and logos of the leagues'}` : `The site shows ${s.name} (${names}); ${cfg.seasonName} goes to data/archive/${cfg.seasonId}`) + '\n\nFrom the LDHML tools (admin, Saisons, Mettre sur le site).';
    const c = await gh(env, 'POST', '/git/commits', { message, tree: t.data.sha, parents: [b.base] }); if (!c.ok) return fail(502, 'github', { step: 'commit', status: c.status });
    const r = await gh(env, 'PATCH', '/git/refs/heads/' + branchOf(env), { sha: c.data.sha, force: false });
    if (!r.ok) return r.status === 422 ? fail(409, 'moved') : fail(502, 'github', { step: 'ref', status: r.status });
    commit = c.data.sha;
    if (reg) await linkPeople(DB, reg);
  }
  await DB.batch([archiveOthers(DB, s.id), DB.prepare("UPDATE seasons SET status = 'active' WHERE id = ?").bind(s.id)]);
  await audit('season.site', 'season:' + s.id, { no: s.nbhpa_season_id, was: cfg.seasonId, leagues: go, links: link.size, commit });
  return json({ ok: true, commit, url: commit && 'https://github.com/' + repoOf(env) + '/commit/' + commit, leagues: next.leagues.map((l) => l.slug) });
}
