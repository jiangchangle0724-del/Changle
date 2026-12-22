// What the other ways to play (engine modes.ts) look like on the floor.
//
// * 烫手团子: on its holder's own phone their 团子 burns, and a ring of fire round their feet points the
//   way its flame leans (all round, right beside someone). In its last seconds every screen sees the body
//   it's in: that player's 团子, burning. Then 砰！, a burst, smoke and a jolt.
// * 抢皇冠: on its wearer's own phone it sits on their 团子; everywhere, the glint, with the crown showing
//   itself for a moment.
// * 木头人: the big dumpling behind the crowd, its back to them (a die's five, of course), hopping at each
//   knock of its call and swinging round for the stare; the line to start from, the line to reach, and a
//   look that lands on whoever moved.
// * And what's plain to see of anyone: a sneeze.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ARENA, FINISH_X, START_X, STATUES_TOP, STOP_GRACE_MS, type Mode } from "../../engine";
import type { BeatView } from "../../room/protocol";
import { dangoPaint, paintDango, type DangoMood } from "../dango";
import { wallNow } from "../now";
import { SCENE_PER_WORLD } from "../people";
import { easeOut, easeOutBack } from "./effects";
import { MARKER_Y } from "./marker";

/** what the round's mode has to show now (roundFx.tsx `modeShow` works it out from the room's view) */
export interface ModeShow {
  mode: Mode;
  /** the dumpling's in this phone's own hands: how hot (0 to 1), and which way its flame leans (null: all round) */
  mine?: { heat: number; lean: number | null } | null;
  /** its last seconds: the body it's in, and whose colour */
  glow?: { body: number; seat: number } | null;
  /** how close it is to going off (0 to 1) */
  haste?: number;
  /** this phone wears the crown */
  crowned?: boolean;
  /** 木头人's big dumpling, as of the latest frame */
  beat?: BeatView | null;
  /** what has just happened to a body, by the room's event numbers, oldest first */
  marks?: { id: number; kind: "boom" | "glint" | "sneeze" | "caught"; body: number }[];
}

export interface ModeColors {
  /** the fire: its heart, its middle, its edge */
  core: string;
  flame: string;
  edge: string;
  gold: string;
  night: string;
  paper: string;
  danger: string;
  /** the big dumpling's own colour, and its blush */
  dough: string;
  /** the floor's paint */
  line: string;
  font: string;
}

/** Where a body stands on this screen (null: nowhere to be seen), and how high its head is. */
export type BodyAt = (body: number) => { x: number; z: number; head: number } | null;

export interface ModeFx {
  update(frame: {
    time: number;
    show: ModeShow | null;
    receivedAt: number;
    /** this phone's own body */
    own: { x: number; z: number; down: boolean } | null;
    at: BodyAt;
    camera: THREE.Camera;
    reduced: boolean;
  }): { boom: { x: number; z: number } | null; caught: boolean };
  dispose(): void;
}

const FIRE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;
const PLAIN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** Fire standing up behind something: three steps of colour, as a cartoon draws it. */
function flameMaterial(colors: ModeColors): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 1 },
      uCore: { value: new THREE.Color(colors.core) },
      uFlame: { value: new THREE.Color(colors.flame) },
      uEdge: { value: new THREE.Color(colors.edge) }
    },
    vertexShader: PLAIN_VERTEX,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uPower;
      uniform vec3 uCore, uFlame, uEdge;
      ${FIRE}
      void main() {
        vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
        float wob = (noise(vec2(p.x * 2.6, p.y * 2.4 - uTime * 2.6)) - 0.5) * 0.7 * p.y;
        float lick = noise(vec2(p.x * 3.4 + 9.0, p.y * 1.7 - uTime * 3.4));
        float half_ = mix(0.78, 0.0, pow(clamp(p.y / (0.62 + 0.36 * uPower), 0.0, 1.0), 1.5)) * smoothstep(-0.02, 0.2, p.y);
        float d = half_ - abs(p.x + wob) + (lick - 0.45) * 0.42 * p.y;
        float a = smoothstep(0.0, 0.03, d);
        if (a < 0.01) discard;
        vec3 color = mix(uEdge, uFlame, smoothstep(0.08, 0.11, d));
        color = mix(color, uCore, smoothstep(0.25, 0.28, d));
        gl_FragColor = vec4(color, a * 0.96);
        #include <colorspace_fragment>
      }
    `
  });
}

/** The ring of fire round your feet, with a tongue of it pointing the way (or, right beside someone, all round). */
function ringMaterial(colors: ModeColors): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uWay: { value: new THREE.Vector2(1, 0) },
      uClose: { value: 0 },
      uCore: { value: new THREE.Color(colors.core) },
      uFlame: { value: new THREE.Color(colors.flame) },
      uEdge: { value: new THREE.Color(colors.edge) },
      uNight: { value: new THREE.Color(colors.night) }
    },
    vertexShader: PLAIN_VERTEX,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uHeat, uClose;
      uniform vec2 uWay;
      uniform vec3 uCore, uFlame, uEdge, uNight;
      ${FIRE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        p.y = -p.y;
        float r = length(p);
        float turn = atan(p.y, p.x);
        float lick = noise(vec2(turn * 3.2, r * 4.0 - uTime * 3.2)) - 0.45;
        float spike = noise(vec2(turn * 7.0, r * 2.0 - uTime * 4.0)) - 0.42;
        float ring = 0.36 + 0.05 * uHeat + lick * (0.05 + 0.09 * uHeat);
        ring += uClose * (0.16 + spike * 0.62);
        // (the tongue: broad where it leaves the ring, licking out to a point)
        float along = dot(p, uWay);
        float aside = p.x * uWay.y - p.y * uWay.x;
        float k = clamp((along - 0.22) / 0.74, 0.0, 1.0);
        float sway = (noise(vec2(along * 3.4 - uTime * 3.0, 4.0)) - 0.5) * 0.2 * k;
        float wide = 0.27 * pow(1.0 - k, 0.72) * (1.0 + lick * 0.5);
        float inside = (wide - abs(aside + sway)) * step(0.2, along) * step(k, 0.999) * (1.0 - uClose);
        float tongue = smoothstep(0.0, 0.014, inside);
        float body = smoothstep(ring + 0.012, ring - 0.012, r);
        float a = max(body, tongue) * smoothstep(0.235, 0.255, r);
        if (a < 0.01) discard;
        float deep = max((ring - r) * mix(6.0, 3.4, uClose), inside * mix(3.6, 5.6, k));
        vec3 color = mix(uEdge, uFlame, smoothstep(0.12, 0.2, deep));
        color = mix(color, uCore, smoothstep(0.46, 0.54, deep) * (0.35 + 0.65 * uHeat));
        gl_FragColor = vec4(color, a * 0.95);
        #include <colorspace_fragment>
      }
    `
  });
}

/** A picture painted once, that always faces the camera. */
function sign(scene: THREE.Object3D, width: number, height: number, paint: (context: CanvasRenderingContext2D) => void, order = 22): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, toneMapped: false }));
  sprite.renderOrder = order;
  sprite.visible = false;
  sprite.frustumCulled = false;
  scene.add(sprite);
  return sprite;
}

/** Points round a middle, out and in by turns. */
function spiky(context: CanvasRenderingContext2D, x: number, y: number, points: number, out: (point: number) => number, inside: number, turn = 0): void {
  context.beginPath();
  for (let point = 0; point < points * 2; point++) {
    const angle = turn + (point * Math.PI) / points;
    const radius = point % 2 ? inside : out(point / 2);
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  context.closePath();
}

const CROWN_PATH = "M8 62L2 18l24 18L44 2l18 34 24-18-6 44z";
function paintCrown(context: CanvasRenderingContext2D, x: number, y: number, size: number, colors: ModeColors): void {
  context.save();
  context.translate(x - size / 2, y - size * 0.36);
  context.scale(size / 88, size / 88);
  const path = new Path2D(CROWN_PATH);
  context.lineJoin = "round";
  context.strokeStyle = colors.night;
  context.lineWidth = 11;
  context.stroke(path);
  context.fillStyle = colors.gold;
  context.fill(path);
  context.fillStyle = colors.danger;
  for (const [cx, cy, r] of [[44, 48, 6], [24, 50, 4.4], [64, 50, 4.4]]) {
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** A word in a bubble, its tail down to whoever says it. */
function paintBubble(context: CanvasRenderingContext2D, text: string, fill: string, ink: string, night: string, font: string): void {
  const { width, height } = context.canvas;
  context.font = `800 84px ${font}`;
  const wide = Math.min(width - 24, context.measureText(text).width + 96);
  const left = (width - wide) / 2;
  const tall = 128;
  context.beginPath();
  context.moveTo(left + 60, 10);
  context.arcTo(left + wide, 10, left + wide, 10 + tall, 60);
  context.arcTo(left + wide, 10 + tall, left, 10 + tall, 60);
  context.lineTo(width / 2 + 30, 10 + tall);
  context.lineTo(width / 2 - 6, height - 12);
  context.lineTo(width / 2 - 24, 10 + tall);
  context.arcTo(left, 10 + tall, left, 10, 60);
  context.arcTo(left, 10, left + wide, 10, 60);
  context.closePath();
  context.lineJoin = "round";
  context.strokeStyle = night;
  context.lineWidth = 14;
  context.stroke();
  context.fillStyle = fill;
  context.fill();
  context.fillStyle = ink;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, width / 2, 10 + tall / 2 + 5, wide - 40);
}

/** how long each of them shows */
const LASTS = { boom: 900, glint: 1_150, sneeze: 1_500, caught: 1_500 } as const;
/** the big dumpling: how big, and where its middle stands */
export const GIANT = { size: 3.7, x: 0, z: -4.4 } as const;
/** it leans back a little (radians): the camera looks down on it, and its face (or its five) is what matters */
const GIANT_LEANS = -0.42;
/** it swings round this quickly, and looks away again */
const TURN_MS = 260;

/** `scene`: a group of its own, taken away with it. */
export function addModeFx(scene: THREE.Object3D, mode: Mode, colors: ModeColors, words: { boom: string; sneeze: string; caught: string }): ModeFx {
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };
  const facing = new THREE.Quaternion();

  // ---- the fire ----
  const flames: { mesh: THREE.Mesh; material: THREE.ShaderMaterial }[] = [];
  const flame = () => {
    const material = keep(flameMaterial(colors));
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.9, 2.1)), material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 19;
    mesh.userData.noShadow = true;
    scene.add(mesh);
    flames.push({ mesh, material });
    return flames[flames.length - 1];
  };
  const own = mode === "hot" ? flame() : null;
  const theirs = mode === "hot" ? flame() : null;
  const ringShader = mode === "hot" ? keep(ringMaterial(colors)) : null;
  const ring = ringShader ? new THREE.Mesh(keep(new THREE.PlaneGeometry(4.6, 4.6)), ringShader) : null;
  if (ring) {
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    ring.renderOrder = 1;
    ring.visible = false;
    ring.frustumCulled = false;
    ring.userData.noShadow = true;
    scene.add(ring);
  }
  /** whoever it's about to go off with: their 团子, on every screen (painted for each colour as it's needed) */
  let holder: { sprite: THREE.Sprite; seat: number } | null = null;
  const signs: THREE.Sprite[] = [];
  const make = (width: number, height: number, paint: (context: CanvasRenderingContext2D) => void, order?: number) => {
    const made = sign(scene, width, height, paint, order);
    signs.push(made);
    return made;
  };

  // ---- the crown ----
  const crowns = mode === "crown" ? [make(256, 256, (context) => paintCrown(context, 128, 128, 200, colors), 23), make(256, 256, (context) => paintCrown(context, 128, 128, 200, colors), 24)] : [];
  const flares =
    mode === "crown"
      ? make(512, 512, (context) => {
          // (a long-armed star, white at its heart, over a night-dark rim)
          for (const [grow, color] of [[1.16, colors.night], [1, colors.gold], [0.52, colors.paper]] as const) {
            spiky(context, 256, 256, 8, (point) => (point % 2 ? 118 : 214) * grow, 62 * grow, Math.PI / 8);
            context.fillStyle = color;
            context.fill();
          }
        }, 22)
      : null;

  // ---- 砰！ ----
  const booms =
    mode === "hot"
      ? make(640, 640, (context) => {
          for (const [grow, color] of [[1.09, colors.night], [1, colors.edge], [0.8, colors.flame], [0.6, colors.core]] as const) {
            spiky(context, 320, 320, 13, (point) => (point % 2 ? 232 : 288) * grow, 172 * grow, 0.2);
            context.lineJoin = "round";
            context.fillStyle = color;
            context.fill();
          }
          context.save();
          context.translate(320, 326);
          context.rotate(-0.1);
          context.font = `900 ${words.boom.length > 3 ? 116 : 190}px ${colors.font}`;
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.lineJoin = "round";
          context.strokeStyle = colors.paper;
          context.lineWidth = 26;
          context.strokeText(words.boom, 0, 0, 380);
          context.fillStyle = colors.night;
          context.fillText(words.boom, 0, 0, 380);
          context.restore();
        }, 26)
      : null;
  const wave = mode === "hot" ? new THREE.Mesh(keep(new THREE.RingGeometry(0.86, 1, 48)), keep(new THREE.MeshBasicMaterial({ color: colors.flame, transparent: true, depthWrite: false, toneMapped: false }))) : null;
  if (wave) {
    wave.rotation.x = -Math.PI / 2;
    wave.position.y = 0.06;
    wave.visible = false;
    wave.userData.noShadow = true;
    scene.add(wave);
  }

  // ---- 阿嚏！ and 动了！ ----
  const sneezes = mode === "hot" || mode === "crown" ? [0, 1, 2].map(() => make(512, 192, (context) => paintBubble(context, words.sneeze, colors.paper, colors.night, colors.night, colors.font), 21)) : [];
  const calls = mode === "statues" ? [0, 1, 2].map(() => make(512, 192, (context) => paintBubble(context, words.caught, colors.danger, colors.night, colors.night, colors.font), 23)) : [];

  // ---- 木头人 ----
  let giant: { root: THREE.Group; body: THREE.Mesh; front: THREE.MeshStandardMaterial; stare: THREE.CanvasTexture; cross: THREE.CanvasTexture } | null = null;
  let look: THREE.Mesh | null = null;
  if (mode === "statues") {
    const paint = { ...dangoPaint(6), body: colors.dough };
    const face = (mood: DangoMood | "stare" | "back" | "top" | "side") => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 512;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = paint.body;
        context.fillRect(0, 0, 512, 512);
        if (mood === "back" || mood === "top") {
          context.fillStyle = paint.ink;
          for (const [x, y] of mood === "top" ? [[256, 256]] : [[150, 150], [362, 150], [256, 256], [150, 362], [362, 362]]) {
            context.beginPath();
            context.arc(x, y, mood === "top" ? 62 : 44, 0, Math.PI * 2);
            context.fill();
          }
        } else if (mood === "stare") {
          // (wide awake: its eyes twice as big as anyone's, a glint in each, and a very small mouth)
          paintDango(context, 256, 246, 590, "calm", paint);
          context.fillStyle = paint.body;
          context.fillRect(120, 180, 272, 190);
          for (const x of [162, 350]) {
            context.fillStyle = paint.ink;
            context.beginPath();
            context.ellipse(x, 252, 52, 60, 0, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = paint.body;
            context.beginPath();
            context.arc(x + 18, 228, 17, 0, Math.PI * 2);
            context.fill();
          }
          context.fillStyle = paint.ink;
          context.beginPath();
          context.ellipse(256, 352, 21, 15, 0, 0, Math.PI * 2);
          context.fill();
        } else if (mood !== "side") paintDango(context, 256, 246, 590, mood, paint);
      }
      const texture = keep(new THREE.CanvasTexture(canvas));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    };
    const skin = (map: THREE.Texture) => keep(new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0 }));
    const front = skin(face("stare"));
    const side = skin(face("side"));
    const geometry = keep(new RoundedBoxGeometry(GIANT.size, GIANT.size * 0.94, GIANT.size * 0.86, 6, GIANT.size * 0.27));
    // (a box's sides: right, left, top, bottom, front, back)
    const body = new THREE.Mesh(geometry, [side, side, skin(face("top")), side, front, skin(face("back"))]);
    body.position.y = GIANT.size * 0.47;
    const root = new THREE.Group();
    root.add(body);
    root.position.set(GIANT.x, 0, GIANT.z);
    root.rotation.x = GIANT_LEANS;
    body.rotation.y = Math.PI;
    scene.add(root);
    giant = { root, body, front, stare: front.map as THREE.CanvasTexture, cross: face("fierce") };

    // the line to start from, and the one to reach
    const lines = (at: number, checked: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.width = checked ? 64 : 32;
      canvas.height = 64;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = colors.line;
        if (checked) {
          context.fillRect(0, 0, 64, 64);
          context.fillStyle = colors.night;
          context.fillRect(0, 0, 32, 32);
          context.fillRect(32, 32, 32, 32);
        } else context.fillRect(8, 0, 16, 40);
      }
      const texture = keep(new THREE.CanvasTexture(canvas));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      // (from just above the top of the way across down past the bottom of the picture)
      const from = STATUES_TOP - 1.5;
      const depth = (ARENA.height - from) * SCENE_PER_WORLD;
      const wide = checked ? 0.9 : 0.36;
      texture.repeat.set(1, depth / (checked ? 0.9 : 0.72));
      const strip = new THREE.Mesh(keep(new THREE.PlaneGeometry(wide, depth)), keep(new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set((at - ARENA.width / 2) * SCENE_PER_WORLD, 0.05, (from - ARENA.height / 2) * SCENE_PER_WORLD + depth / 2);
      strip.userData.floor = true;
      strip.receiveShadow = true;
      scene.add(strip);
      return strip;
    };
    lines(START_X, false);
    lines(FINISH_X, true);
    // its look, on whoever moved
    look = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.1, 1, 14, 1, true)), keep(new THREE.MeshBasicMaterial({ color: colors.danger, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
    look.geometry.translate(0, -0.5, 0);
    look.visible = false;
    look.renderOrder = 4;
    look.userData.noShadow = true;
    scene.add(look);
  }

  interface Mark { id: number; kind: keyof typeof LASTS; body: number; born: number; x: number; z: number; head: number }
  const marks: Mark[] = [];
  let seen = -1;
  /** 木头人: the turn it was last seen in, and since when it's been turned each way (this page's clock) */
  let turned = { to: Math.PI, from: Math.PI, since: -Infinity };
  let caughtAt = -Infinity;
  const down = new THREE.Vector3(0, -1, 0);
  const gaze = new THREE.Vector3();
  const from = new THREE.Vector3();

  return {
    update({ time, show, receivedAt, own: me, at, camera, reduced }) {
      const result: { boom: { x: number; z: number } | null; caught: boolean } = { boom: null, caught: false };
      const now = reduced ? 0 : time / 1000;
      camera.getWorldQuaternion(facing);
      for (const { material } of flames) material.uniforms.uTime.value = now;
      for (const sprite of signs) sprite.visible = false;
      for (const { mesh } of flames) mesh.visible = false;
      if (ring) ring.visible = false;
      if (wave) wave.visible = false;

      // what has just happened, each once (whatever had happened before this screen came: not shown)
      const list = show?.marks ?? [];
      if (seen < 0) seen = list.length ? list[list.length - 1].id : 0;
      for (const mark of list) {
        if (mark.id <= seen) continue;
        seen = mark.id;
        const spot = at(mark.body);
        if (!spot) continue;
        marks.push({ ...mark, born: time, x: spot.x, z: spot.z, head: spot.head });
        if (mark.kind === "boom") result.boom = { x: spot.x, z: spot.z };
        if (mark.kind === "caught") {
          result.caught = true;
          caughtAt = time;
        }
      }

      // ---- the dumpling ----
      const haste = show?.haste ?? 0;
      const shiver = reduced ? 0 : haste * haste * 0.05;
      const mine = show?.mine ?? null;
      if (own && ring && ringShader && mine && me && !me.down) {
        own.mesh.visible = true;
        own.material.uniforms.uPower.value = 0.35 + 0.65 * Math.max(mine.heat, haste);
        own.mesh.position.set(me.x + Math.sin(time * 0.061) * shiver, MARKER_Y + 0.42 + Math.cos(time * 0.053) * shiver, me.z);
        own.mesh.quaternion.copy(facing);
        const swell = 0.9 + 0.35 * haste + (reduced ? 0 : Math.sin(time * (0.008 + haste * 0.02)) * 0.05);
        own.mesh.scale.set(swell, swell, 1);
        ring.visible = true;
        ring.position.x = me.x;
        ring.position.z = me.z;
        ringShader.uniforms.uTime.value = now;
        ringShader.uniforms.uHeat.value += (mine.heat - ringShader.uniforms.uHeat.value) * 0.2;
        ringShader.uniforms.uClose.value += ((mine.lean === null && mine.heat > 0 ? 1 : 0) - ringShader.uniforms.uClose.value) * 0.25;
        if (mine.lean !== null) (ringShader.uniforms.uWay.value as THREE.Vector2).set(Math.cos(mine.lean), Math.sin(mine.lean));
        ring.scale.setScalar(1 + (reduced ? 0 : Math.sin(time * 0.011) * 0.03));
      }
      const glow = show?.glow ?? null;
      const spot = glow && !(mine && me) ? at(glow.body) : null;
      if (theirs && glow && spot) {
        if (!holder || holder.seat !== glow.seat) {
          const paint = dangoPaint(glow.seat, colors.night);
          const sprite = make(256, 256, (context) => paintDango(context, 128, 134, 208, "shock", paint), 20);
          if (holder) {
            holder.sprite.visible = false;
            scene.remove(holder.sprite);
          }
          holder = { sprite, seat: glow.seat };
        }
        const beat = reduced ? 1 : 1 + Math.abs(Math.sin(time * 0.012)) * 0.16;
        const x = spot.x + Math.sin(time * 0.07) * shiver * 1.6;
        theirs.mesh.visible = true;
        theirs.material.uniforms.uPower.value = 1;
        theirs.mesh.position.set(x, MARKER_Y + 0.5, spot.z);
        theirs.mesh.quaternion.copy(facing);
        theirs.mesh.scale.setScalar(1.12 * beat);
        holder.sprite.visible = true;
        holder.sprite.position.set(x, MARKER_Y, spot.z);
        holder.sprite.scale.setScalar(0.98 * beat);
      }

      // ---- the crown on your own head ----
      if (show?.crowned && me && crowns.length) {
        const crown = crowns[0];
        crown.visible = !me.down;
        crown.position.set(me.x, MARKER_Y + 0.7 + (reduced ? 0 : Math.sin(time * 0.0042) * 0.05), me.z);
        crown.scale.setScalar(0.74);
      }

      // ---- the marks ----
      let sneezing = 0;
      let calling = 0;
      let live = 0;
      for (const mark of marks) {
        const age = time - mark.born;
        if (age >= LASTS[mark.kind]) continue;
        marks[live++] = mark;
        const k = age / LASTS[mark.kind];
        const here = mark.kind === "boom" ? mark : at(mark.body) ?? mark;
        if (mark.kind === "boom" && booms && wave) {
          booms.visible = true;
          booms.position.set(mark.x, 1.9 + k * 0.5, mark.z);
          booms.scale.setScalar(reduced ? 3.4 : 3.6 * easeOutBack(k * 4.2) * (1 - Math.max(0, k - 0.8) * 2.2));
          (booms.material as THREE.SpriteMaterial).opacity = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
          if (!reduced) {
            wave.visible = k < 0.6;
            wave.position.set(mark.x, 0.06, mark.z);
            const size = 0.6 + easeOut(k / 0.6) * 4.4;
            wave.scale.set(size, size, 1);
            (wave.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k / 0.6);
          }
        } else if (mark.kind === "glint" && flares && crowns.length) {
          const flash = Math.sin(Math.min(1, k * 1.5) * Math.PI);
          flares.visible = flash > 0.02;
          flares.position.set(here.x, 2.75, here.z);
          flares.scale.setScalar(reduced ? 1.9 : 3.1 * flash);
          (flares.material as THREE.SpriteMaterial).rotation = reduced ? 0 : k * 1.1;
          // (the crown shows itself, up off the head and gone)
          const crown = crowns[1];
          crown.visible = true;
          crown.position.set(here.x, 2.75 + easeOut(k) * 0.55, here.z);
          crown.scale.setScalar(reduced ? 1 : 1.12 * easeOutBack(k * 5));
          (crown.material as THREE.SpriteMaterial).opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        } else if (mark.kind === "sneeze" && sneezing < sneezes.length) {
          say(sneezes[sneezing++], here, k, reduced);
        } else if (mark.kind === "caught" && calling < calls.length) {
          say(calls[calling++], here, k, reduced);
        }
      }
      marks.length = live;

      // ---- the big dumpling ----
      const beat = show?.beat;
      if (giant && look) {
        const into = beat ? beat.sinceMs + Math.max(0, wallNow() - receivedAt) : 0;
        const want = beat?.phase === "stop" ? 0 : Math.PI;
        if (want !== turned.to) turned = { to: want, from: turned.to, since: time - Math.min(into, TURN_MS) };
        const k = reduced ? 1 : Math.min(1, (time - turned.since) / (want === 0 ? TURN_MS : TURN_MS * 1.8));
        const swing = want === 0 ? easeOutBack(k) : easeOut(k);
        giant.body.rotation.y = turned.from + (turned.to - turned.from) * swing;
        let hop = 0;
        let squash = 1;
        if (beat && !reduced) {
          if (beat.phase === "call") {
            // (a hop at each of its three knocks, and a peek over its shoulder)
            const knock = (into / (beat.callMs ?? 1_200)) * 3;
            const t = knock % 1;
            hop = Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.34;
            squash = 1 - Math.sin(Math.min(1, t * 1.6) * Math.PI * 2) * 0.05;
            giant.body.rotation.y += Math.sin(knock * Math.PI) * 0.07;
          } else if (beat.phase === "go") {
            // (humming to itself, side to side)
            giant.body.rotation.y += Math.sin(time * 0.0032) * 0.1;
            squash = 1 + Math.sin(time * 0.0064) * 0.012;
          } else if (into > STOP_GRACE_MS) giant.body.rotation.y += Math.sin((into - STOP_GRACE_MS) * 0.0034) * 0.42;
        }
        giant.root.position.y = hop;
        giant.root.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
        const face = time - caughtAt < 1_200 ? giant.cross : giant.stare;
        if (giant.front.map !== face) giant.front.map = face;
        // its look goes out to whoever it caught last
        const last = [...marks].reverse().find((mark) => mark.kind === "caught");
        const age = last ? time - last.born : Infinity;
        const material = look.material as THREE.MeshBasicMaterial;
        look.visible = !!last && age < 520 && !reduced;
        if (last && look.visible) {
          from.set(GIANT.x, GIANT.size * 0.72, GIANT.z + GIANT.size * 0.2);
          gaze.set(last.x, 1.1, last.z).sub(from);
          look.position.copy(from);
          look.scale.set(1, gaze.length(), 1);
          look.quaternion.setFromUnitVectors(down, gaze.normalize());
          material.opacity = 0.55 * (1 - age / 520);
        }
      }
      return result;
    },
    dispose() {
      for (const sprite of signs) {
        scene.remove(sprite);
        sprite.material.map?.dispose();
        sprite.material.dispose();
      }
      for (const item of owned) item.dispose();
    }
  };
}

/** A bubble over a head: up with a pop, a little shake, and gone. */
function say(sprite: THREE.Sprite, here: { x: number; z: number }, k: number, reduced: boolean): void {
  sprite.visible = true;
  sprite.position.set(here.x + 0.35, 2.95, here.z);
  const pop = reduced ? 1 : easeOutBack(k * 6);
  sprite.scale.set(2.35 * pop, 0.88 * pop, 1);
  sprite.material.rotation = reduced ? 0 : Math.sin(k * 40) * 0.09 * Math.max(0, 1 - k * 3);
  sprite.material.opacity = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
}
