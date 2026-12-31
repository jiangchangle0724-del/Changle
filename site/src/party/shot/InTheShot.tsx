import { Camera, ChevronLeft, RotateCcw } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Clauses } from "../../home/wish/Clauses";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { seatNumber } from "../../lib/people";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { awards, LEARN_MS, losers, move, randomLine, scoreOf, split, squadsFor, standings, type Spot, type Turn } from "../../shared/shot/rules";
import { usePenaltyText, useStore } from "../../store";
import { camDown } from "../camera/engine";
import { enableSensors, useWakeLock } from "../sensors";
import { loadBodies } from "./bodies";
import { Arrange, AwardList, awardLines, Board, CamNote, JudgePics, Lineup, Private, Safety, SettingsRows, settingsSay, SharePoster, Shoot, useJudged, useShotCam, useVerdict, Wall, wallShots, type Settings, type Shot } from "./Parts";
import { Filming, Who } from "./Poser";
import { FIRST_NOTE, holdNote, holdSteps, HOW_TO_PICK, LOOK_AWAY, nextSay, nextTurnSay, othersGel, othersSay, othersTag, POINTS_NOTE, rulesText, SEATS_NOTE, squadGel, squadName } from "./say";
import { AWAY, hush, loadVoice, LOOK, say, saySoon, speaks, WIN } from "./voice";
import { Demo, Jobs, Roles, Steps } from "./Who";
import { Stand, standers, Teaming } from "../stand/Stand";

/** `hand`: whoever holds the phone is told what to do with it, before its screen is turned away from them */
type Phase = "setup" | "arrange" | "hand" | "learn" | "shoot" | "judge" | "board" | "end";
type Kept = { set: Settings; squads: string[][]; turns: Turn[]; line: Spot[]; phase: Phase };
const int = (n: number) => Math.floor(Math.random() * n);
/** to turn the phone round, and for the squad to turn round: the ten seconds come after it */
const TURN_MS = 3000;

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
  const people = useMemo(() => (named.length >= 4 ? named.map((p) => ({ id: p.id, name: p.name })) : [1, 2, 3, 4].map((n) => named[n - 1] ?? { id: `n${n}`, name: zh ? `${n}号` : `Seat ${n}` })), [named, zh]);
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
  useVerdict(judged, pics, sound, lang);
  useEffect(() => void (sound && loadVoice(lang)), [sound, lang]);
  useEffect(() => hush, []);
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
  const others = othersSay(up, squads.length, zh);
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
  const now = useRef(phase);
  now.current = phase;
  const roll = async (withCam: boolean) => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    void enableSensors();
    if (!withCam) cam.stop();
    // (the browser asks first: the seconds begin once there is a picture, and not if they've gone back meanwhile)
    else if (!(await cam.start()) || now.current !== "hand") return;
    setPhase("learn");
  };

  /* ---- out loud: whoever is up has to look away now (once a turn, not again when they go back to change a pose) ---- */
  const sent = useRef<Turn[] | null>(null);
  useEffect(() => {
    if (phase !== "arrange" || !sound || sent.current === turns) return;
    sent.current = turns;
    return saySoon(AWAY[up], lang, 0.35);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, turns]);

  /* ---- the phone is turned round, and then ten seconds to learn it ---- */
  const [turning, setTurning] = useState(0);
  const [left, setLeft] = useState(LEARN_MS / 1000);
  useEffect(() => {
    if (phase !== "learn") return;
    const from = performance.now() + TURN_MS;
    setTurning(TURN_MS / 1000);
    setLeft(LEARN_MS / 1000);
    const calledOff = sound ? saySoon(LOOK[up], lang, 0.4, 1800) : () => {};
    let hidden = true;
    let last = LEARN_MS / 1000;
    const id = window.setInterval(() => {
      const t = performance.now() - from;
      setTurning(Math.max(0, Math.ceil(-t / 1000)));
      if (hidden && t >= 0 && sound) {
        sfx.reveal();
        say("copy", lang, 0.4);
      }
      hidden = t < 0;
      const s = Math.max(0, Math.min(LEARN_MS / 1000, Math.ceil((LEARN_MS - t) / 1000)));
      if (s < last && s < 4 && s && sound) sfx.tick();
      last = s;
      setLeft(s);
      if (!s) setPhase("shoot");
    }, 100);
    return () => {
      calledOff();
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sound]);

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
      if (sound) {
        sfx.win();
        say(low.length ? WIN[table[0].squad] : "level", lang, 0.7);
      }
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
        <div className="sh-way">
          <p className="stand-line"><Clauses>{zh ? "对手拿着手机走，你们摆着动作追，别出画" : "They walk off with the phone. Hold your pose, chase it, stay in the picture"}</Clauses></p>
          <Demo up={squadGel(0)} by={squadGel(1)} zh={zh} cast={squads[0]} />
          <Roles squads={squads} still={set.still} zh={zh} stand={(i, title) => <Stand color={squadGel(i)} name={title} people={here(i)} />} />
          <Teaming zh={zh} says={zh ? "分得不好就重来" : "Not happy with the squads?"} onMix={() => again(squads.length)} />
          <Safety zh={zh} />
          <p className="sp-note"><Clauses>{FIRST_NOTE[lang]}</Clauses></p>
          {people.some((p) => seatNumber(p.name)) && <p className="sp-note"><Clauses>{SEATS_NOTE[lang]}</Clauses></p>}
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
          <p className="sh-next">{nextTurnSay(up, squads.length, zh)}</p>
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
          <h2>
            {pics?.some(Boolean) ? (zh ? "看照片算分" : "Who made it in?") : zh ? "大家来判" : "You're the judges"}
            <i>{pics?.some(Boolean) ? (zh ? "手机看错了？点名字就能改" : "Did the phone get one wrong? Tap the name") : zh ? "谁没做到，点他的名字" : "Tap anybody who didn't make it"}</i>
          </h2>
          <p className="sp-note"><Clauses>{POINTS_NOTE[lang]}</Clauses></p>
          <JudgePics pics={pics ?? []} line={line} marks={judged.marks} busy={judged.busy} name={name} zh={zh} gel={gel} onMarks={judged.setMarks} onPic={(i, pic) => setPics((p) => p && p.map((x, k) => (k === i ? pic : x)))} />
        </div>
      </GameShell>
    );
  if (phase === "arrange")
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={() => (haptic(12), setPhase("hand"))}>
            {zh ? "挑好了" : "Done picking"}
          </button>
        }
      >
        <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
          <h2>{zh ? `${others}，给${team}挑动作` : `${others}, pick ${team}'s poses`}</h2>
          <Jobs
            jobs={[
              { who: team, gel, does: LOOK_AWAY[lang] },
              { who: othersTag(up, squads.length, zh), gel: othersGel(up, squads.length), does: HOW_TO_PICK[lang] },
            ]}
          />
          <Arrange line={line} name={name} zh={zh} gel={gel} onPose={(i, pose) => setLine(line.map((s, k) => (k === i ? { ...s, pose } : s)))} onMove={(i, by) => setLine(move(line, i, by))} onRandom={() => setLine(randomLine(squads[up], int, seenPoses()))} />
        </div>
      </GameShell>
    );
  if (phase === "hand") {
    const cue = sound ? (speaks(lang) ? "voice" : "music") : null;
    const down = camDown(cam.status);
    const asking = cam.status === "loading";
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          <>
            {down && (
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => void roll(false)}>
                {zh ? "不用摄像头" : "No camera"}
              </button>
            )}
            <button type="button" className="btn btn-primary btn-lg" disabled={asking} onClick={() => void roll(true)}>
              <Camera size={20} aria-hidden="true" /> {asking ? (zh ? "正在开摄像头…" : "Opening the camera…") : down ? (zh ? "再开一次" : "Try again") : zh ? "拿好了" : "I've got it"}
            </button>
          </>
        }
      >
        <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
          <Filming pid={holder} />
          <h2>{zh ? `${name(holder)}，你来拿手机` : `${name(holder)}, you hold the phone`}</h2>
          <Demo up={gel} by={squadGel((up + 1) % squads.length)} zh={zh} cast={squads[up]} />
          <CamNote cam={cam} zh={zh} />
          <Steps lines={holdSteps(team, set.still, cue, zh)} gel={squadGel((up + 1) % squads.length)} />
          <p className="sp-note"><Clauses>{holdNote(set.still, cue, zh)}</Clauses></p>
          <div className="sh-row">
            <button type="button" className="sp-quiet" onClick={() => setPhase("arrange")}>
              <ChevronLeft size={16} aria-hidden="true" /> {zh ? "再改改动作" : "Change the poses"}
            </button>
            {!down && (
              <button type="button" className="sp-quiet" onClick={() => void roll(false)}>
                {zh ? "不用摄像头，大家来判" : "No camera. We'll judge"}
              </button>
            )}
          </div>
        </div>
      </GameShell>
    );
  }
  return (
    <GameShell
      {...shell}
      status={phase === "learn" && !turning ? { kind: "timer", secondsLeft: left, urgentAt: 3 } : rounds}
      actions={
        phase === "learn" &&
        !turning && (
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setPhase("shoot")}>
            {zh ? "记住了，开拍" : "Got it. Roll!"}
          </button>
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
          onStop={() => (cam.stop(), setPhase("hand"))}
        />
      )}
      <div className="sh-floor" data-learn style={{ ["--sh" as string]: gel }}>
        {turning ? (
          <>
            <h2>
              {zh ? `屏幕转过去，朝着${team}` : `Turn the screen to ${team}`}
              <i>{zh ? `${team}，可以转过来了` : `${team}, you can look now`}</i>
            </h2>
            <div className="sh-now">
              <Filming pid={holder} />
              <p className="sh-clock tabular">{turning}</p>
            </div>
          </>
        ) : (
          <>
            <h2>
              {zh ? `${team}，照着摆！` : `${team}, copy this!`}
              <i>{zh ? "站成一排，左右跟屏幕一样" : "Stand in a row, left and right as on the screen"}</i>
            </h2>
            <p className="sh-clock tabular">{left}</p>
            <Lineup line={line} name={name} zh={zh} gel={gel} big />
            <p className="sh-next">{nextSay(set.still, zh)}</p>
          </>
        )}
      </div>
    </GameShell>
  );
}
