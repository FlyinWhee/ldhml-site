/* The draft page of a draft league (#/draft/<league>/draft): prepare the draft (season, teams, players, order, clock, links),
 * then run it (pick, next, undo, pass, trade a slot). Every change is one call to /api/admin/drafts/... (tools/src/drafts.js),
 * which answers with the whole new state. Mounted by admin.js. Read docs/draft.md. */
(function () {
  'use strict';
  var K = window.LDDraftCore, F = window.LDFile, L = window.LDLook;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: {
      h: 'Repêchage', loading: 'Chargement…', none: 'Aucun repêchage pour {s}.', noneP: 'Choisissez la saison à préparer. Elle peut ne pas exister encore dans NBHPA.', create: 'Préparer le repêchage de {s}', newSeason: '+ Nouvelle saison', season: 'Saison', curWarn: 'C’est la saison en cours. Pour la prochaine saison, créez-la d’abord ou choisissez-la ici.',
      st_setup: 'En préparation', st_live: 'En direct', st_done: 'Terminé',
      s1: 'Saison', s2: 'Équipes', s3: 'Joueurs', s4: 'Ordre', s5: 'Horloge et affichage', s6: 'Pages du repêchage',
      noTeams: 'Aucune équipe pour cette saison.', newTeam: '+ Nouvelle équipe', copy: 'Copier les équipes de', copyGo: 'Copier', copied: '{n} équipes copiées.', manageTeams: 'Gérer les équipes →',
      pool: '{n} joueurs dans le bassin', onTeam: '{n} déjà dans une équipe', m: 'hommes', f: 'femmes', g: 'gardiens', protect: 'Un joueur déjà dans une équipe (par exemple un joueur protégé) n’est pas dans le bassin.', imp: 'Importer des joueurs', csv: 'Télécharger la liste (CSV)', noSal: '{n} sans salaire',
      fit: '{s} choix pour {p} joueurs.', fitMore: 'Il restera {n} joueurs sans équipe.', fitLess: 'Il y a {n} choix de trop.',
      ordHow: 'L’ordre de la ronde 1, puis le nombre de rondes. Vous pouvez aussi importer un ordre.', up: 'Monter', down: 'Descendre', random: 'Tirer au hasard', rounds: 'Rondes', mode: 'Rondes suivantes', snake: 'Ordre inversé une ronde sur deux', same: 'Même ordre à chaque ronde', make: 'Créer l’ordre', remake: 'Refaire l’ordre', confirmRemake: 'Remplacer l’ordre actuel ?',
      ordFile: 'Importer un ordre (Excel, CSV ou cellules collées)', ordFileHow: 'Un tableau avec « Ronde » et « Équipe », une ligne ou une colonne par ronde, ou une simple liste d’équipes.', file: 'Choisir un fichier', read: 'Lire', ordFound: '{n} choix en {r} rondes trouvés.', ordNone: 'Aucun ordre trouvé.', ordMap: 'Noms à associer', ordUse: 'Utiliser cet ordre', ignore: 'Ignorer',
      seeSlots: 'Voir et corriger chaque choix ({n})', round: 'Ronde {n}', slotHint: 'Touchez un choix pour changer l’équipe.', addSlot: '+ Choix',
      clock: 'Secondes par choix', clockNote: 'Vide : aucune horloge. Le temps écoulé est affiché, jamais bloqué.', salScreen: 'Montrer les salaires sur le grand écran', save: 'Enregistrer', saved: 'Enregistré.',
      screen: 'Page publique (grand écran)', screenP: 'Pour le projecteur. Le même lien fonctionne sur un téléphone.', capt: 'Vue des capitaines', captP: 'Tous les joueurs avec leurs salaires, les choix et les échanges. Déjà utile avant le repêchage : la liste suit les inscriptions.', open: 'Ouvrir ↗', copyLink: 'Copier le lien', copiedLink: 'Lien copié', renew: 'Changer les deux liens', confirmRenew: 'Créer de nouveaux liens ? Les anciens ne fonctionneront plus.', private: 'Toute personne qui a un lien peut voir la page. La page publique ne montre jamais de donnée personnelle, et les salaires seulement si vous l’avez choisi.',
      start: 'Démarrer le repêchage', startNo: 'Créez l’ordre avant de démarrer.', del: 'Supprimer ce repêchage', confirmDel: 'Supprimer ce repêchage et son ordre ? Les équipes et les joueurs restent.', back: 'Retour à la préparation',
      onClock: 'Au tour de', pickNo: 'Ronde {r} · Choix {n}', over: 'temps écoulé', pause: 'Pause', resume: 'Reprendre', reset: 'Repartir l’horloge', pass: 'Passer ce tour', confirmPass: 'Passer le tour de {t} ?', trade: 'Échange', newTrade: 'Faire un échange', tradeH: 'Échange entre deux équipes', trades: 'Échanges', gives: '{t} donne', nothing: 'rien', tradeGo: 'Confirmer l’échange', tradeHow: 'Cochez ce que chaque équipe donne : des joueurs, des choix à venir, ou les deux.', noPlayers: 'Aucun joueur pour l’instant.', slotShort: 'R{r} · choix {n}', players: 'Joueurs', slots: 'Choix à venir', confirmTradeUndo: 'Annuler cet échange ? Les joueurs et les choix retournent à leur équipe d’avant.', editSlot: 'Changer l’équipe', next: 'Prochain choix →', undo: 'Annuler', undoThis: 'Annuler ce choix', confirmUndo: 'Annuler le choix de {t} : {p} ?', picked: '{t} choisit',
      last: 'Tous les choix sont faits.', finish: 'Terminer le repêchage', confirmFinish: 'Terminer le repêchage ? Vous pourrez le rouvrir.', reopen: 'Rouvrir',
      search: 'Chercher un joueur', all: 'Tous', by_salary: 'Salaire', by_name: 'Nom', by_pts: 'Points', noMatch: 'Aucun joueur.', confirmH: 'Confirmer le choix', confirmGo: 'Confirmer', cancel: 'Annuler', chooses: 'choisit', payAfter: 'Masse salariale après ce choix : {v}', capIs: 'plafond {c}', overCap: 'Au-dessus du plafond',
      upNext: 'À venir', recent: 'Derniers choix', teams: 'Équipes', passed: 'passé', via: 'de {t}', slotH: 'Ronde {r} · Choix {n}', slotTeam: 'Équipe', slotDel: 'Retirer ce choix', close: 'Fermer', fillSlot: 'Tour passé : choisir maintenant', filling: 'Vous choisissez pour un tour passé :', stopFill: 'Revenir au choix en cours',
      doneP: 'Le repêchage est terminé. Les joueurs sont dans leurs équipes.', seeTeams: 'Voir les équipes →', offline: 'Connexion perdue. Nouvel essai…', last_s: '{gp} PJ · {g} B · {a} P · {p} PTS', last_g: '{gp} PJ · {w} V · {l} D', role_A: 'Attaque', role_D: 'Défense', role_AD: 'Attaque et défense', goalie: 'Gardien',
      c_name: 'Nom', c_sex: 'Sexe', c_pos: 'Position', c_sal: 'Salaire', c_team: 'Équipe', c_round: 'Ronde', c_pick: 'Choix', sx_m: 'H', sx_f: 'F',
      e_draft: 'Ce repêchage n’existe plus.', e_draft_clock: 'L’horloge doit être entre 10 et 3600 secondes.', e_draft_started: 'Impossible : des choix sont déjà faits.', e_draft_order: 'Cet ordre n’est pas valide.', e_draft_no_order: 'Créez l’ordre avant de démarrer.', e_draft_slot: 'Ce choix ne peut pas être modifié.', e_draft_not_live: 'Le repêchage n’est pas en direct.', e_draft_slot_used: 'Ce choix est déjà fait (peut-être par un autre admin).', e_draft_not_in_pool: 'Ce joueur n’est pas inscrit dans la ligue.', e_draft_nothing: 'Rien à annuler.', e_draft_trade: 'Choisissez deux équipes et au moins un joueur ou un choix.', e_draft_trade_moved: 'Impossible : un des joueurs ou des choix n’est plus dans la même équipe, ou le choix est déjà fait.', e_already_on_roster: 'Ce joueur est déjà dans une équipe : {team}.'
    },
    en: {
      h: 'Draft', loading: 'Loading…', none: 'No draft for {s}.', noneP: 'Choose the season to prepare. It does not have to exist in NBHPA yet.', create: 'Prepare the draft of {s}', newSeason: '+ New season', season: 'Season', curWarn: 'This is the current season. For the next season, create it first or choose it here.',
      st_setup: 'In preparation', st_live: 'Live', st_done: 'Done',
      s1: 'Season', s2: 'Teams', s3: 'Players', s4: 'Order', s5: 'Clock and display', s6: 'Draft pages',
      noTeams: 'No team for this season.', newTeam: '+ New team', copy: 'Copy the teams of', copyGo: 'Copy', copied: '{n} teams copied.', manageTeams: 'Manage the teams →',
      pool: '{n} players in the pool', onTeam: '{n} already on a team', m: 'men', f: 'women', g: 'goalies', protect: 'A player already on a team (a protected player, for example) is not in the pool.', imp: 'Import players', csv: 'Download the list (CSV)', noSal: '{n} with no salary',
      fit: '{s} picks for {p} players.', fitMore: '{n} players will be left with no team.', fitLess: 'There are {n} picks too many.',
      ordHow: 'The order of round 1, then the number of rounds. You can also import an order.', up: 'Move up', down: 'Move down', random: 'Draw at random', rounds: 'Rounds', mode: 'Next rounds', snake: 'Reversed every other round', same: 'Same order every round', make: 'Create the order', remake: 'Redo the order', confirmRemake: 'Replace the current order?',
      ordFile: 'Import an order (Excel, CSV or pasted cells)', ordFileHow: 'A table with “Round” and “Team”, one row or one column per round, or a plain list of teams.', file: 'Choose a file', read: 'Read', ordFound: '{n} picks in {r} rounds found.', ordNone: 'No order found.', ordMap: 'Names to link', ordUse: 'Use this order', ignore: 'Ignore',
      seeSlots: 'See and correct every pick ({n})', round: 'Round {n}', slotHint: 'Tap a pick to change its team.', addSlot: '+ Pick',
      clock: 'Seconds per pick', clockNote: 'Empty: no clock. Time over is shown, it never blocks.', salScreen: 'Show the salaries on the big screen', save: 'Save', saved: 'Saved.',
      screen: 'Public page (big screen)', screenP: 'For the projector. The same link works on a phone.', capt: 'Captains’ view', captP: 'Every player with their salary, the picks and the trades. Already useful before the draft: the list follows the sign-ups.', open: 'Open ↗', copyLink: 'Copy the link', copiedLink: 'Link copied', renew: 'Change both links', confirmRenew: 'Create new links? The old ones will stop working.', private: 'Anyone with a link can see the page. The public page never shows personal data, and salaries only if you chose it.',
      start: 'Start the draft', startNo: 'Create the order before you start.', del: 'Delete this draft', confirmDel: 'Delete this draft and its order? The teams and the players stay.', back: 'Back to preparation',
      onClock: 'On the clock', pickNo: 'Round {r} · Pick {n}', over: 'time over', pause: 'Pause', resume: 'Resume', reset: 'Restart the clock', pass: 'Pass this turn', confirmPass: 'Pass the turn of {t}?', trade: 'Trade', newTrade: 'Make a trade', tradeH: 'Trade between two teams', trades: 'Trades', gives: '{t} gives', nothing: 'nothing', tradeGo: 'Confirm the trade', tradeHow: 'Tick what each team gives: players, coming picks, or both.', noPlayers: 'No player yet.', slotShort: 'R{r} · pick {n}', players: 'Players', slots: 'Coming picks', confirmTradeUndo: 'Undo this trade? The players and the picks go back to the team they had before.', editSlot: 'Change the team', next: 'Next pick →', undo: 'Undo', undoThis: 'Undo this pick', confirmUndo: 'Undo the pick of {t}: {p}?', picked: '{t} picks',
      last: 'Every pick is made.', finish: 'End the draft', confirmFinish: 'End the draft? You can open it again.', reopen: 'Open again',
      search: 'Search a player', all: 'All', by_salary: 'Salary', by_name: 'Name', by_pts: 'Points', noMatch: 'No player.', confirmH: 'Confirm the pick', confirmGo: 'Confirm', cancel: 'Cancel', chooses: 'picks', payAfter: 'Payroll after this pick: {v}', capIs: 'cap {c}', overCap: 'Over the cap',
      upNext: 'Coming up', recent: 'Last picks', teams: 'Teams', passed: 'passed', via: 'from {t}', slotH: 'Round {r} · Pick {n}', slotTeam: 'Team', slotDel: 'Remove this pick', close: 'Close', fillSlot: 'Turn passed: pick now', filling: 'You are picking for a passed turn:', stopFill: 'Back to the current pick',
      doneP: 'The draft is done. The players are on their teams.', seeTeams: 'See the teams →', offline: 'Connection lost. Trying again…', last_s: '{gp} GP · {g} G · {a} A · {p} PTS', last_g: '{gp} GP · {w} W · {l} L', role_A: 'Forward', role_D: 'Defence', role_AD: 'Forward and defence', goalie: 'Goalie',
      c_name: 'Name', c_sex: 'Sex', c_pos: 'Position', c_sal: 'Salary', c_team: 'Team', c_round: 'Round', c_pick: 'Pick', sx_m: 'M', sx_f: 'W',
      e_draft: 'This draft does not exist any more.', e_draft_clock: 'The clock must be between 10 and 3600 seconds.', e_draft_started: 'Not possible: picks are already made.', e_draft_order: 'This order is not valid.', e_draft_no_order: 'Create the order before you start.', e_draft_slot: 'This pick cannot be changed.', e_draft_not_live: 'The draft is not live.', e_draft_slot_used: 'This pick is already made (maybe by another admin).', e_draft_not_in_pool: 'This player is not signed up in the league.', e_draft_nothing: 'Nothing to undo.', e_draft_trade: 'Choose two teams and at least one player or pick.', e_draft_trade_moved: 'Not possible: one of the players or picks is no longer with the same team, or the pick is already made.', e_already_on_roster: 'This player is already on a team: {team}.'
    }
  };
  var C = null, el = null, D = null, timer = null, tick = null;
  var t = function (k, v) { var s = STR[C.lang][k] || STR.fr[k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n] == null ? '' : v[n]); }); return s; };
  var fresh = function (key) { return { key: key, s: null, keys: null, got: 0, loaded: false, msg: null, q: '', grp: '', sort: 'salary', dlg: null, fill: null, ord: null, file: null, openTeam: {}, busy: false, off: false }; };
  var money = function (v) { return v == null ? '—' : (Math.round(v * 100) / 100) + 'M'; };
  var btn = function (act, label, cls, extra) { return '<button type="button" class="ta-btn ta-btn-sm' + (cls ? ' ' + cls : '') + '" data-dr="' + act + '"' + (extra || '') + '>' + esc(label) + '</button>'; };
  var crest = function (tm, size) { return L.crest({ abb: tm.abb, logo: tm.logo }, C.league.slug, size || 'sm'); };
  var teamTxt = function (tm) { return '<span class="tcell">' + crest(tm) + '<b>' + esc(tm.name) + '</b></span>'; };
  var teamBy = function (id) { return K.team(D.s, id); };
  var posTxt = function (p) { return p.pos === 'g' ? t('goalie') : p.role ? t('role_' + p.role) : ''; };
  var lastTxt = function (p) { var x = p.last; return x ? t(p.pos === 'g' ? 'last_g' : 'last_s', x) : ''; };
  var sexTxt = function (p) { return p.sex ? t('sx_' + p.sex) : '—'; };

  /* ---------- data ---------- */
  function got(r) {
    if (r.data.same) { D.off = false; return false; }
    if (!r.ok) return false;
    D.s = r.data.state || null; if (r.data.keys) D.keys = r.data.keys; D.got = Date.now(); D.loaded = true; D.off = false;
    return true;
  }
  var jumped = false;   // once per page load: open the season that has the draft, not the live season; then the admin's choice stands
  function loadState() { return C.api('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)).then(function (r) { if (!r.ok) { D.loaded = true; D.msg = { bad: true, text: errOf(r) }; } else { got(r); var o = r.data.other; if (!D.s && o && !jumped && C.seasons.some(function (x) { return x.id === o; })) { jumped = true; C.onSeason(o); return; } jumped = true; } draw(); }); }
  var errOf = function (r) { var e = r.data && r.data.error; return STR.fr['e_' + e] ? t('e_' + e, r.data) : C.err(r); };
  function call(path, body, ok) {
    if (D.busy) return Promise.resolve(null);
    D.busy = true; D.msg = null;
    return C.api(path, 'POST', body || {}).then(function (r) {
      D.busy = false;
      if (r.ok) { if (r.data.state !== undefined) got(r); if (ok) D.msg = { text: typeof ok === 'function' ? ok(r) : ok }; D.dlg = null; draw(); return r; }
      D.msg = { bad: true, text: errOf(r) };
      return loadStateQuiet().then(function () { draw(); return r; });   // somebody else may have changed it: show the truth
    });
  }
  function loadStateQuiet() { return C.api('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)).then(got); }
  var act = function (a, body, ok) { return call('/drafts/' + D.s.draft.id + '/' + a, body, ok); };
  /* While it runs: ask for changes every 4 s, only when the page is visible; the whole state every 30 s (a change made on another page). */
  var beats = 0;
  function beat() {
    if (!el || !document.contains(el)) { stop(); return; }
    if (document.hidden || D.busy || !D.s || D.s.draft.status !== 'live') return;
    beats++;
    C.api('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug) + (beats % 8 ? '&rev=' + D.s.draft.rev : '')).then(function (r) {
      if (!el || D.busy) return;
      if (!r.ok) { if (!D.off) { D.off = true; if (!D.dlg) draw(); } return; }
      var was = D.off, before = JSON.stringify([D.s && D.s.players, D.s && D.s.draft.rev]);
      if (got(r) ? before !== JSON.stringify([D.s && D.s.players, D.s && D.s.draft.rev]) : was) { if (!D.dlg) draw(); }
    });
  }
  function clockTick() {
    var n = el && el.querySelector('[data-dr-clock]'); if (!n || !D.s) return;
    var x = K.clock(D.s, D.got); if (x == null) return;
    n.textContent = K.mmss(x); n.classList.toggle('dr-late', x < 0); n.classList.toggle('dr-soon', x >= 0 && x <= 15);
  }
  function stop() { clearInterval(timer); clearInterval(tick); timer = tick = null; }

  /* ---------- the page ---------- */
  function draw() {
    if (!el) return;
    var f = document.activeElement, keep = f && el.contains(f) && f.hasAttribute('data-dr-q') ? f.selectionStart : null;
    var s = D.s, st = s && s.draft.status;
    el.innerHTML = '<h1 class="ph">' + esc(t('h')) + (s ? ' <span class="dr-st dr-st-' + st + '">' + esc(t('st_' + st)) + '</span>' : '') + '</h1><p class="lede">' + esc(C.league.name + ' · ' + C.season.name) + '</p>' +
      (D.off ? '<p class="ta-msg ta-err" role="alert">' + esc(t('offline')) + '</p>' : '') + (D.msg ? '<p class="ta-msg ' + (D.msg.bad ? 'ta-err' : 'ta-ok') + '" role="' + (D.msg.bad ? 'alert' : 'status') + '">' + esc(D.msg.text) + '</p>' : '') +
      (!D.loaded ? '<p class="empty">' + esc(t('loading')) + '</p>' : !s ? noneView() : st === 'setup' ? setupView() : st === 'live' ? liveView() : doneView()) + (D.dlg ? dialog() : '');
    if (keep != null) { var q = el.querySelector('[data-dr-q]'); if (q) { q.focus(); q.setSelectionRange(keep, keep); } }
    if (D.dlg) { var b = el.querySelector('.ta-modal [data-first]'); if (b) b.focus(); }
    clockTick();
  }
  var seasonPick = function () {
    return '<label class="ta-inline">' + esc(t('season')) + ' <select class="ctl" data-dr-season>' + C.seasons.filter(function (x) { return x.status !== 'archived' || x.id === C.season.id; }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === C.season.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label> ' + btn('season-new', t('newSeason'), 'ta-ghost') +
      (C.season.status === 'active' ? '<p class="im-why">' + esc(t('curWarn')) + '</p>' : '');
  };
  function noneView() {
    return '<section class="ta-panel"><p>' + esc(t('none', { s: C.season.name })) + '</p><p class="note">' + esc(t('noneP')) + '</p><p>' + seasonPick() + '</p><p>' + btn('create', t('create', { s: C.season.name }), 'dr-big') + '</p></section>';
  }
  var step = function (n, ok, title, body) { return '<section class="ta-panel dr-step"><h2 class="ta-ph"><span class="dr-n' + (ok ? ' dr-ok' : '') + '">' + (ok ? '✓' : n) + '</span> ' + esc(title) + '</h2>' + body + '</section>'; };

  function setupView() {
    var s = D.s, pool = K.pool(s), n = K.count(pool), on = s.players.length - pool.length, slots = s.picks.length, noSal = pool.filter(function (p) { return p.salary == null; }).length;
    var froms = C.seasons.filter(function (x) { return x.id !== C.season.id; });
    var teams = (s.teams.length ? '<ul class="dr-teams">' + s.teams.map(function (tm) { return '<li>' + teamTxt(tm) + '</li>'; }).join('') + '</ul>' : '<p class="note">' + esc(t('noTeams')) + '</p>') +
      '<p class="ta-btns">' + btn('team-new', t('newTeam')) + (froms.length ? '<span class="dr-copy">' + esc(t('copy')) + ' <select class="ctl" data-dr-from aria-label="' + esc(t('copy')) + '">' + froms.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '</option>'; }).join('') + '</select> ' + btn('copy', t('copyGo'), 'ta-ghost') + '</span>' : '') + '</p>';
    var fit = slots && pool.length ? '<p>' + esc(t('fit', { s: slots, p: pool.length })) + (slots < pool.length ? ' <span class="im-why">' + esc(t('fitMore', { n: pool.length - slots })) + '</span>' : slots > pool.length ? ' <span class="im-why">' + esc(t('fitLess', { n: slots - pool.length })) + '</span>' : '') + '</p>' : '';
    var players = '<p><b>' + esc(t('pool', { n: pool.length })) + '</b> · ' + n.m + ' ' + esc(t('m')) + ' · ' + n.f + ' ' + esc(t('f')) + ' · ' + n.g + ' ' + esc(t('g')) + (on ? ' · ' + esc(t('onTeam', { n: on })) : '') + (noSal ? ' · <span class="im-why">' + esc(t('noSal', { n: noSal })) + '</span>' : '') + '</p>' + fit +
      '<p class="ta-btns"><a class="ta-btn ta-btn-sm" href="' + esc(C.importHref) + '">' + esc(t('imp')) + '</a>' + (s.players.length ? btn('csv', t('csv'), 'ta-ghost') : '') + '</p><p class="note">' + esc(t('protect')) + ' <a class="lnk" href="' + esc(C.teamsHref) + '">' + esc(t('manageTeams')) + '</a></p>';
    return '<div class="dr-steps">' + step(1, true, t('s1'), '<div>' + seasonPick() + '</div>') + step(2, s.teams.length > 1, t('s2'), teams) + step(3, pool.length > 0, t('s3'), players) + step(4, slots > 0, t('s4'), orderPanel()) + step(5, true, t('s5'), optionsPanel()) + step(6, true, t('s6'), linksPanel()) + '</div>' +
      '<div class="dr-go">' + btn('start', t('start'), 'dr-big', slots ? '' : ' disabled') + (slots ? '' : '<span class="note">' + esc(t('startNo')) + '</span>') + '<button type="button" class="ta-del" data-dr="delete">' + esc(t('del')) + '</button></div>';
  }
  /* The order editor keeps its own copy of round 1 until "Créer l'ordre". */
  function ord() {
    var s = D.s, ids = s.teams.map(function (x) { return x.id; });
    if (!D.ord) {
      var one = s.picks.filter(function (k) { return k.round === 1; }).map(function (k) { return k.team_id; }), two = s.picks.filter(function (k) { return k.round === 2; }).map(function (k) { return k.team_id; });
      D.ord = { ids: one, rounds: '', snake: !two.length || two.join() === one.slice().reverse().join() };
    }
    D.ord.ids = D.ord.ids.filter(function (id, i, a) { return ids.indexOf(id) >= 0 && a.indexOf(id) === i; });
    ids.forEach(function (id) { if (D.ord.ids.indexOf(id) < 0) D.ord.ids.push(id); });
    return D.ord;
  }
  var roundsNow = function () { var s = D.s, o = ord(); return o.rounds !== '' ? Number(o.rounds) : s.picks.reduce(function (a, k) { return Math.max(a, k.round); }, 0) || Math.max(1, Math.ceil(K.pool(s).length / Math.max(1, o.ids.length))); };
  function orderPanel() {
    var s = D.s, o = ord();
    if (!s.teams.length) return '<p class="note">' + esc(t('noTeams')) + '</p>';
    var list = '<ol class="dr-ord">' + o.ids.map(function (id, i) {
      var mv = function (d, k, ch, off) { return '<button type="button" class="ta-x" data-dr="mv" data-i="' + i + '" data-d="' + d + '" title="' + esc(t(k)) + '" aria-label="' + esc(t(k) + ' ' + teamBy(id).name) + '"' + (off ? ' disabled' : '') + '>' + ch + '</button>'; };
      return '<li><span class="dr-no">' + (i + 1) + '</span>' + teamTxt(teamBy(id)) + '<span class="dr-mv">' + mv(-1, 'up', '↑', i === 0) + mv(1, 'down', '↓', i === o.ids.length - 1) + '</span></li>';
    }).join('') + '</ol>';
    var gen = '<div class="dr-gen">' + btn('random', t('random'), 'ta-ghost') + '<label class="ta-inline">' + esc(t('rounds')) + ' <input class="ctl ta-sm" inputmode="numeric" data-dr-rounds value="' + roundsNow() + '"></label>' +
      '<label class="ta-inline">' + esc(t('mode')) + ' <select class="ctl" data-dr-snake><option value="1"' + (o.snake ? ' selected' : '') + '>' + esc(t('snake')) + '</option><option value=""' + (o.snake ? '' : ' selected') + '>' + esc(t('same')) + '</option></select></label>' + btn('make', t(s.picks.length ? 'remake' : 'make')) + '</div>';
    return '<p class="note">' + esc(t('ordHow')) + '</p><div class="dr-ordbox">' + list + gen + '</div>' + orderFile() + (s.picks.length ? '<details class="dr-ofile"' + (D.openBoard ? ' open' : '') + ' data-dr-fold="openBoard"><summary>' + esc(t('seeSlots', { n: s.picks.length })) + '</summary>' + board(true) + '</details>' : '');
  }
  function orderFile() {
    var f = D.file, body = '';
    if (f && f.res) {
      var n = f.res.picks.filter(function (k) { return f.map[k.name] !== 'skip'; }), r = {}; n.forEach(function (k) { r[k.round] = 1; });
      var miss = f.res.unknown.filter(function (x) { return !f.map[x]; }).length;
      body = !f.res.picks.length ? '<p class="im-why">' + esc(t('ordNone')) + '</p>' : '<p><b>' + esc(t('ordFound', { n: n.length, r: Object.keys(r).length })) + '</b></p>' +
        (f.res.unknown.length ? '<h3 class="ta-h3">' + esc(t('ordMap')) + '</h3><ul class="im-rows">' + f.res.unknown.map(function (x, i) {
          return '<li class="im-row' + (f.map[x] ? '' : ' im-ask') + '"><div class="im-who"><b>' + esc(x) + '</b></div><div class="im-is"><select class="ctl" data-dr-map="' + i + '" aria-label="' + esc(x) + '"><option value="">—</option>' + D.s.teams.map(function (tm) { return '<option value="' + tm.id + '"' + (String(f.map[x]) === String(tm.id) ? ' selected' : '') + '>' + esc(tm.name) + '</option>'; }).join('') + '<option value="skip"' + (f.map[x] === 'skip' ? ' selected' : '') + '>' + esc(t('ignore')) + '</option></select></div></li>';
        }).join('') + '</ul>' : '') + '<p>' + btn('ord-use', t('ordUse'), '', miss || !n.length ? ' disabled' : '') + '</p>';
    }
    return '<details class="dr-ofile"' + (f ? ' open' : '') + ' data-dr-file-open><summary>' + esc(t('ordFile')) + '</summary><p class="note">' + esc(t('ordFileHow')) + '</p><div class="dr-ofile-in"><label class="ta-btn ta-btn-sm ta-ghost im-pick">' + esc(t('file')) + '<input type="file" accept=".xlsx,.xlsm,.csv,.txt" data-dr-file></label>' +
      '<textarea class="ctl" rows="4" data-dr-paste aria-label="' + esc(t('ordFile')) + '"></textarea>' + btn('ord-read', t('read'), 'ta-ghost') + '</div>' + body + '</details>';
  }
  function useOrderSheets(sheets) {
    var best = null; sheets.forEach(function (x) { var r = F.order(x.grid, D.s.teams), ok = r.picks.filter(function (k) { return k.team; }).length; if (!best || ok > best.ok) best = { ok: ok, res: r }; });
    D.file = { res: best ? best.res : { picks: [], unknown: [] }, map: {} }; draw();
  }
  /* The order, one line per round. In preparation and live, an open slot can be changed. */
  function board(edit) {
    var s = D.s, rounds = {}, keys = []; s.picks.forEach(function (k) { if (!rounds[k.round]) { rounds[k.round] = []; keys.push(k.round); } rounds[k.round].push(k); });
    return (edit ? '<p class="note">' + esc(t('slotHint')) + '</p>' : '') + '<div class="dr-board">' + keys.map(function (r) {
      return '<div class="dr-round"><h3 class="ta-h3">' + esc(t('round', { n: r })) + '</h3><ol>' + rounds[r].map(function (k) {
        var tm = teamBy(k.team_id), p = K.player(s, k.person_id), in1 = '<i>' + k.no + '</i><b>' + esc(tm.abb) + '</b><span>' + esc(p ? p.name : k.passed ? t('passed') : tm.name) + '</span>' + (k.orig_team ? '<em>' + esc(t('via', { t: teamBy(k.orig_team).abb })) + '</em>' : '');
        return '<li class="dr-slot' + (k.id === s.draft.current && s.draft.status === 'live' ? ' dr-cur' : '') + (K.used(k) ? ' dr-used' : '') + '" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '">' + (edit && !k.person_id ? '<button type="button" data-dr="slot" data-id="' + k.id + '">' + in1 + '</button>' : '<div>' + in1 + '</div>') + '</li>';
      }).join('') + (edit ? '<li class="dr-slot dr-add"><button type="button" data-dr="slot-new" data-r="' + r + '">' + esc(t('addSlot')) + '</button></li>' : '') + '</ol></div>';
    }).join('') + '</div>';
  }
  function optionsPanel() {
    var d = D.s.draft;
    return '<div class="dr-gen"><label class="ta-inline">' + esc(t('clock')) + ' <input class="ctl ta-sm" inputmode="numeric" data-dr-sec value="' + esc(d.pick_seconds == null ? '' : d.pick_seconds) + '"></label><label class="ta-switch"><input type="checkbox" data-dr-sal' + (d.show_salary ? ' checked' : '') + '> ' + esc(t('salScreen')) + '</label>' + btn('options', t('save'), 'ta-ghost') + '</div><p class="note">' + esc(t('clockNote')) + '</p>';
  }
  var linkOf = function (kind) { return (kind === 'captain' && C.captainUrl ? C.captainUrl.replace(/\/$/, '') : location.origin) + '/draft/#' + D.keys[kind]; };
  function linksPanel() {
    var one = function (kind, h, p) { return '<li><div><b>' + esc(t(h)) + '</b><span class="note">' + esc(t(p)) + '</span></div><span class="ta-btns"><a class="ta-btn ta-btn-sm" href="' + esc(linkOf(kind)) + '" target="_blank" rel="noopener">' + esc(t('open')) + '</a>' + btn('copy-link', t(D.copied === kind ? 'copiedLink' : 'copyLink'), 'ta-ghost', ' data-kind="' + kind + '"') + '</span></li>'; };
    return '<ul class="dr-links">' + one('screen', 'screen', 'screenP') + one('captain', 'capt', 'captP') + '</ul><p class="note">' + esc(t('private')) + ' <button type="button" class="lnk ta-linkbtn" data-dr="keys">' + esc(t('renew')) + '</button></p>';
  }

  /* ---------- live ---------- */
  function liveView() {
    var s = D.s, cur = K.current(s), rev = K.pick(s, s.draft.reveal), fill = K.pick(s, D.fill); if (fill && fill.person_id) fill = D.fill = null;
    var top;
    if (rev && rev.person_id) {
      var p = K.player(s, rev.person_id) || { name: '?' }, tm = teamBy(rev.team_id);
      top = '<section class="ta-panel dr-now" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '"><p class="dr-k">' + esc(t('pickNo', { r: rev.round, n: rev.no })) + '</p><div class="dr-now-t">' + crest(tm, '') + '<div><span>' + esc(t('picked', { t: tm.name })) + '</span><strong>' + esc(p.name) + '</strong></div></div><p class="ta-btns">' + btn('next', t('next'), 'dr-big') + btn('undo', t('undoThis'), 'ta-ghost', ' data-id="' + rev.id + '"') + btn('trade-new', t('newTrade'), 'ta-ghost', ' data-team="' + rev.team_id + '"') + '</p></section>';
    } else if (cur) {
      var c = teamBy(cur.team_id), sec = K.clock(s, D.got);
      top = '<section class="ta-panel dr-now" style="--tc:' + L.colorVar(C.league.slug, c.abb) + '"><p class="dr-k">' + esc(t('pickNo', { r: cur.round, n: cur.no })) + (cur.orig_team ? ' · ' + esc(t('via', { t: teamBy(cur.orig_team).name })) : '') + '</p><div class="dr-now-t">' + crest(c, '') + '<div><span>' + esc(t('onClock')) + '</span><strong>' + esc(c.name) + '</strong></div>' + (sec == null ? '' : '<b class="dr-clock" data-dr-clock></b>') + '</div>' +
        '<p class="ta-btns">' + (s.draft.pick_seconds ? btn('clock', t(s.draft.clock_at ? 'pause' : 'resume'), 'ta-ghost', ' data-do="' + (s.draft.clock_at ? 'pause' : 'resume') + '"') + btn('clock', t('reset'), 'ta-ghost', ' data-do="reset"') : '') + btn('trade-new', t('newTrade'), 'ta-ghost', ' data-team="' + cur.team_id + '"') + btn('pass', t('pass'), 'ta-ghost') + '</p></section>';
    } else top = '<section class="ta-panel dr-now"><p><strong>' + esc(t('last')) + '</strong></p><p>' + btn('finish', t('finish'), 'dr-big') + '</p></section>';
    if (fill) top += '<p class="ta-msg">' + esc(t('filling')) + ' <b>' + esc(teamBy(fill.team_id).name) + '</b> (' + esc(t('pickNo', { r: fill.round, n: fill.no })) + ') <button type="button" class="lnk ta-linkbtn" data-dr="stop-fill">' + esc(t('stopFill')) + '</button></p>';
    var up = K.upcoming(s).slice(0, 8), done = s.picks.filter(K.used).sort(function (a, b) { return b.no - a.no; }).slice(0, 8);
    var line = function (k, right) { var x = teamBy(k.team_id), pl = K.player(s, k.person_id); return '<li><span class="dr-no">' + k.no + '</span>' + crest(x) + '<span class="dr-lt"><b>' + esc(pl ? pl.name : x.name) + '</b>' + (pl || k.passed ? '<small>' + esc(x.name + (k.passed ? ' · ' + t('passed') : '')) + '</small>' : '') + (k.orig_team ? '<small>' + esc(t('via', { t: teamBy(k.orig_team).name })) + '</small>' : '') + '</span>' + right + '</li>'; };
    var side = '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('upNext')) + '</h2><ol class="dr-lines">' + up.map(function (k) { return line(k, '<button type="button" class="lnk ta-linkbtn" data-dr="trade-new" data-team="' + k.team_id + '" data-id="' + k.id + '">' + esc(t('trade')) + '</button>'); }).join('') + '</ol></section>' + tradesPanel(true) +
      '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('recent')) + '</h2><ol class="dr-lines">' + done.map(function (k) { return line(k, (k.passed ? '<button type="button" class="lnk ta-linkbtn" data-dr="fill" data-id="' + k.id + '">' + esc(t('fillSlot')) + '</button>' : '') + '<button type="button" class="lnk ta-linkbtn" data-dr="undo" data-id="' + k.id + '">' + esc(t('undo')) + '</button>'); }).join('') + '</ol></section>';
    return '<div class="dr-live"><div class="ta-col">' + top + (cur || fill ? poolPanel() : '') + '</div><div class="ta-col">' + side + teamsPanel() + '</div></div><details class="ta-panel im-fold"' + (D.openBoard ? ' open' : '') + ' data-dr-fold="openBoard"><summary>' + esc(t('s4')) + '</summary>' + board(true) + '</details><details class="ta-panel im-fold"' + (D.openLinks ? ' open' : '') + ' data-dr-fold="openLinks"><summary>' + esc(t('s5') + ' · ' + t('s6')) + '</summary>' + optionsPanel() + linksPanel() + '</details>' +
      '<div class="dr-go">' + (cur ? btn('finish', t('finish'), 'ta-ghost') : '') + (s.picks.some(K.used) ? '' : btn('to-setup', t('back'), 'ta-ghost')) + btn('csv', t('csv'), 'ta-ghost') + '</div>';
  }
  function poolRows() {
    var s = D.s, q = F.fold(D.q), list = K.pool(s).filter(function (p) { return (!D.grp || K.group(p) === D.grp) && (!q || q.split(' ').every(function (w) { return F.fold(p.name).indexOf(w) >= 0; })); });
    list.sort(D.sort === 'name' ? K.byName : D.sort === 'pts' ? function (a, b) { return K.points(b) - K.points(a) || K.byName(a, b); } : K.bySalary);
    return list.length ? list.map(function (p) {
      return '<li><button type="button" data-dr="choose" data-id="' + p.id + '"><span class="dr-sx dr-sx-' + K.group(p) + '">' + esc(p.pos === 'g' ? 'G' : sexTxt(p)) + '</span><span class="dr-lt"><b>' + esc(p.name) + '</b><small>' + esc([posTxt(p), lastTxt(p)].filter(Boolean).join(' · ')) + '</small></span><span class="num">' + esc(money(p.salary)) + '</span></button></li>';
    }).join('') : '<li class="note">' + esc(t('noMatch')) + '</li>';
  }
  function poolPanel() {
    var pool = K.pool(D.s), n = K.count(pool), chip = function (v, label, c) { return '<button type="button" class="dr-chip" data-dr="grp" data-v="' + v + '" aria-pressed="' + (D.grp === v) + '">' + esc(label) + ' <i>' + c + '</i></button>'; };
    return '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('pool', { n: pool.length })) + '</h2><input class="ctl dr-q" type="search" data-dr-q placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '" value="' + esc(D.q) + '" autocomplete="off"><div class="dr-chips">' + chip('', t('all'), pool.length) + chip('m', t('m'), n.m) + chip('f', t('f'), n.f) + chip('g', t('g'), n.g) +
      '<select class="ctl" data-dr-sort aria-label="Tri">' + ['salary', 'name', 'pts'].map(function (k) { return '<option value="' + k + '"' + (D.sort === k ? ' selected' : '') + '>' + esc(t('by_' + k)) + '</option>'; }).join('') + '</select></div><ul class="dr-pool" data-dr-pool>' + poolRows() + '</ul></section>';
  }
  function teamsPanel() {
    var s = D.s;
    return '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('teams')) + '</h2>' + s.teams.map(function (tm) {
      var r = K.roster(s, tm.id), pay = K.payroll(r), n = K.count(r), over = s.cap != null && pay.total > s.cap;
      return '<details class="dr-tm"' + (D.openTeam[tm.id] ? ' open' : '') + ' data-dr-tm="' + tm.id + '"><summary>' + crest(tm) + '<b>' + esc(tm.name) + '</b><span class="num' + (over ? ' ta-over' : '') + '">' + r.length + ' · ' + esc(money(pay.total)) + (s.cap != null ? ' / ' + esc(money(s.cap)) : '') + '</span></summary><p class="note">' + n.m + ' ' + esc(t('m')) + ' · ' + n.f + ' ' + esc(t('f')) + ' · ' + n.g + ' ' + esc(t('g')) + '</p><ul class="dr-roster">' +
        r.map(function (p) { return '<li><span>' + esc(p.name) + (p.pos === 'g' ? ' (G)' : '') + '</span><span class="num">' + esc(money(p.salary)) + '</span></li>'; }).join('') + '</ul></details>';
    }).join('') + '</section>';
  }
  function tradesPanel(edit) {
    var list = D.s.trades.slice().reverse();
    var side = function (x) { return '<span><b>' + esc(t('gives', { t: x.team.name })) + '</b> ' + esc(x.players.map(function (p) { return p.name; }).concat(x.slots.map(function (k) { return t('slotShort', { r: k.round, n: k.no }); })).join(', ') || t('nothing')) + '</span>'; };
    return '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('trades')) + (list.length ? ' <span class="ta-hcnt">' + list.length + '</span>' : '') + '</h2>' + (list.length ? '<ul class="dr-trades">' + list.map(function (x) {
      return '<li><div>' + K.trade(D.s, x).map(side).join('') + '</div>' + (edit ? '<button type="button" class="lnk ta-linkbtn" data-dr="trade-undo" data-id="' + x.id + '">' + esc(t('undo')) + '</button>' : '') + '</li>';
    }).join('') + '</ul>' : '') + (edit ? '<p>' + btn('trade-new', t('newTrade'), 'ta-ghost') + '</p>' : '') + '</section>';
  }
  function tradeDialog(g) {
    var s = D.s, open = s.picks.filter(function (k) { return !K.used(k); });
    var col = function (side) {
      var id = g[side], r = id ? K.roster(s, id) : [], ks = open.filter(function (k) { return k.team_id === id; });
      var box = function (kind, v, label, extra) { return '<label class="dr-tk"><input type="checkbox" data-dr-tk="' + side + '_' + kind + '" value="' + v + '"' + (g[side + '_' + kind][v] ? ' checked' : '') + '> <span>' + esc(label) + '</span><span class="num">' + esc(extra) + '</span></label>'; };
      return '<div class="dr-tside"><select class="ctl" data-dr-tteam="' + side + '" aria-label="' + esc(t('slotTeam')) + '"><option value="">—</option>' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (x.id === id ? ' selected' : '') + (x.id === g[side === 'a' ? 'b' : 'a'] ? ' disabled' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' +
        (id ? '<h3 class="ta-h3">' + esc(t('players')) + '</h3>' + (r.length ? r.map(function (p) { return box('players', p.id, p.name + (p.pos === 'g' ? ' (G)' : ''), money(p.salary)); }).join('') : '<p class="note">' + esc(t('noPlayers')) + '</p>') +
          '<h3 class="ta-h3">' + esc(t('slots')) + '</h3>' + ks.map(function (k) { return box('slots', k.id, t('slotShort', { r: k.round, n: k.no }), ''); }).join('') : '') + '</div>';
    };
    return '<p class="note">' + esc(t('tradeHow')) + '</p><div class="dr-tcols">' + col('a') + col('b') + '</div><div class="ta-modal-f"><button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>' + btn('trade', t('tradeGo')) + '</div>';
  }
  function doneView() {
    return '<p class="ta-msg ta-ok">' + esc(t('doneP')) + '</p><p class="ta-btns"><a class="ta-btn ta-btn-sm" href="' + esc(C.teamsHref) + '">' + esc(t('seeTeams')) + '</a>' + btn('csv', t('csv'), 'ta-ghost') + btn('reopen', t('reopen'), 'ta-ghost') + '</p>' + teamsPanel() + (D.s.trades.length ? tradesPanel(false) : '') + '<section class="ta-panel">' + board(false) + '</section><section class="ta-panel"><h2 class="ta-ph">' + esc(t('s6')) + '</h2>' + linksPanel() + '</section>';
  }

  /* ---------- the dialogs: confirm a pick, change a slot, add a slot ---------- */
  function dialog() {
    var s = D.s, g = D.dlg, title = '', body = '';
    if (g.kind === 'pick') {
      var p = K.player(s, g.id), k = K.pick(s, D.fill) || K.current(s); if (!p || !k) { D.dlg = null; return ''; }
      var tm = teamBy(k.team_id), after = K.payroll(K.roster(s, tm.id).concat([p])), over = s.cap != null && after.total > s.cap;
      title = t('confirmH');
      body = '<div class="dr-conf" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '">' + crest(tm, '') + '<p><span>' + esc(tm.name) + ' ' + esc(t('chooses')) + '</span><strong>' + esc(p.name) + '</strong><span>' + esc([posTxt(p), sexTxt(p), money(p.salary)].filter(Boolean).join(' · ')) + '</span></p></div>' +
        '<p class="' + (over ? 'ta-over' : 'note') + '">' + esc(t('payAfter', { v: money(after.total) }) + (s.cap != null ? ' · ' + t('capIs', { c: money(s.cap) }) : '')) + (over ? ' · <b>' + esc(t('overCap')) + '</b>' : '') + '</p>' +
        '<div class="ta-modal-f"><button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>' + btn('pick', t('confirmGo'), '', ' data-first') + '</div>';
    } else if (g.kind === 'trade') {
      title = t('tradeH'); body = tradeDialog(g);
    } else {
      var kk = g.kind === 'slot' ? K.pick(s, g.id) : null; if (g.kind === 'slot' && !kk) { D.dlg = null; return ''; }
      title = kk ? t('slotH', { r: kk.round, n: kk.no }) : t('round', { n: g.round }) + ' · ' + t('addSlot');
      body = '<div class="ta-form ta-col"><label>' + esc(t('slotTeam')) + '<select class="ctl" data-dr-slot-team data-first>' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (kk && kk.team_id === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label></div>' +
        '<div class="ta-modal-f">' + (kk ? '<button type="button" class="ta-del" data-dr="slot-del">' + esc(t('slotDel')) + '</button>' : '') + '<button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>' + btn('slot-save', t('save')) + '</div>';
    }
    return '<div class="ta-modal-back" data-dr="close"></div><div class="ta-modal' + (g.kind === 'trade' ? ' dr-wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="dr-dt"><div class="ta-modal-h"><h2 id="dr-dt">' + esc(title) + '</h2><button type="button" class="ta-x" data-dr="close" aria-label="' + esc(t('close')) + '">×</button></div>' + (D.msg && D.msg.bad ? '<p class="ta-msg ta-err" role="alert">' + esc(D.msg.text) + '</p>' : '') + body + '</div>';
  }
  /* The list as it is now: opens in Excel, and the import page can read it again. */
  function csv() {
    var s = D.s, by = {}; s.picks.forEach(function (k) { if (k.person_id) by[k.person_id] = k; });
    var cell = function (x) { x = x == null ? '' : String(x); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return /[";\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var rows = [[t('c_name'), t('c_sex'), t('c_pos'), t('c_sal'), t('c_team'), t('c_round'), t('c_pick')]].concat(s.players.filter(function (p) { return !p.left; }).map(function (p) {
      var k = by[p.id]; return [p.name, p.sex ? t('sx_' + p.sex) : '', posTxt(p), p.salary == null ? '' : String(p.salary).replace('.', C.lang === 'fr' ? ',' : '.'), p.team_id ? teamBy(p.team_id).name : '', k ? k.round : '', k ? k.no : ''];
    }));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(function (r) { return r.map(cell).join(';'); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'repechage-' + C.league.slug + '-' + F.fold(C.season.name).replace(/ /g, '-') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var b = e.target.closest('[data-dr]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-dr'), id = Number(b.getAttribute('data-id')), s = D.s, sel = function (q) { return el.querySelector(q); }, o;
    if (a === 'create') { call('/drafts', { season_id: C.season.id, league: C.league.slug }); return; }
    if (a === 'season-new') { C.openModal({ kind: 'season-new' }); return; }
    if (a === 'team-new') { C.openModal({ kind: 'team-new', league: C.league.slug }); return; }
    if (a === 'copy') { call('/teams/copy', { from_season: Number(sel('[data-dr-from]').value), season_id: C.season.id, league: C.league.slug }, function (r) { return t('copied', { n: r.data.added }); }).then(function (r) { if (r && r.ok) loadState(); }); return; }
    if (a === 'csv') { csv(); return; }
    if (a === 'close') { D.dlg = null; D.msg = null; draw(); return; }
    if (a === 'grp') { D.grp = b.getAttribute('data-v'); draw(); return; }
    // the order
    if (a === 'mv') { o = ord(); var i = Number(b.getAttribute('data-i')), d = Number(b.getAttribute('data-d')), x = o.ids[i]; o.ids[i] = o.ids[i + d]; o.ids[i + d] = x; draw(); return; }
    if (a === 'random') { o = ord(); for (var n = o.ids.length - 1; n > 0; n--) { var r = crypto.getRandomValues(new Uint32Array(1))[0] % (n + 1), y = o.ids[n]; o.ids[n] = o.ids[r]; o.ids[r] = y; } draw(); return; }
    if (a === 'make') {
      o = ord(); if (s.picks.length && !window.confirm(t('confirmRemake'))) return;
      var picks = [], rn = Math.min(99, Math.max(1, Math.floor(roundsNow()) || 1));
      for (var q = 1; q <= rn; q++) (o.snake && q % 2 === 0 ? o.ids.slice().reverse() : o.ids).forEach(function (tid) { picks.push({ round: q, team_id: tid }); });
      act('order', { picks: picks }).then(function (z) { if (z && z.ok) { D.ord = null; draw(); } }); return;
    }
    if (a === 'ord-read') { useOrderSheets([{ grid: F.paste(sel('[data-dr-paste]').value) }]); return; }
    if (a === 'ord-use') {
      if (s.picks.length && !window.confirm(t('confirmRemake'))) return;
      act('order', { picks: D.file.res.picks.map(function (k) { return { round: k.round, team_id: Number(k.team || D.file.map[k.name]) }; }).filter(function (k) { return k.team_id; }) }).then(function (z) { if (z && z.ok) { D.file = null; D.ord = null; draw(); } }); return;
    }
    if (a === 'slot') { D.dlg = { kind: 'slot', id: id }; draw(); return; }
    if (a === 'slot-new') { D.dlg = { kind: 'slot-new', round: Number(b.getAttribute('data-r')) }; draw(); return; }
    if (a === 'slot-save') { var tid = Number(sel('[data-dr-slot-team]').value); if (D.dlg.kind === 'slot') act('slot', { pick_id: D.dlg.id, team_id: tid }); else act('slot-add', { round: D.dlg.round, team_id: tid }); return; }
    if (a === 'slot-del') { act('slot-del', { pick_id: D.dlg.id }); return; }
    // options and links
    if (a === 'options') { act('options', { pick_seconds: sel('[data-dr-sec]').value.trim() || null, show_salary: sel('[data-dr-sal]').checked }, t('saved')); return; }
    if (a === 'keys') { if (window.confirm(t('confirmRenew'))) act('keys'); return; }
    if (a === 'copy-link') { var kind = b.getAttribute('data-kind'); if (navigator.clipboard) navigator.clipboard.writeText(linkOf(kind)).then(function () { D.copied = kind; b.textContent = t('copiedLink'); setTimeout(function () { D.copied = null; b.textContent = t('copyLink'); }, 2000); }, function () { window.prompt(t('copyLink'), linkOf(kind)); }); else window.prompt(t('copyLink'), linkOf(kind)); return; }
    if (a === 'delete') { if (window.confirm(t('confirmDel'))) act('delete').then(function () { D.ord = null; }); return; }
    // the draft runs
    if (a === 'start' || a === 'reopen') { act('status', { status: 'live' }); return; }
    if (a === 'to-setup') { act('status', { status: 'setup' }); return; }
    if (a === 'finish') { if (window.confirm(t('confirmFinish'))) act('status', { status: 'done' }); return; }
    if (a === 'next') { act('next'); return; }
    if (a === 'pass') { if (window.confirm(t('confirmPass', { t: teamBy(K.current(s).team_id).name }))) act('pass'); return; }
    if (a === 'clock') { act('clock', { do: b.getAttribute('data-do') }); return; }
    if (a === 'undo') { var u = K.pick(s, id), up = K.player(s, u.person_id); if (window.confirm(t('confirmUndo', { t: teamBy(u.team_id).name, p: up ? up.name : t('passed') }))) act('undo', { pick_id: id }); return; }
    if (a === 'trade-new') { var first = Number(b.getAttribute('data-team')) || null; D.msg = null; D.dlg = { kind: 'trade', a: first, b: null, a_players: {}, a_slots: {}, b_players: {}, b_slots: {} }; if (id) D.dlg.a_slots[id] = true; draw(); return; }
    if (a === 'trade') { var g = D.dlg, on = function (m) { return Object.keys(m).filter(function (z) { return m[z]; }).map(Number); }; act('trade', { a: g.a, b: g.b, a_players: on(g.a_players), b_players: on(g.b_players), a_slots: on(g.a_slots), b_slots: on(g.b_slots) }); return; }
    if (a === 'trade-undo') { if (window.confirm(t('confirmTradeUndo'))) act('trade-undo', { trade_id: id }); return; }
    if (a === 'fill') { D.fill = id; draw(); window.scrollTo(0, 0); return; }
    if (a === 'stop-fill') { D.fill = null; draw(); return; }
    if (a === 'choose') { D.dlg = { kind: 'pick', id: id }; draw(); return; }
    if (a === 'pick') { var slot = K.pick(s, D.fill) || K.current(s); act('pick', { person_id: D.dlg.id, pick_id: slot.id }).then(function (z) { if (z) { D.dlg = null; if (z.ok) { D.q = ''; D.fill = null; } draw(); } }); }
  }
  function onInput(e) {
    var x = e.target;
    if (x.hasAttribute('data-dr-q')) { D.q = x.value; el.querySelector('[data-dr-pool]').innerHTML = poolRows(); }
    else if (x.hasAttribute('data-dr-rounds')) ord().rounds = x.value.replace(/\D/g, '');
  }
  function onChange(e) {
    var x = e.target;
    if (x.hasAttribute('data-dr-season')) C.onSeason(Number(x.value));
    else if (x.hasAttribute('data-dr-tk')) D.dlg[x.getAttribute('data-dr-tk')][x.value] = x.checked;
    else if (x.hasAttribute('data-dr-tteam')) { var sd = x.getAttribute('data-dr-tteam'); D.dlg[sd] = Number(x.value) || null; D.dlg[sd + '_players'] = {}; D.dlg[sd + '_slots'] = {}; draw(); }
    else if (x.hasAttribute('data-dr-snake')) ord().snake = !!x.value;
    else if (x.hasAttribute('data-dr-sort')) { D.sort = x.value; draw(); }
    else if (x.hasAttribute('data-dr-map')) { D.file.map[D.file.res.unknown[Number(x.getAttribute('data-dr-map'))]] = x.value; draw(); }
    else if (x.hasAttribute('data-dr-file')) { var f = x.files && x.files[0]; if (f) f.arrayBuffer().then(function (b) { return F.read(b, f.name); }).then(useOrderSheets, function () { D.file = { res: { picks: [], unknown: [] }, map: {} }; draw(); }); }
  }
  function onToggle(e) {
    var x = e.target; if (!x.getAttribute) return;
    if (x.hasAttribute('data-dr-tm')) D.openTeam[x.getAttribute('data-dr-tm')] = x.open;
    else if (x.hasAttribute('data-dr-fold')) D[x.getAttribute('data-dr-fold')] = x.open;
  }
  function onKey(e) { if (e.key === 'Escape' && D && D.dlg) { D.dlg = null; draw(); } }
  /* ctx: { lang, api, err(r), season, seasons, league, captainUrl, importHref, teamsHref, onSeason(id), openModal(m) } */
  function mount(node, ctx) {
    stop(); C = ctx; el = node;
    var key = ctx.season.id + ':' + ctx.league.slug;
    if (!D || D.key !== key) D = fresh(key);
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange); el.addEventListener('toggle', onToggle, true); el.addEventListener('keydown', onKey);
    draw(); loadState();
    timer = setInterval(beat, 4000); tick = setInterval(clockTick, 500);
  }
  window.LDDraft = { mount: mount, stop: stop };
})();
