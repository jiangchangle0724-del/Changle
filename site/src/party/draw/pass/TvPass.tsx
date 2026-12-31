import { ArrowDown, Check, Pencil } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { reduced } from "../../../lib/motion";
import { sfx } from "../../../lib/sfx";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import type { PassPage, PassView } from "../../../shared/drawPass";
import type { SeatView } from "../../../shared/protocol";
import { RoundTag, TvClock, TvShow, useConfetti, useLang, useSeats } from "../../../tv/show";
import { usePenaltyText } from "../../../store";
import { Light, type LightHandle } from "../friend/Light";
import { LapEnd } from "../LapEnd";
import { linesOf } from "../lines";
import type { Neon } from "../neon/neon";
import { Replay } from "../Replay";
import { TvStreet } from "../TvStreet";
import { glows, Wall } from "../Wall";
import { Clink, useClink } from "./Clink";
import { DangoFace } from "./Dango";
import { Laughs, useLaughs, useOthersLaugh } from "./Ha";
import { loadLaughter, roar } from "./laughter";
import { SaidText } from "./said";
import { stand, useTelling } from "./Tell";
import { useBooks } from "./useBooks";
import { passedWords, passLines, passPieces } from "./words";
import "../../../styles/draw-wall.css";
import "../../../styles/draw-pass.css";
import "../../../styles/tv-draw.css";
import "../../../styles/tv-pass.css";

const NAME = { zh: "传画", en: "Pass It On" };
const GEL = "#ff5fa2";

/** where the `i`th of `n` sits: round an oval table, the first at the top, and on clockwise (px from its middle on the 1600x900 stage) */
function sits(i: number, n: number): [number, number] {
  const a = -Math.PI / 2 + (i / n) * 2 * Math.PI;
  return [Math.cos(a) * 640, Math.sin(a) * 288];
}

/** While everyone is busy: the table from above, a pane of glass before everybody, and with every step each pane goes on to the next. */
function RingOf({ v, seat, name, sound }: { v: PassView; seat: (pid: string) => SeatView | undefined; name: (pid: string) => string; sound: boolean }) {
  const { tx } = useLang();
  const n = v.order.length;
  const small = n > 9;
  const crowd = n > 14;
  const face = crowd ? 58 : small ? 70 : 92;
  const was = useRef(v.step);
  useEffect(() => {
    if (was.current === v.step) return;
    was.current = v.step;
    if (!sound) return;
    sfx.whoosh(0.7, true);
    const t = window.setTimeout(() => sfx.woodblock(1.2, 0.7), 760);
    return () => window.clearTimeout(t);
  }, [v.step, sound]);
  const left = v.order.filter((pid) => !v.done.includes(pid) && seat(pid) && !seat(pid)!.watch).length;
  const title = v.phase === "word" ? tx("每人挑一个词", "Everyone picks a word") : v.phase === "draw" ? tx("一起画！", "Everyone draws!") : tx("画的是什么？", "What is it?");
  const line =
    v.phase === "word"
      ? tx("也可以自己写一个，别让人看见", "Or write your own. Don't let anyone see")
      : v.phase === "draw"
        ? v.step
          ? tx("照着上一个人写的画", "Draw what the last person wrote")
          : tx("画自己挑的词，不能写字", "Draw your word. No letters")
        : tx("看上一个人的画，写下来", "Look at the last person's drawing, and write it down");
  return (
    <div className="tvps-table" data-small={small ? "" : undefined} data-crowd={crowd ? "" : undefined} style={{ "--face": `${face}px` } as CSSProperties}>
      <i className="tvps-oval" />
      {v.phase !== "word" &&
        v.order.map((_, book) => {
          // (the pane is the book's: it stands before whoever has it at this step)
          const [x, y] = sits((book + v.step) % n, n);
          const on = v.done.includes(v.order[(book + v.step) % n]);
          return (
            <span key={book} className="tvps-pane" data-on={on ? "" : undefined} style={{ transform: `translate(${(x * 0.75).toFixed(1)}px, ${(y * 0.6).toFixed(1)}px)`, transitionDelay: `${(book % 5) * 45}ms` }}>
              {on ? <Check size={crowd ? 24 : small ? 30 : 40} strokeWidth={3.2} /> : <Pencil size={crowd ? 20 : small ? 26 : 34} strokeWidth={2.2} />}
            </span>
          );
        })}
      {v.order.map((pid, i) => {
        const [x, y] = sits(i, n);
        const s = seat(pid);
        const here = s && !s.watch;
        const done = v.done.includes(pid);
        return (
          <span key={pid} className="tvps-seat" data-done={done ? "" : undefined} style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}>
            {here ? <SeatFace seat={s} size={face} /> : <DangoFace size={face} />}
            <b>{here ? name(pid) : tx("团子", "Dumpling")}</b>
          </span>
        );
      })}
      <div className="tvps-middle">
        <div>
          <TvClock endsAt={v.endsAt} total={v.whole} sound={sound} size={126} />
          <h1>{title}</h1>
        </div>
        <p>{left ? line : tx("都好了！", "All done!")}</p>
        {v.phase !== "word" && (
          <span className="tvps-steps" aria-label={tx(`第 ${v.step + 1} 步，共 ${v.steps} 步`, `Step ${v.step + 1} of ${v.steps}`)}>
            {Array.from({ length: v.steps }, (_, k) => (
              <i key={k} data-at={k === v.step ? "" : k < v.step ? "past" : undefined}>
                {k % 2 ? tx("猜", "Guess") : tx("画", "Draw")}
              </i>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

/** A book as it is told, on the right of the board: every page as it goes up. A drawing only once the board has finished with it (`lighting`): nothing here gives it away. */
function Pages({ pages, off, lighting, seat, by }: { pages: PassPage[]; off: number; lighting: boolean; seat: (pid: string) => SeatView | undefined; by: (p: PassPage) => string }) {
  const { tx } = useLang();
  const list = useRef<HTMLOListElement>(null);
  return (
    <ol ref={list} className="tvps-pages" data-many={pages.length > 5 ? "" : undefined}>
      <AnimatePresence initial={false}>
        {pages.map((p, i) => (
          <motion.li
            key={i}
            layout={!reduced()}
            data-pic={p.ink ? "" : undefined}
            data-ok={p.ok === undefined ? undefined : p.ok ? "yes" : i === off ? "off" : "no"}
            data-last={i === pages.length - 1 ? "" : undefined}
            initial={reduced() ? { opacity: 0 } : { opacity: 0, x: 90 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
          >
            {p.dango ? <DangoFace size={58} /> : <SeatFace seat={seat(p.by)} size={58} />}
            <small>
              {by(p)}
              <i>{i === 0 ? tx("的词", "'s word") : p.ink ? (p.dango ? tx("描的", " traced") : tx("画的", " drew")) : tx("说是", " saw")}</i>
            </small>
            {!p.ink ? (
              <SaidText said={p.said ?? ""} most={9} rows={2} />
            ) : lighting && i === pages.length - 1 ? (
              <span className="tvps-busy">
                <Pencil size={40} strokeWidth={2.2} aria-hidden="true" />
              </span>
            ) : (
              <Replay ink={linesOf(p.ink)} play={false} />
            )}
            {i === off && <em>{tx("从这儿歪了", "It went off here")}</em>}
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

/**
 * 传画 on the big screen. While everyone draws or guesses it shows the table and nothing of what is on it: who is still at
 * it, the clock, and every pane of glass going on to the next one round. Then it tells the books, one after another: the
 * drawing, large, lighting up line by line, what it was taken for, and beside it the whole way it has come.
 */
export function TvPass({ v, sound }: { v: PassView; sound: boolean }) {
  const { zh, tx } = useLang();
  const { seats, players, seat: at } = useSeats();
  const { code } = useRoom();
  // (whoever has gone is still shown, by face and name)
  const known = useRef(new Map<string, SeatView>());
  useMemo(() => {
    for (const s of seats) known.current.set(s.id, s);
  }, [seats]);
  const seat = useCallback((pid: string) => at(pid) ?? known.current.get(pid), [at]);
  const nameOf = useCallback((pid: string) => seat(pid)?.name ?? "?", [seat]);
  const by = (p: PassPage) => (p.dango ? tx("团子", "Dumpling") : nameOf(p.by));

  const room = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const [flat, setFlat] = useState(() => !glows());
  const { laughs, add } = useLaughs();
  // (the phones are silent beside a big screen: it laughs for all of them)
  useOthersLaugh((n) => (add(n), sound && roar(n)));
  useEffect(() => {
    if (sound && v.phase === "guess") loadLaughter();
  }, [sound, v.phase]);
  const burst = useConfetti();

  const ends = v.phase === "end";
  const books = useBooks(code, ends ? v.round : 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pieces = useMemo(() => (v.end ? passPieces(v.end, books, v.round, zh, nameOf) : []), [ends, v.round, books, zh]);
  const wall = (
    <>
      <div ref={room} className="tvdr-room" />
      {(!ends || flat) && <Wall at={board} onNeon={setNeon} inside={room} quiet={v.phase !== "draw"} />}
    </>
  );
  // (nothing is on the wall while everyone is busy: only its bricks and a little light)
  useEffect(() => {
    if (!neon || v.phase === "show") return;
    neon.set([]);
    Object.assign(neon.look, { frame: -1, gelLight: 0.1, gel: GEL });
    neon.wake();
  }, [neon, v.phase, v.step]);

  if (v.end) {
    const top = players
      .map((s) => ({ id: s.id, name: s.name, pts: v.end!.laughs[s.id] ?? 0, face: <SeatFace seat={s} size={48} /> }))
      .filter((p) => p.pts > 0)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 3);
    const passed = passedWords(v.round, v.end.books.length, zh);
    const tag = <RoundTag>{tx(`第 ${v.round} 轮`, `Round ${v.round}`)}</RoundTag>;
    return (
      <TvShow game="draw" name={NAME} className={`tvdr is-pass ${flat ? "" : "is-street"}`} phase="final" set={wall} round={tag}>
        {flat ? (
          <div className="tvps-flat">
            <LapEnd zh={zh} lap={v.round} passed={passed} top={top} awards={passLines(v.end.awards, zh, nameOf)} pieces={pieces} actions={null} />
          </div>
        ) : (
          <TvStreet zh={zh} inside={room} sound={sound} top={top} awards={passLines(v.end.awards, zh, nameOf)} pieces={pieces} passed={passed} onArrive={() => burst({ x: 0.5, y: 0.2, count: 260, spread: 130, power: 24 })} onFlat={() => setFlat(true)} />
        )}
      </TvShow>
    );
  }
  if (v.show)
    return (
      <TvShow game="draw" name={NAME} className="tvdr is-pass is-telling" phase="show" set={wall} round={<RoundTag>{tx(`第 ${v.show.book + 1} 本，共 ${v.show.of} 本`, `${v.show.book + 1} of ${v.show.of}`)}</RoundTag>}>
        <Telling v={v} neon={neon} board={board} seat={seat} by={by} sound={sound} />
        <Laughs laughs={laughs} className="is-stage" />
      </TvShow>
    );
  return (
    <TvShow game="draw" name={NAME} className="tvdr is-pass" phase={v.phase} set={wall} round={<RoundTag>{tx(`第 ${v.round} 轮`, `Round ${v.round}`)}</RoundTag>}>
      <RingOf v={v} seat={seat} name={nameOf} sound={sound} />
    </TvShow>
  );
}

function Telling({ v, neon, board, seat, by, sound }: { v: PassView; neon: Neon | null; board: React.RefObject<HTMLDivElement | null>; seat: (pid: string) => SeatView | undefined; by: (p: PassPage) => string; sound: boolean }) {
  const { tx } = useLang();
  const { room } = useRoom();
  const { isCustom: custom, text: pen } = usePenaltyText();
  const s = v.show!;
  const light = useRef<LightHandle>(null);
  useTelling(v, neon, light, sound, sound);
  const { drawing, was, took, off, k } = stand(s);
  const last = s.pages[s.pages.length - 1];
  const owner = seat(s.owner);
  const guilty = off > 0 ? [s.pages[off - 1], s.pages[off]] : [];
  const two = guilty.filter((p) => !p.dango && room?.seats.some((x) => x.id === p.by && !x.watch));
  const hit = useClink(sound);
  return (
    <>
      <div ref={board} className="tvdr-board tvps-board">
        <Light ref={light} neon={neon} gel={GEL} />
        {!s.over && !was && (
          <div className="dgp-big is-cover" key={`${s.book}`}>
            <SeatFace seat={owner} size={190} />
            <span>{tx(`${owner?.name ?? ""}的词`, `${owner?.name ?? ""}'s word`)}</span>
            <small>{tx("传了一圈，变成什么了？", "What became of it?")}</small>
          </div>
        )}
        {!s.over && was && !drawing && (
          <div className="dgp-big is-word" key={`${s.book}.word`}>
            <small>{tx("一开始是", "It began as")}</small>
            <SaidText said={was.said ?? ""} most={6} />
          </div>
        )}
        {s.over && (
          <div className="tvps-over" style={{ "--ink": off < 0 ? "var(--go)" : "var(--gel-amber)" } as CSSProperties}>
            <SaidText said={s.pages[0].said ?? ""} most={7} rows={2} className="is-first" />
            <ArrowDown size={64} strokeWidth={3} aria-hidden="true" />
            <SaidText said={last.said ?? ""} most={6} rows={2} className="is-last" />
            {guilty.length ? (
              <div className="tvps-two">
                <Clink who={guilty.map((p, i) => (p.dango ? <DangoFace key={i} size={96} /> : <SeatFace key={i} seat={seat(p.by)} size={96} />))} size={74} hit={hit} drinks={guilty.map((p) => !custom && two.includes(p))} />
                <b>{!two.length ? tx("从这儿歪了", "This is where it went off") : custom ? tx(`从这儿歪了：${pen}`, `It went off here: ${pen}`) : two.length > 1 ? tx("从这儿歪了，碰一杯", "It went off here. Cheers!") : tx("从这儿歪了，喝一口", "It went off here: a sip")}</b>
              </div>
            ) : (
              <div className="tvps-two">
                <b>{tx("一路都传对了！", "It came through in one piece!")}</b>
              </div>
            )}
          </div>
        )}
        <AnimatePresence>
          {took && !s.over && (
            <motion.p
              key={`${s.book}.${k}`}
              className="dgp-took tvps-took"
              data-ok={took.ok ? "" : undefined}
              initial={reduced() ? { opacity: 0 } : { opacity: 0, y: 60, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -40, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 380, damping: 19 }}
            >
              {took.dango ? <DangoFace size={72} /> : <SeatFace seat={seat(took.by)} size={72} />}
              <SaidText said={took.said ?? ""} most={7} rows={2} />
              {took.ok && <Check size={44} strokeWidth={3.4} aria-hidden="true" />}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      {/* (each book a list of its own: the last one's pages would still be on their way out as the next one's come in) */}
      <Pages key={s.book} pages={s.pages} off={off} lighting={!s.over} seat={seat} by={by} />
    </>
  );
}
