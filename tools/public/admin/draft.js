/* The draft page of a draft league (#/draft/<league>/draft): prepare the draft (season, teams, players, order, clock, links),
 * then run it (pick, next, undo, pass, trade a slot). Every change is one call to /api/admin/drafts/... (tools/src/drafts.js),
 * which answers with the whole new state. Mounted by admin.js. Read docs/draft.md. */
(function () {
  'use strict';
  var K = window.LDDraftCore, F = window.LDFile, L = window.LDLook, P = window.LDPlayer;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: {
      h: 'Repêchage', loading: 'Chargement…', none: 'Aucun repêchage pour {s}.', noneP: 'Choisissez la saison à préparer. Elle peut ne pas exister encore dans NBHPA.', create: 'Préparer le repêchage de {s}', newSeason: '+ Nouvelle saison', season: 'Saison', curWarn: 'C’est la saison en cours. Pour la prochaine saison, créez-la d’abord ou choisissez-la ici.',
      st_setup: 'En préparation', st_live: 'En direct', st_done: 'Terminé',
      s2: 'Équipes', s4: 'Ordre', sCap: 'Capitaines et joueurs protégés', s6: 'Pages du repêchage',
      noTeams: 'Aucune équipe pour cette saison.', 
      m: 'hommes', f: 'femmes', g: 'gardiens', imp: 'Importer des joueurs', csv: 'Télécharger la liste (CSV)', noSal: '{n} sans salaire',
      fit: '{s} choix pour {p} joueurs.', fitMore: 'Il restera {n} joueurs sans équipe.', fitLess: 'Il y a {n} choix de trop.',
      random: 'Tirer au hasard', rounds: 'Rondes', mode: 'Sens des rondes', same: 'Toujours de haut en bas', bounce: 'Ronde 2 de bas en haut, les autres de haut en bas', snake: 'Serpentin (une ronde sur deux de bas en haut)', custom: 'Personnalisé (ronde par ronde)', make: 'Modifier les choix un par un', prevP: 'Touchez une ronde pour changer son sens.', ordAuto: '« Démarrer » prend l’ordre affiché.', ordSaved: 'Ordre enregistré.', ordUndo: 'Annuler', ordMiss: 'Sans aucun choix : {t}.', ordAdd: 'Les ajouter à l’ordre', handLost: ' Les choix changés un par un seront remplacés.', startFresh: 'L’ordre n’a pas encore été placé. Démarrer avec celui-ci ?\n\n{o}', startMiss: '{t} : aucun choix dans l’ordre. Démarrer quand même ?', dirDown: 'de haut en bas', dirUp: 'de bas en haut', flip: 'Changer le sens de la ronde {n}', roundRev: 'Inverser la ronde {n}', swap: 'Inverser sa place avec', confirmRemake: 'Remplacer l’ordre actuel ?',
      ordFile: 'Importer un ordre (Excel, CSV ou cellules collées)', ordFileHow: 'Un tableau avec « Ronde » et « Équipe », une ligne ou une colonne par ronde, ou une simple liste d’équipes.', file: 'Choisir un fichier', ordTpl: 'Télécharger un modèle Excel', ordTplP: 'Le modèle contient déjà les équipes et l’ordre affiché plus haut : changez les équipes, puis importez-le.', c_no: 'CHOIX', read: 'Lire', ordFound: '{n} choix en {r} rondes trouvés.', ordNone: 'Aucun ordre trouvé.', ordMap: 'Noms à associer', ordUse: 'Utiliser cet ordre', ignore: 'Ignorer',
      round: 'Ronde {n}', addSlot: '+ Choix',
      clockOn: 'Utiliser une horloge', clockBtn: 'Horloge…', clock: 'Secondes par choix', clockNote: 'Sans horloge, aucune page ne montre de temps. Avec une horloge, le temps écoulé est affiché, mais ne bloque rien. Vous pouvez changer d’avis pendant le repêchage.', artH: 'Images de la soirée', artLogo: 'Logo du repêchage', artBg: 'Fond', artNote: 'Pour tous les repêchages de {s}.', e_image: 'Cette image ne peut pas être utilisée. Choisissez-la de nouveau.', salScreen: 'Montrer le salaire de chaque joueur sur le grand écran', save: 'Enregistrer', saved: 'Enregistré.',
      screen: 'Page publique (grand écran)', screenP: 'Pour le projecteur. Le même lien fonctionne sur un téléphone.', capt: 'Vue des capitaines', captP: 'Ils vont à {u} et entrent ce code. Ils voient tous les joueurs, puis soumettent leur choix à leur tour.', open: 'Ouvrir ↗', copyLink: 'Copier le lien', copiedLink: 'Lien copié', renew: 'Nouveau code', confirmRenew: 'Créer un nouveau code ? Les capitaines déjà entrés devront entrer le nouveau.', private: 'Le grand écran ne montre jamais de donnée personnelle, ni le code, ni un choix avant que vous le présentiez.', codeS: 'Code', codeT: 'Le code des capitaines : cliquez pour copier le lien et le code', codeMsg: '{d} : {u} (code {c})', codeOk: 'Lien et code copiés.', picksOn: 'Les capitaines soumettent leurs choix avec leur téléphone', pubOn: 'Grand écran public : bouton sur {u} et sur la page de la ligue (ldhml.com)', picksStop: 'Fermer les choix des capitaines', picksOpen: 'Ouvrir les choix des capitaines', picksOffS: 'fermé', stopped: 'Les capitaines ne peuvent plus soumettre de choix. Leur page reste ouverte.', opened: 'Les capitaines peuvent soumettre leurs choix.',
      hostB: 'Mode présentateur', hostLinkP: 'Pour le téléphone de la personne sur la scène, avec un compte admin. Le lien ouvre toujours ce repêchage.', prac: 'Pratique', pracP: 'Rien ne compte', pracPub: 'Une pratique ne se montre jamais sur le site public : ouvrez son grand écran avec son lien.', htWith: 'Avec quelle équipe ?', htNext: 'Suivant', htEven: 'Échange · cochez-en {n}', htCheck: 'Est-ce exact ?', htGo: 'Annoncer l’échange', htNow: 'maintenant', isFull: 'complet', noWay: 'Pas possible : {t} aurait trop de joueurs de ce groupe.', stepsP: 'Une équipe aurait trop de joueurs d’un groupe. Continuez seulement si un autre échange corrige cela tout de suite.', htSteps: 'Changez l’échange. Un échange à trois équipes se fait dans l’administration, en plusieurs étapes.', hostOut: 'Quitter', hostNo: 'choix {n}', hostSoon: 'Le repêchage n’est pas commencé', hostPicks: 'choisit', hostWait: 'En attente du choix du capitaine', hostAsk: 'Demandez le choix au capitaine', hostPick: 'Choisir un joueur', hostOther: 'Autre joueur', hostCap: 'Capitaine : {n}', hostOn: 'À l’écran', hostBack: 'Retour', hostDone: 'Repêchage terminé', hostUndoSel: 'Annuler ma sélection', hostM: 'Homme', hostF: 'Femme',
      sentH: '{t} a soumis son choix', present: 'Présenter', presentAny: 'Présenter quand même', refuse: 'Refuser', confirmRefuse: 'Remettre ce choix à {t} ?', waitSub: 'en attente du choix du capitaine',
      start: 'Démarrer le repêchage', del: 'Supprimer ce repêchage', confirmDel: 'Supprimer ce repêchage et son ordre ? Les équipes et les joueurs restent.', back: 'Retour à la préparation',
      onClock: 'Au tour de', pickNo: 'Ronde {r} · Choix {n}', pause: 'Pause', resume: 'Reprendre', reset: 'Repartir l’horloge', plus: '+1 min', plusT: 'Ajouter une minute à l’horloge', holdH: 'Échange annoncé', holdP: 'L’échange est affiché sur le grand écran. Rien n’avance avant votre clic.', holdClock: 'L’horloge est arrêtée à {v}.', holdMoved: 'C’est maintenant au tour de {t} (ronde {r}, choix {n}).', holdSame: 'C’est toujours au tour de {t} (ronde {r}, choix {n}).', holdOn: 'Échange affiché à l’écran', go: 'Continuer', goLeft: 'Reprendre à {v}', goFull: 'Repartir à {v}', undoTrade: 'Annuler l’échange', undone: 'Échange annulé.', undoneStop: 'Échange annulé. L’horloge est arrêtée : « Reprendre » la relance.', pass: 'Passer ce tour', confirmPass: 'Passer le tour de {t} ? Le repêchage continue avec la prochaine équipe. Ce tour pourra être repris plus tard.', hostSkip: 'Passer', skipped: 'Tour passé', skipBack: 'Reprendre', finishSkip: 'Attention : {n} tour(s) passé(s) sans joueur ({t}).', trade: 'Échange', newTrade: 'Faire un échange', tradeH: 'Échange entre deux équipes', trades: 'Échanges', gives: '{t} donne', nothing: 'rien', tradeGo: 'Confirmer l’échange', maxTr: 'Échanges par équipe (maximum)', maxTrP: 'Un échange compte pour ses deux équipes, peu importe le nombre de joueurs. Vide : pas de limite.', trMax: 'limite atteinte', trMaxH: 'Échange (limite atteinte)', trMaxT: '{t} a déjà fait son maximum d’échanges.', rulesT: '{n} échange par équipe', rulesTs: '{n} échanges par équipe', trNone: 'aucun échange', e_draft_trade_limit: 'Une de ces équipes a déjà fait son maximum d’échanges.', e_draft_trade_max: 'Le maximum d’échanges doit être un nombre de 0 à 99, ou vide.', tradeHow: 'Cochez ce que chaque équipe donne : des joueurs, des choix à venir, ou les deux. Autant d’un côté que de l’autre.', even: 'Il en faut autant de chaque côté : {a} contre {b} pour l’instant.', noPlayers: 'Aucun joueur pour l’instant.', slotShort: 'R{r} · choix {n}', players: 'Joueurs', slots: 'Choix à venir', confirmTradeUndo: 'Annuler cet échange ? Les joueurs et les choix retournent à leur équipe d’avant.', editSlot: 'Changer l’équipe', next: 'Prochain choix →', undo: 'Annuler', undoThis: 'Annuler ce choix', confirmUndo: 'Annuler le choix de {t} : {p} ?', picked: '{t} choisit',
      last: 'Tous les choix sont faits.', noneLeft: 'Plus aucun joueur à repêcher.', finish: 'Terminer le repêchage', confirmFinish: 'Terminer le repêchage ? Vous pourrez le rouvrir.', reopen: 'Rouvrir',
      search: 'Chercher un joueur', all: 'Tous', by_name: 'Nom', noMatch: 'Aucun joueur.', confirmH: 'Confirmer le choix', confirmGo: 'Confirmer', cancel: 'Annuler', chooses: 'choisit', payAfter: 'Après ce choix : masse salariale {v}', capIs: 'plafond {c}', warnH: '{t} : ne respecte pas les règles', w_cap: 'Masse salariale de {total}M : {over}M de trop.', w_m: '{n} hommes, la règle est {max}.', w_f: '{n} femmes, la règle est {max}.', w_g: '{n} gardiens, la règle est {max}.', w_ng: '{n} gardien(s)', w_finish: 'Il resterait {room}M pour {left} choix. Les joueurs les moins chers coûtent {min}M.', w_short: 'Il manque encore {what}, mais il reste seulement {left} choix.', w_nm: '{n} homme(s)', w_nf: '{n} femme(s)', anyway: '{x} quand même', warnP: 'Vous pouvez quand même continuer.',
      recent: 'Historique', recentNo: 'Rien pour l’instant.', picksLeft: '{n} choix à venir', rulesNo: 'Aucune règle : rien ne sera signalé.', rulesCap: 'plafond de {c}', rulesM: '{n} hommes', rulesF: '{n} femmes', rulesP: 'par équipe, sans compter le gardien. Un choix ou un échange qui ne respecte pas une règle est signalé, jamais bloqué.', noSex: '{n} sans sexe', take: 'Reprendre les joueurs de', takeGo: 'Reprendre', taken: '{n} joueurs ajoutés au bassin.', takeP: 'Pour essayer avec de vrais joueurs, ou pour partir de la liste de la dernière saison (avec les salaires).', clearP: 'Vider la liste des joueurs', confirmClear: 'Retirer les {n} joueurs de la liste de cette saison, les capitaines aussi ? Les équipes, l’ordre et les fiches des personnes restent.', cleared: 'La liste est vide.', skater: 'Joueur', teams: 'Équipes', passed: 'passé', via: 'de {t}', slotH: 'Ronde {r} · Choix {n}', slotTeam: 'Équipe', slotDel: 'Retirer ce choix', close: 'Fermer', fillSlot: 'Choisir maintenant', filling: 'Vous choisissez pour :', stopFill: 'Revenir au choix en cours',
      noCap: 'Sans capitaine : {t}', addCap: '+ Capitaine', addProt: '+ Joueur protégé', placeCap: 'Capitaine de l’équipe {t}', placeProt: 'Joueur protégé de l’équipe {t}', placeH: 'Placer un joueur sans choix', reason: 'Pourquoi', r_captain: 'Capitaine', r_protected: 'Joueur protégé', r_other: 'Autre raison', takeOff: 'Retirer de l’équipe', h_captain: 'Capitaine', h_protected: 'Protégé', player: 'Joueur',
      addPlayer: '+ Ajouter un joueur', newPlayerH: 'Ajouter un joueur au bassin', editPlayer: 'Modifier ou retirer ce joueur', editH: 'Modifier le joueur', noPick: 'Placer dans une équipe sans choix', leave: 'Retirer de la ligue', confirmLeave: 'Retirer {p} de la ligue pour cette saison ?', looksLike: 'Ce nom ressemble à quelqu’un de connu. Qui est-ce ?', isNew: 'Nouvelle personne', salOdd: 'Le salaire doit être un nombre entre 0 et 99.', nameNeed: 'Écrivez le nom du joueur.', savedP: '{p} : enregistré.', already: '{p} est déjà inscrit : ses données sont mises à jour.',
      edit: 'Modifier', insBefore: 'Insérer un choix avant', insH: 'Nouveau choix avant le choix {n}', addRound: '+ Ajouter une ronde', leftOver: '{n} joueurs sont encore sans équipe.', tradedNote: 'Ce joueur a été échangé depuis : il est maintenant avec {t}. Si vous changez le joueur, le nouveau prend sa place là-bas.', announce: 'Annoncer de nouveau', announced: 'Échange annoncé sur les pages du repêchage.',
      restart: 'Recommencer à zéro', resetH: 'Recommencer le repêchage à zéro', resetP: '{n} choix et {x} échanges seront annulés. Les joueurs choisis retournent dans le bassin. Les équipes, les capitaines, la liste des joueurs et l’ordre de départ restent. Utile après une répétition. On ne peut pas revenir en arrière : téléchargez d’abord la liste si vous en avez besoin.', resetGo: 'Tout annuler et recommencer', c_cap: 'Capitaine', e_draft_is_pick: 'Ce joueur a été choisi au repêchage : corrigez son choix.', e_import_row: 'Une donnée du joueur n’est pas valide.',
      doneP: 'Le repêchage est terminé. Les joueurs sont dans leurs équipes.', seeTeams: 'Voir les équipes →', offline: 'Connexion perdue. Nouvel essai…', last_s: '{gp} PJ · {g} B · {a} P · {p} PTS', last_g: '{gp} PJ · {w} V · {l} D', goalie: 'Gardien',
      nowP: 'P', gaaS: 'MOY', ptsS: 'PTS', rkS: 'Rang', salS: 'Salaire', noLast: 'Pas de statistiques {s}', inLg: 'statistiques en {l}', card: 'Fiche complète', cardOf: 'Fiche de {n}', tk_back: 'De retour chez {team}', tk_mates: 'Retrouve', tk_ex: 'ex-{t}', tk_more: 'et {n} autre(s)', and: 'et', tk_best: 'Meilleur match', tk_bestG: 'Meilleur match', tk_po: 'Séries', tk_poG: 'Séries', tk_rank: 'Au pointage', goals: '{n} but(s)', assists: '{n} passe(s)', vs: 'contre {t}', winOf: 'victoire {a}-{b}', inPo: 'en séries', rankOn: '{r} rang chez {t}', tie: 'à égalité',
      gpS: 'PJ', gS: 'B', aS: 'A', winS: 'V', lossS: 'D', tOrder: 'Ordre', tRounds: 'Rondes', tPlayers: 'Joueurs', tTeams: 'Équipes', tHist: 'Historique', tNext: 'À venir', more: 'Plus', settings: 'Affichage, horloge et liens…', ordFileM: 'Importer un ordre (Excel)…', takeM: 'Reprendre les joueurs d’une saison…', drag: 'Glisser pour changer l’ordre (ou flèches haut et bas)', roundsHow: 'Touchez un choix pour le corriger ou l’échanger, ou glissez-le avec la souris.', pick: 'Choisir', toDraft: 'À repêcher', everybody: 'Tous les inscrits', c_prot: 'Protégés', c_left: 'Reste', c_pay: 'Masse', c_todo: 'Choix à venir', fNoSal: 'Sans salaire', fNoSex: 'Sans sexe', factT: '{n} équipes', factP: '{n} joueurs à repêcher', noCapN: '{n} équipes sans capitaine', prepTeams: 'Préparer les équipes →', openTm: 'Voir les joueurs de {t}', resetDone: 'Attention : ce repêchage est terminé. Les équipes perdent tous les joueurs choisis au repêchage.', saveD: 'Enregistrer', nothingReset: 'Il n’y a rien à effacer', screenS: 'Grand écran', startS: 'Démarrer', addS: '+ Ajouter', impS: 'Importer', clearOrdP: 'L’ordre du repêchage est effacé et vous repartez de l’aperçu. Les équipes, les capitaines et la liste des joueurs restent.', clearOrdGo: 'Effacer l’ordre', finishS: 'Terminer', roundsHowL: 'L’ordre ne change plus. Touchez un choix à venir pour l’échanger, ou un choix fait pour corriger le joueur.', e_draft_locked: 'Le repêchage est commencé : l’ordre ne change plus. Faites un échange.', tradeIt: 'Échanger', tradePick: 'Échanger ce choix', tradeM: 'Faire un échange…', traded: 'Échange enregistré. Il est dans l’historique.', clearTr: 'Annulez d’abord les échanges', e_draft_has_trades: 'Annulez d’abord les échanges (Plus, Recommencer à zéro).', keepTr: ' Les choix échangés restent à leur nouvelle équipe.', otherTeam: 'Choisissez l’autre équipe.', loseTr: ' Attention : {n} choix échangés ne sont pas dans le nouvel ordre et disparaissent.',
      c_name: 'Nom', c_sex: 'Sexe', c_pos: 'Position', c_sal: 'Salaire', c_team: 'Équipe', c_round: 'Ronde', c_pick: 'Choix', sx_m: 'H', sx_f: 'F',
      e_draft: 'Ce repêchage n’existe plus.', e_draft_clock: 'L’horloge doit être entre 10 et 3600 secondes.', e_draft_started: 'Impossible : des choix sont déjà faits.', e_draft_order: 'Cet ordre n’est pas valide.', e_draft_no_order: 'Il n’y a pas encore d’ordre.', e_draft_slot: 'Ce choix ne peut pas être modifié.', e_draft_not_live: 'Le repêchage n’est pas en direct.', e_draft_slot_used: 'Ce choix est déjà fait (peut-être par un autre admin).', e_draft_not_in_pool: 'Ce joueur n’est pas inscrit dans la ligue.', e_draft_nothing: 'Rien à annuler.', e_draft_no_players: 'Aucun nouveau joueur dans cette saison.', e_draft_not_upcoming: 'Seulement pour une saison en préparation.', e_draft_trade: 'Choisissez deux équipes et au moins un joueur ou un choix.', e_draft_full: '{team} aurait un homme, une femme ou un gardien de trop.', e_draft_trade_balance: 'Chaque équipe doit donner autant qu’elle reçoit (joueurs et choix ensemble).', e_draft_trade_captain: 'Un capitaine ne s’échange pas.', e_draft_trade_moved: 'Impossible : un des joueurs ou des choix n’est plus dans la même équipe, ou le choix est déjà fait.', e_already_on_roster: 'Ce joueur est déjà dans une équipe : {team}.'
    },
    en: {
      h: 'Draft', loading: 'Loading…', none: 'No draft for {s}.', noneP: 'Choose the season to prepare. It does not have to exist in NBHPA yet.', create: 'Prepare the draft of {s}', newSeason: '+ New season', season: 'Season', curWarn: 'This is the current season. For the next season, create it first or choose it here.',
      st_setup: 'In preparation', st_live: 'Live', st_done: 'Done',
      s2: 'Teams', s4: 'Order', sCap: 'Captains and protected players', s6: 'Draft pages',
      noTeams: 'No team for this season.', 
      m: 'men', f: 'women', g: 'goalies', imp: 'Import players', csv: 'Download the list (CSV)', noSal: '{n} with no salary',
      fit: '{s} picks for {p} players.', fitMore: '{n} players will be left with no team.', fitLess: 'There are {n} picks too many.',
      random: 'Draw at random', rounds: 'Rounds', mode: 'Direction of the rounds', same: 'Always top to bottom', bounce: 'Round 2 bottom to top, the others top to bottom', snake: 'Snake (every other round bottom to top)', custom: 'Custom (round by round)', make: 'Change picks one by one', prevP: 'Tap a round to change its direction.', ordAuto: '“Start” takes the order shown.', ordSaved: 'Order saved.', ordUndo: 'Undo', ordMiss: 'With no pick at all: {t}.', ordAdd: 'Add them to the order', handLost: ' The picks changed one by one will be replaced.', startFresh: 'The order has not been set yet. Start with this one?\n\n{o}', startMiss: '{t}: no pick in the order. Start anyway?', dirDown: 'top to bottom', dirUp: 'bottom to top', flip: 'Change the direction of round {n}', roundRev: 'Reverse round {n}', swap: 'Swap its place with', confirmRemake: 'Replace the current order?',
      ordFile: 'Import an order (Excel, CSV or pasted cells)', ordFileHow: 'A table with “Round” and “Team”, one row or one column per round, or a plain list of teams.', file: 'Choose a file', ordTpl: 'Download an Excel template', ordTplP: 'The template already has the teams and the order shown above: change the teams, then import it.', c_no: 'CHOIX', read: 'Read', ordFound: '{n} picks in {r} rounds found.', ordNone: 'No order found.', ordMap: 'Names to link', ordUse: 'Use this order', ignore: 'Ignore',
      round: 'Round {n}', addSlot: '+ Pick',
      clockOn: 'Use a clock', clockBtn: 'Clock…', clock: 'Seconds per pick', clockNote: 'With no clock, no page shows any time. With a clock, time over is shown but blocks nothing. You can change your mind during the draft.', artH: 'Pictures of the night', artLogo: 'Draft logo', artBg: 'Background', artNote: 'For every draft of {s}.', e_image: 'This picture cannot be used. Choose it again.', salScreen: 'Show the salary of each player on the big screen', save: 'Save', saved: 'Saved.',
      screen: 'Public page (big screen)', screenP: 'For the projector. The same link works on a phone.', capt: 'Captains’ view', captP: 'They go to {u} and enter this code. They see every player, then submit their pick on their turn.', open: 'Open ↗', copyLink: 'Copy the link', copiedLink: 'Link copied', renew: 'New code', confirmRenew: 'Create a new code? The captains who are already in will need the new one.', private: 'The big screen never shows personal data, nor the code, nor a pick before you present it.', codeS: 'Code', codeT: 'The captains’ code: click to copy the link and the code', codeMsg: '{d}: {u} (code {c})', codeOk: 'Link and code copied.', picksOn: 'The captains submit their picks with their phone', pubOn: 'Public big screen: a button on {u} and on the page of the league (ldhml.com)', picksStop: 'Close the captains’ picks', picksOpen: 'Open the captains’ picks', picksOffS: 'closed', stopped: 'The captains cannot submit picks any more. Their page stays open.', opened: 'The captains can submit their picks.',
      hostB: 'Host mode', hostLinkP: 'For the phone of the person on the stage, signed in as an admin. The link always opens this draft.', prac: 'Practice', pracP: 'Nothing counts', pracPub: 'A practice draft never shows on the public site: open its big screen with its link.', htWith: 'With which team?', htNext: 'Next', htEven: 'Trade · tick {n}', htCheck: 'Is this right?', htGo: 'Announce the trade', htNow: 'now', isFull: 'full', noWay: 'Not possible: {t} would have too many players of this group.', stepsP: 'A team would have too many players of one group. Go on only when another trade corrects it right away.', htSteps: 'Change the trade. A trade between three teams is made in the admin, in several steps.', hostOut: 'Leave', hostNo: 'pick {n}', hostSoon: 'The draft has not started', hostPicks: 'selects', hostWait: 'Waiting for the captain’s pick', hostAsk: 'Ask the captain for their pick', hostPick: 'Choose a player', hostOther: 'Other player', hostCap: 'Captain: {n}', hostOn: 'On the screen', hostBack: 'Back', hostDone: 'Draft complete', hostUndoSel: 'Cancel my choice', hostM: 'Man', hostF: 'Woman',
      sentH: '{t} submitted their pick', present: 'Present', presentAny: 'Present anyway', refuse: 'Refuse', confirmRefuse: 'Give this pick back to {t}?', waitSub: 'waiting for the captain’s pick',
      start: 'Start the draft', del: 'Delete this draft', confirmDel: 'Delete this draft and its order? The teams and the players stay.', back: 'Back to preparation',
      onClock: 'On the clock', pickNo: 'Round {r} · Pick {n}', pause: 'Pause', resume: 'Resume', reset: 'Restart the clock', plus: '+1 min', plusT: 'Add one minute to the clock', holdH: 'Trade announced', holdP: 'The trade is on the big screen. Nothing moves before your click.', holdClock: 'The clock is stopped at {v}.', holdMoved: 'It is now the turn of {t} (round {r}, pick {n}).', holdSame: 'It is still the turn of {t} (round {r}, pick {n}).', holdOn: 'Trade on the screen', go: 'Continue', goLeft: 'Resume at {v}', goFull: 'Restart at {v}', undoTrade: 'Undo the trade', undone: 'Trade undone.', undoneStop: 'Trade undone. The clock is stopped: “Resume” starts it again.', pass: 'Pass this turn', confirmPass: 'Skip the turn of {t}? The draft goes on with the next team. This turn can be taken again later.', hostSkip: 'Skip', skipped: 'Skipped turn', skipBack: 'Take it now', finishSkip: 'Careful: {n} skipped turn(s) with no player ({t}).', trade: 'Trade', newTrade: 'Make a trade', tradeH: 'Trade between two teams', trades: 'Trades', gives: '{t} gives', nothing: 'nothing', tradeGo: 'Confirm the trade', maxTr: 'Trades per team (maximum)', maxTrP: 'A trade counts for both its teams, however many players it moves. Empty: no limit.', trMax: 'limit reached', trMaxH: 'Trade (limit reached)', trMaxT: '{t} has already made its maximum of trades.', rulesT: '{n} trade per team', rulesTs: '{n} trades per team', trNone: 'no trades', e_draft_trade_limit: 'One of these teams has already made its maximum of trades.', e_draft_trade_max: 'The maximum of trades must be a number from 0 to 99, or empty.', tradeHow: 'Tick what each team gives: players, coming picks, or both. As many on each side.', even: 'As many are needed on each side: {a} for {b} so far.', noPlayers: 'No player yet.', slotShort: 'R{r} · pick {n}', players: 'Players', slots: 'Coming picks', confirmTradeUndo: 'Undo this trade? The players and the picks go back to the team they had before.', editSlot: 'Change the team', next: 'Next pick →', undo: 'Undo', undoThis: 'Undo this pick', confirmUndo: 'Undo the pick of {t}: {p}?', picked: '{t} picks',
      last: 'Every pick is made.', noneLeft: 'No player left to draft.', finish: 'End the draft', confirmFinish: 'End the draft? You can open it again.', reopen: 'Open again',
      search: 'Search a player', all: 'All', by_name: 'Name', noMatch: 'No player.', confirmH: 'Confirm the pick', confirmGo: 'Confirm', cancel: 'Cancel', chooses: 'picks', payAfter: 'After this pick: payroll {v}', capIs: 'cap {c}', warnH: '{t}: breaks the rules', w_cap: 'Payroll of {total}M: {over}M too much.', w_m: '{n} men, the rule is {max}.', w_f: '{n} women, the rule is {max}.', w_g: '{n} goalies, the rule is {max}.', w_ng: '{n} goalie(s)', w_finish: '{room}M would be left for {left} pick(s). The cheapest players cost {min}M.', w_short: 'Still missing {what}, but only {left} pick(s) left.', w_nm: '{n} man/men', w_nf: '{n} woman/women', anyway: '{x} anyway', warnP: 'You can still go on.',
      recent: 'History', recentNo: 'Nothing yet.', picksLeft: '{n} picks to come', rulesNo: 'No rule: nothing will be flagged.', rulesCap: 'cap of {c}', rulesM: '{n} men', rulesF: '{n} women', rulesP: 'per team, the goalie not counted. A pick or a trade that breaks a rule is flagged, never blocked.', noSex: '{n} with no sex', take: 'Take the players of', takeGo: 'Take', taken: '{n} players added to the pool.', takeP: 'To try with real players, or to start from the list of last season (with the salaries).', clearP: 'Empty the player list', confirmClear: 'Take the {n} players off the list of this season, the captains too? The teams, the order and the records of the people stay.', cleared: 'The list is empty.', skater: 'Player', teams: 'Teams', passed: 'passed', via: 'from {t}', slotH: 'Round {r} · Pick {n}', slotTeam: 'Team', slotDel: 'Remove this pick', close: 'Close', fillSlot: 'Pick now', filling: 'You are picking for:', stopFill: 'Back to the current pick',
      noCap: 'No captain: {t}', addCap: '+ Captain', addProt: '+ Protected player', placeCap: 'Captain of {t}', placeProt: 'Protected player of {t}', placeH: 'Place a player without a pick', reason: 'Why', r_captain: 'Captain', r_protected: 'Protected player', r_other: 'Another reason', takeOff: 'Take off the team', h_captain: 'Captain', h_protected: 'Protected', player: 'Player',
      addPlayer: '+ Add a player', newPlayerH: 'Add a player to the pool', editPlayer: 'Edit or remove this player', editH: 'Edit the player', noPick: 'Place on a team without a pick', leave: 'Remove from the league', confirmLeave: 'Remove {p} from the league for this season?', looksLike: 'This name looks like somebody known. Who is it?', isNew: 'New person', salOdd: 'The salary must be a number between 0 and 99.', nameNeed: 'Write the name of the player.', savedP: '{p}: saved.', already: '{p} is already signed up: their data is updated.',
      edit: 'Edit', insBefore: 'Insert a pick before', insH: 'New pick before pick {n}', addRound: '+ Add a round', leftOver: '{n} players still have no team.', tradedNote: 'This player was traded since: they are now with {t}. If you change the player, the new one takes their place there.', announce: 'Announce again', announced: 'Trade announced on the draft pages.',
      restart: 'Start over', resetH: 'Start the draft over', resetP: '{n} picks and {x} trades will be taken back. The drafted players return to the pool. The teams, the captains, the player list and the starting order stay. Useful after a rehearsal. This cannot be undone: download the list first if you need it.', resetGo: 'Take everything back and start over', c_cap: 'Captain', e_draft_is_pick: 'This player was drafted: correct their pick.', e_import_row: 'Something about the player is not valid.',
      doneP: 'The draft is done. The players are on their teams.', seeTeams: 'See the teams →', offline: 'Connection lost. Trying again…', last_s: '{gp} GP · {g} G · {a} A · {p} PTS', last_g: '{gp} GP · {w} W · {l} L', goalie: 'Goalie',
      nowP: 'A', gaaS: 'GAA', ptsS: 'PTS', rkS: 'Rank', salS: 'Salary', noLast: 'No stats for {s}', inLg: 'stats in {l}', card: 'Full stats', cardOf: 'Stats of {n}', tk_back: 'Back with {team}', tk_mates: 'Joins again', tk_ex: 'ex-{t}', tk_more: 'and {n} more', and: 'and', tk_best: 'Best game', tk_bestG: 'Best game', tk_po: 'Playoffs', tk_poG: 'Playoffs', tk_rank: 'In points', goals: '{n} goal(s)', assists: '{n} assist(s)', vs: 'against {t}', winOf: '{a}-{b} win', inPo: 'in the playoffs', rankOn: '{r} on {t}', tie: 'tied',
      gpS: 'GP', gS: 'G', aS: 'A', winS: 'W', lossS: 'L', tOrder: 'Order', tRounds: 'Rounds', tPlayers: 'Players', tTeams: 'Teams', tHist: 'History', tNext: 'Coming up', more: 'More', settings: 'Display, clock and links…', ordFileM: 'Import an order (Excel)…', takeM: 'Take the players of a season…', drag: 'Drag to change the order (or the up and down arrows)', roundsHow: 'Tap a pick to correct or trade it, or drag it with the mouse.', pick: 'Pick', toDraft: 'To draft', everybody: 'Everybody signed up', c_prot: 'Protected', c_left: 'Room', c_pay: 'Payroll', c_todo: 'Picks to come', fNoSal: 'No salary', fNoSex: 'No sex', factT: '{n} teams', factP: '{n} players to draft', noCapN: '{n} teams with no captain', prepTeams: 'Prepare the teams →', openTm: 'See the players of {t}', resetDone: 'Careful: this draft is done. The teams lose every player they drafted.', saveD: 'Save', nothingReset: 'There is nothing to clear', screenS: 'Big screen', startS: 'Start', addS: '+ Add', impS: 'Import', clearOrdP: 'The draft order is cleared and you start again from the preview. The teams, the captains and the player list stay.', clearOrdGo: 'Clear the order', finishS: 'Finish', roundsHowL: 'The order does not change any more. Tap a coming pick to trade it, or a made pick to correct the player.', e_draft_locked: 'The draft has started: the order does not change any more. Make a trade.', tradeIt: 'Trade', tradePick: 'Trade this pick', tradeM: 'Make a trade…', traded: 'Trade saved. It is in the history.', clearTr: 'Undo the trades first', e_draft_has_trades: 'Undo the trades first (More, Start over).', keepTr: ' The traded picks stay with their new team.', otherTeam: 'Choose the other team.', loseTr: ' Careful: {n} traded picks are not in the new order and disappear.',
      c_name: 'Name', c_sex: 'Sex', c_pos: 'Position', c_sal: 'Salary', c_team: 'Team', c_round: 'Round', c_pick: 'Pick', sx_m: 'M', sx_f: 'W',
      e_draft: 'This draft does not exist any more.', e_draft_clock: 'The clock must be between 10 and 3600 seconds.', e_draft_started: 'Not possible: picks are already made.', e_draft_order: 'This order is not valid.', e_draft_no_order: 'There is no order yet.', e_draft_slot: 'This pick cannot be changed.', e_draft_not_live: 'The draft is not live.', e_draft_slot_used: 'This pick is already made (maybe by another admin).', e_draft_not_in_pool: 'This player is not signed up in the league.', e_draft_nothing: 'Nothing to undo.', e_draft_no_players: 'No new player in that season.', e_draft_not_upcoming: 'Only for a season in preparation.', e_draft_trade: 'Choose two teams and at least one player or pick.', e_draft_full: '{team} would have one man, woman or goalie too many.', e_draft_trade_balance: 'Each team must give as many as it gets (players and picks together).', e_draft_trade_captain: 'A captain cannot be traded.', e_draft_trade_moved: 'Not possible: one of the players or picks is no longer with the same team, or the pick is already made.', e_already_on_roster: 'This player is already on a team: {team}.'
    }
  };
  var C = null, el = null, D = null, timer = null, tick = null;
  var chan = window.BroadcastChannel ? new BroadcastChannel('ldhml-draft') : null, tell = function () { if (chan) chan.postMessage(1); };   // the big screen in the same browser asks for the change at once
  var t = function (k, v) { var s = STR[C.lang][k] || STR.fr[k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n] == null ? '' : v[n]); }); return s; };
  var fresh = function (key) { return { key: key, s: null, keys: null, got: 0, loaded: false, msg: null, q: '', grp: '', all: false, sort: 'salary', dir: 1, tabs: {}, dlg: null, fill: null, ord: null, file: null, openTeam: {}, busy: false, off: false }; };
  var money = function (v) { return v == null ? '—' : (Math.round(v * 100) / 100) + 'M'; };
  var btn = function (act, label, cls, extra) { return '<button type="button" class="ta-btn ta-btn-sm' + (cls ? ' ' + cls : '') + '" data-dr="' + act + '"' + (extra || '') + '>' + esc(label) + '</button>'; };
  var crest = function (tm, size) { return L.crest({ abb: tm.abb, logo: tm.logo }, C.league.slug, size || 'sm'); };
  var teamBy = function (id) { return K.team(D.s, id); };
  var posTxt = function (p) { return p.pos === 'g' ? t('goalie') : t('skater'); };   // players and goalies, nothing else (owner)
  /* "3/4 hommes · 2/4 femmes · 1 gardiens": the make-up of a team, against the league's rule when there is one. */
  var compTxt = function (list) { var n = K.count(list), r = D.s.rules; return ['m', 'f', 'g'].map(function (g) { return n[g] + (r[g] != null ? '/' + r[g] : '') + ' ' + (g === 'g' && n.g === 1 ? t(g).replace(/s$/, '') : t(g)); }).join(' · '); };
  var openOf = function (id) { return K.open(D.s).filter(function (k) { return k.team_id === id; }); };
  var sexTxt = function (p) { return p.sex ? t('sx_' + p.sex) : '—'; };

  /* ---------- data ---------- */
  /* Every request has a limit (2026-12-28): an answer lost on a bad Wi-Fi held the page of the presenter until a reload. After it: a message, the true
   * state, and the buttons work again; the same click twice changes nothing twice (the server checks the pick, the trade and the turn). */
  var ask = function (path, method, body) { return C.api(path, method, body, /import|\/players-/.test(path) ? 30000 : 8000); };
  function got(r) {
    if (r.data.same) { D.off = false; return false; }
    if (!r.ok) return false;
    if (D.s && r.data.state && r.data.state.draft.id === D.s.draft.id && r.data.state.draft.rev < D.s.draft.rev) return false;   // an old answer that comes late
    D.s = r.data.state || null; if (r.data.keys) D.keys = r.data.keys; D.got = Date.now(); D.loaded = true; D.off = false; if (D.ord && !D.ord.touched) D.ord = null;   // the order list follows what is saved, unless the admin is changing it
    return true;
  }
  var jumped = false;   // once per page load: open the season that has the draft, not the live season; then the admin's choice stands
  function loadState() { return ask('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)).then(function (r) { if (!r.ok) { D.loaded = true; D.msg = { bad: true, text: errOf(r) }; } else { got(r); var o = r.data.other; if (!D.s && o && !jumped && C.seasons.some(function (x) { return x.id === o; })) { jumped = true; C.onSeason(o); return; } jumped = true; } if (!D.dlg || !el.querySelector('.ta-modal')) draw(); }); }   // an open window keeps what was typed or chosen in it
  var errOf = function (r) { var e = r.data && r.data.error; return STR.fr['e_' + e] ? t('e_' + e, r.data) : C.err(r); };
  function call(path, body, ok) {
    if (D.busy) return Promise.resolve(null);
    D.busy = true; D.msg = null; el.classList.add('dr-busy');
    return ask(path, 'POST', body || {}).then(function (r) {
      D.busy = false; el.classList.remove('dr-busy'); if (r.ok) tell();
      if (r.ok) { if (r.data.state !== undefined) got(r); if (ok) D.msg = { text: typeof ok === 'function' ? ok(r) : ok }; D.dlg = null; draw(); return r; }
      D.msg = { bad: true, text: errOf(r) };
      return loadStateQuiet().then(function () { draw(); return r; });   // somebody else may have changed it: show the truth
    });
  }
  function loadStateQuiet() { return ask('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)).then(got); }
  var act = function (a, body, ok) { return call('/drafts/' + D.s.draft.id + '/' + a, body, ok); };
  /* The buttons of the clock work at once on the page; the server follows, in the order of the clicks (owner, 2026-12-27: "register slowly"). */
  function clock(what) {
    var s = D.s, d = s.draft, id = d.id, left = K.clock(s, D.got), at = { state: D, id: id }; if (left == null) return;
    var set = function (v, run) { D.got = Date.now(); d.clock_left = run ? null : v; d.clock_at = run ? s.now - d.pick_seconds + v : null; };
    if (what === 'pause') set(Math.max(0, left), false); else if (what === 'resume') set(left, true); else if (what === 'reset') set(d.pick_seconds, true); else set(Math.min(3600, Math.max(0, left) + 60), !!d.clock_at);
    D.clicks = (D.clicks || 0) + 1; draw();
    D.line = (D.line || Promise.resolve()).then(function () { return ask('/drafts/' + id + '/clock', 'POST', { do: what }); }).then(function (r) {
      at.state.clicks--; if (r.ok) tell(); if (D !== at.state || D.clicks || D.busy) return;   // the last answer counts
      if (r.ok) { got(r); if (!D.dlg) draw(); } else { D.msg = { bad: true, text: errOf(r) }; loadStateQuiet().then(function () { if (!D.dlg) draw(); }); }
    });
  }
  /* Ask for changes every 2 s (a captain's pick must show soon; the start made on the presenter's phone too), only when the page is visible and nothing
   * is being dragged; the whole state every 30 s (a change made on another page). */
  var beats = 0;
  function beat() {
    if (!el || !document.contains(el)) { stop(); return; }
    if (document.hidden || D.busy || D.clicks || !D.s || document.documentElement.classList.contains('dr-dragging')) return;
    beats++;
    ask('/drafts?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug) + (beats % 15 ? '&rev=' + D.s.draft.rev : '')).then(function (r) {
      if (!el || D.busy || D.clicks) return;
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
  function stop() { document.documentElement.classList.remove('dr-hosting'); clearInterval(timer); clearInterval(tick); timer = tick = null; }

  /* ---------- the page ---------- */
  // the presenter: the search line sticks right under the clock; its height can change at any time (the fonts, the clock, the phone turns), so it is watched
  function barH() { var hh = el && el.querySelector('.dr-host header'); if (hh) document.documentElement.style.setProperty('--hh', hh.offsetHeight + 'px'); }
  var barRo = window.ResizeObserver ? new ResizeObserver(barH) : null;
  function draw() {
    if (!el) return;
    var f = document.activeElement, kf = f && el.contains(f) ? (f.hasAttribute('data-dr-q') ? '[data-dr-q]' : f.hasAttribute('data-dr-rounds') ? '[data-dr-rounds]' : f.hasAttribute('data-dr-grip') ? '[data-dr-grip="' + f.getAttribute('data-dr-grip') + '"]' : null) : null, keep = kf ? f.selectionStart : null;
    var s = D.s, st = s && s.draft.status, at = {};
    [].forEach.call(el.querySelectorAll('[data-dr-scroll]'), function (n) { at[n.getAttribute('data-dr-scroll')] = n.scrollTop; });   // each list keeps its place
    document.documentElement.classList.toggle('dr-hosting', !!(C.host && s));
    el.innerHTML = C.host && s ? hostPage() + (D.msg ? '<p class="ta-msg dr-hostmsg ' + (D.msg.bad ? 'ta-err' : 'ta-ok') + '" role="alert">' + esc(D.msg.text) + '</p>' : '') : (s ? headBar() : '<h1 class="ph">' + esc(t('h')) + '</h1><p class="lede">' + esc(C.league.name + ' · ' + C.season.name) + '</p>') +
      (D.off ? '<p class="ta-msg ta-err" role="alert">' + esc(t('offline')) + '</p>' : '') + (D.msg ? '<p class="ta-msg ' + (D.msg.bad ? 'ta-err' : 'ta-ok') + '" role="' + (D.msg.bad ? 'alert' : 'status') + '">' + esc(D.msg.text) + '</p>' : '') +
      (!D.loaded ? '<p class="empty">' + esc(t('loading')) + '</p>' : !s ? noneView() : workspace()) + (D.dlg ? dialog() : heldTrade() && D.hid !== heldTrade().id ? holdDialog() : '');
    [].forEach.call(el.querySelectorAll('[data-dr-scroll]'), function (n) { n.scrollTop = at[n.getAttribute('data-dr-scroll')] || 0; });
    if (D.dlg) refreshWarn();
    if (kf) { var q = el.querySelector(kf); if (q) { q.focus(); if (keep != null) q.setSelectionRange(keep, keep); } }
    var step = C.host && s && [s.draft.status, s.draft.reveal, s.draft.current, (s.draft.sub || {}).person_id, D.hp && D.hp.person, D.choose, D.ht && D.ht.step].join(); if (step !== D.step) { D.step = step; D.stepAt = Date.now(); if (step) window.scrollTo(0, 0); }   // the presenter: another question starts at its top
    barH(); if (barRo) { barRo.disconnect(); var hh = el.querySelector('.dr-host header'); if (hh) barRo.observe(hh); }
    if (D.dlg || el.querySelector('.dr-hold')) { var b = el.querySelector('.ta-modal [data-first]'); if (b) b.focus(); }
    clockTick();
  }
  /* ---------- the workspace (owner, 2026-12-26: "a better tool first than a good-looking one", like a CRM): one action bar, a list on
   * the left (the order of the teams, then the coming turns), tables on the right. The same frame before, during and after the draft. ---------- */
  var anyUsed = function () { return D.s.picks.some(K.used) || D.s.trades.length > 0; };
  function headBar() {
    var s = D.s, st = s.draft.status, dead = anyUsed(), item = function (a, label, extra, cls) { return '<button type="button" data-dr="' + a + '"' + (cls ? ' class="' + cls + '"' : '') + (extra || '') + '>' + esc(label) + '</button>'; };
    var link = function (kind, k) { return '<a class="ta-btn ta-btn-sm ta-ghost dr-link" href="' + esc(linkOf(kind)) + '" target="_blank" rel="noopener">' + esc(t(k)) + ' ↗</a>'; };
    var menu = '<details class="dr-menu"><summary class="ta-btn ta-btn-sm ta-ghost">' + esc(t('more')) + ' ▾</summary><div>' + (st === 'setup' && s.teams.length > 1 ? item('trade-new', t('tradeM')) : '') + item('clock-dlg', t('settings')) + (st === 'done' ? '' : item('picks', t(s.draft.picks_on ? 'picksStop' : 'picksOpen'))) + (st === 'setup' ? item('ord-file', t('ordFileM')) : '') + (st === 'done' ? '' : item('take-dlg', t('takeM'))) + item('csv', t('csv')) +
      (st === 'live' && !s.draft.reveal && K.current(s) ? item('pass', t('pass') + '…') : '') + (st === 'live' && !s.picks.some(K.used) ? item('to-setup', t('back')) : '') + (st === 'done' ? item('reopen', t('reopen')) : '') + item('reset-ask', t('restart') + '…', st !== 'setup' || s.picks.length ? '' : ' disabled title="' + esc(t('nothingReset')) + '"', 'dr-danger') + (st === 'setup' && s.players.length && C.season.status === 'upcoming' ? item('players-clear', t('clearP') + '…', s.trades.length ? ' disabled title="' + esc(t('clearTr')) + '"' : '', 'dr-danger') : '') + (dead ? '' : item('delete', t('del') + '…', '', 'dr-danger')) + '</div></details>';
    var main = st === 'setup' ? btn('start', t('startS'), '', s.teams.length ? '' : ' disabled title="' + esc(t('noTeams')) + '"') : st === 'live' ? btn('finish', t('finishS'), K.current(s) ? 'ta-ghost' : '') : '<a class="ta-btn ta-btn-sm" href="' + esc(C.teamsHref) + '">' + esc(t('seeTeams')) + '</a>';
    var opts = C.seasons.filter(function (x) { return x.status !== 'archived' || x.id === C.season.id; });
    return '<div class="dr-top"><h1 class="ph">' + esc(t('h')) + '</h1><select class="ctl" data-dr-season aria-label="' + esc(t('season')) + '">' + opts.map(function (x) { return opt(x.id, C.season.id, x.name); }).join('') + '</select><span class="dr-st dr-st-' + st + '">' + esc(t('st_' + st)) + '</span><div class="dr-acts">' + '<button type="button" class="ta-btn ta-btn-sm ta-ghost dr-code" data-dr="copy-code" title="' + esc(t('codeT')) + '">' + esc(t('codeS')) + ' <b>' + esc(D.keys.code) + '</b>' + (s.draft.picks_on ? '' : ' <i>' + esc(t('picksOffS')) + '</i>') + '</button>' + link('screen', 'screenS') + link('captain', 'capt') + (st === 'done' ? '' : '<a class="ta-btn ta-btn-sm ta-ghost" href="' + esc(C.hostHref) + '">' + esc(t('hostB')) + '</a>') + menu + main + '</div></div>';
  }
  function noneView() {
    return '<section class="ta-panel"><p>' + esc(t('none', { s: C.season.name })) + '</p><p class="note">' + esc(t('noneP')) + '</p><p><label class="ta-inline">' + esc(t('season')) + ' <select class="ctl" data-dr-season>' + C.seasons.filter(function (x) { return x.status !== 'archived' || x.id === C.season.id; }).map(function (x) { return opt(x.id, C.season.id, x.name); }).join('') + '</select></label> ' + btn('season-new', t('newSeason'), 'ta-ghost') + '</p>' +
      (C.season.status === 'active' ? '<p class="im-why">' + esc(t('curWarn')) + '</p>' : '') + '<p>' + btn('create', t('create', { s: C.season.name }), 'dr-big') + '</p></section>';
  }
  /* One line of facts, and what still needs the admin's eye (each one opens the list it talks about). */
  function facts() {
    var s = D.s, pool = K.pool(s), n = K.count(pool), slots = s.picks.length, r = s.rules, warn = [], w = function (a, extra, txt) { warn.push('<button type="button" data-dr="' + a + '"' + extra + '>' + esc(txt) + '</button>'); };
    var noSal = pool.filter(function (p) { return p.salary == null; }).length, noSex = pool.filter(needSex).length, no = capless().length;
    if (s.teams.length && no) w('tab', ' data-v="teams"', t('noCapN', { n: no }));
    if (noSal) w('grp', ' data-v="nosal"', t('noSal', { n: noSal }));
    if (noSex) w('grp', ' data-v="nosex"', t('noSex', { n: noSex }));
    var rules = [s.cap != null ? t('rulesCap', { c: money(s.cap) }) : '', r.m != null ? t('rulesM', { n: r.m }) : '', r.f != null ? t('rulesF', { n: r.f }) : '', s.max_trades != null ? limTxt() : ''].filter(Boolean).join(' · ');
    return '<p class="dr-facts"><span><b>' + esc(t('factT', { n: s.teams.length })) + '</b></span><span><b>' + esc(t('factP', { n: pool.length })) + '</b> (' + ['m', 'f', 'g'].map(function (g) { return n[g] + ' ' + esc(t(g)); }).join(', ') + ')</span>' + (slots ? '<span>' + fitTxt(slots) + '</span>' : '') +
      '<span title="' + esc(rules ? t('rulesP') : t('rulesNo')) + '">' + esc(rules || t('rulesNo')) + ' <a class="lnk" href="' + esc(C.rulesHref) + '">' + esc(t('edit')) + '</a></span>' + warn.join('') + '</p>';
  }
  var limTxt = function () { var n = D.s.max_trades; return n ? t(n > 1 ? 'rulesTs' : 'rulesT', { n: n }) : t('trNone'); };
  /* A trade button of a team that has no trade left: it shows, off, and says why (owner, 2026-12-31). */
  var noTrade = function (id) { return K.canTrade(D.s, id) ? '' : ' disabled title="' + esc(t('trMaxT', { t: teamBy(id).name })) + '"'; };
  var needSex = function (p) { return p.pos !== 'g' && !p.sex; };
  var fitTxt = function (slots) { var n = K.pool(D.s).length; return slots && n ? esc(t('fit', { s: slots, p: n })) + (slots < n ? ' ' + esc(t('fitMore', { n: n - slots })) : slots > n ? ' <span class="im-why">' + esc(t('fitLess', { n: slots - n })) + '</span>' : '') : ''; };
  var TABS = { setup: ['order', 'rounds', 'players', 'teams'], live: ['order', 'players', 'teams', 'rounds', 'hist'], done: ['teams', 'rounds', 'players', 'hist'] };
  function workspace() {
    var s = D.s, st = s.draft.status, tabs = TABS[st].concat(st === 'setup' && s.trades.length ? ['hist'] : []), tab = tabs.indexOf(D.tabs[st]) >= 0 ? D.tabs[st] : tabs[0], left = tabs[0] === 'order', right = tab === 'order' ? tabs[1] : tab;
    var name = { order: t(st === 'live' ? 'tNext' : 'tOrder'), rounds: t('tRounds'), players: t('tPlayers'), teams: t('tTeams'), hist: t('tHist') }, cnt = { players: K.pool(s).length, teams: s.teams.length, hist: K.events(s).length };
    var bar = '<div class="dr-tabs" role="tablist">' + tabs.map(function (k) { return '<button type="button" role="tab" class="dr-tab-' + k + (k === right ? ' dr-tab-r' : '') + '" data-dr="tab" data-v="' + k + '" aria-selected="' + (k === tab) + '">' + esc(name[k]) + (cnt[k] ? ' <i>' + cnt[k] + '</i>' : '') + '</button>'; }).join('') + '</div>';
    var view = { rounds: roundsView, players: playersView, teams: teamsView, hist: histView }[right]();
    return (st === 'live' ? liveBar() : st === 'done' ? '<p class="dr-facts"><span>' + esc(t('doneP')) + '</span></p>' : facts()) +
      '<div class="dr-ws' + (left ? '' : ' dr-one') + '" data-tab="' + tab + '">' + (left ? '<section class="dr-pane dr-left-p"><h2 class="dr-ph">' + esc(name.order) + '</h2>' + (st === 'live' ? nextView() : orderView()) + '</section>' : '') + '<section class="dr-pane dr-right-p">' + bar + view + '</section></div>';
  }
  /* The captain (the owner of the team, always flagged) and the protected players: on their team before the first pick. */
  var heldOf = function (tm) { return K.roster(D.s, tm.id); };
  var capOf = function (tm) { return heldOf(tm).filter(function (p) { return p.hold === 'captain'; })[0]; };
  var capless = function () { return D.s.teams.filter(function (tm) { return !capOf(tm); }); };
  var tagOf = function (p) { return p.hold ? ' <i class="dr-tag dr-tag-' + p.hold + '">' + esc(t('h_' + p.hold)) + '</i>' : ''; };
  var whoBtn = function (p, tag) { return '<button type="button" class="dr-who" data-dr="who" data-id="' + p.id + '">' + esc(p.name) + (p.pos === 'g' ? ' (G)' : '') + (tag ? tagOf(p) : '') + '</button>'; };
  /* An open team: one line per player, one per pick to come, each with its trade (owner, 2026-12-26: captains use them as bargaining chips). */
  function teamRows(tm, list) {
    var done = D.s.draft.status === 'done', ks = done ? [] : openOf(tm.id), go = function (attr, what) { return done ? '' : btn('trade-new', t('tradeIt'), 'ta-ghost', ' data-team="' + tm.id + '" ' + attr + ' aria-label="' + esc(t('tradeIt') + ' : ' + what) + '"' + noTrade(tm.id)); };
    return '<div class="dr-two"><ul>' + (list.length ? list.map(function (p) {
      return '<li><span class="dr-n1">' + (done ? esc(p.name) + (p.pos === 'g' ? ' (G)' : '') + tagOf(p) : whoBtn(p, true)) + '</span><span class="num">' + esc(money(p.salary)) + '</span>' + (p.hold === 'captain' ? '<span></span>' : go('data-person="' + p.id + '"', p.name)) + '</li>';
    }).join('') : '<li class="note">' + esc(t('noPlayers')) + '</li>') + '</ul>' + (ks.length ? '<ul>' + ks.map(function (k) { return '<li><span class="dr-n1">' + esc(slotTxt(k)) + '</span>' + go('data-id="' + k.id + '"', slotTxt(k)) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  var slotTxt = function (k) { return t('slotShort', { r: k.round, n: k.no }) + (k.orig_team ? ' (' + t('via', { t: teamBy(k.orig_team).name }) + ')' : ''); };
  /* The teams: one line each; a line opens to show the players and the picks. */
  function teamsView() {
    var s = D.s, st = s.draft.status, r = s.rules, setup = st === 'setup';
    if (!s.teams.length) return '<div class="dr-empty"><p>' + esc(t('noTeams')) + '</p><p><a class="ta-btn ta-btn-sm" href="' + esc(C.teamsHref) + '">' + esc(t('prepTeams')) + '</a></p></div>';
    var of = function (n, max) { return n + (max == null ? '' : '<small>/' + max + '</small>'); };
    return '<div class="dr-scroll" data-dr-scroll="teams"><table class="dr-tbl dr-teams"><thead><tr><th>' + esc(t('c_team')) + '</th><th>' + esc(t('h_captain')) + '</th>' + (setup ? '<th class="dr-xs">' + esc(t('c_prot')) + '</th>' : '') + '<th class="num dr-xs" title="' + esc(t('m')) + '">' + esc(t('sx_m')) + '</th><th class="num dr-xs" title="' + esc(t('f')) + '">' + esc(t('sx_f')) + '</th><th class="num dr-xs" title="' + esc(t('g')) + '">G</th><th class="num">' + esc(t('c_pay')) + '</th>' + (s.cap != null ? '<th class="num dr-xs">' + esc(t('c_left')) + '</th>' : '') + (st === 'live' ? '<th class="num dr-xs">' + esc(t('c_todo')) + '</th>' : '') + '</tr></thead><tbody>' + s.teams.map(function (tm) {
      var list = heldOf(tm), n = K.count(list), pay = K.payroll(list), cap = capOf(tm), open = !!D.openTeam[tm.id], prot = list.filter(function (p) { return p.hold === 'protected'; }), room = s.cap == null ? null : Math.round((s.cap - pay.total) * 100) / 100, cols = 6 + (setup ? 1 : 0) + (s.cap != null ? 1 : 0) + (st === 'live' ? 1 : 0);
      var addProt = btn('place-new', t('addProt'), 'ta-ghost', ' data-team="' + tm.id + '" data-hold="protected"');
      return '<tr data-team="' + tm.id + '"><td><button type="button" class="dr-open" data-dr="tm-open" data-id="' + tm.id + '" aria-expanded="' + open + '" title="' + esc(t('openTm', { t: tm.name })) + '"><i>' + (open ? '▾' : '▸') + '</i>' + crest(tm) + '<b>' + esc(tm.name) + '</b></button></td><td>' + (cap ? whoBtn(cap) : st === 'done' ? '—' : btn('place-new', t('addCap'), 'ta-ghost', ' data-team="' + tm.id + '" data-hold="captain"')) + '</td>' +
        (setup ? '<td class="dr-prot dr-xs">' + (open ? '' : prot.map(function (p) { return whoBtn(p); }).join(', ')) + ' <button type="button" class="ta-x" data-dr="place-new" data-team="' + tm.id + '" data-hold="protected" title="' + esc(t('addProt')) + '" aria-label="' + esc(t('addProt') + ' : ' + tm.name) + '">+</button></td>' : '') +
        '<td class="num dr-xs">' + of(n.m, r.m) + '</td><td class="num dr-xs">' + of(n.f, r.f) + '</td><td class="num dr-xs">' + n.g + '</td><td class="num">' + esc(money(pay.total)) + '</td>' + (s.cap != null ? '<td class="num dr-xs' + (room < 0 ? ' dr-bad' : '') + '">' + esc(money(room)) + '</td>' : '') + (st === 'live' ? '<td class="num dr-xs">' + openOf(tm.id).length + '</td>' : '') + '</tr>' +
        (open ? '<tr class="dr-sub"><td colspan="' + cols + '"><p class="dr-xo note">' + esc(compTxt(list) + (room == null ? '' : ' · ' + t('c_left') + ' ' + money(room))) + '</p>' + teamRows(tm, list) + (st !== 'done' ? '<p>' + addProt + '</p>' : '') + '</td></tr>' : '');
    }).join('') + '</tbody></table></div>';
  }
  /* The players: search, quick filters, a table sorted by its headers. While it runs, a line = the pick. */
  function shownPlayers() {
    var s = D.s, q = F.fold(D.q), live = s.draft.status === 'live';
    var list = (D.all && !live || s.draft.status === 'done' ? s.players.filter(function (p) { return !p.left; }) : K.pool(s)).filter(function (p) {
      return (!D.grp || (D.grp === 'nosal' ? p.salary == null : D.grp === 'nosex' ? needSex(p) : K.group(p) === D.grp)) && (!q || q.split(' ').every(function (w) { return F.fold(p.name).indexOf(w) >= 0; }));
    });
    var st = function (k) { return function (p) { return p.last && p.last[k] != null ? p.last[k] : -1; }; }, sal = function (p) { return p.salary == null ? -1 : p.salary; }, grp = function (p) { return 'mfg'.indexOf(K.group(p)); }, tm = function (p) { return p.team_id ? teamBy(p.team_id).name : ''; };
    var by = { name: K.byName, sex: function (a, b) { return grp(a) - grp(b) || K.bySalary(a, b); }, salary: function (a, b) { return sal(b) - sal(a) || K.byName(a, b); }, gp: function (a, b) { return st('gp')(b) - st('gp')(a) || K.byName(a, b); }, pts: function (a, b) { return K.points(b) - K.points(a) || K.byName(a, b); }, team: function (a, b) { return tm(a).localeCompare(tm(b), 'fr') || K.byName(a, b); } }[D.sort];
    return list.sort(function (a, b) { return by(a, b) * D.dir; });
  }
  function poolRows() {
    var s = D.s, st = s.draft.status, live = st === 'live', list = shownPlayers(), teamCol = !live && (D.all || st === 'done'), pk = live && (K.pick(s, D.fill) || K.current(s));
    return list.length ? list.map(function (p) {
      var x = p.last || {}, g = p.pos === 'g', n = function (v) { return '<td class="num dr-xs">' + (v == null ? '' : v) + '</td>'; }, a = st === 'done' ? '' : live ? 'choose' : p.team_id ? 'who' : 'player';
      return '<tr' + (a ? ' data-dr="' + a + '" data-id="' + p.id + '"' : '') + '><td>' + (a ? '<button type="button" class="dr-nm">' + esc(p.name) + '</button>' : esc(p.name)) + (teamCol ? tagOf(p) : '') + '</td><td><span class="dr-g dr-g-' + K.group(p) + '">' + esc(g ? 'G' : sexTxt(p)) + '</span></td><td class="num' + (p.salary == null ? ' im-why' : '') + '">' + esc(money(p.salary)) + '</td>' + n(x.gp) +
        (g ? '<td class="num dr-xs" colspan="2">' + (p.last ? esc(x.w + ' ' + t('winS') + ' · ' + x.l + ' ' + t('lossS')) : '') + '</td><td></td>' : n(x.g) + n(x.a) + '<td class="num">' + (x.p == null ? '' : x.p) + '</td>') + (teamCol ? '<td>' + (p.team_id ? '<span class="dr-tc">' + crest(teamBy(p.team_id)) + esc(teamBy(p.team_id).name) + '</span>' : '') + '</td>' : '') + (live ? '<td class="dr-go1"><span class="ta-btn ta-btn-sm ta-ghost">' + esc(t(pk && K.full(s, p.id, pk.team_id) ? 'isFull' : 'pick')) + '</span></td>' : '') + '</tr>';
    }).join('') : '<tr><td colspan="9" class="note">' + esc(t('noMatch')) + '</td></tr>';
  }
  function playersView() {
    var s = D.s, st = s.draft.status, live = st === 'live', base = D.all && !live || st === 'done' ? s.players.filter(function (p) { return !p.left; }) : K.pool(s), n = K.count(base);
    var chip = function (v, label, c) { return '<button type="button" class="dr-chip" data-dr="grp" data-v="' + v + '" aria-pressed="' + (D.grp === v) + '">' + esc(label) + ' <i>' + c + '</i></button>'; }, noSal = base.filter(function (p) { return p.salary == null; }).length, noSex = base.filter(needSex).length;
    var th = function (k, label, cls) { var on = D.sort === k; return '<th class="' + (cls || '') + '"' + (on ? ' aria-sort="' + ((D.dir > 0) === (k === 'name' || k === 'sex' || k === 'team') ? 'ascending' : 'descending') + '"' : '') + '><button type="button" data-dr="sort" data-v="' + k + '">' + esc(label) + (on ? (D.dir > 0 ? ' ▾' : ' ▴') : '') + '</button></th>'; };
    return '<div class="dr-bar"><input class="ctl dr-q" type="search" data-dr-q placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '" value="' + esc(D.q) + '" autocomplete="off">' + (st === 'setup' ? '<select class="ctl" data-dr-all aria-label="' + esc(t('tPlayers')) + '">' + opt('', D.all ? 1 : '', t('toDraft')) + opt('1', D.all ? 1 : '', t('everybody')) + '</select>' : '') +
      '<span class="dr-chips">' + chip('', t('all'), base.length) + chip('m', t('m'), n.m) + chip('f', t('f'), n.f) + chip('g', t('g'), n.g) + (noSal || D.grp === 'nosal' ? chip('nosal', t('fNoSal'), noSal) : '') + (noSex || D.grp === 'nosex' ? chip('nosex', t('fNoSex'), noSex) : '') + '</span>' + (st === 'done' ? '' : '<span class="dr-r">' + btn('player-new', t('addS'), 'ta-ghost', ' title="' + esc(t('addPlayer')) + '"') + (live ? '' : '<a class="ta-btn ta-btn-sm ta-ghost" href="' + esc(C.importHref) + '" title="' + esc(t('imp')) + '">' + esc(t('impS')) + '</a>') + '</span>') + '</div>' +
      '<div class="dr-scroll" data-dr-scroll="players"><table class="dr-tbl dr-players"><thead><tr>' + th('name', t('c_name')) + th('sex', t('c_sex')) + th('salary', t('c_sal'), 'num') + th('gp', t('gpS'), 'num dr-xs') + '<th class="num dr-xs">' + esc(t('gS')) + '</th><th class="num dr-xs">' + esc(t('aS')) + '</th>' + th('pts', 'PTS', 'num') + (!live && (D.all || st === 'done') ? th('team', t('c_team')) : '') + (live ? '<th></th>' : '') + '</tr></thead><tbody class="dr-pool" data-dr-pool>' + poolRows() + '</tbody></table></div>';
  }
  /* The order (owner, 2026-12-25): the teams of round 1, the number of rounds, and a direction per round. Three usual patterns, or
   * round by round. Every change is saved by itself (owner, 2026-12-31: the button "Créer l'ordre" was one step too many), so the
   * presenter's phone and another admin start with the same order. Nothing set yet: "Démarrer" saves the order shown, after a question. */
  var DIR = { same: function () { return false; }, bounce: function (q) { return q === 2; }, snake: function (q) { return q % 2 === 0; } };
  var isUp = function (o, q) { return o.mode === 'custom' ? !!o.up[q] : DIR[o.mode](q); };
  /* The pattern of n rounds: of(round) = its teams in order. When two patterns say the same so far, the first one wins:
   * a new order is a snake (owner, 2026-12-27). */
  function dirs(of, n) {
    // a round goes up when more of its pairs of teams are in the reverse order of round 1: one pick moved by hand changes nothing
    var up = {}, one = of(1);
    for (var q = 2; q <= n; q++) { var at = of(q).map(function (id) { return one.indexOf(id); }).filter(function (i) { return i >= 0; }), c = 0; at.forEach(function (x, i) { at.slice(i + 1).forEach(function (y) { c += y < x ? 1 : y > x ? -1 : 0; }); }); if (c > 0) up[q] = true; }
    return { up: up, mode: modeOf(up, n) };
  }
  function modeOf(up, n) { return ['snake', 'bounce', 'same'].filter(function (m) { for (var q = 1; q <= n; q++) if (DIR[m](q) !== !!up[q]) return false; return true; })[0] || 'custom'; }
  var lastRound = function () { return D.s.picks.reduce(function (a, k) { return Math.max(a, k.round); }, 0); };
  /* The saved order as the editor sees it, before the trades. */
  function pattern() {
    var of = function (q) { return D.s.picks.filter(function (k) { return k.round === q; }).map(function (k) { return k.orig_team || k.team_id; }); }, x = dirs(of, lastRound());
    return { ids: of(1), rounds: null, mode: x.mode, up: x.up, touched: false };
  }
  function ord() {
    var s = D.s, ids = s.teams.map(function (x) { return x.id; });
    if (!D.ord) D.ord = pattern();
    D.ord.ids = D.ord.ids.filter(function (id, i, a) { return ids.indexOf(id) >= 0 && a.indexOf(id) === i; });
    ids.forEach(function (id) { if (D.ord.ids.indexOf(id) < 0) D.ord.ids.push(id); });
    return D.ord;
  }
  /* A change in the editor: saved a moment later (ms), one save at a time, the last change wins. */
  function touch(ms) {
    var o = ord(), at = D; o.touched = true; clearTimeout(D.saveT);
    D.saveT = setTimeout(function () { if (D === at) keepOrder(); }, ms || 250); return o;
  }
  /* Saves the order shown when it is not saved yet. The answer: true = what is shown is what is saved. */
  function keepOrder() {
    var at = D, s = D.s, o = D.ord; clearTimeout(D.saveT);
    if (!s || s.draft.status !== 'setup' || !o || !o.touched) return Promise.resolve(true);
    if (D.busy) return new Promise(function (z) { setTimeout(z, 100); }).then(function () { return D === at && keepOrder(); });
    if (o.rounds !== null && !Number(o.rounds)) return Promise.resolve(false);   // the number is being typed
    var list = orderOf(o, roundsOk()), was = rowsOf(s.picks);
    if (!mayRemake(list)) { D.ord = null; draw(); return Promise.resolve(false); }
    o.touched = false;   // a change made while this one travels marks it again
    return act('order', { picks: list }).then(function (z) { if (!z || !z.ok || D !== at) return false; D.prev = was.length ? { rev: D.s.draft.rev, list: was } : null; draw(); return true; });
  }
  /* The teams that the saved order forgets (a team made after it). */
  var absent = function () { var s = D.s; return s.picks.length ? s.teams.filter(function (x) { return !s.picks.some(function (k) { return (k.orig_team || k.team_id) === x.id; }); }) : []; };
  var namesOf = function (list) { return list.map(function (x) { return x.name; }).join(', '); };
  function begin() {
    var s = D.s, o = ord(), miss = absent();
    if (o.rounds !== null && !Number(o.rounds)) o.rounds = null;
    if (!s.picks.length && !o.touched) { if (!window.confirm(t('startFresh', { o: o.ids.map(function (id, i) { return (i + 1) + '. ' + teamBy(id).name; }).join('\n') }))) return; o.touched = true; }
    else if (miss.length && !o.touched && !window.confirm(t('startMiss', { t: namesOf(miss) }))) return;
    keepOrder().then(function (ok) { if (ok) act('status', { status: 'live' }); });
  }
  var roundsNow = function () { var o = ord(); return o.rounds != null ? o.rounds : lastRound() || Math.max(1, Math.ceil(K.pool(D.s).length / Math.max(1, o.ids.length))); };
  /* Left, before the draft: the teams of round 1, a list to drag; the rounds and their direction. */
  function orderView() {
    var s = D.s, o = ord(), n = s.picks.length, miss = absent();
    if (!s.teams.length) return '<div class="dr-empty"><p>' + esc(t('noTeams')) + '</p><p><a class="ta-btn ta-btn-sm" href="' + esc(C.teamsHref) + '">' + esc(t('prepTeams')) + '</a></p></div>';
    var modes = ['snake', 'bounce', 'same'].concat(o.mode === 'custom' ? ['custom'] : []);
    return '<ol class="dr-list" data-dr-drag="teams">' + o.ids.map(function (id, i) {
      var tm = teamBy(id);
      return '<li data-dg="' + id + '"><button type="button" class="dr-grip" data-dr-grip="' + i + '" title="' + esc(t('drag')) + '" aria-label="' + esc(tm.name + ' : ' + t('drag')) + '">⠿</button><span class="dr-no">' + (i + 1) + '</span>' + crest(tm) + '<b>' + esc(tm.name) + '</b></li>';
    }).join('') + '</ol><div class="dr-form"><label>' + esc(t('rounds')) + ' <input class="ctl" inputmode="numeric" data-dr-rounds value="' + esc(roundsNow()) + '"></label><label class="dr-grow">' + esc(t('mode')) + ' <select class="ctl" data-dr-mode>' + modes.map(function (m) { return opt(m, o.mode, t(m)); }).join('') + '</select></label></div>' +
      '<div class="dr-form">' + btn('random', t('random'), 'ta-ghost') + '</div><p class="note dr-osave" role="status">' + (o.touched ? '…' : n ? '✓ ' + esc(t('ordSaved')) + (D.prev && D.prev.rev === s.draft.rev ? ' <button type="button" class="lnk" data-dr="ord-undo">' + esc(t('ordUndo')) + '</button>' : '') : esc(t('ordAuto')) + ' ' + fitTxt(roundsOk() * o.ids.length)) + '</p>' +
      (miss.length && !o.touched ? '<p class="note"><span class="im-why">' + esc(t('ordMiss', { t: namesOf(miss) })) + '</span> <button type="button" class="lnk" data-dr="ord-add">' + esc(t('ordAdd')) + '</button></p>' : '');
  }
  /* Right: one row per round. Nothing set yet: a preview (tap a round to turn it). The saved order can be corrected pick by pick, which is rare. */
  function roundsView() {
    var s = D.s, st = s.draft.status, dirty = st === 'setup' && (!s.picks.length || ord().touched);
    if (!s.teams.length) return '<div class="dr-empty"><p>' + esc(t('noTeams')) + '</p></div>';
    return '<div class="dr-scroll" data-dr-scroll="rounds">' + (dirty ? '<p class="dr-hint">' + esc(t('prevP')) + (s.picks.length ? '' : ' <button type="button" class="lnk" data-dr="make">' + esc(t('make')) + '</button>') + '</p>' + preview() : (st === 'done' ? '' : '<p class="dr-hint">' + esc(t(st === 'setup' ? 'roundsHow' : 'roundsHowL')) + '</p>') + board(st !== 'done')) + '</div>';
  }
  /* The new order with the trades already made: the same rule as the server (a pick = its round and the team that had it first). */
  function kept(list) {
    var free = D.s.picks.slice(), rows = list.map(function (w) { for (var i = 0; i < free.length; i++) if (free[i].round === w.round && (free[i].orig_team || free[i].team_id) === w.team_id) return free.splice(i, 1)[0]; return w; });
    return { rows: rows, lost: free.filter(function (k) { return k.orig_team; }).length };
  }
  var askRemake = function (list) { var n = D.s.picks.some(function (k) { return k.orig_team; }) ? kept(list).lost : -1; return !D.s.picks.length || window.confirm(t('confirmRemake') + (n < 0 ? '' : n ? t('loseTr', { n: n }) : t('keepTr'))); };
  /* A change of the list takes the place of the saved order without a question, except when something made by hand would be lost. */
  function mayRemake(list) {
    if (!D.s.picks.length) return true;
    var key = function (k) { return k.round + ':' + (k.orig_team || k.team_id); }, hand = orderOf(pattern(), lastRound()).map(key).join() !== D.s.picks.map(key).join(), lost = kept(list).lost;
    return !(hand || lost) || window.confirm(t('confirmRemake') + (hand ? t('handLost') : '') + (lost ? t('loseTr', { n: lost }) : ''));
  }
  function preview() {
    var o = ord(), list = kept(orderOf(o, roundsOk())).rows, no = 0;
    return '<div class="dr-prev">' + Array.apply(null, Array(roundsOk())).map(function (z, i) {
      var q = i + 1, up = isUp(o, q), name = t('round', { n: q }), dir = name + ' · ' + t(up ? 'dirUp' : 'dirDown');
      return '<div class="dr-prow">' + (q === 1 ? '<span class="dr-dir" title="' + esc(dir) + '">' + esc(name) + ' ↓</span>' : '<button type="button" class="dr-dir' + (up ? ' dr-up' : '') + '" data-dr="flip" data-q="' + q + '" title="' + esc(dir + '. ' + t('flip', { n: q })) + '">' + esc(name) + ' ' + (up ? '↑' : '↓') + '</button>') +
        '<ol>' + list.slice(i * o.ids.length, q * o.ids.length).map(function (k) { var tm = teamBy(k.team_id); no++; return '<li style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '" title="' + esc(tm.name + (k.orig_team ? ' (' + t('via', { t: teamBy(k.orig_team).name }) + ')' : '')) + '"><i>' + no + '</i> ' + esc(tm.abb) + (k.orig_team ? '<em>⇄</em>' : '') + '</li>'; }).join('') + '</ol></div>';
    }).join('') + '</div>';
  }
  /* Change the saved order while preparing: the whole list goes again (no pick is made yet); each pick keeps its id, so a trade follows it. */
  var rowsOf = function (list) { return list.map(function (k) { return { round: k.round, team_id: k.team_id, id: k.id }; }); };
  var saveOrder = function (list) { return act('order', { picks: rowsOf(list) }); };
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
    return '<p class="note">' + esc(t('ordFileHow')) + ' ' + esc(t('ordTplP')) + '</p><p class="ta-btns">' + btn('ord-tpl', t('ordTpl'), 'ta-ghost') + '<label class="ta-btn ta-btn-sm ta-ghost im-pick">' + esc(t('file')) + '<input type="file" accept=".xlsx,.xlsm,.csv,.txt" data-dr-file></label></p>' +
      '<div class="dr-ofile-in"><textarea class="ctl" rows="4" data-dr-paste aria-label="' + esc(t('ordFile')) + '"></textarea>' + btn('ord-read', t('read'), 'ta-ghost') + '</div>' + body;
  }
  var orderOf = function (o, rounds) { var out = []; for (var q = 1; q <= rounds; q++) (isUp(o, q) ? o.ids.slice().reverse() : o.ids).forEach(function (tid) { out.push({ round: q, team_id: tid }); }); return out; };
  var roundsOk = function () { return Math.min(99, Math.max(1, Math.floor(Number(roundsNow())) || 1)); };
  function save(bytes, name, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  function orderTemplate() {
    var s = D.s, list = s.picks.length ? s.picks : orderOf(ord(), roundsOk()), names = s.teams.map(function (x) { return x.name; }), short = names.join(',').length < 250 && !names.some(function (x) { return x.indexOf(',') >= 0; });
    save(F.xlsx([{ name: 'Ordre', rows: [['RONDE', 'CHOIX', 'EQUIPE']].concat(list.map(function (k, i) { return [k.round, i + 1, teamBy(k.team_id).name]; })), widths: [10, 10, 34], choices: short ? { 2: names } : {} }]), 'modele-ordre-' + C.league.slug + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function useOrderSheets(sheets) {
    var best = null; sheets.forEach(function (x) { var r = F.order(x.grid, D.s.teams), ok = r.picks.filter(function (k) { return k.team; }).length; if (!best || ok > best.ok) best = { ok: ok, res: r }; });
    D.file = { res: best ? best.res : { picks: [], unknown: [] }, map: {} }; draw();
  }
  /* The saved order: the same rows as the preview. A pick made shows its player. edit: a tap corrects it; before the draft, the mouse drags it. */
  function board(edit) {
    var s = D.s, rounds = {}, keys = [], setup = s.draft.status === 'setup'; s.picks.forEach(function (k) { if (!rounds[k.round]) { rounds[k.round] = []; keys.push(k.round); } rounds[k.round].push(k); });
    return '<div class="dr-prev dr-board"' + (edit && setup ? ' data-dr-drag="picks"' : '') + '>' + keys.map(function (r) {
      return '<div class="dr-prow" data-r="' + r + '"><span class="dr-dir">' + esc(t('round', { n: r })) + (edit && setup && rounds[r].length > 1 ? ' <button type="button" class="ta-x" data-dr="round-rev" data-r="' + r + '" title="' + esc(t('roundRev', { n: r })) + '" aria-label="' + esc(t('roundRev', { n: r })) + '">⇄</button>' : '') + '</span><ol>' + rounds[r].map(function (k) {
        var tm = teamBy(k.team_id), p = K.player(s, k.person_id), tag = edit ? 'button' : 'span', full = tm.name + (k.orig_team ? ' (' + t('via', { t: teamBy(k.orig_team).name }) + ')' : '') + (p ? ' : ' + p.name : k.passed ? ' : ' + t('passed') : '');
        return '<li class="' + (k.id === s.draft.current && s.draft.status === 'live' ? 'dr-cur' : '') + (K.used(k) ? ' dr-used' : '') + '" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '"' + (edit && setup ? ' data-dg="' + k.id + '"' : '') + ' title="' + esc(full) + '"><' + tag + (edit ? ' type="button" data-dr="slot" data-id="' + k.id + '"' : '') + '><span><i>' + k.no + '</i> ' + esc(tm.abb) + (k.orig_team ? '<em>⇄</em>' : '') + '</span>' + (p || k.passed ? '<small>' + esc(p ? p.name : t('passed')) + '</small>' : '') + '</' + tag + '></li>';
      }).join('') + (edit && setup ? '<li class="dr-add"><button type="button" data-dr="slot-new" data-r="' + r + '" title="' + esc(t('addSlot')) + '" aria-label="' + esc(t('round', { n: r }) + ' : ' + t('addSlot')) + '">+</button></li>' : '') + '</ol></div>';
    }).join('') + '</div>' + (edit && setup ? '<p>' + btn('round-add', t('addRound'), 'ta-ghost') + '</p>' : '');
  }
  /* The next round: round 1 as it was before the trades, in the direction that the pattern gives. */
  function nextRound() {
    var s = D.s, of = function (r) { return s.picks.filter(function (k) { return k.round === r; }).map(function (k) { return k.orig_team || k.team_id; }).filter(function (id, i, a) { return a.indexOf(id) === i; }); };
    var one = of(1), n = lastRound(), x = dirs(of, n);
    s.teams.forEach(function (tm) { if (one.indexOf(tm.id) < 0) one.push(tm.id); });
    return (x.mode === 'custom' ? x.up[n] : DIR[x.mode](n + 1)) ? one.reverse() : one;
  }
  function optionsPanel() {
    var d = D.s.draft;
    return '<div class="dr-gen"><label class="ta-switch"><input type="checkbox" data-dr-clk' + (d.pick_seconds ? ' checked' : '') + '> ' + esc(t('clockOn')) + '</label><label class="ta-inline">' + esc(t('clock')) + ' <input class="ctl ta-sm" inputmode="numeric" data-dr-sec value="' + (d.pick_seconds || 120) + '"' + (d.pick_seconds ? '' : ' disabled') + '></label><label class="ta-switch"><input type="checkbox" data-dr-sal' + (d.show_salary ? ' checked' : '') + '> ' + esc(t('salScreen')) + '</label><label class="ta-switch"><input type="checkbox" data-dr-cap' + (d.picks_on ? ' checked' : '') + '> ' + esc(t('picksOn')) + '</label>' + '<label class="ta-inline" title="' + esc(t('maxTrP')) + '">' + esc(t('maxTr')) + ' <input class="ctl ta-sm" inputmode="numeric" data-dr-max value="' + (D.s.max_trades == null ? '' : D.s.max_trades) + '"></label>' + (D.s.season.practice ? '' : '<label class="ta-switch"><input type="checkbox" data-dr-pub' + (d.public ? ' checked' : '') + '> ' + esc(t('pubOn', { u: hostOf() })) + '</label>') + btn('options', t('save'), 'ta-ghost') + '</div><p class="note">' + esc(t('clockNote') + ' ' + t('maxTr') + ' : ' + t('maxTrP').charAt(0).toLowerCase() + t('maxTrP').slice(1) + (D.s.season.practice ? ' ' + t('pracPub') : '')) + '</p>';
  }
  /* One logo and one background per season, shown on the pages of all its drafts. */
  function artPanel() {
    var a = D.s.art || {}, one = function (k) { return window.LDImages.field('dr-' + k, a[k], { kind: k, label: t(k === 'bg' ? 'artBg' : 'artLogo'), src: a[k] ? L.logoSrc(a[k]) : '' }); };
    return '<div class="dr-art">' + one('logo') + one('bg') + '<p>' + btn('art', t('save'), 'ta-ghost') + '</p></div><p class="note">' + esc(t('artNote', { s: D.s.season.name })) + '</p>';
  }
  /* The address for everybody (draft.ldhml.com; /draft/ where the tools have one address), and the links that open one page at once. */
  var baseOf = function () { return C.draftUrl || location.origin + '/draft/'; }, hostOf = function () { return baseOf().replace(/^https?:\/\/|\/$/g, ''); };
  /* The presenter's link names its season: whoever opens it, on any device, gets this draft and not the one of another season (owner, 2026-12-31). */
  var linkOf = function (kind) { if (kind === 'host') return location.origin + location.pathname + C.hostHref.replace('#/', '#/saison/' + C.season.id + '/'); return baseOf() + '#' + (kind === 'captain' ? D.keys.code : D.s.draft.public && !D.s.season.practice ? 'ecran-' + C.league.slug : D.keys.screen); };
  function copyCode() {
    var v = t('codeMsg', { d: C.league.name, u: linkOf('captain'), c: D.keys.code }), ok = function () { D.msg = { text: t('codeOk') }; if (!D.dlg) draw(); };
    if (navigator.clipboard) navigator.clipboard.writeText(v).then(ok, function () { window.prompt(t('copyLink'), v); }); else window.prompt(t('copyLink'), v);
  }
  function linksPanel() {
    var one = function (kind, h, p) { return '<li><div><b>' + esc(t(h)) + (kind === 'captain' ? ' · ' + esc(t('codeS')) + ' <span class="dr-bigcode">' + esc(D.keys.code) + '</span>' : '') + '</b><span class="note">' + esc(t(p, { u: hostOf() })) + '</span></div><span class="ta-btns"><a class="ta-btn ta-btn-sm" href="' + esc(linkOf(kind)) + '" target="_blank" rel="noopener">' + esc(t('open')) + '</a>' + btn('copy-link', t(D.copied === kind ? 'copiedLink' : 'copyLink'), 'ta-ghost', ' data-kind="' + kind + '"') + '</span></li>'; };
    return '<ul class="dr-links">' + one('screen', 'screen', 'screenP') + one('captain', 'capt', 'captP') + one('host', 'hostB', 'hostLinkP') + '</ul><p class="note">' + esc(t('private')) + ' <button type="button" class="lnk ta-linkbtn" data-dr="code">' + esc(t('renew')) + '</button></p>';
  }

  /* ---------- live ---------- */
  /* A trade made during the draft (owner, 2026-12-26): it stays on the screens and the clock is stopped until the admin clicks to go
   * on, in this window or, when it was closed, in the action bar. The server keeps it, so every admin page shows it. */
  var heldTrade = function () { var a = D.s && D.s.draft.status === 'live' && D.s.draft.announce; return a && a.hold ? K.one(D.s.trades, a.trade) : null; };
  function goBtns(cls) {   // the first one is the likely one: a full clock for a new team on the clock, else the time that was left
    var s = D.s, x = heldTrade(), cur = K.current(s), left = K.clock(s, D.got); if (left == null) return btn('go-on', t('go'), cls, ' data-first');
    var moved = x.a_slots.concat(x.b_slots).indexOf(cur.id) >= 0, full = function (first) { return btn('go-on', t('goFull', { v: K.mmss(s.draft.pick_seconds) }), first ? cls : 'ta-ghost', ' data-clock="full"' + (first ? ' data-first' : '')); }, rest = function (first) { return btn('go-on', t('goLeft', { v: K.mmss(left) }), first ? cls : 'ta-ghost', ' data-clock="left"' + (first ? ' data-first' : '')); };
    return left === s.draft.pick_seconds ? full(true) : moved ? rest(false) + full(true) : full(false) + rest(true);
  }
  /* A trade, one side under the other, one line for each thing: the window, and the presenter's page before and after it is announced. */
  var tradeCards = function (x) { return '<div class="dr-hold">' + K.trade(D.s, x).map(function (g) { return '<div class="dr-conf" style="--tc:' + L.colorVar(C.league.slug, g.team.abb) + '">' + crest(g.team, '') + '<p><span>' + esc(t('gives', { t: g.team.name })) + '</span>' + (g.players.map(function (p) { return p.name; }).concat(g.slots.map(function (k) { return k.orig_team === g.team.id ? t('slotShort', { r: k.round, n: k.no }) : slotTxt(k); })).map(function (v) { return '<strong>' + esc(v) + '</strong>'; }).join('') || '<strong>' + esc(t('nothing')) + '</strong>') + '</p></div>'; }).join('') + '</div>'; };
  function holdDialog() {
    var s = D.s, x = heldTrade(), cur = !s.draft.reveal && K.current(s), left = K.clock(s, D.got), moved = cur && x.a_slots.concat(x.b_slots).indexOf(cur.id) >= 0;
    return modal(t('holdH'), tradeCards(x) +
      '<p>' + esc(t('holdP')) + '</p>' + (cur ? '<p><b>' + esc(t(moved ? 'holdMoved' : 'holdSame', { t: teamBy(cur.team_id).name, r: cur.round, n: cur.no })) + '</b>' + (left == null ? '' : ' ' + esc(t('holdClock', { v: K.mmss(left) }))) + '</p>' : '') +
      '<div class="ta-modal-f"><button type="button" class="ta-del dr-left" data-dr="trade-undo" data-id="' + x.id + '">' + esc(t('undoTrade')) + '</button>' + goBtns('') + '</div>', '');
  }
  /* The pick a captain sent (owner, 2026-12-27): checked with them, then presented with one click. The rules are shown, never a block. */
  function pickIssues(p, tm, slot) { var m = {}; m[p.id] = tm.id; return K.after(D.s, m, {}, slot).filter(function (y) { return y.team.id === tm.id; })[0]; }
  var issueBox = function (tm, bad) { return '<div class="dr-warn" role="alert"><p><b>' + esc(t('warnH', { t: tm.name })) + '</b></p><ul>' + bad.issues.map(function (y) { return '<li>' + esc(issueTxt(y)) + '</li>'; }).join('') + '</ul></div>'; };
  function sentCard(tm) {
    var s = D.s, x = s.draft.sub, p = x && K.player(s, x.person_id); if (!p) return '';
    var then = K.roster(s, tm.id).concat([p]), after = K.payroll(then), bad = pickIssues(p, tm, x.pick);
    return '<section class="dr-sent" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '" role="status">' + crest(tm, '') + '<div class="dr-sent-t"><span>' + esc(t('sentH', { t: tm.name })) + '</span><strong>' + esc(p.name) + '</strong><span>' + esc([posTxt(p), sexTxt(p), money(p.salary)].join(' · ')) + '</span><span class="note">' + esc(t('payAfter', { v: money(after.total) }) + (s.cap != null ? ' / ' + money(s.cap) : '') + ' · ' + compTxt(then)) + '</span></div>' +
      '<div class="dr-acts">' + btn('refuse', t('refuse'), 'ta-ghost') + btn('present', t(bad ? 'presentAny' : 'present'), 'dr-show', ' data-id="' + p.id + '" data-pick="' + x.pick + '"') + '</div>' +
      (bad ? issueBox(tm, bad) : '') + '</section>';
  }
  /* ---------- the presenter's page (owner, 2026-12-27) ----------
   * For the phone of the person on the stage, with the same data and the same steps as the full page: the team on the clock, the pick they sent,
   * and one big button at the bottom ("Présenter", then "Prochain choix"). No pick came in: a search, then the same button. */
  var atEnd = function () { return !K.current(D.s) && D.s.picks.some(function (k) { return !K.used(k); }); };   // turns are left, and no player for them
  /* The player a team picks, before and after "Présenter" (owner, 2026-12-31: "the player stats like we do on the big display view", "the team that
   * player was on last season", "data for the presenter to entertain"): the numbers of the big screen, the last team, then what one can say aloud. */
  var many = function (k, n) { return t(k, { n: n }).replace('(s)', n > 1 ? 's' : ''); };
  function talkTxt(x) {
    var day = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString(C.lang === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'short' }); }, tail = function () { return ' ' + t('vs', { t: x.opp }) + ' (' + (x.po ? t('inPo') + ', ' : '') + day(x.day) + ')'; };
    if (x.k === 'back') return '';
    if (x.k === 'mates') return (x.more ? x.names.join(', ') + ' ' + many('tk_more', x.more) : x.names.join(' ' + t('and') + ' ')) + (x.team ? ' (' + t('tk_ex', { t: x.team }).replace('-', '\u2011') + ')' : '');
    if (x.k === 'best') return [x.g ? many('goals', x.g) : '', x.a ? many('assists', x.a) : ''].filter(Boolean).join(', ') + tail();
    if (x.k === 'bestG') return t('winOf', { a: x.us, b: x.them }) + tail();
    if (x.k === 'po') return [x.gp + ' ' + t('gpS'), x.g + ' ' + t('gS'), x.a + ' ' + t('nowP')].join(' · ');
    if (x.k === 'poG') return x.gp + ' ' + t('gpS') + ' · ' + x.w + ' ' + t('winS');
    return t('rankOn', { r: C.lang === 'fr' ? (x.n === 1 ? '1er' : x.n + 'e') : ['1st', '2nd', '3rd'][x.n - 1], t: x.team }) + (x.tie ? ' (' + t('tie') + ')' : '');
  }
  function hostCard(p, tm, at, warn) {
    var x = p.last, w = p.was, slug = C.league.slug, cell = function (v, k) { return '<span><b>' + esc(v == null ? '—' : v) + '</b><i>' + esc(t(k)) + '</i></span>'; }, gaa = x && p.pos === 'g' ? K.gaa(x) : null, says = P.talk(D.s, p, tm);
    var lg = x && x.league !== slug && C.leagueName ? C.leagueName(x.league) : '';
    return '<div class="dr-ht dr-hside">' + crest(tm, 'lg') + '<div><p class="dr-hslot">' + esc(at) + '</p><h1>' + esc(tm.name) + '</h1><p>' + esc(t('hostPicks')) + '</p></div></div><h2>' + esc(p.name) + '</h2>' +
      '<p class="dr-hf">' + esc([p.pos === 'g' || !p.sex ? posTxt(p) : t(p.sex === 'f' ? 'hostF' : 'hostM'), x ? (lg ? t('inLg', { l: lg }) : '') : t('noLast', { s: D.s.stats_season })].filter(Boolean).join(x ? ' · ' : '\n')) + '</p>' +
      '<div class="dr-hnum">' + (!x ? '' : cell(x.gp, 'gpS') + (p.pos === 'g' ? cell(x.w, 'winS') + cell(x.l, 'lossS') + cell(gaa == null ? null : gaa.toFixed(2), 'gaaS') : cell(x.g, 'gS') + cell(x.a, 'nowP') + cell(x.p, 'ptsS'))) + (p.rank ? cell(p.rank, 'rkS') : '') + cell(p.salary == null ? null : money(p.salary), 'salS') + '</div>' + (warn || '') +
      (w ? '<div class="dr-hwas">' + L.crest({ abb: w.abb, logo: w.logo }, w.league, '') + '<p><small>' + esc([w.season, w.lg].filter(Boolean).join(' · ')) + '</small><b>' + esc(w.name) + '</b></p></div>' : '') +
      (says.length ? '<ul class="dr-hsay">' + says.map(function (y) { var v = talkTxt(y); return '<li>' + (v ? '<i>' + esc(t('tk_' + y.k)) + '</i> ' + esc(v) : '<b>' + esc(t('tk_' + y.k, y)) + '</b>') + '</li>'; }).join('') + '</ul>' : '') +
      (p.more ? '<button type="button" class="dr-hmore" data-dr="host-card" data-id="' + p.id + '">' + esc(t('card')) + '</button>' : '');
  }
  /* The card of the captains' view, over the page. It is outside of the page, so a refresh does not close it; the phone's Back button does. */
  var sheet = null;
  function closeSheet(back) { if (!sheet) return; var x = sheet; sheet = null; x.remove(); if (back !== true && history.state && history.state.card) history.back(); }
  function openSheet(p) {
    closeSheet(true); var box = sheet = document.createElement('div'); box.className = 'dr-hcard';
    box.innerHTML = '<section role="dialog" aria-modal="true" tabindex="-1" aria-label="' + esc(t('cardOf', { n: p.name })) + '"><header><h2>' + esc(p.name) + '</h2><button type="button" data-x aria-label="' + esc(t('close')) + '">✕</button></header><div></div></section>';
    var fill = function () { if (sheet === box) box.querySelector('section > div').innerHTML = P.card(p, C.league.slug, C.lang); };
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-x]')) closeSheet(); });
    document.body.appendChild(box); history.pushState({ card: p.id }, ''); box.firstChild.focus({ preventScroll: true }); if (!P.ready()) P.load(fill); fill();
  }
  window.addEventListener('popstate', function () { closeSheet(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  /* The file of the stats, for what one can say: asked when the page opens, again each minute when it did not come. The page never waits for it. */
  var statsAt = 0;
  function hostStats() { if (P.ready() || Date.now() - statsAt < 60000) return; statsAt = Date.now(); P.load(function () { if (window.document && C.host && P.ready() && !D.busy) draw(); }); }
  var skipped = function () { return D.s.picks.filter(function (k) { return k.passed && !k.person_id; }); };
  function hostPage() {
    hostStats();
    var s = D.s, d = s.draft, cur = K.current(s), rev = K.pick(s, d.reveal), held = heldTrade(), live = d.status === 'live', k = live && (rev || cur), tm = k && teamBy(k.team_id), mid = '', foot = '', small = '', team = '', at = k ? t('round', { n: k.round }) + ' · ' + t('hostNo', { n: k.no }) : '';
    if (D.hp && (!cur || rev || D.hp.pick !== cur.id || (K.player(s, D.hp.person) || {}).team_id)) D.hp = null;   // the draft went on
    if (D.choose && (!cur || rev || !live || held)) D.choose = false;
    if (D.ht && (!cur || rev || !live || held || D.ht.pick !== cur.id || D.ht.a !== cur.team_id)) D.ht = null;   // a trade is made on the turn of a team: the turn is over
    var link = function (a, label, extra) { return '<button type="button" class="dr-hl" data-dr="' + a + '"' + (extra || '') + '>' + esc(label) + '</button>'; }, big = function (a, label, extra, cls) { return '<button type="button" class="dr-hb' + (cls || '') + '" data-dr="' + a + '"' + (extra || '') + '>' + esc(label) + '</button>'; };
    var swap = tm ? link('host-trade', t(K.canTrade(s, tm.id) ? 'trade' : 'trMaxH'), noTrade(tm.id)) + link('pass', t('hostSkip')) : '';
    // a turn that was skipped (owner, 2027-01-01: "a fallback in case something unexpected happens") stays in sight until it is taken again: it is then the turn of that team
    var skips = skipped().map(function (x) { return '<p class="dr-hskip"><span>' + esc(t('skipped')) + ' : <b>' + esc(teamBy(x.team_id).name) + '</b> · ' + esc(t('round', { n: x.round })) + '</span>' + link('retake', t('skipBack'), ' data-id="' + x.id + '"') + '</p>'; }).join('');
    if (tm) { var c = K.roster(s, tm.id).filter(function (p) { return p.hold === 'captain'; })[0]; team = '<div class="dr-ht"><p class="dr-hslot">' + esc(at) + '</p>' + crest(tm, 'lg') + '<h1>' + esc(tm.name) + '</h1>' + (c && !rev ? '<p>' + esc(t('hostCap', { n: c.name })) + '</p>' : '') + '</div>'; }
    if (D.choose) return hostHead() + '<div class="dr-hsearch dr-hstick"><p class="dr-hslot">' + esc(tm.name + ' · ' + at) + '</p><input class="ctl" type="search" data-dr-q placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '" value="' + esc(D.q) + '" autocomplete="off"><span class="dr-chips">' + [['', 'all'], ['m', 'm'], ['f', 'f'], ['g', 'g']].map(function (x) { return '<button type="button" class="dr-chip" data-dr="grp" data-v="' + x[0] + '" aria-pressed="' + (D.grp === x[0]) + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</span></div>' +
      '<div class="dr-hlist" data-dr-scroll="host" data-dr-pool>' + hostRows() + '</div><footer class="dr-hfoot">' + big('host-back', t('hostBack'), '', ' dr-hq') + '</footer></div>';
    if (D.ht) return hostHead() + hostTrade(at, big) + '</div>';
    if (held) {
      mid = '<p class="dr-hk">' + esc(t('holdOn')) + '</p>' + tradeCards(held); team = '';
      foot = '<div class="dr-hgo">' + goBtns('') + '</div>'; small = link('trade-undo', t('undoTrade'), ' data-id="' + held.id + '"');
      if (cur && !rev && held.a_slots.concat(held.b_slots).indexOf(cur.id) >= 0) mid += '<p class="dr-hw">' + esc(t('holdMoved', { t: tm.name, r: cur.round, n: cur.no })) + '</p>';
    } else if (rev && rev.person_id) {
      var rp = K.player(s, rev.person_id) || { name: '?', pos: 's', salary: null };
      mid = '<p class="dr-hk dr-hon">● ' + esc(t('hostOn')) + '</p>' + hostCard(rp, tm, at); small = link('undo', t('undoThis'), ' data-id="' + rev.id + '"'); foot = big('next', t(cur ? 'next' : 'go'));
    } else if (live && cur) {
      var sub = d.sub, p = K.player(s, D.hp ? D.hp.person : sub && sub.person_id), bad = p && pickIssues(p, tm, cur.id);
      if (p) {
        mid = hostCard(p, tm, at, bad ? issueBox(tm, bad) : ''); foot = big('present', t(bad ? 'presentAny' : 'present'), ' data-id="' + p.id + '" data-pick="' + cur.id + '"', ' dr-hgreen');
        small = link('host-choose', t('hostOther')) + (D.hp ? link('host-clear', t('hostUndoSel')) : link('refuse', t('refuse'))) + swap;
      } else { mid = team + '<p class="dr-hw">' + esc(t(d.picks_on ? 'hostWait' : 'hostAsk')) + '</p>' + skips; foot = big('host-choose', t('hostPick'), '', ' dr-hq'); small = swap; }
    } else if (live) { mid = '<h2>' + esc(t(atEnd() ? 'noneLeft' : 'last')) + '</h2>' + skips; foot = big('finish', t('finish')); }
    else if (d.status === 'setup') { mid = '<h2>' + esc(t('hostSoon')) + '</h2>'; foot = big('start', t('startS'), s.teams.length ? '' : ' disabled'); }
    else { mid = '<h2>' + esc(t('hostDone')) + '</h2>'; small = '<a class="dr-hl" href="' + esc(C.draftHref) + '">' + esc(t('hostOut')) + '</a>'; }
    if (!tm) mid = '<p class="dr-hslot">' + esc(C.league.name) + '</p>' + mid;
    return hostHead() + '<div class="dr-hmid"' + (tm ? ' style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '"' : '') + '>' + mid + '</div>' +
      (small || foot ? '<footer class="dr-hfoot">' + (small ? '<p class="dr-hsmall">' + small + '</p>' : '') + foot + '</footer>' : '') + '</div>';   // the small buttons stay in sight too
  }
  /* A trade from the phone (owner, 2026-12-28): only on the turn of a team, and that team is one side of it, so there is little to enter. One question
   * per page: with whom, what the team gives, what the other one gives, then the whole trade to read before it is announced. It then holds on the
   * screens like a trade made on the full page ("held" above). */
  function hostTrade(at, big) {
    var s = D.s, g = D.ht, side = g.step === 2 ? 'b' : 'a', tm = teamBy(g.step === 2 ? g.b : g.a), x = tradeOf(g), n = x[side + '_players'].length + x[side + '_slots'].length, body = '', go = '';
    var row = function (kind, id, name, info, end) { return '<button type="button" class="dr-htk" data-dr="ht-tick" data-kind="' + side + '_' + kind + '" data-id="' + id + '" aria-pressed="' + !!g[side + '_' + kind][id] + '"><i aria-hidden="true"></i><b>' + name + '</b><span>' + esc(info) + '</span><em>' + esc(end) + '</em></button>'; };
    if (g.step === 0) body = s.teams.filter(function (o) { return o.id !== g.a; }).map(function (o) { return '<button type="button" class="dr-hto" data-dr="ht-team" data-id="' + o.id + '"' + noTrade(o.id) + '>' + crest(o, '') + '<b>' + esc(o.name) + (K.canTrade(s, o.id) ? '' : ' <i class="dr-hno">' + esc(t('trMax')) + '</i>') + '</b></button>'; }).join('');
    else if (g.step < 3) {
      var r = K.tradable(s, tm.id), ks = openOf(tm.id), ask = x.a_players.length + x.a_slots.length, ok = side === 'a' ? n > 0 : n === ask;
      body = (r.length ? '<h3>' + esc(t('players')) + '</h3>' + r.map(function (p) { return row('players', p.id, esc(p.name) + tagOf(p), p.pos === 'g' ? 'G' : sexTxt(p), money(p.salary)); }).join('') : '') +
        (ks.length ? '<h3>' + esc(t('slots')) + '</h3>' + ks.map(function (k) { return row('slots', k.id, esc(slotTxt(k)), '', k.id === g.pick ? t('htNow') : ''); }).join('') : '') || '<p class="note">' + esc(t('noPlayers')) + '</p>';
      go = big('ht-next', t('htNext') + (side === 'b' ? ' (' + n + '/' + ask + ')' : n ? ' (' + n + ')' : ''), ok ? '' : ' disabled');   // as many on each side: the button waits for it
    } else {
      var bad = tradeIssues(g), stop = K.tooMany(s, tradeMoves(g)[0]).length > 0;
      body = tradeCards(x) + bad.map(function (y) { return issueBox(y.team, y); }).join('') + (stop ? '<p class="dr-hw">' + esc(t('htSteps')) + '</p>' : '');
      go = big('ht-go', t('htGo'), stop ? ' disabled' : '', ' dr-hgreen');
    }
    return '<div class="dr-htop dr-hstick"><p class="dr-hslot">' + esc(g.step === 2 ? t('htEven', { n: x.a_players.length + x.a_slots.length }) : t('trade') + ' · ' + at) + '</p><h2>' + (g.step === 1 || g.step === 2 ? crest(tm, '') + '<span>' + esc(t('gives', { t: tm.name })) + '</span>' : '<span>' + esc(t(g.step ? 'htCheck' : 'htWith')) + '</span>') + '</h2></div>' +
      '<div class="dr-hlist' + (g.step === 3 ? ' dr-hrev' : '') + '" data-dr-scroll="ht' + g.step + '">' + body + '</div><footer class="dr-hfoot' + (go ? ' dr-hduo' : '') + '">' + big('ht-back', t('hostBack'), '', ' dr-hq') + go + '</footer>';
  }
  /* The top bar is the clock and its buttons, nothing else: any text there breaks the bar on a small phone (owner, 2026-12-28). To leave: the
   * browser's Back. The round and the pick are in the main part, with the team. */
  function hostHead() {
    var s = D.s, clk = K.clock(s, D.got) == null || heldTrade() ? '' : '<span class="dr-clk">' + ico(s.draft.clock_at ? 'pause' : 'resume') + '<b class="dr-clock' + (s.draft.clock_at ? '' : ' dr-paused') + '" data-dr-clock></b><button type="button" class="dr-ico" data-dr="clock" data-do="add" title="' + esc(t('plusT')) + '">' + esc(t('plus')) + '</button></span>';
    return '<div class="dr-host">' + (s.season.practice ? '<p class="wk-prac dr-hprac"><b>' + esc(t('prac')) + '</b> ' + esc(t('pracP')) + '</p>' : '') + (clk ? '<header>' + clk + '</header>' : '') + (D.off ? '<p class="ta-msg ta-err" role="alert">' + esc(t('offline')) + '</p>' : '');
  }
  function hostRows() {
    var k = K.current(D.s), full = function (p) { return !!k && K.full(D.s, p.id, k.team_id); }, list = shownPlayers().filter(function (p) { return D.q || !full(p); });   // a group that is complete is not in the list; a search still finds the player, and says why
    return list.length ? list.map(function (p) {
      var no = full(p), flag = k && !no && K.breaks(D.s, p.id, k.team_id, k.id).length;
      return '<button type="button" data-dr="host-take" data-id="' + p.id + '"' + (no ? ' disabled' : '') + '><b>' + esc(p.name) + (flag ? ' <i class="dr-hno" title="' + esc(t('warnH', { t: teamBy(k.team_id).name })) + '">⚠</i>' : no ? ' <i class="dr-hno">' + esc(t('isFull')) + '</i>' : '') + '</b><span>' + esc(p.pos === 'g' ? 'G' : sexTxt(p)) + '</span><em>' + esc(money(p.salary)) + '</em></button>';
    }).join('') : '<p class="note">' + esc(t('noMatch')) + '</p>';
  }
  /* The screen of the phone stays on while the presenter's page is open. */
  var wakeUp = function () { if (C && C.host && !document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () { /* the phone may refuse: nothing breaks */ }); };
  document.addEventListener('visibilitychange', wakeUp);

  /* The action bar: whose turn it is and what the admin does next, on one line (owner, 2026-12-27: icons for the clock, small buttons, what is
   * rare in "Plus"). The one part of the page with some show. */
  var ICO = { pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>', resume: '<path d="M7 4l13 8-13 8z"/>', reset: '<path d="M12 5a7 7 0 1 1-6.6 4.7l1.9.7A5 5 0 1 0 12 7v3.2L6.8 6 12 1.8z"/>' };
  var ico = function (d, cls) { return '<button type="button" class="dr-ico' + (cls || '') + '" data-dr="clock" data-do="' + d + '" title="' + esc(t(d)) + '" aria-label="' + esc(t(d)) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[d] + '</svg></button>'; };
  function liveBar() {
    var s = D.s, cur = K.current(s), rev = K.pick(s, s.draft.reveal), held = heldTrade(), fill = K.pick(s, D.fill); if (fill && fill.person_id) fill = D.fill = null;
    var bar = function (tm, k, small, big, right, acts) { return '<section class="dr-now"' + (tm ? ' style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '"' : '') + '>' + (tm ? crest(tm, '') : '') + '<div class="dr-now-t"><strong>' + esc(big) + '</strong><span>' + [k, esc(small)].filter(Boolean).join(' · ') + '</span></div>' + right + '<div class="dr-acts">' + acts + '</div></section>'; };
    var no = function (k) { return esc(t('pickNo', { r: k.round, n: k.no })); }, out;
    if (rev && rev.person_id) {
      var p = K.player(s, rev.person_id) || { name: '?' }, tm = teamBy(rev.team_id);
      out = bar(tm, no(rev), t('picked', { t: tm.name }), p.name, '', btn('trade-new', t('trade'), 'ta-ghost', ' data-team="' + rev.team_id + '"') + btn('undo', t('undoThis'), 'ta-ghost', ' data-id="' + rev.id + '"') + btn('next', t('next')));
    } else if (cur) {
      var c = teamBy(cur.team_id), list = K.roster(s, c.id), pay = K.payroll(list);
      out = sentCard(c) + bar(c, no(cur), [cur.orig_team ? t('via', { t: teamBy(cur.orig_team).name }) : '', s.draft.picks_on && !s.draft.sub ? t('waitSub') : ''].filter(Boolean).join(' · '), c.name, '<p class="dr-need">' + esc(money(pay.total) + (s.cap != null ? ' / ' + money(s.cap) : '')) + '<br>' + esc(compTxt(list)) + '</p>' + (K.clock(s, D.got) == null ? '' : '<div class="dr-clk">' + (held ? '' : ico(s.draft.clock_at ? 'pause' : 'resume', ' dr-ico-b')) + '<b class="dr-clock' + (s.draft.clock_at ? '' : ' dr-paused') + '" data-dr-clock></b>' + (held ? '' : '<button type="button" class="dr-ico" data-dr="clock" data-do="add" title="' + esc(t('plusT')) + '">' + esc(t('plus')) + '</button>' + ico('reset')) + '</div>'),
        btn('trade-new', t('trade'), 'ta-ghost', ' data-team="' + cur.team_id + '"'));
    } else out = bar(null, '', K.pool(s).length ? t('leftOver', { n: K.pool(s).length }) : '', t(atEnd() ? 'noneLeft' : 'last'), '', (K.pool(s).length && !atEnd() ? btn('round-add', t('addRound'), 'ta-ghost') : '') + btn('trade-new', t('trade'), 'ta-ghost') + btn('finish', t('finish')));
    if (held) out += '<p class="ta-msg dr-heldbar"><b>' + esc(t('holdOn')) + '</b> <span class="dr-acts">' + goBtns('') + '</span></p>';
    if (fill) out += '<p class="ta-msg">' + esc(t('filling')) + ' <b>' + esc(teamBy(fill.team_id).name) + '</b> (' + no(fill) + ') <button type="button" class="lnk ta-linkbtn" data-dr="stop-fill">' + esc(t('stopFill')) + '</button></p>';
    return out;
  }
  /* Left, during the draft: the turns to come, by round. */
  function nextView() {
    var s = D.s, cur = K.current(s), list = (cur ? [cur] : []).concat(K.upcoming(s)).sort(function (a, b) { return a.no - b.no; }), r = 0;
    return '<div class="dr-scroll" data-dr-scroll="next"><ol class="dr-list">' + list.map(function (k) {
      var x = teamBy(k.team_id), h = k.round !== r ? '<li class="dr-lh">' + esc(t('round', { n: k.round })) + '</li>' : ''; r = k.round;
      return h + '<li' + (k === cur ? ' class="dr-cur"' : '') + '><span class="dr-no">' + k.no + '</span>' + crest(x) + '<b>' + esc(x.name) + (k.orig_team ? ' <small>' + esc(t('via', { t: teamBy(k.orig_team).abb })) + '</small>' : '') + '</b><button type="button" class="ta-x" data-dr="slot" data-id="' + k.id + '" title="' + esc(t('edit')) + '" aria-label="' + esc(t('edit') + ' ' + k.no) + '">✎</button></li>';
    }).join('') + '</ol></div>';
  }
  /* What happened, newest first: picks, passed turns and trades, each with its corrections. */
  function histView() {
    var s = D.s, live = s.draft.status === 'live', all = K.events(s), lk = function (a, id, label) { return '<button type="button" class="lnk ta-linkbtn" data-dr="' + a + '" data-id="' + id + '">' + esc(label) + '</button>'; };
    if (!all.length) return '<div class="dr-empty"><p class="note">' + esc(t('recentNo')) + '</p></div>';
    return '<div class="dr-scroll" data-dr-scroll="hist"><table class="dr-tbl dr-hist"><tbody>' + all.map(function (e) {
      if (e.trade) return '<tr class="dr-ev-x"><td class="num">⇄</td><td colspan="2">' + K.trade(s, e.trade).map(sideTxt).join('') + '</td><td class="dr-r">' + (s.draft.status !== 'done' ? tradeActs(e.trade, live) : '') + '</td></tr>';
      var k = e.pick, x = teamBy(k.team_id), p = K.player(s, k.person_id);
      return '<tr><td class="num">' + k.no + '</td><td><b>' + esc(p ? p.name : t('passed')) + '</b></td><td><span class="dr-tc">' + crest(x) + esc(x.name) + '</span></td><td class="dr-r">' + (!live ? '' : (k.passed ? lk('fill', k.id, t('fillSlot')) : lk('slot', k.id, t('edit'))) + ' ' + lk('undo', k.id, t('undo'))) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  var sideTxt = function (x) { return '<span><b>' + esc(t('gives', { t: x.team.name })) + '</b> ' + esc(x.players.map(function (p) { return p.name; }).concat(x.slots.map(function (k) { return t('slotShort', { r: k.round, n: k.no }); })).join(', ') || t('nothing')) + '</span>'; };
  var tradeActs = function (x, live) { return (live ? '<button type="button" class="lnk ta-linkbtn" data-dr="announce" data-id="' + x.id + '">' + esc(t('announce')) + '</button> ' : '') + '<button type="button" class="lnk ta-linkbtn" data-dr="trade-undo" data-id="' + x.id + '">' + esc(t('undo')) + '</button>'; };
  /* A change that breaks the league's rules (cap, make-up of a team): a warning in the dialog, and the button says "quand même". Never a block. */
  function tradeMoves(g) {   // { person: new team }, { pick: new team }
    var m = {}, sl = {};
    [['a', g.b], ['b', g.a]].forEach(function (x) { ticked(g[x[0] + '_players']).forEach(function (id) { m[id] = x[1]; }); ticked(g[x[0] + '_slots']).forEach(function (id) { sl[id] = x[1]; }); });
    return [m, sl];
  }
  var tradeIssues = function (g) { var x = tradeMoves(g); return K.after(D.s, x[0], x[1]); };   // the rules a trade breaks, for each team
  var ticked = function (m) { return Object.keys(m).filter(function (z) { return m[z]; }).map(Number); };
  var tradeOf = function (g) { return { a: g.a, b: g.b, a_players: ticked(g.a_players), b_players: ticked(g.b_players), a_slots: ticked(g.a_slots), b_slots: ticked(g.b_slots) }; };
  /* One man, woman or goalie too many is not possible, for anybody (owner, 2026-12-28): the team, or false. */
  function pickStop(g) { var s = D.s, k = K.pick(s, D.fill) || K.current(s); return !!k && K.full(s, g.id, k.team_id) && teamBy(k.team_id); }
  function slotStop(g) {
    var s = D.s, k = K.pick(s, g.id), p = k && K.player(s, k.person_id), n = el.querySelector('[data-dr-slot-p]'), who = n ? Number(n.value) : 0, m = {}; if (!p || !who || who === p.id) return false;
    m[p.id] = null; m[who] = p.team_id && p.team_id !== k.team_id ? p.team_id : k.team_id; var x = K.tooMany(s, m)[0]; return x ? x.team : false;
  }
  function warnings() {
    var s = D.s, g = D.dlg, m = {}, sl = {}, val = function (q) { var n = el.querySelector(q); return n ? Number(n.value) || 0 : 0; }, k, p;
    if (g.kind === 'pick') { k = K.pick(s, D.fill) || K.current(s); if (!k) return []; m[g.id] = k.team_id; return K.after(s, m, sl, k.id); }
    if (g.kind === 'slot') {
      k = K.pick(s, g.id); p = k && K.player(s, k.person_id); if (!p) return [];
      var who = val('[data-dr-slot-p]'), to = p.team_id && p.team_id !== k.team_id ? p.team_id : k.team_id;
      if (who === p.id && to === p.team_id) return [];
      m[p.id] = null; m[who] = to; return K.after(s, m, sl);
    }
    if (g.kind === 'place') { var w = g.id || val('[data-dr-pl]'), tm = val('[data-dr-pl-team]'); if (!w || !tm) return []; m[w] = tm; return K.after(s, m, sl); }
    if (g.kind === 'trade' && g.a && g.b) return tradeIssues(g);
    return [];
  }
  var issueTxt = function (x) {
    var v = Object.assign({}, x); if (x.k === 'short') v.what = ['m', 'f', 'g'].filter(function (g) { return x[g]; }).map(function (g) { return t('w_n' + g, { n: x[g] }); }).join(' + ');
    return t('w_' + x.k, v);
  };
  function refreshWarn() {
    var sum = el.querySelector('[data-dr-sum]'), g = D.dlg;   // what each side gives, always in view
    if (sum) sum.innerHTML = K.trade(D.s, tradeOf(g)).map(function (x, i) { return g[i ? 'b' : 'a'] ? sideTxt(x) : '<span class="note">' + esc(t('otherTeam')) + '</span>'; }).join('');
    var box = el.querySelector('[data-dr-warn]'), go = el.querySelector('.ta-modal [data-go]'); if (!box) return;
    var list = warnings(), stop = g.kind === 'pick' ? pickStop(g) : g.kind === 'slot' ? slotStop(g) : null, steps = g.kind === 'trade' && g.a && g.b && K.tooMany(D.s, tradeMoves(g)[0]).length, n = g.kind === 'trade' && K.sizes(tradeOf(g)), odd = n && !!g.b && n[0] !== n[1]; if (n && go) go.disabled = !g.a || !g.b || !K.balanced(tradeOf(g));
    box.innerHTML = (odd ? '<p class="note" role="status"><b>' + esc(t('even', { a: n[0], b: n[1] })) + '</b></p>' : '') + (list.length ? '<div class="dr-warn" role="alert">' + list.map(function (x) { return '<p><b>' + esc(t('warnH', { t: x.team.name })) + '</b></p><ul>' + x.issues.map(function (y) { return '<li>' + esc(issueTxt(y)) + '</li>'; }).join('') + '</ul>'; }).join('') + '<p class="note">' + esc(stop ? t('noWay', { t: stop.name }) : t(steps ? 'stepsP' : 'warnP')) + '</p></div>' : ''); if (stop !== null && go) go.disabled = !!stop;
    if (go) go.textContent = list.length ? t('anyway', { x: go.getAttribute('data-go') }) : go.getAttribute('data-go');
  }
  function tradeDialog(g) {
    var s = D.s, open = s.picks.filter(function (k) { return !K.used(k); });
    var col = function (side) {
      var id = g[side], r = id ? K.tradable(s, id) : [], ks = open.filter(function (k) { return k.team_id === id; });
      var box = function (kind, v, label, extra, tag) { return '<label class="dr-tk"><input type="checkbox" data-dr-tk="' + side + '_' + kind + '" value="' + v + '"' + (g[side + '_' + kind][v] ? ' checked' : '') + '> <span>' + esc(label) + (tag || '') + '</span><span class="num">' + esc(extra) + '</span></label>'; };
      return '<div class="dr-tside"><select class="ctl" data-dr-tteam="' + side + '" aria-label="' + esc(t('slotTeam')) + '"><option value="">—</option>' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (x.id === id ? ' selected' : '') + (x.id === g[side === 'a' ? 'b' : 'a'] || !K.canTrade(s, x.id) ? ' disabled' : '') + '>' + esc(x.name + (K.canTrade(s, x.id) ? '' : ' (' + t('trMax') + ')')) + '</option>'; }).join('') + '</select>' +
        (id ? '<h3 class="ta-h3">' + esc(t('players')) + '</h3>' + (r.length ? r.map(function (p) { return box('players', p.id, p.name + (p.pos === 'g' ? ' (G)' : ''), money(p.salary), tagOf(p)); }).join('') : '<p class="note">' + esc(t('noPlayers')) + '</p>') +
          '<h3 class="ta-h3">' + esc(t('slots')) + '</h3>' + ks.map(function (k) { return box('slots', k.id, slotTxt(k), ''); }).join('') : '') + '</div>';
    };
    return '<p class="note">' + esc(t('tradeHow') + (s.max_trades == null ? '' : ' ' + t('maxTr') + ' : ' + s.max_trades + '.')) + '</p><div class="dr-tsum" data-dr-sum></div><div class="dr-tcols">' + col('a') + col('b') + '</div><div data-dr-warn></div><div class="ta-modal-f"><button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>' + btn('trade', t('tradeGo'), '', goAttr('tradeGo')) + '</div>';
  }
  /* ---------- the dialogs: confirm a pick, change a slot, add a slot ---------- */
  function dialog() {
    var s = D.s, g = D.dlg, title = '', body = '';
    if (g.kind === 'pick') {
      var p = K.player(s, g.id), k = K.pick(s, D.fill) || K.current(s); if (!p) { D.dlg = null; return ''; }
      if (!k) return playerDialog(g);   // no pick left: edit the player, or place them on a team
      var tm = teamBy(k.team_id), then = K.roster(s, tm.id).concat([p]), after = K.payroll(then);
      title = t('confirmH');
      body = '<div class="dr-conf" style="--tc:' + L.colorVar(C.league.slug, tm.abb) + '">' + crest(tm, '') + '<p><span>' + esc(tm.name) + ' ' + esc(t('chooses')) + '</span><strong>' + esc(p.name) + '</strong><span>' + esc([posTxt(p), sexTxt(p), money(p.salary)].filter(Boolean).join(' · ')) + '</span></p></div>' +
        '<p class="note">' + esc(t('payAfter', { v: money(after.total) }) + (s.cap != null ? ' (' + t('capIs', { c: money(s.cap) }) + ')' : '') + ' · ' + compTxt(then) + (after.missing ? ' · ' + t('noSal', { n: after.missing }) : '')) + '</p><div data-dr-warn></div>' +
        '<div class="ta-modal-f"><button type="button" class="lnk ta-linkbtn dr-left" data-dr="player" data-id="' + p.id + '">' + esc(t('editPlayer')) + '</button><button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>' + btn('pick', t('confirmGo'), '', ' data-first' + goAttr('confirmGo')) + '</div>';
    } else if (g.kind === 'trade') {
      title = t('tradeH'); body = tradeDialog(g);
    } else if (g.kind === 'player') return playerDialog(g);
    else if (g.kind === 'place') {
      var pp = K.player(s, g.id), on = pp && pp.team_id;
      title = g.hold ? t(g.hold === 'captain' ? 'placeCap' : 'placeProt', { t: teamBy(g.team).name }) : t('placeH');
      body = '<div class="ta-form ta-col">' + (pp ? '<p class="dr-pname"><strong>' + esc(pp.name) + '</strong> ' + esc([posTxt(pp), money(pp.salary)].filter(Boolean).join(' · ')) + '</p>' : '<label>' + esc(t('player')) + '<select class="ctl" data-dr-pl data-first><option value="">—</option>' + K.pool(s).sort(K.byName).map(function (x) { return opt(x.id, null, x.name + ' (' + money(x.salary) + ')'); }).join('') + '</select></label>') +
        '<label>' + esc(t('slotTeam')) + '<select class="ctl" data-dr-pl-team><option value="">—</option>' + teamOpts(on || g.team) + '</select></label><label>' + esc(t('reason')) + '<select class="ctl" data-dr-pl-hold>' + ['captain', 'protected', 'other'].map(function (h) { return opt(h, on ? pp.hold || 'other' : g.hold || 'other', t('r_' + h)); }).join('') + '</select></label></div><div data-dr-warn></div>' +
        '<div class="ta-modal-f">' + (on ? '<button type="button" class="ta-del" data-dr="place-off" data-id="' + pp.id + '">' + esc(t('takeOff')) + '</button>' : '') + (pp ? '<button type="button" class="lnk ta-linkbtn dr-left" data-dr="player" data-id="' + pp.id + '">' + esc(t('editH')) + '</button>' : '') + cancelBtn() + btn('place', t('save'), '', goAttr('save')) + '</div>';
    } else if (g.kind === 'clock') {
      title = t('settings').replace('…', ''); body = '<div class="dr-setg">' + optionsPanel() + '<h3 class="ta-h3">' + esc(t('artH')) + '</h3>' + artPanel() + '<h3 class="ta-h3">' + esc(t('s6')) + '</h3>' + linksPanel() + '</div>';
    } else if (g.kind === 'ordfile') {
      title = t('ordFile'); body = orderFile();
    } else if (g.kind === 'take') {
      title = t('takeM').replace('…', ''); body = '<p class="note">' + esc(t('takeP')) + '</p><div class="ta-form ta-col"><label>' + esc(t('season')) + '<select class="ctl" data-dr-pfrom data-first>' + C.seasons.filter(function (x) { return x.id !== C.season.id; }).map(function (x) { return opt(x.id, null, x.name); }).join('') + '</select></label></div><div class="ta-modal-f">' + cancelBtn() + btn('players-copy', t('takeGo')) + '</div>';
    } else if (g.kind === 'reset') {
      title = t('resetH'); body = (s.draft.status === 'done' ? '<p class="im-why"><b>' + esc(t('resetDone')) + '</b></p>' : '') + (s.draft.status === 'setup' && !anyUsed() ? '<p>' + esc(t('clearOrdP')) + '</p><div class="ta-modal-f">' + cancelBtn() + '<button type="button" class="ta-del" data-dr="ord-clear">' + esc(t('clearOrdGo')) + '</button></div>' : '<p>' + esc(t('resetP', { n: K.made(s).length, x: s.trades.length })) + '</p><div class="ta-modal-f">' + btn('csv', t('csv'), 'ta-ghost') + cancelBtn() + '<button type="button" class="ta-del" data-dr="reset">' + esc(t('resetGo')) + '</button></div>');
    } else {
      var kk = g.kind === 'slot' ? K.pick(s, g.id) : null, bf = g.before ? K.pick(s, g.before) : null; if (g.kind === 'slot' && !kk) { D.dlg = null; return ''; }
      var kp = kk && K.player(s, kk.person_id), live = s.draft.status === 'live', setup = s.draft.status === 'setup', first = kk ? kk.team_id : bf ? bf.team_id : null;
      title = kk ? t('slotH', { r: kk.round, n: kk.no }) : bf ? t('insH', { n: bf.no }) : t('round', { n: g.round }) + ' · ' + t('addSlot');
      body = '<div class="ta-form ta-col">' + (setup ? '<label>' + esc(t('slotTeam')) + '<select class="ctl" data-dr-slot-team data-first>' + teamOpts(first) + '</select></label>' : '<p class="dr-pname"><span class="dr-tc">' + crest(teamBy(first)) + '<strong>' + esc(teamBy(first).name) + '</strong></span>' + (kk && kk.orig_team ? ' ' + esc(t('via', { t: teamBy(kk.orig_team).name })) : '') + '</p>') +
        (kp ? '<label>' + esc(t('player')) + '<select class="ctl" data-dr-slot-p>' + opt(kp.id, kp.id, kp.name) + K.pool(s).sort(K.byName).map(function (x) { return opt(x.id, null, x.name + ' (' + money(x.salary) + ')'); }).join('') + '</select></label>' : '') +
        (kk && !kp && setup ? '<label>' + esc(t('swap')) + '<select class="ctl" data-dr-swap><option value="">—</option>' + s.picks.filter(function (x) { return x.id !== kk.id; }).map(function (x) { return opt(x.id, null, t('slotShort', { r: x.round, n: x.no }) + ' · ' + teamBy(x.team_id).name); }).join('') + '</select></label>' : '') + '</div><div data-dr-warn></div>' +
        (kp && kp.team_id && kp.team_id !== kk.team_id ? '<p class="note">' + esc(t('tradedNote', { t: teamBy(kp.team_id).name })) + '</p>' : '') +
        (kk ? '<p class="ta-btns">' + (s.draft.status !== 'done' && !K.used(kk) ? btn('trade-new', t('tradePick'), 'ta-ghost', ' data-team="' + kk.team_id + '" data-id="' + kk.id + '"' + noTrade(kk.team_id)) : '') + (live && !kp ? btn('fill', t('fillSlot'), 'ta-ghost', ' data-id="' + kk.id + '"') : '') + (live && K.used(kk) ? btn('undo', t('undoThis'), 'ta-ghost', ' data-id="' + kk.id + '"') : '') + (setup ? btn('slot-before', t('insBefore'), 'ta-ghost', ' data-id="' + kk.id + '"') : '') + '</p>' : '') +
        '<div class="ta-modal-f">' + (kk && !kp && setup ? '<button type="button" class="ta-del" data-dr="slot-del">' + esc(t('slotDel')) + '</button>' : '') + cancelBtn() + (setup || kp ? btn('slot-save', t('save'), '', goAttr('save')) : '') + '</div>';
    }
    return modal(title, body, g.kind === 'trade' || g.kind === 'ordfile' ? ' dr-wide' : '');
  }
  var goAttr = function (k) { return ' data-go="' + esc(t(k)) + '"'; };
  var opt = function (v, cur, label) { return '<option value="' + esc(v) + '"' + (cur != null && String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; };
  var teamOpts = function (cur) { return D.s.teams.map(function (x) { return opt(x.id, cur, x.name); }).join(''); };
  var cancelBtn = function () { return '<button type="button" class="lnk ta-linkbtn" data-dr="close">' + esc(t('cancel')) + '</button>'; };
  /* A player: a new one (a late sign-up), or the data of one in the pool or on a team. g.v = what is typed; g.ask = the known people who look like them. */
  function playerDialog(g) {
    var p = g.id ? K.player(D.s, g.id) : null, v = g.v || (p ? { name: p.name, sex: p.sex || '', pos: p.pos, sal: p.salary == null ? '' : String(p.salary) } : { name: D.q || '', sex: '', pos: 's', sal: '' });
    var body = '<div class="ta-form ta-col"><label>' + esc(t('c_name')) + '<input class="ctl" data-dr-p="name" maxlength="80" autocomplete="off" value="' + esc(v.name) + '"' + (g.ask ? '' : ' data-first') + '></label>' +
      '<label>' + esc(t('c_sex')) + '<select class="ctl" data-dr-p="sex"><option value="">—</option>' + opt('m', v.sex, t('sx_m')) + opt('f', v.sex, t('sx_f')) + '</select></label><label>' + esc(t('c_pos')) + '<select class="ctl" data-dr-p="pos">' + opt('s', v.pos, t('skater')) + opt('g', v.pos, t('goalie')) + '</select></label>' +
      '<label>' + esc(t('c_sal')) + '<input class="ctl" data-dr-p="sal" inputmode="decimal" autocomplete="off" value="' + esc(v.sal) + '"></label>' +
      (g.ask ? '<label class="im-why">' + esc(t('looksLike')) + '<select class="ctl" data-dr-p="who" data-first>' + g.ask.map(function (c, i) { return opt(i, 0, c.name); }).join('') + opt('new', null, t('isNew')) + '</select></label>' : '') + '</div>' +
      (p && !p.team_id ? '<p class="ta-btns">' + btn('place-new', t('noPick'), 'ta-ghost', ' data-id="' + p.id + '"') + '</p>' : '') +
      '<div class="ta-modal-f">' + (p && !p.team_id ? '<button type="button" class="ta-del" data-dr="leave" data-id="' + p.id + '">' + esc(t('leave')) + '</button>' : '') + cancelBtn() + btn('player-save', t('save')) + '</div>';
    return modal(t(p ? 'editH' : 'newPlayerH'), body, '');
  }
  /* A new player goes through the same matching as an import: nobody known is created twice. */
  function savePlayer() {
    var g = D.dlg, val = function (k) { var n = el.querySelector('[data-dr-p="' + k + '"]'); return n ? n.value.trim() : ''; }, v = g.v = { name: val('name'), sex: val('sex'), pos: val('pos'), sal: val('sal') }, who = val('who');
    var sal = v.sal === '' ? null : Number(v.sal.replace(',', '.').replace(/\s*M$/i, '')), bad = !v.name ? 'nameNeed' : sal !== null && !(sal >= 0 && sal < 100) ? 'salOdd' : '';
    if (bad) { D.msg = { bad: true, text: t(bad) }; draw(); return; }
    if (g.ask && g.askFor !== F.fold(v.name)) g.ask = null;   // the name changed since the question
    var send = function (c) {
      var had = !g.id && c && c.id && K.player(D.s, c.id), nm = c && !g.id ? c.name : v.name;
      call('/import/players', { season_id: C.season.id, league: C.league.slug, source: 'draft', carry: true, rows: [{ id: g.id || (c && c.id) || null, site_id: c ? c.site_id : null, nid: c ? c.nid : null, name: nm, sex: v.sex || (c && !c.id && c.sex) || null, pos: v.pos, salary: v.pos === 'g' ? null : sal, salary_g: v.pos === 'g' ? sal : null, list: 'in' }] }, t(had ? 'already' : 'savedP', { p: nm }))
        .then(function (z) { if (z && z.ok) { D.q = ''; loadStateQuiet().then(draw); } });
    };
    if (g.id) { send(null); return; }
    if (g.ask) { send(who === 'new' ? null : g.ask[Number(who)]); return; }
    if (D.busy) return; D.busy = true; D.msg = null;
    Promise.all([ask('/import/base?season=' + C.season.id + '&league=' + encodeURIComponent(C.league.slug)), fetch('/data/people.json').then(function (r) { return r.ok ? r.json() : { people: [] }; }).catch(function () { return { people: [] }; })]).then(function (r) {
      D.busy = false; if (!r[0].ok) { D.msg = { bad: true, text: errOf(r[0]) }; draw(); return; }
      var m = F.match({ name: v.name, sex: v.sex || null, nid: null }, F.index(F.known(r[0].data.people, r[1].people)));
      if (m.to || m.how === 'new') { send(m.to); return; }
      g.ask = m.options; g.askFor = F.fold(v.name); draw();
    }, function () { D.busy = false; D.off = true; draw(); });
  }
  function modal(title, body, cls) {
    return '<div class="ta-modal-back" data-dr="close"></div><div class="ta-modal' + cls + '" role="dialog" aria-modal="true" aria-labelledby="dr-dt"><div class="ta-modal-h"><h2 id="dr-dt">' + esc(title) + '</h2><button type="button" class="ta-x" data-dr="close" aria-label="' + esc(t('close')) + '">×</button></div>' + (D.msg && D.msg.bad ? '<p class="ta-msg ta-err" role="alert">' + esc(D.msg.text) + '</p>' : '') + body + '</div>';
  }
  /* The list as it is now: opens in Excel, and the import page can read it again. */
  function csv() {
    var s = D.s, by = {}; s.picks.forEach(function (k) { if (k.person_id) by[k.person_id] = k; });
    var cell = function (x) { x = x == null ? '' : String(x); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return /[";\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var rows = [[t('c_name'), t('c_sex'), t('c_pos'), t('c_sal'), t('c_team'), t('c_cap'), t('c_round'), t('c_pick')]].concat(s.players.filter(function (p) { return !p.left; }).map(function (p) {
      var k = by[p.id]; return [p.name, p.sex ? t('sx_' + p.sex) : '', posTxt(p), p.salary == null ? '' : String(p.salary).replace('.', C.lang === 'fr' ? ',' : '.'), p.team_id ? teamBy(p.team_id).name : '', p.hold === 'captain' ? 'x' : '', k ? k.round : '', k ? k.no : ''];
    }));
    save('\ufeff' + rows.map(function (r) { return r.map(cell).join(';'); }).join('\r\n'), 'repechage-' + C.league.slug + '-' + F.fold(C.season.name).replace(/ /g, '-') + '.csv', 'text/csv;charset=utf-8');
  }

  /* ---------- events ---------- */
  function tradeNew(b, id) {
    var first = Number(b.getAttribute('data-team')) || null; if (first && !K.canTrade(D.s, first)) { first = null; id = 0; }   // a team with no trade left is never chosen, not even from its own turn
    D.msg = null; D.dlg = { kind: 'trade', a: first, b: null, a_players: {}, a_slots: {}, b_players: {}, b_slots: {} }; if (id) D.dlg.a_slots[id] = true; var who1 = Number(b.getAttribute('data-person')); if (who1) D.dlg.a_players[who1] = true; draw(); var tb = first && el.querySelector('[data-dr-tteam="b"]'); if (tb) tb.focus();
  }
  function onClick(e) {
    var b = e.target.closest('[data-dr]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-dr'), id = Number(b.getAttribute('data-id')), s = D.s, sel = function (q) { return el.querySelector(q); }, o;
    if (a === 'create') { call('/drafts', { season_id: C.season.id, league: C.league.slug }); return; }
    if (a === 'season-new') { C.openModal({ kind: 'season-new' }); return; }
    if (a === 'csv') { csv(); return; }
    if (a === 'close') { if (!D.dlg && heldTrade()) D.hid = heldTrade().id; D.dlg = null; D.msg = null; draw(); return; }
    if (a === 'go-on') { act('continue', { clock: b.getAttribute('data-clock') }); return; }
    if (a === 'grp') { D.grp = b.getAttribute('data-v'); if (D.grp.slice(0, 2) === 'no') { D.tabs[s.draft.status] = 'players'; D.q = ''; } draw(); return; }
    // the order
    if (a === 'random') { o = touch(); for (var n = o.ids.length - 1; n > 0; n--) { var r = crypto.getRandomValues(new Uint32Array(1))[0] % (n + 1), y = o.ids[n]; o.ids[n] = o.ids[r]; o.ids[r] = y; } draw(); return; }
    if (a === 'make' || a === 'ord-add') { ord().touched = true; keepOrder(); return; }
    if (a === 'ord-undo') { var back = D.prev.list; D.prev = null; saveOrder(back); return; }
    if (a === 'flip') { o = touch(); var fq = Number(b.getAttribute('data-q')), up = {}, all = roundsOk(); for (var z1 = 1; z1 <= all; z1++) up[z1] = isUp(o, z1); up[fq] = !up[fq]; o.up = up; o.mode = modeOf(up, all); draw(); return; }
    if (a === 'round-rev') {
      var rr = Number(b.getAttribute('data-r')), inR = s.picks.filter(function (k) { return k.round === rr; }).reverse(), at = 0;
      saveOrder(s.picks.map(function (k) { return k.round === rr ? inR[at++] : k; })).then(function () { D.ord = null; draw(); }); return;
    }
    if (a === 'players-copy') { act('players-copy', { from_season: Number(sel('[data-dr-pfrom]').value) }, function (x) { return t('taken', { n: x.data.added }); }).then(function () { D.ord = null; draw(); }); return; }
    if (a === 'players-clear') { if (window.confirm(t('confirmClear', { n: s.players.length }))) act('players-clear', {}, t('cleared')); return; }
    if (a === 'tab') { D.tabs[s.draft.status] = b.getAttribute('data-v'); draw(); return; }
    if (a === 'sort') { var sv = b.getAttribute('data-v'); D.dir = D.sort === sv ? -D.dir : 1; D.sort = sv; draw(); return; }
    if (a === 'tm-open') { D.openTeam[id] = !D.openTeam[id]; draw(); return; }
    if (a === 'ord-file') { D.msg = null; D.file = null; D.dlg = { kind: 'ordfile' }; draw(); return; }
    if (a === 'take-dlg') { D.msg = null; D.dlg = { kind: 'take' }; draw(); return; }
    if (a === 'clock-dlg') { D.msg = null; D.dlg = { kind: 'clock' }; draw(); return; }
    if (a === 'ord-tpl') { orderTemplate(); return; }
    if (a === 'ord-read') { useOrderSheets([{ grid: F.paste(sel('[data-dr-paste]').value) }]); return; }
    if (a === 'ord-use') {
      var fl = D.file.res.picks.map(function (k) { return { round: k.round, team_id: Number(k.team || D.file.map[k.name]) }; }).filter(function (k) { return k.team_id; }); if (!askRemake(fl)) return;
      act('order', { picks: fl }).then(function (z) { if (z && z.ok) { D.file = null; D.ord = null; draw(); } }); return;
    }
    if (a === 'slot') { D.dlg = { kind: 'slot', id: id }; draw(); return; }
    if (a === 'slot-new') { D.dlg = { kind: 'slot-new', round: Number(b.getAttribute('data-r')) }; draw(); return; }
    if (a === 'slot-before') { D.msg = null; D.dlg = { kind: 'slot-new', before: id }; draw(); return; }
    if (a === 'slot-save') {
      var ts = sel('[data-dr-slot-team]'), tid = ts ? Number(ts.value) : 0, g1 = D.dlg, pk = g1.kind === 'slot' && K.pick(s, g1.id), sw = sel('[data-dr-swap]'), ot = sw && K.pick(s, Number(sw.value));
      if (ot) { saveOrder(s.picks.map(function (k) { var w = k.id === pk.id ? ot : k.id === ot.id ? pk : k; return { round: k.round, team_id: w.team_id, id: w.id }; })); return; }
      if (!pk) act('slot-add', g1.before ? { before: g1.before, team_id: tid } : { round: g1.round, team_id: tid });
      else if (pk.person_id) act('fix', { pick_id: pk.id, person_id: Number(sel('[data-dr-slot-p]').value) });
      else if (pk.team_id === tid) { D.dlg = null; draw(); }
      else act('slot', { pick_id: pk.id, team_id: tid });
      return;
    }
    if (a === 'round-add') { act('round-add', { teams: nextRound() }); return; }
    // the players
    if (a === 'player-new') { D.msg = null; D.dlg = { kind: 'player', id: null }; draw(); return; }
    if (a === 'player') { D.msg = null; D.dlg = { kind: 'player', id: id }; draw(); return; }
    if (a === 'player-save') { savePlayer(); return; }
    if (a === 'leave') { if (window.confirm(t('confirmLeave', { p: K.player(s, id).name }))) act('leave', { person_id: id }); return; }
    if (a === 'who') { var pw = s.picks.filter(function (k) { return k.person_id === id; })[0]; D.msg = null; D.dlg = pw ? { kind: 'slot', id: pw.id } : { kind: 'place', id: id }; draw(); return; }
    if (a === 'place-new') { D.msg = null; D.dlg = { kind: 'place', id: id || null, team: Number(b.getAttribute('data-team')) || null, hold: b.getAttribute('data-hold') }; draw(); return; }
    if (a === 'place') {
      var ps = sel('[data-dr-pl]'), who = D.dlg.id || Number(ps && ps.value), pt = Number(sel('[data-dr-pl-team]').value), ph = sel('[data-dr-pl-hold]').value; if (!who || !pt) return;
      act('place', { person_id: who, team_id: pt, hold: ph }); return;
    }
    if (a === 'place-off') { act('place', { person_id: id, team_id: null }); return; }
    if (a === 'ord-clear') { D.dlg = null; D.ord = null; saveOrder([]); return; }
    if (a === 'reset-ask') { D.msg = null; D.dlg = { kind: 'reset' }; draw(); return; }
    if (a === 'reset') { act('reset', { done: s.draft.status === 'done' }).then(function (z) { if (z && z.ok) { D.fill = null; D.ord = null; draw(); } }); return; }
    if (a === 'announce') { act('announce', { trade_id: id }, t('announced')); return; }
    if (a === 'slot-del') { act('slot-del', { pick_id: D.dlg.id }); return; }
    // options and links
    if (a === 'options') { var bx = b.closest('.dr-gen'); act('options', { pick_seconds: bx.querySelector('[data-dr-clk]').checked ? bx.querySelector('[data-dr-sec]').value.trim() || 120 : null, show_salary: bx.querySelector('[data-dr-sal]').checked, captain_picks: bx.querySelector('[data-dr-cap]').checked, public: !!(bx.querySelector('[data-dr-pub]') || {}).checked, max_trades: bx.querySelector('[data-dr-max]').value.trim() || null }, t('saved')); return; }
    if (a === 'art') { var af = b.closest('.dr-art'), av = function (k) { return af.querySelector('[name="dr-' + k + '"]').value || null; }; act('art', { logo: av('logo'), bg: av('bg') }, t('saved')); return; }
    if (a === 'code') { if (window.confirm(t('confirmRenew'))) act('code'); return; }
    if (a === 'copy-code') { copyCode(); return; }
    if (a === 'picks') { act('options', { captain_picks: !s.draft.picks_on }, t(s.draft.picks_on ? 'stopped' : 'opened')); return; }
    // the pick a captain sent
    if (C.host && ['present', 'next', 'go-on', 'finish', 'start', 'undo', 'pass', 'retake', 'ht-next', 'ht-go', 'ht-tick', 'ht-back'].indexOf(a) >= 0 && Date.now() - D.stepAt < (/^ht-[tb]/.test(a) ? 350 : 700)) return;   // a double tap: the button has just changed
    if (a === 'host-card') { var hc = K.player(s, id); if (hc) openSheet(hc); return; }
    if (a === 'host-choose') { D.choose = true; D.q = ''; D.grp = ''; D.msg = null; draw(); return; }
    if (a === 'host-back') { D.choose = false; D.q = ''; draw(); return; }
    if (a === 'host-take') { D.hp = { pick: s.draft.current, person: id }; D.choose = false; D.q = ''; draw(); return; }
    if (a === 'host-trade') { D.msg = null; D.ht = { pick: s.draft.current, step: 0, a: K.current(s).team_id, b: null, a_players: {}, a_slots: {}, b_players: {}, b_slots: {} }; draw(); return; }
    if (a === 'ht-team') { if (D.ht.b !== id) { D.ht.b = id; D.ht.b_players = {}; D.ht.b_slots = {}; } D.ht.step = 1; draw(); return; }
    if (a === 'ht-tick') { var tk = D.ht[b.getAttribute('data-kind')]; tk[id] = !tk[id]; draw(); return; }
    if (a === 'ht-next') { D.ht.step++; draw(); return; }
    if (a === 'ht-back') { D.msg = null; if (D.ht.step) D.ht.step--; else D.ht = null; draw(); return; }
    if (a === 'ht-go') { act('trade', tradeOf(D.ht)); return; }
    if (a === 'host-clear') { D.hp = null; draw(); return; }
    if (a === 'present') { D.fill = null; act('pick', { person_id: id, pick_id: Number(b.getAttribute('data-pick')) }); return; }
    if (a === 'refuse') { if (window.confirm(t('confirmRefuse', { t: teamBy(K.current(s).team_id).name }))) act('refuse'); return; }
    if (a === 'copy-link') { var kind = b.getAttribute('data-kind'); if (navigator.clipboard) navigator.clipboard.writeText(linkOf(kind)).then(function () { D.copied = kind; b.textContent = t('copiedLink'); setTimeout(function () { D.copied = null; b.textContent = t('copyLink'); }, 2000); }, function () { window.prompt(t('copyLink'), linkOf(kind)); }); else window.prompt(t('copyLink'), linkOf(kind)); return; }
    if (a === 'delete') { if (window.confirm(t('confirmDel'))) act('delete').then(function () { D.ord = null; }); return; }
    // the draft runs
    if (a === 'start') { begin(); return; }
    if (a === 'reopen') { act('status', { status: 'live' }); return; }
    if (a === 'to-setup') { act('status', { status: 'setup' }); return; }
    if (a === 'retake') { act('undo', { pick_id: id }); return; }   // the skipped turn opens again, so it is the current one
    if (a === 'finish') { var sk = skipped(); if (window.confirm((sk.length ? t('finishSkip', { n: sk.length, t: sk.map(function (k) { return teamBy(k.team_id).name; }).join(', ') }) + '\n\n' : '') + t('confirmFinish'))) act('status', { status: 'done' }); return; }
    if (a === 'next') { act('next'); return; }
    if (a === 'pass') { if (window.confirm(t('confirmPass', { t: teamBy(K.current(s).team_id).name }))) act('pass'); return; }
    if (a === 'clock') { clock(b.getAttribute('data-do')); return; }
    if (a === 'undo') { var u = K.pick(s, id), up = K.player(s, u.person_id); if (window.confirm(t('confirmUndo', { t: teamBy(u.team_id).name, p: up ? up.name : t('passed') }))) act('undo', { pick_id: id }); return; }
    if (a === 'trade-new' && s.draft.status === 'setup' && !s.picks.length && s.teams.length) { ord().touched = true; keepOrder().then(function (ok) { if (ok) tradeNew(b, id); }); return; }   // the picks can be traded only once they exist
    if (a === 'trade-new') { tradeNew(b, id); return; }
    if (a === 'trade') { act('trade', Object.assign({ steps: true }, tradeOf(D.dlg)), s.draft.status === 'setup' ? t('traded') : ''); return; }
    if (a === 'trade-undo') { if (window.confirm(t('confirmTradeUndo'))) act('trade-undo', { trade_id: id }, function (z) { var q = z.data.state; return t(K.clock(q, Date.now()) != null && !q.draft.clock_at ? 'undoneStop' : 'undone'); }); return; }
    if (a === 'fill') { D.dlg = null; D.fill = id === s.draft.current ? null : id; draw(); window.scrollTo(0, 0); return; }
    if (a === 'stop-fill') { D.fill = null; draw(); return; }
    if (a === 'choose') { D.dlg = { kind: 'pick', id: id }; draw(); return; }
    if (a === 'pick') { var slot = K.pick(s, D.fill) || K.current(s); act('pick', { person_id: D.dlg.id, pick_id: slot.id }).then(function (z) { if (z) { D.dlg = null; if (z.ok) { D.q = ''; D.fill = null; } draw(); } }); }
  }
  function onInput(e) {
    var x = e.target;
    if (x.hasAttribute('data-dr-q')) { D.q = x.value; el.querySelector('[data-dr-pool]').innerHTML = C.host ? hostRows() : poolRows(); }
    else if (x.hasAttribute('data-dr-rounds')) { touch(1000).rounds = x.value.replace(/\D/g, ''); draw(); }
  }
  function onChange(e) {
    var x = e.target;
    if (x.hasAttribute('data-dr-season')) C.onSeason(Number(x.value));
    else if (x.hasAttribute('data-dr-tk')) { D.dlg[x.getAttribute('data-dr-tk')][x.value] = x.checked; refreshWarn(); }
    else if (x.hasAttribute('data-dr-slot-p') || x.hasAttribute('data-dr-slot-team') || x.hasAttribute('data-dr-pl') || x.hasAttribute('data-dr-pl-team')) refreshWarn();
    else if (x.hasAttribute('data-dr-clk')) { var sc = x.closest('.dr-gen').querySelector('[data-dr-sec]'); sc.disabled = !x.checked; }
    else if (x.hasAttribute('data-dr-tteam')) { var sd = x.getAttribute('data-dr-tteam'); D.dlg[sd] = Number(x.value) || null; D.dlg[sd + '_players'] = {}; D.dlg[sd + '_slots'] = {}; draw(); }
    else if (x.hasAttribute('data-dr-mode')) { touch().mode = x.value; draw(); }
    else if (x.hasAttribute('data-dr-all')) { D.all = !!x.value; draw(); }
    else if (x.hasAttribute('data-dr-map')) { D.file.map[D.file.res.unknown[Number(x.getAttribute('data-dr-map'))]] = x.value; draw(); }
    else if (x.hasAttribute('data-dr-file')) { var f = x.files && x.files[0]; if (f) f.arrayBuffer().then(function (b) { return F.read(b, f.name); }).then(useOrderSheets, function () { D.file = { res: { picks: [], unknown: [] }, map: {} }; draw(); }); }
  }
  /* Drag a line of a list (the teams of round 1, the picks of the saved order): the mouse anywhere on the line, a finger on its grip. */
  function onDown(e) {
    var row = e.target.closest('[data-dg]'), root = row && row.closest('[data-dr-drag]'), x0 = e.clientX, y0 = e.clientY, on = false;
    if (!root || e.button || (e.pointerType !== 'mouse' && !e.target.closest('.dr-grip')) || D.busy) return;
    var move = function (v) {
      if (!on && Math.abs(v.clientX - x0) + Math.abs(v.clientY - y0) < 6) return;
      if (!on) { on = true; row.classList.add('dr-drag'); document.documentElement.classList.add('dr-dragging'); }
      v.preventDefault();
      var n = document.elementFromPoint(v.clientX, v.clientY), to = n && n.closest('[data-dg]'), box = root.closest('.dr-scroll, .dr-left-p');
      if (box) { var q = box.getBoundingClientRect(); if (v.clientY > q.bottom - 30) box.scrollTop += 12; else if (v.clientY < q.top + 30) box.scrollTop -= 12; }
      if (to && to !== row && root.contains(to)) to.parentNode.insertBefore(row, row.compareDocumentPosition(to) & 4 ? to.nextSibling : to);
    };
    var up = function (v) {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      if (!on) return;
      row.classList.remove('dr-drag'); document.documentElement.classList.remove('dr-dragging');
      var stop1 = function (c) { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', stop1, true); setTimeout(function () { window.removeEventListener('click', stop1, true); }, 0);   // the end of a drag is not a click
      if (v.type === 'pointercancel') { draw(); return; }
      var rows = [].slice.call(root.querySelectorAll('[data-dg]')), ids = rows.map(function (z) { return Number(z.getAttribute('data-dg')); });
      if (root.getAttribute('data-dr-drag') === 'teams') { if (ids.join() !== ord().ids.join()) touch().ids = ids; draw(); return; }
      if (ids.join() === D.s.picks.map(function (k) { return k.id; }).join() && rows.every(function (z) { return K.pick(D.s, Number(z.getAttribute('data-dg'))).round === Number(z.closest('[data-r]').getAttribute('data-r')); })) return;
      saveOrder(rows.map(function (z) { var k = K.pick(D.s, Number(z.getAttribute('data-dg'))); return { round: Number(z.closest('[data-r]').getAttribute('data-r')), team_id: k.team_id, id: k.id }; })).then(function () { D.ord = null; draw(); });
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }
  /* The keyboard on a grip: up and down move the team. */
  function gripKey(e) {
    var g = e.target.getAttribute && e.target.getAttribute('data-dr-grip'), d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (g === null || !d) return;
    e.preventDefault(); var i = Number(g), o = ord(), x = o.ids[i]; if (o.ids[i + d] === undefined) return;
    touch(); o.ids[i] = o.ids[i + d]; o.ids[i + d] = x; draw(); var n = el.querySelector('[data-dr-grip="' + (i + d) + '"]'); if (n) n.focus();
  }
  function onKey(e) { gripKey(e); if (e.key === 'Escape' && D && (D.dlg || heldTrade())) { if (!D.dlg) D.hid = heldTrade().id; D.dlg = null; draw(); } }
  /* ctx: { lang, api, err(r), season, seasons, league, draftUrl, importHref, teamsHref, rulesHref, draftHref, host (the presenter's page), hostHref, onSeason(id), openModal(m) } */
  function mount(node, ctx) {
    if (!ctx.host) closeSheet(true);
    var key = ctx.season.id + ':' + ctx.league.slug, open = el && el !== node && D && D.key === key && D.dlg ? el.querySelector('.ta-modal') : null;
    stop(); C = ctx; el = node;
    if (!D || D.key !== key) D = fresh(key);
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange); el.addEventListener('pointerdown', onDown); el.addEventListener('keydown', onKey);
    wakeUp(); draw(); var again = open && el.querySelector('.ta-modal'); if (again) again.parentNode.replaceChild(open, again);   // the admin page was drawn again: the open window stays as the person left it
    loadState();
    timer = setInterval(beat, 2000); tick = setInterval(clockTick, 500);
  }
  window.LDDraft = { mount: mount, stop: stop };
})();
