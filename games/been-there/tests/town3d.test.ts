import { test } from "node:test";
import assert from "node:assert/strict";
import { Color, Matrix4, Scene, Vector3 } from "three";
import { Town, glowAt } from "../src/client/world3d/town";

const lot = (n: number, at = 1) => ({
  at,
  n,
  owner: "#4a6683",
  rent: false,
  angle: Math.PI / 3,
  x: 120,
  y: -90,
});
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);
const read = (town: Town, i = 0) => {
  const m = new Matrix4();
  town.houses.getMatrixAt(i, m);
  return {
    position: new Vector3().setFromMatrixPosition(m),
    scale: new Vector3().setFromMatrixScale(m),
  };
};

test("three houses rise a beat apart, then stand along the old lot's local x axis", () => {
  const town = new Town(new Scene());
  const b = lot(3);
  town.update([], 0, 0);
  town.update([b], 0, 0);
  for (const [t, count] of [
    [100, 1],
    [150, 2],
    [290, 3],
    [750, 3],
  ]) {
    town.update([b], t, 0.03);
    assert.equal(town.houses.count, count);
  }
  for (const [i, offset] of [-18.6, 0, 18.6].entries()) {
    const { position, scale } = read(town, i);
    close(
      position.x,
      b.x + 4 * Math.sin(b.angle) - offset * 1.75 * Math.cos(b.angle),
    );
    close(position.y, 0);
    close(
      position.z,
      b.y - 4 * Math.cos(b.angle) - offset * 1.75 * Math.sin(b.angle),
    );
    for (const s of scale.toArray()) close(s, 1.75);
  }
});

test("a full board of four-house lots sinks while the owners' hotels rise", () => {
  const town = new Town(new Scene());
  const lots = Array.from({ length: 22 }, (_, i) => lot(4, i));
  town.update(lots, 1000, 0);
  assert.equal(town.houses.count, 88);
  lots.forEach((b) => (b.n = 5));
  lots[1].owner = "#ff8a6b";
  town.update(lots, 1100, 0.1);
  town.update(lots, 1325, 0.1);
  close(read(town).scale.y, 1.75 / 2);
  town.update(lots, 1600, 0.1);
  assert.equal(town.houses.count, 0);
  assert.equal(town.hotels.count, 22);
  const color = new Color();
  for (let i = 0; i < 2; i++) {
    town.hotels.getColorAt(i, color);
    assert.equal("#" + color.getHexString(), lots[i].owner);
  }
});

test("selling a house recentres the survivor, and selling the last clears the lot", () => {
  const town = new Town(new Scene());
  town.update([lot(2)], 1000, 0);
  town.update([lot(1)], 1100, 0.1);
  town.update([lot(1)], 1551, 0.1);
  assert.equal(town.houses.count, 1);
  close(read(town).position.z, -92);
  town.update([], 1600, 0.05);
  town.update([], 2051, 0.1);
  assert.equal(town.houses.count, 0);
  assert.equal(town.lots.size, 0);
});

test("only moving batches upload through arrival, overshoot and rent", () => {
  const town = new Town(new Scene());
  const hotel = lot(5, 8),
    b = lot(1);
  town.update([hotel], 0, 0);
  const fixed = town.hotels.instanceMatrix.version;
  const list = [hotel, b];
  town.update(list, 1000, 0);
  for (let t = 1025; t <= 1450; t += 25) {
    const sent = town.sent;
    town.update(list, t, 0.025);
    assert.equal(town.sent, sent + 1);
    if (t === 1300) assert.ok(read(town).scale.y > 1.75);
  }
  const sent = town.sent;
  const version = town.houses.instanceMatrix.version;
  for (let t = 1500; t < 2000; t += 25) town.update(list, t, 0.025);
  assert.equal(town.sent, sent);
  assert.equal(town.houses.instanceMatrix.version, version);
  b.rent = true;
  town.update(list, 2000, 0.025);
  town.update(list, 2210, 0.025);
  close(read(town).scale.y, 1.75 * 1.18);
  town.update(list, 2420, 0.025);
  close(read(town).scale.y, 1.75);
  assert.equal(town.hotels.instanceMatrix.version, fixed);
});

test("simultaneous puffs reuse one fixed dust pool, even after it empties", () => {
  const scene = new Scene();
  const town = new Town(scene);
  const dust = town.dust.mesh;
  const buffer = dust.instanceMatrix;
  const full = Array.from({ length: 22 }, (_, i) => lot(4, i));
  town.update([], 0, 0);
  for (const t of [1000, 3000]) {
    town.update(full, t, 0.03);
    town.update(full, t + 450, 0.03);
    assert.ok(dust.count > 0 && dust.count <= buffer.count);
    town.update([], t + 1200, 0.03);
    assert.equal(dust.count, 0);
    town.update([], t + 1700, 0.03);
    assert.equal(town.dust.mesh.instanceMatrix, buffer);
    assert.equal(scene.children.length, 3);
  }
});

test("windows are dark by day and glow at night, each building at its own moment across the dusk, a hotel's windows after its sign", () => {
  // By day nothing glows, wherever it stands; at full night everything does.
  for (const u of [0, 0.3, 0.99]) {
    assert.equal(glowAt(0, u), 0);
    assert.equal(glowAt(0, u, true), 0);
    assert.equal(glowAt(1, u), 1);
    assert.equal(glowAt(1, u, true), 1);
  }
  // Across the dusk the street lights up along itself: nearer the Departure space, sooner.
  const dusk = 0.4;
  assert.equal(glowAt(dusk, 0.1), 1);
  assert.ok(glowAt(dusk, 0.5) > 0 && glowAt(dusk, 0.5) < 1);
  assert.equal(glowAt(dusk, 0.9), 0);
  for (let u = 0; u < 0.95; u += 0.05) assert.ok(glowAt(dusk, u) >= glowAt(dusk, u + 0.05));
  // A hotel's sign is on before its windows.
  assert.ok(glowAt(0.2, 0.1) > glowAt(0.2, 0.1, true));
  // The night reaches the buildings as one number: nothing is uploaded for it.
  const town = new Town(new Scene());
  town.update([lot(3)], 0, 0);
  for (let t = 0; t < 2; t += 1 / 30) town.update([lot(3)], t, 1 / 30);
  const sent = town.sent;
  town.night(0.7);
  town.update([lot(3)], 3, 1 / 30);
  assert.equal(town.lamp, 0.7);
  assert.equal(town.sent, sent);
});
