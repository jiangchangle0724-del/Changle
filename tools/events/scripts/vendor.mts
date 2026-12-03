// Writes src/vendor/leaflet.ts from node_modules/leaflet/dist (npm run vendor), after Leaflet's
// version changes in package.json: the map's library, served by the Worker itself (src/worker.ts)
// rather than from another site. tests/map.test.ts checks the copy matches the package.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dist = (f: string) => fileURLToPath(new URL(`../node_modules/leaflet/dist/${f}`, import.meta.url));
const { version } = JSON.parse(readFileSync(fileURLToPath(new URL("../node_modules/leaflet/package.json", import.meta.url)), "utf8")) as { version: string };
const out = `// Leaflet ${version} (BSD-2-Clause, https://leafletjs.com, (c) 2010-2023 Vladimir Agafonkin, (c) 2010-2011
// CloudMade): the map's library (src/page.ts), served at /go/assets/leaflet-${version}.js and .css.
// Made by \`npm run vendor\` (scripts/vendor.mts) from node_modules/leaflet/dist: don't edit by hand.
export const LEAFLET_VERSION = ${JSON.stringify(version)};
export const LEAFLET_JS = ${JSON.stringify(readFileSync(dist("leaflet.js"), "utf8"))};
export const LEAFLET_CSS = ${JSON.stringify(readFileSync(dist("leaflet.css"), "utf8"))};
`;
writeFileSync(fileURLToPath(new URL("../src/vendor/leaflet.ts", import.meta.url)), out);
console.log(`src/vendor/leaflet.ts: Leaflet ${version}, ${out.length} characters`);
