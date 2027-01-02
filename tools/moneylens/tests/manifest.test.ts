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

test("a link to it, sent to a friend, shows a flower and says what this is: the picture is there, as large as it says", () => {
  const page = read("index.html"), said = (name: string): string | undefined => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(page)?.[1];
  assert.equal(said("og:title"), "心里有数 · MoneyLens");
  assert.equal(said("og:description"), said("description"));
  assert.match(said("description")!, /[一-鿿].*[a-z]/, "both languages");
  const picture = said("og:image")!;
  assert.match(picture, /^https:\/\/changle\.ca\/og\/[\w-]+\.jpg$/, "where changle.ca keeps such pictures");
  const bytes = readFileSync(new URL(`../../../site/public/og/${picture.split("/").at(-1)}`, import.meta.url));
  // (a JPEG says how large it is in the part that begins with FF C0 or FF C2)
  const at = bytes.findIndex((byte, i) => byte === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2));
  assert.deepEqual([bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)].map(String), [said("og:image:width"), said("og:image:height")]);
  assert.ok(bytes.length < 300_000, "small enough for every chat (some leave out a picture over 300 KB)");
});

test("no browser offers to translate it: that would send every line of somebody's money to the browser's maker", () => {
  const page = read("index.html");
  assert.match(page, /<html [^>]*translate="no"/);
  assert.match(page, /<meta name="google" content="notranslate"/);
});
