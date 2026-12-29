// A file of the league against what the admin has: only the differences, as changes (changes.mjs) and as questions. Nothing is written here.
// Three values for each fact: the file now, ours now, and the file the last time (baseline). So a correction made in the admin is safe:
//   the file did not move, ours did   -> ours stays (kept)          the file moved, ours did not  -> the file's value (a change)
//   both moved, or no last time       -> a question                 the file says nothing          -> nothing
// A player or a team that is ours and not in the file is always a question: nobody is removed without a yes.
import { nameKey, seasonOf, teamIn } from './changes.mjs';
import '../../public/shared/scale.js';
const F = globalThis.LDFile, scale = globalThis.LDScale;
const eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Who each player of the file is. choices["who|<name>"] = our person id, a site id "L0001", or "new". */
export function people(db, sitePeople, choices = {}) {
  const ours = db.prepare('SELECT id, site_id, nid, name, sex FROM people').all(), ix = F.index(F.known(ours, sitePeople)), byId = new Map(ours.map((p) => [p.id, p])), questions = new Map(), fresh = new Map();
  const ref = (c, name) => (c.id ? { id: c.id, key: String(c.id), name: c.name, sex: c.sex, nid: c.nid } : { site: c.site_id, key: c.site_id, name: c.name, sex: c.sex, nid: c.nid });
  const find = (p) => {
    const k = 'who|' + nameKey(p.name), said = choices[k];
    if (said === 'new') { fresh.set(k, p.name); return { new: true, key: 'new:' + nameKey(p.name), name: p.name, sex: null, nid: null }; }
    if (said) { const c = byId.get(Number(said)) || ix.all.find((x) => x.site_id === said); if (!c) throw new Error(`${k}: nobody is ${said}`); return ref(c); }
    const m = F.match({ name: p.name, nid: p.nid, sex: p.sex }, ix);
    if (m.to) return ref(m.to);
    if (m.how === 'new') { fresh.set(k, p.name); return { new: true, key: 'new:' + nameKey(p.name), name: p.name, sex: null, nid: null }; }
    questions.set(k, { key: k, ask: 'who', how: m.how, file: `${p.name}${p.nid ? ' #' + p.nid : ''}`, ours: m.options.slice(0, 4).map((c) => `${c.id || c.site_id} ${c.name}${c.nid ? ' #' + c.nid : ''}`) });
    return null;
  };
  return { find, questions, fresh };
}

export function compare({ db, sitePeople, season: key, file, leagues, sectionOf, baseline = {}, choices = {} }) {
  const S = seasonOf(db, key), who = people(db, sitePeople, choices), ops = [], asks = [], kept = [], news = [], base = {}, all = (q, ...v) => db.prepare(q).all(...v), nameOf = (id) => (db.prepare('SELECT name FROM people WHERE id = ?').get(Number(id) || 0) || { name: String(id) }).name;
  /** One fact: true when the file's value must be written. */
  const take = (k, f, ours, text) => {
    if (f == null) return false;
    const b = baseline[k];
    if (eq(f, ours)) { base[k] = f; return false; }
    if (choices[k] === 'ours') { base[k] = f; return false; }
    if (ours == null || choices[k] === 'file' || (b !== undefined && eq(ours, b))) { base[k] = f; news.push({ k, text, file: f, ours: ours ?? null }); return true; }
    if (b !== undefined && eq(f, b)) { base[k] = b; kept.push({ k, text, file: f, ours }); return false; }
    asks.push({ key: k, ask: 'value', text, file: f, ours, before: b ?? null }); return false;
  };
  const gone = (k, text, op) => { if (choices[k] === 'file') ops.push(op); else if (choices[k] !== 'ours') asks.push({ key: k, ask: 'gone', text }); };
  const pay = new Map(), rate = new Map(), note = (map, k, x) => { const h = map.get(k); if (h && !eq(h.v, x.v)) h.also = x.v; else if (!h) map.set(k, x); };

  for (const lg of Object.keys(file.leagues).filter((l) => !leagues || leagues.includes(l))) {
    const L = file.leagues[lg], sec = sectionOf(lg), seen = new Map(), teams = L.teams || [{ name: null, players: L.list }], sure = [], add = [], caps = [];
    const inn = new Map(all('SELECT u.person_id, u.pos, r.team_id, r.pos AS rpos, u.hold, t.name AS team FROM league_players u LEFT JOIN rosters r ON r.season_id = u.season_id AND r.league = u.league AND r.person_id = u.person_id AND r.removed_at IS NULL LEFT JOIN teams t ON t.id = r.team_id WHERE u.season_id = ? AND u.league = ?', S.id, lg).map((r) => [String(r.person_id), r]));
    for (const t of teams) {
      const T = t.name && teamIn(db, S.id, lg, t.name), old = t.name && !T && S.before && teamIn(db, S.before.id, lg, t.name), shown = T ? T.name : old ? old.name : t.name, tk = `${lg}|${F.fold(t.name || '')}`;
      if (t.name && t.state === 'no') { if (T) gone('team|' + tk, `${lg}: ${shown} does not come back`, { do: 'confirm', league: lg, team: shown, maybe: true }); else news.push({ k: 'team|' + tk, text: `${lg}: ${shown} does not come back (not loaded)`, skip: true }); for (const p of t.players) { const c = T && who.find(p); if (c) seen.set(c.key, shown); } continue; }
      if (t.name && !T) { ops.push({ do: 'team', league: lg, name: shown }); news.push({ k: 'team|' + tk, text: `${lg}: ${shown}${old ? '' : ' (a new team)'}`, file: 'team', ours: null }); }
      if (t.name) { const maybe = t.state !== 'yes'; if (take('sure|' + tk, maybe, T ? !!T.to_confirm : maybe ? null : false, `${lg}: ${shown} to confirm`)) sure.push({ do: 'confirm', league: lg, team: shown, maybe }); }
      const marked = [];
      for (const p of t.players) {
        const c = who.find(p); if (!c) continue;
        if (seen.has(c.key)) { asks.push({ key: `twice|${lg}|${c.key}`, ask: 'note', text: `${lg}: ${c.name} is there twice (${seen.get(c.key) || 'list'}, ${shown || 'list'}): the first counts` }); continue; }
        seen.set(c.key, shown);
        const o = inn.get(c.key), player = c.id ? { id: c.id, name: c.name } : c.site ? { site: c.site, name: c.name } : { new: true, name: c.name }, spot = { ...(shown ? { team: shown } : {}), pos: p.pos };
        const mine = o && (shown ? (o.team ? { team: o.team, pos: o.rpos } : null) : { pos: o.pos });
        const put = take(`on|${lg}|${c.key}`, spot, mine, `${lg}: ${c.name}${shown ? ' → ' + shown : ''}${p.pos === 'g' ? ' (G)' : ''}`);
        if (put) add.push({ do: 'on', league: lg, ...(shown ? { team: shown } : {}), player, pos: p.pos, ...(c.sex ? {} : { sex: p.sex }), ...(c.nid ? {} : { nid: p.nid }) });
        else if (c.id && ((!c.sex && p.sex) || (!c.nid && p.nid))) ops.push({ do: 'person', player, ...(c.sex ? {} : { sex: p.sex }), ...(c.nid ? {} : { nid: p.nid }) });
        if (c.sex && p.sex && c.sex !== p.sex) asks.push({ key: `sex|${c.key}`, ask: 'note', text: `${c.name}: ${p.sex} in the file, ${c.sex} here` });
        if (p.captain) marked.push(c);
        if (p.salary != null) note(pay, `salary|${sec}|${c.key}|${p.pos}`, { v: p.salary, c, player, pos: p.pos, league: lg });
        if (p.cote) note(rate, `rating|${c.key}|${p.pos}`, { v: p.cote, c, player, pos: p.pos });
      }
      if (marked.length) {
        const have = T ? [...inn].filter(([, r]) => r.team_id === T.id && r.hold === 'captain').map(([id]) => id).sort() : [], want = marked.map((c) => c.key).sort();
        if (take('captain|' + tk, want, have.length ? have : null, `${lg}: captain of ${shown}: ${marked.map((c) => c.name).join(', ')}${have.length ? ' (was ' + have.map(nameOf).join(', ') + ')' : ''}`)) {
          for (const id of have.filter((x) => !want.includes(x))) caps.push({ do: 'captain', league: lg, player: { id: Number(id) }, on: false });
          for (const c of marked.filter((x) => !have.includes(x.key))) caps.push({ do: 'captain', league: lg, player: c.id ? { id: c.id, name: c.name } : c.site ? { site: c.site, name: c.name } : { new: true, name: c.name } });
        }
      }
    }
    const lost = !who.questions.size;   // with an open "who is it", a missing player may be that one: say so only when all names are settled
    for (const [id, r] of inn) if (!seen.has(id)) { if (lost) gone(`gone|${lg}|${id}`, `${lg}: ${nameOf(id)}${r.team ? ' (' + r.team + ')' : ''} is not in the file`, { do: 'off', league: lg, player: { id: Number(id) }, out: true }); }
    ops.push(...sure, ...add, ...caps);
  }
  for (const [k, x] of pay) {
    const o = x.c.id && db.prepare('SELECT salary_s, salary_g FROM section_players WHERE season_id = ? AND section = ? AND person_id = ?').get(S.id, sectionOf(x.league), x.c.id), n = Number(choices[k]), had = o ? o[x.pos === 'g' ? 'salary_g' : 'salary_s'] : null;
    if (x.also != null && !choices[k] && had != null && eq(had, baseline[k])) { base[k] = had; continue; }   // settled the last time
    if (x.also != null && !choices[k]) { asks.push({ key: k, ask: 'two', text: `${x.c.name}: two salaries in the file, ${x.v} and ${x.also}`, ours: had }); continue; }
    if (Number.isFinite(n) && choices[k] !== '' && choices[k] != null) x.v = n;
    if (take(k, x.v, had, `${x.c.name}: salary${x.pos === 'g' ? ' (G)' : ''}`)) ops.push({ do: 'salary', league: x.league, player: x.player, pos: x.pos, value: x.v });
  }
  for (const [k, x] of rate) {
    const o = x.c.id && db.prepare('SELECT cote FROM ratings WHERE person_id = ? AND pos = ?').get(x.c.id, x.pos);
    if (x.also != null && !choices[k] && o && eq(o.cote, baseline[k])) { base[k] = o.cote; continue; }
    if (x.also != null && !choices[k]) { asks.push({ key: k, ask: 'two', text: `${x.c.name}: two ratings in the file, ${x.v} and ${x.also}` }); continue; }
    if (x.also != null && choices[k] !== 'file' && choices[k] !== 'ours') x.v = choices[k];
    if (take(k, x.v, o ? o.cote : null, `${x.c.name}: rating${x.pos === 'g' ? ' (G)' : ''}`)) ops.push({ do: 'rating', player: x.player, pos: x.pos, cote: x.v, salary: scale.salaryOf(x.v) });
  }
  return { ops, news, kept, asks: [...who.questions.values(), ...asks], fresh: [...who.fresh.values()], base };
}

/** The shirt numbers of the game sheets: only for a player who is on that very team in this season; a number already here stays unless asked. */
export function shirts({ db, sitePeople, season: key, list, leagues, choices = {}, baseline = {} }) {
  const S = seasonOf(db, key), who = people(db, sitePeople, choices), ops = [], news = [], asks = [], left = [], base = {};
  for (const p of list.filter((x) => !leagues || leagues.includes(x.league))) {
    const c = who.find(p), T = teamIn(db, S.id, p.league, p.team), r = c && c.id && T && db.prepare('SELECT jersey FROM rosters WHERE team_id = ? AND person_id = ? AND removed_at IS NULL').get(T.id, c.id), text = `${p.league}: ${p.name} (${p.team}) no. ${p.number}`, k = `number|${p.league}|${c ? c.key : nameKey(p.name)}`;
    if (!r) { left.push(text); continue; }
    if (eq(r.jersey, p.number)) { base[k] = p.number; continue; }
    if (r.jersey == null || choices[k] === 'file' || eq(r.jersey, baseline[k])) { base[k] = p.number; news.push({ k, text, file: p.number, ours: r.jersey }); ops.push({ do: 'number', league: p.league, player: { id: c.id, name: c.name }, value: p.number }); }
    else if (choices[k] !== 'ours' && !eq(p.number, baseline[k])) asks.push({ key: k, ask: 'value', text, file: p.number, ours: r.jersey });
  }
  return { ops, news, kept: [], asks, left, fresh: [], base };
}
