// The art: valid files, small enough for a phone, and every file credited (src/client/ui/Credits.tsx
// and DESIGN.md say where each comes from).
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const art = new URL("../src/client/art/", import.meta.url);
const dir = fileURLToPath(art);
const sizes: Record<string, number> = Object.fromEntries(
  readdirSync(dir)
    .filter((name) => statSync(dir + name).isFile())
    .map((name) => [name, statSync(dir + name).size])
);
// the announcer's calls are a folder of their own (voice/*.mp3)
const voices: Record<string, number> = Object.fromEntries(readdirSync(dir + "voice").map((name) => [name, statSync(dir + "voice/" + name).size]));
const credits = readFileSync(new URL("../src/client/ui/Credits.tsx", import.meta.url), "utf8");
const design = readFileSync(new URL("../DESIGN.md", import.meta.url), "utf8");

test("original Blender arena models are valid, bounded GLB 2.0 files", () => {
  for (const filename of ["seawall-dressing.glb", "transit-dressing.glb", "courtyard-dressing.glb", "market-dressing.glb"]) {
    const data = readFileSync(dir + filename);
    assert.equal(data.toString("ascii", 0, 4), "glTF", `${filename} magic`);
    assert.equal(data.readUInt32LE(4), 2, `${filename} version`);
    assert.equal(data.readUInt32LE(8), data.byteLength, `${filename} declared length`);
    assert.ok(data.byteLength < 450_000, `${filename} stays within the phone budget`);
    const jsonLength = data.readUInt32LE(12);
    assert.equal(data.toString("ascii", 16, 20), "JSON", `${filename} JSON chunk`);
    const gltf = JSON.parse(data.toString("utf8", 20, 20 + jsonLength)) as { asset?: { version?: string }; meshes?: unknown[]; materials?: unknown[]; extensionsRequired?: string[]; images?: unknown[] };
    assert.equal(gltf.asset?.version, "2.0");
    assert.ok((gltf.meshes?.length ?? 0) >= 8, `${filename} contains authored mesh groups`);
    assert.ok((gltf.materials?.length ?? 0) >= 5, `${filename} contains authored materials`);
    assert.equal(gltf.images, undefined, `${filename} carries no pictures from elsewhere`);
    assert.ok(gltf.extensionsRequired?.includes("EXT_meshopt_compression"), `${filename} uses mesh compression`);
  }
});

test("the people are slim, rigged GLB 2.0 files with nothing from outside", () => {
  const read = (filename: string) => {
    const data = readFileSync(dir + filename);
    assert.equal(data.toString("ascii", 0, 4), "glTF", `${filename} magic`);
    assert.equal(data.readUInt32LE(4), 2, `${filename} version`);
    assert.equal(data.readUInt32LE(8), data.byteLength, `${filename} declared length`);
    const jsonLength = data.readUInt32LE(12);
    return JSON.parse(data.toString("utf8", 20, 20 + jsonLength)) as { skins?: unknown[]; animations?: { name: string }[]; materials?: unknown[]; images?: unknown[]; extensionsRequired?: string[] };
  };
  const man = read("crowd-people.glb");
  const woman = read("crowd-people-f.glb");
  for (const gltf of [man, woman]) {
    assert.equal(gltf.skins?.length, 1, "one skeleton");
    assert.equal(gltf.images, undefined, "no pictures: the game paints the clothes");
    assert.equal(gltf.materials, undefined, "no materials: the game paints the clothes");
    assert.ok(gltf.extensionsRequired?.includes("KHR_mesh_quantization"), "small numbers");
  }
  assert.equal(man.animations?.length, 11, "the man's file carries the clips");
  assert.equal(woman.animations, undefined, "the woman moves with the man's clips");
  // the extra moves: clips only, no body (tools/moves/build_crowd_moves.py)
  const moves = read("crowd-moves.glb");
  assert.deepEqual(moves.animations?.map((clip) => clip.name).sort(), ["eat", "lantern", "no", "nod", "rail"]);
  assert.equal(moves.skins, undefined, "no body: the clips play on the people's");
  assert.equal(moves.images, undefined);
});

test("pictures are WebP and within their budgets", () => {
  // (the man's file carries the eleven clips: the dance took it past 200 KB)
  const budget = (name: string) => (name === "crowd-people.glb" ? 210_000 : name === "crowd-people-f.glb" ? 110_000 : name === "crowd-moves.glb" ? 80_000 : name.startsWith("thumb-") ? 24_000 : name.endsWith(".webp") ? 240_000 : 450_000);
  for (const [name, size] of Object.entries(sizes)) {
    assert.ok(/\.(webp|glb)$/.test(name), `${name}: art ships as WebP or GLB`);
    assert.ok(size <= budget(name), `${name} is ${size} bytes`);
    if (name.endsWith(".webp")) {
      const head = readFileSync(dir + name).subarray(0, 12);
      assert.equal(head.toString("ascii", 0, 4) + head.toString("ascii", 8, 12), "RIFFWEBP", `${name} is a WebP`);
    }
  }
  const total = Object.values(sizes).reduce((sum, size) => sum + size, 0);
  assert.ok(total < 2_000_000, `all the art is ${total} bytes`);
});

test("the announcer's calls are MP3s, small, all seventeen there, and credited", () => {
  const lines = ["first", "kill", "double", "triple", "quadra", "penta", "spree", "rampage", "unstoppable", "godlike", "legendary", "shutdown", "final", "qualified", "eliminated", "champion", "overtime"];
  assert.deepEqual(Object.keys(voices).sort(), lines.map((line) => `${line}.mp3`).sort());
  for (const [name, size] of Object.entries(voices)) {
    assert.ok(size <= 40_000, `${name} is ${size} bytes`);
    const head = readFileSync(dir + "voice/" + name).subarray(0, 3);
    assert.ok(head.toString("ascii") === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0), `${name} is an MP3`);
  }
  // (fetched once the sound is unlocked, never with the page: 31 KB a line)
  assert.ok(Object.values(voices).reduce((sum, size) => sum + size, 0) < 560_000);
  assert.ok(credits.includes("voice/*.mp3") && design.includes("voice/*.mp3"), "credited");
});

test("every art file is credited on the credits page and in DESIGN.md", () => {
  for (const name of Object.keys(sizes)) {
    const listed = name.startsWith("thumb-") ? "thumb-*.webp" : name;
    assert.ok(credits.includes(listed), `${name} is on the credits page`);
    assert.ok(design.includes(listed), `${name} is in DESIGN.md`);
  }
});
