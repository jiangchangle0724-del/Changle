import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * 小红书 mini-tool builds (docs/briefs/muse.md). The mini-tool container runs an offline page from a ZIP:
 * index.html at the root, classic scripts from the package only (no inline script, no eval, no
 * network), images and fonts as files. So each tool builds to one IIFE `app.js` and one `style.css`
 * at the root, with no web fonts (library builds inline assets as base64, unless each is asked for with
 * `?no-inline`, as the pictures are); `localStorage` points at
 * memory (src/xhs/memory.ts). `npm run xhs` builds and packs.
 * XHS_TOOL picks the tool: src/xhs/<tool>.tsx, xhs/<tool>/index.html.
 */
const tool = process.env.XHS_TOOL ?? "price";

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  // the package can be opened from any folder: what it loads is beside it
  base: "./",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    localStorage: "globalThis.__xhsMemory",
  },
  build: {
    outDir: `dist-xhs/${tool}`,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    lib: {
      entry: `src/xhs/${tool}.tsx`,
      formats: ["iife"],
      name: "ChangleMiniTool",
      fileName: () => "app.js",
      cssFileName: "style",
    },
    rollupOptions: { output: { assetFileNames: (a) => (a.names?.[0]?.endsWith(".css") ? "style.css" : "assets/[name][extname]") } },
  },
});
