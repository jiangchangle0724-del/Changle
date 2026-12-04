// How the 3D layer comes up without holding the page (src/client/world3d/warm.ts): what's asked for,
// a few things at a time; what counts as built; what's looked into, and when; which pictures are sent.
// (With stand-ins for three's renderer and scene: the real ones are in tests/e2e/world3d.spec.ts.)
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Camera, Object3D, Scene, WebGLRenderer } from "three";
import { askOnly, askScene, built, open, pictures, sliceFor } from "../src/client/world3d/warm";

/** A renderer with these programs, noting what it's asked to compile and to render. */
function renderer(programs: object[] = []) {
  const asked: { things: unknown[]; camera: unknown; scene: unknown }[] = [];
  const drawn: unknown[] = [];
  const r = {
    info: { programs },
    compile(these: { traverse(visit: (o: unknown) => void): void }, camera: unknown, scene?: unknown) {
      const things: unknown[] = [];
      these.traverse((o) => things.push(o));
      asked.push({ things, camera, scene: scene ?? these });
    },
    render(scene: unknown) {
      drawn.push(scene);
    },
  };
  return { r: r as unknown as WebGLRenderer, asked, drawn };
}
/** A scene of these things, in a row. */
const sceneOf = (things: object[]) => ({ traverse: (visit: (o: object) => void) => things.forEach(visit) }) as unknown as Scene;
const camera = {} as Camera;

test("built: when every program says so, and where a browser can't say", () => {
  assert.equal(built(renderer().r), true, "nothing asked for");
  assert.equal(built(renderer([{ isReady: () => true }, { isReady: () => true }]).r), true);
  assert.equal(built(renderer([{ isReady: () => true }, { isReady: () => false }]).r), false);
  assert.equal(built(renderer([{}]).r), true, "a program that can't say is built as it's used");
  assert.equal(built({ info: {} } as unknown as WebGLRenderer), true);
});

test("the scene's programs are asked for a few things at a time, each once, with the scene's lights", () => {
  const things = Array.from({ length: 23 }, (_, i) => ({ id: i, material: {} }));
  const bare = [{ id: "group" }, { id: "light" }];
  const scene = sceneOf([bare[0], ...things.slice(0, 12), bare[1], ...things.slice(12)]);
  const { r, asked } = renderer();
  const asks = askScene(r, scene, camera, 10);
  assert.equal(asks.length, 3, "23 things, ten at a time");
  assert.equal(asked.length, 0, "nothing asked until they're run");
  for (const ask of asks) ask();
  assert.deepEqual(asked.map((a) => a.things.length), [10, 10, 3]);
  assert.deepEqual(asked.flatMap((a) => a.things), things, "every thing with something to draw it with, once, in order");
  assert.ok(asked.every((a) => a.scene === scene && a.camera === camera), "as part of the scene: its lights are the scene's");
});

test("a maker that draws as it goes only asks, and the renderer draws again after", () => {
  const { r, asked, drawn } = renderer();
  const real = r.render;
  const made = askOnly(r, () => {
    r.render({ traverse: (visit: (o: unknown) => void) => visit("a") } as unknown as Object3D, camera);
    r.render({ traverse: (visit: (o: unknown) => void) => visit("b") } as unknown as Object3D, camera);
    return 7;
  });
  assert.equal(made, 7);
  assert.deepEqual(asked.map((a) => a.things), [["a"], ["b"]]);
  assert.equal(drawn.length, 0, "nothing drawn meanwhile");
  assert.equal(r.render, real, "and its own drawing is back");
  // (put back when the maker fails, too)
  assert.throws(() =>
    askOnly(r, () => {
      throw new Error("no");
    }),
  );
  assert.equal(r.render, real);
});

test("a program is looked into once it's built, never before, and only while there's time", () => {
  const looked: string[] = [];
  const program = (name: string, ready: () => boolean) => ({ isReady: ready, getUniforms: () => looked.push(`${name} uniforms`), getAttributes: () => looked.push(`${name} attributes`) });
  let bBuilt = false;
  const { r } = renderer([program("a", () => true), program("b", () => bBuilt), program("c", () => true)]);
  assert.equal(open(r, performance.now() + 1000), false, "one isn't built yet");
  assert.deepEqual(looked, ["a uniforms", "a attributes", "c uniforms", "c attributes"]);
  bBuilt = true;
  assert.equal(open(r, performance.now() - 1), false, "built, but no time left this frame");
  assert.equal(looked.length, 4);
  assert.equal(open(r, performance.now() + 1000), true);
  assert.deepEqual(looked.slice(4), ["b uniforms", "b attributes"]);
  assert.equal(open(r, performance.now() + 1000), true, "all looked into: nothing more to do");
  assert.equal(looked.length, 6, "each only once");
});

test("the pictures to send: painted or loaded ones of every material, each once; not the renderer's own, nor empty ones", () => {
  const pic = (name: string, more: object = {}) => ({ isTexture: true, version: 1, image: {}, name, ...more });
  const wood = pic("wood");
  const face = pic("face");
  const clouds = pic("clouds");
  const scene = sceneOf([
    { material: { map: wood, roughness: 0.5, color: { isColor: true } } },
    { material: [{ map: wood }, { map: face, bumpMap: wood }] },
    { material: { uniforms: { map: { value: clouds }, show: { value: 0 }, sun: { value: { x: 1 } } } } },
    { material: { map: pic("drawn into", { isRenderTargetTexture: true }), alphaMap: pic("blank", { version: 0 }), normalMap: pic("not in yet", { image: null }) } },
    { children: [] },
  ]);
  assert.deepEqual(pictures(scene).map((t) => (t as unknown as { name: string }).name).sort(), ["clouds", "face", "wood"]);
});

test("coming up takes more of a frame where frames come slowly, never much", () => {
  assert.equal(sliceFor(0), 6, "the first frame of it");
  assert.ok(Math.abs(sliceFor(1000 / 60) - 6.67) < 0.01, "sixty frames a second");
  assert.ok(Math.abs(sliceFor(1000 / 30) - 13.33) < 0.01, "thirty: a phone saving power");
  assert.equal(sliceFor(50), 20, "twenty");
  assert.equal(sliceFor(100), 24, "ten: no more than this");
  assert.equal(sliceFor(1000), 24, "a page in the background");
});
