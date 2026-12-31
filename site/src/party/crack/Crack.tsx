import { ArrowRight, Eye, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DARES, dealer, JOKES } from "../../data/crack";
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
import { afterDuel, callers, DARE_MS, DUEL_MS, EXTRA_MS, MOST_DUELS, seatTwo, STONE, type Chair } from "../../shared/crack/rules";
import { usePenaltyText, useStore } from "../../store";
import { useWakeLock } from "../sensors";
import { Album, CamButton, camDown, CamNote, Meter, Mirror, Private, Replay, SharePoster, useFaceCam, type Shot } from "./Parts";
import { rulesText, seconds } from "./say";
import { FaceOf, Holding, Row } from "./Faces";
import { standers, Stands } from "../stand/Stand";
import { Sitting } from "./sitting";
import { pfft } from "./sound";
import { useTension } from "./useTension";
import "./crack.css";

type Mode = "duel" | "all";
type Bout = { who: string[]; /** who went (null: nobody) */ lost: string | null; ms: number; why: "laugh" | "hide" };
type Kept = { mode: Mode; chair: Chair; seats: string[]; turn: number; bouts: Bout[]; eyes: boolean; /** the next two haven't sat down yet */ between: boolean };
type Caught = { i: number; why: "laugh" | "hide"; sure: boolean; ms: number; frames: HTMLCanvasElement[]; pic: HTMLCanvasElement | null };
type Phase = "setup" | "seat" | "calm" | "play" | "caught" | "after" | "end";

/** 憋住别笑 with one phone: 守擂, two at a time and the winner stays; or 一对全场, one in the chair against everybody. */
export function Crack({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="crack" version={1}>
      {(saved) => <CrackGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function CrackGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players: named, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  const cam = useFaceCam();
  useEffect(() => holdBackground(), []);
  // (opened straight at its address with nobody's name in: two of them will do)
  const people = useMemo(() => (named.length >= 2 ? named.map((p) => ({ id: p.id, name: p.name })) : [1, 2].map((n) => ({ id: `n${n}`, name: zh ? `${n} 号` : `Player ${n}` }))), [named, zh]);
  const ids = people.map((p) => p.id);
  const tonight = useMemo(() => standers(people.map((p) => named.find((x) => x.id === p.id) ?? p)), [people, named]);
  const these = (who: (string | null | undefined)[]) => who.flatMap((id) => tonight.find((p) => p.id === id) ?? []);
  const name = (id: string | null | undefined) => people.find((p) => p.id === id)?.name ?? (zh ? "走了的人" : "someone who left");

  // (somebody who was in it has gone home: a new game)
  const good = saved && [...saved.chair.queue, ...(saved.chair.holder ? [saved.chair.holder] : [])].every((p) => ids.includes(p)) ? saved : null;
  const [mode, setMode] = useState<Mode>(good?.mode ?? "duel");
  const [chair, setChair] = useState<Chair>(good?.chair ?? { queue: ids, holder: null, streak: 0 });
  /** who sits where, left to right as they see themselves; the holder keeps the seat they are in */
  const [seats, setSeats] = useState<string[]>(good?.seats ?? []);
  const [turn, setTurn] = useState(good?.turn ?? 0);
  const [bouts, setBouts] = useState<Bout[]>(good?.bouts ?? []);
  const [phase, setPhase] = useState<Phase>(good?.bouts.length ? (good.between ? "after" : "seat") : "setup");
  /** a person is the judge, not the camera */
  const [eyes, setEyes] = useState(good?.eyes ?? false);
  const [ms, setMs] = useState(0);
  const [caught, setCaught] = useState<Caught | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [seen, setSeen] = useState(false);
  const [grin, setGrin] = useState(false);
  useKeepProgress<Kept>({ mode, chair, seats, turn, bouts, eyes, between: phase === "after" }, bouts.length > 0 && phase !== "end");
  useWakeLock(phase !== "setup" && phase !== "end");

  const n = mode === "duel" ? 2 : 1;
  const sitting = useMemo(() => new Sitting(n), [n]);
  const duo = people.length === 2;
  const line = mode === "all" ? callers(ids, seats[0] ?? "") : [];
  const whole = mode === "duel" ? DUEL_MS + EXTRA_MS : line.length * DARE_MS;
  const extra = mode === "duel" && ms >= DUEL_MS;

  /* ---- what to do to them ---- */
  const deal = useRef<{ dare: () => number; joke: () => number }>(null as unknown as { dare: () => number; joke: () => number });
  deal.current ??= { dare: dealer(120), joke: dealer(40) };
  const step = Math.floor(ms / DARE_MS);
  // two people have no audience: they do silly things to each other. In 一对全场 it's always somebody's turn
  const lonely = duo && mode === "duel";
  const [dare, setDare] = useState(0);
  useEffect(() => {
    if (phase === "play") setDare(lonely ? deal.current.joke() : deal.current.dare());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "play" || phase === "caught", step, bouts.length]);
  const dareText = (lonely ? JOKES : DARES)[lang][dare % (lonely ? 40 : 120)];

  /* ---- the camera's looks ---- */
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

  const sit = (who: string[]) => {
    setSeats(who);
    setMs(0);
    setCaught(null);
    sitting.look();
    setPhase("seat");
  };
  const begin = (byEyes: boolean) => {
    haptic(12);
    setEyes(byEyes);
    if (phase === "end") track("again", "crack", "one");
    const fresh: Chair = { queue: [...ids].sort(() => Math.random() - 0.5), holder: null, streak: 0 };
    setChair(fresh);
    setBouts([]);
    setShots([]);
    setTurn(0);
    sit(mode === "duel" ? seatTwo(fresh) : [fresh.queue[0]]);
    if (!byEyes) void cam.start();
  };
  const go = () => {
    haptic(12);
    if (eyes) return play();
    sitting.onReady = play;
    sitting.learn();
    setPhase("calm");
  };
  const clock = useRef({ from: 0, spent: 0 });
  const play = () => {
    if (sound) sfx.yourTurn();
    haptic([20, 40, 20]);
    clock.current = { from: performance.now(), spent: 0 };
    sitting.arm();
    setMs(0);
    setPhase("play");
  };
  const now = () => clock.current.spent + performance.now() - clock.current.from;

  const crack = (i: number, why: "laugh" | "hide", sure: boolean) => {
    if (phase !== "play") return;
    clock.current.spent = now();
    sitting.hold();
    if (sound) pfft();
    haptic([160, 60, 60]);
    setCaught({ i, why, sure, ms: clock.current.spent, frames: eyes ? [] : cam.replay(), pic: eyes ? null : cam.photo() });
    setPhase("caught");
  };
  sitting.onCrack = (i, c) => crack(i, c.why, c.sure);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => setMs(Math.min(whole, now())), 100);
    // (put away in the middle: this one never happened)
    const see = () => {
      if (document.visibilityState !== "hidden") return;
      sitting.look();
      setMs(0);
      setPhase("seat");
    };
    document.addEventListener("visibilitychange", see);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", see);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, whole]);
  // the camera went (a call, another app): back to the chairs
  useEffect(() => {
    if (!eyes && down && (phase === "play" || phase === "calm")) setPhase("seat");
  }, [down, eyes, phase]);
  const [calm, setCalm] = useState(0);
  useEffect(() => {
    if (phase !== "calm") return;
    const id = window.setInterval(() => setCalm(sitting.calm), 80);
    return () => window.clearInterval(id);
  }, [phase, sitting]);
  // a new thing to do, and the staring at the end, are heard
  const said = useRef(0);
  useEffect(() => {
    if (phase === "play" && step > said.current && sound) (extra ? sfx.reveal(0.5) : sfx.boop());
    said.current = step;
  }, [step, phase, sound, extra]);
  useTension(phase === "play", sound, sitting.heads);

  /* ---- how a sitting ends ---- */
  const paper = useRef<HTMLCanvasElement>(null);
  const cheer = (count: number) => {
    if (sound) window.setTimeout(() => sfx.win(), 200);
    if (!reduced()) window.setTimeout(() => confetti(paper.current, { x: 0.5, y: 0.6, angle: -90, spread: 90, count }), 350);
  };
  const settle = (c: Caught | null) => {
    const lost = c ? seats[c.i] : null;
    const next: Bout[] = [...bouts, { who: seats, lost, ms: c ? c.ms : whole, why: c?.why ?? "laugh" }];
    setBouts(next);
    if (c?.pic && c.why === "laugh") setShots((s) => [...s, { who: name(lost), pic: c.pic! }]);
    let over: boolean;
    if (mode === "duel") {
      const to = afterDuel(chair, c ? seats[1 - c.i] : null);
      setChair(to);
      over = to.streak >= STONE || next.length >= MOST_DUELS;
      if (!c || over) cheer(over ? 140 : 40);
    } else {
      over = turn + 1 >= ids.length;
      if (!c || over) cheer(over ? 140 : 70);
    }
    const on = () => setPhase(over ? "end" : "after");
    if (lost) penalty.show({ who: [name(lost)], kind: "sip", note: c!.why === "hide" ? (zh ? "躲着镜头，算笑场" : "Hiding from the camera counts") : zh ? `憋了 ${seconds(c!.ms, true)}` : `Lasted ${seconds(c!.ms, false)}` }, on);
    else if (mode === "all") penalty.show({ who: ids.filter((p) => p !== seats[0]).map(name), kind: "sip", note: zh ? `谁也没逗笑${name(seats[0])}` : `Nobody could break ${name(seats[0])}` }, on);
    else on();
  };
  const ended = useRef(settle);
  ended.current = settle;
  useEffect(() => {
    if (phase !== "play" || ms < whole) return;
    sitting.hold();
    ended.current(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms >= whole, phase]);

  const pardon = () => {
    haptic(12);
    clock.current.from = performance.now();
    sitting.resume(caught!.i);
    setCaught(null);
    setPhase("play");
  };
  const nextUp = () => {
    haptic(12);
    if (mode === "all") {
      setTurn(turn + 1);
      return sit([chair.queue[(turn + 1) % chair.queue.length]]);
    }
    const [a, b] = seatTwo(chair);
    // (whoever stays, stays where they are)
    sit(chair.holder && seats[1] === chair.holder ? [b, a] : [a, b]);
  };

  /* ================================================================ what's on the screen */
  const shell = { title: GAME_BY_ID.crack.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };
  const names = seats.map(name);

  if (phase === "setup")
    return (
      <GameShell
        {...shell}
        setup={{
          says: [mode === "duel" ? (zh ? "守擂" : "King of the Chair") : zh ? "一对全场" : "One Against All"],
          children: (
            <Choice
              label={zh ? "怎么比" : "How to play"}
              value={mode}
              options={[
                { value: "duel" as Mode, label: zh ? "守擂" : "King of the Chair" },
                { value: "all" as Mode, label: zh ? "一对全场" : "One Against All" },
              ]}
              onPick={setMode}
              note={mode === "duel" ? (zh ? "两个人对决，赢的留下，连守三次封石头脸" : "Two at a time. The winner stays, and three in a row makes a Stone Face") : zh ? "一个人坐镜头前，其他人轮流来逗，每人 15 秒" : "One in the chair, everyone else gets 15 seconds each to break them"}
            />
          ),
        }}
        actions={
          <>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => begin(true)}>
              <Eye size={20} aria-hidden="true" /> {zh ? "找人当裁判" : "No camera"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => begin(false)}>
              {zh ? "开摄像头" : "Camera on"}
            </button>
          </>
        }
      >
        <div className="stand-lobby">
          <p className="stand-line"><Clauses>{mode === "duel" ? (zh ? "两个人对着手机坐好，其他人想办法逗。谁先笑谁输" : "Two face the phone. Everyone else is ridiculous. First to laugh loses") : zh ? "一个人对着手机坐好，全场轮流来逗" : "One faces the phone. The whole room takes turns"}</Clauses></p>
          <Stands hero="/art/v1/crack/phone.webp">
            <Holding people={tonight} />
          </Stands>
          <Private zh={zh} />
        </div>
      </GameShell>
    );

  const rounds = mode === "all" ? { kind: "round" as const, current: Math.min(ids.length, turn + 1), total: ids.length } : { kind: "round" as const, current: Math.max(1, bouts.length + (phase === "after" || phase === "end" ? 0 : 1)) };
  const stage = eyes ? (
    <div className="ck-pair" data-one={n === 1 || undefined}>
      {seats.map((p, i) => (
        <figure key={p}>
          {these([p]).map((w) => (
            <FaceOf key={w.id} who={w} doing={caught ? (caught.i === i ? "burst" : "calm") : phase === "play" && step % 2 === i % 2 ? "strain" : "calm"} />
          ))}
          <figcaption>{name(p)}</figcaption>
        </figure>
      ))}
    </div>
  ) : (
    <Mirror cam={cam} heads={sitting.heads} labels={names} key={n}>
      <CamNote cam={cam} zh={zh} />
      {phase === "seat" && live && !cam.dark && (
        <p className="ck-note" role="status" data-ok={seen || undefined}>
          {seen ? (zh ? "看到了" : "Got you") : n === 2 ? (zh ? "两个人都坐进来" : "Both of you, into the picture") : zh ? "坐到镜头前" : "Into the picture, please"}
        </p>
      )}
      {phase === "calm" && (
        <p className="ck-note" role="status" style={{ ["--come" as string]: calm }}>
          {!seen ? (zh ? "人不见了，坐回来" : "Lost you. Sit back in") : grin ? (zh ? "先笑完，板起脸来再开始" : "Laugh it out. It starts with a straight face") : zh ? "别笑，记一下你平时的脸" : "Straight faces. Learning yours"}
        </p>
      )}
    </Mirror>
  );

  if (phase === "seat" || phase === "calm")
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          !eyes && (down || cam.status === "off") ? (
            <>
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => (haptic(12), setEyes(true))}>
                {zh ? "找人当裁判" : "No camera"}
              </button>
              <CamButton cam={cam} zh={zh} />
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" disabled={phase === "calm" || (!eyes && (!live || !seen))} onClick={go}>
              {phase === "calm" ? (zh ? "别笑…" : "Hold it…") : zh ? "坐好了，开始" : "Ready. Start"}
            </button>
          )
        }
      >
        <div className="ck-floor" data-phase={phase}>
          {stage}
          <div className="ck-side">
            <h2><Clauses>{n === 2 ? (zh ? `${names[0]} 坐左边，${names[1]} 坐右边` : `${names[0]} on the left, ${names[1]} on the right`) : zh ? `${names[0]} 坐镜头前` : `${names[0]}, take the chair`}</Clauses></h2>
            <p className="ck-hint">
              {eyes
                ? zh ? "裁判拿着手机，盯住他们的嘴角" : "The judge holds the phone and watches their mouths"
                : lonely
                  ? zh ? "手机立在桌上，照着提示互相逗" : "Stand the phone up and do what it says to each other"
                  : zh ? "手机立在桌上，其他人站到手机后面" : "Stand the phone up. Everyone else, behind it"}
            </p>
            {mode === "duel" && chair.holder && <Streak n={chair.streak} who={name(chair.holder)} zh={zh} />}
          </div>
        </div>
      </GameShell>
    );

  if (phase === "play" || phase === "caught") {
    const c = caught;
    const left = Math.max(0, Math.ceil(((extra ? whole : mode === "duel" ? DUEL_MS : (step + 1) * DARE_MS) - ms) / 1000));
    const who = c && name(seats[c.i]);
    return (
      <GameShell
        {...shell}
        status={phase === "play" ? { kind: "timer", secondsLeft: left, urgentAt: 5 } : rounds}
        actions={
          c ? (
            <>
              <button type="button" className="btn btn-ghost btn-lg" onClick={pardon}>
                {c.why === "hide" ? (zh ? "不算，接着憋" : "Let it go") : zh ? "没笑，接着憋" : "That's no laugh"}
              </button>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => settle(c)}>
                {c.why === "hide" ? (zh ? "算笑场" : "It counts") : zh ? "笑了" : "They laughed"}
              </button>
            </>
          ) : eyes ? (
            seats.map((p, i) => (
              <button key={p} type="button" className="btn btn-primary btn-lg" onClick={() => crack(i, "laugh", true)}>
                {zh ? `${name(p)} 笑了` : `${name(p)} laughed`}
              </button>
            ))
          ) : undefined
        }
      >
        <div className="ck-floor" data-phase={phase} data-extra={extra || undefined}>
          {c && !eyes ? (
            <div className="ck-mirror" data-lit>
              <Replay frames={c.frames} zh={zh} />
              <img className="ck-gone" src="/art/v1/crack/burst.webp" alt="" width={330} height={330} draggable={false} />
            </div>
          ) : (
            stage
          )}
          <div className="ck-side">
            {c ? (
              <div className="ck-verdict" role="alert">
                <h2>{c.why === "hide" ? (zh ? `${who} 一直躲着镜头` : `${who} is hiding`) : c.sure ? (zh ? `噗！${who} 笑场了` : `Pfft! ${who} cracked`) : zh ? `${who} 刚才笑了吗？` : `Did ${who} just laugh?`}</h2>
                <p>{c.sure || eyes ? (zh ? `憋了 ${seconds(c.ms, true)}` : `Lasted ${seconds(c.ms, false)}`) : zh ? "看一眼回放，大家说了算" : "Watch it again. The room decides"}</p>
              </div>
            ) : (
              <>
                <section className="ck-dare" key={`${step}-${extra}`} aria-live="polite">
                  <small>
                    {extra
                      ? zh ? "加时" : "Extra time"
                      : mode === "all"
                        ? zh ? `${name(line[step])} 来逗，第 ${step + 1} 个` : `${name(line[step])}'s turn, number ${step + 1}`
                        : lonely ? (zh ? "两个人一起" : "Both of you") : zh ? "快去逗他们" : "Everyone else"}
                  </small>
                  <p>{extra ? (zh ? "看着对方的眼睛，别说话" : "Look into each other's eyes. Say nothing") : dareText}</p>
                </section>
                {!eyes && (
                  <div className="ck-meters">
                    {seats.map((p, i) => (
                      <Meter key={p} heads={sitting.heads} i={i} name={name(p)} zh={zh} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </GameShell>
    );
  }

  /* ---- between two sittings, and at the end ---- */
  const last = bouts[bouts.length - 1];
  const over = phase === "end";
  if (!over) {
    const [a, b] = mode === "duel" ? seatTwo(chair) : [chair.queue[(turn + 1) % chair.queue.length], ""];
    return (
      <GameShell
        {...shell}
        status={rounds}
        actions={
          <>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => (setPhase("end"), cheer(120))}>
              {zh ? "就到这儿" : "Stop here"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={nextUp}>
              {zh ? "下一轮" : "Next"} <ArrowRight size={20} aria-hidden="true" />
            </button>
          </>
        }
      >
        <canvas ref={paper} className="ck-confetti" aria-hidden="true" />
        <div className="ck-end">
          <Stands>
            <Row people={these(last?.who ?? [])} doing={(p) => (p === last?.lost ? "burst" : "calm")} cheer={(p) => !!last?.lost && p !== last.lost} />
          </Stands>
          <h2>
            {mode === "all"
              ? last?.lost ? (zh ? `${name(last.who[0])} 撑过了 ${Math.floor(last.ms / DARE_MS)} 个人` : `${name(last.who[0])} sat through ${Math.floor(last.ms / DARE_MS)}`) : zh ? `全场都没逗笑 ${name(last.who[0])}` : `Nobody could break ${name(last.who[0])}`
              : last?.lost ? (chair.streak > 1 ? (zh ? `${name(chair.holder)} 守住了` : `${name(chair.holder)} keeps the chair`) : zh ? `${name(chair.holder)} 赢了，坐着别动` : `${name(chair.holder)} takes the chair`) : zh ? "平手，两张石头脸" : "A draw. Two stone faces"}
          </h2>
          {mode === "duel" && chair.holder && <Streak n={chair.streak} who={name(chair.holder)} zh={zh} />}
          <p className="ck-next">{mode === "duel" ? (zh ? `接下来：${name(a)} 对 ${name(b)}` : `Next: ${name(a)} against ${name(b)}`) : zh ? `接下来：${name(a)} 坐镜头前` : `Next in the chair: ${name(a)}`}</p>
        </div>
      </GameShell>
    );
  }

  const won = (p: string) => bouts.filter((b) => b.who.includes(p) && b.lost && b.lost !== p).length;
  const outlasted = (p: string) => Math.max(-1, ...bouts.filter((b) => b.who[0] === p).map((b) => b.ms));
  const score = mode === "duel" ? won : outlasted;
  const ranked = ids.filter((p) => bouts.some((b) => b.who.includes(p))).sort((x, y) => score(y) - score(x));
  const top = ranked.filter((p) => score(p) === score(ranked[0]) && score(p) > 0);
  const stone = mode === "duel" && chair.streak >= STONE ? chair.holder! : null;
  const best = stone ? [stone] : top.length <= 2 ? top : [];
  const cracks = bouts.filter((b) => b.lost).sort((x, y) => x.ms - y.ms);
  const steady = bouts.filter((b) => !b.lost).length;
  const lines = [
    cracks[0] && { label: zh ? "最快笑场" : "Quickest to go", say: `${name(cracks[0].lost)} ${seconds(cracks[0].ms, zh)}` },
    mode === "duel"
      ? ranked[0] && won(ranked[0]) > 0 && { label: zh ? "赢得最多" : "Most wins", say: zh ? `${name(ranked[0])} ${won(ranked[0])} 场` : `${name(ranked[0])}, ${won(ranked[0])}` }
      : ranked[0] && { label: zh ? "撑过最多人" : "Sat through most", say: zh ? `${name(ranked[0])} ${Math.floor(outlasted(ranked[0]) / DARE_MS)} 个` : `${name(ranked[0])}, ${Math.floor(outlasted(ranked[0]) / DARE_MS)}` },
    steady > 0 && { label: zh ? "谁都没笑" : "Nobody laughed", say: zh ? `${steady} 轮` : `${steady}×` },
    cracks.length > 1 && { label: zh ? "憋得最久" : "Longest before going", say: `${name(cracks[cracks.length - 1].lost)} ${seconds(cracks[cracks.length - 1].ms, zh)}` },
  ].filter((x) => !!x) as { label: string; say: string }[];
  const listed = (a: string[]) => a.map(name).join(zh ? "、" : " & ");
  const title = best.length ? listed(best) : zh ? "谁也不服谁" : "Too close to call";
  const sub = stone ? (zh ? "连守三次，封为石头脸" : "three in a row: Stone Face") : best.length ? (zh ? "最憋得住" : "the straightest face") : zh ? `憋了 ${bouts.length} 轮` : `${bouts.length} rounds`;
  return (
    <GameShell
      {...shell}
      actions={
        <button type="button" className="btn btn-primary btn-lg" onClick={() => begin(eyes)}>
          <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
        </button>
      }
    >
      <canvas ref={paper} className="ck-confetti" aria-hidden="true" />
      <div className="ck-end">
        {best.length ? (
          <Stands>
            <Row people={these(best)} doing={() => "stone"} color="var(--gel-amber)" />
          </Stands>
        ) : (
          <img className="ck-hero" data-big src="/art/v1/crack/stone.webp" alt="" width={480} height={480} draggable={false} />
        )}
        <h2>{title}</h2>
        <p className="ck-next">{sub}</p>
        <dl className="ck-awards">
          {lines.map((l) => (
            <div key={l.label}>
              <dt>{l.label}</dt>
              <dd>{l.say}</dd>
            </div>
          ))}
        </dl>
        <Album shots={shots} lang={lang} />
        <SharePoster make={() => ({ lang, stone: true, title, sub, lines })} />
        {run && <NextUp after="crack" onStart={run.next} onAll={onBack} />}
      </div>
    </GameShell>
  );
}

function Streak({ n, who, zh }: { n: number; who: string; zh: boolean }) {
  return (
    <p className="ck-streak" aria-label={zh ? `${who} 连守 ${n} 次` : `${who}: ${n} in a row`}>
      <span>{zh ? `${who} 守擂` : `${who} in the chair`}</span>
      {Array.from({ length: STONE }, (_, i) => (
        <i key={i} data-on={i < n || undefined} />
      ))}
    </p>
  );
}
