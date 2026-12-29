// The stats site data refresh, from the admin (owner, 2026-10-30: "refresh the live stats site without running a script
// on my computer"). An admin's BROWSER reads NBHPA (shared/refresh.js, the same steps as npm run fetch:force); this
// Worker never does (Cloudflare is blocked there, rule 1). It checks the files strictly and commits them to the repo
// (GitHub API, the GITHUB_TOKEN secret); the push to main rebuilds GitHub Pages. Super admins only. Works in the demo
// (it writes the repo, never the demo database except its audit row).
//   GET  /api/admin/refresh/base            { configured, repo, branch, sha, raw, last }   (the commit the browser starts from)
//   POST /api/admin/refresh/publish         { base, files: { path: text } }  ->  { commit, url }
//   GET  /api/admin/refresh/status?sha=     { status, conclusion, url }       (the Pages build of that commit)
import { json, fail, readJson, now } from './http.js';
import { isSuper } from './admins.js';
import { liveSeason, playoffsOf } from './seasons.js';

export const FILE = /^data\/([a-z0-9-]{1,20})\/(meta|teams|games|players|goalies|box|playoffs)\.json$/;
export const NEEDED = 6;   // the six season files of a league; playoffs.json is optional (a league with a playoff season)
export const REGISTRY = 'registry/people.json';
export const MAX_FILE = 2 * 1024 * 1024, MAX_BODY = 12 * 1024 * 1024, GAP_S = 120;   // a publish at most every 2 minutes
// The steps the browser ran ("steps" in the publish). 2 = with the playoffs. A tab opened before that sends none: refused.
const STEPS = 2;

export const repoOf = (env) => env.GITHUB_REPO || 'FlyinWhee/ldhml-site';
export const branchOf = (env) => env.GITHUB_BRANCH || 'main';
export async function gh(env, method, p, body) {
  const r = await fetch('https://api.github.com/repos/' + repoOf(env) + p, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ldhml-tools', ...(body ? { 'Content-Type': 'application/json' } : {}) }
  });
  const data = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, data };
}
export const rawUrl = (env, sha) => 'https://raw.githubusercontent.com/' + repoOf(env) + '/' + sha + '/';
export async function rawJson(env, sha, p) {
  const r = await fetch(rawUrl(env, sha) + p, { headers: { 'User-Agent': 'ldhml-tools' } });
  return r.ok ? r.json() : null;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
/** The checks of one league file (rule 4: a bad answer never replaces good data). Returns a problem or null.
 *  fresh: the league has not started (freshLeague): it may have no game and no player yet. */
export function checkLeagueFile(slug, name, v, fresh) {
  if (name === 'meta') {
    if (!isObj(v) || v.slug !== slug || v.source !== 'admin.nbhpa.com' || !ISO.test(String(v.fetchedAt))) return 'meta';
    if (Math.abs(Date.now() - Date.parse(v.fetchedAt)) > 3600 * 1000) return 'meta.fetchedAt';
    return null;
  }
  if (name === 'box') return isObj(v) && isObj(v.games) && isObj(v.names) ? null : 'box';
  if (name === 'playoffs') {
    // the playoffs may have no game yet; their teams are those of the season (teamMap)
    if (!isObj(v) || !isObj(v.meta) || !Number.isInteger(v.meta.seasonId) || !ISO.test(String(v.meta.fetchedAt)) || !isObj(v.teamMap)) return 'playoffs';
    if (!Array.isArray(v.games) || v.games.some((g) => !isObj(g) || !g.id || !g.away || !g.home || !g.date)) return 'playoffs.games';
    if (!Array.isArray(v.players) || !Array.isArray(v.goalies) || !isObj(v.box) || !isObj(v.box.games) || !isObj(v.box.names)) return 'playoffs';
    return null;
  }
  if (!Array.isArray(v) || !v.every(isObj)) return name;
  if (name === 'teams' && (v.length < 2 || v.some((t) => !t.id))) return 'teams';
  if (name === 'games' && ((!v.length && !fresh) || v.some((g) => !g.id || !g.away || !g.home || !g.date))) return 'games';
  if (name === 'players' && !v.length && !fresh) return 'players';
  return null;
}
/** A league that has not started, from its files: every team at 0 games and no box score (shared/refresh.js, assemble). */
export function freshLeague(files, slug) {
  try {
    const teams = JSON.parse(files['data/' + slug + '/teams.json']), box = JSON.parse(files['data/' + slug + '/box.json']);
    return teams.length > 1 && teams.every((t) => !t.gp) && !Object.keys(box.games).length;
  } catch { return false; }
}
/** Our person ids (registry/CLAUDE.md): never changed, never reused, never deleted; "next" only goes up. */
export function checkRegistry(old, reg) {
  if (!isObj(reg) || !Array.isArray(reg.people) || !Number.isInteger(reg.next)) return 'registry';
  if (!old) return null;
  if (reg.next < old.next || reg.people.length < old.people.length) return 'registry.removed';
  const byId = new Map(reg.people.map((p) => [p && p.id, p]));
  if (byId.size !== reg.people.length) return 'registry.duplicate';
  for (const p of old.people) { const q = byId.get(p.id); if (!q || q.nid !== p.nid) return 'registry.changed:' + p.id; }
  const oldIds = new Set(old.people.map((p) => p.id));
  for (const p of reg.people) {
    if (oldIds.has(p.id)) continue;
    const n = /^L(\d{4,})$/.exec(String(p.id));
    if (!n || Number(n[1]) < old.next || Number(n[1]) >= reg.next || !p.nid) return 'registry.new:' + p.id;
  }
  return null;
}

/* The people of our lineups (owner, 2026-12-29: automatic, never by hand each season). NBHPA lists a person only once they have numbers, so a
 * lineup has people with no id of ours, and no page on the site. Both flows that write the registry (this one and "Mettre sur le site") take them
 * along: the browser gets those with an NBHPA person no. and no id yet, syncRegistry gives the next ids, and linkPeople writes the ids on our people. */
export const lineupPeople = async (DB, seasonId, leagues) => (await DB.prepare(`SELECT DISTINCT r.league, p.nid, p.name, p.sex FROM rosters r JOIN people p ON p.id = r.person_id
  WHERE r.season_id = ?1 AND r.removed_at IS NULL AND p.nid IS NOT NULL AND p.site_id IS NULL AND r.league IN (SELECT value FROM json_each(?2)) ORDER BY p.name COLLATE NOCASE`).bind(seasonId, JSON.stringify(leagues)).all()).results;
export const linkPeople = (DB, reg) => DB.prepare(`UPDATE people SET site_id = j.value ->> 'id' FROM json_each(?1) j WHERE people.nid = j.value ->> 'nid' AND people.site_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM people q WHERE q.site_id = j.value ->> 'id')`).bind(JSON.stringify(reg.people.map((p) => ({ id: p.id, nid: String(p.nid) })))).run();

/* The playoffs (owner, 2026-11-25): the admin sets the NBHPA playoff season on the tools season (Configuration). The
 * refresh reads it with the season, and the publish writes it into leagues.json ("playoffs"), in the same commit, when
 * leagues.json shows that same season. One line of leagues.json changes; the rest of the file stays as it is.
 * A season with no playoff no. keeps the playoffs of leagues.json (2026-12-17): an empty field never takes the playoffs off
 * the site (a refresh from a database without the no. would have). To change them, enter another no. */
async function wantedPlayoffs(env, cfg) {
  const s = await liveSeason(env.DB);
  if (!s || !cfg || s.nbhpa_season_id !== cfg.seasonId || !playoffsOf(s)) return { same: false };
  return { same: true, playoffs: playoffsOf(s) };
}
export function withPlayoffs(text, po) {
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  let out = text.replace(/^[ \t]*"playoffs"[ \t]*:.*\r?\n/m, '');
  if (po) {
    const line = '  "playoffs": { "seasonId": ' + Number(po.seasonId) + ', "seasonName": ' + JSON.stringify(String(po.seasonName)) + ' },' + eol;
    if (!/^[ \t]*"seasonName"[ \t]*:.*\r?\n/m.test(out)) return null;
    out = out.replace(/^([ \t]*"seasonName"[ \t]*:.*\r?\n)/m, (x) => x + line);
  }
  try { const c = JSON.parse(out); return JSON.stringify(c.playoffs || null) === JSON.stringify(po || null) ? out : null; } catch { return null; }
}

/* Champions (owner, 2026-12-17; src/champions.js). The tools season of an NBHPA season (the active one first). */
export const seasonOfNb = (env, nb) => env.DB.prepare("SELECT id, name, status FROM seasons WHERE nbhpa_season_id = ? ORDER BY status = 'active' DESC, id DESC LIMIT 1").bind(Number(nb) || 0).first();
/** { slug: team id } of that season, or null when the tools have no such season (leagues.json then keeps its line).
 *  Only teams the stats site knows: a team of the tools with no NBHPA no. ("t<id>") stays out. */
export async function championsFor(env, nb) {
  const s = await seasonOfNb(env, nb);
  if (!s) return null;
  const { results } = await env.DB.prepare("SELECT league, team_id FROM champions WHERE season_id = ? AND team_id NOT LIKE 't%' ORDER BY league").bind(s.id).all();
  return Object.fromEntries(results.map((r) => [r.league, String(r.team_id)]));
}
/** The champions the site must show: those it has, with the tools' picks over them. A league the tools do not know keeps its
 *  champion (owner, 2026-12-26: one pick must never take the others off the site); `gone` = the league whose champion was removed. */
export function mergeChampions(site, map, gone) {
  const out = { ...(site || {}), ...(map || {}) };
  if (gone) delete out[gone];
  return out;
}
/** leagues.json with its "champions" line for map (no line when map is empty). One line changes. null when it cannot. */
export function withChampions(text, map) {
  const eol = /\r\n/.test(text) ? '\r\n' : '\n', want = map || {};
  let out = text.replace(/^[ \t]*"champions"[ \t]*:.*\r?\n/m, '');
  if (Object.keys(want).length) {
    if (!/^[ \t]*"seasonName"[ \t]*:.*\r?\n/m.test(out)) return null;
    out = out.replace(/^([ \t]*"seasonName"[ \t]*:.*\r?\n)/m, (x) => x + '  "champions": ' + JSON.stringify(want) + ',' + eol);
  }
  try { return JSON.stringify(JSON.parse(out).champions || {}) === JSON.stringify(want) ? out : null; } catch { return null; }
}
/** leagues.json at the head of the branch (with the token: the exact commit; raw files by branch name can be minutes old). */
export async function siteConfig(env) {
  let at = branchOf(env);
  if (env.GITHUB_TOKEN) { const ref = await gh(env, 'GET', '/git/ref/heads/' + at); if (ref.ok && ref.data && ref.data.object) at = ref.data.object.sha; }
  return rawJson(env, at, 'leagues.json').catch(() => null);
}
/** One commit that changes leagues.json only: edit(text, cfg) gives the new text (null: refused). { commit, url } | { same } | { error }. */
export async function writeLeagues(env, edit, message) {
  const ref = await gh(env, 'GET', '/git/ref/heads/' + branchOf(env));
  if (!ref.ok || !ref.data || !ref.data.object) return { error: 'github' };
  const sha = ref.data.object.sha;
  const r0 = await fetch(rawUrl(env, sha) + 'leagues.json', { headers: { 'User-Agent': 'ldhml-tools' } });
  if (!r0.ok) return { error: 'github_leagues' };
  const text = await r0.text();
  let cfg; try { cfg = JSON.parse(text); } catch { return { error: 'github_leagues' }; }
  const out = edit(text, cfg);
  if (out == null) return { error: 'other_season' };
  if (out === text) return { same: true, commit: null };
  const base = await gh(env, 'GET', '/git/commits/' + sha);
  if (!base.ok) return { error: 'github' };
  const t = await gh(env, 'POST', '/git/trees', { base_tree: base.data.tree.sha, tree: [{ path: 'leagues.json', mode: '100644', type: 'blob', content: out }] });
  if (!t.ok) return { error: 'github' };
  const c = await gh(env, 'POST', '/git/commits', { message, tree: t.data.sha, parents: [sha] });
  if (!c.ok) return { error: 'github' };
  const r = await gh(env, 'PATCH', '/git/refs/heads/' + branchOf(env), { sha: c.data.sha, force: false });
  if (!r.ok) return { error: r.status === 422 ? 'moved' : 'github' };
  return { commit: c.data.sha, url: 'https://github.com/' + repoOf(env) + '/commit/' + c.data.sha };
}

export async function publishApi({ req, env, url, path, m, admin, audit }) {
  if (!path.startsWith('/refresh/')) return null;
  if (!isSuper(env, admin)) return fail(403, 'super_only');
  const configured = !!env.GITHUB_TOKEN;

  if (m === 'GET' && path === '/refresh/base') {
    const last = await env.DB.prepare(`SELECT a.at, a.detail, d.name FROM audit a LEFT JOIN admins d ON d.id = a.actor_id
      WHERE a.action = 'data.publish' ORDER BY a.at DESC LIMIT 1`).first();
    const lastOut = last ? { at: last.at, by: last.name || null, ...(JSON.parse(last.detail || '{}')) } : null;
    if (!configured) return json({ configured: false, repo: repoOf(env), branch: branchOf(env), last: lastOut });
    const ref = await gh(env, 'GET', '/git/ref/heads/' + branchOf(env));
    if (!ref.ok || !ref.data || !ref.data.object) return fail(502, 'github', { status: ref.status });
    const sha = ref.data.object.sha;
    // the playoff season the refresh must read (from the tools season), when leagues.json shows the same season
    const cfg = await rawJson(env, sha, 'leagues.json');
    const want = await wantedPlayoffs(env, cfg), ours = cfg && await seasonOfNb(env, cfg.seasonId);
    const lineup = ours ? await lineupPeople(env.DB, ours.id, cfg.leagues.map((l) => l.slug)) : [];
    return json({ configured: true, repo: repoOf(env), branch: branchOf(env), sha, raw: rawUrl(env, sha), last: lastOut, lineup, leagues: ((cfg && cfg.leagues) || []).map((l) => ({ slug: l.slug, short: l.short })), ...(want.same ? { playoffs: want.playoffs } : {}) });
  }

  if (m === 'GET' && path === '/refresh/status') {
    const sha = String(url.searchParams.get('sha') || '');
    if (!configured || !/^[0-9a-f]{40}$/.test(sha)) return fail(400, 'sha');
    const r = await gh(env, 'GET', '/actions/runs?head_sha=' + sha + '&per_page=5');
    const run = r.ok && r.data && (r.data.workflow_runs || []).find((x) => x.event === 'push') || null;
    return json(run ? { status: run.status, conclusion: run.conclusion, url: run.html_url } : { status: r.ok ? 'waiting' : 'unknown' });
  }

  if (m === 'POST' && path === '/refresh/publish') {
    if (!configured) return fail(409, 'not_configured');
    const last = await env.DB.prepare(`SELECT MAX(at) AS at FROM audit WHERE action = 'data.publish'`).first('at');
    if (last && now() - last < GAP_S) return fail(429, 'too_soon', { wait: GAP_S - (now() - last) });
    const b = await readJson(req, MAX_BODY);
    if (!b || !/^[0-9a-f]{40}$/.test(String(b.base)) || !isObj(b.files)) return fail(400, 'body');
    if (!(b.steps >= STEPS)) return fail(409, 'reload_page');
    const cfg = await rawJson(env, b.base, 'leagues.json');
    if (!cfg || !Array.isArray(cfg.leagues)) return fail(502, 'github_leagues');
    const slugs = new Set(cfg.leagues.map((l) => l.slug));

    // which leagues, each with all its files; the registry if it changed
    const byLeague = {}, tree = []; let reg = null;
    for (const [p, text] of Object.entries(b.files)) {
      const f = FILE.exec(p);
      if (p !== REGISTRY && (!f || !slugs.has(f[1]))) return fail(400, 'path', { path: p });
      if (typeof text !== 'string' || text.length > MAX_FILE) return fail(400, 'file', { path: p });
      let v; try { v = JSON.parse(text); } catch { return fail(400, 'json', { path: p }); }
      if (p === REGISTRY) {
        const problem = checkRegistry(await rawJson(env, b.base, REGISTRY), v);
        if (problem) return fail(400, 'check', { path: p, problem });
        reg = v;
      } else {
        const problem = checkLeagueFile(f[1], f[2], v, freshLeague(b.files, f[1]));
        if (problem) return fail(400, 'check', { path: p, problem });
        (byLeague[f[1]] = byLeague[f[1]] || new Set()).add(f[2]);
      }
      tree.push({ path: p, mode: '100644', type: 'blob', content: text });
    }
    const leagues = Object.keys(byLeague);
    if (!leagues.length) return fail(400, 'no_league');
    for (const s of leagues) if ([...byLeague[s]].filter((n) => n !== 'playoffs').length !== NEEDED) return fail(400, 'incomplete', { league: s });
    // leagues.json: the playoff season of the tools season, when it changed
    const want = await wantedPlayoffs(env, cfg);
    // and the champions picked in the tools (src/champions.js), when they changed (a pick saved without the token reaches the site here)
    const picked = await championsFor(env, cfg.seasonId), champs = picked && mergeChampions(cfg.champions, picked);
    const playoffsChanged = want.same && JSON.stringify(cfg.playoffs || null) !== JSON.stringify(want.playoffs || null);
    // a refresh never takes a champion off the site: a league with no pick in the tools keeps the one it has (removing one is done in Ligues)
    const champsChanged = !!champs && Object.keys(champs).length > 0 && JSON.stringify(cfg.champions || {}) !== JSON.stringify(champs);
    if (playoffsChanged || champsChanged) {
      const r0 = await fetch(rawUrl(env, b.base) + 'leagues.json', { headers: { 'User-Agent': 'ldhml-tools' } });
      let text = r0.ok ? await r0.text() : null;
      if (text && playoffsChanged) text = withPlayoffs(text, want.playoffs);
      if (text && champsChanged) text = withChampions(text, champs);
      if (!text) return fail(502, 'github_leagues');
      tree.push({ path: 'leagues.json', mode: '100644', type: 'blob', content: text });
    }

    // one commit on top of the commit the browser started from; main moved meanwhile = refused (run again)
    const base = await gh(env, 'GET', '/git/commits/' + b.base);
    if (!base.ok) return fail(502, 'github', { step: 'base', status: base.status });
    const t = await gh(env, 'POST', '/git/trees', { base_tree: base.data.tree.sha, tree });
    if (!t.ok) return fail(502, 'github', { step: 'tree', status: t.status });
    const msg = 'Refresh data cache (' + leagues.join(', ') + ')' + (playoffsChanged ? '; playoff season ' + (want.playoffs ? want.playoffs.seasonId : 'removed') + ' in leagues.json' : '') + (champsChanged ? '; champions in leagues.json' : '') +
      '\n\nFrom the LDHML tools (admin, Données du site public): the steps of npm run fetch:force, run in the browser.';
    const c = await gh(env, 'POST', '/git/commits', { message: msg, tree: t.data.sha, parents: [b.base] });
    if (!c.ok) return fail(502, 'github', { step: 'commit', status: c.status });
    const r = await gh(env, 'PATCH', '/git/refs/heads/' + branchOf(env), { sha: c.data.sha, force: false });
    if (!r.ok) return r.status === 422 ? fail(409, 'moved') : fail(502, 'github', { step: 'ref', status: r.status });
    const commitUrl = 'https://github.com/' + repoOf(env) + '/commit/' + c.data.sha;
    reg = reg || await rawJson(env, b.base, REGISTRY); if (reg && reg.people) await linkPeople(env.DB, reg);
    await audit('data.publish', 'github:' + c.data.sha.slice(0, 7), { commit: c.data.sha, url: commitUrl, leagues, registry: REGISTRY in b.files, ...(playoffsChanged ? { playoffs: want.playoffs } : {}) });
    return json({ ok: true, commit: c.data.sha, url: commitUrl, leagues, playoffs: playoffsChanged ? want.playoffs : undefined });
  }
  return fail(404, 'not_found');
}
