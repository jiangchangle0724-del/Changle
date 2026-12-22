import type { Plugin } from "vite";

/**
 * Safari draws nothing new on a page while a stylesheet added to that page is on its way: whatever isn't there
 * yet waits for it (WebKit; seen on an iPhone, 2026-12-22). Vite adds one for every part that loads
 * later, so on a slow line the home page's table stood empty and names went missing until the file
 * had come. Here the file is fetched first, and the stylesheet goes on the page once it's here: in no
 * time, and in the same order.
 *
 * It is Vite's own helper with three places changed. A Vite that words it differently stops the
 * build here, so that this can't quietly stop working.
 */
const CHANGES: [from: RegExp, to: string][] = [
  // (someone else asking for the same file waits for it too, instead of going on without)
  [/if \(dep in seen\) return;/, "if (dep in seen) return seen[dep];"],
  [/link\.rel = isCss \? "stylesheet" : scriptRel;\s*if \(!isCss\) link\.as = "script";/, 'link.rel = isCss ? "preload" : scriptRel; link.as = isCss ? "style" : "script";'],
  [
    /if \(isCss\) return new Promise\(\(res, rej\) => \{\s*link\.addEventListener\("load", res\);\s*link\.addEventListener\("error", \(\) => rej\((.+?)\)\);\s*\}\);/,
    `if (isCss) return seen[dep] = new Promise((res, rej) => {
      link.onload = link.onerror = () => {
        const sheet = document.createElement("link");
        sheet.rel = "stylesheet";
        sheet.crossOrigin = "";
        sheet.href = dep;
        if (cspNonce) sheet.setAttribute("nonce", cspNonce);
        sheet.onload = () => { link.remove(); res(); };
        sheet.onerror = () => rej($1);
        link.before(sheet);
      };
    });`,
  ],
];

export const stylesAhead = (): Plugin => ({
  name: "styles-ahead",
  apply: "build",
  transform(code, id) {
    if (!id.includes("vite/preload-helper")) return null;
    for (const [from, to] of CHANGES) {
      if (!from.test(code)) this.error(`styles-ahead: Vite's preload helper has changed (${from}); see scripts/styles-ahead.ts`);
      code = code.replace(from, to);
    }
    return { code, map: null };
  },
});
