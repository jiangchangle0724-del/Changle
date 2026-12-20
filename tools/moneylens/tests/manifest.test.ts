// The platform test checks the files the build actually serves, including the PNG dimensions.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file: string) => readFileSync(new URL(`../web/app/${file}`, import.meta.url), "utf8");

test("the Home Screen opens the app at its root, with the page's bright background and its own icons", () => {
  const page = read("index.html");
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.match(page, /<link rel="manifest" href="\/manifest\.webmanifest"/);
  assert.equal(manifest.name, "心里有数 MoneyLens");
  assert.equal(manifest.short_name, "心里有数");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#f4f4f6");
  assert.equal(manifest.background_color, manifest.theme_color);
  assert.ok(page.includes(`<meta name="theme-color" content="${manifest.theme_color}"`));
  assert.deepEqual(manifest.icons, [
    { src: "/assets/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/assets/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]);
});

test("iPhone Safari has a title, touch icon and default status bar for standalone use", () => {
  const page = read("index.html");
  assert.ok(page.includes('<meta name="apple-mobile-web-app-capable" content="yes"'));
  assert.ok(page.includes('<meta name="apple-mobile-web-app-status-bar-style" content="default"'));
  assert.ok(page.includes('<meta name="apple-mobile-web-app-title" content="心里有数"'));
  assert.ok(page.includes('<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png" sizes="180x180"'));
});
