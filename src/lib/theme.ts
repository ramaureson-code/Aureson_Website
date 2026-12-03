/**
 * Visual theme. All looks use the same pages, copy and code; the design tokens and surfaces in src/index.css differ.
 *   - 'studio' (default): matches the client's reference site aureson.netlify.app. Manrope + DM Sans, warm off-white,
 *     brick red, flat surfaces, square-ish buttons.
 *   - 'pastel': the Fresh Pastel look of the first version.
 *   - 'bento': the Apple Keynote-style alternative.
 * VITE_THEME=pastel|bento|studio picks the default for every visitor (set it in Netlify; no code change).
 * ?theme=studio|pastel|bento on any URL shows that look for that visit, for review.
 */
export type Theme = 'studio' | 'pastel' | 'bento';
const THEMES: Theme[] = ['studio', 'pastel', 'bento'];

export function defaultTheme(): Theme {
  const v = import.meta.env.VITE_THEME as string | undefined;
  return THEMES.includes(v as Theme) ? (v as Theme) : 'studio';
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
