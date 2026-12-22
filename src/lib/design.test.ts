import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { COLOR_NAMES, confettiColors, NEW_COLOR } from "./palette";
import { PAGE_COLOR } from "./theme";
import { bundleCss, contrast, tokensCss, valueIn, type Tokens } from "./tokens";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const tokens = JSON.parse(read("../../design/tokens.json")) as Tokens;
const themes = tokens.color.themes.map((t) => t.id);
const color = (name: string, theme: string) => {
  const t = tokens.color.tokens.find((x) => x.name === name);
  assert.ok(t, `no color called ${name}`);
  return valueIn(t, theme);
};

test("tokens.css is what design/tokens.json makes (npm run design)", () => {
  assert.equal(read("../app/tokens.css"), tokensCss(tokens));
});

test("every color has a dark and a light value", () => {
  assert.deepEqual(themes, ["dark", "light"]);
  for (const t of tokens.color.tokens) for (const id of themes) assert.ok(typeof t.value === "object" && t.value[id], `${t.name} in ${id}`);
});

test("text reads well on the page and on a popup, in both themes (4.5:1)", () => {
  const text = ["ink", "muted", ...COLOR_NAMES.map((_, i) => `habit-${i}`)];
  for (const theme of themes) {
    for (const on of ["page", "popup"]) {
      for (const name of text) {
        const r = contrast(color(name, theme), color(on, theme));
        assert.ok(r >= 4.5, `${name} on ${on}, ${theme}: ${r.toFixed(2)}`);
      }
    }
    assert.ok(contrast(color("danger", theme), color("popup", theme)) >= 4.5, `danger, ${theme}`);
    assert.ok(contrast(color("on-toast", theme), color("toast", theme)) >= 4.5, `toast, ${theme}`);
  }
});

test("outlines and icons stand out enough, in both themes (3:1)", () => {
  for (const theme of themes) {
    for (const name of ["field", "lock"]) {
      for (const on of ["page", "popup"]) {
        const r = contrast(color(name, theme), color(on, theme));
        assert.ok(r >= 3, `${name} on ${on}, ${theme}: ${r.toFixed(2)}`);
      }
    }
  }
});

test("confetti is in the habits' bright colors, and never black, white, grey or brown", () => {
  assert.deepEqual(confettiColors([7, 7, NEW_COLOR, 2]), [7, 2]);
  for (const dull of [[], [NEW_COLOR], [NEW_COLOR, 18, 19, 16]]) assert.deepEqual(confettiColors(dull).map((c) => COLOR_NAMES[c]), ["green", "orange", "cyan", "purple"]);
});

test("the phone's status bar gets the page's own color", () => {
  for (const theme of ["dark", "light"] as const) assert.equal(PAGE_COLOR[theme], color("page", theme));
});

test("the stylesheet uses only colors from the tokens", () => {
  const css = read("../app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\("[^"]*"\)/g, "");
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? [], []);
  const known = new Set([...tokensCss(tokens).matchAll(/--([\w-]+):/g)].map((x) => x[1]));
  // Set by the app itself: a habit's color, a mark's shape, the space a popup keeps free, and a calendar square.
  for (const own of ["hc", "m", "kb", "above", "under", "sq"]) known.add(own);
  const unknown = [...css.matchAll(/var\(--([\w-]+)/g)].map((x) => x[1]).filter((name) => !known.has(name));
  assert.deepEqual(unknown, []);
});

// The pictures of each component in Claude Design are plain HTML, so nothing else would notice when
// the app's styles move on without them.
test("the design system's previews use only styles the app has, and every one has its rules", () => {
  const css = bundleCss(tokens, read("../app/globals.css"));
  const has = new Set([...`${css}${tokensCss(tokens)}`.matchAll(/\.(-?[a-z][\w-]*)/gi)].map((x) => x[1]));
  const dir = new URL("../../design/components/", import.meta.url);
  for (const { name } of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const html = read(`../../design/components/${name}/preview.html`);
    assert.match(html.split("\n")[0], /^<!-- @dsCard .*height=\d+/, `${name}: the first line says how it's shown`);
    if (name === "Cover") continue; // the cover is a picture, with styles of its own
    const used = new Set([...html.matchAll(/class="([^"]*)"/g)].flatMap((x) => x[1].split(/\s+/).filter(Boolean)));
    assert.deepEqual([...used].filter((c) => !has.has(c)), [], `${name}: styles the app doesn't have`);
    assert.ok(read(`../../design/components/${name}/README.md`).trim(), `${name}: its rules`);
  }
});
