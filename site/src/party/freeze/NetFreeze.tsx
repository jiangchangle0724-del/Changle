import { Camera, CameraOff, Check, Hand, Pause, Play, SlidersHorizontal, Smartphone } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useCue, useRoom } from "../../online/RoomContext";
import { usePlayers, useWatching } from "../../online/players";
import { HostButton, HostRow, Waiting } from "../../online/games/common";
import { SLOW_GRACE_MS } from "../../shared/engine/games/freeze";
import type { Trick } from "../../shared/engine/games/freezeRound";
import type { FreezeView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { useSecondsLeft } from "../common";
import { colorOf } from "../dj/crowd/who";
import { enableSensors, useSensorStatus, useWakeLock } from "../sensors";
import { FreezeCamera } from "./camera";
import { CamView, camTrouble, useFreezeCam, useMirrorDemo } from "./camview";
import { ClubStage, type ClubGuest, type ClubHandle, type Show } from "./club/ClubStage";
import { wear } from "./club/wear";
import { useDancing, useEnergy, useFreezeWatch, useSlowWatch } from "./motion";
import { cutSign, HoldBar, HowTo, litSign, MirrorHint, mirrorSign, Options, RoundNote, setupSays, Splash, titleSign, TRICKS, type Setup } from "./parts";
import { useFreezeFilm } from "./film/Keep";
import { clipsToKeep, type Take } from "./film/script";
import type { Clip } from "./film/shoot";
import { SoundLine } from "./sound";
import { holdAwards, type Shot } from "./shots";
import { FreezeEnd } from "./Strip";
import { useRound } from "./useRound";
import "../../games/GameShell.css";
import "../../styles/party.css";
import "./freeze.css";

/** a moment to stop after the cut before a held phone judges itself; striking a pose takes longer */
const GRACE_MS = 700;
const POSE_GRACE_MS = 1100;

/** Everyone on their own phone: the same song on all of them, cut at the same instant; a phone in the hand feels its owner move. */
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
  const camLive = isCam && v.phase !== "end" && (fc.status === "on" || fc.status === "loading");
  useWakeLock(v.phase !== "end" || isCam);
  const { tempo, cutAt, holdEnds, part, fooled, restart } = useRound(v, lang, true);
  const view = useRef<HTMLDivElement>(null);
  const club = useRef<ClubHandle | null>(null);
  const [sheet, setSheet] = useState(false);

  // tell the table this phone can feel itself move
  useEffect(() => {
    if (sensors === "on" && !v.sensors.includes(me)) g("sensor", { on: true });
  }, [sensors, v.sensors, me, g]);
  // a phone that doesn't have to ask (Android) feels it from the start
  useEffect(() => {
    const asks = typeof DeviceMotionEvent !== "undefined" && typeof (DeviceMotionEvent as unknown as { requestPermission?: unknown }).requestPermission === "function";
    if (sensors === "off" && !asks && !justWatching && "ontouchstart" in window) void enableSensors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  // one report per freeze
  const reported = useRef(-1);
  const giveAway = () => {
    if (reported.current === v.round) return;
    reported.current = v.round;
    g("moved");
    sfx.wrong();
    haptic(300);
  };
  const shaky = useFreezeWatch(listening && alive && sensors === "on" && !caught, giveAway);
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
  useSlowWatch(slowListening && alive && sensors === "on" && !caught, giveAway);
  // in the ready room this phone's own 团子 does what the phone does
  const energy = useEnergy(v.phase === "ready" && sensors === "on" && !justWatching);
  const [felt, setFelt] = useState(false);

  // the camera's phone: a fresh picture each round; after the time to stop (and strike the pose)
  // it boxes whoever moves; at the end of the hold it keeps the photo and tells the table how many
  useEffect(() => {
    if (!isCam) return;
    const c = fc.get();
    if (v.phase === "dance") c.live(tempo, performance.now() + v.stopAt - now());
    if (v.phase !== "freeze") return;
    c.freeze();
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
  // before the music it shows everyone what it does
  useMirrorDemo(fc.get(), isCam && v.phase === "ready" && fc.status === "on");
  // a camera that can't see stands down, and doesn't keep the table waiting
  useEffect(() => {
    if (isCam && fc.down) g("cam", { on: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCam, fc.status]);
  useEffect(() => {
    if (isCam && v.phase === "check" && fc.status !== "on") g("camdone");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCam, v.phase, v.round]);
  const checkIn = useSecondsLeft(v.phase === "check" ? v.checkAt : null, now);
  const camNote = isCam ? camTrouble(fc.status, zh) : null;
  // a phone in the hand that stops dancing gets a nudge (no penalty)
  const dancing = useDancing(v.phase === "dance" && alive && sensors === "on" && part === "play");
  useCue(v.phase === "result" && v.moved.length > 0, () => sfx.sadTrombone(0.7));
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);

  // each hold as it ended, for the four photos: a moment after the judging, when whoever fell is down
  const shots = useRef<Shot[]>([]);
  /** and what happened in each, for the film */
  const takes = useRef<Take[]>([]);
  /** on the phone that's the camera: the seconds round each cut, as it had them */
  const clips = useRef(new Map<number, Promise<Clip | null>>());
  useEffect(() => {
    if (v.phase === "ready") {
      takes.current = [];
      clips.current = new Map();
    }
    if ((v.phase !== "result" && v.phase !== "end") || !v.round || takes.current.some((t) => t.round === v.round)) return;
    takes.current.push({ round: v.round, song: v.tune ?? v.song ?? v.groove, pose: v.pose, moved: [...v.moved], out: players.filter((s) => !v.alive.includes(s.id) && !v.moved.includes(s.id)).map((s) => s.id) });
    const { footage, here } = fc.get();
    if (isCam && footage && here) {
      clips.current.set(v.round, footage);
      const keep = clipsToKeep(takes.current, (r) => clips.current.has(r));
      for (const r of [...clips.current.keys()]) if (!keep.has(r)) clips.current.delete(r);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round]);
  useEffect(() => {
    if (v.phase === "ready") shots.current = [];
    if ((v.phase !== "result" && v.phase !== "end") || shots.current.some((s) => s.round === v.round) || !v.round) return;
    const names = v.moved.map((id) => nameOf(id));
    const take = () => {
      const picture = isCam ? fc.get().still() : club.current?.photo(720, 720, v.round % 2 ? 1 : -1);
      if (picture) shots.current = [...shots.current, { round: v.round, picture, moved: names, pose: v.pose }].slice(-12);
    };
    if (v.phase === "end") return take();
    const id = window.setTimeout(take, 420);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round]);

  /* ---- what the club shows ---- */
  const wood = v.phase === "freeze" || v.phase === "check" || v.phase === "result";
  const endedAt = useMemo(() => performance.now(), [v.phase === "end"]); // eslint-disable-line react-hooks/exhaustive-deps
  const show: Show = useMemo(
    () => (v.phase === "ready" ? { kind: "idle" } : v.phase === "dance" ? { kind: "dance", tempo, round: v.round } : wood ? { kind: "freeze", at: cutAt, pose: v.pose, round: v.round } : { kind: "end", at: endedAt, winner: v.winner }),
    [v.phase, v.round, v.pose, v.winner, tempo, cutAt, wood, endedAt],
  );
  const guests: ClubGuest[] = players.map((s) => ({
    id: s.id,
    name: s.id === me ? (zh ? "你" : "You") : s.name,
    color: colorOf(s),
    hat: s.h,
    me: s.id === me,
    out: v.phase !== "ready" && !v.alive.includes(s.id),
    moved: v.phase !== "ready" && v.phase !== "end" && v.moved.includes(s.id),
    // in the ready room, whoever hasn't picked up their phone is still asleep
    asleep: v.phase === "ready" && !v.sensors.includes(s.id) && !(s.id === me && (sensors === "on" || sensors === "none" || sensors === "denied")),
  }));
  const winner = v.winner ? nameOf(v.winner) : null;
  const people = players.map((s) => ({ name: s.name, falls: v.falls?.[s.id] ?? 0, outAt: v.outAt?.[s.id] }));
  const film = useFreezeFilm({
    net: true,
    ended: v.phase === "end",
    reel: () => {
      if (!takes.current.length || !players.length) return null;
      const props = wear(
        players.map((s) => ({ id: s.id, hat: s.h })),
        room?.host,
      );
      return { cast: players.map((s, i) => ({ id: s.id, name: s.name, color: colorOf(s), prop: props[i] })), takes: takes.current, winner: v.winner, stillest: holdAwards(people, v.mode, null).stillest, rounds: v.round, clips: clips.current };
    },
  });
  const lit = v.phase === "ready" ? titleSign(zh) : v.phase === "end" ? { word: winner ?? (zh ? "都是\n木头人" : "Well\nfrozen") } : litSign({ zh, round: v.round, pose: v.pose, part, fresh: v.fresh ?? null, fooled, song: v.tune ?? v.song });
  const pushing = (v.phase === "freeze" || v.phase === "check") && isHost && !camLive;
  const mySeat = players.find((s) => s.id === me);
  const mine = mySeat && colorOf(mySeat);
  const setup: Setup = { mode: v.mode, music: v.music ?? "mix", poses: v.poses, slowmo: v.slowmo, fakes: v.fakes ?? true };
  const awake = players.filter((s) => v.sensors.includes(s.id)).length;
  // one left: the last to fall drinks first, then the winner is crowned
  const final = knockout && v.phase === "result" && v.alive.length <= 1;

  const rules = (
    <>
      <ul className="fz-rules">
        <li>{zh ? "所有手机一起放歌，大家拿着手机跳。音乐会突然停：马上定住，变成木头人。" : "Every phone plays the same song. Dance with yours in your hand. It cuts out without warning: freeze, you're wood."}</li>
        <li>{zh ? "手机自己感觉得到你动没动，动了就裂开倒下。没开感应的，主人把他推倒，或者自己承认。" : "Your phone feels whether you moved: move and you crack and fall. Without motion sensing, the host pushes you over, or own up."}</li>
        <li>
          {knockout
            ? zh
              ? "淘汰赛：动了就出局，最后站着的人赢。"
              : "Knockout: move and you're out, last one standing wins."
            : custom
              ? zh
                ? "惩罚版：动了就受罚，罚完接着跳。"
                : "Penalty: move and take the penalty, then keep dancing."
              : zh
                ? "喝酒版：动了喝一口，喝完接着跳。"
                : "Drinking: move and drink, then keep dancing."}
        </li>
        <li>{zh ? "没在跳的人可以把手机立在桌上当摄像头裁判：音乐一停，画面里的人全变木雕，谁动了谁现原形。" : "Anyone not dancing can stand their phone on the table as the camera judge: when the music stops everyone in its picture turns to wood, and whoever moves turns back."}</li>
      </ul>
      <h3 className="fz-rules-more">{zh ? "从第二轮起，每轮多一个花样" : "From round 2, one new trick a round"}</h3>
      <ul className="fz-rules">
        {(["pose", "slow", "fake"] as Trick[]).map((k) => (
          <li key={k}>
            <strong>{zh ? TRICKS[k].name.zh : TRICKS[k].name.en}</strong>
            {zh ? "：" : ": "}
            {zh ? TRICKS[k].line.zh : TRICKS[k].line.en}
            {k === "slow" ? (zh ? "，手机甩太快也算动。" : ". Moving the phone too fast counts.") : k === "fake" ? (zh ? "，不算数。" : ": it doesn't count.") : zh ? "，没摆好也算动了。" : ". Not in it counts as moving."}
          </li>
        ))}
      </ul>
    </>
  );

  // after the game started, someone who didn't turn it on can still do it (not a phone that can't)
  const lateSensor =
    alive && !justWatching && (sensors === "off" || sensors === "asking") ? (
      <button type="button" className="btn btn-ghost btn-sm fz-late-sensor" onClick={() => void enableSensors()} disabled={sensors === "asking"}>
        <Smartphone size={15} />
        {zh ? "打开动作感应，手机替你判" : "Turn on motion sensing: your phone judges you"}
      </button>
    ) : null;
  // the camera, offered to a phone that isn't dancing; its phone can stand it down
  const camOffer =
    offFloor && !isCam && FreezeCamera.supported() && v.phase !== "freeze" && v.phase !== "check" && v.phase !== "end" ? (
      <>
        <button
          type="button"
          className="btn btn-ghost btn-sm fz-cam-offer"
          onClick={() => {
            fc.start();
            g("cam", { on: true });
          }}
        >
          <Camera size={16} />
          {v.cam ? (zh ? "换我的手机当摄像头裁判" : "Make my phone the camera judge") : zh ? "立在桌上，当摄像头裁判" : "Stand it up as the camera judge"}
        </button>
        {/* (it just stood down: why) */}
        {fc.down && (
          <p className="hint fz-center fz-cam-down" role="status">
            {camTrouble(fc.status, zh)}
          </p>
        )}
      </>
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

  // whose phone is the camera, for everyone else
  const camLine =
    v.cam && !isCam ? (
      <p className="hint fz-center fz-cam-line">
        <Camera size={15} aria-hidden="true" />
        {zh ? `${nameOf(v.cam)} 的手机在当摄像头裁判` : `${nameOf(v.cam)}'s phone is the camera judge`}
      </p>
    ) : null;

  const names = (list: string[]) => list.map((id) => (id === me ? (zh ? "你" : "You") : nameOf(id))).join(zh ? "、" : ", ");

  return (
    <NetFrame title={GAME_BY_ID.freeze.name} rules={rules} onLeave={onLeave}>
      <div className={`fz is-club is-${v.phase} ${part === "slow" && v.phase === "dance" ? "is-slow" : ""} ${caught && wood ? "is-caught" : ""}`} data-phase={v.phase} style={{ ["--me" as string]: mine } as CSSProperties}>
        {!camLive && (
          <ClubStage
            guests={guests}
            show={show}
            lit={lit}
            cut={cutSign(zh, wood ? v.pose : -1)}
            label={zh ? "舞池里的每个人" : "Everyone on the dance floor"}
            view={view}
            onPush={pushing ? (id) => g("catch", { pid: id }) : undefined}
            energy={energy}
            shaky={shaky}
            host={room?.host}
            names={v.phase !== "end"}
            handle={club}
            onEvent={(e, id) => {
              if (e === "knock" && id === me) setFelt(true);
            }}
          />
        )}
        {/* the phone in the hand is a light: it glows in its owner's colour, on every other beat, all of them together */}
        {v.phase === "dance" && alive && !justWatching && part !== "fake" && part !== "wait" && <i className="fz-glow" key={`${v.round}-${part}`} aria-hidden="true" style={{ animationDuration: `${(60 / tempo.bpm) * (part === "slow" ? 4 : 2)}s`, animationDelay: `${Math.round((part === "slow" ? tempo.slowAt! : tempo.start) - performance.now())}ms` }} />}
        {v.phase === "freeze" && (
          <Splash k={`${v.round}-${caught}`} tone={caught ? "bad" : "wood"}>
            {caught ? (zh ? "你动了！" : "You moved!") : zh ? "木头人！" : "Freeze!"}
          </Splash>
        )}
        {v.phase === "dance" && v.fast.includes(me) && (
          <Splash k={`${v.round}-fast`} tone="bad">
            {zh ? "太快了！" : "Too fast!"}
          </Splash>
        )}
        <div className="fz-view" ref={view}>
          {camLive && <CamView cam={fc.get()} status={fc.status} here={fc.here} sign={v.phase === "dance" || wood ? mirrorSign({ zh, pose: v.pose, part, fooled, wood }) : null} wood={wood} />}
        </div>
        <div className="fz-foot">
          {v.phase === "ready" && (
            <>
              {camLive ? (
                <MirrorHint here={fc.here} />
              ) : justWatching ? (
                <p className="fz-line">{zh ? "你在旁边看。要玩就点「变回玩家」" : "You're watching. Tap Play instead to join in"}</p>
              ) : sensors === "on" ? (
                <p className={`fz-line fz-try ${felt ? "is-felt" : ""}`} role="status">
                  {felt ? (
                    <>
                      <Check size={20} aria-hidden="true" />
                      {zh ? "就是这样！音乐一停，就这么拿稳" : "That's it! When the music stops, hold just like that"}
                    </>
                  ) : zh ? (
                    "晃晃手机，再拿稳：你会变成木头"
                  ) : (
                    "Shake your phone, then hold it still: you turn to wood"
                  )}
                </p>
              ) : (
                <HowTo step={-1} />
              )}
              {isHost && (
                <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSheet(true)}>
                  <SlidersHorizontal aria-hidden="true" />
                  <span className="game-setup-says">{setupSays(setup, zh, custom).join(" · ")}</span>
                  <span className="game-setup-change">{zh ? "换" : "Change"}</span>
                </button>
              )}
              {!isHost && !justWatching && sensors !== "off" && sensors !== "asking" && (
                <p className="hint fz-center">{knockout ? (zh ? "淘汰赛：动了就出局，最后站着的人赢" : "Knockout: move and you're out. Last one standing wins") : custom ? (zh ? "惩罚版：动了就受罚，接着跳" : "Penalty: move and take it, then keep dancing") : zh ? "喝酒版：动了喝一口，接着跳" : "Drinking: move and drink, then keep dancing"}</p>
              )}
              {camLine}
              {camOffer}
              {camControls}
              {!justWatching && (sensors === "off" || sensors === "asking") && (
                <button type="button" className={`btn btn-lg btn-block fz-wake ${isHost ? "btn-ghost" : "btn-primary"}`} onClick={() => void enableSensors()} disabled={sensors === "asking"}>
                  <Smartphone size={18} />
                  {zh ? "拿起手机，准备跳" : "Phone in hand, ready to dance"}
                </button>
              )}
              {isHost ? (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("go")}>
                  <Play size={18} />
                  {zh ? "放音乐" : "Start the music"}
                  {awake > 0 && <small className="fz-awake tabular">{zh ? `${awake}/${players.length} 人拿好手机了` : `${awake}/${players.length} ready`}</small>}
                </button>
              ) : (
                <Waiting>{zh ? "等主人放音乐" : "Waiting for the host to start the music"}</Waiting>
              )}
            </>
          )}

          {v.phase === "dance" && (
            <>
              {isCam ? (
                <p className="fz-line">{zh ? "对准大家，让所有人都进画面" : "Aim it so every dancer is in the picture"}</p>
              ) : !alive && !justWatching ? (
                <p className="fz-line">{zh ? "你出局了，坐着看他们跳" : "You're out. Sit back and watch"}</p>
              ) : part === "slow" ? (
                <p className="fz-line is-ask">{zh ? "慢慢动，快了就算动" : "Move slowly. Fast counts as moving"}</p>
              ) : !dancing && part === "play" ? (
                <p className="fz-line fz-nudge">{zh ? "动起来！别站着" : "Keep moving!"}</p>
              ) : v.fresh || v.pose >= 0 ? (
                <RoundNote fresh={v.fresh ?? null} pose={v.pose} />
              ) : (
                <p className="fz-line">{zh ? "跳！音乐随时会停" : "Dance! It can stop any moment"}</p>
              )}
              {lateSensor}
              {camOffer}
              {camControls}
              <SoundLine playing song={v.tune ?? v.song} onRestart={() => restart.current()} />
            </>
          )}

          {v.phase === "freeze" && (
            <>
              <p className="fz-line is-ask">
                {isCam
                  ? zh
                    ? "别动……看谁动"
                    : "Hold it… watching"
                  : caught
                    ? zh
                      ? "你动了"
                      : "You moved"
                    : pushing
                      ? zh
                        ? "你也别动！看到谁动了，推倒他"
                        : "Hold still yourself! Push over anyone who moves"
                      : alive
                        ? zh
                          ? "拿稳，别动"
                          : "Hold still"
                        : zh
                          ? "看谁先动"
                          : "Who'll move first?"}
              </p>
              <HoldBar endsPerf={holdEnds} ms={v.judgeAt - v.stopAt} />
              {alive && !caught && sensors !== "on" && !isHost && (
                <button type="button" className="btn btn-ghost fz-own" onClick={() => g("moved")}>
                  <Hand size={16} />
                  {zh ? "我动了" : "I moved"}
                </button>
              )}
            </>
          )}

          {v.phase === "check" && (
            <p className="fz-line fz-check" role="status">
              {isCam ? (zh ? "红框里的是谁？点名字，再点「好了」" : "Who's in the red boxes? Tap their names, then Done") : v.camSaw > 0 ? (zh ? `摄像头看到 ${v.camSaw} 人动了，${nameOf(v.cam ?? "")} 在对名字` : `The camera saw ${v.camSaw} move. ${nameOf(v.cam ?? "")} is naming them`) : zh ? `等 ${nameOf(v.cam ?? "")} 的摄像头` : `Waiting for ${nameOf(v.cam ?? "")}'s camera`}
              {checkIn > 0 && <span className="tabular">{zh ? ` ${checkIn} 秒` : ` ${checkIn}s`}</span>}
            </p>
          )}

          {isCam && camLive && (v.phase === "freeze" || v.phase === "check") && (
            <div className="fz-picks">
              {v.alive.map((id) => (
                <button key={id} type="button" className={`fz-pick ${v.moved.includes(id) ? "is-on" : ""}`} aria-pressed={v.moved.includes(id)} onClick={() => g("catch", { pid: id })}>
                  <SeatFace seat={seat(id)} size={30} />
                  <span>{id === me ? (zh ? "你" : "You") : nameOf(id)}</span>
                </button>
              ))}
            </div>
          )}
          {v.phase === "check" && (isCam || isHost) && (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("camdone")}>
              <Check size={18} />
              {zh ? "好了，判吧" : "Done. Judge it"}
            </button>
          )}

          {v.phase === "result" && (
            <>
              <p className="fz-line fz-verdict" role="status">
                {!v.moved.length
                  ? zh
                    ? "全员定住，好木头！"
                    : "Nobody moved. Good wood!"
                  : knockout && v.moved.every((id) => v.alive.includes(id))
                    ? zh
                      ? "全都动了，再来一次"
                      : "Everyone moved. Go again"
                    : `${names(v.moved)} ${knockout ? (zh ? "动了，出局" : "moved: out") : zh ? "动了" : "moved"}`}
              </p>
              <p className="hint fz-center tabular">
                {final
                  ? zh
                    ? "最后的木头人是……"
                    : "And the last one standing is…"
                  : nextIn > 0
                    ? zh
                      ? `${nextIn} 秒后下一轮`
                      : `Next round in ${nextIn}s`
                    : v.auto
                      ? ""
                      : isHost
                        ? zh
                          ? "暂停了，准备好就开下一轮"
                          : "Paused. Start the next round when you're ready"
                        : zh
                          ? "主人暂停了，等主人开下一轮"
                          : "The host paused. Waiting for the next round"}
              </p>
              {lateSensor}
              {camLine}
              {camOffer}
              {camControls}
            </>
          )}

          {v.phase === "end" && <FreezeEnd net winner={winner} people={people} rounds={v.round} shots={shots.current} mode={v.mode} film={film.button} />}

          <HostRow>
            {final && <HostButton onClick={() => g("go")}>{zh ? "马上揭晓" : "Show them now"}</HostButton>}
            {v.phase === "result" && !final && (
              <>
                <HostButton onClick={() => g("go")}>
                  <Play size={14} />
                  {zh ? "马上下一轮" : "Next round now"}
                </HostButton>
                <HostButton onClick={() => g("pause")}>
                  {v.auto ? <Pause size={14} /> : <Play size={14} />}
                  {v.auto ? (zh ? "暂停" : "Pause") : zh ? "继续自动下一轮" : "Resume auto rounds"}
                </HostButton>
                {!knockout && v.round >= 3 && <HostButton onClick={() => g("finish")}>{zh ? "收工" : "Finish"}</HostButton>}
              </>
            )}
            {v.phase === "end" && <HostButton onClick={() => g("again")}>{zh ? "再来一局" : "Play again"}</HostButton>}
          </HostRow>
        </div>
      </div>
      {film.sheet}
      <Sheet open={sheet && isHost && v.phase === "ready"} onClose={() => setSheet(false)} lang={lang} gel={GAME_BY_ID.freeze.gel} title={zh ? "这局怎么玩" : "This game"}>
        <div className="game-setup-body">
          <Options
            setup={setup}
            onChange={(next) => {
              if (next.mode) g("mode", { mode: next.mode });
              if (next.music) g("music", { id: next.music });
              if (next.poses !== undefined) g("poses", { on: next.poses });
              if (next.slowmo !== undefined) g("slowmo", { on: next.slowmo });
              if (next.fakes !== undefined) g("fakes", { on: next.fakes });
            }}
          />
        </div>
      </Sheet>
    </NetFrame>
  );
}
