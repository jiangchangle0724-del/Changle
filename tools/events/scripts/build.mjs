// What the phone downloads, put in dist/client/go/a (served at changle.ca/go/a by Cloudflare itself,
// without asking the Worker):
//   app-<hash>.js     the page's script (src/client/app.ts)
//   weekly-<hash>.js  the weekend's pictures to post, drawn (src/client/weekly.ts)
//   plain-<hash>.js   what a page without the app's script has instead (src/client/plain.ts)
//   c-<hash>.js       what's loaded only when it's wanted: sharing with its poster, the map
//   v1/               the pictures and the numerals' font (assets/v1; drawn in art/)
// A script's name is what's in it, and the pages read it from dist/names.json (src/hub.ts): a new page
// asked for while a deploy is still going round finds its own script or none, never the last one's, and
// a deploy that doesn't change it costs nobody a download. A set of pictures has its number in its
// address. So all of it can be kept for a year.
// wrangler runs this before `wrangler dev` and `wrangler deploy` (build.command in wrangler.jsonc); the
// tests and the type check run it too, as the Worker's settings name the folder.
import * as esbuild from "esbuild";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { basename } from "node:path";

const out = "dist/client";
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/go/a`, { recursive: true });
await cp("assets/v1", `${out}/go/a/v1`, { recursive: true });
await writeFile(`${out}/_headers`, "/go/a/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n");
const options = {
  outdir: `${out}/go/a`,
  entryNames: "[name]-[hash]",
  chunkNames: "c-[hash]",
  bundle: true,
  format: "esm",
  minify: !process.env.PLAIN,
  target: ["es2022", "safari16", "chrome108", "firefox115"],
  legalComments: "none",
  metafile: true,
  tsconfig: "tsconfig.client.json",
};
const { metafile } = await esbuild.build({ ...options, entryPoints: { app: "src/client/app.ts", weekly: "src/client/weekly.ts" }, splitting: true });
// (by itself: shared out, it would cost the app's page a file more to wait for)
const { metafile: beside } = await esbuild.build({ ...options, entryPoints: { plain: "src/client/plain.ts" } });
Object.assign(metafile.outputs, beside.outputs);
for (const [file, o] of Object.entries(metafile.outputs)) console.log(`${file.replace(`${out}/`, "/")}  ${(o.bytes / 1024).toFixed(1)} KB`);
// The first script must stay small on a phone; what only the Worker needs must stay out of it.
const made = (entry) => Object.entries(metafile.outputs).find(([, o]) => o.entryPoint === entry);
const [file, app] = made("src/client/app.ts");
if (app.bytes > 92_000) throw new Error(`the page's script is ${app.bytes} bytes: load something later instead`);
await writeFile("dist/names.json", JSON.stringify({ app: basename(file), weekly: basename(made("src/client/weekly.ts")[0]), plain: basename(made("src/client/plain.ts")[0]) }));
for (const from of Object.values(metafile.outputs).flatMap((o) => Object.keys(o.inputs))) if (/src\/(sources|hub|store|run)\.ts$/.test(from)) throw new Error(`${from} is the Worker's, not the phone's`);
