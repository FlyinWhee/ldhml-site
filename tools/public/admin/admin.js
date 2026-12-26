/* LDHML admin area. Talks to /api/admin/... (tools/src/admin-api.js). Plain JavaScript, no framework, fr/en.
 * Leagues and teams look and link like the stats site (shared/look.js: LDLook; docs/presentation.md).
 * Data of the current season: /data/season.json (built by build.mjs). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var lang = 'fr';
  try { var sv = localStorage.getItem('ldhml-lang'); if (sv === 'fr' || sv === 'en') lang = sv; } catch (e) { /* storage can be blocked */ }

  var STR = {
    fr: {
      title: 'Administration', signIn: 'Connexion administrateur', emailLabel: 'Adresse courriel', sendCode: 'Recevoir un code',
      codeSent: 'Si cette adresse a un compte administrateur, un code vient d’être envoyé à {e}. Il expire dans 10 minutes.', magicReady: 'Connexion de {e} : le code du courriel est déjà rempli. Cliquez sur « Se connecter ».',
      codeLabel: 'Code à 6 chiffres', verify: 'Se connecter', otherEmail: 'Utiliser une autre adresse', devCode: 'Code (développement local) : {c}',
      signOut: 'Déconnexion', tabCaptains: 'Capitaines', tabSeasons: 'Saisons', tabAudit: 'Journal',
      season: 'Saison', noSeason: 'Créez d’abord une saison (onglet Saisons).',
      newCaptain: 'Nouveau capitaine', name: 'Nom', email: 'Courriel', player: 'Joueur (facultatif)',
      playerHint: 'Si le capitaine joue, choisissez son nom : son profil de joueur sera lié.', create: 'Créer',
      nCaptains: '{n} capitaines', nCaptain: '1 capitaine', noCaptains: 'Aucun capitaine pour le moment.', accessIn: 'Accès · {s}', noAccess: 'Aucun accès pour cette saison.',
      otherSeasons: '+{n} dans une autre saison', grant: 'Donner l’accès', league: 'Ligue', team: 'Équipe', chooseLeague: 'Ligue…', chooseTeam: 'Équipe…',
      revoke: 'Retirer l’accès', disable: 'Désactiver', enable: 'Réactiver', disabled: 'Désactivé', lastLogin: 'Dernière connexion : {d}', never: 'Jamais connecté',
      noData: 'Pas de données d’équipes pour cette saison. Les données des outils couvrent la saison {s}.', profile: 'Profil de joueur',
      leaguesOfSeason: 'Ligues de la saison', leaguesHint: 'Pour la saison choisie : chaque ligue, active ou non, ses règles et ses équipes.', seasons: 'Saisons', newSeason: 'Nouvelle saison', nbhpaId: 'No de saison NBHPA', status: 'Statut', st_upcoming: 'En préparation', st_active: 'En cours', st_archived: 'Archivée',
      created: 'Créée', key: 'Clé', noSeasons: 'Aucune saison.', seasonHint: 'Chaque outil et chaque accès appartient à une saison. Le no NBHPA lie la saison aux statistiques.',
      audit: 'Journal des actions', when: 'Quand', who: 'Qui', what: 'Action', target: 'Cible', detail: 'Détail', auditNote: 'Les 100 dernières actions.', system: 'Système (script)',
      edit: 'Modifier', save: 'Enregistrer', cancel: 'Annuler', editEmailNote: 'Un nouveau courriel ferme les sessions ouvertes du capitaine et annule un code en attente.',
      saved: 'Enregistré.', confirmRevoke: 'Retirer cet accès ?', confirmDisable: 'Désactiver ce capitaine ? Ses sessions seront fermées.', del: 'Supprimer', deleted: 'Supprimé.',
      confirmDeleteCap: 'Supprimer définitivement {n} ? Le compte, ses accès (toutes les saisons) et ses données personnelles dans le journal seront effacés. Impossible d’annuler.',
      confirmDeleteSeason: 'Supprimer la saison {n} ? Impossible d’annuler.', e_season_in_use: 'Des capitaines ont encore un accès actif dans cette saison. Retirez ces accès d’abord.',
      e_email: 'Adresse courriel invalide.', e_code: 'Code invalide ou expiré.', e_session: 'Votre session a expiré. Reconnectez-vous.',
      chH: 'Champions', chHint: 'Le gagnant des séries de chaque ligue, pour {n}. NBHPA ne le donne pas : choisissez-le ici. Le site public le montre environ 2 minutes après (une carte sur la page de la ligue et de l’équipe).', chNone: '— Pas encore —',
      chNoSeason: 'Créez d’abord la saison du site public ({n}, no NBHPA {no}) dans « Saisons » ci-dessus. Aucun joueur, équipe ou capitaine n’est requis.', chPending: 'pas encore sur le site', chNoToken: 'Le site public ne peut pas être mis à jour d’ici : la clé GitHub manque (GITHUB_TOKEN). Le choix est gardé et partira avec le prochain rafraîchissement.',
      chPublished: 'Champion enregistré. Le site public sera à jour dans environ 2 minutes.', chSavedOnly: 'Champion enregistré. Il partira sur le site au prochain rafraîchissement des données.', e_champ_season: 'Créez d’abord la saison {name} (no NBHPA {no}).', e_snapshot: 'Les données du site ne sont pas disponibles. Réessayez.',
      e_season: 'Saison invalide : un nom est requis, et les no NBHPA (saison, séries) doivent être des nombres différents.', e_season_exists: 'Cette saison existe déjà.',
      e_captain: 'Capitaine invalide : un nom et un courriel sont requis.', e_captain_exists: 'Un capitaine a déjà ce courriel.', e_access: 'Accès invalide.',
      e_no_season_data: 'Pas de données d’équipes pour cette saison.', e_team: 'Équipe introuvable.', e_access_exists: 'Ce capitaine a déjà cet accès.',
      e_server: 'Erreur du serveur. Réessayez.', e_origin: 'Requête refusée.', e_net: 'Le serveur ne répond pas.',
      lang: 'English', foot: 'Outils LDHML. Les courriels restent dans la base de données des outils, jamais sur le site public.',
      tabPlayers: 'Joueurs', tabTeams: 'Équipes', tabRules: 'Règles', section: 'Section',
      playersLede: 'La liste des joueurs de la section pour la saison choisie : salaires, et équipes dans chaque ligue de la section. Une personne reste la même d’une saison à l’autre.',
      addPlayer: 'Ajouter un joueur…', addToList: 'Ajouter une personne existante à la liste', personField: 'Personne', salaryS: 'Salaire joueur (M)', salaryG: 'Salaire gardien (M)', add: 'Ajouter',
      newPerson: 'Nouvelle personne', sex: 'Sexe', sexM: 'H', sexF: 'F', birth: 'Naissance', month: 'Mois', year: 'Année',
      filterName: 'Filtrer par nom', nPlayers: '{n} joueurs', noPlayers: 'Aucun joueur dans cette liste.', teamsCol: 'Équipes', removeFromList: 'Retirer de la liste',
      confirmRemoveList: 'Retirer {n} de la liste de cette section pour cette saison ?', confirmDeletePerson: 'Supprimer définitivement {n} ? Toutes les saisons : listes et alignements. Impossible d’annuler.',
      seedHint: 'Tests locaux : « node tools/scripts/seed-local.mjs » remplit les listes et les alignements à partir des données actuelles.',
      teamsLede: 'Les équipes de la ligue : leurs capitaines et leurs alignements officiels. Seuls les administrateurs les modifient.', rosterH: 'Alignement', orNewCaptain: 'Ou créer un nouveau capitaine', accounts: 'Comptes des capitaines ({n})', e_pickOrNew: 'Choisissez un capitaine, ou entrez le nom et le courriel d’un nouveau.',
      importTeams: 'Importer les équipes des données NBHPA', noTeams: 'Aucune équipe pour cette saison.', newTeam: 'Nouvelle équipe', abb: 'Code', nbhpaTeam: 'No d’équipe NBHPA (facultatif)',
      pos: 'Position', posS: 'Joueur', posG: 'Gardien', payroll: 'Masse salariale : {v}', payrollCap: 'Masse salariale : {v} / {c}', overCap: 'au-dessus du plafond', missingSalary: '{n} sans salaire',
      removeFromRoster: 'Retirer de l’alignement', confirmRemoveRoster: 'Retirer {n} de cette équipe ? L’historique reste.', confirmDeleteTeam: 'Supprimer l’équipe {n} ?', emptyRoster: 'Alignement vide.',
      noTeamsYet: 'Aucune équipe pour cette saison : créez-les dans l’onglet Équipes.',
      rulesLede: 'Une ligne de réglages par ligue et par saison. Les vérifications des remplacements s’y appuieront, une règle à la fois.',
      salaryCap: 'Plafond salarial (M)', minAgeM: 'Âge min. hommes', minAgeF: 'Âge min. femmes', minAgeG: 'Âge min. gardiens', notes: 'La règle en mots', ruleNone: 'Aucune règle.',
      e_person: 'Personne invalide : un nom est requis ; naissance : mois de 1 à 12 avec une année.', e_person_exists: 'Cette personne existe déjà (même no de site ou NBHPA).',
      e_section_player: 'Ajout invalide (les salaires sont des nombres positifs).', e_on_roster: 'Cette personne est dans un alignement de cette section. Retirez-la d’abord.',
      e_team_exists: 'Cette équipe existe déjà.', e_team_in_use: 'Cette équipe a des joueurs ou un capitaine actif. Retirez-les d’abord.', e_roster: 'Ajout invalide.',
      e_not_registered: 'Cette personne n’est pas dans la liste des joueurs de cette section pour cette saison.', e_already_on_roster: 'Déjà dans une équipe de cette ligue cette saison : {team}.',
      e_rules: 'Règles invalides (nombres positifs).'
    },
    en: {
      title: 'Administration', signIn: 'Admin sign-in', emailLabel: 'Email address', sendCode: 'Get a code',
      codeSent: 'If this address has an admin account, a code was just sent to {e}. It expires in 10 minutes.', magicReady: 'Signing in {e}: the code from the email is already filled in. Click "Sign in".',
      codeLabel: '6-digit code', verify: 'Sign in', otherEmail: 'Use another address', devCode: 'Code (local development): {c}',
      signOut: 'Sign out', tabCaptains: 'Captains', tabSeasons: 'Seasons', tabAudit: 'Log',
      season: 'Season', noSeason: 'Create a season first (Seasons tab).',
      newCaptain: 'New captain', name: 'Name', email: 'Email', player: 'Player (optional)',
      playerHint: 'If the captain plays, pick their name: their player profile gets linked.', create: 'Create',
      nCaptains: '{n} captains', nCaptain: '1 captain', noCaptains: 'No captain yet.', accessIn: 'Access · {s}', noAccess: 'No access for this season.',
      otherSeasons: '+{n} in another season', grant: 'Give access', league: 'League', team: 'Team', chooseLeague: 'League…', chooseTeam: 'Team…',
      revoke: 'Remove access', disable: 'Disable', enable: 'Enable', disabled: 'Disabled', lastLogin: 'Last sign-in: {d}', never: 'Never signed in',
      noData: 'No team data for this season. The tools data covers the {s} season.', profile: 'Player profile',
      leaguesOfSeason: 'Leagues of the season', leaguesHint: 'For the chosen season: each league, active or not, its rules and its teams.', seasons: 'Seasons', newSeason: 'New season', nbhpaId: 'NBHPA season no.', status: 'Status', st_upcoming: 'In preparation', st_active: 'Active', st_archived: 'Archived',
      created: 'Created', key: 'Key', noSeasons: 'No season.', seasonHint: 'Every tool and every access belongs to a season. The NBHPA no. links the season to the stats.',
      audit: 'Action log', when: 'When', who: 'Who', what: 'Action', target: 'Target', detail: 'Detail', auditNote: 'The last 100 actions.', system: 'System (script)',
      edit: 'Edit', save: 'Save', cancel: 'Cancel', editEmailNote: 'A new email closes the captain’s open sessions and cancels a pending code.',
      saved: 'Saved.', confirmRevoke: 'Remove this access?', confirmDisable: 'Disable this captain? Their sessions will be closed.', del: 'Delete', deleted: 'Deleted.',
      confirmDeleteCap: 'Delete {n} for good? The account, its access (every season) and its personal data in the log will be erased. This cannot be undone.',
      confirmDeleteSeason: 'Delete the {n} season? This cannot be undone.', e_season_in_use: 'Captains still have active access in this season. Remove that access first.',
      e_email: 'Invalid email address.', e_code: 'Invalid or expired code.', e_session: 'Your session expired. Sign in again.',
      chH: 'Champions', chHint: 'The playoff winner of each league, for {n}. NBHPA does not give it: pick it here. The public site shows it about 2 minutes later (a card on the league and team pages).', chNone: '— Not yet —',
      chNoSeason: 'First create the season of the public site ({n}, NBHPA no. {no}) in “Seasons” above. No player, team or captain is needed.', chPending: 'not on the site yet', chNoToken: 'The public site cannot be updated from here: the GitHub key is missing (GITHUB_TOKEN). The pick is kept and goes out with the next refresh.',
      chPublished: 'Champion saved. The public site will be up to date in about 2 minutes.', chSavedOnly: 'Champion saved. It goes to the site with the next data refresh.', e_champ_season: 'First create the season {name} (NBHPA no. {no}).', e_snapshot: 'The site data is not available. Try again.',
      e_season: 'Invalid season: a name is required, and the NBHPA nos. (season, playoffs) must be different numbers.', e_season_exists: 'This season already exists.',
      e_captain: 'Invalid captain: a name and an email are required.', e_captain_exists: 'A captain already has this email.', e_access: 'Invalid access.',
      e_no_season_data: 'No team data for this season.', e_team: 'Team not found.', e_access_exists: 'This captain already has this access.',
      e_server: 'Server error. Try again.', e_origin: 'Request refused.', e_net: 'The server does not answer.',
      lang: 'Français', foot: 'LDHML tools. Emails stay in the tools database, never on the public site.',
      tabPlayers: 'Players', tabTeams: 'Teams', tabRules: 'Rules', section: 'Section',
      playersLede: 'The section player list for the chosen season: salaries, and teams in each league of the section. A person stays the same person from one season to the next.',
      addPlayer: 'Add a player…', addToList: 'Add an existing person to the list', personField: 'Person', salaryS: 'Skater salary (M)', salaryG: 'Goalie salary (M)', add: 'Add',
      newPerson: 'New person', sex: 'Sex', sexM: 'M', sexF: 'W', birth: 'Birth', month: 'Month', year: 'Year',
      filterName: 'Filter by name', nPlayers: '{n} players', noPlayers: 'No player in this list.', teamsCol: 'Teams', removeFromList: 'Remove from the list',
      confirmRemoveList: 'Remove {n} from this section’s list for this season?', confirmDeletePerson: 'Delete {n} for good? Every season: lists and rosters. This cannot be undone.',
      seedHint: 'Local tests: "node tools/scripts/seed-local.mjs" fills the lists and rosters from the current data.',
      teamsLede: 'The teams of the league: their captains and official rosters. Only admins change them.', rosterH: 'Roster', orNewCaptain: 'Or create a new captain', accounts: 'Captain accounts ({n})', e_pickOrNew: 'Pick a captain, or enter the name and email of a new one.',
      importTeams: 'Import the teams from the NBHPA data', noTeams: 'No team for this season.', newTeam: 'New team', abb: 'Code', nbhpaTeam: 'NBHPA team no. (optional)',
      pos: 'Position', posS: 'Skater', posG: 'Goalie', payroll: 'Payroll: {v}', payrollCap: 'Payroll: {v} / {c}', overCap: 'over the cap', missingSalary: '{n} without a salary',
      removeFromRoster: 'Remove from the roster', confirmRemoveRoster: 'Remove {n} from this team? The history stays.', confirmDeleteTeam: 'Delete the team {n}?', emptyRoster: 'Empty roster.',
      noTeamsYet: 'No team for this season: create them in the Teams tab.',
      rulesLede: 'One row of settings per league and season. Replacement checks will use it, one rule at a time.',
      salaryCap: 'Salary cap (M)', minAgeM: 'Min. age men', minAgeF: 'Min. age women', minAgeG: 'Min. age goalies', notes: 'The rule in words', ruleNone: 'No rule.',
      e_person: 'Invalid person: a name is required; birth: month 1 to 12 with a year.', e_person_exists: 'This person already exists (same site or NBHPA no.).',
      e_section_player: 'Invalid addition (salaries are positive numbers).', e_on_roster: 'This person is on a roster of this section. Remove them first.',
      e_team_exists: 'This team already exists.', e_team_in_use: 'This team has players or an active captain. Remove them first.', e_roster: 'Invalid addition.',
      e_not_registered: 'This person is not on this section’s player list for this season.', e_already_on_roster: 'Already on a team of this league this season: {team}.',
      e_rules: 'Invalid rules (positive numbers).'
    }
  };
  /* Texts added with the scope bar and the modals. */
  var STR2 = {
    fr: {
      captainsLede: 'Les capitaines de la ligue choisie, équipe par équipe. Un capitaine peut avoir des accès dans plusieurs ligues.',
      teamCaptains: 'Capitaines', noCaptainTeam: 'Aucun capitaine.', addCaptainToTeam: 'Ajouter un capitaine', withoutAccess: 'Capitaines sans accès dans cette ligue ({n})',
      giveAccess: 'Donner un accès', accessTitle: 'Donner un accès · {l}', captainField: 'Capitaine', chooseCaptain: 'Capitaine…', editCaptainTitle: 'Modifier le capitaine',
      newPersonTitle: 'Nouvelle personne', addExisting: 'Ajouter une personne existante', editPersonTitle: 'Modifier {n}', editTeamTitle: 'Modifier l’équipe', newTeamTitle: 'Nouvelle équipe · {l}',
      close: 'Fermer', plAll: 'Toute la section', plIn: 'Dans cette ligue', plFree: 'Sans équipe dans cette ligue', elsewhere: 'Ailleurs :',
      noTeamsLeague: 'Aucune équipe dans cette ligue pour cette saison.',
      tabSetup: 'Configuration', setupLede: 'Ce qui se règle une fois par saison : les saisons, puis pour chaque ligue ses règles et ses équipes (avec le lien vers NBHPA).',
      rulesH: 'Règles', teamsSetup: 'Équipes', nTeamsLg: '{n} équipes', playersShort: 'Joueurs', importLeague: 'Importer les équipes depuis NBHPA',
      setupLink: 'Les équipes se créent et se modifient dans',
      colS: 'J$', colG: 'G$', colSFull: 'Salaire joueur (millions)', colGFull: 'Salaire gardien (millions)', fAll: 'Tous', fAllData: 'Toutes les données',
      fNoSal: 'Sans salaire', fNoBirth: 'Sans naissance', fNoNid: 'Sans no NBHPA', from: 'de', to: 'à',
      fAllPos: 'Toutes positions', fSkaters: 'Joueurs', fGoalies: 'Gardiens', colPos: 'Salaire', colPosFull: 'Salaire à sa position (G$ pour un gardien, J$ sinon), en millions',
      colNid: 'NBHPA', colNidFull: 'No de joueur NBHPA (obligatoire à partir de 2027)', nidField: 'No NBHPA (facultatif)',
      nidHint: 'Le no de joueur NBHPA deviendra obligatoire en 2027 (compte NBHPA requis pour tous). Il lie la personne aux statistiques.',
      editSeason: 'Modifier la saison', confirmActivate: 'Mettre « {n} » en cours ? À faire quand cette saison commence : pour la préparer, laissez-la « En préparation ». {o} passera en Archivée (lecture seule).',
      archivedBanner: 'Saison archivée : lecture seule. Pour la modifier, changez son statut dans Configuration.', e_season_archived: 'Cette saison est archivée : lecture seule.',
      liveMismatch: 'Le site public montre la saison {p} (no NBHPA {pn}) ; la saison en cours des outils est {t} (no NBHPA {tn}). Changez l’une des deux (docs/operations.md, « Nouvelle saison »).',
      noLive: 'Aucune saison en cours. Choisissez-en une dans Configuration (Modifier, Statut : En cours).', liveHint: 'En préparation : une saison que vous préparez (équipes, joueurs, repêchage). Rien ne change sur le site public. En cours : la saison des capitaines et du site public, une seule à la fois. Gardez la dernière saison en cours jusqu’au début de la prochaine. Archivée : lecture seule.',
      leagueOn: 'Active cette saison', leagueOffNote: 'Ligue désactivée pour cette saison : elle n’apparaît plus dans les outils pour cette saison, et ne prend plus de remplacements. Ses données restent.',
      e_league_off: 'Cette ligue est désactivée pour cette saison.', e_season_league: 'Réglage invalide.',
      gameNew: 'Ajouter un match', gameEdit: 'Modifier le match', importGames: 'Importer le calendrier NBHPA', away: 'Visiteurs', home: 'Receveurs', venue: 'Lieu', court: 'Surface',
      date: 'Date', time: 'Heure', gameCancelled: 'Match annulé (il disparaît du calendrier)', confirmDeleteGame: 'Supprimer ce match ?',
      gameNewNote: 'Le calendrier des outils est le leur : un match ajouté ici existe même sans NBHPA.', gameEditNote: 'Un match modifié ici ne sera plus changé par l’import NBHPA.',
      calEmpty: 'Aucun match au calendrier pour cette ligue. Importez le calendrier NBHPA, ou ajoutez des matchs (✎ Modifier).',
      gamesImported: 'Calendrier importé : {a} nouveaux matchs, {u} changements ({k} modifiés à la main, laissés tels quels).',
      todoNoGames: 'Aucun match au calendrier.', todoNbhpa: 'Calendrier NBHPA : {a} nouveaux matchs, {u} changements à importer.',
      e_game: 'Match invalide (date, et deux équipes différentes de la ligue).', e_no_season_data: 'Le calendrier NBHPA de cette saison n’est pas dans les données du site.', e_game_in_use: 'Des remplacements visent ce match : annulez-le plutôt.',
      posSs: 'J', posGs: 'G', suTitle: 'Inscriptions', suMen: 'hommes', suWomen: 'femmes', suGoalies: 'gardiens', suPoolK: 'sans équipe',
      suHow: 'Les joueurs inscrits dans cette ligue cette saison. Sans équipe = le bassin du repêchage. Un joueur ajouté à une équipe est inscrit par le fait même. Un remplaçant ne s’inscrit pas : il est sur la liste de la section, avec son salaire.',
      suAdd: 'Inscrire', suNone: 'Aucune inscription pour cette ligue.', suNoTeam: 'Sans équipe', suRemove: 'Retirer l’inscription',
      suH_pool: 'Sans équipe ({n})', suH_team: 'Dans une équipe ({n})',
      confirmDelSignup: 'Retirer l’inscription de {n} ?',
      suChipPool: 'inscrit, sans équipe', suChipSub: 'Remplaçant', plSubs: 'Remplaçants',
      e_signup: 'Choisissez une personne de la liste.', e_signup_exists: 'Cette personne est déjà inscrite dans cette ligue.',
      tabOverview: 'Aperçu', tabLgSetup: 'Réglages', tabDraft: 'Repêchage', importBtn: 'Importer une liste (Excel, formulaire)', draftGo: 'Repêchage →',
      ftH: 'Fonctions', ftHint: 'Ce qui n’est pas utilisé reste caché des pages d’administration. Rien n’est supprimé : une fonction rallumée retrouve ses données.', ft_subs: 'Remplacements', ft_cal: 'Calendrier', ft_pay: 'Paiements', ft_captains: 'Capitaines (comptes et accès)', ftOn: 'Affiché', e_feature: 'Fonction inconnue.', ctxAll: 'Toute la LDHML', ctxLabel: 'Où vous êtes', navLabel: 'Pages',
      todoMissRow: '{s} : {w}', todoNbhpaRow: 'Calendrier NBHPA : {a} nouveaux matchs, {u} changements (importer)', todoNeverRow: 'capitaine(s) jamais connecté(s)',
      colTeamsSeason: 'Équipes cette saison', colLogin: 'Dernière connexion', neverShort: 'Jamais', capSearch: 'Filtrer par nom ou courriel', noCapsMatch: 'Aucun capitaine ne correspond.',
      cf_all: 'Tous', cf_noaccess: 'Sans équipe', cf_never: 'Jamais connectés', cf_off: 'Désactivés', nbhpaShort: 'No NBHPA', leagueOnShort: 'Active',
      capsHint: 'Un compte par personne : un capitaine peut avoir des équipes dans plusieurs ligues. Donner un accès ici ou depuis la carte d’une équipe.',
      backCaps: '← Configuration · Capitaines', capNotFound: 'Ce capitaine n’existe plus.', loading: 'Chargement…', capAccount: 'Compte', capActive: 'Actif',
      capAccess: 'Accès cette saison', accHistory: 'Tous les accès, toutes saisons ({n})', accGiven: 'Donné', accRevoked: 'Retiré', accOpen: 'en cours',
      capPlayer: 'Joueur (dans les outils)', capNoPerson: 'Aucun profil de joueur lié. « Modifier » pour le lier, si ce capitaine joue.', capPersonMissing: 'Le profil lié n’est pas encore dans les outils.',
      capNoList: 'Sur aucune liste de section.', capRequests: 'Remplacements déclarés', capNoRequests: 'Aucun remplacement déclaré.', capLines: '{n} joueur(s)',
      adminsH: 'Administrateurs', newAdmin: 'Nouvel administrateur', editAdmin: 'Modifier l’administrateur', superTag: 'Super admin',
      adminsHint: 'Visible des super admins seulement. Un super admin est défini dans le secret SUPER_ADMINS du serveur : il ne se désactive ni ne se supprime ici.',
      superNote: 'défini sur le serveur', meNote: 'vous', newAdminNote: 'La personne se connecte avec un code envoyé à ce courriel.', adminEmailNote: 'le courriel ne change pas (supprimez et recréez au besoin).',
      adminAdded: 'Administrateur ajouté.', confirmDisableAdmin: 'Désactiver cet administrateur ? Ses sessions seront fermées.', confirmDeleteAdmin: 'Supprimer l’administrateur {n} ? Le journal garde ses actions.',
      e_admin: 'Nom et courriel valides requis.', e_admin_exists: 'Ce courriel est déjà un administrateur.', e_super_admin: 'Un super admin se change dans SUPER_ADMINS, sur le serveur.', e_self: 'Vous ne pouvez pas faire ça à votre propre compte.', e_super_only: 'Réservé aux super admins.',
      qs_pending: 'À valider', qs_approved: 'Validé', qs_refused: 'Refusé', noUpcomingSubs: 'Aucun remplacement pour les prochains matchs.', pastSubs: 'Matchs passés ({n})', publicStats: 'Statistiques publiques', teamNotFound: 'Cette équipe n’existe pas dans cette saison.', pastGames: 'Matchs joués ({n})', backPlayers: '← Joueurs de la section',
      personNotFound: 'Cette personne n’existe plus.', personWho: 'Identité', personCaptain: 'Compte de capitaine', personSeason: '{s} cette saison', personNotListed: 'Pas sur la liste de la section cette saison.',
      personAlsoIn: 'Aussi dans {s} →', personWasAbsent: 'absent, remplacé par {n}', personReplaced: 'remplace {n}', personNoSubs: 'Aucun remplacement.', personHistory: 'Historique', personOnList: 'Sur la liste',
demoTitle: 'Démo', demoLede: 'Version de démonstration, en lecture seule : on peut tout voir, rien ne se modifie.', demoKey: 'Clé de démo', demoEnter: 'Entrer',
      demoBanner: 'Démo · lecture seule : les changements sont refusés', demoDate: ' · date simulée : {d} (pour essayer les matchs à venir)', e_demo_readonly: 'Démo : les changements sont désactivés.', e_demo_key: 'Clé de démo invalide.',
      tabValider: 'À valider', pillValider: 'à valider', dayToday: 'ce soir', dayTomorrow: 'demain', dayPast: 'match passé',
      backValider: '← À valider', reqNotFound: 'Ce remplacement n’existe plus (annulé ou supprimé).', reqTitle: 'Remplacement no {n}', reqLeagueQueue: 'Remplacements · {l}',
      rfH: 'Données du site public', rfOpen: 'Rafraîchir →', rfBack: '← Configuration',
      rfLede: 'Rafraîchit les statistiques du site public sans script sur un ordinateur : ce navigateur lit NBHPA (les mêmes étapes que npm run fetch:force), puis les données vérifiées sont publiées sur GitHub. Le site public se reconstruit en une minute environ.',
      rfSumHint: 'Lire NBHPA et publier les statistiques du site public (GitHub Pages), avec le journal de chaque étape.',
      rfLast: 'Dernière publication : {at}, par {by} ({lg}).', rfNever: 'Aucune publication depuis les outils.', rfLeagues: 'Ligues à lire', rfDataOf: 'données du {d}', rfNoData: 'pas de données',
      rfPace: 'Environ 4 requêtes par ligue, plus les sommaires de match récents ; une à la fois, 1,5 s entre chacune (environ 1 minute pour tout). Gardez cet onglet ouvert : la lecture s’arrête quand il est caché.',
      rfGo: 'Lancer le rafraîchissement', rfStop: 'Arrêter', rfLog: 'Journal', rfOpenLink: 'ouvrir', rfSuperOnly: 'Réservé aux super admins.',
      rf_loadErr: 'Impossible de charger la dernière version des étapes. Rien n’a été lu. Rechargez la page, puis relancez.',
      rf_base: 'Départ : commit {sha} de {repo} ({branch}).', rf_baseErr: 'Impossible de lire le dépôt GitHub ({error}).',
      rf_notConfigured: 'Pas encore configuré : le Worker n’a pas le secret GITHUB_TOKEN (docs/tools.md).',
      rf_league: '{lg} : lecture de NBHPA…', rf_step_standings: 'classement', rf_step_players: 'statistiques des joueurs', rf_step_goalies: 'statistiques des gardiens', rf_step_schedule: 'calendrier',
      rf_step_po_standings: 'séries : classement', rf_step_po_players: 'séries : statistiques des joueurs', rf_step_po_goalies: 'séries : statistiques des gardiens', rf_step_po_schedule: 'séries : calendrier',
      rf_poSeason: 'Séries : saison NBHPA no {no} (Configuration, la saison).', rf_poOff: 'Séries : plus de saison de séries (la saison NBHPA no {no} est retirée du site).',
      rf_poOk: '{lg}, séries : {games} matchs, {box} sommaires.', rf_poKept: '{lg}, séries : non lues, les données en place restent.',
      seOrder: 'Ordre', seOrderF: 'Numéro d’ordre', seOrderHint: 'L’année et un numéro (exemple : 2027-01). Il place les saisons l’une après l’autre ; le nom est libre. Vide = saison de pratique : elle ne compte pas dans l’ordre et personne n’y doit rien.',
      seNewNote: 'La saison commence vide et « à venir ». Ensuite, dans la page Équipes de chaque ligue, vous reprenez ce que vous voulez de la dernière saison. Les numéros NBHPA s’ajoutent plus tard (Modifier).', seMade: 'Saison « {n} » créée. Ouvrez une ligue pour la préparer.',
      laH: 'Dernière saison', laBtn: 'Dernière saison : {n}', laTeam: 'Équipe', laAll: 'Toutes les équipes', laClose: 'Fermer le panneau',
      laIntroT: 'Reprenez une équipe entière, ou un joueur à la fois. Chacun revient avec son salaire. Rien n’est retiré de {n}.', laIntroD: '« Protéger » met le joueur dans son équipe. « Liste » le met dans la liste à repêcher. Chacun revient avec son salaire. Rien n’est retiré de {n}.',
      laTeamsAll: 'Ajouter les équipes et leurs capitaines ({n})', laEverybody: 'Reprendre toutes les équipes et leurs joueurs ({n})', laRest: 'Mettre tous les autres dans la liste à repêcher ({n})', laWhole: 'Toute l’équipe ({n})', laAddTeam: 'Ajouter l’équipe', laFree: 'Sans équipe',
      laAdd: 'Ajouter', laCap: 'Capitaine', laProtect: 'Protéger', laPool: 'Liste', laInPool: 'dans la liste', laHere: 'Déjà là', laNow: 'maintenant {n}', laNoTeams: 'Cette ligue n’avait pas d’équipe dans {n}.', laNew: 'Cette équipe n’était pas dans {n}. Choisissez une équipe dans la liste.',
      laStartH: 'Préparer cette ligue', laStart: 'Aucune équipe pour cette saison. {n} avait {t} équipes et {c} capitaines.', laTake: 'Reprendre les équipes et les capitaines', laZero: 'Partir de zéro', laNot: 'Pas jouée cette saison', laNoCaps: 'Aucun capitaine n’est marqué dans {n}. Vous pouvez en marquer un : page Équipes, Modifier, bouton C.', laNotPlayed: 'Cette ligue n’est pas jouée cette saison.', laPlayed: 'Elle est jouée, finalement',
      laDone: 'Repris : {x}.', laNothing: 'Rien à ajouter : tout est déjà là.', laSet: 'Voir les équipes et les joueurs de {n}, et en reprendre un.', la_teams: ['équipe', 'équipes'], la_caps: ['capitaine', 'capitaines'], la_players: ['joueur', 'joueurs'], capMark: 'Capitaine de l’équipe', capTag: 'C',
      e_season_seq: 'Numéro d’ordre invalide : l’année, un tiret, un numéro (exemple : 2027-01).', e_season_seq_used: 'Une autre saison a déjà ce numéro d’ordre.', e_carry_from: 'Aucune saison avant celle-ci dans l’ordre.', e_roster: 'Ce joueur n’est plus dans cette équipe.',
      poId: 'No de saison NBHPA des séries', poIdHint: 'Facultatif. Les séries ont leur propre saison NBHPA (exemple : « LDHML AUTOMNE 2026 SÉRIES »). Le site public les montre avec cette saison après la prochaine mise à jour des données du site public.', poShort: 'séries {n}', e_season_po: 'Le no des séries doit être un nombre, et différent du no de la saison.',
      rf_step_recaps: '{n} sommaires de match à lire (nouveaux matchs, et matchs lus moins de 6 h après leur début)', rf_step_recap: 'sommaire {i}/{n} : match {id} ({date})', rf_warn: '{msg}',
      rf_leagueOk: '{lg} : {teams} équipes, {games} matchs, {players} joueurs, {goalies} gardiens, {box} sommaires.',
      rf_refused: '{lg} : refusé, les données en place restent ({problems}).', rf_leagueErr: '{lg} : erreur ({msg}). Les données en place restent.',
      rf_paused: 'En pause : l’onglet est caché.', rf_resumed: 'Reprise.', rf_stopped: 'Arrêté. Rien n’est publié.',
      rf_rate: 'NBHPA demande de ralentir (429) : arrêt. Réessayez dans 5 minutes. Rien n’est publié.', rf_nothing: 'Aucune ligue lue correctement : rien à publier.',
      rf_regErr: 'Impossible de lire le registre des personnes : rien n’est publié.', rf_regRefused: 'Registre des personnes non modifié : {problems}.',
      rf_registry: 'Registre des personnes : {total} personnes, {added} nouvelles, {changed} mises à jour.', rf_regSame: 'Registre des personnes : {total} personnes, aucun changement.',
      rf_publishing: 'Envoi de {n} fichiers à GitHub…', rf_pubErr: 'Publication refusée : {error}{detail}. Rien n’est publié.', rf_published: 'Publié : commit {sha}.',
      rf_build: 'Construction du site : {status}…', rf_live: 'Le site public est à jour.', rf_buildFail: 'La construction du site a échoué : voir GitHub Actions.',
      rf_buildLong: 'La construction prend du temps : vérifiez le site dans quelques minutes.',
      rfSt_queued: 'en file d’attente', rfSt_in_progress: 'en cours', rfSt_waiting: 'en attente', rfSt_pending: 'en attente', rfSt_requested: 'demandée', rfSt_unknown: 'inconnue',
      rfE_reload_page: 'cette page est une ancienne version : rechargez-la, puis relancez',
      rfE_too_soon: 'une publication a eu lieu il y a moins de 2 minutes', rfE_moved: 'le dépôt a changé pendant la lecture (relancez)', rfE_check: 'un fichier n’a pas passé les vérifications',
      rfE_not_configured: 'le secret GITHUB_TOKEN manque', rfE_github: 'GitHub a refusé', rfE_super_only: 'réservé aux super admins', rfE_demo_readonly: 'refusé par la démo',
      cf_multi: 'Plusieurs équipes', noTeamShort: 'Aucune équipe', backConfig: '← Configuration', capsManage: 'Gérer les capitaines →', capsSumAll: 'capitaines',
      capsLede: 'Tous les comptes de capitaine. L’accès se donne depuis la carte d’une équipe ; tout le reste (accès, modifier, désactiver, supprimer) se fait sur la page du capitaine.', allLeaguesF: 'Toutes les ligues',
      account: 'Compte', seasonNow: 'Saison : {n} · {st}', seasonBack: 'Revenir à la saison en cours ({n})', pLeagues: 'Les ligues', secPlayers: 'Joueurs de la section →', lcVal: 'à valider', lcNoVal: 'Rien à valider ✓', lcNoGames: 'Aucun match à venir', lcNoRules: 'Règles à définir', lgInactive: 'Inactive cette saison', lgNoCap: '{n} sans capitaine', ovAllCaps: 'toutes ont un capitaine', ovNoRules: 'aucune règle',
      ovAges: 'âges {m} / {f} / {g}', ovSeeTeams: 'Voir les équipes →', payrollShort: 'Masse', accountsLink: 'Comptes des capitaines',
      configLede: 'Ce qui vaut pour toute la LDHML : les saisons, les ligues actives de la saison et les comptes des capitaines.',
      leaguesHint2: 'Une ligue inactive est cachée du travail courant. Ses règles et ses équipes se règlent dans ses Réglages.',
      lgSetupLede: 'Ce qui se règle une fois par saison pour cette ligue : active ou non, ses règles et ses équipes (avec le lien vers NBHPA).',
      tabMore: 'Plus', langShort: 'EN', filters: 'Filtres',
      tabHome: 'Accueil', homeTitle: 'Tableau de bord', kToValidate: 'À valider', kNextNight: 'Prochaine soirée', kNoCaptain: 'Équipes sans capitaine', kMissing: 'Données à compléter',
      kOfTeams: 'sur {n} équipes', kOnFile: '{n} remplacement(s) déclaré(s)', kMissSub: 'joueurs sans salaire · {b} sans naissance · {d} sans no NBHPA', kNothing: 'rien à valider', kAllComplete: 'tout est complet',
      pToValidate: 'À valider', seeAllSubs: 'Voir tous les remplacements →', noPending: 'Rien à valider. ✓', pNights: 'Prochaines soirées', pTodo: 'À compléter',
      todoNoCap: '{n} équipe(s) sans capitaine', todoRules: 'Ligues sans règles :', todoMiss: '{n} sans salaire · {b} sans naissance · {d} sans no NBHPA', todoNever: '{n} capitaine(s) jamais connecté(s)',
      todoNone: 'Tout est complet. ✓', auditLink: 'Journal des actions →', nightGames: '{n} match(s)', nightSubs: '{v} validé(s) · {p} à valider', noNight: 'Aucun match à venir.',
      sortDefault: 'Tri par défaut (hommes, femmes, gardiens ; salaire)', editOn: '✎ Modifier', editOff: 'Terminer les modifications', editMode: 'Mode modification',
      tabCal: 'Calendrier', calLede: 'Les soirées de match de la ligue choisie : pour chaque équipe, ce qui change ce soir-là (remplaçants validés ✓ ou à valider !, absents), avec la masse salariale du soir.',
      calNoData: 'Pas de calendrier pour cette saison dans les données.', calNone: 'Aucun match ce soir-là.', backCal: '← Calendrier',
      tabSubs: 'Remplacements', subsLede: 'Les remplacements déclarés dans la ligue choisie, vérifiés avant d’arriver ici : vous les validez. Vous pouvez aussi en déclarer un pour un capitaine.',
      newSub: 'Déclarer un remplacement', backTeams: '← Équipes', backSubs: '← Remplacements', subForTeam: 'Remplacement', subTitle: 'Remplacement · {l}', subSaved: 'Remplacement déclaré.', noSubs: 'Aucun remplacement.',
      sf_pending: 'À valider', sf_approved: 'Validés', sf_refused: 'Refusés', sf_all: 'Tous',
      approve: 'Valider', refuse: 'Refuser', cancelReq: 'Annuler le remplacement', decisionNote: 'Note pour le capitaine (facultatif)',
      confirmApproveFail: 'Des vérifications échouent pour ce remplacement. Le valider quand même ?', confirmCancelReq: 'Annuler ce remplacement ? Il sera supprimé.',
      approved: 'Remplacement validé.', refused: 'Remplacement refusé.', cancelledMsg: 'Remplacement annulé et supprimé.',
      e_not_pending: 'Ce remplacement a déjà été traité.', e_not_open: 'Ce remplacement n’est plus ouvert.', e_decision: 'Décision invalide.',
      e_note_required: 'Une vérification échoue : une note est requise.', e_game: 'Match invalide.', e_replacement: 'Remplacement invalide.',
      teamM: 'Hommes par équipe', teamF: 'Femmes par équipe', teamMix: 'Hommes et femmes par équipe : sans compter le gardien. Vide : pas de vérification. Le repêchage avertit quand un choix ou un échange ne respecte pas ces règles ou le plafond, sans jamais bloquer.',
      ageOn: 'Âge compté', ageOnGame: 'à la date du match', ageOnYear: 'dans l’année du match',
      tabPay: 'Paiements', payLede: 'Ce que chaque joueur de la ligue doit cette saison, et ce qu’il a payé. Un joueur ajouté à la ligue (alignement ou inscription) doit le prix de la ligue ; un forfait de plusieurs saisons couvre les saisons suivantes. Les paiements partiels comptent contre un seul montant.',
      payPriceLine: 'Prix de la saison : {p}', payPlanLine: 'forfait {n} saisons : {p}', payNoPrice: 'Prix de la ligue non fixé : les montants restent vides.', payPriceEdit: 'Modifier le prix →',
      payKOwing: 'Reste à payer', payKOwingSub: '{n} joueurs', payKPaid: 'Reçu', payKPaidSub: 'payé en entier : {n}', payPlayer: 'Joueur', payKTotal: 'Total dû', payKPlayers: '{n} joueurs', payKNoPrice: 'Sans montant',
      payF_all: 'Tous', payF_owing: 'À payer', payF_paid: 'Payé', payF_noprice: 'Sans montant', payQ: 'Chercher un joueur…',
      payAmount: 'Montant', payPaid: 'Payé', payStatus: 'État', payLast: 'Dernier paiement', payAdd: '+ Paiement', payDetails: 'Détails', payNoTeam: 'sans équipe', payLeft: 'a quitté la ligue',
      pst_due: 'Doit {b}', pst_partial: 'Reste {b}', pst_paid: 'Payé', pst_noprice: 'Montant à fixer', pst_none: 'Aucune inscription', planK: 'Forfait {k}/{n}', planN: 'forfait {n} saisons',
      payAddTitle: 'Paiement · {n}', payOwes: 'Montant {a} · payé {p} · reste {b}', payAmountIn: 'Montant reçu ($)', payMethod: 'Mode de paiement (optionnel)', payNote: 'Note (optionnel)',
      payDateNote: 'La date du paiement est celle de l’entrée.', payAddBtn: 'Enregistrer le paiement', paySaved: 'Paiement enregistré.', payNone: 'Aucun paiement.', payHist: 'Paiements',
      payIns: 'Inscription', paySeasons: 'Saisons couvertes', payInsNote: 'Le montant et la durée restent sur cette inscription : un changement du prix de la ligue ne les touche pas.', payFrom: 'depuis {s}',
      payToPlan: 'Passer au forfait {n} saisons ({p})', payToSingle: 'Revenir à une saison ({p})', confirmPayDel: 'Supprimer ce paiement de {a} ?', payDeleted: 'Paiement supprimé.',
      priceH: 'Prix', priceSeason: 'Prix d’une saison ($)', pricePlanOn: 'Offrir un forfait de plusieurs saisons', pricePlan: 'Prix du forfait ($)', pricePlanN: 'Nombre de saisons',
      priceNote: 'Un réglage de la ligue, pas de la saison : changez-le quand le prix change. Chaque inscription garde son montant.', priceFilled: 'Prix enregistré. {n} inscription(s) sans montant l’ont reçu.',
      personPay: 'Paiements', personNoPay: 'Aucune inscription.', e_payment: 'Montant invalide.', e_inscription: 'Inscription invalide.', e_price: 'Prix invalide (un forfait demande son prix).', e_no_plan: 'La ligue n’offre pas de forfait.'
    },
    en: {
      captainsLede: 'The captains of the chosen league, team by team. A captain can have access in several leagues.',
      teamCaptains: 'Captains', noCaptainTeam: 'No captain.', addCaptainToTeam: 'Add a captain', withoutAccess: 'Captains without access in this league ({n})',
      giveAccess: 'Give access', accessTitle: 'Give access · {l}', captainField: 'Captain', chooseCaptain: 'Captain…', editCaptainTitle: 'Edit the captain',
      newPersonTitle: 'New person', addExisting: 'Add an existing person', editPersonTitle: 'Edit {n}', editTeamTitle: 'Edit the team', newTeamTitle: 'New team · {l}',
      close: 'Close', plAll: 'Whole section', plIn: 'In this league', plFree: 'No team in this league', elsewhere: 'Elsewhere:',
      noTeamsLeague: 'No team in this league for this season.',
      tabSetup: 'Setup', setupLede: 'What you set once a season: the seasons, then for each league its rules and its teams (with the NBHPA link).',
      rulesH: 'Rules', teamsSetup: 'Teams', nTeamsLg: '{n} teams', playersShort: 'Players', importLeague: 'Import the teams from NBHPA',
      setupLink: 'Teams are created and edited in',
      colS: 'S$', colG: 'G$', colSFull: 'Skater salary (millions)', colGFull: 'Goalie salary (millions)', fAll: 'All', fAllData: 'All data',
      fNoSal: 'No salary', fNoBirth: 'No birth date', fNoNid: 'No NBHPA no.', from: 'from', to: 'to',
      fAllPos: 'All positions', fSkaters: 'Skaters', fGoalies: 'Goalies', colPos: 'Salary', colPosFull: 'Salary at their position (G$ for a goalie, S$ otherwise), in millions',
      colNid: 'NBHPA', colNidFull: 'NBHPA player no. (required from 2027)', nidField: 'NBHPA no. (optional)',
      nidHint: 'The NBHPA player no. becomes required in 2027 (an NBHPA account for everyone). It links the person to the stats.',
      editSeason: 'Edit the season', confirmActivate: 'Make “{n}” the current season? Do this when that season starts: to prepare it, leave it “In preparation”. {o} will become Archived (read only).',
      archivedBanner: 'Archived season: read only. To change it, change its status in Setup.', e_season_archived: 'This season is archived: read only.',
      liveMismatch: 'The public site shows the {p} season (NBHPA no. {pn}); the tools’ current season is {t} (NBHPA no. {tn}). Change one of them (docs/operations.md, “New season”).',
      noLive: 'No current season. Choose one in Setup (Edit, Status: Active).', liveHint: 'In preparation: a season that you prepare (teams, players, draft). Nothing changes on the public site. Active: the season of the captains and the public site, one at a time. Keep the last season active until the next one starts. Archived: read only.',
      leagueOn: 'Active this season', leagueOffNote: 'League switched off for this season: it no longer shows in the tools for this season and takes no replacement. Its data stays.',
      e_league_off: 'This league is switched off for this season.', e_season_league: 'Invalid setting.',
      gameNew: 'Add a game', gameEdit: 'Edit the game', importGames: 'Import the NBHPA schedule', away: 'Visitors', home: 'Home', venue: 'Venue', court: 'Court',
      date: 'Date', time: 'Time', gameCancelled: 'Game cancelled (it leaves the schedule)', confirmDeleteGame: 'Delete this game?',
      gameNewNote: 'The tools have their own schedule: a game added here exists even without NBHPA.', gameEditNote: 'A game changed here is no longer changed by the NBHPA import.',
      calEmpty: 'No game in the schedule for this league. Import the NBHPA schedule, or add games (✎ Edit).',
      gamesImported: 'Schedule imported: {a} new games, {u} changes ({k} changed by hand, left as they are).',
      todoNoGames: 'No game in the schedule.', todoNbhpa: 'NBHPA schedule: {a} new games, {u} changes to import.',
      e_game: 'Invalid game (a date, and two different teams of the league).', e_no_season_data: 'The NBHPA schedule of this season is not in the site data.', e_game_in_use: 'Replacements point to this game: cancel it instead.',
      posSs: 'S', posGs: 'G', suTitle: 'Sign-ups', suMen: 'men', suWomen: 'women', suGoalies: 'goalies', suPoolK: 'no team',
      suHow: 'The players signed up in this league this season. No team = the draft pool. A player put on a team is signed up by that. A replacement player does not sign up: they are on the section list, with their salary.',
      suAdd: 'Sign up', suNone: 'No sign-up for this league.', suNoTeam: 'No team', suRemove: 'Remove the sign-up',
      suH_pool: 'No team ({n})', suH_team: 'On a team ({n})',
      confirmDelSignup: 'Remove the sign-up of {n}?',
      suChipPool: 'signed up, no team', suChipSub: 'Replacement', plSubs: 'Replacements',
      e_signup: 'Choose a person from the list.', e_signup_exists: 'This person is already signed up in this league.',
      tabOverview: 'Overview', tabLgSetup: 'Settings', tabDraft: 'Draft', importBtn: 'Import a list (Excel, form)', draftGo: 'Draft →',
      ftH: 'Features', ftHint: 'What is not used stays hidden from the admin pages. Nothing is deleted: a feature switched on again finds its data.', ft_subs: 'Replacements', ft_cal: 'Schedule', ft_pay: 'Payments', ft_captains: 'Captains (accounts and access)', ftOn: 'Shown', e_feature: 'Unknown feature.', ctxAll: 'All of LDHML', ctxLabel: 'Where you are', navLabel: 'Pages',
      todoMissRow: '{s}: {w}', todoNbhpaRow: 'NBHPA schedule: {a} new games, {u} changes (import)', todoNeverRow: 'captain(s) never signed in',
      colTeamsSeason: 'Teams this season', colLogin: 'Last sign-in', neverShort: 'Never', capSearch: 'Filter by name or email', noCapsMatch: 'No captain matches.',
      cf_all: 'All', cf_noaccess: 'No team', cf_never: 'Never signed in', cf_off: 'Disabled', nbhpaShort: 'NBHPA no.', leagueOnShort: 'On',
      capsHint: 'One account per person: a captain can have teams in several leagues. Give access here or from a team card.',
      backCaps: '← Setup · Captains', capNotFound: 'This captain no longer exists.', loading: 'Loading…', capAccount: 'Account', capActive: 'Active',
      capAccess: 'Access this season', accHistory: 'Every access, all seasons ({n})', accGiven: 'Given', accRevoked: 'Removed', accOpen: 'current',
      capPlayer: 'Player (in the tools)', capNoPerson: 'No player profile linked. “Edit” to link one, if this captain plays.', capPersonMissing: 'The linked profile is not in the tools yet.',
      capNoList: 'On no section list.', capRequests: 'Replacements declared', capNoRequests: 'No replacement declared.', capLines: '{n} player(s)',
      adminsH: 'Admins', newAdmin: 'New admin', editAdmin: 'Edit the admin', superTag: 'Super admin',
      adminsHint: 'Seen by super admins only. A super admin is set in the server secret SUPER_ADMINS: they cannot be disabled or deleted here.',
      superNote: 'set on the server', meNote: 'you', newAdminNote: 'The person signs in with a code sent to this email.', adminEmailNote: 'the email does not change (delete and create again if needed).',
      adminAdded: 'Admin added.', confirmDisableAdmin: 'Disable this admin? Their sessions will be closed.', confirmDeleteAdmin: 'Delete the admin {n}? The log keeps their actions.',
      e_admin: 'A valid name and email are required.', e_admin_exists: 'This email is already an admin.', e_super_admin: 'A super admin is changed in SUPER_ADMINS, on the server.', e_self: 'You cannot do that to your own account.', e_super_only: 'Super admins only.',
      qs_pending: 'To validate', qs_approved: 'Validated', qs_refused: 'Refused', noUpcomingSubs: 'No replacement for the upcoming games.', pastSubs: 'Past games ({n})', publicStats: 'Public stats', teamNotFound: 'This team does not exist in this season.', pastGames: 'Games played ({n})', backPlayers: '← Section players',
      personNotFound: 'This person no longer exists.', personWho: 'Identity', personCaptain: 'Captain account', personSeason: '{s} this season', personNotListed: 'Not on the section list this season.',
      personAlsoIn: 'Also in {s} →', personWasAbsent: 'absent, replaced by {n}', personReplaced: 'replaces {n}', personNoSubs: 'No replacement.', personHistory: 'History', personOnList: 'On the list',
demoTitle: 'Demo', demoLede: 'Demo version, read only: you can see everything, nothing can be changed.', demoKey: 'Demo key', demoEnter: 'Enter',
      demoBanner: 'Demo · read only: changes are refused', demoDate: ' · simulated date: {d} (to try the upcoming games)', e_demo_readonly: 'Demo: changes are turned off.', e_demo_key: 'Invalid demo key.',
      tabValider: 'To validate', pillValider: 'to validate', dayToday: 'tonight', dayTomorrow: 'tomorrow', dayPast: 'game played',
      backValider: '← To validate', reqNotFound: 'This replacement no longer exists (cancelled or deleted).', reqTitle: 'Replacement no {n}', reqLeagueQueue: 'Replacements · {l}',
      rfH: 'Public site data', rfOpen: 'Refresh →', rfBack: '← Setup',
      rfLede: 'Refreshes the public site stats without a script on a computer: this browser reads NBHPA (the same steps as npm run fetch:force), then the checked data is published to GitHub. The public site rebuilds in about a minute.',
      rfSumHint: 'Read NBHPA and publish the public site stats (GitHub Pages), with a log of each step.',
      rfLast: 'Last publish: {at}, by {by} ({lg}).', rfNever: 'No publish from the tools yet.', rfLeagues: 'Leagues to read', rfDataOf: 'data of {d}', rfNoData: 'no data',
      rfPace: 'About 4 requests per league, plus the recent box scores; one at a time, 1.5 s apart (about 1 minute in all). Keep this tab open: reading pauses while it is hidden.',
      rfGo: 'Start the refresh', rfStop: 'Stop', rfLog: 'Log', rfOpenLink: 'open', rfSuperOnly: 'Super admins only.',
      rf_loadErr: 'Cannot load the newest version of the steps. Nothing was read. Reload the page, then start again.',
      rf_base: 'Start: commit {sha} of {repo} ({branch}).', rf_baseErr: 'Cannot read the GitHub repository ({error}).',
      rf_notConfigured: 'Not set up yet: the Worker has no GITHUB_TOKEN secret (docs/tools.md).',
      rf_league: '{lg}: reading NBHPA…', rf_step_standings: 'standings', rf_step_players: 'player stats', rf_step_goalies: 'goalie stats', rf_step_schedule: 'schedule',
      rf_step_po_standings: 'playoffs: standings', rf_step_po_players: 'playoffs: player stats', rf_step_po_goalies: 'playoffs: goalie stats', rf_step_po_schedule: 'playoffs: schedule',
      rf_poSeason: 'Playoffs: NBHPA season no. {no} (Setup, the season).', rf_poOff: 'Playoffs: no playoff season any more (NBHPA season no. {no} leaves the site).',
      rf_poOk: '{lg}, playoffs: {games} games, {box} box scores.', rf_poKept: '{lg}, playoffs: not read, the saved data stays.',
      seOrder: 'Order', seOrderF: 'Order number', seOrderHint: 'The year and a number (for example 2027-01). It puts the seasons one after the other; the name is free. Empty = a practice season: it is outside the order and nobody owes anything there.',
      seNewNote: 'The season starts empty and “upcoming”. Then, on the Teams page of each league, you take what you want from last season. The NBHPA numbers come later (Edit).', seMade: 'Season “{n}” created. Open a league to prepare it.',
      laH: 'Last season', laBtn: 'Last season: {n}', laTeam: 'Team', laAll: 'All the teams', laClose: 'Close the panel',
      laIntroT: 'Take a whole team, or one player at a time. Everybody comes back with their salary. Nothing is removed from {n}.', laIntroD: '“Protect” puts the player on their team. “List” puts them in the list to draft. Everybody comes back with their salary. Nothing is removed from {n}.',
      laTeamsAll: 'Add the teams and their captains ({n})', laEverybody: 'Take all the teams and their players ({n})', laRest: 'Put everybody else in the list to draft ({n})', laWhole: 'The whole team ({n})', laAddTeam: 'Add the team', laFree: 'No team',
      laAdd: 'Add', laCap: 'Captain', laProtect: 'Protect', laPool: 'List', laInPool: 'in the list', laHere: 'Already here', laNow: 'now {n}', laNoTeams: 'This league had no team in {n}.', laNew: 'This team was not in {n}. Choose a team in the list.',
      laStartH: 'Prepare this league', laStart: 'No team for this season. {n} had {t} teams and {c} captains.', laTake: 'Take the teams and the captains', laZero: 'Start from zero', laNot: 'Not played this season', laNoCaps: 'No captain is marked in {n}. You can mark one: Teams page, Edit, the C button.', laNotPlayed: 'This league is not played this season.', laPlayed: 'It is played after all',
      laDone: 'Taken: {x}.', laNothing: 'Nothing to add: everything is already here.', laSet: 'See the teams and the players of {n}, and take one.', la_teams: ['team', 'teams'], la_caps: ['captain', 'captains'], la_players: ['player', 'players'], capMark: 'Captain of the team', capTag: 'C',
      e_season_seq: 'Invalid order number: the year, a dash, a number (for example 2027-01).', e_season_seq_used: 'Another season already has this order number.', e_carry_from: 'No season before this one in the order.', e_roster: 'This player is not on this team any more.',
      poId: 'NBHPA playoff season no.', poIdHint: 'Optional. The playoffs have their own NBHPA season (for example “LDHML AUTOMNE 2026 SÉRIES”). The public site shows them with this season after the next public site data refresh.', poShort: 'playoffs {n}', e_season_po: 'The playoff no. must be a number, and not the season no.',
      rf_step_recaps: '{n} box scores to read (new games, and games read less than 6 h after their start)', rf_step_recap: 'box score {i}/{n}: game {id} ({date})', rf_warn: '{msg}',
      rf_leagueOk: '{lg}: {teams} teams, {games} games, {players} players, {goalies} goalies, {box} box scores.',
      rf_refused: '{lg}: refused, the current data stays ({problems}).', rf_leagueErr: '{lg}: error ({msg}). The current data stays.',
      rf_paused: 'Paused: the tab is hidden.', rf_resumed: 'Resumed.', rf_stopped: 'Stopped. Nothing is published.',
      rf_rate: 'NBHPA asks us to slow down (429): stopped. Try again in 5 minutes. Nothing is published.', rf_nothing: 'No league read correctly: nothing to publish.',
      rf_regErr: 'Cannot read the people registry: nothing is published.', rf_regRefused: 'People registry not changed: {problems}.',
      rf_registry: 'People registry: {total} people, {added} new, {changed} updated.', rf_regSame: 'People registry: {total} people, no change.',
      rf_publishing: 'Sending {n} files to GitHub…', rf_pubErr: 'Publish refused: {error}{detail}. Nothing is published.', rf_published: 'Published: commit {sha}.',
      rf_build: 'Site build: {status}…', rf_live: 'The public site is up to date.', rf_buildFail: 'The site build failed: see GitHub Actions.',
      rf_buildLong: 'The build takes a while: check the site in a few minutes.',
      rfSt_queued: 'queued', rfSt_in_progress: 'in progress', rfSt_waiting: 'waiting', rfSt_pending: 'pending', rfSt_requested: 'requested', rfSt_unknown: 'unknown',
      rfE_reload_page: 'this page is an old version: reload it, then start again',
      rfE_too_soon: 'a publish ran less than 2 minutes ago', rfE_moved: 'the repository changed during the reading (start again)', rfE_check: 'a file failed the checks',
      rfE_not_configured: 'the GITHUB_TOKEN secret is missing', rfE_github: 'GitHub refused', rfE_super_only: 'super admins only', rfE_demo_readonly: 'refused by the demo',
      cf_multi: 'Several teams', noTeamShort: 'No team', backConfig: '← Setup', capsManage: 'Manage the captains →', capsSumAll: 'captains',
      capsLede: 'Every captain account. Access is given from a team card; everything else (access, edit, disable, delete) is on the captain’s page.', allLeaguesF: 'All leagues',
      account: 'Account', seasonNow: 'Season: {n} · {st}', seasonBack: 'Back to the live season ({n})', pLeagues: 'The leagues', secPlayers: 'Section players →', lcVal: 'to validate', lcNoVal: 'Nothing to validate ✓', lcNoGames: 'No upcoming game', lcNoRules: 'Rules to set', lgInactive: 'Off this season', lgNoCap: '{n} without a captain', ovAllCaps: 'all have a captain', ovNoRules: 'no rules',
      ovAges: 'ages {m} / {f} / {g}', ovSeeTeams: 'See the teams →', payrollShort: 'Payroll', accountsLink: 'Captain accounts',
      configLede: 'What counts for all of LDHML: the seasons, the leagues active this season and the captain accounts.',
      leaguesHint2: 'A league that is off is hidden from the daily work. Its rules and teams are set in its Settings.',
      lgSetupLede: 'What you set once a season for this league: on or off, its rules and its teams (with the NBHPA link).',
      tabMore: 'More', langShort: 'FR', filters: 'Filters',
      tabHome: 'Home', homeTitle: 'Dashboard', kToValidate: 'To validate', kNextNight: 'Next game night', kNoCaptain: 'Teams without a captain', kMissing: 'Data to complete',
      kOfTeams: 'of {n} teams', kOnFile: '{n} replacement(s) declared', kMissSub: 'players without a salary · {b} without birth date · {d} without NBHPA no.', kNothing: 'nothing to validate', kAllComplete: 'everything is complete',
      pToValidate: 'To validate', seeAllSubs: 'See all the replacements →', noPending: 'Nothing to validate. ✓', pNights: 'Next game nights', pTodo: 'To complete',
      todoNoCap: '{n} team(s) without a captain', todoRules: 'Leagues without rules:', todoMiss: '{n} without a salary · {b} without birth date · {d} without NBHPA no.', todoNever: '{n} captain(s) never signed in',
      todoNone: 'Everything is complete. ✓', auditLink: 'Action log →', nightGames: '{n} game(s)', nightSubs: '{v} validated · {p} to validate', noNight: 'No upcoming game.',
      sortDefault: 'Default order (men, women, goalies; salary)', editOn: '✎ Edit', editOff: 'Finish editing', editMode: 'Edit mode',
      tabCal: 'Schedule', calLede: 'The game nights of the chosen league: for each team, what changes that night (replacements validated ✓ or to validate !, absent players), with the night’s payroll.',
      calNoData: 'No schedule for this season in the data.', calNone: 'No game that night.', backCal: '← Schedule',
      tabSubs: 'Replacements', subsLede: 'The replacements declared in the chosen league, checked before they get here: you validate them. You can also declare one for a captain.',
      newSub: 'Declare a replacement', backTeams: '← Teams', backSubs: '← Replacements', subForTeam: 'Replacement', subTitle: 'Replacement · {l}', subSaved: 'Replacement declared.', noSubs: 'No replacement.',
      sf_pending: 'To validate', sf_approved: 'Validated', sf_refused: 'Refused', sf_all: 'All',
      approve: 'Validate', refuse: 'Refuse', cancelReq: 'Cancel the replacement', decisionNote: 'Note for the captain (optional)',
      confirmApproveFail: 'Some checks fail for this replacement. Validate it anyway?', confirmCancelReq: 'Cancel this replacement? It will be deleted.',
      approved: 'Replacement validated.', refused: 'Replacement refused.', cancelledMsg: 'Replacement cancelled and deleted.',
      e_not_pending: 'This replacement was already handled.', e_not_open: 'This replacement is no longer open.', e_decision: 'Invalid decision.',
      e_note_required: 'A check fails: a note is required.', e_game: 'Invalid game.', e_replacement: 'Invalid replacement.',
      teamM: 'Men per team', teamF: 'Women per team', teamMix: 'Men and women per team: the goalie is not counted. Empty: no check. The draft warns when a pick or a trade breaks these rules or the cap, and never blocks.',
      ageOn: 'Age counted', ageOnGame: 'on the game date', ageOnYear: 'during the game’s year',
      tabPay: 'Payments', payLede: 'What each player of the league owes this season, and what they paid. A player added to the league (roster or sign-up) owes the league price; a multi-season plan covers the next seasons. Partial payments count against one amount.',
      payPriceLine: 'Season price: {p}', payPlanLine: '{n}-season plan: {p}', payNoPrice: 'League price not set: the amounts stay empty.', payPriceEdit: 'Change the price →',
      payKOwing: 'Still owed', payKOwingSub: '{n} players', payKPaid: 'Received', payKPaidSub: 'paid in full: {n}', payPlayer: 'Player', payKTotal: 'Total due', payKPlayers: '{n} players', payKNoPrice: 'No amount',
      payF_all: 'All', payF_owing: 'To pay', payF_paid: 'Paid', payF_noprice: 'No amount', payQ: 'Find a player…',
      payAmount: 'Amount', payPaid: 'Paid', payStatus: 'Status', payLast: 'Last payment', payAdd: '+ Payment', payDetails: 'Details', payNoTeam: 'no team', payLeft: 'left the league',
      pst_due: 'Owes {b}', pst_partial: '{b} left', pst_paid: 'Paid', pst_noprice: 'Amount to set', pst_none: 'No inscription', planK: 'Plan {k}/{n}', planN: '{n}-season plan',
      payAddTitle: 'Payment · {n}', payOwes: 'Amount {a} · paid {p} · left {b}', payAmountIn: 'Amount received ($)', payMethod: 'Payment method (optional)', payNote: 'Note (optional)',
      payDateNote: 'The payment date is the entry date.', payAddBtn: 'Save the payment', paySaved: 'Payment saved.', payNone: 'No payment.', payHist: 'Payments',
      payIns: 'Inscription', paySeasons: 'Seasons covered', payInsNote: 'The amount and length stay on this inscription: a change of the league price does not touch them.', payFrom: 'since {s}',
      payToPlan: 'Switch to the {n}-season plan ({p})', payToSingle: 'Back to one season ({p})', confirmPayDel: 'Delete this payment of {a}?', payDeleted: 'Payment deleted.',
      priceH: 'Price', priceSeason: 'One season ($)', pricePlanOn: 'Offer a multi-season plan', pricePlan: 'Plan price ($)', pricePlanN: 'Number of seasons',
      priceNote: 'A league setting, not a season one: change it when the price changes. Each inscription keeps its amount.', priceFilled: 'Price saved. {n} inscription(s) with no amount got it.',
      personPay: 'Payments', personNoPay: 'No inscription.', e_payment: 'Invalid amount.', e_inscription: 'Invalid inscription.', e_price: 'Invalid price (a plan needs its price).', e_no_plan: 'The league offers no plan.'
    }
  };
  Object.keys(STR2).forEach(function (k) { Object.keys(STR2[k]).forEach(function (n) { STR[k][n] = STR2[k][n]; }); });
  var t = function (k, v) { var s = STR[lang][k] != null ? STR[lang][k] : k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; };

  /* ---------- state ----------
   * The context comes first (owner, 2026-10-17): LDHML (home, configuration, log) > section (its player list) > league
   * (overview, schedule, teams, replacements, settings). The route says where we are: #/, #/config, #/audit, #/<section>,
   * #/<section>/<league>[/<tab>]. The last league is remembered in this browser; old links (#teams, #cal…) land there. */
  var S = { me: null, step: 'email', email: '', devCode: '', msg: null, level: 'ldhml', tab: 'home', seasons: [], captains: [], audit: [], data: null, seasonId: null,
    section: null, league: null, plLeague: null, teams: [], rules: [], players: [], allPeople: [], pq: '', plf: '', pf: { pos: '', sex: '', miss: '', smin: '', smax: '' }, ps: { k: 'grp', d: 1 }, modal: null, accountsOpen: false,
    subs: [], pending: {}, admins: [], sf: 'pending', sub: null, subFrom: '', flash: null, cal: null, calDate: null, dash: null, edit: false, features: {}, urls: {}, last: null, lastOpen: false, lastTeam: '' };
  /* A part of the tools that is switched off (src/features.js) is hidden: tabs, panels, counts. Its address still works. */
  var on = function (k) { return S.features[k] !== false; };
  var isDraft = function (l) { return !!l && l.section === 'draft'; };
  var TOP_TABS = ['home', 'config', 'audit'], LEAGUE_TABS = ['overview', 'draft', 'cal', 'teams', 'subs', 'pay', 'setup', 'import'];
  var LEGACY = { home: 'home', audit: 'audit', setup: 'config', seasons: 'config', captains: 'config', rules: 'setup', teams: 'teams', cal: 'cal', subs: 'subs', players: 'players' };
  try { var sc = JSON.parse(localStorage.getItem('ldhml-admin-scope') || 'null'); if (sc) { S.section = sc.section || null; S.league = sc.league || null; } } catch (e) { /* storage can be blocked */ }
  /* The season being prepared stays open from one visit to the next, so nobody has to make it current to work in it (owner, 2026-12-26).
   * Only an upcoming season is remembered; the chip at the top always says it and goes back to the current one. */
  function seasonKept() { try { var id = Number(localStorage.getItem('ldhml-admin-season')); return S.seasons.filter(function (x) { return x.id === id && x.status === 'upcoming'; })[0]; } catch (e) { return null; } }
  function keepSeason() { var c = curSeason(); try { if (c && c.status === 'upcoming') localStorage.setItem('ldhml-admin-season', c.id); else localStorage.removeItem('ldhml-admin-season'); } catch (e) { /* ignore */ } }
  function saveScope() { try { localStorage.setItem('ldhml-admin-scope', JSON.stringify({ section: S.section, league: S.league })); } catch (e) { /* ignore */ } }

  function api(path, method, body) {
    return fetch('/api/admin' + path, { method: method || 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); },
        function () { return { ok: false, status: 0, data: { error: 'net' } }; });
  }
  var errMsg = function (r) { return t('e_' + ((r.data && r.data.error) || 'server'), r.data || {}); };
  function say(kind, text) { S.msg = { kind: kind, text: text }; }

  /* ---------- stats data helpers: leagues, teams, players (public) ---------- */
  var leagueOf = function (slug) { return S.data && S.data.leagues.filter(function (l) { return l.slug === slug; })[0]; };
  var site = function () { return (S.data && S.data.siteUrl) || '/'; };
  var nameOf = function (s) { return s && s.name ? (s.name[lang] || s.name.fr) : ''; };
  var curSeason = function () { return S.seasons.filter(function (x) { return x.id === S.seasonId; })[0]; };
  var leagueHome = function (l) { return site() + l.sectionPath + '/' + l.path + '/'; };
  /* Links inside the admin (the context first): the LDHML level, a section, a league (and one of its tabs). */
  var secOf = function (key) { return ((S.data && S.data.sections) || []).filter(function (x) { return x.key === key; })[0]; };
  var hrefCap = function (id) { return '#/config/captain/' + id; };
  var hrefTeam = function (slug, id) { return hrefL(slug, 'teams') + '/' + id; };
  var hrefP = function (id, sec) { return hrefS(sec || S.section) + '/players/' + id; };
  /* The page of the stats site, as an explicit secondary link (a new tab). */
  var pubLink = function (href) { return href ? '<a class="lnk ta-ext" href="' + esc(href) + '" target="_blank" rel="noopener">' + t('publicStats') + ' ↗</a>' : ''; };
  var hrefTop = function (tab) { return '#/' + (tab && tab !== 'home' ? tab : ''); };
  var hrefS = function (key) { var x = secOf(key); return x ? '#/' + x.path : '#/'; };
  var hrefL = function (slug, tab) { var l = leagueOf(slug); return l ? '#/' + l.sectionPath + '/' + l.path + (tab && tab !== 'overview' ? '/' + tab : '') : '#/'; };
  /* A league switched off for the chosen season (season_leagues.enabled = 0) is hidden from the working tabs; Configuration shows it. */
  var leagueOff = function (slug) { return S.rules.some(function (r) { return r.league === slug && r.enabled === 0; }); };
  var sectionLeagues = function () { return S.data ? S.data.leagues.filter(function (l) { return l.section === S.section && !leagueOff(l.slug); }) : []; };
  var money = function (v) { return v == null ? '—' : (Math.round(v * 100) / 100) + 'M'; };   // salaries are in millions
  var personName = function (id) { var p = S.data && S.data.people.filter(function (x) { return x.id === id; })[0]; return p ? p.name : id; };
  /* A person (a tools people row): their player page in the admin, in the section of the context. */
  var personCell = function (p, sec) { return p.id ? '<a class="lnk" href="' + hrefP(p.id, sec) + '">' + esc(p.name) + '</a>' : esc(p.name); };
  /* A person in a league context (a roster or sign-up row, person_id): their player page, in that league's section. */
  function personIn(slug, p) { return personCell({ id: p.person_id, name: p.name }, (leagueOf(slug) || {}).section); }
  var fmt = function (sec) { return sec ? new Date(sec * 1000).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }) : ''; };
  /* League and team identity (docs/presentation.md): league badges, team chips and crests from shared/look.js. */
  var leagueOnly = function (l, link) { return window.LDLook.leagueBadge({ slug: l.slug, short: l.short, name: l.name, logo: l.logo }, { href: link === false ? '' : hrefL(l.slug), title: l.name, theme: l.theme }); };
  /* A team in a badge: the league opens the league in the admin, the team chip opens the team page (teamRef = our team id). */
  function teamBadge(slug, abb, name, teamRef) {
    var l = leagueOf(slug) || { slug: slug, short: slug, name: slug, theme: 'default' };
    return window.LDLook.leagueBadge({ slug: l.slug, short: l.short, name: l.name, logo: l.logo }, {
      href: leagueOf(slug) ? hrefL(slug) : '', title: l.name, theme: l.theme, teams: [{ abb: abb, name: name, href: teamRef ? hrefTeam(slug, teamRef) : '' }]
    });
  }
  var accessBadge = function (a) { return teamBadge(a.league, a.team_abb, a.team_name, a.team_ref); };
  var rosterBadge = function (r) { return teamBadge(r.league, r.abb, r.team_name, r.team_id); };
  function teamHead(tm) {
    var l = leagueOf(tm.league) || { slug: tm.league, teams: [] };
    var dataTeam = (l.teams || []).filter(function (x) { return x.id === tm.nbhpa_team_id; })[0] || {};
    return '<span class="tcell">' + window.LDLook.crest({ abb: tm.abb, logo: tm.logo || dataTeam.logo }, tm.league, 'sm') +
      (tm.id ? '<a class="tl strong" href="' + hrefTeam(tm.league, tm.id) + '">' + esc(tm.name) + '</a>' : '<b>' + esc(tm.name) + '</b>') + '</span>';
  }

  /* ---------- the context: LDHML > section > league ---------- */
  function fixScope() {
    var secs = (S.data && S.data.sections) || [], all = S.data ? S.data.leagues : [];
    if (S.level === 'league' && leagueOf(S.league)) S.section = leagueOf(S.league).section;
    if (!secs.some(function (x) { return x.key === S.section; })) S.section = secs.length ? secs[0].key : null;
    var inSec = all.filter(function (l) { return l.section === S.section; }), on = inSec.filter(function (l) { return !leagueOff(l.slug); });
    if (!inSec.some(function (l) { return l.slug === S.league; })) S.league = (on[0] || inSec[0] || {}).slug || null;
    if (!inSec.some(function (l) { return l.slug === S.plLeague; })) S.plLeague = (on[0] || inSec[0] || {}).slug || null;
  }
  function seasonSelect() {
    if (!S.seasons.length) return '<p class="note">' + t('noSeason') + '</p>';
    return '<label class="ta-inline">' + t('season') + ' <select class="ctl" id="ta-season">' + S.seasons.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === S.seasonId ? ' selected' : '') + '>' + esc(s.name) + ' · ' + esc(t('st_' + s.status)) + '</option>';
    }).join('') + '</select></label>';
  }
  /* Équipes and Joueurs open in read mode; "Modifier" shows the controls that change things (they carry "ta-ed"). */
  var editToggle = function () {
    return '<span class="ta-edtog">' + (S.edit ? '<span class="ta-edbadge">' + t('editMode') + '</span><button type="button" class="ta-btn ta-btn-sm" data-act="edit-toggle" aria-pressed="true">' + t('editOff') + '</button>'
      : '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-act="edit-toggle" aria-pressed="false">' + t('editOn') + '</button>') + '</span>';
  };
  /* A page's own tools (the edit toggle), under its title. The context and the season are in the context bar. */
  function scopeBar(level, extra) { return extra ? '<div class="ta-toolbar">' + extra + '</div>' : ''; }
  /* The context bar (top of every page): where we are (LDHML > section > league), a switcher to any other place
   * (in a league, the switcher keeps the same tab), and the season. */
  /* The season is chosen in the account menu (it rarely changes). When it is not the live one, a chip says so; a tap goes back. */
  function seasonChip() {
    var s = curSeason(), live = S.seasons.filter(function (x) { return x.status === 'active'; })[0];
    if (!s || !live || s.id === live.id) return '';
    return '<button type="button" class="ta-seasonchip" data-season-live="' + live.id + '" title="' + esc(t('seasonBack', { n: live.name })) + '">' + esc(t('seasonNow', { n: s.name, st: t('st_' + s.status) })) + ' <span aria-hidden="true">✕</span></button>';
  }
  function contextBar() {
    if (!S.data) return '';
    var sec = secOf(S.section), l = S.level === 'league' && leagueOf(S.league);
    var keepTab = l && S.tab !== 'overview' && !S.sub ? S.tab : '';
    var pop = '<div class="ta-ctx-pop"><a class="ta-ctx-all" href="#/"' + (S.level === 'ldhml' ? ' aria-current="page"' : '') + '>' + esc(t('ctxAll')) + '</a>' + (S.data.sections || []).map(function (x) {
      return '<div class="ta-ctx-sec"><a class="ta-ctx-sname" href="' + hrefS(x.key) + '"' + (S.level === 'section' && S.section === x.key ? ' aria-current="page"' : '') + '>' + esc(nameOf(x)) + ' <span class="note">· ' + esc(t('tabPlayers')) + '</span></a><div class="ta-ctx-lgs">' +
        S.data.leagues.filter(function (y) { return y.section === x.key; }).map(function (y) {
          return '<a class="ta-ctx-lg' + (leagueOff(y.slug) ? ' ta-lgoff' : '') + '" href="' + hrefL(y.slug, keepTab) + '"' + (l && l.slug === y.slug ? ' aria-current="page"' : '') + ' title="' + esc(y.name) + '">' + leagueOnly(y, false) +
            (S.pending[y.slug] ? '<span class="ta-cnt">' + S.pending[y.slug] + '</span>' : '') + '</a>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
    var here = l ? leagueOnly(l, false) : S.level === 'section' && sec ? '<b>' + esc(nameOf(sec)) + '</b>' : '<b>' + esc(t('ctxAll')) + '</b>';
    var crumbs = S.level === 'ldhml' ? '' : '<a class="ta-crumb" href="#/">LDHML</a><span class="ta-sep">›</span>' + (l && sec ? '<a class="ta-crumb" href="' + hrefS(sec.key) + '">' + esc(nameOf(sec)) + '</a><span class="ta-sep">›</span>' : '');
    return '<div class="ta-ctxbar"><nav class="ta-crumbs" aria-label="' + esc(t('ctxLabel')) + '">' + crumbs + '<details class="ta-ctx" id="ta-ctx"><summary>' + here + '<span class="ta-caret" aria-hidden="true">▾</span></summary>' + pop + '</details></nav>' +
      '<div class="ta-ctx-r">' + seasonChip() + '</div></div>';
  }

  /* ---------- views ---------- */
  function viewLogin() {
    if (S.booting) return '<p class="note">' + t('loading') + '</p>';   // the first answers are on their way
    // the online demo (no email yet): the demo key opens the demo admin account
    if (S.demoMode) return '<h1 class="ph">' + t('demoTitle') + '</h1><p class="lede">' + t('demoLede') + '</p><form id="f-demo" class="ta-form ta-login"><label>' + t('demoKey') +
      '<input class="ctl" type="password" name="key" autocomplete="off" required></label><button class="ta-btn" type="submit">' + t('demoEnter') + '</button></form>';
    var form = S.step === 'email'
      ? '<form id="f-email" class="ta-form ta-login"><label>' + t('emailLabel') + '<input class="ctl" type="email" name="email" autocomplete="email" required value="' + esc(S.email) + '"></label><button class="ta-btn" type="submit">' + t('sendCode') + '</button></form>'
      : '<p class="lede">' + esc(t(S.magic ? 'magicReady' : 'codeSent', { e: S.email })) + '</p>' + (S.devCode ? '<p class="note ta-dev">' + esc(t('devCode', { c: S.devCode })) + '</p>' : '') +
        '<form id="f-code" class="ta-form ta-login"><label>' + t('codeLabel') + '<input class="ctl" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required value="' + esc(S.magic || '') + '"></label><button class="ta-btn" type="submit">' + t('verify') + '</button></form>' +
        '<p class="note"><button type="button" class="lnk ta-linkbtn" data-act="other-email">' + t('otherEmail') + '</button></p>';
    return '<h1 class="ph">' + t('signIn') + '</h1>' + form;
  }

  /* A captain in a team card: name, email, edit, and × to remove this access. */
  function teamCaptain(c, acc) {
    return '<li class="ta-cap ta-cap-sm' + (c.disabled_at ? ' ta-off' : '') + '"><div class="ta-cap-who"><a class="tl strong" href="' + hrefCap(c.id) + '">' + esc(c.name) + '</a>' + (c.disabled_at ? ' <em class="subtag">' + t('disabled') + '</em>' : '') +
      '<span class="note ta-cap-mail" title="' + esc(c.email) + '">' + esc(c.email) + '</span></div><div class="ta-acts ta-ed"><button type="button" class="lnk ta-linkbtn" data-edit-cap="' + c.id + '">' + t('edit') + '</button>' +
      '<button type="button" class="ta-x" data-revoke="' + acc.id + '" title="' + esc(t('revoke')) + '" aria-label="' + esc(t('revoke')) + '">×</button></div></li>';
  }
  /* One captain in the list: name (opens their page) and email, their teams this season, the last sign-in. No buttons:
   * access is given from a team card, everything else is on the captain's page (owner, 2026-10-21). */
  function captainRow(c) {
    var acc = c.access.filter(function (a) { return a.season_id === S.seasonId; });
    return '<tr class="ta-caprow' + (c.disabled_at ? ' ta-off' : '') + '" data-cap="' + c.id + '"><td class="ta-c-name"><a class="lnk" href="' + hrefCap(c.id) + '">' + esc(c.name) + '</a>' + (c.disabled_at ? ' <em class="subtag">' + t('disabled') + '</em>' : '') +
      '<span class="ta-cap-mail" title="' + esc(c.email) + '">' + esc(c.email) + '</span></td>' +
      '<td class="ta-cap-teams"><div class="lgbs">' + (acc.length ? acc.map(accessBadge).join('') : '<span class="note">' + t('noTeamShort') + '</span>') + '</div></td>' +
      '<td class="ta-c-sm ta-cap-login">' + (c.last_login_at ? esc(fmt(c.last_login_at)) : '<span class="note">' + t('neverShort') + '</span>') + '</td></tr>';
  }
  /* Which captains a quick filter keeps (this season): all, with several teams, with no team, never signed in, disabled. */
  var capKeep = function (k) {
    var n = function (c) { return c.access.filter(function (a) { return a.season_id === S.seasonId; }).length; };
    return { '': function () { return true; }, multi: function (c) { return n(c) > 1; }, noaccess: function (c) { return !c.disabled_at && !n(c); }, never: function (c) { return !c.disabled_at && !c.last_login_at; }, off: function (c) { return !!c.disabled_at; } }[k] || function () { return true; };
  };
  var CAP_FILTERS = [['', 'cf_all'], ['multi', 'cf_multi'], ['noaccess', 'cf_noaccess'], ['never', 'cf_never'], ['off', 'cf_off']];
  /* #/config/captains[/<filter>]: every captain account, a search (name, email, team), a league, quick filters with counts. */
  function viewCaps() {
    var q = (S.cq || '').trim().toLowerCase(), f = S.cf || '', lgf = S.cqLg || '';
    var inLg = function (c) { return !lgf || c.access.some(function (a) { return a.season_id === S.seasonId && a.league === lgf; }); };
    var text = function (c) { return (c.name + ' ' + c.email + ' ' + c.access.filter(function (a) { return a.season_id === S.seasonId; }).map(function (a) { return a.team_name + ' ' + a.team_abb; }).join(' ')).toLowerCase(); };
    var list = S.captains.filter(function (c) { return capKeep(f)(c) && inLg(c) && (!q || text(c).indexOf(q) >= 0); })
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }); });
    var seg = '<div class="seg" role="group">' + CAP_FILTERS.map(function (x) {
      return '<button type="button" data-cf="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + esc(t(x[1])) + ' (' + S.captains.filter(capKeep(x[0])).length + ')</button>';
    }).join('') + '</div>';
    var lgs = (S.data ? S.data.leagues : []).filter(function (l) { return !leagueOff(l.slug); });
    var lsel = '<select class="ctl" data-cqlg aria-label="' + esc(t('league')) + '"><option value="">' + esc(t('allLeaguesF')) + '</option>' + lgs.map(function (l) { return '<option value="' + esc(l.slug) + '"' + (lgf === l.slug ? ' selected' : '') + '>' + esc(l.short) + '</option>'; }).join('') + '</select>';
    return '<p class="ta-back"><a class="lnk" href="#/config">' + t('backConfig') + '</a></p>' +
      '<div class="sec-h ta-sec-h"><h1 class="ph">' + t('tabCaptains') + '</h1><button type="button" class="ta-btn ta-btn-sm" data-act="new-cap">+ ' + t('newCaptain') + '</button></div>' +
      '<p class="lede">' + t('capsLede') + '</p>' +
      '<section class="sec" id="ta-accounts"><div class="controls"><input id="ta-cq" class="ctl" type="search" data-cq placeholder="' + esc(t('capSearch')) + '" value="' + esc(S.cq || '') + '" aria-label="' + esc(t('capSearch')) + '">' + lsel + '</div>' +
      '<div class="controls ta-capf">' + seg + '<span class="count">' + esc(t('nCaptains', { n: list.length })) + '</span></div>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl ta-tbl ta-caps-t ta-capl"><thead><tr><th>' + t('name') + '</th><th>' + t('colTeamsSeason') + '</th><th class="ta-cap-login">' + t('colLogin') + '</th></tr></thead><tbody>' +
        list.map(captainRow).join('') + '</tbody></table></div>' : '<p class="empty">' + t(S.captains.length ? 'noCapsMatch' : 'noCaptains') + '</p>') + '</section>';
  }
  /* ---------- Public site data (#/config/refresh; super admins): the stats site refresh, run in this browser ----------
   * The steps of npm run fetch:force (shared/refresh.js, run by admin/refresh-run.js), one commit on GitHub (src/publish.js),
   * then the Pages build. A live log of every step, like the script's output. */
  function refreshSummary() {
    if (!S.me || !S.me.super) return '';
    return '<section class="sec" id="ta-rfsum"><div class="sec-h ta-sec-h"><h2>' + t('rfH') + '</h2><a class="ta-btn ta-btn-sm" href="#/config/refresh">' + t('rfOpen') + '</a></div><p class="note">' + t('rfSumHint') + '</p></section>';
  }
  var ext = function (url, label) { return url ? ' <a class="lnk" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label || t('rfOpenLink')) + ' ↗</a>' : ''; };
  function rfLine(e) {
    var p = Object.assign({}, e.p);
    if (e.key === 'build') p.status = t('rfSt_' + p.status);
    if (e.key === 'pubErr') { p.error = STR[lang]['rfE_' + p.error] ? t('rfE_' + p.error) : p.error; p.detail = p.detail ? ' (' + p.detail + ')' : ''; }
    var sub = /^(step_|warn)/.test(e.key);
    return '<li class="ta-rf-' + e.kind + (sub ? ' ta-rf-sub' : '') + '"><time>' + esc(e.time) + '</time><span>' + esc(t('rf_' + e.key, p)) + (e.key === 'live' || e.key === 'buildFail' || e.key === 'published' || e.key === 'build' ? ext(p.url) : '') + '</span></li>';
  }
  function viewRefresh() {
    var head = '<p class="ta-back"><a class="lnk" href="#/config">' + t('rfBack') + '</a></p><h1 class="ph">' + t('rfH') + '</h1><p class="lede">' + t('rfLede') + '</p>';
    if (!S.me || !S.me.super) return head + '<p class="empty">' + t('rfSuperOnly') + '</p>';
    var rf = S.rf, b = S.rfBase, run = !!(rf && rf.running), sel = S.rfSel || {};
    var last = !b ? '' : b.last ? '<p class="note">' + esc(t('rfLast', { at: fmt(b.last.at), by: b.last.by || '—', lg: (b.last.leagues || []).join(', ') })) + ext(b.last.url, 'GitHub') + '</p>' : '<p class="note">' + t('rfNever') + '</p>';
    var info = !b ? '<p class="note">' + t('loading') + '</p>' : !b.configured ? '<p class="ta-msg ta-err">' + t('rf_notConfigured') + '</p>' : '';
    var lgs = (S.data ? S.data.leagues : []).map(function (l) {
      var at = S.rfMeta && S.rfMeta[l.slug];
      return '<li><label class="ta-rf-lg"><input type="checkbox" data-rf-lg="' + esc(l.slug) + '"' + (sel[l.slug] === false ? '' : ' checked') + (run ? ' disabled' : '') + '>' + leagueOnly(l, false) +
        '<span class="note">' + esc(at ? t('rfDataOf', { d: new Date(at).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }) }) : t('rfNoData')) + '</span></label></li>';
    }).join('');
    var none = S.data && S.data.leagues.every(function (l) { return sel[l.slug] === false; });
    var btn = run ? '<button type="button" class="ta-btn ta-ghost" data-rf-stop' + (rf.ctl.stop ? ' disabled' : '') + '>' + t('rfStop') + '</button>' :
      '<button type="button" class="ta-btn" data-rf-go' + (!b || !b.configured || none ? ' disabled' : '') + '>' + t('rfGo') + '</button>';
    return head + '<section class="sec ta-rf">' + last + info +
      '<fieldset class="ta-rf-lgs"><legend>' + t('rfLeagues') + '</legend><ul>' + lgs + '</ul></fieldset><p class="note">' + t('rfPace') + '</p><div class="ta-btns">' + btn + '</div>' +
      (rf ? '<h2 class="ta-rf-h">' + t('rfLog') + '</h2><ol class="ta-rflog" id="ta-rflog" aria-live="polite">' + rf.log.map(rfLine).join('') + '</ol>' : '') + '</section>';
  }
  /* An admin tab can stay open for weeks, with the scripts of the day it was opened (7 December 2026: such a tab read no
   * playoffs). So each run first loads the newest steps from the server. */
  function rfLatest() {
    return ['/assets/parsers.js', '/assets/refresh.js', '/admin/refresh-run.js'].reduce(function (p, src) {
      return p.then(function () {
        return new Promise(function (ok, no) {
          var s = document.createElement('script');
          s.src = src + '?t=' + Date.now();
          s.onload = function () { s.remove(); ok(); };
          s.onerror = function () { s.remove(); no(new Error(src)); };
          document.head.appendChild(s);
        });
      });
    }, Promise.resolve());
  }
  function rfStart() {
    var leagues = S.data.leagues.filter(function (l) { return (S.rfSel || {})[l.slug] !== false; }).map(function (l) { return l.slug; });
    var rf = S.rf = { running: true, log: [], ctl: { stop: false } };
    var add = function (key, p, kind) {
      var e = { key: key, p: p || {}, kind: kind || 'info', time: new Date().toLocaleTimeString(lang === 'fr' ? 'fr-CA' : 'en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) };
      rf.log.push(e);
      var ol = S.rf === rf && $('#ta-rflog'); if (ol) ol.insertAdjacentHTML('beforeend', rfLine(e));
    };
    render();
    rfLatest().then(function () {
      return window.LDRefreshRun({ api: api, leagues: leagues, ctl: rf.ctl, log: add }).then(function (res) { rf.result = res; }, function (e) { add('leagueErr', { lg: '—', msg: e && e.message }, 'err'); });
    }, function () { add('loadErr', {}, 'err'); })
      .then(function () { rf.running = false; if (S.tab === 'refresh') refresh(); });
  }
  // the base commit and the date of each league's saved data (GitHub, never NBHPA)
  function loadRefreshBase() {
    return api('/refresh/base').then(function (r) {
      S.rfBase = r.ok ? r.data : { configured: false, last: null };
      // without the token (not set up yet) the dates still come from the public repo (main)
      var rawBase = r.ok && r.data.raw ? r.data.raw : 'https://raw.githubusercontent.com/' + ((r.ok && r.data.repo) || 'FlyinWhee/ldhml-site') + '/' + ((r.ok && r.data.branch) || 'main') + '/';
      var metas = (S.data ? S.data.leagues : []).map(function (l) {
        return fetch(rawBase + 'data/' + l.slug + '/meta.json', { cache: 'no-store' }).then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; })
          .then(function (m) { return [l.slug, m && m.fetchedAt]; });
      });
      return Promise.all(metas).then(function (list) { S.rfMeta = {}; list.forEach(function (x) { S.rfMeta[x[0]] = x[1]; }); });
    });
  }
  /* Configuration: a short summary of the captains, each number opening the list with that filter. */
  function captainsSummary() {
    var chip = function (k, label) { var n = S.captains.filter(capKeep(k)).length; return '<a class="ta-capsum-i" href="#/config/captains' + (k ? '/' + k : '') + '"><b>' + n + '</b> ' + esc(t(label)) + '</a>'; };
    return '<section class="sec" id="ta-capsum"><div class="sec-h ta-sec-h"><h2>' + t('tabCaptains') + '</h2><span class="ta-btns"><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-act="new-cap">+ ' + t('newCaptain') + '</button>' +
      '<a class="ta-btn ta-btn-sm" href="#/config/captains">' + t('capsManage') + '</a></span></div><p class="note">' + t('capsHint') + '</p>' +
      '<div class="ta-capsum">' + chip('', 'capsSumAll') + chip('multi', 'cf_multi') + chip('noaccess', 'cf_noaccess') + chip('never', 'cf_never') + '</div></section>';
  }

  /* Person and salary fields of the forms (salaries in millions). */
  var monthOpts = function (sel) { var o = '<option value="">' + t('month') + '</option>'; for (var i = 1; i <= 12; i++) o += '<option value="' + i + '"' + (sel === i ? ' selected' : '') + '>' + (i < 10 ? '0' : '') + i + '</option>'; return o; };
  var sexOpts = function (sel) { return '<option value="">—</option><option value="m"' + (sel === 'm' ? ' selected' : '') + '>' + t('sexM') + '</option><option value="f"' + (sel === 'f' ? ' selected' : '') + '>' + t('sexF') + '</option>'; };
  var birthTxt = function (p) { return p.birth_year ? (p.birth_month ? (p.birth_month < 10 ? '0' : '') + p.birth_month + '/' : '') + p.birth_year : '—'; };
  function personFields(p) {
    p = p || {};
    return '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="80" value="' + esc(p.name || '') + '"></label>' +
      '<label>' + t('sex') + '<select class="ctl ta-sm" name="sex">' + sexOpts(p.sex) + '</select></label>' +
      '<label>' + t('birth') + '<span class="ta-pair"><select class="ctl ta-sm" name="birth_month" aria-label="' + esc(t('month')) + '">' + monthOpts(p.birth_month) + '</select>' +
      '<input class="ctl ta-sm" name="birth_year" inputmode="numeric" maxlength="4" placeholder="' + esc(t('year')) + '" aria-label="' + esc(t('year')) + '" value="' + esc(p.birth_year || '') + '"></span></label>' +
      '<label>' + t('nidField') + '<input class="ctl" name="nid" inputmode="numeric" maxlength="12" autocomplete="off" value="' + esc(p.nid || '') + '"></label><p class="note">' + t('nidHint') + '</p>';
  }
  function salaryFields(p) {
    p = p || {};
    return '<label>' + t('salaryS') + '<input class="ctl ta-sm" name="salary_s" inputmode="decimal" value="' + esc(p.salary_s == null ? '' : p.salary_s) + '"></label>' +
      '<label>' + t('salaryG') + '<input class="ctl ta-sm" name="salary_g" inputmode="decimal" value="' + esc(p.salary_g == null ? '' : p.salary_g) + '"></label>';
  }
  /* The league player list (per section and season): sortable columns, filters (name, league, sex, missing data, J$ range).
   * Salaries in millions, one column per position (J$ skater, G$ goalie), the full label on hover. */
  var birthKey = function (p) { return p.birth_year ? p.birth_year * 12 + (p.birth_month || 6) : null; };
  var SORTS = { name: function (p) { return p.name.toLowerCase(); }, sex: function (p) { return p.sex || ''; }, birth: birthKey, nid: function (p) { return p.nid ? Number(p.nid) : null; },
    s: function (p) { return p.salary_s; }, g: function (p) { return p.salary_g; } };
  function sortHead(k, label, title, cls) {
    var on = S.ps.k === k, arrow = '';   // the sort mark comes from the site CSS (th[aria-sort]), as on the stats pages
    return '<th class="' + (cls || '') + '"' + (on ? ' aria-sort="' + (S.ps.d > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" class="ta-sort" data-psort="' + k + '"' +
      (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(label) + arrow + '</button></th>';
  }
  /* Beside the teams of a player: signed up in a league but no team yet (the draft pool), or a replacement player. */
  var signupChips = function (p) {
    var ups = (p.signups || []).filter(function (u) { return !p.rosters.some(function (r) { return r.league === u.league; }); });
    var chips = ups.map(function (u) { var l = leagueOf(u.league); return '<span class="ta-chip">' + esc((l ? l.short : u.league) + ' · ' + t('suChipPool')) + '</span>'; });
    if (!(p.signups || []).length) chips.push('<span class="ta-chip ta-chip-sub">' + esc(t('suChipSub')) + '</span>');
    return chips.join('');
  };
  function viewPlayers() {
    var head = '<h1 class="ph">' + t('tabPlayers') + '</h1><p class="lede">' + t('playersLede') + '</p>' + scopeBar('section', editToggle());
    if (!curSeason()) return head;
    var q = S.pq.trim().toLowerCase(), lgs = sectionLeagues(), f = S.pf;
    var inLg = function (p) { return p.rosters.some(function (r) { return r.league === S.plLeague; }); };
    var isSub = function (p) { return !(p.signups || []).length; };   // no sign-up: a replacement player
    var num = function (v) { return v === '' || v == null || isNaN(Number(String(v).replace(',', '.'))) ? null : Number(String(v).replace(',', '.')); };
    var smin = num(f.smin), smax = num(f.smax);
    /* Position: a goalie on a roster of this section, or a goalie this season in the stats (any league of the section). */
    var plays = function (p, k) { return p.rosters.some(function (r) { return r.pos === k; }); };   // the rosters say who is a goalie
    var isG = function (p) { return plays(p, 'g'); }, isS = function (p) { return plays(p, 's') || !isG(p); };
    /* The salary the range filters: G$ for goalies, J$ for skaters; with both, each person's salary at their own position. */
    var salOf = function (p) { return f.pos === 'g' ? p.salary_g : f.pos === 's' ? p.salary_s : isG(p) && !plays(p, 's') ? p.salary_g : p.salary_s; };
    var list = S.players.filter(function (p) {
      return (!q || p.name.toLowerCase().indexOf(q) >= 0) && (S.plf === 'in' ? inLg(p) : S.plf === 'free' ? !inLg(p) : S.plf === 'sub' ? isSub(p) : true) &&
        (!f.sex || p.sex === f.sex) && (f.miss !== 'sal' || (p.salary_s == null && p.salary_g == null)) && (f.miss !== 'birth' || !p.birth_year) && (f.miss !== 'nid' || !p.nid) &&
        (f.pos !== 'g' || isG(p)) && (f.pos !== 's' || isS(p)) &&
        (smin == null || (salOf(p) != null && salOf(p) >= smin)) && (smax == null || (salOf(p) != null && salOf(p) <= smax));
    });
    var key = SORTS[S.ps.k] || SORTS.name, d = S.ps.d;
    /* default order (owner): men, women, goalies; salary at their position, high to low */
    if (S.ps.k === 'grp') list = window.LDBuilder.rosterOrder(list.map(function (p) { return { p: p, name: p.name, sex: p.sex, pos: isG(p) && !plays(p, 's') ? 'g' : 's' }; }),
      function (x) { return x.pos === 'g' ? x.p.salary_g : x.p.salary_s; }).map(function (x) { return x.p; });
    else list.sort(function (a, b) {
      var x = key(a), y = key(b);
      if (x == null && y == null) return a.name.localeCompare(b.name, 'fr');
      if (x == null) return 1; if (y == null) return -1;   // empty values last, either way
      return (x < y ? -d : x > y ? d : 0) || a.name.localeCompare(b.name, 'fr');
    });
    var lgName = (leagueOf(S.plLeague) || {}).short || '';
    var seg = function (attr, cur, opts) { return '<div class="seg" role="group">' + opts.map(function (o) { return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; };
    var filters = seg('data-plf', S.plf, [['', t('plAll')], ['in', t('plIn')], ['free', t('plFree')], ['sub', t('plSubs')]]) + (S.plf && S.plf !== 'sub' && lgs.length > 1 ? '<div class="ta-lgpick">' + lgs.map(function (l) {
      return '<button type="button" class="ta-lgbtn" data-plg="' + esc(l.slug) + '" aria-pressed="' + (S.plLeague === l.slug) + '" title="' + esc(l.name) + '">' + leagueOnly(l, false) + '</button>';
    }).join('') + '</div>' : (S.plf && S.plf !== 'sub' ? '<span class="note">' + esc(lgName) + '</span>' : ''));
    var rl = f.pos === 'g' ? ['colG', 'colGFull'] : f.pos === 's' ? ['colS', 'colSFull'] : ['colPos', 'colPosFull'];
    var more = seg('data-pfpos', f.pos, [['', t('fAllPos')], ['s', t('fSkaters')], ['g', t('fGoalies')]]) + seg('data-pfsex', f.sex, [['', t('fAll')], ['m', t('sexM')], ['f', t('sexF')]]) +
      seg('data-pfmiss', f.miss, [['', t('fAllData')], ['sal', t('fNoSal')], ['birth', t('fNoBirth')], ['nid', t('fNoNid')]]) +
      '<span class="ta-range" title="' + esc(t(rl[1])) + '">' + esc(t(rl[0])) + ' <input id="ta-smin" class="ctl ta-xs" data-pf="smin" inputmode="decimal" value="' + esc(f.smin) + '" placeholder="' + esc(t('from')) + '" aria-label="' + esc(t(rl[1]) + ' ' + t('from')) + '">' +
      '–<input id="ta-smax" class="ctl ta-xs" data-pf="smax" inputmode="decimal" value="' + esc(f.smax) + '" placeholder="' + esc(t('to')) + '" aria-label="' + esc(t(rl[1]) + ' ' + t('to')) + '"></span>';
    var rows = list.map(function (p) {
      return '<tr><td class="ta-p-name"><b>' + personCell(p) + '</b></td><td class="num ta-p-nid' + (p.nid ? '' : ' ta-missing') + '" data-label="NBHPA">' + esc(p.nid || '—') + '</td><td class="ta-p-sm">' + esc(p.sex === 'm' ? t('sexM') : p.sex === 'f' ? t('sexF') : '—') + '</td><td class="num ta-p-sm">' + esc(birthTxt(p)) + '</td>' +
        '<td class="num ta-p-sm" data-label="' + esc(t('colS')) + '">' + esc(money(p.salary_s)) + '</td><td class="num ta-p-sm" data-label="' + esc(t('colG')) + '">' + esc(money(p.salary_g)) + '</td><td class="ta-p-teams"><div class="lgbs">' + p.rosters.map(rosterBadge).join('') + signupChips(p) + '</div></td>' +
        '<td class="ta-acts ta-ed"><button type="button" class="lnk ta-linkbtn" data-edit-person-btn="' + p.id + '">' + t('edit') + '</button>' +
        '<button type="button" class="lnk ta-linkbtn" data-del-list="' + p.sp_id + '" data-name="' + esc(p.name) + '">' + t('removeFromList') + '</button>' +
        '<button type="button" class="ta-del" data-del-person="' + p.id + '" data-name="' + esc(p.name) + '">' + t('del') + '</button></td></tr>';
    }).join('');
    return head + '<p class="ta-btns ta-ed"><button type="button" class="ta-btn ta-btn-sm" data-act="list-add">' + t('addExisting') + '</button><button type="button" class="ta-btn ta-btn-sm" data-act="person-new">' + t('newPerson') + '</button></p>' +
      '<section class="sec"><div class="controls"><input id="ta-pq" class="ctl" type="search" data-pq placeholder="' + esc(t('filterName')) + '" value="' + esc(S.pq) + '" aria-label="' + esc(t('filterName')) + '">' + filters +
      (S.ps.k !== 'grp' ? '<button type="button" class="lnk ta-linkbtn" data-psort="grp">' + t('sortDefault') + '</button>' : '') +
      '<span class="count">' + esc(t('nPlayers', { n: list.length })) + '</span></div>' +
      /* on phones the extra filters fold under one line (open when one of them is in use) */
      '<details class="ta-filt"' + (S.filtOpen || f.pos || f.sex || f.miss || f.smin || f.smax || !window.matchMedia || !window.matchMedia('(max-width: 600px)').matches ? ' open' : '') + '><summary>' + t('filters') + '</summary><div class="controls ta-more">' + more + '</div></details>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl ta-tbl ta-players"><thead><tr>' + sortHead('name', t('name')) + sortHead('nid', t('colNid'), t('colNidFull'), 'num') + sortHead('sex', t('sex')) + sortHead('birth', t('birth'), '', 'num') +
        sortHead('s', t('colS'), t('colSFull'), 'num') + sortHead('g', t('colG'), t('colGFull'), 'num') + '<th>' + t('teamsCol') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="empty">' + t('noPlayers') + '</p>' + (S.players.length ? '' : '<p class="note">' + t('seedHint') + '</p>')) + '</section>';
  }

  /* Our teams of the chosen league, with their rosters. */
  /* noHead: on the team page (its title already shows the team) */
  function teamCard(tm, l, rule, noHead) {
    var missing = 0, total = 0;
    tm.roster.forEach(function (r) { var v = r.pos === 'g' ? r.salary_g : r.salary_s; if (v == null) missing++; else total += v; });
    var cap = rule && rule.salary_cap != null ? rule.salary_cap : null, over = cap != null && total > cap;
    var rows = window.LDBuilder.rosterOrder(tm.roster, function (r) { return r.pos === 'g' ? r.salary_g : r.salary_s; }).map(function (r) {
      return '<tr><td>' + personIn(tm.league, r) + (r.captain ? ' <b class="ta-captag" title="' + esc(t('capMark')) + '">' + t('capTag') + '</b>' : '') + '</td><td class="ta-sx">' + esc(r.sex === 'f' ? t('sexF') : r.sex === 'm' ? t('sexM') : '—') + '</td><td>' + esc(r.pos === 'g' ? t('posG') : t('posS')) + '</td><td class="num">' + esc(money(r.pos === 'g' ? r.salary_g : r.salary_s)) + '</td>' +
        '<td class="ta-ed ta-acts"><button type="button" class="ta-x ta-capx" data-roster-cap="' + r.id + '" aria-pressed="' + !!r.captain + '" title="' + esc(t('capMark')) + '" aria-label="' + esc(t('capMark') + ' : ' + r.name) + '">' + t('capTag') + '</button> <button type="button" class="ta-x" data-roster-remove="' + r.id + '" data-name="' + esc(r.name) + '" title="' + esc(t('removeFromRoster')) + '" aria-label="' + esc(t('removeFromRoster')) + '">×</button></td></tr>';
    }).join('');
    var caps = S.captains.map(function (c) { return { c: c, a: c.access.filter(function (a) { return a.season_id === S.seasonId && a.team_ref === tm.id; })[0] }; }).filter(function (x) { return x.a; });
    return '<article class="ta-team" data-team="' + tm.id + '" style="--tc:' + window.LDLook.colorVar(l.slug, tm.abb) + '">' + (noHead ? '' : '<div class="ta-team-h">' + teamHead(tm) + '</div>') +
      (!on('captains') ? '' : '<div class="ta-tcaps"><h3 class="ta-h3">' + t('teamCaptains') + '</h3>' + (caps.length ? '<ul class="ta-caps">' + caps.map(function (x) { return teamCaptain(x.c, x.a); }).join('') + '</ul>' : '<p class="note">' + t('noCaptainTeam') + '</p>') +
      '<button type="button" class="lnk ta-linkbtn ta-ed" data-access-team="' + tm.id + '">+ ' + t('addCaptainToTeam') + '</button></div>') +
      '<h3 class="ta-h3 ta-h3-row">' + t('rosterH') + (on('subs') ? ' <button type="button" class="ta-btn ta-btn-sm ta-ar" data-sub-team="' + tm.id + '">' + t('subForTeam') + '…</button>' : '') + '</h3>' +
      (rows ? '<table class="tbl ta-roster"><tbody>' + rows + '</tbody></table>' : '<p class="note">' + t('emptyRoster') + '</p>') +
      '<p class="ta-payroll' + (over ? ' ta-over' : '') + '">' + esc(cap != null ? t('payrollCap', { v: money(total), c: money(cap) }) : t('payroll', { v: money(total) })) +
      (over ? ' · <b>' + t('overCap') + '</b>' : '') + (missing ? ' · ' + esc(t('missingSalary', { n: missing })) : '') + '</p>' +
      '<form class="ta-grant ta-ed" data-addroster="' + tm.id + '"><input class="ctl" name="person" list="ta-free" autocomplete="off" required aria-label="' + esc(t('personField')) + '" placeholder="' + esc(t('personField')) + '">' +
      '<select class="ctl ta-sm" name="pos" aria-label="' + esc(t('pos')) + '"><option value="s">' + t('posS') + '</option><option value="g">' + t('posG') + '</option></select>' +
      '<button class="ta-btn ta-btn-sm" type="submit">' + t('add') + '</button></form></article>';
  }
  /* Draft leagues: the sign-ups (who plays in the league this season). Kept simple on purpose (owner): no limits, no
   * waiting list; admins manage. Signed up with no team yet = the draft pool, for a draft run by the tools (later).
   * Without it, admins create teams and put players on them, as before (a roster add signs the person up).
   * A replacement player is not signed up: being on the section list (with a salary) is enough. */
  var teamChip = function (l, tm) {
    var href = tm.id ? hrefTeam(l.slug, tm.id) : '';
    return '<span class="tcell ta-tchip">' + window.LDLook.crest({ abb: tm.abb, logo: tm.logo }, l.slug, 'sm') +
      (href ? '<a class="tl" href="' + esc(href) + '" title="' + esc(tm.name) + '">' + esc(tm.abb) + '</a>' : '<span title="' + esc(tm.name) + '">' + esc(tm.abb) + '</span>') + '</span>';
  };
  function signupPanel(l) {
    var u = S.signups;
    if (!u || u.league !== l.slug) return '';
    var kpi = '<span class="ta-su-k"><b>' + u.counts.m + '</b> ' + esc(t('suMen')) + '</span><span class="ta-su-k"><b>' + u.counts.f + '</b> ' + esc(t('suWomen')) + '</span>' +
      '<span class="ta-su-k"><b>' + u.counts.g + '</b> ' + esc(t('suGoalies')) + '</span><span class="ta-su-k"><b>' + u.pool + '</b> ' + esc(t('suPoolK')) + '</span>';
    var row = function (x) {
      return '<tr><td>' + personIn(l.slug, x) + '</td>' +
        '<td class="ta-sx">' + esc(x.sex === 'f' ? t('sexF') : x.sex === 'm' ? t('sexM') : '—') + '</td><td><span class="ta-long">' + esc(x.pos === 'g' ? t('posG') : t('posS')) + '</span><span class="ta-short" title="' + esc(x.pos === 'g' ? t('posG') : t('posS')) + '">' + esc(x.pos === 'g' ? t('posGs') : t('posSs')) + '</span></td>' +
        '<td class="num">' + esc(money(x.pos === 'g' ? x.salary_g : x.salary_s)) + '</td>' +
        '<td>' + (x.team ? teamChip(l, x.team) : '<span class="note">' + esc(t('suNoTeam')) + '</span>') + '</td>' +
        '<td class="ta-ed">' + (x.team ? '' : '<button type="button" class="ta-x" data-su-del="' + x.id + '" data-name="' + esc(x.name) + '" title="' + esc(t('suRemove')) + '" aria-label="' + esc(t('suRemove')) + '">×</button>') + '</td></tr>';
    };
    var group = function (key, list) {
      list = window.LDBuilder.rosterOrder(list, function (x) { return x.pos === 'g' ? x.salary_g : x.salary_s; });
      return list.length ? '<h3 class="ta-h3">' + esc(t(key, { n: list.length })) + '</h3><div class="tbl-wrap"><table class="tbl ta-roster ta-su-t"><tbody>' + list.map(row).join('') + '</tbody></table></div>' : '';
    };
    var signed = {}; u.signups.forEach(function (x) { signed[x.person_id] = 1; });
    var pick = (S.allPeople || []).filter(function (p) { return !signed[p.id]; });
    return '<details class="sec ta-panel ta-su" id="ta-su"' + (S.suOpen ? ' open' : '') + '><summary><h2 class="ta-su-h">' + t('suTitle') + '</h2><span class="ta-su-ks">' + kpi + '</span></summary>' +
      '<p class="note">' + t('suHow') + '</p>' +
      '<datalist id="ta-su-free">' + pick.map(function (p) { return '<option value="' + esc(p.name + ' · #' + p.id) + '">'; }).join('') + '</datalist>' +
      '<form class="ta-grant ta-ed" data-addsignup="' + esc(l.slug) + '"><input class="ctl" name="person" list="ta-su-free" autocomplete="off" required aria-label="' + esc(t('personField')) + '" placeholder="' + esc(t('personField')) + '">' +
      '<select class="ctl ta-sm" name="pos" aria-label="' + esc(t('pos')) + '"><option value="s">' + t('posS') + '</option><option value="g">' + t('posG') + '</option></select>' +
      '<button class="ta-btn ta-btn-sm" type="submit">' + t('suAdd') + '</button></form>' +
      (u.signups.length ? group('suH_pool', u.signups.filter(function (x) { return !x.team; })) + group('suH_team', u.signups.filter(function (x) { return x.team; }))
        : '<p class="empty">' + t('suNone') + '</p>') + '</details>';
  }
  /* One team (#/<section>/<league>/teams/<id>): its card (captains, roster, payroll; edit mode like the Teams tab), its
   * schedule with what changes each game, its replacements; the stats site as a secondary link. */
  function viewTeam() {
    var l = leagueOf(S.league), tm = S.teams.filter(function (x) { return x.id === S.teamId; })[0];
    var back = '<p class="ta-back"><a class="lnk" href="' + hrefL(S.league, 'teams') + '">' + t('backTeams') + '</a></p>';
    if (!l || !tm) return back + '<p class="empty">' + t(S.teamsLoaded ? 'teamNotFound' : 'loading') + '</p>';
    var rule = S.rules.filter(function (r) { return r.league === l.slug; })[0], ctx = builderCtx(), today = torontoToday();
    var onRoster = {}; S.teams.filter(function (x) { return x.league === l.slug; }).forEach(function (x) { x.roster.forEach(function (r) { onRoster[r.person_id] = 1; }); });
    var free = S.players.filter(function (p) { return !onRoster[p.id]; });
    var head = back + '<h1 class="ph ta-teamh">' + window.LDLook.crest({ abb: tm.abb, logo: tm.logo }, l.slug, '') + '<span>' + esc(tm.name) + '</span></h1>' +
      '<p class="ta-subline">' + teamBadge(l.slug, tm.abb, tm.name, tm.id) + pubLink(tm.nbhpa_team_id && l.path ? leagueHome(l) + '#team-' + tm.nbhpa_team_id : '') + '</p>' + scopeBar('', lastBtn() + editToggle());
    var sched = (S.teamSched && S.teamSched.games) || [];
    var gameRow = function (x) {
      var txt = window.LDBuilder.gameText(ctx, { date: x.game.date, time: x.game.time, venue: x.game.venue, court: x.game.court, home: x.home, opp: x.opp });
      var changed = x.lineup && (x.lineup.subs.length || x.lineup.absents.length);
      return '<li class="ta-tgame"><div class="ta-tgame-h"><a class="lnk" href="' + hrefL(l.slug, 'cal') + '/' + x.game.date + '">' + esc(txt) + '</a>' +
        (x.game.date >= today ? '<button type="button" class="lnk ta-linkbtn ta-ar" data-sub-game="' + tm.id + ':' + x.game.id + '">' + t('subForTeam') + '…</button>' : '') + '</div>' +
        (changed ? window.LDBuilder.lineupHtml(x.lineup, ctx, { head: false }) : '') + '</li>';
    };
    var up = sched.filter(function (x) { return x.game.date >= today; }), past = sched.filter(function (x) { return x.game.date < today; }).reverse();
    var schedP = !on('cal') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('tabCal') + '</h2>' + (up.length ? '<ul class="ta-tgames">' + up.map(gameRow).join('') + '</ul>' : '<p class="note">' + t('noNight') + '</p>') +
      (past.length ? '<details class="ta-fold"><summary>' + esc(t('pastGames', { n: past.length })) + '</summary><ul class="ta-tgames">' + past.map(gameRow).join('') + '</ul></details>' : '') + '</section>';
    /* replacements: full cards for today's and upcoming games (and any still to validate); past ones on one line each */
    var reqs = S.subs.filter(function (q) { return q.team && q.team.id === tm.id; });
    var live = reqs.filter(function (q) { return q.game_date >= today || q.status === 'pending'; }), done = reqs.filter(function (q) { return live.indexOf(q) < 0; });
    var sec = l.section, nameOf2 = function (id, name) { return id ? '<a class="lnk" href="' + hrefP(id, sec) + '">' + esc(name || '?') + '</a>' : esc(name || '?'); };
    var slim = function (q) {
      return '<li class="ta-qrow"><span class="ta-qd">' + esc(window.LDBuilder.day(ctx, q.game_date)) + (q.game_time ? ' · ' + esc(q.game_time) : '') + '</span>' +
        '<span class="ta-ql">' + q.lines.map(function (x) { return nameOf2(x.absent_id, x.absent_name) + ' → ' + nameOf2(x.sub_id, x.sub_name); }).join(' · ') + '</span>' +
        '<span class="ta-qst ta-qst-' + q.status + '">' + esc(t('qs_' + q.status)) + '</span></li>';
    };
    var subsP = !on('subs') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('tabSubs') + (reqs.length ? ' <span class="ta-hcnt">' + reqs.length + '</span>' : '') + '</h2>' +
      (live.length ? '<div class="bd-reqs">' + live.map(function (q) { return window.LDBuilder.requestCard(q, ctx, subActions(q), { team: false }); }).join('') + '</div>' : reqs.length ? '<p class="note">' + t('noUpcomingSubs') + '</p>' : '<p class="note">' + t('noSubs') + '</p>') +
      (done.length ? '<h3 class="ta-h3">' + esc(t('pastSubs', { n: done.length })) + '</h3><ul class="ta-qrows">' + done.map(slim).join('') + '</ul>' : '') + '</section>';
    var card = teamCard(tm, l, rule, true);
    return head + '<datalist id="ta-free">' + free.map(function (p) { return '<option value="' + esc(p.name + ' · #' + p.id) + '">'; }).join('') + '</datalist>' +
      withLast(l, schedP + subsP ? '<div class="ta-grid2"><div class="ta-col">' + card + '</div><div class="ta-col">' + schedP + subsP + '</div></div>' : card);
  }
  function viewTeams() {
    if (S.teamId) return viewTeam();
    var s = curSeason(), l = leagueOf(S.league);
    var head = '<h1 class="ph">' + t('tabTeams') + '</h1><p class="lede">' + t('teamsLede') + '</p>' + scopeBar('league', (s && l ? lastBtn() + '<a class="ta-btn ta-btn-sm ta-ghost" href="' + hrefL(l.slug, 'import') + '">' + t('importBtn') + '</a>' : '') + editToggle());
    if (!s || !l) return head;
    var rule = S.rules.filter(function (r) { return r.league === l.slug; })[0];
    var teams = S.teams.filter(function (x) { return x.league === l.slug; });
    if (!teams.length && s.status !== 'archived') { var st = startCard(l); if (st) return head + withLast(l, st); }
    var onRoster = {}; teams.forEach(function (x) { x.roster.forEach(function (r) { onRoster[r.person_id] = 1; }); });
    var free = S.players.filter(function (p) { return !onRoster[p.id]; });
    return head + '<p class="note">' + t('setupLink') + ' <a class="lnk" href="' + hrefL(l.slug, 'setup') + '">' + t('tabLgSetup') + '</a>' + (on('captains') ? ' · <a class="lnk" href="#/config/captains">' + t('accountsLink') + '</a>' : '') + '</p>' + withLast(l, (l.section === 'draft' ? signupPanel(l) : '') +
      '<datalist id="ta-free">' + free.map(function (p) { return '<option value="' + esc(p.name + ' · #' + p.id) + '">'; }).join('') + '</datalist>' +
      (teams.length ? '<div class="ta-teams">' + teams.map(function (tm) { return teamCard(tm, l, rule); }).join('') + '</div>' : '<p class="note">' + t('noTeamsLeague') + '</p>'));
  }

  /* ---------- Configuration: what is set once a season ----------
   * Seasons; then, for the chosen season, one card per league: its rules (one row) and its team setup (NBHPA link). */
  function leagueSetup(l, s) {
    var val = function (v) { return v == null ? '' : esc(v); };
    var r = S.rules.filter(function (x) { return x.league === l.slug; })[0] || {};
    var teams = S.teams.filter(function (x) { return x.league === l.slug; });
    var have = {}; teams.forEach(function (x) { if (x.nbhpa_team_id) have[x.nbhpa_team_id] = 1; });
    var canImport = s.nbhpa_season_id === S.data.seasonId && (l.teams || []).some(function (x) { return !have[x.id]; });
    var rows = teams.map(function (tm) {
      return '<tr><td class="ta-c-name">' + teamHead(tm) + '<span class="ta-m-only">' + esc(t('abb') + ' ' + tm.abb + ' · NBHPA ' + (tm.nbhpa_team_id || '—') + ' · ' + t('playersShort') + ' ' + tm.roster.length) + '</span></td><td class="ta-c-sm" data-label="' + esc(t('abb')) + '">' + esc(tm.abb) + '</td><td class="num ta-c-sm" data-label="NBHPA">' + esc(tm.nbhpa_team_id || '—') + '</td><td class="num ta-c-sm" data-label="' + esc(t('playersShort')) + '">' + tm.roster.length + '</td>' +
        '<td class="ta-acts ta-ar"><button type="button" class="lnk ta-linkbtn" data-edit-team-btn="' + tm.id + '">' + t('edit') + '</button><button type="button" class="ta-del" data-del-team="' + tm.id + '" data-name="' + esc(tm.name) + '">' + t('del') + '</button></td></tr>';
    }).join('');
    var off = leagueOff(l.slug);
    return '<article class="ta-lgset' + (off ? ' ta-lgoff' : '') + '" data-league-setup="' + esc(l.slug) + '"><div class="ta-lgset-h">' + leagueOnly(l) + '<span class="note">' + esc(t('nTeamsLg', { n: teams.length })) + '</span>' +
      '<label class="ta-switch ta-ar"><input type="checkbox" data-league-on="' + esc(l.slug) + '"' + (off ? '' : ' checked') + '> ' + t('leagueOn') + '</label></div>' +
      (off ? '<p class="note ta-offnote">' + t('leagueOffNote') + '</p>' : '') +
      '<h3 class="ta-h3">' + t('rulesH') + '</h3><form class="ta-form ta-row ta-rule" data-rules="' + esc(l.slug) + '">' +
      '<label>' + t('salaryCap') + '<input class="ctl ta-sm" name="salary_cap" inputmode="decimal" value="' + val(r.salary_cap) + '"></label>' +
      '<label>' + t('minAgeM') + '<input class="ctl ta-sm" name="min_age_m" inputmode="numeric" value="' + val(r.min_age_m) + '"></label>' +
      '<label>' + t('minAgeF') + '<input class="ctl ta-sm" name="min_age_f" inputmode="numeric" value="' + val(r.min_age_f) + '"></label>' +
      '<label>' + t('minAgeG') + '<input class="ctl ta-sm" name="min_age_g" inputmode="numeric" value="' + val(r.min_age_g) + '"></label>' +
      (isDraft(l) ? '<label>' + t('teamM') + '<input class="ctl ta-sm" name="team_m" inputmode="numeric" value="' + val(r.team_m) + '"></label><label>' + t('teamF') + '<input class="ctl ta-sm" name="team_f" inputmode="numeric" value="' + val(r.team_f) + '"></label>' : '') +
      '<label>' + t('ageOn') + '<select class="ctl" name="age_on"><option value="game">' + t('ageOnGame') + '</option><option value="year"' + (r.age_on === 'year' ? ' selected' : '') + '>' + t('ageOnYear') + '</option></select></label>' +
      '<label class="ta-wide">' + t('notes') + '<input class="ctl" name="notes" maxlength="500" value="' + val(r.notes) + '"></label>' +
      '<button class="ta-btn ta-btn-sm ta-ar" type="submit">' + t('save') + '</button></form>' + (isDraft(l) ? '<p class="note">' + t('teamMix') + '</p>' : '') + (on('pay') ? priceForm(l) : '') +
      '<h3 class="ta-h3">' + t('teamsSetup') + '</h3>' +
      (rows ? '<div class="tbl-wrap"><table class="tbl ta-tbl"><thead><tr><th>' + t('team') + '</th><th>' + t('abb') + '</th><th class="num">NBHPA</th><th class="num">' + t('playersShort') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="note">' + t('noTeamsLeague') + '</p>') +
      '<p class="ta-btns ta-ar"><button type="button" class="ta-btn ta-btn-sm" data-team-new="' + esc(l.slug) + '">' + t('newTeam') + '</button>' +
      (canImport ? '<button type="button" class="ta-btn ta-btn-sm" data-import-league="' + esc(l.slug) + '">' + t('importLeague') + '</button>' : '') + '</p></article>';
  }
  function viewConfig() {
    var s = curSeason();
    var seasonRows = S.seasons.map(function (x) { return '<tr' + (x.id === S.seasonId ? ' class="ta-cur"' : '') + '><td><b>' + esc(x.name) + '</b></td><td class="num" data-label="' + esc(t('seOrder')) + '">' + esc(seqText(x.seq)) + '</td><td class="num" data-label="' + esc(t('nbhpaId')) + '">' + esc(x.nbhpa_season_id || '—') + (x.nbhpa_playoff_season_id ? '<br><small>' + esc(t('poShort', { n: x.nbhpa_playoff_season_id })) + '</small>' : '') + '</td><td data-label="' + esc(t('status')) + '">' + esc(t('st_' + x.status)) + '</td>' +
      '<td class="ta-acts"><button type="button" class="lnk ta-linkbtn" data-edit-season="' + x.id + '">' + t('edit') + '</button><button type="button" class="ta-del" data-delete-season="' + x.id + '" data-name="' + esc(x.name) + '">' + t('del') + '</button></td></tr>'; }).join('');
    var seasons = '<section class="sec"><div class="sec-h ta-sec-h"><h2>' + t('seasons') + '</h2><button type="button" class="ta-btn ta-btn-sm" data-act="season-new">+ ' + t('newSeason') + '</button></div><p class="note">' + t('seasonHint') + '</p>' +
      (S.seasons.length ? '<div class="tbl-wrap"><table class="tbl ta-tbl"><thead><tr><th>' + t('name') + '</th><th class="num">' + t('seOrder') + '</th><th class="num">' + t('nbhpaShort') + '</th><th>' + t('status') + '</th><th></th></tr></thead><tbody>' + seasonRows + '</tbody></table></div>' : '<p class="empty">' + t('noSeasons') + '</p>') + '</section>';
    var head = '<h1 class="ph">' + t('tabSetup') + '</h1><p class="lede">' + t('configLede') + '</p>';
    if (!s || !S.data) return head + seasons + championsPanel() + (on('captains') ? captainsSummary() : '') + featuresPanel() + refreshSummary();
    /* the leagues of the season: on or off (a league off is hidden from the daily work); its rules and teams are in its settings */
    var lgs = '<section class="sec"><div class="sec-h ta-sec-h"><h2>' + t('leaguesOfSeason') + '</h2></div><p class="note">' + t('leaguesHint2') + '</p>' + (S.data.sections || []).map(function (sec) {
      return '<h3 class="ta-sec-sub">' + esc(nameOf(sec)) + '</h3><ul class="ta-lgrows">' + S.data.leagues.filter(function (l) { return l.section === sec.key; }).map(function (l) {
        var off = leagueOff(l.slug), n = S.teams.filter(function (x) { return x.league === l.slug; }).length;
        return '<li class="ta-lgrow' + (off ? ' ta-lgoff' : '') + '"><a href="' + hrefL(l.slug) + '">' + leagueOnly(l, false) + '</a><span class="note">' + esc(t('nTeamsLg', { n: n })) + '</span>' +
          '<a class="lnk" href="' + hrefL(l.slug, 'setup') + '">' + t('tabLgSetup') + ' →</a>' +
          '<label class="ta-switch ta-ar"><input type="checkbox" data-league-on="' + esc(l.slug) + '"' + (off ? '' : ' checked') + '> ' + t('leagueOnShort') + '</label></li>';
      }).join('') + '</ul>';
    }).join('') + '</section>';
    return head + '<div class="ta-cfg-top">' + seasons + lgs + '</div>' + championsPanel() + (on('captains') ? captainsSummary() : '') + featuresPanel() + adminsPanel() + refreshSummary();
  }
  /* The parts of the tools, on or off (src/features.js). Super admins only: it changes the pages of every admin. */
  function featuresPanel() {
    if (!S.me || !S.me.super) return '';
    return '<section class="sec" id="ta-features"><div class="sec-h ta-sec-h"><h2>' + t('ftH') + '</h2></div><p class="note">' + t('ftHint') + '</p><ul class="ft-list">' + ['subs', 'cal', 'pay', 'captains'].map(function (k) {
      return '<li><label class="ta-switch"><input type="checkbox" data-feature="' + k + '"' + (on(k) ? ' checked' : '') + '> ' + esc(t('ft_' + k)) + '</label></li>'; }).join('') + '</ul></section>';
  }
  /* Champions (owner, 2026-12-17): the playoff winner of each league, for the season of the public site. NBHPA does not give it.
   * A pick is saved, then written into leagues.json by the Worker (src/champions.js). Only a tools season with the NBHPA no. is needed. */
  function championsPanel() {
    var c = S.champs; if (!c || !S.data) return '';
    var head = '<section class="sec" id="ta-champs"><div class="sec-h ta-sec-h"><h2>' + t('chH') + '</h2></div>';
    if (!c.season) return head + '<p class="note">' + esc(t('chNoSeason', { n: c.seasonName, no: c.seasonId })) + '</p></section>';
    var rows = (S.data.sections || []).map(function (sec) {
      return '<h3 class="ta-sec-sub">' + esc(nameOf(sec)) + '</h3><ul class="ta-lgrows">' + S.data.leagues.filter(function (l) { return l.section === sec.key; }).map(function (l) {
        var cur = c.champions[l.slug], pub = c.published ? c.published[l.slug] || '' : null, pending = pub != null && pub !== (cur ? String(cur.team_id) : '');
        var opts = l.teams.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (tm) { return '<option value="' + esc(tm.id) + '"' + (cur && String(cur.team_id) === String(tm.id) ? ' selected' : '') + '>' + esc(tm.name + ' (' + tm.abb + ')') + '</option>'; }).join('');
        return '<li class="ta-lgrow"><span>' + leagueOnly(l, false) + '</span><select class="ctl" data-champ="' + esc(l.slug) + '" aria-label="' + esc(t('chH') + ' ' + l.short) + '"><option value="">' + esc(t('chNone')) + '</option>' + opts + '</select>' +
          (pending ? '<span class="note">' + esc(t('chPending')) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }).join('');
    return head + '<p class="note">' + esc(t('chHint', { n: c.season.name })) + (c.configured ? '' : ' ' + esc(t('chNoToken'))) + '</p>' + rows + '</section>';
  }
  /* The admins (super admins only; a super admin is set in the SUPER_ADMINS secret and cannot be disabled or deleted here). */
  function adminsPanel() {
    if (!S.me || !S.me.super) return '';
    var rows = S.admins.map(function (a) {
      var tag = a.super ? ' <em class="subtag ta-super">' + t('superTag') + '</em>' : a.disabled_at ? ' <em class="subtag">' + t('disabled') + '</em>' : '';
      var acts = a.super || a.me ? '<span class="note">' + esc(t(a.super ? 'superNote' : 'meNote')) + '</span>' :
        '<button type="button" class="lnk ta-linkbtn" data-adm-' + (a.disabled_at ? 'enable' : 'disable') + '="' + a.id + '">' + t(a.disabled_at ? 'enable' : 'disable') + '</button>' +
        '<button type="button" class="ta-del" data-adm-del="' + a.id + '" data-name="' + esc(a.name) + '">' + t('del') + '</button>';
      return '<tr' + (a.disabled_at ? ' class="ta-off"' : '') + '><td class="ta-c-name"><b>' + esc(a.name) + '</b>' + tag + '</td><td class="ta-cap-mail" data-label="' + esc(t('email')) + '">' + esc(a.email) + '</td>' +
        '<td class="ta-c-sm" data-label="' + esc(t('colLogin')) + '">' + (a.last_login_at ? esc(fmt(a.last_login_at)) : '<span class="note">' + t('neverShort') + '</span>') + '</td>' +
        '<td class="ta-acts"><button type="button" class="lnk ta-linkbtn" data-adm-edit="' + a.id + '">' + t('edit') + '</button>' + acts + '</td></tr>';
    }).join('');
    return '<section class="sec" id="ta-admins"><div class="sec-h ta-sec-h"><h2>' + t('adminsH') + '</h2><button type="button" class="ta-btn ta-btn-sm" data-act="admin-new">+ ' + t('newAdmin') + '</button></div>' +
      '<p class="note">' + t('adminsHint') + '</p><div class="tbl-wrap"><table class="tbl ta-tbl ta-caps-t"><thead><tr><th>' + t('name') + '</th><th>' + t('email') + '</th><th>' + t('colLogin') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }
  /* ---------- One captain (from Configuration or a team card): everything about them ----------
   * The account and its actions; the access of every season (with the history); their player profile in the tools
   * (sex, birth, NBHPA no., lists and salaries, teams); the replacements they declared; the log of their account. */
  function viewCaptain() {
    var back = '<p class="ta-back"><a class="lnk" href="#/config/captains">' + t('backCaps') + '</a></p>';
    var x = S.cap, c = x && x.captain;
    if (!c) return back + '<p class="empty">' + t(S.capMissing ? 'capNotFound' : 'loading') + '</p>';
    var info = function (k, v) { return '<div><dt>' + esc(t(k)) + '</dt><dd>' + v + '</dd></div>'; };
    var acts = '<p class="ta-btns ta-ar">' + (c.disabled_at ? '' : '<button type="button" class="ta-btn ta-btn-sm" data-access-cap="' + c.id + '">' + t('giveAccess') + '</button>') +
      '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-edit-cap="' + c.id + '">' + t('edit') + '</button>' +
      '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-' + (c.disabled_at ? 'enable' : 'disable') + '="' + c.id + '">' + t(c.disabled_at ? 'enable' : 'disable') + '</button>' +
      '<button type="button" class="ta-del" data-delete-cap="' + c.id + '" data-name="' + esc(c.name) + '">' + t('del') + '</button></p>';
    var account = '<section class="ta-panel"><h2 class="ta-ph">' + t('capAccount') + '</h2><dl class="ta-dl">' + info('email', esc(c.email)) +
      info('status', c.disabled_at ? '<span class="ta-warn-t">' + esc(t('disabled')) + ' · ' + esc(fmt(c.disabled_at)) + '</span>' : esc(t('capActive'))) +
      info('colLogin', c.last_login_at ? esc(fmt(c.last_login_at)) : '<span class="note">' + esc(t('never')) + '</span>') + info('created', c.created_at ? esc(fmt(c.created_at)) : '—') + '</dl>' + acts + '</section>';
    // access: this season first, then the others; revoked ones stay as history
    var accRow = function (a) {
      return '<tr' + (a.revoked_at ? ' class="ta-off"' : '') + '><td>' + accessBadge(a) + '</td><td data-label="' + esc(t('season')) + '">' + esc(a.season_name) + '</td>' +
        '<td class="ta-c-sm" data-label="' + esc(t('accGiven')) + '">' + esc(fmt(a.created_at)) + (a.granted_by ? ' · ' + esc(a.granted_by) : '') + '</td>' +
        '<td class="ta-c-sm" data-label="' + esc(t('accRevoked')) + '">' + (a.revoked_at ? esc(fmt(a.revoked_at)) + (a.revoked_by ? ' · ' + esc(a.revoked_by) : '') : '<span class="note">' + esc(t('accOpen')) + '</span>') + '</td>' +
        '<td class="ta-ar">' + (a.revoked_at || a.season_status === 'archived' ? '' : '<button type="button" class="ta-x" data-revoke="' + a.id + '" title="' + esc(t('revoke')) + '" aria-label="' + esc(t('revoke')) + '">×</button>') + '</td></tr>';
    };
    var cur = x.access.filter(function (a) { return a.season_id === S.seasonId && !a.revoked_at; });
    var access = '<section class="ta-panel"><h2 class="ta-ph">' + t('capAccess') + '</h2>' +
      (cur.length ? '<div class="lgbs ta-cap-now">' + cur.map(accessBadge).join('') + '</div>' : '<p class="note">' + t('noAccess') + '</p>') +
      (x.access.length ? '<details class="ta-fold"' + (x.access.length > cur.length ? '' : '') + '><summary>' + esc(t('accHistory', { n: x.access.length })) + '</summary><div class="tbl-wrap"><table class="tbl ta-tbl ta-acc-t"><tbody>' + x.access.map(accRow).join('') + '</tbody></table></div></details>' : '') + '</section>';
    // the player in the tools: what the tools hold about them (lists and salaries per section and season, teams)
    var p = x.person, player;
    if (!p) player = '<section class="ta-panel"><h2 class="ta-ph">' + t('capPlayer') + '</h2><p class="note">' + t(c.person_id ? 'capPersonMissing' : 'capNoPerson') + '</p></section>';
    else {
      var lists = p.lists.map(function (sp) {
        var sec = secOf(sp.section), ros = p.rosters.filter(function (r) { return r.season_id === sp.season_id && (leagueOf(r.league) || {}).section === sp.section; });
        return '<tr><td>' + esc(nameOf(sec) || sp.section) + '</td><td data-label="' + esc(t('season')) + '">' + esc(sp.season_name) + '</td>' +
          '<td class="num" data-label="' + esc(t('colS')) + '">' + esc(money(sp.salary_s)) + '</td><td class="num" data-label="' + esc(t('colG')) + '">' + esc(money(sp.salary_g)) + '</td>' +
          '<td><div class="lgbs">' + ros.map(function (r) { return teamBadge(r.league, r.abb, r.team_name, r.team_id); }).join('') + '</div></td></tr>';
      }).join('');
      player = '<section class="ta-panel"><h2 class="ta-ph">' + t('capPlayer') + '</h2><dl class="ta-dl">' + info('name', personCell(p, (p.lists[0] || {}).section)) +
        info('sex', esc(p.sex === 'm' ? t('sexM') : p.sex === 'f' ? t('sexF') : '—')) + info('birth', esc(birthTxt(p))) + info('colNid', p.nid ? esc(p.nid) : '<span class="ta-missing">—</span>') + '</dl>' +
        (lists ? '<div class="tbl-wrap"><table class="tbl ta-tbl"><thead><tr><th>' + t('section') + '</th><th>' + t('season') + '</th><th class="num">' + t('colS') + '</th><th class="num">' + t('colG') + '</th><th>' + t('teamsCol') + '</th></tr></thead><tbody>' + lists + '</tbody></table></div>'
          : '<p class="note">' + t('capNoList') + '</p>') + '</section>';
    }
    // the replacements they declared (newest game first)
    var ctx = builderCtx();
    var reqs = '<section class="ta-panel"><h2 class="ta-ph">' + t('capRequests') + (x.requests.length ? ' <span class="ta-hcnt">' + x.requests.length + '</span>' : '') + '</h2>' + (x.requests.length ? '<ul class="ta-capreqs">' + x.requests.map(function (q) {
      var ql = leagueOf(q.league) || { slug: q.league, short: q.league, name: q.league, theme: 'default' };
      return '<li><a href="' + hrefL(q.league, 'subs') + '">' + window.LDLook.leagueBadge({ slug: ql.slug, short: ql.short, name: ql.name, logo: ql.logo }, { theme: ql.theme, teams: [{ abb: q.abb, name: q.team_name }] }) + '<span>' + esc(window.LDBuilder.day(ctx, q.game_date)) + (q.game_time ? ' · ' + esc(q.game_time) : '') + '</span>' +
        '<span class="note">' + esc(t('capLines', { n: q.lines })) + '</span><span class="ta-qst ta-qst-' + q.status + '">' + esc(t('qs_' + q.status)) + '</span></a></li>';
    }).join('') + '</ul>' : '<p class="note">' + t('capNoRequests') + '</p>') + '</section>';
    var log = '<section class="ta-panel"><h2 class="ta-ph">' + t('audit') + '</h2>' + (x.log.length ? '<ul class="ta-caplog">' + x.log.map(function (a) {
      return '<li><span class="note">' + esc(fmt(a.at)) + '</span> <code>' + esc(a.action) + '</code> <span class="note">' + esc(a.actor_name || a.actor_kind) + '</span></li>';
    }).join('') + '</ul>' : '<p class="note">—</p>') + '</section>';
    return back + '<h1 class="ph">' + esc(c.name) + (c.disabled_at ? ' <em class="subtag">' + t('disabled') + '</em>' : '') + '</h1>' +
      '<div class="ta-grid2"><div class="ta-col">' + account + access + reqs + '</div><div class="ta-col">' + player + log + '</div></div>';
  }
  /* ---------- One player (#/<section>/players/<id>): the person in this section ----------
   * Who they are (sex, birth, NBHPA no.), this season in the section (salaries, teams, sign-ups, or replacement player),
   * their replacements (absent or replacing), their captain account, the history; the stats site as a secondary link. */
  function viewPerson() {
    var sec = secOf(S.section), back = '<p class="ta-back"><a class="lnk" href="' + hrefS(S.section) + '">' + t('backPlayers') + '</a></p>';
    var x = S.person, p = x && x.person;
    if (!p) return back + '<p class="empty">' + t(S.personMissing ? 'personNotFound' : 'loading') + '</p>';
    var info = function (k, v) { return '<div><dt>' + esc(t(k)) + '</dt><dd>' + v + '</dd></div>'; };
    var inSec = function (slug) { return (leagueOf(slug) || {}).section === S.section; };
    var dp = p.site_id && S.data && S.data.people.filter(function (y) { return y.id === p.site_id; })[0];
    var pl = dp && Object.keys(dp.lg).map(leagueOf).filter(function (l) { return l && l.section === S.section; })[0];
    var pub = p.site_id && dp ? pubLink(pl ? leagueHome(pl) + '#player-' + p.site_id : site() + (sec ? sec.path : '') + '/#player-' + p.site_id) : '';
    var listNow = x.lists.filter(function (sp) { return sp.season_id === S.seasonId && sp.section === S.section; })[0];
    var rosNow = x.rosters.filter(function (r) { return !r.removed_at && r.season_id === S.seasonId && inSec(r.league); });
    var pool = x.signups.filter(function (u) { return u.season_id === S.seasonId && inSec(u.league) && !rosNow.some(function (r) { return r.league === u.league; }); });
    var role = rosNow.map(function (r) { return teamBadge(r.league, r.abb, r.team_name, r.team_id); }).join('') +
      pool.map(function (u) { var l = leagueOf(u.league); return '<span class="ta-chip">' + esc((l ? l.short : u.league) + ' · ' + t('suChipPool')) + '</span>'; }).join('') +
      (listNow && !x.signups.some(function (u) { return u.season_id === S.seasonId && inSec(u.league); }) ? '<span class="ta-chip ta-chip-sub">' + esc(t('suChipSub')) + '</span>' : '');
    var who = '<section class="ta-panel"><h2 class="ta-ph">' + t('personWho') + '</h2><dl class="ta-dl">' + info('sex', esc(p.sex === 'm' ? t('sexM') : p.sex === 'f' ? t('sexF') : '—')) + info('birth', esc(birthTxt(p))) +
      info('colNid', p.nid ? esc(p.nid) : '<span class="ta-missing">—</span>') + (x.captain ? info('personCaptain', '<a class="lnk" href="' + hrefCap(x.captain.id) + '">' + esc(x.captain.name) + '</a>') : '') + '</dl>' +
      (listNow ? '<p class="ta-btns"><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-edit-person-btn="' + p.id + '">' + t('edit') + '</button></p>' : '') + '</section>';
    var seasonP = '<section class="ta-panel"><h2 class="ta-ph">' + esc(t('personSeason', { s: nameOf(sec) })) + '</h2>' + (listNow ? '<dl class="ta-dl">' + info('colSFull', esc(money(listNow.salary_s))) + info('colGFull', esc(money(listNow.salary_g))) + '</dl>' +
        '<div class="lgbs">' + (role || '<span class="note">—</span>') + '</div>' : '<p class="note">' + t('personNotListed') + '</p>') +
      x.lists.filter(function (sp) { return sp.season_id === S.seasonId && sp.section !== S.section; }).map(function (sp) {
        return '<p class="note"><a class="lnk" href="' + hrefP(p.id, sp.section) + '">' + esc(t('personAlsoIn', { s: nameOf(secOf(sp.section)) })) + '</a></p>'; }).join('') + '</section>';
    var lineRow = function (q) {
      var ql = leagueOf(q.league) || { slug: q.league, short: q.league, name: q.league, theme: 'default' }, absent = q.absent_id === p.id;
      return '<li><a href="' + hrefL(q.league, 'subs') + '">' + window.LDLook.leagueBadge({ slug: ql.slug, short: ql.short, name: ql.name, logo: ql.logo }, { theme: ql.theme, teams: [{ abb: q.abb, name: q.team_name }] }) +
        '<span>' + esc(window.LDBuilder.day(builderCtx(), q.game_date)) + '</span><span class="note">' + esc(absent ? t('personWasAbsent', { n: q.sub_name || '?' }) : t('personReplaced', { n: q.absent_name || '?' })) + '</span>' +
        '<span class="ta-qst ta-qst-' + q.status + '">' + esc(t('qs_' + q.status)) + '</span></a></li>';
    };
    var lines = x.lines.filter(function (q) { return inSec(q.league); });
    var subsP = !on('subs') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('tabSubs') + (lines.length ? ' <span class="ta-hcnt">' + lines.length + '</span>' : '') + '</h2>' +
      (lines.length ? '<ul class="ta-capreqs">' + lines.map(lineRow).join('') + '</ul>' : '<p class="note">' + t('personNoSubs') + '</p>') + '</section>';
    /* what they owe in each league of the section (payments: owner, 2026-11-21); the league's Paiements tab records the money */
    var ins = (x.inscriptions || []).filter(function (i) { return inSec(i.league); });
    var payP = !on('pay') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('personPay') + '</h2>' + (ins.length ? '<ul class="ta-paylist">' + ins.map(function (i) {
      var il = leagueOf(i.league);
      return '<li>' + (il ? leagueOnly(il, false) : esc(i.league)) + '<span>' + esc(i.first_season || '') + (i.seasons > 1 ? ' · ' + esc(t('planN', { n: i.seasons })) : '') + '</span>' +
        '<span class="note">' + esc(t('payOwes', { a: cad(i.amount), p: cad(i.paid), b: cad(i.balance) })) + '</span>' + payChip(i) + (il ? '<a class="lnk" href="' + hrefL(i.league, 'pay') + '">' + t('tabPay') + ' →</a>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="note">' + t('personNoPay') + '</p>') + '</section>';
    var hist = x.rosters.filter(function (r) { return inSec(r.league); });
    var histP = '<section class="ta-panel"><h2 class="ta-ph">' + t('personHistory') + '</h2>' + (hist.length || x.lists.length ? '<div class="tbl-wrap"><table class="tbl ta-tbl"><tbody>' +
      x.lists.filter(function (sp) { return sp.section === S.section; }).map(function (sp) { return '<tr><td>' + esc(sp.season_name) + '</td><td>' + esc(t('personOnList')) + '</td><td class="num" data-label="' + esc(t('colS')) + '">' + esc(money(sp.salary_s)) + '</td><td class="num" data-label="' + esc(t('colG')) + '">' + esc(money(sp.salary_g)) + '</td></tr>'; }).join('') +
      hist.map(function (r) { return '<tr' + (r.removed_at ? ' class="ta-off"' : '') + '><td>' + esc(r.season_name) + '</td><td>' + teamBadge(r.league, r.abb, r.team_name, r.team_id) + '</td><td class="ta-c-sm" colspan="2">' + esc(fmt(r.added_at)) + (r.removed_at ? ' → ' + esc(fmt(r.removed_at)) : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="note">—</p>') + '</section>';
    return back + '<h1 class="ph">' + esc(p.name) + '</h1><p class="ta-subline">' + (sec ? '<span class="note">' + esc(nameOf(sec)) + '</span>' : '') + pub + '</p>' +
      '<div class="ta-grid2"><div class="ta-col">' + seasonP + payP + subsP + '</div><div class="ta-col">' + who + histP + '</div></div>';
  }
  /* ---------- Payments (owner, 2026-11-21): what each player of the league owes this season, what they paid ---------- */
  var cad = function (c) { if (c == null) return '—'; return (c / 100).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }); };
  var payDay = function (sec) { return sec ? new Date(sec * 1000).toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Toronto' }) : ''; };
  var payChip = function (i) { return '<span class="ta-pst ta-pst-' + (i ? i.status : 'noprice') + '">' + esc(i ? t('pst_' + i.status, { b: cad(i.balance) }) : t('pst_none')) + '</span>'; };
  var planTag = function (i) { return i && i.seasons > 1 ? ' <span class="ta-chip">' + esc(t('planK', { k: i.k || '–', n: i.seasons })) + '</span>' : ''; };
  var foldA = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var PAY_METHODS = { fr: ['Interac', 'Comptant', 'Chèque'], en: ['Interac', 'Cash', 'Cheque'] };
  function viewPay() {
    var s = curSeason(), l = leagueOf(S.league), d = S.pay;
    var head = '<h1 class="ph">' + t('tabPay') + '</h1><p class="lede">' + t('payLede') + '</p>';
    if (!s || !l) return head;
    if (!d) return head + '<p class="empty">' + t('loading') + '</p>';
    var pr = d.price || {};
    var price = '<p class="note">' + (pr.season_price != null ? esc(t('payPriceLine', { p: cad(pr.season_price) }) + (pr.plan_on ? ' · ' + t('payPlanLine', { n: pr.plan_seasons, p: cad(pr.plan_price) }) : ''))
      : '<span class="ta-missing">' + esc(t('payNoPrice')) + '</span>') + ' <a class="lnk" href="' + hrefL(l.slug, 'setup') + '">' + t('payPriceEdit') + '</a></p>';
    var sum = { owing: 0, paid: 0, total: 0 }, n = { due: 0, partial: 0, paid: 0, noprice: 0 };
    d.rows.forEach(function (x) { var i = x.ins; if (!i) { n.noprice++; return; } n[i.status]++; sum.total += i.amount || 0; sum.paid += i.paid; sum.owing += Math.max(0, i.balance || 0); });
    var kpi = function (label, value, sub, hot) { return '<div class="ta-kpi' + (hot ? ' ta-k-hot' : '') + '"><span class="ta-kl">' + esc(label) + '</span><span class="ta-kv">' + esc(value) + '</span>' + (sub ? '<span class="ta-ks">' + esc(sub) + '</span>' : '') + '</div>'; };
    var kpis = '<div class="ta-kpis">' + kpi(t('payKOwing'), cad(sum.owing), t('payKOwingSub', { n: n.due + n.partial })) + kpi(t('payKPaid'), cad(sum.paid), t('payKPaidSub', { n: n.paid })) +
      kpi(t('payKTotal'), cad(sum.total), t('payKPlayers', { n: d.rows.length })) + (n.noprice ? kpi(t('payKNoPrice'), String(n.noprice), '', true) : '') + '</div>';
    var f = S.payf || '', qq = foldA(S.payq);
    var seg = '<div class="seg" role="group">' + [['', 'payF_all', d.rows.length], ['owing', 'payF_owing', n.due + n.partial], ['paid', 'payF_paid', n.paid]].concat(n.noprice ? [['noprice', 'payF_noprice', n.noprice]] : []).map(function (x) {
      return '<button type="button" data-payf="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + esc(t(x[1])) + ' (' + x[2] + ')</button>'; }).join('') + '</div>';
    var search = '<input class="ctl" type="search" id="ta-payq" data-payq value="' + esc(S.payq || '') + '" placeholder="' + esc(t('payQ')) + '" aria-label="' + esc(t('payQ')) + '">';
    var list = d.rows.filter(function (x) { var st = x.ins ? x.ins.status : 'noprice'; return (!f || (f === 'owing' ? st === 'due' || st === 'partial' : st === f)) && (!qq || foldA(x.name).indexOf(qq) >= 0); });
    var rows = list.map(function (x) {
      var i = x.ins, last = i && i.payments.length ? i.payments[i.payments.length - 1] : null;
      var who = '<a class="lnk" href="' + hrefP(x.person_id, l.section) + '">' + esc(x.name) + '</a>' + planTag(i) + (x.left ? ' <span class="ta-chip ta-chip-sub">' + esc(t('payLeft')) + '</span>' : '');
      var tm = x.team ? teamBadge(l.slug, x.team.abb, x.team.name, x.team.id) : x.left ? '' : '<span class="note">' + esc(t('payNoTeam')) + '</span>';
      return '<tr' + (x.left ? ' class="ta-off"' : '') + '><td class="ta-c-name">' + who + '</td><td data-label="' + esc(t('team')) + '">' + tm + '</td>' +
        '<td class="num" data-label="' + esc(t('payAmount')) + '">' + esc(i ? cad(i.amount) : '—') + '</td><td class="num" data-label="' + esc(t('payPaid')) + '">' + esc(i ? cad(i.paid) : '—') + '</td>' +
        '<td data-label="' + esc(t('payStatus')) + '">' + payChip(i) + '</td><td class="ta-c-sm" data-label="' + esc(t('payLast')) + '">' + esc(last ? payDay(last.created_at) : '—') + '</td>' +
        '<td class="ta-acts ta-ar">' + (i ? '<button type="button" class="ta-btn ta-btn-sm" data-pay-add="' + i.id + '">' + t('payAdd') + '</button><button type="button" class="lnk ta-linkbtn" data-pay-open="' + i.id + '">' + t('payDetails') + '</button>' : '') + '</td></tr>';
    }).join('');
    return head + price + kpis + '<section class="sec"><div class="controls ta-payctl">' + seg + search + '</div>' +
      (rows ? '<div class="tbl-wrap"><table class="tbl ta-tbl ta-paytbl"><thead><tr><th>' + t('payPlayer') + '</th><th>' + t('team') + '</th><th class="num">' + t('payAmount') + '</th><th class="num">' + t('payPaid') + '</th><th>' + t('payStatus') + '</th><th>' + t('payLast') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="empty">—</p>') + '</section>';
  }
  /* The league price, in its settings (not per season: owner, 2026-11-21). */
  function priceForm(l) {
    var p = (S.prices || []).filter(function (x) { return x.league === l.slug; })[0] || { season_price: S.defaultPrice, plan_seasons: 3 }, dol = function (c) { return c == null ? '' : esc(String(c / 100)); };
    return '<h3 class="ta-h3">' + t('priceH') + '</h3><form class="ta-form ta-row ta-rule" data-price="' + esc(l.slug) + '">' +
      '<label>' + t('priceSeason') + '<input class="ctl ta-sm" name="season_price" inputmode="decimal" value="' + dol(p.season_price) + '"></label>' +
      '<label class="ta-switch"><input type="checkbox" name="plan_on"' + (p.plan_on ? ' checked' : '') + '> ' + t('pricePlanOn') + '</label>' +
      '<label>' + t('pricePlan') + '<input class="ctl ta-sm" name="plan_price" inputmode="decimal" value="' + dol(p.plan_price) + '"></label>' +
      '<label>' + t('pricePlanN') + '<input class="ctl ta-sm" name="plan_seasons" inputmode="numeric" value="' + esc(p.plan_seasons || 3) + '"></label>' +
      '<button class="ta-btn ta-btn-sm ta-ar" type="submit">' + t('save') + '</button></form><p class="note">' + t('priceNote') + '</p>';
  }
  /* A league's settings for the chosen season: active or not, its rules, its teams (with the NBHPA link). */
  function viewLgSetup() {
    var s = curSeason(), l = leagueOf(S.league);
    var head = '<h1 class="ph">' + t('tabLgSetup') + '</h1><p class="lede">' + t('lgSetupLede') + '</p>';
    if (!s || !l || !S.data) return head;
    var p = s.status !== 'archived' && lastSeason();
    return head + '<div class="ta-lgsets ta-lgsets-1">' + leagueSetup(l, s) + '</div>' + (p ? '<section class="ta-panel"><h2 class="ta-ph">' + t('laH') + '</h2><p class="note">' + esc(t('laSet', { n: p.name })) + '</p><p><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-last-go>' + esc(t('laBtn', { n: p.name })) + '</button></p></section>' : '');
  }
  /* ---------- Replacements: the league's queue and history; admins can also build a request for a captain ---------- */
  var builderCtx = function () {
    return { lang: lang, data: S.data, api: api,
      teamHref: function (team, league) { return team && team.id ? hrefTeam(league, team.id) : ''; },
      personHref: function (id, league) { return hrefP(id, (leagueOf(league) || {}).section); },
      leagueHref: function (slug) { return hrefL(slug); },
      onSaved: function (res) { S.flash = { kind: 'ok', text: res.status === 'approved' ? t('approved') : t('subSaved') }; S.sub = null; location.hash = S.subFrom || hrefL(S.league, 'subs'); },
      onCancel: function () { S.sub = null; location.hash = S.subFrom || hrefL(S.league, 'subs'); } };
  };
  function subActions(q) {
    if (q.status === 'pending') return '<div class="bd-acts ta-ar" data-decide-box="' + q.id + '"><input class="ctl" name="dnote" maxlength="1000" placeholder="' + esc(t('decisionNote')) + '" aria-label="' + esc(t('decisionNote')) + '">' +
      '<button type="button" class="ta-btn ta-btn-sm" data-decide="approve" data-id="' + q.id + '" data-result="' + esc(q.result) + '">' + t('approve') + '</button>' +
      '<button type="button" class="ta-del" data-decide="refuse" data-id="' + q.id + '">' + t('refuse') + '</button></div>';
    if (q.status === 'approved') return '<div class="bd-acts ta-ar"><button type="button" class="lnk ta-linkbtn" data-cancel-req="' + q.id + '">' + t('cancelReq') + '</button></div>';
    return '';
  }
  /* The builder, a page of its own (#subs/new, or #subs/new/<team> from a team card). */
  function viewSubBuild() {
    var tm = S.sub.teamId && S.teams.filter(function (x) { return x.id === S.sub.teamId; })[0];
    var l = leagueOf(tm ? tm.league : S.league);
    S.sub.league = tm ? tm.league : S.league;
    if (S.sub.pick) { S.sub.teams = leagueTeams(); if (!S.sub.teamId && S.sub.teams.length === 1) S.sub.teamId = S.sub.teams[0].id; }
    return '<p class="ta-back"><a class="lnk" href="' + esc(S.subFrom || hrefL(S.league, 'subs')) + '">' + t(S.subFrom.indexOf('/teams') >= 0 || S.subFrom === '#teams' ? 'backTeams' : S.subFrom.indexOf('/cal') >= 0 || S.subFrom === '#cal' ? 'backCal' : 'backSubs') + '</a></p>' +
      '<h1 class="ph">' + t('newSub') + '</h1>' + (l ? '<p>' + leagueOnly(l) + '</p>' : '') + '<div class="bd-page" id="ta-builder"></div>';
  }
  var leagueTeams = function () { return S.teams.filter(function (x) { return x.league === S.league; }).map(function (x) { return { id: x.id, name: x.name, abb: x.abb }; }); };
  /* ---------- Home: the dashboard (what needs the admins now) ----------
   * Four key numbers; the replacements to validate (soonest game first, with Valider / Refuser); the next game night of each
   * league; a to-do list where each item opens the place to fix it. The action log is a link at the bottom. */
  var torontoToday = function () { return S.sim || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' }); };
  function viewHome() {
    var live = S.seasons.filter(function (x) { return x.status === 'active'; })[0];
    var warn = !S.seasons.length ? '' : !live ? '<p class="ta-msg ta-err" role="alert">' + esc(t('noLive')) + '</p>'
      : S.data && live.nbhpa_season_id !== S.data.seasonId ? '<p class="ta-msg ta-err" role="alert">' + esc(t('liveMismatch', { p: S.data.seasonName, pn: S.data.seasonId, t: live.name, tn: live.nbhpa_season_id || '—' })) + '</p>' : '';
    var head = '<h1 class="ph">' + t('homeTitle') + '</h1>' + warn;
    var s = curSeason(), d = S.dash;
    if (!s || !d || !S.data) return head + '<p class="ta-foot-link"><a class="lnk" href="#/audit">' + t('auditLink') + '</a></p>';
    var ctx = builderCtx(), open = function (q) { return q.status === 'pending' || q.status === 'approved'; };
    var pending = S.subs.filter(function (q) { return q.status === 'pending'; }).sort(function (a, b) { return (a.game_date + (a.game_time || '')).localeCompare(b.game_date + (b.game_time || '')); });
    // the next game night of each league (the tools' own schedule), with the replacements on file for it
    var nights = (d.nights || []).filter(function (n) { return leagueOf(n.league) && !leagueOff(n.league); }).map(function (n) {
      var subs = S.subs.filter(function (q) { return q.league === n.league && q.game_date === n.date && open(q); });
      return { l: leagueOf(n.league), date: n.date, games: n.games, v: subs.filter(function (q) { return q.status === 'approved'; }).length, p: subs.filter(function (q) { return q.status === 'pending'; }).length };
    });
    /* One card per league, by section (the first place to dive in, owner): what to do there, each item one click away.
     * To validate (straight to the league's queue), the next game night (the schedule on that date), what is missing
     * (rules, games), and the league's pages. */
    var card = function (l) {
      var off = leagueOff(l.slug), pend = S.pending[l.slug] || 0, n = nights.filter(function (x) { return x.l.slug === l.slug; })[0];
      var head = '<a class="ta-lc-head" href="' + hrefL(l.slug) + '">' + leagueOnly(l, false) + '<span class="ta-lc-name">' + esc(l.name) + '</span></a>';
      if (off) return '<li class="ta-lcard ta-lgoff">' + head + '<p class="note">' + esc(t('lgInactive')) + ' · <a class="lnk" href="' + hrefL(l.slug, 'setup') + '">' + t('tabLgSetup') + '</a></p></li>';
      var val = pend ? '<a class="ta-lc-val ta-hot" href="' + hrefL(l.slug, 'subs') + '"><b>' + pend + '</b> ' + esc(t('lcVal')) + ' <span aria-hidden="true">→</span></a>'
        : '<span class="ta-lc-val ta-calm">' + esc(t('lcNoVal')) + '</span>';
      var night = n ? '<button type="button" class="ta-lc-night" data-home-cal="' + esc(l.slug) + ':' + n.date + '"><span class="ta-kl">' + esc(t('kNextNight')) + '</span>' +
          '<span><b>' + esc(window.LDBuilder.day(ctx, n.date)) + '</b> · <span class="note">' + esc(t('nightGames', { n: n.games })) + '</span></span>' +
          (n.v + n.p ? '<span class="ta-lc-subs">' + esc(t('nightSubs', { v: n.v, p: n.p })) + '</span>' : '') + '</button>'
        : '<a class="ta-lc-night ta-lc-warn" href="' + hrefL(l.slug, 'cal') + '"><span class="ta-kl">' + esc(t('kNextNight')) + '</span>' + esc(t('lcNoGames')) + '</a>';
      var warn = d.rulesLeagues.indexOf(l.slug) < 0 ? '<a class="ta-lc-warn" href="' + hrefL(l.slug, 'setup') + '">! ' + esc(t('lcNoRules')) + '</a>' : '';
      var links = '<nav class="ta-lc-links" aria-label="' + esc(l.name) + '">' + (isDraft(l) ? '<a href="' + hrefL(l.slug, 'draft') + '">' + t('tabDraft') + '</a>' : '') + (on('cal') ? '<a href="' + hrefL(l.slug, 'cal') + '">' + t('tabCal') + '</a>' : '') + '<a href="' + hrefL(l.slug, 'teams') + '">' + t('tabTeams') + '</a>' + (on('subs') ? '<a href="' + hrefL(l.slug, 'subs') + '">' + t('tabSubs') + '</a>' : '') + '</nav>';
      return '<li class="ta-lcard' + (pend ? ' ta-lc-hot' : '') + '">' + head + (on('subs') ? val : '') + (on('cal') ? night : '') + warn + links + '</li>';
    };
    var leaguesP = '<section class="ta-dive" aria-label="' + esc(t('pLeagues')) + '">' + (S.data.sections || []).map(function (sec) {
      return '<div class="ta-dive-sec"><div class="ta-dive-h"><h2>' + esc(nameOf(sec)) + '</h2><a class="lnk" href="' + hrefS(sec.key) + '">' + t('secPlayers') + '</a></div><ul class="ta-lcards">' +
        S.data.leagues.filter(function (l) { return l.section === sec.key; }).map(card).join('') + '</ul></div>';
    }).join('') + '</section>';
    // every replacement to validate, all leagues, soonest game first (the daily work: validate from here)
    var val = !on('subs') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('pToValidate') + (pending.length ? ' <span class="ta-hcnt">' + pending.length + '</span>' : '') + '</h2>' +
      (pending.length ? '<div class="bd-reqs">' + pending.map(function (q) { return window.LDBuilder.requestCard(q, ctx, subActions(q), { league: true }); }).join('') + '</div>' : '<p class="note">' + t('noPending') + '</p>') +
      '</section>';
    /* what is not tied to one league, one row per action (a count, what it is, one click to fix it); nothing at zero:
     * data missing in a section list, the NBHPA schedule, captains who never signed in */
    var row = function (attrs, n, label, tag) { return '<li><' + (tag || 'button type="button"') + ' class="ta-todo-i" ' + attrs + '><span class="ta-todo-n">' + n + '</span><span class="ta-todo-l">' + label + '</span><span class="ta-todo-go" aria-hidden="true">→</span></' + (tag ? 'a' : 'button') + '></li>'; };
    var todo = [];
    d.missing.forEach(function (m) {
      var sec = (S.data.sections || []).filter(function (x) { return x.key === m.section; })[0], sn = esc(nameOf(sec) || m.section);
      [['sal', m.no_salary, 'fNoSal'], ['birth', m.no_birth, 'fNoBirth'], ['nid', m.no_nid, 'fNoNid']].forEach(function (x) {
        if (x[1]) todo.push(row('data-home-miss="' + esc(m.section) + ':' + x[0] + '"', x[1], esc(t('todoMissRow', { s: nameOf(sec) || m.section, w: t(x[2]).charAt(0).toLowerCase() + t(x[2]).slice(1) }))));
      });
    });
    if (on('cal') && d.nbhpa && (d.nbhpa.add || d.nbhpa.update)) todo.push(row('data-games-import', d.nbhpa.add + d.nbhpa.update, esc(t('todoNbhpaRow', { a: d.nbhpa.add, u: d.nbhpa.update }))));
    if (on('captains') && d.captainsNeverIn) todo.push(row('href="#/config/captains/never"', d.captainsNeverIn, esc(t('todoNeverRow')), 'a'));
    var todoP = todo.length ? '<section class="ta-panel"><h2 class="ta-ph">' + t('pTodo') + '</h2><ul class="ta-todo2">' + todo.join('') + '</ul></section>' : '';
    return head + leaguesP + (!val ? todoP : todoP ? '<div class="ta-grid2 ta-grid-wide"><div class="ta-col">' + val + '</div><div class="ta-col">' + todoP + '</div></div>' : val) +
      '<p class="ta-foot-link"><a class="lnk" href="#/audit">' + t('auditLink') + '</a></p>';
  }
  /* ---------- À valider (#/valider): every replacement to validate, all leagues, by game night, soonest first ----------
   * The phone page of an admin on short notice: one tap from the pill in the top bar, then Valider or Refuser. */
  function viewValider() {
    var ctx = builderCtx(), today = torontoToday(), tomorrow = new Date(Date.parse(today + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    var pending = S.subs.filter(function (q) { return q.status === 'pending'; }).sort(function (a, b) { return (a.game_date + (a.game_time || '')).localeCompare(b.game_date + (b.game_time || '')); });
    var head = '<h1 class="ph">' + t('tabValider') + (pending.length ? ' <span class="ta-hcnt">' + pending.length + '</span>' : '') + '</h1>';
    if (!pending.length) return head + '<p class="empty">' + t('noPending') + '</p>';
    var days = []; pending.forEach(function (q) { var g = days[days.length - 1]; if (!g || g.date !== q.game_date) days.push(g = { date: q.game_date, list: [] }); g.list.push(q); });
    return head + days.map(function (g) {
      var label = g.date === today ? t('dayToday') : g.date === tomorrow ? t('dayTomorrow') : g.date < today ? t('dayPast') : '';
      return '<h2 class="ta-h3 ta-vday">' + esc(window.LDBuilder.day(ctx, g.date)) + (label ? ' <span class="ta-vlabel' + (g.date <= tomorrow ? ' ta-vsoon' : '') + '">' + esc(label) + '</span>' : '') + '</h2>' +
        '<div class="bd-reqs">' + g.list.map(function (q) { return window.LDBuilder.requestCard(q, ctx, subActions(q), { league: true }); }).join('') + '</div>';
    }).join('');
  }
  /* ---------- One replacement (#/r/<id>): the link a captain shares with the admins ----------
   * The card with its actions, and where it belongs: the team, the game in the calendar, the league's queue. */
  function viewReq() {
    var back = '<p class="ta-back"><a class="lnk" href="#/valider">' + t('backValider') + '</a></p>', q = S.req;
    if (!q) return back + '<p class="empty">' + t(S.reqMissing ? 'reqNotFound' : 'loading') + '</p>';
    var ctx = builderCtx(), l = leagueOf(q.league);
    var links = '<p class="ta-subline">' + (q.team ? '<a class="lnk" href="' + hrefTeam(q.league, q.team.id) + '">' + esc(q.team.name) + '</a>' : '') +
      (l ? '<a class="lnk" href="' + hrefL(q.league, 'cal') + '/' + q.game_date + '">' + t('tabCal') + ' · ' + esc(window.LDBuilder.day(ctx, q.game_date)) + '</a><a class="lnk" href="' + hrefL(q.league, 'subs') + '">' + t('reqLeagueQueue', { l: l.short }) + '</a>' : '') + '</p>';
    return back + '<h1 class="ph">' + esc(t('reqTitle', { n: q.id })) + '</h1>' + links +
      '<div class="bd-reqs">' + window.LDBuilder.requestCard(q, ctx, subActions(q), { league: true }) + '</div>';
  }
  /* ---------- A league: its overview (what needs doing in this league now) ----------
   * Four key numbers (to validate, next night, teams and captains, rules), the replacements to validate, the teams. */
  function viewOverview() {
    var s = curSeason(), l = leagueOf(S.league);
    if (!s || !l) return '';
    var ctx = builderCtx(), d = S.dash || {}, rule = S.rules.filter(function (r) { return r.league === l.slug; })[0] || {};
    var tile = function (cls, label, value, sub, href) { return '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="ta-kpi ' + cls + '"><span class="ta-kl">' + esc(label) + '</span><span class="ta-kv">' + value + '</span>' + (sub ? '<span class="ta-ks">' + sub + '</span>' : '') + '</' + (href ? 'a' : 'div') + '>'; };
    var pending = S.subs.filter(function (q) { return q.league === l.slug && q.status === 'pending'; }).sort(function (a, b) { return (a.game_date + (a.game_time || '')).localeCompare(b.game_date + (b.game_time || '')); });
    var night = (d.nights || []).filter(function (n) { return n.league === l.slug; })[0];
    var teams = S.teams.filter(function (x) { return x.league === l.slug; });
    var capsOf = function (tm) { return S.captains.filter(function (c) { return c.access.some(function (a) { return a.season_id === S.seasonId && a.team_ref === tm.id; }); }); };
    var noCap = teams.filter(function (tm) { return !capsOf(tm).length; }).length;
    var ages = [rule.min_age_m, rule.min_age_f, rule.min_age_g].some(function (v) { return v != null; }) ? t('ovAges', { m: rule.min_age_m == null ? '—' : rule.min_age_m, f: rule.min_age_f == null ? '—' : rule.min_age_f, g: rule.min_age_g == null ? '—' : rule.min_age_g }) : '';
    var kpis = '<div class="ta-kpis">' + (on('subs') ? tile('ta-k-val' + (pending.length ? ' ta-k-hot' : ''), t('kToValidate'), String(pending.length), '', hrefL(l.slug, 'subs')) : '') +
      (on('cal') ? tile('ta-k-night', t('kNextNight'), night ? esc(window.LDBuilder.day(ctx, night.date)) : '—', esc(night ? t('nightGames', { n: night.games }) : t('noNight')), hrefL(l.slug, 'cal')) : '') +
      tile('ta-k-cap', t('tabTeams'), String(teams.length), !on('captains') ? '' : esc(noCap ? t('lgNoCap', { n: noCap }) : t('ovAllCaps')), hrefL(l.slug, 'teams')) +
      tile('ta-k-miss', t('salaryCap'), esc(rule.salary_cap != null ? money(rule.salary_cap) : '—'), esc(ages || (rule.salary_cap == null ? t('ovNoRules') : '')), hrefL(l.slug, 'setup')) + '</div>';
    var val = !on('subs') ? '' : '<section class="ta-panel"><h2 class="ta-ph">' + t('pToValidate') + '</h2>' +
      (pending.length ? '<div class="bd-reqs">' + pending.map(function (q) { return window.LDBuilder.requestCard(q, ctx, subActions(q)); }).join('') + '</div>' : '<p class="note">' + t('noPending') + '</p>') +
      '<p><a class="lnk" href="' + hrefL(l.slug, 'subs') + '">' + t('seeAllSubs') + '</a></p></section>';
    var rows = teams.map(function (tm) {
      var cs = capsOf(tm);
      return '<tr><td class="ta-c-name">' + teamHead(tm) + (!on('captains') ? '' : '<span class="ta-ov-cap">' + (cs.length ? cs.map(function (c) { return '<a class="lnk" href="' + hrefCap(c.id) + '">' + esc(c.name) + '</a>'; }).join(', ') : esc(t('noCaptainTeam'))) + '</span>') + '</td></tr>';
    }).join('');
    var teamsP = '<section class="ta-panel"><h2 class="ta-ph">' + t('tabTeams') + '</h2>' + (rows ? '<div class="tbl-wrap"><table class="tbl ta-tbl ta-ovteams"><tbody>' + rows + '</tbody></table></div>' : '<p class="note">' + t('noTeamsLeague') + '</p>') +
      '<p><a class="lnk" href="' + hrefL(l.slug, 'teams') + '">' + t('ovSeeTeams') + '</a></p></section>';
    return '<h1 class="ph">' + esc(l.name) + '</h1>' + (leagueOff(l.slug) ? '<p class="note ta-offnote">' + t('leagueOffNote') + '</p>' : '') + (isDraft(l) ? '<p class="ta-btns"><a class="ta-btn" href="' + hrefL(l.slug, 'draft') + '">' + t('draftGo') + '</a></p>' : '') + kpis +
      (val ? '<div class="ta-grid2"><div class="ta-col">' + val + '</div><div class="ta-col">' + teamsP + '</div></div>' : teamsP);
  }
  /* ---------- The draft (admin/draft.js) and the import of a player list (admin/import.js), each a module mounted in the page ---------- */
  var draftCtx = function () {
    var l = leagueOf(S.league);
    return { lang: lang, api: api, err: errMsg, season: curSeason(), seasons: S.seasons, league: l, captainUrl: S.urls.captain || '', importHref: hrefL(l.slug, 'import'), teamsHref: hrefL(l.slug, 'teams'), rulesHref: hrefL(l.slug, 'setup'),
      draftHref: isDraft(l) ? hrefL(l.slug, 'draft') : '', backHref: hrefL(l.slug, isDraft(l) ? 'draft' : 'teams'), openModal: openModal, onSeason: function (id) { S.seasonId = id; S.msg = null; refresh(); } };
  };
  function viewDraft() { return curSeason() && leagueOf(S.league) ? '<div id="ta-draft"></div>' : '<h1 class="ph">' + t('tabDraft') + '</h1><p class="note">' + t('noSeason') + '</p><p><button type="button" class="ta-btn ta-btn-sm" data-act="season-new">+ ' + t('newSeason') + '</button></p>'; }
  function viewImport() { return curSeason() && leagueOf(S.league) ? '<div id="ta-import"></div>' : viewDraft(); }
  /* ---------- Calendar: the game nights of the league, each game with both teams' actual lineups ---------- */
  function viewCal() {
    var head = '<h1 class="ph">' + t('tabCal') + '</h1><p class="lede">' + t('calLede') + '</p>' + scopeBar('league', editToggle()) +
      '<p class="ta-btns ta-ed"><button type="button" class="ta-btn ta-btn-sm" data-game-new>' + t('gameNew') + '</button><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-games-import>' + t('importGames') + '</button></p>';
    var c = S.cal;
    if (!curSeason() || !leagueOf(S.league) || !c) return head;
    if (!c.dates.length) return head + '<p class="note">' + t('calEmpty') + '</p>';
    var ctx = builderCtx();
    var chips = '<div class="ld-dates" role="group" aria-label="' + esc(t('tabCal')) + '">' + c.dates.map(function (d) {
      return '<button type="button" data-cal-date="' + d + '" aria-pressed="' + (d === c.date) + '"' + (d < c.today ? ' class="ld-past"' : '') + '>' + esc(window.LDBuilder.day(ctx, d)) + '</button>'; }).join('') + '</div>';
    var gameActs = function (g) { return '<span class="ta-acts ta-ed ld-gacts"><button type="button" class="lnk ta-linkbtn" data-game-edit="' + g.id + '">' + t('edit') + '</button><button type="button" class="ta-del" data-game-del="' + g.id + '">' + t('del') + '</button></span>'; };
    var act = function (lu, g) { return lu.team.id ? '<button type="button" class="lnk ta-linkbtn ta-ar" data-sub-game="' + lu.team.id + ':' + g.id + '">' + t('subForTeam') + '…</button>' : ''; };
    return head + chips + (c.date ? '<h2 class="ta-h3">' + esc(window.LDBuilder.day(ctx, c.date)) + '</h2>' : '') +
      (c.games.length ? '<div class="ld-nights">' + c.games.map(function (item) { return window.LDBuilder.gameHtml(item, ctx, act, gameActs); }).join('') + '</div>' : '<p class="note">' + t('calNone') + '</p>');
  }
  function viewSubs() {
    if (S.sub) return viewSubBuild();
    var s = curSeason(), l = leagueOf(S.league);
    var head = '<h1 class="ph">' + t('tabSubs') + '</h1><p class="lede">' + t('subsLede') + '</p>' + scopeBar('league');
    if (!s || !l) return head;
    var mine = S.subs.filter(function (q) { return q.league === l.slug; });
    var list = mine.filter(function (q) { return !S.sf || q.status === S.sf; });
    var n = function (st) { return mine.filter(function (q) { return q.status === st; }).length; };
    var seg = '<div class="seg" role="group">' + ['pending', 'approved', 'refused', ''].map(function (k) {
      return '<button type="button" data-sf="' + k + '" aria-pressed="' + (S.sf === k) + '">' + esc(t('sf_' + (k || 'all'))) + (k ? ' (' + n(k) + ')' : '') + '</button>';
    }).join('') + '</div>';
    return head + '<p class="ta-btns ta-ar"><button type="button" class="ta-btn ta-btn-sm" data-act="sub-new">' + t('newSub') + '</button></p>' +
      '<section class="sec"><div class="controls">' + seg + '</div>' +
      (list.length ? '<div class="bd-reqs">' + list.map(function (q) { return window.LDBuilder.requestCard(q, builderCtx(), subActions(q)); }).join('') + '</div>' : '<p class="empty">' + t('noSubs') + '</p>') + '</section>';
  }
  function viewAudit() {
    var rows = S.audit.map(function (a) { return '<tr><td>' + esc(fmt(a.at)) + '</td><td>' + esc(a.actor_name || (a.actor_kind === 'system' ? t('system') : a.actor_kind + ':' + a.actor_id)) + '</td><td><code>' + esc(a.action) + '</code></td><td>' + esc(a.target || '') + '</td><td class="ta-detail">' + esc(a.detail || '') + '</td></tr>'; }).join('');
    return '<h1 class="ph">' + t('audit') + '</h1><p class="lede">' + t('auditNote') + '</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + t('when') + '</th><th>' + t('who') + '</th><th>' + t('what') + '</th><th>' + t('target') + '</th><th>' + t('detail') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  /* ---------- modals: every add and edit form ----------
   * S.modal = { kind, id?, team? }. One modal at a time; Escape, the backdrop or the close button closes it. */
  var peopleList = function () { return S.data ? S.data.people.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }); }) : []; };
  var capPeople = function () { return '<datalist id="ta-people">' + peopleList().map(function (p) { return '<option value="' + esc(p.name + ' · ' + p.id) + '">'; }).join('') + '</datalist>'; };
  var btns = '<div class="ta-modal-f"><button type="button" class="lnk ta-linkbtn" data-act="close-modal">' + 'CANCEL' + '</button><button class="ta-btn" type="submit">' + 'SAVE' + '</button></div>';
  var footer = function (saveLabel) { return btns.replace('CANCEL', t('cancel')).replace('SAVE', saveLabel || t('save')); };
  function modalBody(m) {
    var cap = m.id && S.captains.filter(function (c) { return c.id === m.id; })[0];
    var l = leagueOf(S.league);
    if (m.kind === 'cap-new') return { title: t('newCaptain'), body: '<form id="f-cap" class="ta-form ta-col">' +
      '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="80"></label><label>' + t('email') + '<input class="ctl" type="email" name="email" required></label>' +
      '<label>' + t('player') + '<input class="ctl" name="person" list="ta-people" autocomplete="off"></label><p class="note">' + t('playerHint') + '</p>' + capPeople() + footer(t('create')) + '</form>' };
    if (m.kind === 'cap-edit' && cap) return { title: t('editCaptainTitle'), body: '<form class="ta-form ta-col" data-edit="' + cap.id + '">' +
      '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="80" value="' + esc(cap.name) + '"></label>' +
      '<label>' + t('email') + '<input class="ctl" type="email" name="email" required value="' + esc(cap.email) + '"></label>' +
      '<label>' + t('player') + '<input class="ctl" name="person" list="ta-people" autocomplete="off" value="' + esc(cap.person_id ? personName(cap.person_id) + ' · ' + cap.person_id : '') + '"></label>' +
      '<p class="note">' + t('editEmailNote') + '</p>' + capPeople() + footer() + '</form>' };
    if (m.kind === 'access') {
      var teams = S.teams, mt = m.team && teams.filter(function (x) { return x.id === m.team; })[0];
      /* From a team: pick an existing captain, or create a new one (created, then given the access, in one step). */
      var capField = m.id ? '<input type="hidden" name="captain" value="' + m.id + '"><p><b>' + esc((cap || {}).name || '') + '</b></p>'
        : '<label>' + t('captainField') + '<select class="ctl" name="captain"><option value="">' + t('chooseCaptain') + '</option>' + S.captains.filter(function (c) { return !c.disabled_at; }).map(function (c) {
          return '<option value="' + c.id + '">' + esc(c.name) + ' · ' + esc(c.email) + '</option>'; }).join('') + '</select></label>' +
          '<fieldset class="ta-or"><legend>' + t('orNewCaptain') + '</legend>' +
          '<label>' + t('name') + '<input class="ctl" name="name" maxlength="80"></label><label>' + t('email') + '<input class="ctl" type="email" name="email"></label>' +
          '<label>' + t('player') + '<input class="ctl" name="person" list="ta-people" autocomplete="off"></label>' + capPeople() + '</fieldset>';
      var teamField = mt ? '<input type="hidden" name="team" value="' + mt.id + '"><p>' + teamHead(mt) + '</p>'
        : '<label>' + t('team') + '<select class="ctl" name="team" required><option value="">' + t('chooseTeam') + '</option>' + S.data.leagues.filter(function (x) { return !leagueOff(x.slug); }).map(function (x) {
          var ts = teams.filter(function (y) { return y.league === x.slug; });
          return ts.length ? '<optgroup label="' + esc(x.name) + '">' + ts.map(function (y) { return '<option value="' + y.id + '"' + (x.slug === S.league && S.level === 'league' ? '' : '') + '>' + esc(y.name) + ' (' + esc(y.abb) + ')</option>'; }).join('') + '</optgroup>' : '';
        }).join('') + '</select></label>';
      var tl = mt && leagueOf(mt.league);
      return { title: tl ? t('accessTitle', { l: tl.name }) : t('giveAccess'), body: '<form id="f-access" class="ta-form ta-col">' + teamField + capField + footer(t('grant')) + '</form>' };
    }
    if (m.kind === 'list-add') {
      var inList = {}; S.players.forEach(function (p) { inList[p.id] = 1; });
      return { title: t('addToList'), body: '<form id="f-addlist" class="ta-form ta-col"><label>' + t('personField') + '<input class="ctl" name="person" list="ta-allpeople" autocomplete="off" required></label>' + salaryFields() +
        '<datalist id="ta-allpeople">' + S.allPeople.filter(function (p) { return !inList[p.id]; }).map(function (p) { return '<option value="' + esc(p.name + ' · #' + p.id) + '">'; }).join('') + '</datalist>' + footer(t('add')) + '</form>' };
    }
    if (m.kind === 'person-new') return { title: t('newPersonTitle'), body: '<form id="f-newperson" class="ta-form ta-col">' + personFields() + salaryFields() + footer(t('create')) + '</form>' };
    var p = m.id && S.players.filter(function (x) { return x.id === m.id; })[0];
    if (m.kind === 'person-edit' && p) return { title: t('editPersonTitle', { n: p.name }), body: '<form class="ta-form ta-col" data-edit-person="' + p.id + '">' +
      '<input type="hidden" name="site_id" value="' + esc(p.site_id || '') + '">' + personFields(p) + salaryFields(p) + footer() + '</form>' };
    var tm = m.id && S.teams.filter(function (x) { return x.id === m.id; })[0];
    var teamFields = function (x) { x = x || {}; return '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="80" value="' + esc(x.name || '') + '"></label>' +
      '<label>' + t('abb') + '<input class="ctl ta-sm" name="abb" required maxlength="6" value="' + esc(x.abb || '') + '"></label>' +
      '<label>' + t('nbhpaTeam') + '<input class="ctl ta-sm" name="nbhpa" inputmode="numeric" value="' + esc(x.nbhpa_team_id || '') + '"></label>'; };
    if (m.kind === 'team-edit' && tm) return { title: t('editTeamTitle'), body: '<form class="ta-form ta-col" data-edit-team="' + tm.id + '">' + teamFields(tm) + footer() + '</form>' };
    var nl = leagueOf(m.league) || l;
    if (m.kind === 'team-new' && nl) return { title: t('newTeamTitle', { l: nl.name }), body: '<form class="ta-form ta-col" data-newteam="' + esc(nl.slug) + '">' + teamFields() + footer(t('create')) + '</form>' };
    if (m.kind === 'game-new' || m.kind === 'game-edit') {
      var lg2 = leagueOf(S.league), gm = m.kind === 'game-edit' && S.cal && S.cal.games.map(function (x) { return x.game; }).filter(function (x) { return x.id === m.id; })[0];
      var it = gm && S.cal.games.filter(function (x) { return x.game.id === m.id; })[0];
      var tms = S.teams.filter(function (x) { return x.league === S.league; });
      var sel = function (name, cur) { return '<select class="ctl" name="' + name + '" required><option value="">' + t('chooseTeam') + '</option>' + tms.map(function (x) { return '<option value="' + x.id + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.name + ' (' + x.abb + ')') + '</option>'; }).join('') + '</select>'; };
      var cur = gm ? { date: gm.date, time: gm.time, venue: gm.venue, court: gm.court, away: it.teams[0].team.id, home: it.teams[1].team.id } : { date: (S.cal && S.cal.date) || '', time: '', venue: '', court: '' };
      return { title: (gm ? t('gameEdit') : t('gameNew')) + (lg2 ? ' · ' + lg2.short : ''), body: '<form class="ta-form ta-col" data-game-f="' + (gm ? gm.id : '') + '">' +
        '<span class="ta-pair"><label>' + t('date') + '<input class="ctl" type="date" name="date" required value="' + esc(cur.date) + '"></label><label>' + t('time') + '<input class="ctl" type="time" name="time" value="' + esc(cur.time || '') + '"></label></span>' +
        '<label>' + t('away') + sel('away', cur.away) + '</label><label>' + t('home') + sel('home', cur.home) + '</label>' +
        '<span class="ta-pair"><label>' + t('venue') + '<input class="ctl" name="venue" maxlength="80" value="' + esc(cur.venue || '') + '"></label><label>' + t('court') + '<input class="ctl" name="court" maxlength="10" value="' + esc(cur.court || '') + '"></label></span>' +
        (gm ? '<label class="ta-switch"><input type="checkbox" name="cancelled"> ' + t('gameCancelled') + '</label>' : '') +
        '<p class="note">' + t(gm ? 'gameEditNote' : 'gameNewNote') + '</p>' + footer(gm ? t('save') : t('create')) + '</form>' };
    }
    var prow = (m.kind === 'pay-add' || m.kind === 'pay-open') && S.pay && S.pay.rows.filter(function (x) { return x.ins && x.ins.id === m.id; })[0];
    if (prow && m.kind === 'pay-add') {
      var bi = prow.ins;
      return { title: t('payAddTitle', { n: prow.name }), body: '<form class="ta-form ta-col" data-pay-f="' + bi.id + '"><p class="note">' + esc(t('payOwes', { a: cad(bi.amount), p: cad(bi.paid), b: cad(bi.balance) })) + '</p>' +
        '<label>' + t('payAmountIn') + '<input class="ctl ta-sm" name="amount" inputmode="decimal" required autocomplete="off" value="' + (bi.balance > 0 ? esc(String(bi.balance / 100)) : '') + '"></label>' +
        '<label>' + t('payMethod') + '<input class="ctl" name="method" list="ta-paym" maxlength="40" autocomplete="off"></label><datalist id="ta-paym">' + PAY_METHODS[lang].map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<label>' + t('payNote') + '<input class="ctl" name="note" maxlength="300"></label><p class="note">' + t('payDateNote') + '</p>' + footer(t('payAddBtn')) + '</form>' };
    }
    if (prow && m.kind === 'pay-open') {
      var oi = prow.ins, pr2 = S.pay.price || {};
      var hist = oi.payments.length ? '<ul class="ta-paylist">' + oi.payments.map(function (y) {
        return '<li><b>' + esc(cad(y.amount)) + '</b><span>' + esc(payDay(y.created_at)) + '</span>' + (y.method ? '<span class="ta-chip">' + esc(y.method) + '</span>' : '') + (y.note ? '<span class="note">' + esc(y.note) + '</span>' : '') +
          (y.by_name ? '<span class="note">' + esc(y.by_name) + '</span>' : '') + '<button type="button" class="ta-del" data-pay-del="' + y.id + '" data-amount="' + esc(cad(y.amount)) + '">' + t('del') + '</button></li>'; }).join('') + '</ul>' : '<p class="note">' + t('payNone') + '</p>';
      var planBtn = pr2.plan_on && oi.seasons === 1 ? '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-ins-plan="' + oi.id + '">' + esc(t('payToPlan', { n: pr2.plan_seasons, p: cad(pr2.plan_price) })) + '</button>'
        : oi.seasons > 1 ? '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-ins-single="' + oi.id + '">' + esc(t('payToSingle', { p: cad(pr2.season_price) })) + '</button>' : '';
      return { title: prow.name, body: '<p class="ta-paysum">' + payChip(oi) + planTag(oi) + ' <span class="note">' + esc(t('payOwes', { a: cad(oi.amount), p: cad(oi.paid), b: cad(oi.balance) }) + (oi.seasons > 1 && oi.first_season ? ' · ' + t('payFrom', { s: oi.first_season }) : '')) + '</span></p>' +
        '<p class="ta-btns"><button type="button" class="ta-btn ta-btn-sm" data-pay-add="' + oi.id + '">' + t('payAdd') + '</button></p>' +
        '<h3 class="ta-h3">' + t('payHist') + '</h3>' + hist + '<h3 class="ta-h3">' + t('payIns') + '</h3>' + (planBtn ? '<p class="ta-btns">' + planBtn + '</p>' : '') +
        '<form class="ta-form ta-col" data-ins-f="' + oi.id + '"><span class="ta-pair"><label>' + t('payAmount') + ' ($)<input class="ctl ta-sm" name="amount" inputmode="decimal" value="' + (oi.amount == null ? '' : esc(String(oi.amount / 100))) + '"></label>' +
        '<label>' + t('paySeasons') + '<input class="ctl ta-sm" name="seasons" inputmode="numeric" value="' + oi.seasons + '"></label></span>' +
        '<label>' + t('payNote') + '<input class="ctl" name="note" maxlength="300" value="' + esc(oi.note || '') + '"></label><p class="note">' + t('payInsNote') + '</p>' + footer() + '</form>' };
    }
    if (m.kind === 'admin-new') return { title: t('newAdmin'), body: '<form id="f-admin" class="ta-form ta-col"><label>' + t('name') + '<input class="ctl" name="name" required maxlength="80"></label>' +
      '<label>' + t('email') + '<input class="ctl" type="email" name="email" required></label><p class="note">' + t('newAdminNote') + '</p>' + footer(t('create')) + '</form>' };
    var adm = m.kind === 'admin-edit' && S.admins.filter(function (x) { return x.id === m.id; })[0];
    if (adm) return { title: t('editAdmin'), body: '<form class="ta-form ta-col" data-adm-f="' + adm.id + '"><label>' + t('name') + '<input class="ctl" name="name" required maxlength="80" value="' + esc(adm.name) + '"></label>' +
      '<p class="note">' + esc(adm.email) + ' · ' + t('adminEmailNote') + '</p>' + footer() + '</form>' };
    if (m.kind === 'season-new') {
      /* a name and an order number, nothing else (owner, 2026-12-25): the season starts empty, each league takes what it wants after */
      var d = S.data || {}, first = !S.seasons.length;   // the very first season: the one of the stats data is proposed
      return { title: t('newSeason'), body: '<form id="f-season" class="ta-form ta-col">' +
        '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="60" value="' + esc(first ? d.seasonName || '' : '') + '"></label>' + seqField(nextSeq()) +
        (first ? '<label>' + t('nbhpaId') + '<input class="ctl" name="nbhpa" inputmode="numeric" value="' + esc(d.seasonId || '') + '"></label>' : '<p class="note">' + t('seNewNote') + '</p>') + footer(t('create')) + '</form>' };
    }
    var se = m.kind === 'season-edit' && S.seasons.filter(function (x) { return x.id === m.id; })[0];
    if (se) return { title: t('editSeason'), body: '<form class="ta-form ta-col" data-edit-season-f="' + se.id + '">' +
      '<label>' + t('name') + '<input class="ctl" name="name" required maxlength="60" value="' + esc(se.name) + '"></label>' + seqField(se.seq) +
      '<label>' + t('nbhpaId') + '<input class="ctl" name="nbhpa" inputmode="numeric" value="' + esc(se.nbhpa_season_id || '') + '"></label>' +
      '<label>' + t('poId') + '<input class="ctl" name="nbhpa_po" inputmode="numeric" value="' + esc(se.nbhpa_playoff_season_id || '') + '"></label><p class="note">' + t('poIdHint') + '</p>' +
      '<label>' + t('status') + statusSelect(se.status) + '</label><p class="note">' + t('liveHint') + '</p>' + footer() + '</form>' };
    return null;
  }
  /* ---------- the order of the seasons: the year and a free number in the year (2027-01); empty = a practice season ---------- */
  function seqText(seq) { return seq ? Math.floor(seq / 100) + '-' + ('0' + seq % 100).slice(-2) : '—'; }
  /** The number proposed after the last one of the order (three seasons a year now; the admin can type another one). */
  function nextSeq() {
    var last = Math.max.apply(null, S.seasons.map(function (x) { return x.seq || 0; }).concat(0));
    return !last ? new Date().getFullYear() * 100 + 1 : last % 100 >= 3 ? (Math.floor(last / 100) + 1) * 100 + 1 : last + 1;
  }
  function seqField(seq) { return '<label>' + t('seOrderF') + '<input class="ctl" name="seq" maxlength="9" autocomplete="off" placeholder="2027-01" value="' + (seq ? seqText(seq) : '') + '"></label><p class="note">' + t('seOrderHint') + '</p>'; }
  /** '' = no order; "2027-1" = 202701; anything else goes as typed (the server refuses it with its message). */
  function seqValue(x) { var m = /^(20\d\d)\s*[-–/. ]\s*(\d{1,2})$/.exec(x); return !x ? null : m ? Number(m[1]) * 100 + Number(m[2]) : 'x'; }
  /** The season before the chosen one in the order (a season with no order: the latest one). */
  function lastSeason() { var s = curSeason(); return s && S.seasons.filter(function (x) { return x.seq && x.id !== s.id && x.seq < (s.seq || 999999); })[0] || null; }
  /* ---------- "Dernière saison": last season beside this one, to take teams and players from it (src/carry.js) ----------
   * A panel next to the teams (a full page on a phone), league by league. Its button shows on the Teams pages while the season
   * is "à venir"; after that it is only in the league's settings (owner, 2026-12-25). Names are plain text: an editing flow. */
  function lastBtn() {
    var s = curSeason(), p = lastSeason();
    return s && p && s.status === 'upcoming' ? '<button type="button" class="ta-btn ta-btn-sm ta-ghost" data-last-open aria-expanded="' + S.lastOpen + '">' + esc(t('laBtn', { n: p.name })) + '</button>' : '';
  }
  function withLast(l, html) { var p = S.lastOpen && S.last ? lastPanel(l) : ''; return p ? '<div class="ta-withlast"><div class="ta-lastmain">' + html + '</div>' + p + '</div>' : html; }
  /* A league with no team yet: last season's teams and captains, or from zero, or not played */
  function startCard(l) {
    if (leagueOff(l.slug)) return '<section class="ta-panel ta-start"><p>' + t('laNotPlayed') + '</p><p class="ta-btns"><button type="button" class="ta-btn ta-btn-sm ta-ghost" data-lg-on="1">' + t('laPlayed') + '</button></p></section>';
    var c = S.last; if (!c || !c.teams.length) return '';
    var caps = c.people.filter(function (p) { return p.captain; }).length;
    return '<section class="ta-panel ta-start"><h2 class="ta-ph">' + t('laStartH') + '</h2><p>' + esc(t('laStart', { n: c.from.name, t: c.teams.length, c: caps })) + '</p>' + (caps ? '' : '<p class="note">' + esc(t('laNoCaps', { n: c.from.name })) + '</p>') +
      '<p class="ta-btns"><button type="button" class="ta-btn" data-last-do="teams">' + t('laTake') + '</button><button type="button" class="ta-btn ta-ghost" data-team-new="' + esc(l.slug) + '">' + t('laZero') + '</button><button type="button" class="ta-btn ta-ghost" data-lg-on="0">' + t('laNot') + '</button></p></section>';
  }
  function lastPanel(l) {
    var c = S.last, draft = isDraft(l), own = S.teamId ? c.teams.filter(function (x) { return x.to === S.teamId; })[0] : null;
    var pick = own && S.lastTeam === '' ? String(own.id) : S.lastTeam, n = c.from.name, mine = {};
    S.teams.forEach(function (x) { mine[x.id] = x; });
    if (pick !== 'all' && !c.teams.some(function (x) { return String(x.id) === pick; })) pick = S.teamId && !own ? 'none' : 'all';
    var btn = function (what, id, label, title, ghost) { return '<button type="button" class="ta-btn ta-btn-sm' + (ghost ? ' ta-ghost' : '') + '" data-last-do="' + what + '" data-id="' + id + '"' + (title ? ' aria-label="' + esc(title) + '"' : '') + '>' + esc(label) + '</button>'; };
    var row = function (p, hasTeam) {
      var at = p.here_team && mine[p.here_team], acts;
      if (p.here_team) acts = '<span class="ta-okmark" title="' + esc(t('laHere')) + '">✓' + (at && at.id !== (c.teams.filter(function (x) { return x.id === p.team_id; })[0] || {}).to ? ' ' + esc(at.abb) : '') + '</span>';
      else if (!draft) acts = hasTeam ? btn(p.captain ? 'captain' : 'player', p.id, t(p.captain ? 'laCap' : 'laAdd'), t(p.captain ? 'laCap' : 'laAdd') + ' : ' + p.name, true) : '';
      else acts = (p.here ? '<span class="note">' + t('laInPool') + '</span>' : '') + (hasTeam ? btn(p.captain ? 'captain' : 'protect', p.id, t(p.captain ? 'laCap' : 'laProtect'), t(p.captain ? 'laCap' : 'laProtect') + ' : ' + p.name, true) : '') + (p.here ? '' : btn('pool', p.id, t('laPool'), t('laPool') + ' : ' + p.name, true));
      return '<li class="ta-lrow' + (p.here_team ? ' ta-lhere' : '') + '"><span class="ta-lname">' + esc(p.name) + (p.captain ? ' <b class="ta-captag" title="' + esc(t('capMark')) + '">' + t('capTag') + '</b>' : '') + '</span><span class="ta-linfo">' + esc((p.sex === 'f' ? t('sexF') : p.sex === 'm' ? t('sexM') : '—') + (p.pos === 'g' ? ' · ' + t('posGs') : '')) + '</span><span class="ta-lsal">' + esc(money(p.salary)) + '</span><span class="ta-lacts">' + acts + '</span></li>';
    };
    var order = function (list) { return window.LDBuilder.rosterOrder(list, function (p) { return p.salary; }).sort(function (a, b) { return (b.captain ? 1 : 0) - (a.captain ? 1 : 0); }); };
    var teams = c.teams.filter(function (x) { return pick === 'all' || String(x.id) === pick; }), free = pick === 'all' ? c.people.filter(function (p) { return !p.team_id; }) : [];
    var html = teams.map(function (x) {
      var list = c.people.filter(function (p) { return p.team_id === x.id; }), left = list.filter(function (p) { return !p.here_team; }).length, to = x.to && mine[x.to];
      return '<section class="ta-lteam"><div class="ta-lteam-h">' + window.LDLook.crest({ abb: x.abb, logo: x.logo }, l.slug, 'sm') + '<b>' + esc(x.name) + '</b>' + (to && to.name !== x.name ? '<span class="note">' + esc(t('laNow', { n: to.name })) + '</span>' : '') +
        '<span class="ta-lacts">' + (!x.to && (draft || !left) ? btn('team', x.id, t('laAddTeam'), t('laAddTeam') + ' : ' + x.name) : '') + (!draft && left ? btn('whole', x.id, t('laWhole', { n: left }), t('laWhole', { n: left }) + ' : ' + x.name) : '') + '</span></div>' +
        (list.length ? '<ul class="ta-lrows">' + order(list).map(function (p) { return row(p, true); }).join('') + '</ul>' : '<p class="note">' + t('emptyRoster') + '</p>') + '</section>';
    }).join('') + (free.length ? '<section class="ta-lteam"><div class="ta-lteam-h"><b>' + t('laFree') + '</b></div><ul class="ta-lrows">' + order(free).map(function (p) { return row(p, false); }).join('') + '</ul></section>' : '');
    var gone = c.teams.filter(function (x) { return !x.to; }).length, rest = c.people.filter(function (p) { return draft ? !p.here : p.team_id && !p.here_team; }).length;
    var all = pick !== 'all' ? '' : (gone ? btn('teams', '', t('laTeamsAll', { n: gone })) : '') + (rest ? btn(draft ? 'rest' : 'everybody', '', t(draft ? 'laRest' : 'laEverybody', { n: rest }), '', true) : '');
    return '<aside class="ta-last" aria-label="' + esc(t('laH')) + '"><div class="ta-last-h"><h2>' + t('laH') + ' <small>' + esc(n) + '</small></h2><button type="button" class="ta-x" data-last-close aria-label="' + esc(t('laClose')) + '">×</button></div>' +
      (S.msg ? '<p class="ta-msg ta-' + S.msg.kind + '" role="status">' + esc(S.msg.text) + '</p>' : '') +
      (!c.teams.length ? '<p class="note">' + esc(t('laNoTeams', { n: n })) + '</p>' : '<p class="note">' + esc(t(draft ? 'laIntroD' : 'laIntroT', { n: n })) + '</p><label class="ta-lpick">' + t('laTeam') + '<select class="ctl" id="ta-last-team">' + (pick === 'none' ? '<option value="none" selected>—</option>' : '') + '<option value="all"' + (pick === 'all' ? ' selected' : '') + '>' + t('laAll') + '</option>' + c.teams.map(function (x) { return '<option value="' + x.id + '"' + (String(x.id) === pick ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
        (all ? '<p class="ta-btns">' + all + '</p>' : '') + (pick === 'none' ? '<p class="note">' + esc(t('laNew', { n: n })) + '</p>' : html)) + '</aside>';
  }
  /** One action of the panel. A player always finds their team: it is added when the league does not have it yet. */
  function lastDo(what, id) {
    var p = S.last.people.filter(function (x) { return x.id === id; })[0], tm = p && p.team_id ? [p.team_id] : undefined, b = {
      teams: { teams: true, captains: true }, everybody: { teams: true, captains: true, players: true }, rest: { players: true },
      team: { teams: true, captains: true, team_ids: [id] }, whole: { teams: true, captains: true, players: true, team_ids: [id] },
      captain: { teams: true, captains: true, team_ids: tm, person_ids: [id] }, player: { teams: true, players: true, team_ids: tm, person_ids: [id] }, protect: { teams: true, players: true, as: 'protected', team_ids: tm, person_ids: [id] }, pool: { players: true, person_ids: [id] } }[what];
    b.from = S.last.from.id; b.leagues = [S.league];
    return api('/seasons/' + S.seasonId + '/carry', 'POST', b).then(function (r) {
      var x = !r.ok ? '' : [['teams', r.data.teams], ['caps', r.data.captains], ['players', r.data.players]].filter(function (k) { return k[1]; }).map(function (k) { return k[1] + ' ' + STR[lang]['la_' + k[0]][k[1] > 1 ? 1 : 0]; }).join(', ');
      return done(r, x ? t('laDone', { x: x }) : t('laNothing'));
    });
  }
  /** Last season's data: when its panel is open, or when the league has no team yet (startCard). */
  function loadLast() {
    var s = curSeason(), l = S.tab === 'teams' && leagueOf(S.league), key = S.seasonId + ':' + S.league;
    if (S.lastKey !== key) { S.lastTeam = ''; S.last = null; S.lastKey = key; }
    if (S.tab !== 'teams') S.lastOpen = false;
    if (!s || !l || s.status === 'archived' || !lastSeason() || !(S.lastOpen || !S.teams.some(function (x) { return x.league === l.slug; }))) { S.last = null; return null; }
    return api('/seasons/' + S.seasonId + '/carry?league=' + encodeURIComponent(l.slug)).then(function (r) { S.last = r.ok && r.data.from ? r.data : null; });
  }
  var statusSelect = function (cur) { return '<select class="ctl" name="status">' + ['active', 'upcoming', 'archived'].map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + t('st_' + k) + '</option>'; }).join('') + '</select>'; };
  function modalHtml(msg) {
    var b = S.modal && modalBody(S.modal);
    if (!b) { S.modal = null; return ''; }
    return '<div class="ta-modal-back" data-act="close-modal"></div><div class="ta-modal" role="dialog" aria-modal="true" aria-labelledby="ta-mt">' +
      '<div class="ta-modal-h"><h2 id="ta-mt">' + esc(b.title) + '</h2><button type="button" class="ta-x" data-act="close-modal" aria-label="' + esc(t('close')) + '">×</button></div>' + msg + b.body + '</div>';
  }
  function openModal(m) {
    S.modal = m; S.msg = null; render();
    var f = $('#modal .ta-modal input:not([type=hidden]), #modal .ta-modal select'); if (f) f.focus();
  }

  /* The bottom tab bar (below 900 px, like the public site): five tabs and "Plus" (Configuration, the action log). */
  var TAB_ICONS = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    teams: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    subs: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    players: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>',
    setup: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    audit: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    more: '<circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/>'
  };
  var tabIcon = function (k) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TAB_ICONS[k] + '</svg>'; };
  TAB_ICONS.overview = '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>';
  TAB_ICONS.config = TAB_ICONS.setup;
  TAB_ICONS.draft = '<path d="M4 20V13h5v7M9.5 20V6h5v14M15 20v-9h5v9M3 20h18"/>';
  TAB_ICONS.pay = '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>';
  TAB_ICONS.valider = '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>';
  TAB_ICONS.lgsetup = '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>';
  /* The tabs of the current level: in the top bar on a computer, in the bottom bar on a phone. */
  var navTab = function () { return { captain: 'config', caps: 'config', refresh: 'config', person: 'players', req: 'valider', 'import': isDraft(leagueOf(S.league)) ? 'draft' : 'teams' }[S.tab] || S.tab; };
  var pendAll = function () { return Object.keys(S.pending).reduce(function (a, k) { return a + S.pending[k]; }, 0); };
  function levelTabs() {
    var mk = function (k, label, href, icon, cnt) { return { k: k, label: t(label), href: href, icon: icon || k, cnt: cnt || 0 }; };
    if (S.level === 'league') return [mk('overview', 'tabOverview', hrefL(S.league)), isDraft(leagueOf(S.league)) && mk('draft', 'tabDraft', hrefL(S.league, 'draft'), 'draft'), on('cal') && mk('cal', 'tabCal', hrefL(S.league, 'cal')),
      mk('teams', 'tabTeams', hrefL(S.league, 'teams')), on('subs') && mk('subs', 'tabSubs', hrefL(S.league, 'subs'), 'subs', S.pending[S.league]), on('pay') && mk('pay', 'tabPay', hrefL(S.league, 'pay'), 'pay'), mk('setup', 'tabLgSetup', hrefL(S.league, 'setup'), 'lgsetup')].filter(Boolean);
    if (S.level === 'section') return [mk('players', 'tabPlayers', hrefS(S.section))];
    var pend = Object.keys(S.pending).reduce(function (a, k) { return a + S.pending[k]; }, 0);
    return [mk('home', 'tabHome', hrefTop('home')), on('subs') && mk('valider', 'tabValider', '#/valider', 'valider', pend), mk('config', 'tabSetup', hrefTop('config'), 'config'), mk('audit', 'tabAudit', hrefTop('audit'), 'audit')].filter(Boolean);
  }
  function renderTabbar(tabs) {
    var bar = $('#tabbar'), more = $('#more');
    if (!bar) return;
    var on = !!S.me && tabs.length > 1;
    document.documentElement.classList.toggle('ta-has-tabbar', on);
    if (more) { more.innerHTML = ''; more.hidden = true; }
    bar.innerHTML = on ? tabs.map(function (x) {
      return '<a href="' + x.href + '"' + (navTab() === x.k ? ' aria-current="page"' : '') + '>' + tabIcon(x.icon) + '<span>' + esc(x.label) + '</span>' + (x.cnt ? '<b class="ta-tbcnt">' + x.cnt + '</b>' : '') + '</a>';
    }).join('') : '';
  }
  /* The online demo: a slim bar fixed at the bottom, always visible (before and after sign-in). */
  function demoBar(on) {
    var bar = document.getElementById('ta-demobar');
    document.documentElement.classList.toggle('ta-demo', !!on);
    if (!on) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'ta-demobar'; bar.className = 'ta-demobar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
    bar.textContent = t('demoBanner') + (S.sim ? t('demoDate', { d: S.sim }) : '');
  }
  /* The account menu (top bar): who is signed in, the language, sign out. Rarely used: one small button, not three. */
  var ACCT_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-5.8 7.2-5.8s6.4 2 7.2 5.8"/></svg>';
  function acctMenu(who) {
    return '<details class="ta-acct" id="ta-acct"><summary class="ta-acct-btn" aria-label="' + esc(t('account')) + '" title="' + esc(t('account')) + '">' + ACCT_ICON + '</summary><div class="ta-acct-pop">' +
      (who ? '<p class="ta-acct-who">' + esc(who) + '</p>' : '') + (S.me && S.seasons.length ? '<div class="ta-acct-season">' + seasonSelect() + '</div>' : '') +
      '<button type="button" class="ta-acct-i" data-act="lang">' + esc(t('lang')) + '</button>' +
      (S.me ? '<button type="button" class="ta-acct-i" data-act="logout">' + esc(t('signOut')) + '</button>' : '') + '</div></details>';
  }
  document.addEventListener('click', function (e) { var m = document.getElementById('ta-acct'); if (m && m.open && !(e.target.closest && e.target.closest('#ta-acct'))) m.open = false; }, true);
  document.addEventListener('keydown', function (e) { var m = document.getElementById('ta-acct'); if (e.key === 'Escape' && m) m.open = false; });
  function render() {
    document.documentElement.lang = lang;
    var tabs = S.me ? levelTabs() : [];
    renderTabbar(tabs);
    $('#top').innerHTML = '<div class="wrap top-in sec-top"><a class="brand" href="#/"><span><b>LDHML <i>Admin</i></b></span></a>' +
      (S.me ? '<nav class="nav" aria-label="' + esc(t('navLabel')) + '">' + tabs.map(function (x) { return '<a href="' + x.href + '"' + (navTab() === x.k ? ' aria-current="page"' : '') + '>' + esc(x.label) + (x.cnt ? ' (' + x.cnt + ')' : '') + '</a>'; }).join('') + '</nav>' : '') +
      '<div class="ta-tools">' + (S.me && pendAll() ? '<a class="ta-pill" href="#/valider" title="' + esc(t('tabValider')) + '"><b>' + pendAll() + '</b> <span class="ta-long">' + esc(t('pillValider')) + '</span><span class="ta-short">✓</span></a>' : '') +
      acctMenu(S.me ? S.me.email : '') + '</div></div>';
    var msg = S.msg ? '<p class="ta-msg ta-' + S.msg.kind + '" role="' + (S.msg.kind === 'err' ? 'alert' : 'status') + '">' + esc(S.msg.text) + '</p>' : '';
    var views = { home: viewHome, valider: viewValider, req: viewReq, config: viewConfig, caps: viewCaps, refresh: viewRefresh, captain: viewCaptain, person: viewPerson, audit: viewAudit, players: viewPlayers, overview: viewOverview, cal: viewCal, subs: viewSubs, teams: viewTeams, pay: viewPay, setup: viewLgSetup, draft: viewDraft, 'import': viewImport };
    /* A message about a modal's form shows in the modal. */
    var lastY = $('.ta-last') ? $('.ta-last').scrollTop : 0, inPanel = S.lastOpen && S.last && S.tab === 'teams';   // its message shows in the panel
    $('#main').innerHTML = (S.modal || inPanel ? '' : msg) + (!S.me ? viewLogin() : contextBar() + (views[S.tab] || viewHome)());
    if ($('.ta-last')) $('.ta-last').scrollTop = lastY;
    document.documentElement.classList.toggle('ta-last-open', !!$('.ta-last'));   // a phone: the page behind does not move
    if (!S.booting) $('#main').setAttribute('data-ready', '1');   // shared/guard.js: the page started
    var archived = !!(S.me && curSeason() && curSeason().status === 'archived' && S.tab !== 'audit');
    $('#main').classList.toggle('ta-editing', !!(S.me && S.edit && !archived && ['teams', 'players', 'cal'].indexOf(S.tab) >= 0));
    $('#main').classList.toggle('ta-archived', archived);
    demoBar(S.demoMode || (S.me && S.me.demo));
    if (archived && !S.modal) $('#main').insertAdjacentHTML('afterbegin', '<p class="ta-msg ta-arch" role="status">' + esc(t('archivedBanner')) + '</p>');
    $('#modal').innerHTML = S.me && S.modal ? modalHtml(msg) : '';
    document.documentElement.classList.toggle('ta-modal-open', !!(S.me && S.modal));
    if (S.me && S.sub && S.tab === 'subs') window.LDBuilder.mount($('#ta-builder'), S.sub, builderCtx());
    window.LDDraft.stop();   // its polling runs on its page only
    if (S.me && $('#ta-draft')) window.LDDraft.mount($('#ta-draft'), draftCtx());
    if (S.me && $('#ta-import')) window.LDImport.mount($('#ta-import'), draftCtx());
    $('#foot').innerHTML = '<p>' + t('foot') + '</p>';
    document.title = 'LDHML | ' + t('title');
  }

  /* ---------- data ---------- */
  function load() {
    return Promise.all([api('/seasons'), api('/captains'), S.tab === 'audit' ? api('/audit') : Promise.resolve(null), api('/features')]).then(function (rs) {
      if (rs[0].status === 401) { S.me = null; S.step = 'email'; S.modal = null; say('err', t('e_session')); return; }
      S.seasons = rs[0].data.seasons || [];
      S.captains = rs[1].data.captains || [];
      if (rs[2]) S.audit = rs[2].data.audit || [];
      if (rs[3].ok) S.features = rs[3].data.features || {};
      if (S.tab === 'pay' && !on('pay')) S.tab = 'overview';   // payments switched off: an old link opens the league
      if (!S.seasons.some(function (s) { return s.id === S.seasonId; })) {
        var cur = seasonKept() || S.seasons.filter(function (s) { return s.status === 'active'; })[0] || S.seasons.filter(function (s) { return S.data && s.nbhpa_season_id === S.data.seasonId; })[0] || S.seasons[0];
        S.seasonId = cur ? cur.id : null;
      }
      keepSeason();
      fixScope();
      var more = [];
      if (S.seasonId) more.push(api('/rules?season=' + S.seasonId).then(function (r) { S.rules = r.data.rules || []; }));
      if (S.seasonId) more.push(api('/replacements/pending?season=' + S.seasonId).then(function (r) { S.pending = on('subs') ? r.data.counts || {} : {}; }));
      if (S.seasonId && S.tab === 'cal' && S.league) more.push(api('/lineups?season=' + S.seasonId + '&league=' + encodeURIComponent(S.league) + (S.calDate ? '&date=' + S.calDate : '')).then(function (r) { S.cal = r.ok ? r.data : null; if (S.cal) S.calDate = S.cal.date; }));
      if (S.seasonId && (S.tab === 'home' || S.tab === 'overview')) more.push(api('/dashboard?season=' + S.seasonId).then(function (r) { S.dash = r.ok ? r.data : null; }));
      if (S.seasonId && (['subs', 'home', 'overview', 'valider'].indexOf(S.tab) >= 0 || (S.tab === 'teams' && S.teamId))) more.push(api('/replacements?season=' + S.seasonId).then(function (r) { S.subs = r.data.replacements || []; }));
      if (S.tab === 'refresh' && S.me && S.me.super && !(S.rf && S.rf.running)) more.push(loadRefreshBase());
      if (S.tab === 'config') more.push(api('/champions').then(function (r) { S.champs = r.ok ? r.data : null; }));
      if (S.tab === 'config' && S.me && S.me.super) more.push(api('/admins').then(function (r) { S.admins = r.ok ? r.data.admins : []; }));
      if (S.tab === 'req' && S.reqId) more.push(api('/replacements?id=' + S.reqId).then(function (r) { S.req = r.ok ? (r.data.replacements || [])[0] || null : null; S.reqMissing = !S.req; }));
      if (S.tab === 'person' && S.personId) more.push(api('/people/' + S.personId).then(function (r) { S.person = r.ok ? r.data : null; S.personMissing = !r.ok; }));
      if (S.seasonId && S.tab === 'pay' && S.league) more.push(api('/payments?season=' + S.seasonId + '&league=' + encodeURIComponent(S.league)).then(function (r) { S.pay = r.ok ? r.data : null; }));
      if (S.tab === 'setup' || S.tab === 'pay') more.push(api('/league-prices').then(function (r) { S.prices = r.ok ? r.data.prices : []; S.defaultPrice = r.ok ? r.data.default_price : null; }));
      if (S.tab === 'teams' && S.teamId) more.push(api('/lineups?team=' + S.teamId).then(function (r) { S.teamSched = r.ok ? r.data : null; }));
      if (S.tab === 'captain' && S.capId) more.push(api('/captains/' + S.capId).then(function (r) { S.cap = r.ok ? r.data : null; S.capMissing = !r.ok; }));
      if (S.seasonId && ['teams', 'setup', 'subs', 'cal', 'overview', 'config', 'captain'].indexOf(S.tab) >= 0) more.push(api('/teams?season=' + S.seasonId).then(function (r) { S.teams = r.data.teams || []; S.rules = r.data.rules || []; S.teamsLoaded = true; }));
      if (S.seasonId && S.section && ['players', 'teams', 'person'].indexOf(S.tab) >= 0) more.push(api('/people?season=' + S.seasonId + '&section=' + S.section).then(function (r) { S.players = r.data.players || []; }));
      var suLg = S.tab === 'teams' && S.league && leagueOf(S.league);
      if (S.seasonId && suLg && suLg.section === 'draft') more.push(api('/league-players?season=' + S.seasonId + '&league=' + encodeURIComponent(S.league)).then(function (r) { S.signups = r.ok ? Object.assign({ league: S.league }, r.data) : null; }));
      if (S.tab === 'players' || (suLg && suLg.section === 'draft')) more.push(api('/people?all=1').then(function (r) { S.allPeople = r.data.people || []; }));
      return Promise.all(more).then(loadLast);
    });
  }
  var refresh = function () { return load().then(render); };
  function done(r, okText) {
    if (r.ok) { S.modal = null; say('ok', okText || t('saved')); return refresh(); }
    if (r.status === 401) { S.me = null; S.step = 'email'; S.modal = null; }
    say('err', errMsg(r)); render();
  }
  var numOrNull = function (s) { return s === '' ? null : Number(String(s).replace(',', '.')); };
  var personBody = function (v) { return { name: v('name'), sex: v('sex') || null, birth_month: v('birth_month') || null, birth_year: v('birth_year') || null, site_id: v('site_id') || null, nid: v('nid') || null }; };
  var listBody = function (v, personId) { return { season_id: S.seasonId, section: S.section, person_id: personId, salary_s: numOrNull(v('salary_s')), salary_g: numOrNull(v('salary_g')) }; };

  /* ---------- events ---------- */
  document.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    var v = function (n) { var el = f.elements[n]; return el ? el.value.trim() : ''; };
    S.msg = null;
    if (f.id === 'f-email') {
      S.magic = '';   // a new code: the form is not the link's any more
      S.email = v('email');
      api('/login/start', 'POST', { email: S.email }).then(function (r) {
        if (!r.ok) { say('err', errMsg(r)); render(); return; }
        S.step = 'code'; S.devCode = r.data.devCode || ''; render();
        var c = $('#f-code input'); if (c) c.focus();
      });
    } else if (f.id === 'f-demo') {
      api('/demo-login', 'POST', { key: v('key') }).then(function (r) {
        if (!r.ok) { say('err', errMsg(r)); render(); return; }
        S.me = r.data.admin; S.msg = null; refresh();
      });
    } else if (f.id === 'f-code') {
      api('/login/verify', 'POST', { email: S.email, code: v('code') }).then(function (r) {
        if (!r.ok) { say('err', errMsg(r)); render(); return; }
        S.me = r.data.admin; S.devCode = ''; S.msg = null; refresh();
      });
    } else if (f.hasAttribute('data-edit')) {
      var pm = /L\d{4,}/.exec(v('person'));
      api('/captains/' + f.getAttribute('data-edit'), 'POST', { name: v('name'), email: v('email'), person_id: pm ? pm[0] : null }).then(function (r) { done(r); });
    } else if (f.id === 'f-cap') {
      var m = /L\d{4,}/.exec(v('person'));
      api('/captains', 'POST', { name: v('name'), email: v('email'), person_id: m ? m[0] : null }).then(function (r) { done(r); });
    } else if (f.id === 'f-admin') {
      api('/admins', 'POST', { name: v('name'), email: v('email') }).then(function (r) { done(r, r.ok ? t('adminAdded') : null); });
    } else if (f.hasAttribute('data-adm-f')) {
      api('/admins/' + f.getAttribute('data-adm-f'), 'POST', { name: v('name') }).then(function (r) { done(r); });
    } else if (f.hasAttribute('data-game-f')) {
      var gid = f.getAttribute('data-game-f'), gb = { season_id: S.seasonId, league: S.league, date: v('date'), time: v('time') || null, venue: v('venue') || null, court: v('court') || null,
        away_team: Number(v('away')), home_team: Number(v('home')), cancelled: !!(f.elements.cancelled && f.elements.cancelled.checked) };
      api(gid ? '/games/' + gid : '/games', 'POST', gb).then(function (r) { if (r.ok) S.calDate = gb.date; done(r); });
    } else if (f.hasAttribute('data-edit-season-f')) {
      var sid = Number(f.getAttribute('data-edit-season-f')), live = S.seasons.filter(function (x) { return x.status === 'active' && x.id !== sid; })[0];
      if (v('status') === 'active' && live && !window.confirm(t('confirmActivate', { n: v('name'), o: live.name }))) return;
      api('/seasons/' + sid, 'POST', { name: v('name'), nbhpa_season_id: v('nbhpa'), nbhpa_playoff_season_id: v('nbhpa_po'), status: v('status'), seq: seqValue(v('seq')) }).then(function (r) { done(r); });
    } else if (f.id === 'f-season') {
      api('/seasons', 'POST', { name: v('name'), seq: seqValue(v('seq')), nbhpa_season_id: v('nbhpa') }).then(function (r) {
        if (r.ok) S.seasonId = r.data.id;   // the new season is the one to prepare
        done(r, t('seMade', { n: v('name') }));
      });
    } else if (f.id === 'f-access') {
      var grant = function (capId) { api('/access', 'POST', { captain_id: capId, team_ref: Number(v('team')) }).then(function (r) { done(r); }); };
      if (v('captain')) { grant(Number(v('captain'))); return; }
      if (!v('name') || !v('email')) { say('err', t('e_pickOrNew')); render(); return; }
      var pc = /L\d{4,}/.exec(v('person'));
      api('/captains', 'POST', { name: v('name'), email: v('email'), person_id: pc ? pc[0] : null }).then(function (r) {
        if (!r.ok) { done(r); return; }
        grant(r.data.id);
      });
    } else if (f.id === 'f-addlist') {
      var pid = /#(\d+)\s*$/.exec(v('person'));
      if (!pid) { say('err', t('e_section_player')); render(); return; }
      api('/section-players', 'POST', listBody(v, Number(pid[1]))).then(function (r) { done(r); });
    } else if (f.id === 'f-newperson') {
      api('/people', 'POST', personBody(v)).then(function (r) {
        if (!r.ok) { done(r); return; }
        api('/section-players', 'POST', listBody(v, r.data.id)).then(function (r2) { done(r2); });
      });
    } else if (f.hasAttribute('data-edit-person')) {
      var id = Number(f.getAttribute('data-edit-person'));
      api('/people/' + id, 'POST', personBody(v)).then(function (r) {
        if (!r.ok) { done(r); return; }
        api('/section-players', 'POST', listBody(v, id)).then(function (r2) { done(r2); });
      });
    } else if (f.hasAttribute('data-addroster')) {
      var pr = /#(\d+)\s*$/.exec(v('person'));
      if (!pr) { say('err', t('e_roster')); render(); return; }
      api('/rosters', 'POST', { team_id: Number(f.getAttribute('data-addroster')), person_id: Number(pr[1]), pos: v('pos') }).then(function (r) { done(r); });
    } else if (f.hasAttribute('data-addsignup')) {
      var su = /#(\d+)\s*$/.exec(v('person'));
      if (!su) { say('err', t('e_signup')); render(); return; }
      api('/league-players', 'POST', { season_id: S.seasonId, league: f.getAttribute('data-addsignup'), person_id: Number(su[1]), pos: v('pos') }).then(function (r) {
        S.suOpen = true; done(r);
      });
    } else if (f.hasAttribute('data-newteam')) {
      api('/teams', 'POST', { season_id: S.seasonId, league: f.getAttribute('data-newteam'), name: v('name'), abb: v('abb'), nbhpa_team_id: v('nbhpa') || null }).then(function (r) { done(r); });
    } else if (f.hasAttribute('data-edit-team')) {
      api('/teams/' + f.getAttribute('data-edit-team'), 'POST', { name: v('name'), abb: v('abb'), nbhpa_team_id: v('nbhpa') || null }).then(function (r) { done(r); });
    } else if (f.hasAttribute('data-pay-f')) {
      api('/payments', 'POST', { inscription_id: Number(f.getAttribute('data-pay-f')), amount: numOrNull(v('amount')), method: v('method') || null, note: v('note') || null }).then(function (r) { done(r, t('paySaved')); });
    } else if (f.hasAttribute('data-ins-f')) {
      api('/inscriptions/' + f.getAttribute('data-ins-f'), 'POST', { amount: numOrNull(v('amount')), seasons: Number(v('seasons')), note: v('note') }).then(function (r) { done(r); });
    } else if (f.hasAttribute('data-price')) {
      api('/league-prices', 'POST', { league: f.getAttribute('data-price'), season_price: numOrNull(v('season_price')), plan_on: !!(f.elements.plan_on && f.elements.plan_on.checked),
        plan_price: numOrNull(v('plan_price')), plan_seasons: numOrNull(v('plan_seasons')) }).then(function (r) { done(r, r.ok && r.data.filled ? t('priceFilled', { n: r.data.filled }) : null); });
    } else if (f.hasAttribute('data-rules')) {
      api('/rules', 'POST', { season_id: S.seasonId, league: f.getAttribute('data-rules'), salary_cap: numOrNull(v('salary_cap')), min_age_m: numOrNull(v('min_age_m')),
        min_age_f: numOrNull(v('min_age_f')), min_age_g: numOrNull(v('min_age_g')), team_m: numOrNull(v('team_m')), team_f: numOrNull(v('team_f')), age_on: v('age_on') || null, notes: v('notes') || null }).then(function (r) { done(r); });
    }
  });
  document.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'ta-accounts') S.accountsOpen = e.target.open; if (e.target && e.target.id === 'ta-su') S.suOpen = e.target.open; if (e.target && e.target.classList && e.target.classList.contains('ta-filt')) S.filtOpen = e.target.open; }, true);
  /* Team logos in badges (shared/look.js): show once loaded, remove on error (the colour and code stay). */
  document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
  document.addEventListener('input', function (e) {
    var x = e.target;
    if (!x.hasAttribute || !(x.hasAttribute('data-pq') || x.hasAttribute('data-pf') || x.hasAttribute('data-cq') || x.hasAttribute('data-payq'))) return;
    if (x.hasAttribute('data-payq')) S.payq = x.value; else if (x.hasAttribute('data-pq')) S.pq = x.value; else if (x.hasAttribute('data-cq')) S.cq = x.value; else S.pf[x.getAttribute('data-pf')] = x.value;
    var pos = x.selectionStart, id = x.id;
    render();
    var n = document.getElementById(id);
    if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
  });
  document.addEventListener('change', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-cqlg')) { S.cqLg = e.target.value; render(); return; }
    if (e.target.id === 'ta-last-team') { S.lastTeam = e.target.value; S.msg = null; render(); var lt = $('#ta-last-team'); if (lt) lt.focus(); return; }
    if (e.target.id === 'ta-season') { S.seasonId = Number(e.target.value); S.msg = null; refresh(); }
    if (e.target.hasAttribute && e.target.hasAttribute('data-champ')) {
      api('/champions', 'POST', { league: e.target.getAttribute('data-champ'), team_id: e.target.value }).then(function (r) { done(r, r.ok ? t(r.data.commit ? 'chPublished' : 'chSavedOnly') : null); });
    }
    if (e.target.hasAttribute && e.target.hasAttribute('data-league-on')) {
      api('/season-leagues', 'POST', { season_id: S.seasonId, league: e.target.getAttribute('data-league-on'), enabled: e.target.checked }).then(function (r) { done(r); });
    }
  });
  document.addEventListener('click', function (e) { var mo = $('#more'); if (mo && !mo.hidden && !(e.target.closest && e.target.closest('#more,[data-act="more"]'))) { mo.hidden = true; var mb = document.querySelector('[data-act="more"]'); if (mb) mb.setAttribute('aria-expanded', 'false'); } }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rf-go],[data-rf-stop]');
    if (!b) return;
    if (b.hasAttribute('data-rf-go') && !(S.rf && S.rf.running)) rfStart();
    if (b.hasAttribute('data-rf-stop') && S.rf && S.rf.running) { S.rf.ctl.stop = true; b.disabled = true; }
  });
  document.addEventListener('change', function (e) {
    var x = e.target; if (!x.hasAttribute || !x.hasAttribute('data-rf-lg')) return;
    S.rfSel = S.rfSel || {}; S.rfSel[x.getAttribute('data-rf-lg')] = x.checked; render();
  });
  document.addEventListener('change', function (e) {
    var x = e.target; if (!x.hasAttribute || !x.hasAttribute('data-feature')) return;
    api('/features', 'POST', { key: x.getAttribute('data-feature'), enabled: x.checked }).then(function (r) { done(r); });
  });
  window.addEventListener('beforeunload', function (e) { if (S.rf && S.rf.running) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.modal) { S.modal = null; S.msg = null; render(); } if (e.key === 'Escape' && $('#ta-ctx')) $('#ta-ctx').open = false; });
  document.addEventListener('click', function (e) { var c = $('#ta-ctx'); if (c && c.open && !(e.target.closest && e.target.closest('#ta-ctx'))) c.open = false; }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-act],[data-last-open],[data-last-close],[data-last-go],[data-last-do],[data-lg-on],[data-roster-cap],[data-revoke],[data-disable],[data-enable],[data-delete-cap],[data-delete-season],[data-edit-cap],[data-access-cap],[data-access-team],' +
      '[data-payf],[data-pay-add],[data-pay-open],[data-pay-del],[data-ins-plan],[data-ins-single],[data-plg],[data-plf],[data-cf],[data-season-live],[data-edit-person-btn],[data-del-list],[data-del-person],[data-roster-remove],[data-edit-team-btn],[data-del-team],[data-team-new],[data-import-league],[data-sub-team],[data-sf],[data-decide],[data-cancel-req],[data-psort],[data-pfsex],[data-pfmiss],[data-pfpos],[data-cal-date],[data-sub-game],[data-home-cal],[data-home-teams],[data-home-miss],[data-home-accounts],[data-edit-season],[data-games-import],[data-game-new],[data-game-edit],[data-game-del],[data-su-del],[data-adm-edit],[data-adm-disable],[data-adm-enable],[data-adm-del]');
    if (!b) return;
    var act = b.getAttribute('data-act'), nm = b.getAttribute('data-name');
    var num = function (a) { return Number(b.getAttribute(a)); };
    if (act === 'more') { var mo = $('#more'); mo.hidden = !mo.hidden; b.setAttribute('aria-expanded', String(!mo.hidden)); return; }
    if (act === 'lang') { lang = lang === 'fr' ? 'en' : 'fr'; try { localStorage.setItem('ldhml-lang', lang); } catch (err) { /* ignore */ } render(); return; }
    if (act === 'other-email') { S.step = 'email'; S.devCode = ''; S.magic = ''; S.msg = null; render(); return; }
    if (act === 'logout') { api('/logout', 'POST', {}).then(function () { S.me = null; S.step = 'email'; S.msg = null; S.modal = null; render(); }); return; }
    if (act === 'close-modal') { S.modal = null; S.msg = null; render(); return; }
    if (act === 'edit-toggle') { S.edit = !S.edit; S.msg = null; render(); return; }
    /* home: each item opens the place to act, in the right scope */
    var goScope = function (slug, tab) { location.hash = hrefL(slug, tab); };
    if (b.hasAttribute('data-home-cal')) { var hc = b.getAttribute('data-home-cal').split(':'); location.hash = hrefL(hc[0], 'cal') + '/' + hc[1]; return; }
    if (b.hasAttribute('data-home-teams')) { goScope(b.getAttribute('data-home-teams'), 'teams'); return; }
    if (b.hasAttribute('data-home-miss')) { var hm = b.getAttribute('data-home-miss').split(':'); S.plf = ''; S.pf.miss = hm[1]; location.hash = hrefS(hm[0]); return; }
    if (b.hasAttribute('data-home-accounts')) { location.hash = '#/config/captains/never'; return; }
    /* scope */
    if (b.hasAttribute('data-cf')) { S.cf = b.getAttribute('data-cf'); render(); return; }
    if (b.hasAttribute('data-season-live')) { S.seasonId = num('data-season-live'); S.msg = null; refresh(); return; }
    if (b.hasAttribute('data-plg')) { S.plLeague = b.getAttribute('data-plg'); render(); return; }
    if (b.hasAttribute('data-cal-date')) { location.hash = hrefL(S.league, 'cal') + '/' + b.getAttribute('data-cal-date'); return; }
    if (b.hasAttribute('data-sub-game')) { var sg = b.getAttribute('data-sub-game').split(':'); S.subFrom = location.hash; location.hash = hrefL(S.league, 'subs') + '/new/' + sg[0] + '/' + sg[1]; return; }
    if (b.hasAttribute('data-plf')) { S.plf = b.getAttribute('data-plf'); render(); return; }
    if (b.hasAttribute('data-sf')) { S.sf = b.getAttribute('data-sf'); render(); return; }
    if (b.hasAttribute('data-payf')) { S.payf = b.getAttribute('data-payf'); render(); return; }
    if (b.hasAttribute('data-pay-add')) { openModal({ kind: 'pay-add', id: num('data-pay-add') }); return; }
    if (b.hasAttribute('data-pay-open')) { openModal({ kind: 'pay-open', id: num('data-pay-open') }); return; }
    if (b.hasAttribute('data-pay-del') || b.hasAttribute('data-ins-plan') || b.hasAttribute('data-ins-single')) {   // inside the details window: it stays open, with the new numbers
      if (b.hasAttribute('data-pay-del') && !window.confirm(t('confirmPayDel', { a: b.getAttribute('data-amount') }))) return;
      var pcall = b.hasAttribute('data-pay-del') ? api('/payments/' + num('data-pay-del') + '/delete', 'POST', {}) : api('/inscriptions/' + num(b.hasAttribute('data-ins-plan') ? 'data-ins-plan' : 'data-ins-single'), 'POST', { plan: b.hasAttribute('data-ins-plan') });
      pcall.then(function (r) { if (!r.ok) { say('err', errMsg(r)); render(); return; } say('ok', t(b.hasAttribute('data-pay-del') ? 'payDeleted' : 'saved')); refresh(); });
      return;
    }
    if (b.hasAttribute('data-psort')) { var pk = b.getAttribute('data-psort'); S.ps = pk === 'grp' ? { k: 'grp', d: 1 } : S.ps.k === pk ? { k: pk, d: -S.ps.d } : { k: pk, d: pk === 's' || pk === 'g' ? -1 : 1 }; render(); return; }
    if (b.hasAttribute('data-pfsex')) { S.pf.sex = b.getAttribute('data-pfsex'); render(); return; }
    if (b.hasAttribute('data-pfpos')) { S.pf.pos = b.getAttribute('data-pfpos'); render(); return; }
    if (b.hasAttribute('data-pfmiss')) { S.pf.miss = b.getAttribute('data-pfmiss'); render(); return; }
    /* modals */
    if (act === 'new-cap') { openModal({ kind: 'cap-new' }); return; }
    if (b.hasAttribute('data-edit-cap')) { openModal({ kind: 'cap-edit', id: num('data-edit-cap') }); return; }
    if (b.hasAttribute('data-access-cap')) { openModal({ kind: 'access', id: num('data-access-cap') }); return; }
    if (b.hasAttribute('data-access-team')) { openModal({ kind: 'access', team: num('data-access-team') }); return; }
    if (act === 'list-add') { openModal({ kind: 'list-add' }); return; }
    if (act === 'person-new') { openModal({ kind: 'person-new' }); return; }
    if (b.hasAttribute('data-edit-person-btn')) { openModal({ kind: 'person-edit', id: num('data-edit-person-btn') }); return; }
    if (b.hasAttribute('data-edit-team-btn')) { openModal({ kind: 'team-edit', id: num('data-edit-team-btn') }); return; }
    if (b.hasAttribute('data-team-new')) { openModal({ kind: 'team-new', league: b.getAttribute('data-team-new') }); return; }
    if (b.hasAttribute('data-last-open')) { S.lastOpen = !S.lastOpen; S.edit = S.lastOpen || S.edit; S.msg = null; refresh(); return; }   // with the controls of the teams beside it
    if (b.hasAttribute('data-last-close')) { S.lastOpen = false; S.msg = null; refresh(); return; }
    if (b.hasAttribute('data-last-go')) { S.lastNext = true; location.hash = hrefL(S.league, 'teams'); return; }
    if (b.hasAttribute('data-last-do')) { b.disabled = true; lastDo(b.getAttribute('data-last-do'), Number(b.getAttribute('data-id'))); return; }
    if (b.hasAttribute('data-lg-on')) { api('/season-leagues', 'POST', { season_id: S.seasonId, league: S.league, enabled: b.getAttribute('data-lg-on') === '1' }).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-roster-cap')) { api('/rosters/' + b.getAttribute('data-roster-cap') + '/captain', 'POST', { on: b.getAttribute('aria-pressed') !== 'true' }).then(function (r) { done(r); }); return; }
    if (act === 'season-new') { openModal({ kind: 'season-new' }); return; }
    if (act === 'admin-new') { openModal({ kind: 'admin-new' }); return; }
    if (b.hasAttribute('data-adm-edit')) { openModal({ kind: 'admin-edit', id: num('data-adm-edit') }); return; }
    if (b.hasAttribute('data-adm-disable')) { if (window.confirm(t('confirmDisableAdmin'))) api('/admins/' + b.getAttribute('data-adm-disable') + '/disable', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-adm-enable')) { api('/admins/' + b.getAttribute('data-adm-enable') + '/enable', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-adm-del')) { if (window.confirm(t('confirmDeleteAdmin', { n: nm }))) api('/admins/' + b.getAttribute('data-adm-del') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-su-del')) { if (window.confirm(t('confirmDelSignup', { n: b.getAttribute('data-name') }))) api('/league-players/' + b.getAttribute('data-su-del') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-games-import')) { api('/games/import', 'POST', { season_id: S.seasonId }).then(function (r) { done(r, r.ok ? t('gamesImported', { a: r.data.added, u: r.data.updated, k: r.data.kept }) : null); }); return; }
    if (b.hasAttribute('data-game-new')) { openModal({ kind: 'game-new' }); return; }
    if (b.hasAttribute('data-game-edit')) { openModal({ kind: 'game-edit', id: num('data-game-edit') }); return; }
    if (b.hasAttribute('data-game-del')) { if (window.confirm(t('confirmDeleteGame'))) api('/games/' + b.getAttribute('data-game-del') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-edit-season')) { openModal({ kind: 'season-edit', id: num('data-edit-season') }); return; }
    /* replacements: the builder in a modal (from a team card: that team; from the tab: a team of the league to choose) */
    if (b.hasAttribute('data-sub-team')) { S.subFrom = location.hash; location.hash = hrefL(S.league, 'subs') + '/new/' + b.getAttribute('data-sub-team'); return; }
    if (act === 'sub-new') { S.subFrom = location.hash; location.hash = hrefL(S.league, 'subs') + '/new'; return; }
    if (b.hasAttribute('data-decide')) {
      var dec = b.getAttribute('data-decide'), box = b.closest('[data-decide-box]'), dn = box ? box.querySelector('[name=dnote]').value.trim() : '';
      if (dec === 'approve' && b.getAttribute('data-result') === 'fail' && !window.confirm(t('confirmApproveFail'))) return;
      api('/replacements/' + b.getAttribute('data-id') + '/decide', 'POST', { decision: dec, note: dn || null }).then(function (r) { done(r, dec === 'approve' ? t('approved') : t('refused')); });
      return;
    }
    if (b.hasAttribute('data-cancel-req')) { if (window.confirm(t('confirmCancelReq'))) api('/replacements/' + b.getAttribute('data-cancel-req') + '/cancel', 'POST', {}).then(function (r) { done(r, t('cancelledMsg')); }); return; }
    if (b.hasAttribute('data-import-league')) { api('/teams/import', 'POST', { season_id: S.seasonId, league: b.getAttribute('data-import-league') }).then(function (r) { done(r); }); return; }
    /* actions */
    if (b.hasAttribute('data-revoke')) { if (window.confirm(t('confirmRevoke'))) api('/access/' + b.getAttribute('data-revoke') + '/revoke', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-disable')) { if (window.confirm(t('confirmDisable'))) api('/captains/' + b.getAttribute('data-disable') + '/disable', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-enable')) { api('/captains/' + b.getAttribute('data-enable') + '/enable', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-delete-cap')) { if (window.confirm(t('confirmDeleteCap', { n: nm }))) api('/captains/' + b.getAttribute('data-delete-cap') + '/delete', 'POST', {}).then(function (r) { if (r.ok && S.tab === 'captain') { S.flash = { kind: 'ok', text: t('deleted') }; location.hash = '#/config/captains'; return; } done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-delete-season')) { if (window.confirm(t('confirmDeleteSeason', { n: nm }))) api('/seasons/' + b.getAttribute('data-delete-season') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-del-list')) { if (window.confirm(t('confirmRemoveList', { n: nm }))) api('/section-players/' + b.getAttribute('data-del-list') + '/delete', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-del-person')) { if (window.confirm(t('confirmDeletePerson', { n: nm }))) api('/people/' + b.getAttribute('data-del-person') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
    if (b.hasAttribute('data-roster-remove')) { if (window.confirm(t('confirmRemoveRoster', { n: nm }))) api('/rosters/' + b.getAttribute('data-roster-remove') + '/remove', 'POST', {}).then(function (r) { done(r); }); return; }
    if (b.hasAttribute('data-del-team')) { if (window.confirm(t('confirmDeleteTeam', { n: nm }))) api('/teams/' + b.getAttribute('data-del-team') + '/delete', 'POST', {}).then(function (r) { done(r, t('deleted')); }); return; }
  });
  /* Routes (the context first): #/ (home), #/config, #/audit; #/<section> (its players); #/<section>/<league>[/<tab>];
   * #/<section>/<league>/subs/new[/<team id>[/<game id>]] for the builder page (a game from the calendar starts at step 2).
   * Old links (#teams, #cal, #subs/new/…, #players, #setup…) still work, in the remembered section or league. */
  function route() {
    var raw = location.hash.replace('#', ''); if (raw.charAt(0) === '/') raw = raw.slice(1);
    var parts = raw ? raw.split('/') : [], p0 = parts[0], before = S.level + ':' + S.tab, sub = null;
    var sec = S.data && p0 ? (S.data.sections || []).filter(function (x) { return x.path === p0 || x.key === p0; })[0] : null;
    if (!p0) { S.level = 'ldhml'; S.tab = 'home'; }
    else if (p0 === 'valider') { S.level = 'ldhml'; S.tab = 'valider'; }
    else if (p0 === 'r' && Number(parts[1])) { S.level = 'ldhml'; S.tab = 'req'; if (S.reqId !== Number(parts[1])) S.req = null; S.reqId = Number(parts[1]); }
    else if (p0 === 'config' && parts[1] === 'refresh') { S.level = 'ldhml'; S.tab = 'refresh'; }
    else if (p0 === 'config' && parts[1] === 'captains') { S.level = 'ldhml'; S.tab = 'caps'; S.cf = CAP_FILTERS.some(function (x) { return x[0] === (parts[2] || ''); }) ? parts[2] || '' : ''; }
    else if (p0 === 'config' && parts[1] === 'captain') { S.level = 'ldhml'; S.tab = 'captain'; if (S.capId !== Number(parts[2])) S.cap = null; S.capId = Number(parts[2]) || 0; }
    else if (TOP_TABS.indexOf(p0) >= 0) { S.level = 'ldhml'; S.tab = p0; }
    else if (sec) {
      S.section = sec.key;
      var lg = parts[1] && S.data.leagues.filter(function (l) { return l.section === sec.key && (l.path === parts[1] || l.slug === parts[1]); })[0];
      if (!lg) { S.level = 'section'; S.tab = parts[1] === 'players' && Number(parts[2]) ? 'person' : 'players'; if (S.tab === 'person' && S.personId !== Number(parts[2])) { S.person = null; S.personId = Number(parts[2]); } }
      else {
        S.level = 'league'; S.league = lg.slug; S.tab = LEAGUE_TABS.indexOf(parts[2]) >= 0 && (parts[2] !== 'draft' || isDraft(lg)) ? parts[2] : 'overview';
        if (S.tab === 'subs' && parts[3] === 'new') sub = parts.slice(4);
        S.teamId = S.tab === 'teams' ? Number(parts[3]) || null : null;
        if (S.tab === 'cal' && parts[3] && parts[3].length === 10 && parts[3].charAt(4) === '-') S.calDate = parts[3];
      }
    } else if (LEGACY[p0]) {   // an old link: the same page, in the remembered context
      S.tab = LEGACY[p0]; S.level = TOP_TABS.indexOf(S.tab) >= 0 ? 'ldhml' : S.tab === 'players' ? 'section' : 'league';
      if (S.tab === 'subs' && parts[1] === 'new') sub = parts.slice(2);
    } else { S.level = 'ldhml'; S.tab = 'home'; }
    if (S.level + ':' + S.tab !== before) S.edit = false;   // edit mode never follows to another page
    if (S.level === 'league') saveScope();
    if (sub) {
      var team = Number(sub[0]) || null, key = sub.join('/');
      if (!S.sub || S.sub.key !== key) { S.sub = window.LDBuilder.state({ area: 'admin', teamId: team, slot: sub[1] || '' }); S.sub.key = key; }
      S.sub.pick = !team;
    } else S.sub = null;
  }
  window.addEventListener('hashchange', function () {
    var y = window.LDScroll.route();   // a new page at the top; Back returns to the place left (shared/scroll.js)
    if ($('#more')) $('#more').hidden = true;
    route();
    S.msg = S.flash; S.flash = null; S.modal = null;
    if (S.lastNext) { S.lastNext = false; S.lastOpen = S.edit = true; }   // from the league's settings
    if (S.me) refresh().then(function () { window.LDScroll.to(y); }); else { render(); window.LDScroll.to(y); }
  });

  /* ---------- start ---------- */
  /* The sign-in link of the email (#connexion=<code>-<email>, src/email.js): the form opens filled in, one click on
   * "Se connecter" (never automatic: mail scanners open links and would use the single-use code). The code leaves the
   * address bar and the history at once. */
  var ml = /^#connexion=(\d{6})-(.+)$/.exec(location.hash);
  if (ml) {
    try { S.email = decodeURIComponent(ml[2]); S.step = 'code'; S.magic = ml[1]; } catch (e) { /* a broken link: the normal sign-in */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  route();
  S.booting = true; render();   // "Chargement…" at once, not a blank page
  Promise.all([fetch('/data/season.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }), api('/me'),
    fetch('/api/public/season').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })]).then(function (rs) {
    S.booting = false; S.data = rs[0]; S.demoMode = !!(rs[2] && rs[2].demo); S.sim = rs[2] && rs[2].simulated || null; S.urls = rs[2] && rs[2].urls || {};   // the demo's simulated date (src/clock.js)
    route(); fixScope();
    if (rs[1].ok) { S.me = rs[1].data.admin; return refresh(); }
    render();
  }).catch(function () { S.booting = false; say('err', t('e_net')); render(); });
})();
