  /* ================= helpers for games ================= */
  var venueName = function (g) { return g.venue.replace(/^Surface\s+/i, ''); };
  var venueLine = function (g) { return venueName(g) + (g.court ? ', ' + t('surface', { n: g.court }) : ''); };
  var perLabel = function (i) { return i < 3 ? t('per', { n: i + 1 }) : t('ot'); };
  var periodCount = function (b) { return Math.max(3, Math.max.apply(null, b.pg.map(function (r) { return r.length; }))); };
  var clockSec = function (s) { var p = String(s).split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
  var signed = function (n) { return (n > 0 ? '+' : '') + n; };
  var boxIndex = function (b, teamId) { for (var i = 0; i < b.t.length; i++) if (b.t[i].id === teamId) return i; return -1; };

  /* Static table without sorting. cols: { label, title, num, key, html(row), foot(rows) } */
  function simpleTable(cols, rows, footLabel) {
    var head = cols.map(function (c) { return '<th scope="col" class="' + (c.num ? 'num' : '') + '" title="' + esc(c.title || '') + '">' + esc(c.label) + '</th>'; }).join('');
    var body = rows.map(function (r) {
      return '<tr>' + cols.map(function (c) { return '<td class="' + (c.num ? 'num ' : '') + (c.key ? 'key' : '') + '">' + c.html(r) + '</td>'; }).join('') + '</tr>';
    }).join('');
    var foot = footLabel ? '<tfoot><tr>' + cols.map(function (c) {
      return '<td class="' + (c.num ? 'num' : '') + '">' + (c.foot ? c.foot(rows) : '') + '</td>';
    }).join('') + '</tr></tfoot>' : '';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody>' + foot + '</table></div>';
  }
  var clockLabel = function (lv) {
    var n = parseInt(lv.period, 10);
    return (isNaN(n) ? lv.period : perLabel(n - 1)) + ' ' + lv.clock;
  };
  var liveBadge = function (lv) { return '<span class="livebadge"><i></i>' + t('liveNow') + (lv ? '<em>' + esc(clockLabel(lv)) + '</em>' : '') + '</span>'; };
  var sum = function (rows, f) { return rows.reduce(function (s, r) { return s + f(r); }, 0); };

  /* ================= game rows: the one list form of a game (home, calendar, playoffs) =================
   * The whole row is one link to the game page (owner, December 2026 redesign), so the team names inside are plain text. */
  var gameState = function (g) { return g.cancelled ? 'cxl' : g._live ? 'live' : played(g) ? 'final' : 'pre'; };
  var recOf = function (id) { var x = T[id]; return x ? x.w + '-' + x.l + '-' + x.t : ''; };
  var poChip = function (g) { return g.po ? '<b class="potag">' + t('poTag') + '</b>' : ''; };
  function gameRow(g0, o) {
    o = o || {};
    var g = eff(g0), st = gameState(g), done = st === 'final', lv = st === 'live' ? liveOf(g.id) : null;
    var line = function (id, sc, other) {
      var tm = T[id] || { abb: '?', name: '?' };
      return '<span class="gr-l' + (done && sc < other ? ' lose' : '') + '">' + tchip(tm.abb) + '<span class="n">' + esc(tm.name) + '</span>' +
        (done || lv ? '<b class="sc num">' + sc + '</b>' : '<span class="rec num">' + recOf(id) + '</span>') + '</span>';
    };
    var top = st === 'cxl' ? '<span class="cxl">' + t('cancelled') + '</span>' : done ? '<span class="fin">' + t('final') + '</span>' : lv ? liveBadge(lv) : '<b class="tm">' + esc(fTime(g.time)) + '</b>';
    return '<a class="gr' + (mineG(g) ? ' me' : '') + (lv ? ' is-live' : '') + '" href="#game-' + esc(g.id) + '"><span class="gr-w">' + top +
      '<small>' + (g.court ? esc(t('surface', { n: g.court })) : esc(venueName(g))) + '</small>' + (o.noPo ? '' : poChip(g)) + '</span>' +
      '<span class="gr-t">' + line(g.away, g.as, g.hs) + line(g.home, g.hs, g.as) + '</span></a>';
  }
  var gameRows = function (list, o) { return '<div class="box">' + list.map(function (g) { return gameRow(g, o); }).join('') + '</div>'; };

  /* A playoff game carries the "Séries" label everywhere it is listed. With link: it opens the playoff page. */
  var poTag = function (g) { return g && g.po ? ' <a class="potag" href="#playoffs">' + t('poTag') + '</a>' : ''; };

  /* ---- titles ---- */
  var title1 = function (txt) { return '<h1 class="ph"><span>' + esc(txt) + '</span></h1>'; };
  /* Section title with its link on the right. extra: html after the title. */
  var secH = function (txt, href, label) { return '<div class="sec-h"><h2><span>' + esc(txt) + '</span></h2>' + (href ? '<a href="' + href + '">' + esc(label) + ' →</a>' : '') + '</div>'; };
  /* Tiles: the key numbers in LED digits. items: [label, value, long label] */
  function tiles(items) {
    return '<dl class="tiles">' + items.map(function (x) { return '<div><dt title="' + esc(x[2] || x[0]) + '">' + esc(x[0]) + '</dt><dd>' + led(x[1], '', 26) + '</dd></div>'; }).join('') + '</dl>';
  }
  var kv = function (k, v, href) { return (href ? '<a class="kv" href="' + href + '">' : '<div class="kv">') + '<span>' + k + '</span><b>' + v + '</b>' + (href ? '</a>' : '</div>'); };
  /* Rank of a person in a list, with the ties said: "20e (égalité)". */
  function rankIn(list, val, id) {
    var me = list.filter(function (p) { return p.id === id; })[0]; if (!me) return '';
    var v = val(me);
    return ord(1 + list.filter(function (p) { return val(p) > v; }).length) + (list.filter(function (p) { return val(p) === v; }).length > 1 ? ' ' + t('tie') : '');
  }

  /* ================= calendar files (.ics), made in the browser from the games on the page ================= */
  function icsText(list) {
    var z = function (ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
    var x = function (s) { return String(s).replace(/([\\;,])/g, '\\$1'); };
    var ev = list.map(function (g) {
      var s = startMs(g);
      return ['BEGIN:VEVENT', 'UID:game-' + g.id + '@ldhml.com', 'DTSTAMP:' + z(nowMs()), 'DTSTART:' + z(s), 'DTEND:' + z(s + 45 * 60000),
        'SUMMARY:' + x((T[g.away] || {}).name + ' ' + t('vsS') + ' ' + (T[g.home] || {}).name + ' (' + LG.name + (g.po ? ', ' + t('poTag') : '') + ')'),
        'LOCATION:' + x(venueLine(g)), 'END:VEVENT'].join('\r\n');
    });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LDHML//Stats//FR'].concat(ev, 'END:VCALENDAR', '').join('\r\n');
  }
  var toPlay = function (teamId) { return allGames.filter(function (g) { return !g.cancelled && !played(eff(g)) && startMs(g) > nowMs() && (!teamId || g.away === teamId || g.home === teamId); }); };
  /* what: "all", "team-<id>" or "game-<id>" */
  function downloadIcs(what) {
    var m = what.split('-'), list = m[0] === 'game' ? [gameById[m[1]]].filter(Boolean) : toPlay(m[0] === 'team' ? m[1] : '');
    if (!list.length) return;
    var url = URL.createObjectURL(new Blob([icsText(list)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = 'ldhml-' + (m[0] === 'team' ? (T[m[1]] || {}).abb : m[0] === 'game' ? m[1] : LG.slug).toString().toLowerCase() + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  var ICON_CAL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  var ICON_CALADD = ICON_CAL.replace('M16 3v4"', 'M16 3v4M12 12.5v5M9.5 15h5"');

  /* ================= leaders ================= */
  var q2 = function (p) { return p.gp >= 2; };
  /* No save percentage, shots or saves for a goalie: the shots are not recorded well (owner, 2026-12-26). A goalie is read by goals against
   * per game (gaa). Only the page of a game shows its shots and saves.
   * sk, gk: the lists (default: the season). min: games needed for the per-game and goalie leaders (default 2). */
  function leaderDefs(sk, gk, min) {
    var skaters = sk || skatersNow(), goalies = gk || goaliesNow();
    var q2 = function (p) { return p.gp >= (min || 2); };
    return [
      { id: 'pts', col: 'p', title: t('points'), list: skaters, val: function (p) { return p.p; }, fmt: function (v) { return v; }, dir: 'desc', min0: true },
      { id: 'g', title: t('goals'), list: skaters, val: function (p) { return p.g; }, fmt: function (v) { return v; }, dir: 'desc', min0: true },
      { id: 'a', title: t('assists'), list: skaters, val: function (p) { return p.a; }, fmt: function (v) { return v; }, dir: 'desc', min0: true },
      { id: 'ptsf', col: 'p', title: t('womenPts'), list: skaters.filter(function (p) { return p.sex === 'f'; }), val: function (p) { return p.p; }, fmt: function (v) { return v; }, dir: 'desc', min0: true },
      { id: 'ppg', col: 'pgp', title: t('ptsPerGame'), note: t('min2'), list: skaters.filter(q2), val: function (p) { return p.p / p.gp; }, fmt: f2, dir: 'desc', min0: true },
      { id: 'pim', title: t('penMin'), list: skaters, val: function (p) { return mins(p.pim); }, fmt: function (v) { return v; }, dir: 'desc', min0: true },
      { id: 'gaa', title: t('gaaFull'), note: t('min2'), list: goalies.filter(q2), val: function (p) { return p.gaa; }, fmt: f2, dir: 'asc', goalie: true },
      { id: 'w', title: t('wins'), list: goalies, val: function (p) { return p.w; }, fmt: function (v) { return v; }, dir: 'desc', goalie: true, min0: true },
      { id: 'so', title: t('shutouts'), list: goalies, val: function (p) { return p.so; }, fmt: function (v) { return v; }, dir: 'desc', goalie: true, min0: true }
    ];
  }
  var skatersNow = function () { return skaters; }, goaliesNow = function () { return goalies; };
  /* Compact list: rank, name, main team, value. "Tout" opens the full table, sorted by the same number (po: the playoff numbers). */
  function leaderCard(def, n, po) {
    var list = def.list.filter(function (p) { return !def.min0 || def.val(p) > 0; });
    var ranks = rankMap(list, def.val, def.dir);
    var sorted = list.slice().sort(function (a, b) {
      var d = def.dir === 'asc' ? def.val(a) - def.val(b) : def.val(b) - def.val(a);
      return d || (b.gp - a.gp) || a.name.localeCompare(b.name);
    });
    var top = sorted.slice(0, n), mine = sorted.filter(function (p) { return isMe(p.id); })[0];
    if (mine && top.indexOf(mine) < 0) top.push(mine);
    var go = ' data-sortgo="' + (def.goalie ? 'goalies' : 'players') + '|' + (def.col || def.id) + '|' + def.dir + '"' + (po ? ' data-comp="po"' : '');
    return '<section class="box lc"><div class="lc-h"><h3>' + esc(def.title) + (def.note ? '<small>' + esc(def.note) + '</small>' : '') + '</h3>' +
      '<a href="' + (def.goalie ? '#goalies' : '#players') + '"' + go + ' aria-label="' + esc(t('seeAll') + ' : ' + def.title) + '">' + t('seeAll') + ' →</a></div>' +
      (top.length ? '<ol>' + top.map(function (p) {
        return '<li class="' + meRow(p) + '"><span class="rk num">' + ranks[p.id] + '</span><a class="tl nm" href="#player-' + p.id + '">' + esc(p.name) + '</a>' + abbLinks(p.teams.slice(0, 1)) + '<b class="val num">' + def.fmt(def.val(p)) + '</b></li>';
      }).join('') + '</ol>' : '<p class="empty">' + t('noData') + '</p>') + '</section>';
  }

  /* ================= home =================
   * Short on purpose (owner, 2026-12-15): it answers "what is my next game?", then "what happens in the league now?".
   * First the visitor's own player, then two game nights, the one that matters most first. No tables here: the standings
   * and the stats have their own place in the menu. */
  function relDay(date) {
    var d = Math.round((parseD(date) - parseD(todayStr())) / 864e5);
    return d === 0 ? t('tonightS') : d === 1 ? t('tomorrow') : d === -1 ? t('yesterday') : t(d > 0 ? 'inDays' : 'daysAgo', { n: Math.abs(d) });
  }
  function nightSec(n, lead) {
    /* a live game is a row with its clock and score; the full board is one tap away (#live) */
    var today = n.date === todayStr();
    return '<section class="sec nsec' + (lead ? ' lead' : '') + '"><p class="lab c">' + (today ? t('tonightT') : t(n.date < todayStr() ? 'lastNightT' : 'nextNightT') + ' · ' + relDay(n.date)) + '</p>' +
      secH(fmtDay(n.date), nightHref(n), nightTag(n)) +
      gameRows(n.games, allPo(n)) + (nightLive(n) ? '<a class="btn p golive" href="#live">' + t('liveAll') + ' →</a>' : '') + '</section>';
  }
  var nightLive = function (n) { return !!n && n.games.some(function (g) { return !!liveOf(g.id); }); };
  /* The two nights of the home page. Tonight first, with the last night until tonight's games are over, then with the next one.
   * Another day: the last night and the next night, the closest to today first (the results when it is a tie). After the season: the last two nights. */
  function homeNights() {
    var n = nightsNow(), td = todayStr(), far = function (x) { return Math.abs(parseD(x.date) - parseD(td)); };
    if (n.today) {
      var over = n.cur.games.every(function (g) { return g.cancelled || (!liveOf(g.id) && played(eff(g))); });
      return [n.cur, (over && n.after) || n.last || n.after].filter(Boolean);
    }
    if (!n.cur) return [n.last, n.prev].filter(Boolean);   // the season is over: its last two nights (the champion card sits above)
    return [n.last, n.cur].filter(Boolean).sort(function (a, b) { return far(a) - far(b) || (a.date < b.date ? -1 : 1); });
  }
  function whoHtml() {
    return '<section class="sec"><div class="neon whoc"><p class="lab c">' + t('welcome') + '</p>' + '<h2 class="ph"><span>' + t('whoTitle') + '</span></h2>' +
      (ME && !meHere() ? '<p class="note">' + esc(t('notHere', { p: ME.name })) + '</p>' : '') + '<p>' + t('whoText') + '</p>' +
      '<input id="who" class="ctl" type="search" placeholder="' + esc(t('whoPh')) + '" aria-label="' + esc(t('whoPh')) + '" autocomplete="off"><div id="who-res"></div></div></section>';
  }
  function whoResults(v) {
    var el = $('#who-res'), words = norm(v).split(/\s+/).filter(Boolean); if (!el) return;
    var hits = words.length ? searchIndex.filter(function (x) { return x.type === 'player' && words.every(function (w) { return x.n.indexOf(w) >= 0; }); }).slice(0, 8) : [];
    el.innerHTML = !words.length ? '' : hits.length ? '<div class="box">' + hits.map(function (x) {
      return '<button type="button" class="whob" data-me="' + x.id + '">' + (x.abb ? tchip(x.abb) : '') + '<span class="nm">' + esc(x.label) + '</span><span class="go">' + t('thatsMe') + ' →</span></button>';
    }).join('') + '</div>' : '<p class="note">' + t('noMatch') + '</p>';
  }
  function nextGameHtml(p, tm) {
    var td = todayStr();
    var g0 = allGames.filter(function (g) { return (g.away === tm.id || g.home === tm.id) && !g.cancelled && g.date >= td && (liveOf(g.id) || !played(eff(g))); })[0];
    if (!g0) return '<p class="note nonext">' + esc(t('noNext', { t: tm.name })) + '</p>';
    var g = eff(g0), lv = g._live ? liveOf(g.id) : null;
    var line = function (id, sc) {
      var x = T[id] || { abb: '?', name: '?' };
      return '<span class="ng-l">' + tchip(x.abb) + '<span class="n">' + esc(x.name) + '</span>' + (lv ? led(sc, '', 24) : '<small class="num">' + recOf(id) + ' · ' + ord(x.pos) + '</small>') + '</span>';
    };
    return '<article class="neon ng"><a class="ng-a" href="#game-' + esc(g.id) + '"><span class="lab c">' + (lv ? t('yourLive') + ' ' + liveBadge(lv) : t('yourNext') + ' · ' + relDay(g.date)) + '</span>' +
      '<span class="ng-d"><b>' + esc(fTime(g.time)) + '</b> ' + esc(fmtShort(g.date)) + poChip(g) + '</span>' + line(g.away, g.as) + line(g.home, g.hs) +
      '<span class="ng-f"><span>' + esc(venueLine(g)) + '</span><b>' + t(lv ? 'openGame' : 'preview') + ' ›</b></span></a>' +
      (lv ? '' : '<button type="button" class="icobtn" data-ics="game-' + esc(g.id) + '" aria-label="' + t('icsGame') + '" title="' + t('icsGame') + '">' + ICON_CALADD + '</button>') + '</article>';
  }
  /* The four key numbers of a person in the scope shown. A person with more goalie games than skater games is a goalie first. */
  var goalieFirst = function (p) { return p.goalie && (!p.skater || p.goalie.gp > p.skater.gp) ? true : !p.skater && !p.goalie && !!p.poG; };
  var skTiles = function (s) { return tiles([[L('gp')[0], s.gp, L('gp')[1]], [L('g')[0], s.g, L('g')[1]], [L('a')[0], s.a, L('a')[1]], [L('pts')[0], s.p, L('pts')[1]]]); };
  var gkTiles = function (s) { return tiles([[L('gp')[0], s.gp, L('gp')[1]], [L('w')[0], s.w, L('w')[1]], [L('l')[0], s.l, L('l')[1]], [L('gaa')[0], f2(s.gaa), L('gaa')[1]]]); };
  var numsLine = function (s, g) { return g ? s.gp + ' ' + L('gp')[0] + ' · ' + s.w + ' ' + L('w')[0] + ' · ' + (s.gp ? f2(s.ga / s.gp) : '-') + ' ' + L('gaa')[0] : s.gp + ' ' + L('gp')[0] + ' · ' + s.g + ' ' + L('g')[0] + ' · ' + s.a + ' ' + L('a')[0]; };
  /* list: the lines of everybody for the same choice (linesOf). No link for the total: no table shows it. */
  function skRanks(p, list, link) {
    return [['points', 'p'], ['goals', 'g'], ['assists', 'a']].map(function (k) {
      var tag = link ? 'a' : 'div';
      return '<' + tag + ' class="kv"' + (link ? ' href="#players" data-sortgo="players|' + k[1] + '|desc"' : '') + '><span>' + t(k[0]) + '</span><b>' + rankIn(list, function (x) { return x[k[1]]; }, p.id) + '</b></' + tag + '>';
    }).join('');
  }
  /* The season in short: the key numbers, the team, the last game. The ranks and the rest are on the "Moi" page. */
  function mySeasonHtml(p, tm) {
    var gk = goalieFirst(p), s = gk ? p.goalie : p.skater, ps = poPart(p.id, gk ? 'g' : 's'), tl = gk ? gkTiles : skTiles; if (!s && !ps) return '';
    /* Season and playoffs (owner, 2026-12-17): two wide cells side by side, four small numbers each, on every screen. */
    var four = function (x) { return gk ? [[L('gp')[0], x.gp, L('gp')[1]], [L('w')[0], x.w, L('w')[1]], [L('l')[0], x.l, L('l')[1]], [L('gaa')[0], f2(x.gaa), L('gaa')[1]]]
      : [[L('gp')[0], x.gp, L('gp')[1]], [L('g')[0], x.g, L('g')[1]], [L('a')[0], x.a, L('a')[1]], [L('pts')[0], x.p, L('pts')[1]]]; };
    var cell = function (lab, x) { return '<div class="myse-c"><span class="lab">' + esc(lab) + '</span><dl class="mini">' + four(x).map(function (k) { return '<div><dt title="' + esc(k[2]) + '">' + esc(k[0]) + '</dt><dd>' + led(k[1], '', 20) + '</dd></div>'; }).join('') + '</dl></div>'; };
    var nums = s && ps ? '<div class="myse-b">' + cell(t('seasonCol'), s) + cell(t('poCol'), ps) + '</div>' : s ? tl(s) : '<div class="myse-b">' + cell(t('poCol'), ps) + '</div>';
    var x = (gk ? (PO.logG[p.id] || []).concat(logG[p.id] || []) : (PO.logS[p.id] || []).concat(logS[p.id] || [])).slice().sort(byDateDesc)[0];
    return '<article class="box myse"><div class="lc-h"><h3>' + t('yourSeason') + '</h3><a href="#me">' + t('yourPage') + ' →</a></div>' + nums +
      (tm ? '<div class="kv"><a class="tl" href="#team-' + tm.id + '">' + esc(tm.name) + ' · ' + ord(tm.pos) + ' · ' + recOf(tm.id) + '</a>' + formHtml(tm.id) + '</div>' : '') +
      (x ? kv(t('lastGame') + ' · ' + esc(fmtShort(x.game.date)) + ' ' + t('vsS') + ' ' + esc(abbOfTeam(x.opp)), gk ? x.ga + ' ' + L('ga')[0] : x.g + ' ' + L('g')[0] + ' · ' + x.a + ' ' + L('a')[0], '#game-' + x.game.id) : '') + '</article>';
  }
  /* While a game is live, the season stays out of the way: your game, then tonight. */
  function meHtml() {
    /* No player: a small banner to the "Moi" page, with a close button. A player of another league: nothing here. */
    var p = meHere(); if (!p) return ME || ME_HIDE ? '' : '<aside class="meban"><a href="#me"><b>' + t('meBan') + ' →</b><span>' + t('meBanT') + '</span></a><button type="button" data-mehide aria-label="' + t('meHide') + '" title="' + t('meHide') + '">✕</button></aside>';
    var tm = TA[myTeam()], no = jerseyOf(p.id);
    return '<section class="sec mine"><div class="mestrip"><a href="#me">' + (tm ? tchip(tm.abb) : '') + '<b>' + esc(p.name) + '</b>' + (no ? '<small>#' + esc(no) + '</small>' : '') + '</a></div>' +
      '<div class="mineg">' + (tm ? nextGameHtml(p, tm) : '') + (tm && nightLive(nightsNow().cur) ? '' : mySeasonHtml(p, tm)) + '</div></section>';
  }
  var nightHref = function (n) { return '#schedule-' + n.date; };
  /* A night of playoff games only says "Séries" once, in its header. */
  var allPo = function (n) { return { noPo: n.games.every(function (g) { return g.po; }) }; };
  /* The champion of the season (owner, 2026-12-17): picked in the tools, NBHPA does not give it (D.champion, from leagues.json).
   * One card, the whole card opens the team page: home and playoffs pages. A chip on the team page. */
  var TROPHY = '<svg class="troph" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5v1A3.5 3.5 0 0 0 8 10.5M16 6h3.5v1a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.5 20h7"/></svg>';
  var champTeam = function () { return D.champion && T[D.champion] || null; };
  function championCard() {
    var tm = champTeam(); if (!tm) return '';
    var po = PO.on && PO.rec[tm.id];
    return '<a class="champ" href="#team-' + esc(tm.id) + '">' + crest(tm.abb, 'lg') + '<span class="champ-t"><span class="kick">' + TROPHY + esc(t('champOf', { s: season() })) + '</span><b class="champ-n">' + esc(tm.name) + '</b>' +
      '<span class="sub num">' + (po ? t('poCol') + ' ' + po.w + '-' + po.l + '-' + po.t + ' · ' : '') + t('seasonCol') + ' ' + recOf(tm.id) + ' · ' + ord(tm.pos) + '</span></span></a>';
  }
  /* The draft of this league, when an admin has published it in the tools (3-live.js askDraft): a link to its big screen. */
  var draftBtn = function () { var d = LIVE.draft; return d ? '<a class="btn ' + (d.status === 'live' ? 'golive' : 'p') + ' godraft" href="' + DRAFT_SITE + '#ecran-' + esc(d.league) + '" target="_blank" rel="noopener">' + esc(t('dr_' + d.status, { n: d.season })) + ' ↗</a>' : ''; };
  function viewHome() {
    return '<div class="home">' + draftBtn() + championCard() + meHtml() + homeNights().map(function (n, i) { return nightSec(n, !i); }).join('') + '</div>';
  }
  /* "Moi" without a chosen player (or one who does not play in this league). With one: the tab opens the player page. */
  function viewMe() { return '<div class="narrow">' + whoHtml() + (ME && !meHere() ? '<p class="note"><button type="button" class="btn o" data-me="">' + t('unlinkMe') + '</button></p>' : '') + '</div>'; }

  function poRecordCols(compact) {
    var cols = [
      { k: 'name', label: t('team'), title: t('team'), get: function (x) { return T[x.id].name; }, html: function (x) { return teamCell(x.id); }, dir: 'asc', stick: true },
      numCol('gp', 'gp', function (x) { return x.gp; }), numCol('w', 'w', function (x) { return x.w; }), numCol('l', 'l', function (x) { return x.l; }), numCol('t', 't', function (x) { return x.t; }),
      numCol('pts', 'pts', function (x) { return x.pts; }, { key: true })
    ];
    if (!compact) cols.push(numCol('gf', 'gf', function (x) { return x.gf; }), numCol('ga', 'ga', function (x) { return x.ga; }, { dir: 'asc' }));
    cols.push(numCol('diff', 'diff', function (x) { return x.diff; }, { html: function (x) { return signed(x.diff); } }));
    cols.push({ k: 'srank', label: t('seasonRank'), title: t('seasonRank'), num: true, dir: 'asc', get: function (x) { return poSeasonRank(x.id); }, html: function (x) { return '<a class="tl" href="#standings">' + ord(poSeasonRank(x.id)) + '</a>'; } });
    return cols;
  }
  /* Home: while the league has playoffs, they come first. */
  var poSeasonRank = function (id) { return T[id] ? T[id].pos : 99; };
  var poRows = function () {
    return Object.keys(PO.rec).map(function (k) { return PO.rec[k]; }).filter(function (r) { return T[r.id]; })
      .sort(function (a, b) { return b.pts - a.pts || b.w - a.w || b.diff - a.diff || poSeasonRank(a.id) - poSeasonRank(b.id); });
  };
  function viewPlayoffs() {
    if (!D.po) return viewNotFound();
    var head = '<p class="kick">' + esc(season()) + '</p>' + title1(t('playoffs')) + championCard();
    if (!PO.on) return head + '<p class="empty">' + t('noData') + '</p>';
    var td = todayStr(), nights = NIGHTS.filter(function (n) { return n.po; });
    var up = nights.filter(function (n) { return n.date >= td; }), res = nights.filter(function (n) { return n.date < td; }).reverse();
    var list = function (ns) { return ns.map(function (n) { return '<div class="ngt"><div class="ngt-h"><h3><a href="' + nightHref(n) + '">' + esc(fmtDay(n.date)) + '</a></h3><span class="tag">' + nightTag(n) + '</span></div>' + gameRows(n.games, allPo(n)) + '</div>'; }).join(''); };
    var gamesHtml = (up.length ? '<section class="sec">' + secH(t('poNext')) + list(up) + '</section>' : '') + (res.length ? '<section class="sec">' + secH(t('poResults')) + list(res) + '</section>' : '');
    if (!PO.played.length) return head + gamesHtml;
    var rec = '<section class="sec">' + secH(t('poRecords')) + dataTable('po-records', poRecordCols(false), poRows(), { k: 'pts', dir: 'desc' }, { rowCls: teamRow }) + '</section>';
    if (!PO.skaters.length && !PO.goalies.length) return head + '<div class="two"><div>' + gamesHtml + '</div><div>' + rec + '</div></div>';
    var defs = leaderDefs(PO.skaters, PO.goalies, 1), pick = function (id) { return defs.filter(function (d) { return d.id === id; })[0]; };
    return head + '<div class="two"><div>' + gamesHtml + '</div><div>' + rec +
      '<section class="sec">' + secH(t('poLeaders')) + '<div class="lg one">' + ['pts', 'g', 'gaa'].map(function (k) { return leaderCard(pick(k), 5, true); }).join('') + '</div><p class="note"><a class="lnk" href="#players" data-sortgo="players|p|desc" data-comp="po">' + t('poAllStats') + ' →</a></p></section></div></div>';
  }
  var teamRow = function (x) { return x.abb && x.abb === myTeam() || T[x.id] && T[x.id].abb === myTeam() ? 'me' : ''; };

  /* The standings are also the team list: a row opens the team page. */
  function viewStandings() {
    var n = nightsNow(), lastS = NIGHTS.filter(function (x) { return !x.po && x.games.some(played); }).pop();
    return '<p class="kick">' + esc(lastS ? season() + ' · ' + nightTag(lastS) : season()) + '</p>' + title1(t('standings')) +
      dataTable('standings', standingsCols(false), teams, { k: 'pos', dir: 'asc' }, { rowCls: teamRow }) +
      '<p class="note">' + t('ptsRule') + (PO.on ? ' <a class="lnk" href="#playoffs">' + t('allPlayoffs') + ' →</a>' : '') + '</p>';
  }

  /* ================= calendar: one night at a time =================
   * #schedule opens the next night (or the last one when the season is over); #schedule-YYYY-MM-DD a given night. */
  function viewSchedule(r) {
    var now = nightsNow(), f = ui.sched, td = todayStr(); if (!NIGHTS.length) return title1(t('schedule')) + '<p class="empty">' + t('noData') + '</p>';
    var idx = -1, def = now.cur || NIGHTS[NIGHTS.length - 1];
    NIGHTS.forEach(function (n, i) { if (n.date === (r && r.id)) idx = i; });
    if (idx < 0) idx = NIGHTS.indexOf(def);
    var cur = NIGHTS[idx], of = function (n) { return n.games.filter(function (g) { return !f.team || g.away === f.team || g.home === f.team; }); };
    var strip = NIGHTS.map(function (n, i) {
      var d = parseD(n.date), k = of(n).length;
      return '<a href="' + nightHref(n) + '" class="nt' + (n.po ? ' po' : '') + (n === now.cur ? ' nx' : '') + (k ? '' : ' no') + '"' + (i === idx ? ' aria-current="date"' : '') + '><small>' + esc(nightTag(n)) + '</small><b>' +
        esc(d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })) + '</b><span>' + (k ? t('nGm', { n: k }) : '–') + '</span></a>';
    }).join('');
    var arrow = function (i, ch, label) { return NIGHTS[i] ? '<a class="icobtn" href="' + nightHref(NIGHTS[i]) + '" aria-label="' + t(label) + '">' + ch + '</a>' : '<span class="icobtn off" aria-hidden="true">' + ch + '</span>'; };
    var mt = TA[myTeam()], order = (mt ? [mt] : []).concat(teams.filter(function (x) { return x !== mt; }).sort(function (a, b) { return a.name.localeCompare(b.name); }));
    var chips = '<button type="button" data-set="sched.team=" aria-pressed="' + !f.team + '">' + t('allShort') + '</button>' + order.map(function (x) {
      return '<button type="button" data-set="sched.team=' + x.id + '" aria-pressed="' + (f.team === x.id) + '">' + tchip(x.abb) + (x === mt ? '★ ' : '') + esc(x.name) + '</button>'; }).join('');
    var gs = of(cur), goals = gs.reduce(function (s, g0) { var g = eff(g0); return s + (played(g) ? g.as + g.hs : 0); }, 0);
    return title1(t('schedule')) + '<div class="ntbar">' + arrow(idx - 1, '‹', 'prevNight') + '<nav class="nts" data-keepx="nights" aria-label="' + t('schedule') + '">' + strip + '</nav>' + arrow(idx + 1, '›', 'nextNightA') + '</div>' +
      '<div class="chips" data-keepx="sched-teams" role="group" aria-label="' + t('team') + '">' + chips + '</div>' +
      '<section class="sec night1"><div class="ntag"><span class="tag' + (cur.po ? '' : ' c') + '">' + nightTag(cur) + '</span>' + (cur.date === td ? '<span class="lab c">' + t('tonightT') + '</span>' : cur === now.cur ? '<span class="lab c">' + t('nextNightT') + '</span>' : '') +
      (cur !== def ? '<a class="lnk" href="#schedule">' + (now.cur ? t(now.today ? 'todayLink' : 'nextNightT') : t('lastNightT')) + '</a>' : '') + '</div><h2 class="nday">' + esc(fmtDay(cur.date)) + '</h2>' +
      '<p class="note">' + plural(gs.length, 'game', 'games') + (goals ? ' · ' + t('nGoals', { n: goals }) : '') + (cur.po ? ' · <a class="lnk" href="#playoffs">' + t('playoffs') + ' →</a>' : '') + '</p>' +
      (gs.length ? gameRows(gs, allPo(cur)) : '<p class="empty">' + t('noTeamGame') + '</p>') +
      (toPlay(f.team).length ? '<button type="button" class="btn o" data-ics="' + (f.team ? 'team-' + f.team : 'all') + '">' + ICON_CALADD + ' ' + esc(f.team ? t('icsTeam', { t: T[f.team].name }) : t('icsLeague')) + '</button>' : '') + '</section>';
  }

  /* ================= stats: one page, three segments (leaders, skaters, goalies) ================= */
  function teamSelect(path, value, id) {
    return '<select id="' + id + '" class="ctl" data-bind="' + path + '" aria-label="' + t('team') + '"><option value="">' + t('allTeams') + '</option>' +
      teams.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (x) { return '<option value="' + x.abb + '"' + (value === x.abb ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>';
  }
  function statsHead(cur) {
    return title1(t('statsTitle')) + '<nav class="seg full" aria-label="' + t('statsTitle') + '">' + [['leaders', t('leaders')], ['players', t('skTab')], ['goalies', t('goalies')]].map(function (x) {
      return '<a href="#' + x[0] + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>';
  }
  var compRow = function () { var h = compBar() + scopeBar(); return h ? '<div class="controls comps">' + h + '</div>' : ''; };
  function viewPlayers() {
    var f = ui.players, q = norm(f.q.trim());
    var list = (poMode() ? PO.skaters : skaters).filter(function (p) {
      return (!f.team || p.teams.indexOf(f.team) >= 0) && (!f.sex || p.sex === f.sex) && (!q || norm(p.name).indexOf(q) >= 0);
    });
    var sx = [['', t('all')], ['f', t('women')], ['m', t('men')]];
    var seg = '<div class="seg" role="group">' + sx.map(function (m) { return '<button type="button" data-set="players.sex=' + m[0] + '" aria-pressed="' + (f.sex === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>';
    var input = '<input id="pq" class="ctl" type="search" data-bind="players.q" placeholder="' + t('filterPlayers') + '" value="' + esc(f.q) + '" aria-label="' + t('filterPlayers') + '" autocomplete="off">';
    return statsHead('players') + compRow() + '<div class="controls">' + input + teamSelect('players.team', f.team, 'pteam') + seg + '<span class="count">' + t('nPlayers', { n: list.length }) + '</span></div>' +
      (list.length ? dataTable('players', skaterCols(), list, { k: 'p', dir: 'desc' }, { rowCls: meRow }) : '<p class="empty">' + t('noPlayers') + '</p>') + scopeNote(dblGoals() ? t('womanGoal') : '');
  }
  function viewGoalies() {
    var f = ui.goalies;
    var list = (poMode() ? PO.goalies : goalies).filter(function (p) { return !f.team || p.teams.indexOf(f.team) >= 0; });
    return statsHead('goalies') + compRow() + '<div class="controls">' + teamSelect('goalies.team', f.team, 'gteam') + '<span class="count">' + t('nGoalies', { n: list.length }) + '</span></div>' +
      (list.length ? dataTable('goalies', goalieCols(), list, { k: 'gaa', dir: 'asc' }, { rowCls: meRow }) : '<p class="empty">' + t('noPlayers') + '</p>') + scopeNote();
  }
  function viewLeaders() {
    return statsHead('leaders') + compRow() + '<div class="lg">' + (poMode() ? leaderDefs(PO.skaters, PO.goalies, 1) : leaderDefs()).map(function (d) { return leaderCard(d, 5); }).join('') + '</div>' + scopeNote();
  }
  /* Does this league have goals worth 2 (a goal by a woman in a mixed league)? */
  var dblGoals = function () { return Object.keys(BOX.games).some(function (k) { return BOX.games[k].goals.some(function (x) { return x[6] > 1; }); }); };

  /* Season, playoffs, or both added ("Total"): one switch at the top of the page (owner, 2026-12-15). The whole page follows it.
   * The Stats pages show the season or the playoffs. The team and player pages also offer the total, and start there as soon as
   * a playoff game is played. The choice of the visitor then counts on every page. n: a short count or record per choice. */
  var hasPo = function () { return PO.on && PO.played.length > 0; };
  var poMode = function () { return hasPo() && ui.comp.v === 'po'; };
  var ownMode = function () { return hasPo() ? ui.comp.v || 'all' : 'season'; };
  function compBar(n) {
    if (!hasPo()) return '';
    var cur = n ? ownMode() : poMode() ? 'po' : 'season';
    return '<div class="seg comp" role="group" aria-label="' + esc(t('compL')) + '">' + (n ? [['all', t('totalCol')]] : []).concat([['season', t('seasonCol')], ['po', t('poCol')]]).map(function (x) {
      return '<button type="button" data-set="comp.v=' + x[0] + '" aria-pressed="' + (x[0] === cur) + '"><span>' + x[1] + (n ? ' <small class="num">' + esc(n[x[0]]) + '</small>' : '') + '</span></button>'; }).join('') + '</div>';
  }
  /* Substitute games on or off (SCOPE 'all' / 'main'). Off: each person's numbers are those with the main team. Shown only when
   * somebody played for more than one team; not on the Stats pages of the playoffs (they always count every team). */
  function scopeBar(own) {
    if (!own && (!hasMulti || poMode())) return '';
    var on = SCOPE === 'all';
    return '<button type="button" class="sw" role="switch" aria-checked="' + on + '" data-scope="' + (on ? 'main' : 'all') + '"><i></i>' + t('subsOn') + '</button>';
  }
  var scopeNote = function (more) { var s = [poMode() ? t('poStatsNote') : hasMulti ? t(SCOPE === 'main' ? 'scopeShort' : 'scopeShortAll') : '', more || ''].filter(Boolean).join(' '); return s ? '<p class="note">' + s + '</p>' : ''; };

  /* ================= team page =================
   * Phones: three segments, one shown at a time. Wide screens: the three side by side (style.css, .tabs3). */
  function teamGamesHtml(tm, mode) {
    var list = (mode === 'all' ? allGames : mode === 'po' ? PO.games : games).filter(function (g) { return g.away === tm.id || g.home === tm.id; });
    return '<div class="box">' + list.map(function (g0) {
      var g = eff(g0), st = gameState(g), away = g.away === tm.id, o = T[away ? g.home : g.away] || { abb: '?', name: '?' }, f = away ? g.as : g.hs, c = away ? g.hs : g.as;
      var end = st === 'final' ? chip(f > c ? 'W' : f < c ? 'L' : 'T', '') + '<b class="sc num">' + f + '-' + c + '</b>' : st === 'live' ? liveBadge() + '<b class="sc num">' + f + '-' + c + '</b>' : st === 'cxl' ? '<span class="cxl">' + t('cancelled') + '</span>' : '<span class="tmx">' + esc(fTime(g.time)) + '</span>';
      return '<a class="tg" href="#game-' + esc(g.id) + '"><span class="d">' + esc(fmtShort(g.date)) + (mode === 'all' ? poChip(g) : '') + '</span>' + tchip(o.abb) + '<span class="n">' + esc(o.name) + '</span>' + end + '</a>';
    }).join('') + '</div>';
  }
  /* One switch at the top (total, season or playoffs) for the whole page. Every number is for games with THIS team: the regulars are
   * the people whose main team it is, the substitutes are the others who played for it. */
  function viewTeam(r) {
    var tm = T[r.id]; if (!tm) return viewNotFound();
    var po = hasPo() ? PO.rec[tm.id] : null, mode = po ? ownMode() : 'season', rec = function (x) { return x.w + '-' + x.l + '-' + x.t; }, both = { w: tm.w, l: tm.l, t: tm.t, gp: tm.gp, gf: tm.gf, ga: tm.ga };
    if (po) Object.keys(both).forEach(function (k) { both[k] += po[k]; });
    var st = mode === 'all' ? both : mode === 'po' ? po : tm;
    /* Our lineup says who is a regular; without it, the main team (a guess) does. */
    var our = OURT[tm.id], isReg = function (p) { return our ? (OURP[p.id] || {}).abb === tm.abb : (people[p.id] || {}).main === tm.abb; }, here = function (p) { return p.teams.indexOf(tm.abb) >= 0; };
    var lines = function (pos) {
      var split = pos === 'g' ? splitG : splitS, make = pos === 'g' ? goalieFor : skaterFor, by = {};
      if (mode !== 'po') (pos === 'g' ? rosterG : rosterS).filter(here).forEach(function (p) {
        var has = (split[p.id] || {})[tm.abb];
        if (isReg(p) || has) by[p.id] = p.teams.length > 1 ? make(p, tm.abb) : p;
      });
      if (mode !== 'season') (pos === 'g' ? PO.goalies : PO.skaters).filter(here).forEach(function (p) { by[p.id] = addLines(by[p.id], poFor(p, tm.abb, pos), pos); });
      return Object.keys(by).map(function (k) { return by[k]; });
    };
    var allS = lines('s'), allG = lines('g'), regIds = {};
    allS.concat(allG).forEach(function (p) { if (isReg(p)) regIds[p.id] = true; });
    var part = function (list, reg) { return list.filter(function (p) { return !!regIds[p.id] === reg; }); };
    var count = function (reg) { var u = {}; part(allS, reg).concat(part(allG, reg)).forEach(function (p) { u[p.id] = 1; }); return Object.keys(u).length; };
    /* On our lineup, with no numbers at NBHPA for this choice: listed too, with dashes. */
    var quiet = our ? our.players.filter(function (p) { return !(p.id && regIds[p.id]); }).map(function (p) { return { none: true, id: p.id, name: p.name, pos: p.pos, c: p.c }; }) : [];
    var nReg = count(true) + quiet.length, nSub = count(false), subs = nSub > 0 && (ui.team.group === 'sub' || !nReg);
    var nx = allGames.filter(function (g) { return (g.away === tm.id || g.home === tm.id) && !g.cancelled && !played(eff(g)) && g.date >= todayStr(); })[0];
    var head = '<header class="phead">' + crest(tm.abb, 'lg') + '<div>' + title1(tm.name) +
      '<p class="sub num"><a class="tl" href="#standings">' + ord(tm.pos) + '</a> · ' + recOf(tm.id) + ' · ' + tm.pts + ' pts · ' + L('diff')[0] + ' ' + signed(tm.diff) + '</p></div></header>' +
      '<div class="pbar">' + formHtml(tm.id) + (champTeam() === tm ? '<span class="champ-chip">' + TROPHY + esc(t('champOf', { s: season() })) + '</span>' : '') + (tm.abb === myTeam() ? '<span class="mine-t">★ ' + t('yourTeam') + '</span>' : '') +
      (nx ? '<a class="lnk nx" href="#game-' + nx.id + '">' + t('nextShort') + ' : ' + esc(fmtShort(nx.date) + ' ' + fTime(nx.time)) + ' →</a>' : '') + '</div>' +
      (po ? '<div class="controls comps">' + compBar({ all: rec(both), season: rec(tm), po: rec(po) }) + '</div>' : '') +
      '<p class="note num">' + L('gf')[1] + ' ' + st.gf + ' · ' + L('ga')[1] + ' ' + st.ga + ' · ' + t('gfpg') + ' ' + (st.gp ? f2(st.gf / st.gp) : '0.00') + (mode !== 'season' ? ' · <a class="lnk" href="#playoffs">' + t('allPlayoffs') + ' →</a>' : '') + '</p>';
    var tab = ui.team.tab, tabs = [['games', t('tabGames')], ['roster', t('tabRoster')], ['leaders', t('leaders')]];
    var seg = '<div class="seg full tabsel" role="group">' + tabs.map(function (x) { return '<button type="button" data-set="team.tab=' + x[0] + '" aria-pressed="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var pane = function (k, title, html) { return '<div class="pane p-' + k + (tab === k ? ' on' : '') + '">' + '<div class="pane-h">' + secH(title) + '</div>' + html + '</div>'; };
    var sk = part(allS, !subs), gk = part(allG, !subs);
    var group = nSub && nReg ? '<div class="seg full grp" role="group" aria-label="' + esc(t('tabRoster')) + '">' + [['reg', t('reg'), nReg, !subs], ['sub', t('subs'), nSub, subs]].map(function (x) {
      return '<button type="button" data-set="team.group=' + x[0] + '" aria-pressed="' + x[3] + '"><span>' + x[1] + ' <small class="num">' + x[2] + '</small></span></button>'; }).join('') + '</div>' : '';
    var tail = function (pos) { return subs ? [] : quiet.filter(function (p) { return p.pos === pos; }); }, qs = tail('s'), qg = tail('g'), withTail = function (l) { return { rowCls: meRow, tail: l }; };
    var rosterHtml = group + (subs ? '<p class="note">' + t(our ? 'subsNoteOur' : 'subsNote') + '</p>' : '') +
      (sk.length + qs.length ? dataTable('team-skaters', skaterCols({ team: tm.abb, rows: sk }), sk, { k: 'p', dir: 'desc' }, withTail(qs)) : gk.length + qg.length ? '' : '<p class="empty">' + t(mode === 'po' ? 'poNoStats' : 'noData') + '</p>') +
      (gk.length + qg.length ? (sk.length + qs.length ? '<div class="box-sub"></div>' : '') + dataTable('team-goalies', goalieCols({ team: tm.abb, compact: true }), gk, { k: 'gaa', dir: 'asc' }, withTail(qg)) : '') +
      (qs.length + qg.length ? '<p class="note">' + t('noNb') + '</p>' : '');
    var defs = leaderDefs(allS, allG, 1), lead = '<div class="lg one">' + ['pts', 'g', 'a', 'gaa'].map(function (k) { return leaderCard(defs.filter(function (d) { return d.id === k; })[0], 3); }).join('') + '</div>';
    return head + seg + '<div class="tabs3">' + pane('games', t('tabGames'), teamGamesHtml(tm, mode)) + pane('roster', t('tabRoster'), rosterHtml) + pane('leaders', t('leaders'), lead) + '</div>';
  }

  /* ---- player page: hero, form strip and game log ---- */
  var teamLogCol = function () {
    return { label: t('teamCol'), title: t('teamCol'), html: function (x) { var tm = T[x.team]; return tm ? tchip(tm.abb, true) : ''; } };
  };
  /* The number has its column only when it changed during these games; the penalties, only when there are some. */
  var oneNo = function (log) { return log.every(function (x) { return x.no === log[0].no; }); };
  /* Season and playoff games in one log: the playoff games carry their label. */
  var logDate = function (log) {
    var mix = log.some(function (x) { return x.game.po; }) && log.some(function (x) { return !x.game.po; });
    return function (x) { return '<a class="tl strong" href="#game-' + x.game.id + '">' + esc(fmtShort(x.game.date)) + '</a>' + (mix ? poTag(x.game) : ''); };
  };
  function skaterLogTable(log, showTeam, footLabel) {
    var footL = footLabel || t('seasonTotal');
    var cols = [
      { label: t('date'), title: t('date'), html: logDate(log), foot: function () { return esc(footL); } },
      { label: t('opp'), title: t('opp'), html: function (x) { var o = T[x.opp]; return o ? '<span class="tcell">' + tchip(o.abb, true) + '<a class="tl wide" href="#team-' + o.id + '">' + esc(o.name) + '</a></span>' : ''; } },
      { label: t('result'), title: t('result'), html: function (x) { return chip(x.r, '') + ' <a class="tl" href="#game-' + x.game.id + '">' + x.gf + '-' + x.ga + '</a>'; } },
      { label: '#', title: t('player'), num: true, html: function (x) { return esc(x.no); } },
      { label: L('g')[0], title: L('g')[1], num: true, key: true, html: function (x) { return x.g; }, foot: function (rows) { return sum(rows, function (x) { return x.g; }); } },
      { label: L('a')[0], title: L('a')[1], num: true, key: true, html: function (x) { return x.a; }, foot: function (rows) { return sum(rows, function (x) { return x.a; }); } },
      { label: L('pts')[0], title: L('pts')[1], num: true, key: true, html: function (x) { return x.g + x.a; }, foot: function (rows) { return sum(rows, function (x) { return x.g + x.a; }); } },
      { label: L('pim')[0], title: L('pim')[1], num: true, html: function (x) { return x.pim; }, foot: function (rows) { return sum(rows, function (x) { return x.pim; }); } }
    ];
    if (!log.some(function (x) { return x.pim; })) cols.pop();
    if (oneNo(log)) cols.splice(3, 1);
    if (showTeam) cols.splice(1, 0, teamLogCol());
    return simpleTable(cols, log, footL);
  }
  function goalieLogTable(log, showTeam, footLabel) {
    var footL = footLabel || t('seasonTotal');
    var cols = [
      { label: t('date'), title: t('date'), html: logDate(log), foot: function () { return esc(footL); } },
      { label: t('opp'), title: t('opp'), html: function (x) { var o = T[x.opp]; return o ? '<span class="tcell">' + tchip(o.abb, true) + '<a class="tl wide" href="#team-' + o.id + '">' + esc(o.name) + '</a></span>' : ''; } },
      { label: t('result'), title: t('result'), html: function (x) { return chip(x.r, '') + ' <a class="tl" href="#game-' + x.game.id + '">' + x.gf + '-' + x.ga + '</a>'; } },
      { label: L('ga')[0], title: L('ga')[1], num: true, key: true, html: function (x) { return x.ga; }, foot: function (rows) { return sum(rows, function (x) { return x.ga; }); } }
    ];
    if (showTeam) cols.splice(1, 0, teamLogCol());
    return simpleTable(cols, log, footL);
  }
  /* Numbers of one person, team by team. The two rows always add up to the "all teams" totals. */
  function byTeamHtml(pp, mode, list) {
    /* one team, for the choice shown: season, playoffs or both */
    var line = function (a, pos) {
      var se = mode === 'po' ? null : ((pos === 'g' ? splitG : splitS)[pp.id] || {})[a], z = mode === 'season' ? null : (pos === 'g' ? pp.poG : pp.poS), b = z && poFor(z, a, pos);
      return addLines(se, b && b.gp ? b : null, pos);
    };
    var teamCell2 = function (a) { var tm = TA[a]; return tm ? '<span class="tcell">' + tchip(a, true) + '<a class="tl strong" href="#team-' + tm.id + '">' + esc(tm.name) + '</a>' + ((pp.sub || pp.main && a !== pp.main) ? '<em class="subtag" title="' + esc(t('alsoPlayed')) + '">' + t('subTag') + '</em>' : '') + '</span>' : esc(a); };
    var rowsOf = function (pos) { return list.map(function (a) { return { a: a, s: line(a, pos) }; }).filter(function (r) { return r.s; }); };
    var out = '';
    var rows = rowsOf('s');
    if (rows.length) {
      var num = function (k, f, key) { return { label: L(k)[0], title: L(k)[1], num: true, key: key, html: function (r) { return f(r.s); }, foot: function (rs) { return sum(rs, function (r) { return f(r.s); }); } }; };
      out += simpleTable([
        { label: t('teamCol'), title: t('teamCol'), html: function (r) { return teamCell2(r.a); }, foot: function () { return esc(t('all')); } },
        num('gp', function (s) { return s.gp; }), num('g', function (s) { return s.g; }, true), num('a', function (s) { return s.a; }, true), num('pts', function (s) { return s.g + s.a; }, true),
        { label: L('pim')[0], title: L('pim')[1], num: true, html: function (r) { return mins(r.s.pim); }, foot: function (rs) { return mins(sum(rs, function (r) { return r.s.pim; })); } }
      ], rows, t('all'));
    }
    var grows = rowsOf('g');
    if (grows.length) {
      var gn = function (k, f) { return { label: L(k)[0], title: L(k)[1], num: true, html: function (r) { return f(r.s); }, foot: function (rs) { return sum(rs, function (r) { return f(r.s); }); } }; };
      out += (out ? '<div class="box-sub"></div>' : '') + simpleTable([
        { label: t('teamCol'), title: t('teamCol'), html: function (r) { return teamCell2(r.a); }, foot: function () { return esc(t('all')); } },
        gn('gp', function (s) { return s.gp; }), gn('w', function (s) { return s.w; }), gn('l', function (s) { return s.l; }), gn('ga', function (s) { return s.ga; }),
        { label: L('gaa')[0], title: L('gaa')[1], num: true, key: true, html: function (r) { return r.s.gp ? f2(r.s.ga / r.s.gp) : '-'; }, foot: function (rs) { var n = sum(rs, function (r) { return r.s.gp; }); return n ? f2(sum(rs, function (r) { return r.s.ga; }) / n) : '-'; } }
      ], grows, t('all'));
    }
    return out ? '<section class="sec">' + secH(t('byTeam')) + out + '</section>' : '';
  }

  /* The same person elsewhere: the section profile, the other leagues of this section, the other sections.
   * Navigation only: each section keeps its own data. People not in the registry yet get no links. */
  /* The other leagues are league badges (docs/presentation.md): the league part opens this person's page in that league,
   * the team chips inside open the team pages there. */
  function crossLinks(pp) {
    var w = IDS.who[pp.id] || (pp.quiet ? { lg: [], xs: [] } : null); if (!w) return '';
    var reg = D.registry || [], secs = D.sections || {}, base = D.base || '../', top = D.root || '../../';
    var a = function (href, label) { return '<a class="lnk" href="' + esc(href) + '#player-' + esc(pp.id) + '">' + esc(label) + '</a>'; };
    var badges = w.lg.map(function (x) {
      var l = reg.filter(function (r) { return r.slug === x.slug; })[0]; if (!l) return '';
      var home = base + l.path + '/';
      return LDLook.leagueBadge({ slug: l.slug, short: l.short, name: l.name, logo: l.logo }, {
        href: home + '#player-' + pp.id, title: t('inLeague', { p: pp.name, l: l.name }), theme: l.theme,
        teams: x.teams.map(function (abb) { var tm = (l.teams || []).filter(function (y) { return y.abb === abb; })[0] || { abb: abb }; return { abb: abb, name: tm.name, href: tm.id ? home + '#team-' + tm.id : '' }; })
      });
    }).join('');
    var bits = [a(base, t('sectionProfile', { s: secName(D.section) }))];
    w.xs.forEach(function (k) { if (secs[k]) bits.push(a(top + secs[k].path + '/', t('sectionProfile', { s: secName(secs[k]) }))); });
    return '<p class="note pxl">' + t('alsoIn') + ' ' + (badges ? '<span class="lgbs">' + badges + '</span> ' : '') + bits.join(' · ') + '</p>';
  }

  /* What the total is made of: season, playoffs, total. The same rule for substitute games as the rest of the page. */
  function seasonPoHtml(sk, psk, gl, pgl) {
    var zs = { gp: 0, g: 0, a: 0, p: 0, pim: 0 }, zg = { gp: 0, w: 0, l: 0, t: 0, sa: 0, sv: 0, ga: 0, so: 0 };
    var tot = function (a, b, keys) { var o = {}; keys.forEach(function (k) { o[k] = (a[k] || 0) + (b[k] || 0); }); return o; };
    var lbl = { label: '', title: '', html: function (x) { return x.href ? '<a class="tl strong" href="' + x.href + '">' + esc(x.l) + '</a>' : '<b>' + esc(x.l) + '</b>'; } };
    var out = '';
    if (psk || sk) {
      var a = sk || zs, b = psk || zs, rows = [{ l: t('seasonCol'), s: a, href: '#players' }, { l: t('poCol'), s: b, href: '#playoffs' }, { l: t('totalCol'), s: tot(a, b, ['gp', 'g', 'a', 'p', 'pim']) }];
      var n = function (k, f, key) { return { label: L(k)[0], title: L(k)[1], num: true, key: key, html: function (x) { return f(x.s); } }; };
      out += simpleTable([lbl, n('gp', function (s) { return s.gp; }), n('g', function (s) { return s.g; }, true), n('a', function (s) { return s.a; }, true), n('pts', function (s) { return s.p != null ? s.p : s.g + s.a; }, true),
        n('pgp', function (s) { return s.gp ? f2((s.p != null ? s.p : s.g + s.a) / s.gp) : '0.00'; }), n('pim', function (s) { return mins(s.pim); })], rows);
    }
    if (pgl || gl) {
      var c = gl || zg, d = pgl || zg, grows = [{ l: t('seasonCol'), s: c, href: '#goalies' }, { l: t('poCol'), s: d, href: '#playoffs' }, { l: t('totalCol'), s: tot(c, d, ['gp', 'w', 'l', 't', 'sa', 'sv', 'ga', 'so']) }];
      var m = function (k, f, key) { return { label: L(k)[0], title: L(k)[1], num: true, key: key, html: function (x) { return f(x.s); } }; };
      out += (out ? '<div class="box-sub"></div>' : '') + simpleTable([lbl, m('gp', function (s) { return s.gp; }), m('w', function (s) { return s.w; }), m('l', function (s) { return s.l; }),
        m('ga', function (s) { return s.ga; }), m('gaa', function (s) { return s.gp ? f2(s.ga / s.gp) : '-'; }, true), m('so', function (s) { return s.so; })], grows);
    }
    return '<section class="sec">' + secH(t('seasonAndPo')) + out + '</section>';
  }

  /* The visitor links a player on the "Moi" page only (viewMe). Their own page has the button that drops the choice; other player pages have nothing. */
  var meBtn = function (id) { return isMe(id) ? '<button type="button" class="btn o mebtn" data-me="">★ ' + t('unlinkMe') + '</button>' : ''; };
  /* Wide screens: the person in short at the left (numbers, ranks, season and playoffs, links), every game at the right. Phones: the
   * same, one under the other. The season / playoffs switch drives the numbers, the ranks, the log. */
  /* The past seasons of a person in all our leagues, from the tools (askCareer in 3-live.js): one line per season and league. Never the season
   * of this page: its numbers are above, live. Nothing shows when the page cannot ask (the preview made of one file). */
  function careerHtml(pp) {
    var c = LIVE.career[pp.id]; if (!c) return '';
    var box = function (html) { return '<section class="sec career">' + secH(t('careerH')) + html + '</section>'; }, msg = function (k) { return box('<p class="empty">' + t(k) + '</p>'); };
    if (!c.rows) return msg(c.off ? 'careerOff' : 'careerWait');
    if (!c.rows.length) return msg('careerNone');
    var all = {}; (D.menu || []).forEach(function (s) { s.leagues.forEach(function (l) { all[l.slug] = Object.assign({ name: l.short, href: (D.root || '../../') + s.path + '/' + l.path + '/' }, l); }); });
    var table = function (pos) {
      var rows = c.rows.filter(function (r) { return r.pos === pos; }); if (!rows.length) return '';
      var n = rows.filter(function (r, i) { r.first = !i || rows[i - 1].season !== r.season; return r.first; }).length;
      var num = function (k, get, o) { return Object.assign({ label: L(k)[0], title: L(k)[1], num: true, html: get, foot: function (l) { return sum(l, get); } }, o); };
      var per = function (k, top) { return num(k, function (r) { return r.gp ? f2(r[top] / r.gp) : '–'; }, { foot: function (l) { var g = sum(l, function (r) { return r.gp; }); return g ? f2(sum(l, function (r) { return r[top]; }) / g) : '–'; } }); };
      var of = function (k) { return function (r) { return r[k]; }; };
      /* A league that no longer runs (3v3 C, 4v4 BC): the same badge with the LDHML logo, and no link: it has no page. */
      var lgOf = function (r) {
        var l = all[r.league], s = String(r.name || '').replace(/(\d) ?vs ?(\d)/i, '$1v$2');
        return l ? LDLook.leagueBadge(l, { href: l.href }) : LDLook.leagueBadge({ slug: '', short: s, name: 'LDHML ' + s, logo: 'dek', theme: 'asphalt' }, { title: t('oldLeague', { l: 'LDHML ' + s }) });
      }, po = function (r) { return r.po ? ' <small class="cpo">' + esc(t('careerPo', { n: r.po })) + '</small>' : ''; };
      var cols = [num('gp', of('gp'))].concat(pos === 's' ?
        [num('g', of('g')), num('a', of('a')), num('pts', of('p'), { key: true }), per('pgp', 'p'), num('pim', function (r) { return mins(r.pim); }, { foot: function (l) { return mins(sum(l, function (r) { return r.pim; })); } })] :
        [num('w', of('w')), num('l', of('l')), num('t', of('t')), num('ga', of('ga')), Object.assign(per('gaa', 'ga'), { key: true }), num('so', of('so'))]);
      /* One line per season (some people have 80 lines): its leagues open under it. A season in one league: the league is on the line. */
      var line = function (label, r, cls) { return '<tr' + (cls || '') + '><td>' + label + '</td>' + cols.map(function (c) { return '<td class="num' + (c.key ? ' key' : '') + '">' + c.html(r) + '</td>'; }).join('') + '</tr>'; };
      var seasons = []; rows.forEach(function (r) { if (r.first) seasons.push([r]); else seasons[seasons.length - 1].push(r); });
      var body = seasons.map(function (l) {
        if (l.length === 1) return line('<b class="cs">' + esc(l[0].season) + '</b> ' + lgOf(l[0]) + po(l[0]), l[0]);
        var all1 = {}, id = pos + l[0].season, on = !!ui.career[id]; ['gp', 'g', 'a', 'p', 'pim', 'w', 'l', 't', 'ga', 'so', 'po'].forEach(function (k) { all1[k] = sum(l, function (r) { return r[k] || 0; }); });
        return line('<button type="button" class="cs cx" data-career="' + esc(id) + '" aria-expanded="' + on + '">' + esc(l[0].season) + '</button> <small class="cpo">' + esc(t('nLeagues', { n: l.length })) + '</small>' + po(all1), all1) +
          (on ? l.map(function (r) { return line(lgOf(r) + po(r), r, ' class="cin"'); }).join('') : '');
      }).join('');
      return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">' + t('seasonCol') + '</th>' + cols.map(function (c) { return '<th scope="col" class="num" title="' + esc(c.title) + '">' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' + body +
        '</tbody><tfoot><tr><td>' + esc(n === 1 ? t('oneSeason') : t('nSeasons', { n: n })) + '</td>' + cols.map(function (c) { return '<td class="num">' + c.foot(rows) + '</td>'; }).join('') + '</tr></tfoot></table></div>';
    };
    var gp = function (pos) { return sum(c.rows.filter(function (r) { return r.pos === pos; }), function (r) { return r.gp; }); }, order = gp('g') > gp('s') ? ['g', 's'] : ['s', 'g'], two = gp('g') && gp('s');
    return box(order.map(function (pos) { var h = table(pos); return h && (two ? '<h3 class="lab tt">' + t('careerAs')[pos] + '</h3>' : '') + h; }).join('') + '<p class="note">' + t('careerNote') + '</p>');
  }
  function viewPlayer(r) {
    var pp = people[r.id]; if (!pp) return LIVE.oursWait && /^L\d+$/.test(r.id) ? '<p class="empty">' + t('careerWait') + '</p>' : viewNotFound();   // maybe on our lineup: the answer is on its way
    var hasS = !!(pp.skater || pp.goalie), pS = poPart(pp.id, 's'), pG = poPart(pp.id, 'g'), hasP = !!(pS || pG);
    var mode = hasS && hasP ? ownMode() : hasP ? 'po' : 'season', pick = function (a, b, pos) { return mode === 'season' ? a : mode === 'po' ? b : addLines(a, b, pos); };
    var sk = pick(pp.skater, pS, 's'), gl = pick(pp.goalie, pG, 'g'), no = jerseyOf(pp.id), rk = pp.rank, gf = goalieFirst(pp);
    /* every team, the ones of the playoffs too */
    var tms = pp.teams.slice(); [pp.poS, pp.poG].forEach(function (z) { if (z) z.teams.forEach(function (a) { if (tms.indexOf(a) < 0) tms.push(a); }); });
    /* The main team first, in a frame; then "SUB:" and the teams this person subbed for. tms is already in that order. */
    var multi = tms.length > 1, multiT = pp.main && multi && !pp.sub;
    var tlink = function (a) { var tm = TA[a]; return tm ? '<a href="#team-' + tm.id + '"' + (multiT && a === pp.main ? ' class="is-main" title="' + esc(t('mainTag')) + '"' : '') + '>' + tchip(a) + '<span>' + esc(tm.name) + '</span></a>' : ''; };
    var teamLinks = '<div class="pteams">' + (pp.sub ? '<span class="also" title="' + esc(t('alsoPlayed')) + '">' + t('alsoShort') + '</span>' : '') + (multiT ? tlink(pp.main) + '<span class="also" title="' + esc(t('alsoPlayed')) + '">' + t('alsoShort') + '</span>' + tms.slice(1).map(tlink).join('') : tms.map(tlink).join('')) + '</div>';
    var none = !hasS && !hasP, pos = [pp.skater || pp.poS || (none && pp.quiet === 's') ? t('player') : '', pp.goalie || pp.poG || (none && pp.quiet === 'g') ? t('goalie') : '']; if (gf) pos.reverse();
    var mt = TA[pp.main || pp.teams[0]], nx = mt && allGames.filter(function (g) { return (g.away === mt.id || g.home === mt.id) && !g.cancelled && !played(eff(g)) && g.date >= todayStr(); })[0];
    var nGp = function (a, b) { return Math.max(a ? a.gp : 0, b ? b.gp : 0) + ' ' + L('gp')[0]; };
    var bar = (hasS && hasP ? compBar({ all: nGp(addLines(pp.skater, pS, 's'), addLines(pp.goalie, pG, 'g')), season: nGp(pp.skater, pp.goalie), po: nGp(pS, pG) }) : '') + (multi ? scopeBar(true) : '');
    var head = '<header class="phead pl"><div><p class="kick">' + pos.filter(Boolean).join(' / ') + (pp.c ? ' · ' + t('captain') : '') + (no ? ' · <span class="no">#' + esc(no) + '</span>' : '') + '</p>' + title1(pp.name) + '</div></header><div class="pbar">' + teamLinks +
      (nx ? '<a class="lnk nx" href="#game-' + nx.id + '">' + t('nextShort') + ' : ' + esc(fmtShort(nx.date) + ' ' + fTime(nx.time)) + ' →</a>' : '') + meBtn(pp.id) + '</div>' + (bar ? '<div class="controls comps">' + bar + '</div>' : '');
    var block = function (title, tl, rows) { return '<div class="pnum">' + (title ? '<h3 class="lab tt">' + title + '</h3>' : '') + tl + (rows ? '<div class="box kvs">' + rows + '</div>' : '') + '</div>'; };
    var bs = sk ? block(gl ? t('skaterStats') : '', skTiles(sk), skRanks(sk, linesOf(mode, 's'), mode !== 'all') + kv(t('ptsPerGame'), sk.gp ? f2(sk.p / sk.gp) : '0.00') + kv(L('pim')[1], mins(sk.pim)) + (rk.s ? kv(t('ratingS'), esc(rk.s)) : '')) : '';
    var q = linesOf(mode, 'g').filter(function (y) { return y.gp >= (mode === 'po' ? 1 : 2); });
    var bg = gl ? block(sk ? t('goalieStats') : '', gkTiles(gl), (rankIn(q, function (y) { return -y.gaa; }, gl.id) ? kv(t('gaaFull'), rankIn(q, function (y) { return -y.gaa; }, gl.id), mode === 'all' ? '' : '#goalies') : '') +
      kv(t('record'), gl.w + '-' + gl.l + '-' + gl.t) + kv(L('so')[1], gl.so) + (rk.g ? kv(t('ratingG'), esc(rk.g)) : '')) : '';
    var side = '<div class="pnums">' + (gf ? bg + bs : bs + bg) + '</div>' + (pp.sex === 'f' && sk && dblGoals() ? '<p class="note">' + t('womanNote') + '</p>' : '') + (mode === 'all' ? seasonPoHtml(pp.skater, pS, pp.goalie, pG) : '') + crossLinks(pp);
    var inScope = function (x) { return !multi || !pp.main || SCOPE === 'all' || abbOfTeam(x.team) === pp.main; };
    var logOf = function (a, b) { return (mode === 'po' ? [] : a[pp.id] || []).concat(mode === 'season' ? [] : (b || {})[pp.id] || []).filter(inScope).sort(byDateDesc); };
    var ls = logOf(logS, PO.logS), lg = logOf(logG, PO.logG);
    var mixed = function (l) { return l.some(function (x) { return abbOfTeam(x.team) !== (pp.main || pp.teams[0]); }); }, foot = t(mode === 'po' ? 'poCol' : mode === 'all' ? 'totalCol' : 'seasonCol');
    var title = t(mode === 'po' ? 'poLog' : 'gameLog'), logs = [];
    if (ls.length) logs.push('<section class="sec">' + secH(title) + skaterLogTable(ls, mixed(ls), foot) + (mode !== 'po' && sk && ls.length !== sk.gp ? '<p class="note">' + t('logGap', { n: ls.length, gp: sk.gp }) + '</p>' : '') + '</section>');
    if (lg.length) logs[gf ? 'unshift' : 'push']('<section class="sec">' + secH(title + (ls.length ? ' · ' + t('goalie') : '')) + goalieLogTable(lg, mixed(lg), foot) + '</section>');
    var body = logs.join('') || '<section class="sec"><p class="empty">' + t(none ? 'noNbP' : 'noLog') + '</p></section>';
    if (multi) body += byTeamHtml(pp, mode, tms);
    body += careerHtml(pp);
    return head + '<div class="pcols"><div class="pside">' + side + '</div><div class="pmain">' + body + '</div></div>';
  }

  /* ---- game page ---- */
  function timelineHtml(g, b) {
    var nP = periodCount(b), W = 720, pad = 18, per = 720;
    /* Black or white text, whichever reads better on the team colour. */
    var inkOn = function (hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff';
      var v = parseInt(m[1], 16), r = v >> 16, g2 = (v >> 8) & 255, b2 = v & 255;
      return (0.299 * r + 0.587 * g2 + 0.114 * b2) > 150 ? '#111' : '#fff';
    };
    var scale = (W - 2 * pad) / (nP * per), axis = 92, H = 196;
    var X = function (s) { return pad + s * scale; };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(t('timeline')) + '">';
    for (var k = 0; k <= nP; k++) svg += '<line class="pb" x1="' + X(k * per) + '" y1="22" x2="' + X(k * per) + '" y2="' + (H - 22) + '"/>';
    svg += '<line class="axis" x1="' + X(0) + '" y1="' + axis + '" x2="' + X(nP * per) + '" y2="' + axis + '"/>';
    for (var i = 0; i < nP; i++) svg += '<text x="' + X(i * per + per / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + perLabel(i) + '</text>';
    var awayAbb = abbOfTeam(g.away), homeAbb = abbOfTeam(g.home), last = [-99, -99], level = [0, 0], tally = [0, 0], approx = [false, false];
    var nameOf = function (id) { return (people[U(id)] || {}).name || BOX.names[id] || ''; };
    b.goals.slice().sort(function (x, y) { return ((x[0] - 1) * per + per - clockSec(x[1])) - ((y[0] - 1) * per + per - clockSec(y[1])); }).forEach(function (go) {
      var side = go[2] === awayAbb ? 0 : 1;
      var x = X((go[0] - 1) * per + per - Math.min(per, clockSec(go[1])));
      level[side] = (x - last[side] < 25) ? Math.min(2, level[side] + 1) : 0;
      last[side] = x;
      /* A goal counts for 2 when a woman scores in the mixed leagues. go[6] holds the value; a team goal has no known value. */
      var val = go[6] == null ? 1 : go[6];
      if (go[6] == null && b.amb && b.amb.indexOf(go[2]) >= 0) approx[side] = true;
      tally[side] += val;
      var y = side === 0 ? axis - 26 - level[side] * 25 : axis + 26 + level[side] * 25;
      var who = (go[3] ? nameOf(go[3]) : t('teamGoal')) + (val > 1 ? ' ×' + val : '');
      var assists = (go[4] || []).map(nameOf).filter(Boolean).join(', ');
      /* The tooltip is built from these data attributes (see showTip). */
      var tipAttrs = ' data-tip-time="' + esc(go[1] + ' · ' + perLabel(go[0] - 1)) + '" data-tip-who="' + esc(who) + '" data-tip-ast="' + esc(assists) + '"' +
        ' data-tip-team="' + esc(go[2]) + '" data-tip-score="' + esc(awayAbb + ' ' + tally[0] + (approx[0] ? '+' : '') + ' - ' + tally[1] + (approx[1] ? '+' : '') + ' ' + homeAbb) + '"';
      var inner = '<line class="stem" x1="' + x + '" y1="' + axis + '" x2="' + x + '" y2="' + y + '"/>' + (val > 1 ? '<circle class="ring" cx="' + x + '" cy="' + y + '" r="15.5"/>' : '') + '<circle class="dot" cx="' + x + '" cy="' + y + '" r="11.5"/><text class="num" x="' + x + '" y="' + (y + 4.5) + '" text-anchor="middle" style="fill:' + inkOn(colorOf(go[2])) + '">' + tally[side] + (approx[side] ? '+' : '') + '</text><circle class="hit" cx="' + x + '" cy="' + y + '" r="16"/>';
      var wrap = '<g class="goal" style="--tc:' + colorOf(go[2]) + '"' + tipAttrs + '>' + inner + '</g>';
      svg += (go[3] && people[U(go[3])]) ? '<a href="#player-' + U(go[3]) + '" aria-label="' + esc(go[1] + ' ' + go[2] + ' ' + who) + '">' + wrap + '</a>' : wrap;
    });
    svg += '</svg>';
    var lg = function (id) { var tm = T[id]; return '<span class="tcell">' + tchip(tm.abb, true) + esc(tm.name) + '</span>'; };
    return '<div class="timeline">' + svg + '<div class="legend">' + lg(g.away) + (b.goals.some(function (x) { return x[6] > 1; }) ? '<span>' + t('dblLegend') + '</span>' : '') + lg(g.home) + '</div>' + (b.amb ? '<p class="note">' + t('ambNote') + '</p>' : '') + '</div>';
  }
  var perName = function (i) { return i < 3 ? t('period', { n: i + 1 }) : t('overtime'); };
  function goalsHtml(g, b) {
    var out = '', cur = 0;
    b.goals.forEach(function (go) {
      if (go[0] !== cur) { cur = go[0]; out += '<h3>' + perName(cur - 1) + '</h3>'; }
      var ast = '<span class="assist">' + (go[4].length ? go[4].map(function (id) { return pLink(id, '', ''); }).join(', ') : t('noAssist')) + '</span>';
      out += '<div class="gl"><time>' + esc(go[1]) + '</time>' + tchip(go[2], true) + '<div>' + (go[3] ? pLink(go[3], '', 'scorer') : '<span class="team-only">' + t('teamGoalS') + '</span>') + (go[6] > 1 ? ' <span class="tag x2">×' + go[6] + '</span>' : '') + ast + '</div></div>';
    });
    return '<div class="box goals">' + out + '</div>';
  }
  function pensHtml(b) {
    if (!b.pens.length) return '<p class="empty">' + t('noPens') + '</p>';
    var out = '', cur = 0;
    b.pens.forEach(function (p) {
      if (p[0] !== cur) { cur = p[0]; out += '<h3>' + perName(cur - 1) + '</h3>'; }
      var who = p[3] ? pLink(p[3], '', 'strong') : '<span class="team-only">' + t('teamCol') + '</span>';
      out += '<div class="pen"><time>' + esc(p[1]) + '</time><span>' + who + ' ' + tchip(p[2], true) + '</span><span>' + esc(p[4] === 'mineure' ? t('minor') : p[4]) + '</span></div>';
    });
    return '<div class="box goals">' + out + '</div>';
  }
  function boxTeamHtml(g, b, teamId) {
    var i = boxIndex(b, teamId), bt = b.t[i], tm = T[teamId];
    var sk = bt.sk.slice().sort(function (x, y) { return (y[2] + y[3]) - (x[2] + x[3]) || y[2] - x[2]; });
    var cols = [
      { label: '#', title: '#', html: function (r) { return '<span class="jn">' + esc(r[1]) + '</span>'; } },
      { label: t('player'), title: t('player'), html: function (r) { return pLink(r[0], BOX.names[r[0]]); }, foot: function () { return esc(t('total')); } },
      { label: L('g')[0], title: L('g')[1], num: true, key: true, html: function (r) { return r[2]; }, foot: function (rows) { return sum(rows, function (r) { return r[2]; }); } },
      { label: L('a')[0], title: L('a')[1], num: true, key: true, html: function (r) { return r[3]; }, foot: function (rows) { return sum(rows, function (r) { return r[3]; }); } },
      { label: L('pts')[0], title: L('pts')[1], num: true, key: true, html: function (r) { return r[2] + r[3]; }, foot: function (rows) { return sum(rows, function (r) { return r[2] + r[3]; }); } },
      { label: L('pim')[0], title: L('pim')[1], num: true, html: function (r) { return r[4]; }, foot: function (rows) { return sum(rows, function (r) { return r[4]; }); } }
    ];
    var gcols = [
      { label: t('goalie'), title: t('goalie'), html: function (r) { return pLink(r[0], BOX.names[r[0]]); } },
      { label: L('sa')[0], title: L('sa')[1], num: true, html: function (r) { return r[4]; } },
      { label: L('sv')[0], title: L('sv')[1], num: true, html: function (r) { return r[5]; } },
      { label: L('ga')[0], title: L('ga')[1], num: true, key: true, html: function (r) { return r[6]; } }
    ];
    return '<section><div class="box-h" style="--tc:' + colorOf(tm.abb) + '">' + tchip(tm.abb, true) + '<a href="#team-' + tm.id + '">' + esc(tm.name) + '</a></div>' +
      simpleTable(cols, sk, t('total')) +
      (bt.gk.length ? '<div class="box-sub">' + simpleTable(gcols, bt.gk) + '</div>' : '<p class="note box-sub">' + t('noGoalie') + '</p>') + '</section>';
  }

  /* ---- game page: a preview before the game, the box score during and after it ---- */
  function previewHtml(g) {
    var a = T[g.away], h = T[g.home]; if (!a || !h) return '';
    var met = allGames.filter(function (x) { return x.id !== g.id && played(eff(x)) && !liveOf(x.id) && ((x.away === a.id && x.home === h.id) || (x.away === h.id && x.home === a.id)); });
    var top = function (tm) { return skaters.filter(function (p) { return p.teams[0] === tm.abb; }).sort(function (x, y) { return y.p - x.p || y.g - x.g; }).slice(0, 3); };
    return '<section class="sec">' + secH(t('preview')) + '<div class="box kvs">' + [a, h].map(function (tm) {
      return '<div class="kv"><span>' + teamCell(tm.id) + '</span><span class="num"><b>' + ord(tm.pos) + '</b> · ' + recOf(tm.id) + ' ' + formHtml(tm.id) + '</span></div>'; }).join('') +
      (met.length ? met.map(function (x) { return kv(t('duel') + ' · ' + esc(fmtShort(x.date)) + (x.po ? ' ' + poChip(x) : ''), esc(abbOfTeam(x.away)) + ' ' + x.as + '-' + x.hs + ' ' + esc(abbOfTeam(x.home)), '#game-' + x.id); }).join('') : '<div class="kv"><span>' + t('firstDuel') + '</span></div>') + '</div></section>' +
      '<section class="sec">' + secH(t('watch')) + '<div class="two2">' + [a, h].map(function (tm) {
        return '<div class="box lc"><div class="lc-h"><h3>' + esc(tm.name) + '</h3><a href="#team-' + tm.id + '">' + t('tabRoster') + ' →</a></div><ol>' + top(tm).map(function (p) {
          return '<li class="' + meRow(p) + '"><a class="tl nm" href="#player-' + p.id + '">' + esc(p.name) + '</a><span class="rec num">' + p.g + ' ' + L('g')[0] + ' · ' + p.a + ' ' + L('a')[0] + '</span><b class="val num">' + p.p + '</b></li>'; }).join('') + '</ol></div>'; }).join('') + '</div></section>';
  }
  function viewGame(r) {
    var g = gameById[r.id]; if (!g) return viewNotFound();
    g = eff(g);
    var pl = played(g), b = boxOf(g.id), lv = g._live ? liveOf(g.id) : null, hasBox = !!(pl && b);
    var night = NIGHTS.filter(function (n) { return n.date === g.date; })[0];
    var row = function (id, sc, other) {
      var tm = T[id] || { abb: '?', name: '?', id: '' }, lose = pl && !lv && sc < other;
      return '<div class="gb-row' + (lose ? ' lose' : '') + '">' + tchip(tm.abb, true) + '<div class="nm"><a href="#team-' + tm.id + '">' + esc(tm.name) + '</a><small class="num">' + recOf(id) + (tm.pos ? ' · ' + ord(tm.pos) : '') + '</small></div>' + (pl ? led(sc, lose ? 'dim' : '', 44) : '') + '</div>';
    };
    var status = g.cancelled ? '<span class="tag s">' + t('cancelled') + '</span>' : lv ? liveBadge(lv) : '<span class="tag' + (pl ? ' s' : '') + '">' + (pl ? t('final') : esc(fTime(g.time))) + '</span>';
    var shots = lv ? '<div class="gb-shots"><span>' + t('shotsLive') + '</span><span>' + esc(abbOfTeam(g.away)) + ' <b>' + lv.sv + '</b></span><span>' + esc(abbOfTeam(g.home)) + ' <b>' + lv.sh + '</b></span></div>' : '';
    var out = '<div class="gp"><p class="kick">' + (night ? '<a href="' + nightHref(night) + '">' + nightTag(night) + '</a>' : '') + (g.po ? '' : ' · ' + t('regSeason')) + '</p>' +
      '<section class="neon gboard"><div class="gb-top">' + status + poTag(g) + '<span>' + esc(fmtShort(g.date) + ' · ' + fTime(g.time)) + ' · ' + esc(venueLine(g)) + '</span></div>' + row(g.away, g.as, g.hs) + row(g.home, g.hs, g.as) + shots + '</section>' +
      (lv ? liveOnIce(g, lv) : '');
    var tools = (!pl && !g.cancelled && startMs(g) > nowMs() ? '<button type="button" class="btn o" data-ics="game-' + esc(g.id) + '">' + ICON_CALADD + ' ' + t('icsGame') + '</button>' : '') + feedLink(g);
    if (tools) out += '<p class="gtools">' + tools + '</p>';
    if (!hasBox) return out + (lv || pl ? '<p class="note">' + (lv ? t('detailsSoon') : t('noBox')) + '</p>' : '') + (pl || g.cancelled ? '' : previewHtml(g)) + '</div>';
    /* periods, in their own table: never inside the team names */
    var np = periodCount(b), per = [];
    for (var i = 0; i < np; i++) per.push(i);
    out += '<div class="tbl-wrap pers"><table class="tbl"><thead><tr><th scope="col">' + t('team') + '</th>' + per.map(function (i) { return '<th scope="col" class="num">' + perLabel(i) + '</th>'; }).join('') + '<th scope="col" class="num" title="' + t('total') + '">T</th>' + (b.sh.length === 2 && !lv ? '<th scope="col" class="num">' + t('shots') + '</th>' : '') + '</tr></thead><tbody>' +
      [[g.away, g.as], [g.home, g.hs]].map(function (x) { var k = boxIndex(b, x[0]); return '<tr><td>' + teamCell(x[0]) + '</td>' + per.map(function (i) { return '<td class="num">' + (k >= 0 && b.pg[k][i] != null ? b.pg[k][i] : '') + '</td>'; }).join('') + '<td class="num key">' + x[1] + '</td>' + (b.sh.length === 2 && !lv ? '<td class="num">' + b.sh[k] + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
    var unscored = b.goals.filter(function (x) { return !x[3]; }).length;
    var side = ui.game.side === g.home ? g.home : g.away;
    out += '</div><section class="sec">' + secH(t('timeline')) + timelineHtml(g, b) + '</section>' +
      '<div class="two"><div><section class="sec">' + secH(t('goals')) + goalsHtml(g, b) + (unscored ? '<p class="note">' + t('unscored', { n: unscored, total: b.goals.length }) + '</p>' : '') + '</section></div>' +
      '<div><section class="sec">' + secH(t('penalties')) + pensHtml(b) + '</section></div></div>' +
      '<section class="sec">' + secH(t('boxScore')) + '<div class="seg full boxsel" role="group">' + [g.away, g.home].map(function (id) { return '<button type="button" data-set="game.side=' + id + '" aria-pressed="' + (id === side) + '">' + esc((T[id] || {}).name) + '</button>'; }).join('') + '</div>' +
      '<div class="boxes">' + [g.away, g.home].map(function (id) { return '<div class="' + (id === side ? 'on' : '') + '">' + boxTeamHtml(g, b, id) + '</div>'; }).join('') + '</div></section>';
    return out;
  }

  /* ---- live: penalty box and goalies for one game ---- */
  function liveOnIce(g, lv) {
    var side = function (id, pens, goalie) {
      var tm = T[id] || { abb: '?', name: '?' };
      var jerseys = pens.length ? pens.map(function (p) { return '<span class="pbx">' + jersey(tm.abb, p.no, 'sm') + '<b>' + esc(p.left) + '</b></span>'; }).join('') : '<span class="pbx-none">-</span>';
      return '<div class="oi" style="--tc:' + colorOf(tm.abb) + '"><div class="oi-h">' + tchip(tm.abb, true) + '<a href="#team-' + tm.id + '">' + esc(tm.name) + '</a></div>' +
        '<div class="oi-r"><span>' + t('goalieOn') + '</span><b>' + (goalie ? esc(goalie) : '-') + '</b></div>' +
        (pens.length ? '<div class="oi-r"><span>' + t('inBox') + '</span><div class="pbxs">' + jerseys + '</div></div>' : '') + '</div>';
    };
    if (!lv.penV.length && !lv.penH.length && !lv.goalieV && !lv.goalieH) return '';
    return '<section class="onice">' + side(g.away, lv.penV, lv.goalieV) + side(g.home, lv.penH, lv.goalieH) + '</section>';
  }
  function recentGoalsHtml(g) {
    var b = boxOf(g.id); if (!b || !b.goals.length) return '';
    var items = b.goals.slice(-3).reverse().map(function (x) {
      var tm = TA[x[2]];
      return '<li style="--tc:' + colorOf(x[2]) + '"><span class="gt">' + esc(perLabel((x[0] || 1) - 1)) + ' ' + esc(x[1]) + '</span><b>' + (tm ? esc(tm.abb) : esc(x[2])) + '</b> ' +
        (x[3] ? pLink(x[3], '', 'strong') : '<span>' + t('teamGoal') + '</span>') +
        (x[4].length ? '<small>' + x[4].map(function (id) { return pLink(id, '', ''); }).join(', ') + '</small>' : '') + '</li>';
    }).join('');
    return '<div class="rgoals"><h4>' + t('recentGoals') + '</h4><ul>' + items + '</ul></div>';
  }
  /* Link to the official NBHPA live page of a game. Only for games on today's date (the page is empty otherwise). */
  function feedLink(g) {
    if (g.date !== todayStr() || g.cancelled) return '';
    return ' <a class="lnk ext" href="https://admin.nbhpa.com/livegame/' + esc(g.id) + '" target="_blank" rel="noopener">' + t('officialFeed') + ' ↗</a>';
  }
  function liveCard(g0) {
    var g = eff(g0), lv = g._live ? liveOf(g.id) : null, x = LIVE.games[g.id];
    var pl = played(g), over = pl && !lv;
    var state = (lv ? liveBadge(lv) : over ? '<span class="fin">' + t('final') + '</span>' : g.cancelled ? '<span class="cxl">' + t('cancelled') + '</span>' : '<span class="pre">' + t('pregame', { t: esc(fTime(g.time)) }) + '</span>') + (g.po ? ' <b class="potag">' + t('poTag') + '</b>' : '');
    var row = function (id, sc, other, shots) {
      var tm = T[id] || { abb: '?', name: '?', id: '' };
      var lose = over && sc < other;
      return '<div class="lv-row' + (lose ? ' lose' : '') + '" style="--tc:' + colorOf(tm.abb) + '"><a class="lv-team" href="#team-' + tm.id + '"><b>' + esc(tm.abb) + '</b><span>' + esc(tm.name) + (shots != null ? ' · ' + shots + ' ' + t('shots').toLowerCase() : '') + '</span></a><span></span>' +
        (pl ? led(sc, lose ? 'dim' : 'glow') : '<span></span>') + '</div>';
    };
    var clock = lv ? '<div class="lv-clock"><small>' + t('clockLabel') + '</small>' + led(lv.clock, 'glow', 26) + '<span>' + esc(clockLabel(lv).split(' ')[0]) + '</span></div>' : '';
    return '<article class="lv' + (lv ? ' is-live' : '') + '"><a class="lv-head" href="#game-' + esc(g.id) + '" aria-label="' + esc(lv ? t('liveBox') : t('openGame')) + '"><div class="lv-top"><span>' + state + '</span><span class="lv-venue">' + esc(fTime(g.time)) + ' · ' + esc(venueLine(g)) + '</span></div>' + clock + '</a>' +
      row(g.away, g.as, g.hs, lv ? lv.sv : null) + row(g.home, g.hs, g.as, lv ? lv.sh : null) +
      (lv ? liveOnIce(g, lv) : '') + recentGoalsHtml(g) +
      '<div class="lv-foot"><a class="lnk lv-open" href="#game-' + esc(g.id) + '">' + (lv ? t('liveBox') : t('openGame')) + '</a>' + feedLink(g) + '</div></article>';
  }
  function viewLive() {
    var today = todayStr(), games = allGames;
    var list = games.filter(function (g) { return g.date === today; });
    var intro = title1(t('live')) + draftBtn() + '<p class="note">' + t('liveLede') + '</p>';
    if (!list.length) {
      var nx = games.filter(function (g) { return !played(g) && !g.cancelled; })[0];
      /* no game left (the season is over): say so, and show the last game night with its results */
      var night = nx ? nx.date : games.filter(function (g) { return played(eff(g)); }).map(function (g) { return g.date; }).sort().pop();
      return intro + '<p class="empty">' + (nx ? t('noGameToday', { d: esc(fmtDay(nx.date)) }) : t('noGameLeft', { d: night ? esc(fmtDay(night)) : '-' })) + '</p>' +
        (night ? '<div class="sec">' + gameRows(games.filter(function (g) { return g.date === night; })) + '</div>' : '');
    }
    /* Finished games step aside once something is still to play or on the ice. They stay one tap away. */
    var isDone = function (g) { var e = eff(g); return played(e) && !e._live; };
    var open = list.filter(function (g) { return !isDone(g); }), done = list.filter(isDone);
    if (!open.length || !done.length) return intro + '<h3 class="day">' + esc(fmtDay(today)) + '<small>' + plural(list.length, 'game', 'games') + '</small></h3><div class="lvs">' + list.map(liveCard).join('') + '</div>';
    return intro + '<h3 class="day">' + esc(fmtDay(today)) + '<small>' + plural(open.length, 'game', 'games') + '</small></h3><div class="lvs">' + open.map(liveCard).join('') + '</div>' +
      '<details class="lv-done" id="lvdone"' + (LIVE.doneOpen ? ' open' : '') + '><summary>' + t('doneGames', { n: done.length }) + '</summary><div class="lvs">' + done.map(liveCard).join('') + '</div></details>';
  }

  function viewNotFound() {
    return title1(t('notFound')) + '<p class="note">' + t('notFoundText') + '</p><p class="note"><a class="lnk" href="#home">' + t('backHome') + '</a></p>';
  }

  /* ================= chrome: ribbon, header, tab bar, search, footer ================= */
  /* Score ribbon (every page, the home page too: owner, 2026-12-15). While a game is live, a red cell to the live page stays at
   * its left, and the live games come first, in red. It holds every night of the season and the playoffs, NHL style, and opens on the last night and the
   * next one. Touch screens swipe it; with a mouse, an arrow at each end moves it. A game cell opens the game. */
  function renderRibbon() {
    var el = $('#ribbon'); if (!el) return;
    var live = liveList().length, isLv = function (g) { return !!liveOf(g.id); };
    var n = nightsNow(), start = n.last || n.cur;
    var arrow = function (d) { return '<button type="button" class="rib-ar" data-rib="' + d + '" aria-label="' + t(d < 0 ? 'ribPrev' : 'ribNext') + '"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="' + (d < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'; };
    var html = NIGHTS.map(function (x) {
      /* the Tab key stops only at the nights around today; the calendar has the others */
      var tab = [n.prev, n.last, n.cur, n.after].indexOf(x) < 0 ? ' tabindex="-1"' : '';
      var d = parseD(x.date), dd = function (o) { return esc(d.toLocaleDateString(loc(), o).replace('.', '')); };
      var rank = function (g) { return isLv(g) ? 0 : mineG(g) ? 1 : 2; };
      var gs = [0, 1, 2].reduce(function (l, k) { return l.concat(x.games.filter(function (g) { return rank(g) === k; })); }, []);
      return '<a class="rd' + (x === n.cur ? ' nx' : '') + (x === start ? ' st0' : '') + '"' + tab + ' href="' + nightHref(x) + '" aria-label="' + esc(fmtDay(x.date)) + '"><span>' + dd({ weekday: 'short' }) + '</span><b>' + d.getDate() + '</b><span>' + dd({ month: 'short' }) + '</span></a>' + gs.map(function (g0) {
        var g = eff(g0), st = gameState(g), score = st === 'final' || st === 'live';
        var line = function (id, sc, other) { var abb = abbOfTeam(id); return '<span class="t' + (st === 'final' && sc < other ? ' lo' : '') + '"><i style="--tc:' + colorOf(abb) + '"></i><span>' + esc(abb) + '</span>' + (score ? '<b>' + sc + '</b>' : '<em>' + recOf(id) + '</em>') + '</span>'; };
        return '<a class="rg' + (mineG(g) ? ' me' : '') + (st === 'live' ? ' live' : '') + '"' + tab + ' href="#game-' + esc(g.id) + '"><span class="st"><span>' + (st === 'live' ? '<u></u>' + esc(clockLabel(liveOf(g.id))) : st === 'final' ? t('final') : st === 'cxl' ? t('cancelled') : esc(fTime(g.time))) + '</span>' + (g.court ? '<i>S' + esc(g.court) + '</i>' : '') + '</span>' + line(g.away, g.as, g.hs) + line(g.home, g.hs, g.as) + '</a>';
      }).join('');
    }).join('');
    var out = (live ? '<a class="rib-live" href="#live"><u></u><b>' + t('live') + '</b></a>' : '') + arrow(-1) + '<div class="rib-sc">' + html + '</div>' + arrow(1) + '<a class="rib-cal" href="#schedule" aria-label="' + t('fullCal') + '" title="' + t('fullCal') + '">' + ICON_CAL + '</a>';
    if (el._html === out) return;
    /* a game starts or ends: tonight in view again; else the strip stays where the visitor left it */
    var sc = $('.rib-sc', el), x0 = sc && el._live === live ? sc.scrollLeft : -1;
    el._html = out; el._live = live; el.innerHTML = out; el.setAttribute('aria-label', t('ribbonL'));
    sc = $('.rib-sc', el);
    if (x0 >= 0) sc.scrollLeft = x0;
    else {
      /* the next night in view, with the last night before it when there is room (phones: its last game only) */
      var nx = $('.rd.nx', el), st0 = $('.rd.st0', el), w = sc.clientWidth;
      if (nx) sc.scrollLeft = Math.max(0, nx.offsetLeft - (live ? 0 : w < 700 || !st0 ? 96 : Math.min(nx.offsetLeft - st0.offsetLeft, w * 0.45)));
      else if (st0) sc.scrollLeft = st0.offsetLeft;
    }
    ribbonEnds();
  }
  /* The arrows: hidden when everything fits, dimmed at an end. */
  function ribbonEnds() {
    var el = $('#ribbon'), sc = el && $('.rib-sc', el); if (!sc) return;
    var max = sc.scrollWidth - sc.clientWidth;
    el.classList.toggle('fits', max <= 1 && !!sc.clientWidth);
    $('[data-rib="-1"]', el).setAttribute('aria-disabled', sc.scrollLeft <= 1);
    $('[data-rib="1"]', el).setAttribute('aria-disabled', sc.scrollLeft >= max - 1);
  }
  function moveRibbon(d) {
    var sc = $('#ribbon .rib-sc'), calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    sc.scrollBy({ left: d * sc.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
  }
  /* The main menu: tabs at the bottom on phones, links in the header on wide screens. The same pages in both, with "Séries" while the league has playoffs. */
  var menuKeys = function () { return ['home', 'live', 'schedule'].concat(PO.on ? ['playoffs'] : [], ['standings', 'leaders', 'me']); };
  var tabName = function (k) { return t(k === 'leaders' ? 'stats' : k); };
  var TAB_ICONS = {
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
    live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.5 16.5a6.4 6.4 0 0 1 0-9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.7 19.3a10.3 10.3 0 0 1 0-14.6M19.3 4.7a10.3 10.3 0 0 1 0 14.6"/>',
    playoffs: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5v1A3.5 3.5 0 0 0 8 10.5M16 6h3.5v1a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.5 20h7"/>',
    schedule: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    standings: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    leaders: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
    me: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>'
  };
  function tabIcon(k) {
    if (k === 'me' && ME) return '<span class="av">' + esc(ME.name.split(/[\s-]+/).filter(Boolean).map(function (w) { return w.charAt(0); }).filter(function (c, i, l) { return i === 0 || i === l.length - 1; }).join('').toUpperCase()) + '</span>';
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TAB_ICONS[k] + '</svg>';
  }
  var liveDot = function (k) { return k === 'live' && liveList().length ? '<i class="navdot" aria-hidden="true"></i>' : ''; };
  function renderChrome() {
    /* the league menu: every league of every section, nothing else (owner, 2026-12-17) */
    var nav = menuKeys(), reg = D.registry || [];
    var groups = (D.menu || []).map(function (s) { return { name: secName(s), links: s.leagues.map(function (l) { return { href: (D.root || '../../') + s.path + '/' + l.path + '/', label: l.short, logo: l.logo, theme: l.theme, on: l.slug === LG.slug }; }) }; });
    $('#top').innerHTML = LDLook.headBar({ home: '#home', homeLabel: t('home'), switcher: LDLook.switcher({ label: LG.short, small: season(), logo: (reg.filter(function (l) { return l.slug === LG.slug; })[0] || {}).logo, title: t('switchL'), groups: groups }),
      nav: '<nav class="nav" aria-label="' + t('mainNav') + '">' + nav.map(function (k) { return '<a href="#' + k + '" data-nav="' + k + '">' + (k === 'me' ? tabIcon(k) : '') + '<span>' + tabName(k) + '</span>' + liveDot(k) + '</a>'; }).join('') + '</nav>',
      end: '<button type="button" class="icobtn" data-search aria-label="' + t('search') + '">' + ICON_SEARCH + '</button>' });
    $('#tabbar').innerHTML = nav.map(function (k) { return '<a href="#' + k + '" data-tab="' + k + '">' + tabIcon(k) + '<span>' + tabName(k) + '</span>' + liveDot(k) + '</a>'; }).join('');
    $('#tabbar').setAttribute('aria-label', t('mainNav'));
    if (!$('#gs') || $('#ov').getAttribute('data-l') !== lang) {
      $('#ov').setAttribute('data-l', lang); $('#ov').setAttribute('aria-label', t('search'));
      $('#ov').innerHTML = '<div class="gs"><div class="gs-bar"><input id="gs" class="ctl" type="search" placeholder="' + t('search') + '" aria-label="' + t('search') + '" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="gs-res"><button type="button" class="icobtn" data-search-close aria-label="' + t('close') + '">✕</button></div><div class="gs-res" id="gs-res" role="listbox" hidden></div></div>';
    }
    $('#cband').innerHTML = LDLook.band(t('tagline'), t('leagueFull'));
    /* Only the language, and one line when live data is not available (updateFresh). The league menu has the other links. */
    /* LDHML.com: back to the entry page (owner, 2026-12-17) */
    $('#foot').innerHTML = '<p id="fresh" class="fresh" hidden></p><p class="foot-l"><a class="lnk" href="' + esc(D.root || '../../') + '">LDHML.com</a><button type="button" class="lnk langb" data-lang="' + (lang === 'fr' ? 'en' : 'fr') + '" aria-label="' + t('langAria') + '">' + t('langName') + '</button></p>';
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-league', LG.theme);
    updateFresh(); markNav();
  }
  function markNav() {
    var r = parseRoute();
    var key = r.me ? 'me' : { team: 'standings', player: 'leaders', players: 'leaders', goalies: 'leaders' }[r.name] || (r.name === 'game' ? (PO.on && (gameById[r.id] || {}).po ? 'playoffs' : 'schedule') : r.name);
    var mark = function (attr, k) { Array.prototype.forEach.call(document.querySelectorAll('[' + attr + ']'), function (a) { if (a.getAttribute(attr) === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); };
    mark('data-nav', key); mark('data-tab', key);
  }

  var VIEWS = { home: viewHome, me: viewMe, playoffs: viewPlayoffs, standings: viewStandings, schedule: viewSchedule, players: viewPlayers, goalies: viewGoalies, leaders: viewLeaders, live: viewLive, team: viewTeam, player: viewPlayer, game: viewGame };
  function parseRoute() {
    var h = String(location.hash || '').replace(/^#/, '');
    var m = h.match(/^(team|player|game)-([A-Za-z0-9]+)$/);
    /* An old player link with an NBHPA player_id still opens the person (U maps it to our id). */
    if (m) return { name: m[1], id: m[1] === 'player' ? U(m[2]) : m[2], me: m[1] === 'player' && isMe(U(m[2])) };
    if ((m = h.match(/^schedule-(\d{4}-\d{2}-\d{2})$/))) return { name: 'schedule', id: m[1] };
    if (h === 'me') return meHere() ? { name: 'player', id: ME.id, me: true } : { name: 'me', me: true };
    if (h === 'teams') return { name: 'standings' };   // the standings are the team list (old links)
    if (h !== 'team' && h !== 'player' && h !== 'game' && VIEWS.hasOwnProperty(h)) return { name: h };
    return { name: 'home' };
  }
  /* Calendar: the chosen night in the middle of the strip. Again once the fonts are there (they change the widths). */
  function centerNight() {
    var on = $('.nt[aria-current]'), el = on && on.parentNode;
    if (el) el.scrollLeft = Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2);
  }
  /* keepScroll: the same page drawn again (live data, a filter, a sort). The lists that scroll sideways ([data-keepx]) stay where they are. */
  function render(keepScroll) {
    var r = parseRoute(), keep = {};
    if (keepScroll) Array.prototype.forEach.call(document.querySelectorAll('[data-keepx]'), function (el) { keep[el.getAttribute('data-keepx')] = el.scrollLeft; });
    $('#main').innerHTML = VIEWS[r.name](r);
    Array.prototype.forEach.call(document.querySelectorAll('[data-keepx]'), function (el) {
      var x = keep[el.getAttribute('data-keepx')];
      if (x != null) el.scrollLeft = x;
    });
    if (!keepScroll) centerNight();
    renderRibbon(); markNav();
    var title = LG.name;
    if (r.name === 'team' && T[r.id]) title = T[r.id].name + ' | ' + LG.name;
    if (r.name === 'player' && people[r.id]) title = people[r.id].name + ' | ' + LG.name;
    if (r.name === 'playoffs') title = t('playoffs') + ' | ' + LG.name;
    if (r.name === 'game' && gameById[r.id]) { var gg = gameById[r.id]; title = abbOfTeam(gg.away) + (played(gg) ? ' ' + gg.as + '-' + gg.hs + ' ' : ' ' + t('vsS') + ' ') + abbOfTeam(gg.home) + ' | ' + LG.name; }
    document.title = title;
    if (!keepScroll) window.scrollTo(0, 0);
  }

  /* ================= global search (full-screen panel) ================= */
  var searchIndex;
  function buildSearch() {
    searchIndex = teams.map(function (x) { return { type: 'team', id: x.id, label: x.name, abb: x.abb, subs: [], n: norm(x.name + ' ' + x.abb) }; })
    .concat(Object.keys(people).map(function (k) { var p = people[k]; return { type: 'player', id: p.id, label: p.name, abb: p.main || p.teams[0], subs: p.teams.slice(1), n: norm(p.name) }; }));
  }
  buildSearch();
  var activeIdx = -1;
  function openSearch() { $('#ov').hidden = false; document.documentElement.classList.add('ov-open'); var i = $('#gs'); i.value = ''; runSearch(''); i.focus(); }
  function clearSearch() {
    var box = $('#gs-res'); if (box) { box.hidden = true; box.innerHTML = ''; }
    var inp = $('#gs'); if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    activeIdx = -1;
  }
  function closeSearch() {
    clearSearch();
    if ($('#ov').hidden) return;
    $('#ov').hidden = true; document.documentElement.classList.remove('ov-open');
    var b = $('[data-search]'); if (b) b.focus({ preventScroll: true });
  }
  function runSearch(value) {
    var box = $('#gs-res'), inp = $('#gs');
    var words = norm(value).split(/\s+/).filter(Boolean);
    if (!words.length) { clearSearch(); return; }
    var hits = searchIndex.filter(function (x) { return words.every(function (w) { return x.n.indexOf(w) >= 0; }); });
    hits.sort(function (a, b) {
      var sa = a.n.indexOf(words[0]) === 0 ? 0 : 1, sb = b.n.indexOf(words[0]) === 0 ? 0 : 1;
      return (a.type === b.type ? 0 : a.type === 'team' ? -1 : 1) || (sa - sb) || a.label.localeCompare(b.label);
    });
    hits = hits.slice(0, 30);
    box.innerHTML = hits.length ? hits.map(function (x, i) {
      return '<a class="gs-item" role="option" id="gs-o' + i + '" aria-selected="false" href="#' + x.type + '-' + x.id + '">' + (x.abb ? tchip(x.abb) : '') + '<span class="nm">' + esc(x.label) + '</span><span class="sub">' + esc(x.type === 'team' ? t('team') : x.subs.length ? t('alsoShort') + ' ' + x.subs.join(', ') : '') + '</span></a>';
    }).join('') : '<p class="gs-none">' + t('noMatch') + '</p>';
    box.hidden = false; inp.setAttribute('aria-expanded', 'true'); activeIdx = -1;
  }
  function moveActive(d) {
    var items = document.querySelectorAll('.gs-item'); if (!items.length) return;
    activeIdx = (activeIdx + d + items.length) % items.length;
    Array.prototype.forEach.call(items, function (el, i) { el.setAttribute('aria-selected', String(i === activeIdx)); });
    items[activeIdx].scrollIntoView({ block: 'nearest' });
    $('#gs').setAttribute('aria-activedescendant', items[activeIdx].id);
  }

  /* ================= goal tooltip (box score timeline) ================= */
  var tipEl = null;
  function showTip(g) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    var a = function (k) { return g.getAttribute('data-tip-' + k) || ''; };
    tipEl.style.setProperty('--tc', colorOf(a('team')).split(';')[0]);
    tipEl.innerHTML = '<span class="tip-time">' + esc(a('time')) + '</span><b>' + esc(a('who')) + '</b>' +
      '<span class="tip-team"><i></i>' + esc(a('team')) + '</span>' +
      (a('ast') ? '<span class="tip-ast">' + t('assistsLabel') + ' ' + esc(a('ast')) + '</span>' : '') +
      '<span class="tip-score">' + esc(a('score')) + '</span>';
    tipEl.hidden = false;
    var r = g.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var left = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
    var top = r.top - th - 10;
    if (top < 8) top = r.bottom + 10;
    tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
  }
  function hideTip() { if (tipEl) tipEl.hidden = true; }
  var tipTarget = function (e) { return e.target && e.target.closest ? e.target.closest('.timeline g.goal') : null; };
  document.addEventListener('mouseover', function (e) { var g = tipTarget(e); if (g) showTip(g); });
  document.addEventListener('mouseout', function (e) { if (tipTarget(e)) hideTip(); });
  document.addEventListener('focusin', function (e) { var g = tipTarget(e) || (e.target.querySelector && e.target.querySelector('g.goal')); if (g) showTip(g); });
  document.addEventListener('focusout', hideTip);
  window.addEventListener('hashchange', hideTip);
  window.addEventListener('scroll', hideTip, true);
  window.addEventListener('scroll', function (e) { if (e.target.className === 'rib-sc') ribbonEnds(); }, true);
  window.addEventListener('resize', ribbonEnds);
  /* the fonts change the widths: place the ribbon again when they are there */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { var el = $('#ribbon'); if (el && el._html) { el._html = el._live = null; renderRibbon(); } });

  /* ================= events ================= */
  function setPath(p, v) { var a = p.split('.'); ui[a[0]][a[1]] = v; }
  document.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'lvdone') LIVE.doneOpen = e.target.open; }, true);
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    LDLook.closeSwitchers(e.target);
    var el = e.target.closest('[data-set],[data-sort],[data-sortgo],[data-lang],[data-scope],[data-me],[data-mehide],[data-ics],[data-search],[data-search-close],[data-rib],[data-career]');
    if (!el) { if (e.target.closest('.gs-item')) closeSearch(); return; }
    var at = function (k) { return el.getAttribute('data-' + k); }, has = function (k) { return el.hasAttribute('data-' + k); };
    if (has('career')) { var ck = at('career'); ui.career[ck] = !ui.career[ck]; render(true); refocus('career', ck); }
    else if (has('rib')) moveRibbon(+at('rib'));
    else if (has('search')) openSearch();
    else if (has('search-close')) closeSearch();
    else if (has('ics')) downloadIcs(at('ics'));
    else if (has('mehide')) { hideMeBanner(); render(true); $('#main').focus({ preventScroll: true }); }
    else if (has('me')) { setMe(at('me')); renderChrome(); if (!ME && location.hash !== '#me') location.hash = '#me'; else render(false); }
    else if (has('set')) { var kv = at('set').split('='); setPath(kv[0], kv[1]); render(true); refocus('set', at('set')); }
    else if (has('scope')) {
      SCOPE = at('scope');
      try { localStorage.setItem('ldhml-scope', SCOPE); } catch (err) { /* ignore */ }
      buildModel(); buildSearch(); render(true); refocus('scope', SCOPE === 'all' ? 'main' : 'all');
    } else if (has('sortgo')) { var s = at('sortgo').split('|'); ui.sort[s[0]] = { k: s[1], dir: s[2] }; if (has('comp')) ui.comp.v = at('comp'); }   // the link then opens the table
    else if (has('sort')) {
      var p = at('sort').split('|'), cur = ui.sort[p[0]];
      ui.sort[p[0]] = (cur && cur.k === p[1]) ? { k: p[1], dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { k: p[1], dir: p[2] };
      render(true); refocus('sort', at('sort'));
    } else if (has('lang')) {
      lang = at('lang');
      try { localStorage.setItem('ldhml-lang', lang); } catch (err) { /* ignore */ }
      renderChrome(); render(true);
    }
  });
  /* The page was drawn again: keep the keyboard focus on the same control. */
  function refocus(k, v) { var n = document.querySelector('[data-' + k + '="' + v + '"]'); if (n) n.focus({ preventScroll: true }); }
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.id === 'gs') { runSearch(el.value); return; }
    if (el.id === 'who') { whoResults(el.value); return; }
    if (el.getAttribute && el.getAttribute('data-bind')) {
      setPath(el.getAttribute('data-bind'), el.value);
      var id = el.id, pos = el.selectionStart;
      render(true);
      var n = document.getElementById(id);
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.tagName === 'SELECT' && el.getAttribute('data-bind')) { setPath(el.getAttribute('data-bind'), el.value); render(true); var n = document.getElementById(el.id); if (n) n.focus(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'gs') {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
      else if (e.key === 'Enter') { var items = document.querySelectorAll('.gs-item'); var pick = items[activeIdx >= 0 ? activeIdx : 0]; if (pick) { e.preventDefault(); location.hash = pick.getAttribute('href'); closeSearch(); } }
    }
    if (e.key === 'Escape') { closeSearch(); LDLook.closeSwitchers(null); }
  });
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
  document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  window.addEventListener('hashchange', function () { closeSearch(); render(false); });

  renderChrome();
  render(true);
  centerNight();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(centerNight);
