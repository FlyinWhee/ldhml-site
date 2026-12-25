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
      again1: '{n} déjà inscrits', new1: '{n} nouvelles inscriptions', gone: 'Inscrits dans la ligue, mais absents de ce fichier ({n})', goneNote: 'L’import ne retire personne. Pour retirer un joueur : page Équipes, « Modifier ».', carry: 'Sans salaire dans le fichier : reprendre celui de la dernière saison', names: 'Écrire les noms comme dans le fichier ({n} différents)', was: 'nom actuel : {n}',
      done4: '{n} noms corrigés selon le fichier.', done5: '{n} salaires repris de la dernière saison.', form: 'Réponses d’un formulaire : la dernière réponse de chaque personne compte. Les courriels et téléphones ne sont pas lus.',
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
      again1: '{n} already signed up', new1: '{n} new sign-ups', gone: 'Signed up in the league, but not in this file ({n})', goneNote: 'The import takes nobody out. To remove a player: Teams page, “Edit”.', carry: 'No salary in the file: use the one of the last season', names: 'Write the names as in the file ({n} differ)', was: 'current name: {n}',
      done4: '{n} names corrected from the file.', done5: '{n} salaries taken from the last season.', form: 'Answers of a form: the last answer of each person counts. E-mails and phone numbers are not read.',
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
    var sub = /rempla|libre|attente|expansion|reserve|agent/;
    S.lists.forEach(function (L, n) {
      L.use = sub.test(F.fold(L.title)) || (S.asTeams && !L.title) ? 'skip' : 'in';   // a second list (old free agents, expansion): the admin says so
      L.to = teamFor(L.title);
      L.n = n;
    });
    // the answers of one form for several leagues: only this league's lists are chosen, two leagues ticked included
    // ("Draft, Rétro"); the exact name first: "Draft" is not "Draft Rétro"
    var lg = F.fold(C.league.short), names = function (s) { return s.split(/[,;·+\/&]| et | and /i).map(function (x) { return F.fold(x).replace(/^ldhml /, ''); }); };
    var forms = S.lists.filter(function (L) { return L.form; }), mine = forms.filter(function (L) { return names(L.title).indexOf(lg) >= 0; });
    if (!mine.length) mine = forms.filter(function (L) { return F.fold(L.title).indexOf(lg) >= 0; });
    if (mine.length) forms.forEach(function (L) { if (mine.indexOf(L) < 0) L.use = 'skip'; });
  }
  function teamFor(title) {
    if (!title) return '';
    var o = F.order([[title]], S.base.teams);
    return o.picks[0] && o.picks[0].team ? String(o.picks[0].team) : 'new';
  }
  /* The sheet to open first: the one named like the league, a "liste" before the rest. */
  function bestSheet() {
    var lg = F.fold(C.league.short), best = 0, top = -1;
    S.sheets.forEach(function (s, i) {
      var n = F.lists(s.grid).reduce(function (a, L) { return a + L.people.length; }, 0), k = F.fold(s.name);
      s.n = n;
      var score = !n ? -1 : (n > 3 ? 1 : 0) + (k.indexOf(lg) >= 0 ? 4 : 0) + (/list/.test(k) ? 2 : 0);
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
      var site = {}, nid = {};
      S.base.people.forEach(function (p) { if (p.site_id) site[p.site_id] = 1; if (p.nid) nid[p.nid] = 1; });
      var rest = r[1].people.filter(function (p) { return !site[p.id] && !nid[p.nid]; }).map(function (p) { return { id: null, site_id: p.id, nid: p.nid, name: p.name, sex: p.sex }; });
      S.ix = F.index(S.base.people.concat(rest));
    });
  }

  /* ---------- step 3: who is who ---------- */
  function compare() {
    var people = [];
    ['in', 'sub'].forEach(function (use) {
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
      return C.api('/import/players', 'POST', { season_id: C.season.id, league: C.league.slug, source: S.name, carry: S.carry, rows: S.rows.filter(function (r) { return r.pick !== 'skip'; }).map(function (r) {
        var p = r.p, c = target(r);
        return { id: c ? c.id : null, site_id: c ? c.site_id : null, name: c && !(S.fileNames && renames(r)) ? c.name : p.name, sex: p.sex || (c && !c.id && c.sex) || null, pos: p.sure ? p.pos : null, role: p.role, salary: p.salary, salary_g: p.salary_g, birth_year: p.birth_year, birth_month: p.birth_month,
          // a new person never takes the NBHPA no. of somebody known; a known one keeps theirs
          nid: c ? c.nid || p.nid : p.nid && S.ix.nid[p.nid] ? null : p.nid, list: p.list, team_id: p.team_id };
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
      (S.err ? '<p class="ta-msg ta-err" role="alert">' + esc(S.err) + '</p>' : '');
    var y = window.scrollY;
    el.innerHTML = head + (S.busy ? '<p class="empty">' + esc(t(S.step === 1 ? 'reading' : 'working')) + '</p>' : [null, fileStep, listStep, reviewStep, doneStep][S.step]());
    if (S.keep) { S.keep = false; window.scrollTo(0, y); }
  }
  function fileStep() {
    return '<section class="ta-panel im-file"><label class="ta-btn im-pick">' + esc(t('pick')) + '<input type="file" accept=".xlsx,.xlsm,.csv,.txt" data-im-file></label><p class="note">' + esc(t('private')) + '</p>' +
      '<label class="im-paste">' + esc(t('orPaste')) + '<textarea class="ctl" rows="6" data-im-paste></textarea></label><p><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-im="paste">' + esc(t('usePaste')) + '</button></p></section>';
  }
  function listStep() {
    var opt = function (v, cur, label) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    var sheets = S.sheets.length > 1 ? '<label class="ta-inline">' + esc(t('sheet')) + ' <select class="ctl" data-im-sheet>' + S.sheets.map(function (s, i) { return opt(i, S.sheet, s.name + ' (' + (s.n || 0) + ')'); }).join('') + '</select></label>' : '';
    var teamy = S.lists.some(function (L) { return L.team; }), n = S.lists.reduce(function (a, L) { return a + (L.use === 'skip' ? 0 : L.people.length); }, 0);
    var rows = S.lists.map(function (L, i) {
      return '<li class="im-list' + (L.use === 'skip' ? ' im-off' : '') + '"><div><b>' + esc(L.title || t('untitled')) + '</b><span class="note">' + esc(t('nP', { n: L.people.length })) + ' · ' + esc(tallyTxt(L.people)) + '</span></div><div class="im-use"><select class="ctl" data-im-use="' + i + '" aria-label="' + esc(L.title || t('untitled')) + '">' +
        ['in', 'sub', 'skip'].map(function (u) { return opt(u, L.use, t('use_' + u)); }).join('') + '</select>' +
        (teamy && S.asTeams && L.use === 'in' ? '<select class="ctl" data-im-team="' + i + '" aria-label="' + esc(t('team')) + '">' + opt('', L.to, '—') + S.base.teams.map(function (x) { return opt(x.id, L.to, x.name); }).join('') + (L.title ? opt('new', L.to, t('newTeam', { n: F.nice(L.title) })) : '') + '</select>' : '') + '</div></li>';
    }).join('');
    return '<div class="im-bar">' + sheets + '<button type="button" class="lnk ta-linkbtn" data-im="restart">' + esc(t('other')) + '</button></div>' + (S.lists.length ? '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('found')) + '</h2>' +
      (teamy ? '<label class="ta-switch im-switch"><input type="checkbox" data-im-teams' + (S.asTeams ? ' checked' : '') + '> ' + esc(t('asTeams')) + '</label><p class="note">' + esc(t('asTeamsNote')) + '</p>' : '') + (S.lists.some(function (L) { return L.form; }) ? '<p class="note">' + esc(t('form')) + '</p>' : '') + '<ul class="im-lists">' + rows + '</ul>' +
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
    var opts = '<label class="ta-switch im-switch"><input type="checkbox" data-im-opt="carry"' + (S.carry ? ' checked' : '') + '> ' + esc(t('carry')) + '</label>' + (ren ? '<label class="ta-switch im-switch"><input type="checkbox" data-im-opt="fileNames"' + (S.fileNames ? ' checked' : '') + '> ' + esc(t('names', { n: ren })) + '</label>' : '');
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
    return '<section class="ta-panel"><h2 class="ta-ph">✓ ' + esc(t('doneH')) + '</h2><p>' + esc(t('done1', { n: r.rows, m: r.matched, c: r.created })) + '</p><p>' + esc(t('done2', { n: r.signed })) + '</p>' + (r.on_team ? '<p>' + esc(t('done3', { n: r.on_team })) + '</p>' : '') + (r.renamed ? '<p>' + esc(t('done4', { n: r.renamed })) + '</p>' : '') + (r.carried ? '<p>' + esc(t('done5', { n: r.carried })) + '</p>' : '') +
      '<p class="ta-btns">' + (C.draftHref ? '<a class="ta-btn" href="' + esc(C.draftHref) + '">' + esc(t('toDraft')) + '</a>' : '') + '<a class="ta-btn ta-ghost" href="' + esc(C.teamsHref) + '">' + esc(t('toTeams')) + '</a><button type="button" class="ta-btn ta-ghost" data-im="restart">' + esc(t('again')) + '</button></p></section>';
  }

  function onClick(e) {
    var b = e.target.closest('[data-im]'); if (!b || S.busy) return;
    var a = b.getAttribute('data-im');
    if (a === 'paste') { S.busy = true; var txt = el.querySelector('[data-im-paste]').value; gotSheets([{ name: 'CSV', grid: F.paste(txt) }], '').catch(failRead); return; }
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
    else if (x.hasAttribute('data-im-use')) S.lists[at('data-im-use')].use = x.value;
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
