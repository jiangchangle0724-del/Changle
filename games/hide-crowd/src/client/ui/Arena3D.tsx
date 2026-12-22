import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frameFloor, type FloorBox, type ScreenMargins } from "../camera";
import { pixelRatioForQuality, INITIAL_RENDER_QUALITY, observeRenderQuality, percentile95, type RenderQuality } from "../renderQuality";
import { carried, drawn } from "../predict";
import { ARENA, BLACKOUT_MS, BLAST_RADIUS, CRACKER_FLIGHT_MS, SPOT_MS, DRILL_GO_MS, DRILL_MS, PLAYER_SPEED, PUNCH_WINDUP_MS, reachTo, STALLS, stallAt } from "../../engine";
import type { ArenaId, MomentKind, Pose } from "../../engine";
import type { AvatarView, BikeView, CrackerView, SpotView } from "../../room/protocol";
import type { NetStats } from "./Room";
import { art } from "../base";
import { t } from "../i18n";
import { reducedNow } from "../prefs";
import { lookOf, peopleKit, Person, SCENE_PER_WORLD, setRim, type Mood, type PeopleKit } from "../people";
import { addEnvironmentalLandmarks } from "./landmarks";
import { addBike } from "./bike";
import { addCinema } from "./cinema";
import { addCrackers } from "./crackers";
import { addEffects } from "./effects";
import { addExtras, type Extras } from "./extras";
import { addPhones, blackoutDark, DARK_KEEPS } from "./lights";
import { addSwitches } from "./switches";
import { addQuestSpots } from "./questSpots";
import { addSpot } from "./spot";
import { addMarket, paintAsphalt, type Market, type MarketPalette } from "./market";
import { Shake, TRAUMA } from "./shake";
import { addFloorArt, type FloorArtPalette } from "./floorArt";
import { dangoPaint, type DangoMood } from "../dango";
import { CLOSE_AFTER_MS } from "./useLanded";
import { addMarker, MARKER_Y, paintName, type Marker } from "./marker";
import { onPhoto } from "./snapshot";
import { addPartyLight, PARTY_FROM_MS, partySpots, partyStep, partyWay, type PartySpot } from "./party";
import { addSteam, shimmer } from "./ambience";

/** How far the theatre's house lights go down while its follow spot sweeps (1 would be the transit hall's dark). */
const HOUSE_DOWN = 0.62;

/** Start fetching the people's files (with the arena's own code, while the lobby is up). */
export function preloadPeople(): void {
  void peopleKit().catch(() => undefined);
}

interface Props {
  avatars: AvatarView[];
  arena: ArenaId;
  drift: { x: number; y: number };
  /** this phone's top speed (for predicting its own body between frames) */
  maxSpeed: number;
  /** when the latest frame was made, on this device's clock (Room.tsx) */
  receivedAt: number;
  /** this phone's round trip to the room (ms): its own body is drawn that much further on (predict.ts) */
  lead?: number;
  /** the line to the room, for the ?fps=1 numbers */
  net?: NetStats;
  /** this phone's latest punch (its clock): the wind-up shows at once, before the room's frame of it */
  punchAt?: number;
  impactId: number;
  impactType: "tag" | "foul" | "swing" | "hide" | "blast" | "bike" | "over";
  /** the night market: the latest stall tasted (it flashes for everyone), and whether that bite was a feast */
  flash?: { id: number; stall: number; feast: boolean } | null;
  /** the crowd's moment, while it lasts (the night market's firecrackers and fireworks go off in it, the theatre's drill calls in it, the seawall's bike rides through in it) */
  moment?: { kind: MomentKind; endsInMs?: number; crackers?: CrackerView[]; bike?: BikeView; spot?: SpotView } | null;
  /** someone else's distraction, for a moment: where its passer-by swung (the camera glances there) */
  glance?: { x: number; y: number; endsInMs: number } | null;
  /** the transit hall: the light switch pulled last, while it's down (GameView.lights) */
  lights?: { box: number; sinceMs: number } | null;
  /** the round has just begun on this screen: open on the camera's sweep into the game's view */
  intro?: boolean;
  /** the big screen: its lights glow (a bloom over the picture) and its shadows are the sharpest */
  bigScreen?: boolean;
  /**
   * the big screen's replay (replay.ts), while it plays: the avatars are its frames; everything moves at
   * `pace`, the camera comes down to `focus` (world units) from `angle`, `hit` turns 1 as the blow lands
   * again, and `names` says whose bodies those are
   */
  replay?: { focus: { x: number; y: number }; angle: number; pace: number; hit: number; tag: boolean; names: { body: number; name: string; seat: number; mood: DangoMood }[] } | null;
  /** a won round's results are up: where on the screen (-1 to 1 each way) the winner's shot leaves the winner standing beside them */
  aside?: { x: number; y: number } | null;
  /** this phone's player: their colour, and the face over their body (none on the big screen, or watching) */
  you?: { seat: number; mood: DangoMood } | null;
  /** a punch thrown now would reach someone: whoever it is gets a ring */
  aiming?: boolean;
  label: string;
  youLabel: string;
  fallback: ComponentChildren;
}

interface Visual {
  x: number;
  z: number;
  facing: number;
  speed: number;
  lean: number;
  roll: number;
  /** knocked back: which way the body faces while it flies (towards the blow), or null */
  push: number | null;
  pose: Pose;
  poseStartedAt: number;
}
type FrameMetrics = { fps: number; avg: number; p95: number; slow: number; quality: RenderQuality; dpr: number; draws: number; js: number; trip: number; late: number };
interface Palette {
  bg: string;
  sky: string;
  land: string;
  foliage: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  warn: string;
  danger: string;
  /** the floors, in daylight: lawn, the station's tiles, the courtyard's flagstones, and what lies on them */
  lawn: string;
  lawn2: string;
  lawnLight: string;
  tile: string;
  tile2: string;
  inlay: string;
  stone: string;
  stone2: string;
  petal: string;
  daisy: string;
  sea: string;
  /** what lies on the floors beyond their pattern (floorArt.ts): the seawall's paving and gravel, the
   * cedars' shade, fallen leaves, moss, steel, the station's yellow strip, road paint and grime */
  path: string;
  path2: string;
  gravel: string;
  shade: string;
  leaf1: string;
  leaf2: string;
  leaf3: string;
  ginkgo: string;
  moss: string;
  steel: string;
  tactile: string;
  marking: string;
  grime: string;
  /** the night market: the lot's asphalt and paint, the bulbs, the dusk, the four stalls' canvas */
  asphalt: string;
  asphalt2: string;
  paint: string;
  bulb: string;
  dusk: string;
  stall0: string;
  stall1: string;
  stall2: string;
  stall3: string;
  /** the dizzy stars round a stunned head */
  star: string;
  /** the night market's firecrackers: their paper, and the smoke of their bang */
  cracker: string;
  screen: string;
  bike: string;
  tyre: string;
  saddle: string;
  wicker: string;
  smoke: string;
  /** the "you" marker: the game's gel, night-colored text */
  me: string;
  onMe: string;
  font: string;
  textFont: string;
}

const MAX_CHARACTERS = 26;
/** a name over a body at the end (scene units) */
const TAG = { wide: 2.9, tall: 0.87 } as const;
/** a frame this long after the last (back from the background, a long stall): every body is put straight where it is */
const SNAP_AFTER_MS = 400;
// (the rules' floor in scene units, SCENE_PER_WORLD, is the people's too: people.ts)
const sceneX = (x: number) => (x - ARENA.width / 2) * SCENE_PER_WORLD;
const sceneZ = (y: number) => (y - ARENA.height / 2) * SCENE_PER_WORLD;
/** where anyone can stand (the rules keep everyone inside the margins), and how tall a person stands */
const FLOOR_BOX: FloorBox = {
  halfWidth: sceneX(ARENA.width - ARENA.marginX) + 0.95,
  near: sceneZ(ARENA.height - ARENA.marginY),
  far: sceneZ(ARENA.marginY),
  // (the top of the "you" marker over a head: the back row's has to be on screen too)
  height: 3.3
};
/** the people's shadows lie over the floor, its art and the transit hall's walkways (0.012) */
const SHADOW_Y = 0.016;
/** the floor reaches past every edge of the screen (the camera sees about 12 units behind the crowd on a big screen) */
const GROUND_SIZE = { x: 48, z: 36, centerZ: -4 };
/** the seawall's stone edge, just beyond the set's railing; the sea lies past it */
const SEAWALL_Z = -7.85;
/** the courtyard's set sits this much further back, so the front row stands before the stage, not in it */
const SET_OFFSET_Z: Record<ArenaId, number> = { plaza: 0, metro: 0, gallery: -0.65, market: 0 };
/** one repeat of the floor's pattern, in scene units */
const GROUND_TILE = 12;
/** the screen kept clear of the crowd: the top bar, the bottom edge, the sides */
const PHONE_MARGINS: ScreenMargins = { top: 0.12, bottom: 0.07, side: 0.02 };
const TV_MARGINS: ScreenMargins = { top: 0.15, bottom: 0.1, side: 0.04 };
const ARENA_DRESSING: Record<ArenaId, string> = {
  plaza: art("seawall-dressing.glb"),
  metro: art("transit-dressing.glb"),
  gallery: art("courtyard-dressing.glb"),
  market: art("market-dressing.glb")
};

function disposeTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
      geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) materials.add(material);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

/** The arena's own colors (the --arena-* art colors at the top of styles.css), and the gel for the marker. */
function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--arena-bg", "#121628"),
    sky: read("--arena-sky", "#16203a"),
    land: read("--arena-land", "#3c4669"),
    foliage: read("--arena-foliage", "#5fc48a"),
    surface: read("--arena-surface", "#1c2238"),
    surface2: read("--arena-surface-2", "#242b47"),
    ink: read("--arena-ink", "#f1e6cf"),
    muted: read("--arena-muted", "#b4ad9b"),
    line: read("--arena-line", "#303a5a"),
    accent: read("--arena-accent", "#ff8a6b"),
    warn: read("--arena-warn", "#ffb36b"),
    danger: read("--arena-danger", "#ff8a7f"),
    lawn: read("--arena-lawn", "#6aaf45"),
    lawn2: read("--arena-lawn-2", "#4f9135"),
    lawnLight: read("--arena-lawn-light", "#8fca5c"),
    tile: read("--arena-tile", "#d3c8b8"),
    tile2: read("--arena-tile-2", "#b9aa94"),
    inlay: read("--arena-inlay", "#b8694b"),
    stone: read("--arena-stone", "#d9c19c"),
    stone2: read("--arena-stone-2", "#c0a37a"),
    petal: read("--arena-petal", "#ee9fb6"),
    daisy: read("--arena-daisy", "#fbf4e2"),
    sea: read("--arena-sea", "#3b8db5"),
    path: read("--arena-path", "#c8bfae"),
    path2: read("--arena-path-2", "#a89d8b"),
    gravel: read("--arena-gravel", "#cdbb98"),
    shade: read("--arena-shade", "#173018"),
    leaf1: read("--arena-leaf-1", "#d9822b"),
    leaf2: read("--arena-leaf-2", "#b8432c"),
    leaf3: read("--arena-leaf-3", "#e2b43c"),
    ginkgo: read("--arena-ginkgo", "#e9b827"),
    moss: read("--arena-moss", "#6d8a3a"),
    steel: read("--arena-steel", "#9aa1a9"),
    tactile: read("--arena-tactile", "#f0c02e"),
    marking: read("--arena-marking", "#f6f2e8"),
    grime: read("--arena-grime", "#14120f"),
    asphalt: read("--arena-asphalt", "#2c303b"),
    asphalt2: read("--arena-asphalt-2", "#3a3f4d"),
    paint: read("--arena-paint", "#e6dcc0"),
    bulb: read("--arena-bulb", "#ffd58a"),
    dusk: read("--arena-dusk", "#34396b"),
    stall0: read("--stall-0", "#c8443a"),
    stall1: read("--stall-1", "#2e8c86"),
    stall2: read("--stall-2", "#7a5cb0"),
    stall3: read("--stall-3", "#d99a2b"),
    star: read("--arena-star", "#f5df3b"),
    cracker: read("--arena-cracker", "#d4282c"),
    screen: read("--arena-screen", "#cfe6ff"),
    bike: read("--arena-bike", "#2f9fb0"),
    tyre: read("--arena-tyre", "#1d1f24"),
    saddle: read("--arena-saddle", "#6b4630"),
    wicker: read("--arena-wicker", "#c79b5f"),
    smoke: read("--arena-smoke", "#cfc8bd"),
    me: read("--gel", "#7be55c"),
    onMe: read("--night", "#0e0c22"),
    font: read("--font-display", "sans-serif"),
    textFont: read("--font-text", "sans-serif")
  };
}

function marketPalette(palette: Palette): MarketPalette {
  return {
    asphalt: palette.asphalt,
    asphalt2: palette.asphalt2,
    paint: palette.paint,
    bulb: palette.bulb,
    dusk: palette.dusk,
    stalls: [palette.stall0, palette.stall1, palette.stall2, palette.stall3],
    sparks: [palette.bulb, palette.me, palette.accent, palette.stall2, palette.stall1],
    ink: palette.ink
  };
}

function floorArtPalette(palette: Palette): FloorArtPalette {
  return {
    lawn: palette.lawn,
    lawn2: palette.lawn2,
    lawnLight: palette.lawnLight,
    tile: palette.tile,
    tile2: palette.tile2,
    stone: palette.stone,
    stone2: palette.stone2,
    petal: palette.petal,
    daisy: palette.daisy,
    path: palette.path,
    path2: palette.path2,
    gravel: palette.gravel,
    shade: palette.shade,
    leaves: [palette.leaf1, palette.leaf2, palette.leaf3],
    ginkgo: palette.ginkgo,
    moss: palette.moss,
    steel: palette.steel,
    tactile: palette.tactile,
    asphalt: palette.asphalt,
    asphalt2: palette.asphalt2,
    dusk: palette.dusk,
    paint: palette.paint,
    bulb: palette.bulb,
    stalls: [palette.stall0, palette.stall1, palette.stall2, palette.stall3],
    white: palette.marking,
    dark: palette.grime,
    font: palette.font,
    textFont: palette.textFont
  };
}

/**
 * Each place's daylight (the night market lights itself: market.ts). The seawall: a low November sun,
 * warm, with the sky's blue in the shade and the lawn's green under everything. The transit hall:
 * even, white, from above, as a station's lights are. The courtyard: late afternoon, golden, from the
 * side, the warm stone throwing it back.
 */
function lightPlace(arena: ArenaId, palette: Palette, ambient: THREE.HemisphereLight, key: THREE.DirectionalLight, fill: THREE.DirectionalLight): void {
  const mix = (a: string, b: string, amount: number) => new THREE.Color(a).lerp(new THREE.Color(b), amount);
  if (arena === "plaza") {
    ambient.color.copy(mix(palette.ink, palette.sea, 0.2));
    ambient.groundColor.copy(mix(palette.lawn2, palette.bg, 0.35));
    // (a sunnier balance since the key light casts real shadows: a little less sky, a little more sun)
    ambient.intensity = 2.2;
    key.color.copy(mix(palette.ink, palette.bulb, 0.3));
    key.intensity = 3.8;
    key.position.set(-9, 14, 9);
    fill.color.copy(mix(palette.ink, palette.sea, 0.45));
    fill.intensity = 0.9;
  } else if (arena === "metro") {
    ambient.color.copy(mix(palette.ink, palette.marking, 0.6));
    ambient.groundColor.copy(mix(palette.tile2, palette.bg, 0.4));
    ambient.intensity = 2.8;
    key.color.copy(mix(palette.ink, palette.marking, 0.75));
    key.intensity = 2.7;
    key.position.set(-2, 18, 5);
    fill.color.copy(mix(palette.ink, palette.steel, 0.4));
    fill.intensity = 0.95;
  } else if (arena === "gallery") {
    ambient.color.copy(mix(palette.ink, palette.stone, 0.2));
    ambient.groundColor.copy(mix(palette.stone2, palette.bg, 0.45));
    ambient.intensity = 2.15;
    key.color.copy(mix(palette.ink, palette.bulb, 0.6));
    key.intensity = 3.8;
    key.position.set(-11, 12, 7);
    fill.color.copy(mix(palette.ink, palette.sea, 0.5));
    fill.intensity = 0.7;
  }
}

/** the most pixels the big screen's picture goes through the glow at (a 1080p screen's, about) */
const GLOW_PIXELS = 2_200_000;
/** how far the key light's shadow reaches from the middle of the floor, every way (scene units) */
const SHADOW_REACH = 14;
/** the key light's shadow map: the big screen's sharpest, a phone's lighter, smaller as the quality drops */
const SHADOW_MAP: Record<"big" | "phone", Record<RenderQuality, number>> = {
  big: { high: 2048, balanced: 2048, efficient: 1024 },
  phone: { high: 1024, balanced: 1024, efficient: 512 }
};
/**
 * The big screen's glow in each place: how strong, how wide, and from how bright (a linear light
 * level, before the tone): by day only the brightest things glow; at the night market, its lights.
 */
const GLOW: Record<ArenaId, { strength: number; radius: number; threshold: number }> = {
  plaza: { strength: 0.32, radius: 0.45, threshold: 1.25 },
  metro: { strength: 0.38, radius: 0.5, threshold: 1.1 },
  gallery: { strength: 0.5, radius: 0.55, threshold: 1.25 },
  market: { strength: 1.1, radius: 0.6, threshold: 0.86 }
};

/**
 * Who casts the key light's shadow and who takes it: every solid lit thing casts and takes it; the
 * floor and see-through things only take it; the unlit (the glows, the confetti, the marks) neither.
 * The people's bodies cast it (people.ts).
 */
function shade(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.SkinnedMesh || object.userData.noShadow) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const lit = materials.every((material) => material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial);
    if (!lit) return;
    object.receiveShadow = true;
    object.castShadow = object.name !== "floor" && !materials.some((material) => material.transparent);
  });
}

/** how strong the winner's light is: by day the floor is bright already, and the light would only burn it out */
const PARTY_LIGHT: Record<ArenaId, number> = { plaza: 0.5, metro: 0.45, gallery: 0.36, market: 1 };
/** how strong the people's rim light is in each place (the night market's dark needs the most) */
const RIM: Record<ArenaId, number> = { plaza: 0.28, metro: 0.32, gallery: 0.3, market: 0.46 };

function lightTint(palette: Palette): string {
  const surface = new THREE.Color(palette.surface);
  return surface.r + surface.g + surface.b < 1.2 ? palette.ink : palette.surface;
}

function darkTint(palette: Palette): string {
  const ink = new THREE.Color(palette.ink);
  return ink.r + ink.g + ink.b > 1.35 ? palette.surface : palette.ink;
}

function makeMaterial(color: string, roughness = 0.82, token?: keyof Palette): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  if (token) material.userData.paletteToken = token;
  return material;
}

function makeBox(scene: THREE.Scene, size: [number, number, number], position: [number, number, number], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  scene.add(mesh);
  return mesh;
}

function makeCylinder(scene: THREE.Scene, radius: number, height: number, position: [number, number, number], material: THREE.Material, sides = 8): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, sides), material);
  mesh.position.set(...position);
  scene.add(mesh);
  return mesh;
}

/** A fixed sequence of numbers between 0 and 1, so the floor is drawn the same on every screen. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const FLOOR_PX = 1024;

/**
 * The four floors, drawn once on a canvas that repeats every GROUND_TILE units: the seawall's mown
 * lawn, the transit hall's stone tiles and the courtyard's flagstones with a few blossom petals, in
 * daylight like the places in the pictures, and the night market's parking lot after dark.
 */
function paintFloor(context: CanvasRenderingContext2D, arena: ArenaId, palette: Palette): void {
  const random = seeded(arena === "plaza" ? 11 : arena === "metro" ? 23 : arena === "gallery" ? 37 : 53);
  if (arena === "market") {
    paintAsphalt(context, FLOOR_PX, marketPalette(palette), random);
    return;
  }
  const size = FLOOR_PX;
  const mix = (a: string, b: string, amount: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString();
  const tint = (value: string, alpha: number) => {
    const color = new THREE.Color(value);
    return `rgba(${Math.round(color.r * 255)},${Math.round(color.g * 255)},${Math.round(color.b * 255)},${alpha})`;
  };
  // a small mark drawn again across the edges it touches, so the floor repeats without a seam
  const wrapped = (x: number, y: number, reach: number, draw: (x: number, y: number) => void) => {
    const xs = x < reach ? [x, x + size] : x > size - reach ? [x, x - size] : [x];
    const ys = y < reach ? [y, y + size] : y > size - reach ? [y, y - size] : [y];
    for (const px of xs) for (const py of ys) draw(px, py);
  };

  if (arena === "plaza") {
    context.fillStyle = palette.lawn;
    context.fillRect(0, 0, size, size);
    // mown stripes, as a park's lawn has
    const stripe = size / 8;
    for (let band = 0; band < 8; band++) {
      context.fillStyle = band % 2 === 0 ? tint(palette.lawnLight, 0.32) : tint(palette.lawn2, 0.22);
      context.fillRect(band * stripe, 0, stripe, size);
    }
    // blades: short strokes, darker and lighter
    context.lineWidth = 1.4;
    context.lineCap = "round";
    for (let blade = 0; blade < 14_000; blade++) {
      const x = random() * size;
      const y = random() * size;
      const length = 3 + random() * 6;
      const lean = (random() - 0.5) * 0.9;
      context.strokeStyle = random() < 0.55 ? tint(palette.lawn2, 0.32 + random() * 0.3) : tint(palette.lawnLight, 0.24 + random() * 0.28);
      wrapped(x, y, 10, (px, py) => {
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(px + lean * length, py - length);
        context.stroke();
      });
    }
    // clover and daisies, here and there
    for (let flower = 0; flower < 90; flower++) {
      const x = random() * size;
      const y = random() * size;
      context.fillStyle = flower % 5 === 0 ? tint(palette.petal, 0.85) : tint(palette.daisy, 0.8);
      wrapped(x, y, 4, (px, py) => {
        context.beginPath();
        context.arc(px, py, 1.6 + random() * 1.2, 0, Math.PI * 2);
        context.fill();
      });
    }
    return;
  }

  if (arena === "metro") {
    // large stone tiles with thin grout, each a shade apart, flecked like terrazzo
    context.fillStyle = mix(palette.tile2, palette.bg, 0.22);
    context.fillRect(0, 0, size, size);
    const tiles = 8;
    const step = size / tiles;
    for (let row = 0; row < tiles; row++) {
      for (let column = 0; column < tiles; column++) {
        const x = column * step;
        const y = row * step;
        context.fillStyle = mix(palette.tile, palette.tile2, random() * 0.45);
        context.fillRect(x + 2, y + 2, step - 4, step - 4);
        for (let fleck = 0; fleck < 70; fleck++) {
          context.fillStyle = random() < 0.5 ? tint(palette.tile2, 0.5) : tint(palette.daisy, 0.45);
          context.fillRect(x + 4 + random() * (step - 10), y + 4 + random() * (step - 10), 1.5 + random() * 1.5, 1.5 + random() * 1.5);
        }
      }
    }
    // a terracotta inlay line every four tiles, as the station's floor has
    context.fillStyle = palette.inlay;
    for (const y of [0, size / 2]) {
      context.fillRect(0, y + step * 2 - 7, size, 14);
    }
    return;
  }

  // the courtyard: flagstones in rows, a few petals from the blossom trees
  context.fillStyle = mix(palette.stone2, palette.bg, 0.24);
  context.fillRect(0, 0, size, size);
  const rows = 8;
  const height = size / rows;
  for (let row = 0; row < rows; row++) {
    let x = random() * 96;
    const end = x + size;
    while (x < end) {
      const width = [96, 128, 160, 192][Math.floor(random() * 4)];
      const fill = mix(palette.stone, palette.stone2, random() * 0.55);
      const top = row * height;
      for (const offset of [0, -size]) {
        context.fillStyle = fill;
        context.fillRect(x + offset + 3, top + 3, Math.min(width, end - x) - 6, height - 6);
        context.fillStyle = tint(palette.daisy, 0.16);
        context.fillRect(x + offset + 3, top + 3, Math.min(width, end - x) - 6, 3);
      }
      x += width;
    }
  }
  for (let speck = 0; speck < 2_600; speck++) {
    context.fillStyle = random() < 0.5 ? tint(palette.stone2, 0.35) : tint(palette.daisy, 0.25);
    context.fillRect(random() * size, random() * size, 1.5, 1.5);
  }
  for (let petal = 0; petal < 46; petal++) {
    const x = random() * size;
    const y = random() * size;
    const turn = random() * Math.PI;
    context.fillStyle = tint(palette.petal, 0.85);
    wrapped(x, y, 8, (px, py) => {
      context.beginPath();
      context.ellipse(px, py, 4.5, 2.6, turn, 0, Math.PI * 2);
      context.fill();
    });
  }
}

function createGroundTexture(arena: ArenaId, palette: Palette, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = FLOOR_PX;
  canvas.height = FLOOR_PX;
  const context = canvas.getContext("2d");
  if (context) paintFloor(context, arena, palette);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const center = canvas.width / 2;
    const gradient = context.createRadialGradient(center, center, 2, center, center, center);
    // (a dark middle where the feet are, fading wide: the people stand on the floor, not over it)
    gradient.addColorStop(0, "rgb(255,255,255)");
    gradient.addColorStop(0.26, "rgb(238,238,238)");
    gradient.addColorStop(0.56, "rgb(150,150,150)");
    gradient.addColorStop(0.8, "rgb(52,52,52)");
    gradient.addColorStop(1, "rgb(0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/**
 * The floor everyone walks on. It stays when the Blender set arrives (the sets have no floor of their
 * own), and it reaches past every edge of the screen, so no part of the screen is left without one.
 */
function addGround(scene: THREE.Scene, arena: ArenaId, palette: Palette, maxAnisotropy: number): THREE.CanvasTexture {
  // (white: the floor's colors are the drawn ones)
  const groundMaterial = makeMaterial("#ffffff", arena === "metro" ? 0.62 : arena === "market" ? 0.88 : 0.95);
  const groundTexture = createGroundTexture(arena, palette, maxAnisotropy);
  groundTexture.repeat.set(GROUND_SIZE.x / GROUND_TILE, GROUND_SIZE.z / GROUND_TILE);
  groundMaterial.map = groundTexture;
  groundMaterial.bumpMap = groundTexture;
  groundMaterial.bumpScale = arena === "plaza" ? 0.004 : arena === "gallery" ? 0.02 : arena === "market" ? 0.016 : 0.012;
  groundMaterial.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.BoxGeometry(GROUND_SIZE.x, 0.35, GROUND_SIZE.z), groundMaterial);
  ground.name = "floor";
  ground.position.set(0, -0.19, GROUND_SIZE.centerZ);
  scene.add(ground);
  return groundTexture;
}

/** A soft-edged patch (a canvas of white fading out at its rim), for the spotlight's pool of light. */
function createSoftRectTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const fade = context.createLinearGradient(0, 0, 256, 0);
    fade.addColorStop(0, "rgba(255,255,255,0)");
    fade.addColorStop(0.3, "rgba(255,255,255,1)");
    fade.addColorStop(0.7, "rgba(255,255,255,1)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 256, 256);
    context.globalCompositeOperation = "destination-in";
    const down = context.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, "rgba(255,255,255,0)");
    down.addColorStop(0.3, "rgba(255,255,255,1)");
    down.addColorStop(0.7, "rgba(255,255,255,1)");
    down.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = down;
    context.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * The moving walkway's belt, drawn once and slid along as the walkway runs: one repeat is three of its
 * steel pallets, each grooved along the way it travels, with a dark joint between them.
 */
function createBeltTexture(palette: Palette): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const mix = (a: string, b: string, amount: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString();
    const panel = mix(palette.surface2, palette.steel, 0.3);
    context.fillStyle = mix(palette.surface2, palette.grime, 0.5);
    context.fillRect(0, 0, 384, 256);
    for (let pallet = 0; pallet < 3; pallet++) {
      const x = pallet * 128;
      const sheen = context.createLinearGradient(x, 0, x + 128, 0);
      sheen.addColorStop(0, mix(panel, palette.steel, 0.12));
      sheen.addColorStop(1, panel);
      context.fillStyle = sheen;
      context.fillRect(x + 4, 0, 120, 256);
      // the grooves, and the light catching each ridge
      for (let y = 2; y < 256; y += 8) {
        context.fillStyle = mix(panel, palette.grime, 0.45);
        context.fillRect(x + 4, y, 120, 3);
        context.fillStyle = mix(panel, palette.steel, 0.35);
        context.fillRect(x + 4, y + 3, 120, 1);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** The plates at a walkway's ends, where the belt goes under the floor: steel, with its yellow comb. */
function createCombTexture(palette: Palette): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = palette.steel;
    context.fillRect(0, 0, 64, 256);
    // a tread of raised diamonds
    context.fillStyle = "#" + new THREE.Color(palette.steel).lerp(new THREE.Color(palette.grime), 0.35).getHexString();
    for (let y = 6; y < 256; y += 14) for (let x = 8; x < 48; x += 14) context.fillRect(x + ((y / 14) % 2) * 7, y, 6, 3);
    // the comb's teeth, yellow, at the edge that meets the belt (the texture's right side)
    context.fillStyle = palette.tactile;
    context.fillRect(48, 0, 16, 256);
    context.fillStyle = palette.grime;
    for (let y = 0; y < 256; y += 8) context.fillRect(56, y + 5, 8, 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** How far a walkway's belt has slid, so the frame loop can move it with the room's drift. */
interface RuleMarks {
  belt: THREE.CanvasTexture | null;
  /** the seawall's sea, shimmering (ambience.ts) */
  sea: { update(time: number, reduced: boolean): void } | null;
  /** scene units of the belt's pattern per repeat */
  beltRepeat: number;
  dispose: () => void;
}

/**
 * What each place's rule looks like, kept whichever set is showing: the transit hall's moving
 * walkways under the whole crowd (the room carries everyone along; they slide the same way), the
 * courtyard's spotlight where the rules make you faster, and the sea beyond the seawall's railing.
 * (The night market's pools of light before its stalls are in market.ts, with the rest of its lights.)
 */
function addRuleMarks(scene: THREE.Scene, arena: ArenaId, palette: Palette): RuleMarks {
  const owned: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(value: T): T => {
    owned.push(value);
    return value;
  };
  const marks: RuleMarks = { belt: null, beltRepeat: 1, sea: null, dispose: () => owned.forEach((value) => value.dispose()) };
  if (arena === "metro") {
    // four walkways side by side, edge to edge with the crowd's floor: their belts, the steel between
    // them, a yellow line along each belt's edges and a comb plate at each end (one draw each, merged)
    const lanes = 4;
    const depth = FLOOR_BOX.near - FLOOR_BOX.far + 0.6;
    const laneDepth = depth / lanes;
    const width = 2 * (FLOOR_BOX.halfWidth + 0.9);
    const belt = keep(createBeltTexture(palette));
    marks.belt = belt;
    const plate = 0.42;
    marks.beltRepeat = 1.2;
    belt.repeat.set((width - 2 * plate) / marks.beltRepeat, 1);
    const comb = keep(createCombTexture(palette));
    const flat = (sizeX: number, sizeZ: number, x: number, z: number, turn = 0) => {
      const geometry = new THREE.PlaneGeometry(sizeX, sizeZ);
      geometry.rotateX(-Math.PI / 2);
      if (turn) geometry.rotateY(turn);
      geometry.translate(x, 0, z);
      return geometry;
    };
    const belts: THREE.BufferGeometry[] = [];
    const rails: THREE.BufferGeometry[] = [];
    const lines: THREE.BufferGeometry[] = [];
    const plates: THREE.BufferGeometry[] = [];
    for (let lane = 0; lane < lanes; lane++) {
      const z = FLOOR_BOX.far - 0.3 + laneDepth * (lane + 0.5);
      belts.push(flat(width - 2 * plate, laneDepth - 0.16, 0, z));
      for (const edge of [-1, 1]) {
        const rail = new THREE.BoxGeometry(width + 0.3, 0.06, 0.14);
        rail.translate(0, 0.03 - 0.012, z + edge * (laneDepth / 2 - 0.04));
        rails.push(rail);
        lines.push(flat(width - 2 * plate, 0.06, 0, z + edge * (laneDepth / 2 - 0.16)));
        // (the comb's yellow teeth face the belt: the texture's right side turns toward the middle)
        plates.push(flat(plate, laneDepth - 0.16, edge * (width / 2 - plate / 2), z, edge < 0 ? 0 : Math.PI));
      }
    }
    const merge = (parts: THREE.BufferGeometry[]) => {
      const merged = keep(mergeGeometries(parts, false)!);
      for (const part of parts) part.dispose();
      return merged;
    };
    const walkway = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      scene.add(mesh);
    };
    walkway(merge(belts), keep(new THREE.MeshStandardMaterial({ color: "#ffffff", map: belt, roughness: 0.55, metalness: 0.08 })), 0.012);
    walkway(merge(rails), keep(new THREE.MeshStandardMaterial({ color: palette.muted, roughness: 0.32, metalness: 0.55 })), 0.012);
    walkway(merge(lines), keep(new THREE.MeshStandardMaterial({ color: palette.tactile, roughness: 0.6 })), 0.013);
    walkway(merge(plates), keep(new THREE.MeshStandardMaterial({ color: "#ffffff", map: comb, roughness: 0.4, metalness: 0.2 })), 0.013);
  } else if (arena === "gallery") {
    // the rules' spotlight: 28 x 34 of the floor's 100 x 58, in the middle
    const glow = keep(createSoftRectTexture());
    const pool = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(28 * SCENE_PER_WORLD + 2.2, 34 * SCENE_PER_WORLD + 2.2)),
      keep(new THREE.MeshBasicMaterial({ color: palette.warn, alphaMap: glow, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.02;
    scene.add(pool);
  } else if (arena === "plaza") {
    // the sea beyond the railing, and the seawall's stone edge
    const seaMaterial = keep(new THREE.MeshStandardMaterial({ color: palette.sea, roughness: 0.28, metalness: 0.1 }));
    marks.sea = shimmer(seaMaterial);
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(GROUND_SIZE.x, 16)), seaMaterial);
    // (the railing's posts would lay their shadows across the sea, far below them)
    sea.userData.noShadow = true;
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.03, SEAWALL_Z - 8.15);
    scene.add(sea);
    const edge = new THREE.Mesh(keep(new THREE.BoxGeometry(GROUND_SIZE.x, 0.2, 0.42)), keep(new THREE.MeshStandardMaterial({ color: palette.tile, roughness: 0.9 })));
    edge.position.set(0, 0.06, SEAWALL_Z);
    scene.add(edge);
  }
  return marks;
}

function addVenue(scene: THREE.Scene, arena: ArenaId, palette: Palette): void {
  const detail = makeMaterial(palette.surface2, 0.86, "surface2");
  const accent = makeMaterial(palette.accent, 0.78, "accent");
  const muted = makeMaterial(palette.muted, 0.86, "muted");
  const warm = makeMaterial(palette.warn, 0.75, "warn");
  const trim = makeMaterial(palette.line, 0.86, "line");
  const grass = makeMaterial(palette.foliage, 1, "foliage");
  const water = makeMaterial(palette.sky, 0.52, "sky");
  const wood = makeMaterial(palette.land, 0.9, "land");
  const dark = makeMaterial(darkTint(palette), 0.9);

  if (arena === "plaza") {
    // Vancouver seawall park: lawn, water, a mountain horizon, cedar-like trees and a boardwalk.
    makeBox(scene, [18.6, 0.025, 1.35], [0, 0.012, -5.48], water);
    makeBox(scene, [18.6, 0.025, 0.82], [0, 0.014, 4.5], wood);
    for (let x = -9; x <= 9; x += 2.25) {
      makeBox(scene, [0.1, 0.9, 0.12], [x, 0.47, -4.82], wood);
      makeBox(scene, [0.1, 0.9, 0.12], [x, 0.47, 4.82], wood);
    }
    makeBox(scene, [18.3, 0.12, 0.14], [0, 0.88, -4.82], wood);
    makeBox(scene, [18.3, 0.12, 0.14], [0, 0.88, 4.82], wood);
    for (const x of [-8.8, 8.8]) {
      makeBox(scene, [0.12, 0.9, 9.5], [x, 0.47, 0], wood);
      makeBox(scene, [0.12, 0.12, 9.5], [x, 0.88, 0], wood);
    }
    for (const [x, height, width] of [[-7.4, 2.2, 2.2], [-4.6, 1.55, 2.8], [0, 2.7, 3.3], [4.8, 1.8, 2.7], [7.4, 2.4, 2.2]] as const) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(width, height, 5), detail);
      peak.position.set(x, height * 0.5 - 0.08, -6.55);
      peak.rotation.y = Math.PI / 5;
      scene.add(peak);
    }
    const treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 7), wood, 8);
    const treeCrowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.72, 1), grass, 16);
    const dummy = new THREE.Object3D();
    let trunkIndex = 0;
    let crownIndex = 0;
    for (const x of [-8.0, -6.0, 6.0, 8.0]) {
      for (const z of [-3.7, 3.75]) {
        dummy.position.set(x, 0.66, z);
        dummy.scale.set(1, 1 + (trunkIndex % 2) * 0.16, 1);
        dummy.updateMatrix();
        treeTrunks.setMatrixAt(trunkIndex++, dummy.matrix);
        for (const [dx, dy, dz, size] of [[0, 1.62, 0, 1], [-0.34, 1.84, 0.08, 0.72], [0.34, 1.78, -0.08, 0.74]] as const) {
          dummy.position.set(x + dx, dy, z + dz);
          dummy.scale.set(size, size * 0.88, size);
          dummy.updateMatrix();
          treeCrowns.setMatrixAt(crownIndex++, dummy.matrix);
        }
      }
    }
    scene.add(treeTrunks, treeCrowns);
    const grassGeometry = new THREE.ConeGeometry(0.028, 0.12, 3);
    const grassFlecks = new THREE.InstancedMesh(grassGeometry, water, 420);
    for (let index = 0; index < 420; index++) {
      const x = ((index * 73) % 1760) / 100 - 8.8;
      const z = ((index * 137) % 900) / 100 - 4.5;
      dummy.position.set(x, 0.035, z);
      dummy.rotation.set(0, (index % 17) * 0.37, (index % 5) * 0.025);
      const size = 0.55 + (index % 6) * 0.1;
      dummy.scale.set(size, size, size);
      dummy.updateMatrix();
      grassFlecks.setMatrixAt(index, dummy.matrix);
    }
    grassFlecks.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    scene.add(grassFlecks);
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), warm, 28);
    for (let index = 0; index < 28; index++) {
      const x = ((index * 89) % 1600) / 100 - 8;
      const z = ((index * 151) % 760) / 100 - 3.8;
      dummy.position.set(x, 0.06, z);
      dummy.scale.set(1.25, 0.42, 1.25);
      dummy.updateMatrix();
      flowers.setMatrixAt(index, dummy.matrix);
    }
    scene.add(flowers);
    const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.72, 9, 7), makeMaterial(lightTint(palette), 0.95), 18);
    let cloudIndex = 0;
    for (let group = 0; group < 6; group++) {
      const x = -9 + group * 3.6;
      for (const [dx, dy, scale] of [[-0.72, 0, 0.82], [0, 0.3, 1.06], [0.76, 0.02, 0.78]] as const) {
        dummy.position.set(x + dx, 4.35 + dy + (group % 2) * 0.2, -6.65);
        dummy.scale.set(scale * 1.15, scale * 0.64, scale * 0.56);
        dummy.updateMatrix();
        cloud.setMatrixAt(cloudIndex++, dummy.matrix);
      }
    }
    scene.add(cloud);
    for (const x of [-4.8, 4.8]) {
      makeBox(scene, [1.35, 0.24, 0.34], [x, 0.34, 4.12], wood);
      makeBox(scene, [0.1, 0.4, 0.12], [x - 0.5, 0.2, 4.12], muted);
      makeBox(scene, [0.1, 0.4, 0.12], [x + 0.5, 0.2, 4.12], muted);
    }
    const center = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.29, 40), makeMaterial(lightTint(palette), 0.9));
    center.rotation.x = -Math.PI / 2;
    center.position.y = 0.015;
    scene.add(center);
    return;
  }

  if (arena === "market") {
    // until the Blender set is in: a night backdrop and four stalls in their canvas colours
    makeBox(scene, [24, 4.4, 0.3], [0, 2.2, -7.9], dark);
    [palette.stall0, palette.stall1, palette.stall2, palette.stall3].forEach((canvas, index) => {
      const x = (STALLS[index] - ARENA.width / 2) * SCENE_PER_WORLD;
      const color = makeMaterial(canvas, 0.8);
      makeBox(scene, [2.7, 1.0, 0.7], [x, 0.5, -4.55], color);
      makeBox(scene, [2.95, 2.5, 0.3], [x, 1.25, -6.05], wood);
      const awning = makeBox(scene, [2.9, 0.08, 1.85], [x, 2.72, -5.2], color);
      awning.rotation.x = 0.28;
      makeBox(scene, [2.0, 0.62, 0.12], [x, 3.3, -4.75], dark);
    });
    return;
  }

  if (arena === "metro") {
    // Vancouver-style transit concourse: glass, tiled floor, columns and a platform edge.
    makeBox(scene, [18.5, 4.8, 0.25], [0, 2.2, -5.7], detail);
    makeBox(scene, [19, 0.28, 0.5], [0, 4.55, -5.38], dark);
    makeBox(scene, [17.6, 0.76, 0.18], [0, 3.9, -5.42], accent);
    makeBox(scene, [5.6, 0.12, 0.2], [0, 3.9, -5.28], warm);
    for (const x of [-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4]) {
      makeBox(scene, [0.23, 4.45, 0.32], [x, 2.2, -5.2], muted);
      makeBox(scene, [0.48, 0.12, 0.45], [x, 4.42, -5.2], accent);
    }
    for (const x of [-7.0, -3.5, 0, 3.5, 7.0]) {
      const window = makeBox(scene, [2.45, 1.55, 0.07], [x, 2.15, -5.53], water);
      window.material = water;
      makeBox(scene, [2.46, 0.05, 0.11], [x, 2.15, -5.44], trim);
      makeBox(scene, [0.05, 1.57, 0.11], [x, 2.15, -5.44], trim);
    }
    // (the walkways are the rule's marks: addRuleMarks)
    for (const x of [-7.6, -5.2, 5.2, 7.6]) {
      makeBox(scene, [1.1, 0.56, 1.6], [x, 0.3, 0], detail);
      makeBox(scene, [1.12, 0.1, 1.66], [x, 0.62, 0], accent);
    }
    for (const x of [-6, -2, 2, 6]) makeBox(scene, [0.85, 0.06, 0.52], [x, 3.48, -5.22], warm);
    return;
  }

  // Chinese courtyard theatre: tiled timber stage, lattice panels, lanterns and red curtains.
  for (let z = -5; z <= 5; z += 1) makeBox(scene, [19.2, 0.018, 0.026], [0, 0.012, z], detail);
  makeBox(scene, [18.5, 4.7, 0.22], [0, 2.15, -5.72], dark);
  makeBox(scene, [15.7, 2.5, 0.12], [0, 2.3, -5.55], muted);
  makeBox(scene, [9.6, 1.4, 0.16], [0, 2.25, -5.42], dark);
  makeBox(scene, [18.7, 0.74, 0.75], [0, 4.7, -5.18], accent);
  makeBox(scene, [18.3, 0.16, 0.83], [0, 5.1, -5.12], warm);
  for (const side of [-1, 1]) {
    makeBox(scene, [2.05, 4.6, 0.66], [side * 8.25, 2.25, -5.12], accent);
    for (let fold = 0; fold < 5; fold++) {
      const x = side * (7.48 + fold * 0.38);
      makeBox(scene, [0.17, 4.15, 0.72], [x, 2.22, -4.86], fold % 2 === 0 ? accent : muted);
    }
    makeBox(scene, [0.22, 2.3, 0.26], [side * 9.15, 1.15, -4.62], wood);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), warm);
    lantern.position.set(side * 7.15, 3.65, -4.85);
    lantern.scale.set(0.82, 1.1, 0.82);
    scene.add(lantern);
    makeCylinder(scene, 0.045, 0.42, [side * 7.15, 4.05, -4.85], wood, 6);
  }
  for (const x of [-5.9, -3.0, 3.0, 5.9]) {
    makeBox(scene, [0.09, 1.85, 0.13], [x, 2.15, -5.26], warm);
    makeBox(scene, [1.55, 0.09, 0.13], [x, 2.15, -5.26], warm);
  }
  const platform = makeBox(scene, [17.5, 0.34, 1.0], [0, 0.18, -4.35], detail);
  platform.position.z = -4.35;
  const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 1), warm);
  sun.position.set(0, 3.25, -5.05);
  scene.add(sun);
  const rays = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 0.58, 5), warm, 10);
  const rayDummy = new THREE.Object3D();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    rayDummy.position.set(Math.cos(angle) * 1.08, 3.25 + Math.sin(angle) * 1.08, -5.04);
    rayDummy.rotation.set(0, 0, -angle);
    rayDummy.updateMatrix();
    rays.setMatrixAt(i, rayDummy.matrix);
  }
  scene.add(rays);
  // (the spotlight is the rule's mark: addRuleMarks)
  for (const z of [5.05, 5.7]) {
    for (let x = -7.8; x <= 7.8; x += 2.6) {
      makeBox(scene, [1.6, 0.48, 0.46], [x, 0.25, z], dark);
      makeBox(scene, [1.64, 0.08, 0.5], [x, 0.5, z], accent);
    }
  }
  return;
}
function writeInstance(mesh: THREE.InstancedMesh, index: number, dummy: THREE.Object3D, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, tilt = 0, roll = 0): void {
  dummy.position.set(x, y, z);
  dummy.rotation.set(tilt, yaw, roll, "YXZ");
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

export function Arena3D(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targets = useRef(props.avatars);
  const maxSpeed = useRef(props.maxSpeed);
  const drift = useRef(props.drift);
  const receivedAt = useRef(props.receivedAt);
  const lead = useRef(props.lead ?? 0);
  const net = useRef(props.net);
  const punchAt = useRef(props.punchAt ?? 0);
  const impact = useRef(props.impactId);
  const impactType = useRef(props.impactType);
  const youLabel = useRef(props.youLabel);
  const you = useRef(props.you ?? null);
  const aiming = useRef(!!props.aiming);
  const flash = useRef(props.flash ?? null);
  const moment = useRef(props.moment ?? null);
  const glance = useRef(props.glance ?? null);
  const lightsPulled = useRef(props.lights ?? null);
  const replaying = useRef(props.replay ?? null);
  const aside = useRef(props.aside ?? null);
  const [supported, setSupported] = useState(true);
  const [frameMetrics, setFrameMetrics] = useState<FrameMetrics | null>(null);
  const showFps = new URLSearchParams(window.location.search).get("fps") === "1";
  targets.current = props.avatars;
  maxSpeed.current = props.maxSpeed;
  drift.current = props.drift;
  receivedAt.current = props.receivedAt;
  lead.current = props.lead ?? 0;
  net.current = props.net;
  punchAt.current = props.punchAt ?? 0;
  impact.current = props.impactId;
  impactType.current = props.impactType;
  youLabel.current = props.youLabel;
  you.current = props.you ?? null;
  aiming.current = !!props.aiming;
  flash.current = props.flash ?? null;
  moment.current = props.moment ?? null;
  glance.current = props.glance ?? null;
  lightsPulled.current = props.lights ?? null;
  replaying.current = props.replay ?? null;
  aside.current = props.aside ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    let frame = 0;
    let resizeObserver: ResizeObserver | undefined;
    let lost = false;
    try {
      // (a big screen is plugged in: where a computer has a stronger graphics chip, it's asked for)
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: props.bigScreen ? "high-performance" : "low-power" });
    } catch {
      setSupported(false);
      return;
    }
    let qualityState = { ...INITIAL_RENDER_QUALITY };
    /** the picture's density: the device's, within the quality's cap and its pixel budget for this canvas */
    const density = () => pixelRatioForQuality(window.devicePixelRatio || 1, qualityState.level, canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(density());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // real shadows from the key light (2026-12-03, the look one step up again): soft, the same for
    // everyone; the map's size follows the quality (the shaders never change, so nothing is rebuilt)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const palette = readPalette();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.bg);
    scene.fog = new THREE.Fog(palette.bg, 42, 80);
    let disposed = false;
    const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 120);
    const eye = new THREE.Vector3(0, 19, 15);
    const look = new THREE.Vector3(0, 0, -1);
    camera.position.copy(eye);
    camera.lookAt(look);
    const ambient = new THREE.HemisphereLight(lightTint(palette), palette.bg, 2.6);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(lightTint(palette), 3.1);
    key.position.set(-7, 16, 10);
    scene.add(key);
    const fill = new THREE.DirectionalLight(lightTint(palette), 0.72);
    fill.position.set(8, 9, -11);
    scene.add(fill);

    lightPlace(props.arena, palette, ambient, key, fill);
    key.castShadow = true;
    key.shadow.radius = 3;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    const shadowCamera = key.shadow.camera;
    shadowCamera.left = -SHADOW_REACH;
    shadowCamera.right = SHADOW_REACH;
    shadowCamera.top = SHADOW_REACH;
    shadowCamera.bottom = -SHADOW_REACH;
    shadowCamera.near = 1;
    shadowCamera.far = 60;
    shadowCamera.updateProjectionMatrix();
    const shadowSize = (level: RenderQuality) => SHADOW_MAP[props.bigScreen ? "big" : "phone"][level];
    const sizeShadows = (level: RenderQuality) => {
      const size = shadowSize(level);
      if (key.shadow.mapSize.x === size) return;
      key.shadow.mapSize.set(size, size);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    };
    sizeShadows(qualityState.level);
    // the big screen's glow: the picture is drawn into a buffer (four samples a pixel, so the edges stay
    // smooth), its brightest parts bloom (the place's lights, the night market's most), and the tone
    // and colours go on last. Phones draw straight to the screen, as before.
    let composer: EffectComposer | null = null;
    let composerTarget: THREE.WebGLRenderTarget | null = null;
    let bloom: UnrealBloomPass | null = null;
    let glowing = true;
    // (only where the chip can draw into a half-float buffer: the glow needs light brighter than white)
    if (props.bigScreen && (renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float"))) {
      try {
        composerTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
        composer = new EffectComposer(renderer, composerTarget);
        composer.addPass(new RenderPass(scene, camera));
        const glow = GLOW[props.arena];
        bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), glow.strength, glow.radius, glow.threshold);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
      } catch {
        composer = null;
      }
    }
    // (how bright each light is, for the transit hall's lights going out)
    const lit = { ambient: ambient.intensity, key: key.intensity, fill: fill.intensity };
    const groundTexture = addGround(scene, props.arena, palette, renderer.capabilities.getMaxAnisotropy());
    // (and what lies on it: paths, leaves, puddles, the way out)
    const floorArt = addFloorArt(scene, props.arena, floorArtPalette(palette), renderer.capabilities.getMaxAnisotropy());
    const ruleMarks = addRuleMarks(scene, props.arena, palette);
    // (the places' small life: the night market's stalls steam; the seawall's sea shimmers, in ruleMarks)
    const steam = props.arena === "market" ? addSteam(scene, palette.smoke) : null;
    // (the night market's lights, its stalls' pools and its fireworks stay whichever set is showing)
    const market: Market | null = props.arena === "market" ? addMarket(scene, marketPalette(palette), ambient, key, fill) : null;
    // the other places' side quest spots: the seawall's photo frames, the train doors' lamps, the stage's lanterns
    const questSpots = addQuestSpots(scene, props.arena, {
      spots: [palette.stall0, palette.stall1, palette.stall2, palette.stall3],
      trim: props.arena === "gallery" ? palette.bulb : props.arena === "metro" ? palette.steel : palette.inlay,
      idle: props.arena === "gallery" ? palette.cracker : palette.grime,
      flash: palette.marking
    });
    // (the opening sweep, the move to the winner and the confetti stay whichever set is showing)
    const cinema = addCinema(scene, [palette.me, palette.accent, palette.warn, palette.stall1, palette.stall2, palette.ink], !!props.intro, camera);
    // (and the light on whoever won, in their own colour)
    const partyLight = addPartyLight(scene);
    /** the round is over: since when on this screen, and once the crowd gives the winner the floor, from where to where (party.ts) */
    let endedAt: number | null = null;
    let partyFrom: ({ x: number; z: number } | null)[] = [];
    let partyTo: (PartySpot | null)[] = [];
    let partyMiddle: PartySpot | null = null;
    // (and the punches' swooshes, the dizzy stars and the dust)
    const effects = addEffects(scene, { swoosh: palette.ink, star: palette.star, rim: palette.bg, dust: palette.muted, smoke: palette.smoke });
    // (and the night market's firecrackers)
    const crackers = market ? addCrackers(scene, { red: palette.cracker, gold: palette.bulb, fuse: palette.bg, ring: palette.warn, glow: palette.accent, flash: palette.bulb }, BLAST_RADIUS * SCENE_PER_WORLD) : null;
    // (and the seawall's bike, with its line on the floor while it comes)
    const headAt = new THREE.Vector3();
    const environmentStart = new Set(scene.children);
    const viewEye = new THREE.Vector3();
    const viewLook = new THREE.Vector3();
    /** how near the camera has come (1: the game's view): the names keep their size on screen */
    let tagZoom = 1;
    /** the last frame's round was over (the names were out): when they go, the next round has begun */
    let wasOver = false;
    addVenue(scene, props.arena, palette);
    addEnvironmentalLandmarks(scene, props.arena, palette);
    const fallbackVenue = new THREE.Group();
    fallbackVenue.name = "procedural venue fallback";
    for (const object of [...scene.children]) {
      if (!environmentStart.has(object)) {
        scene.remove(object);
        fallbackVenue.add(object);
      }
    }
    fallbackVenue.position.z = SET_OFFSET_Z[props.arena];
    scene.add(fallbackVenue);
    // (the floors take the shadows; the solid things cast them too)
    shade(scene);
    let loadedVenue: THREE.Object3D | null = null;
    const venueLoader = new GLTFLoader();
    venueLoader.setMeshoptDecoder(MeshoptDecoder);
    venueLoader.load(ARENA_DRESSING[props.arena], (gltf) => {
      if (disposed) {
        disposeTree(gltf.scene);
        return;
      }
      loadedVenue = gltf.scene;
      loadedVenue.name = "original Blender arena dressing";
      loadedVenue.traverse((object) => {
        if (object instanceof THREE.Mesh) object.frustumCulled = true;
      });
      shade(loadedVenue);
      loadedVenue.position.z += SET_OFFSET_Z[props.arena];
      // The set swaps in once its shaders are built, on the side where the browser can (the stand-in
      // set stays up meanwhile): built at its first draw instead, they froze a frame as the round
      // opened (2026-11-20, Steve's computer: the one shader still built mid-round after the warm-up).
      const venue = loadedVenue;
      let shown = false;
      const show = () => {
        if (shown) return;
        shown = true;
        if (disposed) {
          disposeTree(venue);
          return;
        }
        scene.remove(fallbackVenue);
        disposeTree(fallbackVenue);
        scene.add(venue);
        market?.showGlow();
      };
      try {
        if (renderer.extensions.has("KHR_parallel_shader_compile")) {
          renderer.compileAsync(venue, camera, scene).then(show, show);
          // (never longer than this, whatever the graphics chip says)
          window.setTimeout(show, 3_000);
        } else show();
      } catch {
        show();
      }
    }, undefined, () => {
      // Keep the procedural venue visible if an asset fails to load.
    });
    const impactRingGeometry = new THREE.RingGeometry(0.42, 0.51, 24);
    impactRingGeometry.rotateX(-Math.PI / 2);
    const shadowGeometry = new THREE.PlaneGeometry(1.8, 1.25);
    shadowGeometry.rotateX(-Math.PI / 2);
    const impactRingMat = Object.assign(new THREE.MeshBasicMaterial({ color: palette.warn, transparent: true, opacity: 0.82, depthWrite: false }), { userData: { paletteToken: "warn" } });
    const shadowTexture = createSoftShadowTexture();
    // (under the feet, darker where the body meets the floor, with the key light's real shadow beyond)
    const shadowMat = Object.assign(new THREE.MeshBasicMaterial({ color: darkTint(palette), alphaMap: shadowTexture, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }), { userData: { paletteToken: "ink" } });
    const impactRings = new THREE.InstancedMesh(impactRingGeometry, impactRingMat, MAX_CHARACTERS);
    const shadows = new THREE.InstancedMesh(shadowGeometry, shadowMat, MAX_CHARACTERS);
    for (const mesh of [impactRings, shadows]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    // the theatre's follow spot
    const spot = props.arena === "gallery" ? addSpot(scene, palette.bulb) : null;
    // the transit hall's phones, lit in the dark, and its two light switches
    const phones = props.arena === "metro" ? addPhones(scene, palette.screen, MAX_CHARACTERS) : null;
    const switches = props.arena === "metro" ? addSwitches(scene, { box: palette.steel, lever: palette.cracker, ready: palette.foliage, pulled: palette.danger }) : null;
    // the seawall's bike, with its line on the floor while it comes (its shadow is the people's)
    const bike = props.arena === "plaza" ? addBike(scene, { frame: palette.bike, tyre: palette.tyre, steel: palette.steel, saddle: palette.saddle, wicker: palette.wicker, bread: palette.stone, lane: palette.warn, laneEdge: palette.grime }, shadowMat) : null;
    // the people: until their file is in (it's fetched while the lobby is up), simple stand-ins in each look's colours
    const standInBodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.27, 0.62, 4, 10), new THREE.MeshStandardMaterial({ roughness: 0.85 }), MAX_CHARACTERS);
    const standInHeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.85 }), MAX_CHARACTERS);
    for (let index = 0; index < MAX_CHARACTERS; index++) {
      const look = lookOf(index);
      standInBodies.setColorAt(index, new THREE.Color(look.colors.top));
      standInHeads.setColorAt(index, new THREE.Color(look.colors.hair));
    }
    for (const mesh of [standInBodies, standInHeads]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    // sparks where a punch lands, dust where a body hits the floor: little bits that fly, fall and shrink
    const BITS = 72;
    const bitMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), BITS);
    bitMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bitMesh.count = 0;
    bitMesh.frustumCulled = false;
    scene.add(bitMesh);
    interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; born: number; life: number; size: number; spin: number; fall: number; color: THREE.Color }
    const bits: Bit[] = [];
    const sparkColors = [new THREE.Color(palette.warn), new THREE.Color(palette.me), new THREE.Color(palette.ink)];
    const dustColors = [new THREE.Color(palette.stone), new THREE.Color(palette.tile), new THREE.Color(palette.stone2)];
    // (their colours are there from the start: a colour added at the first punch would mean a new shader, built just then)
    bitMesh.setColorAt(0, sparkColors[0]);
    // (a bang: a firecracker's sparks, from the ground, wider and higher than a punch's)
    const burst = (x: number, z: number, now: number, kind: "spark" | "dust" | "bang") => {
      const sparky = kind !== "dust";
      const count = kind === "bang" ? 20 : kind === "spark" ? 16 : 10;
      for (let index = 0; index < count && bits.length < BITS; index++) {
        const angle = Math.random() * Math.PI * 2;
        const out = kind === "bang" ? 2.8 + Math.random() * 3.4 : kind === "spark" ? 2.4 + Math.random() * 2.6 : 0.9 + Math.random() * 1.3;
        const colors = sparky ? sparkColors : dustColors;
        bits.push({
          x,
          y: kind === "spark" ? 1.45 : kind === "bang" ? 0.3 : 0.12,
          z,
          vx: Math.cos(angle) * out,
          vy: kind === "bang" ? 2.4 + Math.random() * 3.6 : kind === "spark" ? 1.6 + Math.random() * 3 : 0.4 + Math.random() * 0.8,
          vz: Math.sin(angle) * out,
          born: now,
          life: sparky ? 420 + Math.random() * 260 : 520 + Math.random() * 360,
          size: sparky ? 0.8 + Math.random() * 0.9 : 1.6 + Math.random() * 1.4,
          spin: (Math.random() - 0.5) * 18,
          fall: sparky ? 9 : 0.6,
          color: colors[index % colors.length]
        });
      }
    };
    let kit: PeopleKit | null = null;
    const people: Person[] = [];
    // (and the people beside the place, out of the crowd's reach: extras.ts)
    let extras: Extras | null = null;
    // the people's rim light: the place's light, a touch of its colour, stronger in the night market
    setRim("#" + new THREE.Color(lightTint(palette)).lerp(new THREE.Color(palette.me), 0.35).getHexString(), RIM[props.arena]);
    peopleKit()
      .then((loaded) => {
        if (disposed) return;
        kit = loaded;
        extras = addExtras(scene, props.arena, loaded, { paper: palette.cracker, gold: palette.bulb, glow: palette.warn });
        bike?.mount(loaded);
        shade(scene);
        standInBodies.visible = false;
        standInHeads.visible = false;
        // (and their shaders before they show: the people, the people beside the place, the rider)
        warmUp();
      })
      .catch(() => {
        // (offline or broken: the stand-ins stay)
      });
    const dummy = new THREE.Object3D();
    // which body is this phone's (marker.ts): made once there is one, in its player's colour
    let marker: Marker | null = null;
    let markerSeat = -1;
    let ownBody: number | null = null;
    /** the round opened on this screen, and its 团子 hasn't dived in yet */
    let opening = !!props.intro;
    // once the round is over: every player's 团子 and name over the body they were (the winner's crowned)
    const tags: { sprite: THREE.Sprite; context: CanvasRenderingContext2D | null; texture: THREE.CanvasTexture; painted: string; winner: boolean }[] = [];
    /** a name's size on screen, in the projection's units (-1 to 1 across), measured once the camera is framed */
    const tagSize = new THREE.Vector2(0.3, 0.1);
    const measureTags = () => {
      const centre = new THREE.Vector3(0, MARKER_Y, 0).project(camera);
      const right = new THREE.Vector3(2.3, MARKER_Y, 0).project(camera);
      const up = new THREE.Vector3(0, MARKER_Y + 0.6, 0).project(camera);
      tagSize.set(Math.abs(right.x - centre.x), Math.abs(up.y - centre.y));
    };
    const tagAt = (slot: number) => {
      if (!tags[slot]) {
        const tagCanvas = document.createElement("canvas");
        tagCanvas.width = 640;
        tagCanvas.height = 192;
        const texture = new THREE.CanvasTexture(tagCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
        sprite.renderOrder = 18;
        sprite.scale.set(TAG.wide, TAG.tall, 1);
        scene.add(sprite);
        tags[slot] = { sprite, context: tagCanvas.getContext("2d"), texture, painted: "", winner: false };
      }
      return tags[slot];
    };
    const visuals: Visual[] = [];
    // (the room is night only, like changle.ca: the colors are read once)

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 1 || height < 1) return;
      // (the pixel budget goes by the canvas's size: a bigger picture is drawn at a lower density. Size
      // and density in one go: one after the other, three.js first made the old size at the new density,
      // four times the budget for a moment on leaving a 4K full screen)
      renderer.setDrawingBufferSize(width, height, density());
      if (composer) {
        // (never more than a 1080p picture through the glow: a 4K screen's would be a quarter of a
        // gigabyte with its four samples; it's drawn at 1080p and scaled up)
        composer.setPixelRatio(Math.min(renderer.getPixelRatio(), Math.sqrt(GLOW_PIXELS / (width * height))));
        composer.setSize(width, height);
      }
      camera.aspect = width / height;
      // the whole floor as big as the screen allows, clear of the bars over it
      const framing = frameFloor(camera.aspect, FLOOR_BOX, document.documentElement.classList.contains("is-tv") ? TV_MARGINS : PHONE_MARGINS);
      camera.fov = framing.fov;
      eye.set(...framing.position);
      look.set(...framing.target);
      camera.position.copy(eye);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      measureTags();
    };
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      lost = true;
      setSupported(false);
    });

    let previous = 0;
    let fpsStartedAt = 0;
    let fpsSamples = 0;
    let fpsTotalMs = 0;
    let fpsSlowestMs = 0;
    let frameTimes: number[] = [];
    /** the page's own work a frame (moving everyone and handing the picture to the graphics chip), and its draws */
    let fpsWorkMs = 0;
    let draws = 0;
    /** the camera's shake: every blow adds to it, and it drains away on its own (shake.ts) */
    const shaking = new Shake();
    const addTrauma = (amount: number) => shaking.add(amount);
    let lastImpact = props.impactId;
    let lastFlash = props.flash?.id ?? 0;
    let fireworksSeen = props.moment?.kind === "fireworks";
    /** the distraction the camera last glanced at, and the drill whose call it last took */
    let glanceSeen: string | null = null;
    let drillCalled = false;
    /** a tag has just come in: the body it knocks down bursts into confetti */
    let tagPop = false;
    /** this phone's punch whose wind-up the room's frames have shown (from then on, theirs is the pose) */
    let punchShown = 0;
    /** this phone's own body: a punch winds up at once, until the room's frames of it come (a punch the rules turn down unwinds) */
    const ownPose = (pose: Pose, now: number): Pose => {
      const at = punchAt.current;
      if (!at || punchShown === at) return pose;
      // (knocked down meanwhile, the room's frame shows it: the punch is over, and isn't wound up again after)
      if (pose === "windup" || pose === "punch" || pose === "stunned") {
        punchShown = at;
        return pose;
      }
      // (from a dance or a blend too: the rules take a punch from any of them)
      return now - at < PUNCH_WINDUP_MS + lead.current + 150 ? "windup" : pose;
    };
    // what each body's face and head react to (people.ts): the bangs of the last moment or so, the
    // fireworks overhead, the horn or the gong to watch. Worked out from where a body is, the same for all.
    const bangs: Array<{ x: number; z: number; at: number }> = [];
    const STARTLE = 2.6;
    const moodAt = (x: number, z: number, now: number): Mood => {
      const kind = moment.current?.kind;
      if (kind === "fireworks") return "sky";
      if (kind === "blackout") return "dark";
      while (bangs.length && now - bangs[0].at > 900) bangs.shift();
      for (const bang of bangs) if (Math.hypot(bang.x - x, bang.z - z) < STARTLE) return "fright";
      return kind === "horn" || kind === "gong" || kind === "bike" ? "watch" : "calm";
    };
    /** a beat of stillness when a punch lands (a hit-stop), the camera's kick toward it, the last blow in slow motion */
    let freezeUntil = 0;
    let kickAt = 0;
    let slowUntil = 0;
    /** the replay's blow, once it has landed again */
    let replayHit = 0;
    /** frames drawn, for a slow phone's every-other-frame shadows */
    let shadowFrames = 0;
    const animate = (time: number) => {
      frame = requestAnimationFrame(animate);
      if (lost) return;
      if (document.hidden) {
        previous = 0;
        fpsStartedAt = 0;
        fpsSamples = 0;
        fpsTotalMs = 0;
        fpsSlowestMs = 0;
        fpsWorkMs = 0;
        frameTimes = [];
        return;
      }
      const workStartedAt = performance.now();
      const frameMs = previous ? time - previous : 16;
      const delta = Math.min(50, frameMs);
      // back from the background, or after a long stall: every body is put straight where it is, where
      // it used to slide there across the floor for half a second (a second opinion from GPT, 2026-12-12)
      const snap = !previous || frameMs > SNAP_AFTER_MS;
      previous = time;
      if (fpsStartedAt === 0) fpsStartedAt = time;
      fpsSamples++;
      fpsTotalMs += frameMs;
      fpsSlowestMs = Math.max(fpsSlowestMs, frameMs);
      frameTimes.push(frameMs);
      const elapsed = time - fpsStartedAt;
      if (elapsed >= 1_000 && fpsSamples > 0) {
        const p95 = percentile95(frameTimes);
        const previousQuality = qualityState.level;
        qualityState = observeRenderQuality(qualityState, p95);
        if (qualityState.level !== previousQuality) {
          sizeShadows(qualityState.level);
          // (the glow goes when the big screen's chip can't keep up, and comes back when it can)
          glowing = qualityState.level !== "efficient";
          resize();
        }
        if (showFps) {
          setFrameMetrics({
            fps: Math.round(fpsSamples * 1_000 / elapsed),
            avg: Math.round(fpsTotalMs / fpsSamples * 10) / 10,
            p95: Math.round(p95 * 10) / 10,
            slow: Math.round(fpsSlowestMs * 10) / 10,
            quality: qualityState.level,
            dpr: Math.round(renderer.getPixelRatio() * 100) / 100,
            draws,
            js: Math.round((fpsWorkMs / fpsSamples) * 10) / 10,
            // (the line to the room: its round trip, and how late the latest frames came)
            trip: Math.round(net.current?.trip ?? 0),
            late: Math.round(net.current?.late ?? 0)
          });
        }
        fpsStartedAt = time;
        fpsSamples = 0;
        fpsTotalMs = 0;
        fpsSlowestMs = 0;
        fpsWorkMs = 0;
        frameTimes = [];
      }
      if (impact.current !== lastImpact) {
        lastImpact = impact.current;
        // (a firecracker's bang shakes the camera itself, on this screen's own clock)
        if (impactType.current !== "blast") addTrauma(TRAUMA[impactType.current]);
        // (the bike wobbles as it knocks someone down)
        if (impactType.current === "bike") bike?.bump(time);
        tagPop = impactType.current === "tag";
        if (impactType.current === "tag" || impactType.current === "foul") {
          freezeUntil = time + (impactType.current === "tag" ? 95 : 60);
          kickAt = time;
        }
        if (impactType.current === "over") {
          // (the round's last blow comes with the end: the kick, then slow motion while it lands)
          kickAt = time;
          slowUntil = time + 1_400;
        }
      }
      const reduced = reducedNow();
      // the theatre's drill: on the call the whole crowd's fists fly out together, and the camera takes it
      const crowd = moment.current;
      if (crowd?.kind === "drill" && crowd.endsInMs !== undefined) {
        const fistsAt = receivedAt.current + crowd.endsInMs - (DRILL_MS - DRILL_GO_MS) + PUNCH_WINDUP_MS;
        const since = Date.now() - fistsAt;
        if (!drillCalled && since >= 0) {
          drillCalled = true;
          if (since < 300) {
            kickAt = time;
            addTrauma(TRAUMA.drill);
          }
        }
      } else drillCalled = false;
      // the night market's firecrackers: thrown, landed, hissing (their times on this page's clock)
      if (crackers && crowd?.kind === "crackers" && crowd.crackers) {
        const age = Math.max(0, Date.now() - receivedAt.current);
        crackers.see(
          crowd.crackers.map((cracker) => {
            const landAt = time + cracker.landsInMs - age;
            return { x: sceneX(cracker.x), z: sceneZ(cracker.y), flyAt: landAt - CRACKER_FLIGHT_MS, landAt, bangAt: time + cracker.bangsInMs - age };
          })
        );
      }
      // the transit hall's lights going out: they flicker off, and on again (on this page's clock); at the
      // theatre the house lights go down while the follow spot sweeps
      if (props.arena === "metro" || props.arena === "gallery") {
        const age = Math.max(0, Date.now() - receivedAt.current);
        const into = crowd?.endsInMs !== undefined ? (crowd.kind === "blackout" ? BLACKOUT_MS : SPOT_MS) - crowd.endsInMs + age : -1;
        const out = crowd?.kind === "blackout" ? blackoutDark(into, reduced) : crowd?.kind === "spot" ? HOUSE_DOWN * Math.max(0, Math.min(1, into / 260, (SPOT_MS - into) / 260)) : 0;
        ambient.intensity = lit.ambient * (1 - (1 - DARK_KEEPS.ambient) * out);
        key.intensity = lit.key * (1 - (1 - DARK_KEEPS.key) * out);
        fill.intensity = lit.fill * (1 - (1 - DARK_KEEPS.fill) * out);
      }
      // the transit hall's switches: which one went, and how long ago (on this page's clock)
      switches?.update(lightsPulled.current, Date.now() - receivedAt.current, camera, reduced);
      // the theatre's follow spot: its sweep and how far along it is (on this page's clock)
      if (spot) {
        const sweeping = crowd?.kind === "spot" ? crowd.spot : undefined;
        spot.see(sweeping ? { startsAt: time - sweeping.sinceMs - Math.max(0, Date.now() - receivedAt.current), dir: sweeping.dir, y: sweeping.y, wave: sweeping.wave, phase: sweeping.phase } : null);
        spot.update(time, reduced);
      }
      // the seawall's bike: its line and how far along it is (on this page's clock)
      if (bike) {
        const coming = crowd?.kind === "bike" ? crowd.bike : undefined;
        bike.see(coming ? { y: coming.y, dir: coming.dir, startsAt: time - coming.sinceMs - Math.max(0, Date.now() - receivedAt.current) } : null);
      }
      // someone else's distraction: the camera glances at the passer-by's swing
      const looking = glance.current;
      const lookingKey = looking ? `${looking.x},${looking.y}` : null;
      if (looking && lookingKey !== glanceSeen) cinema.glance(time, sceneX(looking.x), sceneZ(looking.y), looking.endsInMs - Math.max(0, Date.now() - receivedAt.current));
      glanceSeen = lookingKey;
      if (questSpots) {
        // a spot done (a view snapped, a door waited at, a lantern lit): it flares, and a few sparks fly
        const lit = flash.current;
        if (lit && lit.id !== lastFlash) {
          lastFlash = lit.id;
          questSpots.flash(lit.stall, time);
          if (!reduced) burst((STALLS[lit.stall] - ARENA.width / 2) * SCENE_PER_WORLD, -4.25, time, "spark");
        }
        questSpots.update(time, camera, reduced);
      }
      if (market) {
        // a stall tasted: its pool flashes, and a few sparks fly off its counter
        const lit = flash.current;
        if (lit && lit.id !== lastFlash) {
          lastFlash = lit.id;
          market.flash(lit.stall, lit.feast, time);
          if (!reduced) burst((STALLS[lit.stall] - ARENA.width / 2) * SCENE_PER_WORLD, -4.25, time, "spark");
        }
        const showing = moment.current?.kind === "fireworks";
        if (showing && !fireworksSeen) market.fireworks(time);
        fireworksSeen = showing;
        market.update(time, delta, reduced, 1 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      }
      // the replay's blow lands again: the hit-stop, the kick, the confetti out of whoever it hit
      const replay = replaying.current;
      if ((replay?.hit ?? 0) !== replayHit) {
        replayHit = replay?.hit ?? 0;
        if (replayHit && replay && !reduced) {
          addTrauma(TRAUMA[replay.tag ? "tag" : "foul"]);
          freezeUntil = time + (replay.tag ? 160 : 100);
          kickAt = time;
          tagPop = replay.tag;
        }
      }
      // the hit-stop holds every body for a beat; the round's last blow plays at a third of the speed; a replay at its own
      const frozen = !reduced && time < freezeUntil;
      const pace = (frozen ? 0 : !reduced && time < slowUntil ? 0.35 : 1) * (replay ? replay.pace : 1);
      const ease = reduced ? 1 : frozen ? 0 : 1 - Math.exp(-(delta * pace) / 46);
      if (ruleMarks.belt) ruleMarks.belt.offset.x -= (drift.current.x * SCENE_PER_WORLD * delta) / 1000 / ruleMarks.beltRepeat;
      const snapshot = targets.current;
      // (the round is over once the bodies have names: everyone stops where they are)
      const over = snapshot.some((avatar) => avatar.n !== undefined);
      // somebody won: once the last blow has landed the crowd makes a ring round them (a replay comes back to it)
      if (!replay) {
        if (!over) {
          endedAt = null;
          partyTo = [];
          partyMiddle = null;
        } else {
          endedAt ??= time;
          const star = snapshot.findIndex((avatar) => avatar.w);
          if (star >= 0 && !partyMiddle && !reduced && time - endedAt >= PARTY_FROM_MS && visuals[star]) {
            partyFrom = snapshot.map((avatar, index) => (avatar.o || !visuals[index] ? null : { x: visuals[index].x, z: visuals[index].z }));
            partyTo = partySpots(partyFrom, star);
            partyMiddle = partyTo[star];
          }
        }
      }
      const sinceEnd = endedAt === null ? 0 : time - endedAt;
      let tagCount = 0;
      shadows.count = snapshot.length;
      standInBodies.count = kit ? 0 : snapshot.length;
      standInHeads.count = standInBodies.count;
      let activeImpactRings = 0;
      // everyone else moves on from the latest frame at the speed they had, and this phone's body on by
      // its stick, a round trip further (predict.ts); a replay plays its own frames as they come
      const wallNow = Date.now();
      // (a body is carried on at its speed between frames, and only what the next frame corrects is
      // eased: a body walking steadily is drawn where it is, not an easing's length behind it)
      const carry = reduced || frozen ? 0 : (delta * pace) / 1000;
      const clock = reduced ? 0 : time / 1000;
      let localVisual: Visual | undefined;
      let localIndex = -1;
      let winnerVisual: Visual | undefined;
      phones?.begin();
      for (let index = 0; index < snapshot.length; index++) {
        const avatar = snapshot[index];
        // a passer-by that walked off at the end of the round (out of the picture by then): nothing to draw
        if (avatar.o) {
          writeInstance(shadows, index, dummy, 0, -40, 0, 0, 0, 0, 0);
          writeInstance(standInBodies, index, dummy, 0, -40, 0, 0, 0, 0, 0);
          writeInstance(standInHeads, index, dummy, 0, -40, 0, 0, 0, 0, 0);
          if (people[index]) people[index].root.visible = false;
          continue;
        }
        // (no guessing ahead while stunned, the rules ignore the stick then, nor once the round is over,
        // nor in a replay)
        const mine = !!avatar.me && !replay;
        const on = drawn(avatar, mine, avatar.p === "stunned" || over || !!replay, receivedAt.current, wallNow, lead.current, maxSpeed.current, drift.current);
        const worldX = on.x;
        const worldY = on.y;
        const velocityX = on.vx;
        const velocityY = on.vy;
        let facing = avatar.f;
        let pose = avatar.p;
        if (mine && !over) {
          // (it faces the way it goes now, as the rules will turn it, not the way the room last saw)
          if (avatar.p !== "stunned" && Math.hypot(on.vx, on.vy) > 0.65) facing = Math.atan2(on.vy, on.vx);
          pose = ownPose(avatar.p, wallNow);
        }
        let targetX = sceneX(worldX);
        let targetZ = sceneZ(worldY);
        // how fast the legs go: over the floor under the feet (the transit hall's walkway carries everyone on
        // it, so someone standing on it glides; the rules count the walkway in the body's speed)
        let targetSpeed = pose === "stunned" || over ? 0 : Math.hypot(velocityX - drift.current.x, velocityY - drift.current.y);
        // (the ring round the winner: on the way to a place in it, then dancing there, facing them)
        const spot = over && !replay ? partyTo[index] : null;
        const start = partyFrom[index];
        if (spot && start && partyMiddle && visuals[index]) {
          const k = partyStep(sinceEnd, avatar.p === "stunned" ? 1.6 : (index * 0.618) % 1);
          const way = partyWay(start, spot, partyMiddle, k);
          targetX = way.x;
          targetZ = way.z;
          const ahead = { x: way.x - visuals[index].x, z: way.z - visuals[index].z };
          const pace = delta > 0 ? Math.hypot(ahead.x, ahead.z) / SCENE_PER_WORLD / (delta / 1000) : 0;
          visuals[index].x = way.x;
          visuals[index].z = way.z;
          if (k > 0 && k < 1 && pace > 1.5) {
            pose = "walk";
            targetSpeed = Math.min(pace, PLAYER_SPEED * 1.4);
            facing = Math.atan2(ahead.z, ahead.x);
          } else if (k > 0) {
            pose = k >= 1 || avatar.w ? "dance" : pose;
            facing = Math.PI / 2 - spot.facing;
          }
        }
        const visual = visuals[index] ?? (visuals[index] = {
          x: targetX,
          z: targetZ,
          facing: Math.PI / 2 - facing,
          speed: targetSpeed,
          lean: 0,
          roll: 0,
          push: null,
          pose,
          poseStartedAt: time
        });
        if (snap) {
          visual.x = targetX;
          visual.z = targetZ;
        } else {
          visual.x = carried(visual.x, targetX, on.cx * SCENE_PER_WORLD, carry);
          visual.z = carried(visual.z, targetZ, on.cy * SCENE_PER_WORLD, carry);
        }
        const aheadX = targetX - visual.x;
        const aheadZ = targetZ - visual.z;
        visual.x += aheadX * ease;
        visual.z += aheadZ * ease;
        if (visual.pose !== pose) {
          // (the stand-ins have no fall of their own: a burst where they were hit)
          if (pose === "stunned" && !kit && !reduced) burst(visual.x, visual.z, time, "spark");
          // a fist out: its swoosh, the same for everyone (a puncher who hit a passer-by is stopped mid-punch)
          if (pose === "punch" || (pose === "stunned" && visual.pose === "windup")) effects.punch(visual.x, visual.z, visual.facing, time);
          // the tagged player bursts into confetti as they go down
          if (pose === "stunned" && tagPop) {
            tagPop = false;
            cinema.pop(time, visual.x, visual.z, reduced);
          }
          visual.pose = pose;
          visual.poseStartedAt = time;
        }
        // knocked back, a body turns to face the blow and falls away from it (the rules push it, it doesn't steer)
        if (pose !== "stunned") visual.push = null;
        else if (Math.hypot(aheadX, aheadZ) > 0.02) visual.push = Math.atan2(-aheadX, -aheadZ);
        const yaw = visual.push ?? Math.PI / 2 - facing;
        const angularDelta = Math.atan2(Math.sin(yaw - visual.facing), Math.cos(yaw - visual.facing));
        const turning = reduced ? 0 : angularDelta * (1 - Math.exp(-delta / (visual.push === null ? 82 : 40)));
        if (!reduced && !snap) visual.facing += turning;
        else visual.facing = yaw;
        const accelerating = delta > 0 ? (targetSpeed - visual.speed) / (delta / 1000) : 0;
        visual.speed += (targetSpeed - visual.speed) * (reduced ? 1 : 1 - Math.exp(-delta / 90));
        // a body leans into a start and into a turn (a turn to its left, a bigger facing, leans it left: a negative roll)
        visual.lean += ((reduced ? 0 : Math.max(-0.08, Math.min(0.1, accelerating * 0.0025))) - visual.lean) * (1 - Math.exp(-delta / 120));
        visual.roll += ((reduced ? 0 : Math.max(-0.12, Math.min(0.12, -(turning / Math.max(1, delta)) * visual.speed * 1.4))) - visual.roll) * (1 - Math.exp(-delta / 120));
        const staggered = pose === "stunned";
        const ringPulse = staggered && !reduced ? 1 + Math.abs(Math.sin(clock * 12 + index)) * 0.55 : 0;
        if (ringPulse > 0) writeInstance(impactRings, activeImpactRings++, dummy, visual.x, 0.055, visual.z, 0, ringPulse, ringPulse, ringPulse);
        writeInstance(shadows, index, dummy, visual.x + 0.12, SHADOW_Y, visual.z - 0.08, 0, staggered ? 1.0 : 0.78, 1, staggered ? 0.86 : 0.7);
        if (kit) {
          const person = people[index] ?? (people[index] = kit.spawn(index));
          if (!person.root.parent) scene.add(person.root);
          person.root.visible = true;
          person.root.position.set(visual.x, 0, visual.z);
          person.root.rotation.set(visual.lean, visual.facing, visual.roll, "YXZ");
          // (at the night market, anyone standing at a stall eats: the same rule as the tasting, for every body)
          const atStall = props.arena === "market" && stallAt(worldX, worldY) >= 0;
          person.update((delta * pace) / 1000, time, visual.speed, pose, impactType.current, moodAt(visual.x, visual.z, time), reduced, atStall);
          // (the lights out: whoever looks at their phone lights it)
          if (phones && person.phoneLit > 0.02) phones.add(person.phonePosition(headAt), visual.facing, person.phoneLit, camera);
          if (person.hitFx) {
            person.hitFx = false;
            if (!reduced) burst(visual.x, visual.z, time, "spark");
            // the blow's burst, over the chest (anyone knocked down gets one: a passer-by too)
            effects.impact(visual.x, 1.15 * person.size, visual.z, time);
          }
          if (person.landAt !== null && time >= person.landAt) {
            person.landAt = null;
            if (!reduced) burst(visual.x, visual.z, time, "dust");
          }
        } else {
          writeInstance(standInBodies, index, dummy, visual.x, 0.6, visual.z, visual.facing, 1, 1, 1, visual.lean, visual.roll);
          writeInstance(standInHeads, index, dummy, visual.x, 1.66, visual.z, visual.facing, 1, 1, 1);
        }
        // stars round a stunned head (it falls with the body), dust behind a run
        if (staggered) {
          if (kit && people[index]) people[index].headPosition(headAt);
          else headAt.set(visual.x, 1.66, visual.z);
          effects.dizzy(headAt.x, headAt.y, headAt.z, visual.poseStartedAt);
        }
        effects.run(index, visual.x, visual.z, visual.facing, over ? 0 : visual.speed, time);
        if (avatar.me) {
          localVisual = visual;
          localIndex = index;
        }
        if (avatar.w) winnerVisual = visual;
        if (avatar.n !== undefined) {
          const tag = tagAt(tagCount++);
          const key = `${avatar.w ? 1 : 0}${avatar.s ?? 0}${avatar.n}`;
          if (tag.painted !== key) {
            if (tag.context) paintName(tag.context, { name: avatar.n, seat: avatar.s ?? 0, winner: !!avatar.w, tone: "name", night: palette.onMe, paper: palette.ink, danger: palette.danger, font: palette.font, mood: avatar.w ? "happy" : avatar.k ? "sly" : "calm" });
            tag.texture.needsUpdate = true;
            tag.painted = key;
          }
          tag.sprite.position.set(visual.x, 2.4 + (MARKER_Y - 2.4) * tagZoom, visual.z);
          tag.sprite.scale.set(TAG.wide * tagZoom, TAG.tall * tagZoom, 1);
          tag.winner = !!avatar.w;
          // (the results have the winner's name up, big: not twice)
          tag.sprite.visible = !(avatar.w && aside.current);
        }
        // whoever just tagged this phone's player: their name over them, in red, for a moment (room.ts)
        if (avatar.by !== undefined) {
          const tag = tagAt(tagCount++);
          const key = `2${avatar.bs ?? 0}${avatar.by}`;
          if (tag.painted !== key) {
            if (tag.context) paintName(tag.context, { name: avatar.by, seat: avatar.bs ?? 0, winner: false, tone: "tagger", night: palette.onMe, paper: palette.ink, danger: palette.danger, font: palette.font, mood: "fierce" });
            tag.texture.needsUpdate = true;
            tag.painted = key;
          }
          tag.sprite.position.set(visual.x, MARKER_Y, visual.z);
          tag.sprite.scale.set(TAG.wide, TAG.tall, 1);
          tag.winner = false;
          tag.sprite.visible = true;
        }
        // a replay: the two it's about, by name
        const star = replay?.names.find((item) => item.body === index);
        if (star) {
          const tag = tagAt(tagCount++);
          const key = `3${star.seat}${star.mood}${star.name}`;
          if (tag.painted !== key) {
            if (tag.context) paintName(tag.context, { name: star.name, seat: star.seat, winner: false, tone: "name", night: palette.onMe, paper: palette.ink, danger: palette.danger, font: palette.font, mood: star.mood });
            tag.texture.needsUpdate = true;
            tag.painted = key;
          }
          // (over the head, and down with it)
          if (kit && people[index]) people[index].headPosition(headAt);
          else headAt.set(visual.x, 1.66, visual.z);
          tag.sprite.position.set(headAt.x, headAt.y + 0.78, headAt.z);
          tag.sprite.scale.set(TAG.wide * tagZoom * 1.3, TAG.tall * tagZoom * 1.3, 1);
          tag.winner = false;
          tag.sprite.visible = true;
        }
      }
      phones?.end();
      const star = over && !replay ? snapshot.find((avatar) => avatar.w) : undefined;
      if (star) partyLight.tint(dangoPaint(star.s ?? 0, palette.onMe).body);
      partyLight.update(time, star && winnerVisual ? winnerVisual : null, PARTY_LIGHT[props.arena] * Math.min(1, Math.max(0, (sinceEnd - CLOSE_AFTER_MS) / 700)), camera.position, reduced);
      for (let index = tagCount; index < tags.length; index++) tags[index].sprite.visible = false;
      // names close together stack instead of covering each other (the winner's first, then front to
      // back: the others lift)
      if (tagCount > 1) {
        const placed: THREE.Vector3[] = [];
        const order = tags.slice(0, tagCount).sort((a, b) => Number(b.winner) - Number(a.winner) || b.sprite.position.z - a.sprite.position.z);
        for (const tag of order) {
          for (let lift = 0; lift < tagCount; lift++) {
            const here = tag.sprite.position.clone().project(camera);
            const clash = placed.some((other) => Math.abs(other.x - here.x) < tagSize.x && Math.abs(other.y - here.y) < tagSize.y);
            if (!clash) {
              placed.push(here);
              break;
            }
            tag.sprite.position.y += 0.62 * tagZoom;
          }
        }
      }
      for (let index = snapshot.length; index < people.length; index++) if (people[index]) people[index].root.visible = false;
      impactRings.count = activeImpactRings;
      impactRings.instanceMatrix.needsUpdate = activeImpactRings > 0;
      shadows.instanceMatrix.needsUpdate = true;
      if (!kit) {
        standInBodies.instanceMatrix.needsUpdate = true;
        standInHeads.instanceMatrix.needsUpdate = true;
      }
      // this phone's own body (once the names are out, yours is among them)
      const own = you.current;
      if (own && localVisual && !over && !replay) {
        if (!marker || markerSeat !== own.seat) {
          marker?.dispose();
          marker = addMarker(scene, { seat: own.seat, label: youLabel.current, font: palette.font, night: palette.onMe, paper: palette.ink, aim: palette.marking });
          markerSeat = own.seat;
        }
        if (opening) {
          opening = false;
          marker.dive(time);
        } else if (ownBody !== null && ownBody !== localIndex) {
          // (up again in another body: the camera leans that way as the 团子 flies there)
          cinema.glance(time, localVisual.x, localVisual.z, 1_200);
        }
        ownBody = localIndex;
        marker.update(time, { body: localIndex, x: localVisual.x, z: localVisual.z, down: localVisual.pose === "stunned" }, own.mood, reduced);
        if (marker.landed && !reduced) burst(marker.landed.x, marker.landed.z, time, "spark");
        // whom a punch would reach, as they stand on this screen
        let aim: Visual | null = null;
        if (aiming.current) {
          const from = { x: localVisual.x / SCENE_PER_WORLD, y: localVisual.z / SCENE_PER_WORLD, facing: Math.PI / 2 - localVisual.facing };
          let nearest = Infinity;
          for (let index = 0; index < snapshot.length; index++) {
            const body = visuals[index];
            if (index === localIndex || !body || snapshot[index].o || body.pose === "stunned") continue;
            const away = reachTo(from, { x: body.x / SCENE_PER_WORLD, y: body.z / SCENE_PER_WORLD });
            if (away === null || away >= nearest) continue;
            nearest = away;
            aim = body;
          }
        }
        marker.aim(time, aim, reduced);
      } else {
        marker?.update(time, null, "calm", reduced);
        marker?.aim(time, null, reduced);
        ownBody = null;
      }
      // the bits fly, fall and shrink
      let liveBits = 0;
      for (let index = 0; index < bits.length; index++) {
        const bit = bits[index];
        const age = time - bit.born;
        if (age >= bit.life) continue;
        const step = (delta * pace) / 1000;
        bit.vy -= bit.fall * step;
        bit.x += bit.vx * step;
        bit.y = Math.max(0.04, bit.y + bit.vy * step);
        bit.z += bit.vz * step;
        bit.vx *= 1 - Math.min(1, step * 1.6);
        bit.vz *= 1 - Math.min(1, step * 1.6);
        const size = bit.size * (1 - age / bit.life);
        dummy.position.set(bit.x, bit.y, bit.z);
        dummy.rotation.set(age * 0.001 * bit.spin, age * 0.0013 * bit.spin, 0);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        bitMesh.setMatrixAt(liveBits, dummy.matrix);
        bitMesh.setColorAt(liveBits, bit.color);
        bits[liveBits++] = bit;
      }
      bits.length = liveBits;
      bitMesh.count = liveBits;
      if (liveBits > 0) {
        bitMesh.instanceMatrix.needsUpdate = true;
        if (bitMesh.instanceColor) bitMesh.instanceColor.needsUpdate = true;
      }
      tagPop = false;
      // the firecrackers fly, hiss and bang: each bang throws sparks and smoke, and jolts the camera
      if (crackers) {
        for (const bang of crackers.update(time, delta * pace, camera, reduced)) {
          bangs.push({ x: bang.x, z: bang.z, at: time });
          if (reduced) continue;
          burst(bang.x, bang.z, time, "bang");
          effects.smoke(bang.x, bang.z, time);
          addTrauma(TRAUMA.bang);
          kickAt = time;
        }
      }
      // the shake, on the real clock: across, up and a little roll
      const jolt = shaking.step(delta, reduced);
      // the kick: in toward the floor and back, in a third of a second
      const kickAge = time - kickAt;
      const kick = kickAt && kickAge < 340 && !reduced ? Math.sin(Math.min(1, kickAge / 70) * (Math.PI / 2)) * (1 - kickAge / 340) * 0.045 : 0;
      // the opening sweep, or the move to the winner (or, in a replay, down to the blow); then the blow's
      // shake and kick on top. (A replay's frames come from the round: they don't start it over.)
      if (!replay) {
        if (wasOver && !over) {
          cinema.restart();
          opening = true;
        }
        wasOver = over;
        if (over) cinema.ending(time, winnerVisual ? { x: winnerVisual.x, z: winnerVisual.z } : null, reduced);
      }
      const beside = aside.current;
      cinema.aside(beside?.x ?? 0, beside?.y ?? 0);
      cinema.replay(time, replay ? { x: sceneX(replay.focus.x), z: sceneZ(replay.focus.y), angle: replay.angle } : null);
      cinema.update(time, delta);
      cinema.shot(time, eye, look, reduced, viewEye, viewLook);
      camera.position.set(viewEye.x + jolt.x + (viewLook.x - viewEye.x) * kick, viewEye.y + jolt.y * 0.5 + (viewLook.y - viewEye.y) * kick, viewEye.z + (viewLook.z - viewEye.z) * kick);
      camera.lookAt(viewLook.x + jolt.x, viewLook.y + jolt.y, viewLook.z);
      if (jolt.roll) camera.rotateZ(jolt.roll);
      tagZoom = Math.min(1, viewEye.distanceTo(viewLook) / Math.max(0.001, eye.distanceTo(look)));
      extras?.update((delta * pace) / 1000, time, (x, z) => moodAt(x, z, time), reduced);
      bike?.update(time, delta / 1000, reduced);
      effects.update(time, delta * pace, camera, reduced);
      ruleMarks.sea?.update(time, reduced);
      steam?.update(time, camera, reduced);
      // (a screen that can't keep up draws the shadows every other frame: nobody sees them lag a frame)
      if (qualityState.level === "efficient") {
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = (shadowFrames++ & 1) === 0;
      } else renderer.shadowMap.autoUpdate = true;
      if (composer && glowing) composer.render(delta / 1000);
      else renderer.render(scene, camera);
      if (photoAsked) takePhoto();
      draws = renderer.info.render.calls;
      fpsWorkMs += performance.now() - workStartedAt;
    };
    // the poster's photo (poster.ts): one frame more, at the picture's own size, from in front of the winner,
    // without the names; then this frame again as it was, before the browser shows anything
    let photoAsked: { width: number; height: number; done: (picture: HTMLCanvasElement | null) => void } | null = null;
    const noMorePhotos = onPhoto((width, height) => new Promise((done) => (photoAsked = { width, height, done })));
    const takePhoto = () => {
      const { width, height, done } = photoAsked!;
      photoAsked = null;
      const size = renderer.getSize(new THREE.Vector2());
      const ratio = renderer.getPixelRatio();
      const was = { aspect: camera.aspect, position: camera.position.clone(), turn: camera.quaternion.clone() };
      const names = tags.filter((tag) => tag.sprite.visible);
      for (const tag of names) tag.sprite.visible = false;
      renderer.setDrawingBufferSize(width, height, 1);
      camera.aspect = width / height;
      if (cinema.portrait(camera.position, viewLook)) camera.lookAt(viewLook);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const picture = document.createElement("canvas");
      picture.width = width;
      picture.height = height;
      picture.getContext("2d")?.drawImage(renderer.domElement, 0, 0, width, height);
      for (const tag of names) tag.sprite.visible = true;
      renderer.setDrawingBufferSize(size.x, size.y, ratio);
      camera.aspect = was.aspect;
      camera.position.copy(was.position);
      camera.quaternion.copy(was.turn);
      camera.updateProjectionMatrix();
      if (composer && glowing) composer.render(0);
      else renderer.render(scene, camera);
      done(picture);
    };
    // Every shader the round will use is built while it opens. The bike, the follow spot, the phones
    // and the firecrackers stay hidden until their moment, and three.js builds a material's shader the
    // first time it draws it: on Windows (and phones) that froze the picture for half a second just as
    // the moment began (2026-11-20, Steve's computer: 663 ms as the follow spot came on). compileAsync
    // builds the hidden ones too, off the page's thread where the browser can. Their pictures go up too.
    function warmUp() {
      if (disposed) return;
      try {
        // (without the extension the browser compiles in its own time anyway; compileAsync would only warn)
        if (renderer.extensions.has("KHR_parallel_shader_compile")) renderer.compileAsync(scene, camera).catch(() => undefined);
        else renderer.compile(scene, camera);
        scene.traverse((object) => {
          const material = (object as THREE.Mesh).material;
          for (const one of Array.isArray(material) ? material : material ? [material] : []) {
            for (const value of Object.values(one)) if (value instanceof THREE.Texture) renderer.initTexture(value);
          }
        });
      } catch {
        // (then each one is built the first time it draws, as before)
      }
    }
    warmUp();
    frame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      noMorePhotos();
      photoAsked?.done(null);
      resizeObserver?.disconnect();
      // (the people's bodies and looks are kept for the next round: only their clocks go)
      for (const person of people) {
        if (!person) continue;
        scene.remove(person.root);
        person.dispose();
      }
      extras?.dispose();
      bike?.dispose();
      phones?.dispose();
      switches?.dispose();
      questSpots?.dispose();
      spot?.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) material.dispose();
        }
      });
      marker?.dispose();
      for (const tag of tags) {
        tag.sprite.material.dispose();
        tag.texture.dispose();
      }
      groundTexture.dispose();
      floorArt.dispose();
      ruleMarks.dispose();
      steam?.dispose();
      market?.dispose();
      cinema.dispose();
      partyLight.dispose();
      effects.dispose();
      crackers?.dispose();
      shadowTexture.dispose();
      composer?.dispose();
      composerTarget?.dispose();
      bloom?.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
    };
  }, [props.arena]);

  const qualityLabel = frameMetrics?.quality === "high" ? t("qualityHigh") : frameMetrics?.quality === "balanced" ? t("qualityBalanced") : t("qualityEfficient");
  const fpsBadge = showFps && frameMetrics && <output class="arena__fps" aria-live="off">{t("fpsStats", { ...frameMetrics, quality: qualityLabel })}</output>;
  if (!supported) return <div class={"arena arena--" + props.arena} role={showFps ? "group" : "img"} aria-label={props.label}>{props.fallback}{fpsBadge}</div>;
  return <div class={"arena arena--" + props.arena + " arena--3d"} role={showFps ? "group" : "img"} aria-label={props.label}>
    <canvas class="arena__canvas" ref={canvasRef} aria-hidden="true"></canvas>
    {fpsBadge}
  </div>;
}




