// The accent colour of each league. The whole site has one dark look (site/style.css); a league changes only its accents.
// One accent for every league (owner: maybe later): give every line here the same values.
//   acc / acct   : accent (shapes, chosen buttons) and the same colour for text on the dark background
//   acc2 / acc2t : second accent (section titles, frames, tags) and its text colour
// The stripes of the header and of the closing band are always pink, white and cyan (the Dek Mixte brand).
const PINK = ['#FF2D87', '#FF5CA8'], CYAN = ['#22C3F3', '#7FDBFF'];
const accents = (a, b) => ({ acc: a[0], acct: a[1], acc2: b[0], acc2t: b[1] });
export const THEMES = {
  default: accents(PINK, CYAN),                    // entry page, section pages
  retro: accents(PINK, CYAN),
  vintage: accents(CYAN, PINK),
  draft: accents(['#FF8A1F', '#FFA552'], CYAN),
  ice: accents(['#4D9BFF', '#86BBFF'], PINK),      // 3 vs 3 A: blue
  asphalt: accents(['#C9CDE0', '#DDE0EE'], PINK),  // 3 vs 3 B: silver
  pitch: accents(['#A97BFF', '#C3A2FF'], CYAN),    // 4 vs 4 B: violet
  mint: accents(['#2FD6A0', '#74E8C3'], PINK),     // free: a new league (tools/src/leagues.js)
  coral: accents(['#FF6B57', '#FF9A8B'], CYAN)     // free
};

const tokens = (o) => Object.entries(o).map(([k, v]) => `--${k}: ${v};`).join(' ');

// :root[data-league] colours a whole page; [data-t] colours one block (a league card, a league badge) on a page of another league.
export const themeCss = () => Object.entries(THEMES).map(([name, th]) => `:root[data-league="${name}"] { ${tokens(th)} }`).join('\n') + '\n';
export const cardCss = () => Object.entries(THEMES).map(([name, th]) => `[data-t="${name}"] { ${tokens(th)} }`).join('\n') + '\n';
