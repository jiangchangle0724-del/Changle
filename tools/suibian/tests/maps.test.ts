// The result's directions (Codex's review, 2026-12-03).
import assert from "node:assert/strict";
import { test } from "node:test";
import { directionsUrl } from "../src/client/maps";

test("directions: Google's place for a real one, its point for a made-up one, walking or driving as the table goes", () => {
  const real = new URL(directionsUrl({ id: "ChIJ123", name: "The Meat Up BBQ", address: "5137 Kingsway, Burnaby", lat: 49.2, lng: -122.9 }, false));
  assert.equal(real.origin + real.pathname, "https://www.google.com/maps/dir/");
  assert.equal(real.searchParams.get("api"), "1");
  assert.equal(real.searchParams.get("destination"), "The Meat Up BBQ, 5137 Kingsway, Burnaby");
  assert.equal(real.searchParams.get("destination_place_id"), "ChIJ123");
  assert.equal(real.searchParams.get("travelmode"), "walking");
  const demo = new URL(directionsUrl({ id: "demo-1", name: "示例 · 小馆", lat: 49.25, lng: -123.1 }, true));
  assert.equal(demo.searchParams.get("destination"), "49.25,-123.1");
  assert.equal(demo.searchParams.has("destination_place_id"), false);
  assert.equal(demo.searchParams.get("travelmode"), "driving");
});
