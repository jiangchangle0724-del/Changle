/**
 * The phone as a mirror and a judge (手机当裁判, 摄像头裁判): stood up in front of everyone, or held
 * by someone, with the back camera. One small model runs on this phone and finds everyone's outlines
 * (MediaPipe's selfie segmenter, 250 KB). camjudge.ts says who moved during the hold; here whoever did
 * is boxed in red with 动了, and the end of the hold is kept as a photo. The picture itself is the club
 * (woodcam.ts): its lights on the real room while the music plays, and all of it turned to wood when
 * it stops, live, with the people as painted figures; whoever moves comes back out of the wood.
 * While everyone dances the model does no more than glance, so the phone stays cool.
 * The few seconds round each cut are kept in this page's memory for the film at the end (film/shoot.ts).
 * The picture never leaves the phone. The WebAssembly is the one 一起跳 serves from changle.ca itself
 * (/party/camera/wasm, built by games/party-server); the model is this game's own (/models/freeze/).
 * Both load the first time a camera is turned on, so neither is in the site's first download.
 */
import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { canFilm } from "../../film/can";
import { reduced } from "../../lib/anim";
import { bodiesOf, outlineJudge, torsoIn, type Box, type Look } from "./camjudge";
import { beatAt, partAt, type Tempo } from "./club/time";
import type { Clip, Shoot } from "./film/shoot";
import { makeSteady, type Shift } from "./steady";
import { makeWoodCam, type Lights, type WoodCam } from "./woodcam";

const WASM = "/party/camera/wasm";
const OUTLINES = "/models/freeze/selfie_segmenter.tflite";
/** what the model runs on, unpacked (about 3 MB on the way here) */
const ENGINE_BYTES = 11_153_617;
/** nothing more of it for this long: the connection is gone */
const STALL_MS = 15_000;

/** in WeChat's own browser: a camera there is up to WeChat */
export const WECHAT = typeof navigator !== "undefined" && /MicroMessenger/i.test(navigator.userAgent);

/** "loading": the camera, and what sees people in its picture, are on their way; "lost": the second never came (the network) */
export type CamStatus = "off" | "loading" | "denied" | "noCamera" | "failed" | "lost" | "on";

class Lost extends Error {}

/** how much of the engine is here, 0 to 1, and who wants to know */
let come = 0;
let onCome: (() => void) | null = null;

/** The engine, fetched here so the phone can say how far it's come: 3 MB is a second at home and half a minute in a basement bar. Its address in memory. */
async function fetchEngine(url: string): Promise<string> {
  const stop = new AbortController();
  let stall = 0;
  const alive = () => {
    window.clearTimeout(stall);
    stall = window.setTimeout(() => stop.abort(), STALL_MS);
  };
  alive();
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok || !r.body) throw new Error(String(r.status));
    const reader = r.body.getReader();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      parts.push(value);
      got += value.byteLength;
      const now = Math.min(0.99, got / ENGINE_BYTES);
      if (Math.floor(now * 100) === Math.floor(come * 100)) continue;
      come = now;
      onCome?.();
    }
    return URL.createObjectURL(new Blob(parts, { type: "application/wasm" }));
  } catch (e) {
    throw new Lost(String(e));
  } finally {
    window.clearTimeout(stall);
  }
}

let model: Promise<ImageSegmenter> | null = null;
function loadModel(): Promise<ImageSegmenter> {
  model ??= (async () => {
    come = 0;
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM);
    const engine = await fetchEngine(files.wasmBinaryPath.toString());
    const make = (delegate: "GPU" | "CPU") =>
      ImageSegmenter.createFromOptions({ ...files, wasmBinaryPath: engine }, { baseOptions: { modelAssetPath: OUTLINES, delegate }, runningMode: "VIDEO", outputConfidenceMasks: true, outputCategoryMask: false });
    try {
      return await make("GPU").catch(() => make("CPU"));
    } finally {
      URL.revokeObjectURL(engine);
    }
  })();
  model.catch(() => {
    model = null;
  });
  return model;
}

/** the model looks at a picture this wide (or high, on its side): all it needs, and quicker than the camera's own */
const LOOK = 480;
/** the outlines are kept this many points across; the room behind, for how far the phone has slid */
const LINES_W = 240;
const ROOM_W = 96;
/** how often the outlines are looked for: through the hold, while the phone is being set up (they glow then), and while everyone dances (only whether anyone is there) */
const HOLD_MS = 66;
const AIM_MS = 130;
const IDLE_MS = 900;
/** the glowing outlines go out this long after the first beat */
const GLOW_MS = 500;
/** how long the wood takes to spread, and to go; and to come off somebody who moved */
const WOOD_MS = 950;
const THAW_MS = 520;
const FREE_MS = 420;
/** how long before the cut its film starts */
const BEFORE_MS = 3200;
const DARK: Lights = { show: 0, beat: 0, pulse: 0, cold: 0, power: 1, gain: 1 };
/** how bright an ordinary room is in a picture, in light and not in numbers (0 to 1) */
const ROOM_LIGHT = 0.24;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

let shared: FreezeCamera | null = null;
/**
 * The page's one camera. A phone just watching starts it in the tap that makes it the camera, while
 * it still shows the big screen's view; the game's own screen then takes over the same camera.
 */
export function freezeCamera(): FreezeCamera {
  return (shared ??= new FreezeCamera());
}

export class FreezeCamera {
  status: CamStatus = "off";
  facing: "user" | "environment" = "environment";
  /** someone has chosen which camera, with the button on the picture */
  switched = false;
  /** somebody is in the picture */
  here = false;
  /** the photo is up: the end of the hold, still */
  held = false;
  /** while it's loading: how much of what sees people is here, 0 to 1 (null: the camera itself isn't on yet) */
  get coming(): number | null {
    return this.stream ? come : null;
  }
  /** told the moment someone new is caught moving */
  onCatch: (() => void) | null = null;
  /** how many screens are using it (it stops when none is) */
  users = 0;
  /** the word on a box whose person moved */
  word = "动了";
  /** the preview: the camera's picture, what's drawn over it, the boxes, and the photo when held */
  readonly view: HTMLDivElement;

  private readonly video: HTMLVideoElement;
  private readonly ink: HTMLCanvasElement;
  private readonly shot: HTMLCanvasElement;
  private readonly small = document.createElement("canvas");
  private readonly greys = new Map<number, HTMLCanvasElement>();
  private readonly subs = new Set<() => void>();

  private stream: MediaStream | null = null;
  /** goes up each time the camera stops: a frame still on its way from before is dropped */
  private run = 0;
  private loop = 0;
  private lastVideoTime = -1;
  /** when the last picture came from the camera, how often it was helped along since, and the clock that looks after it */
  private frameAt = 0;
  private tries = 0;
  private keptAt = 0;
  private keeper = 0;

  private lines: ImageSegmenter | null = null;
  private lookedAt = 0;
  /** everyone's outline as last seen, and as drawn (a little smoothed over time), LINES_W points across */
  private who: Uint8Array<ArrayBuffer> | null = null;
  private drawn: Uint8Array<ArrayBuffer> | null = null;
  private two = new Uint8Array(0);
  /** how long people are in the picture from shoulders to hips, in its heights */
  private torso = 0.16;
  private readonly judge = outlineJudge();
  private steady: ReturnType<typeof makeSteady> | null = null;
  private slide: Shift = { x: 0, y: 0 };

  /** undefined: not tried yet; null: this phone's graphics can't */
  private wood: WoodCam | null | undefined = undefined;
  /** this round's music, for the lights (null: the picture as it is) */
  private tempo: Tempo | null = null;
  /** when the music stopped; when the wood began (0: no wood), and when the colour came back (0: not yet) */
  private cutAt = 0;
  private woodAt = 0;
  private thawAt = 0;
  private aimUntil = Infinity;
  private paint = 0;
  private paintedAt = 0;
  /** the camera has given a new frame since the last time it was drawn */
  private fresh = false;
  /** how much the room's picture is lifted for the lights, and for the model */
  private gain = 1;
  private lift = 1;
  /** a phone that can't keep up draws it smaller */
  private fine = 1;
  private slow = 0;

  /** the last round as this camera had it, for the film (null: it wasn't kept) */
  footage: Promise<Clip | null> | null = null;
  private film: Shoot | null = null;
  /** when to begin keeping it (0: this isn't a round), a little before the music is to cut */
  private rollAt = 0;

  constructor() {
    this.view = document.createElement("div");
    this.view.className = "fz-cam-view";
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "");
    this.video.setAttribute("muted", "");
    this.ink = document.createElement("canvas");
    this.shot = document.createElement("canvas");
    this.shot.className = "fz-cam-shot";
    this.view.append(this.video, this.ink, this.shot);
  }

  /** (WeChat's own browser may not have one: the button stays, and says where it works) */
  static supported(): boolean {
    return typeof navigator !== "undefined" && (!!navigator.mediaDevices?.getUserMedia || WECHAT);
  }

  /** told when the status, or what the camera has seen, changes */
  on(f: () => void) {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  }
  private tell() {
    for (const f of this.subs) f();
  }

  /* ---------------------------------------------------------------- on and off */

  /** Best inside a tap (the browser asks for the camera then). True when the camera is on. */
  async start(facing = this.facing): Promise<boolean> {
    this.facing = facing;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status = "noCamera";
      this.tell();
      return false;
    }
    this.status = "loading";
    this.aimUntil = Infinity;
    // (on its way already while the browser asks for the camera)
    onCome = () => this.tell();
    const lines = loadModel();
    lines.catch(() => {});
    this.tell();
    const run = ++this.run;
    let mine: MediaStream;
    try {
      mine = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      if (run !== this.run) return false;
      const name = (e as Error)?.name;
      this.status = name === "NotAllowedError" || name === "SecurityError" ? "denied" : "noCamera";
      this.stream = null;
      this.tell();
      return false;
    }
    if (run !== this.run) {
      // turned off again before it came
      for (const t of mine.getTracks()) t.stop();
      return false;
    }
    this.stream = mine;
    // (a call, or another app, can take the camera for good: ask for it again)
    mine.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (this.stream !== mine) return;
      this.stopStream();
      void this.start();
    });
    this.view.classList.toggle("is-mirror", facing === "user");
    this.frameAt = this.keptAt = performance.now();
    this.keeper = window.setInterval(this.keep, 400);
    // (not waited for for long: Safari may never say it plays, and `keep` sees to that)
    await Promise.race([this.attach(), new Promise((r) => window.setTimeout(r, 1500))]);
    if (this.stream !== mine) return false;
    this.next();
    this.shape();
    // the lights and the wood, if this phone's graphics can: one that can't keeps the plain picture
    if (this.wood === undefined) {
      this.wood = makeWoodCam();
      if (this.wood) {
        this.wood.canvas.className = "fz-cam-wood";
        this.video.after(this.wood.canvas);
        // (drawn once unseen: a phone gets its shaders ready at the first use, which would show at the first cut)
        const blank = document.createElement("canvas");
        blank.width = blank.height = 32;
        blank.getContext("2d");
        for (const wood of [0, 0.5]) this.wood.draw(blank, 32, 32, { lights: { ...DARK, show: 0.5, cold: 1 }, wood, thaw: 0, size: 0.16, slide: { x: 0, y: 0 }, glow: 0 });
      }
    }
    if (this.wood) this.tick();
    this.tell();
    try {
      this.lines = await lines;
    } catch (e) {
      if (this.stream !== mine) return false;
      this.stop();
      this.status = e instanceof Lost || navigator.onLine === false ? "lost" : "failed";
      this.tell();
      return false;
    }
    if (this.stream !== mine) return false;
    this.status = "on";
    this.tell();
    // (last, and only where a film could be made and handed over)
    if (!this.film && canFilm())
      void import("./film/shoot").then(
        (m) => {
          this.film = m.makeShoot();
          void this.film.prepare(this.video.videoWidth, this.video.videoHeight);
        },
        () => undefined,
      );
    return true;
  }

  /** the camera's picture into the page */
  private async attach(): Promise<void> {
    this.video.srcObject = null;
    this.video.srcObject = this.stream;
    // (refused: it plays once the page is tapped again)
    await this.video.play().catch(() => {});
  }

  /**
   * Safari now and then never shows the first picture, or shows no more of them once the phone has been put
   * away and taken up again, while the camera itself runs. No new one for a while: the page gets its stream
   * anew; still none: the camera is asked for again. Each time it's given longer.
   */
  private readonly keep = () => {
    const now = performance.now();
    // (nobody to show it to: put away, or another app has the camera)
    const away = document.hidden || now - this.keptAt > 1500 || !!this.stream?.getVideoTracks()[0]?.muted;
    this.keptAt = now;
    if (away) this.frameAt = now;
    if (now - this.frameAt < 2500 * (this.tries + 1)) return;
    this.frameAt = now;
    if (++this.tries % 3) return void this.attach();
    this.stopStream();
    void this.start();
  };

  /** The other camera (front or back). */
  async flip(): Promise<boolean> {
    this.switched = true;
    this.stopStream();
    return this.start(this.facing === "user" ? "environment" : "user");
  }

  stop(): void {
    this.stopStream();
    this.status = "off";
    this.here = false;
    this.tell();
  }

  private stopStream() {
    this.run++;
    window.clearInterval(this.keeper);
    cancelAnimationFrame(this.loop);
    cancelAnimationFrame(this.paint);
    this.judge.clear();
    this.film?.drop();
    this.rollAt = 0;
    this.who = this.drawn = null;
    this.woodAt = this.thawAt = 0;
    this.tempo = null;
    this.steady = null;
    this.held = false;
    this.view.classList.remove("is-wood", "is-lit", "is-held");
    this.ink.getContext("2d")?.clearRect(0, 0, this.ink.width, this.ink.height);
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
  }

  /** the picture's own shape (a phone turned on its side, too) */
  private shape() {
    this.view.style.setProperty("--cam-ar", String((this.video.videoWidth || 3) / (this.video.videoHeight || 4)));
  }

  /* ---------------------------------------------------------------- a round */

  /** Back to the live picture, with nobody caught: the colour comes back. `tempo`: the round's music, for the lights; `stop`: when it's going to cut (performance.now ms). */
  live(tempo: Tempo | null = null, stop = 0) {
    this.judge.clear();
    this.steady = null;
    this.held = false;
    this.tempo = tempo;
    this.footage = null;
    this.film?.drop();
    this.rollAt = tempo && stop ? stop - BEFORE_MS : 0;
    if (this.rollAt && this.video.videoWidth) void this.film?.prepare(this.video.videoWidth, this.video.videoHeight);
    this.aimUntil = tempo ? tempo.start + GLOW_MS : Infinity;
    this.view.classList.remove("is-held");
    this.draw();
    if (this.woodAt && !this.thawAt) this.thawAt = performance.now() - (reduced() ? THAW_MS : 0);
    this.tell();
  }

  /** the music stopped: the picture turns to wood */
  freeze() {
    if (!this.stream) return;
    this.cutAt = performance.now();
    // (with less motion asked for, all of it at once)
    this.woodAt = this.cutAt - (reduced() ? WOOD_MS : 0);
    this.thawAt = 0;
    this.lookedAt = 0;
    this.who = this.drawn = null;
    this.wood?.mask(null, 0, 0);
    this.view.classList.add("is-wood");
    // (cut before its time: what comes after is still worth keeping)
    if (this.rollAt && this.film) {
      if (!this.film.rolling && this.fine === 1) this.film.begin();
      this.film.cut(this.cutAt);
    }
  }

  /** the hold has settled: from now on, whoever moves is caught */
  arm() {
    this.held = false;
    this.view.classList.remove("is-held");
    this.judge.arm();
    this.slide = { x: 0, y: 0 };
    this.steady = null;
    if (this.video.readyState >= 2) {
      this.shrink();
      const g = this.grey(ROOM_W);
      if (g) {
        this.steady = makeSteady(g.w, g.h);
        this.steady.begin(g.grey, this.peopleIn(g.w, g.h));
      }
    }
    this.tell();
  }

  /** The hold is over: keep this moment as the photo, boxes and all. */
  hold() {
    this.judge.disarm();
    const v = this.video;
    const w = v.videoWidth || 640;
    const h = v.videoHeight || 480;
    this.shot.width = w;
    this.shot.height = h;
    const g = this.shot.getContext("2d");
    if (g && v.readyState >= 2) {
      const wood = this.wood && this.woodAt;
      if (wood) {
        this.show(true);
        this.carve(true);
      }
      // (the front camera shows as a mirror; the photo too)
      g.save();
      if (this.facing === "user") {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.drawImage(wood ? this.wood!.canvas : v, 0, 0, w, h);
      g.restore();
      this.boxes(g, w, h);
      if (this.film?.rolling) {
        const now = performance.now();
        this.film.picture(wood ? this.wood!.canvas : v, this.facing === "user", now, true);
        this.footage = this.film.end(now, { music: this.tempo, movers: this.judge.caught, around: this.around(), mirror: this.facing === "user" });
      }
    }
    this.held = true;
    this.view.classList.add("is-held");
    this.tell();
  }

  /** The photo of the last hold, as a square for the strip, round everyone in it (null before the first). */
  still(size = 720): HTMLCanvasElement | null {
    if (!this.held || !this.shot.width) return null;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const w = this.shot.width;
    const h = this.shot.height;
    const full = Math.min(w, h);
    let side = full;
    let x = w / 2;
    let y = h / 2;
    const all = this.around();
    if (all) {
      const x0 = all.x0 * w;
      const x1 = all.x1 * w;
      const y0 = all.y0 * h;
      const y1 = all.y1 * h;
      side = Math.max(full * 0.6, Math.min(full, Math.max(x1 - x0, y1 - y0) * 1.14));
      x = (x0 + x1) / 2;
      // (someone taller than the square: their feet go before their face)
      y = y1 - y0 > side ? y0 + side * 0.46 : (y0 + y1) / 2;
      if (this.facing === "user") x = w - x;
    }
    const sx = Math.max(0, Math.min(w - side, x - side / 2));
    const sy = Math.max(0, Math.min(h - side, y - side / 2));
    c.getContext("2d")!.drawImage(this.shot, sx, sy, side, side, 0, 0, size, size);
    return c;
  }

  /** how many moved (in the last hold) */
  get moved() {
    return this.judge.caught.length;
  }

  /* ---------------------------------------------------------------- the picture */

  /** The club's lights right now: the house lights go down just before the first beat, and everything stops dead with the music. */
  private lights(now: number): Lights {
    const t = this.tempo;
    if (!t) return DARK;
    const at = this.woodAt && !this.thawAt ? this.cutAt : now;
    const show = clamp((at - t.start + 750) / 850);
    if (!show) return DARK;
    const beat = beatAt(t, at);
    const calm = reduced();
    const cold = t.slowAt && t.slowEnd ? clamp((at - t.slowAt) / 300) * (1 - clamp((at - t.slowEnd) / 300)) : 0;
    const out = t.fakeAt && t.fakeEnd ? clamp((at - t.fakeAt) / 90) * (1 - clamp((at - t.fakeEnd) / 70)) : 0;
    return { show: show * show * (3 - 2 * show), beat: calm ? 5.5 : beat, pulse: calm || partAt(t, at) === "wait" ? 0 : Math.exp(-4.2 * (((beat % 1) + 1) % 1)), cold, power: 1 - out, gain: this.gain };
  }

  /** Draws the picture: each frame the camera gives, and in between while something of ours is moving over it (the lights, the wood spreading). */
  private readonly tick = () => {
    if (!this.stream || !this.wood) return;
    if (this.wood.lost) {
      // the graphics chip was taken away: the plain picture goes on
      this.view.classList.remove("is-lit");
      this.wood.canvas.remove();
      this.wood = null;
      return;
    }
    this.paint = requestAnimationFrame(this.tick);
    if (this.held) return;
    const now = performance.now();
    const gap = now - this.paintedAt;
    if (gap < 14) return;
    const spreading = this.woodAt > 0 && (this.thawAt > 0 || now - this.woodAt < WOOD_MS + 80);
    const lit = !this.woodAt && !!this.tempo && now > this.tempo.start - 750 && !reduced();
    if (!this.fresh && !spreading && !lit) return;
    this.paintedAt = now;
    if (spreading || lit) {
      // too slow for this phone, a dozen frames running: draw it smaller
      this.slow = gap > 42 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
      if (this.slow > 12 && this.fine > 0.5) ((this.fine *= 0.75), (this.slow = 0));
    }
    this.carve();
  };

  /** The picture as the club, or as wood as far as it has got. `all`: every bit of it wood, as large as the camera's own (for the photo). */
  private carve(all = false) {
    const v = this.video;
    if (!this.wood || v.readyState < 2 || !v.videoWidth) return;
    const now = performance.now();
    const grown = this.woodAt ? clamp((now - this.woodAt) / WOOD_MS) : 0;
    const gone = this.thawAt ? clamp((now - this.thawAt) / THAW_MS) : 0;
    const k = all ? 1 : this.fine;
    this.wood.draw(v, Math.round(v.videoWidth * k), Math.round(v.videoHeight * k), {
      lights: this.lights(now),
      wood: all ? 1 : 1 - (1 - grown) * (1 - grown),
      thaw: all ? 0 : gone,
      size: this.torso,
      slide: this.slide,
      glow: this.woodAt || this.status !== "on" ? 0 : this.aimUntil === Infinity ? 1 : clamp(1 - (now - this.aimUntil) / 600),
    });
    this.fresh = false;
    this.view.classList.add("is-lit");
    this.keepPicture();
  }

  /** What's on the screen now, into the round's clip, from a little before the cut on. (Not on a phone that has its hands full with the picture itself.) */
  private keepPicture() {
    const f = this.film;
    if (!f || !this.rollAt || this.held) return;
    const now = performance.now();
    if (!f.rolling && !this.woodAt && this.fine === 1 && now >= this.rollAt && now < this.rollAt + BEFORE_MS) f.begin();
    f.picture(this.wood ? this.wood.canvas : this.video, this.facing === "user", now);
  }

  /** Whoever moved, in red corners with the word (everyone else is a wooden figure, and says so by itself). */
  private draw() {
    const c = this.ink;
    const w = this.video.videoWidth || 640;
    const h = this.video.videoHeight || 480;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, w, h);
    this.boxes(g, w, h);
  }
  private boxes(g: CanvasRenderingContext2D, w: number, h: number) {
    const caught = this.judge.caught;
    if (!caught.length) return;
    const css = getComputedStyle(this.view);
    const v = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
    const red = v("--cam-moved", "red");
    const ink = v("--cam-ink", "black");
    const mirror = this.facing === "user";
    g.lineCap = g.lineJoin = "round";
    for (const { box } of caught) {
      const x0 = (mirror ? 1 - box.x1 : box.x0) * w;
      const x1 = (mirror ? 1 - box.x0 : box.x1) * w;
      const y0 = box.y0 * h;
      const y1 = box.y1 * h;
      const c = Math.min(x1 - x0, y1 - y0) * 0.26;
      g.lineWidth = Math.max(6, w / 90);
      g.strokeStyle = red;
      for (const [x, y, dx, dy] of [
        [x0, y0, 1, 1],
        [x1, y0, -1, 1],
        [x0, y1, 1, -1],
        [x1, y1, -1, -1],
      ]) {
        g.beginPath();
        g.moveTo(x + dx * c, y);
        g.lineTo(x, y);
        g.lineTo(x, y + dy * c);
        g.stroke();
      }
      const size = Math.max(18, Math.round(w / 19));
      g.font = `900 ${size}px ${v("--font-text", "sans-serif")}`;
      const pad = size * 0.4;
      const tw = g.measureText(this.word).width + pad * 2;
      const th = size * 1.5;
      const tx = Math.max(4, Math.min(w - tw - 4, (x0 + x1 - tw) / 2));
      const ty = Math.max(4, y0 - th - g.lineWidth);
      g.fillStyle = red;
      g.beginPath();
      g.roundRect(tx, ty, tw, th, th / 2);
      g.fill();
      g.fillStyle = ink;
      g.textBaseline = "middle";
      g.fillText(this.word, tx + pad, ty + th / 2 + size * 0.04);
    }
  }

  /* ---------------------------------------------------------------- what the camera sees */

  private next() {
    const run = this.run;
    const go = () => {
      if (run === this.run) this.frame();
    };
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go);
    else this.loop = requestAnimationFrame(go);
  }

  private frame() {
    if (!this.stream) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      this.fresh = true;
      if (!this.wood) this.keepPicture();
      const t = performance.now();
      this.frameAt = t;
      this.tries = 0;
      if (this.thawAt && t - this.thawAt > THAW_MS) {
        this.woodAt = this.thawAt = 0;
        this.view.classList.remove("is-wood");
      }
      const every = this.woodAt ? HOLD_MS : t < this.aimUntil ? AIM_MS : IDLE_MS;
      if (this.lines && !this.held && !this.thawAt && t - this.lookedAt >= every) this.look(t);
    }
    this.next();
  }

  /** this frame, as small as the model needs it */
  private shrink(): HTMLCanvasElement {
    const v = this.video;
    const s = this.small;
    const k = Math.min(1, LOOK / Math.min(v.videoWidth, v.videoHeight));
    const w = Math.round(v.videoWidth * k);
    const h = Math.round(v.videoHeight * k);
    if (s.width !== w || s.height !== h) {
      s.width = w;
      s.height = h;
      this.shape();
    }
    const g = s.getContext("2d")!;
    g.drawImage(v, 0, 0, w, h);
    // a dim room, added to itself: the model (and the judge) see in it what they would by day. Not changed in the middle of a hold
    if (!this.woodAt) this.lift = this.gain > 2.7 ? 4 : this.gain > 1.7 ? 2 : 1;
    g.globalCompositeOperation = "lighter";
    for (let k = 1; k < this.lift; k *= 2) g.drawImage(s, 0, 0);
    g.globalCompositeOperation = "source-over";
    return s;
  }

  /** Everyone's outline in this frame, and who has moved. */
  private look(t: number) {
    this.lookedAt = t;
    const s = this.shrink();
    const w = LINES_W;
    const h = Math.round((w * s.height) / s.width);
    let seen = false;
    try {
      this.lines!.segmentForVideo(s, t, (r) => {
        const m = r.confidenceMasks?.at(-1);
        if (!m) return;
        const f = m.getAsFloat32Array();
        const who = this.who?.length === w * h ? this.who : new Uint8Array(w * h);
        const was = this.drawn?.length === w * h ? this.drawn : null;
        const drawn = was ?? new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
          const row = Math.min(m.height - 1, Math.floor(((y + 0.5) * m.height) / h)) * m.width;
          for (let x = 0; x < w; x++) {
            const v = f[row + Math.min(m.width - 1, Math.floor(((x + 0.5) * m.width) / w))] * 255;
            const i = y * w + x;
            who[i] = v;
            drawn[i] = was ? was[i] * 0.45 + v * 0.55 : v;
          }
        }
        this.who = who;
        this.drawn = drawn;
        seen = true;
      });
    } catch {
      return;
    }
    if (!seen || !this.who) return;
    const tall = torsoIn(this.who, w, h) / h;
    if (tall) this.torso += (tall - this.torso) * 0.4;
    const was = this.here;
    const out = this.moved;
    this.here = tall > 0;
    const room = this.grey(ROOM_W);
    if (room) {
      let sum = 0;
      for (const v of room.grey) sum += (v / 255 / this.lift) ** 2.2;
      this.gain += (Math.max(0.55, Math.min(3.5, ROOM_LIGHT / Math.max(0.005, sum / room.grey.length))) - this.gain) * 0.4;
    }
    if (this.judge.armed) {
      if (room && this.steady) this.slide = this.steady.since(room.grey);
      const g = this.grey(w);
      if (g) this.judge.feed({ who: this.who, ...g } satisfies Look, t, this.torso * h, this.slide);
    }
    this.show();
    if (this.moved || out) this.draw();
    if (this.moved > out) this.onCatch?.();
    if (this.moved !== out || this.here !== was) this.tell();
  }

  /** Tell the picture where everyone is, and which of them has moved: the wood comes off their own body, from the middle out. `whole`: all of it off (for the photo). */
  private show(whole = false) {
    const o = this.drawn;
    if (!o || !this.wood) return;
    const w = LINES_W;
    const h = o.length / w;
    const two = this.two.length === o.length * 2 ? this.two : (this.two = new Uint8Array(o.length * 2));
    const caught = this.judge.caught;
    const now = performance.now();
    const free = caught.length ? bodiesOf(o, w, h, this.torso * h, caught, (m) => (whole || reduced() ? 1 : (now - m.at) / FREE_MS)) : null;
    for (let i = 0; i < o.length; i++) {
      two[i * 2] = o[i];
      two[i * 2 + 1] = free ? free[i] : 0;
    }
    this.wood.mask(two, w, h);
    this.fresh = true;
  }
  /** the box round everyone in the picture */
  private around(): Box | null {
    const o = this.who;
    if (!o) return null;
    const w = LINES_W;
    const h = o.length / w;
    const cols = new Uint16Array(w);
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    for (let y = 0; y < h; y++) {
      let n = 0;
      for (let x = 0; x < w; x++) if (o[y * w + x] > 150) (n++, cols[x]++);
      // (a speck of somebody isn't somebody)
      if (n > 5) ((y0 = Math.min(y0, y)), (y1 = y + 1));
    }
    for (let x = 0; x < w; x++) if (cols[x] > 8) ((x0 = Math.min(x0, x)), (x1 = x + 1));
    return x1 > x0 && y1 > y0 ? { x0: x0 / w, x1: x1 / w, y0: y0 / h, y1: y1 / h } : null;
  }
  private peopleIn(w: number, h: number): Uint8Array | null {
    const o = this.who;
    if (!o) return null;
    const ow = LINES_W;
    const oh = o.length / ow;
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = o[Math.floor(((y + 0.5) * oh) / h) * ow + Math.floor(((x + 0.5) * ow) / w)] > 40 ? 1 : 0;
    return out;
  }
  /** this frame in grey, `w` points across */
  private grey(w: number): { grey: Float32Array; w: number; h: number } | null {
    const s = this.small;
    if (!s.width) return null;
    const h = Math.round((w * s.height) / s.width);
    let c = this.greys.get(w);
    if (!c) this.greys.set(w, (c = document.createElement("canvas")));
    if (c.width !== w || c.height !== h) ((c.width = w), (c.height = h));
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(s, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const grey = new Float32Array(w * h);
    for (let i = 0; i < grey.length; i++) grey[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    return { grey, w, h };
  }
}
