/* The draft, seen from any page (the admin's draft page, the big screen, the captains' view): small helpers over the state that
 * the Worker sends (tools/src/drafts.js, stateOf). No DOM. Read docs/draft.md. */
(function (root) {
  'use strict';
  var one = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };
  var team = function (s, id) { return one(s.teams, id) || { id: id, name: '?', abb: '?' }; };
  var player = function (s, id) { return id ? one(s.players, id) : null; };
  var pick = function (s, id) { return id ? one(s.picks, id) : null; };
  var current = function (s) { return pick(s, s.draft.current); };
  var used = function (k) { return !!(k.person_id || k.passed); };
  /* The picks that can still be made. None when the draft is at its end with turns left over (goesOn). */
  var open = function (s) { return s.draft.status === 'live' && !s.draft.current ? [] : s.picks.filter(function (k) { return !used(k); }); };
  /* The slots still to come after the current one, in order. */
  var upcoming = function (s) { return open(s).filter(function (k) { return k.id !== s.draft.current; }); };
  var made = function (s) { return s.picks.filter(function (k) { return k.person_id; }); };
  var pool = function (s) { return s.players.filter(function (p) { return !p.team_id && !p.left; }); };
  /* m, f, g: the three groups of a league list (men, women, goalies), in the admins' order. */
  var group = function (p) { return p.pos === 'g' ? 'g' : p.sex === 'f' ? 'f' : 'm'; };
  var count = function (list) { var n = { m: 0, f: 0, g: 0 }; list.forEach(function (p) { n[group(p)]++; }); return n; };
  var byName = function (a, b) { return a.name.localeCompare(b.name, 'fr'); };
  var bySalary = function (a, b) { return (b.salary == null ? -1 : b.salary) - (a.salary == null ? -1 : a.salary) || byName(a, b); };
  var roster = function (s, id) {
    var o = { m: 0, f: 1, g: 2 }, h = function (p) { return p.hold === 'captain' ? 0 : p.hold === 'protected' ? 1 : 2; };   // the captain (the owner of the team) first, then the protected players
    return s.players.filter(function (p) { return p.team_id === id; }).sort(function (a, b) { return h(a) - h(b) || o[group(a)] - o[group(b)] || bySalary(a, b); });
  };
  /* What a team's players cost, and how many have no salary yet. */
  var payroll = function (list) { var t = 0, no = 0; list.forEach(function (p) { if (p.salary == null) no++; else t += p.salary; }); return { total: Math.round(t * 100) / 100, missing: no }; };
  var points = function (p) { return p.last && p.pos !== 'g' ? p.last.p : -1; };
  /* Seconds left on the clock (negative: over time), or null without a clock. got: Date.now() when the state arrived. */
  var clock = function (s, got) {
    var d = s.draft; if (!d.pick_seconds || d.status !== 'live' || d.reveal || !d.current) return null;
    if (!d.clock_at) return d.clock_left == null ? d.pick_seconds : d.clock_left;
    return Math.round(d.pick_seconds - (s.now - d.clock_at) - (Date.now() - got) / 1000);
  };
  var mmss = function (n) { var a = Math.abs(n); return (n < 0 ? '+' : '') + Math.floor(a / 60) + ':' + ('0' + a % 60).slice(-2); };
  /* Slots of a team before its next turn: 0 = now, null = none left. */
  var turnIn = function (s, id) { var c = current(s); if (!c) return null; if (c.team_id === id) return 0; var u = upcoming(s); for (var i = 0; i < u.length; i++) if (u[i].team_id === id) return i + 1; return null; };
  /* What each side of a trade gives: [{ team, to, players: [player], slots: [slot] }, …] (side a, then side b). */
  var trade = function (s, x) {
    var f = function (from, to, ps, ks) { return { team: team(s, from), to: team(s, to), players: ps.map(function (id) { return player(s, id) || { id: id, name: '?' }; }), slots: ks.map(function (id) { return pick(s, id); }).filter(Boolean) }; };
    return [f(x.a, x.b, x.a_players, x.a_slots), f(x.b, x.a, x.b_players, x.b_slots)];
  };
  /* What happened, newest first: the picks, the passed turns and the trades in one list (owner, 2026-12-25), so a few actions in
   * a row stay clear. { trade } or { pick }. The same second: the later pick first, a trade after the pick it follows. */
  var events = function (s) {
    var out = s.picks.filter(used).map(function (k) { return { at: k.at || 0, no: k.no, pick: k }; }).concat(s.trades.map(function (x) { return { at: x.at || 0, no: 1e6 + x.id, trade: x }; }));
    return out.sort(function (a, b) { return b.at - a.at || b.no - a.no; });
  };
  /* How many a team can have: the men and women of the league's rules (null: no rule), and one goalie when both are set. */
  var most = function (s) { var r = s.rules || {}, m = r.m == null ? null : r.m, f = r.f == null ? null : r.f; return { m: m, f: f, g: m == null || f == null ? null : 1 }; };
  var SEXES = ['m', 'f', 'g'], kind = function (p) { return p.pos === 'g' ? 'g' : p.sex; };   // kind: null when we do not know the sex, then the player does not count
  var tally = function (list) { var n = { m: 0, f: 0, g: 0 }; list.forEach(function (p) { if (n[kind(p)] != null) n[kind(p)]++; }); return n; };
  /* The league's rules on a list of players: [{ k: 'cap', total, over }, { k: 'm' | 'f' | 'g', n, max }, { k: 'short', m, f, g, left },
   * { k: 'finish', left, min, room }]. left = the picks the team still has (null: not known).
   * free = the players nobody has: with them, "finish" says that the cheapest players the team can still end with cost more than what it has
   * left under the cap, so it could never end under it (owner, 2026-12-28). */
  var cheapest = function (max, need, left, free) {
    var sum = 0, take = function (l, n) { l.map(function (p) { return p.salary || 0; }).sort(function (a, b) { return a - b; }).slice(0, Math.max(0, n)).forEach(function (v) { sum += v; }); };
    SEXES.forEach(function (g) { take(free.filter(function (p) { return kind(p) === g; }), need[g]); });
    take(free.filter(function (p) { return max[kind(p)] == null; }), left - need.m - need.f - need.g);   // the others: a group with no rule
    return Math.round(sum * 100) / 100;
  };
  var issues = function (s, list, left, free) {
    var out = [], max = most(s), pay = payroll(list).total, need = {}, n = tally(list);
    if (s.cap != null && pay > s.cap) out.push({ k: 'cap', total: pay, over: Math.round((pay - s.cap) * 100) / 100 });
    SEXES.forEach(function (g) {
      if (max[g] != null && n[g] > max[g]) out.push({ k: g, n: n[g], max: max[g] });
      need[g] = max[g] == null ? 0 : Math.max(0, max[g] - n[g]);
    });
    if (left != null && need.m + need.f + need.g > left) out.push({ k: 'short', m: need.m, f: need.f, g: need.g, left: left });
    else if (left && free && s.cap != null && pay <= s.cap) { var min = cheapest(max, need, left, free); if (pay + min > s.cap) out.push({ k: 'finish', left: left, min: min, room: Math.round((s.cap - pay) * 100) / 100 }); }
    return out;
  };
  /* The hard limit (owner, 2026-12-28: "you can't pick an extra male player once you have your 4 … same things for females, same things for goalie …
   * that's just not an option"): the teams that a change gives one man, woman or goalie too many. Nobody can pick over it, the presenter and the
   * admins included. moves: { person: team or null }. A team that was over already counts only when it gets worse. */
  var tooMany = function (s, moves) {
    var max = most(s), has = function (id) { return Object.prototype.hasOwnProperty.call(moves, id); };
    return s.teams.map(function (tm) {
      var a = tally(s.players.filter(function (p) { return p.team_id === tm.id; })), b = tally(s.players.filter(function (p) { return (has(p.id) ? moves[p.id] : p.team_id) === tm.id; }));
      return { team: tm, issues: SEXES.filter(function (g) { return max[g] != null && b[g] > max[g] && b[g] > a[g]; }).map(function (g) { return { k: g, n: b[g], max: max[g] }; }) };
    }).filter(function (x) { return x.issues.length; });
  };
  var full = function (s, id, tm) { var m = {}; m[id] = tm; return tooMany(s, m).length > 0; };
  /* Can one of the picks left still get a player? No player left, or only players that no team can take: the draft is at its end, like after the last
   * pick (owner, 2026-12-28: "if no players left? we go to conclusion"). The Worker asks it for each state, so a late player opens the turns again. */
  var goesOn = function (s) { var free = pool(s), seen = {}; return s.picks.some(function (k) { if (used(k) || seen[k.team_id]) return false; seen[k.team_id] = 1; return free.some(function (p) { return !full(s, p.id, k.team_id); }); }); };
  /* The same rules after a change that is not made yet. moves: { person: team or null }, slots: { pick: new team }, usedId: the pick it uses.
   * Answers one line per team that changes and breaks a rule: [{ team, issues }]. */
  var after = function (s, moves, slots, usedId) {
    var ids = {}, has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); }, open = s.picks.filter(function (k) { return !used(k) && k.id !== usedId; }), free = s.players.filter(function (p) { return !p.left && !(has(moves, p.id) ? moves[p.id] : p.team_id); });
    s.players.forEach(function (p) { if (has(moves, p.id) && moves[p.id] !== p.team_id) { if (p.team_id) ids[p.team_id] = 1; if (moves[p.id]) ids[moves[p.id]] = 1; } });
    s.picks.forEach(function (k) { if (has(slots, k.id)) { ids[k.team_id] = 1; ids[slots[k.id]] = 1; } });
    return Object.keys(ids).map(Number).map(function (id) {
      var list = s.players.filter(function (p) { return (has(moves, p.id) ? moves[p.id] : p.team_id) === id; }), left = open.filter(function (k) { return (has(slots, k.id) ? slots[k.id] : k.team_id) === id; }).length;
      return { team: team(s, id), issues: issues(s, list, s.picks.length ? left : null, free) };
    }).filter(function (x) { return x.issues.length; });
  };
  /* What stops a captain (owner, 2026-12-28: "they shouldn't be able to create an invalid team"): the rules this pick breaks in this team, [] = a
   * valid pick. The cap and the number of men, women and goalies are always strict. The two others look ahead, so they count only when the pick
   * makes them worse: a team that has too few picks left can still take the player it misses. An admin or the presenter can go over the cap,
   * with a warning, never over the number (tooMany). */
  var would = function (s, id, tm, pickId) { var m = {}; m[id] = tm; var x = after(s, m, {}, pickId).filter(function (y) { return y.team.id === tm; })[0]; return x ? x.issues : []; };
  var breaks = function (s, id, tm, pickId) {
    var now = would(s, id, tm, pickId); if (!now.length) return now;
    var left = s.picks.filter(function (k) { return !used(k) && k.team_id === tm; }).length, size = function (x) { return x.k === 'short' ? x.m + x.f + x.g - x.left : x.k === 'finish' ? x.min - x.room : x.n - x.max; }, was = {};
    issues(s, roster(s, tm), left, pool(s)).forEach(function (x) { was[x.k] = size(x); });
    return now.filter(function (x) { return x.k === 'cap' || was[x.k] == null || size(x) > was[x.k] + .001; });
  };
  /* A trade must be balanced: each team gives as many things (players and coming picks together) as it gets, so every team ends with the same
   * number of players. And never a captain (owner, 2026-12-28). x: { a, b, a_players, b_players, a_slots, b_slots }. */
  var sizes = function (x) { return [x.a_players.length + x.a_slots.length, x.b_players.length + x.b_slots.length]; };
  var balanced = function (x) { var n = sizes(x); return n[0] > 0 && n[0] === n[1]; };
  var tradable = function (s, id) { return roster(s, id).filter(function (p) { return p.hold !== 'captain'; }); };
  /* The most trades a team can take part in (s.max_trades, a rule of the league; owner, 2026-12-31). null = no limit. */
  var tradesOf = function (s, id) { return s.trades.filter(function (x) { return x.a === id || x.b === id; }).length; };
  var canTrade = function (s, id) { return s.max_trades == null || tradesOf(s, id) < s.max_trades; };
  var gaa = function (x) { return x.gp ? x.ga / x.gp : null; };   // goals against per game; never a save percentage: the shots are not recorded well (owner, 2026-12-26)
  /* The NBHPA level as a number, lower is stronger: H8 = 8, W7+ = 6.5. Only on the scale of the group (H or W). */
  var level = function (p) { var m = /^([A-Z])(\d+)(\+?)$/.exec(p.rank || ''); return m && m[1] === (p.sex === 'f' ? 'W' : 'H') ? Number(m[2]) - (m[3] ? .5 : 0) : null; };
  root.LDDraftCore = { level: level, one: one, team: team, player: player, pick: pick, current: current, used: used, open: open, goesOn: goesOn, upcoming: upcoming, made: made, pool: pool, group: group, count: count, byName: byName, bySalary: bySalary,
    roster: roster, payroll: payroll, points: points, clock: clock, mmss: mmss, turnIn: turnIn, trade: trade, events: events, issues: issues, after: after, would: would, breaks: breaks, tooMany: tooMany, full: full, sizes: sizes, balanced: balanced, tradable: tradable, tradesOf: tradesOf, canTrade: canTrade, gaa: gaa };
})(typeof window !== 'undefined' ? window : globalThis);
