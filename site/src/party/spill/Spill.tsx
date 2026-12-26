import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PlayerPicker } from "../../components/PlayerPicker";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Clauses } from "../../home/wish/Clauses";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { gearAt, type Stretch } from "../../shared/spill/rules";
import { usePenaltyText, useStore } from "../../store";
import { enableSensors, sensorStatus, useSensorStatus, useWakeLock } from "../sensors";
import { Bowl } from "./bowl";
import { barAt } from "./judge";
import { GearSign, Safety, SharePoster } from "./Parts";
import { rulesText, seconds, sensorTrouble } from "./say";
import { Soup } from "./Soup";
import { splashSound } from "./sound";
import { useGears } from "./useGears";
import { Stand, standers, Stands, type Stander } from "../stand/Stand";

type Why = "stop" | "spill";
type Lost = { who: string | null; why: Why; ms: number };
type Kept = { rounds: number; lost: Lost[] };
type Round = { start: number; stop: number; stretches: Stretch[] };

const COUNT_MS = 3400;
/** handing it over is rougher than holding it: one phone's bars are kinder than a room's */
const KIND = { slow: 1.7, fast: 1.25 };
const ROUNDS = [5, 8, 12] as const;

/** Up to 35 seconds of music, and nobody knows when it stops. */
function newRound(): Round {
  const long = 13_000 + Math.random() * 22_000;
  const stretches: Stretch[] = [{ at: 0, gear: "slow" }];
  for (let at = 5000 + Math.random() * 4000; at < long; at += 5000 + Math.random() * 5000) stretches.push({ at: Math.round(at), gear: stretches[stretches.length - 1].gear === "slow" ? "fast" : "slow" });
  const start = performance.now() + COUNT_MS;
  return { start, stop: start + long, stretches };
}

/** 传碗: 端稳了 with one phone. It goes round the table; the music stops, or it spills, and whoever has it has had it. */
export function Spill({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="spill" version={1}>
      {(saved) => <SpillGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function SpillGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  const sensors = useSensorStatus();
  useEffect(() => holdBackground(), []);
  const bowl = useRef<Bowl>(null as unknown as Bowl);
  bowl.current ??= new Bowl();

  const [rounds, setRounds] = useState(saved?.rounds ?? 8);
  const [lost, setLost] = useState<Lost[]>(saved?.lost ?? []);
  const [phase, setPhase] = useState<"setup" | "pass" | "caught" | "between" | "end">(saved?.lost.length ? "between" : "setup");
  const [round, setRound] = useState<Round | null>(null);
  const [caught, setCaught] = useState<{ why: Why; ms: number } | null>(null);
  useKeepProgress<Kept>({ rounds, lost }, lost.length > 0 && phase !== "end");
  useWakeLock(phase === "pass" || phase === "caught");
  const paper = useRef<HTMLCanvasElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    if (sensors !== "on") return;
    const b = bowl.current;
    b.listen();
    return () => b.close();
  }, [sensors]);

  const none = useMemo<Stretch[]>(() => [], []);
  const beat = useGears({ on: phase === "pass", start: round?.start ?? 0, stretches: round?.stretches ?? none, music: true, sound, onChange: (to) => to === "slow" && bowl.current.swirl() });

  const go = () => {
    if (phase === "end") track("again", "spill", "one");
    if (phase === "end" || phase === "setup") setLost([]);
    setCaught(null);
    setRound(newRound());
    setPhase("pass");
  };
  const start = () => {
    haptic(12);
    // (an iPhone gives the sensor only to a tap; a phone without one still has the music)
    if (sensorStatus() === "on") go();
    else void enableSensors().then(go);
  };

  // the round: still for three seconds, then round it goes
  const end = useRef((_: Why) => {});
  end.current = (why) => {
    if (phase !== "pass" || !round) return;
    bowl.current.disarm();
    const ms = Math.max(0, performance.now() - round.start);
    if (why === "spill") {
      splashSound();
      haptic([220, 60, 120]);
    } else {
      sfx.scratch();
      haptic([80, 40, 80]);
    }
    setCaught({ why, ms });
    setPhase("caught");
  };
  useEffect(() => {
    if (phase !== "pass" || !round) return;
    const b = bowl.current;
    b.learn();
    const arm = window.setTimeout(
      () =>
        b.arm(
          () => {
            const ms = performance.now() - round.start;
            const { gear, since } = gearAt(round.stretches, ms);
            return barAt(gear, since, 1 + Math.min(ms, 40_000)) * KIND[gear];
          },
          () => end.current("spill"),
        ),
      Math.max(0, round.start - performance.now()),
    );
    const stop = window.setTimeout(() => end.current("stop"), Math.max(0, round.stop - performance.now()));
    // (locked, or another app: this round never happened)
    const see = () => document.visibilityState === "hidden" && setPhase(lost.length ? "between" : "setup");
    document.addEventListener("visibilitychange", see);
    return () => {
      window.clearTimeout(arm);
      window.clearTimeout(stop);
      document.removeEventListener("visibilitychange", see);
      b.disarm();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);

  const blame = (who: string | null) => {
    const next = [...lost, { who, why: caught!.why, ms: caught!.ms }];
    setLost(next);
    const done = next.length >= rounds;
    setPhase(done ? "end" : "between");
    const name = players.find((p) => p.id === who)?.name;
    penalty.show({ who: [name ?? (zh ? "端着碗的人" : "Whoever has the bowl")], kind: "sip", note: caught!.why === "spill" ? (zh ? "在你手里洒了" : "It spilled on you") : zh ? "音乐停在你手里" : "The music stopped on you" });
    if (done && !reduced()) timers.current.push(window.setTimeout(() => confetti(paper.current, { x: 0.5, y: 0.6, angle: -90, spread: 90, count: 110 }), 500));
  };

  const trouble = sensorTrouble(sensors, zh);
  const tonight = standers(players);
  const shell = { title: GAME_BY_ID.spill.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };
  const startButton = (label: string) => (
    <button type="button" className="btn btn-primary btn-lg" disabled={sensors === "asking"} onClick={start}>
      {label}
    </button>
  );
  const noSensor = trouble && (
    <p className="sp-note" role="alert">
      {zh ? `${trouble.title}。照样能玩：只看音乐停在谁手里。` : `${trouble.title}. You can still play: only the music decides.`}
    </p>
  );

  if (phase === "setup")
    return (
      <GameShell
        {...shell}
        setup={{
          says: [zh ? "传碗" : "Pass the Bowl", zh ? `${rounds} 轮` : `${rounds} rounds`],
          children: (
            <Choice label={zh ? "传几轮" : "Rounds"} value={rounds} options={ROUNDS.map((n) => ({ value: n as number, label: String(n) }))} onPick={setRounds} />
          ),
        }}
        actions={startButton(zh ? "端起来" : "Pick it up")}
      >
        <div className="stand-lobby">
          <p className="stand-line"><Clauses>{zh ? "围着桌子传这碗汤。音乐一停，在谁手里就是谁" : "Send the soup round the table. When the music stops, it's on you"}</Clauses></p>
          <Stands hero="/art/v1/spill/phone.webp">{players.length > 1 && <Passing people={tonight} />}</Stands>
          <Safety zh={zh} tipsy={false} />
          {noSensor}
        </div>
      </GameShell>
    );

  const status = { kind: "round", current: Math.min(rounds, lost.length + (phase === "between" || phase === "end" ? 0 : 1)) || 1, total: rounds } as const;

  if (phase === "pass")
    return (
      <GameShell {...shell} status={status}>
        <div className="sp-play" data-gear={beat.soon ?? beat.gear ?? undefined}>
          <GearSign beat={beat} zh={zh} />
          <div className="sp-stage">
            <Soup bowl={bowl} look={{ state: "full", gear: beat.gear, full: 0.3 }} label={zh ? "这碗汤" : "The bowl"} />
          </div>
          <p className="sp-left">{beat.count ? (zh ? "音乐一响就往左边传" : "When the music starts, pass it left") : zh ? "端平，传给下一个人" : "Level hands. Pass it on"}</p>
        </div>
      </GameShell>
    );

  if (phase === "caught")
    return (
      <GameShell
        {...shell}
        status={status}
        actions={
          players.length ? undefined : (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => blame(null)}>
              {zh ? "就是我" : "It's me"}
            </button>
          )
        }
      >
        <div className="sp-end">
          <div className="sp-stage" data-small>
            {caught!.why === "spill" ? <img src="/art/v1/spill/over.webp" alt="" width={560} height={560} draggable={false} /> : <Soup bowl={bowl} look={{ state: "full", gear: null, full: 0.3 }} label={zh ? "碗停住了" : "The bowl has stopped"} />}
          </div>
          <h2>{caught!.why === "spill" ? (zh ? "哗啦，洒了！" : "Splash!") : zh ? "停！" : "Stop!"}</h2>
          {players.length > 0 && (
            <>
              <p>{zh ? "碗在谁手里？点名字" : "Who has the bowl? Tap the name"}</p>
              <PlayerPicker players={players} onPick={(p) => blame(p.id)} />
            </>
          )}
        </div>
      </GameShell>
    );

  /* ---- between rounds, and at the end ---- */
  const over = phase === "end";
  const times = players.map((p) => ({ name: p.name, n: lost.filter((l) => l.who === p.id).length })).sort((a, b) => a.n - b.n);
  const spills = lost.filter((l) => l.why === "spill").length;
  const longest = Math.max(0, ...lost.map((l) => l.ms));
  const least = times[0]?.n ?? 0;
  const best = times.filter((x) => x.n === least).map((x) => x.name);
  const most = times[times.length - 1];
  /** who gets the golden bowl, and who paid last */
  const winners = best.length <= 3 ? tonight.filter((p) => best.includes(p.name)) : [];
  const payer = lost[lost.length - 1]?.who ?? null;
  const listed = (a: string[]) => (zh ? a.join("、") : a.join(", "));
  const lines = [
    most && most.n > 0 && { label: zh ? "最烫手" : "Hot hands", say: zh ? `${most.name} ${most.n} 次` : `${most.name}, ${most.n} times` },
    { label: zh ? "洒了几次" : "Spills", say: zh ? `${spills} 次` : String(spills) },
    { label: zh ? "传得最久" : "Longest round", say: seconds(longest, zh) },
  ].filter((x) => !!x);
  return (
    <GameShell
      {...shell}
      status={over ? undefined : status}
      actions={
        over ? (
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
          </button>
        ) : (
          startButton(zh ? "再盛一碗" : "Refill it")
        )
      }
    >
      <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
      <div className="sp-end">
        {over && winners.length ? (
          <Stands>
            <Stand color="var(--gel-amber)" people={winners} wear={() => "bowl-gold"} mood={() => "cheer"} />
          </Stands>
        ) : !over && payer ? (
          <Stands>
            <Stand people={tonight} wear={(p) => (p === payer ? (lost[lost.length - 1].why === "spill" ? "bowl-over" : "bowl") : undefined)} mood={(p) => (p === payer ? (lost[lost.length - 1].why === "spill" ? "dizzy" : "wow") : "happy")} />
          </Stands>
        ) : (
          <div className="sp-stage" data-small>
            <Soup bowl={bowl} look={{ state: over ? "gold" : "empty", gear: null, full: 0 }} label={over ? (zh ? "金碗" : "The golden bowl") : zh ? "空碗" : "An empty bowl"} />
          </div>
        )}
        <h2>{over ? (best.length && best.length <= 3 ? (zh ? `手最稳：${listed(best)}` : `Steadiest: ${listed(best)}`) : zh ? "汤喝完了" : "That's all the soup") : zh ? `还有 ${rounds - lost.length} 轮` : `${rounds - lost.length} to go`}</h2>
        {!over && <p>{zh ? "谁受罚，谁先端" : "Whoever paid starts with it"}</p>}
        {over && (
          <dl className="sp-awards">
            {lines.map((l) => (
              <div key={l.label}>
                <dt>{l.label}</dt>
                <dd>{l.say}</dd>
              </div>
            ))}
          </dl>
        )}
        {noSensor}
        {over && (
          <SharePoster make={() => ({ lang, gold: true, title: best.length && best.length <= 3 ? listed(best) : zh ? "汤喝完了" : "All gone", sub: best.length && best.length <= 3 ? (zh ? "手最稳，赢走金碗" : "steadiest hands, golden bowl") : zh ? `传了 ${rounds} 轮` : `${rounds} rounds`, lines })} />
        )}
        {over && run && <NextUp after="spill" onStart={run.next} onAll={onBack} />}
      </div>
    </GameShell>
  );
}

/** Before it: the bowl goes from one to the next, as it will. */
function Passing({ people }: { people: Stander[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setAt((n) => n + 1), 1100);
    return () => window.clearInterval(id);
  }, []);
  const has = people[at % people.length].id;
  return <Stand people={people} wear={(p) => (p === has ? "bowl" : undefined)} mood={(p) => (p === has ? "cheer" : "idle")} />;
}
