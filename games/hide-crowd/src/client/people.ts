// The people in the crowd: little toy people, about three heads tall, in clothes with some thickness to
// them (tools/people sculpts them; the skeleton and the clips are Quaternius's CC0 ones, brought to their
// proportions). Every look is put together here from a wardrobe of pieces (a head, hair, a hat, a top,
// trousers, shoes, a bag, something in the hand), coloured part by part, with a print on the chest; and
// it moves with sixteen clips blended by what each body is doing: standing three ways, walking two ways
// and jogging at any speed without the feet sliding, a punch that lands when the rules land it, knocked
// down and up again when tagged, dizzy after a wrong punch, dancing when the busker plays (and the winner, at
// the end), and a glance around (the head, by hand).
// The face has seven small bones of its own (each eye, each brow, the mouth and its corners): it follows
// what the body is doing and what's happening around it (a shout as it punches, a gasp when it's knocked
// down, a grin as it dances, a look up at the fireworks), the same for every body.
// Every body is made the same way whoever steers it: what gives a player away is what they do.
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { ARENA, PUNCH_WINDUP_MS, STUN_MS, type Pose } from "../engine";
import { art } from "./base";

/** the rules' floor (100 x 58) in scene units, the same both ways (Arena3D draws everything with it) */
export const SCENE_PER_WORLD = 17.5 / ARENA.width;
const UP = new THREE.Vector3(0, 1, 0);

export const PEOPLE_FILES = { toys: art("crowd-toys.glb"), clips: art("crowd-clips.bin"), prints: art("crowd-prints.webp") } as const;

/** the parts of a look, each with its own colour, in the order the pieces' points name them (tools/people/build_people.py) */
export const CELLS = ["skin", "top", "sleeve", "trim", "bottom", "shin", "shoes", "sole", "hair", "hat", "bag", "strap", "eyes", "glint", "mouth", "brows", "blush", "gear", "gear2", "inner"] as const;
export type Cell = (typeof CELLS)[number];

/** the prints a top can wear, in the order of their tiles, four by four (tools/people/prints.py) */
export const PRINTS = ["plain", "stripes", "zip", "hoodie", "buttons", "suit", "coat", "rain", "peaks", "jersey", "plaid", "flowers", "heart", "sash", "badge", "zigzag"] as const;
export type Print = (typeof PRINTS)[number];

export interface Look {
  /** the pieces it's put together from, over the head, the face and the hands every look has */
  wears: readonly string[];
  print: Print;
  idle: "idle" | "idle_arms" | "idle_phone";
  walk: "walk" | "walk_brisk";
  colors: Record<Cell, string>;
}

/**
 * How each part shines, 0 (wool) to 1 (glass): hair catches the light as a toy's does, eyes are wet, a
 * raincoat is wet too, a puffer jacket has a sheen. What a jacket is made of goes for its sleeves.
 */
const SHINE: Partial<Record<Cell, number>> = { hair: 0.72, eyes: 1, skin: 0.34, blush: 0.34, mouth: 0.5, shoes: 0.5, sole: 0.3, bag: 0.42, gear: 0.5, gear2: 0.62 };
const JACKET_SHINE: Record<string, number> = { raincoat: 0.86, puffer: 0.52, vest: 0.42, suit: 0.24 };
const CLOTH_SHINE = 0.12;
const shineOf = (cell: Cell, look: Look): number => {
  if (cell === "top" || cell === "sleeve" || cell === "trim") return look.wears.reduce((most, piece) => Math.max(most, JACKET_SHINE[piece] ?? 0), CLOTH_SHINE);
  return SHINE[cell] ?? CLOTH_SHINE;
};

/** what everyone has */
const EVERYONE = ["head", "eyes", "glint", "brows", "mouth", "gape", "blush", "hands"];

const skin = { light: "#f6cfae", warm: "#edba92", tan: "#d29a6c", brown: "#a9714b", deep: "#7f4e35" };
const mix = (from: string, to: string, share: number) => `#${new THREE.Color(from).lerp(new THREE.Color(to), share).getHexString()}`;
type Colors = Partial<Record<Cell, string>> & { top: string; bottom: string; shoes: string; hair: string };
/** a look's colours: the few that make it, and the rest worked out from them */
const paint = (tone: string, own: Colors): Record<Cell, string> => ({
  skin: tone,
  sleeve: own.top,
  trim: mix(own.top, "#1b1030", 0.2),
  shin: tone,
  sole: "#f6f1e7",
  hat: own.top,
  bag: "#7d5434",
  strap: "#563722",
  eyes: "#231c2b",
  glint: "#ffffff",
  mouth: mix(tone, "#6b1f2a", 0.72),
  // (brows a little darker than the hair, so fair and grey hair still frames the eyes)
  brows: mix(own.hair, "#2a1d16", 0.35),
  blush: mix(tone, "#ff6f7d", 0.42),
  gear: "#fff4e2",
  gear2: "#2b2536",
  inner: "#ffffff",
  ...own
});
const dress = (wears: string, print: Print, idle: Look["idle"], walk: Look["walk"], tone: string, own: Colors): Look => ({ wears: wears.split(" "), print, idle, walk, colors: paint(tone, own) });

/**
 * A Vancouver crowd: sixteen people, then the same sixteen outfits on sixteen others in other colours, so a
 * full arena (26 bodies) never holds the same one twice. The game's own art colours, as the design rules
 * allow for a game's props (DESIGN.md).
 */
export const LOOKS: readonly Look[] = [
  // a student in headphones, a bubble tea in hand, an uncle in a vest, a red coat
  dress("hoodie trousers sneakers crop headphones backpack", "hoodie", "idle", "walk", skin.deep, { top: "#f0a22e", bottom: "#33415f", shoes: "#f6f1e7", hair: "#2a1c18", gear: "#2b2d42", gear2: "#ff6b5e", bag: "#2f7f83", strap: "#1f5557" }),
  dress("sweater skirt legs sneakers bun lashes boba", "heart", "idle_phone", "walk_brisk", skin.light, { top: "#5fcfa3", bottom: "#7a4a86", shoes: "#ff8fb0", hair: "#33211c", gear: "#d8a574", gear2: "#3b2416", strap: "#ff5fa2" }),
  dress("vest trousers sneakers sides moustache glasses", "zip", "idle_arms", "walk", skin.warm, { top: "#2f9aa0", sleeve: "#d5493c", bottom: "#70737d", shoes: "#5a3d2b", hair: "#dcd7cd", gear2: "#2b2d42" }),
  dress("coat leggings boots tail lashes scarf", "coat", "idle", "walk", skin.light, { top: "#d8402f", trim: "#b13325", bottom: "#26283a", shoes: "#4a332a", sole: "#2a1d18", hair: "#4a2d1c", gear: "#f3e3c3" }),
  // a delivery rider, a yellow raincoat, a pompom hat, sunglasses
  dress("puffer trousers sneakers cap crop_hat delivery", "badge", "idle_phone", "walk_brisk", skin.brown, { top: "#3f62c9", bottom: "#2b2f45", shoes: "#f6f1e7", hair: "#1d1512", hat: "#ff8c42", gear: "#e8702a", bag: "#ff8c42", strap: "#fff1dc" }),
  dress("raincoat leggings boots hoodup lashes", "rain", "idle_arms", "walk", skin.tan, { top: "#ffd034", bottom: "#3d5a80", shoes: "#e8504a", sole: "#b83a36", hair: "#1f1512" }),
  dress("puffer trousers sneakers beanie pompom crop_hat scarf", "zip", "idle_arms", "walk_brisk", skin.light, { top: "#33508f", bottom: "#7d8590", shoes: "#a9693f", hair: "#6a4528", hat: "#e4566a", gear: "#fff1dc" }),
  dress("tee forearms wide sneakers long shades phone", "plain", "idle_phone", "walk", skin.deep, { top: "#ff8464", bottom: "#f3ecdf", shoes: "#ffcf4a", hair: "#2b1a16", gear2: "#241f33" }),
  // a bucket hat, a yoga vest and a coffee, a striped jumper, an auntie in flowers and a visor
  dress("tee forearms shorts legs sneakers crop_hat bucket satchel", "peaks", "idle", "walk", skin.tan, { top: "#7fbf9d", bottom: "#b89c6c", shoes: "#f6f1e7", hair: "#2a1c18", hat: "#f3e9d2" }),
  dress("vest leggings sneakers tail lashes coffee", "zip", "idle", "walk_brisk", skin.brown, { top: "#9a63dc", sleeve: "#e9ddff", bottom: "#2b2d42", shoes: "#ff9cc5", hair: "#2e1c16", gear: "#fdf6ea", gear2: "#6b4a35" }),
  dress("sweater trousers sneakers capback parted_hat tote", "stripes", "idle_phone", "walk", skin.warm, { top: "#f0607a", bottom: "#4f79b8", shoes: "#ffcf6b", hair: "#3b2416", hat: "#2b2d42", gear: "#2b2d42", bag: "#f1dfb4", strap: "#d9c18c" }),
  dress("coat trousers sneakers curly visor lashes", "flowers", "idle_arms", "walk", skin.light, { top: "#e2622f", bottom: "#5b3a6e", shoes: "#f6f1e7", hair: "#3a2622", hat: "#f6f1e7", gear: "#6fd0e8" }),
  // an office worker, a granny in lilac, a number 88, a beret and a camera
  dress("suit trousers sneakers parted glasses", "suit", "idle", "walk_brisk", skin.light, { top: "#4b566e", trim: "#f7f4ee", bottom: "#414b61", shoes: "#4a3023", sole: "#33211a", hair: "#241a18", gear2: "#33211a" }),
  dress("sweater maxi legs sneakers lowbun glasses lashes", "buttons", "idle_arms", "walk", skin.warm, { top: "#c39bd8", bottom: "#4b3a63", shoes: "#6d4a37", hair: "#e2ded6", gear2: "#a9693f" }),
  dress("tee forearms shorts legs sneakers quiff headphones", "jersey", "idle", "walk_brisk", skin.brown, { top: "#3fae62", bottom: "#2f3b57", shoes: "#ff6b5e", hair: "#2a1a14", gear: "#f6f1e7", gear2: "#2ed3d9" }),
  dress("hoodie skirt legs boots pigtails beret lashes camera", "hoodie", "idle_phone", "walk", skin.light, { top: "#5f86c9", bottom: "#f3e6d2", shoes: "#7d3b33", sole: "#4d2420", hair: "#a7602f", hat: "#d5493c", gear2: "#2b2d42", gear: "#8c93a8", strap: "#7d5434" }),
  // and sixteen more: the same wardrobe, other people
  dress("hoodie trousers sneakers quiff backpack", "zigzag", "idle_arms", "walk_brisk", skin.light, { top: "#e4566a", bottom: "#3a3f58", shoes: "#6fd0e8", hair: "#c98f4e", bag: "#ffcf4a", strap: "#c98f1e" }),
  dress("sweater skirt legs sneakers bob lashes phone", "stripes", "idle", "walk", skin.tan, { top: "#ffb347", bottom: "#2f5d8a", shoes: "#f6f1e7", hair: "#1f1614", gear2: "#33304a" }),
  dress("vest leggings boots crop_hat beanie beard", "plaid", "idle", "walk_brisk", skin.light, { top: "#5d7a3f", sleeve: "#8a4b33", bottom: "#46506b", shoes: "#7a4a2a", sole: "#3d2716", hair: "#8c5026", hat: "#d9a441" }),
  dress("coat leggings boots bob lashes tote", "coat", "idle_arms", "walk_brisk", skin.deep, { top: "#2f8f88", trim: "#236f6a", bottom: "#33283f", shoes: "#2f2622", sole: "#1d1714", hair: "#1c1310", bag: "#ff8fb0", strap: "#d3587f" }),
  dress("puffer trousers sneakers capback curly_hat phone", "sash", "idle", "walk", skin.tan, { top: "#d13c4b", bottom: "#38405c", shoes: "#f6f1e7", hair: "#2c1b15", hat: "#f6f1e7", gear: "#d9d2c3", gear2: "#241f33" }),
  dress("raincoat leggings boots hoodup lashes boba", "rain", "idle", "walk_brisk", skin.light, { top: "#5bb7e8", bottom: "#5b3a6e", shoes: "#ffd034", sole: "#c79a14", hair: "#4a2d1c", gear: "#c9a0dc", gear2: "#33213f", strap: "#6de0a8" }),
  dress("puffer wide sneakers long_hat beanie pompom lashes", "badge", "idle_phone", "walk", skin.brown, { top: "#ff9cc5", bottom: "#4a4f6a", shoes: "#f6f1e7", hair: "#2a1712", hat: "#7a5cc8", gear: "#ffd9ea" }),
  dress("tee forearms trousers sneakers quiff shades", "peaks", "idle_arms", "walk_brisk", skin.warm, { top: "#f6f1e7", trim: "#d9cdb6", bottom: "#c98a4b", shoes: "#2f7f83", hair: "#20140f", gear2: "#2b2536" }),
  dress("tee forearms shorts legs sneakers sunhat lowbun_hat lashes satchel", "flowers", "idle", "walk", skin.light, { top: "#46a3b8", bottom: "#f3e6d2", shoes: "#d9824a", hair: "#7a4a2a", hat: "#f0d9a0", gear: "#d5493c" }),
  dress("vest leggings sneakers parted headphones coffee", "sash", "idle_phone", "walk_brisk", skin.deep, { top: "#33405f", sleeve: "#b6e83a", bottom: "#20222f", shoes: "#b6e83a", hair: "#1d1310", gear: "#fdf6ea", gear2: "#3f8f6a" }),
  dress("sweater trousers sneakers sides moustache cap", "zigzag", "idle", "walk", skin.light, { top: "#7d3b52", bottom: "#8b8272", shoes: "#4a3023", hair: "#efeae0", hat: "#4b566e", gear: "#3b445a" }),
  dress("coat trousers sneakers lowbun scarf lashes", "plaid", "idle_arms", "walk", skin.warm, { top: "#caa06a", trim: "#a87f4c", bottom: "#3a3f58", shoes: "#5a3d2b", hair: "#1c1310", gear: "#c8402f" }),
  dress("suit trousers sneakers bun glasses lashes satchel", "suit", "idle_phone", "walk_brisk", skin.brown, { top: "#7a3f63", trim: "#f7f4ee", bottom: "#33283f", shoes: "#241a18", sole: "#17100f", hair: "#1f1512", gear2: "#d9a441", bag: "#2b2536", strap: "#2b2536" }),
  dress("sweater maxi legs boots curly lashes backpack", "heart", "idle", "walk", skin.deep, { top: "#ffd76a", bottom: "#b4447a", shoes: "#3a2a24", sole: "#241a17", hair: "#1c1210", bag: "#5f86c9", strap: "#3c5f9c" }),
  dress("tee forearms shorts legs sneakers tail_hat cap", "jersey", "idle_phone", "walk_brisk", skin.tan, { top: "#5b4bc4", bottom: "#f6f1e7", shoes: "#ff8c42", hair: "#1d1512", hat: "#f6f1e7", gear: "#ff8c42" }),
  dress("hoodie wide sneakers pigtails_hat bucket phone", "hoodie", "idle_arms", "walk", skin.warm, { top: "#9bd36a", bottom: "#6a4a86", shoes: "#f6f1e7", hair: "#3b2416", hat: "#ff8fb0", gear2: "#33304a" })
];

const riders = new Map<string, Look>();
/** The seawall's rider: in a helmet of the bike's colour, so nobody takes them for one of the crowd. (The same look every round: what's put together from one is kept by it.) */
export function riderLook(helmet: string, stripe: string): Look {
  const known = riders.get(helmet + stripe);
  const look = known ?? dress("tee forearms shorts legs sneakers helmet", "sash", "idle", "walk", skin.tan, { top: "#ff8464", bottom: "#33283f", shoes: "#f6f1e7", hair: "#2a1c18", hat: helmet, gear: stripe });
  if (!known) riders.set(helmet + stripe, look);
  return look;
}

/** A body's look, by its place in the crowd's (shuffled) order: players get whatever their body has. */
export const lookOf = (index: number): Look => LOOKS[((index % LOOKS.length) + LOOKS.length) % LOOKS.length];

// how the clips were made: for legs of 0.83 m, which the toys' are 0.6 of; the scene draws a toy (1.43 m in
// its own metres, a hat on top) a little over two units tall
const PERSON_HEIGHT = 2.08;
export const PERSON_SCALE = PERSON_HEIGHT / 1.43;
/** the toys' legs against the clips' */
export const LEGS = 0.6;
/** (everyone looks up a little: the camera is high, and the faces are the fun) */
const CHIN_UP = -0.2;
/** the clips' metres a second the walk covers at its own speed (its planted toes, measured: tests/people.test.ts) */
export const WALK_SPEED = 0.92;
/**
 * The jog is a bounding run; the rules' top speed (about 2.6 m/s in the clips' metres) is a slow jog, so
 * from a brisk walk up the legs blend the walk into it, on one stride clock (the jog's cycle covers
 * this many metres a second, and the blend makes the stride in between).
 */
export const JOG_SPEED = 2.55;
const JOG_FROM = 1.65;
const JOG_FULL = 3.4;
/** the punch's fist is furthest out this far into its clip (s): it gets there when the rules land the punch */
const PUNCH_REACH = 0.26;
const PUNCH_RATE = PUNCH_REACH / (PUNCH_WINDUP_MS / 1000);
/** a fist whose blow has landed before its wind-up was through catches up this many times faster: a picture or two */
const HURRY = 4;
/** a punch's fist grows as it goes out (seen from across a room, a toy's hand is small), and the body goes with it (scene units) */
const FIST = 0.85;
const LUNGE = 0.34;
/** a knocked-down body's back hits the floor this far into the fall (s) */
const FALL_LANDS = 0.27;
/** a blow's flash (ms) */
const FLASH_MS = 90;
/**
 * Squash and stretch, by what happened: how much wider and shorter the body goes (a fist going out
 * stretches it: shorter is negative), and how long it takes to spring back (ms).
 */
const SQUASH = {
  hit: { wide: 0.14, tall: 0.22, ms: 300 },
  land: { wide: 0.1, tall: 0.16, ms: 240 },
  snap: { wide: -0.04, tall: -0.08, ms: 170 }
} as const;
/** out past the end and back: 1 at the end, about 1.1 on the way */
const backOut = (value: number) => {
  const t = Math.min(1, Math.max(0, value)) - 1;
  return 1 + 2.70158 * t * t * t + 1.70158 * t * t;
};

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const damp = (current: number, target: number, rate: number, dt: number) => current + (target - current) * (1 - Math.exp(-rate * dt));

export interface PeopleKit {
  /** a person by their place in the crowd's order, or in clothes of their own (the bike's rider) */
  spawn(index: number, look?: Look): Person;
  /** put a look together now (they're otherwise made as they're first needed); false when it was already */
  prepare(index: number): boolean;
  /**
   * A round's picture is over: everything kept here forgets it (ui/letGo.ts has why). It all stays, and is sent
   * again to the next round's.
   */
  letGo(): void;
}

/** the five shapes a face moves between (Person.express sets the face's bones by them) */
export const FACE = { blink: 0, open: 1, smile: 2, up: 3, angry: 4 } as const;
const FACES = Object.keys(FACE).length;

/** The wardrobe as the file keeps it: every piece's points one after another, and where each piece lies. */
interface Wardrobe {
  geometry: THREE.BufferGeometry;
  pieces: Record<string, [first: number, points: number, corner: number, corners: number]>;
}

/** what a point's numbers in the file stand for: tenths of a millimetre */
const UNIT = 1 / 10_000;
/** a print's tile in the sheet: four across, four down */
const TILES = 4;

function wardrobeOf(gltf: GLTF): Wardrobe {
  let mesh: THREE.Mesh | null = null;
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) mesh = object;
  });
  const found = mesh as THREE.Mesh | null;
  const pieces = found?.userData.pieces as Wardrobe["pieces"] | undefined;
  if (!found || !pieces) throw new Error("no wardrobe in the people file");
  return { geometry: found.geometry, pieces };
}

/** the same number whether a file keeps an attribute packed with others or on its own */
const raw = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, vertex: number, part: number): number => {
  if (attribute instanceof THREE.InterleavedBufferAttribute) return attribute.data.array[vertex * attribute.data.stride + attribute.offset + part];
  return attribute.array[vertex * attribute.itemSize + part];
};

/**
 * A look in one piece, so a person is one draw: its pieces' points, each in the colour of its part (darker
 * in the creases, as the file says), and where on the chest its print lies.
 */
function oneShape(wardrobe: Wardrobe, look: Look): THREE.BufferGeometry {
  const { geometry, pieces } = wardrobe;
  const wears = [...EVERYONE, ...look.wears].map((name) => {
    const piece = pieces[name];
    if (!piece) throw new Error(`no ${name} in the wardrobe`);
    return piece;
  });
  const points = wears.reduce((sum, piece) => sum + piece[1], 0);
  const corners = wears.reduce((sum, piece) => sum + piece[3], 0);
  const from = Object.fromEntries(["position", "normal", "uv", "color", "skinIndex", "skinWeight"].map((name) => [name, geometry.getAttribute(name)])) as Record<string, THREE.BufferAttribute>;
  const position = new Float32Array(points * 3);
  const normal = new Int8Array(points * 4);
  const uv = new Float32Array(points * 2);
  const color = new Uint16Array(points * 4);
  const bones = new Uint8Array(points * 4);
  const weights = new Uint8Array(points * 4);
  const index = new Uint16Array(corners);
  const colors = CELLS.map((cell) => new THREE.Color(look.colors[cell]));
  const shines = CELLS.map((cell) => shineOf(cell, look));
  const tile = PRINTS.indexOf(look.print);
  const across = (tile % TILES) / TILES;
  const down = Math.floor(tile / TILES) / TILES;
  const order = geometry.getIndex()!;
  let at = 0;
  let corner = 0;
  for (const [first, count, start, ends] of wears) {
    for (let point = 0; point < count; point++) {
      const source = first + point;
      const vertex = at + point;
      for (let axis = 0; axis < 3; axis++) {
        position[vertex * 3 + axis] = raw(from.position, source, axis) * UNIT;
        normal[vertex * 4 + axis] = raw(from.normal, source, axis);
      }
      const open = raw(from.color, source, 0) / 255;
      const cell = raw(from.color, source, 1);
      const own = colors[cell];
      color[vertex * 4] = own.r * open * 65_535;
      color[vertex * 4 + 1] = own.g * open * 65_535;
      color[vertex * 4 + 2] = own.b * open * 65_535;
      // (where a colour's alpha would be: how it shines, less so in the creases)
      color[vertex * 4 + 3] = shines[cell] * open * 65_535;
      // (nothing printed there: the first tile's corner, which is empty)
      if (raw(from.color, source, 2) > 0) {
        uv[vertex * 2] = across + raw(from.uv, source, 0) / 65_535 / TILES;
        uv[vertex * 2 + 1] = down + raw(from.uv, source, 1) / 65_535 / TILES;
      } else uv[vertex * 2] = uv[vertex * 2 + 1] = 0.02;
      for (let part = 0; part < 4; part++) {
        bones[vertex * 4 + part] = raw(from.skinIndex, source, part);
        weights[vertex * 4 + part] = raw(from.skinWeight, source, part);
      }
    }
    for (let end = 0; end < ends; end++) index[corner + end] = order.getX(start + end) - first + at;
    at += count;
    corner += ends;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(position, 3));
  shape.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
  shape.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  shape.setAttribute("color", new THREE.BufferAttribute(color, 4, true));
  shape.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
  shape.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4, true));
  shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}

/** The clips from their small file: every bone's turns, and the hips' path (tools/people/build_people.py, write_clips). */
export function clipsFrom(data: ArrayBuffer): Map<string, THREE.AnimationClip> {
  const clips = new Map<string, THREE.AnimationClip>();
  const length = new DataView(data).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length))) as { name: string; duration: number; frames: number; bones: string[]; at: number }[];
  for (const { name, duration, frames, bones, at } of head) {
    const start = 4 + length + at;
    const turns = new Int16Array(data.slice(start, start + bones.length * frames * 8));
    const path = new Float32Array(data.slice(start + turns.byteLength, start + turns.byteLength + frames * 12));
    const times = Float32Array.from({ length: frames }, (_, frame) => (duration * frame) / (frames - 1));
    const tracks: THREE.KeyframeTrack[] = bones.map((bone, index) => {
      const values = new Float32Array(frames * 4);
      for (let value = 0; value < values.length; value++) values[value] = turns[index * frames * 4 + value] / 32_767;
      return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
    });
    tracks.push(new THREE.VectorKeyframeTrack("pelvis.position", times, path));
    clips.set(name, new THREE.AnimationClip(name, duration, tracks));
  }
  return clips;
}

/**
 * A soft light round everyone's edges, as a stage's back light catches them (Steve, 2026-12-02: the look
 * one step up): it lifts the people off the floor on a big screen and a phone alike. The same for every
 * body, so it gives nobody away; its colour and strength are the place's (`setRim`, from the arena).
 */
const rim = { color: { value: new THREE.Color(1, 1, 1) }, strength: { value: 0 } };

/** The people's rim light for this place: a colour, and how strong (0 to about 0.5). */
export function setRim(color: string, strength: number): void {
  rim.color.value.set(color);
  rim.strength.value = strength;
}

/** the sky, as a shiny thing shows it: its colour, as bright as the hour (`setShine`, from the arena) */
const shine = { value: new THREE.Color(0, 0, 0) };
export function setShine(red: number, green: number, blue: number): void {
  shine.value.setRGB(red, green, blue);
}

/** The people's one material: the points' own colours, the print over them, how each part shines, and the rim light. */
function clothOf(prints: THREE.Texture | null): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: prints, roughness: 0.78, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = rim.color;
    shader.uniforms.rimStrength = rim.strength;
    shader.uniforms.skyShine = shine;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;\nuniform vec3 skyShine;\nuniform float rimStrength;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.94, 0.3, vColor.a);")
      // (a print lies over the cloth where it's solid, instead of staining it)
      .replace("#include <map_fragment>", "")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb;\n#ifdef USE_MAP\nvec4 printed = texture2D(map, vMapUv);\ndiffuseColor.rgb = diffuseColor.rgb * (1.0 - printed.a) + printed.rgb;\n#endif")
      .replace(
        "#include <opaque_fragment>",
        `vec3 toEye = normalize(vViewPosition);
float rimEdge = 1.0 - saturate(dot(normalize(normal), toEye));
outgoingLight += (rimColor * 0.7 + diffuseColor.rgb * 0.6) * (rimEdge * rimEdge * rimEdge) * rimStrength;
// (a shiny part shows the sky where it faces it: dark hair has a shape by night too)
float skyward = smoothstep(-0.1, 1.0, inverseTransformDirection(reflect(-toEye, normalize(normal)), viewMatrix).y);
outgoingLight += skyShine * vColor.a * skyward * skyward * (0.045 + 0.2 * rimEdge * rimEdge * rimEdge);
#include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => "people-cloth";
  return material;
}

/** The people from the loaded files: the skeleton with the wardrobe, the clips, and the prints (none without a page). */
export function kitFrom(toys: GLTF, clips: Map<string, THREE.AnimationClip>, prints: THREE.Texture | null = null): PeopleKit {
  const wardrobe = wardrobeOf(toys);
  // (a person's own copy is the bones and one body: the wardrobe stays here)
  const bare = SkeletonUtils.clone(toys.scene);
  const cloth = clothOf(prints);
  // (a blow's flash: the same cloth lit white)
  const flash = clothOf(prints);
  flash.emissive.setRGB(1, 1, 1);
  flash.emissiveIntensity = 0.9;
  const shapes = new Map<Look, THREE.BufferGeometry>();
  const shapeOf = (look: Look) => {
    const shape = shapes.get(look) ?? oneShape(wardrobe, look);
    shapes.set(look, shape);
    return shape;
  };
  return {
    spawn: (index, look = lookOf(index)) => new Person(bare, clips, cloth, shapeOf(look), index, look, flash),
    prepare: (index) => {
      const made = !shapes.has(lookOf(index));
      shapeOf(lookOf(index));
      return made;
    },
    letGo: () => {
      for (const kept of [...shapes.values(), cloth, flash, prints]) kept?.dispose();
    }
  };
}

export async function loadPeople(): Promise<PeopleKit> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const [toys, clips, prints] = await Promise.all([
    loader.loadAsync(PEOPLE_FILES.toys),
    fetch(PEOPLE_FILES.clips).then((response) => {
      if (!response.ok) throw new Error(`the clips: ${response.status}`);
      return response.arrayBuffer();
    }),
    // (without the prints everyone wears plain clothes)
    new THREE.TextureLoader().loadAsync(PEOPLE_FILES.prints).catch(() => null)
  ]);
  if (prints) {
    prints.colorSpace = THREE.SRGBColorSpace;
    prints.flipY = false;
    prints.premultiplyAlpha = true;
    prints.anisotropy = 4;
  }
  const kit = kitFrom(toys, clipsFrom(clips), prints);
  dressUp(kit);
  return kit;
}

/** Every look put together while there's nothing to do, one at a time: a round then starts with them ready. */
function dressUp(kit: PeopleKit): void {
  if (typeof window === "undefined") return;
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 30));
  let next = 0;
  const one = () => {
    kit.prepare(next++);
    if (next < LOOKS.length) idle(one);
  };
  idle(one);
}

/**
 * What a body is drawn doing: the rules' poses, and standing there dizzy after a wrong punch of its own (the
 * room's views say which: AvatarView.z). Stunned any other way, it's down on the floor.
 */
export type Stance = Pose | "dizzy";
export const stanceOf = (pose: Pose, dizzy: boolean | 1 | undefined): Stance => (pose === "stunned" && dizzy ? "dizzy" : pose);
/** the sway of someone dizzy: how far they lean out as they go round (radians), once in this long, and how far the head lolls behind */
const SWAY = 0.15;
const SWAY_MS = 980;
const LOLL = 0.4;
/**
 * What's happening around a body, for its face and head (the arena works it out, the same for every
 * body): fireworks overhead (it looks up, "ooh"), a bang close by (a start), something to watch (the
 * horn, the gong: brows up a little).
 */
/**
 * What's around a body that its face and head react to: fireworks overhead (it looks up), a bang close
 * by (a start), a moment to watch (brows up), the transit hall's lights out (it looks at its phone)
 */
export type Mood = "calm" | "sky" | "fright" | "watch" | "dark";
const RIGHT = new THREE.Vector3(1, 0, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);

const FEATURES = ["eye_l", "eye_r", "brow_l", "brow_r", "mouth", "mouth_l", "mouth_r", "gape"] as const;
type Feature = (typeof FEATURES)[number];

/** A one-off clip over the legs: its share of the body, and until when it holds (ms; Infinity while stunned). */
interface Shot {
  action: THREE.AnimationAction;
  weight: number;
  until: number;
  /** how fast it lets go: slowly back to walking, quickly when another clip takes over */
  out: number;
}

export class Person {
  readonly root: THREE.Object3D;
  readonly look: Look;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly walk: THREE.AnimationAction;
  private readonly jog: THREE.AnimationAction;
  private readonly punch: THREE.AnimationAction;
  private readonly hit: THREE.AnimationAction;
  private readonly getup: THREE.AnimationAction;
  private readonly flinch: THREE.AnimationAction;
  private readonly dance: THREE.AnimationAction;
  /** the extra moves, when their file is in: a nod and a shake of the head now and then, eating at a stall */
  private readonly nod: THREE.AnimationAction | null;
  private readonly shake: THREE.AnimationAction | null;
  private readonly eat: THREE.AnimationAction | null;
  /** looking at a phone (the transit hall's lights out): the phone idle, whatever the look's own idle */
  private readonly onPhone: THREE.AnimationAction;
  private phoning = 0;
  private readonly hand: THREE.Object3D | null;
  private readonly clips: Map<string, THREE.AnimationClip>;
  /** a clip this body holds for good (someone beside the place: leaning on the railing, a lantern held out) */
  private held: THREE.AnimationAction | null = null;
  private eating = 0;
  private stillSince = 0;
  private nextGesture: number;
  private gestures = 0;
  private readonly head: THREE.Object3D | null;
  private readonly neck: THREE.Object3D | null;
  private readonly body: THREE.SkinnedMesh | null = null;
  private readonly model: THREE.Object3D;
  /** the face's bones, and how each sits at rest on the head */
  private readonly features: Partial<Record<Feature, { bone: THREE.Object3D; at: THREE.Vector3; turn: THREE.Quaternion }>> = {};
  /** how far the fist is out (0 to 1), and which hand it is */
  private punched = 0;
  private punchAt = -Infinity;
  /** how far its fist is behind the rules' word that the blow has landed (ms) */
  private hurry = 0;
  private reached: number = 0;
  private readonly seed: number;
  /** this body's height against the crowd's (0.94 to 1.06), the same on every screen */
  readonly size: number;
  /** how readily this face smiles when nothing much is happening */
  private readonly temper: number;
  private readonly face = new Float32Array(FACES);
  private readonly faceAim = new Float32Array(FACES);
  /** how far the eyes are shut this frame (a blink on top of the face's own) */
  private shut = 0;
  private sky = 0;
  private stunnedAt = 0;
  private mood: Mood = "calm";
  private phase: number;
  private moving = 0;
  private jogging = 0;
  private dancing = 0;
  private shots: Shot[] = [];
  /** the get-up, once the fall is over */
  private next: { action: THREE.AnimationAction; rate: number; at: number } | null = null;
  private pose: Stance = "idle";
  private glance = 0;
  private dizziness = 0;
  /** for the arena: a burst where this body was knocked off its feet, and when it hits the floor (ms) */
  hitFx = false;
  landAt: number | null = null;
  private yawKick = new THREE.Quaternion();
  /** a blow's flash: this body's look lit white for a moment */
  private readonly material: THREE.Material | null = null;
  private readonly flash: THREE.Material | null = null;
  private flashUntil = 0;
  /** squash and stretch: since when, and what (a blow landing, the floor coming up, a fist going out) */
  private squashAt = -Infinity;
  private squashKind: keyof typeof SQUASH = "hit";
  private fallLandsAt = Infinity;

  constructor(source: THREE.Object3D, clips: Map<string, THREE.AnimationClip>, cloth: THREE.Material, shape: THREE.BufferGeometry, index: number, look: Look, flash: THREE.Material) {
    this.look = look;
    this.seed = (index * 2.39996) % (Math.PI * 2);
    this.phase = (index * 0.618) % 1;
    this.size = 0.94 + ((Math.abs(index) * 0.6180339887 + 0.31) % 1) * 0.12;
    this.temper = ((Math.abs(index) * 0.4142 + 0.17) % 1) * 0.32;
    const model = SkeletonUtils.clone(source);
    let body: THREE.SkinnedMesh | null = null;
    model.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) {
        object.geometry = shape;
        object.material = cloth;
        object.frustumCulled = false;
        // (a real shadow from the place's key light: 2026-12-03)
        object.castShadow = true;
        body = object;
      }
    });
    this.body = body;
    this.model = model;
    this.material = cloth;
    this.flash = flash;
    model.scale.setScalar(PERSON_SCALE * this.size);
    this.root = new THREE.Group();
    this.root.add(model);
    this.head = model.getObjectByName("Head") ?? null;
    for (const name of FEATURES) {
      const bone = model.getObjectByName(name);
      if (bone) this.features[name] = { bone, at: bone.position.clone(), turn: bone.quaternion.clone() };
    }
    this.neck = model.getObjectByName("neck_01") ?? null;
    this.hand = model.getObjectByName("hand_r") ?? null;
    this.mixer = new THREE.AnimationMixer(model);
    const action = (name: string) => {
      const clip = clips.get(name);
      if (!clip) throw new Error(`no clip ${name}`);
      return this.mixer.clipAction(clip);
    };
    this.idle = action(this.look.idle);
    this.walk = action(this.look.walk);
    this.jog = action("jog");
    this.punch = action("punch");
    this.hit = action("hit");
    this.getup = action("getup");
    this.flinch = action("flinch");
    this.dance = action("dance");
    this.clips = clips;
    const extra = (name: string) => (clips.has(name) ? action(name) : null);
    this.nod = extra("nod");
    this.shake = extra("no");
    this.eat = extra("eat");
    this.onPhone = action("idle_phone");
    // (the first gesture somewhere in the first quarter of a minute, each body on its own beat)
    this.nextGesture = 4_000 + ((index * 0.7548776662 + 0.21) % 1) * 12_000;
    // locomotion always plays: its weights follow the speed, its time follows the stride (a body that
    // isn't dancing has its dance at no weight, which costs nothing)
    for (const loop of [this.idle, this.walk, this.jog, this.dance]) {
      loop.play();
      loop.setEffectiveWeight(0);
    }
    this.idle.time = (this.seed / (Math.PI * 2)) * this.idle.getClip().duration;
    // nobody dances quite in step with anyone else
    this.dance.time = this.phase * this.dance.getClip().duration;
    this.dance.timeScale = 0.9 + ((index * 0.37) % 1) * 0.2;
    this.walk.timeScale = 0;
    this.jog.timeScale = 0;
    for (const once of [this.punch, this.hit, this.getup, this.flinch, this.nod, this.shake]) {
      if (!once) continue;
      once.setLoop(THREE.LoopOnce, 1);
      once.clampWhenFinished = true;
    }
    if (this.eat) {
      this.eat.play();
      this.eat.setEffectiveWeight(0);
      this.eat.time = this.phase * this.eat.getClip().duration;
    }
    // (a look whose idle is the phone already plays it)
    if (this.onPhone !== this.idle) {
      this.onPhone.play();
      this.onPhone.setEffectiveWeight(0);
      this.onPhone.time = this.phase * this.onPhone.getClip().duration;
    }
  }

  /** Start a one-off clip (a punch, a fall) over whatever the legs are doing; the one before hands over to it. */
  private play(action: THREE.AnimationAction, rate: number, now: number, until: number): void {
    for (const shot of this.shots) {
      shot.until = Math.min(shot.until, now);
      shot.out = 18;
    }
    this.shots = this.shots.filter((shot) => shot.action !== action);
    action.reset();
    action.timeScale = rate;
    action.setEffectiveWeight(0);
    action.play();
    this.shots.push({ action, weight: 0, until, out: 7 });
  }

  /**
   * One frame: `speed` is the body's speed on the floor (the rules' units a second), `pose` what the
   * rules say it's doing.
   */
  update(dt: number, now: number, speed: number, pose: Stance, mood: Mood = "calm", reduced = false, atStall = false): void {
    const step = Math.min(0.05, Math.max(0, dt));
    if ((pose === "stunned" || pose === "dizzy") && this.pose !== pose) this.stunnedAt = now;
    if (pose !== this.pose) {
      if (this.pose === "stunned" || this.pose === "dizzy") {
        // back on their feet: the fall (or the recoil) lets go, back to walking
        for (const shot of this.shots) shot.until = Math.min(shot.until, now);
        this.next = null;
      }
      if (pose === "windup" || (pose === "punch" && this.pose !== "windup")) {
        this.play(this.punch, PUNCH_RATE, now, now + (this.punch.getClip().duration / PUNCH_RATE) * 1000 - 120);
      }
      // the fist going out: the body snaps up a little
      if (pose === "punch") this.squash("snap", now);
      if (pose === "windup" || (pose === "punch" && this.pose !== "windup")) this.punchAt = now;
      // (a phone's punch gets its line's trip back out of its wind-up, engine WINDUP_LEAST_MS: it can land
      // well before the arm would have been out)
      this.hurry = pose === "punch" ? Math.max(0, PUNCH_WINDUP_MS - (now - this.punchAt)) : 0;
      // a wrong punch: it bounces back, then the body stands there swaying, arms hanging as the recoil left
      // them, until the rules let it go
      if (pose === "dizzy") this.play(this.flinch, 1, now, Infinity);
      else if (pose === "stunned") {
        // knocked down, then up again by the time the rules let go (the fall at its own speed)
        const fall = this.hit.getClip().duration;
        this.play(this.hit, 1, now, Infinity);
        this.hitFx = true;
        this.landAt = now + FALL_LANDS * 1000;
        this.fallLandsAt = this.landAt;
        this.flashUntil = now + FLASH_MS;
        this.squash("hit", now);
        this.next = { action: this.getup, rate: this.getup.getClip().duration / Math.max(0.3, STUN_MS / 1000 - fall), at: now + fall * 1000 };
      }
      this.pose = pose;
    }
    if (this.next && now >= this.next.at) {
      this.play(this.next.action, this.next.rate, now, Infinity);
      this.next = null;
    }
    // a bang close by: a start (the foul's recoil, quicker), for anyone on their feet and not mid-punch
    if (mood === "fright" && this.mood !== "fright" && (pose === "idle" || pose === "walk" || pose === "glance")) {
      this.play(this.flinch, 1.4, now, now + (this.flinch.getClip().duration / 1.4) * 1000 - 80);
    }
    this.mood = mood;
    // the one-off clips' shares: in fast, out at their end (a stun holds the last frame while it lasts)
    let overlay = 0;
    for (const shot of this.shots) {
      const holding = now < shot.until;
      shot.weight = damp(shot.weight, holding ? 1 : 0, holding ? 18 : shot.out, step);
      overlay += shot.weight;
    }
    for (const shot of this.shots) if (shot.weight < 0.01 && now >= shot.until) shot.action.stop();
    this.shots = this.shots.filter((shot) => shot.weight >= 0.01 || now < shot.until);
    const share = overlay > 1 ? 1 / overlay : 1;
    for (const shot of this.shots) shot.action.setEffectiveWeight(shot.weight * share);
    // the legs: standing, walking or jogging, by speed (in the clips' metres a second, for this body's
    // own legs: a taller body takes longer strides)
    const metres = (speed * SCENE_PER_WORLD) / (PERSON_SCALE * this.size * LEGS);
    this.moving = damp(this.moving, smoothstep(0.1, 0.4, metres), 10, step);
    this.jogging = damp(this.jogging, smoothstep(JOG_FROM, JOG_FULL, metres), 6, step);
    const walkCycle = WALK_SPEED * this.walk.getClip().duration;
    const jogCycle = JOG_SPEED * this.jog.getClip().duration;
    // one stride clock for both, so their feet agree while they blend and nothing slides
    this.phase = (this.phase + (metres * step) / (walkCycle + (jogCycle - walkCycle) * this.jogging)) % 1;
    this.walk.time = this.phase * this.walk.getClip().duration;
    this.jog.time = this.phase * this.jog.getClip().duration;
    const legs = 1 - Math.min(1, overlay);
    // dancing takes the whole body (in over a third of a second, out a little slower)
    this.dancing = damp(this.dancing, pose === "dance" ? 1 : 0, pose === "dance" ? 9 : 6, step);
    // standing at a night market stall, anyone eats (a player tasting, or a passer-by: the same)
    const eats = !!this.eat && atStall && pose === "idle" && metres < 0.2;
    this.eating = damp(this.eating, eats ? 1 : 0, eats ? 5 : 8, step);
    // the lights out: anyone standing still looks at their phone (a player too)
    const phones = mood === "dark" && (pose === "idle" || pose === "glance") && metres < 0.2;
    this.phoning = damp(this.phoning, phones ? 1 : 0, phones ? 6 : 9, step);
    const holding = this.held ? 1 : 0;
    const free = legs * (1 - this.dancing) * (1 - this.eating) * (1 - this.phoning) * (1 - holding);
    const phone = this.phoning * legs * (1 - this.dancing) * (1 - this.eating) * (1 - holding);
    this.idle.setEffectiveWeight((1 - this.moving) * free + (this.onPhone === this.idle ? phone : 0));
    this.walk.setEffectiveWeight(this.moving * (1 - this.jogging) * free);
    this.jog.setEffectiveWeight(this.moving * this.jogging * free);
    this.dance.setEffectiveWeight(this.dancing * legs * (1 - holding));
    this.eat?.setEffectiveWeight(this.eating * legs * (1 - this.dancing) * (1 - holding));
    if (this.onPhone !== this.idle) this.onPhone.setEffectiveWeight(phone);
    this.held?.setEffectiveWeight(holding * legs);
    this.gesture(now, pose, mood, eats);
    if (this.hurry > 0) {
      const gain = Math.min(this.hurry, step * 1000 * HURRY);
      this.hurry -= gain;
      this.punchAt -= gain;
      this.punch.time += (gain / 1000) * PUNCH_RATE;
    }
    this.mixer.update(step);
    if (this.head && pose !== "stunned") this.head.quaternion.multiply(this.yawKick.setFromAxisAngle(RIGHT, CHIN_UP));
    this.punchOut(now, step);
    this.sway(now, step, pose === "dizzy" && !reduced);
    // a glance: the head looks one way, then the other (by hand, after the clips have had their say)
    this.glance = damp(this.glance, pose === "glance" ? 1 : 0, 5, step);
    if (this.glance > 0.01 && this.head && this.neck) {
      const look = Math.tanh(Math.sin((now / 1000) * 1.7 + this.seed) * 2.6) * 0.85 * this.glance;
      this.neck.quaternion.multiply(this.yawKick.setFromAxisAngle(UP, look * 0.35));
      this.head.quaternion.multiply(this.yawKick.setFromAxisAngle(UP, look * 0.65));
    }
    // fireworks overhead: the head tips back to watch (standing or walking, not while down or dancing)
    const watching = mood === "sky" && pose !== "stunned" && pose !== "dizzy" && pose !== "dance" ? 1 : 0;
    this.sky = damp(this.sky, watching, watching ? 4 : 6, step);
    if (this.sky > 0.01 && this.head && this.neck) {
      this.neck.quaternion.multiply(this.yawKick.setFromAxisAngle(RIGHT, -0.32 * this.sky));
      this.head.quaternion.multiply(this.yawKick.setFromAxisAngle(RIGHT, -0.42 * this.sky));
    }
    this.express(now, step, pose, mood);
    // the floor coming up to meet a fallen body
    if (now >= this.fallLandsAt) {
      this.fallLandsAt = Infinity;
      this.squash("land", now);
    }
    this.feel(now, reduced);
  }

  /**
   * Now and then someone standing about nods or shakes their head: after a second and a half standing
   * still, on its own beat (nine to eighteen seconds apart), never while busy, watching or eating. The
   * same for every body (a player standing still nods like anyone).
   */
  private gesture(now: number, pose: Stance, mood: Mood, eats: boolean): void {
    if (!this.nod || !this.shake) return;
    const standing = pose === "idle" && this.moving < 0.05 && mood === "calm" && !eats && !this.held && this.shots.length === 0;
    if (!standing) {
      this.stillSince = now;
      return;
    }
    if (now - this.stillSince < 1_500 || now < this.nextGesture) return;
    this.gestures++;
    const action = (this.gestures + Math.floor(this.seed * 3)) % 3 === 0 ? this.shake : this.nod;
    this.play(action, 1.1, now, now + (action.getClip().duration / 1.1) * 1000 - 200);
    this.nextGesture = now + 9_000 + ((this.seed * 1.31 + this.gestures * 0.618) % 1) * 9_000;
  }

  /** Hold a clip for good: someone beside the place, not in the crowd (ui/extras.ts). */
  hold(name: string): boolean {
    const clip = this.clips.get(name);
    if (!clip) return false;
    this.held = this.mixer.clipAction(clip);
    this.held.play();
    this.held.time = this.phase * clip.duration;
    this.held.setEffectiveWeight(1);
    return true;
  }

  private squash(kind: keyof typeof SQUASH, now: number): void {
    this.squashAt = now;
    this.squashKind = kind;
  }

  /**
   * The fist: out as the rules land the punch, back as it lets go; it grows on the way, and the body
   * leans into it. A wrong punch (stopped mid-punch) draws it in at once.
   */
  private punchOut(now: number, step: number): void {
    const into = now - this.punchAt;
    const out = this.pose === "windup" || this.pose === "punch" ? smoothstep(PUNCH_WINDUP_MS * 0.35, PUNCH_WINDUP_MS, into) * (1 - smoothstep(PUNCH_WINDUP_MS + 130, PUNCH_WINDUP_MS + 380, into)) : 0;
    this.punched = out > this.punched ? out : damp(this.punched, out, 16, step);
    this.hand?.scale.setScalar(1 + FIST * this.punched);
    this.reached = LUNGE * this.punched;
    this.model.position.z = this.reached;
  }

  /** Dizzy from a wrong punch: round it leans from the feet up, like a top running down, and the head lolls a little behind. */
  private sway(now: number, step: number, dizzy: boolean): void {
    this.dizziness = damp(this.dizziness, dizzy ? 1 : 0, dizzy ? 7 : 9, step);
    if (this.dizziness < 0.005) {
      if (this.dizziness) this.model.rotation.set(0, 0, 0);
      this.dizziness = 0;
      return;
    }
    const at = (now / SWAY_MS) * Math.PI * 2 + this.seed;
    this.model.rotation.set(Math.sin(at) * SWAY * this.dizziness, 0, Math.cos(at) * SWAY * this.dizziness);
    if (!this.head) return;
    this.head.quaternion.multiply(this.yawKick.setFromAxisAngle(RIGHT, Math.sin(at - 0.9) * LOLL * this.dizziness));
    this.head.quaternion.multiply(this.yawKick.setFromAxisAngle(AHEAD, -Math.cos(at - 0.9) * LOLL * this.dizziness));
  }

  /** The blow's flash and the squash and stretch (none with reduced motion), the same for every body. */
  private feel(now: number, reduced: boolean): void {
    if (this.body && this.flash && this.material) this.body.material = !reduced && now < this.flashUntil ? this.flash : this.material;
    const shape = SQUASH[this.squashKind];
    const age = (now - this.squashAt) / shape.ms;
    // (from the squash past rest and back: the body springs)
    const amount = reduced || age >= 1 || age < 0 ? 0 : 1 - backOut(age);
    this.root.scale.set(1 + shape.wide * amount, 1 - shape.tall * amount, 1 + shape.wide * amount);
  }

  /** The face: where its five shapes are headed by what the body is doing and what's around it, and a blink now and then. */
  private express(now: number, step: number, pose: Stance, mood: Mood): void {
    const face = this.face;
    const aim = this.faceAim;
    aim.fill(0);
    aim[FACE.smile] = this.temper;
    if (pose === "windup" || pose === "punch") {
      // a punch: brows down, a shout
      aim[FACE.angry] = 1;
      aim[FACE.open] = 0.55;
      aim[FACE.smile] = 0;
    } else if (pose === "dizzy") {
      // a wrong punch: a wince as it bounces back, then a daze, mouth open and eyes half shut
      const dazed = now - this.stunnedAt > 450;
      aim[FACE.open] = dazed ? 0.7 : 0.55;
      aim[FACE.up] = dazed ? 0.75 : 0.3;
      aim[FACE.angry] = dazed ? 0 : 0.6;
      aim[FACE.blink] = 0.5;
      aim[FACE.smile] = 0;
    } else if (pose === "stunned") {
      // knocked down: a gasp, then eyes shut while on the floor
      const down = now - this.stunnedAt > 450;
      aim[FACE.open] = down ? 0.25 : 1;
      aim[FACE.up] = 1;
      aim[FACE.angry] = 0;
      aim[FACE.blink] = down ? 0.9 : 0;
      aim[FACE.smile] = 0;
    } else if (pose === "dance") {
      aim[FACE.smile] = 1;
      aim[FACE.up] = 0.45;
    } else if (mood === "sky") {
      aim[FACE.smile] = 0.75;
      aim[FACE.up] = 0.7;
      aim[FACE.open] = 0.3;
    } else if (mood === "fright") {
      aim[FACE.open] = 0.8;
      aim[FACE.up] = 1;
      aim[FACE.smile] = 0;
    } else if (pose === "glance" || mood === "watch") aim[FACE.up] = 0.35;
    for (let shape = 0; shape < FACES; shape++) face[shape] = damp(face[shape], aim[shape], shape === FACE.blink ? 22 : 14, step);
    let shut = face[FACE.blink];
    // a blink every three to five seconds, each body on its own beat (not while the eyes are wide)
    if (aim[FACE.up] < 0.9) {
      const every = 3 + ((this.seed * 0.7) % 2);
      const into = ((now / 1000 + this.seed * 3.1) % every) / 0.14;
      if (into < 1) shut = Math.max(shut, Math.sin(into * Math.PI));
    }
    this.shut = shut;
    const [open, smile, up, angry] = [face[FACE.open], face[FACE.smile], face[FACE.up], face[FACE.angry]];
    const { eye_l, eye_r, brow_l, brow_r, mouth, mouth_l, mouth_r, gape } = this.features;
    // an eye shuts to a line, and goes wide with the brows; a grin half shuts it from below
    const tall = (1 - 0.9 * shut) * (1 + 0.16 * up - 0.18 * Math.max(0, smile - 0.4) - 0.12 * angry);
    for (const eye of [eye_l, eye_r]) eye?.bone.scale.set(1 + 0.12 * shut, tall, 1);
    // the brows: up, or down and together
    for (const [brow, side] of [[brow_l, 1], [brow_r, -1]] as const) {
      if (!brow) continue;
      brow.bone.position.copy(brow.at).addScaledVector(UP, 0.026 * up - 0.02 * angry);
      brow.bone.quaternion.copy(brow.turn).multiply(this.yawKick.setFromAxisAngle(AHEAD, side * (0.42 * angry - 0.1 * up)));
    }
    // the mouth: a line, wider with its corners up as it smiles; opening, it draws in to an oval that grows
    const agape = smoothstep(0.12, 0.9, open);
    gape?.bone.scale.setScalar(Math.max(0.001, agape * (1 + 0.15 * smile)));
    const line = Math.max(0.001, 1 - 1.25 * agape);
    mouth?.bone.scale.set(line * (1 + 0.12 * smile), line, 1);
    for (const [corner, side] of [[mouth_l, 1], [mouth_r, -1]] as const) {
      if (!corner) continue;
      corner.bone.position.copy(corner.at);
      corner.bone.position.x += side * (0.01 * smile - 0.034 * agape);
      corner.bone.position.y += 0.013 * smile - 0.012 * angry;
      corner.bone.scale.setScalar(line);
    }
  }

  /** The face this frame, by its shapes (the eyes' with their blink), for the tests. */
  get expression(): readonly number[] {
    return Array.from(this.face, (value, shape) => (shape === FACE.blink ? this.shut : value));
  }

  /** How far into looking at its phone this body is (0 to 1: the lights out), and where the phone is (its right hand). */
  get phoneLit(): number {
    return this.phoning;
  }

  phonePosition(target: THREE.Vector3): THREE.Vector3 {
    if (this.hand) return this.hand.getWorldPosition(target);
    return target.copy(this.root.position).setY(PERSON_HEIGHT * this.size * 0.6);
  }

  /** Where the head is this frame, in the scene, once its clips have moved it (what floats over it: the dizzy stars). */
  headPosition(target: THREE.Vector3): THREE.Vector3 {
    if (this.head) return this.head.getWorldPosition(target);
    return target.copy(this.root.position).setY(PERSON_HEIGHT * this.size * 0.92);
  }

  /** This body's own parts go (its clock and its skeleton); the shared shapes and looks stay for the next round. */
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.root.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    });
  }
}

let kit: Promise<PeopleKit> | null = null;
/**
 * The people, loaded once and kept for every round after (the lobby starts it, so a round begins with
 * them); a failed load is tried again next time.
 */
export function peopleKit(): Promise<PeopleKit> {
  kit ??= loadPeople().catch((error) => {
    kit = null;
    throw error;
  });
  return kit;
}
