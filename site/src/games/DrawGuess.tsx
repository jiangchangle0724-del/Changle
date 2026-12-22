import { Eye, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePenaltyText, useStore } from "../store";
import { Deck } from "../lib/random";
import { DRAW_WORDS, type Difficulty, type DrawWord } from "../data/drawGuess";
import { reduced } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { confetti } from "../lib/confetti";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { Cloche } from "../components/Cloche";
import { DrawingPlate, type DrawingPlateHandle } from "../components/DrawingPlate";
import { NameFace } from "../party/common";
import { LapEnd, soloAwards, type Piece, type SoloRound } from "../party/draw/LapEnd";
import type { Ink } from "../party/draw/Replay";
import { TimerArc } from "../components/TimerArc";
import { PlayerPicker } from "../components/PlayerPicker";
import { WordCards } from "../party/draw/WordCards";
import { UI } from "../i18n";
import "../styles/draw.css";

type Phase = "word" | "draw" | "who" | "result" | "lap";
const SECONDS = 60;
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
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "word");
  const [lidOpen, setLidOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [timerKey, setTimerKey] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>(saved?.scores ?? {});
  const [result, setResult] = useState<{ name: string; pts: number } | null>(null);
  // this lap's rounds, and their drawings (kept on this phone only while it's open)
  const [log, setLog] = useState<SoloRound[]>(saved?.log ?? []);
  const logRef = useRef(log);
  logRef.current = log;
  const gallery = useRef(new Map<number, Ink[]>());
  const [lapNo, setLapNo] = useState(1);
  const began = useRef(0);
  const gotAt = useRef(0);
  const keepRound = (got: string | null) => {
    if (!word || !drawer) return;
    gallery.current.set(logRef.current.length, plate.current?.ink() ?? []);
    const next = [...logRef.current, { word: { zh: word.zh, en: word.en }, drawer: drawer.id, got, ms: got && began.current ? gotAt.current - began.current : null }];
    logRef.current = next;
    setLog(next);
  };
  const plate = useRef<DrawingPlateHandle>(null);
  const who = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const turn = useTurnOrder(saved?.turn ?? 0);
  const penalty = usePenalty();
  const [played, setPlayed] = useState(!!saved);
  const word = chosen !== null ? (choices[chosen] ?? null) : null;
  // A half-drawn picture returns to the same three words behind the lid, the one picked still
  // picked, with a fresh minute. A turn that's over (someone got it, or the penalty stamp has
  // counted) returns to the next drawer's lid with three new words.
  const over = !!penalty.call || phase === "result";
  const lapOver = phase === "lap" || (over && log.length >= players.length);
  useKeepProgress<Kept>(
    {
      phase: lapOver ? "lap" : over ? "word" : phase === "draw" ? "word" : phase,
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

  // the names to pick from, and then the answer, go in above the picture: in sight, even if the
  // page was scrolled down to it
  useEffect(() => {
    if (phase === "who" || phase === "result") who.current?.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  }, [phase]);

  const startDrawing = () => {
    began.current = Date.now();
    setTimeUp(false);
    setTimerKey((k) => k + 1);
    setPhase("draw");
  };

  const reroll = () => {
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

  const nextTurn = () => {
    plate.current?.clear();
    setChoices(dealThree());
    setChosen(null);
    setRerolled(false);
    setLidOpen(false);
    setResult(null);
    turn.next();
    // everyone has drawn this lap: the lap's end, before the next drawer's lid
    if (logRef.current.length >= players.length) {
      setPhase("lap");
      if (!reduced()) window.setTimeout(() => confetti(burst.current, { x: 0.5, y: 0.2, count: 180, spread: 120, power: 18 }), 300);
    } else setPhase("word");
  };

  const anotherLap = () => {
    gallery.current.clear();
    logRef.current = [];
    setLog([]);
    setLapNo((n) => n + 1);
    setPhase("word");
  };

  const ranked = useMemo(() => players.map((p) => ({ ...p, pts: scores[p.id] ?? 0 })).sort((a, b) => b.pts - a.pts), [players, scores]);
  const worth = (d: 1 | 2 | 3) => (zh ? `${d} 分` : `${d} ${d === 1 ? "pt" : "pts"}`);

  const actions =
    phase === "word" && lidOpen ? (
      <motion.button type="button" className="btn btn-lg btn-primary" disabled={!word} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} onClick={startDrawing}>
        {word ? (zh ? "开始画" : "Start drawing") : zh ? "先挑一个词" : "Pick a word first"}
      </motion.button>
    ) : phase === "draw" && word ? (
      <>
        <button
          type="button"
          className="btn btn-lg btn-penalty"
          onClick={() => {
            keepRound(null);
            penalty.show({ who: [drawer.name], kind: "sip", note: tr(word) }, nextTurn);
          }}
        >
          {zh ? "没人猜到" : "Nobody got it"}
        </button>
        <button
          type="button"
          className="btn btn-lg btn-jade"
          onClick={() => {
            gotAt.current = Date.now();
            setPhase("who");
          }}
        >
          {zh ? "猜中了" : "Someone got it"}
        </button>
      </>
    ) : phase === "who" && word ? (
      // 猜中了 tapped by mistake: back to the same picture, the clock going on from where it stopped
      <button type="button" className="btn btn-lg btn-ghost" onClick={() => setPhase("draw")}>
        {timeUp ? (zh ? "点错了，回去" : "Oops, go back") : zh ? "点错了，接着画" : "Oops, keep drawing"}
      </button>
    ) : phase === "result" ? (
      <button type="button" className="btn btn-lg btn-primary" onClick={nextTurn}>
        {log.length >= players.length ? (zh ? "看这一圈的结果" : "See how the lap went") : nextDrawer ? (zh ? `下一位：${nextDrawer.name}` : `Next: ${nextDrawer.name}`) : zh ? "下一位" : "Next"}
      </button>
    ) : phase === "lap" ? (
      <button type="button" className="btn btn-lg btn-primary" onClick={anotherLap}>
        {zh ? "再来一圈" : "Another lap"}
      </button>
    ) : undefined;

  const rules = (
    <p>
      {zh
        ? `轮到的人掀开盖子，从三个词里挑一个（简单 1 分、中等 2 分、困难 3 分），不满意可以换一批，然后在画板上画，一分钟。画的时候不能说话不能写字。有人猜中，画的人和猜中的人都得这么多分。没人猜中，画的人${custom ? "受罚" : "喝"}。每人画一次算一圈，一圈画完看领奖台、这一圈的奖和所有的画，画可以存成图片。`
        : `The drawer lifts the lid and picks one of three words (easy 1 point, medium 2, hard 3), or asks once for three others, then draws on the board for one minute. No talking, no letters. If someone guesses it, drawer and guesser both score that much. Nobody? The drawer ${custom ? "takes the penalty" : "drinks"}. Once everyone has drawn, the lap ends with a podium, a few awards and all its drawings, which you can save as pictures.`}
    </p>
  );

  return (
    <GameShell title={UI.gameDraw} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} roster={phase === "draw" ? undefined : { turn: drawer?.id }} actions={actions}>
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      <AnimatePresence mode="wait">
        {phase === "word" && (
          <motion.div key={`word-${turn.index}`} className="card-flow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="turn-line">
              <span className="hint">{zh ? "只有" : "Only"}</span>
              <span className="turn-name">{drawer?.name}</span>
              <span className="hint">{zh ? "能看" : "may look"}</span>
            </p>
            <Cloche
              // (what it says is what a screen reader says: the same words)
              label={zh ? "点一下看词" : "Tap to see the words"}
              open={lidOpen}
              onOpen={() => {
                setLidOpen(true);
                setPlayed(true);
              }}
              minHeight={300}
            >
              <div className="draw-pick">
                <p className="hint">{zh ? "挑一个词来画" : "Pick a word to draw"}</p>
                <WordCards choices={choices} chosen={chosen} onChoose={setChosen} worth={worth} />
                {!rerolled && (
                  <button type="button" className="btn btn-ghost btn-sm draw-reroll" onClick={reroll}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {zh ? "换一批（一次）" : "Three other words (once)"}
                  </button>
                )}
              </div>
            </Cloche>
            {/* the scores so far, before the lid comes off (the top bar holds buttons only) */}
            {!lidOpen && ranked.some((p) => p.pts > 0) && (
              <ul className="score-list">
                {ranked.map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span className="tabular">{p.pts}</span>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}

        {phase !== "word" && word && (
          // one screen for drawing, for saying who got it and for the answer: the picture stays, so
          // a 猜中了 tapped by mistake goes back to it (the clock waits while the drawer picks)
          <motion.div key="draw" className="stack" style={{ gap: 12 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <TimerArc seconds={SECONDS} running={!timeUp && phase === "draw"} onEnd={() => setTimeUp(true)} size={72} resetKey={timerKey} />
              {phase !== "result" && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onPointerDown={() => setPeek(true)}
                  onPointerUp={() => setPeek(false)}
                  onPointerLeave={() => setPeek(false)}
                  onPointerCancel={() => setPeek(false)}
                >
                  <Eye size={16} />
                  {peek ? tr(word) : zh ? "按住看词" : "Hold to peek"}
                </button>
              )}
              <span className="turn-name">{drawer?.name}</span>
            </div>
            {phase === "who" && (
              <div ref={who} className="stack" style={{ gap: 14 }}>
                <p className="hint">{zh ? "谁猜中的？" : "Who guessed it?"}</p>
                <PlayerPicker
                  players={players}
                  exclude={[drawer.id]}
                  onPick={(p) => {
                    sfx.correct();
                    haptic([12, 40, 12]);
                    award([drawer.id, p.id], word.d);
                    keepRound(p.id);
                    setResult({ name: p.name, pts: word.d });
                    setPhase("result");
                    if (!reduced()) confetti(burst.current, { x: 0.5, y: 0.3, count: 160, spread: 110, power: 18 });
                  }}
                />
              </div>
            )}
            {phase === "result" && result && (
              <motion.div ref={who} className="draw-reveal" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
                <p className="hint">{zh ? "答案" : "The word was"}</p>
                <p className={`draw-reveal-word ${zh ? "zh-display" : "en-display"}`}>{tr(word)}</p>
                <p className="draw-reveal-other">{zh ? word.en : word.zh}</p>
                <p className="draw-reveal-who">
                  {zh ? `${result.name} 猜中了，${drawer?.name} 和 ${result.name} 各得 ${result.pts} 分` : `${result.name} got it: ${result.pts} ${result.pts === 1 ? "point" : "points"} each for ${drawer?.name} and ${result.name}`}
                </p>
              </motion.div>
            )}
            <DrawingPlate ref={plate} disabled={timeUp || phase !== "draw"} />
            {timeUp && phase !== "result" && <p className="hint" style={{ textAlign: "center" }}>{zh ? "时间到" : "Time's up"}</p>}
          </motion.div>
        )}
        {phase === "lap" && (
          <motion.div key="lap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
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
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
