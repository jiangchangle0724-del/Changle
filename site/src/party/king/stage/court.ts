/**
 * 国王游戏 · the night court itself: a moon gate with a neon crown over the throne, the steps up to
 * it, the red carpet, pillars and lanterns going off into violet dark. It opens out on a wide screen
 * (`spread`) and draws in on a phone, so there's always something at the edges.
 */
import * as THREE from "three";
import { blob, canvasTexture, HUE, lathe, rounded, slab, type Kit } from "./kit";
import { CROWN_LINE, lanternShapes } from "./props";
import { clamp, hash, mix, Spring } from "./spring";

const TAU = Math.PI * 2;

/** The top of the steps, where the throne stands. */
export const DAIS = { y: 0.6, z: -5.5 };
const MOON = { y: 3.75, z: -9.2, r: 3.35 };
const SIGN = { y: 5.62, z: -8.6, s: 0.92 };

export type Court = ReturnType<typeof makeCourt>;

export function makeCourt(kit: Kit) {
  const { keep, mat } = kit;
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number] = [0, 0, 0], to: THREE.Object3D = g) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...at);
    to.add(o);
    return o;
  };

  /* the floor: dark lacquer, lit from the middle, dissolving into the dark */
  const floorMap = keep(
    canvasTexture(1024, 1024, (c) => {
      const r = c.createRadialGradient(512, 512, 0, 512, 512, 512);
      r.addColorStop(0, "#4a2a86");
      r.addColorStop(0.34, "#33206a");
      r.addColorStop(0.7, "#1a1440");
      r.addColorStop(1, "#0e0c22");
      c.fillStyle = r;
      c.fillRect(0, 0, 1024, 1024);
      // rings and spokes of inlay, faint
      c.translate(512, 512);
      for (let i = 1; i <= 7; i++) {
        c.strokeStyle = `rgba(255, 194, 74, ${i === 4 ? 0.34 : 0.1})`;
        c.lineWidth = i === 4 ? 3 : 1.6;
        c.beginPath();
        c.arc(0, 0, i * 62, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU;
        c.strokeStyle = "rgba(255, 220, 255, 0.055)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(Math.cos(a) * 124, Math.sin(a) * 124);
        c.lineTo(Math.cos(a) * 480, Math.sin(a) * 480);
        c.stroke();
      }
    }),
  );
  const floorMat = keep(new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.32, metalness: 0.25, envMapIntensity: 0.55 }));
  const floor = add(keep(new THREE.CircleGeometry(15, 72).rotateX(-Math.PI / 2)), floorMat, [0, 0, -1]);
  floor.renderOrder = -2;

  /* the carpet, up the middle and over the steps */
  const W = 1.86;
  const steps = 3;
  const rise = DAIS.y / steps;
  const front = [-2.6, -3.15, -3.7];
  const way: [number, number][] = [[11, 0.012]];
  for (let i = 0; i < steps; i++) {
    // (out over the gold lip, then flat again)
    way.push([front[i] + 0.066, i * rise + 0.014], [front[i] + 0.066, (i + 1) * rise + 0.016]);
  }
  way.push([-6.4, DAIS.y + 0.016]);
  const rug = canvasTexture(256, 256, (c) => {
    c.fillStyle = "#a80f38";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "rgba(74, 4, 34, 0.55)";
    // a quiet pattern of coins down the middle
    for (const [x, y] of [[128, 64], [128, 192], [84, 128], [172, 128], [84, 0], [172, 0], [84, 256], [172, 256]]) {
      c.beginPath();
      c.arc(x, y, 21, 0, TAU);
      c.arc(x, y, 14, 0, TAU, true);
      c.fill();
      c.fillRect(x - 5, y - 5, 10, 10);
    }
    for (const [x, w, col] of [[0, 13, "#e0982a"], [19, 4, "#e8b04a"], [233, 4, "#e8b04a"], [243, 13, "#e0982a"]] as const) {
      c.fillStyle = col;
      c.fillRect(x, 0, w, 256);
    }
  });
  rug.wrapT = THREE.RepeatWrapping;
  keep(rug);
  const carpet = add(keep(ribbon(way, W)), keep(new THREE.MeshStandardMaterial({ map: rug, roughness: 0.86, envMapIntensity: 0.35 })));
  carpet.renderOrder = -1;

  /* the steps, each with a gold lip */
  const stepGeo: THREE.Mesh[] = [];
  const back = -8.4;
  for (let i = 0; i < steps; i++) {
    const wide = 6.4 - i * 0.8;
    const deep = front[i] - back;
    const top = slab(rounded(wide, deep, 0.7), rise, 0.012, 14, 2).rotateX(-Math.PI / 2);
    stepGeo.push(add(keep(top), mat.dark, [0, i * rise + rise / 2, (front[i] + back) / 2]));
    const lip = slab(rounded(wide + 0.075, deep + 0.075, 0.735), 0.052, 0.024, 14, 4).rotateX(-Math.PI / 2);
    stepGeo.push(add(keep(lip), mat.goldSoft, [0, (i + 1) * rise - 0.036, (front[i] + back) / 2]));
  }

  /* the gate, and through it the last of the evening: bright low down behind the throne, night at the
     top, so the sign has something dark to glow against */
  const face = keep(
    canvasTexture(512, 512, (c) => {
      const sky = c.createLinearGradient(0, 0, 0, 512);
      sky.addColorStop(0, "#1d0f4d");
      sky.addColorStop(0.34, "#43208f");
      sky.addColorStop(0.62, "#8f3bc0");
      sky.addColorStop(0.86, "#e0529f");
      sky.addColorStop(1, "#ff7f9c");
      c.fillStyle = sky;
      c.fillRect(0, 0, 512, 512);
      const low = c.createRadialGradient(256, 356, 8, 256, 356, 268);
      low.addColorStop(0, "rgba(255, 238, 206, 1)");
      low.addColorStop(0.2, "rgba(255, 196, 168, 0.92)");
      low.addColorStop(0.5, "rgba(255, 112, 168, 0.55)");
      low.addColorStop(1, "rgba(160, 70, 220, 0)");
      c.fillStyle = low;
      c.fillRect(0, 0, 512, 512);
      // a few stars up where it's dark
      for (let i = 0; i < 34; i++) {
        const x = 40 + hash(i * 3.3) * 432;
        const y = 26 + hash(i * 8.1) * 170;
        c.fillStyle = `rgba(255, 240, 255, ${0.25 + hash(i * 5.9) * 0.6})`;
        c.beginPath();
        c.arc(x, y, 0.7 + hash(i * 2.2) * 1.3, 0, TAU);
        c.fill();
      }
      // bands of thin cloud across the glow
      c.filter = "blur(7px)";
      for (const [x, y, w, h, a] of [[150, 300, 130, 9, 0.3], [372, 262, 120, 8, 0.26], [330, 344, 150, 10, 0.24], [120, 372, 120, 9, 0.22]]) {
        c.fillStyle = `rgba(255, 214, 236, ${a})`;
        c.beginPath();
        c.ellipse(x, y, w, h, 0, 0, TAU);
        c.fill();
      }
      c.filter = "none";
    }),
  );
  const moonMat = keep(new THREE.MeshBasicMaterial({ map: face, fog: false, toneMapped: false }));
  add(keep(new THREE.CircleGeometry(MOON.r, 80)), moonMat, [0, MOON.y, MOON.z]).renderOrder = -4;
  const haloMat = kit.glow(0x9a4bff, 0.5);
  haloMat.fog = false;
  const halo = add(kit.card, haloMat, [0, MOON.y, MOON.z - 0.3]);
  halo.scale.setScalar(MOON.r * 3.9);
  halo.renderOrder = -5;
  const gate = add(keep(new THREE.TorusGeometry(MOON.r + 0.1, 0.13, 10, 90)), mat.goldSoft, [0, MOON.y, MOON.z + 0.05]);
  gate.renderOrder = -3;
  // a line of neon inside the gate
  const lineMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }));
  add(keep(new THREE.TorusGeometry(MOON.r - 0.14, 0.035, 6, 90)), lineMat, [0, MOON.y, MOON.z + 0.14]);
  const lineGlow = kit.glow(0xff5fa2, 0.5, keep(ringGlow()));
  lineGlow.fog = false;
  const lg = add(kit.card, lineGlow, [0, MOON.y, MOON.z + 0.16]);
  lg.scale.setScalar((MOON.r - 0.14) * 2.5);

  /* the sign over the throne: a crown bent out of neon */
  const sign = new THREE.Group();
  sign.position.set(0, SIGN.y, SIGN.z);
  g.add(sign);
  const tubeMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }));
  add(keep(neonCrown(SIGN.s)), tubeMat, [0, 0, 0], sign);
  const signGlow = kit.glow(0xffb82e, 1, keep(crownGlow()));
  signGlow.fog = false;
  const sg = add(kit.card, signGlow, [0, 0, 0.02], sign);
  sg.scale.setScalar(SIGN.s * 4);
  const wash = kit.glow(0xffa733, 0.5);
  wash.fog = false;
  const washAt = add(kit.card, wash, [0, 0, -0.2], sign);
  washAt.scale.setScalar(SIGN.s * 6.4);

  /* pillars and lanterns: where they stand depends on how wide the picture is */
  const column = lathe([[0, 0], [0.42, 0], [0.42, 0.22], [0.31, 0.32], [0.29, 0.5], [0.29, 9], [0, 9]], 0.05, 28);
  const cuffs = [0.36, 0.62, 3.4, 3.62].map((y) => new THREE.TorusGeometry(y > 1 ? 0.3 : 0.32, 0.035, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0));
  keep(column);
  cuffs.forEach(keep);
  const PILLARS = 6;
  const pillars = new THREE.InstancedMesh(column, mat.lacquer, PILLARS);
  const cuffSets = cuffs.map((c) => new THREE.InstancedMesh(c, mat.gold, PILLARS));
  for (const m of [pillars, ...cuffSets]) {
    m.frustumCulled = false;
    keep(m);
    g.add(m);
  }

  const { paper, trim } = lanternShapes();
  keep(paper);
  keep(trim);
  const paperMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const LANTERNS = 10;
  const lamps = new THREE.InstancedMesh(paper, paperMat, LANTERNS);
  const caps = new THREE.InstancedMesh(trim, mat.goldSoft, LANTERNS);
  const lampGlow = kit.glow(0xff4a34, 0.42);
  const glows = new THREE.InstancedMesh(kit.card, lampGlow, LANTERNS);
  const pools = new THREE.InstancedMesh(kit.flat, kit.glow(0xff5a4a, 0.2), LANTERNS);
  for (const m of [lamps, caps, glows, pools]) {
    m.frustumCulled = false;
    keep(m);
    g.add(m);
  }
  glows.renderOrder = 3;
  pools.renderOrder = 0;

  /* clouds: gold-edged, either side of the steps */
  const cloudShape = (() => {
    const s = new THREE.Shape();
    s.moveTo(-1.5, 0);
    s.bezierCurveTo(-2, 0, -2, 0.62, -1.42, 0.62);
    s.bezierCurveTo(-1.4, 1.12, -0.7, 1.24, -0.52, 0.86);
    s.bezierCurveTo(-0.3, 1.62, 0.74, 1.5, 0.74, 0.84);
    s.bezierCurveTo(1.02, 1.1, 1.5, 0.92, 1.42, 0.56);
    s.bezierCurveTo(1.98, 0.56, 1.98, 0, 1.5, 0);
    s.closePath();
    return s;
  })();
  const cloudGeo = keep(slab(cloudShape, 0.3, 0.1, 18, 5));
  const cloudMats = [0x6b3bd6, 0xd1478f, 0x4a2aa0].map((c) => kit.phys(c, { roughness: 0.4, emissive: c, emissiveIntensity: 0.18 }));
  const clouds = Array.from({ length: 6 }, (_, i) => add(cloudGeo, cloudMats[i % 3]));

  /* light on the floor from all of it, long and soft as on wet lacquer */
  const smear = keep(blob(128, [[0, 0.9], [0.4, 0.4], [1, 0]]));
  const moonOnFloor = kit.glow(0xff7ac0, 0.34, smear);
  const mf = add(kit.flat, moonOnFloor, [0, 0.016, -0.4]);
  mf.scale.set(6.5, 1, 9);
  mf.renderOrder = 0;

  /* specks of light drifting about */
  const SPECKS = 46;
  const speck = new Float32Array(SPECKS * 3);
  const home = Array.from({ length: SPECKS }, (_, i) => [mix(-4.6, 4.6, hash(i * 1.7)), mix(0.4, 6.6, hash(i * 2.9)), mix(-7, 4.5, hash(i * 4.3)), hash(i * 5.7)] as const);
  const speckGeo = keep(new THREE.BufferGeometry());
  speckGeo.setAttribute("position", new THREE.BufferAttribute(speck, 3));
  const speckMat = keep(new THREE.PointsMaterial({ map: kit.soft, color: 0xffd9a0, size: 0.1, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const specks = new THREE.Points(speckGeo, speckMat);
  specks.frustumCulled = false;
  g.add(specks);

  /* how lit everything is */
  const moonAt = new Spring(0.42, 0.42, 1.1, 1);
  const signAt = new Spring(0.1, 0.1, 6, 1);
  let flicker = -1;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let spots: [number, number, number, number][] = [];

  return {
    group: g,
    carpet: W,
    /** 0 a phone held upright … 1 a television */
    spread(k: number) {
      const px = mix(2.75, 4.9, k);
      for (let i = 0; i < PILLARS; i++) {
        const s = i % 2 ? 1 : -1;
        const row = Math.floor(i / 2);
        m4.makeTranslation(s * (px + row * mix(0.5, 0.95, k)), 0, [-0.8, -4.2, -7.8][row]);
        pillars.setMatrixAt(i, m4);
        cuffSets.forEach((x) => x.setMatrixAt(i, m4));
      }
      pillars.instanceMatrix.needsUpdate = true;
      cuffSets.forEach((x) => (x.instanceMatrix.needsUpdate = true));
      // [x, y, z, size]
      spots = [
        [-1.62, 4.35, -1.2, 0.95],
        [1.7, 4.75, -2.2, 1],
        [-2.3, 5.3, -4.4, 1.1],
        [2.45, 5.05, -5.0, 1.05],
        [-1.28, 3.7, 1.6, 0.8],
        [1.36, 3.95, 1.0, 0.82],
        [-3.4, 4.1, -6.4, 1.2],
        [3.5, 4.3, -6.8, 1.2],
        [-4.2, 4.9, -2.6, 1.25],
        [4.3, 4.6, -2.0, 1.25],
      ].map(([x, y, z, s]) => [x * mix(1, 1.62, k), y + k * 0.35, z, s] as [number, number, number, number]);
      const cx = mix(2.75, 4.1, k);
      clouds.forEach((o, i) => {
        const s = i % 2 ? 1 : -1;
        const row = Math.floor(i / 2);
        o.position.set(s * (cx + [0, 0.75, 0.25][row]), [0.12, 0.62, 0.02][row], [-5.6, -7.6, -3.4][row]);
        o.scale.set(s * [0.82, 1.15, 0.6][row], [0.82, 1.15, 0.6][row], 0.9);
      });
    },
    /** The night's light: how bright the moon, whether the sign is on. */
    light(moon: number, on: boolean, now = false) {
      moonAt.to = moon;
      if (now) moonAt.set(moon);
      const to = on ? 1 : 0.1;
      if (signAt.to !== to) {
        signAt.to = to;
        flicker = on && !now ? 0 : -1;
      }
      if (now) signAt.set(to);
    },
    step(dt: number, t: number, calm: boolean) {
      const lit = moonAt.step(dt);
      let sig = signAt.step(dt);
      if (flicker >= 0) {
        // old neon catching: on, off, on, off, on
        flicker += dt;
        const f = flicker;
        sig = f < 0.07 ? 0.9 : f < 0.16 ? 0.15 : f < 0.24 ? 1.1 : f < 0.4 ? 0.2 : f < 0.46 ? 0.8 : f < 0.52 ? 0.4 : 1.25 - 0.25 * clamp((f - 0.52) / 0.6);
        if (calm || f > 1.2) flicker = -1;
      }
      // low, it's a violet lamp; up, it's the moon
      moonMat.color.setRGB(mix(0.3, 0.96, lit), mix(0.16, 0.93, lit ** 1.4), mix(0.5, 0.95, lit));
      haloMat.opacity = 0.1 + lit * 0.42;
      moonOnFloor.opacity = 0.08 + lit * 0.3;
      const hum = calm ? 1 : 1 + 0.03 * Math.sin(t * 13) + 0.02 * Math.sin(t * 31);
      // off, it's a dark glass pipe
      tubeMat.color.setRGB(mix(0.2, 1, sig), mix(0.09, 0.86, sig), mix(0.3, 0.52, sig)).multiplyScalar(mix(1, 1.15 * hum, clamp(sig)));
      signGlow.opacity = clamp((sig - 0.1) * 1.1) * hum;
      wash.opacity = 0.4 * clamp((sig - 0.1) * 1.1) * hum;
      lineMat.color.setRGB(1, 0.62, 0.82).multiplyScalar(0.3 + lit * 0.85);
      lineGlow.opacity = 0.06 + lit * 0.42;
      if (!spots.length) return;
      for (let i = 0; i < LANTERNS; i++) {
        const [x, y, z, s] = spots[i];
        const sw = calm ? 0 : Math.sin(t * 0.8 + i * 1.9) * 0.045;
        e.set(0, i * 0.7, sw);
        q.setFromEuler(e);
        v.set(x + sw * 3, y, z);
        one.setScalar(s);
        m4.compose(v, q, one);
        lamps.setMatrixAt(i, m4);
        caps.setMatrixAt(i, m4);
        q.identity();
        one.setScalar(s * 2.9);
        v.z += 0.1;
        m4.compose(v, q, one);
        glows.setMatrixAt(i, m4);
        one.set(s * 3, 1, s * 3.6);
        v.set(x, 0.015, z);
        m4.compose(v, q, one);
        pools.setMatrixAt(i, m4);
      }
      for (const m of [lamps, caps, glows, pools]) m.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < SPECKS; i++) {
        const [x, y, z, s] = home[i];
        speck[i * 3] = x + Math.sin(t * 0.23 + s * 20) * 0.5;
        speck[i * 3 + 1] = y + Math.sin(t * 0.31 + s * 40) * 0.4;
        speck[i * 3 + 2] = z + Math.cos(t * 0.19 + s * 30) * 0.4;
      }
      speckGeo.attributes.position.needsUpdate = true;
      speckMat.opacity = 0.5 + 0.3 * Math.sin(t * 0.7);
    },
  };
}

/** A strip of cloth laid over [z, y] points. */
function ribbon(way: [number, number][], w: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  for (let i = 0; i < way.length - 1; i++) {
    const [z0, y0] = way[i];
    const [z1, y1] = way[i + 1];
    const l = Math.hypot(z1 - z0, y1 - y0);
    const k = pos.length / 3;
    pos.push(-w / 2, y0, z0, w / 2, y0, z0, -w / 2, y1, z1, w / 2, y1, z1);
    uv.push(0, len / w, 1, len / w, 0, (len + l) / w, 1, (len + l) / w);
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    len += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function crownCurve(s: number) {
  const pts = CROWN_LINE.map(([x, y]) => new THREE.Vector3(x * s, y * s, 0));
  const path = new THREE.CurvePath<THREE.Vector3>();
  const n = pts.length;
  const k = 0.16;
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n];
    const p = pts[i];
    const b = pts[(i + 1) % n];
    const from = p.clone().lerp(a, k);
    const to = p.clone().lerp(b, k);
    path.add(new THREE.QuadraticBezierCurve3(from, p, to));
    path.add(new THREE.LineCurve3(to, b.clone().lerp(p, k)));
  }
  return path;
}

function neonCrown(s: number) {
  const g = new THREE.TubeGeometry(crownCurve(s), 160, 0.046, 8, true);
  return g;
}

const strokes = (size: number, color: string, passes: [number, number][], draw: (c: CanvasRenderingContext2D) => void) =>
  canvasTexture(size, size, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = "lighter";
    c.lineJoin = "round";
    for (const [blur, a] of passes) {
      c.filter = `blur(${blur}px)`;
      c.strokeStyle = color;
      c.globalAlpha = a;
      c.lineWidth = 10 + blur * 0.6;
      draw(c);
    }
    c.filter = "none";
  });

/** The light a neon crown throws round itself (a square, the crown a quarter as big again as half). */
function crownGlow() {
  return strokes(512, "#ffb23c", [[34, 0.9], [15, 0.8], [6, 0.5]], (c) => {
    const s = 512 / 4;
    c.beginPath();
    CROWN_LINE.forEach(([x, y], i) => (i ? c.lineTo(256 + x * s, 256 - y * s) : c.moveTo(256 + x * s, 256 - y * s)));
    c.closePath();
    c.stroke();
  });
}

function ringGlow() {
  return strokes(512, "#ff7ab8", [[14, 0.7], [6, 0.6]], (c) => {
    c.beginPath();
    c.arc(256, 256, 512 / 2.5, 0, TAU);
    c.stroke();
  });
}

/* ———————————————————————————— light and paper ———————————————————————————— */

/** A shaft of light from up there to down here, always turned to face the camera, with its pool. */
export function makeBeam(kit: Kit, color: THREE.ColorRepresentation) {
  const ROWS = 14;
  const pos = new Float32Array((ROWS + 1) * 6);
  const geo = kit.keep(new THREE.BufferGeometry());
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= ROWS; i++) {
    uv.push(0, i / ROWS, 1, i / ROWS);
    if (i < ROWS) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const map = kit.keep(
    canvasTexture(
      128,
      128,
      (c) => {
        const img = c.createImageData(128, 128);
        for (let y = 0; y < 128; y++)
          for (let x = 0; x < 128; x++) {
            const u = (x / 127) * 2 - 1;
            // (the canvas's top is the foot of the beam)
            const v = 1 - y / 127;
            const side = Math.exp(-u * u * 4.2) * (1 - Math.abs(u) ** 6);
            const a = side * (0.16 + 0.84 * (1 - v) ** 1.3) * clamp((1 - v) / 0.02) * clamp(v / 0.1);
            const k = (y * 128 + x) * 4;
            img.data[k] = img.data[k + 1] = img.data[k + 2] = 255 * a;
            img.data[k + 3] = 255;
          }
        c.putImageData(img, 0, 0);
      },
      false,
    ),
  );
  map.flipY = true;
  const mat = kit.glow(color, 0, map);
  mat.side = THREE.DoubleSide;
  mat.fog = false;
  const shaft = new THREE.Mesh(geo, mat);
  shaft.frustumCulled = false;
  shaft.renderOrder = 5;
  const poolMat = kit.glow(color, 0);
  const pool = new THREE.Mesh(kit.flat, poolMat);
  pool.renderOrder = 1;
  const group = new THREE.Group();
  group.add(shaft, pool);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const side = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const cam = new THREE.Vector3();
  const p = new THREE.Vector3();
  return {
    group,
    /**
     * Strength 0…1, from a lamp to a place, this wide at the foot. `back`: the same shaft in the
     * picture, but so much further off, so whoever it's on, and the slip over their head, stand in
     * front of it whole (it's flat, and cut them slantwise).
     */
    set(k: number, a: THREE.Vector3, b: THREE.Vector3, wide: number, camera: THREE.Camera, back = 0) {
      group.visible = k > 0.004;
      if (!group.visible) return;
      from.copy(a);
      to.copy(b);
      axis.subVectors(to, from);
      cam.setFromMatrixPosition(camera.matrixWorld);
      side.crossVectors(axis, eye.subVectors(cam, from)).normalize();
      const s = 1 + back / Math.max(1, cam.distanceTo(to));
      for (let i = 0; i <= ROWS; i++) {
        const f = i / ROWS;
        const w = mix(0.07, wide * 0.62, f);
        for (const [j, u] of [[0, -w], [3, w]]) {
          p.lerpVectors(from, to, f).addScaledVector(side, u).sub(cam).multiplyScalar(s).add(cam);
          p.toArray(pos, i * 6 + j);
        }
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.74 * k;
      pool.position.set(b.x, b.y + 0.02, b.z);
      pool.scale.set(wide * 1.7, 1, wide * 1.35);
      poolMat.opacity = 0.95 * k;
    },
    tint(c: THREE.ColorRepresentation) {
      mat.color.set(c);
      poolMat.color.set(c);
    },
  };
}

/** Paper and gold thrown in the air: it's one draw however much there is. */
export function makeConfetti(kit: Kit, count = 150) {
  const { keep } = kit;
  const geo = keep(new THREE.PlaneGeometry(0.1, 0.15));
  const mat = keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }));
  const bits = new THREE.InstancedMesh(geo, mat, count);
  keep(bits);
  bits.frustumCulled = false;
  bits.count = 0;
  const p = new Float32Array(count * 3);
  const v = new Float32Array(count * 3);
  const spin = new Float32Array(count * 3);
  const born = new Float32Array(count).fill(-1);
  const size = new Float32Array(count);
  const own = new Uint8Array(count);
  const shine = new THREE.Color();
  const colors = [HUE.gold, HUE.pink, HUE.cyan, HUE.violet, 0x4be38f, HUE.honey, 0xffffff].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const at = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let next = 0;
  let live = 0;
  return {
    mesh: bits,
    /** a burst from here, upward and out */
    burst(from: THREE.Vector3, n: number, power = 1, wide = 1) {
      for (let k = 0; k < n; k++) {
        const i = next;
        next = (next + 1) % count;
        const a = Math.random() * TAU;
        const out = Math.random() ** 0.6 * 2.3 * wide * power;
        p.set([from.x, from.y, from.z], i * 3);
        v.set([Math.cos(a) * out, (3.4 + Math.random() * 3.6) * power, Math.sin(a) * out * 0.7 + 0.5], i * 3);
        spin.set([Math.random() * 6, Math.random() * 6, 3 + Math.random() * 9], i * 3);
        born[i] = 0;
        size[i] = 0.7 + Math.random() * 0.9;
        own[i] = Math.floor(Math.random() * colors.length);
        bits.setColorAt(i, colors[own[i]]);
      }
      bits.count = count;
      live = 1;
    },
    clear() {
      born.fill(-1);
      bits.count = 0;
      live = 0;
    },
    step(dt: number) {
      if (!live) return;
      let any = 0;
      for (let i = 0; i < count; i++) {
        if (born[i] < 0) {
          sc.setScalar(0);
          m4.compose(at, q, sc);
          bits.setMatrixAt(i, m4);
          continue;
        }
        any = 1;
        born[i] += dt;
        const j = i * 3;
        // paper: thrown hard, then it flutters
        v[j + 1] -= 6.4 * dt;
        const drag = Math.exp(-1.5 * dt);
        v[j] *= drag;
        v[j + 2] *= drag;
        if (v[j + 1] < -1.15) v[j + 1] = -1.15;
        const f = born[i] * spin[j + 2];
        p[j] += (v[j] + Math.sin(f * 0.7 + i) * 0.45) * dt;
        p[j + 1] += v[j + 1] * dt;
        p[j + 2] += v[j + 2] * dt;
        if (p[j + 1] < 0.03) p[j + 1] = 0.03;
        const down = p[j + 1] <= 0.031;
        e.set(down ? -Math.PI / 2 : f * 0.8 + spin[j], f * 0.5 + spin[j + 1], down ? spin[j] : f);
        q.setFromEuler(e);
        at.set(p[j], p[j + 1], p[j + 2]);
        const fade = 1 - clamp((born[i] - 4.4) / 0.8);
        sc.setScalar(size[i] * fade);
        const lit = Math.abs(Math.cos(e.x) * Math.cos(e.y));
        bits.setColorAt(i, shine.copy(colors[own[i]]).multiplyScalar(0.62 + 0.75 * lit ** 3));
        if (born[i] > 5.2) born[i] = -1;
        m4.compose(at, q, sc);
        bits.setMatrixAt(i, m4);
      }
      bits.instanceMatrix.needsUpdate = true;
      if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
      live = any;
      if (!any) bits.count = 0;
    },
  };
}

/** Rings that run out over the floor when something lands. */
export function makeShocks(kit: Kit, n = 5) {
  const map = kit.keep(blob(128, [[0, 0], [0.62, 0], [0.8, 0.9], [0.9, 0.35], [1, 0]]));
  const rings = Array.from({ length: n }, () => {
    const m = kit.glow(0xffd98a, 0, map);
    const o = new THREE.Mesh(kit.flat, m);
    o.renderOrder = 1;
    o.visible = false;
    return { o, m, at: -1, big: 1, k: 1 };
  });
  const group = new THREE.Group();
  rings.forEach((r) => group.add(r.o));
  let next = 0;
  return {
    group,
    hit(x: number, y: number, z: number, color: THREE.ColorRepresentation, big = 1, k = 1) {
      const r = rings[next];
      next = (next + 1) % n;
      r.o.position.set(x, y + 0.03, z);
      r.m.color.set(color);
      r.at = 0;
      r.big = big;
      r.k = k;
      r.o.visible = true;
    },
    step(dt: number) {
      for (const r of rings) {
        if (r.at < 0) continue;
        r.at += dt;
        const u = r.at / 0.62;
        if (u >= 1) {
          r.at = -1;
          r.o.visible = false;
          continue;
        }
        r.o.scale.setScalar(0.4 + (1 - (1 - u) ** 2.6) * 3.4 * r.big);
        r.m.opacity = (1 - u) ** 1.5 * 0.85 * r.k;
      }
    },
  };
}
