import { Camera, Check, ChevronLeft, ChevronRight, Dices, Download, ImagePlus, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Choice, Toggle } from "../../games/Setup";
import type { Lang } from "../../i18n";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { SHOT_POSES } from "../../shared/shot/poses";
import { all, moments, PATIENCE, PICS, pointsOf, SHOOT_MS, type Awards, type Mark, type Pic, type Spot } from "../../shared/shot/rules";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { camTrouble } from "../camera/engine";
import { bodiesIn } from "./bodies";
import { fromFile, shotCam, type ShotCam } from "./cam";
import { mark, mover, type Move } from "./judge";
import { Drum } from "../stand/Stand";
import { Poser, Who } from "./Poser";
import { sharePoster, type Poster } from "./poster";
import { poseSay, PRIVATE, remark, SAFE, squadGel, squadName } from "./say";
import { chase, nudgeSound } from "./sound";
import { hush, say, talking } from "./voice";
import "../spill/spill.css";
import "./shot.css";

export type Named = (pid: string | null) => string;
/** The squad in their line, as the picture should show them. `marks`: how one picture went. */
export function Lineup({ line, name, zh, gel, marks, big = false }: { line: readonly Spot[]; name: Named; zh: boolean; gel: string; marks?: readonly Mark[]; big?: boolean }) {
  const who = useContext(Who);
  const row = (
    <ol className="sh-line" style={{ ["--sh" as string]: gel, ["--n" as string]: line.length }}>
      {line.map((s, i) => {
        const m = marks?.[i];
        return (
          <li key={s.pid} data-gone={(m && !m.seen) || undefined} data-off={(m && m.seen && !m.ok) || undefined}>
            <Poser pose={s.pose} who={who(s.pid)} mood={m ? (m.seen && m.ok ? "happy" : "dizzy") : "idle"} />
            <span className="sh-tag">
              <b>{name(s.pid)}</b>
              <span>{poseSay(s.pose, zh)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
  // (large: on a stand of their own, in the squad's colour)
  return big ? (
    <div className="sh-stage" style={{ ["--team" as string]: gel, ["--n" as string]: line.length }}>
      <Drum />
      {row}
    </div>
  ) : (
    row
  );
}

/** The others at work: who stands where, and in what. Tap somebody for another pose. */
export function Arrange({ line, name, zh, gel, onPose, onMove, onRandom }: { line: Spot[]; name: Named; zh: boolean; gel: string; onPose: (i: number, pose: number) => void; onMove: (i: number, by: -1 | 1) => void; onRandom: () => void }) {
  const [at, setAt] = useState<number | null>(null);
  const { lang } = useStore();
  const who = useContext(Who);
  const go = (i: number, by: -1 | 1) => (sfx.tap(), onMove(i, by));
  return (
    <>
      <ol className="sh-line sh-arrange" style={{ ["--sh" as string]: gel, ["--n" as string]: line.length }}>
        {line.map((s, i) => (
          <li key={s.pid}>
            <button type="button" className="sh-pick" onClick={() => (sfx.tap(), setAt(i))} aria-label={zh ? `${name(s.pid)}：${poseSay(s.pose, true)}，换一个` : `${name(s.pid)}: ${poseSay(s.pose, false)}. Change it`}>
              <Poser pose={s.pose} who={who(s.pid)} />
              <b>{name(s.pid)}</b>
              <span>{poseSay(s.pose, zh)}</span>
            </button>
            <div>
              <button type="button" disabled={!i} onClick={() => go(i, -1)} aria-label={zh ? `${name(s.pid)}往左` : `Move ${name(s.pid)} left`}>
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button type="button" disabled={i === line.length - 1} onClick={() => go(i, 1)} aria-label={zh ? `${name(s.pid)}往右` : `Move ${name(s.pid)} right`}>
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), onRandom())}>
        <Dices size={18} aria-hidden="true" /> {zh ? "全部随机" : "Surprise them"}
      </button>
      <Sheet open={at !== null} onClose={() => setAt(null)} lang={lang} title={at !== null && line[at] ? (zh ? `${name(line[at].pid)}摆什么` : `${name(line[at].pid)}'s pose`) : ""}>
        <div className="sh-poses" style={{ ["--sh" as string]: gel }}>
          {SHOT_POSES.map((_, k) => (
            <button
              key={k}
              type="button"
              aria-pressed={at !== null && line[at]?.pose === k}
              onClick={() => {
                sfx.tap();
                if (at !== null) onPose(at, k);
                setAt(null);
              }}
            >
              <Poser pose={k} />
              <span>{poseSay(k, zh)}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}

export const Safety = ({ zh }: { zh: boolean }) => (
  <p className="sh-safe">
    <TriangleAlert size={18} aria-hidden="true" /> {SAFE[zh ? "zh" : "en"]}
  </p>
);
export const Private = ({ zh }: { zh: boolean }) => (
  <p className="sh-private">
    <ShieldCheck size={16} aria-hidden="true" /> {PRIVATE[zh ? "zh" : "en"]}
  </p>
);

export type Settings = { squads: number; rounds: number; still: boolean };
export const settingsSay = (s: Settings, zh: boolean) => [zh ? `${s.squads} 队` : `${s.squads} squads`, zh ? `每队拍 ${s.rounds} 次` : s.rounds === 1 ? "one go each" : `${s.rounds} goes each`, s.still && (zh ? "原地版" : "on the spot")];
export function SettingsRows({ zh, value, range, onChange }: { zh: boolean; value: Settings; range: { min: number; max: number }; onChange: (s: Partial<Settings>) => void }) {
  return (
    <>
      <Choice label={zh ? "分几队" : "Squads"} value={value.squads} options={[2, 3, 4].map((n) => ({ value: n, label: n, off: n < range.min || n > range.max }))} onPick={(squads) => onChange({ squads })} />
      <Choice label={zh ? "每队拍几次" : "Goes each"} value={value.rounds} options={[1, 2, 3].map((n) => ({ value: n, label: n }))} onPick={(rounds) => onChange({ rounds })} />
      <Toggle label={zh ? "原地版" : "On the spot"} note={zh ? "地方小就开：人站着不走，只有镜头左右转" : "For small rooms: nobody walks, only the camera turns"} on={value.still} onChange={(still) => onChange({ still })} />
    </>
  );
}

/** The page's camera; it rests once no screen uses it. */
export function useShotCam(): ShotCam {
  const [cam] = useState(shotCam);
  const [, tick] = useState(0);
  useEffect(() => cam.on(() => tick((n) => n + 1)), [cam]);
  useEffect(() => {
    cam.users++;
    return () => {
      cam.users--;
      window.setTimeout(() => !cam.users && cam.stop(), 0);
    };
  }, [cam]);
  return cam;
}

const GO_MS = 2400;
/**
 * Twenty seconds on the whole screen, held up by one of the others with the squad looking at it. It takes its three
 * when it likes. Without a camera it only says 咔嚓: everybody holds it, and people judge.
 */
export function Shoot({ cam, line, name, zh, gel, still, sound, onSnap, onDone, onStop }: { cam: ShotCam; line: Spot[]; name: Named; zh: boolean; gel: string; still: boolean; sound: boolean; onSnap?: () => void; onDone: (pics: (HTMLCanvasElement | null)[]) => void; onStop: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [taken, setTaken] = useState(0);
  const [way, setWay] = useState<Move>("ok");
  const [flash, setFlash] = useState<HTMLCanvasElement | "eyes" | null>(null);
  const live = cam.status === "on";
  const done = useRef(onDone);
  done.current = onDone;
  const stop = useRef(onStop);
  stop.current = onStop;
  const snap = useRef(onSnap);
  snap.current = onSnap;
  const count = useRef(0);
  useEffect(() => {
    if (!live) return;
    box.current?.prepend(cam.video);
    cam.play();
  }, [cam, live]);
  useEffect(() => {
    const from = performance.now();
    const plan = moments(Math.random);
    const pics: (HTMLCanvasElement | null)[] = [];
    const m = mover();
    const feel = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      const r = e.rotationRate;
      // (some phones only send the pull of the earth with it: then the turning alone says)
      if (a?.x == null && r?.alpha == null) return;
      m.feed(performance.now(), Math.hypot(r?.alpha ?? 0, r?.beta ?? 0, r?.gamma ?? 0), Math.hypot(a?.x ?? 0, a?.y ?? 0, a?.z ?? 0));
    };
    window.addEventListener("devicemotion", feel);
    // (the phone's screen is turned away from whoever holds it: they are told out loud)
    const lang = zh ? "zh" : "en";
    if (sound) say(still ? "goStill" : ["go1", "go2"], lang, 0.05);
    let slower = 0;
    const quiet = sound ? chase(() => count.current, () => (talking() ? 0.4 : 1)) : () => {};
    let end = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const t = now - from;
      if (bar.current) bar.current.style.scale = `${Math.max(0, 1 - t / SHOOT_MS)} 1`;
      const how = m.now(now);
      setWay(how);
      if (how === "still") {
        m.nudged(now);
        if (sound && !talking() && !say(still ? "turn1" : ["move1", "move2"], lang)) nudgeSound();
        haptic([40, 60, 40]);
      }
      if (how === "fast" && sound && now - slower > 4000 && !talking()) {
        slower = now;
        say(["fast1", "fast2"], lang);
      }
      const due = plan[pics.length];
      if (due !== undefined && t >= due && (how !== "fast" || t >= due + PATIENCE)) {
        const pic = cam.status === "on" ? cam.photo() : null;
        pics.push(pic);
        count.current = pics.length;
        setTaken(pics.length);
        setFlash(pic ?? "eyes");
        if (sound) sfx.shutter();
        haptic(60);
        snap.current?.();
        window.setTimeout(() => setFlash(null), 620);
        if (sound && pics.length === PICS - 1) {
          // (after what it is saying, and only if there's time for it before the third)
          const wait = Math.max(0.45, talking() + 0.1);
          if ((plan[PICS - 1] - t) / 1000 > wait + 1.4) say("last", lang, wait);
        }
      }
      if (t >= SHOOT_MS && !end) {
        end = 1;
        quiet();
        if (sound) say(pics.some(Boolean) ? ["done1", "done2"] : "doneEyes", lang, 0.15);
        done.current(pics);
      }
    }, 50);
    const hide = () => document.visibilityState === "hidden" && stop.current();
    document.addEventListener("visibilitychange", hide);
    return () => {
      quiet();
      if (!end) hush();
      window.clearInterval(id);
      window.removeEventListener("devicemotion", feel);
      document.removeEventListener("visibilitychange", hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (kept a moment on the word: it would flicker)
  const [word, setWord] = useState<"fast" | "still" | null>(null);
  useEffect(() => {
    if (way === "ok") {
      const id = window.setTimeout(() => setWord(null), 900);
      return () => window.clearTimeout(id);
    }
    setWord(way);
  }, [way]);
  // (the first picture is never in the first two seconds: time to say what to do)
  const [go, setGo] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setGo(false), GO_MS);
    return () => window.clearTimeout(id);
  }, []);
  return createPortal(
    <div className="sh-shoot" ref={box} data-live={live || undefined} style={{ ["--sh" as string]: gel }}>
      <div className="sh-top">
        <Lineup line={line} name={name} zh={zh} gel={gel} />
        <div className="sh-time">
          <i ref={(el) => void (bar.current = el)} />
        </div>
      </div>
      <button type="button" className="sh-stop" onClick={onStop} aria-label={zh ? "不拍了" : "Stop"}>
        <X size={24} aria-hidden="true" />
      </button>
      {!live && (
        <p className="sh-blind">
          <Camera size={64} aria-hidden="true" />
          {zh ? "听到咔嚓就定住，大家看谁对" : "Freeze at the click. Everybody judges"}
        </p>
      )}
      {(word || go) && (
        <p className="sh-word" role="status">
          {word === "fast" ? (zh ? "太快了，慢一点" : "Too fast. Slow down") : word ? (still ? (zh ? "镜头转起来" : "Turn the camera") : zh ? "走起来，别站着" : "Keep moving!") : still ? (zh ? "动作别散！" : "Hold that pose!") : zh ? "追！动作别散" : "Go! Hold that pose"}
        </p>
      )}
      <ol className="sh-count" aria-label={zh ? `拍了 ${taken} 张` : `${taken} taken`}>
        {Array.from({ length: PICS }, (_, i) => (
          <li key={i} data-on={i < taken || undefined} />
        ))}
      </ol>
      {flash && <div className="sh-flash" data-calm={reduced() || undefined}>{flash !== "eyes" && <Snap pic={flash} />}</div>}
    </div>,
    document.body,
  );
}

/** A picture that is only in this page's memory. */
export function Snap({ pic, className = "" }: { pic: HTMLCanvasElement; className?: string }) {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = at.current!;
    c.width = pic.width;
    c.height = pic.height;
    c.getContext("2d")!.drawImage(pic, 0, 0);
  }, [pic]);
  return <canvas ref={at} className={className} role="img" />;
}

const EMPTY = (line: readonly Spot[]): Pic => line.map(() => ({ seen: true, ok: true, sure: false }));
/** The three pictures, looked at by the phone and then by everybody: tap a name to change what it says. */
export function useJudged(pics: (HTMLCanvasElement | null)[] | null, line: readonly Spot[]) {
  const [marks, setMarks] = useState<Pic[]>([]);
  const [busy, setBusy] = useState(false);
  // what has been looked at: a photo of somebody's own that is put in later is looked at by itself, and what people
  // have already said about the others stands
  const done = useRef<(HTMLCanvasElement | null | undefined)[]>([]);
  useEffect(() => {
    if (!pics) {
      done.current = [];
      setMarks([]);
      return;
    }
    let on = true;
    const fresh = pics.map((p, i) => done.current[i] !== p);
    done.current = pics.map((p, i) => (p && fresh[i] ? undefined : p));
    setMarks((was) => pics.map((_, i) => (fresh[i] || !was[i] ? EMPTY(line) : was[i])));
    const todo = pics.flatMap((p, i) => (p && fresh[i] ? [{ p, i }] : []));
    setBusy(todo.length > 0);
    void (async () => {
      for (const { p, i } of todo) {
        try {
          // (no network, an old phone: people judge)
          const m = mark(await Promise.race([bodiesIn(p), new Promise<never>((_, no) => window.setTimeout(() => no(new Error("slow")), 20_000))]), line);
          if (!on) return;
          done.current[i] = p;
          setMarks((x) => x.map((y, k) => (k === i ? m : y)));
        } catch {
          if (on) for (const t of todo) done.current[t.i] = t.p;
          break;
        }
      }
      if (on) setBusy(false);
    })();
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pics]);
  return { marks, setMarks, busy };
}
/** What the phone thinks of them, out loud: once for each lot of pictures, when it has looked and has finished talking. */
export function useVerdict(judged: { marks: Pic[]; busy: boolean }, pics: (HTMLCanvasElement | null)[] | null, on: boolean, lang: Lang) {
  const told = useRef(true);
  useEffect(() => {
    if (!pics) told.current = false;
  }, [pics]);
  const ready = on && !judged.busy && !!pics?.some(Boolean) && judged.marks.length > 0;
  useEffect(() => {
    if (!ready || told.current) return;
    told.current = true;
    const line = remark(judged.marks);
    if (line) say(line, lang, talking() + 0.25);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
}
/** in it and right → in it, not right → not in it → … */
const turnOver = (m: Mark): Mark => (m.seen ? (m.ok ? { seen: true, ok: false, sure: true } : { seen: false, ok: false, sure: true }) : { seen: true, ok: true, sure: true });

export function JudgePics({ pics, line, marks, busy, name, zh, gel, onMarks, onPic }: { pics: (HTMLCanvasElement | null)[]; line: readonly Spot[]; marks: Pic[]; busy: boolean; name: Named; zh: boolean; gel: string; onMarks: (m: Pic[]) => void; onPic: (i: number, pic: HTMLCanvasElement) => void }) {
  const who = useContext(Who);
  return (
    <div className="sh-judge" style={{ ["--sh" as string]: gel }}>
      {pics.map((pic, i) => (
        <section key={i} data-full={(marks[i] && !busy && all(marks[i])) || undefined}>
          {pic ? (
            <Snap pic={pic} />
          ) : (
            <label className="sh-own">
              <ImagePlus size={24} aria-hidden="true" />
              {zh ? "用系统相机拍了？放进来" : "Took it with your camera app? Add it"}
              <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && void fromFile(e.target.files[0]).then((c) => c && onPic(i, c))} />
            </label>
          )}
          <div className="sh-marks">
            {line.map((s, k) => {
              const m = marks[i]?.[k];
              if (!m) return null;
              return (
                <button
                  key={s.pid}
                  type="button"
                  disabled={busy}
                  data-is={busy ? "wait" : !m.seen ? "gone" : !m.ok ? "off" : m.sure ? "ok" : "maybe"}
                  onClick={() => (sfx.tap(), onMarks(marks.map((p, a) => (a === i ? p.map((x, b) => (b === k ? turnOver(x) : x)) : p))))}
                >
                  <Poser pose={s.pose} who={who(s.pid)} mood={busy || (m.seen && m.ok) ? "idle" : "dizzy"} />
                  <span>
                    <b>{name(s.pid)}</b>
                    <small>{busy ? "…" : !m.seen ? (zh ? "没入镜" : "Not in it") : !m.ok ? (zh ? "动作不对" : "Wrong pose") : m.sure ? (zh ? "对了" : "Right") : zh ? "大家看" : "You decide"}</small>
                  </span>
                  {!busy && (m.seen && m.ok ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />)}
                </button>
              );
            })}
          </div>
          <p className="tabular">{busy ? (zh ? "手机在看…" : "Having a look…") : `+${pointsOf(marks[i] ?? [])}${all(marks[i] ?? []) ? (zh ? "，全员到齐" : ", the whole squad!") : ""}`}</p>
        </section>
      ))}
    </div>
  );
}

/** How the squads stand. */
export function Board({ rows, zh, uneven }: { rows: { squad: number; points: number; rate: number }[]; zh: boolean; uneven: boolean }) {
  return (
    <>
      <ol className="sh-board">
        {rows.map((r) => (
          <li key={r.squad} style={{ ["--sh" as string]: squadGel(r.squad) }}>
            <i style={{ inlineSize: `${Math.round(r.rate * 100)}%` }} />
            <b>{squadName(r.squad, zh)}</b>
            <span className="tabular">
              {r.points}
              {uneven && <small> {Math.round(r.rate * 100)}%</small>}
            </span>
          </li>
        ))}
      </ol>
      {uneven && <p className="sp-note">{zh ? "人数不一样，按得分率排" : "Different sizes, so ranked by share of points"}</p>}
    </>
  );
}

export type Shot = { squad: number; line: Spot[]; pic: HTMLCanvasElement | null; marks: Pic };
/** The night's photo wall. Whoever wasn't in a picture is drawn next to it, blank. */
export function Wall({ shots, name, zh }: { shots: Shot[]; name: Named; zh: boolean }) {
  const { lang } = useStore();
  const who = useContext(Who);
  const [failed, setFailed] = useState(false);
  if (!shots.length) return null;
  return (
    <section className="sh-wall" aria-label={zh ? "照片墙" : "Photo wall"}>
      {shots.map((s, i) => (
        <figure key={i} style={{ ["--sh" as string]: squadGel(s.squad), ["--tilt" as string]: `${((i * 37) % 7) - 3}deg` }}>
          <div>
            {s.pic ? <Snap pic={s.pic} /> : <Lineup line={s.line} name={name} zh={zh} gel={squadGel(s.squad)} marks={s.marks} />}
            {s.pic && (
              <span className="sh-gone">
                {s.marks.map((m, k) => !m.seen && <Poser key={k} pose={s.line[k].pose} who={who(s.line[k].pid)} mood="dizzy" />)}
              </span>
            )}
          </div>
          <figcaption>
            <b>{squadName(s.squad, zh)}</b> +{pointsOf(s.marks)}
            {s.marks.some((m) => !m.seen) && <small>{zh ? `少了 ${s.marks.flatMap((m, k) => (m.seen ? [] : name(s.line[k].pid))).join("、")}` : `Missing: ${s.marks.flatMap((m, k) => (m.seen ? [] : name(s.line[k].pid))).join(", ")}`}</small>}
          </figcaption>
          {s.pic && (
            <button
              type="button"
              aria-label={zh ? "存下这张" : "Save this one"}
              onClick={() => {
                haptic(10);
                void import("./poster").then((m) => m.saveShot(s.pic!, lang, i)).then((out) => out && trackShare("shot"), () => setFailed(true));
              }}
            >
              <Download size={18} aria-hidden="true" />
            </button>
          )}
        </figure>
      ))}
      {failed && <p role="status">{zh ? "没存成，再试一次" : "That didn't save. Try again"}</p>}
    </section>
  );
}

export function awardLines(a: Awards, name: Named, zh: boolean): { label: string; who: string; say: string }[] {
  return [
    a.star && { label: zh ? "镜头宠儿" : "Born for the Camera", who: name(a.star.pid), say: zh ? `${a.star.n} 张全对` : `${a.star.n} spot on` },
    a.ghost && { label: zh ? "查无此人" : "Who?", who: name(a.ghost.pid), say: zh ? `${a.ghost.n} 张没入镜` : `missing from ${a.ghost.n}` },
    a.full > 0 && { label: zh ? "全员到齐" : "Everybody in, everybody right", who: "", say: zh ? `${a.full} 张` : String(a.full) },
  ].filter((x) => !!x);
}
export function AwardList({ lines }: { lines: ReturnType<typeof awardLines> }) {
  return (
    <dl className="sp-awards">
      {lines.map((l) => (
        <div key={l.label}>
          <dt>{l.label}</dt>
          <dd>
            {l.who} <b className="tabular">{l.say}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** the night's best pictures first, as the poster wants them */
export const wallShots = (shots: readonly Shot[], zh: boolean): Poster["shots"] =>
  [...shots]
    .sort((a, b) => pointsOf(b.marks) - pointsOf(a.marks))
    .map((s) => ({ ...s, gel: getComputedStyle(document.documentElement).getPropertyValue(squadGel(s.squad).slice(4, -1)).trim(), label: `${squadName(s.squad, zh)} +${pointsOf(s.marks)}` }));

export function SharePoster({ make, zh }: { make: () => Poster; zh: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        sharePoster(make())
          .then((out) => {
            if (out) trackShare("shot");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <Download size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在拼…" : "Putting it up…") : zh ? "存下照片墙" : "Save the photo wall"}
    </button>
  );
}

/** What is wrong with the camera, if anything, and the way on without it. */
export function CamNote({ cam, zh, children }: { cam: ShotCam; zh: boolean; children?: ReactNode }) {
  const says = camTrouble(cam.status, zh);
  if (!says || cam.status === "loading") return null;
  return (
    <div className="sh-trouble" role="status">
      <p>{says}</p>
      {children}
    </div>
  );
}
