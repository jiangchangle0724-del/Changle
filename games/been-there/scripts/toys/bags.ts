// The pictures of 更多规则's two bits of fortune (engine/fortune.ts). The heap of coins at the lounge, in three sizes, for
// the board without 3D. The baggage claim's: what the suitcases hold (the card that counts them, on every screen), and for the
// board without 3D a case of each team's colour, shut and open, and the belt from above. Run by bags.cjs.
import { ACESFilmicToneMapping, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, PCFShadowMap, PMREMGenerator, Scene, WebGLRenderer, type Object3D } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CASE, Carousel, ITEMS, shade } from "../../src/client/world3d/carousel";
import { CLAIM } from "../../src/client/world3d/claim";
import { Pot } from "../../src/client/world3d/pot";

function stage() {
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new DirectionalLight("#fff0dc", 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3;
  key.shadow.normalBias = 0.5;
  const rim = new DirectionalLight("#a9c6ff", 1.2);
  scene.add(new HemisphereLight("#e6ecff", "#4a3f60", 1), key, key.target, rim);
  const shoot = (what: Object3D, cam: OrthographicCamera, w: number, h: number, quality: number, trim = true) => {
    scene.add(what);
    r.setPixelRatio(1);
    r.setSize(w * 2, h * 2);
    r.render(scene, cam);
    scene.remove(what);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(r.domElement, 0, 0, w, h);
    return trim ? cut(c, quality) : c.toDataURL("image/webp", quality);
  };
  return { scene, key, rim, shoot };
}
/** Cut to what's in it, even to the left and right of its middle. */
function cut(c: HTMLCanvasElement, quality: number): string {
  const { width: w, height: h } = c;
  const d = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 8) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  const half = Math.max(w / 2 - x0, x1 + 1 - w / 2);
  const out = document.createElement("canvas");
  out.width = Math.ceil(2 * half);
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(c, -(w / 2 - out.width / 2), -y0);
  return out.toDataURL("image/webp", quality);
}
/** Looking at (0, y, 0) from in front and `pitch` degrees above, `wide` units across. */
function camera(wide: number, aspect: number, y: number, pitch: number): OrthographicCamera {
  const cam = new OrthographicCamera(-wide / 2, wide / 2, wide / aspect / 2, -wide / aspect / 2, 1, 2000);
  const a = (pitch * Math.PI) / 180;
  cam.position.set(0, y + 600 * Math.sin(a), 600 * Math.cos(a));
  if (pitch > 89) cam.up.set(0, 0, -1);
  cam.lookAt(0, y, 0);
  return cam;
}
const solid = (o: Partial<MeshStandardMaterial> = {}) => Object.assign(new MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }), o);

(window as unknown as { bags: (teams: string[]) => Record<string, string> }).bags = (teams) => {
  const out: Record<string, string> = {};
  const { key, rim, shoot } = stage();
  Object.assign(key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 900 });
  key.position.set(-160, 420, 300);
  rim.position.set(300, 200, -300);
  for (const [id, make] of Object.entries(ITEMS)) {
    const m = new Mesh(make(), id === "gem" ? solid({ roughness: 0.08, metalness: 0.15, flatShading: true, emissive: new Color("#3aa9e0"), emissiveIntensity: 0.28 }) : solid());
    m.castShadow = m.receiveShadow = id !== "gem";
    const g = new Group();
    g.add(m);
    m.rotation.y = id === "camera" ? -0.35 : id === "socks" ? -0.15 : 0.2;
    out[`bag-${id}`] = shoot(g, camera(66, 1, 0, 14), 200, 200, 0.86);
  }
  teams.forEach((color, k) => {
    for (const open of [false, true]) {
      const g = new Group();
      const add = (geo: ReturnType<typeof CASE.body>, tint: boolean, to: Group) => {
        const m = new Mesh(geo, solid({ roughness: tint ? 0.34 : 0.5 }));
        if (tint) (m.material as MeshStandardMaterial).color.copy(shade(color, 0));
        m.castShadow = m.receiveShadow = true;
        to.add(m);
      };
      for (const own of [true, false]) add(CASE.body(own), own, g);
      const lid = new Group();
      for (const own of [true, false]) add(CASE.lid(own), own, lid);
      lid.position.set(0, CLAIM.high * 0.54, -CLAIM.deep / 2);
      if (open) lid.rotation.x = -1.95;
      g.add(lid);
      out[`case-${"ABCDEF"[k]}${open ? "-open" : ""}`] = shoot(g, camera(150, 1, 20, 48), 240, 240, 0.84);
    }
  });
  // What lies at the lounge: a handful, a heap, a big one.
  for (const [k, amount] of [100, 350, 1200].entries()) {
    const pot = new Pot("#e9b949", "sans-serif");
    pot.update({ x: 0, y: 0, amount, took: 0 }, 0, 0.016, true);
    (pot as unknown as { sign: Object3D }).sign.visible = false;
    out[`pot-${k}`] = shoot(pot.root, camera(96, 1, 8, 40), 220, 220, 0.84);
  }
  // The belt and the floor in its middle, from right above, nothing on it.
  const c = new Carousel("system-ui, sans-serif");
  c.update({ key: "belt", t: 4000, leaving: null, open: [], win: null, color: teams[0], letter: "A", label: "", press: -1, still: true }, 0);
  const keep = c as unknown as { body: Object3D[]; lid: Object3D[]; tag: Object3D; sign: Object3D };
  for (const x of [...keep.body, ...keep.lid, keep.tag, keep.sign]) x.visible = false;
  Object.assign(key.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 1400 });
  key.shadow.camera.updateProjectionMatrix();
  key.position.set(-260, 560, -200);
  rim.position.set(300, 500, 400);
  out.belt = shoot(c.root, camera(2 * (CLAIM.rim + 4), 1, 0, 90), 760, 760, 0.8, false);
  return out;
};
