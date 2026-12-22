// Light, dark, or whatever the phone is set to. The pick lives in a cookie on this device, so the
// server draws the page in the right colors from the start: no flash of the wrong theme.
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

// Dark until something else is picked: what Uno always looked like.
const DEFAULT_THEME: Theme = "dark";
export const THEME_COOKIE = "theme";

// The page's color in each theme (design/tokens.json, "page"), for the phone's status bar.
export const PAGE_COLOR = { dark: "#161616", light: "#f7f7f7" } as const;

export function asTheme(value: unknown): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : DEFAULT_THEME;
}

export function themeNow(): Theme {
  return asTheme(document.documentElement.dataset.theme);
}

// Shows a theme at once and remembers it on this device for a year.
export function pickTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  const light = theme === "light" || (theme === "system" && window.matchMedia("(prefers-color-scheme: light)").matches);
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    // With "system" there can be one tag for each: each keeps its own color.
    const its = theme === "system" && meta.media ? meta.media.includes("light") : light;
    meta.content = its ? PAGE_COLOR.light : PAGE_COLOR.dark;
  }
}
