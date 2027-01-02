// The TV's picture, whole: the stage (world.ts), the coach on its turntable, everybody beside it
// (troupe.ts), the camera that watches, and the moves' stickers. The page says once a frame what the
// moment is (lobby, a title, a dance, the results) and gets back where each name goes. A device that
// can't keep up is given less to draw, step by step, before it's given up on.
import { Mesh, Vector3, type Material, type Texture } from "three";
import { Flow, LEAD, same, type Then } from "../coach/flow";
import type { Doing } from "../coach/moves";
import type { Pose } from "../coach/pose";
import { faceOf, styleOf } from "../coach/style";
import { themeOf } from "../../shared/themes";
import { Dancer } from "./dancer";
import { playerDress } from "./dress";
import { gripsOf } from "./hands";
import { Prints, handsOf, reachOf } from "./prints";
import type { Pack } from "./pack";
import { Props } from "./props";
import { Stickers } from "./stickers";
import type { FaceName, Teacher } from "./teacher";
import type { Wardrobe } from "./wardrobe";
import type { Line } from "./places";
import { Troupe, type PlayerNow } from "./troupe";
import { World } from "./world";

export type Scene = "lobby" | "title" | "learn" | "dance" | "still" | "results";

export interface Moment {
  scene: Scene;
  /** the song (its costume, its colours), or null for the coach's own */
  song: string | null;
  doing: Doing;
  /** the beat position in the move's 8-count (0 = count 1) */
  p: number;
  /** what comes after it, and in how many beats: the body sets off for it a little early */
  then?: Then | null;
  /** a number that goes up by one every beat */
  beat: number;
  /** 0 to 1: how much of the show is on (the lights keep the beat) */
  on: number;
  hype: number;
  gold: boolean;
  /** how many of the rim's bulbs the streak has lit */
  lit: number;
  players: readonly PlayerNow[];
  /** the results' star, on the turntable */
  star: string | null;
  /** this dance's teaching has words, on the left: everybody on the coach's right */
  lesson: boolean;
  /** how much of the picture's width the words (and the video) take on the left and on the right */
  sides: readonly [left: number, right: number];
  /** an upright screen: how much of its height the words (and the video) take at the top and at the bottom */
  heights?: { top: number; bottom: number } | null;
  /** a lesson looks closer: at the feet, or at the hands */
  focus?: "feet" | "hands" | null;
  /** the footprints of this move on the floor, at this beat of its eight counts (before 0: counting in); `round`: over and over */
  prints?: { id: string; p: number; round?: boolean } | null;
  /** the coach from behind, facing the way its pupils do: its right is still on their right */
  behind?: boolean;
  /** how loud the teacher is speaking (0 to 1): the mouth moves with it */
  mouth?: number;
  /** how much of the picture's height a lesson's words take along the bottom */
  low?: number;
  /** ... and at the top (what to do now, over the coach's head) */
  high?: number;
  /** page clock (ms) */
  local: number;
}

export interface Tag {
  id: string;
  /** px from the canvas's top left: over the head */
  x: number;
  y: number;
  /** how big its 团子 is on the screen: the head's width (px) */
  size: number;
}

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

interface View {
  /** how much of the stage is in view, top to bottom, at the coach (m) */
  tall: number;
  /** what the middle of the picture looks at, and the camera's own height */
  y: number;
  eye: number;
  /** the coach off the middle of the screen, as a share of its width (+: to the right) */
  pan: number;
}

export class Show {
  readonly world: World;
  /** whoever teaches this song, dressed for it */
  coach: Teacher;
  readonly troupe: Troupe;
  readonly stickers: Stickers;
  /** given up on this device: even the least there is comes too slowly */
  tooSlow = false;
  /** the checks draw in software: never stepped down */
  patient = false;

  private host: HTMLElement | null = null;
  private w = 0;
  private h = 0;
  private view: View = { tall: 3.2, y: 1.05, eye: 1.7, pan: 0 };
  private fresh = true;
  private last = 0;
  private secs = 0;
  /** the coach's way from move to move; and everybody else's, who dance it no bigger than it's written */
  private readonly flow = new Flow();
  /** what's in the coach's hands */
  private readonly props = new Props();
  /** the lesson's footprints */
  private readonly prints = new Prints();
  private readonly flows = new Flow();
  private song: string | null | undefined;
  private change: { to: string | null; t: number; done: boolean } | null = null;
  private titleAt = -1e9;
  private sceneWas: Scene | null = null;
  private gaps: number[] = [];
  private readonly v = new Vector3();

  /** (the practice dances' own suit has to be in the wardrobe already) */
  constructor(
    private readonly pack: Pack,
    private readonly wardrobe: Wardrobe,
    private readonly reduced: boolean,
    env: Texture | null = null,
  ) {
    this.world = new World(reduced, env);
    this.coach = wardrobe.dressed(null)!;
    this.world.cast.add(this.coach.mesh);
    this.world.lay(this.prints.mesh);
    this.troupe = new Troupe(pack, this.world, reduced);
    this.stickers = new Stickers(this.world.renderer, wardrobe, this.world.scene.environment);
  }

  /** Everything there is to get ready before the first picture, waited for without holding the page up (World.prime). */
  async warm() {
    // a teacher and a player, there only to be got ready: a shader goes with the last thing that uses it,
    // so theirs are kept, whoever comes and goes
    const player = new Dancer(this.pack, { small: true, build: { head: 1.3 } });
    player.wear(playerDress(0));
    const spare = [this.wardrobe.dressed(null)!, player];
    for (const s of spare) this.world.cast.add(s.mesh);
    const held = this.props.meshes;
    for (const m of held) {
      this.world.cast.add(m);
      m.visible = true;
    }
    this.world.prime();
    for (const m of held) {
      this.world.cast.remove(m);
      m.visible = false;
    }
    this.stickers.prime();
    for (const s of spare) {
      this.world.cast.remove(s.mesh);
      // (a teacher's in three parts: what it wears, its head, its hair)
      s.mesh.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        this.kept.push(o.material as Material);
        if (o.customDepthMaterial) this.kept.push(o.customDepthMaterial);
      });
      s.mesh.skeleton.dispose();
    }
    const from = performance.now();
    while (!this.world.primed && performance.now() - from < 8000) await new Promise((ok) => setTimeout(ok, 12));
  }

  private readonly kept: Material[] = [];

  attach(host: HTMLElement) {
    this.host = host;
    if (this.world.canvas.parentElement !== host) host.append(this.world.canvas);
  }

  /** Forget the last frames: a jump, or a still picture. */
  snap() {
    this.fresh = true;
    this.flow.still();
    this.flows.still();
    this.coach.bones.still();
    this.last = 0;
  }

  /** Dress for this song, turning round once with the turntable (or at once, the first time). */
  private costume(song: string | null) {
    if (song === (this.change ? this.change.to : this.song)) return;
    // (its suit is on its way: a moment more in this one)
    if (!this.wardrobe.has(song)) {
      if (this.asked !== song) {
        this.asked = song;
        this.askedAt = this.secs;
        this.wardrobe.want(song);
        this.world.setTheme(themeOf(song), this.fresh);
      } else if (this.secs - this.askedAt > 4) {
        // (it may have got lost on the way: asked for again, which does nothing while it's still coming)
        this.askedAt = this.secs;
        this.wardrobe.want(song);
      }
      if (this.song !== undefined) return;
      song = null;
    }
    if (this.song === undefined || this.reduced) {
      this.song = song;
      this.putOn(song);
      this.world.setTheme(themeOf(song), this.fresh);
      return;
    }
    this.change = { to: song, t: 0, done: false };
    this.world.whirl();
    this.world.setTheme(themeOf(song));
  }

  private asked: string | null | undefined;
  private askedAt = 0;
  /** This song's suit is here: its coach can walk on already dressed for it. */
  dressed(song: string | null): boolean {
    return this.wardrobe.has(song);
  }

  /** Whoever teaches this song, where the last one stood. */
  private putOn(song: string | null) {
    const next = this.wardrobe.dressed(song);
    if (!next) return;
    const was = this.coach;
    next.mesh.position.copy(was.mesh.position);
    next.mesh.rotation.copy(was.mesh.rotation);
    next.mesh.scale.copy(was.mesh.scale);
    next.mesh.visible = was.mesh.visible;
    next.mesh.castShadow = was.mesh.castShadow;
    this.world.cast.remove(was.mesh);
    this.world.cast.add(next.mesh);
    was.dispose();
    this.coach = next;
  }

  /** Where the camera should be for this moment, on this shape of screen. */
  private aim(m: Moment): View {
    const asp = this.w / Math.max(1, this.h);
    // (upright: the coach head to toe, arms up, in the middle of what the words leave free)
    // (a lesson's feet: from the hips down, as wide as its steps go; its hands: from the hips up)
    const wide = m.focus === "feet" ? 2 * Math.max(0.52, m.prints ? reachOf(m.prints.id, this.big) : 0.6) + 0.1 : 0;
    const hands = m.focus === "hands" && m.doing.kind === "move" ? handsOf(m.doing.id, this.big) : { top: 2.1, wide: 0.8 };
    const HIPS = 0.74;
    const heights = m.heights ?? (asp < 1 && m.focus !== undefined ? { top: 0.14, bottom: m.low ?? 0 } : null);
    if (heights) {
      const { top, bottom } = heights;
      const free = Math.max(0.2, 1 - top - bottom);
      const [low, need, across] = m.focus === "feet" ? [-0.14, 1.2, wide] : m.focus === "hands" ? [HIPS, hands.top - HIPS, 2 * hands.wide + 0.06] : m.scene === "lobby" ? [-0.1, 2.1, 1.74] : [-0.1, 2.28, 1.74];
      // (three or more beside the coach on an upright phone: a step back, so each of them shows)
      const back = asp < 1 && m.focus === undefined && m.scene !== "lobby" && m.scene !== "title" ? (m.players.length > 4 ? 1.3 : m.players.length > 2 ? 1.22 : 1) : 1;
      const tall = Math.max(need / free, across / asp) * back;
      return { tall, y: low + need / 2 + tall * (0.5 - bottom - free / 2), eye: m.focus === "feet" ? 2.1 : 1.5, pan: 0 };
    }
    if (asp < 1) return { tall: Math.max(3.1, 1.96 / asp), y: Math.max(3.1, 1.96 / asp) * 0.31 + 0.02, eye: 1.5, pan: 0 };
    const narrow = asp < 1.5;
    const v: View =
      m.scene === "lobby" ? { tall: narrow ? 3.4 : 2.9, y: narrow ? 1.18 : 1.02, eye: 1.62, pan: 0 }
      : m.scene === "results" ? { tall: narrow ? 4.1 : 3.62, y: narrow ? 1.42 : 1.34, eye: 1.62, pan: 0 }
      : { tall: narrow ? 3.3 : 2.66, y: narrow ? 1.24 : 1.06, eye: 1.66, pan: 0 };
    const [left, right] = m.sides;
    // (a lesson's words for each count lie along the bottom: the picture stands clear of them)
    const room = m.focus !== undefined ? 1 - (m.low ?? 0) : 1;
    const high = m.high ?? 0.13;
    if (m.focus === "feet") Object.assign(v, { tall: Math.max(1.2 / room, wide / (asp * Math.max(0.3, 1 - left - right))), eye: 2.15 });
    // (the words over its head at the top, those for each count along the bottom)
    else if (m.focus === "hands") Object.assign(v, { tall: Math.max((hands.top - HIPS) / (room - high), (2 * hands.wide) / (asp * Math.max(0.3, 1 - left - right))), eye: 1.55 });
    else if (room < 1) v.tall = Math.max(v.tall, 2.36 / room, 1.95 / (room - high));
    if (m.focus !== undefined) v.y = (m.focus === "feet" ? -0.16 : m.focus === "hands" ? HIPS : -0.13) + v.tall * (0.5 - (1 - room));
    if (m.scene === "lobby" || m.scene === "results") v.pan = (left - right) / 2;
    else {
      // the coach in the middle, unless what's beside it would cover an arm
      const arm = (m.focus === "feet" ? wide / 2 : m.focus === "hands" ? hands.wide : 0.95) / (v.tall * asp);
      const low = left + arm - 0.5;
      const high = 0.5 - right - arm;
      v.pan = low > high ? (low + high) / 2 : Math.min(high, Math.max(low, 0));
    }
    return v;
  }

  frame(m: Moment) {
    if (!this.host) return;
    const now = m.local;
    if (this.patient && this.busy(now)) return;
    const from = performance.now();
    const gap = this.last ? now - this.last : 0;
    const dt = this.last ? Math.min(0.1, gap / 1000) : 0;
    this.last = now;
    this.secs += dt;
    this.pace(gap);
    if (this.world.resize(this.host.clientWidth, this.host.clientHeight)) {
      this.w = this.host.clientWidth;
      this.h = this.host.clientHeight;
    }
    this.costume(m.song);
    if (m.scene === "title" && this.sceneWas !== "title") this.titleAt = this.secs;
    this.sceneWas = m.scene;

    // ---- the camera
    const want = this.aim(m);
    const k = this.fresh || this.reduced ? 1 : 1 - Math.exp(-dt * 2.6);
    for (const f of ["tall", "y", "eye", "pan"] as const) this.view[f] += (want[f] - this.view[f]) * k;
    const v = { ...this.view };
    // a new song: close on its costume first, then back to where the whole dance fits
    const close = m.scene === "title" && !this.reduced && !m.heights ? 1 - ease((this.secs - this.titleAt - 0.7) / 1.5) : 0;
    v.tall = v.tall + (1.16 - v.tall) * close;
    v.y = v.y + (1.40 - v.y) * close;
    const frac = m.beat - Math.floor(m.beat);
    const kick = this.reduced ? 0 : Math.exp(-frac * 5) * m.on;
    v.tall *= 1 - 0.007 * kick - (m.gold && !this.reduced ? 0.035 * Math.exp(-frac * 2.5) : 0);
    const cam = this.world.camera;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const dist = v.tall / (2 * half);
    const sway = this.reduced ? 0 : Math.sin(this.secs * 0.23) * 0.20 + Math.sin(this.secs * 0.11 + 1) * 0.10;
    cam.position.set(sway * (dist / 6.2), v.eye + (this.reduced ? 0 : Math.sin(this.secs * 0.17) * 0.05), dist);
    cam.lookAt(0, v.y, 0);
    if (Math.abs(v.pan) > 0.0005) cam.setViewOffset(this.w, this.h, -v.pan * this.w, 0, this.w, this.h);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);

    // ---- the coach
    const feet: [number, number, number][] = [];
    const pose = this.coachPose(m);
    this.turnRound(m, dt);
    this.coach.mesh.scale.z = Math.abs(this.coach.mesh.scale.z) * (m.behind ? -1 : 1);
    this.coach.rim(this.world.rimA, this.world.rimB, 0.95);
    if (m.mouth) this.coach.say(m.mouth);
    this.coach.fine = this.fine;
    this.coach.watchedFrom(this.world.camera.position);
    this.coach.frame(pose, this.fresh ? 0 : dt);
    this.prints.frame(m.prints?.id ?? null, this.big, m.prints?.p ?? 0, this.fresh ? 1 : dt, m.prints?.round);
    this.props.frame(this.coach, m.then && m.then.in < LEAD * 0.7 ? m.then.doing : m.doing, pose.hanky, this.fresh ? 0 : dt);
    feet.push([this.coach.mesh.position.x + pose.rx + pose.px, this.coach.mesh.position.z + pose.rz + pose.pz, 0.98 * this.coach.mesh.scale.x]);

    // ---- everybody
    // (a small screen: the video takes the left side, so nobody stands behind it)
    const line: Line = m.scene === "results" ? "bow" : m.lesson || (m.sides[0] > 0.36 && m.scene !== "lobby") ? "class" : "wings";
    const room = this.view.tall * (this.w / Math.max(1, this.h)) * (line === "class" ? 0.5 - v.pan : 0.5 - Math.abs(v.pan));
    // (a phone on its side: two to a row in a lesson, near the coach, or the third would stand half off the screen)
    const wide = line === "class" && this.h <= 480 && m.players.length > 2 ? Math.min(room, 1.74) : room;
    feet.push(...this.troupe.frame({ players: m.players, line, away: (m.scene === "title" && !this.reduced) || !!m.focus, star: m.star, scene: m.scene === "title" ? "still" : m.scene === "learn" ? "dance" : m.scene, doing: m.doing, p: m.p, move: this.flows.pose(m, this.secs), secs: this.secs, local: now, dt, wide, frac }));
    this.world.frame(dt, { at: m.beat, on: m.on, hype: m.hype, gold: m.gold }, m.lit, feet);
    this.stickers.tick();
    this.fresh = false;
    if (this.timing) this.timed(from);
    if (this.patient) this.drawing = { done: this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0), since: now };
  }

  /** Drawn in software: the last picture still being drawn, or as long a rest after it, so the browser's other pages get their turn. */
  private busy(now: number): boolean {
    const d = this.drawing;
    if (d) {
      if (d.done && this.gl.clientWaitSync(d.done, this.gl.SYNC_FLUSH_COMMANDS_BIT, 0) === this.gl.TIMEOUT_EXPIRED && now - d.since < 5000) return true;
      this.gl.deleteSync(d.done);
      this.restTill = now + Math.min(1500, now - d.since);
      this.drawing = null;
    }
    return now < this.restTill;
  }
  private drawing: { done: WebGLSync | null; since: number } | null = null;
  private restTill = 0;
  private get gl(): WebGL2RenderingContext {
    return this.world.renderer.getContext() as WebGL2RenderingContext;
  }

  /** how much bigger than written this song's moves are danced */
  private get big(): number {
    return styleOf(this.song ?? null).big;
  }

  private coachPose(m: Moment): Pose {
    const st = styleOf(this.song ?? null);
    // bigger for the song's performer; the face the move makes (or the song's own), and the hands, once it's halfway to it
    const pose = this.flow.pose(m, this.secs, st.big);
    const soon = m.then && m.then.in < LEAD * 0.5 && !same(m.then.doing, m.doing) ? m.then : null;
    const doing = soon ? soon.doing : m.doing;
    const p = soon ? soon.p : m.p;
    const face: FaceName = doing.kind === "move" ? (faceOf(doing.id, p) ?? st.face) : m.scene === "title" ? st.face : doing.kind === "idle" ? "smile" : "laugh";
    this.coach.setFace(face);
    this.coach.setHands(...gripsOf(doing, p));
    return pose;
  }

  /** A costume changed: round it goes with the turntable, and comes out the other side in the new one. At the results it gives the star its place. */
  private turnRound(m: Moment, dt: number) {
    const mesh = this.coach.mesh;
    let spin = 0;
    let thin = 1;
    if (this.change) {
      const c = this.change;
      c.t += dt / 1.05;
      if (!c.done && c.t >= 0.46) {
        c.done = true;
        this.song = c.to;
        this.putOn(c.to);
        this.world.pop(0.9);
      }
      spin = ease(c.t) * Math.PI * 4;
      thin = 1 - 0.16 * Math.sin(Math.min(1, c.t) * Math.PI);
      if (c.t >= 1) this.change = null;
    }
    const aside = m.scene === "results" && m.star !== null;
    // (the results: the turntable is the star's, so the coach goes off)
    const to = aside ? { x: 4.6, z: -0.9, s: 0.9, y: -0.6 } : { x: 0, z: 0, s: 1, y: 0 };
    const k = this.fresh || this.reduced ? 1 : 1 - Math.exp(-dt * 3);
    mesh.visible = mesh.position.x < 4.4;
    mesh.position.x += (to.x - mesh.position.x) * k;
    mesh.position.z += (to.z - mesh.position.z) * k;
    this.size += (to.s - this.size) * k;
    this.turn += (to.y - this.turn) * k;
    mesh.scale.set(this.size * thin, this.size * (2 - thin), this.size * thin);
    mesh.rotation.y = spin + this.turn;
  }
  private size = 1;
  private turn = 0;

  /** Where each player's name goes, in px on the canvas. */
  tags(ids: readonly string[]): Tag[] {
    const out: Tag[] = [];
    const cam = this.world.camera;
    const px = this.h / this.view.tall;
    for (const id of ids) {
      const p = this.troupe.over(id, this.v);
      if (!p) continue;
      const depth = p.distanceTo(cam.position);
      p.project(cam);
      out.push({ id, x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h, size: 0.6 * this.troupe.scaleOf(id) * px * (cam.position.length() / Math.max(1, depth)) });
    }
    return out;
  }

  /**
   * How fast the pictures are coming, and what to leave out when it's not fast enough. A page the
   * browser holds back (its window covered, a call in front of it) is slow too, whatever is drawn: so
   * before leaving anything out, the next few pictures are timed to their last pixel.
   */
  private pace(gap: number) {
    if (this.patient || gap <= 0 || gap > 1000 || this.timing) return;
    this.gaps.push(gap);
    if (this.gaps.length < 75) return;
    const mid = [...this.gaps].sort((a, b) => a - b)[37]!;
    this.gaps = [];
    // (a 60 or 50 Hz screen's own pace is fine; under 45 pictures a second, less to draw)
    if (mid > 22) this.timing = [];
  }
  private timing: number[] | null = null;
  /** the teacher's clothes down to their seams: not on a device that needed more than one step down */
  private fine = true;
  /** A picture just drawn, begun at `from`: how long it took, the graphics chip's part too. */
  private timed(from: number) {
    const t = this.timing!;
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
    t.push(performance.now() - from);
    if (t.length < 5) return;
    this.timing = null;
    const took = t.sort((a, b) => a - b)[2]!;
    if (took < 13) return;
    if (!this.world.lighten() && took > 40) this.tooSlow = true;
    this.fine = this.world.level < 2;
  }

  dispose() {
    this.stickers.dispose();
    this.prints.dispose();
    this.troupe.dispose();
    this.props.dispose();
    this.coach.dispose();
    for (const m of this.kept) m.dispose();
    this.world.dispose();
  }
}
