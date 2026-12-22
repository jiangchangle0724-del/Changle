// The two decks, real ones lying on the table by the board (journey cards and postcards), and the card
// drawn from one: it comes off the top of its pile, turns over on its way up to the viewer, is held
// there a moment to be read, and goes: down toward the play window (this phone's team's own card: the
// page's card is there as it lands, ui/Moments.tsx CardFace), or back onto its pile (another team's).
// What the card says is written on it here (the page tells the layer: its deck, title and text, in the
// page's language); the page's own card stays the one to read at leisure and to act on.
import { BoxGeometry, CanvasTexture, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "three";
import { CARD_DRAW } from "./beats";

export type Deck = "journey" | "postcard";
/** A card (board units: some 8.6 by 5.9 cm, a postcard to the travelers' scale). */
export const CARD = { w: 144, h: 98 };
/** How the card is held: in the middle of the part of the canvas the page leaves free (a touch above it:
 * `up`, of the canvas), this wide (of that part; no wider than `most` px, nor so wide that it's taller
 * than `tall` of it), `near` of the way from the eye to the board. */
const HOLD = { wide: 0.7, wideOther: 0.58, wideFar: 0.6, most: 330, tall: 0.84, up: 0.02, near: 0.5 };
/** The part of the canvas nothing of the page is over (CSS px): its middle, and how big it is. */
export interface FreePart {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawIn {
  /** The draw (the card's feed id): another key is another draw. */
  key: number;
  deck: Deck;
  /** Ms since it began. */
  t: number;
  /** The deck's name, the card's title and what it says, in the page's language. */
  label: string;
  title: string;
  text: string;
  /** This phone's team's own (it goes down to the play window), or another team's (back to its pile). */
  mine: boolean;
  /** Whose card it is, written at the end of its strip: the team's letter on its colour, and its name. */
  who?: { letter: string; name: string; color: string };
  /** The big screen's: held up bigger, for a room to read from across it, and longer (CARD_DRAW.far),
   * or till `back` (ms since it began) if the page wants it back on its pile sooner (the next throw). */
  far?: boolean;
  back?: number;
}

export interface CardColors {
  /** A card's face and what's printed on it (the game's printed paper and its ink: a boarding pass's). */
  paper: string;
  ink: string;
  /** The game's own colour (the postcards' backs, and the strip across their faces) and what's written on it. */
  accent: string;
  onAccent: string;
  /** The page's faces: the display one for a title, the one text is set in, the strip's typewriter. */
  display: string;
  text: string;
  mono: string;
}

/** What the layer's camera says each frame. */
export interface CamNow {
  eye: Vector3;
  /** The camera's own matrix (its axes, scaled). */
  world: Matrix4;
  /** The canvas (CSS px). */
  w: number;
  h: number;
  /** A point in the room on the line of sight through a place on the canvas (0 to 1 across and down). */
  through(fx: number, fy: number, out: Vector3): Vector3;
  /** How many px a board unit shows as, at a point in the room. */
  px(p: Vector3): number;
}

const GOLD = "#d9b86a";
const CREAM = "#f4efe2";
const NIGHT = "#1d2452";
/** Px of a card's picture to a board unit: its back, and its face (read up close). */
const BACK_PX = 3;
const FACE_PX = 6;

function sheet(w: number, h: number): { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: CanvasTexture } {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return { cv, g: cv.getContext("2d")!, tex };
}

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** A deck's back. Journey cards: a compass rose in gold on the night's blue. Postcards: the game's own
 * colour, written on as a postcard is (a stamp, a postmark's waves, lines for the address). `square`:
 * for the top of a pile (a card in the air has round corners, cut out of its picture). */
function backOf(deck: Deck, c: CardColors, square: boolean): CanvasTexture {
  const W = CARD.w * BACK_PX;
  const H = CARD.h * BACK_PX;
  const { g, tex } = sheet(W, H);
  g.fillStyle = CREAM;
  if (square) g.fillRect(0, 0, W, H);
  else {
    rounded(g, 0, 0, W, H, 20);
    g.fill();
  }
  if (deck === "journey") {
    g.fillStyle = NIGHT;
    rounded(g, 12, 12, W - 24, H - 24, 12);
    g.fill();
    g.strokeStyle = GOLD;
    g.fillStyle = GOLD;
    g.lineWidth = 2.5;
    rounded(g, 24, 24, W - 48, H - 48, 6);
    g.stroke();
    g.save();
    g.translate(W / 2, H / 2);
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.moveTo(0, long ? -96 : -56);
      g.lineTo(12, 0);
      g.lineTo(-12, 0);
      g.closePath();
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 68, 0, 6.283);
    g.stroke();
    g.restore();
  } else {
    g.fillStyle = c.accent;
    rounded(g, 12, 12, W - 24, H - 24, 12);
    g.fill();
    // (a shade deeper than the page's: in the room's sun the colour as it is comes out pale)
    g.fillStyle = "rgba(60, 10, 20, 0.2)";
    g.fill();
    g.strokeStyle = CREAM;
    g.fillStyle = CREAM;
    g.lineWidth = 2.5;
    // (the line down the middle of a postcard's back, the address's lines, the stamp)
    g.beginPath();
    g.moveTo(W * 0.56, 40);
    g.lineTo(W * 0.56, H - 40);
    g.stroke();
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(W * 0.62, H * 0.56 + i * 34);
      g.lineTo(W - 44, H * 0.56 + i * 34);
      g.stroke();
    }
    g.setLineDash([7, 5]);
    g.strokeRect(W - 118, 34, 76, 92);
    g.setLineDash([]);
    g.globalAlpha = 0.9;
    g.fillRect(W - 108, 44, 56, 72);
    g.globalAlpha = 1;
    // (the postmark: a ring and its waves)
    g.beginPath();
    g.arc(W * 0.3, H * 0.5, 62, 0, 6.283);
    g.stroke();
    g.beginPath();
    g.arc(W * 0.3, H * 0.5, 46, 0, 6.283);
    g.stroke();
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      for (let x = 0; x <= 150; x += 6) {
        const y = H * 0.5 + i * 22 + Math.sin(x / 12) * 6;
        if (x) g.lineTo(W * 0.3 + 40 + x, y);
        else g.moveTo(W * 0.3 + 40 + x, y);
      }
      g.stroke();
    }
  }
  return tex;
}

/** Text broken into lines no wider than `max`: Chinese breaks between any two characters, other words
 * at their spaces; a closing mark never starts a line. */
export function wrap(measure: (s: string) => number, text: string, max: number): string[] {
  const out: string[] = [];
  // (Chinese, its punctuation and the full-width forms, each a piece of its own; other words whole)
  const han = "\\u2e80-\\u9fff\\u3000-\\u303f\\uff00-\\uffef";
  const tokens = text.match(new RegExp(`[${han}]|[^\\s${han}]+|\\s+`, "g")) ?? [];
  let line = "";
  for (const tk of tokens) {
    if (/^\s+$/.test(tk)) {
      if (line) line += " ";
      continue;
    }
    // (a comma, a full stop and their like, Chinese and English, and what closes a bracket or a quote)
    const closing = /^[\uff0c\u3002\uff01\uff1f\uff1b\uff1a\u3001\uff09\u300b\u300d\u300f\u201d\u2019,.!?;:)]/.test(tk);
    if (line.trim() && !closing && measure(line + tk) > max) {
      out.push(line.trimEnd());
      line = tk;
    } else line += tk;
  }
  if (line.trim()) out.push(line.trimEnd());
  return out;
}

/** A card's face, written afresh for each draw: the deck's name on a strip across the top, the card's
 * title, what it says (the page's .card-front, to be read from a hand's length). */
function faceOf(c: CardColors) {
  const W = CARD.w * FACE_PX;
  const H = CARD.h * FACE_PX;
  const { g, tex } = sheet(W, H);
  const pad = 56;
  const write = (d: DrawIn) => {
    g.clearRect(0, 0, W, H);
    g.save();
    rounded(g, 0, 0, W, H, 40);
    g.clip();
    g.fillStyle = c.paper;
    g.fillRect(0, 0, W, H);
    // The strip: the deck's name, in the deck's own colours (its back's).
    g.fillStyle = d.deck === "journey" ? NIGHT : c.accent;
    g.fillRect(0, 0, W, 92);
    g.fillStyle = d.deck === "journey" ? GOLD : c.onAccent;
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.font = `700 32px ${c.mono}`;
    let x = pad;
    for (const ch of d.label.toUpperCase()) {
      g.fillText(ch, x, 49);
      x += g.measureText(ch).width + 7;
    }
    // (whose it is: the team's letter on its colour at the strip's end, its name before it, cut short
    // if it wouldn't fit beside the deck's name)
    if (d.who) {
      const cx = W - pad - 22;
      g.fillStyle = d.who.color;
      g.beginPath();
      g.arc(cx, 46, 27, 0, 6.283);
      g.fill();
      g.fillStyle = "#f7f1e1";
      g.textAlign = "center";
      g.font = `800 32px ${c.text}`;
      g.fillText(d.who.letter, cx, 48);
      g.textAlign = "right";
      g.font = `600 30px ${c.text}`;
      g.fillStyle = d.deck === "journey" ? "#f4efe2" : c.onAccent;
      let name = d.who.name;
      const room = cx - 27 - 16 - (x + 24);
      while (name.length > 1 && g.measureText(name).width > room) name = `${name.slice(0, -2)}…`;
      if (room > 60) g.fillText(name, cx - 27 - 16, 48);
      g.textAlign = "left";
    }
    g.restore();
    // (a line round it, inside its edge: dashed on a postcard, as the page's)
    g.strokeStyle = c.ink;
    g.globalAlpha = 0.55;
    g.lineWidth = 4;
    if (d.deck === "postcard") g.setLineDash([22, 14]);
    rounded(g, 20, 112, W - 40, H - 132, 22);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    // The title, as big as fits on a line (two lines if it must), then the text in what room is left.
    g.fillStyle = c.ink;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    const wide = W - pad * 2;
    let size = 84;
    let title: string[] = [d.title];
    for (; size >= 56; size -= 4) {
      g.font = `800 ${size}px ${c.display}`;
      if (g.measureText(d.title).width <= wide) break;
    }
    if (g.measureText(d.title).width > wide) title = wrap((s) => g.measureText(s).width, d.title, wide).slice(0, 2);
    let y = 92 + 46 + size * 0.86;
    for (const line of title) {
      g.fillText(line, pad, y);
      y += size * 1.04;
    }
    y += 6;
    const room = H - 44 - (y - size * 0.3);
    let body = 46;
    let lines: string[] = [];
    for (; body >= 30; body -= 2) {
      g.font = `500 ${body}px ${c.text}`;
      lines = wrap((s) => g.measureText(s).width, d.text, wide);
      if (lines.length * body * 1.36 <= room) break;
    }
    const most = Math.max(1, Math.floor(room / (body * 1.36)));
    if (lines.length > most) {
      lines = lines.slice(0, most);
      lines[most - 1] = `${lines[most - 1].replace(/.$/, "")}…`;
    }
    for (const line of lines) {
      g.fillText(line, pad, y + body * 0.36);
      y += body * 1.36;
    }
    g.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  return { tex, write, fonts: [`800 84px ${c.display}`, `500 46px ${c.text}`, `700 32px ${c.mono}`] };
}

/** The dark a held card stands out against: a soft shadow all round it, a little lower than it. */
function shadeOf(): CanvasTexture {
  const W = 256;
  const H = 192;
  const { g, tex } = sheet(W, H);
  // (only the shadow of a shape drawn off the picture is in it: soft on every browser)
  g.shadowColor = "rgba(4, 6, 20, 0.95)";
  g.shadowBlur = 30;
  g.shadowOffsetX = W * 2;
  g.fillStyle = "#000";
  rounded(g, 50 - W * 2, 44, W - 100, H - 88, 14);
  g.fill();
  return tex;
}

/** A pile of cards lying on the table: a block of them, and a few on top not quite square. `top`: where
 * its top card lies. */
function pile(back: CanvasTexture, high: number, loose: number): { all: Group; top: Object3D } {
  const all = new Group();
  const edge = new MeshStandardMaterial({ color: "#e9e3d3", roughness: 0.7 });
  const face = new MeshStandardMaterial({ map: back, roughness: 0.55 });
  const slab = (h: number) => {
    const m = new Mesh(new BoxGeometry(CARD.w, h, CARD.h), [edge, edge, face, edge, edge, edge]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const block = slab(high);
  block.position.y = high / 2;
  all.add(block);
  let y = high;
  for (let i = 0; i < loose; i++) {
    const card = slab(1.6);
    card.position.y = y + 0.8;
    card.rotation.y = ((((i + 1) * 37) % 11) - 5) * 0.012;
    all.add(card);
    y += 1.6;
  }
  const top = new Object3D();
  top.position.y = y + 0.6;
  all.add(top);
  return { all, top };
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const V = new Vector3();
const V2 = new Vector3();
const X = new Vector3();
const Y = new Vector3();
const Z = new Vector3();
const M = new Matrix4();
const QT = new Quaternion();
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
/** Lying on its pile: its back up, its long side along the pile's. */
const LYING = new Quaternion().setFromAxisAngle(RIGHT, Math.PI / 2);

export class Cards {
  /** The piles: they lie on the table (the room's own things: world3d/main.ts puts them among them). */
  root = new Group();
  /** The card in the air (in the room itself: its way is to the viewer, wherever the table has turned). */
  card = new Group();
  private piles: Record<Deck, { all: Group; top: Object3D }>;
  private backs: Record<Deck, CanvasTexture>;
  private face: ReturnType<typeof faceOf>;
  private front: Mesh;
  private rear: Mesh;
  private shade: Mesh;
  private key: number | null = null;
  private deck: Deck = "journey";
  private phase: "lift" | "up" | "held" | "out" | null = null;
  private p0 = new Vector3();
  private q0 = new Quaternion();
  private p1 = new Vector3();
  private q1 = new Quaternion();

  /** `R`: the board's radius; the piles lie off its two near corners, where a phone's frame shows table:
   * the journey cards on the right, the postcards on the left. */
  constructor(R: number, c: CardColors) {
    this.piles = { journey: pile(backOf("journey", c, true), 26, 4), postcard: pile(backOf("postcard", c, true), 15, 3) };
    this.piles.journey.all.position.set(R - 92, 0, R + 4);
    this.piles.journey.all.rotation.y = -0.46;
    this.piles.postcard.all.position.set(-R + 92, 0, R + 4);
    this.piles.postcard.all.rotation.y = 0.46;
    this.root.add(this.piles.journey.all, this.piles.postcard.all);
    this.backs = { journey: backOf("journey", c, false), postcard: backOf("postcard", c, false) };
    this.face = faceOf(c);
    const flat = new PlaneGeometry(CARD.w, CARD.h);
    // (the face is printed matter to be read at any hour of the room's day: its own colours, a touch
    // under full so it sits in the picture, not the room's light on it)
    // (drawn with what's see-through, after it, though nothing of the card is: a throw's sum, a sign
    // drawn over everything, mustn't be drawn over a card held up in front of it)
    this.front = new Mesh(flat, new MeshBasicMaterial({ map: this.face.tex, color: "#f2f0ec", alphaTest: 0.5, toneMapped: false, transparent: true }));
    this.rear = new Mesh(flat, new MeshStandardMaterial({ map: this.backs.journey, roughness: 0.55, alphaTest: 0.5, transparent: true }));
    this.front.renderOrder = this.rear.renderOrder = 40;
    this.rear.rotation.y = Math.PI;
    this.front.position.z = 0.4;
    this.rear.position.z = -0.4;
    for (const m of [this.front, this.rear]) m.castShadow = true;
    // (seen from in front only, behind the card: held up over the board, the card stands out)
    this.shade = new Mesh(new PlaneGeometry(CARD.w * 1.64, CARD.h * 1.82), new MeshBasicMaterial({ map: shadeOf(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    this.shade.position.set(0, -CARD.h * 0.07, -3);
    this.shade.renderOrder = 39;
    this.card.add(this.front, this.rear, this.shade);
    this.card.visible = false;
    try {
      for (const f of this.face.fonts) void document.fonts?.load(f).catch(() => {});
    } catch {
      // (no font loading here: written in whatever the browser has)
    }
  }

  /** A frame. `d`: the draw in play (null: none). `part`: what's free of the canvas (all of it, if not said). */
  update(d: DrawIn | null, cam: CamNow, part?: FreePart): void {
    // (till when it's held, and when it's gone: the big screen's as long as the page says)
    const hold = d ? (d.far ? Math.max(CARD_DRAW.up, Math.min(CARD_DRAW.far, d.back ?? CARD_DRAW.far)) : d.mine ? CARD_DRAW.mine : CARD_DRAW.other) : 0;
    const end = d ? (d.far ? hold + CARD_DRAW.farBack : d.mine ? CARD_DRAW.mineOut : CARD_DRAW.otherOut) : 0;
    if (!d || d.t >= end || d.t < 0) {
      this.card.visible = false;
      this.phase = null;
      if (!d) this.key = null;
      return;
    }
    if (d.key !== this.key || d.deck !== this.deck) {
      this.key = d.key;
      this.deck = d.deck;
      this.face.write(d);
      (this.rear.material as MeshStandardMaterial).map = this.backs[d.deck];
      // (written in the faces the page has by now: if this card's own letters bring more of them in,
      // the Chinese heading face comes a few letters at a time, it's written again once they're here)
      const key = d.key;
      try {
        void Promise.all([document.fonts?.load(this.face.fonts[0], d.title), document.fonts?.load(this.face.fonts[1], d.text)])
          .then((got) => {
            if (this.key === key && got.some((f) => f?.length)) this.face.write(d);
          })
          .catch(() => {});
      } catch {
        // (no font loading here)
      }
    }
    // Where it starts: on top of its pile, as the table lies now.
    const top = this.piles[d.deck].top;
    top.updateWorldMatrix(true, false);
    top.getWorldPosition(this.p0);
    top.getWorldQuaternion(this.q0).multiply(LYING);
    // Where it's held: in front of the viewer, facing them squarely (tipped a touch, as a held card
    // is), as wide on the screen as said, well above everything on the board.
    const free = part ?? { x: cam.w / 2, y: cam.h / 2, w: cam.w, h: cam.h };
    const across = free.x / Math.max(1, cam.w);
    cam.through(across, Math.max(0.2, free.y / Math.max(1, cam.h) - HOLD.up), V);
    V.sub(cam.eye).normalize();
    const far = V.y < -1e-3 ? -cam.eye.y / V.y : 1000;
    this.p1.copy(cam.eye).addScaledVector(V, far * HOLD.near);
    X.setFromMatrixColumn(cam.world, 0).normalize();
    Y.setFromMatrixColumn(cam.world, 1).normalize();
    Z.setFromMatrixColumn(cam.world, 2).normalize();
    this.q1.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(QT.setFromAxisAngle(RIGHT, -0.1));
    // (the big screen's as wide as its share of what's free, however big the screen: read from across a room)
    const wide = Math.min(d.far ? Infinity : HOLD.most, free.w * (d.far ? HOLD.wideFar : d.mine ? HOLD.wide : HOLD.wideOther), (free.h * HOLD.tall * CARD.w) / CARD.h);
    const big = wide / (CARD.w * Math.max(1e-6, cam.px(this.p1)));
    const g = this.card;
    g.visible = true;
    let up = 0;
    if (d.t < CARD_DRAW.lift) {
      // Off the pile: straight up a little, its near edge first.
      const k = d.t / CARD_DRAW.lift;
      this.phase = "lift";
      g.position.copy(this.p0).addScaledVector(UP, 30 * k * (2 - k));
      g.quaternion.copy(this.q0).multiply(QT.setFromAxisAngle(RIGHT, -0.3 * k));
      g.scale.setScalar(1);
    } else if (d.t < CARD_DRAW.up || (!d.mine && d.t >= hold)) {
      // Up to the viewer, turning over as it comes; another team's goes back the same way.
      const back = d.t >= hold;
      const k = back ? 1 - clamp01((d.t - hold) / (end - hold)) : clamp01((d.t - CARD_DRAW.lift) / (CARD_DRAW.up - CARD_DRAW.lift));
      const e = smooth(k);
      this.phase = back ? "out" : "up";
      up = e;
      V.copy(this.p0).addScaledVector(UP, 30);
      g.position.lerpVectors(V, this.p1, e);
      g.quaternion.copy(this.q0).multiply(QT.setFromAxisAngle(RIGHT, -0.3)).slerp(this.q1, e);
      g.scale.setScalar(1 + (big - 1) * e);
    } else if (d.t < hold) {
      // Held to be read: all but still.
      const s = (d.t - CARD_DRAW.up) / 1000;
      this.phase = "held";
      up = 1;
      g.position.copy(this.p1).addScaledVector(Y, Math.sin(s * 2.6) * 2.2 * big);
      g.quaternion.copy(this.q1).multiply(QT.setFromAxisAngle(UP, Math.sin(s * 2.1) * 0.03));
      g.scale.setScalar(big);
    } else {
      // This phone's own: down out of the frame, toward the play window, tipping away.
      const k = clamp01((d.t - hold) / (end - hold));
      const e = k * k;
      this.phase = "out";
      up = 1 - k;
      cam.through(across, 1.32, V2);
      V2.sub(cam.eye).normalize();
      V.copy(cam.eye).addScaledVector(V2, far * HOLD.near);
      g.position.lerpVectors(this.p1, V, e);
      g.quaternion.copy(this.q1).multiply(QT.setFromAxisAngle(RIGHT, 0.85 * e));
      g.scale.setScalar(big * (1 - 0.4 * e));
    }
    (this.shade.material as MeshBasicMaterial).opacity = 0.62 * up * up;
  }

  /** A card in the air: the scene isn't at rest. */
  get moving(): boolean {
    return this.card.visible;
  }

  /** For tests: the card in the air (null: none): its deck, where it is in its draw, how squarely its
   * face is to the viewer (1: full on; -1: its back), and how wide it shows (px). */
  debug(cam: CamNow): { deck: Deck; phase: string; facing: number; wide: number; y: number } | null {
    if (!this.card.visible || !this.phase) return null;
    const normal = V.set(0, 0, 1).applyQuaternion(this.card.quaternion);
    const toEye = V2.copy(cam.eye).sub(this.card.position).normalize();
    return { deck: this.deck, phase: this.phase, facing: +normal.dot(toEye).toFixed(3), wide: Math.round(CARD.w * this.card.scale.x * cam.px(this.card.position)), y: Math.round(this.card.position.y) };
  }
}
