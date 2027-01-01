import { Play, Smartphone } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { Clauses } from "../../home/wish/Clauses";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { HostButton, HostRow, Waiting, joinNames } from "../../online/games/common";
import { usePlayers, useWatching } from "../../online/players";
import { LIMBO_MODES, angleFor, atFloor, barTo, blindError, classicBar, easedAngle } from "../../shared/engine/games/limbo";
import type { LimboKind, LimboView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { useSecondsLeft } from "../common";
import { enableSensors, perfAt, useSensorStatus, useWakeLock } from "../sensors";
import type { Word } from "./Backdrop";
import { QUIET, coaching, gotIt, useCoach, useOwnCoach } from "./coach";
import { EaseCard, EaseMark, EaseOffer } from "./EaseSwitch";
import { EASE_MARK, easeSeen, easeWord, easedHere, keepEase, namesOf, onSharedBar } from "./ease";
import { CueSign, EdgeRing, readBlind, readFollow, readPose, readWalk, type Reading } from "./Cue";
import { HowTo, barAsk, barTag, bodyRules, careRules, earRules, easeRules, modeName, modeRules, spotLine, stepsOf } from "./guide";
import { WALK_CHEER, cheerFor, groanFor, groanForFall, preloadHype } from "./hype";
import { SHOW, hourOf } from "./hours";
import type { Reel } from "./film/film";
import { useKeepsake } from "./Keepsake";
import { ModeLine } from "./Modes";
import { barDrops, barRises, clank, crowdFor, footstep, riser, useLimboMusic, whoops } from "./music";
import type { Poster } from "./poster";
import { highlights, inOrder, takeLight, takeWord, useNetTape, useReplay } from "./replay";
import { HOLD_MS, StandingNote, blindLine, blindOff, useBlindLock, useFollow, useLean, useLinger, useMoment, usePose, useStanding, useUncovered, useWalk } from "./parts";
import { usePortrait } from "./portrait";
import { STYLES, keepStyle, lookAt, styleOf, styled, tableColors } from "./scene3d/looks";
import type { ShotName } from "./scene3d/shots";
import { festiveNow } from "./season";
import { LimboStage, seatHue, type StagePerson, type Still } from "./Stage";
import { Standings } from "./Standings";
import { keepBest, outEarly, standings, useNetTally, type Standing } from "./tally";
import "../../styles/party.css";

/** How long how a bar went has the stage: yours, before you see everyone else's; and everyone's, before the next bar comes down. */
const MINE_MS = 2600;
const HOW_MS = 3000;
/** How long the champion has the screen before the standings come up. */
const FINALE_MS = 3600;
/** How often this phone says how deep its player has got, while they still get deeper; and how often the same again. */
const BEST_MS = 400;
const BEST_AGAIN_MS = 2000;
/** How long the table has to take in how somebody's bar went before their phone says it again. */
const AGAIN_MS = 1000;

/**
 * Everyone on their own phone, all under the same bar at once. While you lean, your phone is on your
 * chest and shows the room your lean (the same signs as on one phone, Cue.tsx); once you're through
 * or out, it shows everybody else still at it, side by side, leaning as their phones say.
 */
export function NetLimbo({ v, onLeave }: { v: LimboView; onLeave: () => void }) {
  // the dance floor has its own music: the lounge music waits
  useEffect(() => holdBackground(), []);
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, tvSound } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const seats = useMemo(() => room?.seats ?? [], [room?.seats]);
  const seat = (id: string) => seats.find((s) => s.id === id);
  const table = usePlayers();
  const sensors = useSensorStatus();
  // a seat that just watches (a host who watches keeps this screen for the host's buttons) has nothing to lean with
  const watching = useWatching();
  const blind = v.mode === "blind";
  // (a rooms server from before the variants sends no bar: a classic one)
  const bar = v.bar ?? classicBar();
  const kind: LimboKind = blind ? "classic" : bar.kind;
  const moving = kind === "moving";
  const walking = kind === "walk";
  // whose own bar is two notches higher (ease.ts): the angle each has to reach at a level, and mine now
  const eased = (id: string) => !blind && !!v.ease?.includes(id);
  const ownAt = (id: string, level: number) => (blind ? v.angle : angleFor(level, v.mode, eased(id)));
  const myAngle = eased(me) ? ownAt(me, v.level) : v.angle;
  const myBar = useMemo(() => barTo(bar, myAngle), [bar, myAngle]);
  const alive = v.alive.includes(me);
  const passed = v.passed.includes(me);
  const failed = v.failed.includes(me);
  // who leaned much too far and went over backwards (a rooms server from before that sends none)
  const fell = v.fell ?? [];
  const iFell = fell.includes(me);
  const locked = v.locked.includes(me);
  const lobby = v.phase === "ready";
  const live = v.phase === "go";
  const open = useReached(live ? v.startAt : null);
  // the game's last bar ends it at once: the stage stays up a moment first (LINGER_MS), and after a
  // bar it still shows everyone who played it, the ones out on the floor where they went down
  const lingering = useLinger(v.phase);
  const afterBar = v.phase === "result" || lingering;
  const inRound = useRef<string[]>([]);
  useEffect(() => {
    if (v.phase === "go") inRound.current = v.alive;
  }, [v.phase, v.alive]);
  // a moving bar stops before the round ends: then whoever kept up says so
  const moveEnd = v.startAt + bar.moveMs;
  const stopped = useReached(live && moving ? moveEnd : null);
  const countdown = useSecondsLeft(live && !open ? v.startAt : null, now);
  const timeLeft = useSecondsLeft(live && open ? (moving && !stopped ? moveEnd : v.endsAt) : null, now);
  useWakeLock(live);
  usePortrait();

  useEffect(() => {
    if (!watching && sensors === "on" && !v.sensors.includes(me)) g("sensor", { on: true });
  }, [watching, sensors, v.sensors, me, g]);
  // (with a big screen the game is heard there, and here only what whoever wears this phone has to know)
  useOwnCoach(tvSound && !watching && v.phase !== "end", sensors === "on");

  // the calypso keeps playing level after level, a gear up each bar, on the same grid on every phone
  const playing = v.musicAt > 0 && (live || v.phase === "result");
  const grid = useLimboMusic(playing, v.level, () => perfAt(v.musicAt, now()));

  // walking under: the steps I got under this bar, and the bar I came up into (by when it began)
  const walked = useRef(0);
  const [hit, setHit] = useState(0);
  useEffect(() => {
    walked.current = 0;
  }, [v.startAt]);
  const iHit = failed && !iFell && hit > 0 && hit === v.startAt;

  // the bar that was just played: once it's settled the view is already at the next one, and that
  // comes down when everyone has seen how this one went
  const played = useRef({ angle: v.angle, level: v.level });
  if (live) played.current = { angle: v.angle, level: v.level };
  const how = useMoment(afterBar, HOW_MS) || lingering;
  const shown = how ? played.current : { angle: v.angle, level: v.level };
  const lastLevel = useRef(shown.level);
  useEffect(() => {
    if (shown.level > lastLevel.current && v.phase !== "ready") barDrops();
    lastLevel.current = shown.level;
  }, [shown.level, v.phase]);

  // count in
  const lastCount = useRef(0);
  useEffect(() => {
    if (live && !open && countdown > 0 && countdown !== lastCount.current) {
      lastCount.current = countdown;
      if (countdown <= 3) sfx.countdown(countdown);
    }
  }, [countdown, open, live]);
  useCue(live && !open && countdown > 0 && countdown <= 3, () => riser(2.6, v.level));
  useCue(live && open, () => {
    sfx.gong("small", 0.7);
    haptic(20);
  });
  useCue(passed, () => {
    sfx.correct();
    crowdFor(v.level);
    haptic([12, 30, 12]);
    // the announcer, after the chime
    const angle = ownAt(me, played.current.level) + (walking ? WALK_CHEER : 0);
    window.setTimeout(() => cheerFor(angle, lang), 320);
  });
  useCue(failed, () => {
    // (over backwards: down, the splash as the stage lands them, and then "oh no")
    // (half way under it they go down as well, whether they came up into it or the time was up)
    const down = iFell || (walking && walked.current > 0);
    if (iFell) whoops();
    else if (down) clank();
    else sfx.sadTrombone(0.7);
    haptic(iFell ? [20, 600, 140, 50, 60, 40, 60] : down ? [90, 320, 120, 50, 60] : [60, 40, 60]);
    window.setTimeout(() => (down ? groanForFall(lang) : groanFor(lang)), down ? 1150 : 700);
  });
  // the announcer's lines load once the music is on (the first shout shouldn't be late)
  useEffect(() => {
    if (playing) preloadHype(lang);
  }, [playing, lang]);

  // this phone measures its own player, whichever kind of bar it is
  const trying = !blind && live && open && alive && !passed && !failed && sensors === "on";
  // this phone is the judge of its own player, and what it has said it says again until the table has it: said down a line
  // that was gone just then (Wi-Fi, a lift), nobody heard it, and whoever had just got under the bar was out for it
  const said = useRef<{ bar: number; x: "pass" | "fail" | "lock"; rest: Record<string, unknown> } | null>(null);
  const judge = (x: "pass" | "fail" | "lock", rest: Record<string, unknown>) => {
    said.current = { bar: v.startAt, x, rest };
    g(x, rest);
  };
  const unheard = live && open && alive && !watching && !passed && !failed && !locked;
  const stepsThere = v.steps?.[me] ?? 0;
  useEffect(() => {
    if (!unheard) return;
    const id = window.setInterval(() => {
      if (said.current?.bar === v.startAt) g(said.current.x, said.current.rest);
      else if (walked.current > stepsThere) g("step", { n: walked.current });
    }, AGAIN_MS);
    return () => window.clearInterval(id);
  }, [unheard, v.startAt, stepsThere, g]);
  const pass = (deg: number) => judge("pass", { deg });
  // the count-in is when they stand straight with the phone in place: what it reads then is where their lean starts from
  const stood = useStanding(live && !open && alive && !watching && sensors === "on", me);
  const forget = stood.forget;
  useEffect(() => {
    if (v.phase === "ready") forget();
  }, [v.phase, forget]);
  // much too far past the bar: over backwards, and out (this phone says so, as it says a pass)
  const body = { standing: stood.standing, onFall: (deg: number) => judge("fail", { deg, fell: true }) };
  const classic = useLean(trying && kind === "classic", myAngle, pass, body);
  const pose = usePose(trying && (kind === "steady" || kind === "tilt"), { target: myAngle, side: kind === "tilt" ? bar.side : 0, holdMs: kind === "steady" ? bar.hold : HOLD_MS, still: kind === "steady" }, pass, body);
  const follow = useFollow(trying && moving, myAngle, myBar, v.startAt, now, (kept, deg, gap) => judge(kept ? "pass" : "fail", kept ? { deg, gap } : { deg }), stood.standing);
  // walking under: each step is told, for everybody's stage
  const walk = useWalk(trying && walking, myAngle, pass, {
    ...body,
    need: bar.steps,
    onStep: (n) => {
      // (heard, not felt: a buzz would be the phone feeling itself)
      footstep(n);
      walked.current = n;
      g("step", { n });
    },
    onHit: (deg) => {
      setHit(v.startAt);
      judge("fail", { deg });
    },
  });
  const best = kind === "classic" ? classic.best : moving ? follow.best : walking ? walk.best : pose.best;
  // the phone is on their chest: it says what the picture shows
  useCoach(
    trying,
    !trying
      ? QUIET
      : kind === "classic"
        ? coaching("classic", { lean: classic.lean, target: myAngle, hold: classic.hold, over: classic.over, danger: classic.danger })
        : moving
          ? coaching("moving", { lean: follow.lean, target: follow.at, lost: follow.lost })
          : walking
            ? coaching("walk", { lean: walk.lean, target: myAngle, over: walk.over, danger: walk.danger, left: walk.need - walk.n, stepAt: walk.stepAt, low: walk.low })
            : coaching(kind, { lean: pose.lean, target: myAngle, hold: pose.hold, side: pose.side, want: kind === "tilt" ? bar.side : 0, wobbleAt: pose.wobbleAt, over: pose.over, sideOver: pose.sideOver, danger: pose.danger }),
    grid,
    zh ? "zh" : "en",
  );

  // blind lean: the phone locks the angle once you hold still, and never shows it before the round ends
  const leaningBlind = blind && live && open && alive && !locked && sensors === "on";
  const blindLock = useBlindLock(
    leaningBlind,
    (deg) => {
      judge("lock", { deg });
      haptic([12, 30, 12]);
      if (tvSound) gotIt();
      else sfx.correct();
    },
    stood.standing,
  );
  // time nearly up and still not steady: lock where you are rather than not at all
  useEffect(() => {
    if (leaningBlind && timeLeft <= 1) blindLock.lockNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaningBlind, timeLeft]);
  const ready = v.alive.filter((id) => v.sensors.includes(id)).length;
  // the phone is the judge: whoever hasn't turned motion sensing on when the host starts watches this game
  const missing = v.alive.filter((id) => !v.sensors.includes(id));
  const who = (id: string) => (id === me ? (zh ? "你" : "you") : nameOf(id));
  const call = (id: string) => (id === me ? (zh ? "你" : "You") : nameOf(id));
  // how deep they have got, to a tenth and right up to the end: when nobody gets under this bar, whoever came closest takes
  // the game (it used to be told in steps of four degrees, and could go to whoever sat first, or to the wrong one)
  const deepest = useRef(0);
  deepest.current = best;
  useEffect(() => {
    if (!trying) return;
    let told = 0;
    let at = 0;
    const id = window.setInterval(() => {
      const deg = Math.round(deepest.current * 10) / 10;
      const t = performance.now();
      // (and the same once more now and then: the line may have been down just as it was told)
      if (!deg || (deg <= told && t - at < BEST_AGAIN_MS)) return;
      told = deg;
      at = t;
      g("best", { deg });
    }, BEST_MS);
    return () => window.clearInterval(id);
  }, [trying, v.startAt, g]);
  // and where you are right now, for the TV and the others' stages (blind lean keeps it to itself)
  const liveLean = kind === "classic" ? classic.lean : moving ? follow.lean : walking ? walk.lean : pose.lean;
  const leanSent = useRef({ at: 0, deg: -1 });
  useEffect(() => {
    if (!trying || blind) return;
    const t = performance.now();
    const deg = Math.round(liveLean);
    const l = leanSent.current;
    if (Math.abs(deg - l.deg) >= 2 && t - l.at > 350) {
      leanSent.current = { at: t, deg };
      g("lean", { deg });
    }
  }, [liveLean, trying, blind, g]);

  const drink = custom ? (zh ? "受罚" : "penalty") : zh ? "喝一口" : "drink";
  const rules = (
    <>
      <p>
        {zh
          ? `每个人把自己的手机竖着贴在胸前，屏幕朝外，音乐响起后一起往后仰，仰到横杆的角度，撑住一秒多就算过。每一杆都更低，没过的出局${drink}，最后剩下的人赢。横杆最低到 90°（手机平躺；稳住、歪着过和走过去到 82°），到了底谁都过的话，最慢到位的出局；跟着动的杆则是跟得最松的出局。`
          : `Everyone holds their own phone upright on their chest, screen out. When the music plays, lean back together to the bar's angle and hold it for a second or so. Every bar is lower. Miss and you're out (${drink}); the last one standing wins. The bar stops at 90° (the phone flat; 82° in hold steady, tilt through and walk under): once it's there and everyone gets under, the slowest is out, or on a moving bar whoever followed it loosest.`}
      </p>
      <p>{zh ? "手机就是裁判：开始前每部手机都要允许动作感应，测不了角度的手机这局当观众。" : "The phones are the judges: each has to allow motion sensing before the game starts, and one that can't measure watches."}</p>
      <p>{earRules(zh)}</p>
      <p>{bodyRules(zh)}</p>
      <p>{careRules(zh)}</p>
      <p>{easeRules(zh, false)}</p>
      {modeRules(zh, drink, false).map((r) => (
        <p key={r}>{r}</p>
      ))}
    </>
  );

  // ---- where everyone is up to
  /** under the bar and out all the same: at the floor, the slowest of a bar everyone got under */
  const slowest = (id: string) => !blind && v.passed.includes(id) && v.out.includes(id);
  const status = (id: string) =>
    blind
      ? !live && v.phase !== "ready"
        ? v.out.includes(id) ? "out" : "pass"
        : v.alive.includes(id) ? (v.locked.includes(id) ? "locked" : "try") : "out"
      : v.passed.includes(id) ? (slowest(id) ? "out" : "pass") : v.failed.includes(id) ? "fail" : v.alive.includes(id) ? "try" : "out";
  const onStage = (afterBar && inRound.current.length ? inRound.current : v.alive).filter((id) => seat(id));
  const lost = !afterBar ? [] : blind ? onStage.filter((id) => !v.alive.includes(id)) : [...v.failed, ...onStage.filter(slowest)];
  /** nobody got under it and nobody leaned at all: the same bar again */
  const again = v.phase === "result" && !blind && v.alive.length > 0 && v.alive.every((id) => v.failed.includes(id));
  /** my own turn has the screen: from the count-in to a moment after how it went */
  const mineDone = blind ? locked : passed || failed;
  const justDone = useMoment(live && alive && mineDone, MINE_MS);
  const mine = live && alive && !watching && (!mineDone || justDone);
  const ended = v.phase === "end" && !lingering;
  const winner = ended ? v.winner : null;
  // (the last one out has a drink card first, over everything: the champion's moment starts once it's gone)
  const uncovered = useUncovered(!!winner);
  const crowned = useMoment(uncovered, FINALE_MS);
  const [skip, setSkip] = useState(false);
  useEffect(() => setSkip(false), [winner]);
  const finale = !!winner && !skip && !reduced() && (!uncovered || crowned);
  const ownPlayed = (id: string) => ownAt(id, played.current.level);
  const scores = useNetTally(v, played.current.angle, blind, ownPlayed);
  // my own deepest bar, which this phone remembers as it does on its own (blind lean has none)
  const [record, setRecord] = useState(false);
  useEffect(() => {
    const deg = scores[me]?.deg ?? 0;
    setRecord(ended && !blind && !watching && deg > 0 && keepBest(deg, nameOf(me), Date.now()));
    // (once, as the game ends)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);
  /** a record has fireworks, and round New Year everybody does */
  const fire = record || festiveNow() === "nye";
  // everybody's leans, and the best of them played again once the standings are up (not behind the sheet with the poster and the film)
  const tape = useNetTape(v, live && open, bar, ownPlayed, trying ? { id: me, lean: liveLean, side: kind === "tilt" ? pose.side : 0 } : null);
  const [keeping, setKeeping] = useState(false);
  const [filming, setFilming] = useState(false);
  const replay = useReplay(!!winner && !finale && !keeping && !reduced(), () => highlights(tape.current.clips()).filter((h) => seat(h.who)));
  const take = replay.take;

  // ---- what the room sees while this phone's player leans
  const reading: Reading | null = !mine || !open || mineDone || sensors !== "on" ? null : blind ? readBlind(v.angle, blindLock.steady, zh) : moving ? readFollow(follow, zh) : kind === "classic" ? readPose("classic", myAngle, classic, {}, zh) : kind === "walk" ? readWalk(myAngle, walk, zh) : readPose(kind, myAngle, pose, { want: kind === "tilt" ? bar.side : 0, holdMs: bar.hold }, zh);

  // how this phone's player looks: what they picked here before, told to the table as they sit down
  const mySeat = table.findIndex((s) => s.id === me);
  const [myStyle, setMyStyle] = useState(() => styleOf(nameOf(me)));
  const told = v.looks?.[me];
  useEffect(() => {
    if (mySeat >= 0 && myStyle !== null && myStyle !== told) g("look", { n: myStyle });
    // (once as it changes here: what the room says back is no reason to say it again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myStyle, mySeat >= 0]);
  const looks = myStyle === null ? v.looks : { ...v.looks, [me]: myStyle };
  // ...and whether their bar is two notches higher: picked in the lobby, or after a game for the next one (a
  // rooms server from before there was such a thing doesn't know of it: then there is no switch either)
  const [myEase, setMyEase] = useState(() => easedHere(nameOf(me)));
  const canEase = !!v.ease;
  const hasIt = !!v.ease?.includes(me);
  useEffect(() => {
    if (canEase && lobby && mySeat >= 0 && myEase !== hasIt) g("ease", { on: myEase });
    // (as it changes here, and as a lobby opens: what the room says back is no reason to say it again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myEase, lobby, canEase, mySeat >= 0]);
  /** my switch is up, where the three pictures were; and I wave when I've just taken it */
  const [tapped, setTapped] = useState(false);
  const [glad, setGlad] = useState(false);
  useEffect(() => {
    if (!glad) return;
    const id = window.setTimeout(() => setGlad(false), 1900);
    return () => window.clearTimeout(id);
  }, [glad]);
  const ease = (on: boolean) => {
    keepEase([nameOf(me)], on);
    setMyEase(on);
    setGlad(on);
    if (on) barRises();
    else barDrops();
    haptic(on ? [10, 60, 14] : 10);
  };
  const switchable = canEase && !blind && mySeat >= 0 && !watching;
  const touched = lobby && tapped && switchable;

  // ---- who stands where, doing what
  const colors = useMemo(() => tableColors(seats.map((s) => ({ id: s.id, color: seatHue(s) }))), [seats]);
  const [waver, setWaver] = useState(0);
  useEffect(() => {
    if (!lobby || reduced()) return;
    const id = window.setInterval(() => setWaver((w) => w + 1), 2300);
    return () => window.clearInterval(id);
  }, [lobby]);
  const crew: StagePerson[] = table.map((s, i) => {
    const on = v.sensors.includes(s.id);
    // (in the photo a tick by a name: their phone is ready to judge)
    const p = { id: s.id, name: (lobby && on ? "✓ " : "") + call(s.id), mark: eased(s.id) ? EASE_MARK : undefined, color: colors[s.id], seat: i, hair: lookAt(looks, s.id, i) };
    if (take) return s.id !== take.clip.who ? { ...p, at: "crowd", pose: "idle" } : { ...p, at: "bar", phone: true, full: true, pose: take.stage === "lean" ? "lean" : take.clip.how, lean: take.lean, side: take.side };
    if (lobby || (ended && !v.winner)) return { ...p, at: "photo", phone: on, pose: (glad ? s.id === me : on && (i * 2 + waver) % Math.max(4, table.length + 1) === 0) ? "wave" : "idle" };
    if (ended) return s.id === v.winner ? { ...p, at: "top", pose: "champ", phone: true } : { ...p, at: "round", pose: "clap" };
    const st = status(s.id);
    const down = fell.includes(s.id) ? ("fall" as const) : ("fail" as const);
    if (mine) {
      if (s.id !== me) return { ...p, at: "crowd", pose: st === "out" || st === "fail" ? "sit" : "idle", sit: st === "out" || st === "fail" };
      return { ...p, at: "bar", phone: true, pose: !open ? "idle" : passed ? "pass" : failed ? down : blind && locked ? "idle" : "lean", lean: trying ? liveLean : blind && open ? 0 : undefined, side: trying && kind === "tilt" ? pose.side : undefined, go: trying && walking ? walk.hold : undefined };
    }
    if (!onStage.includes(s.id)) return { ...p, at: "crowd", pose: "sit", sit: true };
    return { ...p, at: "bar", phone: live, pose: st === "pass" ? "pass" : st === "fail" || (st === "out" && !slowest(s.id)) ? (how || live ? down : "idle") : st === "out" ? "pass" : live && open && !blind ? "lean" : "idle", lean: live && open && !blind && v.leans?.[s.id] !== undefined ? onSharedBar(v.leans[s.id], ownAt(s.id, v.level), v.angle) : undefined, go: live && open && walking ? (v.steps?.[s.id] ?? 0) / stepsOf(bar) : undefined };
  });
  const shot: ShotName = take ? (take.stage === "lean" ? "lean" : take.clip.how) : lobby || (ended && !v.winner) ? "photo" : ended ? "top" : mine ? (!open ? (countdown > 3 ? "bar" : "count") : passed ? "pass" : failed ? (iFell || iHit ? "fall" : "fail") : blind && locked ? "ready" : "lean") : "table";

  // ---- the one giant word
  const tag = blind ? "" : barTag(bar, zh, v.mode === "party");
  const barNo = (level: number) => (blind ? (zh ? `盲仰第 ${level + 1} 轮` : `Blind round ${level + 1}`) : zh ? `第 ${level + 1} 杆` : `Bar ${level + 1}`);
  const still = v.alive.filter((id) => (blind ? !v.locked.includes(id) : !v.passed.includes(id) && !v.failed.includes(id)));
  const few = (ids: string[]) => (ids.length > 4 ? (zh ? `${ids.slice(0, 3).map(call).join("、")} 等 ${ids.length} 人` : `${ids.slice(0, 3).map(call).join(", ")} and ${ids.length - 3} more`) : joinNames(ids.map(call), zh ? "zh" : "en"));
  const target = <b className="tabular">{`${mine ? myAngle : v.angle}°`}</b>;
  const up = eased(me) ? (zh ? " · 高两格" : " · two notches up") : "";
  const word: Word = (() => {
    if (lobby) {
      const hint = mySeat < 0 || (switchable ? easeSeen() : styled()) ? undefined : switchable ? (zh ? "点自己：换造型、调横杆" : "Tap yourself: new look, bar height") : zh ? "点一下自己，换个造型" : "Tap yourself for a new look";
      return { text: "LIMBO", id: "limbo", over: isHost ? hint : `${modeName(v.mode, zh)}${hint ? ` · ${hint}` : ""}` };
    }
    if (ended) {
      if (!v.winner) return { text: "LIMBO", id: "over", over: zh ? "这局结束了" : "That's the game" };
      return { text: call(v.winner), id: "champ", className: "lb-champ", live: true, enter: "slam", over: blind ? (zh ? "手感之王" : "Perfect feel") : zh ? "林波之王" : "Limbo champion" };
    }
    if (live && !open) {
      if (countdown > 3) return { text: `${mine ? myAngle : v.angle}°`, id: `bar${v.level}`, fit: "88°", tone: "gel", enter: "slam", over: <>{barNo(v.level)}{tag && ` · ${tag}`}{mine && up}</> };
      return { text: String(countdown || 1), id: `count${countdown || 1}`, enter: "slam", className: "lb-count tabular", over: mine ? undefined : <>{barNo(v.level)} · {target}</> };
    }
    // (walking under, everybody counts the steps with them)
    if (reading && walking && walk.n)
      return {
        text: String(walk.n),
        id: `step${walk.n}`,
        fit: "88",
        tone: "night",
        enter: "slam",
        className: "lb-steps tabular",
        over: (
          <>
            {zh ? `横杆 ${myAngle}°，现在 ${Math.round(liveLean)}°` : `Bar ${myAngle}°, now ${Math.round(liveLean)}°`}
            <b className="lb-time tabular">{zh ? `${timeLeft} 秒` : `${timeLeft}s`}</b>
          </>
        ),
      };
    if (reading)
      return {
        text: blind ? `${v.angle}°` : `${Math.round(liveLean)}°`,
        id: "lean",
        fit: "88°",
        tone: reading.flood ? "night" : "moon",
        className: blind ? "lb-blind-target tabular" : "gauge-read tabular",
        over: (
          <>
            {blind ? (zh ? "目标" : "Target") : moving ? (zh ? "跟着杆" : "Follow the bar") : zh ? `目标 ${myAngle}°` : `Bar ${myAngle}°`}
            <b className="lb-time tabular">{moving && stopped ? (zh ? "停了" : "Stopped") : zh ? `${timeLeft} 秒` : `${timeLeft}s`}</b>
          </>
        ),
      };
    if (mine && mineDone)
      return blind
        ? { text: zh ? "锁定" : "Locked", id: "locked", className: "lb-verdict is-pass", live: true, enter: "slam", over: zh ? "大家都锁定了才公布" : "Revealed when everyone has locked" }
        : { text: moving ? (passed ? (zh ? "跟住了" : "Kept up") : zh ? "跟丢了" : "Lost it") : passed ? (zh ? "过了" : "Under!") : iFell ? (zh ? "摔了" : "Splash!") : iHit ? (zh ? "碰杆了" : "Clang!") : zh ? "没过" : "Missed", id: `mine${v.level}`, tone: passed ? "gel" : "stop", className: `lb-verdict ${passed ? "is-pass" : "is-fail"}`, live: true, enter: "slam", over: `${myAngle}°` };
    if (live) return { text: String(Math.max(0, timeLeft)), id: "left", fit: "88", className: "lb-left tabular", over: still.length ? (zh ? `${blind ? "还没锁定" : moving ? "还在跟" : "还在仰"}：${few(still)}` : `Still ${blind ? "to lock" : moving ? "following" : "leaning"}: ${few(still)}`) : <>{barNo(v.level)} · {target}</> };
    if (how) {
      return {
        text: again ? (zh ? "再来" : "Again") : lost.length ? (zh ? "出局" : "Out") : moving ? (zh ? "都跟住了" : "All kept up") : blind ? (zh ? "平手" : "All level") : zh ? "全过了" : "All under!",
        id: `how${played.current.level}`,
        tone: again || lost.length ? "stop" : "gel",
        className: `lb-verdict ${again || lost.length ? "is-fail" : "is-pass"}`,
        live: true,
        enter: "slam",
        over: again
          ? v.ease?.length
            ? zh ? `${barNo(shown.level)}，谁都没过` : `Nobody made bar ${shown.level + 1}`
            : zh ? `${shown.angle}° 谁都没过` : `Nobody made ${shown.angle}°`
          : lost.length
            ? `${few(lost)}${lost.every((id) => fell.includes(id)) ? (zh ? " 仰过头，摔了" : " fell over backwards") : lost.every(slowest) ? (moving ? (zh ? " 跟得最松" : ", the loosest") : zh ? " 最慢" : ", the slowest") : blind ? (zh ? " 离目标最远" : ", furthest off") : ""}`
            : `${barNo(shown.level)} · ${shown.angle}°`,
      };
    }
    return { text: blind ? (zh ? "下一轮" : "Next") : `${v.angle}°`, id: `next${v.level}`, tone: "gel", enter: "slam", over: blind ? (zh ? "换个角度" : "A new angle") : zh ? `下一杆 · 第 ${v.level + 1} 杆` : `Next: bar ${v.level + 1}` };
  })();
  const free = useRef<HTMLDivElement>(null);

  // ---- the end: everyone in order, and the same as a picture to keep (with everybody's own name: it leaves this phone)
  const board = ended && v.winner ? standings(table.map((s) => s.id).filter((id) => v.alive.includes(id) || v.out.includes(id)), scores, v.winner, blind) : [];
  /** I was out at one of the first bars and sat through the rest: my bar two notches higher next time? */
  const early = ended && !!v.winner && switchable && !hasIt && outEarly([me], scores, v.level).length > 0;
  const markOf = (r: Standing) => (blind ? (r.score.off ? blindOff(zh, v.locks[r.id], v.angle) : "") : `${r.score.deg}°`);
  const snap = useRef<Still | null>(null);
  const poster = (): Poster => {
    const d = new Date();
    return {
      lang: zh ? "zh" : "en",
      word: nameOf(v.winner ?? ""),
      over: `${board[0].title[zh ? 0 : 1]}${blind ? "" : ` · ${markOf(board[0])}`}`,
      angle: fire ? Math.max(SHOW, hourOf(shown.level)) : hourOf(shown.level),
      rows: board.map((r) => ({ place: r.place, name: nameOf(r.id), color: colors[r.id], title: r.title[zh ? 0 : 1], mark: markOf(r), chip: eased(r.id) ? easeWord(zh) : undefined })),
      sub: `${modeName(v.mode, zh)} · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`,
      scan: zh ? "扫码，看你能仰多低" : "How low can you go?",
      gel: GAME_BY_ID.limbo.gel,
      people: (...how) => snap.current?.(...how),
    };
  };
  const reel = (): Reel | null => {
    const clips = inOrder(highlights(tape.current.clips()), (id) => !!seat(id));
    if (!clips.length || !v.winner) return null;
    return {
      zh,
      gel: GAME_BY_ID.limbo.gel,
      people: table.map((s, i) => ({ id: s.id, name: nameOf(s.id), color: colors[s.id], seat: i, hair: lookAt(looks, s.id, i) })),
      clips,
      star: v.winner,
      word: nameOf(v.winner),
      tag: { name: zh ? "林波之王" : "Limbo champion", text: markOf(board[0]) },
      angle: hourOf(shown.level),
      level: shown.level,
      day: new Date().toLocaleDateString(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric" }),
    };
  };
  const keep = useKeepsake({ ended: ended && !!v.winner && !finale, poster, reel, onOpen: setKeeping, onFilm: setFilming });
  const phase = lobby ? "setup" : ended ? "end" : live && mine ? (!open ? "count" : reading ? "try" : "verdict") : "table";
  const sensorOff = !watching && sensors !== "on";
  const noSensor = sensors === "none" || sensors === "denied";
  const turnOn = (
    <button type="button" className="btn btn-primary btn-lg btn-block" disabled={sensors === "asking"} onClick={() => void enableSensors()}>
      <Smartphone size={18} />
      {zh ? "开启动作感应" : "Turn on motion sensing"}
    </button>
  );

  return (
    <NetFrame title={GAME_BY_ID.limbo.name} rules={rules} onLeave={onLeave}>
      <div className="lb" data-phase={phase} onClick={finale ? () => setSkip(true) : undefined}>
        <LimboStage
          angle={take ? take.clip.angle : mine ? myAngle : touched && myEase ? easedAngle(0, v.mode) : shown.angle}
          level={shown.level}
          side={take ? take.clip.side : live && kind === "tilt" ? bar.side : 0}
          sway={live && moving ? { bar: mine ? myBar : bar, startAt: v.startAt, clock: now } : undefined}
          people={crew}
          shot={shot}
          word={take ? takeWord(take, call(take.clip.who), zh) : word}
          near={take ? takeLight(take).near : (reading?.near ?? 0)}
          flood={take ? takeLight(take).flood : (reading?.flood ?? 0)}
          floodTone={take ? takeLight(take).tone : reading?.tone}
          names={lobby ? table.length <= 9 : !mine && !ended}
          celebrate={!!winner && uncovered && !take}
          fire={fire}
          alone={phase === "count" || phase === "try"}
          loud={mine ? 1 : winner === me ? 0.6 : 0}
          cut={replay.cut}
          wipe={replay.wipe}
          rest={filming}
          free={free}
          still={snap}
          onPick={
            lobby || !mine
              ? (id) => {
                  sfx.pluck(6, 0.6);
                  haptic(10);
                  // (yourself, before a game: a new look, which everybody's phone and the TV get to see)
                  if (id !== me || !lobby || mySeat < 0) return;
                  const n = (lookAt(looks, me, mySeat) + 1) % STYLES;
                  keepStyle(nameOf(me), n);
                  setMyStyle(n);
                  if (!switchable) return;
                  setTapped(true);
                  // (now they've seen the switch)
                  keepEase([], false);
                }
              : undefined
          }
          onAway={() => setTapped(false)}
        />
        <div className="lb-free" ref={free} />
        {reading && <EdgeRing k={reading.round} tone={reading.roundTone} />}

        <div className="lb-foot">
          {lobby && (
            <>
              <div className="lb-top">
                <HowTo mode={v.mode} />
                {touched && <EaseCard color={colors[me]} on={myEase} onChange={ease} />}
              </div>
              {isHost && (
                <ModeLine
                  modes={LIMBO_MODES}
                  value={v.mode}
                  also={blind || !v.ease?.length ? undefined : v.ease.length > 2 ? (zh ? `${v.ease.length} 个人的横杆高两格` : `Two notches up for ${v.ease.length} people`) : `${zh ? "横杆高两格：" : "Two notches up: "}${namesOf(v.ease.map(call), zh)}`}
                  onPick={(m) => {
                    setTapped(false);
                    g("mode", { mode: m });
                  }}
                >
                  {switchable && (
                    <div className="lb-picks">
                      <EaseCard color={colors[me]} on={myEase} onChange={ease} />
                    </div>
                  )}
                </ModeLine>
              )}
              {!watching && noSensor && (
                <p className="lb-note" role="alert">
                  <Clauses>
                    {sensors === "denied"
                      ? zh ? "要先允许动作感应才能玩。刷新页面再允许一次，不然这局你当观众。" : "Motion sensing has to be allowed to play. Reload and allow it, or you watch this game."
                      : zh ? "这部手机测不了角度，这局你当观众。" : "This phone can't measure angles, so you watch this game."}
                  </Clauses>
                </p>
              )}
              {isHost && !(sensorOff && !noSensor) && (missing.length > 0 || ready < 2) && (
                <p className="lb-ask">
                  {ready < 2
                    ? zh ? "手机是裁判：至少两部开了动作感应才能开始" : "The phones judge: at least two need motion sensing on"
                    : zh
                      ? `${missing.map(who).join("、")}还没开动作感应，现在开始就先当观众`
                      : `${missing.map(who).join(", ")} ${missing.length > 1 ? "haven't" : "hasn't"} turned on motion sensing: start now and they watch`}
                </p>
              )}
              {/* one big button: first this phone's sensor, then (the host) the start */}
              {sensorOff && !noSensor ? (
                turnOn
              ) : isHost ? (
                <button type="button" className="btn btn-primary btn-lg btn-block" disabled={ready < 2} onClick={() => g("go")}>
                  <Play size={18} />
                  {zh ? "开始" : "Start"}
                </button>
              ) : (
                <Waiting>{zh ? `${ready} 部手机准备好了，等主人开始` : `${ready} phone${ready === 1 ? "" : "s"} ready. Waiting for the host`}</Waiting>
              )}
            </>
          )}

          {/* (the phone reads them standing now: measure.ts `standingWatch`) */}
          {live && !open && mine && (
            <div className="lb-turn">
              <p className="lb-do">{spotLine(myAngle, false, zh, kind) ?? (zh ? "手机贴上胸口，屏幕朝外，站直" : "Phone on your chest, screen out, stand straight")}</p>
              {countdown > 3 && <p className="lb-ask">{blind ? (zh ? `凭感觉仰到 ${v.angle}°，停住就锁定` : `Lean to what feels like ${v.angle}° and hold still`) : barAsk(myBar, myAngle, zh)}</p>}
            </div>
          )}

          {reading && (
            <>
              <CueSign r={reading} target={blind ? undefined : moving ? follow.at : myAngle} band={moving ? 12 : undefined} fall={kind === "classic" ? classic.fall : moving || blind ? null : pose.fall} want={kind === "tilt" ? bar.side : undefined} steps={walking ? walk.n : undefined} />
              <StandingNote standing={stood.standing} />
            </>
          )}

          {/* the phone is the judge; after a reload its sensor needs turning on again, from a tap */}
          {live && open && mine && !mineDone && sensorOff && (
            <>
              <p className="lb-note" role="alert">
                <Clauses>{noSensor ? (zh ? "这部手机测不了角度，这一杆算没过。" : "This phone can't measure angles, so this bar counts as missed.") : zh ? "动作感应没开，手机测不到你仰了多少。" : "Motion sensing is off, so the phone can't see your lean."}</Clauses>
              </p>
              {!noSensor && turnOn}
            </>
          )}

          {live && !mine && !alive && <p className="lb-ask">{v.out.includes(me) ? (zh ? "你出局了，看大家仰" : "You're out. Watch the others lean.") : zh ? "这局你当观众" : "You're watching this game"}</p>}
          {v.phase === "result" && !how && <p className="lb-ask">{blind ? (zh ? "下一轮换个角度" : "A new angle next round") : atFloor(v.level, v.mode) ? (zh ? "杆子到底了：都过的话，最慢的（或跟得最松的）出局" : "The bar's on the floor: if everyone gets under, the slowest (or loosest) is out") : zh ? "手机准备好，马上开始" : "Phones ready, here it comes"}</p>}

          {/* how everyone is doing, to read (and to be read out): faces in a row; blind lean's angles in a list */}
          {(!mine && (live || afterBar)) && (
            <ul className={`lb-people ${blind && afterBar ? "" : "is-row"}`}>
              {(blind && afterBar ? [...onStage].sort((a, b) => blindError(v.locks[a], v.angle) - blindError(v.locks[b], v.angle)) : onStage).map((id) => {
                const st = status(id);
                const said = blind
                  ? st === "locked" ? (zh ? "锁定了" : "Locked") : st === "out" ? (zh ? "出局" : "Out") : st === "pass" ? (zh ? "留下" : "Stays") : zh ? "在仰" : "Leaning"
                  : st === "pass" ? (moving ? (zh ? "跟住了" : "Kept up") : zh ? "过了" : "Under") : st === "fail" ? (fell.includes(id) ? (zh ? "摔了" : "Fell") : moving ? (zh ? "跟丢了" : "Lost it") : zh ? "没过" : "Missed") : st === "out" ? (slowest(id) ? (moving ? (zh ? "跟得最松，出局" : "Loosest, out") : zh ? "最慢，出局" : "Slowest, out") : zh ? "出局" : "Out") : moving ? (zh ? "在跟" : "Following") : walking && v.steps?.[id] ? (zh ? `走了 ${v.steps[id]} 步` : `${v.steps[id]} of ${stepsOf(bar)} steps`) : zh ? "在仰" : "Leaning";
                return (
                  <li key={id} className={`lb-person is-${st}`}>
                    <SeatFace seat={seat(id)} size={34} />
                    <span className="lb-person-name">
                      {call(id)}
                      {eased(id) && <EaseMark />}
                    </span>
                    {blind && afterBar && <span className="lb-person-best tabular">{blindLine(zh, v.locks[id], v.angle)}</span>}
                    <span className="lb-person-state">{said}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {v.phase === "result" && isHost && (
            <HostRow>
              <HostButton onClick={() => g("go")}>{blind ? (zh ? "马上下一轮" : "Next round now") : zh ? "马上下一杆" : "Next bar now"}</HostButton>
            </HostRow>
          )}

          {ended && !finale && (record || v.winner) && (
            <Standings record={record ? (zh ? `你的新纪录：${scores[me]?.deg}°！` : `Your new record: ${scores[me]?.deg}°!`) : null} board={board} winner={v.winner} name={call} color={(id) => colors[id]} eased={eased} markOf={markOf} zh={zh} />
          )}
          {ended && !finale && early && <EaseOffer on={myEase} onChange={ease} />}
          {/* (under the standings, not in them: with eight people round the table they scroll) */}
          {ended && !finale && (
            <div className="lb-ends">
              {v.winner && keep.button}
              {isHost ? (
                <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                  {zh ? "再来一局" : "Play again"}
                </button>
              ) : (
                <Waiting>{zh ? "等主人再来一局" : "Waiting for the host"}</Waiting>
              )}
            </div>
          )}
        </div>
      </div>
      {keep.sheet}
    </NetFrame>
  );
}
