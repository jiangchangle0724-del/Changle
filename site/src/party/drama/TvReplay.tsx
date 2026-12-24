import { Camera as CameraIcon, CameraOff, Circle } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { MOODS } from "../../data/dramaKit";
import { NG_WHYS, ngSide, ngTime } from "../../data/dramaNg";
import { useRoomEvent } from "../../online/RoomContext";
import type { DramaView } from "../../shared/protocol";
import { useLang } from "../../tv/show";
import { canFilm, openCamera, Reel, type Clip, type Moment, type MomentKind } from "./replay";

/*
 * 名场面录像回放 on the big screen (replay.ts films): the switch on the big screen's playbill, a red
 * light while a scene is filmed, the best moment of each scene played back while the house votes,
 * and the night's best moments at the curtain call.
 */

const KEY = "drama.camera";

export type Camera = {
  state: "none" | "off" | "asking" | "on" | "denied";
  reel: RefObject<Reel | null>;
  stream: RefObject<MediaStream | null>;
  turnOn: () => void;
  turnOff: () => void;
  /** the acts filmed tonight, in order, with their titles */
  acts: RefObject<{ key: string; title: { zh: string; en: string } }[]>;
};

/** The big screen's camera: off until someone turns it on here (remembered on this device only). */
export function useCamera(): Camera {
  const [state, setState] = useState<Camera["state"]>(() => (canFilm() ? "off" : "none"));
  const reel = useRef<Reel | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const acts = useRef<{ key: string; title: { zh: string; en: string } }[]>([]);
  const asking = useRef(false);
  const alive = useRef(true);
  const turnOn = async () => {
    if (!canFilm() || reel.current || asking.current) return;
    asking.current = true;
    setState("asking");
    try {
      const s = await openCamera();
      asking.current = false;
      // the screen went away while the browser asked: the camera goes straight off again
      if (!alive.current) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      reel.current = new Reel(s);
      setState("on");
      try {
        localStorage.setItem(KEY, "on");
      } catch {
        /* not remembered, still on */
      }
    } catch {
      asking.current = false;
      if (alive.current) setState("denied");
    }
  };
  const turnOff = () => {
    reel.current?.close();
    reel.current = null;
    stream.current = null;
    acts.current = [];
    setState(canFilm() ? "off" : "none");
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing remembered */
    }
  };
  useEffect(() => {
    alive.current = true;
    // back on this page with the camera on: ask again (a browser that remembers says yes at once)
    let want = false;
    try {
      want = localStorage.getItem(KEY) === "on";
    } catch {
      /* no memory here */
    }
    if (want) void turnOn();
    return () => {
      alive.current = false;
      reel.current?.close();
      reel.current = null;
      stream.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { state, reel, stream, turnOn: () => void turnOn(), turnOff, acts };
}

/** Which act is on, as the reel files it. */
export const actKey = (v: DramaView) => `${v.round}|${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh ?? ""}`;

/**
 * Filming the scenes and marking what's worth seeing again: the twist, each call from the house,
 * a storm of roses or of tomatoes; in 不 NG 挑战 the outtakes, and a team getting to the end.
 */
export function useFilming(v: DramaView, cam: Camera, nameOf: (pid: string) => string) {
  const key = actKey(v);
  const on = cam.state === "on";
  useEffect(() => {
    const reel = cam.reel.current;
    if (!reel) return;
    if (v.phase === "act") {
      const title = v.scene?.title ?? v.classic?.title ?? v.read?.title ?? v.pk?.line ?? { zh: "", en: "" };
      if (!cam.acts.current.some((a) => a.key === key)) cam.acts.current.push({ key, title });
      reel.begin(key);
    } else reel.end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, key, on]);
  const mark = (kind: MomentKind, weight: number, label?: { zh: string; en: string }) => {
    return v.phase === "act" ? (cam.reel.current?.mark({ at: performance.now(), weight, kind, label }) ?? null) : null;
  };
  // an NG: whose, and what for as soon as a judge says (into the next take, sometimes)
  const ng = v.ng?.act ?? null;
  const slip = useRef<Moment | null>(null);
  useEffect(() => {
    if (!ng) return;
    const team = ngSide(ng.order[ng.turn]).name;
    if (ng.stage === "ng") slip.current = mark("ng", 6, { zh: `${team.zh} NG！从头再来`, en: `${team.en}: cut! From the top` });
    const row = ng.rows[ng.rows.length - 1];
    if (ng.stage === "out" && row && !row.out) mark("end", row.takes === 1 ? 4 : 2, { zh: `${team.zh}${row.takes === 1 ? "一条过" : "拍完了"}：${ngTime(row.ms, true)}`, en: `${team.en}${row.takes === 1 ? ", in one take" : ""}: ${ngTime(row.ms, false)}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ng?.stage, ng?.turn, key]);
  useEffect(() => {
    if (!ng || ng.why === null || !slip.current) return;
    const team = ngSide(ng.order[ng.turn]).name;
    slip.current.label = { zh: `${team.zh} NG：${NG_WHYS[ng.why].zh}`, en: `${team.en}, cut: ${NG_WHYS[ng.why].en.toLowerCase()}` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ng?.why, ng?.ngs]);
  useEffect(() => {
    if (v.twist) mark("twist", 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!v.twist, key]);
  const call = (v.calls ?? [])[(v.calls ?? []).length - 1];
  useEffect(() => {
    if (!call) return;
    const mood = call.kind === "mood" ? MOODS[call.mood] : null;
    const who = call.to ? nameOf(call.to) : "";
    mark("call", mood ? 3 : 2, mood ? { zh: `「${who}，${mood.zh}！」`, en: `“${who}, ${mood.en.toLowerCase()}!”` } : { zh: "「换个说法！」", en: "“New choice!”" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.at]);
  // a storm: four or more of a kind within three seconds, one mark each few seconds
  const storm = useRef({ roses: [] as number[], tomatoes: [] as number[], at: { roses: 0, tomatoes: 0 } });
  useRoomEvent((e) => {
    if (!on || e.k !== "fx" || e.fx !== "toss" || !e.data || v.phase !== "act") return;
    const kind = e.data[0] === 0 ? "roses" : "tomatoes";
    const s = storm.current;
    const t = performance.now();
    s[kind] = [...s[kind].filter((x) => t - x < 3000), t];
    if (s[kind].length >= 4 && t - s.at[kind] > 6000) {
      s.at[kind] = t;
      mark(kind, (kind === "tomatoes" ? 3 : 2) + s[kind].length / 4);
    }
  });
}

/** The camera's switch on the playbill, with what it does and where the pictures stay. */
export function CameraPanel({ cam }: { cam: Camera }) {
  const { zh } = useLang();
  const preview = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = preview.current;
    if (el && cam.state === "on" && cam.stream.current) {
      el.srcObject = cam.stream.current;
      void el.play().catch(() => {});
    }
  }, [cam.state, cam.stream]);
  if (cam.state === "none") return null;
  return (
    <div className="tvd-cam">
      <p className="tvd-cam-head">
        <CameraIcon size={26} aria-hidden="true" />
        <strong>{zh ? "录名场面" : "Film the best bits"}</strong>
      </p>
      {cam.state === "on" ? (
        <>
          <video className="tvd-cam-preview" ref={preview} muted playsInline aria-label={zh ? "摄像头看到的" : "What the camera sees"} />
          <p className="tvd-cam-note">{zh ? "每一幕都会录下来，揭晓和谢幕时回放名场面。录像只在这台设备上，不上传，关掉页面就没了。" : "Every scene is filmed; the best moments play back at the reveal and the curtain call. It all stays on this device, nothing is uploaded, and it's gone when the page closes."}</p>
          <button type="button" className="tvd-cam-btn" onClick={cam.turnOff}>
            <CameraOff size={22} aria-hidden="true" />
            {zh ? "关掉摄像头，删掉录像" : "Camera off, recordings deleted"}
          </button>
        </>
      ) : (
        <>
          <p className="tvd-cam-note">
            {cam.state === "denied"
              ? zh
                ? "没拿到摄像头：在浏览器地址栏旁边允许摄像头和麦克风，再点一次。"
                : "The camera wasn't allowed: allow the camera and microphone next to the address bar, then try again."
              : zh
                ? "用这台设备的摄像头录下每一幕，揭晓和谢幕时回放名场面。录像只在这台设备上，不上传。"
                : "This device's camera films each scene and plays the best moments back at the reveal and the curtain call. It all stays on this device; nothing is uploaded."}
          </p>
          <button type="button" className="tvd-cam-btn is-on" disabled={cam.state === "asking"} onClick={cam.turnOn}>
            <CameraIcon size={22} aria-hidden="true" />
            {cam.state === "asking" ? (zh ? "等你在浏览器里允许……" : "Allow it in the browser…") : zh ? "打开摄像头" : "Turn the camera on"}
          </button>
        </>
      )}
    </div>
  );
}

/** A red light while a scene is filmed. */
export function RecLight() {
  const { zh } = useLang();
  return (
    <span className="tvd-rec" role="status">
      <Circle size={16} fill="currentColor" aria-hidden="true" />
      {zh ? "录像中" : "Filming"}
    </span>
  );
}

const CAPTION: Record<MomentKind, { zh: string; en: string }> = {
  twist: { zh: "剧情反转那一刻", en: "The moment of the twist" },
  call: { zh: "台下喊了一嗓子", en: "A call from the house" },
  roses: { zh: "玫瑰雨", en: "A rain of roses" },
  tomatoes: { zh: "番茄雨", en: "A tomato storm" },
  ng: { zh: "NG！从头再来", en: "Cut! From the top" },
  end: { zh: "最后十秒", en: "The last ten seconds" },
};

/** How long a clip runs on the screen (s): its pieces, at most nine seconds. */
export const clipSeconds = (c: Clip) => Math.min(9, c.pieces.length * 4);

/**
 * One clip on the screen: its pieces one after another, two players taking turns so the next is
 * ready before this one ends; framed like a replay, with what happened as its caption.
 */
export function ReplayPlayer({ clip, title, onDone }: { clip: Clip; title?: string; onDone: () => void }) {
  const { zh } = useLang();
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const [front, setFront] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const one = a.current;
    const two = b.current;
    if (!one || !two) return;
    const els = [one, two];
    // the pieces' addresses live as long as this playing does
    const urls = clip.pieces.map((p) => URL.createObjectURL(p));
    const load = (el: HTMLVideoElement, i: number) => {
      if (i < urls.length) {
        el.src = urls[i];
        el.load();
      }
    };
    const play = (el: HTMLVideoElement) =>
      void el.play().catch(() => {
        // a screen that won't play it with sound plays it silent
        el.muted = true;
        void el.play().catch(() => done.current());
      });
    let k = 0;
    load(els[0], 0);
    load(els[1], 1);
    els.forEach((el, which) => {
      el.onended = () => {
        k += 1;
        if (k >= urls.length) return done.current();
        const next = els[1 - which];
        setFront(1 - which);
        play(next);
        load(el, k + 1);
      };
    });
    play(els[0]);
    const stop = window.setTimeout(() => done.current(), clipSeconds(clip) * 1000 + 1500);
    return () => {
      window.clearTimeout(stop);
      els.forEach((el) => {
        el.onended = null;
        el.pause();
        el.removeAttribute("src");
        el.load();
      });
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);
  const m = clip.moment;
  const caption = m.label ?? CAPTION[m.kind];
  return (
    <div className="tvd-replay">
      <div className="tvd-replay-frame">
        <video ref={a} className={front === 0 ? "is-front" : ""} playsInline aria-hidden="true" />
        <video ref={b} className={front === 1 ? "is-front" : ""} playsInline aria-hidden="true" />
        <span className="tvd-replay-tag">
          <Circle size={14} fill="currentColor" aria-hidden="true" />
          {zh ? "名场面回放" : "Replay"}
        </span>
        <p className="tvd-replay-caption">
          {title && <small>{title}</small>}
          {zh ? caption.zh : caption.en}
        </p>
      </div>
    </div>
  );
}

/**
 * While the house votes (the big screen has nothing else to do, and the scene is fresh in mind):
 * the scene's best moment, if the camera caught one. Not at the reveal: the act's stamp lands there.
 */
export function VoteReplay({ v, cam, onPlaying }: { v: DramaView; cam: Camera; onPlaying: (on: boolean) => void }) {
  const [clip, setClip] = useState<Clip | null>(null);
  const key = actKey(v);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const best = cam.reel.current?.best(key, 1)[0] ?? null;
      if (best) {
        setClip(best);
        onPlaying(true);
      }
    }, 2500);
    return () => {
      window.clearTimeout(id);
      onPlaying(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!clip) return null;
  return (
    <ReplayPlayer
      clip={clip}
      onDone={() => {
        setClip(null);
        onPlaying(false);
      }}
    />
  );
}
