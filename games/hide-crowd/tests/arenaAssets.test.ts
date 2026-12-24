// The art: valid files, small enough for a phone, and every file credited (src/client/ui/Credits.tsx
// and DESIGN.md say where each comes from).
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { LAMPS_MAX } from "../src/client/ui/night";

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

const PLACES = ["seawall", "transit", "courtyard", "market"] as const;

interface Glb {
  nodes: { name?: string; extras?: { lamps?: { at: number[]; color: number[]; reach: number }[]; floor?: unknown } }[];
  meshes: { primitives: { attributes: Record<string, number>; mode?: number }[] }[];
  accessors: { count: number }[];
  images?: unknown[];
  extensionsRequired?: string[];
}

/** a place's file, unpressed: a glTF binary, whole */
function place(name: string): Glb {
  const data = gunzipSync(readFileSync(`${dir}${name}.glb.gz`));
  assert.equal(data.toString("ascii", 0, 4), "glTF", `${name} magic`);
  assert.equal(data.readUInt32LE(4), 2, `${name} version`);
  assert.equal(data.readUInt32LE(8), data.byteLength, `${name} declared length`);
  return JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12))) as Glb;
}

test("each place is one small file of our own shapes: near, overhead and far, its lamps and their glow", () => {
  for (const name of PLACES) {
    const gltf = place(name);
    const names = gltf.nodes.map((node) => node.name);
    for (const part of ["near", "air", "far", "halos"]) assert.ok(names.includes(part), `${name} has its ${part}`);
    assert.equal(gltf.images, undefined, `${name} carries no pictures`);
    assert.ok(gltf.extensionsRequired?.includes("EXT_meshopt_compression"), `${name} is packed`);
    const corners = gltf.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce((all, shape) => all + gltf.accessors[(shape as unknown as { indices?: number }).indices ?? shape.attributes.POSITION].count, 0), 0);
    assert.ok(corners / 3 < 90_000, `${name}: ${Math.round(corners / 3)} triangles`);
    const lamps = gltf.nodes.find((node) => node.extras?.lamps)?.extras?.lamps ?? [];
    // (the last of the shader's lamps is the winner's spotlight: ui/night.ts)
    assert.ok(lamps.length >= 8 && lamps.length < LAMPS_MAX, `${name}: ${lamps.length} lamps`);
    for (const lamp of lamps) assert.ok([...lamp.at, ...lamp.color, lamp.reach].every(Number.isFinite) && lamp.reach > 0, `${name}: a lamp that shines`);
  }
});

test("the people's file is one skinned wardrobe, packed, with nothing from outside", () => {
  const data = readFileSync(dir + "crowd-toys.glb");
  assert.equal(data.toString("ascii", 0, 4), "glTF", "magic");
  assert.equal(data.readUInt32LE(4), 2, "version");
  assert.equal(data.readUInt32LE(8), data.byteLength, "declared length");
  const gltf = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12))) as { skins?: unknown[]; meshes?: unknown[]; animations?: unknown[]; materials?: unknown[]; images?: unknown[]; extensionsRequired?: string[] };
  assert.equal(gltf.skins?.length, 1, "one skeleton");
  assert.equal(gltf.meshes?.length, 1, "one wardrobe");
  assert.equal(gltf.images, undefined, "no pictures: the game paints the clothes");
  assert.equal(gltf.materials, undefined, "no materials: the game paints the clothes");
  assert.equal(gltf.animations, undefined, "the clips are a file of their own");
  assert.ok(gltf.extensionsRequired?.includes("EXT_meshopt_compression"), "packed small");
});

test("pictures are WebP and within their budgets", () => {
  const budget = (name: string) => (name === "crowd-toys.glb" ? 260_000 : name === "crowd-clips.bin" ? 90_000 : name.endsWith(".glb.gz") ? 300_000 : name.startsWith("thumb-") ? 44_000 : name.startsWith("day-") ? 90_000 : name.startsWith("how-") ? 60_000 : name.startsWith("map-") ? 50_000 : name === "share.jpg" ? 140_000 : name.endsWith("-floor.webp") ? 12_000 : 24_000);
  for (const [name, size] of Object.entries(sizes)) {
    // (a link's picture is a JPEG: chat apps don't all read WebP)
    assert.ok(/\.(webp|glb|glb\.gz)$/.test(name) || name === "crowd-clips.bin" || name === "share.jpg", `${name}: art ships as WebP or GLB (and the clips packed)`);
    assert.ok(size <= budget(name), `${name} is ${size} bytes`);
    if (name.endsWith(".webp")) {
      const head = readFileSync(dir + name).subarray(0, 12);
      assert.equal(head.toString("ascii", 0, 4) + head.toString("ascii", 8, 12), "RIFFWEBP", `${name} is a WebP`);
    }
  }
  const total = Object.values(sizes).reduce((sum, size) => sum + size, 0);
  // (all of it together, though no screen loads more than the place it's at and the films it shows)
  assert.ok(total < 2_300_000, `all the art is ${total} bytes`);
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
    const listed = name.startsWith("thumb-") ? "thumb-*.webp" : name.startsWith("day-") ? "day-*.webp" : name.startsWith("how-") ? "how-*.webp" : name.startsWith("map-") ? "map-*.webp" : name.endsWith("-floor.webp") ? "*-floor.webp" : name;
    assert.ok(credits.includes(listed), `${name} is on the credits page`);
    assert.ok(design.includes(listed), `${name} is in DESIGN.md`);
  }
});
