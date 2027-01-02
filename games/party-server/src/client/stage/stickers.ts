// The moves as little pictures: the coach itself, in the song's costume, caught in each pose and cut
// out with a white edge like a sticker. The TV shows the move that's on as a strip of them, and the
// next one coming, so nobody has to read. Drawn by the stage's own graphics chip while a song gets
// ready, one at a time between frames.
import { AmbientLight, Color, DirectionalLight, NoToneMapping, OrthographicCamera, SRGBColorSpace, Scene, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { poseOf } from "../coach/moves";
import { exaggerate } from "../coach/pose";
import { faceOf, styleOf } from "../coach/style";
import { gripsOf } from "./hands";
import { momentOf, momentsOf } from "./moments";
import type { Teacher } from "./teacher";
import type { Wardrobe } from "./wardrobe";

/** A sticker's size as drawn (px), and the room it shows (m). */
const W = 232;
const H = 264;
const TALL = 2.36;

export class Stickers {
  private readonly scene = new Scene();
  private readonly cam = new OrthographicCamera((-TALL * W) / H / 2, (TALL * W) / H / 2, TALL / 2, -TALL / 2, 0.1, 20);
  private readonly target = new WebGLRenderTarget(W, H, { type: UnsignedByteType, samples: 4, colorSpace: SRGBColorSpace });
  /** whoever teaches this song, dressed for it; null while the suit's on its way */
  private dancer: Teacher | null = null;
  private song: string | null | undefined;
  private queue: { key: string; move: string; at: number }[] = [];
  private busy = false;
  private readonly made = new Map<string, HTMLCanvasElement>();
  onReady: (() => void) | null = null;
  /** the checks draw in software, where waiting for the picture takes ten seconds: all of them at once instead */
  atOnce = false;

  constructor(
    private readonly r: WebGLRenderer,
    private readonly wardrobe: Wardrobe,
    env: Texture | null,
  ) {
    this.scene.environment = env;
    this.scene.environmentIntensity = 1.0;
    this.scene.add(new AmbientLight("#ffffff", 0.32));
    const key = new DirectionalLight("#fff6ea", 1.6);
    key.position.set(-2, 4, 6);
    this.scene.add(key);
    this.cam.position.set(0, 1.32, 8);
    this.cam.lookAt(0, 1.04, 0);
  }

  private key = (move: string, at: number) => `${this.song ?? ""}|${move}|${at}`;

  /** This song's (null: the practice dances') moves, please. */
  want(song: string | null, moves: readonly string[]) {
    if (song !== this.song) {
      this.song = song;
      this.queue = [];
      this.dress(song);
    }
    for (const move of moves)
      for (const at of momentsOf(move)) {
        const key = this.key(move, at);
        if (!this.made.has(key) && !this.queue.some((q) => q.key === key)) this.queue.push({ key, move, at });
      }
  }

  private dress(song: string | null) {
    if (this.dancer) {
      this.scene.remove(this.dancer.mesh);
      this.dancer.dispose();
      this.dancer = null;
    }
    this.dancer = this.wardrobe.dressed(song);
    if (!this.dancer) return this.wardrobe.want(song);
    this.dancer.cutOut = true;
    this.dancer.mesh.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    this.scene.add(this.dancer.mesh);
  }

  /** Start on the shader the pictures want (World.prime says why). */
  prime() {
    this.dress(null);
    const { r } = this;
    const tone = r.toneMapping;
    r.toneMapping = NoToneMapping;
    r.setRenderTarget(this.target);
    r.compile(this.scene, this.cam);
    r.setRenderTarget(null);
    r.toneMapping = tone;
  }

  /** The four beats of a move that have one (moments.ts), and the one to show when there's room for one. */
  readonly moments = momentsOf;
  readonly moment = momentOf;

  /** A pose's sticker, or null while it's still to be drawn. */
  get(move: string, at: number): HTMLCanvasElement | null {
    return this.made.get(this.key(move, at)) ?? null;
  }

  get waiting(): number {
    return this.queue.length + (this.busy ? 1 : 0);
  }

  /** Draw the next one, if there is one: between frames, never two at once. */
  tick() {
    if (this.busy) return;
    if (!this.dancer) {
      if (!this.queue.length || !this.wardrobe.has(this.song ?? null)) return;
      this.dress(this.song ?? null);
      if (!this.dancer) return;
    }
    if (this.atOnce) {
      if (!this.queue.length) return;
      for (let job = this.queue.shift(); job; job = this.queue.shift()) {
        this.draw(job);
        const px = new Uint8Array(W * H * 4);
        this.r.setRenderTarget(this.target);
        this.r.readRenderTargetPixels(this.target, 0, 0, W, H, px);
        this.r.setRenderTarget(null);
        this.made.set(job.key, cutOut(px));
      }
      this.onReady?.();
      return;
    }
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;
    this.draw(job);
    const px = new Uint8Array(W * H * 4);
    this.r
      .readRenderTargetPixelsAsync(this.target, 0, 0, W, H, px)
      .then(() => {
        this.made.set(job.key, cutOut(px));
        // (a room that has danced everything: the oldest go)
        while (this.made.size > 260) this.made.delete(this.made.keys().next().value as string);
      })
      .catch(() => {})
      .finally(() => {
        this.busy = false;
        this.onReady?.();
      });
  }

  private draw(job: { move: string; at: number }) {
    if (!this.dancer) return;
    const d = this.dancer;
    const st = styleOf(this.song);
    const doing = { kind: "move", id: job.move } as const;
    // (a move that crosses the floor: caught in the middle of its picture)
    const pose = exaggerate(poseOf(doing, job.at, 0), st.big);
    d.setFace(faceOf(job.move, job.at) ?? st.face);
    d.setHands(...gripsOf(doing, job.at));
    d.bones.still();
    d.frame({ ...pose, rx: 0, rz: 0, px: pose.px * 0.5 }, 0);
    d.rim(WHITE, WHITE, 0.15);
    const { r } = this;
    const tone = r.toneMapping;
    const auto = r.shadowMap.autoUpdate;
    r.toneMapping = NoToneMapping;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.target);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
    r.setClearColor("#0e0c22", 1);
    r.toneMapping = tone;
    r.shadowMap.autoUpdate = auto;
  }

  dispose() {
    this.queue = [];
    this.dancer?.dispose();
    this.target.dispose();
    this.made.clear();
  }
}
const WHITE = new Color("#ffffff");

/** The picture, right way up, with a white edge round it. */
function cutOut(px: Uint8Array): HTMLCanvasElement {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return [c, c.getContext("2d")!] as const;
  };
  const [pic, g] = make();
  const img = g.createImageData(W, H);
  const enc = (v: number) => {
    const x = v / 255;
    return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
  };
  TABLE ??= Uint8Array.from({ length: 256 }, (_, v) => enc(v));
  for (let y = 0; y < H; y++) {
    const from = (H - 1 - y) * W * 4;
    for (let x = 0; x < W * 4; x += 4) {
      const a = px[from + x + 3]!;
      const o = y * W * 4 + x;
      // (drawn over nothing, a half-covered edge is darkened by it: lifted back)
      const k = a ? 255 / a : 0;
      for (let c = 0; c < 3; c++) img.data[o + c] = TABLE[Math.min(255, Math.round(px[from + x + c]! * k))]!;
      img.data[o + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
  const [mask, m] = make();
  m.drawImage(pic, 0, 0);
  m.globalCompositeOperation = "source-in";
  m.fillStyle = "#ffffff";
  m.fillRect(0, 0, W, H);
  const [out, o] = make();
  const R = 5.5;
  for (let i = 0; i < 20; i++) o.drawImage(mask, Math.cos((i / 20) * Math.PI * 2) * R, Math.sin((i / 20) * Math.PI * 2) * R);
  o.drawImage(pic, 0, 0);
  return out;
}
let TABLE: Uint8Array | null = null;
