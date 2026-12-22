/**
 * 国王游戏 · what everything in the court is made of: the colours, the glossy materials, the soft
 * lights they mirror, and the shapes more than one thing uses. All of it is made here, in code:
 * nothing to download but three.js itself. The look is the site's own toys (docs/ART.md): vinyl,
 * lacquer, gold, one white lamp overhead, a pink one on the left, a blue one on the right.
 */
import * as THREE from "three";

export const HUE = {
  night: 0x0e0c22,
  plum: 0x2a1650,
  dusk: 0x221f44,
  crimson: 0xc41740,
  wine: 0x7c1038,
  lacquer: 0xc9182f,
  gold: 0xffc24a,
  honey: 0xffd98a,
  pearl: 0xfff1e6,
  moon: 0xf5f4fd,
  ink: 0x17142e,
  bamboo: 0xffe9c4,
  pink: 0xff5fa2,
  cyan: 0x31b9ff,
  violet: 0xb072ff,
};

/** Fifteen people, fifteen colours nobody mixes up (the site's gels, far apart ones first). */
export const PEOPLE = ["#ff5fa2", "#31b9ff", "#4be38f", "#ffb82e", "#b072ff", "#ff6b5e", "#2ed3d9", "#f5df3b", "#8c86ff", "#b6e83a", "#ff9cc5", "#ff8c42", "#5b9bff", "#e765f0", "#22d3a6"];

export type Kit = ReturnType<typeof makeKit>;

export function makeKit(renderer: THREE.WebGLRenderer) {
  const bin: { dispose(): void }[] = [];
  const keep = <X extends { dispose(): void }>(x: X): X => {
    bin.push(x);
    return x;
  };
  const env = keep(studio(renderer));
  // gold is only as good as what it mirrors: a warm bright room of its own
  const shine = keep(studio(renderer, true)).texture;
  const std = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...o }));
  const phys = (color: number, o: THREE.MeshPhysicalMaterialParameters = {}) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12, ...o }));
  const mat = {
    gold: std(HUE.gold, { metalness: 1, roughness: 0.17, envMap: shine, envMapIntensity: 1.15 }),
    goldSoft: std(HUE.gold, { metalness: 1, roughness: 0.32, envMap: shine, envMapIntensity: 0.85 }),
    lacquer: phys(HUE.lacquer, { roughness: 0.3 }),
    dark: phys(0x32113f, { roughness: 0.34, clearcoatRoughness: 0.2 }),
    velvet: phys(0xb0103a, { roughness: 0.8, clearcoat: 0, sheen: 0.7, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xff5f92) }),
    pearl: phys(HUE.pearl, { roughness: 0.16 }),
    white: std(0xf7f5ff, { roughness: 0.42 }),
    bamboo: phys(HUE.bamboo, { roughness: 0.5, clearcoat: 0.6 }),
    ink: std(HUE.ink, { roughness: 0.2 }),
  };
  /** a soft round light: glows, shadows, pools on the floor */
  const soft = keep(blob(128, [[0, 1], [0.28, 0.62], [0.62, 0.16], [1, 0]]));
  const shade = keep(new THREE.MeshBasicMaterial({ map: soft, color: 0x05030f, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false }));
  const flat = keep(new THREE.PlaneGeometry(1, 1));
  flat.rotateX(-Math.PI / 2);
  const card = keep(new THREE.PlaneGeometry(1, 1));
  return {
    env,
    mat,
    soft,
    shade,
    flat,
    card,
    keep,
    std,
    phys,
    /** light with nothing behind it: added to whatever is there */
    glow: (color: THREE.ColorRepresentation, opacity: number, map: THREE.Texture = soft) => keep(new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
    dispose() {
      for (const x of bin) x.dispose();
      bin.length = 0;
    },
  };
}

/**
 * What the gloss mirrors: a white lamp overhead, a pink one left, a blue one right, a violet room.
 * For gold the same lamps in a room the colour of honey, with a dark floor to stand out against.
 */
function studio(renderer: THREE.WebGLRenderer, gold = false) {
  const scene = new THREE.Scene();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const room = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: gold ? 0xe6bd8c : 0x1b1240, side: THREE.BackSide }));
  room.scale.setScalar(20);
  scene.add(room);
  const lamp = (color: number, power: number, at: [number, number, number], size: [number, number, number]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...at);
    m.scale.set(...size);
    scene.add(m);
  };
  if (gold) {
    lamp(0xfffaf0, 5, [0, 9, 1], [11, 0.2, 7]);
    lamp(0xffffff, 3.4, [-4.6, 4.8, 9], [3, 5, 0.2]);
    lamp(0xfff0d8, 2.2, [5, 3.4, 9], [2.4, 5, 0.2]);
    lamp(0x4a1f2e, 1, [0, -8.8, 0], [20, 0.4, 20]);
    lamp(0x6a2f3c, 1, [0, -2.6, 9.4], [20, 1.5, 0.2]);
    lamp(0xff7ab8, 2.4, [-9.2, 1.6, -2], [0.2, 5, 6]);
    lamp(0x7ab8ff, 1.8, [9.2, 1.6, -2], [0.2, 5, 6]);
    lamp(0x5a2a5e, 1, [0, 1, -9.4], [20, 6, 0.2]);
  } else {
    lamp(0xfff6ee, 9, [0.8, 8.6, 2.6], [6.5, 0.2, 4.2]);
    lamp(0xffffff, 5, [-3.4, 5.6, 8.6], [2.6, 3.4, 0.2]);
    lamp(0xff6bb0, 6, [-9, 2.4, -1.5], [0.2, 5, 5]);
    lamp(0x4cb8ff, 6, [9, 2.6, -1.5], [0.2, 5, 5]);
    lamp(0xffc46a, 2.2, [0, -0.6, 9.4], [8, 1.2, 0.2]);
    lamp(0x7d5cff, 2.4, [0, 3.4, -9.4], [12, 3, 0.2]);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const out = pm.fromScene(scene, 0.035);
  pm.dispose();
  scene.traverse((o) => (o as THREE.Mesh).material && ((o as THREE.Mesh).material as THREE.Material).dispose());
  geo.dispose();
  return out;
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A white blob whose strength falls off as told: [how far out, how strong]. */
export function blob(size: number, stops: [number, number][]) {
  return canvasTexture(
    size,
    size,
    (g) => {
      const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      for (const [at, a] of stops) r.addColorStop(at, `rgba(255,255,255,${a})`);
      g.fillStyle = r;
      g.fillRect(0, 0, size, size);
    },
    false,
  );
}

/** Spin an outline of [radius, height] round the upright axis, its corners rounded off. */
export function lathe(outline: [number, number][], round = 0.03, steps = 72) {
  return new THREE.LatheGeometry(softCorners(outline, round), steps);
}

function softCorners(pts: [number, number][], r: number, n = 5) {
  const out: THREE.Vector2[] = [new THREE.Vector2(...pts[0])];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = new THREE.Vector2(...pts[i]);
    const a = new THREE.Vector2(...pts[i - 1]).sub(p);
    const b = new THREE.Vector2(...pts[i + 1]).sub(p);
    const k = Math.min(r, a.length() * 0.49, b.length() * 0.49);
    const from = p.clone().addScaledVector(a.normalize(), k);
    const to = p.clone().addScaledVector(b.normalize(), k);
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      out.push(from.clone().lerp(p, t).lerp(p.clone().lerp(to, t), t));
    }
  }
  out.push(new THREE.Vector2(...pts[pts.length - 1]));
  return out;
}

/** A flat outline given thickness, its edges rounded, standing up in x and y, centred on z. */
export function slab(shape: THREE.Shape, depth: number, bevel: number, curve = 18, soft = 4) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: soft, curveSegments: curve });
  g.translate(0, 0, -Math.max(0.001, depth - bevel * 2) / 2);
  return g;
}

export function rounded(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** The fonts the page itself uses, for words painted on things. */
export const FACE = "'Unbounded Variable', Unbounded, 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif";
/** Unbounded has to be there before anything is painted with it (a second at most). */
export async function fontsReady() {
  const wait = new Promise((r) => setTimeout(r, 1000));
  try {
    await Promise.race([document.fonts.load("800 64px 'Unbounded Variable'", "0123456789"), wait]);
  } catch {
    // painted in the phone's own face
  }
}
