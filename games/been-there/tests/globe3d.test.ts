// The 3D board's globe turns a city toward the viewer, north up the screen (world3d/globe.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { turnToward } from "../src/client/world3d/globe";

const RAD = Math.PI / 180;
const unit = (lat: number, lon: number) =>
  new Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));
const northAt = (p: Vector3) => new Vector3(0, 1, 0).addScaledVector(p, -p.y).normalize();

for (const [rest, lean] of [
  [0, 26],
  [90, 26],
  [-137, 26],
  [212, 44],
  [33, 12],
]) {
  test(`the city faces the viewer (between facing and the top), north up the screen: table at ${rest}°, leaning ${lean}°`, () => {
    for (const [lat, lon] of [
      [30, 31], // Cairo
      [-33.9, 18.4], // Cape Town
      [49.3, -123.1], // Vancouver
      [-33.9, 151.2], // Sydney
    ]) {
      const p = unit(lat, lon);
      const q = turnToward(p, northAt(p), rest, lean);
      const at = p.clone().applyQuaternion(q);
      const a = rest * RAD;
      const t = lean * RAD;
      // toward the viewer: its side of the board (z, turned with the table) and up
      const toward = new Vector3(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t));
      assert.ok(at.dot(toward) > 0.9, `faces the viewer (${at.dot(toward).toFixed(3)})`);
      assert.ok(at.y > toward.y - 1e-9, "no lower than facing the viewer: on the dome's upper part");
      // north, turned, goes away from the viewer along the board (up the screen)
      const n = northAt(p).applyQuaternion(q);
      const away = new Vector3(-Math.sin(a), 0, -Math.cos(a));
      assert.ok(n.dot(away) > 0.5, `north up the screen (${n.dot(away).toFixed(3)})`);
      // and it neither leans left nor right on the screen
      const across = new Vector3(Math.cos(a), 0, -Math.sin(a));
      assert.ok(Math.abs(n.dot(across)) < 1e-6, `north straight up (${n.dot(across).toExponential(2)})`);
    }
  });
}
