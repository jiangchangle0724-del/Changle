import { Camera, CameraOff, Check, Play, Square } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { NextUp } from "../../games/NextUp";
import { Resume, useKeepProgress } from "../../games/Resume";
import { GAME_BY_ID } from "../../games/registry";
import { audioRunning } from "../../lib/audio/engine";
import { randInt } from "../../lib/random";
import { holdBackground } from "../../lib/music";
import { personColor } from "../../lib/people";
import { haptic, sfx } from "../../lib/sfx";
import { drawSong, musicOk, planRound, songAfter, songBpm, type Trick } from "../../shared/engine/games/freezeRound";
import { usePenaltyText, useStore } from "../../store";
import { NameFace, useSecondsLeft } from "../common";
import { useWakeLock } from "../sensors";
import { FreezeCamera } from "./camera";
import { CamView, camTrouble, useFreezeCam, useMirrorDemo } from "./camview";
import { ClubStage, type ClubGuest, type ClubHandle, type Show } from "./club/ClubStage";
import { atEase, gotcha, woodWave } from "./club/noise";
import { wear } from "./club/wear";
import { startFreezeGroove, type FreezeGroove } from "./groove";
import { CountIn, cutSign, HoldBar, HowTo, litSign, MirrorHint, mirrorSign, Options, RoundNote, setupSays, Splash, titleSign, TRICKS, useDemo, type Setup } from "./parts";
import { useFreezeFilm } from "./film/Keep";
import { clipsToKeep, type Take } from "./film/script";
import type { Clip } from "./film/shoot";
import { kickAudio, SoundLine } from "./sound";
import { holdAwards, type Shot } from "./shots";
import { FreezeEnd } from "./Strip";
import { warm } from "./tape";
import { usePart, type Tempo } from "./usePart";
import { loadVoice, roundLead, say, sayRound } from "./voice";
import "../../styles/party.css";
import "./freeze.css";

type Phase = "setup" | "ready" | "dance" | "freeze" | "judge" | "end";
type Kept = {
  mode: "out" | "drink";
  track: string;
  phase: Phase;
  round: number;
  groove?: string;
  alive: string[];
  moved: string[];
  repeat: boolean;
  poses?: boolean;
  pose?: number;
  slowmo?: boolean;
  fakes?: boolean;
  cam?: boolean;
  falls?: Record<string, number>;
  outAt?: Record<string, number>;
};
/** with the phone standing up as the judge: how long there is to get back in front of it, and, when nobody was seen moving, how long the judge has to say otherwise before the next round starts by itself */
const WALK_MS = 3300;
const AUTO_MS = 4000;
/** a round under way: its song and everything that happens in it (performance.now ms) */
type Tune = Tempo & { song: string; round: number; stop: number; hold: number; fresh: Trick | null; pose: number };

/** One phone plays DJ: the music cuts out at random, and whoever holds the phone pushes over anyone who moved. */
export function Freeze({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="freeze" version={1}>
      {(saved) => <FreezeGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function FreezeGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  // the dance floor has its own music: the lounge music waits
  useEffect(() => holdBackground(), []);
  const { players, lang } = useStore();
  const zh = lang === "zh";
  const host = useGameRun();
  useEffect(() => loadVoice(lang), [lang]);
  const [setup, setSetup] = useState<Setup>({
    mode: saved?.mode ?? "out",
    music: musicOk(saved?.track) ? saved.track : "mix",
    poses: saved?.poses ?? true,
    slowmo: saved?.slowmo ?? true,
    fakes: saved?.fakes ?? true,
    cam: saved?.cam ?? false,
  });
  const { mode } = setup;
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "setup");
  const [round, setRound] = useState(saved?.round ?? 0);
  const [alive, setAlive] = useState<string[]>(saved?.alive ?? players.map((p) => p.id));
  const [moved, setMoved] = useState<string[]>(saved?.moved ?? []);
  const [falls, setFalls] = useState<Record<string, number>>(saved?.falls ?? {});
  const [outAt, setOutAt] = useState<Record<string, number>>(saved?.outAt ?? {});
  const [tune, setTune] = useState<Tune | null>(null);
  /** when the music really cut (the judge may have cut it), and how long everyone holds */
  const [cutAt, setCutAt] = useState(0);
  const last = useRef({ pose: saved?.pose ?? -1 });
  /** what has been played, and what plays next: fetched ahead, so it's there when the round starts */
  const heard = useRef<string[]>([]);
  const next = useRef("");
  const lineUp = (song: string) => {
    next.current = song;
    void warm(song);
  };
  const any = (k: number) => randInt(0, k - 1);
  useEffect(() => lineUp(drawSong(setup.music, heard.current, new Date(), any)), [setup.music]);
  const repeat = saved?.repeat ?? false;
  const fc = useFreezeCam();
  const camTimers = useRef<number[]>([]);
  /** a name was tapped this round: somebody is standing at the phone */
  const [hands, setHands] = useState(false);
  const handle = useRef<FreezeGroove | null>(null);
  /** the round whose music should be playing (null between rounds) */
  const playing = useRef<Tune | null>(null);
  const timer = useRef(0);
  const view = useRef<HTMLDivElement>(null);
  const club = useRef<ClubHandle | null>(null);
  /** the floor at the end of each hold, for the photo strip */
  const shots = useRef<Shot[]>([]);
  /** and what happened in it, for the film */
  const takes = useRef<Take[]>([]);
  /** with the phone as the judge: the seconds round the cut, as its camera had them */
  const clips = useRef(new Map<number, Promise<Clip | null>>());
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  // Mid-song: wait for the judge to start this round again. A counted stamp returns after it.
  const stamped = !!penalty.call;
  const keptPhase = stamped ? (mode === "out" && alive.length <= 1 ? "end" : "ready") : phase === "dance" ? "ready" : phase === "freeze" ? "judge" : phase;
  useKeepProgress<Kept>(
    {
      mode,
      track: setup.music,
      phase: keptPhase,
      round: round + (stamped ? 1 : 0),
      alive,
      moved: stamped ? [] : moved,
      repeat: !stamped && (phase === "dance" || (phase === "ready" && repeat)),
      poses: setup.poses,
      pose: last.current.pose,
      slowmo: setup.slowmo,
      fakes: setup.fakes,
      cam: setup.cam,
      falls,
      outAt,
    },
    keptPhase !== "setup" && keptPhase !== "end",
  );
  const name = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p.name])), [players]);
  const { part, fooled } = usePart(tune, phase === "dance");

  // the camera rests once the game is over
  useEffect(() => {
    if (phase === "end") fc.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(
    () => () => {
      camTimers.current.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(timer.current);
      playing.current = null;
      handle.current?.stop(0.05);
    },
    [],
  );

  // said out loud, since nobody dancing is looking at the phone
  useEffect(() => {
    if (phase !== "dance") return;
    if (part === "slow") say("slow", lang);
    if (fooled) {
      gotcha();
      say("gotcha", lang);
    }
  }, [phase, part, fooled, lang]);

  /** Start this round's music (again), on its grid: the one 「没声音？」 brings back after stopping and starting the sound. */
  const play = (r: Tune) => {
    if (playing.current !== r) return;
    handle.current?.stop(0.05);
    handle.current = startFreezeGroove(r.song, { startPerf: r.start, slowAtPerf: r.slowAt, slowEndPerf: r.slowEnd, fakeAtPerf: r.fakeAt, fakeEndPerf: r.fakeEnd, round: r.round });
  };
  const restart = () => {
    const r = playing.current;
    if (r) void kickAudio().then(() => play(r));
  };

  const cut = useCallback(() => {
    const r = playing.current;
    if (!r) return;
    playing.current = null;
    window.clearTimeout(timer.current);
    handle.current?.stop(0.02);
    sfx.scratch();
    woodWave();
    say("freeze", lang, 0.16);
    haptic([60, 40, 60]);
    setCutAt(performance.now());
    setPhase("freeze");
    // the camera: a moment to stop (longer to strike a pose), then whoever moves is caught; the
    // end of the hold is kept as the photo
    if (setup.cam) {
      const c = fc.get();
      c.freeze();
      camTimers.current = [window.setTimeout(() => c.arm(), r.pose >= 0 ? 1100 : 700), window.setTimeout(() => c.hold(), r.hold - 60)];
    }
    timer.current = window.setTimeout(() => {
      atEase();
      setPhase("judge");
      // (they're standing in front of the phone, not looking at it)
      const c = fc.get();
      if (setup.cam && c.status === "on" && c.here) say(c.moved ? "caught" : "clear", lang, 0.3);
    }, r.hold);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, setup.cam]);
  const cutNow = useRef(cut);
  cutNow.current = cut;

  /** `walk`: someone tapped the phone that judges, and has to get back in front of it */
  const dance = (n: number, walk = true) => {
    const plan = planRound(n, setup, last.current, any, next.current || drawSong(setup.music, heard.current, new Date(), any));
    if (plan.pose >= 0) last.current.pose = plan.pose;
    heard.current = [...heard.current.filter((x) => x !== plan.song), plan.song].slice(-30);
    lineUp(songAfter(n, plan.song, setup.music, heard.current, new Date(), any));
    setRound(n);
    setMoved([]);
    setHands(false);
    setPhase("dance");
    camTimers.current.forEach((id) => window.clearTimeout(id));
    handle.current?.stop(0.05);
    // the music lands on a known first beat, so the whole club moves with it: after the sound is
    // stopped and started (sound.tsx) when it runs; one not running yet starts inside this tap.
    // A new trick is said first, and a pose is called out: nobody dancing is looking at the phone
    const running = audioRunning();
    const start = performance.now() + Math.max(running ? 700 : 260, roundLead(plan), setup.cam && walk && (fc.get().status === "on" || fc.get().status === "loading") ? WALK_MS : 0);
    const at = (ms: number) => (ms ? start + ms : undefined);
    const r: Tune = { song: plan.song, round: n, bpm: songBpm(plan.song), start, slowAt: at(plan.slowAt), slowEnd: at(plan.slowEnd), fakeAt: at(plan.fakeAt), fakeEnd: at(plan.fakeEnd), stop: start + plan.stop, hold: plan.hold, fresh: plan.fresh, pose: plan.pose };
    playing.current = r;
    setTune(r);
    if (setup.cam) fc.get().live(r, r.stop);
    if (running)
      void kickAudio().then(() => {
        play(r);
        sayRound(plan, lang, 0.1);
      });
    else {
      play(r);
      sayRound(plan, lang);
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => cutNow.current(), r.stop - performance.now());
  };

  const push = (id: string) => {
    if (!alive.includes(id)) return;
    setHands(true);
    setMoved((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  };

  const judge = (byItself = false) => {
    const caught = moved.filter((id) => alive.includes(id));
    // everyone still dancing moved: nobody goes out, they all drink and dance again
    const all = mode === "out" && caught.length > 0 && caught.length >= alive.length;
    const left = mode === "out" && !all ? alive.filter((id) => !caught.includes(id)) : alive;
    window.clearTimeout(timer.current);
    setPhase("judge");
    const photo = setup.cam ? fc.get().still() : club.current?.photo(720, 720, round % 2 ? 1 : -1);
    if (photo) shots.current = [...shots.current, { round, picture: photo, moved: caught.map((id) => name[id]), pose: tune?.pose ?? -1 }].slice(-12);
    if (tune) takes.current.push({ round, song: tune.song, pose: tune.pose, moved: caught, out: players.filter((p) => !alive.includes(p.id)).map((p) => p.id) });
    const { footage, here } = fc.get();
    if (setup.cam && footage && here) {
      clips.current.set(round, footage);
      const keep = clipsToKeep(takes.current, (r) => clips.current.has(r));
      for (const r of [...clips.current.keys()]) if (!keep.has(r)) clips.current.delete(r);
    }
    if (caught.length) setFalls((f) => Object.fromEntries([...Object.entries(f), ...caught.map((id) => [id, (f[id] ?? 0) + 1])]));
    if (left.length < alive.length) setOutAt((o) => Object.fromEntries([...Object.entries(o), ...caught.map((id) => [id, round])]));
    const after = () => {
      if (mode === "out" && left.length <= 1) finish();
      else dance(round + 1, !byItself);
    };
    setAlive(left);
    if (!caught.length) {
      sfx.correct();
      after();
      return;
    }
    // the music waits while they drink
    sfx.sadTrombone(0.7);
    penalty.show(
      {
        who: caught.map((id) => name[id]),
        kind: mode === "out" && !all ? "two" : "sip",
        note: all ? (zh ? "全都动了，再来一次" : "Everyone moved. Go again") : mode === "out" ? (zh ? "动了，出局" : "Moved: you're out") : zh ? "你动了" : "You moved",
      },
      after,
    );
  };
  const finish = () => {
    window.clearTimeout(timer.current);
    // (the next game opens on another song)
    lineUp(drawSong(setup.music, heard.current, new Date(), any));
    setPhase("end");
    setMoved([]);
    setCutAt(performance.now());
    sfx.win();
    if (mode === "out") say("win", lang, 0.9);
  };

  /* ---- the phone as the judge ---- */
  const camOn = !!setup.cam && phase !== "end" && (fc.status === "on" || fc.status === "loading");
  /** the picture is up, but what sees people in it is still on its way: this round they judge by eye */
  const noJudge = camOn && fc.status === "loading";
  useWakeLock(phase !== "setup" || camOn);
  useMirrorDemo(fc.get(), camOn && phase === "setup" && fc.status === "on");
  // nobody seen moving and nobody at the phone: the next round starts by itself
  const alone = phase === "judge" && camOn && fc.held && fc.here && !fc.moved && !hands && !penalty.call;
  const [goAt, setGoAt] = useState(0);
  const judgeNow = useRef(judge);
  judgeNow.current = judge;
  useEffect(() => {
    setGoAt(alone ? performance.now() + AUTO_MS : 0);
    if (!alone) return;
    const id = window.setTimeout(() => judgeNow.current(true), AUTO_MS);
    return () => window.clearTimeout(id);
  }, [alone]);
  const goIn = useSecondsLeft(goAt || null, () => performance.now());

  /* ---- what the club shows ---- */
  const demo = useDemo(phase === "setup" && !camOn, players.map((p) => p.id));
  const show: Show = useMemo(
    () =>
      phase === "setup"
        ? demo.show
        : phase === "dance" && tune
          ? { kind: "dance", tempo: tune, round }
          : phase === "freeze" || phase === "judge"
            ? { kind: "freeze", at: cutAt, pose: tune?.pose ?? last.current.pose, round }
            : phase === "end"
              ? { kind: "end", at: cutAt, winner: mode === "out" ? (alive[0] ?? null) : null }
              : { kind: "idle" },
    [phase, demo.show, tune, round, cutAt, mode, alive],
  );
  const guests: ClubGuest[] = players.map((p, i) => ({ id: p.id, name: p.name, color: personColor(i), out: phase !== "setup" && !alive.includes(p.id), moved: phase === "setup" ? demo.moved.includes(p.id) : moved.includes(p.id) }));
  const pose = tune?.pose ?? -1;
  const winner = phase === "end" && mode === "out" ? alive[0] : undefined;
  const lit = phase === "setup" || phase === "ready" ? titleSign(zh) : phase === "end" ? { word: winner ? name[winner] : zh ? "都是\n木头人" : "Well\nfrozen" } : litSign({ zh, round, pose, part: part === "wait" ? "wait" : part, fresh: tune?.fresh ?? null, fooled, song: tune?.song });
  const people = players.map((p) => ({ name: p.name, falls: falls[p.id] ?? 0, outAt: outAt[p.id] }));
  const film = useFreezeFilm({
    ended: phase === "end",
    reel: () => {
      if (!takes.current.length) return null;
      const props = wear(players);
      return { cast: players.map((p, i) => ({ id: p.id, name: p.name, color: personColor(i), prop: props[i] })), takes: takes.current, winner: winner ?? null, stillest: holdAwards(people, mode, null).stillest, rounds: round, clips: clips.current };
    },
  });
  const camNote = setup.cam ? camTrouble(fc.status, zh, fc.coming) : null;
  const judging = phase === "freeze" || phase === "judge";
  const canPush = judging || (phase === "dance" && part === "slow");
  const caughtNow = moved.filter((id) => alive.includes(id)).length;
  /** what whoever is at the phone is asked, through the hold and after it */
  const ask = (): [zh: string, en: string] => {
    if (noJudge) return ["裁判还没到，这轮自己看：谁动了？点名字", "The judge isn't here yet. Who moved? Tap their name"];
    if (phase === "freeze") return camOn ? ["别动！谁动谁现原形", "Hold it! Move and you turn back"] : ["谁动了？点一下推倒他", "Who moved? Tap to push them over"];
    if (camOn) {
      if (fc.moved) return ["红框里动了的是谁？点名字", "Who's in the red boxes? Tap their names"];
      if (!fc.here) return ["没看到人：把手机对准大家", "Nobody in view: point the phone at everyone"];
      return ["没看到谁动。漏了谁？点名字", "Nobody seen moving. Missed someone? Tap their name"];
    }
    return pose >= 0 ? ["谁动了，或者没摆好？点一下推倒", "Who moved, or missed the pose? Tap to push them over"] : ["好了，可以动了。谁动了？推倒他", "At ease. Who moved? Push them over"];
  };

  const rules = (
    <>
      <ul className="fz-rules">
        <li>{zh ? "手机放音乐，大家跳。音乐会突然停：马上定住，变成木头人。" : "The phone plays the music, everyone dances. It cuts out without warning: freeze, you're wood."}</li>
        <li>{zh ? "拿手机的人当裁判：谁动了，就在屏幕上把谁推倒。推错了再点一下扶起来。" : "Whoever holds the phone judges: push over anyone who moved. Tap again to stand them back up."}</li>
        <li>
          {mode === "out"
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
      </ul>
      <h3 className="fz-rules-more">{zh ? "没人想当裁判？让手机来" : "Nobody wants to judge? Let the phone"}</h3>
      <ul className="fz-rules">
        <li>
          {zh
            ? "点「手机当裁判」，把手机立起来对着大家。音乐一停，画面里的人全变成木雕，谁动了谁现原形；没人动，它自己接着放下一轮。"
            : "Tap Phone judges and stand it up facing everyone. When the music stops you all turn to wood in its picture, and whoever moves turns back. If nobody does, it starts the next round by itself."}
        </li>
        <li>{zh ? "画面只留在这部手机上，不上传。变木头那几秒，玩完能存成小视频。" : "The picture stays on this phone. Nothing is uploaded. The seconds in wood can be saved as a video at the end."}</li>
      </ul>
      <h3 className="fz-rules-more">{zh ? "从第二轮起，每轮多一个花样" : "From round 2, one new trick a round"}</h3>
      <ul className="fz-rules">
        {(["pose", "slow", "fake"] as Trick[]).map((k) => (
          <li key={k}>
            <strong>{zh ? TRICKS[k].name.zh : TRICKS[k].name.en}</strong>
            {zh ? "：" : ": "}
            {zh ? TRICKS[k].line.zh : TRICKS[k].line.en}
            {k === "slow" ? (zh ? "。裁判看到谁快了也能推倒。" : ". The judge can push over anyone moving fast.") : k === "fake" ? (zh ? "，不算数。" : ": it doesn't count.") : zh ? "，没摆好也算动了。" : ". Not in it counts as moving."}
          </li>
        ))}
      </ul>
    </>
  );

  // the phone can stand up and judge by itself: its own button on the start screen, since nobody would look for it in the settings
  const judgeByCam = (cam: boolean) => {
    if (cam) fc.start("user");
    else fc.stop();
    setSetup((s) => ({ ...s, cam }));
  };
  const actions =
    phase === "setup" || phase === "ready" ? (
      <>
        {phase === "setup" && FreezeCamera.supported() && (
          <button type="button" className="btn btn-ghost btn-lg fz-mirror" aria-pressed={!!setup.cam && !fc.down} onClick={() => judgeByCam(!setup.cam || fc.down)}>
            {setup.cam && !fc.down ? <CameraOff size={18} aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
            {setup.cam ? (fc.down ? (zh ? "再试一次" : "Try again") : zh ? "关摄像头" : "Camera off") : zh ? "手机当裁判" : "Phone judges"}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            if (setup.cam) fc.start("user");
            if (phase === "setup") {
              setAlive(players.map((p) => p.id));
              setFalls({});
              setOutAt({});
              shots.current = [];
              takes.current = [];
              clips.current = new Map();
              dance(1);
            } else dance(Math.max(1, round));
          }}
        >
          <Play size={18} />
          {zh ? "放音乐" : "Start the music"}
        </button>
      </>
    ) : phase === "dance" ? (
      <button type="button" className="btn btn-ghost btn-lg fz-cut" disabled={part === "wait"} onClick={() => cut()}>
        <Square size={16} />
        {zh ? "现在就停" : "Stop it now"}
      </button>
    ) : judging ? (
      <>
        {mode === "drink" && round >= 3 && phase === "judge" && !caughtNow && (
          <button type="button" className="btn btn-ghost btn-lg fz-finish" onClick={finish}>
            {zh ? "收工" : "Finish"}
          </button>
        )}
        <button type="button" className="btn btn-primary btn-lg" onClick={() => judge()}>
          {caughtNow ? (
            zh ? (
              `推倒 ${caughtNow} 个，继续跳`
            ) : (
              `${caughtNow} down. Keep dancing`
            )
          ) : (
            <>
              <Check size={18} />
              {zh ? "没人动，继续跳" : "Nobody moved. Go on"}
              {goIn > 0 && <span className="fz-go tabular">{goIn}</span>}
            </>
          )}
        </button>
      </>
    ) : phase === "end" ? (
      <button
        type="button"
        className="btn btn-primary btn-lg"
        onClick={() => {
          if (setup.cam) fc.start("user");
          setPhase("setup");
        }}
      >
        {zh ? "再来一局" : "Play again"}
      </button>
    ) : undefined;

  return (
    <GameShell
      title={GAME_BY_ID.freeze.name}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      status={phase !== "setup" && round > 0 ? { kind: "round", current: round } : undefined}
      actions={actions}
      setup={
        phase === "setup"
          ? {
              says: setupSays(setup, zh, custom),
              children: (
                <Options
                  setup={setup}
                  camNote={camNote}
                  onChange={({ cam, ...next }) => {
                    if (cam !== undefined) judgeByCam(cam);
                    setSetup((s) => ({ ...s, ...next }));
                  }}
                />
              ),
            }
          : undefined
      }
    >
      <div className={`fz is-club is-${phase} ${part === "slow" ? "is-slow" : ""}`} data-phase={phase}>
        {!camOn && (
          <ClubStage
            guests={guests}
            show={show}
            lit={lit}
            cut={cutSign(zh, show.kind === "freeze" ? show.pose : -1)}
            label={zh ? "舞池里的每个人" : "Everyone on the dance floor"}
            view={view}
            onPush={canPush ? push : undefined}
            sound={phase !== "setup"}
            names={phase !== "end"}
            handle={club}
          />
        )}
        {phase === "freeze" && <Splash k={round}>{zh ? "木头人！" : "Freeze!"}</Splash>}
        {phase === "judge" && camOn && fc.held && fc.here && !stamped && (
          <Splash k={`${round}-seen`} tone={fc.moved ? "bad" : "good"}>
            {fc.moved ? (zh ? `抓到 ${fc.moved} 个` : `${fc.moved} caught`) : zh ? "没人动！" : "All still!"}
          </Splash>
        )}
        {phase === "dance" && camOn && tune && <CountIn key={tune.start} to={tune.start} quiet={!!tune.fresh || tune.pose >= 0} />}
        <div className="fz-view" ref={view}>
          {camOn && <CamView cam={fc.get()} status={fc.status} here={fc.here} sign={phase === "dance" || judging ? mirrorSign({ zh, pose, part, fooled, wood: judging }) : null} wood={judging} />}
        </div>
        <div className="fz-foot">
          {phase === "setup" && (camOn ? <MirrorHint here={fc.here} /> : <HowTo step={demo.step} />)}
          {phase === "setup" && camNote && !camOn && (
            <p className="hint fz-center fz-cam-down" role="status">
              {camNote}
            </p>
          )}
          {phase === "ready" && <p className="fz-line">{zh ? `接着第 ${Math.max(1, round)} 轮，准备好就放音乐` : `Back to round ${Math.max(1, round)}. Start the music when you're ready`}</p>}
          {phase === "dance" && (
            <>
              {part === "slow" ? <p className="fz-line is-ask">{zh ? "谁动得快？点一下推倒" : "Anyone moving fast? Tap to push them over"}</p> : <RoundNote fresh={tune?.fresh ?? null} pose={pose} />}
              {!tune?.fresh && pose < 0 && part !== "slow" && <p className="fz-line">{zh ? "跳！音乐随时会停" : "Dance! It can stop any moment"}</p>}
              {camNote && !camOn && <p className="hint fz-center">{camNote}</p>}
              <SoundLine playing song={tune?.song} onRestart={restart} />
            </>
          )}
          {judging && (
            <>
              <p className="fz-line is-ask">{ask()[zh ? 0 : 1]}</p>
              {phase === "freeze" ? <HoldBar endsPerf={cutAt + (tune?.hold ?? 0)} ms={tune?.hold ?? 1} /> : <span className="fz-hold is-done" />}
              {camOn && (
                <div className="fz-picks">
                  {players
                    .filter((p) => alive.includes(p.id))
                    .map((p) => (
                      <button key={p.id} type="button" className={`fz-pick ${moved.includes(p.id) ? "is-on" : ""}`} aria-pressed={moved.includes(p.id)} onClick={() => push(p.id)}>
                        <NameFace name={p.name} size={30} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                </div>
              )}
            </>
          )}
          {phase === "end" && (
            <FreezeEnd winner={winner ? name[winner] : null} people={people} rounds={round} shots={shots.current} mode={mode} film={film.button}>
              {/* the same people, another game: three a tap away (where the screen has the room; ‹ has them too) */}
              {host && <NextUp after="freeze" onStart={host.next} onAll={onBack} />}
            </FreezeEnd>
          )}
        </div>
        {film.sheet}
      </div>
    </GameShell>
  );
}
