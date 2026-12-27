/* The draft, for everybody (docs/draft.md): /draft/#<key>. The key says which view: the public page (the big screen of the
 * draft night, also fine on a phone), or the captains' view (every player with their salary, filters, my team). Read only.
 * It asks /api/public/draft?k=<key>&rev=<n> for changes, and keeps the last state on screen when the connection drops. */
(function () {
  'use strict';
  var K = window.LDDraftCore, L = window.LDLook, main = document.getElementById('main');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: { draft: 'Repêchage', bad: 'Ce lien ne fonctionne pas (ou plus). Demandez le nouveau lien à un administrateur de la ligue.', loading: 'Chargement…', offline: 'Connexion perdue. La page se remettra à jour seule.',
      soon: 'Le repêchage va bientôt commencer', order1: 'Ordre de la ronde 1', noOrder: 'L’ordre sera annoncé bientôt.', inPool: 'joueurs disponibles', round: 'Ronde', pick: 'Choix', of: 'sur {n}', onClock: 'Au tour de', over: 'Temps écoulé', paused: 'Pause', theyHave: 'Déjà dans l’équipe', first: 'Premier choix de l’équipe', selects: 'choisit',
      m: 'Hommes', f: 'Femmes', g: 'Gardiens', m1: 'Homme', f1: 'Femme', g1: 'Gardien', s1: 'Joueur', next: 'À venir', last: 'Derniers événements', teams: 'Équipes', trades: 'Échanges', trade: 'Échange', gives: 'donne', nothing: 'rien', via: 'de {t}', passed: 'passe son tour', noneYet: 'Rien pour l’instant.', slot: 'R{r} · choix {n}',
      GP: 'PJ', G: 'B', A2: 'P', P: 'PTS', W: 'V', Lo: 'D', GAA: 'MOY', SO: 'BL', rank: 'Rang', lastS: 'Statistiques {s}', rookie: 'Pas de statistiques {s}', done: 'Repêchage terminé', allMade: 'Tous les choix sont faits', full: 'Plein écran', players: 'joueurs', sal: 'Salaire',
      captain: 'Vue des capitaines', pool: 'Joueurs', picks: 'Historique', search: 'Chercher un joueur', all: 'Tous', min: 'Salaire min', max: 'max', sort: 'Trier', by_salary: 'Salaire', by_name: 'Nom', by_pts: 'Points', by_rank: 'Rang', showTaken: 'Montrer aussi les joueurs déjà choisis', none: 'Aucun joueur avec ces filtres.', reset: 'Effacer les filtres', count: '{n} joueurs', myTeam: 'Mon équipe', choose: 'Choisir…', payroll: 'Masse salariale', cap: 'plafond {c}', left: 'reste {v}', overBy: 'dépasse de {v}', yourTurn: 'C’est à vous !', inN: 'Votre tour dans {n} choix', noMore: 'Aucun autre choix', noSal: '{n} sans salaire', mine: 'Mes choix', room: 'Reste', toCome: 'Choix à venir', perTeam: 'Règle : {r} par équipe, sans compter le gardien.', capAll: 'Plafond : {c} par équipe.', h_captain: 'Capitaine', h_protected: 'Protégé', teamsPay: 'Équipes : joueurs et masse salariale', live: 'En direct', setup: 'En préparation' },
    en: { draft: 'Draft', bad: 'This link does not work (any more). Ask a league admin for the new link.', loading: 'Loading…', offline: 'Connection lost. The page will update by itself.',
      soon: 'The draft starts soon', order1: 'Order of round 1', noOrder: 'The order will be announced soon.', inPool: 'players available', round: 'Round', pick: 'Pick', of: 'of {n}', onClock: 'On the clock', over: 'Time over', paused: 'Paused', theyHave: 'Already on the team', first: 'First pick of the team', selects: 'selects',
      m: 'Men', f: 'Women', g: 'Goalies', m1: 'Man', f1: 'Woman', g1: 'Goalie', s1: 'Player', next: 'Coming up', last: 'Latest events', teams: 'Teams', trades: 'Trades', trade: 'Trade', gives: 'gives', nothing: 'nothing', via: 'from {t}', passed: 'passes', noneYet: 'Nothing yet.', slot: 'R{r} · pick {n}',
      GP: 'GP', G: 'G', A2: 'A', P: 'PTS', W: 'W', Lo: 'L', GAA: 'GAA', SO: 'SO', rank: 'Rank', lastS: '{s} stats', rookie: 'No stats for {s}', done: 'Draft complete', allMade: 'Every pick is made', full: 'Full screen', players: 'players', sal: 'Salary',
      captain: 'Captains’ view', pool: 'Players', picks: 'History', search: 'Search a player', all: 'All', min: 'Salary min', max: 'max', sort: 'Sort', by_salary: 'Salary', by_name: 'Name', by_pts: 'Points', by_rank: 'Rank', showTaken: 'Also show the players already picked', none: 'No player with these filters.', reset: 'Clear the filters', count: '{n} players', myTeam: 'My team', choose: 'Choose…', payroll: 'Payroll', cap: 'cap {c}', left: '{v} left', overBy: '{v} over', yourTurn: 'It is your turn!', inN: 'Your turn in {n} picks', noMore: 'No more picks', noSal: '{n} with no salary', mine: 'My picks', room: 'Room left', toCome: 'Picks to come', perTeam: 'Rule: {r} per team, the goalie not counted.', capAll: 'Cap: {c} per team.', h_captain: 'Captain', h_protected: 'Protected', teamsPay: 'Teams: players and payroll', live: 'Live', setup: 'In preparation' }
  };
  var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* storage can be blocked */ } return null; };
  var lang = store('ldhml-lang') === 'en' ? 'en' : 'fr';
  var t = function (k, v) { var s = STR[lang][k] || STR.fr[k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n] == null ? '' : v[n]); }); return s; };
  var key = location.hash.slice(1), s = null, got = 0, off = false, bad = false, flash = null, queue = [], seen = null, heard = null, flashEnd = 0, beats = 0, busy = false;
  var V = { tab: 'pool', q: '', grp: '', min: '', max: '', sort: 'salary', taken: false, team: 0, open: {} };
  var money = function (v) { return v == null ? '—' : (Math.round(v * 100) / 100) + 'M'; };
  var avg = function (x) { return x == null ? '—' : x.toFixed(2); };
  var crest = function (tm, size) { return L.crest({ abb: tm.abb, logo: tm.logo }, s.league.slug, size || ''); };
  var tc = function (tm) { return ' style="--tc:' + L.colorVar(s.league.slug, tm.abb) + '"'; };
  var kind = function (p) { return p.pos === 'g' ? t('g1') : [t('s1'), p.sex ? t(p.sex + '1') : ''].filter(Boolean).join(' · '); };   // players and goalies, nothing else (owner)
  /* "3/4": how many the team has, against the league's rule when there is one. */
  var ofRule = function (n, g) { return n[g] + (s.rules[g] != null ? '/' + s.rules[g] : ''); };
  var goalies = function (n) { return n.g + ' ' + (n.g === 1 ? t('g1') : t('g')); };
  var broken = function (n, g) { return s.rules[g] != null && n[g] > s.rules[g]; };
  var small = function () { return window.innerWidth < 900; };
  var big = function (name) { var i = name.indexOf(' '), a = i > 0 ? name.slice(0, i) : '', b = i > 0 ? name.slice(i + 1) : name; return (a ? '<small>' + esc(a) + '</small>' : '') + '<strong style="--n:' + Math.max(7, b.length) + '">' + esc(b) + '</strong>'; };

  /* ---------- shared pieces ---------- */
  /* The captain is the owner of the team (owner, 2026-12-25): flagged everywhere. full: the word, else its first letter. */
  var tag = function (p, full) { var w = p.hold && t('h_' + p.hold); return w ? ' <u class="dn-h dn-h-' + p.hold + '" title="' + esc(w) + '">' + esc(full ? w : w.charAt(0)) + '</u>' : ''; };
  /* What a team costs so far: on every page, also when the salary of each player is hidden. */
  var paid = function (tm) { return tm.pay.total || !tm.pay.missing ? money(tm.pay.total) : '—'; };
  var logo = function () { return s.league.logo ? L.logoSpan('mk', s.league.logo, true) : ''; };
  function tiles(p) {
    var x = p.last, cell = function (k, v) { return '<span><b>' + esc(v == null ? '—' : v) + '</b><i>' + esc(t(k)) + '</i></span>'; };
    if (!x) return '<p class="dn-note">' + esc(t('rookie', { s: s.stats_season })) + '</p>';
    return '<div class="dn-tiles">' + (p.pos === 'g' ? cell('GP', x.gp) + cell('W', x.w) + cell('Lo', x.l) + cell('GAA', avg(K.gaa(x))) + cell('SO', x.so) : cell('GP', x.gp) + cell('G', x.g) + cell('A2', x.a) + cell('P', x.p)) + (p.rank ? cell('rank', p.rank) : '') + (p.salary != null ? cell('sal', money(p.salary)) : '') + '</div><p class="dn-note">' + esc(t('lastS', { s: s.stats_season })) + '</p>';
  }
  var slotLi = function (k) { var tm = K.team(s, k.team_id); return '<li' + tc(tm) + '><i>' + k.no + '</i>' + crest(tm, 'sm') + '<span><b>' + esc(tm.name) + '</b>' + (k.orig_team ? '<small>' + esc(t('via', { t: K.team(s, k.orig_team).name })) + '</small>' : '') + '</span></li>'; };
  var pickLi = function (k) { var tm = K.team(s, k.team_id), p = K.player(s, k.person_id); return '<li' + tc(tm) + '><i>' + k.no + '</i>' + crest(tm, 'sm') + '<span><b>' + esc(p ? p.name : t('passed')) + '</b><small>' + esc(tm.name) + '</small></span>' + (p && p.salary != null ? '<em>' + esc(money(p.salary)) + '</em>' : '') + '</li>'; };
  /* The history: picks, passed turns and trades together, the newest first. */
  var tradeLi = function (x) { return '<li class="dn-ev-x"><i title="' + esc(t('trade')) + '">⇄</i><span>' + K.trade(s, x).map(function (g) { return '<span class="dn-ev-s"' + tc(g.team) + '><b>' + esc(g.team.name) + '</b> ' + esc(t('gives') + ' ' + (g.players.map(function (p) { return p.name; }).concat(g.slots.map(function (k) { return t('slot', { r: k.round, n: k.no }); })).join(', ') || t('nothing'))) + '</span>'; }).join('') + '</span></li>'; };
  var eventsHtml = function (lines) {   // lines: how much fits (a trade takes two)
    var out = K.events(s).filter(function (e) { return (lines -= e.trade ? 2 : 1) >= 0; });
    return out.length ? '<ol class="dn-lines">' + out.map(function (e) { return e.trade ? tradeLi(e.trade) : pickLi(e.pick); }).join('') + '</ol>' : '<p class="dn-note">' + esc(t('noneYet')) + '</p>';
  };
  var gives = function (x) { return '<div class="dn-give"' + tc(x.team) + '>' + crest(x.team) + '<div><b>' + esc(x.team.name) + '</b> ' + esc(t('gives')) + '<ul>' + (x.players.map(function (p) { return '<li>' + esc(p.name) + '</li>'; }).join('') + x.slots.map(function (k) { return '<li>' + esc(t('slot', { r: k.round, n: k.no })) + '</li>'; }).join('') || '<li>' + esc(t('nothing')) + '</li>') + '</ul></div></div>'; };
  var tradesHtml = function (n) { return s.trades.length ? '<ul class="dn-trades">' + s.trades.slice().reverse().slice(0, n).map(function (x) { return '<li>' + K.trade(s, x).map(gives).join('') + '</li>'; }).join('') + '</ul>' : ''; };
  function rosters() {
    return '<div class="dn-rosters" style="--c:' + (s.teams.length > 5 ? Math.ceil(s.teams.length / 2) : s.teams.length || 1) + '">' + s.teams.map(function (tm) {
      var r = K.roster(s, tm.id);
      return '<article' + tc(tm) + '><h3>' + crest(tm, 'sm') + '<span>' + esc(tm.name) + '</span><i>' + r.length + '</i></h3><ol>' + r.map(function (p) { return '<li><span>' + esc(p.name) + tag(p) + (p.pos === 'g' ? ' <u>G</u>' : '') + '</span>' + (s.salary ? '<em>' + esc(money(p.salary)) + '</em>' : '') + '</li>'; }).join('') + '</ol>' +
        '<p class="dn-pay' + (s.cap != null && tm.pay.total > s.cap ? ' dn-over' : '') + '">' + esc(paid(tm) + (s.cap != null ? ' / ' + money(s.cap) : '')) + '</p></article>';
    }).join('') + '</div>';
  }
  var panel = function (h, body, cls) { return '<section class="dn-panel ' + (cls || '') + '"><h2>' + esc(h) + '</h2>' + body + '</section>'; };

  /* ---------- the public page (the big screen) ---------- */
  function hero() {
    var d = s.draft, rev = K.pick(s, d.reveal), cur = K.current(s);
    if (flash) return '<section class="dn-hero dn-is-trade" data-k="t' + flash.id + '"><p class="dn-k">' + esc(t('trade')) + '</p><div class="dn-deal">' + K.trade(s, flash).map(gives).join('<b class="dn-x" aria-hidden="true">⇄</b>') + '</div></section>';
    if (d.status === 'setup') {
      var r1 = s.picks.filter(function (k) { return k.round === 1; });
      return '<section class="dn-hero dn-is-wait"><p class="dn-k">' + esc(s.league.name + ' · ' + s.season.name) + '</p><p class="dn-t">' + esc(t('soon')) + '</p>' + (r1.length ? '<h2>' + esc(t('order1')) + '</h2><ol class="dn-order">' + r1.map(slotLi).join('') + '</ol>' : '<p class="dn-note">' + esc(t('noOrder')) + '</p>') + '</section>';
    }
    if (rev && rev.person_id) {
      var p = K.player(s, rev.person_id) || { name: '?' }, tm = K.team(s, rev.team_id);
      return '<section class="dn-hero dn-is-pick" data-k="p' + rev.id + '"' + tc(tm) + '><p class="dn-k">' + esc(t('round') + ' ' + rev.round + ' · ' + t('pick') + ' ' + rev.no) + '</p><p class="dn-who">' + crest(tm, 'lg') + '<span><b>' + esc(tm.name) + '</b> ' + esc(t('selects')) + '</span></p><p class="dn-name">' + big(p.name) + '</p><p class="dn-kind">' + esc(kind(p)) + '</p>' + tiles(p) + '</section>';
    }
    if (cur) {
      var c = K.team(s, cur.team_id), r = K.roster(s, c.id), n = K.count(r);
      return '<section class="dn-hero dn-is-clock" data-k="c' + cur.id + '"' + tc(c) + '><p class="dn-k">' + esc(t('onClock')) + (cur.orig_team ? ' · ' + esc(t('pick') + ' ' + t('via', { t: K.team(s, cur.orig_team).name })) : '') + '</p><div class="dn-on">' + crest(c, 'lg') + '<p class="dn-name"><strong style="--n:' + Math.max(8, c.name.length) + '">' + esc(c.name) + '</strong></p></div>' + (d.pick_seconds ? '<p class="dn-clock" data-clock></p>' : '') +
        '<div class="dn-have"><h2>' + esc(r.length ? t('theyHave') : t('first')) + (r.length ? ' <i>' + esc(ofRule(n, 'm') + ' ' + t('m') + ' · ' + ofRule(n, 'f') + ' ' + t('f') + ' · ' + goalies(n)) + '</i>' : '') + '</h2><ul>' + r.map(function (p) { return '<li' + (p.hold === 'captain' ? ' class="dn-capt"' : '') + '>' + esc(p.name) + tag(p, true) + (p.pos === 'g' ? ' <u>G</u>' : '') + '</li>'; }).join('') + '</ul></div></section>';
    }
    return '<section class="dn-hero dn-is-wait"><p class="dn-t">' + esc(t('allMade')) + '</p></section>';
  }
  /* The turns to come, in two columns like the teams (owner, 2026-12-26: more of them): a full round of ten teams. Read down, then across. */
  function comingUp(up) {
    var list = up.slice(0, 10), li = function (k) { var tm = K.team(s, k.team_id); return '<li' + tc(tm) + '><i>' + k.no + '</i>' + crest(tm, 'sm') + '<span><b>' + esc(tm.name) + '</b>' + (k.orig_team ? '<small>' + esc(t('via', { t: K.team(s, k.orig_team).abb })) + '</small>' : '') + '</span></li>'; };
    return panel(t('next'), list.length ? '<ol class="dn-lines dn-up" style="--r:' + Math.ceil(list.length / 2) + '">' + list.map(li).join('') + '</ol>' : '<p class="dn-note">' + esc(t('allMade')) + '</p>');
  }
  /* Every team: its players and payroll. Always there: it does not turn with other panels any more (owner, 2026-12-26). */
  function teamsPanel() {
    return panel(t('teamsPay'), '<ul class="dn-counts">' + s.teams.map(function (tm) { var n = K.count(K.roster(s, tm.id)); return '<li' + tc(tm) + '>' + crest(tm, 'sm') + '<span><b>' + esc(tm.name) + '</b></span><em>' + (n.m + n.f + n.g) + '</em><em class="dn-tpay">' + esc(paid(tm)) + '</em></li>'; }).join('') + '</ul>');
  }
  /* Before the start, with the pictures of the draft night (owner, 2026-12-27): its logo on its background, and the teams in the order of round 1. */
  var splashOn = function () { return !!s && s.view === 'screen' && s.draft.status === 'setup' && !flash && !!(s.art && s.art.logo); };
  function splash() {
    var r1 = s.picks.filter(function (k) { return k.round === 1; }), one = function (tm, no) { return '<li' + tc(tm) + '>' + crest(tm, 'lg') + (no ? '<i>' + no + '</i>' : '') + '<b>' + esc(tm.name) + '</b></li>'; };
    return '<section class="dn-splash"><img class="dn-splash-l" src="' + esc(L.logoSrc(s.art.logo)) + '" alt="' + esc(t('draft')) + '"><p class="dn-t">' + esc(t('soon')) + '</p>' + (r1.length ? '<h2>' + esc(t('order1')) + '</h2>' : '') +
      '<ol class="dn-line">' + (r1.length ? r1.map(function (k) { return one(K.team(s, k.team_id), k.no); }) : s.teams.map(function (tm) { return one(tm); })).join('') + '</ol></section>';
  }
  function screen() {
    var d = s.draft, cur = K.current(s) || K.pick(s, d.reveal), now = K.pick(s, d.reveal) || cur, rounds = s.picks.reduce(function (a, k) { return Math.max(a, k.round); }, 0), n = K.count(K.pool(s)), used = s.picks.filter(K.used).length;
    var bar = '<header class="dn-top">' + logo() + '<div class="dn-ttl"><b>' + esc(t('draft')) + '</b><span>' + esc(s.league.name + ' · ' + s.season.name) + '</span></div>' + (now && d.status === 'live' ? '<div class="dn-pos"><span>' + esc(t('round')) + ' <b>' + now.round + '</b><i>/' + rounds + '</i></span><span>' + esc(t('pick')) + ' <b>' + now.no + '</b><i>/' + s.picks.length + '</i></span></div>' : '') +
      '<div class="dn-poolk"><span><b>' + n.m + '</b>' + esc(t('m')) + '</span><span><b>' + n.f + '</b>' + esc(t('f')) + '</span><span><b>' + n.g + '</b>' + esc(t('g')) + '</span></div>' + tools() + '<i class="dn-prog" style="--p:' + (s.picks.length ? used / s.picks.length : 0) + '"></i></header>';
    if (d.status === 'done' && !flash) return bar + '<div class="dn-final"><p class="dn-t">' + esc(t('done')) + '</p>' + rosters() + '</div>' + (small() && s.trades.length ? panel(t('trades'), tradesHtml(99)) : '');
    var up = K.upcoming(s);
    if (splashOn()) return bar + splash() + (small() ? '<div class="dn-grid">' + (s.trades.length ? panel(t('last'), eventsHtml(999), 'dn-ev') : '') + teamsPanel() + rosters() + '</div>' : '');
    return bar + '<div class="dn-grid">' + hero() + '<div class="dn-side">' + (d.status === 'live' ? comingUp(up) + panel(t('last'), eventsHtml(small() ? 999 : 7), 'dn-ev') : s.trades.length ? panel(t('last'), eventsHtml(small() ? 999 : 12), 'dn-ev') : '') + teamsPanel() + (small() ? rosters() : '') + '</div></div>';
  }
  var tools = function () { return '<div class="dn-tools"><button type="button" data-a="lang">' + (lang === 'fr' ? 'EN' : 'FR') + '</button>' + (document.documentElement.requestFullscreen && !small() ? '<button type="button" data-a="full" title="' + esc(t('full')) + '" aria-label="' + esc(t('full')) + '">⛶</button>' : '') + '</div>'; };

  /* ---------- the captains' view ---------- */
  function poolList() {
    var q = L ? V.q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : '', lo = V.min === '' ? null : Number(V.min.replace(',', '.')), hi = V.max === '' ? null : Number(V.max.replace(',', '.'));
    var list = s.players.filter(function (p) {
      if (p.left || (!V.taken && p.team_id)) return false;
      if (V.grp && K.group(p) !== V.grp) return false;
      if ((lo != null && !(p.salary >= lo)) || (hi != null && (p.salary == null || p.salary > hi))) return false;
      return !q || p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().indexOf(q) >= 0;
    });
    list.sort(V.sort === 'name' ? K.byName : V.sort === 'pts' ? function (a, b) { return K.points(b) - K.points(a) || K.byName(a, b); } : V.sort === 'rank' ? function (a, b) { return (a.rank || 1e9) - (b.rank || 1e9) || K.byName(a, b); } : K.bySalary);
    return list;
  }
  function poolRows() {
    var list = poolList(), num = function (k, v) { return '<td class="num' + (v == null ? ' dn-nil' : '') + '" data-l="' + esc(t(k)) + '">' + esc(v == null ? '—' : v) + '</td>'; };
    if (!list.length) return '<p class="dn-note">' + esc(t('none')) + '</p>';
    return '<p class="dn-note">' + esc(t('count', { n: list.length })) + ' · ' + esc(t('lastS', { s: s.stats_season })) + '</p><table class="dn-tbl"><thead><tr><th>' + esc(t('by_name')) + '</th><th class="num">' + esc(t('sal')) + '</th><th class="num">' + esc(t('rank')) + '</th><th class="num">' + esc(t('GP')) + '</th><th class="num">' + esc(t('G')) + '</th><th class="num">' + esc(t('A2')) + '</th><th class="num">' + esc(t('P')) + '</th><th class="num">' + esc(t('GAA')) + '</th></tr></thead><tbody>' + list.map(function (p) {
      var x = p.last || {}, tm = p.team_id && K.team(s, p.team_id), g = p.pos === 'g';
      return '<tr' + (tm ? ' class="dn-taken"' : '') + '><th scope="row"><b>' + esc(p.name) + '</b><small>' + esc(kind(p)) + (tm ? ' · ' + esc(tm.name) : '') + '</small></th><td class="num dn-sal">' + esc(money(p.salary)) + '</td>' + num('rank', p.rank) + num('GP', x.gp) + num('G', g ? null : x.g) + num('A2', g ? null : x.a) + num('P', g ? null : x.p) + num('GAA', g && p.last ? avg(K.gaa(x)) : null) + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function poolView() {
    var chip = function (v, label) { return '<button type="button" data-a="grp" data-v="' + v + '" aria-pressed="' + (V.grp === v) + '">' + esc(label) + '</button>'; }, opt = function (v, cur, label) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    return '<div class="dn-filters"><input type="search" data-f="q" value="' + esc(V.q) + '" placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '"><div class="dn-chips">' + chip('', t('all')) + chip('m', t('m')) + chip('f', t('f')) + chip('g', t('g')) + '</div>' +
      '<span class="dn-range"><input inputmode="decimal" data-f="min" value="' + esc(V.min) + '" placeholder="' + esc(t('min')) + '" aria-label="' + esc(t('min')) + '"> – <input inputmode="decimal" data-f="max" value="' + esc(V.max) + '" placeholder="' + esc(t('max')) + '" aria-label="' + esc(t('sal') + ' ' + t('max')) + '"></span>' +
      '<label>' + esc(t('sort')) + ' <select data-f="sort">' + ['salary', 'pts', 'rank', 'name'].map(function (k) { return opt(k, V.sort, t('by_' + k)); }).join('') + '</select></label><label class="dn-check"><input type="checkbox" data-f="taken"' + (V.taken ? ' checked' : '') + '> ' + esc(t('showTaken')) + '</label><button type="button" class="dn-reset" data-a="reset">' + esc(t('reset')) + '</button></div><div data-pool>' + poolRows() + '</div>';
  }
  function myTeam() {
    var opts = '<label>' + esc(t('myTeam')) + ' <select data-f="team"><option value="0">' + esc(t('choose')) + '</option>' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (x.id === V.team ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>';
    var tm = K.one(s.teams, V.team); if (!tm) return '<section class="dn-panel dn-my">' + opts + '</section>';
    var r = K.roster(s, tm.id), pay = K.payroll(r), n = K.count(r), room = s.cap == null ? null : Math.round((s.cap - pay.total) * 100) / 100, turn = K.turnIn(s, tm.id), left = s.picks.filter(function (k) { return k.team_id === tm.id && !K.used(k); });
    return '<section class="dn-panel dn-my"' + tc(tm) + '>' + opts + '<p class="dn-mt">' + crest(tm) + '<b>' + esc(tm.name) + '</b></p>' + (s.draft.status === 'live' ? '<p class="dn-turnin' + (turn === 0 ? ' dn-hot' : '') + '">' + esc(turn === 0 ? t('yourTurn') : turn == null ? t('noMore') : t('inN', { n: turn })) + '</p>' : '') +
      '<p><b class="dn-payv' + (room != null && room < 0 ? ' dn-over' : '') + '">' + esc(money(pay.total)) + '</b> ' + (s.cap != null ? esc(t('cap', { c: money(s.cap) }) + ' · ' + (room < 0 ? t('overBy', { v: money(-room) }) : t('left', { v: money(room) }))) : esc(t('payroll'))) + (pay.missing ? ' · ' + esc(t('noSal', { n: pay.missing })) : '') + '</p><p class="dn-note">' + esc(ofRule(n, 'm') + ' ' + t('m') + ' · ' + ofRule(n, 'f') + ' ' + t('f') + ' · ' + goalies(n)) + '</p>' +
      '<ol class="dn-lines">' + r.map(function (p) { return '<li><span><b>' + esc(p.name) + tag(p) + '</b><small>' + esc(kind(p)) + '</small></span><em>' + esc(money(p.salary)) + '</em></li>'; }).join('') + '</ol>' + (left.length ? '<h3>' + esc(t('mine')) + '</h3><p class="dn-note">' + left.map(function (k) { return esc(t('slot', { r: k.round, n: k.no })); }).join(' · ') + '</p>' : '') + '</section>';
  }
  /* Every team at a glance (owner, 2026-12-25): what is committed, what is left under the cap, who is missing, the picks to come. */
  function teamsTable() {
    var cols = ['m', 'f', 'g'], num = function (label, html, cls) { return '<td class="num' + (cls || '') + '" data-l="' + esc(label) + '">' + html + '</td>'; };
    var rule = cols.slice(0, 2).filter(function (g) { return s.rules[g] != null; }).map(function (g) { return s.rules[g] + ' ' + t(g).toLowerCase(); }).join(' + ');
    return (s.cap != null || rule ? '<p class="dn-note">' + esc([s.cap != null ? t('capAll', { c: money(s.cap) }) : '', rule ? t('perTeam', { r: rule }) : ''].filter(Boolean).join(' ')) + '</p>' : '') +
      '<table class="dn-tbl dn-teams"><thead><tr><th>' + esc(t('teams')) + '</th><th class="num">' + esc(t('payroll')) + '</th>' + (s.cap != null ? '<th class="num">' + esc(t('room')) + '</th>' : '') + cols.map(function (g) { return '<th class="num">' + esc(t(g)) + '</th>'; }).join('') + '<th>' + esc(t('toCome')) + '</th></tr></thead><tbody>' + s.teams.map(function (tm) {
        var list = K.roster(s, tm.id), pay = K.payroll(list), n = K.count(list), room = s.cap == null ? null : Math.round((s.cap - pay.total) * 100) / 100, left = s.picks.filter(function (k) { return k.team_id === tm.id && !K.used(k); });
        return '<tr' + tc(tm) + (tm.id === V.team ? ' class="dn-mine"' : '') + '><th scope="row"><span class="dn-tm">' + crest(tm, 'sm') + '<b>' + esc(tm.name) + '</b></span></th>' +
          num(t('payroll'), '<b>' + esc(money(pay.total)) + '</b>' + (s.cap ? '<i class="dn-bar" style="--p:' + Math.min(1, pay.total / s.cap) + '"></i>' : '') + (pay.missing ? '<small>' + esc(t('noSal', { n: pay.missing })) + '</small>' : ''), ' dn-sal') +
          (s.cap != null ? num(t('room'), esc(room < 0 ? t('overBy', { v: money(-room) }) : money(room)), room < 0 ? ' dn-over' : '') : '') + cols.map(function (g) { return num(t(g), esc(g === 'g' ? n.g : ofRule(n, g)), g !== 'g' && broken(n, g) ? ' dn-over' : ''); }).join('') +
          '<td class="dn-next" data-l="' + esc(t('toCome')) + '">' + (left.length ? '<b>' + left.length + '</b> <span>' + left.map(function (k) { return 'R' + k.round + ' #' + k.no + (k.orig_team ? ' <small>(' + esc(t('via', { t: K.team(s, k.orig_team).abb })) + ')</small>' : ''); }).join(', ') + '</span>' : '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function captain() {
    var d = s.draft, cur = K.current(s), rev = K.pick(s, d.reveal), strip = '';
    if (d.status === 'live' && (rev || cur)) {
      var k = rev || cur, tm = K.team(s, k.team_id), p = rev && K.player(s, rev.person_id);
      strip = '<section class="dn-strip"' + tc(tm) + '>' + crest(tm) + '<p><small>' + esc(t('round') + ' ' + k.round + ' · ' + t('pick') + ' ' + k.no + ' · ' + (p ? tm.name + ' ' + t('selects') : t('onClock'))) + '</small><b>' + esc(p ? p.name : tm.name) + '</b></p>' + (!p && d.pick_seconds ? '<span class="dn-clock" data-clock></span>' : '') + '</section>';
    } else strip = '<section class="dn-strip"><p><b>' + esc(t(d.status === 'done' ? 'done' : d.status === 'live' ? 'allMade' : 'soon')) + '</b></p></section>';
    if (flash) strip = '<section class="dn-strip dn-told" role="status"><p><small>' + esc(t('trade')) + '</small>' + K.trade(s, flash).map(function (x) { return '<b>' + esc(x.team.name + ' ' + t('gives') + ' : ' + (x.players.map(function (p) { return p.name; }).concat(x.slots.map(function (k) { return t('slot', { r: k.round, n: k.no }); })).join(', ') || t('nothing'))) + '</b>'; }).join('') + '</p></section>' + strip;
    var tab = function (x, n) { return '<button type="button" data-a="tab" data-v="' + x + '" aria-pressed="' + (V.tab === x) + '">' + esc(t(x)) + (n ? ' <i>' + n + '</i>' : '') + '</button>'; };
    var up = K.upcoming(s);
    var body = V.tab === 'pool' ? poolView() : V.tab === 'teams' ? teamsTable() + rosters() : V.tab === 'trades' ? tradesHtml(99) || '<p class="dn-note">—</p>' : '<div class="dn-two">' + panel(t('last'), eventsHtml(9999)) + panel(t('next'), '<ol class="dn-lines">' + up.map(slotLi).join('') + '</ol>') + '</div>';
    return '<header class="dn-top">' + logo() + '<div class="dn-ttl"><b>' + esc(t('draft')) + '</b><span>' + esc(s.league.name + ' · ' + s.season.name + ' · ' + t('captain')) + '</span></div>' + tools() + '</header><div class="dn-cap">' + strip + '<div class="dn-capgrid"><div class="dn-capmain"><nav class="dn-tabs">' + tab('pool', K.pool(s).length) + tab('teams') + tab('picks', K.events(s).length) + tab('trades', s.trades.length) + '</nav>' + body + '</div><aside>' + myTeam() + '</aside></div></div>';
  }

  /* ---------- drawing and data ---------- */
  function draw() {
    main.setAttribute('data-ready', '1');   // shared/guard.js: the page started
    document.documentElement.lang = lang;
    if (bad || !s) { main.className = 'dn'; main.innerHTML = '<p class="dn-msg">' + esc(t(bad ? 'bad' : 'loading')) + '</p>'; return; }
    document.title = t('draft') + ' | ' + s.league.name;
    var f = document.activeElement, fk = f && main.contains(f) && f.getAttribute('data-f'), at = fk && f.tagName === 'INPUT' && f.type !== 'checkbox' ? f.selectionStart : null, hk = (main.querySelector('.dn-hero') || document.body).getAttribute('data-k');
    main.className = 'dn dn-' + s.view + ' dn-st-' + s.draft.status + (splashOn() ? ' dn-art' : '');
    if (s.art && s.art.bg) main.style.setProperty('--art', 'url(' + L.logoSrc(s.art.bg) + ')'); else main.style.removeProperty('--art');
    main.innerHTML = (s.view === 'captain' ? captain() : screen()) + (off ? '<p class="dn-off" role="alert">' + esc(t('offline')) + '</p>' : '');
    var h = main.querySelector('.dn-hero'); if (h && h.getAttribute('data-k') !== hk) h.classList.add('dn-in');   // a new moment comes in with a movement; a refresh of the same one does not
    if (fk) { var n = main.querySelector('[data-f="' + fk + '"]'); if (n) { n.focus(); if (at != null && n.setSelectionRange) n.setSelectionRange(at, at); } }
    tick();
  }
  function tick() {
    var n = main.querySelector('[data-clock]'); if (!n || !s) return;
    var x = K.clock(s, got); if (x == null) return;
    n.textContent = K.mmss(x); n.classList.toggle('dn-late', x < 0); n.classList.toggle('dn-soon', x >= 0 && x <= 15); n.classList.toggle('dn-paused', !s.draft.clock_at);
  }
  /* The next trade to announce. The one the admin holds stays until they go on (owner, 2026-12-26). Else 12 seconds, 7 when another
   * one waits, 5 when the draft already goes on. */
  var heldId = function () { var a = s.draft.announce; return a && a.hold ? a.trade : null; };
  function showTrade() {
    clearTimeout(flashEnd); flash = null;
    while (queue.length && !flash) flash = K.one(s.trades, queue.shift());
    if (flash && (queue.length || flash.id !== heldId())) flashEnd = setTimeout(function () { showTrade(); draw(); }, queue.length ? 7000 : s.draft.status === 'live' && !s.draft.announce ? 5000 : 12000);
  }
  function load() {
    if (busy || bad) return; busy = true; beats++;
    fetch('/api/public/draft?k=' + encodeURIComponent(key) + (s && beats % 10 ? '&rev=' + s.draft.rev : '')).then(function (r) { if (r.status === 404) return { gone: true }; if (!r.ok) throw new Error('http'); return r.json(); }).then(function (d) {
      busy = false; var was = off; off = false;
      if (d.gone) { bad = true; draw(); return; }
      if (d.same) { if (was) draw(); return; }
      var strip = function (x) { return x && JSON.stringify(x, function (k, v) { return k === 'now' ? 0 : v; }); }, changed = strip(s) !== strip(d);
      var wasHeld = s && heldId(); s = d; got = Date.now();
      // a trade just made, or announced again by an admin: shown for a while on every draft page. Two or three in a row wait for their turn.
      var an = s.draft.announce, at = an ? an.at : 0, fresh = seen ? s.trades.filter(function (x) { return !seen[x.id]; }).map(function (x) { return x.id; }) : [];
      if (an && (an.hold ? !flash || flash.id !== an.trade : heard === null ? s.now - at < 12 : at !== heard) && fresh.indexOf(an.trade) < 0) fresh.push(an.trade);
      seen = {}; s.trades.forEach(function (x) { seen[x.id] = 1; });
      fresh.forEach(function (id) { if (queue.indexOf(id) < 0) queue.push(id); });
      if (flash) { flash = K.one(s.trades, flash.id); if (flash && wasHeld === flash.id && heldId() !== flash.id) { clearTimeout(flashEnd); if (queue.length) flashEnd = setTimeout(function () { showTrade(); draw(); }, 7000); else flash = null; } changed = true; }   // undone, corrected, or the admin went on
      if (!flash && queue.length) { showTrade(); changed = true; }
      heard = at;
      if (changed || was) draw();
    }).catch(function () { busy = false; if (!off) { off = true; draw(); } });
  }
  /* How often: live 3 s (a phone or a captain 5 s), before and after 15 s. Nothing while the page is hidden. */
  var due = 0;
  setInterval(function () {
    tick(); if (document.hidden) return;
    var every = !s || s.draft.status === 'live' ? (s && (s.view === 'captain' || small()) ? 5000 : 3000) : 15000;
    if (Date.now() - due >= every) { due = Date.now(); load(); }
  }, 500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { due = Date.now(); load(); wake(); } });
  var lock = function () { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () { /* the screen may sleep: nothing breaks */ }); };
  var wake = function () { if (s && s.view === 'screen' && !small()) lock(); };

  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'lang') { lang = lang === 'fr' ? 'en' : 'fr'; store('ldhml-lang', lang); draw(); }
    else if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); lock(); }
    else if (a === 'tab') { V.tab = v; draw(); }
    else if (a === 'grp') { V.grp = v; draw(); }
    else if (a === 'reset') { V.q = V.grp = V.min = V.max = ''; V.taken = false; draw(); }
  });
  var field = function (e) {
    var x = e.target, k = x.getAttribute('data-f'); if (!k) return;
    if (k === 'team') { V.team = Number(x.value); store('ldhml-draft-team-' + s.draft.id, String(V.team)); draw(); return; }
    V[k] = x.type === 'checkbox' ? x.checked : x.value;
    var box = main.querySelector('[data-pool]'); if (box) box.innerHTML = poolRows();
  };
  main.addEventListener('input', field); main.addEventListener('change', field);
  document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
  window.addEventListener('hashchange', function () { location.reload(); });
  var wasSmall = small(); window.addEventListener('resize', function () { if (small() !== wasSmall) { wasSmall = small(); draw(); } });
  if (!/^[A-Za-z0-9_-]{24}$/.test(key)) bad = true;
  draw(); due = Date.now(); load();
  var restore = setInterval(function () { if (!s) return; clearInterval(restore); var m = Number(store('ldhml-draft-team-' + s.draft.id)) || 0; if (m && s.view === 'captain') { V.team = m; draw(); } wake(); }, 200);
})();
