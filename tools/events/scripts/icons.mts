// Writes src/vendor/icons.ts from assets/app/*.png (npm run icons): 玩什么's icons as an app on the
// phone (src/pwa.ts), served by the Worker itself. The pictures are drawn from assets/app/icon.html
// (the site's chess piece, 玩 on a tool's amber): a headless browser's screenshot of it at each size
// (512 and 192 on night, the maskable one smaller in its safe zone, the iPhone's 180 full-bleed),
// then cut to 96 colours. Don't edit src/vendor/icons.ts by hand.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../assets/app/", import.meta.url));
const icons = Object.fromEntries(
  readdirSync(dir)
    .filter((f) => f.endsWith(".png"))
    .sort()
    .map((f) => [f, readFileSync(dir + f).toString("base64")]),
);
const out = `// 玩什么's app icons (src/pwa.ts), base64. Made by \`npm run icons\` (scripts/icons.mts) from
// assets/app/*.png: don't edit by hand.
export const ICONS: Record<string, string> = ${JSON.stringify(icons, null, 1)};
`;
writeFileSync(fileURLToPath(new URL("../src/vendor/icons.ts", import.meta.url)), out);
console.log(`src/vendor/icons.ts: ${Object.keys(icons).join(", ")}, ${out.length} characters`);
