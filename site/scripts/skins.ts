import { readFileSync } from "node:fs";
import { transform } from "esbuild";
import type { Plugin } from "vite";

const SKIN = "src/styles/xmas.css";

/**
 * The Christmas skin is a stylesheet of its own, asked for by a script in index.html on the days it's worn (the
 * everyday first download has none of it). A build gives it a name with what's in it, as Vite does every other file,
 * and writes that name into the page.
 */
export function skins(): Plugin {
  let ref = "";
  return {
    name: "skins",
    apply: "build",
    async buildStart() {
      const { code } = await transform(readFileSync(SKIN, "utf8"), { loader: "css", minify: true, target: ["safari15.4", "chrome105"] });
      ref = this.emitFile({ type: "asset", name: "xmas.css", source: code });
    },
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle, path }) {
        // (the page of components, ui-preview.html, wears none)
        if (path !== "/index.html") return html;
        const file = Object.values(bundle ?? {}).find((f) => f.type === "asset" && f.names.includes("xmas.css"))?.fileName;
        if (!ref || !file || !html.includes(`/${SKIN}`)) throw new Error("skins: index.html doesn't ask for the skin any more, or there is none");
        return html.replace(`/${SKIN}`, `/${file}`);
      },
    },
  };
}
