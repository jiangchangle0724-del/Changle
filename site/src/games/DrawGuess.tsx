import { ArrowRight, Eye, RefreshCw, SkipForward, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { usePenaltyText, useStore } from "../store";
import { Deck } from "../lib/random";
import { DRAW_WORDS, type Difficulty, type DrawWord } from "../data/drawGuess";
import { reduced, setLight } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { confetti } from "../lib/confetti";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { Cloche } from "../components/Cloche";
import { DrawingPlate, type DrawingPlateHandle, type Tool } from "../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../components/plateLabels";
import { INK_COLORS } from "../shared/protocol";
import { NameFace } from "../party/common";
import { LapEnd, soloAwards, type Piece, type SoloRound } from "../party/draw/LapEnd";
import { digit } from "../party/draw/neon/digits";
import { CALM, type Neon } from "../party/draw/neon/neon";
import { FULL_MS, lightsOff, lightsOn, lit, mainColor, written } from "../party/draw/neon/show";
import { PadTools, Pens } from "../party/draw/Pens";
import { People } from "../party/draw/People";
import type { Ink } from "../party/draw/Replay";
import { drawSound } from "../party/draw/sound";
import { tuneOf } from "../party/draw/tune";
import { useFuse } from "../party/draw/useFuse";
import { Wall } from "../party/draw/Wall";
import { WordCards } from "../party/draw/WordCards";
import { UI } from "../i18n";
import "../styles/draw.css";
import "../styles/draw-wall.css";

/**
 * 你画我猜 on one phone. A round never leaves its place: the wall, the board on it, the row under the
 * board and the people along the bottom stay where they are; only what is on them changes.
 *
 *   word    the lid is on; lifted, three words to pick from (a tap on one starts the round)
 *   count   3, 2, 1 in light, while the phone goes where everyone sees it
 *   draw    a minute, burning down round the board; whoever guessed it is tapped in the row of people
 *   show    somebody got it: the lights go, then run through the drawing to its tune
 *   dark    nobody did: the sign shorts out, and the penalty lands
 *   result  the word in light, the points, who draws next
 *   lap     everyone has drawn once
 */
type Phase = "word" | "count" | "draw" | "show" | "dark" | "result" | "lap";
const SECONDS = 60;
const COUNT_MS = 680;
const GEL = "#ff5fa2";

type Kept = {
  phase: Phase;
  /** the three words behind the lid (none: deal three on the way back in) and which one is picked */
  choices: DrawWord[];
  chosen: number | null;
  rerolled: boolean;
  scores: Record<string, number>;
  turn: number;
  cards: Record<Difficulty, number[]>;
  /** this lap's rounds so far (everyone draws once a lap) */
  log?: SoloRound[];
};

export function DrawGuess({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="draw" version={2}>
      {(saved) => <DrawGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function DrawGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, tr, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const [firstDecks] = useState(() => {
    const decks = {
      1: new Deck(DRAW_WORDS.filter((w) => w.d === 1)),
      2: new Deck(DRAW_WORDS.filter((w) => w.d === 2)),
      3: new Deck(DRAW_WORDS.filter((w) => w.d === 3)),
    };
    if (saved) for (const d of [1, 2, 3] as Difficulty[]) decks[d].restore(saved.cards[d]);
    return decks;
  });
  const decks = useRef(firstDecks);
  // one easy word, one medium, one hard
  const dealThree = () => ([1, 2, 3] as Difficulty[]).map((d) => decks.current[d].draw().card);
  const [choices, setChoices] = useState<DrawWord[]>(() => (saved?.choices?.length === 3 ? saved.choices : dealThree()));
  const [chosen, setChosen] = useState<number | null>(saved?.choices?.length === 3 ? saved.chosen : null);
  const [rerolled, setRerolled] = useState(saved?.rerolled ?? false);
  const [phase, setPhase] = useState<Phase>(saved?.phase === "lap" ? "lap" : "word");
  const [lidOpen, setLidOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>(saved?.scores ?? {});
  /** who got it and what it was worth to the two of them */
  const [won, setWon] = useState<{ by: string; id: string; pts: number; color: string } | null>(null);
  // this lap's rounds, and their drawings (kept on this phone only while it's open)
  const [log, setLog] = useState<SoloRound[]>(saved?.log ?? []);
  const logRef = useRef(log);
  logRef.current = log;
  const gallery = useRef(new Map<number, readonly Ink[]>());
  const [lapNo, setLapNo] = useState(1);
  const began = useRef(0);
  const turn = useTurnOrder(saved?.turn ?? 0);
  const penalty = usePenalty();
  const [played, setPlayed] = useState(!!saved);
  const word = chosen !== null ? (choices[chosen] ?? null) : null;

  // the wall, the board on it, and what is in the drawer's hand
  const board = useRef<HTMLDivElement>(null);
  const pad = useRef<DrawingPlateHandle>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: true, canUndo: false });
  const stopTune = useRef<(chord: boolean) => void>(() => {});
  const fullOn = useRef<() => void>(() => {});

  const drawing = phase === "draw";
  const secs = useFuse(neon, { seconds: SECONDS, running: drawing && !timeUp, round, gel: GEL, onEnd: () => setTimeUp(true) });

  // A half-drawn picture returns to the same three words behind the lid, the one picked still
  // picked, with a fresh minute. A turn that's over (someone got it, or nobody did) returns to the
  // next drawer's lid with three new words.
  const over = !!penalty.call || phase === "show" || phase === "dark" || phase === "result";
  const lapOver = phase === "lap" || (over && log.length >= players.length);
  useKeepProgress<Kept>(
    {
      phase: lapOver ? "lap" : "word",
      choices: over ? [] : choices,
      chosen: over ? null : chosen,
      rerolled: over ? false : rerolled,
      scores,
      turn: over ? (turn.index + 1) % Math.max(1, players.length) : turn.index,
      cards: { 1: decks.current[1].keep(), 2: decks.current[2].keep(), 3: decks.current[3].keep() },
      log,
    },
    played,
  );

  const drawer = turn.current;
  const nextDrawer = players.length ? players[(turn.index + 1) % players.length] : null;

  /** The wall as it is between rounds: nothing on it, the tube round the board glowing. */
  const calm = useCallback(() => {
    setLight(GEL);
    if (!neon) return;
    neon.tick = null;
    Object.assign(neon.look, CALM, { gel: GEL, frameColor: GEL });
    neon.wake();
  }, [neon]);
  useEffect(() => {
    if (!neon) return;
    calm();
    if (phase === "lap") {
      neon.look.frame = -1;
      neon.look.gelLight = 0.09;
    }
    // (only when the wall goes up)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neon]);
  useEffect(() => () => stopTune.current(false), []);
  // the word cards are three signs of their own: the tube round them steps back
  useEffect(() => {
    if (!neon || phase !== "word") return;
    neon.look.frame = lidOpen ? 0.1 : CALM.frame;
    neon.wake();
  }, [neon, phase, lidOpen]);
  // time's up (or called off early): the fuse has burnt down
  useEffect(() => {
    if (!neon || !timeUp || phase !== "draw") return;
    Object.assign(neon.look, { fuse: 0, tip: 0 });
    neon.wake();
  }, [neon, timeUp, phase]);
  // the board is as big held upright as it is sideways: no card that says to turn the phone
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.portrait = "";
    return () => {
      delete html.dataset.portrait;
    };
  }, []);

  /* ------------------------------------------------------------ a round, step by step */

  const choose = (k: number) => {
    sfx.pop();
    haptic(10);
    setChosen(k);
    setPhase("count");
  };

  const startDrawing = useCallback(() => {
    pad.current?.reset();
    calm();
    began.current = Date.now();
    setTimeUp(false);
    setRound((n) => n + 1);
    drawSound.ready();
    setPhase("draw");
  }, [calm]);

  // 3, 2, 1
  useEffect(() => {
    if (phase !== "count") return;
    let timer = 0;
    const say = (n: number) => {
      if (!n) {
        startDrawing();
        return;
      }
      setCount(n);
      sfx.countdown(n);
      if (neon) {
        neon.set(digit(n as 1 | 2 | 3, GEL), true);
        const t0 = performance.now();
        const still = reduced();
        neon.tick = (now) => {
          Object.assign(neon.look, still ? { lit: 1.2, head: -1, gain: 0, ahead: 1, behind: 1 } : written(now - t0, COUNT_MS), { frame: 0.12 });
          return !still && now - t0 < COUNT_MS;
        };
        neon.wake(COUNT_MS + 60);
      }
      timer = window.setTimeout(() => say(n - 1), COUNT_MS);
    };
    say(3);
    return () => window.clearTimeout(timer);
  }, [phase, neon, startDrawing]);

  /** The wrong word tapped: back to the three, while it is still counting. */
  const pickAgain = () => {
    calm();
    neon?.set([]);
    setPhase("word");
  };

  const reroll = () => {
    sfx.shuffle();
    setChoices(dealThree());
    setChosen(null);
    setRerolled(true);
  };

  const award = (ids: string[], pts: number) =>
    setScores((s) => {
      const n = { ...s };
      for (const id of ids) n[id] = (n[id] ?? 0) + pts;
      return n;
    });

  const keepRound = (got: string | null) => {
    if (!word || !drawer) return;
    gallery.current.set(logRef.current.length, pad.current?.ink() ?? []);
    const next = [...logRef.current, { word: { zh: word.zh, en: word.en }, drawer: drawer.id, got, ms: got && began.current ? Date.now() - began.current : null }];
    logRef.current = next;
    setLog(next);
  };

  /** Somebody got it: the lights go out, and come back running through the drawing. */
  const got = (id: string) => {
    if (!word || !drawer || phase !== "draw") return;
    const by = players.find((p) => p.id === id);
    if (!by) return;
    pad.current?.lift();
    haptic([12, 40, 12]);
    const lines = pad.current?.ink() ?? [];
    const color = mainColor(lines, GEL);
    award([drawer.id, id], word.d);
    keepRound(id);
    setWon({ by: by.name, id, pts: word.d, color });
    setPhase("show");
    let done = false;
    fullOn.current = () => {
      if (done) return;
      done = true;
      setLight(color, 0.5);
      haptic([18, 30, 40]);
      setPhase("result");
      if (!neon) {
        if (!reduced()) confetti(burst.current, { x: 0.5, y: 0.3, count: 160, spread: 110, power: 18 });
        return;
      }
      if (reduced()) return;
      // sparks off the whole sign
      const drawn = lines.filter((l) => l.p.length >= 2);
      for (let i = 0; i < 46 && drawn.length; i++) {
        const l = drawn[Math.floor(Math.random() * drawn.length)];
        const k = Math.floor((Math.random() * l.p.length) / 2) * 2;
        neon.spark({ x: l.p[k], y: l.p[k + 1], vx: (Math.random() - 0.5) * 320, vy: -60 - Math.random() * 260, life: 0.7 + Math.random() * 0.9, size: 1.1 + Math.random() * 0.8, bright: 1.2, color: l.c.startsWith("#") ? l.c : color, board: true });
      }
    };
    if (!neon || reduced()) {
      sfx.correct();
      if (neon) {
        neon.tick = null;
        Object.assign(neon.look, lit(color));
        neon.wake();
      }
      window.setTimeout(() => fullOn.current(), 120);
      return;
    }
    neon.set(lines, true);
    stopTune.current = drawSound.tune(tuneOf(lines));
    const t0 = performance.now();
    neon.tick = (now) => {
      const ms = now - t0;
      const { look, going } = lightsOn(ms, color);
      Object.assign(neon.look, look);
      if (ms >= FULL_MS) fullOn.current();
      return going;
    };
    neon.wake();
  };

  /** A tap during the show: straight to its end. */
  const skip = () => {
    if (phase !== "show" || !won) return;
    stopTune.current(true);
    if (neon) {
      neon.tick = null;
      Object.assign(neon.look, lit(won.color));
      neon.wake(1600);
    }
    fullOn.current();
  };

  /** The wrong face: the points go back, and the same drawing goes on from where the clock stood. */
  const oops = () => {
    if (!won || !drawer || phase !== "result") return;
    stopTune.current(false);
    award([drawer.id, won.id], -won.pts);
    logRef.current = logRef.current.slice(0, -1);
    setLog(logRef.current);
    gallery.current.delete(logRef.current.length);
    setWon(null);
    calm();
    neon?.set(pad.current?.ink() ?? []);
    setPhase("draw");
  };

  /** Nobody got it: the sign shorts out, then the penalty. */
  const nobody = () => {
    if (!word || !drawer || phase !== "draw") return;
    pad.current?.lift();
    keepRound(null);
    setPhase("dark");
    const land = () => penalty.show({ who: [drawer.name], kind: "sip", note: tr(word) }, nextTurn);
    if (!neon || reduced()) {
      land();
      return;
    }
    drawSound.short();
    const t0 = performance.now();
    let popped = false;
    let landed = false;
    neon.tick = (now) => {
      const { look, going, pop } = lightsOff(now - t0);
      Object.assign(neon.look, look);
      if (pop && !popped) {
        popped = true;
        haptic([40, 30, 80]);
        const lines = pad.current?.ink().filter((l) => l.p.length >= 2) ?? [];
        for (let i = 0; i < 26; i++) {
          const l = lines[Math.floor(Math.random() * lines.length)];
          const k = l ? Math.floor((Math.random() * l.p.length) / 2) * 2 : 0;
          neon.spark({ x: l ? l.p[k] : Math.random(), y: l ? l.p[k + 1] : 0, vx: (Math.random() - 0.5) * 260, vy: -20 - Math.random() * 160, life: 0.5 + Math.random() * 0.8, bright: 1.4, board: true });
        }
      }
      if (!going && !landed) {
        landed = true;
        land();
      }
      return going;
    };
    neon.wake();
  };

  const nextTurn = () => {
    stopTune.current(false);
    pad.current?.reset();
    calm();
    setChoices(dealThree());
    setChosen(null);
    setRerolled(false);
    setLidOpen(false);
    setWon(null);
    setTimeUp(false);
    turn.next();
    // everyone has drawn this lap: the lap's end, before the next drawer's lid
    if (logRef.current.length >= players.length) {
      setPhase("lap");
      if (neon) Object.assign(neon.look, { frame: -1, gelLight: 0.09 });
      if (!reduced()) window.setTimeout(() => confetti(burst.current, { x: 0.5, y: 0.2, count: 180, spread: 120, power: 18 }), 300);
    } else setPhase("word");
  };

  const anotherLap = () => {
    gallery.current.clear();
    logRef.current = [];
    setLog([]);
    setLapNo((n) => n + 1);
    calm();
    setPhase("word");
  };

  /* ------------------------------------------------------------ the screen */

  const ranked = useMemo(() => players.map((p) => ({ ...p, pts: scores[p.id] ?? 0 })).sort((a, b) => b.pts - a.pts), [players, scores]);
  const worth = (d: 1 | 2 | 3) => (zh ? `${d} 分` : `${d} ${d === 1 ? "pt" : "pts"}`);
  // on an empty board, the first three times: the one rule, and two things a finger can do here
  const tip = lapNo === 1 && log.length < 3 ? [zh ? "画吧！不能写字，不能说话" : "Draw! No letters, no talking", zh ? "画完一笔停住不动，它会自己变直、变圆" : "Hold still at the end of a line: it turns straight, or round", zh ? "两根手指一起点一下，撤销一笔" : "Tap with two fingers to undo"][log.length] : null;
  const lapDone = log.length >= players.length;

  const rules = (
    <p>
      {zh
        ? `轮到的人掀开盖子，从三个词里点一个（简单 1 分、中等 2 分、困难 3 分），不满意可以换一批。3、2、1 以后开始画，一分钟，烧着的灯管就是时间。画的时候不能说话不能写字。谁猜中就点谁，画的人和猜中的人都得这么多分。没人猜中，画的人${custom ? "受罚" : "喝"}。画歪了不要紧：画完一笔手指停住不动，它会自己变直、变圆；两根手指一起点一下是撤销。每人画一次算一圈，一圈画完看领奖台、这一圈的奖和所有的画，画可以存成图片。`
        : `The drawer lifts the lid and taps one of three words (easy 1 point, medium 2, hard 3), or asks once for three others. After 3, 2, 1 there is one minute: the tube round the board is the clock. No talking, no letters. Tap whoever guesses it: drawer and guesser both score that much. Nobody? The drawer ${custom ? "takes the penalty" : "drinks"}. Can't draw? Hold still at the end of a line and it turns into a true line, circle or shape; two fingers tapped together undo. Once everyone has drawn, the lap ends with a podium, a few awards and all its drawings, which you can save as pictures.`}
    </p>
  );

  const seats = players.map((p) => ({
    id: p.id,
    name: p.name,
    // (the points land when the sign comes on, not when the face is tapped)
    pts: (scores[p.id] ?? 0) - (phase === "show" && won && (p.id === won.id || p.id === drawer?.id) ? won.pts : 0),
    face: (size: number) => <NameFace name={p.name} size={size} />,
  }));

  if (phase === "lap")
    return (
      <GameShell
        title={UI.gameDraw}
        rules={rules}
        onBack={onBack}
        penalty={penalty.call}
        onPenaltyDone={penalty.done}
        roster={{ turn: drawer?.id }}
        actions={
          <button type="button" className="btn btn-lg btn-primary" onClick={anotherLap}>
            {zh ? "再来一圈" : "Another lap"}
          </button>
        }
      >
        <Wall at={board} onNeon={setNeon} />
        <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
        <LapEnd
          zh={zh}
          lap={lapNo}
          top={ranked.filter((p) => p.pts > 0).map((p) => ({ ...p, face: <NameFace name={p.name} size={52} /> }))}
          awards={soloAwards(
            log,
            players.map((p) => p.id),
          ).map((a) => ({ a, who: players.find((p) => p.id === a.pid)?.name ?? "" }))}
          pieces={log.map(
            (r, i): Piece => ({
              key: `${i}`,
              ink: gallery.current.get(i) ?? null,
              word: r.word,
              by: players.find((p) => p.id === r.drawer)?.name ?? "",
              got: r.got ? [players.find((p) => p.id === r.got)?.name ?? ""] : [],
            }),
          )}
          actions={null}
        />
      </GameShell>
    );

  return (
    <GameShell title={UI.gameDraw} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} roster={{ turn: drawer?.id, hidden: true }}>
      <Wall at={board} onNeon={setNeon} />
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      <div className="dg" data-phase={phase} data-up={timeUp ? "" : undefined} style={won ? ({ "--ink": won.color } as CSSProperties) : undefined}>
        {/* one line above the board: whose word it is, then the clock and the tools, then the answer */}
        <div className="dg-top" key={phase === "word" ? `word-${lidOpen}` : phase}>
          {phase === "word" &&
            (lidOpen ? (
              <p className="dg-line">{zh ? "点一个词，马上开始" : "Tap a word to start"}</p>
            ) : (
              <p className="dg-line">
                {zh ? "只有" : "Only"} <b>{drawer?.name}</b> {zh ? "能看" : "may look"}
              </p>
            ))}
          {phase === "count" && <p className="dg-line">{zh ? "手机放中间，大家都看得到" : "Put it where everyone can see"}</p>}
          {drawing && word && (
            <>
              <button
                type="button"
                className="dg-peek"
                aria-label={zh ? "按住看词" : "Hold to see the word"}
                onPointerDown={() => setPeek(true)}
                onPointerUp={() => setPeek(false)}
                onPointerLeave={() => setPeek(false)}
                onPointerCancel={() => setPeek(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                <Eye size={18} aria-hidden="true" />
                <span>{peek ? tr(word) : zh ? "按住看词" : "See word"}</span>
              </button>
              {timeUp ? (
                <strong className="dg-up">{zh ? "时间到" : "Time's up"}</strong>
              ) : (
                <button type="button" className="dg-clock tabular" data-last={secs <= 10 ? "" : undefined} onClick={() => setTimeUp(true)} aria-label={zh ? `还剩 ${secs} 秒，点一下提前结束` : `${secs} seconds left. Tap to end now`}>
                  {secs}
                  <SkipForward size={14} aria-hidden="true" />
                </button>
              )}
              {timeUp ? (
                // (called off by a tap on the clock: the rest of the minute is still there)
                secs > 0 && (
                  <button type="button" className="dg-peek" onClick={() => setTimeUp(false)}>
                    <Undo2 size={16} aria-hidden="true" />
                    <span>{zh ? "接着画" : "Go on"}</span>
                  </button>
                )
              ) : (
                <PadTools tool={tool} onTool={setTool} canUndo={inkNow.canUndo} empty={inkNow.empty} onUndo={() => pad.current?.undo()} onWipe={() => pad.current?.wipe()} />
              )}
            </>
          )}
          {phase === "result" && word && (
            <p className="dg-answer" lang={zh ? "zh-CN" : "en"}>
              <b className={zh ? "zh-display" : "en-display"}>{tr(word)}</b>
              <small lang={zh ? "en" : "zh-CN"}>{zh ? word.en : word.zh}</small>
            </p>
          )}
        </div>

        <div className="dg-stage">
          <div ref={board} className="dg-board">
            <DrawingPlate ref={pad} neon={neon} tool={tool} disabled={!drawing || timeUp} label={tr(PLATE_LABELS.board)} onChange={setInkNow} />
            {phase === "word" && (
              <Cloche
                key={turn.index}
                // (what it says is what a screen reader says: the same words)
                label={zh ? "点一下看词" : "Tap to see the words"}
                open={lidOpen}
                onOpen={() => {
                  setLidOpen(true);
                  setPlayed(true);
                }}
                minHeight={0}
              >
                <WordCards choices={choices} chosen={chosen} onChoose={choose} worth={worth} />
              </Cloche>
            )}
            {phase === "count" && <button type="button" className="dg-skip" onClick={startDrawing} aria-label={zh ? "马上开始" : "Start now"} />}
            {phase === "count" && !neon && (
              <span className="dg-digit" key={count} aria-hidden="true">
                {count}
              </span>
            )}
            {drawing && tip && inkNow.empty && !timeUp && <p className="dg-tip">{tip}</p>}
            {drawing && !timeUp && secs <= 10 && (
              <span className="dg-last" key={secs} aria-hidden="true">
                {secs}
              </span>
            )}
            {phase === "show" && <button type="button" className="dg-skip" onClick={skip} aria-label={zh ? "跳过" : "Skip"} />}
          </div>
        </div>

        {/* one row under it: the pens, or the one thing to press now */}
        <div className="dg-rack" key={`rack-${phase === "word" ? `word-${lidOpen}` : drawing ? `draw-${timeUp}` : phase}`}>
          {phase === "word" && lidOpen && !rerolled && (
            <button type="button" className="btn btn-ghost" onClick={reroll}>
              <RefreshCw size={18} aria-hidden="true" />
              {zh ? "换三个（一次）" : "Three others (once)"}
            </button>
          )}
          {phase === "count" && (
            <button type="button" className="btn btn-ghost" onClick={pickAgain}>
              <Undo2 size={18} aria-hidden="true" />
              {zh ? "重新挑" : "Pick again"}
            </button>
          )}
          {drawing && !timeUp && <Pens tool={tool} onTool={setTool} />}
          {drawing && timeUp && (
            <button type="button" className="btn btn-lg dg-nobody" onClick={nobody}>
              {zh ? "没人猜到" : "Nobody got it"}
            </button>
          )}
          {phase === "result" && (
            <>
              <button type="button" className="btn btn-ghost dg-oops" onClick={oops}>
                <Undo2 size={18} aria-hidden="true" />
                {zh ? "点错了" : "Oops"}
              </button>
              <button type="button" className="btn btn-lg btn-primary" onClick={nextTurn}>
                {lapDone ? (zh ? "看这一圈的结果" : "See the lap") : nextDrawer ? (zh ? `下一位：${nextDrawer.name}` : `Next: ${nextDrawer.name}`) : zh ? "下一位" : "Next"}
                <ArrowRight size={20} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <People
          seats={seats}
          drawer={drawer?.id}
          gain={phase === "result" && won && drawer ? { ids: [drawer.id, won.id], pts: won.pts } : null}
          onPick={drawing ? got : undefined}
          says={drawing ? (timeUp ? (zh ? "谁猜中了？点一下" : "Who got it? Tap them") : zh ? "谁猜中，就点谁" : "Tap whoever gets it") : undefined}
        />
        <p className="ui-visually-hidden" aria-live="polite">
          {phase === "result" && won && word ? (zh ? `答案是${word.zh}。${won.by} 猜中了，${drawer?.name} 和 ${won.by} 各得 ${won.pts} 分` : `The word was ${word.en}. ${won.by} got it: ${won.pts} each for ${drawer?.name} and ${won.by}`) : ""}
        </p>
      </div>
    </GameShell>
  );
}
