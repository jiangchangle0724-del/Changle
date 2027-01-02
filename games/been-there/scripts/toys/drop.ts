// The pictures of a drop (空投, ui/Drop.tsx) for a screen without the 3D layer, of the very models that layer draws
// (world3d/rain.ts): the four parcels, the crate with its lid down, ajar and open, the red envelopes, the plane in its
// two colours, and the clouds along the top. Run by drop.cjs.
import { Group, Mesh, MeshStandardMaterial, OrthographicCamera, PMREMGenerator, Scene, WebGLRenderer, type Object3D } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HALF, ROOM } from "../../src/client/world3d/fall";
import { MATTER, MODELS, lights } from "../../src/client/world3d/rain";

function stage() {
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = MATTER.room;
  scene.add(...lights());
  /** `w` by `h` units round the origin, as a picture `px` wide. */
  return (what: Object3D, w: number, h: number, px: number, quality = 0.84) => {
    const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -1000, 1000);
    scene.add(what);
    const [pw, ph] = [Math.round(px), Math.round((px * h) / w)];
    r.setPixelRatio(1);
    r.setSize(pw * 2, ph * 2);
    r.render(scene, cam);
    scene.remove(what);
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(r.domElement, 0, 0, pw, ph);
    return c.toDataURL("image/webp", quality);
  };
}

(window as unknown as { drop: () => Record<string, string> }).drop = () => {
  const out: Record<string, string> = {};
  const shoot = stage();
  const toy = MATTER.toy();
  const turned = (x: number, y: number, ...parts: Object3D[]) => {
    const g = new Group();
    g.add(...parts);
    g.rotation.set(x, y, 0);
    return g;
  };
  const [aw, ah] = HALF.air.map((x) => 2 * ROOM * x);
  for (let i = 0; i < 4; i++) out[`parcel-${i}`] = shoot(turned(0.12, 0.55, new Mesh(MODELS.parcel(i), toy)), aw, ah, 200);
  for (const [n, open] of [0, 0.3, 0.78].entries()) {
    const lid = new Mesh(MODELS.crateLid(), toy);
    const { y, h, w } = MODELS.CRATE;
    lid.position.set(0, y + h / 2 + 0.4, -(w + 3) / 2);
    lid.rotation.x = -open;
    const glow = new Mesh(MODELS.glow(), new MeshStandardMaterial({ color: "#000", emissive: "#ffe48a", emissiveIntensity: 1, toneMapped: false }));
    glow.scale.set(w - 9, w - 9, 1);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, y + h / 2 - 1, 0);
    glow.visible = n > 0;
    out[`crate-${n}`] = shoot(turned(0.1, -0.42, new Mesh(MODELS.crate(), toy), lid, glow), aw, ah, 300);
  }
  const print = MODELS.envelopePrint();
  const paper = MATTER.print(print);
  const [rw, rh] = HALF.red.map((x) => 2 * ROOM * x);
  for (let i = 0; i < 4; i++) out[`envelope-${i}`] = shoot(turned(0, 0, new Mesh(MODELS.envelope(i), paper)), rw, rh, i ? 130 : 240, 0.86);
  for (const look of ["air", "red"] as const) {
    const { body, prop } = MODELS.plane(look === "red");
    const props = [-42, 42].map((z) => {
      const p = new Mesh(prop, toy);
      p.position.set(39, 12, z);
      p.rotation.x = 0.5;
      return p;
    });
    const g = new Group();
    g.add(new Mesh(body, toy), ...props);
    g.rotation.set(-0.42, -0.28, 0.08, "YXZ");
    out[`plane-${look}`] = shoot(g, 196, 120, 620, 0.8);
  }
  const sky = new Group();
  const puff = MATTER.puff();
  [[-520, 1.5, 24], [-300, 1.1, 40], [-90, 1.4, 20], [130, 1, 44], [330, 1.45, 22], [540, 1.2, 36]].forEach(([x, big, y], i) => {
    const m = new Mesh(MODELS.cloud(i + 1), puff);
    m.position.set(x, y, i * 30);
    m.scale.setScalar(big * 1.35);
    sky.add(m);
  });
  out.clouds = shoot(sky, 1080, 130, 1300, 0.78);
  return out;
};
