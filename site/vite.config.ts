import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { iconsTogether } from "./scripts/icons-together";
import { skins } from "./scripts/skins";
import { stylesAhead } from "./scripts/styles-ahead";

export default defineConfig({
  plugins: [react(), stylesAhead(), skins()],
  build: {
    target: "es2020",
    assetsInlineLimit: 0,
    // (a browser from before 2023 fetches a page's files one after the other instead of together: it can do without the
    // half kilobyte that everybody else would download for it)
    modulePreload: { polyfill: false },
    // (read by scripts/postbuild.ts, which takes it out of dist again)
    manifest: true,
    rollupOptions: { output: { manualChunks: iconsTogether(), onlyExplicitManualChunks: true } },
  },
  server: {
    // 到此一游 lives at changle.ca/trip (games/been-there in the changle-ca repository). Run it
    // locally with `npx wrangler dev --port 8799` there and the site's /trip reaches it here too.
    // 随便 lives at changle.ca/eat the same way (tools/suibian): `npx wrangler dev --port 8798` there.
    // 藏在人群里 lives at changle.ca/hide (games/hide-crowd): `npx wrangler dev --port 8797` there
    // (HIDE_DEV_PORT picks another port).
    // 约时间 lives at changle.ca/when (tools/when): `npx wrangler dev --port 8796` there.
    // 跟一单 lives at changle.ca/tuan (tools/tuan): `npm run dev` there (port 8795).
    // 两清 keeps its ledgers on a server at changle.ca/split/api (tools/split): `npm run dev` there
    // (port 8794). Its pages at /split are this site's own, so only /split/api goes across.
    proxy: {
      "/trip": { target: "http://127.0.0.1:8799", ws: true, changeOrigin: false },
      "/eat": { target: "http://127.0.0.1:8798", ws: true, changeOrigin: false },
      "/when": { target: "http://127.0.0.1:8796", ws: true, changeOrigin: false },
      "/tuan": { target: "http://127.0.0.1:8795", changeOrigin: false },
      "/split/api": { target: "http://127.0.0.1:8794", ws: true, changeOrigin: false },
      "/hide": { target: `http://127.0.0.1:${process.env.HIDE_DEV_PORT ?? 8797}`, ws: true, changeOrigin: false },
      "/party": { target: "http://127.0.0.1:8793", ws: true, changeOrigin: false },
      "/hang-on": { target: "http://127.0.0.1:8792", ws: true, changeOrigin: false },
    },
  },
});
