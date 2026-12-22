/**
 * The maker's choices, each shown on your own toy: your face under every hat, your hair with every
 * coat. Drawn from the small versions of the parts, with the stage's own renderer.
 */
import { CanvasTexture, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, type IUniform, type MeshPhysicalMaterial, type Texture } from "three";
import type { Toy } from "../../shared/toy";
import { drawFace, type Mood } from "./face";
import { here, load, type Item } from "./load";
import { headUniforms, painted, swinging, vinyl } from "./look";
import { PARTS } from "./parts";
import { colorOf, HOLDS, surface } from "./colors";

export type Shelf = "hair" | "wear" | "tops" | "specs" | "beards";
const LO: Record<Shelf, string> = { hair: PARTS.hairLo, wear: PARTS.wearLo, tops: PARTS.topsLo, specs: PARTS.specsLo, beards: PARTS.beardsLo };
/** everything a shelf's pictures need, from the network once */
export const stock = (shelf: Shelf) => Promise.all([load(PARTS.base), load(LO[shelf]), load(PARTS.hairLo), ...(shelf === "wear" ? [] : [load(PARTS.topsLo), load(PARTS.specsLo), load(PARTS.beardsLo)])]);

const VIEW = { head: { y: 1.47, d: 5.0, pitch: 6 }, body: { y: 0.58, d: 3.75, pitch: 8 } } as const;

export class Mini {
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(24, 1, 0.1, 40);
  private readonly heads = headUniforms();
  private readonly g: CanvasRenderingContext2D;
  readonly face: IUniform<Texture>;
  private readonly made: MeshPhysicalMaterial[] = [];
  private readonly holder = new Group();

  constructor(env: Texture) {
    this.scene.environment = env;
    const key = new DirectionalLight("#fff1e2", 2.7);
    key.position.set(-1.8, 5, 4.2);
    const pink = new DirectionalLight("#ff5fa2", 1.5);
    pink.position.set(-4, 2, -3);
    const cyan = new DirectionalLight("#31b9ff", 1.5);
    cyan.position.set(4, 2.2, -3);
    this.scene.add(key, pink, cyan, this.holder);
    const c = document.createElement("canvas");
    c.width = c.height = 384;
    this.g = c.getContext("2d")!;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    this.face = { value: t };
  }

  /** the face every picture in this lot wears */
  paint(toy: Toy) {
    drawFace(this.g, { toy, mood: {}, blink: 0, lookX: 0, lookY: 0, open: 0 });
    this.face.value.needsUpdate = true;
  }

  /** a face in the middle of doing something */
  paintAs(toy: Toy, o: { mood: Mood; lookX: number; lookY: number; open: number }) {
    drawFace(this.g, { toy, mood: o.mood, blink: 0, lookX: o.lookX, lookY: o.lookY, open: o.open });
    this.face.value.needsUpdate = true;
  }

  look(view: keyof typeof VIEW, yaw = -24, lift = 0) {
    const v = VIEW[view];
    const a = (v.pitch * Math.PI) / 180;
    this.cam.position.set(0, v.y + lift + v.d * Math.sin(a), v.d * Math.cos(a) + lift * 1.6);
    this.cam.lookAt(0, v.y + lift, 0);
    this.holder.rotation.y = (-yaw * Math.PI) / 180;
  }

  dress(toy: Toy, body: boolean) {
    this.clear();
    const add = (item: Item | undefined, kind: Shelf | "base", only?: (slot: string) => boolean, y = 0) => {
      for (const p of item?.parts ?? []) {
        if (only && !only(p.slot)) continue;
        const m = vinyl(surface(p.slot), colorOf(toy, kind === "base" ? "wear" : kind, p.slot));
        if (p.slot === "head") painted(m, this.face);
        else if (kind === "hair" || kind === "tops") swinging(m, this.heads, kind === "hair");
        this.made.push(m);
        const mesh = new Mesh(p.geo, m);
        mesh.position.y = y;
        this.holder.add(mesh);
      }
    };
    const find = (shelf: Shelf, id: string) => (id === "none" ? undefined : here(LO[shelf])?.find((x) => x.id === id));
    const hair = find("hair", toy.hair);
    const top = find("tops", toy.top);
    const a = ((top?.clip?.deg ?? 0) * Math.PI) / 180;
    this.heads.uClip.value.set(HOLDS.has(toy.top) ? (top?.clip?.y ?? 99) : 99, Math.cos(a), Math.sin(a));
    add(here(PARTS.base)?.[0], "base", (slot) => slot === "head" || body);
    add(hair, "hair");
    if (body) add(find("wear", toy.wear), "wear");
    add(top, "tops", undefined, top?.sit ? Math.max(0, (hair?.top ?? 1.94) - 1.985) * top.sit : 0);
    add(find("specs", toy.specs), "specs");
    add(find("beards", toy.beard), "beards");
  }

  private clear() {
    this.holder.clear();
    for (const m of this.made) m.dispose();
    this.made.length = 0;
  }
  dispose() {
    this.clear();
    this.face.value.dispose();
  }
}
