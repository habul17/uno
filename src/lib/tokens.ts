// Turns design/tokens.json (the one place Uno's colors, text sizes, spaces and corners live) into
// CSS. The same file is what Claude Design shows, laid out the way it reads it, so the app and the
// design system can't drift apart. Run it with: npm run design

type Token = { name: string; value: string | Record<string, string>; usage?: string };
type Style = { name: string; fontSize: string; lineHeight: number | string; fontWeight: number; usage?: string };
export type Tokens = {
  name: string;
  color: { themes: { id: string; name: string }[]; tokens: Token[] };
  type: { families: Record<string, string>; groups: { family: string; styles: Style[] }[] };
  spacing: { tokens: Token[] };
  radius: { tokens: Token[] };
  shadow: { tokens: Token[] };
};

// A token's value in a theme. One value for all themes is allowed.
export function valueIn(t: Token, theme: string): string {
  if (typeof t.value === "string") return t.value;
  const v = t.value[theme] ?? Object.values(t.value)[0];
  if (!v) throw new Error(`${t.name} has no value`);
  return v;
}

export function tokensCss(tokens: Tokens): string {
  const [first, ...others] = tokens.color.themes.map((t) => t.id);
  const themed = [...tokens.color.tokens, ...tokens.shadow.tokens];
  const vars = (theme: string) => `color-scheme:${theme};${themed.map((t) => `--${t.name}:${valueIn(t, theme)}`).join(";")}`;
  const plain = [...tokens.spacing.tokens, ...tokens.radius.tokens].map((t) => `--${t.name}:${valueIn(t, first)}`);
  const fonts = Object.entries(tokens.type.families).map(([key, stack]) => `--font-${key}:${stack}`);
  return [
    `/* ${tokens.name} — generated from design/tokens.json by "npm run design". Change that file, not this one. */`,
    `:root,[data-theme="${first}"]{${vars(first)}}`,
    ...others.map((id) => `[data-theme="${id}"]{${vars(id)}}`),
    // "System": the phone's own setting picks the theme.
    ...others.map((id) => `@media (prefers-color-scheme:${id}){[data-theme="system"]{${vars(id)}}}`),
    `:root{${[...plain, ...fonts].join(";")}}`,
    ...tokens.type.groups.flatMap((g) =>
      g.styles.map((s) => `.${s.name}{font-family:var(--font-${g.family});font-size:${s.fontSize};line-height:${s.lineHeight};font-weight:${s.fontWeight}}`),
    ),
    "",
  ].join("\n");
}

// The app's own styles for the design system's previews. Claude Design brings the tokens itself, so
// only what tokens can't say is added: which theme is dark. What's about the whole page stays out.
export function bundleCss(tokens: Tokens, globals: string): string {
  const [first, ...others] = tokens.color.themes.map((t) => t.id);
  const swap = (css: string, from: RegExp, to: string) => {
    if (!from.test(css)) throw new Error(`globals.css has no ${from}`);
    return css.replace(from, to);
  };
  const top = [
    `/* ${tokens.name}. Made from src/app/globals.css by "npm run design". Change that file, not this one. */`,
    `:root,[data-theme="${first}"]{color-scheme:${first}}`,
    ...others.map((id) => `[data-theme="${id}"]{color-scheme:${id}}`),
    "",
  ].join("\n");
  return swap(swap(globals, /^@import "\.\/tokens\.css";\n/, top), /^html\{scrollbar-gutter:stable\}.*\n/m, "");
}

// How well one color reads on another (WCAG): 1 is invisible, 21 is black on white.
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
