import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { buildSync } from "esbuild";
import { defineConfig } from "vitest/config";

// The tests run inside the Workers runtime with a local D1, set up from wrangler.jsonc. The rooms
// server this Worker asks about sign-ins and sends mail through (the ROOMS and MAIL bindings) is a
// stand-in, tests/rooms/worker.ts, made into one script here.
const rooms = buildSync({ entryPoints: ["tests/rooms/worker.ts"], bundle: true, format: "esm", target: "es2022", external: ["cloudflare:workers"], write: false }).outputFiles[0].text;

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // (PUSH_SINK: the stand-in's push service, which the Worker sends pushes to in the tests: src/server/push.ts)
      miniflare: { serviceBindings: { PUSH_SINK: "changle-rooms" }, workers: [{ name: "changle-rooms", modules: true, script: rooms, compatibilityDate: "2026-10-26" }] },
    }),
  ],
  // (the API tests run whole flows against a local D1; on CI's shared runners a few take longer than
  // vitest's default 5 seconds now and then, which failed good PRs: 2026-12-13)
  test: { include: ["tests/*.test.ts"], testTimeout: 20_000 },
});
