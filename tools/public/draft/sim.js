/* The simulation of a draft ("Simulation" in the captains' view, owner, 2026-12-27): one captain plays every role, alone, on their own
 * device. Nothing here talks to the server. No DOM. Read docs/draft.md "The simulation".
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
  /* The direction of each round in the saved order of the league: { round: true when it goes from the last team to the first }. No order
   * yet: a snake (null). A round goes up when more of its pairs of teams are in the reverse order of round 1. */
  var ups = function (s) {
    if (!s.picks.length) return null; var by = {}, out = {}; s.picks.forEach(function (k) { (by[k.round] = by[k.round] || []).push(k.orig_team || k.team_id); });
    var keys = Object.keys(by).map(Number).sort(function (a, b) { return a - b; }), one = by[keys[0]];
    keys.forEach(function (r) { var c = 0, at = by[r].map(function (id) { return one.indexOf(id); }).filter(function (x) { return x >= 0; }); at.forEach(function (x, n) { at.slice(n + 1).forEach(function (y) { c += y < x ? 1 : y > x ? -1 : 0; }); }); out[r] = c > 0; });
    return out;
  };
  var snake = function (s) { var u = ups(s); return !u || Object.keys(u).every(function (r) { return u[r] === (r % 2 === 0); }); };
  /* The order of a simulation: the teams are drawn at random **each time**, because the league draws them on the night; the directions of
   * the rounds are those of the real draft, a snake when it has no order yet (owner, 2026-12-27). With an order: the same picks per round,
   * and a pick that was traded before the draft stays with the team that got it. Never more picks than players. */
  var order = function (s, rnd) {
    var list = s.teams.map(function (tm) { return { id: tm.id, x: (rnd || Math.random)(), n: wanted(s, tm) }; }).sort(function (a, b) { return a.x - b.x; }), out = [], left = K.pool(s).length, u = ups(s);
    if (u) {
      Object.keys(u).map(Number).sort(function (a, b) { return a - b; }).forEach(function (r) {
        var l = s.picks.filter(function (k) { return k.round === r; }); (u[r] ? list.slice().reverse() : list).forEach(function (z) { l.forEach(function (k) { if ((k.orig_team || k.team_id) === z.id) out.push([r, k.team_id, k.orig_team || 0]); }); });
      });
      return out;
    }
    for (var r = 1; r <= 99 && list.some(function (z) { return z.n >= r; }); r++) (r % 2 ? list : list.slice().reverse()).forEach(function (z) { if (z.n >= r && left-- > 0) out.push([r, z.id, 0]); });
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
  /* ---------- what makes a good pick, declared (owner, 2026-12-27): change a weight or add a line here, nothing else ----------
   * FORMAT: how many players a side in each league of the stats. The games in the format of this draft count for 1, the others for OTHER.
   * PAST: a game of an older season (Rétro and Draft only, data/past, the newest first) counts for this part of a game of last season
   * (owner, 2026-12-27: a rank "based on their data for that type of activity"). Points and goals against are compared with the average of
   * their league first: two points a game are not worth the same everywhere.
   * METRICS: the numbers of a player against everybody of their group. of: the groups; w: the weight; low: a small number is good; min: games
   * needed; get: [total, games] for a number per game, or [value]; say: the number to show when it is not that one. No number: the middle, and no game at all: last at that salary. Not here (owner, 2026-12-27): the last five games, the NBHPA rank. The shots and the save percentage never count here:
   * they are not recorded well (owner, 2026-12-26). The key is also the text that says why (y_<key> in draft.js). */
  var FORMAT = { retro: 4, '4v4-b': 4, draft: 3, 'draft-recre': 3, vintage: 3, '3v3-a': 3, '3v3-b': 3 }, OTHER = .5, PAST = [.5, .35, .25], MIN = 3;   // MIN: games, every league and season, to have a rank (owner, 2026-12-27): one big night is not a rank
  var METRICS = [
    { k: 'pts', of: 'mf', w: 4, get: function (f) { return [f.xs, f.ws]; }, say: function (f) { return f.p / f.gp; } },      // points per game, every league and season
    { k: 'ptsPo', of: 'mf', w: 1, min: 2, get: function (f) { return [f.xPo, f.nPo]; }, say: function (f) { return f.pPo / f.nPo; } },   // the playoffs
    { k: 'gaa', of: 'g', w: 4, low: true, get: function (f) { return [f.xs, f.ws]; }, say: function (f) { return f.ga / f.gp; } },   // goals against per game
    { k: 'gaaPo', of: 'g', w: 1, min: 2, low: true, get: function (f) { return [f.xPo, f.nPo]; }, say: function (f) { return f.gaPo / f.nPo; } },
    { k: 'win', of: 'g', w: 2, get: function (f) { return [f.xw, f.ws]; }, say: function (f) { return f.w / f.gp; } },
    { k: 'gp', of: 'mfg', w: .5, get: function (f) { return f.gp ? [f.gp] : null; } }           // somebody who plays a lot
  ];
  /* PICK: what counts between two players. salary: 1M more; stats: from the worst numbers to the best ones; rare: the last ones at this
   * salary in their group before the next turn; luck: so two simulations are never the same (the same for a group at one salary, so
   * **at the same salary the best stats always win**; owner, 2026-12-27). spare: for each player still
   * missing, how much less than the usual price a team thinks it can pay later: bold in the first rounds, careful in the last ones.
   * few: rare = as many players as this part of the teams that pick before the next turn. */
  var PICK = { salary: 1, stats: 1.2, rare: .8, luck: 1.5, spare: .03, few: .5 };
  var STATS = null, AVG = {}, memo = {};   // STATS: data/player-stats.json, given by the page when it is there; without it, the line of last season
  /* The NBHPA level as a number, lower is stronger: H8 = 8, W7+ = 6.5. Only on the scale of the group (H or W). */
  var level = function (p) { var m = /^([A-Z])(\d+)(\+?)$/.exec(p.rank || ''); return m && m[1] === (p.sex === 'f' ? 'W' : 'H') ? Number(m[2]) - (m[3] ? .5 : 0) : null; };
  /* The average of each league and season, per player and game: { league: [points, goals against] }; "<league> 0" is the newest older season. */
  var use = function (d) {
    var z = {}, one = function (k, sk, gk) { var o = z[k] = z[k] || [0, 0, 0, 0]; if (sk) { o[0] += sk.p; o[1] += sk.gp; } if (gk) { o[2] += gk.ga; o[3] += gk.gp; } };
    Object.keys(d.who).forEach(function (id) { d.who[id].st.forEach(function (x) { one(x[0], x[2], x[3]); }); });
    (d.past || []).forEach(function (y, i) { Object.keys(y.who).forEach(function (id) { y.who[id].forEach(function (x) { one(x[0] + ' ' + i, x[1], x[2]); }); }); });
    AVG = {}; Object.keys(z).forEach(function (k) { AVG[k] = [z[k][1] ? z[k][0] / z[k][1] : 0, z[k][3] ? z[k][2] / z[k][3] : 0]; }); STATS = d;
  };
  var facts = function (p, slug) {
    var g = p.pos === 'g', against = function (v, lg) { var a = AVG[lg] && AVG[lg][g ? 1 : 0]; return a ? v / a : v; }, part = function (lg) { return !FORMAT[lg] || !FORMAT[slug] || FORMAT[lg] === FORMAT[slug] ? 1 : OTHER; }, w = STATS && STATS.who[p.site_id], f = { gp: 0, p: 0, ga: 0, w: 0, xs: 0, ws: 0, xw: 0, at: null }, log = w ? w.log.filter(function (x) { return x[7] === p.pos; }) : [];
    // f.at: the newest season with games, 0 = last season, 1 = the one before, …
    var add = function (lg, x, i) {
      if (!x || !x.gp) return; ['gp', 'p', 'ga', 'w'].forEach(function (k) { f[k] += x[k] || 0; }); var n = part(lg) * (i ? PAST[i - 1] || 0 : 1);
      f.xs += n * against((g ? x.ga : x.p) || 0, i ? lg + ' ' + (i - 1) : lg); f.ws += n * x.gp; f.xw += n * (x.w || 0); if (f.at == null) f.at = i;
    };
    (w ? w.st.map(function (x) { return [x[0], x[g ? 3 : 2]]; }) : p.last ? [[p.last.league, p.last]] : []).forEach(function (y) { add(y[0], y[1], 0); });
    (STATS && STATS.past || []).forEach(function (y, i) { (y.who[p.site_id] || []).forEach(function (x) { add(x[0], x[g ? 2 : 1], i + 1); }); });
    var po = log.filter(function (x) { return x[2]; }), got = function (x) { return g ? x[8] : x[8] + x[9]; }; f.nPo = po.length; f[g ? 'gaPo' : 'pPo'] = po.reduce(function (a, x) { return a + got(x); }, 0); f.xPo = po.reduce(function (a, x) { return a + against(got(x), x[0]); }, 0);
    return f;
  };
  /* Every player's marks: { place: their stats rank in their group, 1 = the best (null: no stats), score: 0 to 1 (0 = no stats), by: { metric: { at: 0 to 1, v: the number, n: games, place, of: how many have it } },
   * num: the numbers as they are, for the page (no minimum), every season together: { gp, pts, po (last season only), gaa, win, at: the newest season with games, 0 = last season } }. Two games more at the middle of the
   * group, so one good night does not make the best player. */
  var marks = function (s) {
    var key = [s.draft.id, s.draft.rev, s.players.length, !!STATS].join(); if (memo.key === key) return memo.out;
    var out = {}, sum = {}; s.players.forEach(function (p) { out[p.id] = { score: 0, place: null, by: {}, num: {} }; sum[p.id] = [0, 0]; });
    GROUPS.forEach(function (g) {
      var l = s.players.filter(function (p) { return !p.left && K.group(p) === g; }).map(function (p) { return { id: p.id, f: facts(p, s.league.slug) }; }).filter(function (o) { var f = o.f, z = g === 'g'; if (f.gp) out[o.id].num = { at: f.at, gp: f.gp, pts: z ? null : f.p / f.gp, po: f.nPo ? (z ? f.gaPo : f.pPo) / f.nPo : null, gaa: z ? f.ga / f.gp : null, win: z ? f.w / f.gp : null }; if (o.f.gp && o.f.gp < MIN) out[o.id].few = o.f.gp; return o.f.gp >= MIN; });
      METRICS.filter(function (m) { return m.of.indexOf(g) >= 0; }).forEach(function (m) {
        var x = l.map(function (o) { var v = m.get(o.f); return v && (v.length < 2 || v[1] >= (m.min || 1)) ? { id: o.id, t: v[0], n: v[1], say: m.say ? m.say(o.f) : null, gp: m.k === 'pts' || m.k === 'gaa' ? o.f.gp : v[1] } : null; }).filter(Boolean), tot = function (k) { return x.reduce(function (a, o) { return a + (o[k] || 0); }, 0); }, mid = tot('n') ? tot('t') / tot('n') : 0;
        x.forEach(function (o) { o.v = o.n == null ? o.t : o.t / o.n; o.c = (o.n == null ? o.t : (o.t + 2 * mid) / (o.n + 2)) * (m.low ? -1 : 1); });
        x.forEach(function (o) { var lo = 0, eq = 0; x.forEach(function (y) { if (y.c < o.c) lo++; else if (y.c === o.c) eq++; }); out[o.id].by[m.k] = { at: x.length > 1 ? (lo + (eq - 1) / 2) / (x.length - 1) : .5, v: o.say == null ? o.v : o.say, n: o.gp, place: x.length - lo - eq + 1, of: x.length }; });
        l.forEach(function (o) { var y = out[o.id].by[m.k]; sum[o.id][0] += m.w * (y ? y.at : .5); sum[o.id][1] += m.w; });
      });
    });
    s.players.forEach(function (p) { out[p.id].score = out[p.id].by.gp && sum[p.id][1] ? sum[p.id][0] / sum[p.id][1] : 0; });
    GROUPS.forEach(function (g) { var l = s.players.filter(function (p) { return !p.left && K.group(p) === g && out[p.id].by.gp; }).map(function (p) { return out[p.id]; }).sort(function (a, b) { return b.score - a.score; }); l.forEach(function (m, i) { m.place = i && m.score === l[i - 1].score ? l[i - 1].place : i + 1; }); });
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
      METRICS.filter(function (x) { return m.by[x.k] && m.by[x.k].at >= .7; }).sort(function (x, y) { return y.w * m.by[y.k].at - x.w * m.by[x.k].at; }).slice(0, 2).forEach(function (x) { out.push([x.k, round(m.by[x.k].v), m.by[x.k].n || 0]); });
      if (up.length > 1 && m.by.gp && good(p) > .6 && good(p) > up.reduce(function (a, q) { return a + good(q); }, 0) / up.length) out.push(['deal', p.salary + 1, 0]);
      if (!m.by.gp) out.push(m.few ? ['few', m.few, 0] : ['none', 0, 0]);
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
  root.LDDraftSim = { METRICS: METRICS, PICK: PICK, FORMAT: FORMAT, MIN: MIN, use: use, level: level, marks: marks, wanted: wanted, snake: snake, order: order, build: build, mine: mine, ranked: ranked, choose: choose, suggest: suggest, canUndo: canUndo, undo: undo };
})(typeof window !== 'undefined' ? window : globalThis);
