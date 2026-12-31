import { ArrowRight, Eye, RefreshCw, SkipForward, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Cloche } from "../../../components/Cloche";
import { DrawingPlate, type DrawingPlateHandle, type Tool } from "../../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../../components/plateLabels";
import { DRAW_WORDS, type DrawWord } from "../../../data/drawGuess";
import { confetti } from "../../../lib/confetti";
import { reduced } from "../../../lib/motion";
import { haptic, sfx } from "../../../lib/sfx";
import { BACK_MS } from "../../../shared/kingPlay";
import { INK_COLORS } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { digit } from "../../draw/neon/digits";
import { CALM, type Neon } from "../../draw/neon/neon";
import { mainColor, written } from "../../draw/neon/show";
import { PadTools, Pens } from "../../draw/Pens";
import { People } from "../../draw/People";
import type { Ink } from "../../draw/Replay";
import { drawSound } from "../../draw/sound";
import { useFuse } from "../../draw/useFuse";
import { useLights } from "../../draw/useLights";
import { Wall } from "../../draw/Wall";
import { Word } from "../../draw/Word";
import { WordCards } from "../../draw/WordCards";
import { NameFace } from "../../common";
import { PlayFrame } from "./Frame";
import "../../../styles/draw.css";
import "../../../styles/draw-wall.css";

type Person = { id: string; name: string };
type Step = "word" | "count" | "draw" | "show" | "dark" | "result";
const SECONDS = 60;
const COUNT_MS = 680;
const GEL = "#ff5fa2";

/** One easy word, one medium, one hard, none of them drawn tonight already. */
const three = (had: readonly string[]): DrawWord[] =>
  ([1, 2, 3] as const).map((d) => {
    const all = DRAW_WORDS.filter((w) => w.d === d);
    const fresh = all.filter((w) => !had.includes(w.zh));
    const from = fresh.length ? fresh : all;
    return from[Math.floor(Math.random() * from.length)];
  });

/**
 * One word of 你画我猜 on one phone, for an order of the king's: the lid only the one who draws may lift, three words, a
 * minute at the wall, and whoever gets it is tapped. The game's own round (games/DrawGuess.tsx, and its parts), with
 * nobody counting points: what it costs is for the court to say.
 */
export function OneDraw({ painter, guessers, had, onDone, onStop }: { painter: Person; guessers: Person[]; /** words drawn tonight (in Chinese) */ had: readonly string[]; onDone: (r: { got: string | null; word: DrawWord; ink: readonly Ink[] }) => void; onStop: () => void }) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  const [choices, setChoices] = useState(() => three(had));
  const [chosen, setChosen] = useState<number | null>(null);
  const [rerolled, setRerolled] = useState(false);
  const [step, setStep] = useState<Step>("word");
  const [lidOpen, setLidOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [won, setWon] = useState<{ id: string; color: string } | null>(null);
  const word = chosen === null ? null : choices[chosen];

  const board = useRef<HTMLDivElement>(null);
  const pad = useRef<DrawingPlateHandle>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: true, canUndo: false });
  const lights = useLights(neon, GEL);
  const { calm } = lights;
  const drawing = step === "draw";
  const secs = useFuse(neon, { seconds: SECONDS, running: drawing && !timeUp, round, gel: GEL, onEnd: () => setTimeUp(true) });

  useEffect(() => {
    if (neon) calm();
    // (only when the wall goes up)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neon]);
  // the word cards are three signs of their own: the tube round them steps back
  useEffect(() => {
    if (!neon || step !== "word") return;
    neon.look.frame = lidOpen ? 0.1 : CALM.frame;
    neon.wake();
  }, [neon, step, lidOpen]);
  useEffect(() => {
    if (!neon || !timeUp || !drawing) return;
    Object.assign(neon.look, { fuse: 0, tip: 0 });
    neon.wake();
  }, [neon, timeUp, drawing]);

  const start = useCallback(() => {
    pad.current?.reset();
    calm();
    setTimeUp(false);
    setRound((n) => n + 1);
    drawSound.ready();
    setStep("draw");
  }, [calm]);

  // 3, 2, 1, in light, while the phone goes where everyone sees it
  useEffect(() => {
    if (step !== "count") return;
    let timer = 0;
    const say = (n: number) => {
      if (!n) return start();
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
  }, [step, neon, start]);

  const got = (id: string) => {
    if (!word || !drawing) return;
    pad.current?.lift();
    haptic([12, 40, 12]);
    const lines = pad.current?.ink() ?? [];
    const color = mainColor(lines, GEL);
    setWon({ id, color });
    setStep("show");
    lights.on(lines, color, () => {
      setStep("result");
      if (!neon && !reduced()) confetti(burst.current, { x: 0.5, y: 0.3, count: 160, spread: 110, power: 18 });
    });
  };
  /** The wrong face: the same drawing goes on from where the clock stood. */
  const oops = () => {
    setWon(null);
    calm();
    neon?.set(pad.current?.ink() ?? []);
    setStep("draw");
  };
  const done = useRef(false);
  const finish = (id: string | null) => {
    if (done.current || !word) return;
    done.current = true;
    onDone({ got: id, word, ink: pad.current?.ink() ?? [] });
  };
  const nobody = () => {
    if (!word || !drawing) return;
    pad.current?.lift();
    setStep("dark");
    lights.off(pad.current?.ink() ?? [], () => finish(null));
  };
  // a good look at it, and then back
  const go = useRef(finish);
  go.current = finish;
  useEffect(() => {
    if (step !== "result" || !won) return;
    const id = window.setTimeout(() => go.current(won.id), BACK_MS);
    return () => window.clearTimeout(id);
  }, [step, won]);

  const name = (id: string) => guessers.find((p) => p.id === id)?.name ?? "";
  const tip = zh ? "画吧！不能写字，不能说话" : "Draw! No letters, no talking";
  return (
    <PlayFrame game="draw" onStop={onStop}>
      <Wall at={board} onNeon={setNeon} quiet={step === "word" || step === "result"} />
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      <div className="dg" data-phase={step} data-up={timeUp ? "" : undefined} style={won ? ({ "--ink": won.color } as CSSProperties) : undefined}>
        <div className="dg-top" key={step === "word" ? `word-${lidOpen}` : step}>
          {step === "word" &&
            (lidOpen ? (
              <p className="dg-line">{zh ? "点一个词，马上开始" : "Tap a word to start"}</p>
            ) : (
              <p className="dg-line">
                {zh ? "手机给" : "Hand it to"} <b>{painter.name}</b>
                {zh ? "，只有他能看" : ", for their eyes only"}
              </p>
            ))}
          {step === "count" && <p className="dg-line">{zh ? "手机放中间，大家都看得到" : "Put it where everyone can see"}</p>}
          {drawing && word && (
            <>
              <button type="button" className="dg-peek" aria-label={zh ? "按住看词" : "Hold to see the word"} onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} onPointerCancel={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()}>
                {peek ? (
                  <Word text={tr(word)} most={9} />
                ) : (
                  <>
                    <Eye size={18} aria-hidden="true" />
                    <span>{zh ? "按住看词" : "See word"}</span>
                  </>
                )}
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
          {step === "result" && word && (
            <p className="dg-answer" lang={zh ? "zh-CN" : "en"}>
              <Word as="b" text={tr(word)} most={13} className={zh ? "zh-display" : "en-display"} />
              <small lang={zh ? "en" : "zh-CN"}>{zh ? word.en : word.zh}</small>
            </p>
          )}
        </div>

        <div className="dg-stage">
          <div ref={board} className="dg-board">
            <DrawingPlate ref={pad} neon={neon} tool={tool} disabled={!drawing || timeUp} label={tr(PLATE_LABELS.board)} onChange={setInkNow} />
            {step === "word" && (
              <Cloche label={zh ? "点一下看词" : "Tap to see the words"} open={lidOpen} onOpen={() => setLidOpen(true)} minHeight={0}>
                <WordCards
                  choices={choices}
                  chosen={chosen}
                  onChoose={(k) => {
                    sfx.pop();
                    haptic(10);
                    setChosen(k);
                    setStep("count");
                  }}
                />
              </Cloche>
            )}
            {step === "count" && <button type="button" className="dg-skip" onClick={start} aria-label={zh ? "马上开始" : "Start now"} />}
            {step === "count" && !neon && (
              <span className="dg-digit" key={count} aria-hidden="true">
                {count}
              </span>
            )}
            {drawing && inkNow.empty && !timeUp && <p className="dg-tip">{tip}</p>}
            {drawing && !timeUp && secs <= 10 && (
              <span className="dg-last" key={secs} aria-hidden="true">
                {secs}
              </span>
            )}
            {step === "show" && <button type="button" className="dg-skip" onClick={lights.skip} aria-label={zh ? "跳过" : "Skip"} />}
          </div>
        </div>

        <div className="dg-rack" key={`rack-${step === "word" ? `word-${lidOpen}` : drawing ? `draw-${timeUp}` : step}`}>
          {step === "word" && lidOpen && !rerolled && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                sfx.shuffle();
                setChoices(three([...had, ...choices.map((c) => c.zh)]));
                setRerolled(true);
              }}
            >
              <RefreshCw size={18} aria-hidden="true" />
              {zh ? "换三个（一次）" : "Three others (once)"}
            </button>
          )}
          {step === "count" && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                calm();
                neon?.set([]);
                setStep("word");
              }}
            >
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
          {step === "result" && won && (
            <>
              <button type="button" className="btn btn-ghost dg-oops" onClick={oops}>
                <Undo2 size={18} aria-hidden="true" />
                {zh ? "点错了" : "Oops"}
              </button>
              <button type="button" className="btn btn-lg btn-primary is-timed" style={{ "--next": `${BACK_MS}ms` } as CSSProperties} onClick={() => finish(won.id)}>
                {zh ? "回大殿" : "Back to the court"}
                <ArrowRight size={20} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <People
          seats={[painter, ...guessers].map((p) => ({ id: p.id, name: p.name, pts: 0, face: (size: number) => <NameFace name={p.name} size={size} />, done: (step === "result" || step === "show") && won?.id === p.id }))}
          drawer={painter.id}
          onPick={drawing ? got : undefined}
          says={drawing ? (timeUp ? (zh ? "谁猜中了？点一下" : "Who got it? Tap them") : zh ? "谁猜中，就点谁" : "Tap whoever gets it") : ""}
          points={false}
        />
        <p className="ui-visually-hidden" aria-live="polite">
          {step === "result" && won && word ? (zh ? `答案是${word.zh}。${name(won.id)} 猜中了` : `The word was ${word.en}. ${name(won.id)} got it`) : ""}
        </p>
      </div>
    </PlayFrame>
  );
}
