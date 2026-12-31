/* LDHML admin: the frame and the pages of the season (owner, 2026-12-26: "a more CRM-like layout", two bars).
 * The global bar never changes (Accueil, Ligues, Joueurs, Saisons, Gestion, what waits for an admin, a search). The context
 * bar says where we are: season > league > team, each with a switcher, and the tabs of the league on the same line.
 * Pages here: Accueil, Ligues, Saisons, Gestion. The pages of one league, team or player are in admin.js.
 *
 *   window.LDPages(x) -> the parts admin.js calls. x = its shared state and helpers (S, t, api, href...), see the call there.
 *
 * A cell with a border on hover is edited in place: click or Enter opens it, Enter or leaving it saves, Tab saves and opens
 * the next one, Escape gives up. Each save can be undone from the message at the bottom. Class prefix: wk-. */
window.LDPages = function (x) {
  'use strict';
  var S = x.S, t = x.t, esc = x.esc;
  x.strings({
    fr: {
      wkLeagues: 'Ligues', wkSeasons: 'Saisons', wkManage: 'Gestion', wkNothing: 'Rien à valider ✓', wkSearch: 'Chercher un joueur, une équipe', wkNoHit: 'Aucun résultat.',
      wkSwSeason: 'Changer de saison', wkPrac: 'Pratique', wkPracP: 'La saison « {n} » sert à s’exercer. Rien ne compte ici.', wkSwLeague: 'Changer de ligue', wkSwTeam: 'Changer d’équipe', wkAllSeasons: 'Toutes les saisons', wkSettings: 'Réglages', wkUndo: 'Annuler', wkUndone: 'Changement annulé.',
      wkGeneral: 'Général', wkSite: 'Site public',
      wkLive: '{n} est en cours.', wkPrep: '{n} se prépare : voici ce qui reste à faire.', wkOld: '{n} est archivée.',
      wkGames: 'Prochains matchs', wkNoGames: 'Aucun match à venir dans le calendrier.', wkImportGames: 'Importer de NBHPA', wkNGames: '{n} matchs', wk1Game: '1 match', wkWait: '{n} à valider',
      wkTime: 'Heure', wkLeague: 'Ligue', wkAway: 'Visiteur', wkHome: 'Receveur', wkCourt: 'Terrain', wkLineups: 'Alignements', wkRegular: 'régulier', wkSub1: '1 remplaçant', wkSubN: '{n} remplaçants',
      wkGame: 'Match', wkTeam: 'Équipe', wkChange: 'Changement', wkWhy: 'À vérifier', wkOkAll: 'Tout est conforme', wkSee: 'Voir', wkOut: 'absent',
      wkPay: 'Paiements à recevoir', wkOpen: 'Ouvrir', wkNPl: '{n} joueurs', wk1Pl: '1 joueur', wkPaid: 'Tout est payé. ✓',
      wkTodo: 'À compléter', wkFix: 'Compléter', wkTodoNone: 'Rien à compléter. ✓', wkMiss: '{n} joueurs {w}', wkMsal: 'sans salaire', wkMbirth: 'sans date de naissance', wkMnid: 'sans no NBHPA',
      wkImport: 'Importer', wkNever: '{n} capitaines jamais connectés', wkSeeB: 'Voir',
      wkState: 'Reste à faire', wkTeams: 'Équipes', wkPlayers: 'Joueurs', wkNoTeam: 'Sans équipe', wkCap: 'Plafond', wkLgState: 'Les ligues',
      wkNeedTeams: 'Aucune équipe', wkAddTeams: 'Ajouter les équipes', wkNeedPl: 'Aucun joueur', wkAddPl: 'Importer la liste', wkPool: '{n} joueurs sans équipe', wkPool1: '1 joueur sans équipe', wkDraft: 'Préparer le repêchage', wkPlace: 'Placer les joueurs',
      wkNeedCap: 'Plafond à entrer', wkReady: 'Prête ✓',
      wkLgLede: 'Cliquez une case pour la changer.', wkActive: 'Active', wkMen: 'Hommes / éq.', wkWomen: 'Femmes / éq.', wkMinM: 'Âge min. H', wkMinF: 'Âge min. F', wkMinG: 'Âge min. G', wkChamp: 'Champion', wkMenF: 'Hommes par équipe', wkWomenF: 'Femmes par équipe',
      wkSeLede: 'Une saison arrive sur le site public avec « Mettre sur le site ».', wkSeason: 'Saison', wkOrder: 'Ordre', wkOrderP: 'Une saison sans numéro d’ordre est une saison de pratique : rien n’y compte, et rien ne va sur le site public. Pour en faire une vraie saison, donnez-lui un numéro (exemple : 2027-01).', wkPo: 'Séries', wkChampOf: 'Champion {l}', wkWork: 'Travailler dans {n}', wkNoToken: 'Le site public ne peut pas être mis à jour d’ici : la clé GitHub manque. Un champion choisi part avec le prochain rafraîchissement.',
      lkNew: 'Nouvelle ligue', lkNewB: 'Nouvelle ligue', lkH: 'Nom et couleurs', lkName: 'Nom', lkShort: 'Nom court', lkSec: 'Section', lkTheme: 'Couleur', lkLogo: 'Logo', lkNoLogo: 'Sans logo', lkGo: 'Créer la ligue',
      lkFrom: 'À partir de {s}. Les saisons d’avant gardent leur nom.', lkStart: 'La ligue commence avec {s}. Elle n’apparaît pas dans les saisons d’avant.', lkNot: 'Le site public prend les noms et les logos quand on met la saison sur le site (Saisons).', lkMade: 'Ligue créée : {l}.',
      lkDel: 'Supprimer la ligue', lkDelQ: 'Supprimer la ligue {l} ?', lkPh: 'Draft Récré 3x3', lkPhS: 'Draft Récré',
      e_league_look: 'Il faut un nom, et un nom court de 24 caractères au plus.', e_league_exists: 'Une autre ligue de cette saison a déjà ce nom.', e_league_used: 'Cette ligue a des équipes, des joueurs ou des matchs. Désactivez-la plutôt pour cette saison.', e_league_site: 'Cette ligue est sur le site public : elle ne peut pas être supprimée. Désactivez-la pour cette saison.',
      wkMgLede: 'Ce qui est rare et ne dépend pas d’une ligue.', wkLog: 'Dernières actions', wkLogAll: 'Tout le journal', wkEmpty: 'vide', wkYes: 'oui', wkNone: 'Aucun'
    },
    en: {
      wkLeagues: 'Leagues', wkSeasons: 'Seasons', wkManage: 'Manage', wkNothing: 'Nothing to validate ✓', wkSearch: 'Find a player, a team', wkNoHit: 'Nothing found.',
      wkSwSeason: 'Change season', wkPrac: 'Practice', wkPracP: '“{n}” is for practice. Nothing here counts.', wkSwLeague: 'Change league', wkSwTeam: 'Change team', wkAllSeasons: 'All the seasons', wkSettings: 'Settings', wkUndo: 'Undo', wkUndone: 'Change undone.',
      wkGeneral: 'General', wkSite: 'Public site',
      wkLive: '{n} is the current season.', wkPrep: '{n} is in preparation: here is what is left to do.', wkOld: '{n} is archived.',
      wkGames: 'Next games', wkNoGames: 'No game to come in the schedule.', wkImportGames: 'Import from NBHPA', wkNGames: '{n} games', wk1Game: '1 game', wkWait: '{n} to validate',
      wkTime: 'Time', wkLeague: 'League', wkAway: 'Away', wkHome: 'Home', wkCourt: 'Rink', wkLineups: 'Lineups', wkRegular: 'regular', wkSub1: '1 replacement', wkSubN: '{n} replacements',
      wkGame: 'Game', wkTeam: 'Team', wkChange: 'Change', wkWhy: 'To check', wkOkAll: 'Everything conforms', wkSee: 'See', wkOut: 'absent',
      wkPay: 'Payments to receive', wkOpen: 'Open', wkNPl: '{n} players', wk1Pl: '1 player', wkPaid: 'Everything is paid. ✓',
      wkTodo: 'To complete', wkFix: 'Complete', wkTodoNone: 'Nothing to complete. ✓', wkMiss: '{n} players {w}', wkMsal: 'with no salary', wkMbirth: 'with no birth date', wkMnid: 'with no NBHPA no.',
      wkImport: 'Import', wkNever: '{n} captains never signed in', wkSeeB: 'See',
      wkState: 'Left to do', wkTeams: 'Teams', wkPlayers: 'Players', wkNoTeam: 'No team', wkCap: 'Cap', wkLgState: 'The leagues',
      wkNeedTeams: 'No team', wkAddTeams: 'Add the teams', wkNeedPl: 'No player', wkAddPl: 'Import the list', wkPool: '{n} players with no team', wkPool1: '1 player with no team', wkDraft: 'Prepare the draft', wkPlace: 'Place the players',
      wkNeedCap: 'Cap to enter', wkReady: 'Ready ✓',
      wkLgLede: 'Click a cell to change it.', wkActive: 'Active', wkMen: 'Men / team', wkWomen: 'Women / team', wkMinM: 'Min. age M', wkMinF: 'Min. age W', wkMinG: 'Min. age G', wkChamp: 'Champion', wkMenF: 'Men per team', wkWomenF: 'Women per team',
      wkSeLede: 'A season reaches the public site with “Put on the site”.', wkSeason: 'Season', wkOrder: 'Order', wkOrderP: 'A season with no order number is a practice season: nothing in it counts, and nothing goes to the public site. To make it a real season, give it a number (for example 2027-01).', wkPo: 'Playoffs', wkChampOf: '{l} champion', wkWork: 'Work in {n}', wkNoToken: 'The public site cannot be updated from here: the GitHub key is missing. A champion goes out with the next refresh.',
      lkNew: 'New league', lkNewB: 'New league', lkH: 'Name and colours', lkName: 'Name', lkShort: 'Short name', lkSec: 'Section', lkTheme: 'Colour', lkLogo: 'Logo', lkNoLogo: 'No logo', lkGo: 'Create the league',
      lkFrom: 'From {s} on. The seasons before keep their name.', lkStart: 'The league starts with {s}. It does not show in the seasons before.', lkNot: 'The public site takes the names and logos when the season is put on the site (Seasons).', lkMade: 'League created: {l}.',
      lkDel: 'Delete the league', lkDelQ: 'Delete the league {l}?', lkPh: 'Draft Récré 3x3', lkPhS: 'Draft Récré',
      e_league_look: 'A name is required, and a short name of 24 characters at most.', e_league_exists: 'Another league of this season already has this name.', e_league_used: 'This league has teams, players or games. Switch it off for this season instead.', e_league_site: 'This league is on the public site: it cannot be deleted. Switch it off for this season.',
      wkMgLede: 'What is rare and does not depend on a league.', wkLog: 'Last actions', wkLogAll: 'The whole log', wkEmpty: 'empty', wkYes: 'yes', wkNone: 'None'
    }
  });
  var EMPTY = '<span class="wk-em">—</span>';
  var leagues = function () { return S.data ? S.data.leagues : []; };
  var bySection = function (row) {   // the rows of the leagues, under the name of their section
    return ((S.data && S.data.sections) || []).map(function (sec) { return { sec: sec, rows: leagues().filter(function (l) { return l.section === sec.key; }).map(row).filter(Boolean) }; }).filter(function (g) { return g.rows.length; });
  };
  var btnLink = function (href, label, main) { return '<a class="wk-b' + (main ? ' wk-main' : '') + '" href="' + esc(href) + '">' + esc(label) + '</a>'; };
  var title = function (h, note, right) { return '<div class="wk-bar"><h1 class="ph">' + esc(h) + '</h1>' + (note ? '<span class="wk-n">' + esc(note) + '</span>' : '') + (right ? '<span class="wk-r">' + right + '</span>' : '') + '</div>'; };
  var h2 = function (h, extra) { return '<div class="wk-h2"><h2>' + esc(h) + '</h2>' + (extra || '') + '</div>'; };
  var plain = function (rows) { return '<div class="tbl-wrap"><table class="tbl wk-t"><tbody>' + rows.join('') + '</tbody></table></div>'; };
  var today = function () { return (S.dash && S.dash.today) || S.sim || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' }); };
  /* A season with no order number is a practice one (src/seasons.js): said wherever the season is named (owner, 2026-12-31). */
  var practice = function (s) { return !!s && !s.seq; };
  var stBadge = function (s) { return (practice(s) ? '<span class="wk-st wk-st-prac">' + esc(t('wkPrac')) + '</span> ' : '') + '<span class="wk-st wk-st-' + s.status + '">' + esc(t('st_' + s.status)) + '</span>'; };
  var pendingAll = function () { return Object.keys(S.pending).reduce(function (a, k) { return a + S.pending[k]; }, 0); };
  var champOf = function (sid, slug) { return ((S.champs && S.champs.champions[sid]) || {})[slug] || null; };

  /* ---------- the global bar ---------- */
  var NAV = [['home', 'tabHome', '#/', 'home'], ['leagues', 'wkLeagues', '#/ligues', 'teams'], ['players', 'tabPlayers', '#/joueurs', 'players'], ['seasons', 'wkSeasons', '#/saisons', 'cal'], ['config', 'wkManage', '#/gestion', 'config']];
  function navKey() {
    if (S.level === 'league') return 'leagues';
    if (S.level === 'section') return 'players';
    return { leagues: 'leagues', seasons: 'seasons', config: 'config', caps: 'config', captain: 'config', refresh: 'config', audit: 'config' }[S.tab] || 'home';
  }
  function navHtml(icon) {
    return NAV.map(function (n) { return '<a href="' + n[2] + '"' + (navKey() === n[0] ? ' aria-current="page"' : '') + '>' + (icon ? icon(n[3]) + '<span>' + esc(t(n[1])) + '</span>' : esc(t(n[1]))) + '</a>'; }).join('');
  }
  /* What waits for an admin: always in sight, on every page, when replacements are on. */
  function pill() {
    if (!S.me || !x.on('subs')) return '';
    var n = pendingAll();
    return '<a class="ta-pill' + (n ? '' : ' wk-calm') + '" href="#/valider" title="' + esc(t('tabValider')) + '">' + (n ? '<b>' + n + '</b> <span>' + esc(t('pillValider')) + '</span>' : '<span class="ta-long">' + esc(t('wkNothing')) + '</span><span class="ta-short">✓</span>') + '</a>';
  }
  function topHtml(acct) {
    return '<div class="wk-top"><a class="brand" href="#/"><span><b>LDHML <i>Admin</i></b></span></a>' + (S.me ? '<nav class="nav" aria-label="' + esc(t('navLabel')) + '">' + navHtml() + '</nav>' : '') +
      '<div class="ta-tools">' + pill() + (S.me ? '<div class="wk-find"><input class="ctl" id="wk-q" type="search" autocomplete="off" placeholder="' + esc(t('wkSearch')) + '" aria-label="' + esc(t('wkSearch')) + '"><div class="wk-pop" id="wk-hits" hidden></div></div>' : '') + acct + '</div></div>';
  }

  /* ---------- the context bar: season > league > team, and the tabs of the league ---------- */
  function drop(id, label, head, items) {
    return '<details class="wk-dd" id="' + id + '"><summary aria-label="' + esc(label) + '" title="' + esc(label) + '">' + head + '<span class="ta-caret" aria-hidden="true">▾</span></summary><div class="wk-pop">' + items + '</div></details>';
  }
  var SEP = '<span class="ta-sep" aria-hidden="true">›</span>';
  /* The league opens on what is useful now: its games during the season, else its teams. */
  var firstTab = function () { var s = x.season(); return x.on('cal') && s && s.status === 'active' ? 'cal' : 'teams'; };
  function leagueTabs() {
    var l = x.leagueOf(S.league), c = countsOf(l.slug);
    var tab = S.tab === 'import' ? (x.isDraft(l) ? 'draft' : 'teams') : S.tab;
    var mk = function (k, label, n, hot) { return '<a href="' + x.hrefL(l.slug, k) + '"' + (tab === k ? ' aria-current="page"' : '') + '>' + esc(t(label)) + (n ? ' <span class="' + (hot ? 'ta-hcnt' : 'wk-n') + '">' + n + '</span>' : '') + '</a>'; };
    return [x.on('cal') && mk('cal', 'tabCal'), x.on('subs') && mk('subs', 'tabSubs', S.pending[l.slug], true), mk('teams', 'tabTeams', c && c.teams), mk('players', 'tabPlayers', c && c.players), x.on('pay') && mk('pay', 'tabPay'), x.isDraft(l) && mk('draft', 'tabDraft')].filter(Boolean).join('');
  }
  function ctxHtml() {
    if (!S.me || !S.data) return '';
    var cur = x.season(), parts = [], tabs = '', right = '';
    parts.push(cur ? drop('wk-dseason', t('wkSwSeason'), '<b>' + esc(cur.name) + '</b>' + stBadge(cur), S.seasons.map(function (s) {
      return '<button type="button" data-go-season="' + s.id + '"' + (s.id === cur.id ? ' aria-current="true"' : '') + '><span>' + esc(s.name) + '</span>' + stBadge(s) + '</button>'; }).join('') + '<a href="#/saisons">' + esc(t('wkAllSeasons')) + '</a>') : '<a href="#/saisons">' + esc(t('noSeason')) + '</a>');
    if (S.level === 'league') {
      var l = x.leagueOf(S.league), keep = S.sub ? 'subs' : S.tab === 'import' ? 'teams' : S.tab;
      parts.push('<a class="wk-lgs" href="#/ligues">' + esc(t('wkLeagues')) + '</a>');
      parts.push('<a class="wk-lg" href="' + x.hrefL(l.slug) + '">' + x.leagueOnly(l, false) + '</a>' + drop('wk-dleague', t('wkSwLeague'), '', bySection(function (y) {
        return '<a data-ctx-lg href="' + x.hrefL(y.slug, keep === 'draft' && !x.isDraft(y) ? '' : keep) + '"' + (y.slug === l.slug ? ' aria-current="true"' : '') + (x.leagueOff(y.slug) ? ' class="ta-lgoff"' : '') + '>' + x.leagueOnly(y, false) + (S.pending[y.slug] ? '<span class="ta-hcnt">' + S.pending[y.slug] + '</span>' : '') + '</a>';
      }).map(function (g) { return '<h3>' + esc(x.nameOf(g.sec)) + '</h3>' + g.rows.join(''); }).join('')));
      var tm = S.tab === 'teams' && S.teamId && S.teams.filter(function (y) { return y.id === S.teamId; })[0];
      if (tm) parts.push('<b>' + esc(tm.name) + '</b>' + drop('wk-dteam', t('wkSwTeam'), '', S.teams.filter(function (y) { return y.league === tm.league; }).map(function (y) {
        return '<a href="' + x.hrefTeam(y.league, y.id) + '"' + (y.id === tm.id ? ' aria-current="true"' : '') + '>' + window.LDLook.crest(x.withLogo(y), y.league, 'sm') + '<span>' + esc(y.name) + '</span></a>'; }).join('')));
      tabs = leagueTabs(); right = '<button type="button" class="wk-b" data-lg-set="' + esc(l.slug) + '"><span aria-hidden="true">⚙</span> <span class="wk-lbl">' + esc(t('wkSettings')) + '</span></button>';
    } else if (S.level === 'section') {
      parts.push(S.tab === 'person' ? '<a href="' + x.hrefS(S.section) + '">' + esc(t('tabPlayers')) + '</a>' : '<b>' + esc(t('tabPlayers')) + '</b>');
      if (S.tab === 'person') { parts.push('<a href="' + x.hrefS(S.section) + '">' + esc(x.nameOf(x.secOf(S.section))) + '</a>'); if (S.person) parts.push('<b>' + esc(S.person.person.name) + '</b>'); }
      else tabs = (S.data.sections || []).map(function (y) { return '<a href="' + x.hrefS(y.key) + '"' + (y.key === S.section ? ' aria-current="page"' : '') + '>' + esc(x.nameOf(y)) + '</a>'; }).join('');
    } else if (navKey() === 'config') {
      parts.push('<b>' + esc(t('wkManage')) + '</b>');
      if (S.tab === 'captain' && S.cap) parts.push('<b>' + esc(S.cap.captain.name) + '</b>');
      tabs = [['config', 'wkGeneral', '#/gestion', true], ['caps', 'tabCaptains', '#/config/captains', x.on('captains') || S.tab === 'caps' || S.tab === 'captain'], ['refresh', 'wkSite', '#/config/refresh', S.me.super], ['audit', 'tabAudit', '#/audit', true]].filter(function (y) { return y[3]; })
        .map(function (y) { return '<a href="' + y[2] + '"' + ((S.tab === 'captain' ? 'caps' : S.tab) === y[0] ? ' aria-current="page"' : '') + '>' + esc(t(y[1])) + '</a>'; }).join('');
    } else if (S.tab === 'valider' || S.tab === 'req') parts.push(S.tab === 'req' ? '<a href="#/valider">' + esc(t('tabValider')) + '</a>' : '<b>' + esc(t('tabValider')) + '</b>');
    else if (S.tab === 'leagues') parts.push('<b>' + esc(t('wkLeagues')) + '</b>');
    return (practice(cur) ? '<p class="wk-prac"><b>' + esc(t('wkPrac')) + '</b> ' + esc(t('wkPracP', { n: cur.name })) + '</p>' : '') + '<nav class="wk-crumbs" aria-label="' + esc(t('ctxLabel')) + '">' + parts.map(function (p) { return '<span class="wk-crumb">' + p + '</span>'; }).join(SEP) + '</nav>' + (tabs ? '<nav class="wk-tabs">' + tabs + '</nav>' : '') + (right ? '<span class="wk-r">' + right + '</span>' : '');
  }

  /* ---------- cells edited in place ---------- */
  var CELLS = {}, ed = null, held = false, back = '';
  /** One cell. d = { type: 'num' | 'text' | 'select', label, value, options: [[value, text]], save(value) -> promise of { ok, text? }, noUndo }. Without d: read only. */
  function cell(key, shown, d, cls) {
    if (!d || S.ro) return '<td class="' + (cls || '') + '">' + shown + '</td>';
    CELLS[key] = d;
    return '<td class="wk-ed ' + (cls || '') + '"><button type="button" data-cell="' + esc(key) + '" title="' + esc(d.label) + '">' + shown + '</button>' +
      (d.offer ? '<button type="button" class="wk-offer" data-offer="' + esc(key) + '" title="' + esc(d.offer.label) + '" aria-label="' + esc(d.label + ' : ' + d.offer.label) + '">' + esc(d.offer.text) + '</button>' : '') + '</td>';   // a value offered for an empty cell: one tap takes it, nothing else does
  }
  function openCell(b) {
    var key = b.getAttribute('data-cell'), d = CELLS[key]; if (!d) return;
    var td = b.parentNode, was = d.value == null ? '' : String(d.value), f;
    if (d.type === 'select') {
      f = document.createElement('select');
      d.options.forEach(function (o) { var p = document.createElement('option'); p.value = o[0]; p.textContent = o[1]; f.appendChild(p); });
    } else { f = document.createElement('input'); if (d.type === 'num') f.inputMode = 'decimal'; f.autocomplete = 'off'; f.size = 4; }
    f.className = 'wk-in'; f.value = was; f.setAttribute('aria-label', d.label);
    b.hidden = true; td.appendChild(f); ed = { key: key, d: d, was: was, f: f, b: b }; f.focus(); if (f.select) f.select();
    else if (f.showPicker) try { f.showPicker(); } catch (err) { /* the list opens on the next click */ }
  }
  function closeCell() { var e = ed; ed = null; if (e) { e.f.remove(); e.b.hidden = false; } return e; }
  function flush() { if (held && !ed) { held = false; x.render(); } }
  function commit(stay) {
    if (!ed) return;
    var v = ed.f.value.trim(), e = closeCell();
    back = stay ? e.key : '';
    if (v === e.was) { if (stay) e.b.focus(); flush(); return; }
    if (e.d.type !== 'select') e.b.textContent = v || '—';
    save(e.d, v, e.was);
  }
  function save(d, v, was) {
    return d.save(v).then(function (r) {
      if (!r || !r.ok) { if (r) toast(x.errMsg(r), null, true); if (!hold()) x.render(); return; }   // refused, or the person said no: the page shows what is saved
      toast(r.text || t('saved'), d.noUndo ? null : function () { d.save(was).then(function (r2) { toast(r2 && r2.ok ? t('wkUndone') : x.errMsg(r2 || {}), null, !(r2 && r2.ok)); x.refresh(); }); });
      return x.refresh();
    });
  }
  /** A refresh came back while a cell is open: the page waits until it is closed. */
  function hold() { if (!ed) return false; held = true; return true; }
  function afterRender() {
    ed = null;
    var tabs = document.querySelector('.wk-tabs'), cur = tabs && tabs.querySelector('[aria-current]');   // a phone: the current tab is in sight
    if (cur && cur.offsetLeft + cur.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = cur.offsetLeft + cur.offsetWidth - tabs.clientWidth + 24;
    if (back) { var b = document.querySelector('[data-cell="' + back + '"]'), a = document.activeElement; if (b && (!a || a === document.body)) { b.focus(); back = ''; } }
  }
  var timer = 0;
  function toast(text, undo, bad) {
    var el = document.getElementById('wk-toast');
    if (!el) { el = document.createElement('div'); el.id = 'wk-toast'; document.body.appendChild(el); }
    el.className = 'wk-toast' + (bad ? ' wk-bad' : ''); el.setAttribute('role', bad ? 'alert' : 'status'); el.innerHTML = '';
    var s = document.createElement('span'); s.textContent = text; el.appendChild(s);
    if (undo) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t('wkUndo'); b.addEventListener('click', function () { el.remove(); undo(); }); el.appendChild(b); }
    clearTimeout(timer); timer = setTimeout(function () { el.remove(); }, undo || bad ? 8000 : 3500);
  }

  /* ---------- what a cell saves ---------- */
  // not a number: sent as typed, so the server refuses it (NaN would become null in JSON and erase the rule)
  var num = function (v) { var n = Number(String(v).replace(',', '.')); return v === '' ? null : isNaN(n) ? v : n; };
  function ruleCell(l, k, label, shown, cls) {
    var r = S.rules.filter(function (y) { return y.league === l.slug; })[0] || {};
    return cell('r:' + l.slug + ':' + k, r[k] == null ? EMPTY : esc(shown ? shown(r[k]) : r[k]), { type: 'num', label: t(label) + ', ' + l.short, value: r[k], save: function (v) {
      var b = { season_id: S.seasonId, league: l.slug, patch: true }; b[k] = num(v); return x.api('/rules', 'POST', b);
    } }, 'num ' + (cls || ''));
  }
  function saveChamp(sid, slug, id) {
    return x.api('/champions', 'POST', { season_id: sid, league: slug, team_id: id }).then(function (r) {
      if (r.ok) r.text = t(r.data.commit ? 'chPublished' : r.data.reason === 'other_season' || r.data.reason === 'same' ? 'saved' : 'chSavedOnly');
      return r;
    });
  }
  function champCell(sid, l, cls) {
    var c = champOf(sid, l.slug), opts = ((S.champs && S.champs.options[sid]) || {})[l.slug] || [];
    var shown = c ? '<span class="tchip" style="--tc:' + window.LDLook.colorVar(l.slug, c.team_abb) + '" title="' + esc(c.team_name) + '">' + esc(c.team_abb || c.team_name) + '</span>' : EMPTY;
    return cell('c:' + sid + ':' + l.slug, shown, opts.length ? { type: 'select', label: t('wkChampOf', { l: l.short }), value: c ? c.team_id : '', options: [['', t('chNone')]].concat(opts.map(function (o) { return [o.id, o.name + (o.abb ? ' (' + o.abb + ')' : '')]; })),
      save: function (v) { return saveChamp(sid, l.slug, v); } } : null, cls);
  }

  /* ---------- Accueil ---------- */
  var dayOf = function (d) { return window.LDBuilder.day(x.builderCtx(), d); };
  var teamTxt = function (slug, tm) { return '<span class="tcell">' + window.LDLook.crest(tm, slug, 'sm') + '<span>' + esc(tm.name) + '</span></span>'; };
  /* What waits: one line per request, with the two buttons right there. */
  function waiting() {
    var B = window.LDBuilder, ctx = x.builderCtx();
    var list = S.subs.filter(function (q) { return q.status === 'pending'; }).sort(function (a, b) { return (a.game_date + (a.game_time || '')).localeCompare(b.game_date + (b.game_time || '')); });
    if (!list.length) return h2(t('pToValidate')) + '<p class="wk-n">' + esc(t('wkNothing')) + '</p>';
    var rows = list.map(function (q) {
      var l = x.leagueOf(q.league), why = B.issues(q, ctx);
      return '<tr data-req="' + q.id + '"><td>' + esc(B.requestGame(ctx, q)) + '</td><td>' + (l ? x.leagueOnly(l) : '') + '</td><td><a class="tl" href="' + x.hrefTeam(q.league, q.team.id) + '">' + teamTxt(q.league, q.team) + '</a></td>' +
        '<td class="wk-w">' + q.lines.map(function (y) { return '<div><s>' + esc(y.absent_name) + '</s> → <b>' + esc(y.sub_name || t('wkOut')) + '</b></div>'; }).join('') + '</td>' +
        '<td class="wk-w">' + (why.length ? why.map(function (y) { return '<div class="wk-' + y.s + '">' + esc(y.text) + '</div>'; }).join('') : '<span class="wk-okc">' + esc(t('wkOkAll')) + '</span>') + '</td>' +
        '<td class="wk-act ta-ar"><button type="button" class="wk-b wk-main" data-decide="approve" data-id="' + q.id + '" data-result="' + esc(q.result) + '">' + esc(t('approve')) + '</button> <button type="button" class="wk-b" data-decide="refuse" data-id="' + q.id + '">' + esc(t('refuse')) + '</button> ' + btnLink('#/r/' + q.id, t('wkSee')) + '</td></tr>';
    });
    return h2(t('pToValidate'), '<span class="ta-hcnt">' + list.length + '</span>') + '<div class="tbl-wrap"><table class="tbl wk-t wk-wait"><thead><tr><th>' + [t('wkGame'), t('wkLeague'), t('wkTeam'), t('wkChange'), t('wkWhy'), ''].map(esc).join('</th><th>') + '</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  /* The next game nights, every league together: one night at a time, one line per game. */
  function nights() {
    var all = ((S.dash && S.dash.upcoming) || []).filter(function (g) { return x.leagueOf(g.league) && !x.leagueOff(g.league); }), days = [];
    all.forEach(function (g) { var n = days[days.length - 1]; if (!n || n.d !== g.date) days.push(n = { d: g.date, g: [] }); n.g.push(g); });
    if (!days.length) return h2(t('wkGames')) + '<p class="wk-n">' + esc(t('wkNoGames')) + '</p><p class="ta-ar"><button type="button" class="wk-b" data-games-import>' + esc(t('wkImportGames')) + '</button></p>';
    if (!days.some(function (n) { return n.d === S.night; })) S.night = days[0].d;
    var reqs = function (g, tid, st) { return S.subs.filter(function (q) { return q.game && q.game.id === g.id && (!tid || q.team.id === tid) && q.status === st; }); };
    var chips = days.map(function (n) {
      var w = n.g.reduce(function (a, g) { return a + reqs(g, 0, 'pending').length; }, 0);
      return '<button type="button" data-night="' + n.d + '" aria-pressed="' + (n.d === S.night) + '"><b>' + esc(dayOf(n.d)) + '</b><small>' + esc(n.d === today() ? t('dayToday') + ' · ' : '') + esc(n.g.length === 1 ? t('wk1Game') : t('wkNGames', { n: n.g.length })) + (w ? ' · <em>' + esc(t('wkWait', { n: w })) + '</em>' : '') + '</small></button>';
    }).join('');
    var side = function (g, k) {
      var id = g[k + '_id'], p = reqs(g, id, 'pending').length, ok = reqs(g, id, 'approved').reduce(function (a, q) { return a + q.lines.length; }, 0);
      return '<td class="wk-tm">' + teamTxt(g.league, x.withLogo({ league: g.league, abb: g[k + '_abb'], name: g[k + '_name'], logo: g[k + '_logo'], nbhpa_team_id: g[k + '_nb'] })) + (x.on('subs') ? '<small class="' + (p ? 'wk-warn' : 'wk-n') + '">' + esc(p ? t('wkWait', { n: p }) : ok ? t(ok === 1 ? 'wkSub1' : 'wkSubN', { n: ok }) : t('wkRegular')) + '</small>' : '') + '</td>';
    };
    var rows = days.filter(function (n) { return n.d === S.night; })[0].g.map(function (g) {
      var href = x.hrefL(g.league, 'cal') + '/' + g.date;
      return '<tr data-go="' + href + '"><td class="num wk-time"><b>' + esc(g.time || '—') + '</b></td><td>' + x.leagueOnly(x.leagueOf(g.league), false) + '</td>' + side(g, 'away') + side(g, 'home') + '<td class="wk-hp">' + esc([g.venue, g.court].filter(Boolean).join(' ') || '—') + '</td><td class="wk-act">' + btnLink(href, t('wkLineups'), reqs(g, 0, 'pending').length) + '</td></tr>';
    });
    return h2(t('wkGames')) + '<div class="wk-nights" role="group" aria-label="' + esc(t('wkGames')) + '">' + chips + '</div><div class="tbl-wrap"><table class="tbl wk-t wk-games"><thead><tr><th class="num">' + [t('wkTime'), t('wkLeague'), t('wkAway'), t('wkHome')].map(esc).join('</th><th>') + '</th><th class="wk-hp">' + esc(t('wkCourt')) + '</th><th></th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function payments() {
    var ow = (S.dash && S.dash.owing) || {}, rows = leagues().filter(function (l) { return ow[l.slug] && !x.leagueOff(l.slug); }).map(function (l) {
      var o = ow[l.slug];
      return '<tr><td>' + x.leagueOnly(l, false) + '</td><td>' + esc(o.players === 1 ? t('wk1Pl') : t('wkNPl', { n: o.players })) + '</td><td class="num"><b class="wk-warn">' + esc((o.amount / 100).toLocaleString(x.lang() === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 0 }) + ' $') + '</b></td><td class="wk-act">' + btnLink(x.hrefL(l.slug, 'pay'), t('wkOpen')) + '</td></tr>';
    });
    return h2(t('wkPay')) + (rows.length ? plain(rows) : '<p class="wk-n">' + esc(t('wkPaid')) + '</p>');
  }
  /* What is missing and is not tied to one league: said once, with the button that opens the place to fix it. */
  function missing() {
    var d = S.dash || {}, rows = [], row = function (what, btn) { rows.push('<tr><td>' + what + '</td><td class="wk-act">' + btn + '</td></tr>'); };
    (d.missing || []).forEach(function (m) {
      var sec = x.secOf(m.section);
      [['sal', m.no_salary], ['birth', m.no_birth], ['nid', m.no_nid]].forEach(function (y) {
        if (y[1]) row('<b>' + esc(x.nameOf(sec) || m.section) + '</b> · ' + esc(t('wkMiss', { n: y[1], w: t('wkM' + y[0]) })), '<button type="button" class="wk-b" data-home-miss="' + esc(m.section) + ':' + y[0] + '">' + esc(t('wkFix')) + '</button>');
      });
    });
    if (x.on('cal') && d.nbhpa && (d.nbhpa.add || d.nbhpa.update)) row(esc(t('todoNbhpaRow', { a: d.nbhpa.add, u: d.nbhpa.update })), '<button type="button" class="wk-b" data-games-import>' + esc(t('wkImport')) + '</button>');
    if (x.on('captains') && d.captainsNeverIn) row(esc(t('wkNever', { n: d.captainsNeverIn })), btnLink('#/config/captains/never', t('wkSeeB')));
    return h2(t('wkTodo')) + (rows.length ? plain(rows) : '<p class="wk-n">' + esc(t('wkTodoNone')) + '</p>');
  }
  var countsOf = function (slug) { return S.counts.filter(function (c) { return c.league === slug; })[0] || { teams: 0, players: 0, no_team: 0 }; };
  /* A season in preparation: one line per league, what is left first, and the button that does it. */
  function progress() {
    var rows = bySection(function (l) {
      if (x.leagueOff(l.slug)) return '';
      var c = countsOf(l.slug), r = S.rules.filter(function (y) { return y.league === l.slug; })[0] || {}, dr = x.isDraft(l), left = [];
      if (!c.teams) left.push([t('wkNeedTeams'), btnLink(x.hrefL(l.slug, 'teams'), t('wkAddTeams'), true)]);
      if (!c.players) left.push([t('wkNeedPl'), btnLink(x.hrefL(l.slug, 'import'), t('wkAddPl'), true)]);
      if (c.no_team) left.push([c.no_team === 1 ? t('wkPool1') : t('wkPool', { n: c.no_team }), btnLink(dr ? x.hrefL(l.slug, 'draft') : x.hrefL(l.slug, 'players') + '/free', t(dr ? 'wkDraft' : 'wkPlace'), true)]);
      if (dr && r.salary_cap == null) left.push([t('wkNeedCap'), '<button type="button" class="wk-b' + (left.length ? '' : ' wk-main') + '" data-lg-set="' + esc(l.slug) + '">' + esc(t('wkSettings')) + '</button>']);
      return '<tr><td>' + x.leagueOnly(l) + '</td><td class="num wk-hp">' + c.teams + '</td><td class="num wk-hp">' + c.players + '</td><td class="wk-w">' + (left.length ? left.map(function (y, i) { return '<span class="' + (i ? 'wk-n' : 'wk-warn') + '">' + esc(y[0]) + '</span>'; }).join(' · ') : '<span class="wk-okc">' + esc(t('wkReady')) + '</span>') + '</td><td class="wk-act">' + (left.length ? left[0][1] : '') + '</td></tr>';
    }).map(function (g) { return g.rows.join(''); });
    return h2(t('wkLgState')) + '<div class="tbl-wrap"><table class="tbl wk-t wk-prog"><thead><tr><th>' + esc(t('wkLeague')) + '</th><th class="num wk-hp">' + esc(t('wkTeams')) + '</th><th class="num wk-hp">' + esc(t('wkPlayers')) + '</th><th>' + esc(t('wkState')) + '</th><th></th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function viewHome() {
    var s = x.season(), live = S.seasons.filter(function (y) { return y.status === 'active'; })[0];
    var warn = !S.seasons.length ? '' : !live ? '<p class="ta-msg ta-err" role="alert">' + esc(t('noLive')) + '</p>'
      : S.data && S.siteNb && live.nbhpa_season_id !== S.siteNb ? '<p class="ta-msg ta-err" role="alert">' + esc(t('liveMismatch', { p: (S.seasons.filter(function (y) { return y.nbhpa_season_id === S.siteNb; })[0] || { name: S.data.seasonName }).name, pn: S.siteNb, t: live.name, tn: live.nbhpa_season_id || '—' })) + '</p>' : '';
    var head = title(t('tabHome'), s ? t(s.status === 'active' ? 'wkLive' : s.status === 'upcoming' ? 'wkPrep' : 'wkOld', { n: s.name }) : '') + warn;
    if (!s) return head + '<p class="wk-n">' + esc(t('noSeason')) + '</p><p><button type="button" class="wk-b wk-main" data-act="season-new">+ ' + esc(t('newSeason')) + '</button></p>';
    if (!S.dash || !S.data) return head;
    if (s.status === 'upcoming') return head + progress() + missing();
    var side = [x.on('pay') && payments(), missing()].filter(Boolean);
    return head + (x.on('subs') ? waiting() : '') + (x.on('cal') ? nights() : progress()) + (side.length > 1 ? '<div class="wk-two"><div>' + side.join('</div><div>') + '</div></div>' : side[0]);
  }

  /* The name, the colour and the logo of a league from a season on (src/leagues.js); l = null: a new league. */
  function lookForm(l, s) {
    var o = l || {}, k = (S.data && S.data.looks) || { themes: [], logos: [] };
    var field = function (n, label, max, ph) { return '<label>' + esc(t(label)) + '<input class="ctl" name="' + n + '" maxlength="' + max + '" value="' + esc(o[n] || '') + '"' + (l ? '' : ' placeholder="' + esc(t(ph)) + '"') + (n === 'name' ? ' required' : '') + ' autocomplete="off"></label>'; };
    var pick = function (n, label, list, cur, more) { return '<fieldset class="lk-pick"><legend>' + esc(t(label)) + '</legend>' + list.map(function (y) { return '<label title="' + esc(y[2] || y[0]) + '"><input type="radio" name="' + n + '" value="' + esc(y[0]) + '"' + (y[0] === (cur || '') ? ' checked' : '') + '>' + y[1] + '</label>'; }).join('') + (more || '') + '</fieldset>'; };
    var secs = ((S.data && S.data.sections) || []).map(function (y) { return [y.key, '<span class="lk-t">' + esc(x.nameOf(y)) + '</span>']; });
    return '<form class="ta-form ta-row lk-form" data-look="' + esc(o.slug || '') + '">' + (l ? '<h3 class="ta-h3">' + esc(t('lkH')) + '</h3>' : '') + field('name', 'lkName', 60, 'lkPh') + field('short', 'lkShort', 24, 'lkPhS') + (l ? '' : pick('section', 'lkSec', secs, 'draft')) +
      pick('theme', 'lkTheme', k.themes.map(function (y) { return [y, '<span class="lk-c" data-t="' + esc(y) + '"></span>']; }), o.theme || 'default') +
      pick('logo', 'lkLogo', (/^img\//.test(o.logo || '') ? [[o.logo, '<span class="lk-l" style="background-image:url(' + esc(window.LDLook.logoSrc(o.logo, true)) + ')"></span>']] : []).concat(k.logos.map(function (y) { return [y, '<span class="lk-l lg-logo-' + esc(y) + '"></span>']; }).concat([['', '<span class="lk-t">' + esc(t('lkNoLogo')) + '</span>', t('lkNoLogo')]])), l ? o.logo : 'dek', window.LDImages.button('logo')) +
      '<p class="note">' + esc(t(l ? 'lkFrom' : 'lkStart', { s: s.name }) + ' ' + t('lkNot')) + '</p><button class="ta-btn ta-btn-sm" type="submit">' + esc(t(l ? 'save' : 'lkGo')) + '</button></form>';
  }

  /* ---------- Ligues: the whole season in one table ---------- */
  function viewLeagues() {
    var s = x.season(), money = function (v) { return x.money(v); };
    if (!s || !S.data) return title(t('wkLeagues')) + '<p class="wk-n">' + esc(t('noSeason')) + '</p>';
    var groups = bySection(function (l) {
      var c = countsOf(l.slug), off = x.leagueOff(l.slug), dr = x.isDraft(l), no = '<td class="num wk-hp wk-em">·</td>';
      return '<tr data-lg-row="' + esc(l.slug) + '"' + (off ? ' class="wk-off"' : '') + '><td class="wk-first">' + x.leagueOnly(l) + '</td><td class="wk-hp"><input type="checkbox" class="wk-sw" data-league-on="' + esc(l.slug) + '"' + (off ? '' : ' checked') + (S.ro ? ' disabled' : '') + ' aria-label="' + esc(t('wkActive') + ', ' + l.short) + '"></td>' +
        '<td class="num"><a class="lnk" href="' + x.hrefL(l.slug, 'teams') + '">' + c.teams + '</a></td><td class="num"><a class="lnk" href="' + x.hrefL(l.slug, 'players') + '">' + c.players + '</a></td><td class="num">' + (c.no_team ? '<a class="lnk wk-warn" href="' + x.hrefL(l.slug, 'players') + '/free">' + c.no_team + '</a>' : EMPTY) + '</td>' +
        ruleCell(l, 'salary_cap', 'wkCap', money, 'wk-hp') + (dr ? ruleCell(l, 'team_m', 'wkMenF', null, 'wk-hp') + ruleCell(l, 'team_f', 'wkWomenF', null, 'wk-hp') : no + no) + ruleCell(l, 'min_age_m', 'minAgeM', null, 'wk-hp') + ruleCell(l, 'min_age_f', 'minAgeF', null, 'wk-hp') + ruleCell(l, 'min_age_g', 'minAgeG', null, 'wk-hp') +
        champCell(s.id, l, 'wk-hp') + x.careers().numberCell(l, 'wk-hp') + '<td class="wk-act"><button type="button" class="wk-b" data-lg-set="' + esc(l.slug) + '" aria-label="' + esc(t('wkSettings') + ', ' + l.short) + '"><span aria-hidden="true">⚙</span></button></td></tr>';
    });
    var th = function (k, cls) { return '<th' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(t(k)) + '</th>'; };
    return title(t('wkLeagues'), S.ro ? '' : t('wkLgLede'), S.ro ? '' : '<button type="button" class="wk-b wk-main" data-act="league-new">+ ' + esc(t('lkNewB')) + '</button>') + '<div class="tbl-wrap"><table class="tbl wk-t wk-grid" id="wk-leagues"><thead><tr>' + th('wkLeague') + th('wkActive', 'wk-hp') + th('wkTeams', 'num') + th('wkPlayers', 'num') + th('wkNoTeam', 'num') + th('wkCap', 'num wk-hp') + th('wkMen', 'num wk-hp') + th('wkWomen', 'num wk-hp') + th('wkMinM', 'num wk-hp') + th('wkMinF', 'num wk-hp') + th('wkMinG', 'num wk-hp') + th('wkChamp', 'wk-hp') + th('crNo', 'num wk-hp') + '<th></th></tr></thead><tbody>' +
      groups.map(function (g) { return '<tr class="wk-gr"><td colspan="14">' + esc(x.nameOf(g.sec)) + '</td></tr>' + g.rows.join(''); }).join('') + '</tbody></table></div>' + tokenNote();
  }
  var tokenNote = function () { return S.champs && !S.champs.configured ? '<p class="wk-n">' + esc(t('wkNoToken')) + '</p>' : ''; };

  /* ---------- Saisons: names, order, NBHPA numbers, and the champions of every season ---------- */
  function seasonCell(s, k, label, shown, extra, cls) {
    var d = { type: 'num', label: t(label) + ', ' + s.name, value: s[k], save: function (v) {
      var live = S.seasons.filter(function (y) { return y.status === 'active' && y.id !== s.id; })[0];
      if (k === 'status' && v === 'active' && live && !window.confirm(t('confirmActivate', { n: s.name, o: live.name }))) return Promise.resolve(null);
      var b = { name: s.name, nbhpa_season_id: s.nbhpa_season_id, nbhpa_playoff_season_id: s.nbhpa_playoff_season_id, status: s.status, seq: s.seq };
      b[k] = k === 'seq' ? x.seqValue(v) : v; return x.api('/seasons/' + s.id, 'POST', b);
    } };
    Object.keys(extra || {}).forEach(function (n) { d[n] = extra[n]; });
    return cell('s:' + s.id + ':' + k, shown, d, cls);
  }
  function viewSeasons() {
    var ro = S.ro; S.ro = false;   // the list of the seasons is never read only: it is where an archived season is opened again
    var rows = S.seasons.map(function (s) {
      return '<tr' + (s.id === S.seasonId ? ' class="ta-cur"' : '') + '><td class="wk-first"><button type="button" class="lnk ta-linkbtn" data-go-season="' + s.id + '" data-home title="' + esc(t('wkWork', { n: s.name })) + '">' + esc(s.name) + '</button></td>' +
        seasonCell(s, 'status', 'status', stBadge(s), { type: 'select', noUndo: true, options: ['upcoming', 'active', 'archived'].map(function (k) { return [k, t('st_' + k)]; }) }) + x.site().seasonCell(s) +
        seasonCell(s, 'seq', 'wkOrder', s.seq ? esc(x.seqText(s.seq)) : EMPTY, { type: 'text', value: s.seq ? x.seqText(s.seq) : '' }, 'num wk-hp') +
        seasonCell(s, 'nbhpa_season_id', 'nbhpaShort', s.nbhpa_season_id ? esc(s.nbhpa_season_id) : EMPTY, null, 'num wk-hp') + seasonCell(s, 'nbhpa_playoff_season_id', 'wkPo', s.nbhpa_playoff_season_id ? esc(s.nbhpa_playoff_season_id) : EMPTY, null, 'num wk-hp') + x.careers().seasonCell(s) +
        leagues().map(function (l) { return champCell(s.id, l, 'wk-hp'); }).join('') +
        '<td class="wk-act"><button type="button" class="wk-b" data-edit-season="' + s.id + '">' + esc(t('edit')) + '</button> <button type="button" class="ta-x" data-delete-season="' + s.id + '" data-name="' + esc(s.name) + '" aria-label="' + esc(t('del') + ' : ' + s.name) + '" title="' + esc(t('del')) + '">×</button></td></tr>';
    });
    S.ro = ro;
    return title(t('wkSeasons'), t('wkSeLede'), '<button type="button" class="wk-b wk-main" data-act="season-new">+ ' + esc(t('newSeason')) + '</button>') +
      (rows.length ? '<div class="tbl-wrap"><table class="tbl wk-t wk-grid" id="wk-seasons"><thead><tr><th>' + esc(t('wkSeason')) + '</th><th>' + esc(t('status')) + '</th><th>' + esc(t('swCol')) + '</th><th class="num wk-hp">' + [t('wkOrder'), t('nbhpaShort'), t('wkPo')].map(esc).join('</th><th class="num wk-hp">') + '</th><th class="wk-hp">' + esc(t('crCol')) + '</th>' +
        leagues().map(function (l) { return '<th class="wk-hp">' + esc(t('wkChampOf', { l: l.short })) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div><p class="wk-n">' + esc(t('wkOrderP')) + '</p>' : '<p class="empty">' + esc(t('noSeasons')) + '</p>') + tokenNote();
  }

  /* ---------- Gestion: what is rare and does not depend on a league ---------- */
  function viewManage() {
    var left = x.panels.admins() + x.panels.features(), right = x.panels.refresh() + (x.on('captains') ? x.panels.captains() : '') +
      '<section class="sec" id="wk-log"><div class="sec-h ta-sec-h"><h2>' + esc(t('wkLog')) + '</h2><a href="#/audit">' + esc(t('wkLogAll')) + '</a></div>' + x.auditTable(S.audit.slice(0, 8), true) + '</section>';
    return title(t('wkManage'), t('wkMgLede')) + (left ? '<div class="wk-two wk-mg"><div>' + left + '</div><div>' + right + '</div></div>' : right);
  }

  /* ---------- the search of the global bar ---------- */
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  function loadSearch() {
    if (S.find && S.find.season === S.seasonId) return S.find.wait;
    var f = S.find = { season: S.seasonId, people: [], teams: [] };
    f.wait = Promise.all([x.api('/people?all=1&season=' + (S.seasonId || 0)), S.seasonId ? x.api('/teams?season=' + S.seasonId) : Promise.resolve({ data: {} })]).then(function (r) { f.people = r[0].data.people || []; f.teams = r[1].data.teams || []; });
    return f.wait;
  }
  function hits() {
    var inp = document.getElementById('wk-q'), box = document.getElementById('wk-hits'); if (!inp || !box) return;
    var words = fold(inp.value).split(/\s+/).filter(Boolean), ok = function (s) { s = fold(s); return words.every(function (w) { return s.indexOf(w) >= 0; }); };
    if (!words.length || !S.find) { box.hidden = true; return; }
    var tms = S.find.teams.filter(function (y) { return ok(y.name + ' ' + y.abb); }).slice(0, 6), ppl = S.find.people.filter(function (p) { return ok(p.name); }).slice(0, 8);
    box.innerHTML = tms.map(function (y) { var l = x.leagueOf(y.league); return '<a href="' + x.hrefTeam(y.league, y.id) + '">' + window.LDLook.crest(x.withLogo(y), y.league, 'sm') + '<span>' + esc(y.name) + '</span><small>' + esc(l ? l.short : '') + '</small></a>'; }).join('') +
      ppl.map(function (p) { var ss = (p.sections || '').split(',').filter(Boolean), sec = ss.indexOf(S.section) >= 0 || !ss.length ? S.section : ss[0]; return '<a href="' + x.hrefP(p.id, sec) + '"><span>' + esc(p.name) + '</span><small>' + esc(ss.map(function (k) { return x.nameOf(x.secOf(k)); }).join(', ')) + '</small></a>'; }).join('') || '<p class="wk-n">' + esc(t('wkNoHit')) + '</p>';
    box.hidden = false;
  }
  var closeFind = function () { var q = document.getElementById('wk-q'), b = document.getElementById('wk-hits'); if (q) q.value = ''; if (b) b.hidden = true; };

  /* ---------- events ---------- */
  var near = function (e, s) { return e.target.closest && e.target.closest(s); };
  document.addEventListener('focusin', function (e) { if (e.target.id === 'wk-q') loadSearch().then(hits); });
  document.addEventListener('input', function (e) { if (e.target.id === 'wk-q') { loadSearch().then(hits); hits(); } });
  document.addEventListener('focusout', function (e) { if (ed && e.target === ed.f) commit(false); });
  document.addEventListener('change', function (e) { if (ed && e.target === ed.f && ed.d.type === 'select') commit(true); });
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '');
    if (ed && e.target === ed.f) {
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.stopPropagation(); var c = closeCell(); c.b.focus(); flush(); }
      else if (e.key === 'Tab') {
        var all = [].slice.call(document.querySelectorAll('[data-cell]')), n = all[all.indexOf(ed.b) + (e.shiftKey ? -1 : 1)];
        if (n) { e.preventDefault(); commit(false); if (document.contains(n)) openCell(n); }
      }
      return;
    }
    if (e.target.id === 'wk-q') {
      if (e.key === 'Escape') { closeFind(); e.target.blur(); }
      var f = document.querySelector('#wk-hits:not([hidden]) a');
      if (f && e.key === 'Enter') { location.hash = f.getAttribute('href'); closeFind(); e.target.blur(); }
      if (f && e.key === 'ArrowDown') { e.preventDefault(); f.focus(); }
      return;
    }
    if (e.key === '/' && !typing && !S.modal && document.getElementById('wk-q')) { e.preventDefault(); document.getElementById('wk-q').focus(); }
    if (e.key === 'Escape') [].forEach.call(document.querySelectorAll('.wk-dd[open]'), function (d) { d.open = false; });
  }, true);
  document.addEventListener('click', function (e) {
    var inDd = near(e, '.wk-dd');
    [].forEach.call(document.querySelectorAll('.wk-dd[open]'), function (d) { if (d !== inDd) d.open = false; });
    if (!near(e, '.wk-find')) { var hb = document.getElementById('wk-hits'); if (hb) hb.hidden = true; } else if (near(e, '#wk-hits a')) setTimeout(closeFind, 0);
    if (inDd && near(e, '.wk-pop a')) inDd.open = false;
  }, true);
  document.addEventListener('click', function (e) {
    var b = near(e, '[data-offer]'); if (b) { var od = CELLS[b.getAttribute('data-offer')]; if (od && od.offer) { b.disabled = true; save(od, String(od.offer.value), ''); } return; }
    b = near(e, '[data-cell]'); if (b) { openCell(b); return; }
    if ((b = near(e, '[data-night]'))) { S.night = b.getAttribute('data-night'); x.render(); return; }
    if ((b = near(e, '[data-go-season]'))) {
      S.seasonId = Number(b.getAttribute('data-go-season')); S.msg = null; S.calDate = null; S.night = '';
      if (b.hasAttribute('data-home')) { location.hash = '#/'; return; }
      x.refresh(); return;
    }
    /* the settings of a league open over the page, wherever the link or the button is */
    b = near(e, '[data-lg-set]') || near(e, 'a[href$="/setup"]');
    if (b && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      var slug = b.getAttribute('data-lg-set') || leagues().filter(function (l) { return x.hrefL(l.slug, 'setup') === b.getAttribute('href'); }).map(function (l) { return l.slug; })[0];
      if (slug) { e.preventDefault(); x.openLeague(slug); }
      return;
    }
    if ((b = near(e, 'tr[data-go]')) && !near(e, 'a, button')) location.hash = b.getAttribute('data-go');
  });

  return { cell: cell, EMPTY: EMPTY, num: num, topHtml: topHtml, ctxHtml: ctxHtml, navHtml: navHtml, firstTab: firstTab, hold: hold, afterRender: afterRender, toast: toast, saveChamp: saveChamp, champOf: champOf,
    home: viewHome, leagues: viewLeagues, seasons: viewSeasons, manage: viewManage, lookForm: lookForm };
};
