/**
 * Visual theme. 'pastel' is the approved Fresh Pastel look (the default). 'bento' is the Apple Keynote-style alternative.
 * Both use the same pages, copy and code; only the design tokens in src/index.css differ.
 *   - VITE_THEME=bento in the environment makes Bento the default for every visitor (set it in Netlify; no code change).
 *   - ?theme=pastel or ?theme=bento on any URL shows that look for that visit, for review.
 */
export type Theme = 'pastel' | 'bento';
const THEMES: Theme[] = ['pastel', 'bento'];

export function defaultTheme(): Theme {
  return (import.meta.env.VITE_THEME as string | undefined) === 'bento' ? 'bento' : 'pastel';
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
