import { ArrowRight, Check, LayoutGrid, Lightbulb, RefreshCw, Send, SkipForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CoverDish } from "../../components/Cloche";
import { DrawingPlate, type DrawingPlateHandle, type Tool } from "../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../components/plateLabels";
import { UI } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { awardLines } from "../../party/draw/awards";
import { LapEnd, type Piece } from "../../party/draw/LapEnd";
import type { Neon } from "../../party/draw/neon/neon";
import { lit, mainColor } from "../../party/draw/neon/show";
import { PadTools, Pens } from "../../party/draw/Pens";
import { People, type Bubble } from "../../party/draw/People";
import { keepInk } from "../../party/draw/Replay";
import { Slots, slotsOf } from "../../party/draw/Slots";
import { Tiles } from "../../party/draw/Tiles";
import { useFuse } from "../../party/draw/useFuse";
import { useLights } from "../../party/draw/useLights";
import { useTyping } from "../../party/draw/useTyping";
import { NetPass } from "../../party/draw/pass/NetPass";
import { wantPass, wantsPass } from "../../party/draw/pass/want";
import { Wall } from "../../party/draw/Wall";
import { Word } from "../../party/draw/Word";
import { DIFF_NAMES, WordCards } from "../../party/draw/WordCards";
import { PASS_MIN } from "../../shared/drawPass";
import { BACK_MS } from "../../shared/kingPlay";
import { DRAW_GUESS_MAX, DRAW_ROUND_MS, INK_COLORS, type DrawView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { NetPlate } from "../NetPlate";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom, useRoomEvent } from "../RoomContext";
import { useDrawWire } from "../useDrawWire";
import { useLapArt } from "../useLapArt";
import { HostButton, useYourTurn, Waiting } from "./common";
import { hintSay, hintZh, hintZhSay } from "./drawHint";
import "../../styles/draw.css";
import "../../styles/draw-wall.css";

const GEL = "#ff5fa2";
const ROUND_S = DRAW_ROUND_MS / 1000;
/** how long a guess hangs over someone's head */
const BUBBLE_MS = 3600;

/**
 * The seconds left. Whoever may end a round early (the one drawing, and the host) taps it: once to ask,
 * once more to do it.
 */
function RoundClock({ secs, side, ask, onEnd }: { secs: number; side?: boolean; ask?: string; onEnd?: () => void }) {
  const { lang } = useStore();
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 2600);
    return () => window.clearTimeout(t);
  }, [sure]);
  const last = secs <= 10 ? "" : undefined;
  const cls = `dg-clock tabular ${side ? "is-side" : ""}`;
  if (!onEnd)
    return (
      <span className={cls} data-last={last}>
        {secs}
      </span>
    );
  return (
    <button
      type="button"
      className={cls}
      data-last={last}
      data-sure={sure ? "" : undefined}
      onClick={() => {
        haptic(10);
        if (sure) onEnd();
        setSure(!sure);
      }}
      aria-label={sure ? ask : lang === "zh" ? `还剩 ${secs} 秒，点两下提前结束这轮` : `${secs} seconds left. Tap twice to end the round`}
    >
      {sure ? (
        ask
      ) : (
        <>
          {secs}
          <SkipForward size={14} aria-hidden="true" />
        </>
      )}
    </button>
  );
}

/** What has just been guessed wrong, the newest first, where the faces aren't on the screen. */
function Lately({ said }: { said: { key: number; who: string; text: string }[] }) {
  return (
    <p className="dg-lately" aria-hidden="true">
      {said.map((x) => (
        <span key={x.key}>
          <small>{x.who}</small>
          {x.text}
        </span>
      ))}
    </p>
  );
}

/** 你画我猜 at a table: one draws and the others guess, or, when the host has asked for it, 传画 (party/draw/pass): everyone draws and hands it on. */
export function NetDraw({ v, onLeave }: { v: DrawView; onLeave: () => void }) {
  return v.pass ? <NetPass v={v.pass} onLeave={onLeave} /> : <OneDraws v={v} onLeave={onLeave} />;
}

/**
 * 你画我猜 online: the same wall and the same rows as on one phone (games/DrawGuess.tsx). The drawer's
 * phone has the pens; everyone else's shows the lines as they are drawn, and what they guess goes up
 * over their heads. When the round ends the lights do the same on every phone at the table.
 *
 * `v.once`: one word in the middle of 国王游戏 (party/king/play/): no points and no next drawer, what it costs is for the
 * court to say, and it goes back there by itself. Whoever isn't in it looks on.
 */
function OneDraws({ v, onLeave }: { v: DrawView; onLeave: () => void }) {
  const { code, me, isHost, g, act, nameOf, offset, room, strokes, screen } = useRoom();
  const { ui, tr, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const drawer = v.drawer === me;
  const solved = v.solved.includes(me);
  const players = usePlayers();
  const watching = useWatching();
  const once = !!v.once;
  useYourTurn(drawer && v.phase === "pick");
  // names stay known after a seat is gone, so a drawer who walks off mid-round is still named
  const names = useRef(new Map<string, string>());
  useEffect(() => {
    for (const s of room?.seats ?? []) names.current.set(s.id, s.name);
  }, [room]);
  const gone = v.left ? (names.current.get(v.left) ?? (zh ? "画的人" : "The drawer")) : "";

  /* ------------------------------------------------------------ the wall and the plate */

  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const plate = useRef<DrawingPlateHandle>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const lights = useLights(neon, GEL, !drawer);
  const { calm } = lights;
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: true, canUndo: false });
  const typing = useTyping(stage);
  const secs = useFuse(neon, { seconds: ROUND_S, running: v.phase === "draw", round: v.round, gel: GEL, endsAt: v.endsAt, offset, quiet: screen });

  const wire = useDrawWire(plate, drawer && v.phase === "draw");

  // each round's drawing, kept as the word goes up, for the lap's end
  const gallery = useLapArt(code, v.lap ?? 1);
  const [color, setColor] = useState(GEL);
  /** the lights have done their part: the answer is up */
  const [shown, setShown] = useState(v.phase === "result");
  const seen = useRef("");
  useEffect(() => {
    const now = `${v.phase}.${v.round}`;
    const was = seen.current;
    seen.current = now;
    if (v.phase !== "result") {
      setShown(false);
      calm();
      if (v.phase === "pick") {
        neon?.set([]);
        plate.current?.reset();
        if (neon) neon.look.frame = 0.12;
      }
      return;
    }
    const ink = strokes.list.length ? keepInk(strokes.list) : (gallery.get(v.round) ?? []);
    gallery.keep(v.round, ink);
    const c = mainColor(ink, GEL);
    setColor(c);
    // (a phone that opens on an answer already up, or whose wall has just gone up again: no show)
    if (!was || was === now) {
      if (neon) {
        neon.set(ink, true);
        Object.assign(neon.look, v.solved.length ? lit(c) : { lit: 0.12, frame: 0 });
        neon.wake();
      }
      setShown(true);
      return;
    }
    if (v.solved.length)
      lights.on(ink, c, () => {
        setShown(true);
        if (!neon && !reduced()) confetti(burst.current, { x: 0.5, y: 0.3, count: 160, spread: 110, power: 18 });
      });
    else if (v.left || v.alone) {
      calm();
      neon?.set(ink, true);
      setShown(true);
    } else {
      setShown(true);
      lights.off(ink, () => {});
    }
    // (once as each round's word goes up: strokes still holds the drawing then)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, neon]);
  // came back while the answer is up: the drawing arrives a moment after the rest
  useEffect(() => {
    if (v.phase !== "result" || strokes.list.length) return;
    return strokes.subscribe(() => {
      if (!strokes.list.length) return;
      const ink = keepInk(strokes.list);
      const c = mainColor(ink, GEL);
      gallery.keep(v.round, ink);
      setColor(c);
      neon?.set(ink, true);
      if (neon && v.solved.length) Object.assign(neon.look, lit(c));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, neon]);

  /* ------------------------------------------------------------ guessing */

  const [guess, setGuess] = useState("");
  const [tiles, setTiles] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const pieces = v.bank ? (zh ? v.bank.zh : v.bank.en) : null;
  const size = v.bank ? (zh ? v.bank.zhN : v.bank.enN) : 0;
  useEffect(() => {
    setGuess("");
    setTiles(false);
    setPicked([]);
  }, [v.round]);
  // halfway: the pieces come up by themselves, unless something is being typed
  useEffect(() => {
    if (!pieces) return;
    if (!(document.activeElement instanceof HTMLInputElement) && !guess) setTiles(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!pieces]);
  useEffect(() => setPicked([]), [lang]);
  /** what this phone just guessed, until the table says how it did */
  const [echo, setEcho] = useState<{ key: number; text: string; near: boolean } | null>(null);
  const send = useCallback(
    (text: string) => {
      const t = text.trim();
      if (t) g("guess", { text: t });
    },
    [g],
  );

  // every wrong guess goes up over the head of whoever made it, for a few seconds
  const [bubbles, setBubbles] = useState<Record<string, Bubble>>({});
  const lastN = useRef<number | null>(null);
  useEffect(() => {
    const newest = v.guesses.reduce((n, x) => Math.max(n, x.n ?? 0), 0);
    const from = lastN.current;
    lastN.current = newest;
    // (one the drawer has just counted as right comes down at once: what it said is now an answer)
    setBubbles((b) => {
      const kept = Object.entries(b).filter(([, x]) => v.guesses.some((q) => q.n === x.key && !q.ok));
      return kept.length === Object.keys(b).length ? b : Object.fromEntries(kept);
    });
    if (from === null || v.phase !== "draw") return;
    for (const x of v.guesses) {
      const n = x.n ?? 0;
      if (n <= from || x.ok) continue;
      setBubbles((b) => ({ ...b, [x.pid]: { key: n, text: x.text, near: x.near } }));
      window.setTimeout(() => setBubbles((b) => (b[x.pid]?.key === n ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== x.pid)) : b)), BUBBLE_MS);
      if (x.pid === me) {
        setEcho({ key: n, text: x.text, near: !!x.near });
        window.setTimeout(() => setEcho((e) => (e?.key === n ? null : e)), 1700);
        haptic(x.near ? [10, 40, 10] : 14);
        if (!x.near) sfx.wrong();
      }
    }
  }, [v.guesses, v.phase, me]);
  useEffect(() => setBubbles({}), [v.round]);

  // a right guess, as it happens: the one who got it hears what it scored; the drawer, what they
  // scored with it; everyone else, who got it (so they hurry)
  const latest = useRef(v);
  latest.current = v;
  const [cheer, setCheer] = useState<{ id: number; big: boolean; text: string } | null>(null);
  const cheers = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "correct" || !e.pid) return;
    const now = latest.current;
    if (now.phase !== "draw") return;
    const firstOne = !now.solved.length || now.solved[0] === e.pid;
    const who = nameOf(e.pid);
    let text: string;
    let big = false;
    if (e.pid === me) {
      const pts = firstOne ? 2 * now.d : now.d;
      text = once ? (zh ? "猜中了！" : "You got it!") : zh ? `猜中了！+${pts} 分` : `You got it! +${pts}`;
      big = true;
      sfx.correct();
      haptic([12, 40, 12]);
      if (!reduced()) confetti(burst.current, { x: 0.5, y: 0.25, count: 140, spread: 100, power: 16 });
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (now.drawer === me) {
      const pts = firstOne ? now.d : 1;
      text = once ? (zh ? `${who} 猜中了` : `${who} got it`) : zh ? `${who} 猜中了，你 +${pts} 分` : `${who} got it: +${pts} for you`;
      haptic(16);
    } else {
      text = zh ? `${who} 猜中了` : `${who} got it`;
    }
    const id = ++cheers.current;
    setCheer({ id, big, text });
    window.setTimeout(() => setCheer((c) => (c?.id === id ? null : c)), big ? 2200 : 1800);
  });

  /* ------------------------------------------------------------ what is on the screen */

  // what a right guess scores at least: the first one scores twice that, and the drawer scores with each
  const worth = once ? undefined : (d: 1 | 2 | 3) => (zh ? `${d} 分起` : `${d}+ ${ui("score")}`);
  const ranked = useMemo(
    () => players.map((s) => ({ id: s.id, name: s.name, pts: v.scores[s.id] ?? 0 })).sort((a, b) => b.pts - a.pts),
    [players, v.scores],
  );
  // what the round brought: the first one twice its points, the others once; the drawer with each of them
  const gain: Record<string, number> | null =
    v.phase === "result" && shown && v.solved.length && !once ? Object.fromEntries([...v.solved.map((id, i) => [id, i ? v.d : 2 * v.d] as const), ...(v.left ? [] : [[v.drawer, v.d + v.solved.length - 1] as const])]) : null;
  const seats = players.map((s) => ({
    id: s.id,
    name: s.name,
    pts: v.scores[s.id] ?? 0,
    face: (px: number) => <SeatFace seat={s} size={px} />,
    done: v.phase === "draw" && v.solved.includes(s.id),
    // (this phone's own guess is told how it did, on the board)
    bubble: v.phase === "draw" && s.id !== me ? (bubbles[s.id] ?? null) : null,
    me: s.id === me,
  }));

  const guessing = v.phase === "draw" && !drawer && !solved && !watching;
  const tapping = guessing && tiles && !!pieces;
  const hint = v.hint;
  // the word as blanks, with what is known of it (深夜emo, part letters, says so in words until a character is up)
  const slots = !hint ? null : zh ? (hint.zhShown ? slotsOf(hint.zhShown) : hint.latin ? null : [Array<string>(hint.zh).fill("")]) : slotsOf(hint.en);
  const hintLabel = !hint ? undefined : zh ? (hint.zhShown ? hintZhSay(hint.zhShown) : hintZh(hint)) : hintSay(hint.en);
  const wrong = v.guesses.filter((x) => !x.ok).slice(-12).reverse();
  const lately = wrong.slice(0, 3).map((x, i) => ({ key: x.n ?? i, who: x.pid === me ? (zh ? "我" : "Me") : nameOf(x.pid), text: x.text }));
  const mayEnd = drawer || isHost;
  /** the king runs it from his seat, whether he's in it or not */
  const runs = isHost && (!watching || once);
  const clock = <RoundClock key={v.round} secs={secs} side={!drawer} ask={drawer ? (zh ? "不画了？" : "Give up?") : zh ? "结束？" : "End it?"} onEnd={mayEnd && (!watching || once) ? () => g("giveup") : undefined} />;

  const rules = once ? (
    <p>
      {zh
        ? "画的人从三个词里点一个，只有他的手机看得到，然后画一分钟，不能写字，不能说话。猜的人在自己手机上打字猜，过了一半会给提示，还有一排字可以按顺序点。猜得差不多，画的人点一下那条就算对。画完自动回国王的大殿，输赢怎么算，看圣旨。"
        : "The drawer taps one of three words, which only their phone shows, and draws it for a minute: no letters, no talking. The others guess on their own phones. Halfway through they get a hint, and pieces to tap in order instead of typing. Close enough? The drawer taps that guess to count it. Then it's back to the court, where the king's order says what it costs."}
    </p>
  ) : (
    <p>
      {zh
        ? `轮到的人从三个词里点一个（简单、中等、困难各一个，不满意可以换一批），只有他的手机看得到，然后画一分钟，画板四周烧着的灯管就是时间。他画的每一笔都实时出现在大家的手机上。其他人在自己手机上猜，猜的字会冒在头像上面。过了一半时间会提示是哪一类（比如动物），还会给你一排字，不想打字就按顺序点。最后 15 秒再亮出一个字。猜得接近，你自己的手机上会说「差一点」，别人看不到。猜中得分：简单 1、中等 2、困难 3，第一个猜中的得两倍。画的人也得分：第一个人猜中时得 1、2、3 分，之后每多一个人猜中再加 1 分。猜得差不多（时钟猜钟表），画的人点一下那条就算对。没人猜中，画的人${custom ? "受罚" : "喝"}。画歪了不要紧：画完一笔手指停住不动，它会自己变直、变圆；两根手指一起点一下是撤销。每人画一次算一圈，一圈画完看领奖台、这一圈的奖和所有的画，画可以存成图片。${PASS_MIN} 个人以上，每圈开画之前房主还可以点「传画」：所有人一起画，画一个传一个地猜下去，最后看每个词变成了什么。`
        : `The drawer taps one of three words (one easy, one medium, one hard, or once three others); only their phone shows them. They draw for a minute, the tube round the board burning down as the clock, and every stroke appears live on every phone. Everyone else guesses on their own phone, and each guess pops up over their head. Halfway through, everyone is told what kind of thing it is (an animal, say) and gets pieces to tap in order instead of typing; with 15 seconds left a letter shows too. A guess that's nearly right says "So close", on your phone only. A right guess scores 1, 2 or 3 by difficulty, and the first one scores twice that. The drawer scores 1, 2 or 3 for the first right guess, and 1 more for each one after it. Close enough (plane for airplane)? The drawer taps that guess to count it. Nobody gets it? The drawer ${custom ? "takes the penalty" : "drinks"}. Can't draw? Hold still at the end of a line and it turns into a true line, circle or shape; two fingers tapped together undo. Once everyone has drawn, the lap ends with a podium, a few awards and all its drawings, which you can save as pictures. With ${PASS_MIN} or more, the host can also tap Pass It On before a lap begins: everyone draws at once, each drawing goes round to be read and drawn again, and at the end you see what every word turned into.`}
    </p>
  );

  // before a lap's first word, whoever runs the table may have everyone draw at once instead (传画: party/draw/pass)
  const fresh = isHost && !watching && !once && v.phase === "pick" && !v.drew?.length;
  const enough = players.length >= PASS_MIN;
  // (picked on the game's card already: it goes there by itself)
  const [asked] = useState(wantsPass);
  useEffect(() => {
    if (!fresh || !asked || !enough || !wantsPass()) return;
    wantPass(false);
    g("way", { w: "pass" });
  }, [fresh, asked, enough, g]);

  if (v.phase === "final")
    return (
      <NetFrame title={UI.gameDraw} rules={rules} onLeave={onLeave} follow={false}>
        <LapEnd
          zh={zh}
          lap={v.lap ?? 1}
          top={ranked.filter((p) => p.pts > 0).map((p) => ({ ...p, face: <SeatFace seat={room?.seats.find((x) => x.id === p.id)} size={52} /> }))}
          awards={awardLines(v.awards ?? [], zh, (pid) => names.current.get(pid) ?? nameOf(pid))}
          pieces={(v.rounds ?? []).map(
            (r): Piece => ({ key: `${r.round}`, ink: gallery.get(r.round), word: r.word, by: names.current.get(r.drawer) ?? nameOf(r.drawer), got: r.solved.map((pid) => names.current.get(pid) ?? nameOf(pid)) }),
          )}
          actions={
            isHost ? (
              <>
                <button type="button" className="btn btn-ghost btn-lg st-done" onClick={() => act({ a: "end" })}>
                  {zh ? "不玩了" : "Stop"}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                  {zh ? "再来一圈" : "Another lap"}
                </button>
              </>
            ) : (
              <Waiting>{zh ? "等房主决定再来一圈还是不玩了" : "Waiting for the host: another lap, or stop"}</Waiting>
            )
          }
        />
      </NetFrame>
    );

  const result = v.phase === "result";
  const drawing = v.phase === "draw";
  // the phone that draws, or has just drawn (when a drawer leaves, `drawer` is already the next one)
  const hand = drawer && !v.left;
  const other = fresh && !enough && asked ? (
    <p className="dgp-few">{zh ? `传画要 ${PASS_MIN} 个人，还差 ${PASS_MIN - players.length} 个` : `Pass It On takes ${PASS_MIN}: ${PASS_MIN - players.length} more to come`}</p>
  ) : fresh && enough && (
    <button type="button" className="btn dgp-way" onClick={() => (haptic(14), g("way", { w: "pass" }))}>
      <b>{zh ? "传画" : "Pass It On"}</b>
      <small>{zh ? "一起画，传着猜" : "all draw at once"}</small>
      <i>{zh ? "新玩法" : "New"}</i>
    </button>
  );
  // what the foot shows: the pens and what they are guessing, the pieces to tap, or everyone and one row
  const cover = drawing && drawer ? "pens" : tapping ? "tiles" : null;
  return (
    <NetFrame title={UI.gameDraw} rules={rules} onLeave={onLeave} dock={!hand}>
      <Wall at={board} onNeon={setNeon} quiet={v.phase === "pick" || (result && shown)} />
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      <div
        ref={stage}
        className={`dg is-net ${typing ? "is-typing" : ""}`}
        data-phase={result ? (shown ? "result" : "show") : v.phase}
        style={result ? ({ "--ink": color } as CSSProperties) : undefined}
      >
        {/* ---- the line above the board ---- */}
        <div className="dg-top" key={result ? `result-${shown}` : `${v.phase}-${solved}`}>
          {v.phase === "pick" && (
            <p className="dg-line">
              {drawer ? (
                zh ? (
                  "点一个词，马上开始"
                ) : (
                  "Tap a word to start"
                )
              ) : (
                <>
                  {zh ? "轮到" : ""} <b>{nameOf(v.drawer)}</b> {zh ? "画" : "draws"}
                </>
              )}
            </p>
          )}
          {drawing && drawer && (
            <>
              <span className="dg-peek is-word">
                <Word text={v.word ? tr(v.word) : ""} most={9} />
              </span>
              {clock}
              <PadTools tool={tool} onTool={setTool} canUndo={inkNow.canUndo} empty={inkNow.empty} onUndo={() => plate.current?.undo()} onWipe={() => plate.current?.wipe()} />
            </>
          )}
          {drawing && !drawer && (
            <>
              {clock}
              {solved && v.word ? (
                <p className="dg-answer is-got">
                  <Word as="b" text={tr(v.word)} most={9} className={zh ? "zh-display" : "en-display"} />
                </p>
              ) : tapping && pieces ? (
                <Slots words={[Array.from({ length: size }, (_, i) => (picked[i] === undefined ? "" : pieces[picked[i]]))]} pieces={size < (zh ? hint?.zh ?? 0 : (hint?.en.match(/[_\p{L}\p{N}]/gu) ?? []).length)} label={hintLabel} no={!!echo} />
              ) : slots ? (
                <Slots words={slots} label={hintLabel} no={!!echo} />
              ) : (
                <span className="dg-line">{hintLabel}</span>
              )}
              <span className="dg-kind">
                {hint?.kind && !solved ? (
                  <span>
                    <Lightbulb size={15} aria-label={zh ? "提示" : "Hint"} />
                    {tr(hint.kind)}
                  </span>
                ) : (
                  <small>{worth?.(v.d) ?? tr(DIFF_NAMES[v.d])}</small>
                )}
              </span>
            </>
          )}
          {result && shown && v.word && (
            <p className="dg-answer" lang={zh ? "zh-CN" : "en"}>
              <Word as="b" text={tr(v.word)} most={13} className={zh ? "zh-display" : "en-display"} />
              <small lang={zh ? "en" : "zh-CN"}>{zh ? v.word.en : v.word.zh}</small>
            </p>
          )}
        </div>

        {/* ---- the board ---- */}
        <div className="dg-stage">
          <div ref={board} className="dg-board">
            {hand ? (
              <DrawingPlate ref={plate} neon={neon} tool={tool} disabled={!drawing} label={tr(PLATE_LABELS.board)} wire={wire} onChange={setInkNow} />
            ) : (
              <NetPlate neon={neon} still={!drawing} />
            )}
            {v.phase === "pick" && drawer && v.choices?.length ? (
              <div className="dg-words">
                <WordCards choices={v.choices} onChoose={(k) => g("pick", { k })} worth={worth} />
              </div>
            ) : v.phase === "pick" ? (
              <div className="dg-wait">
                <CoverDish />
                <Waiting>{zh ? `${nameOf(v.drawer)} 在挑词` : `${nameOf(v.drawer)} is choosing a word`}</Waiting>
              </div>
            ) : null}
            {drawing && drawer && inkNow.empty && <p className="dg-tip">{zh ? "画吧！不能写字，不能说话" : "Draw! No letters, no talking"}</p>}
            {drawing && secs <= 10 && secs > 0 && (
              <span className="dg-last" key={secs} aria-hidden="true">
                {secs}
              </span>
            )}
            {echo && guessing && (
              <p className="dg-echo" key={echo.key} data-near={echo.near ? "" : undefined} role="status">
                {echo.near ? (zh ? `「${echo.text}」差一点！` : `"${echo.text}"? So close!`) : zh ? `「${echo.text}」不对` : `Not "${echo.text}"`}
              </p>
            )}
            {result && !shown && <button type="button" className="dg-skip" onClick={lights.skip} aria-label={zh ? "跳过" : "Skip"} />}
          </div>
        </div>

        {/* ---- under it: everyone, and one row for whatever this phone has to do; both keep their place
             (and the board its size) while something else covers them ---- */}
        <div className="dg-foot" data-cover={cover ?? undefined}>
          <People seats={seats} drawer={v.left ?? v.drawer} gain={gain} points={!once} />
          {guessing && !tapping ? (
            <form
              className="dg-rack dg-guess"
              onSubmit={(e) => {
                e.preventDefault();
                if (!guess.trim()) return;
                send(guess);
                setGuess("");
              }}
            >
              {typing && <Lately said={lately} />}
              <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder={zh ? "猜是什么" : "Your guess"} maxLength={DRAW_GUESS_MAX} enterKeyHint="send" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label={zh ? "猜是什么" : "Your guess"} />
              {pieces && !guess ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
                    setTiles(true);
                  }}
                >
                  <LayoutGrid size={18} aria-hidden="true" />
                  {zh ? "点字猜" : "Tap it"}
                </button>
              ) : (
                <button type="submit" className="btn btn-primary" disabled={!guess.trim()} onPointerDown={(e) => e.preventDefault()}>
                  <Send size={18} aria-hidden="true" />
                  {zh ? "猜" : "Guess"}
                </button>
              )}
            </form>
          ) : (
            <div className="dg-rack" key={result ? `next-${shown}` : `${v.phase}-${solved}`}>
              {v.phase === "pick" &&
                (drawer ? (
                  <>
                    {!v.rerolled && (
                      <button type="button" className="btn btn-ghost" onClick={() => g("reroll")}>
                        <RefreshCw size={18} aria-hidden="true" />
                        {other ? (zh ? "换三个" : "Reroll") : zh ? "换三个（一次）" : "Three others (once)"}
                      </button>
                    )}
                    {other}
                  </>
                ) : runs ? (
                  // a drawer who's away: the host takes one of their three words for them, unseen
                  <>
                    <HostButton onClick={() => g("pick", { any: true })}>{zh ? `替 ${nameOf(v.drawer)} 随便挑一个` : `Pick any word for ${nameOf(v.drawer)}`}</HostButton>
                    {other}
                  </>
                ) : (
                  <p className="dg-line">{!once ? (zh ? "第一个猜中的，分数翻倍" : "First to get it scores double") : watching ? (zh ? "这一出你看戏" : "You watch this one") : zh ? "准备好，一开画就猜" : "Get ready to guess"}</p>
                ))}
              {once && drawing && watching && <p className="dg-line">{zh ? "看出来了也别说" : "Know it? Keep it to yourself"}</p>}
              {drawing && solved && <p className="dg-line">{zh ? "你猜中了！看看还有谁" : "You got it! Who's next?"}</p>}
              {result && shown && (
                <>
                  <p className="dg-line is-outcome">
                    {v.solved.length
                      ? zh
                        ? `${v.solved.length} 人猜中`
                        : `${v.solved.length} got it`
                      : v.left
                        ? zh
                          ? `${gone} 不画了，${once ? "不算" : "不罚"}`
                          : once
                            ? `${gone} left. It doesn't count`
                            : `${gone} left. No penalty`
                        : v.alone
                          ? zh
                            ? once
                              ? "没人猜了，不算"
                              : "没人猜了，不罚"
                            : "Nobody left to guess"
                          : once
                            ? zh
                              ? "没人猜中"
                              : "Nobody got it"
                          : zh
                            ? `没人猜中，${nameOf(v.drawer)} ${custom ? "受罚" : "喝"}`
                            : `Nobody got it: ${nameOf(v.drawer)} ${custom ? "pays" : "drinks"}`}
                  </p>
                  {once ? (
                    (drawer && !v.left) || runs ? (
                      <button type="button" className="btn btn-lg btn-primary is-timed" style={{ "--next": `${BACK_MS}ms` } as CSSProperties} onClick={() => g("next")}>
                        <span>{zh ? "回大殿" : "Back to court"}</span>
                        <ArrowRight size={20} aria-hidden="true" />
                      </button>
                    ) : (
                      <Waiting>{zh ? "马上回大殿" : "Back to the court in a moment"}</Waiting>
                    )
                  ) : (drawer || isHost) && !watching ? (
                    <button type="button" className="btn btn-lg btn-primary" onClick={() => g("next")}>
                      <span>{v.upnext === null ? (zh ? "看这一圈的结果" : "See the lap") : v.upnext ? (zh ? `下一位：${nameOf(v.upnext)}` : `Next: ${nameOf(v.upnext)}`) : zh ? "下一位画" : "Next"}</span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </button>
                  ) : (
                    <Waiting>{ui("waitingFor", { name: nameOf(v.drawer) })}</Waiting>
                  )}
                </>
              )}
            </div>
          )}

          {cover === "pens" && (
            <div className="dg-cover">
              <div className="dg-rack">
                <Pens tool={tool} onTool={setTool} />
              </div>
              <div className="dg-said">
                {wrong.length ? (
                  <ul aria-label={zh ? "猜得差不多？点一下就算对" : "Close enough? Tap to count it"}>
                    {wrong.map((x) => (
                      <li key={x.n ?? x.text}>
                        <button type="button" data-near={x.near ? "" : undefined} onClick={() => g("accept", { text: x.text })} aria-label={zh ? `${nameOf(x.pid)}：${x.text}，算对` : `${nameOf(x.pid)}: ${x.text}. Count it`}>
                          <small>{nameOf(x.pid)}</small>
                          <span>{x.text}</span>
                          <Check size={16} strokeWidth={3.2} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dg-line">{v.solved.length ? (zh ? `${v.solved.length} 人猜中了` : `${v.solved.length} got it`) : zh ? "大家猜的会出现在这里，差不多就点它算对" : "Guesses land here. Close enough? Tap to count it"}</p>
                )}
              </div>
            </div>
          )}
          {cover === "tiles" && pieces && (
            <div className="dg-cover">
              <Lately said={lately} />
              <Tiles key={lang} pieces={pieces} size={size} picked={picked} onPicked={setPicked} onGuess={send} onType={() => setTiles(false)} />
            </div>
          )}
        </div>
        <p className="ui-visually-hidden" aria-live="polite">
          {result && shown && v.word ? (zh ? `答案是${v.word.zh}。${v.solved.length ? `猜中的有${v.solved.map(nameOf).join("、")}` : "没人猜中"}` : `The word was ${v.word.en}. ${v.solved.length ? `${v.solved.map(nameOf).join(", ")} got it` : "Nobody got it"}`) : ""}
        </p>
      </div>

      <AnimatePresence>
        {cheer && (
          <motion.div
            key={cheer.id}
            className={`draw-cheer ${cheer.big ? "is-big" : ""}`}
            role="status"
            initial={{ opacity: 0, y: -16, scale: cheer.big ? 0.7 : 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={cheer.big ? { type: "spring", stiffness: 380, damping: 16 } : undefined}
          >
            {cheer.big && <Check size={22} strokeWidth={3} aria-hidden="true" />}
            {cheer.text}
          </motion.div>
        )}
      </AnimatePresence>
    </NetFrame>
  );
}
