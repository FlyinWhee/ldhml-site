/* How teams look, on every page (league pages, section pages, entry page). Read docs/presentation.md first.
 *
 * One file, so a team has the same colour, the same badge and the same name everywhere.
 * It runs in the browser (inlined by build.mjs into every page). ES5, returns HTML strings (only closeSwitchers touches the page).
 *   LDLook.teamColor(slug, abb)    [colour, ink]: the ink is the text colour on top of the team colour
 *   LDLook.colorVar(slug, abb)     value for style="--tc:..." (sets --tc and --tx together)
 *   LDLook.crest(team, slug, size) team badge: the team colour with the code, and the team logo on top when it loads
 *   LDLook.logoSrc(logo, small)    address of a logo: 'img/...' is ours (the tools, tools/src/images.js), anything else is a path of NBHPA
 *   LDLook.abbLink(team, slug, href)  team code chip in the team colour, a link (title = full name)
 *   LDLook.leagueBadge(league, o)  league badge, a container: the league part (context link) + the team chips inside
 *   LDLook.headBar(o), switcher(o), band(title, sub)  page header, league menu, closing band
 * team = { abb, name?, logo? }. size = '' | 'sm' | 'lg'.
 * A page that shows crests needs the two image handlers that the league pages and hub.js have: a logo gets class "ok"
 * when it loads (CSS shows it), and is removed when it fails (the colour and the code stay).
 */
(function (root) {
  var LOGO_BASE = 'https://admin.nbhpa.com/';
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  /* Team colours taken from a league's own team artwork, by league slug. [colour, ink]. */
  var COLORS = {
    retro: {     // season 5, fall 2026
      FLI: ['#F29B0F', '#1A1204'],  // Flintstones: amber
      CAL: ['#8E44C9', '#FFFFFF'],  // Câlinours: purple
      GIJ: ['#1D9A7C', '#FFFFFF'],  // GI Joe: teal green
      GOO: ['#D9B51E', '#1A1604'],  // Goonies: gold
      GHO: ['#C8202F', '#FFFFFF'],  // Ghostbusters: red
      JAW: ['#2A9FCF', '#FFFFFF'],  // Jaws: ocean blue
      MAS: ['#3162E0', '#FFFFFF'],  // Masters of the Universe: royal blue (until fall 2026)
      HOT: ['#F4DCB8', '#1C120C'],  // Hot Wheels (from winter 2027, in the place of the Masters): the cream of the logo; its red and its yellow are taken
      TMN: ['#2FA84F', '#FFFFFF'],  // TMNT: green
      TRA: ['#EA4A2B', '#FFFFFF'],  // Transformers: Autobot red-orange
      TOP: ['#66748A', '#FFFFFF']   // Top Gun: steel silver
    },
    /* The other leagues, from their NBHPA team logos (owner, 2026-12-17: the code-made colours were too close and not the teams'). */
    vintage: {
      BAS: ['#5C4A1E', '#F0C24E'],  // Golden Bumper: black and gold (dark gold, so the dot shows on the dark page)
      BOO: ['#E2A21F', '#1A1204'],  // fist and bottle: yellow
      GLA: ['#8E2420', '#FFFFFF'],  // gladiator helmet: dark red
      GRO: ['#1E7FC2', '#FFFFFF'],  // Groupe BEI: blue
      MAN: ['#A9AEB8', '#14161C'],  // Manic Démolition: steel grey
      MEL: ['#B39A5E', '#14110A']   // Melkior: khaki gold
    },
    draft: {
      DDG: ['#2A9D8F', '#FFFFFF'],  // Team Godard: teal
      DDM: ['#8C7B5A', '#FFFFFF'],  // Team Mailloux: taupe gold
      DEP: ['#2B5FC9', '#FFFFFF'],  // Team É. Paré: blue
      DGP: ['#D2232A', '#FFFFFF'],  // Team G. Paré: red
      DML: ['#1E8A4C', '#FFFFFF'],  // Team Langelier: green
      DOL: ['#5A5F6B', '#FFFFFF'],  // Team Laforge: charcoal
      DRA: ['#E8731C', '#1A0E04'],  // Team Gervais: orange
      DDR: ['#F2CF3A', '#0B3F73'],  // Team Rose-Martel: yellow on blue (the blue is close to Paré)
      DLP: ['#BA9759', '#14100A'],  // Team Lapointe: gold on grey
      DSL: ['#E9C21E', '#1A1604']   // Team Labbé: yellow
    },
    '3v3-a': {
      DB: ['#E0A82E', '#1A1204'],   // EDB: gold
      EL: ['#2F6FD0', '#FFFFFF'],   // El Punichons: blue
      EMZ: ['#C9CCD6', '#14161C'],  // Installation EMZ: white and black
      REN: ['#1E8C8C', '#FFFFFF'],  // Renard Bleu: teal
      VIC: ['#C8203C', '#FFFFFF']   // Vicdouaire: crimson
    },
    '3v3-b': {
      BAR: ['#E8B923', '#1A1604'],  // Barbares: yellow
      DEU: ['#3F8F3A', '#FFFFFF'],  // Deux-Temps: green
      IRO: ['#D2702A', '#1A0E04'],  // horseshoe and boot: copper
      JET: ['#2A4FA8', '#FFFFFF'],  // Old Jets: navy blue
      SPA: ['#8A6A2A', '#FFFFFF'],  // Spartiates: black and gold (bronze, so the dot shows on the dark page)
      WOO: ['#7A4E2A', '#FFFFFF']   // Wookies: brown
    },
    '4v4-b': {
      BOO: ['#E2A21F', '#1A1204'],  // fist and bottle: yellow
      CAP: ['#1F3B73', '#FFFFFF'],  // Capitals: navy
      CHI: ['#C62B2B', '#FFFFFF'],  // Chiefs: red
      CHU: ['#6B7A2E', '#FFFFFF'],  // spartan: olive
      DRI: ['#1F9A4B', '#FFFFFF'],  // La Drink Team: green
      PUN: ['#E2621B', '#1A0E04'],  // Punishers: orange
      PUR: ['#6A3FA0', '#FFFFFF'],  // Purple Troopers: purple
      ZZP: ['#2F6FD0', '#FFFFFF']   // blue star: blue
    }
  };
  /* A team not in the table (a new team, a new league): a stable colour made from the team code. Add the team above. */
  var hashColor = function (abb) {
    var h = 0, i;
    for (i = 0; i < abb.length; i++) h = (h * 31 + abb.charCodeAt(i)) % 360;
    return ['hsl(' + h + ', 52%, 38%)', '#FFFFFF'];
  };
  var teamColor = function (slug, abb) { return (COLORS[slug] && COLORS[slug][abb]) || hashColor(String(abb || '')); };
  var colorVar = function (slug, abb) { var x = teamColor(slug, abb); return x[0] + ';--tx:' + x[1]; };
  var ours = function (logo) { return /^img\//.test(logo || ''); };
  /* Our pictures are served by the tools. The tools' own pages use '/'; the public site sets LDLook.imgBase to the address of the tools. */
  var logoSrc = function (logo, small) { return ours(logo) ? (root.LDLook.imgBase || '/') + logo + (small ? '.s' : '') : LOGO_BASE + logo; };
  /* The logo of a league in a span: a class of the page CSS (.lg-logo-<key>), or one of our pictures. */
  var logoSpan = function (cls, logo, big) { return '<span class="' + cls + (ours(logo) ? '" style="background-image:url(' + esc(logoSrc(logo, !big)) + ')"' : ' lg-logo-' + esc(logo) + '"') + ' aria-hidden="true"></span>'; };
  /* One of our logos has no square behind it (class crest-own): it is whole and transparent. */
  function crest(team, slug, size) {
    var abb = team ? team.abb : '?', own = !!team && ours(team.logo);
    var logo = team && team.logo ? '<img src="' + esc(logoSrc(team.logo, size !== 'lg')) + '" alt="" loading="lazy" decoding="async">' : '';
    return '<span class="crest' + (size ? ' crest-' + size : '') + (own ? ' crest-own' : '') + '" style="--tc:' + colorVar(slug, abb) + '"><span aria-hidden="true">' + esc(abb) + '</span>' + logo + '</span>';
  }
  /* A team chip (its code in its colours). With a link or without: the same look everywhere (class "tchip"). */
  function abbLink(team, slug, href) {
    var attrs = ' class="tchip" style="--tc:' + colorVar(slug, team.abb) + '" title="' + esc(team.name || team.abb) + '"';
    return href ? '<a href="' + esc(href) + '"' + attrs + '>' + esc(team.abb) + '</a>' : '<span' + attrs + '>' + esc(team.abb) + '</span>';
  }
  /* League badge: the league (logo or dot, short name in its theme) and, inside it, the teams of this context.
   * The league part opens the league IN THE CURRENT CONTEXT (on a person: that person's page in the league;
   * elsewhere: the league home). The team chips inside always open the team pages.
   *   league = { slug, short, name, theme, logo? (logo key: the page CSS has .lg-logo-<key>, defined once by build.mjs) }
   *   o = { href, title, theme (theme to use, 'default' when themes are off), teams: [{ abb, name, href }], extra (text after the name), size: '' | 'lg' } */
  function leagueBadge(league, o) {
    o = o || {};
    /* The logo is a CSS class, not an inline image: a list can hold hundreds of badges. */
    var mark = league.logo ? logoSpan('lgb-mk', league.logo) : '<i aria-hidden="true"></i>';
    var inner = mark + '<b>' + esc(league.short) + '</b>' + (o.extra ? '<span>' + esc(o.extra) + '</span>' : '');
    var head = o.href ? '<a class="lgb-l" href="' + esc(o.href) + '" title="' + esc(o.title || league.name) + '">' + inner + '</a>' : '<span class="lgb-l" title="' + esc(o.title || league.name) + '">' + inner + '</span>';
    var teams = (o.teams || []).map(function (tm) { return abbLink(tm, league.slug, tm.href); }).join('');
    return '<span class="lgb' + (o.size ? ' lgb-' + o.size : '') + '" data-t="' + esc(o.theme || league.theme || 'default') + '">' + head + (teams ? '<span class="abbs">' + teams + '</span>' : '') + '</span>';
  }
  /* ---- page frame: the same header and closing band on every page (league, section, entry) ---- */
  var mark = function (logo) { return logo ? logoSpan('mk', logo) : '<span class="mk dot" aria-hidden="true"></span>'; };
  var STRIPES = '<span><i></i><i></i><i></i></span>';
  /* League menu. o = { label, small, logo (logo key), title, groups: [{ name, links: [{ href, label, logo, theme, on }] }] } */
  function switcher(o) {
    return '<details class="lgsw"><summary aria-label="' + esc(o.title + ' : ' + o.label) + '">' + (o.logo ? mark(o.logo) : '') + '<span><b>' + esc(o.label) + '</b><small>' + esc(o.small || '') + '</small></span></summary><div class="lgsw-m">' +
      o.groups.map(function (g) {
        return '<div>' + (g.name ? '<p class="lab">' + esc(g.name) + '</p>' : '') + g.links.map(function (l) {
          return '<a href="' + esc(l.href) + '"' + (l.theme ? ' data-t="' + esc(l.theme) + '"' : '') + (l.on ? ' aria-current="page"' : '') + '>' + (l.theme ? mark(l.logo) : '') + '<span>' + esc(l.label) + '</span></a>';
        }).join('') + '</div>';
      }).join('') + '</div></details>';
  }
  /* o = { home (href of the wordmark), homeLabel, switcher, nav, end }: html parts. The wordmark is the CSS class "wm" (build.mjs). */
  function headBar(o) {
    return '<div class="hd"><div class="hd-st" aria-hidden="true">' + STRIPES + '</div><div class="hd-in"><a class="wm" href="' + esc(o.home) + '" aria-label="LDHML, ' + esc(o.homeLabel) + '"></a>' +
      (o.switcher || '') + (o.nav || '') + (o.end ? '<div class="hd-end">' + o.end + '</div>' : '') + '</div></div><div class="slant" aria-hidden="true"><i></i><i></i><i></i></div>';
  }
  function band(title, sub) {
    return '<div class="st" aria-hidden="true">' + STRIPES + STRIPES + '</div><h2 class="ph"><span>' + esc(title) + '</span></h2><p>' + esc(sub) + '</p>';
  }
  /* A click outside the open league menu closes it. el: the clicked element (null: close always). */
  function closeSwitchers(el) {
    Array.prototype.forEach.call(document.querySelectorAll('.lgsw[open]'), function (d) { if (!el || !d.contains(el)) d.removeAttribute('open'); });
  }
  root.LDLook = { headBar: headBar, switcher: switcher, band: band, closeSwitchers: closeSwitchers, LOGO_BASE: LOGO_BASE, teamColor: teamColor, colorVar: colorVar, logoSrc: logoSrc, logoSpan: logoSpan, crest: crest, abbLink: abbLink, leagueBadge: leagueBadge };
})(typeof window !== 'undefined' ? window : globalThis);
