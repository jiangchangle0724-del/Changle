import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frameFloor, frameFloorIn, type FloorBox, type ScreenMargins, type ScreenPart } from "../camera";
import { isHeld, wallNow } from "../now";
import { oops } from "../oops";
import { pixelRatioForQuality, INITIAL_RENDER_QUALITY, observeRenderQuality, percentile95, type RenderQuality } from "../renderQuality";
import { hourAt, roundHour } from "../daylight";
import { ownBlend, OwnPunch } from "../moves";
import { carried, drawn } from "../predict";
import { ARENA, BLACKOUT_MS, BLAST_RADIUS, CRACKER_FLIGHT_MS, MATCH_MS, SPOT_MS, DRILL_GO_MS, DRILL_MS, PLAYER_SPEED, PUNCH_WINDUP_MS, reachTo, STALLS, stallAt, topOf } from "../../engine";
import type { ArenaId, MomentKind, Pose } from "../../engine";
import type { AvatarView, BikeView, CrackerView, SpotView } from "../../room/protocol";
import type { NetStats } from "../line";
import { t } from "../i18n";
import { reducedNow } from "../prefs";
import { lookOf, peopleKit, Person, SCENE_PER_WORLD, setRim, setShine, stanceOf, type Mood, type PeopleKit, type Stance } from "../people";
import { addBike } from "./bike";
import { addCinema, titleShot } from "./cinema";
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
import { dangoPaint, hatOf, type DangoMood } from "../dango";
import { CLOSE_AFTER_MS } from "./useLanded";
import { addMarker, MARKER_Y, paintName, type Marker } from "./marker";
import { addModeFx, GIANT, type ModeFx, type ModeShow } from "./modeFx";
import { lampFloor, night, setSpotlight, underLamps } from "./night";
import { PLACE_FILES } from "../placeFiles";
import { loadPlace, type Place } from "./place";
import { letGoOfShared } from "./letGo";
import { comparesDepth } from "./softShadows";
import { addSky } from "./sky";
import { onPhoto } from "./snapshot";
import { addPartyLight, PARTY_FROM_MS, partySpots, partyStep, partyWay, type PartySpot } from "./party";
import { addSteam, shimmer } from "./ambience";

/** How far the theatre's house lights go down while its follow spot sweeps (1 would be the transit hall's dark). */
const HOUSE_DOWN = 0.62;

/** Start fetching the people's files (with the arena's own code, while the lobby is up). */
export function preloadPeople(): void {
  void peopleKit().catch(() => undefined);
  // (while there's nothing else to do; a round that begins before then tries it itself)
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 300));
  idle(() => void comparesDepth());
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
  /** up to when the latest frame had heard this phone's stick, on this device's clock (clock.ts; missing: receivedAt) */
  heardAt?: number;
  /** a frame between two of the room's steps (GameView.off) */
  off?: number;
  /** the line to the room, for the ?fps=1 numbers */
  net?: NetStats;
  /** this phone's latest punch, and when it last blended in (its clock): seen at once, before the room's frame of it (moves.ts) */
  punchAt?: number;
  blendAt?: number;
  impactId: number;
  impactType: "tag" | "foul" | "swing" | "hide" | "blast" | "bike" | "over";
  /** the other ways to play: what they have to show on the floor (modeFx.ts) */
  show?: ModeShow | null;
  /** the round's opening card is up over it: the camera's sweep and your 团子's dive wait behind it */
  hold?: boolean;
  /** the night market: the latest stall tasted (it flashes for everyone), and whether that bite was a feast */
  flash?: { id: number; stall: number; feast: boolean } | null;
  /** the crowd's moment, while it lasts (the night market's firecrackers and fireworks go off in it, the theatre's drill calls in it, the seawall's bike rides through in it) */
  moment?: { kind: MomentKind; endsInMs?: number; crackers?: CrackerView[]; bike?: BikeView; spot?: SpotView } | null;
  /** someone else's distraction, for a moment: where its passer-by swung (the camera glances there) */
  glance?: { x: number; y: number; endsInMs: number } | null;
  /** the transit hall: the light switch pulled last, while it's down (GameView.lights) */
  lights?: { box: number; sinceMs: number } | null;
  /** the round's clock, for the hour of the day (daylight.ts): how much is left (of how much), whether it's the match's last place or a knockout's final, a gauntlet's stage's share of the day */
  clock?: { leftMs: number; wholeMs?: number; last?: boolean; overtime?: boolean; part?: [number, number] };
  /** the round has just begun on this screen: open on the camera's sweep into the game's view */
  intro?: boolean;
  /** everyone's getting ready: the round's clock isn't running yet */
  ready?: boolean;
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
  /** the big screen's lobby: the place as its own title picture (cinema.ts `titleShot`), the camera low by the crowd, no names over anyone */
  title?: boolean;
  /**
   * the big screen's lobby while its warm-up is being played (playground.ts): the camera flies up from the
   * title picture until the whole floor lies in this part of the screen, and back down once it's null
   */
  stage?: ScreenPart | null;
  /** this phone's player: their colour, and the face over their body (none on the big screen, or watching) */
  you?: { seat: number; mood: DangoMood } | null;
  /** a punch thrown now would reach someone: whoever it is gets a ring */
  aiming?: boolean;
  /** a level where everyone wears the same (room/levels.ts): which of the crowd's looks */
  alike?: number | null;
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
  /** (stunned: down on the floor; dizzy: a wrong punch of its own, and it sways where it stands) */
  pose: Stance;
  poseStartedAt: number;
}
type FrameMetrics = { fps: number; avg: number; p95: number; slow: number; quality: RenderQuality; dpr: number; draws: number; js: number; trip: number; late: number };
interface Palette {
  bg: string;
  foliage: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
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
   * fallen leaves, moss, steel, the station's yellow strip, road paint and grime */
  path: string;
  path2: string;
  gravel: string;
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
/** the place's picture never stays over the arena longer than this */
const COVER_MOST_MS = 9_000;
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
/** 木头人: with room for the big dumpling on the floor's back edge (modeFx.ts) */
const GIANT_BOX: FloorBox = { ...FLOOR_BOX, far: GIANT.z - GIANT.size * 0.45, height: GIANT.size * 0.94 };
/** the people's shadows lie over the floor, its art and the transit hall's walkways (0.012) */
const SHADOW_Y = 0.016;
/** the floor reaches past every edge of the screen (the camera sees about 12 units behind the crowd on a big screen; and to the sides, from the lobby's stage, past 24) */
const GROUND_SIZE = { x: 72, z: 36, centerZ: -4 };
/** the seawall's stone edge, just beyond the set's railing; the sea lies past it */
const SEAWALL_Z = -7.85;
/** the sea, out to the mountains */
const SEA = { width: 170, depth: 58 };
/** one repeat of the floor's pattern, in scene units */
const GROUND_TILE = 12;
/** the screen kept clear of the crowd: the top bar, the bottom edge, the sides */
const PHONE_MARGINS: ScreenMargins = { top: 0.12, bottom: 0.07, side: 0.02 };
const TV_MARGINS: ScreenMargins = { top: 0.15, bottom: 0.1, side: 0.04 };
/** The arena's own colors (the --arena-* art colors at the top of styles.css), and the gel for the marker. */
function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--arena-bg", "#121628"),
    foliage: read("--arena-foliage", "#5fc48a"),
    surface: read("--arena-surface", "#1c2238"),
    surface2: read("--arena-surface-2", "#242b47"),
    ink: read("--arena-ink", "#f1e6cf"),
    muted: read("--arena-muted", "#b4ad9b"),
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
    leaf1: read("--arena-leaf-1", "#d9822b"),
    leaf2: read("--arena-leaf-2", "#b8432c"),
    leaf3: read("--arena-leaf-3", "#e2b43c"),
    ginkgo: read("--arena-ginkgo", "#e9b827"),
    moss: read("--arena-moss", "#6d8a3a"),
    steel: read("--arena-steel", "#9aa1a9"),
    tactile: read("--arena-tactile", "#f0c02e"),
    marking: read("--arena-marking", "#f6f2e8"),
    grime: read("--arena-grime", "#14120f"),
    asphalt: read("--arena-asphalt", "#4a4f66"),
    asphalt2: read("--arena-asphalt-2", "#5c627c"),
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
 * The big screen's glow: how strong by day and with every lamp on, how wide, and from how bright (a
 * linear light level, before the tone): by day only the brightest things glow, by night the lamps.
 */
const GLOW = { day: 0.26, night: 0.8, radius: 0.55, threshold: 1.05 } as const;

/**
 * Who casts the key light's shadow and who takes it: every solid lit thing casts and takes it; the
 * floor and see-through things only take it; the unlit (the glows, the confetti, the marks) neither.
 * The people's bodies cast it (people.ts).
 */
function shade(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    // (and the place's lamps: a floor by its picture, everything else as it stands under them; the sets have theirs baked in)
    for (const material of materials) if (material instanceof THREE.MeshStandardMaterial && !material.vertexColors) (object.userData.floor ? lampFloor : underLamps)(material);
    if (object instanceof THREE.SkinnedMesh || object.userData.noShadow) return;
    const lit = materials.every((material) => material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial);
    if (!lit) return;
    object.receiveShadow = true;
    object.castShadow = !object.userData.floor && !object.userData.lofty && !materials.some((material) => material.transparent);
  });
}

/** how much darker each floor gets by night than what stands on it (the market's asphalt is dark already) */
const FLOOR_DIMS: Record<ArenaId, number> = { plaza: 0.6, metro: 0.5, gallery: 0.5, market: 0.05 };
/** and how much of the light a pale floor keeps by day, so people in white stand out on it */
const FLOOR_BY_DAY: Record<ArenaId, number> = { plaza: 0.93, metro: 0.88, gallery: 0.8, market: 1 };
/** how strong the winner's light is */
const PARTY_LIGHT = 0.85;
/** how far off the key light stands (scene units) */
const SUN_DISTANCE = 26;
/**
 * The lobby's warm-up: how briskly the camera flies between the title picture and its stage (a critically
 * damped spring, per second: about a second there, and it can turn round halfway), how long a newcomer's
 * 团子 waits in the sky while it does, from how far along the names show, and how much bigger they are
 * than at a round's end (the camera stands further off)
 */
const STAGE_PULL = 4.6;
const GUEST_DIVE_MS = 650;
const STAGE_NAMES = 0.5;
const GUEST_TAG = 1.3;
/** how fast the light follows the clock (ms): slowly while a round is on; once it's won, the sun goes down while the crowd makes its ring */
const HOUR_EASE_MS = { round: 500, over: 800 } as const;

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
  ground.userData.floor = true;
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
    // (an alpha map is read from its green: the fade over black, not over nothing)
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#000000";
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
  sea: ReturnType<typeof shimmer> | null;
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
      mesh.userData.floor = true;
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
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(SEA.width, SEA.depth)), seaMaterial);
    // (the railing's posts would lay their shadows across the sea, far below them)
    sea.userData.noShadow = true;
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.03, SEAWALL_Z - SEA.depth / 2);
    scene.add(sea);
    const edge = new THREE.Mesh(keep(new THREE.BoxGeometry(GROUND_SIZE.x, 0.2, 0.42)), keep(new THREE.MeshStandardMaterial({ color: palette.tile, roughness: 0.9 })));
    edge.position.set(0, 0.06, SEAWALL_Z);
    scene.add(edge);
  }
  return marks;
}

function writeInstance(mesh: THREE.InstancedMesh, index: number, dummy: THREE.Object3D, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, tilt = 0, roll = 0): void {
  dummy.position.set(x, y, z);
  dummy.rotation.set(tilt, yaw, roll, "YXZ");
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

/**
 * The graphics chip let go of the picture (a phone short of memory, a computer waking up): the flat arena
 * takes over, and a fresh canvas is tried this soon after, this many times a minute before it stays flat.
 */
const AGAIN_MS = 1_200;
const TRIES = 4;
/** the chip has drawn for this page before (without WebGL at all there's nothing to try again) */
let drewBefore = false;

export function Arena3D(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targets = useRef(props.avatars);
  const maxSpeed = useRef(props.maxSpeed);
  const drift = useRef(props.drift);
  const receivedAt = useRef(props.receivedAt);
  const lead = useRef(props.lead ?? 0);
  const heardAt = useRef(props.heardAt ?? props.receivedAt);
  const net = useRef(props.net);
  const off = useRef(props.off ?? 0);
  const punchAt = useRef(props.punchAt ?? 0);
  const blendAt = useRef(props.blendAt ?? 0);
  const impact = useRef(props.impactId);
  const impactType = useRef(props.impactType);
  const youLabel = useRef(props.youLabel);
  const you = useRef(props.you ?? null);
  const showing = useRef(props.show ?? null);
  const holding = useRef(!!props.hold);
  const aiming = useRef(!!props.aiming);
  const alike = useRef(props.alike ?? null);
  const flash = useRef(props.flash ?? null);
  const moment = useRef(props.moment ?? null);
  const glance = useRef(props.glance ?? null);
  const lightsPulled = useRef(props.lights ?? null);
  const replaying = useRef(props.replay ?? null);
  const aside = useRef(props.aside ?? null);
  const titled = useRef(!!props.title);
  const staged = useRef(props.stage ?? null);
  const clockNow = useRef(props.clock ?? null);
  const [supported, setSupported] = useState(true);
  const [again, setAgain] = useState(0);
  // (until the place and its people are in, a picture of the place: a slow phone opened on a bare floor)
  const [covered, setCovered] = useState(true);
  const running = useRef(false);
  const lostAt = useRef<number[]>([]);
  const [frameMetrics, setFrameMetrics] = useState<FrameMetrics | null>(null);
  const asked = new URLSearchParams(window.location.search);
  const showFps = asked.get("fps") === "1";
  // (?hour=0 to 1 holds the light at one hour: for the lobby's pictures and for looking at it)
  const hourAsked = asked.has("hour") ? Math.min(1, Math.max(0, Number(asked.get("hour")) || 0)) : null;
  // (and ?look=x,y,z,x,y,z stands the camera at a point, looking at another, without your 团子 unless &me: tools/places/pictures.mjs)
  const lookAsked = (asked.get("look") ?? "").split(",").map(Number);
  const posing = lookAsked.length === 6 && lookAsked.every(Number.isFinite);
  // (?empty=1: the place with nobody in it, for 闯关's map: tools/places/maps.mjs)
  const empty = asked.get("empty") === "1";
  targets.current = props.avatars;
  maxSpeed.current = props.maxSpeed;
  drift.current = props.drift;
  receivedAt.current = props.receivedAt;
  lead.current = props.lead ?? 0;
  heardAt.current = props.heardAt ?? props.receivedAt;
  net.current = props.net;
  off.current = props.off ?? 0;
  punchAt.current = props.punchAt ?? 0;
  blendAt.current = props.blendAt ?? 0;
  impact.current = props.impactId;
  impactType.current = props.impactType;
  youLabel.current = props.youLabel;
  you.current = props.you ?? null;
  showing.current = props.show ?? null;
  holding.current = !!props.hold;
  aiming.current = !!props.aiming;
  alike.current = props.alike ?? null;
  running.current = props.ready === false;
  flash.current = props.flash ?? null;
  moment.current = props.moment ?? null;
  glance.current = props.glance ?? null;
  lightsPulled.current = props.lights ?? null;
  replaying.current = props.replay ?? null;
  aside.current = props.aside ?? null;
  titled.current = !!props.title;
  staged.current = props.stage ?? null;
  clockNow.current = props.clock ?? null;

  useEffect(() => {
    // (flat until now: another place is another go at it)
    if (supported) return;
    lostAt.current = [];
    setAgain((n) => n + 1);
    setSupported(true);
  }, [props.arena]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    let frame = 0;
    let resizeObserver: ResizeObserver | undefined;
    let disposed = false;
    let lost = false;
    let retry = 0;
    const lose = () => {
      if (lost || disposed) return;
      lost = true;
      setSupported(false);
      const now = wallNow();
      lostAt.current = [...lostAt.current.filter((at) => now - at < 60_000), now];
      if (!drewBefore || lostAt.current.length > TRIES) return;
      retry = window.setTimeout(() => {
        setAgain((n) => n + 1);
        setSupported(true);
      }, AGAIN_MS);
    };
    const letGo = (event: Event) => {
      event.preventDefault();
      if (!lost && !disposed && !document.hidden) oops("webgl", "the 3D picture was lost");
      lose();
    };
    try {
      // (a big screen is plugged in: where a computer has a stronger graphics chip, it's asked for)
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: props.bigScreen ? "high-performance" : "low-power" });
      drewBefore = true;
    } catch {
      oops("webgl", "no 3D picture to be had");
      lose();
      return () => window.clearTimeout(retry);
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
    renderer.shadowMap.type = comparesDepth() ? THREE.PCFShadowMap : THREE.BasicShadowMap;

    const palette = readPalette();
    const scene = new THREE.Scene();
    const haze = new THREE.Color(palette.bg);
    scene.background = haze;
    scene.fog = new THREE.Fog(haze, 46, 170);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 170);
    const eye = new THREE.Vector3(0, 19, 15);
    const look = new THREE.Vector3(0, 0, -1);
    camera.position.copy(eye);
    camera.lookAt(look);
    // the light: the sky's, the sun's (the moon's by night), and one from behind; how it all looks at each
    // hour is in daylight.ts, and the place's own lamps are in its file (night.ts)
    const ambient = new THREE.HemisphereLight();
    scene.add(ambient);
    const key = new THREE.DirectionalLight();
    scene.add(key);
    const fill = new THREE.DirectionalLight();
    fill.position.set(4, 9, -13);
    scene.add(fill);
    const sky = addSky(scene);
    /** the hour the picture shows (0 to 1), following the round's clock */
    let hourShown: number | null = null;
    let hourEnded = false;
    key.castShadow = true;
    key.shadow.radius = 2;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.05;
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
      // (three.js makes the map again at the new size when it next draws it, and the old one serves until then.
      // Thrown away here, a frame that came before that had no map at all: the graphics chip turns down
      // everything that asks for one, and the floor, the place and the people were gone from that frame, a
      // flash of nothing whenever the quality dropped. Found 2026-12-22)
      key.shadow.mapSize.set(size, size);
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
        bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW.day, GLOW.radius, GLOW.threshold);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
      } catch {
        composer = null;
      }
    }
    const groundTexture = addGround(scene, props.arena, palette, renderer.capabilities.getMaxAnisotropy());
    // (and what lies on it: paths, leaves, puddles, the way out)
    const floorArt = addFloorArt(scene, props.arena, floorArtPalette(palette), renderer.capabilities.getMaxAnisotropy());
    const ruleMarks = addRuleMarks(scene, props.arena, palette);
    // (the places' small life: the night market's stalls steam; the seawall's sea shimmers, in ruleMarks)
    const steam = props.arena === "market" ? addSteam(scene, palette.smoke) : null;
    // (the night market's lights, its stalls' pools and its fireworks stay whichever set is showing)
    const market: Market | null = props.arena === "market" ? addMarket(scene, marketPalette(palette)) : null;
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
    const viewEye = new THREE.Vector3();
    const viewLook = new THREE.Vector3();
    /** how near the camera has come (1: the game's view): the names keep their size on screen */
    let tagZoom = 1;
    /** the last frame's round was over (the names were out): when they go, the next round has begun */
    let wasOver = false;
    // (the floors take the shadows; the solid things cast them too)
    shade(scene);
    // the place itself: its set, its lamps and its floor's picture (until they're in, the crowd has the floor to itself)
    let place: Place | null = null;
    loadPlace(props.arena)
      .then((loaded) => {
        if (disposed) return loaded.dispose();
        loaded.light();
        shade(loaded.root);
        // It comes in once its shaders are built, on the side where the browser can: built at its first
        // draw instead, they froze a frame as the round opened (2026-11-20, Steve's computer).
        let shown = false;
        const show = () => {
          if (shown) return;
          shown = true;
          if (disposed) return loaded.dispose();
          place = loaded;
          scene.add(loaded.root);
        };
        try {
          if (renderer.extensions.has("KHR_parallel_shader_compile")) {
            renderer.compileAsync(loaded.root, camera, scene).then(show, show);
            // (never longer than this, whatever the graphics chip says)
            window.setTimeout(show, 3_000);
          } else show();
        } catch {
          show();
        }
      })
      .catch(() => {
        // (offline: the floor and the crowd are enough to play on)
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
    let uncovered = false;
    let coveredFrom = 0;
    let drawnIn = 0;
    setCovered(true);
    const people: Person[] = [];
    /** what each of them has on: their own clothes (null), or the look a level gives everyone */
    const dressed: (number | null)[] = [];
    // (and the people beside the place, out of the crowd's reach: extras.ts)
    let extras: Extras | null = null;
    // (the people's rim light: the place's light, a touch of the gel's colour; how strong goes by the hour)
    const rimColor = "#" + new THREE.Color(lightTint(palette)).lerp(new THREE.Color(palette.me), 0.35).getHexString();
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
    // what the other ways to play look like (modeFx.ts): made as a round of one comes on
    let modeFx: ModeFx | null = null;
    let modeRoot: THREE.Group | null = null;
    let modeShown: ModeShow["mode"] = "classic";
    const modeOn = (mode: ModeShow["mode"]) => {
      if (mode === modeShown) return;
      modeShown = mode;
      // (the side quest is 混战's; in 木头人 its four spots would stand in the big dumpling's way)
      questSpots?.show(mode !== "statues");
      modeFx?.dispose();
      if (modeRoot) scene.remove(modeRoot);
      modeRoot = mode === "classic" ? null : new THREE.Group();
      modeFx =
        modeRoot === null
          ? null
          : addModeFx(
              modeRoot,
              mode,
              {
                core: palette.star,
                flame: palette.warn,
                edge: palette.cracker,
                gold: palette.bulb,
                night: palette.onMe,
                paper: palette.daisy,
                danger: palette.danger,
                dough: palette.daisy,
                line: palette.marking,
                font: palette.font
              },
              { boom: t("fxBoom"), sneeze: t("fxSneeze"), caught: t("fxCaught") }
            );
      resize();
      if (!modeRoot) return;
      scene.add(modeRoot);
      shade(modeRoot);
      warmUp();
    };
    // which body is this phone's (marker.ts): made once there is one, in its player's colour
    let marker: Marker | null = null;
    let markerSeat = -1;
    let ownBody: number | null = null;
    /** the round opened on this screen, and its 团子 hasn't dived in yet */
    let opening = !!props.intro;
    // the lobby's warm-up: everyone who's in it, by their colour (their 团子 while it's in the air, their ring)
    const guests = new Map<number, { marker: Marker; seenAt: number }>();
    /** how far the camera has come from the title picture to the warm-up's stage (0 to 1), and how fast it's going */
    let stageK = 0;
    let stageSpeed = 0;
    let stageFramed = "";
    const stageEye = new THREE.Vector3();
    const stageLook = new THREE.Vector3();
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

    const composerRatio = () => Math.min(renderer.getPixelRatio(), Math.sqrt(GLOW_PIXELS / Math.max(1, canvas.clientWidth * canvas.clientHeight)));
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
        composer.setPixelRatio(composerRatio());
        composer.setSize(width, height);
      }
      camera.aspect = width / height;
      // the whole floor as big as the screen allows, clear of the bars over it
      // (木头人: and the big dumpling behind it)
      const framing = frameFloor(camera.aspect, modeShown === "statues" ? GIANT_BOX : FLOOR_BOX, document.documentElement.classList.contains("is-tv") ? TV_MARGINS : PHONE_MARGINS);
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
    canvas.addEventListener("webglcontextlost", letGo);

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
    /** this phone's own body: a punch by this phone's clock, and blending in at once (moves.ts) */
    const ownPunch = new OwnPunch();
    const ownPose = (pose: Pose, now: number): Pose =>
      ownPunch.pose(ownBlend(pose, blendAt.current, now, receivedAt.current, lead.current), punchAt.current, now, receivedAt.current, lead.current);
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
        // (the browser may never say so: a blank picture is no picture)
        if (renderer.getContext().isContextLost()) return lose();
        const p95 = percentile95(frameTimes);
        const previousQuality = qualityState.level;
        // (a picture being taken, ?look=: at its clearest, however long a frame takes)
        if (!posing) qualityState = observeRenderQuality(qualityState, p95, fpsTotalMs / fpsSamples);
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
      modeOn(showing.current?.mode ?? "classic");
      // the theatre's drill: on the call the whole crowd's fists fly out together, and the camera takes it
      const crowd = moment.current;
      if (crowd?.kind === "drill" && crowd.endsInMs !== undefined) {
        const fistsAt = receivedAt.current + crowd.endsInMs - (DRILL_MS - DRILL_GO_MS) + PUNCH_WINDUP_MS;
        const since = wallNow() - fistsAt;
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
        const age = Math.max(0, wallNow() - receivedAt.current);
        crackers.see(
          crowd.crackers.map((cracker) => {
            const landAt = time + cracker.landsInMs - age;
            return { x: sceneX(cracker.x), z: sceneZ(cracker.y), flyAt: landAt - CRACKER_FLIGHT_MS, landAt, bangAt: time + cracker.bangsInMs - age };
          })
        );
      }
      // the transit hall's lights going out: they flicker off, and on again (on this page's clock); at the
      // theatre the house lights go down while the follow spot sweeps
      let out = 0;
      if (props.arena === "metro" || props.arena === "gallery") {
        const age = Math.max(0, wallNow() - receivedAt.current);
        const into = crowd?.endsInMs !== undefined ? (crowd.kind === "blackout" ? BLACKOUT_MS : SPOT_MS) - crowd.endsInMs + age : -1;
        out = crowd?.kind === "blackout" ? blackoutDark(into, reduced) : crowd?.kind === "spot" ? HOUSE_DOWN * Math.max(0, Math.min(1, into / 260, (SPOT_MS - into) / 260)) : 0;
      }
      // the hour of the day, by the round's clock: the light, the sky, the lamps
      const at = clockNow.current;
      const ended = targets.current.some((avatar) => avatar.n !== undefined && !avatar.live) && !replaying.current;
      const hourWanted = hourAsked ?? roundHour(at ? at.leftMs - Math.max(0, wallNow() - receivedAt.current) : MATCH_MS, at?.wholeMs ?? MATCH_MS, { last: at?.last, over: ended || !!at?.overtime, part: at?.part });
      // (a new round starts at its own hour; within one, the light follows)
      if (hourShown === null || reduced || (hourEnded && !ended)) hourShown = hourWanted;
      else hourShown += (hourWanted - hourShown) * (1 - Math.exp(-delta / (ended ? HOUR_EASE_MS.over : HOUR_EASE_MS.round)));
      hourEnded = ended;
      const hour = hourAt(props.arena, hourShown);
      const burstLight = market?.burstLight(time, reduced) ?? null;
      ambient.color.setRGB(...hour.sky);
      if (burstLight) ambient.color.lerp(burstLight.color, burstLight.amount * 0.55);
      ambient.groundColor.setRGB(...hour.ground);
      ambient.intensity = (hour.ambient + (burstLight ? burstLight.amount * 1.6 : 0)) * (1 - (1 - DARK_KEEPS.ambient) * out);
      key.color.setRGB(...hour.sun);
      key.intensity = hour.power * (1 - (1 - DARK_KEEPS.key) * out);
      const round = THREE.MathUtils.degToRad(hour.round);
      const up = THREE.MathUtils.degToRad(hour.up);
      key.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(SUN_DISTANCE);
      fill.color.setRGB(...hour.back);
      fill.intensity = hour.backPower * (1 - (1 - DARK_KEEPS.fill) * out);
      haze.setRGB(...hour.horizon);
      setRim(rimColor, hour.rim * (1 - 0.9 * out));
      setShine(ambient.color.r * ambient.intensity, ambient.color.g * ambient.intensity, ambient.color.b * ambient.intensity);
      night.lampsOn.value = hour.lamps;
      night.lampsPower.value = 1 - out;
      night.floorKeeps.value = FLOOR_BY_DAY[props.arena] * (1 - hour.lamps) + (1 - FLOOR_DIMS[props.arena]) * hour.lamps;
      night.setKeeps.value = 1 - 0.3 * hour.lamps;
      night.farKeeps.value = 1 - 0.72 * hour.lamps;
      if (!reduced) night.nightTime.value = time / 1000;
      if (bloom) bloom.strength = GLOW.day + (GLOW.night - GLOW.day) * hour.lamps;
      night.pointScale.value = (canvas.clientHeight * (composer && glowing ? composerRatio() : renderer.getPixelRatio())) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      sky.update(hour, time, reduced);
      // the transit hall's switches: which one went, and how long ago (on this page's clock)
      switches?.update(lightsPulled.current, wallNow() - receivedAt.current, camera, reduced);
      // the theatre's follow spot: its sweep and how far along it is (on this page's clock)
      if (spot) {
        const sweeping = crowd?.kind === "spot" ? crowd.spot : undefined;
        spot.see(sweeping ? { startsAt: time - sweeping.sinceMs - Math.max(0, wallNow() - receivedAt.current), dir: sweeping.dir, y: sweeping.y, wave: sweeping.wave, phase: sweeping.phase } : null);
        spot.update(time, reduced);
      }
      // the seawall's bike: its line and how far along it is (on this page's clock)
      if (bike) {
        const coming = crowd?.kind === "bike" ? crowd.bike : undefined;
        bike.see(coming ? { y: coming.y, dir: coming.dir, startsAt: time - coming.sinceMs - Math.max(0, wallNow() - receivedAt.current) } : null);
      }
      // someone else's distraction: the camera glances at the passer-by's swing
      const looking = glance.current;
      const lookingKey = looking ? `${looking.x},${looking.y}` : null;
      if (looking && lookingKey !== glanceSeen) cinema.glance(time, sceneX(looking.x), sceneZ(looking.y), looking.endsInMs - Math.max(0, wallNow() - receivedAt.current));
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
      // (and practice's pause, for as long as it lasts)
      const frozen = isHeld() || (!reduced && time < freezeUntil);
      const pace = (frozen ? 0 : !reduced && time < slowUntil ? 0.35 : 1) * (replay ? replay.pace : 1);
      const ease = reduced ? 1 : frozen ? 0 : 1 - Math.exp(-(delta * pace) / 46);
      if (ruleMarks.belt) ruleMarks.belt.offset.x -= (drift.current.x * SCENE_PER_WORLD * delta) / 1000 / ruleMarks.beltRepeat;
      const snapshot = targets.current;
      // (the round is over once the bodies have names: everyone stops where they are. In the lobby's warm-up they have them all along)
      const over = snapshot.some((avatar) => avatar.n !== undefined && !avatar.live);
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
      const frameNow = wallNow();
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
        const on = drawn(avatar, mine, avatar.p === "stunned" || over || !!replay, mine ? heardAt.current : receivedAt.current, frameNow, lead.current, maxSpeed.current, drift.current, topOf(modeShown), off.current, mine ? { bodies: snapshot, me: index } : undefined);
        const worldX = on.x;
        const worldY = on.y;
        const velocityX = on.vx;
        const velocityY = on.vy;
        let facing = avatar.f;
        let pose: Stance = stanceOf(avatar.p, avatar.z);
        if (mine && !over) {
          // (it faces the way it goes now, as the rules will turn it, not the way the room last saw)
          if (avatar.p !== "stunned" && Math.hypot(on.vx, on.vy) > 0.65) facing = Math.atan2(on.vy, on.vx);
          pose = stanceOf(ownPose(avatar.p, frameNow), avatar.z);
        }
        let targetX = sceneX(worldX);
        let targetZ = sceneZ(worldY);
        // how fast the legs go: over the floor under the feet (the transit hall's walkway carries everyone on
        // it, so someone standing on it glides; the rules count the walkway in the body's speed)
        let targetSpeed = pose === "stunned" || pose === "dizzy" || over ? 0 : Math.hypot(velocityX - drift.current.x, velocityY - drift.current.y);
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
          if (pose === "punch" || (pose === "dizzy" && visual.pose === "windup")) effects.punch(visual.x, visual.z, visual.facing, time);
          // the tagged player bursts into confetti as they go down
          if (pose === "stunned" && tagPop) {
            tagPop = false;
            cinema.pop(time, visual.x, visual.z, reduced);
          }
          visual.pose = pose;
          visual.poseStartedAt = time;
        }
        // knocked back, a body turns to face the blow and falls away from it (the rules push it, it doesn't steer)
        const staggered = pose === "stunned" || pose === "dizzy";
        if (!staggered) visual.push = null;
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
        const ringPulse = staggered && !reduced ? 1 + Math.abs(Math.sin(clock * 12 + index)) * 0.55 : 0;
        if (ringPulse > 0) writeInstance(impactRings, activeImpactRings++, dummy, visual.x, 0.055, visual.z, 0, ringPulse, ringPulse, ringPulse);
        writeInstance(shadows, index, dummy, visual.x + 0.12, SHADOW_Y, visual.z - 0.08, 0, pose === "stunned" ? 1.0 : 0.78, 1, pose === "stunned" ? 0.86 : 0.7);
        if (kit) {
          // (a level where everyone wears the same, or the one after it: other clothes)
          if (people[index] && dressed[index] !== alike.current) {
            scene.remove(people[index].root);
            people[index].dispose();
            delete people[index];
          }
          const person = people[index] ?? (people[index] = kit.spawn(index, alike.current === null ? undefined : lookOf(alike.current)));
          dressed[index] = alike.current;
          if (!person.root.parent) scene.add(person.root);
          person.root.visible = !empty;
          person.root.position.set(visual.x, 0, visual.z);
          person.root.rotation.set(visual.lean, visual.facing, visual.roll, "YXZ");
          // (at the night market, anyone standing at a stall eats: the same rule as the tasting, for every body)
          const atStall = props.arena === "market" && stallAt(worldX, worldY) >= 0;
          person.update((delta * pace) / 1000, time, visual.speed, pose, moodAt(visual.x, visual.z, time), reduced, atStall);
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
        if (avatar.live && avatar.n !== undefined) {
          // the lobby's warm-up: a newcomer's 团子 drops in from above, a knocked-out one flies to its next
          // body; landed, their name stands over it, its face as things go for them
          const seat = avatar.s ?? 0;
          const down = visual.pose === "stunned";
          const reeling = down || visual.pose === "dizzy";
          let guest = guests.get(seat);
          if (!guest) {
            guest = { marker: addMarker(scene, { seat, label: "", font: palette.font, night: palette.onMe, paper: palette.ink, aim: palette.marking, guest: true }), seenAt: time };
            guest.marker.dive(time, GUEST_DIVE_MS);
            guests.set(seat, guest);
          }
          guest.seenAt = time;
          const shown = !titled.current || stageK > STAGE_NAMES;
          guest.marker.update(time, shown ? { body: index, x: visual.x, z: visual.z, down } : null, reeling ? "dizzy" : "happy", reduced);
          if (guest.marker.landed && !reduced) burst(guest.marker.landed.x, guest.marker.landed.z, time, "spark");
          const mood: DangoMood = reeling ? "dizzy" : visual.pose === "windup" || visual.pose === "punch" ? "fierce" : "happy";
          const tag = tagAt(tagCount++);
          const key = `4${seat}${hatOf(seat)}${mood}${avatar.n}`;
          if (tag.painted !== key) {
            if (tag.context) paintName(tag.context, { name: avatar.n, seat, winner: false, tone: "name", night: palette.onMe, paper: palette.ink, danger: palette.danger, font: palette.font, mood });
            tag.texture.needsUpdate = true;
            tag.painted = key;
          }
          // (over the head, and down with it)
          if (down && kit && people[index]) {
            people[index].headPosition(headAt);
            tag.sprite.position.set(headAt.x, headAt.y + 0.85, headAt.z);
          } else tag.sprite.position.set(visual.x, MARKER_Y, visual.z);
          tag.sprite.scale.set(TAG.wide * GUEST_TAG, TAG.tall * GUEST_TAG, 1);
          tag.winner = false;
          tag.sprite.visible = shown && !guest.marker.flying;
        } else if (avatar.n !== undefined) {
          const tag = tagAt(tagCount++);
          const key = `${avatar.w ? 1 : 0}${avatar.s ?? 0}${hatOf(avatar.s ?? 0)}${avatar.n}`;
          if (tag.painted !== key) {
            if (tag.context) paintName(tag.context, { name: avatar.n, seat: avatar.s ?? 0, winner: !!avatar.w, tone: "name", night: palette.onMe, paper: palette.ink, danger: palette.danger, font: palette.font, mood: avatar.w ? "happy" : avatar.k ? "sly" : "calm" });
            tag.texture.needsUpdate = true;
            tag.painted = key;
          }
          tag.sprite.position.set(visual.x, 2.4 + (MARKER_Y - 2.4) * tagZoom, visual.z);
          tag.sprite.scale.set(TAG.wide * tagZoom, TAG.tall * tagZoom, 1);
          tag.winner = !!avatar.w;
          // (the results have the winner's name up, big: not twice)
          tag.sprite.visible = !(avatar.w && aside.current) && !titled.current;
        }
        // whoever just tagged this phone's player: their name over them, in red, for a moment (room.ts)
        if (avatar.by !== undefined) {
          const tag = tagAt(tagCount++);
          const key = `2${avatar.bs ?? 0}${hatOf(avatar.bs ?? 0)}${avatar.by}`;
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
          const key = `3${star.seat}${hatOf(star.seat)}${star.mood}${star.name}`;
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
      // (whoever has left the lobby: their ring goes with them)
      for (const [seat, guest] of guests) {
        if (guest.seenAt === time) continue;
        guest.marker.dispose();
        guests.delete(seat);
      }
      const star = over && !replay ? snapshot.find((avatar) => avatar.w) : undefined;
      // (and light on their face, and on whoever dances near them)
      if (star && winnerVisual) setSpotlight(winnerVisual.x, winnerVisual.z, 13 * Math.min(1, Math.max(0, (sinceEnd - CLOSE_AFTER_MS) / 700)));
      else setSpotlight(0, 0, 0);
      if (star) partyLight.tint(dangoPaint(star.s ?? 0, palette.onMe).body);
      partyLight.update(time, star && winnerVisual ? winnerVisual : null, PARTY_LIGHT * Math.min(1, Math.max(0, (sinceEnd - CLOSE_AFTER_MS) / 700)), camera.position, reduced);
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
      if (empty) shadows.count = standInBodies.count = standInHeads.count = 0;
      impactRings.count = activeImpactRings;
      impactRings.instanceMatrix.needsUpdate = activeImpactRings > 0;
      shadows.instanceMatrix.needsUpdate = true;
      if (!kit) {
        standInBodies.instanceMatrix.needsUpdate = true;
        standInHeads.instanceMatrix.needsUpdate = true;
      }
      // this phone's own body (once the names are out, yours is among them)
      const own = posing && !asked.has("me") ? null : you.current;
      if (own && localVisual && !over && !replay && !holding.current) {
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
      // the other ways to play: the fire, the crown, the big dumpling; 砰！ throws sparks and smoke, and jolts the camera
      if (modeFx) {
        const said = modeFx.update({
          time,
          show: replay || over ? null : showing.current,
          receivedAt: receivedAt.current,
          own: localVisual ? { x: localVisual.x, z: localVisual.z, down: localVisual.pose === "stunned" } : null,
          at: (index) => {
            const body = visuals[index];
            return body && snapshot[index] && !snapshot[index].o ? { x: body.x, z: body.z, head: 1.66 } : null;
          },
          camera,
          reduced
        });
        if (said.boom) {
          bangs.push({ x: said.boom.x, z: said.boom.z, at: time });
          if (!reduced) {
            burst(said.boom.x, said.boom.z, time, "bang");
            burst(said.boom.x, said.boom.z, time, "bang");
            effects.smoke(said.boom.x, said.boom.z, time);
            addTrauma(TRAUMA.boom);
            kickAt = time;
          }
        }
        if (said.caught && !reduced) addTrauma(TRAUMA.swing);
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
        if ((wasOver && !over) || holding.current) {
          cinema.restart();
          opening = true;
        }
        wasOver = over;
        if (over && !titled.current) cinema.ending(time, winnerVisual ? { x: winnerVisual.x, z: winnerVisual.z } : null, reduced);
      }
      const beside = aside.current;
      cinema.aside(beside?.x ?? 0, beside?.y ?? 0);
      cinema.replay(time, replay ? { x: sceneX(replay.focus.x), z: sceneZ(replay.focus.y), angle: replay.angle } : null);
      cinema.update(time, delta);
      cinema.shot(time, eye, look, reduced, viewEye, viewLook);
      if (titled.current) {
        titleShot(props.arena, time, reduced, viewEye, viewLook);
        // (the warm-up being played: up to where the whole floor lies clear of the lobby's words, and back
        // down once nobody has moved for a while)
        const part = staged.current;
        if (part) {
          const framed = [camera.aspect.toFixed(3), part.left, part.right, part.top, part.bottom].join();
          if (framed !== stageFramed) {
            stageFramed = framed;
            const framing = frameFloorIn(camera.aspect, FLOOR_BOX, part);
            stageEye.set(...framing.position);
            stageLook.set(...framing.target);
          }
        }
        const want = part ? 1 : 0;
        if (reduced) stageK = want;
        else {
          stageSpeed += ((want - stageK) * STAGE_PULL * STAGE_PULL - 2 * STAGE_PULL * stageSpeed) * (delta / 1000);
          stageK += stageSpeed * (delta / 1000);
        }
        const k = Math.min(1, Math.max(0, stageK));
        viewEye.lerp(stageEye, k);
        viewLook.lerp(stageLook, k);
        // (the title picture never shakes; the stage takes its blows)
        jolt.x *= k;
        jolt.y *= k;
        jolt.roll *= k;
      }
      if (posing) {
        viewEye.set(lookAsked[0], lookAsked[1], lookAsked[2]);
        viewLook.set(lookAsked[3], lookAsked[4], lookAsked[5]);
      }
      camera.position.set(viewEye.x + jolt.x + (viewLook.x - viewEye.x) * kick, viewEye.y + jolt.y * 0.5 + (viewLook.y - viewEye.y) * kick, viewEye.z + (viewLook.z - viewEye.z) * kick);
      camera.lookAt(viewLook.x + jolt.x, viewLook.y + jolt.y, viewLook.z);
      if (jolt.roll) camera.rotateZ(jolt.roll);
      tagZoom = Math.min(1, viewEye.distanceTo(viewLook) / Math.max(0.001, eye.distanceTo(look)));
      extras?.update((delta * pace) / 1000, time, (x, z) => moodAt(x, z, time), reduced);
      bike?.update(time, delta / 1000, reduced);
      effects.update(time, delta * pace, camera, reduced);
      ruleMarks.sea?.update(time, reduced, hour);
      place?.update(time, reduced, viewEye, viewLook);
      steam?.update(time, camera, reduced);
      // (a screen that can't keep up draws the shadows every other frame: nobody sees them lag a frame)
      if (qualityState.level === "efficient") {
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = (shadowFrames++ & 1) === 0;
      } else renderer.shadowMap.autoUpdate = true;
      if (composer && glowing) composer.render(delta / 1000);
      else renderer.render(scene, camera);
      // the picture over it goes once the place and its people have been drawn, or the round's clock runs, whatever is in
      if (!uncovered) {
        coveredFrom ||= time;
        if (place && kit) drawnIn++;
        if (drawnIn > 2 || (running.current && time - coveredFrom > 400) || time - coveredFrom > COVER_MOST_MS) {
          uncovered = true;
          setCovered(false);
        }
      }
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
      window.clearTimeout(retry);
      canvas.removeEventListener("webglcontextlost", letGo);
      cancelAnimationFrame(frame);
      noMorePhotos();
      photoAsked?.done(null);
      resizeObserver?.disconnect();
      letGoOfShared(renderer, scene);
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
      kit?.letGo();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) material.dispose();
        }
      });
      marker?.dispose();
      for (const guest of guests.values()) guest.marker.dispose();
      for (const tag of tags) {
        tag.sprite.material.dispose();
        tag.texture.dispose();
      }
      groundTexture.dispose();
      floorArt.dispose();
      ruleMarks.dispose();
      steam?.dispose();
      market?.dispose();
      sky.dispose();
      place?.dispose();
      cinema.dispose();
      partyLight.dispose();
      effects.dispose();
      crackers?.dispose();
      modeFx?.dispose();
      shadowTexture.dispose();
      composer?.dispose();
      composerTarget?.dispose();
      bloom?.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
      // (and everything this canvas still holds on the graphics chip, at once: not whenever the browser gets
      // round to it. Its picture first, which stays with a canvas that has lost its chip)
      canvas.width = canvas.height = 1;
      renderer.forceContextLoss();
    };
  }, [props.arena, again]);

  const qualityLabel = frameMetrics?.quality === "high" ? t("qualityHigh") : frameMetrics?.quality === "balanced" ? t("qualityBalanced") : t("qualityEfficient");
  const fpsBadge = showFps && frameMetrics && <output class="arena__fps" aria-live="off">{t("fpsStats", { ...frameMetrics, quality: qualityLabel })}</output>;
  if (!supported) return <div class={"arena arena--" + props.arena} role={showFps ? "group" : "img"} aria-label={props.label}>{props.fallback}{fpsBadge}</div>;
  return <div class={"arena arena--" + props.arena + " arena--3d"} role={showFps ? "group" : "img"} aria-label={props.label}>
    {/* (a canvas of its own for every place) */}
    <canvas key={`${props.arena}:${again}`} class="arena__canvas" ref={canvasRef} aria-hidden="true"></canvas>
    <img key={props.arena} class={`arena__cover${covered ? "" : " is-gone"}`} src={PLACE_FILES[props.arena].picture} alt="" draggable={false} />
    {fpsBadge}
  </div>;
}




