/* The engine of the simulation (owner, 2026-12-27): one captain plays every role, alone, on their own device. Nothing here talks to the
 * server. No DOM. Read docs/draft.md "The simulation". Only app.js of this folder uses it (owner, 2026-12-28; tools/sim/CLAUDE.md).
 * A simulation is { mode: 'one' | 'all', team, order: [[round, team, first owner or 0]], acts }, small enough for localStorage. The state of
 * the draft is always made again from the real one and the list of steps (acts), so "Annuler" is: one step less. Steps: ['p', player, 1 when
 * the page chose, why] and ['t', team a, team b, its players, b's players, a's picks, b's picks]. */
(function (root) {
  'use strict';
  var K = root.LDDraftCore, GROUPS = ['m', 'f', 'g'];
  /* How many of each group a full team has: the league's rule and one goalie. Without a rule: null (no limit). */
  var full = function (s, g) { return g === 'g' ? 1 : s.rules[g]; };
  /* The picks that a team needs to be complete; without the league's rules, its share of the players. */
  var wanted = function (s, tm) {
    var have = K.roster(s, tm.id).length;
    if (s.rules.m == null || s.rules.f == null) return Math.ceil(K.pool(s).length / s.teams.length);
    return Math.max(0, s.rules.m + s.rules.f + 1 - have);
  };
  /* The round goes from the last team to the first: as the league set it (s.up, only the directions: tools/src/sim.js), else a snake. */
  var back = function (s, r) { return s.up && s.up[r] != null ? !!s.up[r] : r % 2 === 0; };
  var snake = function (s) { return Object.keys(s.up || {}).every(function (r) { return !!s.up[r] === (r % 2 === 0); }); };
  /* The order of a simulation: the teams are drawn at random **each time**, because the league draws them on the night (owner, 2026-12-27).
   * The real order and the picks already traded are never known here (owner, 2026-12-28): each team gets the picks it needs. Never more
   * picks than players. */
  var order = function (s, rnd) {
    var list = s.teams.map(function (tm) { return { id: tm.id, x: (rnd || Math.random)(), n: wanted(s, tm) }; }).sort(function (a, b) { return a.x - b.x; }), out = [], left = K.pool(s).length;
    for (var r = 1; r <= 99 && list.some(function (z) { return z.n >= r; }); r++) (back(s, r) ? list.slice().reverse() : list).forEach(function (z) { if (z.n >= r && left-- > 0) out.push([r, z.id, 0]); });
    return out;
  };
  /* The draft after the steps. A step that is not possible any more (the admins changed the list) ends the replay: sim.acts keeps what was
   * played. show: the last pick is on the big screen. */
  var build = function (real, sim, show) {
    var s = JSON.parse(JSON.stringify(real)), d = s.draft, i, a, cur, open = function () { return s.picks.filter(function (k) { return !K.used(k); })[0] || null; };
    d.status = 'live'; d.pick_seconds = d.clock_at = d.clock_left = d.reveal = d.announce = null; d.picks_on = true; d.sub = null;
    s.picks = sim.order.map(function (k, n) { return { id: n + 1, no: n + 1, round: k[0], team_id: k[1], orig_team: k[2] || null, person_id: null, passed: false, at: null }; });
    s.trades = [];
    for (i = 0; i < sim.acts.length; i++) {
      a = sim.acts[i]; cur = open();
      if (a[0] === 'p') {
        var p = K.player(s, a[1]); if (!cur || !p || p.team_id || p.left) break;
        cur.person_id = p.id; cur.at = i + 1; p.team_id = cur.team_id; if (show && i === sim.acts.length - 1) d.reveal = cur.id;
      } else {
        var from = function (tm) { return function (id) { var q = K.player(s, id); return !!q && q.team_id === tm; }; }, has = function (tm) { return function (id) { var k = K.pick(s, id); return !!k && !K.used(k) && k.team_id === tm; }; };
        if (!a[3].every(from(a[1])) || !a[4].every(from(a[2])) || !a[5].every(has(a[1])) || !a[6].every(has(a[2]))) break;
        var give = function (ps, ks, to) { ps.forEach(function (id) { K.player(s, id).team_id = to; }); ks.forEach(function (id) { var k = K.pick(s, id), first = k.orig_team || k.team_id; k.team_id = to; k.orig_team = first === to ? null : first; }); };
        give(a[3], a[5], a[2]); give(a[4], a[6], a[1]);
        s.trades.push({ id: i + 1, a: a[1], b: a[2], at: i + 1, a_players: a[3], b_players: a[4], a_slots: a[5], b_slots: a[6] });
      }
    }
    sim.acts.length = i;
    s.teams.forEach(function (tm) { tm.pay = K.payroll(s.players.filter(function (p) { return p.team_id === tm.id; })); });
    cur = K.pool(s).length ? open() : null; d.current = cur ? cur.id : null; if (!cur && !d.reveal) d.status = 'done';
    return s;
  };
  /* Whose choice it is now: the captain's, or the page's. */
  var mine = function (s, sim) { var c = K.current(s); return !!c && !s.draft.reveal && (sim.mode === 'all' || c.team_id === sim.team); };
  /* ---------- what makes a good pick, declared (owner, 2026-12-27): change a weight here, nothing else ----------
   * The stats of a player are one number: their value (100 = an average player), made by the server from the careers (src/careers.js). */
  /* PICK: what counts between two players. salary: 1M more; stats: from the worst numbers to the best ones; rare: the last ones at this
   * salary in their group before the next turn; luck: so two simulations are never the same (the same for a group at one salary, so
   * **at the same salary the best stats always win**; owner, 2026-12-27). spare: for each player still
   * missing, how much less than the usual price a team thinks it can pay later: bold in the first rounds, careful in the last ones.
   * few: rare = as many players as this part of the teams that pick before the next turn. */
  var PICK = { salary: 1, stats: 1.2, rare: .8, luck: 1.5, spare: .03, few: .5 };
  var NONE = { seasons: [], who: {}, rule: { min: 3 }, leagues: {} }, DATA = NONE, GEN = 0, memo = {};
  /* The careers of the players, as /api/public/sim gives them (tools/src/sim.js): { seasons, who, rule, leagues }. */
  var use = function (d) { DATA = d && d.who ? d : NONE; GEN++; };
  /* Every player's marks: { v: their value or null, place: their rank in their group, 1 = the best value (null: no value), score: 0 to 1, their place as a part of the group (0 = no value), few: their games when
   * there are not enough of them, num: the numbers as they are, at their position, every season together, playoffs too: { val, gp, pts, gaa, win, at: the newest season with games, 0 = the last one } }. */
  var marks = function (s) {
    var key = [s.draft.id, s.draft.rev, s.players.length, GEN].join(); if (memo.key === key) return memo.out; var out = {};
    s.players.forEach(function (p) {
      var w = DATA.who[p.id], z = p.pos === 'g', gp = 0, got = 0, win = 0, at = null;
      (w ? w.rows : []).forEach(function (r) { if (r[2] !== p.pos) return; gp += r[6]; got += z ? r[10] : r[9]; win += z ? r[7] : 0; if (at == null || r[0] < at) at = r[0]; });
      var v = w ? w.v[p.pos] : null; if (v == null) v = null;
      out[p.id] = { v: v, place: null, score: 0, few: gp && gp < DATA.rule.min ? gp : 0, num: gp ? { val: v, at: at, gp: gp, pts: z ? null : got / gp, gaa: z ? got / gp : null, win: z ? win / gp : null } : {} };
    });
    GROUPS.forEach(function (g) {
      var l = s.players.filter(function (p) { return !p.left && K.group(p) === g && out[p.id].v != null; }).map(function (p) { return out[p.id]; });
      l.forEach(function (m) { var lo = 0, eq = 0; l.forEach(function (y) { if (y.v < m.v) lo++; else if (y.v === m.v) eq++; }); m.place = l.length - lo - eq + 1; m.score = (lo + (eq + 1) / 2) / (l.length + 1); });
    });
    memo = { key: key, out: out }; return out;
  };
  var round = function (v) { return Math.round(v * 100) / 100; };
  /* The players that the team on the clock can take, the best first: [{ p, worth, why: [[key, value, number], …] }]. In a group that the team
   * needs, with enough left under the cap for the players still missing. Nobody fits: the ones who break the cap the least. */
  var ranked = function (s, rnd) {
    var cur = K.current(s), pool = K.pool(s); if (!cur || !pool.length) return [];
    var list = K.roster(s, cur.team_id), n = K.count(list), slots = s.picks.filter(function (k) { return !K.used(k); }), left = slots.filter(function (k) { return k.team_id === cur.team_id; }).length, need = {}, total = 0;
    GROUPS.forEach(function (g) { var f = full(s, g); need[g] = f == null ? null : Math.max(0, f - n[g]); total += need[g] || 0; });
    var by = function (f) { var x = pool.filter(f); return x.length ? x : null; };
    var fits = (total >= left ? by(function (p) { return need[K.group(p)] > 0; }) : null) || by(function (p) { return need[K.group(p)] !== 0; }) || by(function (p) { return p.pos !== 'g'; }) || pool;
    var can = fits.filter(function (p) { return !K.full(s, p.id, cur.team_id); }); if (can.length) fits = can;
    var legal = fits.filter(function (p) { return !K.breaks(s, p.id, cur.team_id, cur.id).length; }); if (legal.length) fits = legal;   // the rules a captain cannot break on the night (owner, 2026-12-28)
    // what the players still missing will cost: the usual price of what is left in each group
    var mean = function (l) { var k = l.filter(function (p) { return p.salary != null; }); return k.length ? k.reduce(function (a, p) { return a + p.salary; }, 0) / k.length : 0; }, usual = {}; GROUPS.forEach(function (g) { usual[g] = mean(pool.filter(function (p) { return K.group(p) === g; })); });
    var all = mean(pool), room = s.cap == null ? null : s.cap - K.payroll(list).total, later = function (p) { var sum = 0, m = 0; GROUPS.forEach(function (g) { var q = Math.max(0, (need[g] || 0) - (K.group(p) === g ? 1 : 0)); m += q; sum += q * usual[g]; }); return sum + Math.max(0, left - 1 - m) * all; };
    var over = function (p) { return room == null ? 0 : (p.salary || 0) + later(p) * Math.max(.5, 1 - PICK.spare * (left - 1)) - room; }, ok = fits.filter(function (p) { return over(p) <= 0; }), mk = marks(s), good = function (p) { return mk[p.id].score; };
    if (!ok.length) return fits.map(function (p) { return { p: p, worth: -over(p), why: why(p) }; }).sort(function (a, b) { return b.worth - a.worth || good(b.p) - good(a.p); });
    // the teams that need the same group before this team comes back
    var next = slots.slice(1), i = next.findIndex(function (k) { return k.team_id === cur.team_id; }), before = {}, rivals = {}; (i < 0 ? [] : next.slice(0, i)).forEach(function (k) { before[k.team_id] = 1; });
    GROUPS.forEach(function (g) { rivals[g] = Object.keys(before).filter(function (id) { var f = full(s, g); return f == null || K.count(K.roster(s, Number(id)))[g] < f; }).length; });
    var same = function (p) { return K.group(p) + p.salary; }, tier = {};
    ok.forEach(function (p) { var k = same(p), g = K.group(p); if (!tier[k]) { var c = pool.filter(function (q) { return K.group(q) === g && q.salary >= p.salary; }).length; tier[k] = { n: c, rare: p.salary != null && p.salary > usual[g] && c <= rivals[g] * PICK.few, luck: rnd ? rnd() : 0 }; } });
    function why(p) {
      var g = K.group(p), out = [], z = tier && tier[same(p)], m = mk[p.id], top = pool.filter(function (q) { return K.group(q) === g && q.salary > p.salary; }).length === 0, up = s.players.filter(function (q) { return K.group(q) === g && q.salary === p.salary + 1; });
      if (z && z.rare) out.push(['rare', p.salary, z.n]); else if (top && p.salary != null) out.push(['top', p.salary, 0]);
      if (m.v != null) { if (m.score >= .7) out.push(['val', m.v, 0]); out.push([g === 'g' ? 'gaa' : 'pts', round(g === 'g' ? m.num.gaa : m.num.pts), m.num.gp]); }
      if (up.length > 1 && m.v != null && good(p) > .6 && good(p) > up.reduce(function (a, q) { return a + good(q); }, 0) / up.length) out.push(['deal', p.salary + 1, 0]);
      if (m.v == null) out.push(m.few ? ['few', m.few, 0] : ['none', 0, 0]);
      if (room != null && left > 1) out.push(['room', round((room - (p.salary || 0)) / (left - 1)), left - 1]);
      return out;
    }
    var worth = function (p) { var g = K.group(p), z = tier[same(p)]; return PICK.salary * ((p.salary == null ? usual[g] - 1 : p.salary) - usual[g] * .5) + PICK.stats * (good(p) - .5) + (z.rare ? PICK.rare : 0) + PICK.luck * z.luck; };   // against the others of the same group: goalies and women do not all go last
    return ok.map(function (p) { return { p: p, worth: worth(p), why: why(p) }; }).sort(function (a, b) { return b.worth - a.worth || good(b.p) - good(a.p); });
  };
  /* What the page picks for a team: { p, why }, or null when no player is left. */
  var choose = function (s, rnd) { return ranked(s, rnd || Math.random)[0] || null; };
  /* What the captain could pick: the best one of each group that the team needs, no luck in it. */
  var suggest = function (s) { var had = {}; return ranked(s).filter(function (x) { var g = K.group(x.p); if (had[g]) return false; had[g] = 1; return true; }); };
  /* One step back: the last thing the captain did, with what the page chose after it. False: nothing to take back. */
  var canUndo = function (sim) { return sim.acts.some(function (a) { return !a[2] || a[0] === 't'; }); };
  var undo = function (sim) { if (!canUndo(sim)) return false; for (var a = sim.acts.pop(); a[0] === 'p' && a[2]; a = sim.acts.pop()); return true; };
  root.LDDraftSim = { PICK: PICK, use: use, marks: marks, wanted: wanted, snake: snake, order: order, build: build, mine: mine, ranked: ranked, choose: choose, suggest: suggest, canUndo: canUndo, undo: undo };
})(typeof window !== 'undefined' ? window : globalThis);
