import { useEffect, useRef, useState, type RefObject } from "react";
import { Avatar, colorFor, seatColor } from "../../account/Avatar";
import { reduced } from "../../lib/anim";
import type { SeatView } from "../../shared/protocol";
import { makeDumpling, makeKit, type Dumpling } from "./crowd/dumpling3d";
import { isXmas, jumpAt, moveAt, poseAt, propsOf, REST, type Prop } from "./crowd/moves";
import { colorOf } from "./crowd/who";
import type { Flame, Say } from "./Floor";
import { appleTouch } from "./device";
import { anyGl, glOf, ratioFor, SLOW_MS, WATCH_FRAMES, WATCH_MS, watchFrames } from "./robot3d";
import { Toy } from "./toys";

type Clock = {
  /** beats since the stream's first downbeat at what the speakers sound now (NaN: no music) */
  beat: () => number;
};

/** How tall one stands along the front of the stage, by how many there are (the stage's pixels); bigger with no song on. */
const tallFor = (n: number, roomy: boolean) => (n <= 4 ? (roomy ? 176 : 126) : n <= 6 ? (roomy ? 158 : 122) : n <= 8 ? (roomy ? 140 : 114) : roomy ? 92 : 79);
/** on an iPhone or iPad as the TV: this long after it's opened */
const LATER_MS = 3000;
/** more than this many: two rows, the back one on a step */
const ONE_ROW = 8;
/** from the box's foot up to the floor they stand on: room for their names (smaller ones in two rows) */
const footFor = (two: boolean) => (two ? 47 : 60);

/**
 * Where one's tags go, in the floor's own pixels: the name under its feet (over its head for the back
 * row), and the top of its head, for what it says and its flames.
 */
type Tag = { id: string; x: number; y: number; head: number; px: number; back: boolean };

/** what stands high on a head */
const TALL = new Set<Prop>(["crown", "hat", "bunny", "star", "santa", "cap"]);

/** How the floor turned out, for the checks. */
type Is = "trying" | "watching" | "on" | "software" | "none" | "slow" | "failed";
const tell = (is: Is) => {
  if (import.meta.env.DEV) (window as unknown as { __floor3dIs?: Is }).__floor3dIs = is;
};

/**
 * The floor in 3D (Steve on Nov 5: "要把人玩家物的3d animation 做的更丝滑"; since Dec 21 the site's own
 * 骰子团子, crowd/dumpling3d.ts, made over from the little robots): everyone at the table along the
 * front of the stage, in their own colour, each with something of their own on its head (the host a
 * crown), dancing one routine together on the speaker's beat (crowd/moves.ts); while a whole song plays,
 * to the song's own beat (its tempo looked up, counted from its start: Steve on Nov 12, "机器人没有跟着音乐
 * 一起跳"), and to a slow one arms up, side to side, a light in the hand. A new one drops in from above; one
 * that's away stands greyed, asleep; a throw off the phone makes its owner jump, and what it says
 * goes over its head. No graphics chip, or frames too slow: `onFail`, and the drawn floor.
 */
export function Floor3D({
  seats,
  flames,
  says = [],
  host,
  clock,
  level,
  slow,
  boiling,
  roomy,
  fires,
  tint,
  shown,
  covered = false,
  wear,
  stagger = false,
  onReady,
  onFail,
}: {
  seats: SeatView[];
  flames: Flame[];
  says?: Say[];
  host?: string;
  clock: Clock;
  /** the night's energy, 0 to 1: how much the moves fill out */
  level: number;
  /** a slow song: they sway */
  slow: boolean;
  /** 全场沸腾: everyone jumps */
  boiling: boolean;
  /** no song's name over them: they can stand taller */
  roomy: boolean;
  /** who threw something from their phone, and when (performance.now) */
  fires: RefObject<Map<string, number>>;
  /** the song's two colours: the lamps behind them */
  tint: { main: string; second: string } | null;
  /** in sight (the drawn floor stays until these are dancing) */
  shown: boolean;
  /** a song's video over the whole TV: none of the floor in sight, so none of it drawn (the dancer is,
   *  over the video: one 3D picture at a time on a phone playing the speaker) */
  covered?: boolean;
  /** what each has on its head, when the phones already show them in something (none: worked out from who's here) */
  wear?: Map<string, Prop>;
  /** two rows as many each: the back one half a place over, so nobody stands right behind someone */
  stagger?: boolean;
  onReady: () => void;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const fail = useRef(onFail);
  fail.current = onFail;
  const ready = useRef(onReady);
  ready.current = onReady;
  // what the frames read without a render of their own
  const live = useRef({ seats, level, slow, boiling, roomy, covered, host, tint, wear, stagger });
  live.current = { seats, level, slow, boiling, roomy, covered, host, tint, wear, stagger };
  // the scene's own place, set once it's built: lays them out again when the table changes
  const relay = useRef<(() => void) | null>(null);
  const seatKey = `${host ?? ""}|${roomy}|${seats.map((s) => `${s.id}:${seatColor(s)}`).join(",")}`;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const any = anyGl();
    const gl = glOf();
    if (gl === "none" || (gl === "software" && !any)) {
      tell(gl);
      fail.current();
      return;
    }
    tell("trying");
    const calm = reduced();
    let gone = false;
    let raf = 0;
    let stop = () => {};
    void (async () => {
      try {
        // (an iPhone or iPad that has just become the TV has the music, the dancer and the mirroring to start: the drawn
        // floor stands in a moment longer; Steve on Dec 24, "会有一点卡顿，尤其是刚连上的时候")
        if (appleTouch()) await new Promise((ok) => setTimeout(ok, LATER_MS));
        if (gone) return;
        const [THREE, { RoundedBoxGeometry }] = await Promise.all([import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js")]);
        if (gone) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(ratioFor(el));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const W = () => el.clientWidth || 1240;
        const H = () => el.clientHeight || 340;
        renderer.setSize(W(), H());
        el.prepend(renderer.domElement);
        const scene = new THREE.Scene();
        // (a long lens: the row stands even, none at the ends looking pulled out of shape)
        const camera = new THREE.PerspectiveCamera(13, W() / H(), 1, 400);
        scene.add(new THREE.HemisphereLight(0xfff4ff, 0x3a2358, 1.75));
        const key = new THREE.DirectionalLight(0xffffff, 1.9);
        key.position.set(2.5, 7, 7);
        scene.add(key);
        // the club's lamps from behind, in the song's colours: an edge of light round each of them
        const rimL = new THREE.DirectionalLight(0xb072ff, 3.2);
        rimL.position.set(-6, 4, -5);
        const rimR = new THREE.DirectionalLight(0x31b9ff, 2.6);
        rimR.position.set(6, 4, -5);
        scene.add(rimL, rimR);
        // what their gloss mirrors: a white lamp overhead, the two colours at the sides
        const env = (() => {
          const c = document.createElement("canvas");
          c.width = 128;
          c.height = 64;
          const g = c.getContext("2d")!;
          const up = g.createLinearGradient(0, 0, 0, 64);
          up.addColorStop(0, "#efe9ff");
          up.addColorStop(0.42, "#6b5a94");
          up.addColorStop(0.6, "#2b1f45");
          up.addColorStop(1, "#0f0a1c");
          g.fillStyle = up;
          g.fillRect(0, 0, 128, 64);
          for (const [x, y, r, color] of [
            [92, 12, 20, "#ffffff"],
            [36, 16, 13, "#ffffff"],
            [64, 30, 10, "#ff7cc4"],
            [4, 30, 12, "#59c8ff"],
            [124, 30, 12, "#59c8ff"],
          ] as const) {
            const s = g.createRadialGradient(x, y, 0, x, y, r);
            s.addColorStop(0, color);
            s.addColorStop(1, `${color}00`);
            g.fillStyle = s;
            g.fillRect(x - r, y - r, 2 * r, 2 * r);
          }
          const t = new THREE.CanvasTexture(c);
          t.mapping = THREE.EquirectangularReflectionMapping;
          t.colorSpace = THREE.SRGBColorSpace;
          const pm = new THREE.PMREMGenerator(renderer);
          const out = pm.fromEquirectangular(t);
          pm.dispose();
          t.dispose();
          return out;
        })();
        scene.environment = env.texture;
        scene.environmentIntensity = 0.75;

        const kit = makeKit(THREE, RoundedBoxGeometry);
        // on the floor under each: its shadow, and a pool of its own colour
        const soft = (() => {
          const c = document.createElement("canvas");
          c.width = c.height = 64;
          const g = c.getContext("2d")!;
          const r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
          r.addColorStop(0, "rgba(255,255,255,1)");
          r.addColorStop(0.5, "rgba(255,255,255,0.45)");
          r.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = r;
          g.fillRect(0, 0, 64, 64);
          return new THREE.CanvasTexture(c);
        })();
        const flat = new THREE.PlaneGeometry(1, 1);
        flat.rotateX(-Math.PI / 2);
        const shadeMat = new THREE.MeshBasicMaterial({ map: soft, color: 0x05030a, transparent: true, opacity: 0.85, depthWrite: false });

        type Bot = {
          id: string;
          d: Dumpling;
          shadow: import("three").Mesh;
          pool: import("three").Mesh<import("three").PlaneGeometry, import("three").MeshBasicMaterial>;
          /** where it stands, and where it's going (the row closes up smoothly when the table changes) */
          x: number;
          y: number;
          z: number;
          to: { x: number; y: number; z: number };
          k: number;
          away: boolean;
          prop: Prop | null;
          color: string;
          /** when it came (it drops in from above); 0: it was here already */
          came: number;
          seed: number;
          /** the last frame's, for the checks */
          at: { y: number; squash: number; open: number };
        };
        const bots = new Map<string, Bot>();
        let first = true;
        // what the last frame and layout did, for the checks
        const seen = { move: "", beat: NaN, beatAt: 0, rows: 1, unit: 1 };

        // a step at the back of the stage for a second row, its edge lit in the song's colour
        const cube = new THREE.BoxGeometry(1, 1, 1);
        const stepMat = new THREE.MeshStandardMaterial({ color: 0x120c22, roughness: 0.55 });
        const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff5ad8 });
        const step = new THREE.Mesh(cube, stepMat);
        const edge = new THREE.Mesh(cube, edgeMat);
        step.visible = edge.visible = false;
        scene.add(step, edge);

        const drop = (b: Bot) => {
          scene.remove(b.d.root, b.shadow, b.pool);
          b.pool.material.dispose();
          b.d.dispose();
        };
        const make = (s: SeatView, k: number): Bot => {
          const seed = ((colorFor(`${s.id}s`) * 7 + k * 3) % 17) / 17;
          const d = makeDumpling(kit, seed);
          const shadow = new THREE.Mesh(flat, shadeMat);
          const pool = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
          shadow.renderOrder = 1;
          scene.add(d.root, shadow, pool);
          return { id: s.id, d, shadow, pool, x: NaN, y: 0, z: 0, to: { x: 0, y: 0, z: 0 }, k, away: false, prop: null, color: "", came: first || calm ? 0 : performance.now(), seed, at: { y: 0, squash: 0, open: 0 } };
        };

        const lay = () => {
          const { seats: list, host: h, roomy: big, wear: given } = live.current;
          const w = W();
          const hh = H();
          for (const [id, b] of bots) if (!list.some((s) => s.id === id)) (drop(b), bots.delete(id));
          const props =
            given ??
            propsOf(
              list.map((s) => s.id),
              h,
              isXmas(new Date()),
            );
          list.forEach((s, k) => {
            const b = bots.get(s.id) ?? make(s, k);
            bots.set(s.id, b);
            b.k = k;
            b.color = colorOf(s);
            b.d.setColor(b.color, b.away);
            b.pool.material.color.set(b.color);
            b.d.wear(props.get(s.id) ?? "sprout");
            b.prop = props.get(s.id) ?? null;
          });
          first = false;
          const n = list.length;
          const two = n > ONE_ROW;
          const back = two ? list.slice(Math.ceil(n / 2)) : [];
          const front = two ? list.slice(0, Math.ceil(n / 2)) : list;
          const px = tallFor(n, big);
          const wide = Math.max(1, front.length);
          // (shoulder to shoulder with a little air, closer when there are many)
          const gap = Math.min(2.05, (w - 40) / px / wide);
          const rise = two ? 0.6 : 0;
          const deep = two ? 1.5 : 0;
          const over = live.current.stagger && front.length === back.length ? gap / 4 : 0;
          const put = (row: SeatView[], y: number, z: number) =>
            row.forEach((s, j) => {
              const b = bots.get(s.id)!;
              b.to = { x: (j - (row.length - 1) / 2) * gap + (row === back ? over : -over), y, z };
              if (Number.isNaN(b.x)) (b.x = b.to.x), (b.y = y), (b.z = z);
            });
          put(front, 0, 0);
          put(back, rise, -deep);
          step.visible = edge.visible = two;
          if (two) {
            const across = Math.max(front.length, back.length) * gap;
            step.scale.set(across, rise, 1.4);
            step.position.set(0, rise / 2, -deep - 0.05);
            edge.scale.set(across, 0.035, 0.03);
            edge.position.set(0, rise, -deep + 0.66);
          }
          // the camera: one unit as many pixels as they're tall, the floor's line `foot` up from the foot
          const foot = footFor(two);
          camera.aspect = w / hh;
          const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const dist = hh / px / (2 * tan);
          const v = new THREE.Vector3();
          const at = (x: number, y: number, z: number) => {
            v.set(x, y, z).project(camera);
            return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * hh };
          };
          let look = 1;
          for (let i = 0; i < 4; i++) {
            camera.position.set(0, look + dist * 0.13, dist);
            camera.lookAt(0, look, 0);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld();
            look += (hh - foot - at(0, 0, 0).y) / px;
          }
          renderer.setSize(w, hh);
          seen.rows = two ? 2 : 1;
          seen.unit = px;
          setTags(
            list.map((s) => {
              const b = bots.get(s.id)!;
              const up = back.includes(s);
              // (over what it wears: ears and hats go up a good third more)
              const head = at(b.to.x, b.to.y + (TALL.has(b.prop!) ? 1.5 : 1.26), b.to.z);
              const toe = at(b.to.x, b.to.y, b.to.z + 0.45);
              return { id: s.id, x: toe.x, y: up ? head.y : toe.y, head: head.y, px, back: up };
            }),
          );
        };
        lay();
        relay.current = lay;
        const onResize = () => {
          renderer.setPixelRatio(ratioFor(el));
          lay();
        };
        window.addEventListener("resize", onResize);
        // (its box changes too: the night's end moves it over, off the record)
        const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => lay());
        sized?.observe(el);

        // what the checks read, only when they ask
        if (import.meta.env.DEV)
          (window as unknown as { __floor3d?: () => unknown }).__floor3d = () => ({
            n: bots.size,
            level: live.current.level,
            rows: seen.rows,
            unit: seen.unit,
            move: seen.move,
            beat: seen.beat,
            beatAt: seen.beatAt,
            bots: Object.fromEntries([...bots.values()].map((b) => [b.id, { color: b.color, prop: b.prop, away: b.away, x: b.x, base: b.to.y, y: b.at.y, squash: b.at.squash, open: b.at.open }])),
          });

        const lampL = new THREE.Color(0xb072ff);
        const lampR = new THREE.Color(0x31b9ff);
        let last = performance.now();
        let watch = watchFrames();
        let watchFrom = 0;
        const gaps: number[] = [];
        const frame = () => {
          const t = performance.now();
          const since = t - last;
          last = t;
          if (watch) {
            if (!watchFrom) watchFrom = t;
            else if (since < 1000) gaps.push(since);
            if (t - watchFrom >= WATCH_MS && gaps.length >= WATCH_FRAMES) {
              watch = false;
              const mid = gaps.sort((x, y) => x - y)[gaps.length >> 1];
              if (mid > SLOW_MS) {
                tell("slow");
                fail.current();
                return;
              }
              tell("on");
            }
          }
          raf = requestAnimationFrame(frame);
          const now = live.current;
          if (now.covered) return;
          const dt = Math.min(0.1, since / 1000);
          const b = clock.beat();
          const beat = !calm && Number.isFinite(b) && b >= 0 ? b : NaN;
          const sec = t / 1000;
          lampL.set(now.tint?.main ?? 0xb072ff);
          lampR.set(now.tint?.second ?? 0x31b9ff);
          rimL.color.lerp(lampL, Math.min(1, dt * 2.5));
          rimR.color.lerp(lampR, Math.min(1, dt * 2.5));
          edgeMat.color.copy(rimL.color);
          const near = Math.min(1, dt * 7);
          for (const s of now.seats) {
            const bot = bots.get(s.id);
            if (!bot) continue;
            if (bot.away === s.on) {
              bot.away = !s.on;
              bot.d.setColor(bot.color, bot.away);
            }
            bot.x += (bot.to.x - bot.x) * near;
            bot.y += (bot.to.y - bot.y) * near;
            bot.z += (bot.to.z - bot.z) * near;
            let q = bot.away ? REST : poseAt(beat, now.boiling ? 1 : now.level, now.slow && !now.boiling, bot.k);
            // no music, or it's paused: standing easy, looking about, a little hop now and then
            if (q === REST && !bot.away && !calm) {
              const f = (sec / 6.5 + bot.seed * 5) % 1;
              const u = f < 0.07 ? f / 0.07 : 0;
              q = { ...REST, y: 0.16 * 4 * u * (1 - u), turn: Math.sin(sec * 0.55 + bot.seed * 11) * 0.34, lean: Math.sin(sec * 0.9 + bot.seed * 4) * 0.035 };
            }
            // a throw makes its owner jump; the whole room boiling, everyone keeps jumping
            if (!calm && !bot.away) {
              const at = fires.current?.get(s.id);
              const j = at === undefined ? null : jumpAt(t - at);
              if (j) q = { ...j, lean: q.lean, turn: q.turn };
              else if (now.boiling) {
                const x = jumpAt((t * 1.05 + bot.seed * 560) % 620);
                if (x) q = { ...x, lean: q.lean * 0.6, turn: 0 };
              }
            }
            // just come: dropped in from above, and gives as it lands
            if (bot.came) {
              const u = (t - bot.came) / 620;
              if (u >= 1.35) bot.came = 0;
              else if (u < 1) q = { ...q, y: 3.2 * (1 - u * u), left: 1, right: 1, open: 1, squash: -0.12 };
              else q = { ...q, y: 0, squash: 0.34 * (1 - (u - 1) / 0.35), open: 0.6 };
            }
            bot.d.root.position.set(bot.x, bot.y, bot.z);
            bot.d.pose(q, sec, dt, bot.away, now.slow && Number.isFinite(beat));
            const up = Math.min(1, q.y / 1.2);
            bot.shadow.position.set(bot.x + q.x, bot.y + 0.004, bot.z + 0.05);
            bot.shadow.scale.set(1.35 - 0.6 * up, 1, 0.86 - 0.4 * up);
            bot.pool.position.set(bot.x, bot.y + 0.002, bot.z + 0.1);
            bot.pool.scale.set(2.5, 1, 1.5);
            bot.pool.visible = !bot.away;
            bot.at = { y: q.y, squash: q.squash, open: q.open };
          }
          renderer.render(scene, camera);
          seen.move = Number.isFinite(beat) ? moveAt(beat, now.level, now.slow) : "";
          seen.beat = b;
          seen.beatAt = t;
        };
        stop = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("resize", onResize);
          sized?.disconnect();
          relay.current = null;
          for (const b of bots.values()) drop(b);
          bots.clear();
          kit.dispose();
          env.dispose();
          soft.dispose();
          flat.dispose();
          shadeMat.dispose();
          cube.dispose();
          stepMat.dispose();
          edgeMat.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
          renderer.domElement.remove();
          if (import.meta.env.DEV) delete (window as unknown as { __floor3d?: unknown }).__floor3d;
        };
        // (its programs made ready off the page's own thread, where the browser can: nothing stands still for them; Dec 24)
        await renderer.compileAsync(scene, camera).catch(() => {});
        if (gone) return;
        last = performance.now();
        tell(watch ? "watching" : "on");
        frame();
        ready.current();
      } catch (e) {
        if (!gone) {
          if (import.meta.env.DEV) console.error("floor3d", e);
          tell("failed");
          fail.current();
        }
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      stop();
    };
  }, [clock, fires]);

  // the table changed: laid out again
  useEffect(() => {
    relay.current?.();
  }, [seatKey]);

  return (
    <div className={`dj-floor3d ${shown ? "" : "is-hidden"}`} ref={box} aria-hidden="true">
      {tags.map((tg) => {
        const s = seats.find((x) => x.id === tg.id);
        if (!s) return null;
        return (
          <div key={tg.id} data-tag={tg.id} className={`dj-f3-tag ${tg.back ? "is-back" : ""} ${s.on ? "" : "is-away"}`} style={{ left: tg.x, top: tg.y, ["--tc" as string]: colorOf(s) }}>
            <NameTag s={s} host={host} small={tg.px < 100} />
            <Over id={tg.id} says={says} flames={flames} up={tg.y - tg.head} px={tg.px} />
          </div>
        );
      })}
    </div>
  );
}

/** Whose 团子 it is: their face and name, the host's ringed. */
export function NameTag({ s, host, small = false }: { s: SeatView; host?: string; small?: boolean }) {
  return (
    <span className={`dj-name${s.id === host ? " is-host" : ""}${small ? " is-small" : ""}`}>
      <Avatar uid={s.uid} name={s.name} av={s.av ?? 0} ac={seatColor(s)} size={small ? 20 : 26} frame={s.fr} />
      <span>{s.name}</span>
    </span>
  );
}

/** Over its head: what it just did or said, in a bubble, and an older phone's flames. `up`: how far over the tag its head is. */
export function Over({ id, says, flames, up, px }: { id: string; says: Say[]; flames: Flame[]; up: number; px: number }) {
  const said = says.filter((x) => x.pid === id).at(-1);
  return (
    <span className="tvx-over" style={{ bottom: `calc(100% + ${up}px)`, ["--fig-h" as string]: `${px}px` }}>
      {said && (
        <span key={said.id} className={`tvx-say dk-chip is-${said.kind}`}>
          <said.icon size={22} aria-hidden="true" />
          {said.text}
        </span>
      )}
      {flames
        .filter((f) => f.pid === id)
        .map((f) => (
          <span key={f.id} className="dj-flame">
            <Toy name="fire" />
          </span>
        ))}
    </span>
  );
}
