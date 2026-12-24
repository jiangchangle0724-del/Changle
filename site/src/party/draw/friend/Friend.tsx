import { ArrowUpRight, Check, Copy, Delete, Eye, Lightbulb, Pencil, Play, RefreshCw, RotateCcw, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { DrawingPlate, type DrawingPlateHandle, type Tool, type Wire } from "../../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../../components/plateLabels";
import { DRAW_WORDS } from "../../../data/drawGuess";
import { KIND_NAMES, kindOf } from "../../../data/drawKinds";
import { GameRun } from "../../../games/GameRun";
import { GameShell } from "../../../games/GameShell";
import { UI } from "../../../i18n";
import { confetti } from "../../../lib/confetti";
import { reduced } from "../../../lib/motion";
import { haptic, sfx } from "../../../lib/sfx";
import { track } from "../../../lib/track";
import { readdress } from "../../../router";
import { INK_COLORS } from "../../../shared/protocol";
import { inWeChat } from "../../../split/share";
import { useStore } from "../../../store";
import { asking } from "../neon/digits";
import type { Neon } from "../neon/neon";
import { lit, mainColor } from "../neon/show";
import { PadTools, Pens } from "../Pens";
import type { Ink } from "../Replay";
import { resting } from "../signs";
import { Slots } from "../Slots";
import { drawSound } from "../sound";
import { useLights } from "../useLights";
import { Wall } from "../Wall";
import { wide, Word } from "../Word";
import { WordCards } from "../WordCards";
import { dropDraft, firstTime, isMine, keepDraft, readDraft, rememberSent, sentWord } from "./kept";
import { Light, type LightHandle } from "./Light";
import { costOf, linkOf, MOST, nameOf, read, wordOf, write, type Answer, type WordAt } from "./link";
import { give, hintsFor, isEmpty, isFull, judge, linesIn, noTry, piecesOf, put, takeBack, threeWords, wentWords, zhLetters, type Went } from "./rules";
import { COUNTED, send, wordsFor, type Sending } from "./send";
import "../../../styles/draw.css";
import "../../../styles/draw-wall.css";
import "../../../styles/draw-friend.css";

const GEL = "#ff5fa2";
const RED = "#ff4453";
const HERE = "/g/draw-and-guess/guess";
/** a wrong guess hangs there this long (ms) */
const NO_MS = 640;
/** the light in the tube round the board: what a drawing may take of its link */
const TUBE = MOST - 60;

/**
 * 画给朋友猜 (你画我猜, one person at a time). The way there: a word, a drawing with no clock on it, and it is a
 * link. The way back: a friend opens it, watches it light up line by line and taps the letters; then draws one
 * back, and what comes back says on which line this one was guessed. No server: the link is the drawing (link.ts).
 *
 *   open    a friend's drawing, not begun: a question mark on the wall (the tap is what lets sound play)
 *   watch   it lights up, and the letters are there from the start
 *   show    the lights: it was guessed, or given up
 *   answer  what it was and how it went; draw one back
 *   pick    three words
 *   draw    no clock: the tube round the board is the ink, and gets shorter
 *   ready   it hangs there lit: send it
 *   bad     a link that lost a part of itself
 */
type Phase = "open" | "watch" | "show" | "answer" | "pick" | "draw" | "ready" | "bad";

export function Friend({ code, onBack }: { code?: string; onBack: () => void }) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";

  /** the drawing that was opened, and whether this phone made it */
  const [got] = useState(() => (code ? read(code) : null));
  const [own] = useState(() => !!code && !!got && isMine(code));
  const [draft] = useState(() => (code ? null : readDraft()));
  const [phase, setPhase] = useState<Phase>(code ? (!got ? "bad" : own ? "ready" : "open") : draft ? "draw" : "pick");

  const board = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const lights = useLights(neon, GEL);
  const { calm } = lights;

  const state = useRef({ phase, zh });
  state.current = { phase, zh };

  // the board is as big held upright as it is sideways: no card that says to turn the phone
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.portrait = "";
    return () => {
      delete html.dataset.portrait;
    };
  }, []);

  /** The lights go on over a drawing; `then` once the sign is lit. */
  const lightUp = (lines: readonly Ink[], then?: () => void) => {
    lights.hush();
    lights.on(lines, mainColor(lines, GEL), () => {
      then?.();
      if (then && !neon && !reduced()) confetti(burst.current, { x: 0.5, y: 0.3, count: 140, spread: 110, power: 17 });
    });
  };

  /* ------------------------------------------------------------ a friend's drawing */

  const light = useRef<LightHandle>(null);
  const word = got ? wordOf(got.word) : null;
  const pieces = useMemo(() => (got && code ? piecesOf(wordOf(got.word), zh, nameOf(code)) : { all: [], right: [] }), [got, code, zh]);
  const [guess, setGuess] = useState(() => noTry(pieces.right.length));
  useEffect(() => setGuess(noTry(pieces.right.length)), [pieces]);
  /** that one was wrong: it shakes, and then only what was right stays */
  const [no, setNo] = useState<{ key: number; text: string; found: number } | null>(null);
  const [tries, setTries] = useState(0);
  const [hints, setHints] = useState(0);
  const [begun, setBegun] = useState(0);
  const [whole, setWhole] = useState(false);
  const [went, setWent] = useState<Went>({ at: 0, late: true, tries: 0 });
  const last = got ? linesIn(got.lines) : 0;
  const now = got ? linesIn(got.lines, begun) : 0;
  /** where the drawing was when the first letter of this try was tapped */
  const from = useRef({ at: 1, late: false });
  /** what this phone drew that this is an answer to, if it did */
  const [about] = useState(() => (own ? null : sentWord(got?.answer)));

  // before it begins: a question mark with a bad contact
  useEffect(() => {
    if (!neon || (phase !== "open" && phase !== "bad")) return;
    calm();
    neon.set(asking(phase === "bad" ? "#8d88b8" : GEL), true);
    const t0 = performance.now();
    const still = reduced();
    neon.tick = (at) => {
      const ms = at - t0;
      const on = Math.min(1, Math.max(0, (ms - 260) / 900));
      const base = resting(phase === "open", at, 0);
      Object.assign(neon.look, base, still || on >= 1 ? { lit: phase === "bad" ? base.lit * 0.6 : 1.25, head: -1 } : { lit: 1.35, head: on * 1.2 - 0.1, wide: 0.16, gain: 1.2, ahead: 0, behind: 1 });
      // (it can hang there for as long as the page is open: then it is still)
      return !still && (on < 1 || (phase === "bad" && ms < 12_000));
    };
    neon.wake();
    return () => {
      neon.tick = null;
    };
  }, [neon, phase, calm]);

  // (counted once a drawing, when it is opened: how many of those are then guessed is what tells)
  useEffect(() => {
    if (state.current.phase === "open" && code && firstTime(code, "seen")) track("open", COUNTED, "one");
  }, [code]);

  const start = () => {
    if (!got) return;
    calm();
    drawSound.ready();
    setBegun(0);
    setWhole(false);
    setPhase("watch");
    light.current?.play(got.lines, setBegun, () => setWhole(true));
  };

  const over = (how: Went) => {
    if (!got || !code) return;
    // (all of it, however far it had come)
    light.current?.show(got.lines);
    setWent(how);
    setPhase("show");
    if (firstTime(code, "done")) track("fill", COUNTED, "one");
    if (how.at) lightUp(got.lines, () => setPhase("answer"));
    else
      lights.off(got.lines, () => {
        // (and the power comes back, to see what it was)
        if (neon) {
          neon.tick = null;
          Object.assign(neon.look, lit(mainColor(got.lines, GEL)));
          neon.wake();
        }
        setPhase("answer");
      });
  };

  const tap = (piece: number) => {
    if (phase !== "watch" || no) return;
    if (isEmpty(guess)) from.current = { at: Math.max(1, now), late: whole };
    const next = put(guess, piece);
    if (next === guess) return;
    setGuess(next);
    haptic(6);
    if (!isFull(next)) {
      sfx.pluck(next.at.filter((x) => x !== null).length + 2, 0.6);
      return;
    }
    const { yes, next: kept, found } = judge(next, pieces.all, pieces.right);
    setTries(tries + 1);
    if (yes) return over({ ...from.current, tries: tries + 1 });
    sfx.wrong();
    haptic(14);
    setNo({ key: tries, text: next.at.map((x) => pieces.all[x!]).join(""), found });
    window.setTimeout(() => {
      setNo(null);
      // (unless the page speaks another language by now: then there are other letters)
      if (state.current.phase === "watch" && state.current.zh === zh) setGuess(kept);
    }, NO_MS);
  };
  const back = () => {
    if (no) return;
    sfx.tap();
    setGuess(takeBack(guess));
  };
  // the light bulb: what kind of thing it is, then a letter, and then what it was
  const most = hintsFor(pieces.right);
  const hint = () => {
    if (no) return;
    if (hints >= most) return over({ at: 0, late: true, tries });
    setHints(hints + 1);
    haptic(10);
    drawSound.snap();
    if (hints > 0) {
      const next = give(guess, pieces.all, pieces.right);
      setGuess(next);
      if (next.sure.every(Boolean)) over({ at: Math.max(1, now), late: whole, tries: tries + 1 });
    }
  };
  // a computer's keys do it too
  const keys = useRef((_: KeyboardEvent) => {});
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
    if (phase === "watch" && e.key === "Backspace") back();
    else if (phase === "watch") {
      const i = pieces.all.findIndex((p, k) => p === e.key.toLowerCase() && !guess.at.includes(k));
      if (i >= 0) tap(i);
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  /* ------------------------------------------------------------ one of one's own */

  const pad = useRef<DrawingPlateHandle>(null);
  const [mine, setMine] = useState<{ word: WordAt; answer?: Answer } | null>(own ? got : draft);
  /** what the next one will be an answer to */
  const [answer, setAnswer] = useState<Answer | undefined>(draft?.answer);
  const [three, setThree] = useState(() => threeWords(Math.random));
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: !draft?.lines.length, canUndo: false });
  const [made, setMade] = useState<{ code: string; lines: readonly Ink[] } | null>(own && got ? { code: code!, lines: got.lines } : null);
  const [sending, setSending] = useState<Sending | null>(null);
  const [sure, setSure] = useState(false);
  const mineWord = mine && wordOf(mine.word);

  /** how much of the tube is used up: by the lines there are, and by the one under the finger so far */
  const [used, setUsed] = useState(0);
  const run = useRef<{ ink: Ink; p: number[]; cost: number } | null>(null);
  const usedBy = () => (pad.current?.ink() ?? []).reduce((n, l) => n + costOf(l), 0);
  const wire = useMemo<Wire>(
    () => ({
      begin: (ink) => (run.current = { ink, p: [...ink.p], cost: 0 }),
      more: (p) => {
        const r = run.current;
        if (!r) return;
        r.p.push(...p);
        if (r.p.length < 220) return;
        r.cost += costOf({ ...r.ink, p: r.p });
        r.p = r.p.slice(-2);
        const all = usedBy() + r.cost;
        setUsed(all / TUBE);
        // (the tube is empty in the middle of a line: the line ends here)
        if (all >= TUBE) window.setTimeout(() => pad.current?.lift());
      },
      end: () => (run.current = null),
      back: () => {},
      wipe: () => {},
      put: () => {},
    }),
    [],
  );
  const changed = (is: { empty: boolean; canUndo: boolean }) => {
    setInkNow(is);
    if (state.current.phase !== "draw") return;
    setUsed(usedBy() / TUBE);
    if (mine) keepDraft({ ...mine, lines: pad.current?.ink() ?? [] });
  };

  // the wall while one is made
  useEffect(() => {
    if (!neon || (phase !== "pick" && phase !== "draw")) return;
    calm();
    // (the three words are signs of their own)
    if (phase === "pick") neon.look.frame = -1;
    neon.wake();
  }, [neon, phase, calm]);
  useEffect(() => {
    if (!neon || phase !== "draw") return;
    const low = used > 0.85;
    Object.assign(neon.look, { fuse: Math.max(0, 1 - used), frame: 0.34, frameColor: low ? RED : GEL, tip: used > 0.004 && used < 1 ? 1.2 : 0 });
    neon.wake();
  }, [neon, phase, used]);
  // what this phone had begun, or made and has open again
  const first = useRef(draft?.lines ?? (own ? got?.lines : undefined));
  useEffect(() => {
    if (!pad.current || !first.current) return;
    pad.current.load(first.current);
    first.current = undefined;
  }, []);
  useEffect(() => {
    if (!neon || !own || !got || state.current.phase !== "ready") return;
    neon.set(got.lines, true);
    Object.assign(neon.look, lit(mainColor(got.lines, GEL)));
    neon.wake();
  }, [neon, own, got]);

  /** Three words, for a new drawing (`to`: it answers one). */
  const pick = (to?: Answer) => {
    setAnswer(to);
    setMine(null);
    setMade(null);
    setSending(null);
    setSure(false);
    setThree((t) => threeWords(Math.random, [...t.map((w) => w.i), ...(got && !got.word.list ? [got.word.i] : [])]));
    dropDraft();
    readdress(HERE);
    setPhase("pick");
  };
  const choose = (k: number) => {
    sfx.pop();
    haptic(10);
    pad.current?.reset();
    setUsed(0);
    setMine({ word: three[k], answer });
    // (a phone that lets go of the page in the meantime comes back to this word, and to what it answers)
    keepDraft({ word: three[k], answer, lines: [] });
    drawSound.ready();
    setPhase("draw");
  };
  const finish = () => {
    pad.current?.lift();
    const lines = pad.current?.ink() ?? [];
    const letters = mine && write({ ...mine, lines });
    if (!mine || !letters) return setUsed(1);
    rememberSent(letters, mine.word);
    dropDraft();
    track("set", COUNTED, "one");
    // (WeChat's own menu sends the page that is open, by the address it was opened at: it is opened anew)
    if (inWeChat()) return window.location.replace(linkOf(letters));
    readdress(`${HERE}?c=${letters}`);
    setSending(null);
    setMade({ code: letters, lines });
    setPhase("ready");
    lightUp(lines);
  };
  const change = () => {
    calm();
    lights.hush();
    neon?.set(pad.current?.ink() ?? []);
    setUsed(usedBy() / TUBE);
    setPhase("draw");
  };

  const words = made && mineWord ? wordsFor(mineWord, zh, { answer: mine?.answer }) : "";
  const sendMine = async () => {
    if (!made) return;
    haptic(12);
    const how = await send(made.code, words);
    if (how !== "closed") setSending(how);
  };
  const [passed, setPassed] = useState<Sending | null>(null);
  const passOn = async () => {
    if (!code || !word) return;
    haptic(12);
    const how = await send(code, wordsFor(word, zh, { passed: went }));
    if (how !== "closed") setPassed(how);
  };

  // what the page is called is what a chat shows of it: the question, or what goes with an answer
  useEffect(() => {
    const t = window.setTimeout(() => (document.title = phase === "ready" && words ? words : zh ? "猜猜我画的是什么？" : "Guess what I drew"));
    return () => window.clearTimeout(t);
  }, [phase, words, zh]);

  /* ------------------------------------------------------------ the screen */

  const rules = (
    <p>
      {zh
        ? "挑一个词画下来，不限时，画好就是一条链接，发给朋友。朋友点开，看它一笔一笔亮起来，按顺序点字来猜；猜错了，对的字会留下。猜完画一幅发回去，你就知道自己那幅是第几笔被看出来的。边框的灯管是墨水，画得越多越短，撤销会还给你。画歪了不要紧：画完一笔手指停住不动，它会自己变直、变圆。整幅画就在链接里，我们这边什么也不存。"
        : "Pick a word and draw it, with no clock running. The drawing is a link: send it to a friend. They watch it light up line by line and tap the letters to guess; a wrong guess keeps the letters that were right. When they draw one back, you see on which line they got yours. The tube round the board is your ink: it gets shorter as you draw, and undo gives it back. Can't draw? Hold still at the end of a line and it turns straight, or round. The whole drawing is in the link: nothing is kept on our side."}
    </p>
  );
  const theirs = phase === "open" || phase === "watch" || phase === "show" || phase === "answer" || phase === "bad";
  const color = phase === "answer" && got ? mainColor(got.lines, GEL) : phase === "ready" && made ? mainColor(made.lines, GEL) : null;
  const kind = got && word ? KIND_NAMES[kindOf(word.zh)] : null;
  const row = Math.ceil((pieces.all.length + 2) / 2);
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const weChat = inWeChat();
  /** there only its own menu, over the page at the right, can send the page */
  const point = phase === "ready" && weChat && !sending;
  const full = used >= 1;

  return (
    <GameRun.Provider value={null}>
      <GameShell title={UI.gameDraw} rules={rules} onBack={onBack} penalty={null} onPenaltyDone={() => {}} roster={{ hidden: true }}>
        <Wall at={board} onNeon={setNeon} quiet={false} />
        <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
        <div className="dg is-friend" data-phase={phase} style={color ? ({ "--ink": color } as CSSProperties) : undefined}>
          <div className="dg-top" key={phase === "show" ? "watch" : phase}>
            {phase === "open" && <p className="dg-line">{!about ? (zh ? "朋友画了一幅，给你猜" : "A friend drew this for you") : got!.answer!.turn > 2 ? (zh ? `来来回回第 ${got!.answer!.turn} 幅了` : `Drawing no. ${got!.answer!.turn}, back and forth`) : zh ? "朋友画了一幅回来" : "Your friend drew one back"}</p>}
            {phase === "bad" && <p className="dg-line">{zh ? "这条链接少了一截" : "This link has lost a part"}</p>}
            {(phase === "watch" || phase === "show") && (
              <>
                <span className="fr-lines tabular" aria-label={zh ? `第 ${now} 笔，一共 ${last} 笔` : `Line ${now} of ${last}`}>
                  <b key={now}>{now}</b>/{last}
                  {zh && " 笔"}
                </span>
                <Slots
                  words={[guess.at.map((x) => (x === null ? "" : pieces.all[x]))]}
                  pieces={pieces.right.some((p) => p.length > 1)}
                  sure={guess.sure}
                  no={!!no}
                  label={zh ? `${pieces.right.length} 个字` : `${pieces.right.length} pieces`}
                />
                <span className="dg-kind">
                  {hints > 0 && kind && (
                    <span>
                      <Lightbulb size={15} aria-label={zh ? "提示" : "Hint"} />
                      {tr(kind)}
                    </span>
                  )}
                </span>
              </>
            )}
            {point && (
              <p className="dg-line fr-point">
                {zh ? "点右上角 ··· 发给朋友" : "Send it from ··· up here"}
                <ArrowUpRight size={40} strokeWidth={3} aria-hidden="true" />
              </p>
            )}
            {((phase === "answer" && word) || (phase === "ready" && mineWord && !point)) && (
              <p className="dg-answer" lang={zh ? "zh-CN" : "en"}>
                <Word as="b" text={tr((phase === "answer" ? word : mineWord)!)} most={13} className={zh ? "zh-display" : "en-display"} />
                <small lang={zh ? "en" : "zh-CN"}>{zh ? (phase === "answer" ? word : mineWord)!.en : (phase === "answer" ? word : mineWord)!.zh}</small>
              </p>
            )}
            {phase === "pick" && <p className="dg-line">{zh ? "挑一个词，画给朋友猜" : "Pick a word to draw for a friend"}</p>}
            {phase === "draw" && mineWord && (
              <>
                <button
                  type="button"
                  className="dg-peek is-word fr-word"
                  data-sure={sure ? "" : undefined}
                  aria-label={zh ? `${mineWord.zh}，点一下换个词` : `${mineWord.en}. Tap for another word`}
                  onClick={() => {
                    if (inkNow.empty || sure) return pick(answer);
                    setSure(true);
                    window.setTimeout(() => setSure(false), 2600);
                  }}
                >
                  {sure ? <span>{zh ? "不要了，换词？" : "Drop it?"}</span> : <Word text={tr(mineWord)} most={9} />}
                  <RefreshCw size={16} aria-hidden="true" />
                </button>
                <PadTools tool={tool} onTool={setTool} canUndo={inkNow.canUndo} empty={inkNow.empty} onUndo={() => pad.current?.undo()} onWipe={() => pad.current?.wipe()} />
              </>
            )}
          </div>

          <div className="dg-stage">
            <div ref={board} className="dg-board">
              {theirs ? <Light ref={light} neon={neon} gel={GEL} /> : <DrawingPlate ref={pad} neon={neon} tool={tool} disabled={phase !== "draw" || full} label={tr(PLATE_LABELS.board)} wire={wire} onChange={changed} />}
              {phase === "open" && <button type="button" className="dg-skip" onClick={start} aria-hidden="true" tabIndex={-1} />}
              {!neon && (phase === "open" || phase === "bad") && (
                <span className="fr-asking" aria-hidden="true">
                  ?
                </span>
              )}
              {phase === "show" && <button type="button" className="dg-skip" onClick={lights.skip} aria-label={zh ? "跳过" : "Skip"} />}
              {neon && ((phase === "answer" && got) || (phase === "ready" && made)) && (
                <button type="button" className="dg-skip fr-again" onClick={() => lightUp(phase === "answer" ? got!.lines : made!.lines)} aria-label={zh ? "再亮一遍" : "Light it up again"}>
                  <RotateCcw size={18} aria-hidden="true" />
                </button>
              )}
              {phase === "pick" && (
                <div className="dg-words">
                  <WordCards choices={three.map((w) => DRAW_WORDS[w.i])} onChoose={choose} />
                </div>
              )}
              {phase === "draw" && inkNow.empty && (
                <p className="dg-tip">
                  {zh ? "慢慢画，不限时" : "Take your time"}
                  <small>{zh ? "不能写字。边框的灯管就是墨水" : "No letters. The tube round the board is your ink"}</small>
                </p>
              )}
              {phase === "draw" && used > 0.85 && (
                <p className="dg-echo" data-near={full ? undefined : ""} role="status">
                  {full ? (zh ? "灯管用完了，撤销几笔，或者就这样发" : "Out of ink: undo a few lines, or send it") : zh ? "灯管快用完了" : "Almost out of ink"}
                </p>
              )}
              {phase === "watch" && no && (
                <p className="dg-echo" key={no.key} data-near={no.found ? "" : undefined} role="status">
                  {no.found ? (zh ? "有对的，留下来了" : "The right ones stay") : zh ? `「${no.text}」不对` : `Not "${no.text}"`}
                </p>
              )}
            </div>
          </div>

          <div className="dg-foot">
            {(phase === "watch" || phase === "show") && (
              <div className="dg-tiles" style={{ "--row": row } as CSSProperties} role="group" aria-label={zh ? "点字猜" : "Tap to guess"} data-over={phase === "show" ? "" : undefined}>
                {pieces.all.map((p, i) => (
                  <button key={i} type="button" className="dg-tile" style={{ "--w": wide(p).toFixed(2) } as CSSProperties} disabled={guess.at.includes(i) || phase === "show"} onClick={() => tap(i)}>
                    {p}
                  </button>
                ))}
                <button type="button" className="dg-tile is-key" disabled={isEmpty(guess) || phase === "show"} aria-label={zh ? "退一个" : "Take one back"} onClick={back}>
                  <Delete size={20} aria-hidden="true" />
                </button>
                <button type="button" className="dg-tile is-key fr-hint" disabled={phase === "show"} data-ask={whole && !tries && !hints ? "" : undefined} onClick={hint}>
                  {hints < most ? <Lightbulb size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                  <small>{hints < most ? (zh ? "提示" : "Hint") : zh ? "答案" : "Answer"}</small>
                </button>
              </div>
            )}
            {phase === "draw" && (
              <>
                <div className="dg-rack">
                  <Pens tool={tool} onTool={setTool} />
                </div>
                <button type="button" className="btn btn-lg btn-primary btn-block" disabled={inkNow.empty} onClick={finish}>
                  <Check size={20} aria-hidden="true" />
                  {zh ? "画好了" : "Done"}
                </button>
              </>
            )}
            {phase === "open" && got && (
              <>
                <p className="dg-line fr-says">
                  {about ? (zh ? `你画的「${wordOf(about).zh}」，朋友${wentWords(got.answer!, true)}` : `Your “${wordOf(about).en}”: they ${wentWords(got.answer!, false)}`) : zh ? `${last} 笔，${zhLetters(word!)} 个字。看它一笔一笔亮起来` : `${last} ${last === 1 ? "line" : "lines"}. Watch it light up, one by one`}
                </p>
                <div className="dg-rack">
                  <button type="button" className="btn btn-lg btn-primary" onClick={start}>
                    <Play size={20} aria-hidden="true" />
                    {zh ? "开始猜" : "Start guessing"}
                  </button>
                </div>
              </>
            )}
            {phase === "answer" && (
              <>
                <p className="dg-line fr-says" role="status">
                  {passed === "copied" ? (zh ? "链接复制好了，去聊天里粘贴" : "Link copied. Paste it in a chat") : went.at ? `${zh ? wentWords(went, true) : cap(wentWords(went, false))}${went.tries === 1 ? (zh ? "，一次就对！" : ", first try!") : zh ? `，猜了 ${went.tries} 次` : `, in ${went.tries} tries`}` : zh ? "这幅难住你了。画一幅难的回去？" : "This one beat you. Get your own back?"}
                </p>
                {passed === "failed" && <ByHand link={linkOf(code!)} zh={zh} />}
                <div className="dg-rack">
                  <button type="button" className="btn btn-ghost btn-lg fr-less" onClick={() => void passOn()}>
                    <Share2 size={18} aria-hidden="true" />
                    <span>{zh ? "给别人猜" : "Pass it on"}</span>
                  </button>
                  <button type="button" className="btn btn-lg btn-primary" onClick={() => pick({ to: nameOf(code!), at: went.at, late: went.late, tries: went.tries, turn: (got?.answer?.turn ?? 1) + 1 })}>
                    <Pencil size={20} aria-hidden="true" />
                    {zh ? "画一幅发回去" : "Draw one back"}
                  </button>
                </div>
              </>
            )}
            {phase === "pick" && (
              <div className="dg-rack">
                <button type="button" className="btn btn-ghost" onClick={() => (sfx.shuffle(), setThree((t) => threeWords(Math.random, t.map((w) => w.i))))}>
                  <RefreshCw size={18} aria-hidden="true" />
                  {zh ? "换三个" : "Three others"}
                </button>
              </div>
            )}
            {phase === "ready" && made && (
              <>
                <p className="dg-line fr-says" role="status">
                  {sending === "copied" ? (
                    zh ? "链接复制好了，去聊天里粘贴" : "Link copied. Paste it in a chat"
                  ) : sending === "sent" ? (
                    zh ? "发出去了，等 TA 画一幅回来" : "Sent. Now wait for one back"
                  ) : own && made.code === code && !weChat ? (
                    zh ? "这幅是你画的，还能发给别人" : "You drew this one. Send it to someone else?"
                  ) : zh ? (
                    `${point ? `「${mineWord?.zh}」` : ""}画好了，看 TA 第几笔猜中`
                  ) : (
                    `${point ? `“${mineWord?.en}” is done.` : "Done!"} On which line will they get it?`
                  )}
                </p>
                {sending === "failed" && <ByHand link={linkOf(made.code)} zh={zh} />}
                {sending === "sent" || sending === "copied" ? (
                  <div className="dg-rack">
                    <button type="button" className="btn btn-ghost btn-lg fr-less" onClick={() => void sendMine()}>
                      <Share2 size={18} aria-hidden="true" />
                      <span>{sending === "copied" ? (zh ? "再复制" : "Copy again") : zh ? "再发一次" : "Send again"}</span>
                    </button>
                    <button type="button" className="btn btn-lg btn-primary" onClick={() => pick()}>
                      <Pencil size={20} aria-hidden="true" />
                      {zh ? "再画一幅" : "Draw another"}
                    </button>
                  </div>
                ) : (
                  <div className="dg-rack">
                    <button type="button" className="btn btn-ghost btn-lg fr-less" onClick={change}>
                      <Pencil size={18} aria-hidden="true" />
                      <span>{zh ? "改一改" : "Edit"}</span>
                    </button>
                    <button type="button" className={`btn btn-lg ${weChat ? "btn-ghost" : "btn-primary"}`} onClick={() => void sendMine()}>
                      {weChat ? <Copy size={18} aria-hidden="true" /> : <Share2 size={20} aria-hidden="true" />}
                      {weChat ? (zh ? "复制链接" : "Copy the link") : zh ? "发给朋友猜" : "Send it"}
                    </button>
                  </div>
                )}
              </>
            )}
            {phase === "bad" && (
              <>
                <p className="dg-line fr-says">{zh ? "让朋友再发一次，或者你先画一幅" : "Ask your friend to send it again, or draw one first"}</p>
                <div className="dg-rack">
                  <button type="button" className="btn btn-lg btn-primary" onClick={() => pick()}>
                    <Pencil size={20} aria-hidden="true" />
                    {zh ? "我来画一幅" : "Draw one"}
                  </button>
                </div>
              </>
            )}
          </div>
          <p className="ui-visually-hidden" aria-live="polite">
            {phase === "answer" && word ? (zh ? `答案是${word.zh}` : `It was ${word.en}`) : ""}
          </p>
        </div>
      </GameShell>
    </GameRun.Provider>
  );
}

/** The link to copy by hand, where the browser lets nobody do it for them. */
function ByHand({ link, zh }: { link: string; zh: boolean }) {
  return <input className="fr-link" readOnly value={link} aria-label={zh ? "链接，长按复制" : "The link: press and hold to copy"} onFocus={(e) => e.currentTarget.select()} />;
}
