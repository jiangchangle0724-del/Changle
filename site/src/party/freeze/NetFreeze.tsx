import { Camera, CameraOff, Check, Crown, Hand, Pause, Play, Smartphone, Snail } from "lucide-react";
import { useEffect, useMemo, useState, useRef } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { audioRunning, onAudioReset } from "../../lib/audio/engine";
import { holdBackground, type GrooveId } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useCue, useRoom } from "../../online/RoomContext";
import { usePlayers, useWatching } from "../../online/players";
import { HostButton, HostRow, Waiting } from "../../online/games/common";
import type { FreezeView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { useSecondsLeft } from "../common";
import { enableSensors, perfAt, useSensorStatus, useWakeLock } from "../sensors";
import { SLOW_GRACE_MS } from "../../shared/engine/games/freeze";
import { FreezeCamera } from "./camera";
import { CamPanel, camTrouble, useFreezeCam } from "./camview";
import { startFreezeGroove, type FreezeGroove } from "./groove";
import { useDancing, useFreezeWatch, useSlowWatch } from "./motion";
import { PoseCard, Stage, stagePose, StillMeter, type StagePhase } from "./parts";
import { PosePic } from "./poses";
import { kickAudio, SoundLine } from "./sound";
import "../../styles/party.css";
import { Moment } from "../../components/Figure";

/** a moment to stop after the cut before a held phone judges itself; striking a pose takes longer */
const GRACE_MS = 700;
const POSE_GRACE_MS = 1100;

export function NetFreeze({ v, onLeave }: { v: FreezeView; onLeave: () => void }) {
  // the dance floor has its own music: the lounge music waits
  useEffect(() => holdBackground(), []);
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const seats = room?.seats ?? [];
  // who dances: the players (someone just watching isn't on the floor)
  const players = usePlayers();
  const justWatching = useWatching();
  const seat = (id: string) => seats.find((s) => s.id === id);
  const sensors = useSensorStatus();
  const alive = v.alive.includes(me);
  const caught = v.moved.includes(me);
  const knockout = v.mode === "out";
  // a phone just watching (or out of the game) can stand on the table as the camera
  const fc = useFreezeCam();
  const isCam = v.cam === me;
  const offFloor = justWatching || (!alive && v.phase !== "ready");
  const camLive = isCam && (fc.status === "on" || fc.status === "loading");
  useWakeLock(v.phase === "dance" || v.phase === "freeze" || (isCam && v.phase !== "end"));

  // tell the table this phone can feel itself move
  useEffect(() => {
    if (sensors === "on" && !v.sensors.includes(me)) g("sensor", { on: true });
  }, [sensors, v.sensors, me, g]);

  // every phone plays the same track and cuts at the same instant
  const restart = useRef<() => void>(() => {});
  useEffect(() => {
    if (v.phase !== "dance") return;
    const startPerf = perfAt(v.musicAt, now());
    const stopPerf = perfAt(v.stopAt, now());
    const slowAtPerf = v.slowAt ? perfAt(v.slowAt, now()) : undefined;
    const slowEndPerf = v.slowEnd ? perfAt(v.slowEnd, now()) : undefined;
    let h: FreezeGroove | null = null;
    let gone = false;
    const quiet = () => {
      try {
        h?.stop(0.05);
      } catch {
        /* a context being replaced */
      }
      h = null;
    };
    // start on the shared beat, or join it on the next step. Only while the sound runs: a stopped
    // context's clock stands still, and a groove laid on it would play late and out of step
    const play = () => {
      if (gone || !audioRunning() || performance.now() > stopPerf - 300) return;
      quiet();
      h = startFreezeGroove(v.groove as GrooveId, { startPerf, slowAtPerf, slowEndPerf });
      h?.stopAt(stopPerf);
    };
    restart.current = () => void kickAudio().then(play);
    // before the first beat (the server leaves 1.8 s): stop and start this phone's sound, so a
    // context an iPhone left silent plays again (sound.tsx), then start
    void kickAudio().then(play);
    // a phone whose sound was asleep, or whose page was hidden, joins the beat once it is back
    const again = window.setInterval(() => {
      if (!h) play();
    }, 250);
    // the engine replaced a context that wouldn't play: the music goes on, on the new one
    const offReset = onAudioReset(() => {
      quiet();
    });
    const cut = window.setTimeout(
      () => {
        sfx.scratch();
        haptic([60, 40, 60]);
      },
      Math.max(0, v.stopAt - now()),
    );
    return () => {
      gone = true;
      window.clearInterval(again);
      window.clearTimeout(cut);
      offReset();
      quiet();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, v.musicAt, v.stopAt]);

  // the freeze: after a moment to stop, a held phone that moves gives its owner away
  const [listening, setListening] = useState(false);
  useEffect(() => {
    if (v.phase !== "freeze") {
      setListening(false);
      return;
    }
    const a = window.setTimeout(() => setListening(true), Math.max(0, v.stopAt + (v.pose >= 0 ? POSE_GRACE_MS : GRACE_MS) - now()));
    const b = window.setTimeout(() => setListening(false), Math.max(0, v.judgeAt - 250 - now()));
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round]);
  const watching = listening && alive && sensors === "on" && !caught;
  // one report per freeze
  const reported = useRef(-1);
  const still = useFreezeWatch(watching, () => {
    if (reported.current === v.round) return;
    reported.current = v.round;
    g("moved");
    sfx.wrong();
    haptic(300);
  });
  // the slow stretch: after a moment to slow down, a held phone that moves fast gives its owner away
  const [slowListening, setSlowListening] = useState(false);
  useEffect(() => {
    setSlowListening(false);
    if (v.phase !== "dance" || !v.slowAt) return;
    const a = window.setTimeout(() => setSlowListening(true), Math.max(0, v.slowAt + SLOW_GRACE_MS - now()));
    const b = window.setTimeout(() => setSlowListening(false), Math.max(0, Math.min(v.slowEnd, v.stopAt) - 150 - now()));
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, v.slowAt]);
  useSlowWatch(slowListening && alive && sensors === "on" && !caught, () => {
    if (reported.current === v.round) return;
    reported.current = v.round;
    g("moved");
    sfx.wrong();
    haptic(300);
  });
  // the camera's phone: a fresh picture each round; after the time to stop (and strike the pose)
  // it boxes whoever moves; at the end of the hold it keeps the photo and tells the table how many
  useEffect(() => {
    if (!isCam) return;
    const c = fc.get();
    if (v.phase === "dance") c.live();
    if (v.phase !== "freeze") return;
    const a = window.setTimeout(() => c.arm(), Math.max(0, v.stopAt + (v.pose >= 0 ? POSE_GRACE_MS : GRACE_MS) - now()));
    const b = window.setTimeout(
      () => {
        c.hold();
        g("camsaw", { n: c.status === "on" ? c.moved : 0 });
      },
      Math.max(0, v.judgeAt - 500 - now()),
    );
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCam, v.phase, v.round]);
  // a camera that can't see stands down, and doesn't keep the table waiting
  useEffect(() => {
    if (isCam && (fc.status === "denied" || fc.status === "noCamera" || fc.status === "failed")) g("cam", { on: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCam, fc.status]);
  useEffect(() => {
    if (isCam && v.phase === "check" && fc.status !== "on") g("camdone");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCam, v.phase, v.round]);
  const checkIn = useSecondsLeft(v.phase === "check" ? v.checkAt : null, now);
  const camNote = isCam ? camTrouble(fc.status, zh) : null;
  // a phone in the hand that stops dancing gets a nudge (no penalty)
  const dancing = useDancing(v.phase === "dance" && alive && sensors === "on");
  useCue(v.phase === "result" && v.moved.length > 0, () => sfx.sadTrombone(0.7));
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);
  // the music's first beat and the end of the hold, on this phone's clock (once per round)
  const startPerf = useMemo(() => perfAt(v.musicAt, now()), [v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const holdEnds = useMemo(() => perfAt(v.judgeAt, now()), [v.judgeAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const slowAtPerf = useMemo(() => (v.slowAt ? perfAt(v.slowAt, now()) : undefined), [v.slowAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const slowEndPerf = useMemo(() => (v.slowEnd ? perfAt(v.slowEnd, now()) : undefined), [v.slowEnd]); // eslint-disable-line react-hooks/exhaustive-deps

  const rules = (
    <p>
      {custom
        ? zh
          ? "所有手机同时放同一首歌。音乐响就跳，音乐一停所有人定住。把手机拿在手里跳，手机会自己感觉你有没有动；没开动作感应的，主人当裁判抓人，自己动了也可以自首。定格造型开着时，每轮有一个造型，跳的时候就看得到，音乐一停马上摆好，没摆好也算动了。慢动作开着时，从第二轮起，有的轮音乐会突然变慢几小节：这时只许慢慢跳，拿在手里的手机动得太快也算动了。没在跳的人（只看的，或者出局的）可以把手机立在桌上当摄像头裁判：定住时它框出动了的人，那部手机的人点名字。淘汰赛：动了就出局，最后站着的人赢。惩罚版：动了就受罚，继续跳。"
          : "Every phone plays the same track. Dance while it plays; when it cuts out, freeze. Hold your phone while you dance and it can feel whether you moved. Without motion sensing, the host judges (or own up). With freeze poses on, each round names a pose you can see while you dance: strike it the moment the music stops (not in it counts as moving). With slow motion on, from round 2 the music sometimes slows down for a few bars: dance slowly then, as a phone in the hand that moves fast counts as moving. Someone not dancing (watching, or out) can stand their phone on the table as the camera judge: it boxes whoever moves in the freeze, and they tap the names. Knockout: move and you're out, last one standing wins. Penalty: move and take the penalty, then keep dancing."
        : zh
          ? "所有手机同时放同一首歌。音乐响就跳，音乐一停所有人定住。把手机拿在手里跳，手机会自己感觉你有没有动；没开动作感应的，主人当裁判抓人，自己动了也可以自首。定格造型开着时，每轮有一个造型，跳的时候就看得到，音乐一停马上摆好，没摆好也算动了。慢动作开着时，从第二轮起，有的轮音乐会突然变慢几小节：这时只许慢慢跳，拿在手里的手机动得太快也算动了。没在跳的人（只看的，或者出局的）可以把手机立在桌上当摄像头裁判：定住时它框出动了的人，那部手机的人点名字。淘汰赛：动了就出局，最后站着的人赢。喝酒版：动了喝一口，继续跳。"
          : "Every phone plays the same track. Dance while it plays; when it cuts out, freeze. Hold your phone while you dance and it can feel whether you moved. Without motion sensing, the host judges (or own up). With freeze poses on, each round names a pose you can see while you dance: strike it the moment the music stops (not in it counts as moving). With slow motion on, from round 2 the music sometimes slows down for a few bars: dance slowly then, as a phone in the hand that moves fast counts as moving. Someone not dancing (watching, or out) can stand their phone on the table as the camera judge: it boxes whoever moves in the freeze, and they tap the names. Knockout: move and you're out, last one standing wins. Drinking: move and drink, then keep dancing."}
    </p>
  );

  // after the game started, someone who didn't turn it on can still do it (not a phone that can't)
  const lateSensor =
    alive && !justWatching && sensors !== "on" && sensors !== "none" && sensors !== "denied" ? (
      <button type="button" className="btn btn-ghost btn-sm fz-late-sensor" onClick={() => void enableSensors()} disabled={sensors === "asking"}>
        <Smartphone size={15} />
        {zh ? "开动作感应，手机替你判" : "Turn on motion sensing: your phone judges you"}
      </button>
    ) : null;

  const stagePhase: StagePhase = v.phase === "dance" ? "dance" : v.phase === "freeze" ? "freeze" : "photo";
  // the camera, offered to a phone that isn't dancing; its phone can stand it down
  const camOffer =
    offFloor && !isCam && FreezeCamera.supported() && v.phase !== "freeze" && v.phase !== "check" && v.phase !== "end" ? (
      <button
        type="button"
        className="fz-option"
        aria-pressed={false}
        onClick={() => {
          fc.start();
          g("cam", { on: true });
        }}
      >
        <Camera className="fz-option-icon" size={30} aria-hidden="true" />
        <span className="fz-option-text">
          <strong>{v.cam ? (zh ? "换我的手机当摄像头" : "Make my phone the camera") : zh ? "这部手机当摄像头裁判" : "Use this phone as the camera judge"}</strong>
          <small>{zh ? "立在桌上对着大家，定住时框出动了的人，你来点名字。画面只在这部手机上" : "Stand it on the table facing the floor: it boxes whoever moves in the freeze, you tap their names. The picture stays on this phone"}</small>
        </span>
        <span className="fz-switch" aria-hidden="true" />
      </button>
    ) : null;
  const camLine =
    v.cam && !isCam ? (
      <p className="fz-sensor-on">
        <Camera size={15} />
        {zh ? `${nameOf(v.cam)} 的手机在当摄像头裁判` : `${nameOf(v.cam)}'s phone is the camera judge`}
      </p>
    ) : null;
  const camControls = isCam ? (
    <>
      {fc.status === "off" && (
        <button type="button" className="btn btn-primary btn-block" onClick={() => fc.start()}>
          <Camera size={17} />
          {zh ? "摄像头关了：点一下重新打开" : "The camera is off: tap to turn it back on"}
        </button>
      )}
      {camNote && fc.status !== "loading" && <p className="hint fz-center">{camNote}</p>}
      <button
        type="button"
        className="btn btn-ghost btn-sm fz-late-sensor"
        onClick={() => {
          g("cam", { on: false });
          fc.stop();
        }}
      >
        <CameraOff size={15} />
        {zh ? "不当摄像头了" : "Stop being the camera"}
      </button>
    </>
  ) : null;
  const onStage = [...v.alive, ...(v.phase === "result" ? v.moved.filter((id) => !v.alive.includes(id)) : [])].filter((id) => seat(id));
  const stage = (compact = false) => (
    <Stage
      groove={v.groove}
      phase={stagePhase}
      startPerf={startPerf}
      people={onStage.map((id) => ({ seat: seat(id)!, pose: stagePose(stagePhase, v.moved.includes(id)) }))}
      round={v.round}
      left={knockout ? v.alive.length : undefined}
      caught={v.phase === "freeze" && caught}
      nudge={!dancing}
      compact={compact}
      holdEndsPerf={holdEnds}
      holdMs={v.judgeAt - v.stopAt}
      slowAtPerf={slowAtPerf}
      slowEndPerf={slowEndPerf}
      fast={v.phase === "dance" && v.fast.includes(me)}
    />
  );

  const sensorButton =
    sensors !== "on" ? (
      <button type="button" className="btn btn-ghost btn-block" onClick={() => void enableSensors()} disabled={sensors === "asking"}>
        <Smartphone size={17} />
        {sensors === "none" || sensors === "denied"
          ? zh
            ? "这部手机感应不到动作，靠主人裁判"
            : "No motion sensing here. The host will judge you."
          : zh
            ? "开启动作感应（手机拿在手里跳）"
            : "Turn on motion sensing (dance holding your phone)"}
      </button>
    ) : (
      <p className="fz-sensor-on">
        <Smartphone size={15} />
        {zh ? "动作感应开着：音乐停了就拿稳手机" : "Motion sensing on: hold the phone still when the music stops"}
      </p>
    );

  return (
    <NetFrame title={GAME_BY_ID.freeze.name} rules={rules} onLeave={onLeave}>
      <div className="fz">
        {camLive && v.phase !== "end" && (
          <CamPanel cam={fc.get()} big status={fc.status} people={fc.people} moved={fc.moved} held={fc.held} word={v.phase === "freeze" ? (zh ? "定住！" : "Freeze!") : undefined} />
        )}
        {v.phase === "ready" && (
          <>
            <div className="seg" role="group" aria-label={zh ? "玩法" : "Mode"}>
              <button type="button" aria-pressed={knockout} disabled={!isHost} onClick={() => g("mode", { mode: "out" })}>
                {zh ? "淘汰赛" : "Knockout"}
              </button>
              <button type="button" aria-pressed={!knockout} disabled={!isHost} onClick={() => g("mode", { mode: "drink" })}>
                {custom ? (zh ? "惩罚版" : "Penalty") : zh ? "喝酒版" : "Drinking"}
              </button>
            </div>
            <p className="hint fz-mode-note">
              {knockout
                ? zh
                  ? "动了就出局，最后站着的人赢"
                  : "Move and you're out. Last one standing wins."
                : custom
                  ? zh
                    ? "动了就受罚，然后接着跳"
                    : "Move and take the penalty, then keep dancing"
                  : zh
                    ? "动了喝一口，然后接着跳"
                    : "Move and you drink, then keep dancing"}
            </p>
            <button type="button" className="fz-option" aria-pressed={v.poses} disabled={!isHost} onClick={() => g("poses", { on: !v.poses })}>
              <PosePic pose={0} />
              <span className="fz-option-text">
                <strong>{zh ? "定格造型" : "Freeze poses"}</strong>
                <small>{v.poses ? (zh ? "每轮一个造型，音乐停时摆好" : "A pose each round, struck when the music stops") : zh ? "关了：停在哪就定在哪" : "Off: freeze however you land"}</small>
              </span>
              <span className="fz-switch" aria-hidden="true" />
            </button>
            <button type="button" className="fz-option" aria-pressed={v.slowmo} disabled={!isHost} onClick={() => g("slowmo", { on: !v.slowmo })}>
              <Snail className="fz-option-icon" size={30} aria-hidden="true" />
              <span className="fz-option-text">
                <strong>{zh ? "慢动作" : "Slow motion"}</strong>
                <small>
                  {v.slowmo
                    ? zh
                      ? "有时音乐突然变慢，只许慢慢跳"
                      : "Now and then the music slows: dance slowly"
                    : zh
                      ? "关了：音乐一直一个速度"
                      : "Off: the music keeps one speed"}
                </small>
              </span>
              <span className="fz-switch" aria-hidden="true" />
            </button>
            {!justWatching && sensorButton}
            {camOffer}
            {camLine}
            {camControls}
            <SoundLine playing={false} />
            <ul className="fz-roster">
              {players.map((s) => (
                <li key={s.id}>
                  <SeatFace seat={s} size={40} />
                  <span>{s.id === me ? (zh ? "你" : "You") : s.name}</span>
                  {v.sensors.includes(s.id) && <Smartphone size={14} className="fz-has-sensor" aria-label={zh ? "开了感应" : "Sensing"} />}
                </li>
              ))}
            </ul>
            {isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("go")}>
                <Play size={18} />
                {zh ? "放音乐" : "Start the music"}
              </button>
            ) : (
              <Waiting>{zh ? "等主人放音乐" : "Waiting for the host to start the music"}</Waiting>
            )}
          </>
        )}

        {v.phase === "dance" && (
          <>
            {!camLive && stage()}
            <PoseCard pose={v.pose} />
            {isCam && <p className="fz-sensor-on">{zh ? "摄像头对准大家，框住所有人" : "Aim the camera so every dancer is boxed"}</p>}
            {!alive && !justWatching && <p className="hint fz-center">{zh ? "你出局了，看大家跳" : "You're out. Enjoy the show."}</p>}
            {alive && sensors === "on" && <p className="fz-sensor-on">{zh ? "手机拿在手里跳，音乐一停就拿稳" : "Dance with the phone in hand. When it stops, hold still."}</p>}
            {lateSensor}
            {camOffer}
            {camControls}
            <SoundLine playing onRestart={() => restart.current()} />
          </>
        )}

        {v.phase === "freeze" && (
          <>
            {!camLive && stage(isHost)}
            <PoseCard pose={v.pose} now />
            {alive && !caught && sensors === "on" && <StillMeter still={still} />}
            {alive && !caught && sensors !== "on" && (
              <button type="button" className="btn btn-ghost fz-own" onClick={() => g("moved")}>
                <Hand size={16} />
                {zh ? "我动了" : "I moved"}
              </button>
            )}
          </>
        )}

        {v.phase === "check" && (
          <>
            {!camLive && stage(isHost)}
            <p className="fz-check" role="status">
              {isCam
                ? zh
                  ? "红框里的是谁？点他们的名字，再点「好了」"
                  : "Who's in the red boxes? Tap their names, then Done"
                : v.camSaw > 0
                  ? zh
                    ? `摄像头看到 ${v.camSaw} 人动了，${nameOf(v.cam ?? "")} 在对名字`
                    : `The camera saw ${v.camSaw} move. ${nameOf(v.cam ?? "")} is naming them`
                  : zh
                    ? `等 ${nameOf(v.cam ?? "")} 的摄像头`
                    : `Waiting for ${nameOf(v.cam ?? "")}'s camera`}
              {checkIn > 0 && <span className="tabular">{zh ? ` ${checkIn} 秒` : ` ${checkIn}s`}</span>}
            </p>
          </>
        )}

        {(v.phase === "freeze" || v.phase === "check") && (isHost || isCam) && (
          <div className="fz-catch">
            <span className="hint">
              {v.phase === "check" || isCam
                ? zh
                  ? "照片上红框的人：点他们的名字"
                  : "The people boxed red: tap their names"
                : v.pose >= 0
                  ? zh
                    ? "谁动了，或者没摆好？点一下"
                    : "Who moved, or isn't in the pose? Tap them"
                  : zh
                    ? "看到谁动了？点一下"
                    : "Saw someone move? Tap them"}
            </span>
            <div className={`fz-catch-row ${v.alive.length > 8 ? "is-many" : ""}`}>
              {v.alive.map((id) => (
                <button key={id} type="button" className={`fz-catch-btn ${v.moved.includes(id) ? "is-on" : ""}`} aria-pressed={v.moved.includes(id)} onClick={() => g("catch", { pid: id })}>
                  <SeatFace seat={seat(id)} size={v.alive.length > 8 ? 34 : 44} />
                  <span>{id === me ? (zh ? "你" : "You") : nameOf(id)}</span>
                </button>
              ))}
            </div>
            {v.phase === "check" && (
              <button type="button" className="btn btn-primary btn-block" onClick={() => g("camdone")}>
                <Check size={18} />
                {zh ? "好了，判吧" : "Done. Judge it"}
              </button>
            )}
          </div>
        )}

        {v.phase === "result" && (
          <>
            {!camLive && stage(true)}
            <div className="fz-result">
              <p className="fz-result-title">
                {!v.moved.length
                  ? zh
                    ? "全员定住，厉害"
                    : "Everyone froze. Nice."
                  : knockout && v.moved.every((id) => v.alive.includes(id))
                    ? custom
                      ? zh
                        ? "全都动了，受罚再来"
                        : "Everyone moved. Penalty, then go again"
                      : zh
                        ? "全都动了，喝一口再来"
                        : "Everyone moved. Drink and go again"
                    : `${v.moved.map((id) => (id === me ? (zh ? "你" : "You") : nameOf(id))).join(zh ? "、" : ", ")} ${knockout ? (zh ? "出局" : "out") : custom ? (zh ? "受罚" : "take the penalty") : zh ? "喝" : "drink"}`}
              </p>
              {nextIn > 0 ? (
                <p className="hint tabular">{zh ? `${nextIn} 秒后下一轮` : `Next round in ${nextIn}s`}</p>
              ) : (
                !v.auto && (
                  <p className="hint">
                    {isHost ? (zh ? "暂停了，准备好就开下一轮" : "Paused. Start the next round when you're ready") : zh ? "主人暂停了，等主人开下一轮" : "The host paused. Waiting for the next round"}
                  </p>
                )
              )}
              {lateSensor}
              {camOffer}
              {camLine}
              {camControls}
            </div>
          </>
        )}

        {v.phase === "end" && (
          <div className="fz-result">
            <p className="fz-result-title">{zh ? "最后的舞王" : "Last one dancing"}</p>
            {v.winner && seat(v.winner) && <Moment seat={seat(v.winner)!} kind="winner" />}
            {v.winner && (
              <span className="fz-face is-winner">
                <Crown size={22} className="fz-crown" />
                <strong>{v.winner === me ? (zh ? "你" : "You") : nameOf(v.winner)}</strong>
              </span>
            )}
          </div>
        )}

        <HostRow>
          {v.phase === "result" && (
            <>
              <HostButton onClick={() => g("go")}>
                <Play size={14} />
                {zh ? "马上下一轮" : "Next round now"}
              </HostButton>
              <HostButton onClick={() => g("pause")}>
                {v.auto ? <Pause size={14} /> : <Play size={14} />}
                {v.auto ? (zh ? "暂停" : "Pause") : zh ? "继续自动下一轮" : "Resume auto rounds"}
              </HostButton>
            </>
          )}
          {v.phase === "end" && <HostButton onClick={() => g("again")}>{zh ? "再来一局" : "Play again"}</HostButton>}
        </HostRow>
      </div>
    </NetFrame>
  );
}
