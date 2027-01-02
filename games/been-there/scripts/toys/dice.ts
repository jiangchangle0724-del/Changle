// The pictures of the dice a passport earns (src/client/diceLooks.ts) for the page: the album's tray, the ending, the
// call as a pair is earned. The very dice the 3D board throws (world3d/dice.ts), lying on a table. Run by dice.cjs.
import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, Mesh, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DICE_LOOKS } from "../../src/client/diceLooks";
import { Dice3D } from "../../src/client/world3d/dice";

const W = 300;
const H = 216;
(window as unknown as { dice: (key?: number, values?: number[]) => Record<string, string> }).dice = (key = 6, values = [5, 1]) => {
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.1;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFSoftShadowMap;
  r.setSize(W * 3, H * 3);
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const table = new Mesh(new PlaneGeometry(900, 900), new ShadowMaterial({ opacity: 0.34 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table, new HemisphereLight("#fff6e6", "#5a6a86", 1.15));
  const sun = new DirectionalLight("#fff1d8", 2.3);
  sun.position.set(-130, 330, 120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, far: 800 });
  scene.add(sun);
  const cam = new PerspectiveCamera(15.5, W / H, 10, 2000);
  cam.position.set(6, 300, 330);
  cam.lookAt(6, 20, 0);
  const out: Record<string, string> = {};
  for (const [id, look] of Object.entries(DICE_LOOKS)) {
    const d = new Dice3D(DICE_LOOKS.ivory);
    d.update({ key, values, t: 5000, seat: 0, knock: null, look }, { x: 0, y: 300 }, [], 0, 0.016);
    d.root.position.set(-d.at!.x, 0, -d.at!.y);
    scene.add(d.root);
    r.render(scene, cam);
    scene.remove(d.root);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(r.domElement, 0, 0, W, H);
    out[`dice-${id}`] = c.toDataURL("image/webp", 0.86);
  }
  return out;
};
