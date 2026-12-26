import * as THREE from "three";
import { BULBS, NEAR_R, OUTER, smearOf, type Extra, type Painter, type Show } from "./engine";
import { ENAMEL, NIGHT, NO_SPOT, towardWords, wordsAt, type Spot } from "./face";
import type { Ring } from "../../shared/wheelSpin";

/**
 * 命运转盘 in 3D: an enamel disc with a gold peg between every two slices, turning in a lacquer
 * frame ringed with bulbs, and a springy flapper hanging from its top that every peg has to push
 * past. Everything is made here from geometry; only the toys on the slices and 骰子团子 on the hub
 * are pictures. The React side (Stage.tsx) owns the canvas and the clock and says each frame how far
 * the disc has turned, how far the flapper is bent, where the eye is and what the bulbs do.
 *
 * The disc's radius is 1, the middle of the wheel is the origin, and it faces +z.
 */

const PEG_R = 1.0;
const BULB_R = 1.092;
const PIVOT = 1.135;
/** from the flapper's pin down to where a peg meets it */
const ARM = PIVOT - PEG_R;
/** how far the disc's middle stands out: a shallow dome, so the light slides over it as the eye moves */
const DOME = 0.05;
const DEG = Math.PI / 180;
export const FOV = 34;

/** A colour as the page writes it, 0 to 1 each. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** face.ts's enamel in the shader's own words: toward the night or toward white, at the radius `at`. */
const enamelAt = (at: string) =>
  ENAMEL.slice(1).reduceRight((rest, [r, k], i) => `(${at} < ${r.toFixed(3)} ? mix(${ENAMEL[i][1].toFixed(3)}, ${k.toFixed(3)}, clamp((${at} - ${ENAMEL[i][0].toFixed(3)}) / ${(r - ENAMEL[i][0]).toFixed(3)}, 0.0, 1.0)) : ${rest})`, ENAMEL[ENAMEL.length - 1][1].toFixed(3));

/** (the checks also ask what a frame costs) */
export type World = Painter & {
  /** get everything onto the graphics chip before the first frame, without holding the page up */
  warm(): Promise<unknown>;
  info(): { calls: number; tris: number };
};

/** A soft round spot: the bulbs' halos, the glow, the shadows. */
export function spot(stops: [number, string][], size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) r.addColorStop(at, color);
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The room the gold and the enamel reflect: a violet dusk, a long warm lamp above, the site's pink and cyan at the sides. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const sky = new THREE.SphereGeometry(20, 32, 20);
  const n = sky.attributes.position.count;
  const col = new Float32Array(n * 3);
  const low = new THREE.Color("#3a2470");
  const high = new THREE.Color("#7a5fc0");
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = sky.attributes.position.getY(i) / 20;
    c.lerpColors(low, high, Math.max(0, y * 0.5 + 0.5)).multiplyScalar(0.95);
    c.toArray(col, i * 3);
  }
  sky.setAttribute("color", new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = (color: string, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp("#fff1dc", 10, 6, 1.8, [-2.4, 4.6, 3.6]);
  lamp("#ffb3d2", 5, 1.6, 5, [-5.2, 0.6, 1.6]);
  lamp("#8fd4ff", 5, 1.6, 5, [5.2, 0.4, 1.8]);
  lamp("#ffd9a0", 3.5, 7, 1.4, [0, -4.8, 2.6]);
  lamp("#ffffff", 3, 2, 2, [2.8, 2.6, 5]);
  lamp("#fff4e6", 0.7, 4, 2.4, [0, 3.2, 8]);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.02);
  p.dispose();
  s.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return t;
}

/** An outline of (radius, height), from the middle outwards, spun round the wheel's axis; its top faces +z. */
export function spun(points: [number, number][], steps = 160) {
  const g = new THREE.LatheGeometry(
    [...points].reverse().map(([r, z]) => new THREE.Vector2(r, z)),
    steps,
  );
  g.rotateX(Math.PI / 2);
  return g;
}

/** Round off an outline's corners. */
export function soft(points: [number, number][], r: number, n = 5): [number, number][] {
  const out: [number, number][] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]].map(([x, y]) => new THREE.Vector2(x, y));
    const u = a.clone().sub(b);
    const v = c.clone().sub(b);
    const k = Math.min(r, u.length() * 0.49, v.length() * 0.49);
    const p = b.clone().add(u.normalize().multiplyScalar(k));
    const q = b.clone().add(v.normalize().multiplyScalar(k));
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      out.push([(1 - t) * (1 - t) * p.x + 2 * t * (1 - t) * b.x + t * t * q.x, (1 - t) * (1 - t) * p.y + 2 * t * (1 - t) * b.y + t * t * q.y]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** The disc's face: rings of points on a shallow dome, the picture laid flat over it. */
function domeGeometry() {
  const rings = 12;
  const around = 144;
  const pos: number[] = [0, 0, DOME];
  const uv: number[] = [0.5, 0.5];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++)
    for (let a = 0; a < around; a++) {
      const q = r / rings;
      const x = q * Math.cos((a / around) * 2 * Math.PI);
      const y = q * Math.sin((a / around) * 2 * Math.PI);
      pos.push(x, y, DOME * (1 - q * q));
      uv.push(0.5 + x / 2, 0.5 + y / 2);
    }
  for (let a = 0; a < around; a++) idx.push(0, 1 + a, 1 + ((a + 1) % around));
  for (let r = 1; r < rings; r++)
    for (let a = 0; a < around; a++) {
      const p = 1 + (r - 1) * around + a;
      const q = 1 + (r - 1) * around + ((a + 1) % around);
      idx.push(p, p + around, q, q, p + around, q + around);
    }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** The gold wall between two slices: a low ridge from the hub to its peg, following the dome. */
function wallGeometry() {
  const steps = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  const w = 0.0075;
  for (let i = 0; i <= steps; i++) {
    const q = 0.17 + (0.985 - 0.17) * (i / steps);
    const z = DOME * (1 - q * q);
    pos.push(-w, q, z - 0.004, -w * 0.45, q, z + 0.011, w * 0.45, q, z + 0.011, w, q, z - 0.004);
  }
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < 3; k++) {
      const p = i * 4 + k;
      idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A drop hanging from its pin: round at the top, a soft point at the foot. */
function drop(w: number, up: number, down: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -down);
  s.bezierCurveTo(w * 0.3, -down * 0.97, w * 0.99, -down * 0.2, w, up * 0.1);
  s.bezierCurveTo(w, up * 0.72, w * 0.56, up, 0, up);
  s.bezierCurveTo(-w * 0.56, up, -w, up * 0.72, -w, up * 0.1);
  s.bezierCurveTo(-w * 0.99, -down * 0.2, -w * 0.3, -down * 0.97, 0, -down);
  return s;
}

/** What the end of the night (finale/deep.ts) works with: the wheel as it stands here, and the materials it is made of. */
export type Kit = {
  scene: THREE.Scene;
  eye: THREE.PerspectiveCamera;
  /** the whole wheel, to be laid on its back; what is behind it; the flapper; 骰子团子, looking ahead and up */
  rig: THREE.Group;
  back: THREE.Group;
  flap: THREE.Group;
  hosts: THREE.Mesh[];
  gold: THREE.MeshStandardMaterial;
  /** what the disc's face is made of */
  face: THREE.MeshPhysicalMaterial;
  picture: (more?: THREE.MeshBasicMaterialParameters) => THREE.MeshBasicMaterial;
  added: (map: THREE.Texture) => THREE.MeshBasicMaterial;
  /** put a picture on the graphics chip before it is seen, so that the moment it is seen doesn't wait for it */
  warm: (map: THREE.Texture) => void;
  /** the canvas, and where the wheel's box on the page is in it (its middle, and the radius out to the frame's edge) */
  size: () => { W: number; H: number; px: number; py: number; pr: number };
};

export function createWorld(canvas: HTMLCanvasElement): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.9;
  const eye = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const key = new THREE.DirectionalLight("#fff3e2", 1.5);
  key.position.set(-2.4, 3.6, 5);
  scene.add(key, new THREE.HemisphereLight("#e6e0ff", "#6a55b0", 1.0));

  // a little light of its own, so the side away from the lamps stays gold instead of going brown
  const gold = new THREE.MeshStandardMaterial({ color: "#ffd070", metalness: 1, roughness: 0.23, envMapIntensity: 1.5, emissive: "#b8701a", emissiveIntensity: 0.42 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: "#2f1c70", roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.1 });
  const picture = (more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...more });
  const added = (map: THREE.Texture) => picture({ map, blending: THREE.AdditiveBlending });
  const m4 = new THREE.Matrix4();
  const color = new THREE.Color();
  const v3 = new THREE.Vector3();

  const rig = new THREE.Group();
  const back = new THREE.Group();
  scene.add(rig, back);

  /* ---------- behind it: the light of the moment, and the party out of focus ---------- */
  const glowMat = added(
    spot(
      [
        [0, "rgba(255,255,255,0.95)"],
        [0.42, "rgba(255,255,255,0.5)"],
        [0.7, "rgba(255,255,255,0.14)"],
        [1, "rgba(255,255,255,0)"],
      ],
      256,
    ),
  );
  glowMat.dithering = true;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), glowMat);
  glow.position.z = -0.5;
  glow.renderOrder = -10;
  back.add(glow);
  const haze = spot([
    [0, "rgba(255,255,255,0.42)"],
    [0.66, "rgba(255,255,255,0.56)"],
    [0.82, "rgba(255,255,255,0.4)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const LAMPS = 30;
  const lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), added(haze), LAMPS);
  lamps.renderOrder = -9;
  lamps.frustumCulled = false;
  const lampAt = Array.from({ length: LAMPS }, (_, i) => {
    // spread by golden angles, so the same few lights stand there every time
    const a = i * 2.39996 + 0.7;
    const r = 1.2 + 2.2 * Math.sqrt((i + 0.5) / LAMPS);
    return { x: r * Math.cos(a) * 0.95, y: r * Math.sin(a) * 1.35, z: -1.4 - (i % 5) * 0.5, s: 0.16 + 0.44 * (((i * 7) % 11) / 11), p: i * 1.7, c: new THREE.Color(["#ff5fa2", "#ffb82e", "#31b9ff", "#b072ff", "#ff8c42", "#2ed3d9"][i % 6]) };
  });
  back.add(lamps);

  /* ---------- the disc ---------- */
  const disc = new THREE.Group();
  const flipper = new THREE.Group();
  flipper.add(disc);
  rig.add(flipper);
  const light = { a: { value: 0 }, at: { value: 0 }, half: { value: 0 }, k: { value: 0 }, spot: { value: new THREE.Vector2(0.5, 0.3) }, tint: { value: new THREE.Vector3() }, pop: { value: 0 }, smear: { value: 0 } };
  const faceMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.32, emissive: "#ffffff", emissiveIntensity: 0.34 });
  faceMat.onBeforeCompile = (sh) => {
    // the slice that landed comes up and the others go down, inside the picture itself: no seams, and it follows the dome
    sh.uniforms.uLitA = light.a;
    sh.uniforms.uSpotA = light.at;
    sh.uniforms.uLitHalf = light.half;
    sh.uniforms.uLitK = light.k;
    sh.uniforms.uSpot = light.spot;
    sh.uniforms.uTint = light.tint;
    sh.uniforms.uPop = light.pop;
    sh.uniforms.uSmear = light.smear;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uLitA;\nuniform float uSpotA;\nuniform float uLitHalf;\nuniform float uLitK;\nuniform float uPop;\nuniform float uSmear;\nuniform vec2 uSpot;\nuniform vec3 uTint;\n// inside the slice that landed\nfloat onSlice(vec2 p) {\n  float d = abs(mod(atan(p.x, p.y) - uLitA + 9.42477796, 6.28318531) - 3.14159265);\n  return 1.0 - smoothstep(uLitHalf - 0.004, uLitHalf + 0.004, d);\n}")
      // turning fast, the picture smears along the turn, as an eye or a camera would see it: without
      // it ten slices at sixty frames a second seem to stand still, or to run backwards
      .replace(
        "#include <map_fragment>",
        `vec4 seen;
        if (uSmear > 0.004) {
          vec2 q = vMapUv - 0.5;
          vec3 sum = vec3(0.0);
          for (int i = 0; i < 9; i++) {
            float a = uSmear * (float(i) / 8.0 - 0.5);
            float c = cos(a);
            float s = sin(a);
            sum += texture2D(map, vec2(c * q.x - s * q.y, s * q.x + c * q.y) + 0.5).rgb;
          }
          seen = vec4(sum / 9.0, 1.0);
        } else seen = texture2D(map, vMapUv);
        if (uPop > 0.0) {
          // where the toy was, once it has jumped off: the slice's own enamel as it was painted, up to the words
          vec2 q = 2.0 * (vMapUv - 0.5);
          float out0 = length(q);
          float gone = uPop * onSlice(q)
            * smoothstep(0.0, 0.008, uSpot.x + 0.5 * uSpot.y + 0.012 - out0)
            * (1.0 - smoothstep(0.72, 0.75, length(q - uSpot.x * vec2(sin(uSpotA), cos(uSpotA))) / uSpot.y));
          float k = ${enamelAt("out0")};
          vec3 clean = mix(uTint, k < 0.0 ? vec3(${rgb(NIGHT).map((v) => v.toFixed(4)).join(", ")}) : vec3(1.0), abs(k));
          seen.rgb = mix(seen.rgb, pow((clean + 0.055) / 1.055, vec3(2.4)), gone);
        }
        diffuseColor *= seen;`,
      )
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= seen.rgb;")
      .replace(
        "#include <opaque_fragment>",
        `if (uLitK > 0.0) {
          float on = onSlice(vMapUv - 0.5);
          outgoingLight = mix(outgoingLight, mix(outgoingLight * 0.3, outgoingLight * 1.2, on), uLitK);
        }
        #include <opaque_fragment>`,
      );
  };
  const face = new THREE.Mesh(domeGeometry(), faceMat);
  disc.add(face);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.0165, 12, 180), gold);
  lip.position.z = 0.004;
  disc.add(lip);
  // the disc's back, seen for a moment as it turns over
  const rear = new THREE.Mesh(new THREE.CircleGeometry(1, 96), lacquer);
  rear.rotation.y = Math.PI;
  rear.position.z = -0.012;
  disc.add(rear);
  const pegGeo = new THREE.CapsuleGeometry(0.0195, 0.075, 6, 16);
  pegGeo.rotateX(Math.PI / 2);
  pegGeo.translate(0, 0, 0.047);
  const wallGeo = wallGeometry();
  let pegs: THREE.InstancedMesh | null = null;
  let walls: THREE.InstancedMesh | null = null;
  let ringNow: Ring | null = null;
  let tint: readonly string[] = [];
  let toys: readonly Spot[] = [];
  let gel = "#5b9bff";
  const glowNow = new THREE.Color(gel);

  /* ---------- the frame: gold, lacquer, gold, and a line of pink light behind ---------- */
  const frame = new THREE.Group();
  rig.add(frame);
  frame.add(new THREE.Mesh(spun(soft([[1.028, -0.01], [1.032, 0.05], [1.06, 0.062], [1.125, 0.062], [1.153, 0.05], [1.162, -0.07]], 0.02), 200), lacquer));
  for (const r of [1.034, 1.153]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0145, 14, 200), gold);
    m.position.z = 0.056;
    frame.add(m);
  }
  const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff5fa2").multiplyScalar(1.4), toneMapped: false });
  const neon = new THREE.Mesh(new THREE.TorusGeometry(1.183, 0.0065, 8, 200), neonMat);
  neon.position.z = -0.02;
  frame.add(neon);
  // the frame's and the hub's shadows on the disc: deeper at the top left, where the light comes from
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 96),
    picture({
      map: (() => {
        const c = document.createElement("canvas");
        c.width = c.height = 512;
        const g = c.getContext("2d")!;
        const r = g.createRadialGradient(256 + 8, 256 + 12, 256 * 0.84, 256, 256, 256);
        r.addColorStop(0, "rgba(6,3,20,0)");
        r.addColorStop(0.7, "rgba(6,3,20,0.09)");
        r.addColorStop(1, "rgba(6,3,20,0.55)");
        g.fillStyle = r;
        g.beginPath();
        g.arc(256, 256, 256, 0, 7);
        g.fill();
        const h = g.createRadialGradient(256 + 6, 256 + 12, 36, 256 + 6, 256 + 12, 84);
        h.addColorStop(0, "rgba(6,3,20,0.5)");
        h.addColorStop(1, "rgba(6,3,20,0)");
        g.fillStyle = h;
        g.fillRect(0, 0, 512, 512);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
    }),
  );
  shade.position.z = DOME + 0.012;
  shade.renderOrder = 1;
  rig.add(shade);

  /* ---------- the bulbs ---------- */
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0205, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), BULBS);
  const cups = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0225, 0.0055, 8, 22), gold, BULBS);
  const halos = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.25, 0.25),
    added(
      spot([
        [0, "rgba(255,255,255,1)"],
        [0.16, "rgba(255,255,255,0.5)"],
        [0.42, "rgba(255,255,255,0.13)"],
        [1, "rgba(255,255,255,0)"],
      ]),
    ),
    BULBS,
  );
  halos.renderOrder = 3;
  for (let i = 0; i < BULBS; i++) {
    const a = (i / BULBS) * 2 * Math.PI;
    const x = BULB_R * Math.sin(a);
    const y = BULB_R * Math.cos(a);
    bulbs.setMatrixAt(i, m4.makeTranslation(x, y, 0.07));
    cups.setMatrixAt(i, m4.makeTranslation(x, y, 0.064));
    halos.setMatrixAt(i, m4.makeTranslation(x, y, 0.1));
    bulbs.setColorAt(i, color.set("#ffffff"));
    halos.setColorAt(i, color.set("#000000"));
  }
  frame.add(bulbs, cups, halos);
  const WARM = ["#fff0c4", "#ffd1e4", "#c9ecff", "#fff0c4"].map((c) => new THREE.Color(c));

  /* ---------- the hub, with 骰子团子 on it ---------- */
  const hub = new THREE.Group();
  rig.add(hub);
  hub.add(new THREE.Mesh(spun(soft([[0.0, 0.13], [0.13, 0.122], [0.172, 0.1], [0.186, 0.06], [0.186, 0.0]], 0.02), 96), lacquer));
  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.017, 16, 96), gold);
  hubRing.position.z = 0.07;
  hub.add(hubRing);
  const hostMats = [picture({ visible: false }), picture({ visible: false })];
  const hostGeo = new THREE.PlaneGeometry(0.94, 0.94);
  // squashes toward its feet, which are this far under the picture's middle
  hostGeo.translate(0, 0.194, 0);
  const hosts = hostMats.map((m, i) => {
    const o = new THREE.Mesh(hostGeo, m);
    o.renderOrder = 6 + i;
    scene.add(o);
    return o;
  });

  /* ---------- the flapper ---------- */
  const flap = new THREE.Group();
  flap.position.set(0, PIVOT, 0.1);
  rig.add(flap);
  const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(drop(0.078, 0.082, 0.19), { depth: 0.016, bevelEnabled: true, bevelSize: 0.011, bevelThickness: 0.011, bevelSegments: 5, curveSegments: 26 }), gold);
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(drop(0.064, 0.068, 0.164), { depth: 0.014, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.013, bevelSegments: 6, curveSegments: 26 }),
    new THREE.MeshPhysicalMaterial({ color: "#fdf7ff", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, emissive: "#ffe9f4", emissiveIntensity: 0.14 }),
  );
  body.position.z = 0.023;
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 18), gold);
  pin.position.z = 0.056;
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 18, 14), new THREE.MeshPhysicalMaterial({ color: "#ff3f86", roughness: 0.15, clearcoat: 1, emissive: "#ff2f7c", emissiveIntensity: 0.5 }));
  gem.position.z = 0.079;
  const cast = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.42),
    picture({
      map: spot([
        [0, "rgba(6,3,20,0.7)"],
        [0.45, "rgba(6,3,20,0.32)"],
        [1, "rgba(6,3,20,0)"],
      ]),
    }),
  );
  cast.position.set(0.018, -0.09, -0.022);
  cast.renderOrder = 2;
  flap.add(cast, bezel, body, pin, gem);

  /* ---------- the toy that jumps off the slice ---------- */
  const popMat = picture({ visible: false });
  const pop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), popMat);
  pop.renderOrder = 8;
  scene.add(pop);

  /* ---------- sparks ---------- */
  const SPARKS = 90;
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), picture({ side: THREE.DoubleSide }), SPARKS);
  bits.renderOrder = 9;
  bits.frustumCulled = false;
  bits.visible = false;
  scene.add(bits);
  type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; vr: number; s: number; life: number; full: number; c: THREE.Color };
  const flying: Bit[] = [];
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const size = new THREE.Vector3();

  /* ---------- the eye ---------- */
  let W = 1;
  let H = 1;
  let px = 0.5;
  let py = 0.5;
  let pr = 1;
  /** where the eye drifts to, once a slice has landed (radii) */
  let over = 0;
  const at = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const texOf = (img: CanvasImageSource) => {
    const t = new THREE.Texture(img as HTMLImageElement);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  // no picture yet is an empty one: a material that gains its first picture later would have to be
  // built again, in the middle of a landing
  const blank = document.createElement("canvas");
  blank.width = blank.height = 4;
  const wear = (m: THREE.MeshBasicMaterial, img: CanvasImageSource | null) => {
    m.map?.dispose();
    m.map = texOf(img ?? blank);
    m.visible = !!img;
  };
  for (const m of [...hostMats, popMat]) wear(m, null);
  faceMat.map = faceMat.emissiveMap = texOf(blank);
  bits.setColorAt(0, color.set("#ffffff"));
  lamps.setColorAt(0, color.set("#000000"));
  /** the end of the night, while it is on */
  let extra: Extra | null = null;
  let now: Show | null = null;

  return {
    resize(w, h, dpr) {
      W = w;
      H = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      eye.aspect = w / h;
    },
    place(x, y, r) {
      px = x;
      py = y;
      pr = r;
    },
    setGel(hex) {
      gel = hex;
    },
    setFace(source, ring, colors, spots) {
      tint = colors;
      toys = spots;
      faceMat.map?.dispose();
      const tex = new THREE.CanvasTexture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      faceMat.map = tex;
      faceMat.emissiveMap = tex;
      ringNow = ring;
      for (const o of [pegs, walls]) {
        o?.removeFromParent();
        o?.dispose();
      }
      pegs = walls = null;
      const n = ring.peg.length;
      if (n < 2) return;
      pegs = new THREE.InstancedMesh(pegGeo, gold, n);
      walls = new THREE.InstancedMesh(wallGeo, gold, n);
      ring.peg.forEach((p, i) => {
        pegs!.setMatrixAt(i, m4.makeTranslation(PEG_R * Math.sin(p * DEG), PEG_R * Math.cos(p * DEG), 0));
        walls!.setMatrixAt(i, m4.makeRotationZ(-p * DEG));
      });
      disc.add(pegs, walls);
    },
    setHost(front, up) {
      wear(hostMats[0], front);
      wear(hostMats[1], up);
    },
    setPop(img) {
      wear(popMat, img);
    },
    sparks(c, n, power) {
      for (let i = 0; i < n && flying.length < SPARKS; i++) {
        const a = Math.PI * (1.1 + 0.8 * Math.random());
        const v = power * (0.5 + 0.8 * Math.random());
        flying.push({ x: (Math.random() - 0.5) * 0.08, y: PEG_R - 0.02, z: 0.16, vx: Math.cos(a) * v, vy: Math.sin(a) * v + power * 0.9, vz: 0.4 + Math.random() * 1.2 * power, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, s: 0.016 + Math.random() * 0.026, life: 0, full: 0.7 + Math.random() * 0.8, c: new THREE.Color(i % 3 === 0 ? "#fff4cf" : c) });
      }
    },
    render(look, dt) {
      disc.rotation.z = -look.turned * DEG;
      flipper.rotation.y = look.flip * Math.PI;
      shade.visible = Math.abs(look.flip - Math.round(look.flip)) < 0.02;
      flap.rotation.z = Math.atan2(look.bend * DEG * PEG_R, ARM);
      for (let i = 0; i < BULBS; i++) {
        const k = look.bulbs[i];
        const c = WARM[i % WARM.length];
        bulbs.setColorAt(i, color.copy(c).multiplyScalar(0.26 + 1.1 * k));
        halos.setColorAt(i, color.copy(c).multiplyScalar(0.6 * k));
      }
      bulbs.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
      glowMat.color.set(look.glowOf === null ? gel : (tint[look.glowOf] ?? gel));
      glowNow.lerp(glowMat.color, 1 - Math.exp(-dt * 9));
      glowMat.color.copy(glowNow).multiplyScalar(look.glow);
      light.smear.value = smearOf(look.speed) * DEG;
      light.k.value = look.lit ? look.lit.k : 0;
      if (look.lit && ringNow) {
        light.a.value = ringNow.mid[look.lit.i] * DEG;
        light.half.value = (ringNow.wide[look.lit.i] / 2) * DEG;
        const toy = toys[look.lit.i] ?? NO_SPOT;
        light.at.value = wordsAt(ringNow.mid[look.lit.i], toy, look.turned) * DEG;
        over = towardWords(ringNow.mid[look.lit.i], toy, look.turned, (W * (0.5 - 0.25 * look.aside)) / (H * NEAR_R) - 0.05);
        light.spot.value.set(toy.y, Math.max(0.05, toy.d));
        light.tint.value.set(...rgb(tint[look.lit.i] ?? "#ffffff"));
      }
      light.pop.value = popMat.visible ? Math.min(1, look.pop * 5) : 0;

      // the whole wheel: far back, straight on, the wheel's middle at (px, py) and its frame pr wide.
      // up close: a little above the flapper, looking down along the disc
      const k = look.near;
      const far = (H / 2 / Math.tan((FOV * DEG) / 2)) * (OUTER / pr);
      at.set(look.swayX * far * 0.055, look.swayY * far * 0.055, far).lerp(v3.set(look.swayX * 0.1, 1.42, 2.72), k);
      aim.set(0, 0, 0).lerp(v3.set(0, 0.5, 0), k);
      eye.position.copy(at);
      eye.lookAt(aim);
      // the page's own place for the wheel, as a shift of the picture rather than a turn of the eye
      eye.setViewOffset(W, H, (W / 2 - px) * (1 - k) + (W * 0.25 * look.aside + over * look.drift * H * NEAR_R) * k, (H / 2 - py) * (1 - k) - H * 0.012 * k, W, H);

      // 骰子团子 faces the eye wherever it goes, and from above it is looking up
      for (const [i, o] of hosts.entries()) {
        // (looking up comes over looking ahead, which goes once it is covered: never see-through)
        o.visible = hostMats[i].visible && (i ? look.up > 0.01 : look.up < 0.97 || !hostMats[1].visible);
        hostMats[i].opacity = i ? look.up : 1;
        o.position.set(0, -0.152, 0.32);
        o.quaternion.copy(eye.quaternion);
        o.rotateZ(look.lean);
        const s = (i ? 0.94 : 1) * (1 + 0.04 * k);
        o.scale.set(s * (1 + look.squash * 0.5), s * (1 - look.squash), 1);
      }

      pop.visible = popMat.visible && look.pop > 0.001;
      if (pop.visible) {
        // straight toward the eye, so it stays over its slice and only grows: 骰子团子 seems to hold it up
        const p = look.pop;
        const toy = toys[look.lit?.i ?? 0] ?? NO_SPOT;
        pop.position.set(0, toy.y + (0.38 - toy.y) * p, 0.06).lerp(eye.position, 0.3 * p);
        pop.quaternion.copy(eye.quaternion);
        pop.scale.setScalar(toy.d + (0.52 - toy.d) * p);
        popMat.opacity = Math.min(1, p * 6);
      }

      for (let i = 0; i < LAMPS; i++) {
        const l = lampAt[i];
        const x = l.x + 0.12 * Math.sin(look.t * 0.11 + l.p);
        const y = l.y + 0.1 * Math.cos(look.t * 0.09 + l.p * 1.3);
        lamps.setMatrixAt(i, m4.makeScale(l.s, l.s, 1).setPosition(x, y, l.z));
        lamps.setColorAt(i, color.copy(l.c).multiplyScalar((0.1 + 0.04 * Math.sin(look.t * 0.5 + l.p * 2)) * (1.25 - l.s)));
      }
      lamps.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;

      if (flying.length || bits.visible) {
        for (let i = flying.length - 1; i >= 0; i--) {
          const b = flying[i];
          b.life += dt;
          if (b.life >= b.full) {
            flying.splice(i, 1);
            continue;
          }
          b.vy -= 3.4 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.r += b.vr * dt;
        }
        bits.count = flying.length;
        bits.visible = flying.length > 0;
        flying.forEach((b, i) => {
          const s = b.s * (1 - (b.life / b.full) ** 3);
          bits.setMatrixAt(i, m4.compose(v3.set(b.x, b.y, b.z), quat.setFromEuler(euler.set(b.r, b.r * 0.7, b.r * 1.3)), size.set(s, s * 0.62, 1)));
          bits.setColorAt(i, b.c);
        });
        bits.instanceMatrix.needsUpdate = true;
        if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
      }
      extra?.draw(look, dt);
      renderer.render(scene, eye);
    },
    open(show) {
      if (show === now) return;
      now = show;
      extra?.dispose();
      extra = null;
      if (!show) return;
      void import("./finale/deep")
        .then((m) => {
          if (now !== show) return;
          extra = m.stage({ scene, eye, rig, back, flap, hosts, gold, face: faceMat, picture, added, warm: (map) => renderer.initTexture(map), size: () => ({ W, H, px, py, pr }) }, show);
          // (what comes on with the bang is made ready while the lights go out)
          void renderer.compileAsync(scene, eye).catch(() => {});
        })
        .catch(() => {});
    },
    busy: () => flying.length > 0,
    warm: () => renderer.compileAsync(scene, eye),
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    dispose() {
      now = null;
      extra?.dispose();
      extra = null;
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          (m as THREE.MeshBasicMaterial).map?.dispose();
          (m as THREE.Material).dispose();
        }
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      env.dispose();
      renderer.dispose();
      // (a phone allows only a few of these at a time: give it back now, not when the page gets round to it)
      renderer.forceContextLoss();
    },
  };
}
