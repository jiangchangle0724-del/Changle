// The toys and their islands as pictures, for the drawn board (a screen without the 3D one: many
// televisions' browsers, an old phone, a phone that asks for less motion). Run by flat.cjs.
import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer, type Bone, type Camera } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CITIES } from "../../src/engine";
import { FIGURE, MAP_R, MARK } from "../../src/client/art/flat";
import { Isles, UNIT, type IslesIn } from "../../src/client/world3d/isles";
import { paintChart } from "../../src/client/world3d/print";
import { readToy, Toy, type Act, type ToyIn, type Who } from "../../src/client/world3d/toy";

// (the order of the game's moods, art/characters.tsx Mood; each at its most telling moment, as in portraits.ts)
const MOODS: [string, Act | null, number][] = [["idle", null, 0.5], ["happy", "cheer", 0.62], ["shock", "shock", 1.0], ["sad", "sad", 1.6], ["curious", "think", 1.2], ["smug", "smug", 1.1]];
const bytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;

function stage() {
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const key = new DirectionalLight("#fff0dc", 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3;
  const rim = new DirectionalLight("#a9c6ff", 1.4);
  scene.add(new HemisphereLight("#e6ecff", "#4a3f60", 1), key, key.target, rim);
  /** Drawn at twice its size and brought down: the edges stay clean. */
  const shoot = (cam: Camera, w: number, h: number) => {
    r.setPixelRatio(1);
    r.setSize(w * 2, h * 2);
    r.render(scene, cam);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(r.domElement, 0, 0, w, h);
    return c;
  };
  return { r, scene, key, rim, shoot };
}
type Box = [number, number, number, number];
interface Made {
  pictures: Record<string, string>;
  places: Record<string, [number, number]>;
  figures: Record<string, Record<string, Box>>;
  marks: Record<string, Box>;
}
/** A picture cut to what's in it, and its box from the foot of what it shows (`foot`: where that is in it). */
function cut(c: HTMLCanvasElement, foot: [number, number], quality: number): [string, Box] {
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
  const out = sheet(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext("2d")!.drawImage(c, -x0, -y0);
  return [out.toDataURL("image/webp", quality), [Math.round(x0 - foot[0]), Math.round(y0 - foot[1]), out.width, out.height]];
}
const sheet = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Each traveler from head to base, in the game's six moods. */
async function figures(files: Record<string, string>, made: Made) {
  const { r, scene, key, rim, shoot } = stage();
  key.position.set(-2.5, 4.4, 4);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2, near: 0.5, far: 12 });
  key.shadow.normalBias = 0.02;
  rim.position.set(3.5, 2.5, -4);
  const { w, h, tall, below, pitch } = FIGURE;
  const cam = new PerspectiveCamera(14, w / h, 0.1, 60);
  const a = (pitch * Math.PI) / 180;
  const mid = tall / 2 - below;
  const far = tall / 2 / Math.tan((7 * Math.PI) / 180);
  cam.position.set(0, mid + Math.sin(a) * far, Math.cos(a) * far);
  cam.lookAt(0, mid, 0);
  for (const who of Object.keys(files) as Who[]) {
    made.figures[who] = {};
    for (const [mood, act, t] of MOODS) {
      const toy = new Toy(who, await readToy(bytes(files[who])));
      toy.root.rotation.y = 0.16;
      scene.add(toy.root);
      const inn: ToyIn = { base: "idle", walk: null, drift: 0, air: 0, scared: false, mood: "idle", above: a };
      for (let k = 0; k < 60; k++) toy.update(1 / 60, inn);
      if (act) toy.do(act);
      for (let s = 0; s < t; s += 1 / 60) toy.update(1 / 60, inn);
      // (never in the middle of a blink)
      while (!act && toy.looks === "shut") toy.update(1 / 60, inn);
      [made.pictures[`${who}-${mood}`], made.figures[who][mood]] = cut(shoot(cam, w, h), [w / 2, h * (1 - below / tall)], 0.84);
      scene.remove(toy.root);
    }
  }
  r.dispose();
}

/** The middle from right above, nobody's cities yet; and every landmark, and the bank's chest, standing up. */
async function middle(file: string, made: Made) {
  const { r, scene, key, rim, shoot } = stage();
  let up = () => {};
  const ready = new Promise<void>((ok) => (up = ok));
  const isles = new Isles({ url: URL.createObjectURL(new Blob([bytes(file)])), cityAt: () => undefined, teams: [], flyMs: 2600, onUp: () => up() });
  scene.add(isles.root);
  await ready;
  const inside = isles as unknown as { bones: Bone[]; head: { joints: string[]; plates: Record<string, [number, number]>; ground: number }; risen: unknown };
  const joint = (n: string) => inside.bones[inside.head.joints.indexOf(n)];
  const still: IslesIn = { on: null, flight: null };
  isles.update(still, [], 1000, 1 / 60, 0, 0, true);
  for (const c of CITIES) made.places[c.id] = inside.head.plates[c.id].map((v) => Number(((v * UNIT) / MAP_R).toFixed(4))) as [number, number];

  // (the room's ceiling in the water would wash it pale from right above)
  scene.environmentIntensity = 0.28;
  key.intensity = 2.7;
  key.position.set(-190, 420, -120);
  Object.assign(key.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 10, far: 900 });
  key.shadow.normalBias = 0.6;
  rim.position.set(200, 200, 300);
  // (what floats or stands up is left out from above: it's put up by itself, or not at all)
  const hide = (names: string[]) => names.forEach((n) => joint(n)?.scale.setScalar(1e-4));
  hide(["chest", "lid", "palms", "balloon", "plane", "cloud0", "cloud1", "cloud2", "cloud3"]);
  const top = new OrthographicCamera(-MAP_R, MAP_R, MAP_R, -MAP_R, 1, 900);
  top.position.set(0, 500, 0);
  top.up.set(0, 0, -1);
  top.lookAt(0, 0, 0);
  const S = 1200;
  const map = sheet(S, S);
  const g = map.getContext("2d")!;
  const chart = sheet(2048, 2048);
  paintChart(chart.getContext("2d")!, document.querySelector("svg")!);
  const half = MAP_R * 2.048;
  g.imageSmoothingQuality = "high";
  g.drawImage(chart, 1024 - half, 1024 - half, half * 2, half * 2, 0, 0, S, S);
  g.drawImage(shoot(top, S, S), 0, 0);
  made.pictures.isles = map.toDataURL("image/webp", 0.8);

  // The landmarks, all to one scale; and the bank's chest between its palms.
  for (const n of inside.head.joints) joint(n).scale.setScalar(1e-4);
  const sea = isles.root.children.filter((o) => (o as { isSkinnedMesh?: boolean }).isSkinnedMesh !== true);
  for (const o of sea) o.visible = false;
  scene.environmentIntensity = 0.6;
  key.intensity = 2.3;
  key.position.set(-120, 300, 260);
  rim.position.set(200, 160, -260);
  const a = (MARK.pitch * Math.PI) / 180;
  const cam = new PerspectiveCamera(12, 1, 1, 4000);
  for (const id of [...CITIES.map((c) => c.id), "bank"]) {
    const bank = id === "bank";
    const tall = (bank ? MARK.bank : MARK.tall) * UNIT;
    // (the chest stands on its island, as high as that is)
    const mid = tall * (0.5 - MARK.below) + (bank ? inside.head.ground * UNIT + 1 : 0);
    const far = tall / 2 / Math.tan((6 * Math.PI) / 180);
    cam.position.set(0, mid + Math.sin(a) * far, Math.cos(a) * far);
    cam.lookAt(0, mid, 0);
    if (bank) {
      isles.update(still, [], 1000, 1 / 60, 0, 0, true);
      for (const n of inside.head.joints) if (!["chest", "lid", "palms"].includes(n)) joint(n).scale.setScalar(1e-4);
    } else {
      const b = joint(`mark-${id}`);
      b.position.set(0, 0, 0);
      b.rotation.set(0, 0, 0);
      b.scale.setScalar(1);
    }
    [made.pictures[id], made.marks[id]] = cut(shoot(cam, MARK.cell, MARK.cell), [MARK.cell / 2, MARK.cell * (1 - MARK.below)], 0.86);
    if (!bank) joint(`mark-${id}`).scale.setScalar(1e-4);
  }
  r.dispose();
}

(window as unknown as { flat: (files: Record<string, string>) => Promise<Made> }).flat = async (files) => {
  const { isles, ...toys } = files;
  const made: Made = { pictures: {}, places: {}, figures: {}, marks: {} };
  await figures(toys, made);
  await middle(isles, made);
  return made;
};
