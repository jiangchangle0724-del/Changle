import { readFileSync } from "node:fs";
import { transform } from "esbuild";
import type { Plugin } from "vite";
import type { Skin } from "../src/shared/season";

const SKINS: Skin[] = ["xmas", "newyear", "cny"];
const sheet = (skin: Skin) => `src/styles/${skin}.css`;
// (not just cny.css: the page of the day itself has one of those)
const called = (skin: Skin) => `skin-${skin}.css`;
/** each opens with how it's worn, whichever it is */
const FRAME = '@import "./skin.css";';

/**
 * A feast's skin is a stylesheet of its own, asked for by a script in index.html on the days it's worn (the everyday
 * first download has none of it). A build gives each a name with what's in it, as Vite does every other file, and
 * writes those names into the page.
 */
export function skins(): Plugin {
  return {
    name: "skins",
    apply: "build",
    async buildStart() {
      for (const skin of SKINS) {
        const css = readFileSync(sheet(skin), "utf8");
        if (!css.startsWith(FRAME)) throw new Error(`skins: ${sheet(skin)} doesn't open with ${FRAME}`);
        const { code } = await transform(css.replace(FRAME, () => readFileSync("src/styles/skin.css", "utf8")), { loader: "css", minify: true, target: ["safari15.4", "chrome105"] });
        this.emitFile({ type: "asset", name: called(skin), source: code });
      }
    },
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle, path }) {
        // (the page of components, ui-preview.html, wears none)
        if (path !== "/index.html") return html;
        for (const skin of SKINS) {
          const file = Object.values(bundle ?? {}).find((f) => f.type === "asset" && f.names.includes(called(skin)))?.fileName;
          if (!file || !html.includes(`"/${sheet(skin)}"`)) throw new Error(`skins: index.html doesn't ask for ${sheet(skin)} any more, or there is none`);
          html = html.replace(`"/${sheet(skin)}"`, `"/${file}"`);
        }
        return html;
      },
    },
  };
}
