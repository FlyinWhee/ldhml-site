/* How teams look, on every page (league pages, section pages, entry page). Read docs/presentation.md first.
 *
 * One file, so a team has the same colour, the same badge and the same name everywhere.
 * It runs in the browser (inlined by build.mjs into every page). ES5, returns HTML strings (only closeSwitchers touches the page).
 *   LDLook.teamColor(slug, abb)    [colour, ink]: the ink is the text colour on top of the team colour
 *   LDLook.colorVar(slug, abb)     value for style="--tc:..." (sets --tc and --tx together)
 *   LDLook.crest(team, slug, size) team badge: the team colour with the code, and the team logo on top when it loads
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
      MAS: ['#3162E0', '#FFFFFF'],  // Masters of the Universe: royal blue
      TMN: ['#2FA84F', '#FFFFFF'],  // TMNT: green
      TRA: ['#EA4A2B', '#FFFFFF'],  // Transformers: Autobot red-orange
      TOP: ['#66748A', '#FFFFFF']   // Top Gun: steel silver
    }
  };
  /* Leagues without artwork colours: a stable colour made from the team code. */
  var hashColor = function (abb) {
    var h = 0, i;
    for (i = 0; i < abb.length; i++) h = (h * 31 + abb.charCodeAt(i)) % 360;
    return ['hsl(' + h + ', 52%, 38%)', '#FFFFFF'];
  };
  var teamColor = function (slug, abb) { return (COLORS[slug] && COLORS[slug][abb]) || hashColor(String(abb || '')); };
  var colorVar = function (slug, abb) { var x = teamColor(slug, abb); return x[0] + ';--tx:' + x[1]; };
  function crest(team, slug, size) {
    var abb = team ? team.abb : '?';
    var logo = team && team.logo ? '<img src="' + LOGO_BASE + esc(team.logo) + '" alt="" loading="lazy" decoding="async">' : '';
    return '<span class="crest' + (size ? ' crest-' + size : '') + '" style="--tc:' + colorVar(slug, abb) + '"><span aria-hidden="true">' + esc(abb) + '</span>' + logo + '</span>';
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
    var mark = league.logo ? '<span class="lgb-mk lg-logo-' + esc(league.logo) + '" aria-hidden="true"></span>' : '<i aria-hidden="true"></i>';
    var inner = mark + '<b>' + esc(league.short) + '</b>' + (o.extra ? '<span>' + esc(o.extra) + '</span>' : '');
    var head = o.href ? '<a class="lgb-l" href="' + esc(o.href) + '" title="' + esc(o.title || league.name) + '">' + inner + '</a>' : '<span class="lgb-l" title="' + esc(o.title || league.name) + '">' + inner + '</span>';
    var teams = (o.teams || []).map(function (tm) { return abbLink(tm, league.slug, tm.href); }).join('');
    return '<span class="lgb' + (o.size ? ' lgb-' + o.size : '') + '" data-t="' + esc(o.theme || league.theme || 'default') + '">' + head + (teams ? '<span class="abbs">' + teams + '</span>' : '') + '</span>';
  }
  /* ---- page frame: the same header and closing band on every page (league, section, entry) ---- */
  var mark = function (logo) { return logo ? '<span class="mk lg-logo-' + esc(logo) + '" aria-hidden="true"></span>' : '<span class="mk dot" aria-hidden="true"></span>'; };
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
  root.LDLook = { headBar: headBar, switcher: switcher, band: band, closeSwitchers: closeSwitchers, LOGO_BASE: LOGO_BASE, teamColor: teamColor, colorVar: colorVar, crest: crest, abbLink: abbLink, leagueBadge: leagueBadge };
})(typeof window !== 'undefined' ? window : globalThis);
