// Keeps the app and its design system (design/, shown in Claude Design) the same. Run it with: npm run design
//   design/tokens.json  → src/app/tokens.css              what the app reads
//   src/app/globals.css → design/components/bundle.css    what the design system's previews read
import { readFileSync, writeFileSync } from "node:fs";
import { bundleCss, tokensCss } from "../src/lib/tokens";

const file = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) => readFileSync(file(path), "utf8");
const tokens = JSON.parse(read("design/tokens.json"));

writeFileSync(file("src/app/tokens.css"), tokensCss(tokens));
writeFileSync(file("design/components/bundle.css"), bundleCss(tokens, read("src/app/globals.css")));
console.log("The app and the design system match.");
