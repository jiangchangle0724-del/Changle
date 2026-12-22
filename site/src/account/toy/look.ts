/** What the toy is lit by and made of: the studio its lacquer reflects, and the vinyl. */
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from "three";
import { FACE } from "./face";

/** A soft box overhead, neon left and right, a dim violet room: what the home page's toys are lit by. */
export function studio(r: WebGLRenderer): Texture {
  const s = new Scene();
  const card = (w: number, h: number, col: string, power: number, at: [number, number, number]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(power), side: DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    s.add(m);
  };
  s.add(
    new Mesh(
      new SphereGeometry(20, 32, 16),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { up: { value: new Color("#6d66b8").multiplyScalar(1.1) }, down: { value: new Color("#5a3a5e").multiplyScalar(0.9) } },
        vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform vec3 up,down;varying vec3 p;void main(){gl_FragColor=vec4(mix(down,up,smoothstep(-.6,.8,p.y)),1.);}",
      }),
    ),
  );
  card(7, 5, "#fff4ea", 13, [-2.5, 8, 5]);
  card(3, 7, "#ffffff", 4.5, [7, 3, 7]);
  card(1.6, 8, "#ff5fa2", 7, [-9, 3, -3]);
  card(1.6, 8, "#31b9ff", 7, [9, 3.5, -3.5]);
  card(6, 1.5, "#b072ff", 5, [0, 6, -9]);
  const g = new PMREMGenerator(r);
  const t = g.fromScene(s, 0.02).texture;
  g.dispose();
  s.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
  return t;
}

type Kind = "vinyl" | "skin" | "hair" | "metal" | "shoe" | "lens" | "glow" | "glass" | "tea" | "blade" | "fx";
/** One of the toy's materials. `color` attributes hold how open a point is to the room (net.mjs). */
export function vinyl(kind: Kind, color: string): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.25, vertexColors: true });
  switch (kind) {
    case "skin":
      // light comes back out of it a little warm
      m.roughness = 0.55;
      m.clearcoat = 0.35;
      m.clearcoatRoughness = 0.35;
      m.sheen = 0.5;
      m.sheenRoughness = 0.55;
      m.sheenColor = new Color("#ff9a7a");
      break;
    case "hair":
      m.clearcoat = 0.5;
      m.clearcoatRoughness = 0.32;
      m.side = DoubleSide;
      break;
    case "shoe":
      m.roughness = 0.4;
      m.clearcoat = 0.7;
      break;
    case "metal":
      m.roughness = 0.28;
      m.metalness = 0.78;
      m.clearcoat = 0.6;
      break;
    case "lens":
      m.vertexColors = false;
      m.roughness = 0.08;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.03;
      m.transparent = true;
      m.opacity = 0.86;
      break;
    case "glow":
      m.emissive = new Color("#ffd84a");
      m.emissiveIntensity = 0.75;
      break;
    case "glass":
      m.roughness = 0.12;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.05;
      m.transparent = true;
      m.opacity = 0.9;
      break;
    case "tea":
      m.roughness = 0.2;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.08;
      m.transparent = true;
      m.opacity = 0.82;
      m.depthWrite = false;
      break;
    case "blade":
      m.roughness = 0.16;
      m.metalness = 0.6;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.06;
      break;
    case "fx":
      m.roughness = 0.3;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.12;
      m.emissiveIntensity = 0.25;
      break;
  }
  return m;
}

/** what the head's things share: how they swing, and the hat's plane above which hair isn't drawn */
export type HeadUniforms = { uSway: IUniform<Vector3>; uClip: IUniform<Vector3> };
export const headUniforms = (): HeadUniforms => ({ uSway: { value: new Vector3() }, uClip: { value: new Vector3(99, 1, 0) } });

/** Hair, hats and ears lag behind the head and swing past it, more the further they hang from it. */
export function swinging(m: MeshPhysicalMaterial, u: HeadUniforms, clipped: boolean) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSway = u.uSway;
    s.uniforms.uClip = u.uClip;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSway;\nvarying vec3 vToy;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vToy = position;
        float hang = smoothstep(1.25, 0.4, position.y) + 0.9 * smoothstep(2.02, 2.8, position.y) + 0.7 * smoothstep(0.7, 1.08, abs(position.x)) + 0.6 * smoothstep(0.62, 0.98, -position.z);
        transformed += uSway * min(hang, 1.25);`,
      );
    if (clipped)
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uClip;\nvarying vec3 vToy;")
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif ((vToy.y - uClip.x) * uClip.y - vToy.z * uClip.z > 0.0) discard;");
  };
  m.customProgramCacheKey = () => (clipped ? "swing-clip" : "swing");
  return m;
}

/** The head's skin with the painted face laid on its front. */
export function painted(m: MeshPhysicalMaterial, face: CanvasTexture) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uFace = { value: face };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vToy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvToy = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vToy;\nuniform sampler2D uFace;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (vToy.z > 0.12) {
          vec4 paint = texture2D(uFace, vec2(vToy.x / ${FACE.w.toFixed(3)} + 0.5, (vToy.y - ${FACE.y.toFixed(3)}) / ${FACE.w.toFixed(3)} + 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb, paint.a);
        }`,
      );
  };
  m.customProgramCacheKey = () => "painted";
  return m;
}

/** A cape goes on moving after the shoulders have stopped. */
export function flowing(m: MeshPhysicalMaterial, u: IUniform<Vector3>) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uCape = u;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uCape;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat low = smoothstep(0.9, 0.2, position.y);\ntransformed += uCape * low * low;");
  };
  m.customProgramCacheKey = () => "cape";
  m.side = DoubleSide;
  return m;
}

/** What it stands on: the home page's violet disc with a gold rim, and a ring of light in someone's own colour. */
export function makeStand(): { group: Group; light: (hex: string) => void; dispose: () => void } {
  const group = new Group();
  const gone: { dispose: () => void }[] = [];
  const add = (g: BufferGeometry, m: MeshPhysicalMaterial | MeshBasicMaterial, y = 0, flat = false) => {
    const k = new Mesh(g, m);
    k.position.y = y;
    if (flat) k.rotation.x = Math.PI / 2;
    group.add(k);
    gone.push(g, m);
    return k;
  };
  const gold = new MeshPhysicalMaterial({ color: "#d9a441", metalness: 1, roughness: 0.34, clearcoat: 0.3 });
  const top = add(new LatheGeometry([[0, 0], [0.7, 0], [0.735, -0.012], [0.75, -0.04], [0.75, -0.1]].map(([x, y]) => new Vector2(x, y)), 96), new MeshPhysicalMaterial({ color: "#4a35a8", roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.14, side: DoubleSide }));
  top.receiveShadow = true;
  add(new TorusGeometry(0.762, 0.03, 16, 96), gold, -0.03, true).receiveShadow = true;
  add(new CylinderGeometry(0.75, 0.79, 0.12, 96), new MeshPhysicalMaterial({ color: "#2e2170", roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }), -0.115);
  const neon = new MeshBasicMaterial({ color: "#8c86ff", toneMapped: false });
  add(new TorusGeometry(0.803, 0.0125, 12, 128), neon, -0.166, true);
  add(new CylinderGeometry(0.79, 0.76, 0.05, 96), new MeshPhysicalMaterial({ color: "#221957", roughness: 0.4, clearcoat: 1 }), -0.2);
  return { group, light: (hex) => void neon.color.set(hex), dispose: () => gone.forEach((g) => g.dispose()) };
}
