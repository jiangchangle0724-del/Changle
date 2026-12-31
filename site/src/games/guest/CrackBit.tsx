import { useEffect, useMemo, useRef, useState } from "react";
import { DARES, dealer } from "../../data/crack";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { CamButton, camDown, CamNote, Meter, Mirror, Private, Replay, useFaceCam } from "../../party/crack/Parts";
import { Sitting } from "../../party/crack/sitting";
import { pfft } from "../../party/crack/sound";
import { useTension } from "../../party/crack/useTension";
import { useWakeLock } from "../../party/sensors";
import { DARE_MS } from "../../shared/crack/rules";
import { Button } from "../../ui";
import { BitTop, type BitProps } from "./GuestStage";
import { Verdict } from "./Verdict";
import "../../party/crack/crack.css";

/** two things to be ridiculous with, one after the other */
const WHOLE_MS = 2 * DARE_MS;
/** what the card has the others do; on a mild one the game itself has ideas */
const DO: Record<2 | 3, T> = {
  2: { zh: "轮流对 TA 说一句情话，越肉麻越好", en: "Take turns saying something romantic. The cheesier the better" },
  3: { zh: "左边的人，对着 TA 的脖子和耳朵吹气", en: "Person on the left: blow on their neck and ears" },
};

/** 憋住别笑 for a dare: whoever was picked in front of this phone's camera, half a minute, everybody else trying. */
export default function CrackBit({ lang, heat, who, sound, onOver }: BitProps) {
  const zh = lang === "zh";
  const cam = useFaceCam();
  useWakeLock(true);
  const sitting = useMemo(() => new Sitting(1), []);
  const [phase, setPhase] = useState<"seat" | "calm" | "play" | "caught" | "won" | "lost">("seat");
  /** no camera, or they'd rather not: somebody watches their mouth and taps */
  const [eyes, setEyes] = useState(false);
  const [seen, setSeen] = useState(false);
  const [grin, setGrin] = useState(false);
  const [calm, setCalm] = useState(0);
  const [ms, setMs] = useState(0);
  const [caught, setCaught] = useState<{ sure: boolean; hid: boolean; frames: HTMLCanvasElement[] } | null>(null);
  useEffect(() => {
    void cam.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    cam.onLook = (faces, t) => {
      sitting.feed(faces, t);
      setSeen(sitting.seen);
      setGrin(sitting.laughing);
    };
    return () => {
      cam.onLook = null;
    };
  }, [cam, sitting]);
  const down = camDown(cam.status);
  const live = !eyes && cam.status === "on";

  const clock = useRef({ from: 0, spent: 0 });
  const now = () => clock.current.spent + performance.now() - clock.current.from;
  const play = () => {
    if (sound) sfx.yourTurn();
    haptic([20, 40, 20]);
    clock.current = { from: performance.now(), spent: 0 };
    sitting.arm();
    setMs(0);
    setPhase("play");
  };
  const begin = () => {
    haptic(12);
    if (eyes) return play();
    sitting.onReady = play;
    sitting.learn();
    setPhase("calm");
  };
  const crack = (hid: boolean, sure: boolean) => {
    if (phase !== "play") return;
    clock.current.spent = now();
    sitting.hold();
    if (sound) pfft();
    haptic([160, 60, 60]);
    if (eyes) return setPhase("lost");
    setCaught({ sure, hid, frames: cam.replay() });
    setPhase("caught");
  };
  sitting.onCrack = (_, c) => crack(c.why === "hide", c.sure);
  const pardon = () => {
    haptic(12);
    clock.current.from = performance.now();
    sitting.resume(0);
    setCaught(null);
    setPhase("play");
  };
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      const at = now();
      setMs(Math.min(WHOLE_MS, at));
      if (at < WHOLE_MS) return;
      sitting.hold();
      setPhase("won");
    }, 100);
    // (put away in the middle: this one never happened)
    const see = () => {
      if (document.visibilityState !== "hidden") return;
      sitting.look();
      setPhase("seat");
    };
    document.addEventListener("visibilitychange", see);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", see);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (phase !== "calm") return;
    const id = window.setInterval(() => setCalm(sitting.calm), 80);
    return () => window.clearInterval(id);
  }, [phase, sitting]);
  // the camera went (a call, another app): back to the chair
  useEffect(() => {
    if (!eyes && down && (phase === "play" || phase === "calm")) setPhase("seat");
  }, [down, eyes, phase]);
  useTension(phase === "play", sound, sitting.heads);
  const deal = useRef<(() => number) | null>(null);
  deal.current ??= dealer(DARES[lang].length);
  const step = Math.floor(ms / DARE_MS);
  const [dare, setDare] = useState(0);
  useEffect(() => {
    if (phase !== "play") return;
    setDare(deal.current!());
    if (step && sound) sfx.boop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "play" || phase === "caught", step]);

  if (phase === "won" || phase === "lost")
    return (
      <Verdict
        good={phase === "won"}
        title={phase === "won" ? (zh ? "憋住了！" : "Stone face!") : zh ? "噗！笑了" : "Pfft! You cracked"}
        says={phase === "won" ? (zh ? "全场都没把 TA 逗笑" : "Nobody could make them laugh") : zh ? `憋了 ${(clock.current.spent / 1000).toFixed(1)} 秒` : `Lasted ${(clock.current.spent / 1000).toFixed(1)}s`}
        sound={sound}
        onDone={() => onOver(phase === "won" ? "won" : "lost")}
      />
    );
  const left = Math.max(0, Math.ceil((WHOLE_MS - ms) / 1000));
  return (
    <div className="tg-crack" data-phase={phase}>
      <BitTop lang={lang} onQuit={() => onOver("done")}>
        {(phase === "play" || phase === "caught") && (
          <b className="tg-clock tabular" data-late={left <= 5 || undefined} aria-label={zh ? `还有 ${left} 秒` : `${left} seconds left`}>
            {left}
          </b>
        )}
      </BitTop>
      <div className="ck-floor" data-phase={phase}>
        {caught ? (
          <div className="ck-mirror" data-lit>
            <Replay frames={caught.frames} zh={zh} />
          </div>
        ) : eyes ? (
          <img className="tg-eyes" src="/art/v1/crack/stone.webp" alt="" width={330} height={330} draggable={false} />
        ) : (
          <Mirror cam={cam} heads={sitting.heads} labels={[who]}>
            <CamNote cam={cam} zh={zh} />
            {phase === "seat" && live && !cam.dark && (
              <p className="ck-note" role="status" data-ok={seen || undefined}>
                {seen ? (zh ? "看到了" : "Got you") : zh ? "坐到镜头前" : "Into the picture, please"}
              </p>
            )}
            {phase === "calm" && (
              <p className="ck-note" role="status" style={{ ["--come" as string]: calm }}>
                {!seen ? (zh ? "人不见了，坐回来" : "Lost you. Sit back in") : grin ? (zh ? "先笑完，板起脸来再开始" : "Laugh it out. It starts with a straight face") : zh ? "别笑，记一下你平时的脸" : "Straight face. Learning yours"}
              </p>
            )}
          </Mirror>
        )}
        <div className="ck-side">
          {caught ? (
            <div className="ck-verdict" role="alert">
              <h2>{caught.hid ? (zh ? `${who} 一直躲着镜头` : `${who} is hiding`) : caught.sure ? (zh ? `噗！${who} 笑场了` : `Pfft! ${who} cracked`) : zh ? `${who} 刚才笑了吗？` : `Did ${who} just laugh?`}</h2>
              <p>{zh ? "看一眼回放，大家说了算" : "Watch it again. The room decides"}</p>
            </div>
          ) : phase === "play" ? (
            <>
              <section className="ck-dare" key={step} aria-live="polite">
                <small>{zh ? "其他人，快上" : "Everyone else"}</small>
                <p>{heat === 1 ? DARES[lang][dare % DARES[lang].length] : DO[heat][lang]}</p>
              </section>
              {!eyes && (
                <div className="ck-meters">
                  <Meter heads={sitting.heads} i={0} name={who} zh={zh} />
                </div>
              )}
            </>
          ) : (
            <>
              <h2>{zh ? `${who} 坐镜头前，半分钟不许笑` : `${who}, face the camera. Half a minute without laughing`}</h2>
              {eyes ? <p className="ck-hint">{zh ? "找个人拿着手机，盯住 TA 的嘴角" : "Someone holds the phone and watches their mouth"}</p> : <Private zh={zh} />}
            </>
          )}
        </div>
      </div>
      <div className="tg-foot">
        {caught ? (
          <>
            <Button tone="quiet" size="lg" onClick={pardon}>
              {zh ? "没笑，接着憋" : "That's no laugh"}
            </Button>
            <Button size="lg" onClick={() => setPhase("lost")}>
              {zh ? "笑了" : "They laughed"}
            </Button>
          </>
        ) : phase === "play" ? (
          eyes && (
            <Button size="lg" onClick={() => crack(false, true)}>
              {zh ? `${who} 笑了` : `${who} laughed`}
            </Button>
          )
        ) : eyes ? (
          <Button size="lg" onClick={begin}>
            {zh ? "开始" : "Start"}
          </Button>
        ) : down || cam.status === "off" ? (
          <>
            <Button tone="quiet" size="lg" onClick={() => setEyes(true)}>
              {zh ? "不用摄像头" : "No camera"}
            </Button>
            <CamButton cam={cam} zh={zh} />
          </>
        ) : (
          <>
            <Button tone="quiet" size="lg" disabled={phase === "calm"} onClick={() => setEyes(true)}>
              {zh ? "不用摄像头" : "No camera"}
            </Button>
            <Button size="lg" disabled={phase === "calm" || !live || !seen} onClick={begin}>
              {phase === "calm" ? (zh ? "别笑…" : "Hold it…") : zh ? "坐好了，开始" : "Ready. Start"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
