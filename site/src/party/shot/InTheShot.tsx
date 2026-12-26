import { Camera, RotateCcw } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { awards, LEARN_MS, losers, move, randomLine, scoreOf, split, squadsFor, standings, type Spot, type Turn } from "../../shared/shot/rules";
import { usePenaltyText, useStore } from "../../store";
import { camDown } from "../camera/engine";
import { enableSensors, useWakeLock } from "../sensors";
import { loadBodies } from "./bodies";
import { Arrange, AwardList, awardLines, Board, CamNote, JudgePics, Lineup, Private, Safety, SettingsRows, settingsSay, SharePoster, Shoot, useJudged, useShotCam, Wall, wallShots, type Settings, type Shot } from "./Parts";
import { Who } from "./Poser";
import { rulesText, squadGel, squadName } from "./say";
import { Stand, standers, Stands, Teaming } from "../stand/Stand";

type Phase = "setup" | "arrange" | "learn" | "shoot" | "judge" | "board" | "end";
type Kept = { set: Settings; squads: string[][]; turns: Turn[]; line: Spot[]; phase: Phase };
const int = (n: number) => Math.floor(Math.random() * n);

/** 追着镜头跑 on one phone, handed from squad to squad (rules: shared/shot/rules.ts, the same as online). */
export function InTheShot({ onBack }: { onBack: () => void }) {
  const { players } = useStore();
  // (without four names they are numbers: 3 号 has a look too)
  const who = useMemo(() => {
    const tonight = standers([...players.slice(0, 15), ...[1, 2, 3, 4].map((n) => ({ id: `n${n}`, name: "" }))]);
    return (id: string) => tonight.find((p) => p.id === id);
  }, [players]);
  return (
    <Who.Provider value={who}>
      <Resume<Kept> game="shot" version={1}>
        {(saved) => <ShotGame onBack={onBack} saved={saved} />}
      </Resume>
    </Who.Provider>
  );
}

function ShotGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players: named, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  const cam = useShotCam();
  useEffect(() => holdBackground(), []);
  // (fewer than four names: two against two, by number)
  const people = useMemo(() => (named.length >= 4 ? named.map((p) => ({ id: p.id, name: p.name })) : [1, 2, 3, 4].map((n) => named[n - 1] ?? { id: `n${n}`, name: zh ? `${n} 号` : `Player ${n}` })), [named, zh]);
  const ids = people.map((p) => p.id);
  const who = useContext(Who);
  const name = (id: string | null) => people.find((p) => p.id === id)?.name ?? (zh ? "走了的人" : "someone who left");
  const range = squadsFor(ids.length);
  const good = saved?.squads.flat().every((p) => ids.includes(p)) ? saved : null;

  const [set, setSet] = useState<Settings>(good?.set ?? { squads: range.min, rounds: 1, still: false });
  const [squads, setSquads] = useState<string[][]>(() => good?.squads ?? split(ids, set.squads, int));
  const [turns, setTurns] = useState<Turn[]>(good?.turns ?? []);
  const [line, setLine] = useState<Spot[]>(good?.line ?? []);
  const [phase, setPhase] = useState<Phase>(good ? (good.phase === "board" ? "board" : "arrange") : "setup");
  const [pics, setPics] = useState<(HTMLCanvasElement | null)[] | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const judged = useJudged(pics, line);
  useKeepProgress<Kept>({ set, squads, turns, line, phase }, phase !== "setup" && phase !== "end");
  useWakeLock(phase !== "setup" && phase !== "end");
  useEffect(() => void window.scrollTo(0, 0), [phase, turns.length]);

  /** a squad, as they stand */
  const here = (i: number) =>
    (squads[i] ?? []).flatMap((id) => {
      const p = who(id);
      return p ? [{ ...p, name: name(id) }] : [];
    });
  const up = turns.length % squads.length;
  const total = squads.length * set.rounds;
  const gel = squadGel(up);
  const seenPoses = () => turns.flatMap((t) => t.line.map((s) => s.pose));
  /** somebody of the next squad along holds the phone, another one each time */
  const rivals = squads[(up + 1) % squads.length] ?? [];
  const holder = rivals[Math.floor(turns.length / squads.length) % Math.max(1, rivals.length)] ?? null;

  const begin = () => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    if (phase === "end") track("again", "shot", "one");
    void loadBodies().catch(() => {});
    setTurns([]);
    setShots([]);
    setPics(null);
    setLine(randomLine(squads[0], int));
    setPhase("arrange");
  };
  const show = (withCam: boolean) => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    void enableSensors();
    if (withCam) void cam.start();
    setPhase("learn");
  };

  /* ---- ten seconds to learn it ---- */
  const [left, setLeft] = useState(LEARN_MS / 1000);
  useEffect(() => {
    if (phase !== "learn") return;
    // (while the browser is still asking for the camera, the ten seconds haven't begun)
    if (cam.status === "loading" || camDown(cam.status)) return setLeft(LEARN_MS / 1000);
    const from = performance.now();
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((LEARN_MS - (performance.now() - from)) / 1000));
      setLeft((was) => {
        if (s < was && s < 4 && s && sound) sfx.tick();
        return s;
      });
      if (!s) setPhase("shoot");
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, cam.status, sound]);

  const settle = () => {
    haptic(12);
    const turn: Turn = { squad: up, line, pics: judged.marks, score: scoreOf(judged.marks) };
    setTurns([...turns, turn]);
    setShots([...shots, ...judged.marks.map((marks, i) => ({ squad: up, line, pic: pics?.[i] ?? null, marks }))]);
    setPics(null);
    cam.stop();
    setPhase(turns.length + 1 >= total ? "end" : "board");
  };
  const nextUp = () => {
    haptic(12);
    setLine(randomLine(squads[up], int, seenPoses()));
    setPhase("arrange");
  };

  /* ---- the end ---- */
  const table = standings(squads, turns);
  const uneven = new Set(squads.map((s) => s.length)).size > 1;
  const paper = useRef<HTMLCanvasElement>(null);
  const over = phase === "end";
  useEffect(() => {
    if (!over) return;
    const low = losers(table);
    const a = window.setTimeout(() => {
      if (sound) sfx.win();
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.4, angle: -90, spread: 100, count: 130 });
    }, 500);
    const b = window.setTimeout(() => low.length && penalty.show({ who: low.flatMap((k) => squads[k]).map(name), kind: "sip", note: zh ? "镜头追丢了" : "The camera got away" }), 2300);
    return () => [a, b].forEach((x) => window.clearTimeout(x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const shell = { title: GAME_BY_ID.shot.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };
  const again = (n: number) => {
    const s = split(ids, n, int);
    setSquads(s);
    setSet({ ...set, squads: s.length });
  };

  if (phase === "setup")
    return (
      <GameShell
        {...shell}
        setup={{ says: settingsSay({ ...set, squads: squads.length }, zh), children: <SettingsRows zh={zh} range={range} value={{ ...set, squads: squads.length }} onChange={(s) => (s.squads ? again(s.squads) : setSet({ ...set, ...s }))} /> }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={begin}>
            {zh ? "开始" : "Start"}
          </button>
        }
      >
        <div className="stand-lobby">
          <p className="stand-line">{zh ? "对手拿着手机到处走，全队摆好动作追着跑，别出画" : "The other side carries the camera around. Hold your pose, run after it, stay in the picture"}</p>
          <Stands hero="/art/v1/shot/squad.webp">
            {squads.map((_, i) => (
              <Stand key={i} color={squadGel(i)} name={squadName(i, zh)} people={here(i)} />
            ))}
          </Stands>
          <Teaming zh={zh} says={zh ? "分得不好就重来" : "Not happy with the squads?"} onMix={() => again(squads.length)} />
          <Safety zh={zh} />
          <Private zh={zh} />
        </div>
      </GameShell>
    );

  if (over) {
    const a = awards(turns);
    const lines = awardLines(a, name, zh);
    const best = table[0];
    const level = losers(table).length === 0;
    const title = level ? (zh ? "打平了" : "Dead level") : zh ? `${squadName(best.squad, true)}赢了` : `${squadName(best.squad, false)} wins`;
    return (
      <GameShell
        {...shell}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={begin}>
            <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
          </button>
        }
      >
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sh-floor" style={{ ["--sh" as string]: squadGel(best.squad) }}>
          {level ? <img src="/art/v1/shot/squad.webp" alt="" width={560} height={560} draggable={false} /> : <Stand color={squadGel(best.squad)} people={here(best.squad)} mood={() => "cheer"} />}
          <h2>{title}</h2>
          <Board rows={table} zh={zh} uneven={uneven} />
          <AwardList lines={lines} />
          <Wall shots={shots} name={name} zh={zh} />
          <SharePoster zh={zh} make={() => ({ lang, title, sub: table.map((r) => `${squadName(r.squad, zh)} ${r.points}`).join(" · "), lines, shots: wallShots(shots, zh) })} />
          <Private zh={zh} />
        </div>
        {run && <NextUp after="shot" onStart={run.next} onAll={onBack} />}
      </GameShell>
    );
  }

  const rounds = { kind: "round" as const, current: Math.min(total, turns.length + (phase === "board" ? 0 : 1)), total };
  const team = squadName(up, zh);
  if (phase === "board") {
    const last = turns[turns.length - 1];
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={nextUp}>
            {zh ? `轮到${team}` : `${team} next`}
          </button>
        }
      >
        <div className="sh-floor" style={{ ["--sh" as string]: squadGel(last.squad) }}>
          <Stand color={squadGel(last.squad)} people={here(last.squad)} mood={() => (last.score > 0 ? "cheer" : "dizzy")} />
          <h2>{zh ? `${squadName(last.squad, true)}拿了 ${last.score} 分` : `${last.score} for ${squadName(last.squad, false)}`}</h2>
          <Board rows={table} zh={zh} uneven={uneven} />
        </div>
      </GameShell>
    );
  }
  if (phase === "judge")
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          <button type="button" className="btn btn-primary btn-lg" disabled={judged.busy} onClick={settle}>
            {judged.busy ? (zh ? "手机在看…" : "Having a look…") : zh ? `就这样，${scoreOf(judged.marks)} 分` : `That's it: ${scoreOf(judged.marks)}`}
          </button>
        }
      >
        <div className="sh-floor">
          <h2>{pics?.some(Boolean) ? (zh ? "看照片，点名字能改" : "Look at the photos. Tap a name to change it") : zh ? "大家来判，点名字能改" : "You're the judges. Tap a name to change it"}</h2>
          <JudgePics pics={pics ?? []} line={line} marks={judged.marks} busy={judged.busy} name={name} zh={zh} gel={gel} onMarks={judged.setMarks} onPic={(i, pic) => setPics((p) => p && p.map((x, k) => (k === i ? pic : x)))} />
        </div>
      </GameShell>
    );
  const learn = phase === "learn";
  const down = camDown(cam.status);
  return (
    <GameShell
      {...shell}
      status={learn && !down ? { kind: "timer", secondsLeft: left, urgentAt: 3 } : rounds}
      actions={
        learn && !down ? (
          <button type="button" className="btn btn-primary btn-lg" disabled={cam.status === "loading"} onClick={() => setPhase("shoot")}>
            {zh ? "记住了，开拍" : "Got it. Roll!"}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => (cam.stop(), show(false))}>
              {zh ? "不用摄像头" : "No camera"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => show(true)}>
              <Camera size={20} aria-hidden="true" /> {down ? (zh ? "再开一次" : "Try again") : zh ? "给他们看" : "Show them"}
            </button>
          </>
        )
      }
    >
      {phase === "shoot" && (
        <Shoot
          cam={cam}
          line={line}
          name={name}
          zh={zh}
          gel={gel}
          still={set.still}
          sound={sound}
          onDone={(p) => {
            setPics(p);
            setPhase("judge");
          }}
          onStop={() => (cam.stop(), setPhase("arrange"))}
        />
      )}
      <div className="sh-floor" data-learn={learn || undefined} style={{ ["--sh" as string]: gel }}>
        {learn ? (
          <>
            <h2>{zh ? `${team}，记住自己的位置` : `${team}: learn your spot`}</h2>
            <CamNote cam={cam} zh={zh} />
            <Lineup line={line} name={name} zh={zh} gel={gel} big />
            <p className="sp-note">{set.still ? (zh ? "人站着不走，镜头会转" : "Stay on the spot. The camera turns") : zh ? "只横着走，不倒退" : "Sideways only, never backwards"}</p>
          </>
        ) : (
          <>
            <h2>
              {zh ? `给${team}排队形` : `Line up ${team}`}
              <i>{zh ? `别让${team}看见。${name(holder)}来拿手机` : `Don't let ${team} see. ${name(holder)} holds the phone`}</i>
            </h2>
            <Arrange line={line} name={name} zh={zh} gel={gel} onPose={(i, pose) => setLine(line.map((s, k) => (k === i ? { ...s, pose } : s)))} onMove={(i, by) => setLine(move(line, i, by))} onRandom={() => setLine(randomLine(squads[up], int, seenPoses()))} />
            <p className="sp-note">{set.still ? (zh ? "拍的时候只转镜头，人不走" : "While it shoots, only turn the camera") : zh ? "屏幕朝着他们，慢慢横着走，也可以举高放低" : "Screen towards them. Walk sideways, slowly. Up and down is fine too"}</p>
          </>
        )}
      </div>
    </GameShell>
  );
}
