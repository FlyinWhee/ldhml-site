/* The import page of a league (#/<section>/<league>/import): a player list from the league's Excel file. Four steps: the file,
 * the lists in it, the players to approve, the result. The file is read here, in the browser (shared/playerfile.js); only the
 * approved rows go to the Worker (tools/src/import.js). Mounted by admin.js. Read docs/draft.md "Import". */
(function () {
  'use strict';
  var F = window.LDFile;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: {
      h: 'Importer des joueurs', lede: 'Depuis les fichiers de la ligue : Excel, ou les réponses du formulaire d’inscription. Le fichier a raison : ce qu’il dit remplace ce que nous avons. Rien n’est enregistré avant votre approbation.', back: '← Retour', into: 'Dans {l} · {s}',
      s1: 'Fichier', s2: 'Listes', s3: 'Approbation', s4: 'Terminé', pick: 'Choisir un fichier (.xlsx ou .csv)', orPaste: 'ou collez des cellules copiées d’Excel ou de Google Sheets (avec la ligne de titres)', usePaste: 'Lire les cellules',
      private: 'Le fichier reste sur votre ordinateur : seuls les joueurs approuvés sont envoyés.', reading: 'Lecture…', sheet: 'Feuille', none: 'Aucune liste de joueurs trouvée ici. Il faut une ligne de titres : un titre de nom (NOM, JOUEURS, HOMMES, FEMMES ou GARDIENS) et au moins un autre titre (# NBHPA, SALAIRE, COTE, POSITION…).',
      found: 'Listes trouvées', untitled: '(sans titre)', nP: '{n} joueurs', use_in: 'Inscrits dans la ligue', use_sub: 'Remplaçants (liste seulement)', use_skip: 'Ne pas importer', asTeams: 'Placer les joueurs dans leurs équipes',
      asTeamsNote: 'Décoché : les joueurs sont inscrits sans équipe (le bassin du repêchage).', team: 'Équipe', newTeam: 'Créer « {n} »', compare: 'Comparer avec les joueurs connus →', other: '← Autre fichier', backLists: '← Listes',
      men: 'hommes', women: 'femmes', goalies: 'gardiens', toApprove: 'À approuver', approveNote: 'Ces joueurs ressemblent à quelqu’un de connu. Choisissez la bonne personne, ou « Nouvelle personne ».', acceptAll: 'Accepter toutes les premières suggestions',
      choose: 'À choisir…', isNew: 'Nouvelle personne', skip: 'Ne pas importer', kNid: 'par no NBHPA', kName: 'par nom exact', kNew: 'nouvelles personnes', kAsk: 'à approuver', matched: 'Joueurs reconnus ({n})', news: 'Nouvelles personnes ({n})',
      h_close: 'Nom semblable', h_many: 'Plusieurs personnes ont ce nom', h_nid_name: 'No NBHPA connu sous un autre nom', h_name_nid: 'Même nom, mais autre no NBHPA ou autre sexe', inFile: 'Dans le fichier', who: 'Qui est-ce ?', twice: 'Déjà choisi pour {n}',
      go: 'Importer {n} joueurs', left: 'Encore {n} à approuver', working: 'Import en cours…', doneH: 'Import terminé', done1: '{n} joueurs importés : {m} reconnus, {c} nouvelles personnes.', done2: '{n} nouvelles inscriptions dans la ligue.', done3: '{n} joueurs placés dans une équipe.',
      toDraft: 'Aller au repêchage →', toTeams: 'Voir les équipes →', again: 'Importer une autre liste', salNote: 'Une case vide (ou un salaire de 0) ne change rien. Vous pouvez importer la même liste de nouveau quand d’autres personnes s’inscrivent : personne n’est ajouté deux fois.',
      again1: '{n} déjà inscrits', new1: '{n} nouvelles inscriptions', gone: 'Inscrits dans la ligue, mais absents de ce fichier ({n})', goneNote: 'L’import ne retire personne. Pour retirer un joueur : page Équipes, « Modifier ».', carry: 'Sans salaire dans le fichier : prendre celui de la liste des cotes, sinon celui de la dernière saison', names: 'Écrire les noms comme dans le fichier ({n} différents)', was: 'nom actuel : {n}',
      done4: '{n} noms corrigés selon le fichier.', done5: '{n} salaires repris de la dernière saison.', form: 'Réponses d’un formulaire : la dernière réponse de chaque personne compte. Les courriels et téléphones ne sont pas lus.',
      curSeason: 'Vous importez dans la saison en cours ({s}).', goSeason: 'Importer plutôt dans {s} →',
      g_h: 'Comment préparer le fichier', g_lede: 'Une ligne par joueur, les titres sur la première ligne, un fichier (ou une feuille) par ligue. Le modèle a déjà les bons titres.', g_get: 'Télécharger le modèle Excel', g_fileName: 'modele-joueurs.xlsx', g_sheet1: 'Joueurs', g_sheet2: 'Aide', g_col: 'Colonne', g_need: 'Nécessaire ?', g_what: 'Quoi écrire', g_ex: 'Exemple',
      g_need0: 'Utile', g_what0: 'Le numéro NBHPA du joueur : la façon la plus sûre de le reconnaître. Vide si vous ne le savez pas.', g_need1: 'Oui', g_what1: 'Le prénom. Le nom complet dans la seule colonne NOM fonctionne aussi.', g_need2: 'Oui', g_what2: 'Le nom de famille.', g_need3: 'Fortement conseillé', g_what3: 'H ou F.', g_need4: 'Facultatif', g_what4: 'La date (année-mois-jour), ou seulement l’année. Jamais montrée aux capitaines ni au public.',
      g_need5: 'Fortement conseillé', g_what5: 'Joueur ou Gardien. Un nouveau joueur sans position n’est pas considéré comme gardien.', g_need6: 'Conseillé', g_what6: 'En millions. Vide ou 0 : inconnu, pris dans la liste des cotes, sinon dans la dernière saison.', g_need7: 'Capitaines seulement', g_what7: 'Le nom de l’équipe, comme dans les outils. Laissez vide pour un joueur à repêcher.', g_need8: 'Capitaines seulement', g_what8: 'x pour le capitaine. Il est placé dans son équipe : pas dans le bassin, mais son salaire compte.', g_ex7: 'Jaws', g_ex8: 'x',
      g_rules: 'À savoir', g_r1: 'L’ordre des colonnes, les accents et les majuscules ne comptent pas.', g_r2: 'Évitez les cellules fusionnées dans la ligne de titres, et l’ancien format .xls (enregistrez en .xlsx).', g_r3: 'Une case vide ne change rien. Une case remplie remplace ce que nous avons.', g_r4: 'Vous pouvez importer la même liste plusieurs fois : personne n’est ajouté deux fois, personne n’est retiré.', g_r5: 'Plusieurs listes sur une même feuille (femmes, hommes, gardiens, ou une par équipe) fonctionnent aussi, chacune avec sa ligne de titres.',
      g_form: 'Réponses d’un formulaire Google', g_formP: 'Ouvrez les réponses dans Google Sheets, puis téléchargez le fichier (.xlsx ou .csv), ou copiez les cellules avec la ligne des questions. Gardez les colonnes telles quelles.', g_f1: 'La colonne « Horodateur » doit rester : c’est elle qui dit que ce sont des réponses.', g_f2: 'Questions reconnues : prénom et nom, sexe, date de naissance, position, no NBHPA, ligue.', g_f3: 'Si une personne répond deux fois, sa dernière réponse compte.', g_f4: 'Les courriels, téléphones et commentaires ne sont pas lus.',
      use_rate: 'Liste des cotes (personne n’est inscrit)', doneR: 'Cotes et salaires mis à jour : {n}. Personne n’a été inscrit dans une ligue. Un joueur inscrit plus tard prendra son salaire et son no NBHPA dans cette liste.', done6: '{n} salaires pris dans la liste des cotes.', rateNote: 'La liste de toutes les personnes cotées par la ligue (fichier Évaluation) : noms, cotes, salaires, nos NBHPA. Elle ne met personne dans une ligue.',
      x_h: 'Reprendre les données dans Excel', x_p: 'Les mêmes colonnes que les fichiers de la ligue (Évaluation et Inscription). Vous pouvez les corriger, puis les importer ici de nouveau.', x_rate: 'Liste des cotes (Évaluation)', x_teams: 'Équipes de {l} (Inscription)', x_none: 'Rien à exporter pour l’instant.', x_err: 'L’export a échoué. Réessayez.', x_file: 'Evaluation', x_file2: 'Inscription',
      e_import_stale: 'Plusieurs personnes ont ce nom : {name}. Revenez à « Listes » et comparez de nouveau.', 
      e_old: 'Ancien format Excel (.xls) : enregistrez le fichier en .xlsx, puis réessayez.', e_read: 'Ce fichier ne peut pas être lu.', e_import_row: 'Une ligne n’est pas valide : {name}.', e_import_twice: 'Deux lignes pour la même personne : {a} et {b}.', e_import_rows: 'Trop de joueurs d’un coup (maximum 600).',
      e_season_archived: 'Cette saison est archivée : lecture seule.', e_any: 'L’import a échoué. Rien n’a été enregistré.', m: 'H', f: 'F', g: 'G', noSal: 'sans salaire'
    },
    en: {
      h: 'Import players', lede: 'From the league’s own files: Excel, or the answers of the sign-up form. The file is right: what it says replaces what we have. Nothing is saved before you approve it.', back: '← Back', into: 'Into {l} · {s}',
      s1: 'File', s2: 'Lists', s3: 'Approval', s4: 'Done', pick: 'Choose a file (.xlsx or .csv)', orPaste: 'or paste cells copied from Excel or Google Sheets (with the header row)', usePaste: 'Read the cells',
      private: 'The file stays on your computer: only the approved players are sent.', reading: 'Reading…', sheet: 'Sheet', none: 'No player list found here. It needs a header row: a name header (NOM, JOUEURS, HOMMES, FEMMES or GARDIENS) and at least one other header (# NBHPA, SALAIRE, COTE, POSITION…).',
      found: 'Lists found', untitled: '(no title)', nP: '{n} players', use_in: 'Signed up in the league', use_sub: 'Replacement players (list only)', use_skip: 'Do not import', asTeams: 'Put the players on their teams',
      asTeamsNote: 'Off: the players are signed up with no team (the draft pool).', team: 'Team', newTeam: 'Create “{n}”', compare: 'Compare with the known players →', other: '← Another file', backLists: '← Lists',
      men: 'men', women: 'women', goalies: 'goalies', toApprove: 'To approve', approveNote: 'These players look like someone known. Choose the right person, or “New person”.', acceptAll: 'Accept every first suggestion',
      choose: 'Choose…', isNew: 'New person', skip: 'Do not import', kNid: 'by NBHPA no.', kName: 'by exact name', kNew: 'new people', kAsk: 'to approve', matched: 'Players recognized ({n})', news: 'New people ({n})',
      h_close: 'Close name', h_many: 'Several people have this name', h_nid_name: 'NBHPA no. known under another name', h_name_nid: 'Same name, but another NBHPA no. or another sex', inFile: 'In the file', who: 'Who is it?', twice: 'Already chosen for {n}',
      go: 'Import {n} players', left: '{n} still to approve', working: 'Importing…', doneH: 'Import done', done1: '{n} players imported: {m} recognized, {c} new people.', done2: '{n} new sign-ups in the league.', done3: '{n} players put on a team.',
      toDraft: 'Go to the draft →', toTeams: 'See the teams →', again: 'Import another list', salNote: 'An empty cell (or a salary of 0) changes nothing. You can import the same list again when more people sign up: nobody is added twice.',
      again1: '{n} already signed up', new1: '{n} new sign-ups', gone: 'Signed up in the league, but not in this file ({n})', goneNote: 'The import takes nobody out. To remove a player: Teams page, “Edit”.', carry: 'No salary in the file: use the one of the ratings list, else of the last season', names: 'Write the names as in the file ({n} differ)', was: 'current name: {n}',
      done4: '{n} names corrected from the file.', done5: '{n} salaries taken from the last season.', form: 'Answers of a form: the last answer of each person counts. E-mails and phone numbers are not read.',
      curSeason: 'You are importing into the current season ({s}).', goSeason: 'Import into {s} instead →',
      g_h: 'How to prepare the file', g_lede: 'One row per player, the titles in the first row, one file (or one sheet) per league. The template already has the right titles (in French, like the league’s files).', g_get: 'Download the Excel template', g_fileName: 'modele-joueurs.xlsx', g_sheet1: 'Joueurs', g_sheet2: 'Help', g_col: 'Column', g_need: 'Needed?', g_what: 'What to write', g_ex: 'Example',
      g_need0: 'Useful', g_what0: 'The player’s NBHPA number: the surest way to recognize them. Empty if you do not know it.', g_need1: 'Yes', g_what1: 'The first name. The full name in the NOM column alone also works.', g_need2: 'Yes', g_what2: 'The last name.', g_need3: 'Strongly advised', g_what3: 'H (man) or F (woman).', g_need4: 'Optional', g_what4: 'The date (year-month-day), or only the year. Never shown to the captains or the public.',
      g_need5: 'Strongly advised', g_what5: 'Joueur (player) or Gardien (goalie). A new player with no position is not taken as a goalie.', g_need6: 'Advised', g_what6: 'In millions. Empty or 0: not known, taken from the ratings list, else from the last season.', g_need7: 'Captains only', g_what7: 'The team name, as in the tools. Leave it empty for a player to draft.', g_need8: 'Captains only', g_what8: 'x for the captain. They are put on their team: not in the pool, but their salary counts.', g_ex7: 'Jaws', g_ex8: 'x',
      g_rules: 'Good to know', g_r1: 'The order of the columns, the accents and the capitals do not matter.', g_r2: 'Avoid merged cells in the title row, and the old .xls format (save as .xlsx).', g_r3: 'An empty cell changes nothing. A filled cell replaces what we have.', g_r4: 'You can import the same list many times: nobody is added twice, nobody is removed.', g_r5: 'Several lists on one sheet (women, men, goalies, or one per team) also work, each with its own title row.',
      g_form: 'Answers of a Google Form', g_formP: 'Open the answers in Google Sheets, then download the file (.xlsx or .csv), or copy the cells with the row of questions. Keep the columns as they are.', g_f1: 'The “Timestamp” column must stay: it says that these are answers.', g_f2: 'Questions it knows: first and last name, sex, birth date, position, NBHPA no., league.', g_f3: 'When a person answers twice, the last answer counts.', g_f4: 'E-mails, phone numbers and comments are not read.',
      use_rate: 'Ratings list (nobody is signed up)', doneR: 'Ratings and salaries updated: {n}. Nobody was signed up in a league. A player who signs up later takes their salary and NBHPA no. from this list.', done6: '{n} salaries taken from the ratings list.', rateNote: 'The list of everybody rated by the league (Évaluation file): names, ratings, salaries, NBHPA nos. It puts nobody in a league.',
      x_h: 'Take the data back to Excel', x_p: 'The same columns as the league’s files (Évaluation and Inscription). You can correct them, then import them here again.', x_rate: 'Ratings list (Évaluation)', x_teams: 'Teams of {l} (Inscription)', x_none: 'Nothing to export yet.', x_err: 'The export failed. Try again.', x_file: 'Evaluation', x_file2: 'Inscription',
      e_import_stale: 'Several people have this name: {name}. Go back to “Lists” and compare again.', 
      e_old: 'Old Excel format (.xls): save the file as .xlsx, then try again.', e_read: 'This file cannot be read.', e_import_row: 'A row is not valid: {name}.', e_import_twice: 'Two rows for the same person: {a} and {b}.', e_import_rows: 'Too many players at once (600 at most).',
      e_season_archived: 'This season is archived: read only.', e_any: 'The import failed. Nothing was saved.', m: 'M', f: 'W', g: 'G', noSal: 'no salary'
    }
  };
  var S = null, C = null, el = null;
  var t = function (k, v) { var s = STR[C.lang][k] || STR.fr[k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; };
  var fresh = function (key) { return { key: key, step: 1, sheets: [], sheet: 0, lists: [], asTeams: false, rows: [], ix: null, base: null, err: '', busy: false, result: null, name: '', carry: true, fileNames: true }; };
  var tally = function (people) { var n = { m: 0, f: 0, g: 0 }; people.forEach(function (p) { n[p.pos === 'g' ? 'g' : p.sex === 'f' ? 'f' : 'm']++; }); return n; };
  var tallyTxt = function (people) { var n = tally(people); return n.m + ' ' + t('men') + ' · ' + n.f + ' ' + t('women') + ' · ' + n.g + ' ' + t('goalies'); };

  /* ---------- step 2: the lists of a sheet ---------- */
  function useSheet(i) {
    S.sheet = i;
    S.lists = F.lists(S.sheets[i].grid);
    S.asTeams = S.lists.some(function (L) { return L.team; });
    var sub = /rempla|libre|attente|expansion|reserve|agent| \d$/, key = F.fold(S.name + ' ' + S.sheets[i].name);   // " 2": a second version of a team, beside the first
    S.lists.forEach(function (L, n) {
      L.use = sub.test(F.fold(L.title)) || (S.asTeams && !L.title && !L.rest) ? 'skip' : 'in';   // a second list (old free agents, expansion): the admin says so
      L.to = L.rest ? '' : teamFor(L.title);
      if (L.part && L.to === 'new' && S.base.teams.length) L.to = '';   // a team name we do not know, for a few players only: the admin says which team
      L.n = n;
    });
    // the league's evaluation list: everybody it ever rated, not a sign-up list
    var big = S.lists.length === 1 && !S.asTeams && !S.lists[0].form && S.lists[0].people, rated = big ? big.filter(function (p) { return p.cote || p.cote_g; }).length : 0;
    if (rated && (/evaluation|liste de joueur/.test(key) || (big.length > 600 && rated > big.length / 2))) S.lists[0].use = 'rate';
    // the answers of one form for several leagues: only this league's lists are chosen, two leagues ticked included
    // ("Draft, Rétro"); the exact name first: "Draft" is not "Draft Rétro"
    var lg = aliases(), has = function (l) { return lg.some(function (a) { return l.indexOf(a) >= 0; }); }, names = function (s) { return s.split(/[,;·+\/&]| et | and /i).map(function (x) { return F.fold(x).replace(/^ldhml /, ''); }); };
    var forms = S.lists.filter(function (L) { return L.form; }), mine = forms.filter(function (L) { return has(names(L.title)); });
    if (!mine.length) mine = forms.filter(function (L) { return F.fold(L.title).indexOf(lg[0]) >= 0; });
    if (mine.length) forms.forEach(function (L) { if (mine.indexOf(L) < 0) L.use = 'skip'; });
  }
  /* The names of this league in a file: its short name now and before, with or without "Draft" ("Draft Compé" was "Draft"). */
  function aliases() {
    var a = [C.league.short].concat(C.league.aka || []).map(F.fold);
    return a.concat(a.map(function (x) { return x.replace(/^draft (?=.)/, ''); })).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
  }
  function teamFor(title) {
    if (!title) return '';
    var o = F.order([[title]], S.base.teams);
    return o.picks[0] && o.picks[0].team ? String(o.picks[0].team) : 'new';
  }
  /* The sheet to open first: the one named like the league, or whose title names it ("LIGUE DRAFT RÉTRO - SAISON #6": the tab names change from
   * season to season), a "liste" before the rest. */
  function bestSheet() {
    var lg = aliases(), tabs = lg.map(function (x) { return x.replace(/^(\d)[vx]\d (\w)$/, '$1$2'); }), best = 0, top = -1;   // "3v3 B": the league's tab is "3B"
    S.sheets.forEach(function (s, i) {
      var ls = F.lists(s.grid), n = ls.reduce(function (a, L) { return a + L.people.length; }, 0), k = F.fold(s.name), own = ls.some(function (L) { var h = F.fold(L.title).replace(/^ligue( draft(?= \w+ saison))? /, ''); return lg.some(function (a) { return h.indexOf(a + ' saison ') === 0; }); });
      s.n = n;
      var score = !n ? -1 : (n > 3 ? 1 : 0) + (lg.some(function (a) { return k.indexOf(a) >= 0; }) || tabs.indexOf(k) >= 0 || own ? 4 : 0) + (/list/.test(k) ? 2 : 0);
      if (score > top) { top = score; best = i; }
    });
    return best;
  }
  function gotSheets(sheets, name) {
    S.name = name; S.sheets = sheets.filter(function (s) { return !s.hidden; });
    if (!S.sheets.length) S.sheets = sheets;
    return loadBase().then(function () { useSheet(bestSheet()); S.step = 2; S.busy = false; draw(); });
  }
  /* Everybody we know: the tools' people, plus the people of the stats site who are not in the tools yet. */
  function loadBase() {
    return Promise.all([C.api('/import/base?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)), fetch('/data/people.json').then(function (r) { return r.ok ? r.json() : { people: [] }; }).catch(function () { return { people: [] }; })]).then(function (r) {
      if (!r[0].ok) throw new Error('base');
      S.base = r[0].data;
      S.ix = F.index(F.known(S.base.people, r[1].people));
    });
  }

  /* ---------- step 3: who is who ---------- */
  function compare() {
    var people = [];
    ['in', 'sub', 'rate'].forEach(function (use) {
      S.lists.filter(function (L) { return L.use === use; }).forEach(function (L) {
        L.people.forEach(function (p) { people.push(Object.assign({}, p, { list: use, team_id: S.asTeams && L.to ? (L.to === 'new' ? 'new:' + L.n : Number(L.to)) : null })); });
      });
    });
    S.rows = F.merge(people).map(function (p) {
      var m = F.match(p, S.ix);
      return { p: p, how: m.how, options: m.options, pick: m.to ? '0' : m.how === 'new' ? 'new' : '', ask: ['nid', 'name', 'new'].indexOf(m.how) < 0 };
    });
    S.step = 3; S.err = '';
  }
  /* The file writes a known person's name another way (more than capitals or accents). */
  var renames = function (r) { var c = target(r); return !!c && F.fold(c.name) !== F.fold(r.p.name); };
  var rating = function () { return S.rows.some(function (r) { return r.p.list === 'rate'; }); };   // the evaluation list goes alone
  var target = function (r) { return r.pick !== '' && r.pick !== 'new' && r.pick !== 'skip' ? r.options[Number(r.pick)] : null; };
  /* Two rows on one person: the second one shows it (the server refuses it too). */
  function clashes() {
    var by = [], out = {};
    S.rows.forEach(function (r, i) {
      var c = target(r); if (!c) return;
      var had = by.filter(function (x) { return x.c === c; })[0];
      if (had) out[i] = had.name; else by.push({ c: c, name: r.p.name });
    });
    return out;
  }
  function send() {
    var made = {}, want = S.lists.filter(function (L) { return S.asTeams && L.use === 'in' && L.to === 'new'; });
    S.busy = true; S.err = ''; draw();
    // the new teams first, one by one, then every player in one go
    var codes = {}; S.base.teams.forEach(function (x) { codes[x.abb] = 1; });
    var abbOf = function (name) { var b = F.fold(name).replace(/^(draft|team|equipe) /, '').replace(/ /g, '').toUpperCase() || 'EQ', a = b.slice(0, 3), n = 2; while (codes[a]) a = b.slice(0, 2) + n++; codes[a] = 1; return a; };
    var teams = want.reduce(function (q, L) {
      return q.then(function () { return C.api('/teams', 'POST', { season_id: C.season.id, league: C.league.slug, name: F.nice(L.title), abb: abbOf(L.title) }); }).then(function (r) {
        if (!r.ok) throw r;
        made['new:' + L.n] = r.data.id; L.to = String(r.data.id); S.base.teams.push({ id: r.data.id, name: F.nice(L.title), abb: '' });
      });
    }, Promise.resolve());
    teams.then(function () {
      S.rows.forEach(function (r) { if (made[r.p.team_id]) r.p.team_id = made[r.p.team_id]; });
      return C.api(rating() ? '/import/ratings' : '/import/players', 'POST', { season_id: C.season.id, league: C.league.slug, source: S.name, carry: S.carry, rows: S.rows.filter(function (r) { return r.pick !== 'skip'; }).map(function (r) {
        var p = r.p, c = target(r);
        return { id: c ? c.id : null, site_id: c ? c.site_id : null, name: c && !(S.fileNames && renames(r)) ? c.name : p.name, sex: p.sex || (c && !c.id && c.sex) || null, pos: p.sure ? p.pos : null, salary: p.salary, salary_g: p.salary_g, birth_year: p.birth_year, birth_month: p.birth_month,
          // a new person never takes the NBHPA no. of somebody known; a known one keeps theirs
          nid: c ? c.nid || p.nid : p.nid && S.ix.nid[p.nid] ? null : p.nid, cote: p.cote, cote_g: p.cote_g, namesake: !c && r.options.some(function (o) { return F.fold(o.name) === F.fold(p.name); }), list: p.list, team_id: p.team_id, hold: p.cap && p.team_id ? 'captain' : null };
      }) });
    }).then(function (r) {
      if (!r.ok) throw r;
      S.busy = false; S.result = r.data; S.step = 4; draw();
    }).catch(function (r) {
      S.busy = false; var e = r && r.data && r.data.error;
      S.err = STR.fr['e_' + e] ? t('e_' + e, r.data) : t('e_any'); draw();
    });
  }

  /* ---------- the page ---------- */
  var steps = function () { return '<ol class="im-steps">' + [1, 2, 3, 4].map(function (n) { return '<li' + (n === S.step ? ' aria-current="step"' : '') + (n < S.step ? ' class="im-past"' : '') + '><b>' + n + '</b> ' + esc(t('s' + n)) + '</li>'; }).join('') + '</ol>'; };
  function draw() {
    if (!el) return;
    var head = '<p class="ta-back"><a class="lnk" href="' + esc(C.backHref) + '">' + esc(t('back')) + '</a></p><h1 class="ph">' + esc(t('h')) + '</h1><p class="lede">' + esc(t('into', { l: C.league.name, s: C.season.name })) + '. ' + esc(t('lede')) + '</p>' + steps() +
      curNote() + (S.err ? '<p class="ta-msg ta-err" role="alert">' + esc(S.err) + '</p>' : '');
    var y = window.scrollY;
    el.innerHTML = head + (S.busy ? '<p class="empty">' + esc(t(S.step === 1 ? 'reading' : 'working')) + '</p>' : [null, fileStep, listStep, reviewStep, doneStep][S.step]());
    if (S.keep) { S.keep = false; window.scrollTo(0, y); }
  }
  /* The current season, when a next one is being prepared: probably not where the list goes. */
  function curNote() {
    var up = S.step === 1 && C.season.status === 'active' && (C.seasons || []).filter(function (x) { return x.status === 'upcoming'; }).pop();
    return up ? '<p class="ta-msg">' + esc(t('curSeason', { s: C.season.name })) + ' <button type="button" class="lnk ta-linkbtn" data-im="season" data-id="' + up.id + '">' + esc(t('goSeason', { s: up.name })) + '</button></p>' : '';
  }
  function fileStep() {
    return '<section class="ta-panel im-file"><label class="ta-btn im-pick">' + esc(t('pick')) + '<input type="file" accept=".xlsx,.xlsm,.csv,.txt" data-im-file></label><p class="note">' + esc(t('private')) + '</p>' +
      '<label class="im-paste">' + esc(t('orPaste')) + '<textarea class="ctl" rows="6" data-im-paste></textarea></label><p><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-im="paste">' + esc(t('usePaste')) + '</button></p></section>' + guide();
  }
  /* What the file must look like: the same table on the page and in the second sheet of the template. The column names are
   * French (the league's files); the reader knows them (shared/playerfile.js, COLS), and test-draft.mjs reads the template back. */
  var COLUMNS = ['NO NBHPA', 'PRENOM', 'NOM', 'SEXE', 'NAISSANCE', 'POSITION', 'SALAIRE', 'EQUIPE', 'CAPITAINE'], EXAMPLE = ['12345', 'Marc', 'Exemple', 'H', '1990-05-14', 'Joueur / Gardien', '7,5', '', ''];
  var guideRows = function () { return COLUMNS.map(function (c, i) { return [c, t('g_need' + i), t('g_what' + i), EXAMPLE[i] || t('g_ex' + i)]; }); };
  function guide() {
    var li = function (keys) { return '<ul class="im-ul">' + keys.map(function (k) { return '<li>' + esc(t(k)) + '</li>'; }).join('') + '</ul>'; };
    return '<section class="ta-panel im-guide"><h2 class="ta-ph">' + esc(t('g_h')) + '</h2><p>' + esc(t('g_lede')) + '</p><p class="ta-btns"><button type="button" class="ta-btn ta-btn-sm" data-im="template">' + esc(t('g_get')) + '</button></p>' +
      '<ul class="im-cols"><li class="im-colh"><b>' + esc(t('g_col')) + '</b><b>' + esc(t('g_need')) + '</b><b>' + esc(t('g_what')) + '</b><b>' + esc(t('g_ex')) + '</b></li>' + guideRows().map(function (r) { return '<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span><span>' + esc(r[2]) + '</span><code>' + esc(r[3]) + '</code></li>'; }).join('') + '</ul>' +
      '<h3 class="ta-h3">' + esc(t('g_rules')) + '</h3>' + li(['g_r1', 'g_r2', 'g_r3', 'g_r4', 'g_r5']) + '<h3 class="ta-h3">' + esc(t('g_form')) + '</h3><p>' + esc(t('g_formP')) + '</p>' + li(['g_f1', 'g_f2', 'g_f3', 'g_f4']) + '</section>' +
      '<section class="ta-panel im-guide"><h2 class="ta-ph">' + esc(t('x_h')) + '</h2><p>' + esc(t('x_p')) + '</p><p class="ta-btns"><button type="button" class="ta-btn ta-btn-sm" data-im="x-rate">' + esc(t('x_rate')) + '</button><button type="button" class="ta-btn ta-btn-sm" data-im="x-teams">' + esc(t('x_teams', { l: C.league.short })) + '</button></p></section>';
  }
  function template() {
    var bytes = F.xlsx([{ name: t('g_sheet1'), rows: [COLUMNS], widths: [12, 18, 22, 8, 14, 20, 10, 24, 12], choices: { 3: ['H', 'F'], 5: ['Joueur', 'Gardien'], 8: ['x'] } },
      { name: t('g_sheet2'), rows: [[t('g_col'), t('g_need'), t('g_what'), t('g_ex')]].concat(guideRows(), [[]], ['g_r1', 'g_r2', 'g_r3', 'g_r4', 'g_r5'].map(function (k) { return ['', '', t(k)]; })), widths: [16, 20, 80, 16] }]);
    save(bytes, t('g_fileName'));
  }
  function save(bytes, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  /* The data back in the league's own layouts (owner, 2026-12-25): their Excel files must keep working if the tools do not. */
  var TABS = { '3v3-a': '3A', '3v3-b': '3B', '4v4-b': '4B', draft: 'D3', retro: 'DR4', vintage: 'Vintage' };   // the tabs of the Inscription file
  function exportFile(teams) {
    var day = new Date().toISOString().slice(0, 10), q = '?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug);
    C.api(teams ? '/export/teams' + q : '/export/ratings').then(function (r) {
      if (!r.ok) { S.err = t('x_err'); draw(); return; }
      if (!r.data.rows.length) { S.err = t('x_none'); draw(); return; }
      var four = /^4|^retro/.test(C.league.slug), sheet = teams ? F.teamSheet(TABS[C.league.slug] || C.league.short, C.league.short.toUpperCase(), r.data.teams, r.data.rows, 4, four ? 4 : 2) : F.evaluation(r.data.rows);
      save(F.xlsx([sheet]), (teams ? t('x_file2') + '-' + C.league.slug : t('x_file')) + '-LDHML-' + day + '.xlsx');
    });
  }
  function listStep() {
    var opt = function (v, cur, label) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    var sheets = S.sheets.length > 1 ? '<label class="ta-inline">' + esc(t('sheet')) + ' <select class="ctl" data-im-sheet>' + S.sheets.map(function (s, i) { return opt(i, S.sheet, s.name + ' (' + (s.n || 0) + ')'); }).join('') + '</select></label>' : '';
    var teamy = S.lists.some(function (L) { return L.team; }), n = S.lists.reduce(function (a, L) { return a + (L.use === 'skip' ? 0 : L.people.length); }, 0);
    var rows = S.lists.map(function (L, i) {
      return '<li class="im-list' + (L.use === 'skip' ? ' im-off' : '') + '"><div><b>' + esc(L.title || t('untitled')) + '</b><span class="note">' + esc(t('nP', { n: L.people.length })) + ' · ' + esc(tallyTxt(L.people)) + '</span></div><div class="im-use"><select class="ctl" data-im-use="' + i + '" aria-label="' + esc(L.title || t('untitled')) + '">' +
        ['in', 'sub', 'rate', 'skip'].map(function (u) { return opt(u, L.use, t('use_' + u)); }).join('') + '</select>' +
        (teamy && !L.rest && S.asTeams && L.use === 'in' ? '<select class="ctl" data-im-team="' + i + '" aria-label="' + esc(t('team')) + '">' + opt('', L.to, '—') + S.base.teams.map(function (x) { return opt(x.id, L.to, x.name); }).join('') + (L.title ? opt('new', L.to, t('newTeam', { n: F.nice(L.title) })) : '') + '</select>' : '') + '</div></li>';
    }).join('');
    return '<div class="im-bar">' + sheets + '<button type="button" class="lnk ta-linkbtn" data-im="restart">' + esc(t('other')) + '</button></div>' + (S.lists.length ? '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('found')) + '</h2>' +
      (teamy ? '<label class="ta-switch im-switch"><input type="checkbox" data-im-teams' + (S.asTeams ? ' checked' : '') + '> ' + esc(t('asTeams')) + '</label><p class="note">' + esc(t('asTeamsNote')) + '</p>' : '') + (S.lists.some(function (L) { return L.form; }) ? '<p class="note">' + esc(t('form')) + '</p>' : '') + '<ul class="im-lists">' + rows + '</ul>' + (S.lists.some(function (L) { return L.use === 'rate'; }) ? '<p class="note">' + esc(t('rateNote')) + '</p>' : '') +
      '<p><button type="button" class="ta-btn" data-im="compare"' + (n ? '' : ' disabled') + '>' + esc(t('compare')) + '</button></p></section>' : '<p class="empty">' + esc(t('none')) + '</p>');
  }
  var facts = function (p) { return [p.nid ? 'NBHPA ' + p.nid : '', p.pos === 'g' ? t('g') : p.sex ? t(p.sex) : '', p.salary != null ? p.salary + 'M' : p.salary_g != null ? p.salary_g + 'M' : p.raw ? t('noSal') : ''].filter(Boolean).join(' · '); };
  function reviewStep() {
    var clash = clashes(), left = S.rows.filter(function (r, i) { return r.pick === '' || clash[i]; }).length, n = S.rows.filter(function (r) { return r.pick !== 'skip'; }).length;
    var count = function (f) { return S.rows.filter(f).length; };
    var line = function (r, i) {
      var o = function (v, label) { return '<option value="' + v + '"' + (r.pick === v ? ' selected' : '') + '>' + esc(label) + '</option>'; };
      return '<li class="im-row' + (r.pick === '' || clash[i] ? ' im-ask' : '') + '"><div class="im-who"><b>' + esc(r.p.name) + '</b><span class="note">' + esc(facts(r.p)) + '</span>' + (r.ask ? '<span class="im-why">' + esc(t('h_' + r.how)) + '</span>' : renames(r) ? '<span class="im-why">' + esc(t('was', { n: target(r).name })) + '</span>' : '') + '</div>' +
        '<div class="im-is"><select class="ctl" data-im-pick="' + i + '" aria-label="' + esc(t('who') + ' ' + r.p.name) + '">' + (r.ask ? o('', t('choose')) : '') + r.options.map(function (c, k) { return o(String(k), '= ' + c.name + (facts(c) ? ' · ' + facts(c) : '')); }).join('') + o('new', '+ ' + t('isNew')) + o('skip', '× ' + t('skip')) + '</select>' +
        (clash[i] ? '<span class="im-why">' + esc(t('twice', { n: clash[i] })) + '</span>' : '') + '</div></li>';
    };
    var part = function (f) { return S.rows.map(function (r, i) { return f(r) ? line(r, i) : ''; }).join(''); };
    var chip = function (k, v, hot) { return '<span class="im-k' + (hot && v ? ' im-hot' : '') + '"><b>' + v + '</b> ' + esc(t(k)) + '</span>'; };
    var asks = count(function (r) { return r.ask; }), known = count(function (r) { return r.how === 'nid' || r.how === 'name'; }), news = count(function (r) { return r.how === 'new'; });
    // the league now, against the file: who is new, who is in the league but not in the file (shown, never taken out)
    var signed = {}, inFile = {}, names = {}; S.base.signed.forEach(function (id) { signed[id] = 1; }); S.base.people.forEach(function (p) { names[p.id] = p.name; });
    S.rows.forEach(function (r) { var c = target(r); if (c && c.id) inFile[c.id] = 1; });
    var ins = S.rows.filter(function (r) { return r.pick !== 'skip' && r.p.list === 'in'; }), again = ins.filter(function (r) { var c = target(r); return c && signed[c.id]; }).length, gone = S.base.signed.filter(function (id) { return !inFile[id]; }), ren = S.rows.filter(renames).length;
    var state = ins.length ? '<p class="im-state"><b>' + esc(t('new1', { n: ins.length - again })) + '</b>' + (again ? ' · ' + esc(t('again1', { n: again })) : '') + '</p>' : '';
    var opts = (rating() ? '' : '<label class="ta-switch im-switch"><input type="checkbox" data-im-opt="carry"' + (S.carry ? ' checked' : '') + '> ' + esc(t('carry')) + '</label>') + (ren ? '<label class="ta-switch im-switch"><input type="checkbox" data-im-opt="fileNames"' + (S.fileNames ? ' checked' : '') + '> ' + esc(t('names', { n: ren })) + '</label>' : '');
    var goneP = gone.length && ins.length ? '<details class="ta-panel im-fold"' + (S.openGone ? ' open' : '') + ' data-im-fold="openGone"><summary>' + esc(t('gone', { n: gone.length })) + '</summary><p class="note">' + esc(t('goneNote')) + '</p><p>' + gone.map(function (id) { return esc(names[id] || '?'); }).join(', ') + '</p></details>' : '';
    return '<div class="im-bar"><span class="im-ks">' + chip('kNid', count(function (r) { return r.how === 'nid'; })) + chip('kName', count(function (r) { return r.how === 'name'; })) + chip('kNew', news) + chip('kAsk', count(function (r) { return r.ask && r.pick === ''; }), true) + '</span>' +
      '<button type="button" class="lnk ta-linkbtn" data-im="lists">' + esc(t('backLists')) + '</button></div>' + state +
      (asks ? '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('toApprove')) + ' <span class="ta-hcnt">' + asks + '</span></h2><p class="note">' + esc(t('approveNote')) + '</p><p><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-im="accept">' + esc(t('acceptAll')) + '</button></p><ul class="im-rows">' + part(function (r) { return r.ask; }) + '</ul></section>' : '') +
      (news ? '<details class="ta-panel im-fold"' + (S.openNew ? ' open' : '') + ' data-im-fold="openNew"><summary>' + esc(t('news', { n: news })) + '</summary><ul class="im-rows">' + part(function (r) { return r.how === 'new'; }) + '</ul></details>' : '') +
      (known ? '<details class="ta-panel im-fold"' + (S.openKnown ? ' open' : '') + ' data-im-fold="openKnown"><summary>' + esc(t('matched', { n: known })) + '</summary><ul class="im-rows">' + part(function (r) { return r.how === 'nid' || r.how === 'name'; }) + '</ul></details>' : '') +
      goneP + '<div class="im-go">' + opts + '<button type="button" class="ta-btn" data-im="send"' + (left || !n ? ' disabled' : '') + '>' + esc(t('go', { n: n })) + '</button>' + (left ? '<span class="im-why">' + esc(t('left', { n: left })) + '</span>' : '') + '<p class="note">' + esc(t('salNote')) + '</p></div>';
  }
  function doneStep() {
    var r = S.result;
    return '<section class="ta-panel"><h2 class="ta-ph">✓ ' + esc(t('doneH')) + '</h2><p>' + esc(t('done1', { n: r.rows, m: r.matched, c: r.created })) + '</p><p>' + esc(r.ratings != null ? t('doneR', { n: r.ratings }) : t('done2', { n: r.signed })) + '</p>' + (r.on_team ? '<p>' + esc(t('done3', { n: r.on_team })) + '</p>' : '') + (r.renamed ? '<p>' + esc(t('done4', { n: r.renamed })) + '</p>' : '') + (r.rated ? '<p>' + esc(t('done6', { n: r.rated })) + '</p>' : '') + (r.carried ? '<p>' + esc(t('done5', { n: r.carried })) + '</p>' : '') +
      '<p class="ta-btns">' + (C.draftHref ? '<a class="ta-btn" href="' + esc(C.draftHref) + '">' + esc(t('toDraft')) + '</a>' : '') + '<a class="ta-btn ta-ghost" href="' + esc(C.teamsHref) + '">' + esc(t('toTeams')) + '</a><button type="button" class="ta-btn ta-ghost" data-im="restart">' + esc(t('again')) + '</button></p></section>';
  }

  function onClick(e) {
    var b = e.target.closest('[data-im]'); if (!b || S.busy) return;
    var a = b.getAttribute('data-im');
    if (a === 'paste') { S.busy = true; var txt = el.querySelector('[data-im-paste]').value; gotSheets([{ name: 'CSV', grid: F.paste(txt) }], '').catch(failRead); return; }
    if (a === 'season') { C.onSeason(Number(b.getAttribute('data-id'))); return; }
    if (a === 'template') { template(); return; }
    if (a === 'x-rate' || a === 'x-teams') { exportFile(a === 'x-teams'); return; }
    if (a === 'restart') { S = fresh(S.key); draw(); return; }
    if (a === 'lists') { S.step = 2; draw(); return; }
    if (a === 'compare') { compare(); draw(); window.scrollTo(0, 0); return; }
    if (a === 'accept') { S.rows.forEach(function (r) { if (r.ask && r.pick === '') r.pick = '0'; }); S.keep = true; draw(); return; }
    if (a === 'send') send();
  }
  function failRead(e) { S.busy = false; S.err = t(e && e.message === 'old_xls' ? 'e_old' : 'e_read'); draw(); }
  function onChange(e) {
    var x = e.target, at = function (k) { return Number(x.getAttribute(k)); };
    if (x.hasAttribute('data-im-file')) {
      var f = x.files && x.files[0]; if (!f) return;
      S.busy = true; S.err = ''; draw();
      f.arrayBuffer().then(function (b) { return F.read(b, f.name); }).then(function (sh) { return gotSheets(sh, f.name); }).catch(failRead);
      return;
    }
    S.keep = true;
    if (x.hasAttribute('data-im-sheet')) useSheet(Number(x.value));
    else if (x.hasAttribute('data-im-use')) {
      var use = S.lists[at('data-im-use')]; use.use = x.value;
      if (x.value !== 'skip') S.lists.forEach(function (L) { if (L.use !== 'skip' && (L.use === 'rate') !== (use.use === 'rate')) L.use = 'skip'; });
    }
    else if (x.hasAttribute('data-im-team')) S.lists[at('data-im-team')].to = x.value;
    else if (x.hasAttribute('data-im-teams')) S.asTeams = x.checked;
    else if (x.hasAttribute('data-im-pick')) S.rows[at('data-im-pick')].pick = x.value;
    else if (x.hasAttribute('data-im-opt')) S[x.getAttribute('data-im-opt')] = x.checked;
    else { S.keep = false; return; }
    draw();
  }
  /* ctx: { lang, api, season, league, backHref, draftHref, teamsHref } */
  function mount(node, ctx) {
    C = ctx; el = node;
    var key = ctx.season.id + ':' + ctx.league.slug;
    if (!S || S.key !== key || S.step === 4) S = fresh(key);
    el.addEventListener('click', onClick); el.addEventListener('change', onChange);
    el.addEventListener('toggle', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-im-fold'); if (k) S[k] = e.target.open; }, true);
    draw();
  }
  window.LDImport = { mount: mount };
})();
