import { ArrowRight, Check, Hourglass, Pencil, PencilLine, RefreshCw, RotateCcw, SkipForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { DrawingPlate, type DrawingPlateHandle, type Tool } from "../../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../../components/plateLabels";
import { EYE_WORDS } from "../../../data/drawEye";
import type { T } from "../../../i18n";
import { haptic, sfx } from "../../../lib/sfx";
import { track } from "../../../lib/track";
import { HostButton, Waiting } from "../../../online/games/common";
import { NetFrame } from "../../../online/NetFrame";
import { SeatFace } from "../../../online/People";
import { useWatching } from "../../../online/players";
import { useRoom, useRoomEvent } from "../../../online/RoomContext";
import { PASS_MIN, SAID_MOST, saidIn, type PassView } from "../../../shared/drawPass";
import { INK_COLORS, type SeatView } from "../../../shared/protocol";
import { usePenaltyText, useStore } from "../../../store";
import { drawn } from "../eye";
import { Light, type LightHandle } from "../friend/Light";
import { linesOf, packLines } from "../lines";
import { loadEye } from "../loadEye";
import type { Neon } from "../neon/neon";
import { PadTools, Pens } from "../Pens";
import { drawSound } from "../sound";
import { useFuse } from "../useFuse";
import { useLights } from "../useLights";
import { useTyping } from "../useTyping";
import { Wall } from "../Wall";
import { Word } from "../Word";
import { DangoFace } from "./Dango";
import { useHand } from "./hand";
import { PassEndScreen } from "./PassEnd";
import { SaidText } from "./said";
import { Tell } from "./Tell";
import "../../../styles/draw.css";
import "../../../styles/draw-wall.css";
import "../../../styles/draw-pass.css";

export const PASS_NAME: T = { zh: "传画", en: "Pass It On" };
export const GEL = "#ff5fa2";
/** a drawing half done goes to the table this often: the phone may go, and then that is the drawing */
const SAVE_MS = 8000;
/** ...and a word half typed, this long after the last letter */
const TYPED_MS = 1200;
/** a drawing somebody else made lights up line by line in this long */
const SEEN_MS = 2000;

/** What each part of the screen is given. */
type Part = {
  v: PassView;
  neon: Neon | null;
  board: RefObject<HTMLDivElement | null>;
  secs: number;
  typing: boolean;
  me: string;
  /** somebody at the table, by name, also once they have gone */
  nameOf: (pid: string) => string;
};

/** Once, when the step's time runs out on the server's clock. */
function useTimeUp(endsAt: number, on: boolean, up: () => void) {
  const { offset } = useRoom();
  const call = useRef(up);
  call.current = up;
  useEffect(() => {
    if (!on || !endsAt) return;
    const t = window.setTimeout(() => call.current(), Math.max(0, endsAt - (Date.now() + offset)));
    return () => window.clearTimeout(t);
  }, [endsAt, on, offset]);
}

/** The seconds left. The host taps twice when nobody should wait any longer. */
function Clock({ secs, side }: { secs: number; side?: boolean }) {
  const { isHost, g } = useRoom();
  const zh = useStore().lang === "zh";
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 2600);
    return () => window.clearTimeout(t);
  }, [sure]);
  const cls = `dg-clock tabular ${side ? "is-side" : ""}`;
  const last = secs <= 10 ? "" : undefined;
  if (!isHost)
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
        if (sure) g("skip");
        setSure(!sure);
      }}
      aria-label={sure ? (zh ? "不等了" : "Time's up") : zh ? `还剩 ${secs} 秒，点两下就不等了` : `${secs} seconds left. Tap twice to call time`}
    >
      {sure ? (
        zh ? "不等了？" : "Call time?"
      ) : (
        <>
          {secs}
          <SkipForward size={14} aria-hidden="true" />
        </>
      )}
    </button>
  );
}

/** Everyone, in the order the pages go round: who is still at it, who has finished. A tap on somebody still at it hurries them. */
function Round({ v, me, nameOf }: { v: PassView; me: string; nameOf: (pid: string) => string }) {
  const { room, act } = useRoom();
  const zh = useStore().lang === "zh";
  const many = v.order.length > 7;
  /** (a table of twenty: ten in a row) */
  const crowd = v.order.length > 14;
  const [hit, setHit] = useState<{ pid: string; n: number } | null>(null);
  return (
    <section className="dg-people dgp-round" data-many={many ? "" : undefined} data-crowd={crowd ? "" : undefined} style={{ "--across": many ? Math.ceil(v.order.length / 2) : v.order.length } as CSSProperties} aria-label={zh ? "大家" : "Everyone"}>
      <ul>
        {v.order.map((pid) => {
          const seat = room?.seats.find((s) => s.id === pid && !s.watch);
          const done = v.done.includes(pid);
          const size = crowd ? 29 : many ? 36 : 44;
          const name = nameOf(pid);
          const body = (
            <>
              <span className="dg-face" key={hit?.pid === pid ? hit.n : 0} data-hit={hit?.pid === pid ? "" : undefined}>
                {seat ? <SeatFace seat={seat} size={size} /> : <DangoFace size={size} />}
                <span className={`dg-brush ${done || !seat ? "is-done" : ""}`}>
                  {done || !seat ? <Check size={many ? 12 : 14} strokeWidth={3.4} aria-label={zh ? "好了" : "done"} /> : <Pencil size={many ? 10 : 12} strokeWidth={2.8} aria-label={zh ? "还没好" : "not done yet"} />}
                </span>
              </span>
              <span className="dg-name">{seat ? name : zh ? "团子" : "Dumpling"}</span>
            </>
          );
          return (
            <li key={pid} data-done={done ? "" : undefined} data-me={pid === me ? "" : undefined}>
              {seat && !done && pid !== me ? (
                <button
                  type="button"
                  onClick={() => {
                    act({ a: "poke", pid });
                    setHit((h) => ({ pid, n: (h?.n ?? 0) + 1 }));
                  }}
                  aria-label={zh ? `催一下 ${name}` : `Hurry ${name}`}
                >
                  {body}
                </button>
              ) : (
                <div>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** How many are still at it, in words, and what can be done about it. */
function Others({ v, what, poke = true }: { v: PassView; what: (n: number) => string; poke?: boolean }) {
  const { room } = useRoom();
  const zh = useStore().lang === "zh";
  const left = v.order.filter((pid) => !v.done.includes(pid) && room?.seats.some((s) => s.id === pid && !s.watch)).length;
  return (
    <Waiting>
      <span>
        <span className="dgp-left">
          {what(left)}
          {poke && left > 0 && (zh ? "，" : ".")}
        </span>{" "}
        {poke && left > 0 && <span className="dgp-left">{zh ? "点头像催一催" : "Tap a face to hurry them"}</span>}
      </span>
    </Waiting>
  );
}

/* ------------------------------------------------------------ a word to begin with */

const KINDS: Record<1 | 2 | 3, T> = { 1: { zh: "好画", en: "Easy" }, 2: { zh: "难一点", en: "Harder" }, 3: { zh: "怪话", en: "Silly" } };

function WordPage({ v, board, secs, typing, me, nameOf }: Part) {
  const { g, isHost } = useRoom();
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const [own, setOwn] = useState("");
  const task = v.task!;
  const done = v.done.includes(me);
  return (
    <>
      <div className="dg-top" key={done ? "done" : "choose"}>
        <Clock secs={secs} side />
        <p className="dg-line dgp-line">{done ? (zh ? "这是你的词，别说出来" : "Your word. Keep it to yourself") : zh ? "挑一个词，你来画第一笔" : "Pick a word. You draw it first"}</p>
        {!done && !task.rerolled ? (
          <button type="button" className="icon-btn dgp-other" onClick={() => (sfx.shuffle(), g("reroll"))} aria-label={zh ? "换三个（一次）" : "Three others (once)"}>
            <RefreshCw size={20} aria-hidden="true" />
          </button>
        ) : (
          <i className="dgp-other" />
        )}
      </div>
      <div className="dg-stage">
        <div ref={board} className="dg-board">
          {done && task.mine ? (
            <div className="dgp-big">
              <SaidText said={task.mine} most={6} />
              <small>{zh ? "大家都挑好，就一起画" : "Once everyone has theirs, you all draw"}</small>
            </div>
          ) : typing ? (
            // (with the keyboard up there is no room for three cards: what they are writing instead, as it will be read)
            <div className="dgp-big">
              {own.trim() ? (
                <SaidText said={own.trim()} most={6} />
              ) : (
                <small>{zh ? "写个只有你们懂的梗" : "An inside joke works best"}</small>
              )}
            </div>
          ) : (
            <div className="dg-words">
              <div className="draw-choices">
                {task.choices!.map(({ said, d }, k) => (
                  <button key={said.zh} type="button" className={`draw-choice is-d${d}`} onClick={() => (haptic(12), sfx.tap(), g("word", { k }))}>
                    <Word text={tr(said)} most={11} className={`draw-choice-word ${zh ? "zh-display" : "en-display"}`} />
                    <span className="draw-choice-other">{zh ? said.en : said.zh}</span>
                    <span className="draw-choice-tag">{tr(KINDS[d])}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="dg-foot">
        <Round v={v} me={me} nameOf={nameOf} />
        {done ? (
          <div className="dg-rack">
            <button type="button" className="btn btn-ghost" onClick={() => g("undo")}>
              {zh ? "换一个词" : "Another word"}
            </button>
            {isHost ? <HostButton onClick={() => g("way", { w: "guess" })}>{zh ? "换回你画我猜" : "Back to Draw & Guess"}</HostButton> : <Others v={v} poke={false} what={(n) => (zh ? `还有 ${n} 个人在挑` : `${n} still choosing`)} />}
          </div>
        ) : (
          <form
            className="dg-rack dg-guess"
            onSubmit={(e) => {
              e.preventDefault();
              if (!own.trim()) return;
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              g("word", { text: own });
            }}
          >
            <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder={zh ? "或者自己写一个" : "Or write your own"} maxLength={SAID_MOST} enterKeyHint="done" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label={zh ? "自己写一个词" : "Your own word"} />
            <button type="submit" className="btn btn-primary" disabled={!own.trim()} onPointerDown={(e) => e.preventDefault()}>
              {zh ? "就它" : "Use it"}
            </button>
          </form>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------ drawing */

/** the pen that was last in this hand: the same one next time */
let inHand: Tool = { color: INK_COLORS[0], width: BRUSHES[1], erasing: false };

function DrawPage({ v, neon, board, secs, me, nameOf }: Part) {
  const { g, room } = useRoom();
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const task = v.task!;
  const done = v.done.includes(me);
  const plate = useRef<DrawingPlateHandle>(null);
  const [tool, setTool] = useState<Tool>(() => ({ ...inHand, erasing: false }));
  const [ink, setInk] = useState({ empty: true, canUndo: false });
  const saved = useRef("");
  useEffect(() => {
    inHand = tool;
  }, [tool]);
  // (this phone came back to a drawing it had begun)
  useEffect(() => {
    const mine = typeof task.mine === "string" ? task.mine : "";
    saved.current = mine;
    if (mine) plate.current?.load(linesOf(mine).map((l) => ({ ...l })));
    drawSound.ready();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** What is on the board goes to the table: as it is so far, or as my page. */
  const give = useCallback(
    (final: boolean) => {
      const code = packLines(plate.current?.all() ?? []);
      if (final ? !code : code === saved.current) return false;
      saved.current = code;
      g("page", { n: v.step, ink: code, final });
      return true;
    },
    [g, v.step],
  );
  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => give(false), SAVE_MS);
    return () => window.clearInterval(t);
  }, [done, give]);
  useTimeUp(v.endsAt, !done, () => void give(true));

  const from = v.step > 0 ? nameOf(task.from) : "";
  const next = room?.seats.find((s) => s.id === task.to);
  return (
    <>
      <div className="dg-top">
        <span className="dg-peek is-word dgp-peek">
          <SaidText said={task.said ?? ""} most={6} rows={2} quote={false} />
        </span>
        <Clock secs={secs} />
        {done ? <i className="dgp-other" /> : <PadTools tool={tool} onTool={setTool} canUndo={ink.canUndo} empty={ink.empty} onUndo={() => plate.current?.undo()} onWipe={() => plate.current?.wipe()} />}
      </div>
      <div className="dg-stage">
        <div ref={board} className="dg-board">
          <DrawingPlate ref={plate} neon={neon} tool={tool} disabled={done || secs === 0} label={tr(PLATE_LABELS.board)} onChange={setInk} />
          {ink.empty && !done && (
            <div className="dgp-big is-task">
              <small>{from ? (zh ? `${from} 说上一幅是` : `${from} says it was`) : zh ? "画你的词" : "Draw your word"}</small>
              <SaidText said={task.said ?? ""} most={6} />
              <small>{from ? (zh ? "就画这个，别写字" : "Draw that. No letters") : zh ? "别写字" : "No letters"}</small>
            </div>
          )}
          {!done && secs <= 10 && secs > 0 && (
            <span className="dg-last" key={secs} aria-hidden="true">
              {secs}
            </span>
          )}
        </div>
      </div>
      <div className="dg-foot" data-cover={done ? undefined : "pens"}>
        <Round v={v} me={me} nameOf={nameOf} />
        <div className="dg-rack">
          {done && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => g("undo")}>
                <PencilLine size={18} aria-hidden="true" />
                {zh ? "再改改" : "Fix it"}
              </button>
              <Others v={v} what={(n) => (zh ? `还有 ${n} 个人在画` : `${n} still drawing`)} />
            </>
          )}
        </div>
        {!done && (
          <div className="dg-cover">
            <div className="dg-rack">
              <Pens tool={tool} onTool={setTool} />
            </div>
            <button
              type="button"
              className="btn btn-lg btn-primary btn-block dgp-give"
              disabled={ink.empty}
              onClick={() => {
                plate.current?.lift();
                if (!give(true)) return;
                sfx.lift();
                haptic([10, 30, 14]);
              }}
            >
              <span>{zh ? `画好了，传给 ${nameOf(task.to)}` : `Done. Pass it to ${nameOf(task.to)}`}</span>
              {next ? <SeatFace seat={next} size={30} /> : <ArrowRight size={20} aria-hidden="true" />}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------ what is it? */

function GuessPage({ v, neon, board, secs, typing, me, nameOf }: Part) {
  const { g } = useRoom();
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const task = v.task!;
  const done = v.done.includes(me);
  const lines = useMemo(() => linesOf(task.ink), [task.ink]);
  const light = useRef<LightHandle>(null);
  const [text, setText] = useState(() => (task.mine ? saidIn(task.mine, zh) : ""));
  /** what 团子 takes it for, and everything it has said so far */
  const [says, setSays] = useState<{ key: number; text: string } | null>(null);
  useEffect(() => {
    if (!says) return;
    const t = window.setTimeout(() => setSays(null), 3200);
    return () => window.clearTimeout(t);
  }, [says]);
  const tried = useRef<number[]>([]);
  const helped = useRef(false);
  const sent = useRef(text);
  const [busy, setBusy] = useState(false);

  // it lights up line by line, as it was drawn; a tap on the board, and it does again
  const look = useCallback(() => light.current?.play(lines, () => {}, () => {}, { ms: SEEN_MS, hush: true, bare: true }), [lines]);
  useEffect(() => {
    if (neon) look();
    else light.current?.show(lines);
  }, [neon, look, lines]);
  useEffect(() => void loadEye().catch(() => {}), []);

  /** 团子 looks at it: its best guess of those it hasn't made yet. */
  const ask = async (): Promise<string> => {
    const eye = await loadEye();
    const sure = drawn(lines) ? eye.look(lines) : null;
    let best = -1;
    sure?.forEach((p, i) => {
      if (!tried.current.includes(i) && (best < 0 || p > sure[best])) best = i;
    });
    if (best < 0) best = Math.floor(Math.random() * EYE_WORDS.length);
    tried.current.push(best);
    return tr(EYE_WORDS[best]);
  };
  const give = useCallback(
    (said: string, final: boolean) => {
      const t = said.trim();
      if (final ? !t : t === sent.current) return;
      sent.current = t;
      g("page", { n: v.step, text: t, final, ...(helped.current ? { dango: true } : {}) });
    },
    [g, v.step],
  );
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => give(text, false), TYPED_MS);
    return () => window.clearTimeout(t);
  }, [text, done, give]);
  useTimeUp(v.endsAt, !done, () => {
    if (text.trim()) return give(text, true);
    helped.current = true;
    void ask().then((said) => (setText(said), give(said, true)), () => {});
  });

  return (
    <>
      <div className="dg-top">
        <Clock secs={secs} side />
        <p className="dg-line dgp-line">{done ? (zh ? "你说这是" : "You say it's") : zh ? <><b>{nameOf(task.from)}</b> <span className="dgp-left">画的是什么？</span></> : <><span className="dgp-left">What did</span> <b>{nameOf(task.from)}</b> <span className="dgp-left">draw?</span></>}</p>
        <button type="button" className="icon-btn dgp-other" onClick={look} aria-label={zh ? "再看它画一遍" : "Watch it drawn again"}>
          <RotateCcw size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="dg-stage">
        <div ref={board} className="dg-board">
          <Light ref={light} neon={neon} gel={GEL} />
          <button type="button" className="dg-skip" onClick={look} aria-label={zh ? "再看它画一遍" : "Watch it drawn again"} />
          {done && task.mine && (
            <p className="dgp-tag">
              <SaidText said={task.mine} most={9} />
            </p>
          )}
          {!done && secs <= 10 && secs > 0 && (
            <span className="dg-last" key={secs} aria-hidden="true">
              {secs}
            </span>
          )}
        </div>
      </div>
      <div className="dg-foot">
        <Round v={v} me={me} nameOf={nameOf} />
        {done ? (
          <div className="dg-rack">
            <button type="button" className="btn btn-ghost" onClick={() => g("undo")}>
              <PencilLine size={18} aria-hidden="true" />
              {zh ? "改一下" : "Change it"}
            </button>
            <Others v={v} what={(n) => (zh ? `还有 ${n} 个人在想` : `${n} still thinking`)} />
          </div>
        ) : (
          <form
            className="dg-rack dg-guess dgp-guess"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              give(text, true);
              sfx.lift();
              haptic([10, 30, 14]);
            }}
          >
            <button
              type="button"
              className="dgp-ask"
              disabled={busy}
              onPointerDown={(e) => typing && e.preventDefault()}
              onClick={() => {
                setBusy(true);
                haptic(10);
                void ask()
                  .then(
                    (said) => {
                      // (what they have written themselves stays: then 团子 only says what it thinks)
                      if (!text.trim() || helped.current) {
                        helped.current = true;
                        setText(said);
                      }
                      setSays({ key: tried.current.length, text: said });
                      drawSound.babble(said.length);
                    },
                    () => {},
                  )
                  .finally(() => setBusy(false));
              }}
              aria-label={zh ? "想不出来？问团子" : "No idea? Ask Dumpling"}
            >
              <DangoFace size={34} pose={busy ? "point" : "idle"} />
              <span>{zh ? "问我" : "Ask"}</span>
              {says && (
                <span className="dgp-hint" key={says.key}>
                  {zh ? `我看像${says.text}` : `Looks like: ${says.text}`}
                </span>
              )}
            </button>
            <input
              value={text}
              onChange={(e) => {
                helped.current = false;
                setText(e.target.value);
              }}
              placeholder={zh ? "看着像……" : "What is it?"}
              maxLength={SAID_MOST}
              enterKeyHint="send"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label={zh ? "这画的是什么" : "What is it?"}
            />
            <button type="submit" className="btn btn-primary" disabled={!text.trim()} onPointerDown={(e) => e.preventDefault()}>
              {zh ? "就它" : "Done"}
            </button>
          </form>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------ somebody who looks on */

const DOING: Record<"word" | "draw" | "guess", T> = {
  word: { zh: "大家在挑词", en: "Everyone is choosing a word" },
  draw: { zh: "大家在一起画", en: "Everyone is drawing" },
  guess: { zh: "大家在猜上一个人画的", en: "Everyone is reading a drawing" },
};

function LookOn({ v, board, secs, me, nameOf }: Part) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  const watching = useWatching();
  const Icon = v.phase === "guess" ? Hourglass : Pencil;
  return (
    <>
      <div className="dg-top">
        <Clock secs={secs} side />
        <p className="dg-line dgp-line">{tr(DOING[v.phase as "word"])}</p>
        <i className="dgp-other" />
      </div>
      <div className="dg-stage">
        <div ref={board} className="dg-board">
          <div className="dgp-big">
            <Icon size={56} strokeWidth={1.8} aria-hidden="true" />
            <small>{watching ? (zh ? "画完一起看笑话" : "The fun part comes when they're done") : zh ? "这一轮已经开始了，下一轮一起画" : "This round is under way. You're in the next one"}</small>
          </div>
        </div>
      </div>
      <div className="dg-foot">
        <Round v={v} me={me} nameOf={nameOf} />
        <div className="dg-rack" />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ all of it */

/**
 * 传画 online: everyone has a word and draws it at once, on the same wall 你画我猜 has; then the glass with the drawing on it
 * flies off to the next phone round the table, and another one comes in. What it is taken for goes on to be drawn. At the
 * end every book is told on every screen at once (Tell.tsx), and the drawings hang on the street (PassEnd.tsx).
 */
export function NetPass({ v: live, onLeave }: { v: PassView; onLeave: () => void }) {
  const { me, nameOf: here, offset, room, screen, isHost } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  // (names stay known after a seat is gone)
  const names = useRef(new Map<string, string>());
  useMemo(() => {
    for (const s of (room?.seats ?? []) as SeatView[]) names.current.set(s.id, s.name);
  }, [room]);
  const nameOf = useCallback((pid: string) => names.current.get(pid) ?? here(pid), [here]);

  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const v = useHand(live, board, neon);
  const { calm } = useLights(neon, GEL);
  const typing = useTyping(stage);
  const works = v.phase === "word" || v.phase === "draw" || v.phase === "guess";
  const secs = useFuse(neon, { seconds: Math.max(1, v.whole / 1000), running: works, round: v.round * 100 + v.step + (v.phase === "word" ? 50 : 0), gel: GEL, endsAt: v.endsAt, offset, quiet: screen });
  const page = `${v.round}.${v.phase}.${v.step}`;
  useEffect(() => {
    if (!works) return;
    calm();
    if (v.phase === "word") neon?.set([]);
    // (each page starts from a wall that is only a wall)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, neon, calm]);
  // (a round begun is counted once, by the phone of whoever runs the table: lib/track.ts)
  const counted = useRef(0);
  useEffect(() => {
    if (!isHost || live.phase !== "word" || counted.current === live.round) return;
    counted.current = live.round;
    track(live.round > 1 ? "again" : "start", "draw-pass", "net");
  }, [isHost, live.phase, live.round]);

  // somebody is waiting for this phone
  const [hurry, setHurry] = useState<{ key: number; who: string } | null>(null);
  useRoomEvent((e) => {
    if (e.k !== "poke" || e.pid !== me || live.done.includes(me)) return;
    const key = Date.now();
    setHurry({ key, who: nameOf(e.by) });
    window.setTimeout(() => setHurry((h) => (h?.key === key ? null : h)), 1700);
  });

  const rules: ReactNode = (
    <p>
      {zh
        ? `每人挑一个词，也可以自己写，然后所有人一起画，画板四周烧着的灯管就是时间。画好了，画传给下一个人；他只看得到画，看着像什么就写什么。他写的再传给下一个人，照着字画。就这样一幅画、一句话地传下去，谁都不用等。想不出来就点团子，它帮你看一眼。最后每个词从头到尾放一遍，看它是在哪一步变了样：画那一幅的人和猜它的人${custom ? "一起受罚" : "碰一杯"}。好笑就使劲点「哈哈」，被笑得最多的人是这一轮的冠军。${PASS_MIN} 个人起，人多更好笑。`
        : `Everyone picks a word, or writes one, and everyone draws at once; the tube round the board burning down is the clock. Your drawing goes to the next person, who sees only the drawing and writes what it looks like. What they wrote goes on to be drawn, and so on round the table, with nobody waiting for a turn. No idea? Tap Dumpling and it will have a look. At the end every word is told from start to finish, to see where it went wrong: whoever drew that picture and whoever read it ${custom ? "take the penalty together" : "drink together"}. Laughing? Tap "Ha": whoever gets the most laughs wins the round. For ${PASS_MIN} or more; the more, the funnier.`}
    </p>
  );
  if (v.phase === "end")
    return (
      <NetFrame title={PASS_NAME} rules={rules} onLeave={onLeave} follow={false}>
        <PassEndScreen v={v} nameOf={nameOf} />
      </NetFrame>
    );
  const part: Part = { v, neon, board, secs, typing, me, nameOf };
  const mine = !!v.task;
  return (
    <NetFrame title={PASS_NAME} rules={rules} onLeave={onLeave} dock={false}>
      <Wall at={board} onNeon={setNeon} quiet={v.phase !== "draw"} />
      <div ref={stage} className={`dg is-net is-pass ${typing ? "is-typing" : ""}`} data-page={v.phase} key={v.phase === "show" ? "show" : `${page}.${mine}`}>
        {v.phase === "show" ? <Tell v={v} neon={neon} board={board} nameOf={nameOf} /> : !mine ? <LookOn {...part} /> : v.phase === "word" ? <WordPage {...part} /> : v.phase === "draw" ? <DrawPage {...part} /> : <GuessPage {...part} />}
      </div>
      <AnimatePresence>
        {hurry && (
          <motion.div key={hurry.key} className="draw-cheer dgp-hurry" role="status" initial={{ opacity: 0, y: -16, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ type: "spring", stiffness: 420, damping: 15 }}>
            {zh ? `${hurry.who} 催你啦` : `${hurry.who} is waiting for you`}
          </motion.div>
        )}
      </AnimatePresence>
    </NetFrame>
  );
}
