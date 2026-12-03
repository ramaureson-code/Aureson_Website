/**
 * Visual theme. All looks use the same pages, copy and code; the design tokens and surfaces differ.
 *   - 'sport' (default): bold sportswear. Near-black and warm white, signal red, condensed uppercase headlines,
 *     big photography, strong motion. Tokens and overrides live in src/sport.css.
 *   - 'studio': the quiet off-white look of the first reference (Manrope + DM Sans, brick red).
 *   - 'pastel': the Fresh Pastel look of the first version.
 *   - 'bento': the Apple Keynote-style alternative.
 * VITE_SITE_THEME=sport|studio|pastel|bento picks the default for every visitor (set it in Netlify; no code change).
 *   (The variable used to be called VITE_THEME. It was renamed when "sport" became the default, so an old
 *   VITE_THEME=studio left in .env or in Netlify cannot hold the site on the old look.)
 * ?theme=sport|studio|pastel|bento on any URL shows that look for that visit, for review.
 */
export type Theme = 'sport' | 'studio' | 'pastel' | 'bento';
const THEMES: Theme[] = ['sport', 'studio', 'pastel', 'bento'];

export function defaultTheme(): Theme {
  const v = import.meta.env.VITE_SITE_THEME as string | undefined;
  return THEMES.includes(v as Theme) ? (v as Theme) : 'sport';
}

export function currentTheme(): Theme {
  try {
    const q = new URLSearchParams(window.location.search).get('theme') as Theme | null;
    if (q && THEMES.includes(q)) return q;
  } catch { /* no URL access: use the default */ }
  return defaultTheme();
}

export function applyTheme(t: Theme = currentTheme()): void {
  document.documentElement.dataset.theme = t;
}

applyTheme();
