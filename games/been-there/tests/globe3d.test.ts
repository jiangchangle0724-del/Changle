// The 3D board's globe turns a city toward the viewer, north up the screen (world3d/globe.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { cloudAt, turnToward } from "../src/client/world3d/globe";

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

test("the clouds over the world: clear sky and cloud both, most of it clear; soft banks, not speckle; the same on both sides of the date line and round each pole", () => {
  let clear = 0;
  let thick = 0;
  let sum = 0;
  let n = 0;
  let rough = 0;
  let count = 0;
  for (let lat = -88; lat <= 88; lat += 2)
    for (let lon = -180; lon < 180; lon += 2) {
      const p = unit(lat, lon);
      const c = cloudAt(p.x, p.y, p.z);
      assert.ok(c >= 0 && c <= 1);
      // (weighed by how much of the world each stands for)
      const w = Math.cos(lat * RAD);
      sum += c * w;
      n += w;
      if (c === 0) clear++;
      if (c > 0.9) thick++;
      // (a degree on: much the same sky, a bank's edge at its sharpest)
      const q = unit(lat, lon + 1);
      const step = Math.abs(cloudAt(q.x, q.y, q.z) - c);
      assert.ok(step < 0.8, `a cliff at ${lat}, ${lon}`);
      rough += step;
      count++;
    }
  assert.ok(rough / count < 0.06, `soft, not speckled: ${(rough / count).toFixed(3)} a degree`);
  const cover = sum / n;
  assert.ok(cover > 0.12 && cover < 0.5, `how much of the sky: ${cover.toFixed(2)}`);
  assert.ok(clear > 2000 && thick > 200, `clear ${clear}, thick ${thick}`);
  // (the picture's two edges are the same place, and a pole is one point whatever the longitude)
  for (const lat of [-60, 0, 45]) {
    const a = unit(lat, -180);
    const b = unit(lat, 180);
    assert.ok(Math.abs(cloudAt(a.x, a.y, a.z) - cloudAt(b.x, b.y, b.z)) < 1e-9);
  }
  const pole = [0, 90, 200].map((lon) => {
    const p = unit(89.99, lon);
    return cloudAt(p.x, p.y, p.z);
  });
  assert.ok(Math.max(...pole) - Math.min(...pole) < 0.02);
});
