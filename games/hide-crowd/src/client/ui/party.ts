// A round is won: the crowd gives the winner the floor. Whoever's near steps back and round into a ring,
// open towards the camera, and dances; the winner, in the middle, turns to the camera and dances too, in
// a light of their own colour. Only the pictures move: the round is over and the rules have stopped, every
// screen works the same ring out of the same last frame. With reduced motion nobody goes anywhere: the
// winner dances where they stand.
import * as THREE from "three";

/** where someone stands in the ring (scene units), and which way they face (three.js yaw: 0 is the camera's side) */
export interface PartySpot {
  x: number;
  z: number;
  facing: number;
}

/** how far out each circle of the ring is, and half the gap it leaves in front (radians), so nobody hides the winner */
const RINGS = [
  { radius: 2.15, open: 0.78 },
  { radius: 3.3, open: 0.66 },
  { radius: 4.4, open: 0.6 }
] as const;
/** shoulder to shoulder (scene units) */
const SPACING = 1.14;
/** the middle of the ring stays this far inside the floor, so the ring does too */
const MIDDLE = { x: 4.9, back: -1.1, front: 1.5 };
/** when the walk to the ring starts (ms after the round's end), how long it takes, and how long the last one waits */
export const PARTY_FROM_MS = 750;
const WALK_MS = 1_250;
const STAGGER_MS = 260;

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
/** round the middle, from the camera's side: 0 in front, positive to the right */
const angleOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/**
 * Where everyone goes: the winner to the middle, the others to the ring, the nearest to its first circle.
 * `bodies`: where they are now (null: walked off). Null for whoever isn't there.
 */
export function partySpots(bodies: readonly ({ x: number; z: number } | null)[], winner: number): (PartySpot | null)[] {
  const spots: (PartySpot | null)[] = bodies.map(() => null);
  const star = bodies[winner];
  if (!star) return spots;
  const middle = { x: clamp(star.x, -MIDDLE.x, MIDDLE.x), z: clamp(star.z, MIDDLE.back, MIDDLE.front) };
  spots[winner] = { ...middle, facing: 0 };
  const others = bodies
    .flatMap((body, index) => (body && index !== winner ? [{ index, away: Math.hypot(body.x - middle.x, body.z - middle.z), angle: angleOf(body.x - middle.x, body.z - middle.z) }] : []))
    .sort((a, b) => a.away - b.away || a.index - b.index);
  let from = 0;
  for (const [circle, { radius, open }] of RINGS.entries()) {
    const arc = Math.PI * 2 - open * 2;
    const holds = circle === RINGS.length - 1 ? Infinity : Math.floor((arc * radius) / SPACING) + 1;
    const here = others.slice(from, from + holds);
    from += here.length;
    if (!here.length) break;
    // (round from the gap's right edge to its left one, in the order they already stand: nobody crosses)
    const round = (angle: number) => (angle < 0 ? angle + Math.PI * 2 : angle);
    here.sort((a, b) => round(a.angle) - round(b.angle) || a.index - b.index);
    here.forEach((other, place) => {
      const angle = open + (here.length === 1 ? arc / 2 : (arc * place) / (here.length - 1));
      // (they face the winner, and a little towards the camera: it's a picture)
      const inX = -Math.sin(angle);
      const inZ = -Math.cos(angle) + 0.4;
      spots[other.index] = { x: middle.x + Math.sin(angle) * radius, z: middle.z + Math.cos(angle) * radius, facing: Math.atan2(inX, inZ) };
    });
  }
  return spots;
}

/** How far along its walk a body is (0 to 1), `since` ms after the round's end; `turn` (0 to 1) says how late it sets off. */
export function partyStep(since: number, turn: number): number {
  const k = clamp((since - PARTY_FROM_MS - turn * STAGGER_MS) / WALK_MS, 0, 1);
  return k * k * (3 - 2 * k);
}

/** On the way there: round the middle, not across it (`k` from partyStep). */
export function partyWay(from: { x: number; z: number }, to: PartySpot, middle: { x: number; z: number }, k: number): { x: number; z: number } {
  if (k <= 0) return { x: from.x, z: from.z };
  if (k >= 1) return { x: to.x, z: to.z };
  const start = { angle: angleOf(from.x - middle.x, from.z - middle.z), away: Math.hypot(from.x - middle.x, from.z - middle.z) };
  const end = { angle: angleOf(to.x - middle.x, to.z - middle.z), away: Math.hypot(to.x - middle.x, to.z - middle.z) };
  // (the winner, or someone already standing in the middle: straight there)
  if (end.away < 0.01 || start.away < 0.01) return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
  let turn = end.angle - start.angle;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const angle = start.angle + turn * k;
  const away = start.away + (end.away - start.away) * k;
  return { x: middle.x + Math.sin(angle) * away, z: middle.z + Math.cos(angle) * away };
}

export interface PartyLight {
  /** the winner's light: where, how bright (0 to 1; nought: hidden), and where the camera is */
  update(time: number, at: { x: number; z: number } | null, strength: number, eye: THREE.Vector3, reduced: boolean): void;
  tint(color: string): void;
  dispose(): void;
}

/** A soft shape as a texture: `alpha` of each point (0 to 1 across, 0 at the top to 1 at the bottom). */
function softTexture(width: number, height: number, alpha: (x: number, y: number) => number): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const at = (row * width + col) * 4;
      data[at] = data[at + 1] = data[at + 2] = 255;
      // (a texture's first row is its bottom one)
      data[at + 3] = Math.round(255 * clamp(alpha((col + 0.5) / width, 1 - (row + 0.5) / height), 0, 1));
    }
  const texture = new THREE.DataTexture(data, width, height);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The winner's light: a beam from above, soft at its edges, that always faces the camera, and its pool on
 * the floor. Both are only added to the picture (no real light: every shader stays as it is).
 */
export function addPartyLight(scene: THREE.Scene): PartyLight {
  const HEIGHT = 7.4;
  const WIDE = 4.2;
  const poolTexture = softTexture(64, 64, (x, y) => {
    const away = Math.hypot(x - 0.5, y - 0.5) * 2;
    return away >= 1 ? 0 : (1 - away * away) ** 1.6;
  });
  const beamTexture = softTexture(64, 64, (x, y) => {
    // (narrow at the lamp, wide at the floor; bright along the middle, nothing at the edge)
    const across = Math.abs(x - 0.5) / (0.1 + 0.36 * y);
    return across >= 1 ? 0 : (1 - across * across) ** 2 * Math.min(1, y * 3) * (1 - 0.75 * y * y);
  });
  const shared = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 } as const;
  const poolGeometry = new THREE.PlaneGeometry(4.4, 4.4);
  poolGeometry.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(poolGeometry, new THREE.MeshBasicMaterial({ ...shared, map: poolTexture }));
  pool.renderOrder = 1;
  const beamGeometry = new THREE.PlaneGeometry(WIDE, HEIGHT);
  beamGeometry.translate(0, HEIGHT / 2, 0);
  const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({ ...shared, map: beamTexture, side: THREE.DoubleSide }));
  beam.renderOrder = 16;
  for (const mesh of [pool, beam]) {
    mesh.userData.noShadow = true;
    mesh.visible = false;
    scene.add(mesh);
  }
  return {
    tint(color) {
      pool.material.color.set(color);
      // (the beam is mostly white, with a touch of their colour)
      beam.material.color.set(color).lerp(new THREE.Color(1, 1, 1), 0.55);
    },
    update(time, at, strength, eye, reduced) {
      const on = !!at && strength > 0.01;
      pool.visible = on;
      beam.visible = on;
      if (!at || !on) return;
      const breathe = reduced ? 1 : 0.92 + Math.sin(time * 0.004) * 0.08;
      pool.position.set(at.x, 0.045, at.z);
      beam.position.set(at.x, 0, at.z);
      beam.rotation.y = Math.atan2(eye.x - at.x, eye.z - at.z);
      pool.material.opacity = 0.85 * strength * breathe;
      beam.material.opacity = 0.42 * strength * breathe;
    },
    dispose() {
      for (const mesh of [pool, beam]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      poolTexture.dispose();
      beamTexture.dispose();
    }
  };
}
