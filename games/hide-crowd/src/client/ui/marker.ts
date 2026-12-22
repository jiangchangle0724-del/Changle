// Which body is yours, on your own phone only: your 团子 in its colour, floating over the head of the
// person it's hiding in, with a ring of the same colour under their feet. It's drawn over everything, so
// a crowd never hides it. A round opens with it diving into the body it was given; after a tag it's
// knocked out of that one, dizzy, and flies in an arc to the new one: follow it with your eyes. And while
// a punch would reach someone, a thin ring under them says whom (a player or a passer-by: it can't tell).
import * as THREE from "three";
import { dangoPaint, hatOf, paintDango, type DangoMood, type Hat } from "../dango";

/** how big the 团子 is, and how high its middle floats over the floor (scene units: a person is about 2.1 tall) */
const SIZE = 0.86;
export const MARKER_Y = 2.86;
/** the flight to a new body, and the dive into the first one */
const FLY_MS = 850;
const DIVE_MS = 1_050;
/** how long its label (你) stays after it has landed in a body */
const LABEL_MS = 2_600;
/** its picture: this wide, with room over its head for a hat (闯关's) */
const PX = 256;
const HAT_PX = 64;
const TALL = (PX + HAT_PX) / PX;
/** how much higher its label stands over a hat */
const LABEL_OVER_HAT = 0.16;

export interface MarkerSpot {
  /** which body it is (its place in the crowd's order): another one means a flight there */
  body: number;
  x: number;
  z: number;
  /** knocked down: it comes down with the body, dizzy */
  down: boolean;
}

export interface Marker {
  update(time: number, spot: MarkerSpot | null, mood: DangoMood, reduced: boolean): void;
  /** whom a punch would reach now (null: nobody) */
  aim(time: number, at: { x: number; z: number } | null, reduced: boolean): void;
  /** a round opens on this screen: the 团子 dives in from above once the camera is nearly down (`wait`: how long that is) */
  dive(time: number, wait?: number): void;
  /** it's in the air: diving in, or on its way to another body */
  readonly flying: boolean;
  /** it has just landed in a body (once): where, for the arena's sparkles */
  landed: { x: number; z: number } | null;
  dispose(): void;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * `guest`: one of the players in the lobby's warm-up on the big screen: a 团子 only while it's in the air
 * (landed, its name stands over the body instead: Arena3D's tags), and the ring under its feet.
 */
export function addMarker(scene: THREE.Scene, options: { seat: number; label: string; font: string; night: string; paper: string; aim: string; guest?: boolean }): Marker {
  const canvas = document.createElement("canvas");
  canvas.width = PX;
  canvas.height = PX + HAT_PX;
  const context = canvas.getContext("2d");
  context?.translate(0, HAT_PX);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  const paint = dangoPaint(options.seat, options.night);
  let painted: DangoMood | null = null;
  let hat: Hat = 0;
  const draw = (mood: DangoMood) => {
    const on = hatOf(options.seat);
    if ((painted === mood && hat === on) || !context) return;
    painted = mood;
    hat = on;
    context.clearRect(0, -HAT_PX, PX, PX + HAT_PX);
    // (the pointer first, tucked under it: a tail down to the head it belongs to)
    context.beginPath();
    context.moveTo(PX / 2 - 26, PX - 66);
    context.lineTo(PX / 2 + 26, PX - 66);
    context.lineTo(PX / 2, PX - 16);
    context.closePath();
    context.lineJoin = "round";
    context.strokeStyle = options.night;
    context.lineWidth = 20;
    context.stroke();
    context.fillStyle = paint.body;
    context.fill();
    paintDango(context, PX / 2, 108, 200, mood, paint, false, hat);
    texture.needsUpdate = true;
  };
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, toneMapped: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 20;
  sprite.center.set(0.5, 0.42 / TALL);

  // its label, for whoever hasn't met it: 你
  const words = document.createElement("canvas");
  words.width = 256;
  words.height = 96;
  const wordsContext = words.getContext("2d");
  if (wordsContext) {
    wordsContext.font = `800 58px ${options.font}`;
    const width = Math.min(236, wordsContext.measureText(options.label).width + 64);
    const left = (256 - width) / 2;
    wordsContext.fillStyle = options.paper;
    wordsContext.beginPath();
    wordsContext.moveTo(left + 40, 8);
    wordsContext.arcTo(left + width, 8, left + width, 88, 40);
    wordsContext.arcTo(left + width, 88, left, 88, 40);
    wordsContext.arcTo(left, 88, left, 8, 40);
    wordsContext.arcTo(left, 8, left + width, 8, 40);
    wordsContext.closePath();
    wordsContext.fill();
    wordsContext.fillStyle = options.night;
    wordsContext.textAlign = "center";
    wordsContext.textBaseline = "middle";
    wordsContext.fillText(options.label, 128, 51, 200);
  }
  const wordsTexture = new THREE.CanvasTexture(words);
  wordsTexture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordsTexture, depthTest: false, transparent: true, toneMapped: false }));
  label.renderOrder = 21;
  label.scale.set(1.28, 0.48, 1);

  // the ring under its feet, and the one under whoever a punch would reach
  const flat = (inner: number, outer: number) => {
    const geometry = new THREE.RingGeometry(inner, outer, 40);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  };
  const ring = new THREE.Mesh(flat(0.5, 0.64), new THREE.MeshBasicMaterial({ color: paint.body, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  const aimRing = new THREE.Mesh(flat(0.52, 0.6), new THREE.MeshBasicMaterial({ color: options.aim, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  for (const mesh of [ring, aimRing]) {
    mesh.position.y = 0.05;
    mesh.renderOrder = 2;
    mesh.userData.noShadow = true;
  }
  const everything = [sprite, label, ring, aimRing];
  for (const object of everything) {
    object.visible = false;
    object.frustumCulled = false;
    scene.add(object);
  }
  draw("calm");

  let body: number | null = null;
  const at = new THREE.Vector3(0, MARKER_Y, 0);
  /** in flight: from where, since when, how long, and how much bigger on the way */
  let flight: { from: THREE.Vector3; since: number; lasts: number; big: number } | null = null;
  let landedAt = -Infinity;
  let diveAt = -Infinity;
  let diveWait = 1_150;
  let aimed = 0;
  const target = new THREE.Vector3();
  const marker: Marker = {
    landed: null,
    get flying() {
      return flight !== null;
    },
    dive(time, wait = 1_150) {
      diveAt = time;
      diveWait = wait;
      body = null;
    },
    update(time, spot, mood, reduced) {
      marker.landed = null;
      if (!spot) {
        for (const object of [sprite, label, ring]) object.visible = false;
        body = null;
        flight = null;
        return;
      }
      target.set(spot.x, spot.down ? MARKER_Y - 0.75 : MARKER_Y, spot.z);
      if (body !== spot.body) {
        const first = body === null;
        body = spot.body;
        const diving = first && time - diveAt < 4_000;
        // (a body it was already in as this screen came to it: it's simply there)
        if (!reduced && (diving || !first)) flight = diving ? { from: new THREE.Vector3(spot.x * 0.35, 8.5, spot.z * 0.35 + 3), since: Math.max(time, diveAt + diveWait), lasts: DIVE_MS, big: 2.6 } : { from: at.clone(), since: time, lasts: FLY_MS, big: 0.7 };
        else {
          flight = null;
          landedAt = time;
        }
      }
      draw(mood);
      let scale = 1;
      let squash = 1;
      if (flight) {
        const t = Math.min(1, Math.max(0, (time - flight.since) / flight.lasts));
        const k = ease(t);
        const dive = flight.lasts === DIVE_MS;
        at.lerpVectors(flight.from, target, k);
        // (an arc over the crowd; big on the way, so the eye catches it)
        if (!dive) at.y += Math.sin(t * Math.PI) * 2.6;
        scale = dive ? 1 + flight.big * (1 - k) : 1 + Math.sin(t * Math.PI) * flight.big;
        material.rotation = dive ? Math.sin(time * 0.012) * 0.12 * (1 - k) : (1 - t) * Math.PI * 2 * (target.x < flight.from.x ? 1 : -1);
        if (t >= 1) {
          flight = null;
          landedAt = time;
          marker.landed = { x: spot.x, z: spot.z };
        }
      } else {
        at.copy(target);
        const since = time - landedAt;
        // (lands with a squash, then bobs; dizzy, it wobbles)
        squash = reduced || since > 420 ? 1 : 1 - Math.sin((since / 420) * Math.PI) * 0.3 * (1 - since / 420);
        if (!reduced) at.y += Math.sin(time * 0.0042) * 0.05;
        material.rotation = reduced ? 0 : spot.down ? Math.sin(time * 0.018) * 0.28 : 0;
      }
      sprite.position.copy(at);
      sprite.scale.set((SIZE * scale) / Math.sqrt(squash), SIZE * TALL * scale * squash, 1);
      sprite.visible = !options.guest || (flight !== null && time >= flight.since);
      const fresh = !options.guest && !flight && time - landedAt < LABEL_MS;
      label.visible = fresh && !spot.down;
      if (label.visible) {
        label.position.set(at.x, at.y + 0.76 + (hat ? LABEL_OVER_HAT : 0), at.z);
        label.material.opacity = Math.min(1, (LABEL_MS - (time - landedAt)) / 300);
      }
      ring.visible = !flight;
      if (ring.visible) {
        const since = time - landedAt;
        const pulse = reduced ? 1 : since < 900 ? 1 + 1.4 * (1 - since / 900) : 1 + Math.sin(time * 0.004) * 0.05;
        ring.position.set(spot.x, 0.05, spot.z);
        ring.scale.set(pulse, 1, pulse);
        (ring.material as THREE.MeshBasicMaterial).opacity = since < 900 && !reduced ? 0.35 + 0.5 * (since / 900) : 0.85;
      }
    },
    aim(time, target, reduced) {
      if (!target) {
        aimRing.visible = false;
        aimed = 0;
        return;
      }
      if (!aimRing.visible) aimed = time;
      aimRing.visible = true;
      aimRing.position.set(target.x, 0.05, target.z);
      const into = reduced ? 1 : Math.min(1, (time - aimed) / 140);
      aimRing.scale.set(1.5 - 0.5 * into, 1, 1.5 - 0.5 * into);
      (aimRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * into;
    },
    dispose() {
      for (const object of everything) scene.remove(object);
      for (const mesh of [ring, aimRing]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      material.dispose();
      label.material.dispose();
      texture.dispose();
      wordsTexture.dispose();
    }
  };
  return marker;
}

/** The end of a round: a player's name over the body they were in, beside their 团子 (the winner's crowned). */
export function paintName(context: CanvasRenderingContext2D, options: { name: string; seat: number; winner: boolean; tone: "name" | "tagger"; night: string; paper: string; danger: string; font: string; mood: DangoMood }): void {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  const paint = dangoPaint(options.seat, options.night);
  const face = 104;
  context.font = `800 62px ${options.font}`;
  const text = Math.min(width - face - 74, context.measureText(options.name).width);
  const pill = face + text + 62;
  const left = (width - pill) / 2;
  const top = height - 116;
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  };
  round(left, top + 8, pill, 100, 50);
  context.fillStyle = options.tone === "tagger" ? options.danger : options.winner ? paint.body : options.night;
  context.fill();
  if (options.tone === "name" && !options.winner) {
    context.strokeStyle = paint.body;
    context.lineWidth = 7;
    context.stroke();
  }
  context.fillStyle = options.tone === "tagger" || options.winner ? options.night : options.paper;
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(options.name, left + face + 24, top + 61, width - face - 74);
  paintDango(context, left + face / 2 + 10, top + 56, face, options.mood, paint, options.winner, hatOf(options.seat));
}
