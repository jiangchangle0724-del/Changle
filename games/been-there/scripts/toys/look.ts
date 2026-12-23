// The toys on a stand, lit as the board is (src/client/world3d/main.ts): contact sheets, to judge them by.
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { readToy, Toy, type Act, type Base, type ToyIn, type Who } from "../../src/client/world3d/toy";

type Cell = { who: Who; act?: Act; base?: Base; t: number; mood?: string; yaw?: number; air?: number; scared?: boolean; steps?: number };
type Shot = { cells: Cell[]; cols: number; size: number; pitch: number; tall?: number; aim?: number };
const stand: ToyIn = { base: "idle", walk: null, drift: 0, air: 0, scared: false, mood: "idle", above: 0 };

(window as unknown as { shoot: (files: Record<string, string>, s: Shot) => Promise<string> }).shoot = async (files, s) => {
  const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color("#8a7c63");
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const key = new DirectionalLight("#fff0dc", 2.3);
  key.position.set(-3, 6, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1.5, near: 1, far: 14 });
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const rim = new DirectionalLight("#9cc0ff", 1.5);
  rim.position.set(3, 3, -5);
  const floor = new Mesh(new PlaneGeometry(20, 20), new MeshStandardMaterial({ color: "#d9c8a4", roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(new HemisphereLight("#dfe7ff", "#2b2342", 1.05), key, rim, floor);
  const rows = Math.ceil(s.cells.length / s.cols);
  const out = document.createElement("canvas");
  out.width = s.cols * s.size;
  const h = Math.round(s.size * (s.tall ?? 1.2));
  out.height = rows * h;
  const g = out.getContext("2d")!;
  r.setSize(s.size, h);
  const cam = new PerspectiveCamera(22, s.size / h, 0.1, 60);
  const a = (s.pitch * Math.PI) / 180;
  const aim = s.aim ?? 1.15;
  const far = 8.2;
  cam.position.set(0, aim + Math.sin(a) * far, Math.cos(a) * far);
  cam.lookAt(0, aim, 0);
  const kits = new Map<string, Uint8Array>();
  for (const [k, b] of Object.entries(files)) kits.set(k, Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
  for (const [i, c] of s.cells.entries()) {
    const kit = await readToy(kits.get(c.who)!.slice().buffer);
    const toy = new Toy(c.who, kit);
    toy.root.rotation.y = ((c.yaw ?? 0) * Math.PI) / 180;
    scene.add(toy.root);
    const inn: ToyIn = { ...stand, above: a, mood: c.mood ?? "idle" };
    for (let k = 0; k < 40; k++) toy.update(1 / 60, inn);
    if (c.act) toy.do(c.act);
    const per = 0.29;
    for (let t = 0; t <= c.t; t += 1 / 60) {
      if (c.base) inn.base = c.base;
      if (c.base === "walk") inn.walk = { k: t / per, steps: c.steps ?? 6 };
      if (c.air) ((inn.air = c.air), (inn.scared = !!c.scared));
      toy.update(1 / 60, inn);
    }
    r.render(scene, cam);
    g.drawImage(r.domElement, (i % s.cols) * s.size, Math.floor(i / s.cols) * h);
    scene.remove(toy.root);
  }
  r.dispose();
  return out.toDataURL("image/png");
};
