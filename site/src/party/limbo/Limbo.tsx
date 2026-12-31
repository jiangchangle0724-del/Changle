import { Check, Play, Smartphone, X } from "lucide-react";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { allBut } from "../../components/PenaltyStamp";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Resume, useKeepProgress } from "../../games/Resume";
import { GAME_BY_ID } from "../../games/registry";
import { personHue } from "../../lib/people";
import { holdBackground } from "../../lib/music";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { Clauses } from "../../home/wish/Clauses";
import { BLIND_TARGETS, TRIED_DEG, angleFor, atFloor, barFor, barTo, barWindowMs, blindError, classicBar, easedAngle, kindFor, limboAngle, shortOf } from "../../shared/engine/games/limbo";
import type { LimboBar, LimboKind } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NameFace } from "../common";
import { enableSensors, sensorStatus, useSensorStatus, useWakeLock } from "../sensors";
import { brief, type Word } from "./Backdrop";
import { CueSign, EdgeRing, readBlind, readFollow, readPose, readWalk, useChest, type Reading } from "./Cue";
import { HowTo, barAsk, barTag, bodyRules, careRules, earRules, easeRules, modeName, modeRules, spotLine } from "./guide";
import { QUIET, coaching, useCoach } from "./coach";
import { EaseCard, EaseOffer, EasePicks } from "./EaseSwitch";
import { EASE_MARK, easeSeen, easedHere, easeWord, hasEase, keepEase, namesOf } from "./ease";
import { SHOW, hourOf } from "./hours";
import { WALK_CHEER, cheerFor, groanFor, groanForFall, preloadHype } from "./hype";
import type { Reel } from "./film/film";
import { useKeepsake } from "./Keepsake";
import { ModeLine } from "./Modes";
import { usePortrait } from "./portrait";
import type { Poster } from "./poster";
import { highlights, inOrder, makeTape, takeLight, takeWord, useReplay } from "./replay";
import { barDrops, barRises, clank, crowdFor, footstep, riser, useLimboMusic, whoops } from "./music";
import { HOLD_MS, StandingNote, blindOff, phoneClock, useBlindLock, useFollow, useLean, usePose, useStanding, useWalk } from "./parts";
import { keepStyle, lookOf, styled, tableColors } from "./scene3d/looks";
import type { ShotName } from "./scene3d/shots";
import { festiveNow } from "./season";
import { LimboStage, type StagePerson, type Still } from "./Stage";
import { Standings } from "./Standings";
import { bestHere, keepBest, leaned, missedBy, outAt, outEarly, standings, under, type Scores, type Standing } from "./tally";
import type { LimboPick } from "./guide";
import "../../styles/party.css";

const StepsLab = lazy(() => import("./StepsLab"));

type Mode = LimboPick;
type Phase = { k: "setup" } | { k: "ready"; i: number; /** the same turn once more: the phone went dark in the middle of it */ redo?: boolean } | { k: "count"; i: number; n: number; /** the phone began it by itself, on a chest: off it again, and it's given up */ auto?: boolean } | { k: "try"; i: number; ends: number; t0: number } | { k: "verdict"; i: number; ok: boolean; fell?: boolean; /** walking under it, they came up into it */ hit?: boolean } | { k: "bar" } | { k: "end"; winner: string | null };
type Pending = { k: "blind" | "level"; stay: string[] } | { k: "retry" } | { k: "end"; winner: string | null };
type Kept = { mode: Mode; level: number; /** the notches gone down without a bar of their own (`nextLevel`) */ skips?: number; bar: LimboBar; alive: string[]; passed: string[]; failed: string[]; fell?: string[]; best: Record<string, number>; gap?: Record<string, number>; /** walking under: how many steps each got */ steps?: Record<string, number>; phase: Phase; target: number; locks: Record<string, number>; pending: Pending | null; scores?: Scores; /** whose bar is two notches higher this game */ ease?: string[] };

/** The picker's order: the phone-measured ways first, then blind lean, then a real bar. */
const MODES: Mode[] = ["classic", "steady", "moving", "tilt", "walk", "party", "blind", "bar"];
const pick = (n: number) => Math.floor(Math.random() * n);
/**
 * Hands free, how long everyone gets to see how a turn went before it's the next one's. It is still on
 * the chest of the one who leaned, who can't see it: from when they take it off they get a look as
 * well, and if they keep it on, it goes on anyway after a while.
 */
const NEXT_MS = 3800;
const LOOK_MS = 2600;
const WORN_MS = 8000;
/** How long a new bar is shown by itself; two notches down takes a little longer. */
const INTRO_MS = 1700;
const INTRO2_MS = 2300;
/** How long the champion has the whole screen before the standings come up under them. */
const FINALE_MS = 3600;

/**
 * One phone: pass it round and let it measure each lean, or run a real bar with music and a scorecard.
 * The phone is on somebody's chest with its screen out most of the time, so nothing here asks for a
 * tap it can do without: put on a chest it counts in by itself (Cue.tsx `useChest`), after a turn it
 * moves on to the next one, and what it shows is for the friends looking on.
 */
export function Limbo({ onBack }: { onBack: () => void }) {
  // (…/play?c=steps: a page that records somebody's steps, for tuning the counter)
  const [lab] = useState(() => new URLSearchParams(location.search).get("c") === "steps");
  if (lab)
    return (
      <Suspense fallback={null}>
        <StepsLab onBack={onBack} />
      </Suspense>
    );
  return (
    <Resume<Kept> game="limbo" version={1}>
      {(saved) => <LimboGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function LimboGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  // the dance floor has its own music: the lounge music waits
  useEffect(() => holdBackground(), []);
  const { players, lang } = useStore();
  const zh = lang === "zh";
  const people = useMemo(() => (players.length ? players : [{ id: "me", name: zh ? "你" : "You" }]), [players, zh]);
  const name = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p.name])), [people]);
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "classic");
  const [level, setLevel] = useState(saved?.level ?? 0);
  const [skips, setSkips] = useState(saved?.skips ?? 0);
  /** this bar: classic, or one of the variants (party mode draws a new one each bar) */
  const [bar, setBar] = useState<LimboBar>(() => saved?.bar ?? classicBar());
  const [alive, setAlive] = useState<string[]>(saved?.alive ?? people.map((p) => p.id));
  const [passed, setPassed] = useState<string[]>(saved?.passed ?? []);
  const [failed, setFailed] = useState<string[]>(saved?.failed ?? []);
  /** who, of those, leaned much too far and went over backwards (a progress saved before there was such a thing has none) */
  const [fell, setFell] = useState<string[]>(saved?.fell ?? []);
  /** how long each person's turn at the current bar took, ms from the bar opening (on the floor, the slowest under it is out; of two just as close to one nobody got under, the one who lasted longer has it) */
  const [took, setTook] = useState<Record<string, number>>({});
  /** Moving bar: each person's average distance from it, in degrees. */
  const [gap, setGap] = useState<Record<string, number>>(saved?.gap ?? {});
  /** Walk under: how many steps each person got under the current bar. */
  const [steps, setSteps] = useState<Record<string, number>>(saved?.steps ?? {});
  /** how far each person leaned at the current bar (the tiebreak when nobody gets under it) */
  const [best, setBest] = useState<Record<string, number>>(saved?.best ?? {});
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? { k: "setup" });
  const [left, setLeft] = useState(15);
  /** blind lean: this round's target and the angle each person locked */
  const [target, setTarget] = useState(saved?.target ?? BLIND_TARGETS[0]);
  const [locks, setLocks] = useState<Record<string, number>>(saved?.locks ?? {});
  const [pending, setPending] = useState<Pending | null>(saved?.pending ?? null);
  const [scores, setScores] = useState<Scores>(saved?.scores ?? {});
  const [note, setNote] = useState("");
  /** a new bar has the stage to itself for a moment before it's somebody's turn: how many notches down it came */
  const [intro, setIntro] = useState(0);
  useEffect(() => {
    if (!intro) return;
    const id = window.setTimeout(() => setIntro(0), intro > 1 ? INTRO2_MS : INTRO_MS);
    return () => window.clearTimeout(id);
  }, [intro]);
  /** the champion has the whole screen to themselves, then come the standings (a tap brings them sooner) */
  const [finale, setFinale] = useState(false);
  useEffect(() => {
    if (!finale) return;
    const id = window.setTimeout(() => setFinale(false), FINALE_MS);
    return () => window.clearTimeout(id);
  }, [finale]);
  /** a tap on someone changed how they look, or whose bar is higher (looks.ts and ease.ts remember it) */
  const [, relook] = useState(0);
  /** before a game, whoever was just tapped: their switch is up (EaseSwitch.tsx); and whoever was just given the higher bar waves */
  const [tapped, setTapped] = useState<string | null>(null);
  const [glad, setGlad] = useState<string | null>(null);
  useEffect(() => {
    if (!glad) return;
    const id = window.setTimeout(() => setGlad(null), 1900);
    return () => window.clearTimeout(id);
  }, [glad]);
  /** whose bar is two notches higher this game, as it was when it began (what is picked after that is for the next one) */
  const [ease, setEase] = useState<string[]>(saved?.ease ?? []);
  /** the record this phone had when the game began, and whether this game beat it */
  const [best0, setBest0] = useState(bestHere);
  const [record, setRecord] = useState(false);
  const blind = mode === "blind";
  const realBar = mode === "bar";
  const kind: LimboKind = blind || realBar ? "classic" : bar.kind;
  const moving = kind === "moving";
  const walking = kind === "walk";
  const sensors = useSensorStatus();
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  // No sensor reading or countdown survives: the same person gets ready for the same bar.
  useKeepProgress<Kept>({ mode, level, skips, bar, alive, passed, failed, fell, best, gap, steps, phase: phase.k === "count" || phase.k === "try" ? { k: "ready", i: phase.i } : phase, target, locks, pending, scores, ease }, phase.k !== "setup" && phase.k !== "end");
  // phone mode: whose turn is it at this bar
  const cur = phase.k === "ready" || phase.k === "count" || phase.k === "try" || phase.k === "verdict" ? people.find((p) => p.id === alive[phase.i]) ?? null : null;
  const solo = people.length === 1;
  const barAt = level + 1 - skips;
  const barNo = blind ? (zh ? `盲仰第 ${barAt} 轮` : `Blind round ${barAt}`) : zh ? `第 ${barAt} 杆` : `Bar ${barAt}`;
  /** the angle somebody has to reach at this bar: their own, when it's two notches higher */
  const own = (id: string) => (blind ? target : angleFor(level, mode, ease.includes(id)));
  /** the table's bar; and the one that is up: whoever's turn it is has their own (a new one comes down where the table has it) */
  const house = solo && phase.k !== "setup" ? own(people[0].id) : blind ? target : limboAngle(level, mode);
  const angle = cur && !intro ? own(cur.id) : house;
  /** ...and that bar, for them (a moving one goes no lower than their angle) */
  const mine = useMemo(() => barTo(bar, angle), [bar, angle]);
  const newTarget = () => {
    const choices = BLIND_TARGETS.filter((a) => a !== target);
    setTarget(choices[Math.floor(Math.random() * choices.length)]);
    setLocks({});
  };
  /** the bar at this level: the mode's variant, or in party mode a random one (never `last` again) */
  const makeBar = (lvl: number, last: LimboKind | null) => (mode === "bar" || mode === "blind" ? classicBar() : barFor(kindFor(mode, last, pick, lvl), lvl, pick));
  useWakeLock(phase.k !== "setup" && phase.k !== "end");
  usePortrait();

  // the band plays from "放音乐，开始" to the end, a gear up every bar; `grid` is its beat, for the coach
  const [musicOn, setMusicOn] = useState(false);
  const anchor = useRef(0);
  const playMusic = () => {
    if (!anchor.current) anchor.current = performance.now() + 80;
    setMusicOn(true);
  };
  const stopMusic = () => {
    setMusicOn(false);
    anchor.current = 0;
  };
  const grid = useLimboMusic(musicOn, level, () => anchor.current);

  // the bar goes up for somebody whose own is higher, and down again for the next one: it's heard (a new bar has its own noise)
  const barWas = useRef(angle);
  useEffect(() => {
    const was = barWas.current;
    barWas.current = angle;
    if (phase.k !== "ready" || intro || blind || was === angle) return;
    if (angle < was) barRises();
    else barDrops();
  }, [angle, phase.k, intro, blind]);

  // 3, 2, 1
  useEffect(() => {
    if (phase.k !== "count") return;
    sfx.countdown(phase.n);
    if (phase.n === 3) riser(2.4, level);
    const id = window.setTimeout(() => {
      // (only what this second was counted for moves on: the phone may have just been taken off them, or gone dark)
      if (phase.n > 1) setPhase((p) => (p === phase ? { ...phase, n: phase.n - 1 } : p));
      else {
        sfx.gong("small", 0.7);
        // a moving bar's turn lasts until it stops; the others get the bar's time
        const ms = moving ? bar.moveMs : barWindowMs(bar);
        const t0 = performance.now();
        setLeft(Math.ceil(ms / 1000));
        setPhase((p) => (p === phase ? { k: "try", i: phase.i, ends: t0 + ms, t0 } : p));
      }
    }, 850);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  /** at the bar, and holding it: the clock waits for that when it runs out */
  const holding = useRef(false);
  // the clock for one attempt
  useEffect(() => {
    if (phase.k !== "try") return;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((phase.ends - performance.now()) / 1000));
      setLeft(s);
      if (s <= 0) {
        if (blind) {
          // still not steady: lock where you are, or count as no lock at all
          if (!blindLockRef.current()) blindVerdict(phase.i, undefined);
          return;
        }
        // a moving bar ends when it stops: the phone says how it went, or without a sensor the table does;
        // and somebody down there with the hold running may finish it
        if (!moving && !holding.current) verdict(phase.i, false);
      }
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const trying = !blind && phase.k === "try" && sensors === "on";
  const onPass = (deg: number) => {
    if (phase.k === "try") verdict(phase.i, true, deg);
  };
  // the count-in is when they stand straight with the phone in place: what it reads then is where their lean starts from
  const stood = useStanding(!realBar && phase.k === "count" && sensors === "on", cur?.id ?? "");
  const chest = useChest(!realBar && sensors === "on" && (phase.k === "ready" || phase.k === "count" || phase.k === "try" || phase.k === "verdict"), phase.k === "try" ? "play" : phase.k === "verdict" ? "done" : phase.k === "count" ? "count" : "ready", level * 100 + ("i" in phase ? phase.i : 0), people.length === 1);
  const count = (auto: boolean) => {
    if (phase.k !== "ready") return;
    playMusic();
    preloadHype(lang);
    setIntro(0);
    setPhase({ k: "count", i: phase.i, n: 3, auto });
  };
  // on somebody's chest: it counts in by itself...
  const onChest = phase.k === "ready" && !intro && chest.k >= 1;
  useEffect(() => {
    if (onChest) count(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChest]);
  // ...and if it's turned back before the count is out, it was only being shown to someone
  const offs = useRef(0);
  useEffect(() => {
    if (chest.off === offs.current) return;
    offs.current = chest.off;
    if (phase.k === "count" && phase.auto) setPhase({ k: "ready", i: phase.i });
  }, [chest.off, phase]);
  // the phone went dark in the middle of a turn (its side button against a chest, a call, another app): nobody could see
  // or hear anything, and by the time it's back the time would be up. It doesn't count; it's still their turn
  useEffect(() => {
    if (phase.k !== "count" && phase.k !== "try") return;
    const id = alive[phase.i];
    const dark = () => {
      if (document.visibilityState !== "hidden") return;
      chest.again();
      tape.current.drop(id);
      // (at once: a page about to be frozen has no later, and the clock would go on from where it was when it's back)
      flushSync(() => {
        setSteps((s) => ({ ...s, [id]: 0 }));
        setPhase((p) => ((p.k === "count" || p.k === "try") && p.i === phase.i ? { k: "ready", i: phase.i, redo: true } : p));
      });
    };
    document.addEventListener("visibilitychange", dark);
    return () => document.removeEventListener("visibilitychange", dark);
  }, [phase, alive, chest.again]);
  const body = {
    standing: stood.standing,
    // much too far past the bar: over backwards, and out
    onFall: (deg: number) => {
      if (phase.k === "try") verdict(phase.i, false, deg, true);
    },
  };
  const lean = useLean(trying && kind === "classic", angle, onPass, body);
  const pose = usePose(trying && (kind === "steady" || kind === "tilt"), { target: angle, side: kind === "tilt" ? bar.side : 0, holdMs: kind === "steady" ? bar.hold : HOLD_MS, still: kind === "steady" }, onPass, body);
  const follow = useFollow(
    trying && moving,
    angle,
    mine,
    phase.k === "try" ? phase.t0 : 0,
    phoneClock,
    (kept, deg, off) => {
      if (phase.k === "try") {
        if (kept && off !== undefined) setGap((g) => ({ ...g, [alive[phase.i]]: off }));
        verdict(phase.i, kept, deg);
      }
    },
    stood.standing,
  );
  const walk = useWalk(trying && walking, angle, onPass, {
    ...body,
    need: bar.steps,
    onStep: (n) => {
      if (phase.k !== "try") return;
      // (heard, not felt: a buzz would be the phone feeling itself)
      footstep(n);
      setSteps((s) => ({ ...s, [alive[phase.i]]: n }));
    },
    // up into the bar half way under it: out
    // (coming up is how it ended: how far down they had got is what counts between two who took as many steps)
    onHit: () => {
      if (phase.k === "try") verdict(phase.i, false, undefined, false, true);
    },
  });
  // the attempt clock reads these when time runs out, long after it captured `verdict`
  const stepped = useRef(0);
  stepped.current = walk.n;
  holding.current = kind === "classic" ? lean.over && lean.hold > 0 : (kind === "steady" || kind === "tilt") && pose.hold > 0;
  const leanBest = useRef(0);
  leanBest.current = kind === "classic" ? lean.best : moving ? follow.best : walking ? walk.best : pose.best;
  // the phone is on their chest: it says what the gauge shows
  useCoach(
    trying,
    !trying
      ? QUIET
      : kind === "classic"
        ? coaching("classic", { lean: lean.lean, target: angle, hold: lean.hold, over: lean.over, danger: lean.danger })
        : moving
          ? coaching("moving", { lean: follow.lean, target: follow.at, lost: follow.lost })
          : walking
            ? coaching("walk", { lean: walk.lean, target: angle, over: walk.over, danger: walk.danger, left: walk.need - walk.n, stepAt: walk.stepAt, low: walk.low })
            : coaching(kind, { lean: pose.lean, target: angle, hold: pose.hold, side: pose.side, want: kind === "tilt" ? bar.side : 0, wobbleAt: pose.wobbleAt, over: pose.over, sideOver: pose.sideOver, danger: pose.danger }),
    grid,
    zh ? "zh" : "en",
  );

  const leaningBlind = blind && phase.k === "try" && sensors === "on";
  const blindLock = useBlindLock(
    leaningBlind,
    (deg) => {
      if (phase.k === "try") blindVerdict(phase.i, deg);
    },
    stood.standing,
  );
  const blindLockRef = useRef(blindLock.lockNow);
  blindLockRef.current = blindLock.lockNow;

  const blindVerdict = (i: number, deg: number | undefined) => {
    const id = alive[i];
    if (!id) return;
    if (deg !== undefined) setLocks((l) => ({ ...l, [id]: deg }));
    const off = blindError(deg, target);
    setScores((sc) => missedBy(sc, id, off));
    if (off <= 3) {
      sfx.correct();
      haptic([12, 30, 12]);
    } else if (off >= 12) sfx.sadTrombone(0.5);
    else sfx.drum(0.5);
    setPhase({ k: "verdict", i, ok: off <= 3 });
  };

  /** How this turn went: under the bar or not; with `over`, not under because they leaned much too far and went over backwards; with `hit`, because they came up into it half way. */
  const verdict = (i: number, ok: boolean, deg?: number, over = false, hit = false) => {
    const id = alive[i];
    if (!id) return;
    if (phase.k === "try") setTook((t) => ({ ...t, [id]: performance.now() - phase.t0 }));
    if (ok) {
      setPassed((p) => [...p, id]);
      setBest((b) => ({ ...b, [id]: deg || angle }));
      setScores((sc) => under(sc, id, angle, deg || angle));
      sfx.correct();
      crowdFor(level);
      haptic([12, 30, 12]);
      // the announcer, after the chime (a real bar is the table's call: it says nothing)
      if (!realBar) window.setTimeout(() => cheerFor(walking ? angle + WALK_CHEER : angle, lang), 320);
    } else {
      setFailed((f) => [...f, id]);
      if (over) setFell((f) => [...f, id]);
      // (a fall is nobody's deepest lean: when nobody gets under, it can't win the bar; and to the last decimal, or two of them tie)
      setBest((b) => ({ ...b, [id]: over ? 0 : (deg ?? leanBest.current) }));
      setScores((sc) => leaned(sc, id, deg ?? Math.round(leanBest.current)));
      // (over backwards: down they go, the splash is the stage's as they land, and then "oh no")
      // (half way under it they go down as well, whether they hit it or the time was up)
      const down = over || (walking && stepped.current > 0);
      if (over) whoops();
      else if (down) clank();
      else sfx.sadTrombone(0.7);
      haptic(over ? [20, 600, 140, 50, 60, 40, 60] : down ? [90, 320, 120, 50, 60] : [60, 40, 60]);
      if (!realBar) window.setTimeout(() => (down ? groanForFall(lang) : groanFor(lang)), down ? 1150 : 700);
    }
    if (!realBar) tape.current.done(id, { angle, kind, side: kind === "tilt" ? bar.side : 0, how: ok ? "pass" : over ? "fall" : "fail" }, performance.now());
    setPhase({ k: "verdict", i, ok, fell: over, hit });
  };

  // hands free, nobody has to press for the next turn: long enough to see the cheer, for the one who leaned too, and on
  const auto = phase.k === "verdict" && chest.can && !realBar;
  const nextRef = useRef(() => {});
  const said = useRef<{ phase: Phase | null; at: number; taken: number }>({ phase: null, at: 0, taken: 0 });
  /** the button fills up to the next turn, once it's known when that is (ms) */
  const [soon, setSoon] = useState(0);
  useEffect(() => {
    if (!auto) return setSoon(0);
    const now = performance.now();
    if (said.current.phase !== phase) said.current = { phase, at: now, taken: chest.taken };
    const off = chest.taken !== said.current.taken;
    // (somebody practising alone keeps it on: nobody to hand it to)
    const known = off || people.length === 1;
    const ms = Math.max(said.current.at + (known ? NEXT_MS : WORN_MS) - now, off ? LOOK_MS : 0);
    if (known) setSoon((s) => s || ms);
    const id = window.setTimeout(() => nextRef.current(), ms);
    return () => window.clearTimeout(id);
  }, [auto, phase, chest.taken, people.length]);
  const nextTurn = () => {
    if (phase.k !== "verdict") return;
    const nextI = phase.i + 1;
    if (nextI < alive.length) {
      setPhase({ k: "ready", i: nextI });
      return;
    }
    if (blind) settleBlind();
    else settle(failed, passed);
  };

  nextRef.current = nextTurn;

  /** Blind lean, everyone has gone: furthest from the target is out and drinks. */
  const settleBlind = () => {
    const off = (id: string) => blindError(locks[id], target);
    const worst = Math.max(...alive.map(off));
    const losers = alive.filter((id) => off(id) === worst);
    const tie = losers.length === alive.length;
    const stay = tie ? alive : alive.filter((id) => !losers.includes(id));
    if (!tie) setScores((sc) => outAt(sc, losers, level, []));
    const after = () => {
      if (stay.length <= 1) return finish(stay[0] ?? null);
      setAlive(stay);
      setLevel((l) => l + 1);
      newTarget();
      sfx.drum(0.8);
      setPhase({ k: "ready", i: 0 });
    };
    setPending(stay.length <= 1 ? { k: "end", winner: stay[0] ?? null } : { k: "blind", stay });
    penalty.show(
      {
        who: losers.map((id) => name[id]),
        kind: "sip",
        note: tie
          ? custom
            ? zh
              ? `大家差得一样多（${worst}°），一起受罚，再来一轮`
              : `All ${worst}° off: everyone takes the penalty, another round`
            : zh
              ? `大家差得一样多（${worst}°），一起喝，再来一轮`
              : `All ${worst}° off: everyone drinks, another round`
          : zh
            ? `盲仰差了 ${worst}°`
            : `Blind lean: ${worst}° off`,
      },
      () => { setPending(null); after(); },
    );
  };

  const settle = (fails: string[], passes: string[]) => {
    let stay = alive.filter((id) => passes.includes(id));
    let losers = alive.filter((id) => fails.includes(id) || !passes.includes(id));
    // the bar can't go lower (90°, the phone flat; 82° in hold steady and tilt through) and everyone
    // got under it: the slowest is out; a moving bar compares how closely they followed it.
    const slowest =
      atFloor(level, mode) && !moving && !realBar && !solo && stay.length === alive.length && alive.length > 1 && alive.every((id) => took[id] !== undefined)
        ? alive.reduce((a, b) => (took[a] >= took[b] ? a : b))
        : null;
    if (slowest) {
      stay = alive.filter((id) => id !== slowest);
      losers = [slowest];
    }
    const worst = atFloor(level, mode) && moving && !realBar && !solo && stay.length === alive.length && alive.length > 1 && alive.every((id) => gap[id] !== undefined)
      ? Math.max(...alive.map((id) => gap[id]))
      : null;
    const loosest = worst === null ? [] : alive.filter((id) => gap[id] === worst);
    if (loosest.length && loosest.length < alive.length) {
      stay = alive.filter((id) => !loosest.includes(id));
      losers = loosest;
    }
    // nobody made it under: whoever came closest to their own bar wins and everyone else drinks (the
    // same bar for everybody: the deepest lean; walking, whoever got furthest under it); with no leans
    // measured (a real bar, or no motion sensor) they all drink and try this bar again
    const tried = stay.length === 0 ? alive.filter((id) => (best[id] ?? 0) >= TRIED_DEG || (walking && !!steps[id])) : [];
    const short = (id: string) => shortOf(bar, own(id), best[id], steps[id]);
    const lasted = (id: string) => took[id] ?? 0;
    const closest = tried.length ? tried.reduce((a, b) => (short(b) < short(a) || (short(b) === short(a) && lasted(b) > lasted(a)) ? b : a)) : null;
    const again = stay.length === 0 && !closest && !solo;
    const drinkers = closest ? alive.filter((id) => id !== closest) : again ? alive : losers;
    // (with bars of different heights, this one goes by its number; and a real one has no degrees)
    const which = realBar || alive.some((id) => ease.includes(id)) ? null : `${house}°`;
    if (!again) setScores((sc) => outAt(sc, solo ? losers : drinkers, level, fell));
    const after = () => {
      if (solo) {
        if (stay.length) return nextLevel(stay);
        return finish(null);
      }
      if (again) return retryBar();
      if (stay.length === 0) return finish(closest);
      if (stay.length === 1) return finish(stay[0]);
      // everyone got under: two notches at once, as long as there are two (six people take a minute and a
      // half a bar on one phone, and nobody wants to wait that long for one that puts nobody out)
      nextLevel(stay, !realBar && !losers.length && limboAngle(level + 2, mode) > limboAngle(level + 1, mode) ? 2 : 1);
    };
    if (drinkers.length && !solo) {
      setPending(again ? { k: "retry" } : stay.length <= 1 ? { k: "end", winner: stay[0] ?? closest } : { k: "level", stay });
      const note = worst !== null && loosest.length < alive.length
        ? zh
          ? `杆子到底了，都跟住了：${losers.map((id) => name[id]).join("、")} 平均差 ${worst.toFixed(1)}°，跟得最松，出局`
          : `The bar's on the floor and everyone kept up: ${losers.map((id) => name[id]).join(", ")} was ${worst.toFixed(1)}° off on average, the loosest, and is out`
        : slowest
        ? zh
          ? `杆子到底了，都过了：${name[slowest]} 最慢（${(took[slowest] / 1000).toFixed(1)} 秒），出局`
          : `The bar's on the floor and everyone got under: ${name[slowest]} was slowest (${(took[slowest] / 1000).toFixed(1)}s) and is out`
        : again
          ? zh ? `${which ?? barNo}${which ? " " : "，"}谁都没过，再来一次` : `Nobody made ${which ?? barNo.toLowerCase()}. Try it again`
          : walking && drinkers.every((id) => (steps[id] ?? 0) > 0 && !fell.includes(id))
            ? zh ? `${which ?? barNo}${which ? " " : "，"}走到一半，碰杆了` : `Half way under ${which ? `the ${which} bar` : barNo.toLowerCase()}, and hit it`
          : drinkers.every((id) => fell.includes(id))
            ? zh ? `${which ?? barNo}${which ? " " : "，"}仰过头，摔了` : `Leaned too far at ${which ? `the ${which} bar` : barNo.toLowerCase()} and fell`
            : zh ? `${which ?? barNo}${which ? " " : ""}没过去` : `Missed ${which ? `the ${which} bar` : barNo.toLowerCase()}`;
      penalty.show({ who: drinkers.map((id) => name[id]), kind: "sip", note }, () => { setPending(null); after(); });
    }
    else after();
  };

  const retryBar = () => {
    setPassed([]);
    setFailed([]);
    setFell([]);
    setBest({});
    setTook({});
    setGap({});
    setSteps({});
    setPhase(realBar ? { k: "bar" } : { k: "ready", i: 0 });
  };

  const nextLevel = (stay: string[], notches = 1) => {
    setAlive(stay);
    setPassed([]);
    setFailed([]);
    setFell([]);
    setBest({});
    setTook({});
    setGap({});
    setSteps({});
    const down = level + notches;
    setLevel(down);
    setSkips((n) => n + notches - 1);
    setBar(makeBar(down, bar.kind));
    barDrops(notches);
    setIntro(notches);
    setPhase(realBar ? { k: "bar" } : { k: "ready", i: 0 });
  };

  const finish = (winner: string | null) => {
    stopMusic();
    sfx.win();
    setFinale(!!winner && !reduced());
    setPhase({ k: "end", winner });
  };
  // the game is over: did anyone beat what this phone remembers? (a real bar and blind lean measure nothing to remember)
  const ended = phase.k === "end";
  useEffect(() => {
    if (!ended || blind || realBar) return;
    // (two who got equally deep: the champion has it, or whoever leaned further)
    const top = people.map((p) => ({ name: p.name, deg: scores[p.id]?.deg ?? 0, first: p.id === winner ? 1 : 0, lean: scores[p.id]?.lean ?? 0 })).sort((a, b) => b.deg - a.deg || b.first - a.first || b.lean - a.lean)[0];
    if (top && keepBest(top.deg, top.name, Date.now())) setRecord(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);

  const start = async () => {
    setNote("");
    // the phone is the judge: motion sensing has to be on before a game starts (asked here, from the tap); a real bar needs none
    if (!realBar && sensorStatus() !== "on" && !(await enableSensors())) {
      setNote(
        sensorStatus() === "denied"
          ? zh ? "要先允许动作感应才能玩：刷新页面，再点开始，选「允许」。有杆子或绳子，就选「真杆子」。" : "Motion sensing has to be allowed: reload the page, tap start again and choose Allow. With a stick or a rope, pick Real bar."
          : zh ? "这部手机测不了角度，玩不了这些玩法。有根杆子或绳子的话，选「真杆子」。" : "This phone can't measure angles, so it can't judge these. With a stick or a rope, pick Real bar.",
      );
      return;
    }
    if (blind) newTarget();
    setBar(makeBar(0, null));
    setAlive(people.map((p) => p.id));
    setEase(hasEase(mode) ? people.filter((p) => easedHere(p.name)).map((p) => p.id) : []);
    setTapped(null);
    setPassed([]);
    setFailed([]);
    setFell([]);
    setBest({});
    setTook({});
    setGap({});
    setSteps({});
    setLevel(0);
    setSkips(0);
    setScores({});
    tape.current.clear();
    setBest0(bestHere());
    setRecord(false);
    setIntro(blind ? 0 : 1);
    stood.forget();
    playMusic();
    preloadHype(lang);
    setPhase(realBar ? { k: "bar" } : { k: "ready", i: 0 });
  };

  // A stamp already counted its penalty. Finish only its pending transition on return.
  const continued = useRef(false);
  useEffect(() => {
    if (!saved?.pending || continued.current) return;
    continued.current = true;
    setPending(null);
    const p = saved.pending;
    if (p.k === "end") finish(p.winner);
    else if (p.k === "retry") retryBar();
    else if (p.k === "level") nextLevel(p.stay);
    else {
      setAlive(p.stay);
      setLevel((l) => l + 1);
      newTarget();
      setPhase({ k: "ready", i: 0 });
    }
    // The restored stamp is consumed once, including StrictMode's effect replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drink = custom ? (zh ? "受罚" : "penalty") : zh ? "喝一口" : "drink";
  // (nobody got under, and most of a big table drinks: said in fewer words than a dozen names)
  const landed = penalty.call?.who ?? [];
  const fewer = landed.length > 3 && landed.length === people.length ? (zh ? "所有人" : "Everyone") : allBut(landed, people.map((p) => p.name), zh);
  const rules = (
    <>
      <p>
        {zh
          ? `手机竖着贴在胸前，屏幕朝外，往后仰到横杆的角度，撑住一秒多就算过，手机传给下一个人。横杆每一轮都更低，大家全过了就一次降两格；没过的出局${drink}，最后剩下的人赢。横杆最低到 90°（手机平躺；稳住、歪着过和走过去到 82°），到了底谁都过的话，最慢到位的出局；跟着动的杆则是跟得最松的出局。`
          : `Hold the phone upright on your chest, screen out, lean back to the bar's angle and hold it for a second, then pass the phone on. The bar gets lower every round, two notches at once when everyone makes it. Miss and you're out (${drink}); the last one standing wins. It stops at 90° (the phone flat; 82° in hold steady, tilt through and walk under): once it's there and everyone gets under, the slowest is out, or on a moving bar whoever followed it loosest.`}
      </p>
      <p>
        {zh
          ? "不用点屏幕：看完把手机翻过来贴上胸口，站稳，它自己倒数。过完一轮，它自己叫下一个人。手机测不出翻转的话，点「准备好了」。"
          : "No tapping needed: read it, turn the phone round onto your chest and stand still, and it counts you in. After a turn it calls the next one. A phone that can't tell has the Ready button."}
      </p>
      <p>{earRules(zh)}</p>
      <p>{bodyRules(zh)}</p>
      <p>{careRules(zh)}</p>
      <p>{easeRules(zh, true)}</p>
      {modeRules(zh, drink, true).map((r) => (
        <p key={r}>{r}</p>
      ))}
    </>
  );

  // ---- what the room sees while someone leans
  const reading: Reading | null =
    phase.k !== "try"
      ? null
      : blind
        ? readBlind(angle, blindLock.steady, zh)
        : moving
          ? readFollow(follow, zh)
          : kind === "classic"
            ? readPose("classic", angle, lean, {}, zh)
            : kind === "walk"
              ? readWalk(angle, walk, zh)
              : readPose(kind, angle, pose, { want: kind === "tilt" ? bar.side : 0, holdMs: bar.hold }, zh);
  const liveLean = kind === "classic" ? lean.lean : moving ? follow.lean : walking ? walk.lean : pose.lean;
  // (every lean is kept for the replays at the end; a blind one stays blind till it's over, and has none)
  const tape = useRef(makeTape());
  useEffect(() => {
    if (trying && cur) tape.current.beat(cur.id, performance.now(), liveLean, kind === "tilt" ? pose.side : 0);
  }, [trying, cur, liveLean, kind, pose.side]);

  // ---- who stands where, doing what
  const colors = useMemo(() => tableColors(people.map((p, i) => ({ id: p.id, color: personHue(i) }))), [people]);
  // (before a game somebody or other is always waving)
  const [waver, setWaver] = useState(0);
  /** who has the plinth at the end: the champion; or somebody practising alone, when it was a record */
  const star = phase.k === "end" ? (phase.winner ?? (record && people.length === 1 ? people[0].id : null)) : null;
  const hanging = phase.k === "setup" || (phase.k === "end" && !star);
  useEffect(() => {
    if (!hanging || reduced()) return;
    const id = window.setInterval(() => setWaver((w) => w + 1), 2300);
    return () => window.clearInterval(id);
  }, [hanging]);
  const winner = phase.k === "end" ? phase.winner : null;
  /** a record has fireworks, and round New Year everybody does */
  const fire = record || festiveNow() === "nye";
  // the end: the champion, and the best of the game played again (not behind the sheet with the poster and the film)
  const [keeping, setKeeping] = useState(false);
  const [filming, setFilming] = useState(false);
  const replay = useReplay(ended && !finale && !keeping && !reduced(), () => highlights(tape.current.clips()));
  const again = replay.take;
  // (before a game: who is going to have the bar two notches higher, and whose switch is up)
  const eases = hasEase(mode);
  const easy = phase.k === "setup" ? (eases ? people.filter((p) => easedHere(p.name)).map((p) => p.id) : []) : ease;
  const touched = phase.k === "setup" && eases ? people.find((p) => p.id === tapped) : undefined;
  const setEased = (ids: string[], on: boolean) => {
    keepEase(ids.map((id) => name[id]), on);
    if (on) barRises();
    else barDrops();
    haptic(on ? [10, 60, 14] : 10);
    setGlad(on && ids.length === 1 ? ids[0] : null);
    relook((k) => k + 1);
  };
  const crew: StagePerson[] = people.map((p, seat) => {
    const who = { id: p.id, name: p.name, mark: easy.includes(p.id) ? EASE_MARK : undefined, color: colors[p.id], seat, hair: lookOf(p.name, seat) };
    const out = !alive.includes(p.id) || failed.includes(p.id);
    if (again) {
      const { clip, stage } = again;
      if (p.id !== clip.who) return { ...who, at: "crowd", pose: "idle" };
      return { ...who, at: "bar", phone: true, full: true, pose: stage === "lean" ? "lean" : clip.how, lean: again.lean, side: again.side };
    }
    if (hanging) return { ...who, at: "photo", pose: (glad ? p.id === glad : (seat * 2 + waver) % Math.max(4, people.length + 1) === 0) ? "wave" : "idle" };
    if (phase.k === "end") return p.id === star ? { ...who, at: "top", pose: "champ", phone: !realBar } : { ...who, at: "round", pose: "clap" };
    if (phase.k === "bar") return alive.includes(p.id) ? { ...who, at: "bar", pose: passed.includes(p.id) ? "pass" : failed.includes(p.id) ? "fail" : "idle" } : { ...who, at: "crowd", pose: "sit", sit: true };
    if (p.id !== cur?.id) return { ...who, at: "crowd", pose: out ? "sit" : "idle", sit: out };
    return {
      ...who,
      at: "bar",
      phone: true,
      full: true,
      pose: phase.k === "ready" ? (intro ? "idle" : "demo") : phase.k === "try" ? "lean" : phase.k === "verdict" ? (phase.ok ? "pass" : phase.fell ? "fall" : blind ? "idle" : "fail") : "idle",
      lean: trying ? liveLean : undefined,
      side: trying && kind === "tilt" ? pose.side : undefined,
      // (and before it's their turn, showing how it goes, they take the steps on the spot)
      go: !walking ? undefined : trying ? walk.hold : phase.k === "ready" ? 0 : undefined,
    };
  });
  const shot: ShotName = again ? (again.stage === "lean" ? "lean" : again.clip.how) : hanging ? "photo" : phase.k === "end" ? "top" : phase.k === "bar" ? "table" : phase.k === "ready" ? (intro ? "bar" : "ready") : phase.k === "count" ? "count" : phase.k === "try" ? "lean" : phase.k === "verdict" ? (phase.ok ? "pass" : phase.fell || phase.hit ? "fall" : blind ? "ready" : "fail") : "ready";

  // ---- the one giant word
  const tag = blind || realBar ? "" : barTag(bar, zh, mode === "party");
  /** they know that the people can be tapped, and what for (the sign and the record take turns until then) */
  const seen = eases ? easeSeen() : styled();
  const word: Word = (() => {
    switch (phase.k) {
      case "setup":
        // (no sign over it while a warning needs the room: on a small phone it lay on the bar at the top)
        return { text: "LIMBO", id: "limbo", over: note ? undefined : best0 && (seen || Math.floor(waver / 2) % 2) ? (zh ? `这部手机的纪录 ${best0.deg}° · ${best0.name}` : `Record on this phone: ${best0.deg}° · ${best0.name}`) : seen ? undefined : eases ? (zh ? "点小人：换造型、调横杆" : "Tap someone: new look, bar height") : zh ? "点一下小人，换个造型" : "Tap someone to change their look" };
      case "ready":
        if (intro) return { text: `${angle}°`, id: `bar${level}`, fit: "88°", tone: "gel", over: <>{intro > 1 ? (zh ? "全过了，降两格" : "Everyone's under: down two") : barNo}{tag && ` · ${tag}`}</>, enter: "slam" };
        return { text: solo && !players.length ? barNo : (cur?.name ?? ""), id: `turn${level}-${phase.i}`, over: phase.redo ? (zh ? "刚才黑屏了，不算，再来" : "The screen went off: once more") : solo ? `${angle}°` : (zh ? "轮到" : "Up next") + (cur && ease.includes(cur.id) ? (zh ? " · 横杆高两格" : " · bar two notches up") : ""), className: "lb-turn-name" };
      case "count":
        return { text: String(phase.n), id: `count${phase.n}`, enter: "slam", className: "lb-count tabular" };
      case "try":
        // (walking under, everybody counts the steps with them)
        if (walking && walk.n)
          return {
            text: String(walk.n),
            id: `step${walk.n}`,
            fit: "88",
            tone: "night",
            enter: "slam",
            className: "lb-steps tabular",
            over: (
              <>
                {zh ? `横杆 ${angle}°，现在 ${Math.round(liveLean)}°` : `Bar ${angle}°, now ${Math.round(liveLean)}°`}
                <b className="lb-time tabular">{zh ? `${left} 秒` : `${left}s`}</b>
              </>
            ),
          };
        return {
          text: blind ? `${angle}°` : `${Math.round(liveLean)}°`,
          id: "lean",
          fit: "88°",
          tone: reading?.flood ? "night" : "moon",
          className: blind ? "lb-blind-target tabular" : "gauge-read tabular",
          over: (
            <>
              {solo ? "" : `${brief(cur?.name ?? "")} · `}
              {blind ? (zh ? "目标" : "Target") : moving ? (zh ? "跟着杆" : "Follow the bar") : zh ? `目标 ${angle}°` : `Bar ${angle}°`}
              <b className="lb-time tabular">{moving && left <= 0 ? (zh ? "停了" : "Stopped") : zh ? `${left} 秒` : `${left}s`}</b>
            </>
          ),
        };
      case "verdict": {
        const how = blind ? (phase.ok ? "pass" : "fail") : phase.ok ? "pass" : "fail";
        const lock = blind ? locks[alive[phase.i]] : undefined;
        return {
          text: blind ? (lock === undefined ? (zh ? "没锁定" : "No lock") : `${lock}°`) : moving ? (phase.ok ? (zh ? "跟住了" : "Kept up") : zh ? "跟丢了" : "Lost it") : phase.ok ? (zh ? "过了" : "Under!") : phase.fell ? (zh ? "摔了" : "Splash!") : phase.hit ? (zh ? "碰杆了" : "Clang!") : zh ? "没过" : "Missed",
          id: `verdict${level}-${phase.i}`,
          tone: phase.ok ? "gel" : blind ? "moon" : "stop",
          enter: "slam",
          live: true,
          className: `lb-verdict is-${how}`,
          over: blind ? `${zh ? "目标" : "Target"} ${target}° · ${blindOff(zh, lock, target)}` : `${solo ? "" : `${brief(cur?.name ?? "")} · `}${angle}°`,
        };
      }
      case "bar":
        return { text: barNo, id: `real${level}`, over: zh ? "谁过了？" : "Who made it?" };
      case "end":
        if (winner) return { text: name[winner], id: "champ", className: "lb-champ", live: true, over: blind ? (zh ? "手感之王" : "Perfect feel") : zh ? "林波之王" : "Limbo champion", enter: "slam" };
        return { text: scores[people[0].id]?.deg ? `${scores[people[0].id].deg}°` : zh ? "再来" : "Again", id: "solo", className: "lb-champ", live: true, over: zh ? `你过了 ${level} 杆` : `You cleared ${level} bar${level === 1 ? "" : "s"}` };
    }
  })();

  // a moving bar sways while someone follows it (and behind the photo, to show what it does), and waits at its top otherwise
  const show = phase.k === "setup" && (mode === "moving" || mode === "tilt") ? barFor(mode, 0, () => 0) : null;
  const shownAt = useMemo(() => performance.now(), [mode]);
  // (behind the photo it is up where whoever's switch is up has it)
  const up = touched && easy.includes(touched.id) ? easedAngle(0, mode) : angle;
  const sway = show?.kind === "moving" ? { bar: barTo({ ...show, moveMs: 1e9 }, up), startAt: shownAt, clock: phoneClock } : phase.k !== "setup" && moving ? { bar: mine, startAt: phase.k === "try" ? phase.t0 : Number.MAX_SAFE_INTEGER, clock: phoneClock } : undefined;
  const free = useRef<HTMLDivElement>(null);

  // ---- the end: everyone in order, and the same as a picture to keep
  const board = useMemo(() => (phase.k === "end" && !solo ? standings(people.map((p) => p.id), scores, winner, blind) : []), [phase.k, solo, people, scores, winner, blind]);
  /** out at one of the first bars and sat through the rest: the bar two notches higher next time? (whoever had it already has it) */
  const offer = useMemo(() => (phase.k === "end" && !solo && eases ? outEarly(people.map((p) => p.id), scores, level).filter((id) => !ease.includes(id)) : []), [phase.k, solo, eases, people, scores, level, ease]);
  const markOf = (r: Standing) => (blind ? (r.score.off ? `±${Math.round(r.score.off.sum / r.score.off.n)}°` : "") : realBar ? (zh ? `${r.score.bars} 杆` : `${r.score.bars}`) : `${r.score.deg}°`);
  const still = useRef<Still | null>(null);
  const poster = (): Poster => {
    const d = new Date();
    const cleared = zh ? `过了 ${level} 杆` : `${level} bar${level === 1 ? "" : "s"} cleared`;
    return {
      lang: zh ? "zh" : "en",
      word: word.text,
      over: solo ? (players.length ? `${people[0].name} · ${cleared}` : cleared) : `${zh ? board[0].title[0] : board[0].title[1]}${!blind && markOf(board[0]) ? ` · ${markOf(board[0])}` : ""}`,
      angle: fire ? Math.max(SHOW, hourOf(level)) : hourOf(level),
      rows: board.map((r) => ({ place: r.place, name: name[r.id], color: colors[r.id], title: r.title[zh ? 0 : 1], mark: markOf(r), chip: ease.includes(r.id) ? easeWord(zh) : undefined })),
      dare: solo ? [zh ? "你能比我低吗？" : "Can you go lower?", record ? (zh ? "这部手机的新纪录" : "A new record on this phone") : zh ? "一部手机就能玩，不用下载" : "One phone, nothing to install"] : undefined,
      sub: `${modeName(mode, zh)} · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`,
      scan: zh ? "扫码，看你能仰多低" : "How low can you go?",
      gel: GAME_BY_ID.limbo.gel,
      people: (...how) => still.current?.(...how),
    };
  };
  // the best of it as a film (somebody playing without a name has none in it either)
  const reel = (): Reel | null => {
    const clips = inOrder(highlights(tape.current.clips()), (id) => !!name[id]);
    if (!clips.length) return null;
    const d = new Date();
    const alone = solo && !players.length;
    return {
      zh,
      gel: GAME_BY_ID.limbo.gel,
      people: people.map((p, seat) => ({ id: p.id, name: alone ? "" : p.name, color: colors[p.id], seat, hair: lookOf(p.name, seat) })),
      clips,
      star,
      word: word.text,
      tag: solo ? { name: alone ? undefined : people[0].name, color: colors[people[0].id], text: record ? (zh ? "新纪录" : "New record") : zh ? `过了 ${level} 杆` : `${level} bar${level === 1 ? "" : "s"} cleared` } : { name: zh ? "林波之王" : "Limbo champion", text: markOf(board[0]) },
      angle: hourOf(level),
      level,
      day: d.toLocaleDateString(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric" }),
    };
  };
  const keep = useKeepsake({ ended: ended && !finale, poster, reel, onOpen: setKeeping, onFilm: setFilming });

  const next = phase.k === "verdict" ? alive[phase.i + 1] : undefined;
  const actions =
    phase.k === "setup" ? (
      <button type="button" className="btn btn-primary btn-lg" onClick={() => void start()}>
        <Play size={18} />
        {zh ? "放音乐，开始" : "Music on, let's go"}
      </button>
    ) : phase.k === "ready" && cur ? (
      !realBar && sensors !== "on" ? (
        // the phone is the judge: after a reload its sensor needs turning on again, from a tap
        <button type="button" className="btn btn-primary btn-lg" disabled={sensors === "asking"} onClick={() => void enableSensors()}>
          <Smartphone size={18} />
          {zh ? "开启动作感应" : "Turn on motion sensing"}
        </button>
      ) : (
        <button type="button" className={`btn btn-lg ${chest.can ? "lb-quiet" : "btn-primary"}`} onClick={() => count(false)}>
          {zh ? "准备好了" : "Ready"}
        </button>
      )
    ) : phase.k === "verdict" ? (
      <button type="button" className={`btn btn-primary btn-lg ${soon ? "lb-soon" : ""}`} style={soon ? { ["--soon" as string]: `${Math.round(soon)}ms` } : undefined} onClick={nextTurn}>
        {next ? (zh ? `下一个：${name[next]}` : `Next: ${name[next]}`) : blind ? (zh ? "看看谁差得最远" : "Who was furthest off?") : zh ? "这一杆结束" : "End of this bar"}
      </button>
    ) : phase.k === "bar" ? (
      <button type="button" className="btn btn-primary btn-lg" disabled={alive.some((id) => !passed.includes(id) && !failed.includes(id))} onClick={() => settle(failed, passed)}>
        {zh ? "放低横杆" : "Lower the bar"}
      </button>
    ) : phase.k === "end" && !finale ? (
      <>
        {keep.button}
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            setBar(classicBar());
            setLevel(0);
            setSkips(0);
            setPassed([]);
            setFailed([]);
            setAlive(people.map((p) => p.id));
            setBest0(bestHere());
            // (the fireworks were for the last one)
            setRecord(false);
            setPhase({ k: "setup" });
          }}
        >
          {zh ? "再来一局" : "Play again"}
        </button>
      </>
    ) : undefined;

  return (
    <GameShell bleed title={GAME_BY_ID.limbo.name} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} names={fewer ?? undefined} roster={{ turn: cur?.id, out: phase.k === "setup" ? [] : phase.k === "end" && phase.winner ? people.filter((p) => p.id !== phase.winner).map((p) => p.id) : people.filter((p) => !alive.includes(p.id) || (!blind && failed.includes(p.id))).map((p) => p.id) }} status={phase.k !== "setup" ? { kind: "round", current: barAt } : undefined} actions={actions}>
      <div className="lb" data-phase={phase.k} onClick={finale ? () => setFinale(false) : undefined}>
        <LimboStage
          angle={again ? again.clip.angle : up}
          level={level}
          no={barAt}
          side={again ? again.clip.side : show?.kind === "tilt" ? show.side : phase.k !== "setup" && kind === "tilt" ? bar.side : 0}
          sway={again ? undefined : sway}
          people={crew}
          shot={shot}
          word={again ? takeWord(again, name[again.clip.who], zh) : word}
          near={again ? takeLight(again).near : (reading?.near ?? 0)}
          flood={again ? takeLight(again).flood : (reading?.flood ?? 0)}
          floodTone={again ? takeLight(again).tone : reading?.tone}
          names={hanging && !again && people.length > 1 && people.length <= 9}
          celebrate={!again && (!!winner || record)}
          fire={fire}
          alone={phase.k === "count" || phase.k === "try"}
          loud={again ? 0.7 : 1}
          cut={replay.cut}
          wipe={replay.wipe}
          rest={filming}
          free={free}
          still={still}
          onPick={
            hanging
              ? (id) => {
                  const seat = people.findIndex((p) => p.id === id);
                  if (seat < 0) return;
                  keepStyle(people[seat].name, lookOf(people[seat].name, seat) + 1);
                  sfx.pluck(4 + (seat % 6), 0.7);
                  haptic(12);
                  relook((k) => k + 1);
                  if (phase.k !== "setup" || !eases) return;
                  setTapped(id);
                  // (now they've seen the switch)
                  keepEase([], false);
                }
              : undefined
          }
          onAway={() => setTapped(null)}
        />
        <div className="lb-free" ref={free} />
        {reading && <EdgeRing k={reading.round} tone={reading.roundTone} />}

        <div className="lb-foot">
          {phase.k === "setup" && (
            <>
              <div className="lb-top">
                <HowTo mode={mode} />
                {touched && <EaseCard key={touched.id} name={solo ? undefined : touched.name} color={colors[touched.id]} on={easy.includes(touched.id)} onChange={(on) => setEased([touched.id], on)} />}
              </div>
              <ModeLine
                modes={MODES}
                value={mode}
                off={solo ? ["blind"] : []}
                also={easy.length ? (easy.length > 2 ? (zh ? `${easy.length} 个人的横杆高两格` : `Two notches up for ${easy.length} people`) : `${zh ? "横杆高两格：" : "Two notches up: "}${namesOf(easy.map((id) => name[id]), zh)}`) : undefined}
                onPick={(m) => {
                  setTapped(null);
                  setMode(m);
                }}
              >
                {eases && <EasePicks people={people.map((p) => ({ id: p.id, name: p.name, color: colors[p.id], on: easy.includes(p.id) }))} onChange={(id, on) => setEased([id], on)} />}
              </ModeLine>
              {note && (
                <p className="lb-note" role="alert">
                  <Clauses>{note}</Clauses>
                </p>
              )}
            </>
          )}

          {phase.k === "ready" && cur && (
            <div className="lb-turn">
              <p className="lb-do">{spotLine(angle, solo, zh, kind) ?? (chest.can ? (zh ? "手机翻过来贴上胸口，站稳就开始" : "Turn the phone onto your chest and stand still") : zh ? "手机贴在胸口，屏幕朝外" : "Phone on your chest, screen out")}</p>
              <p className="lb-ask">{blind ? (zh ? `凭感觉仰到 ${angle}°，停住就锁定。看不到自己的角度` : `Lean to what feels like ${angle}° and hold still. You won't see your angle`) : barAsk(mine, angle, zh)}</p>
              {!realBar && (sensors === "none" || sensors === "denied") && (
                <p className="lb-note" role="alert">
                  <Clauses>{zh ? "这部手机测不了角度，玩不了这局。刷新页面再允许一次动作感应，或者退出换真杆子。" : "This phone can't measure angles, so it can't judge this game. Reload and allow motion sensing again, or leave and pick Real bar."}</Clauses>
                </p>
              )}
            </div>
          )}

          {/* (the phone reads them standing now: measure.ts `standingWatch`) */}
          {phase.k === "count" && <p className="lb-do">{zh ? "站直，手机贴好" : "Stand straight, phone on"}</p>}

          {reading && (
            <>
              <CueSign r={reading} target={blind ? undefined : moving ? follow.at : angle} band={moving ? 12 : undefined} fall={kind === "classic" ? lean.fall : moving || blind ? null : pose.fall} want={kind === "tilt" ? bar.side : undefined} steps={walking ? walk.n : undefined} />
              <StandingNote standing={stood.standing} />
            </>
          )}

          {phase.k === "bar" && (
            <ul className="lb-people">
              {alive.map((id) => {
                const st = passed.includes(id) ? "pass" : failed.includes(id) ? "fail" : "try";
                return (
                  <li key={id} className={`lb-person is-${st}`}>
                    <NameFace name={name[id]} size={36} />
                    <span className="lb-person-name">{name[id]}</span>
                    <span className="lb-judge">
                      <button type="button" className={`icon-btn ${st === "fail" ? "is-on" : ""}`} aria-label={zh ? "没过" : "Missed"} onClick={() => (setFailed((f) => [...f.filter((x) => x !== id), id]), setPassed((p) => p.filter((x) => x !== id)))}>
                        <X size={18} />
                      </button>
                      <button type="button" className={`icon-btn ${st === "pass" ? "is-on" : ""}`} aria-label={zh ? "过了" : "Made it"} onClick={() => (setPassed((p) => [...p.filter((x) => x !== id), id]), setFailed((f) => f.filter((x) => x !== id)))}>
                        <Check size={18} />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {phase.k === "end" && !finale && (
            <Standings record={record ? (zh ? "这部手机的新纪录！" : "A new record on this phone!") : null} board={board} winner={winner} name={(id) => name[id]} color={(id) => colors[id]} eased={(id) => ease.includes(id)} markOf={markOf} zh={zh} />
          )}
          {offer.length > 0 && !finale && <EaseOffer names={offer.map((id) => name[id])} on={offer.every((id) => easedHere(name[id]))} onChange={(on) => setEased(offer, on)} />}
        </div>
      </div>
      {keep.sheet}
    </GameShell>
  );
}
