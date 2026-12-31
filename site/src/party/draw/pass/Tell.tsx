import { ArrowDown, ArrowRight, Check, SkipForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from "react";
import { reduced, setLight } from "../../../lib/motion";
import { haptic, sfx } from "../../../lib/sfx";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import { LIGHT_MS, pace, type PassPage, type PassShow, type PassView } from "../../../shared/drawPass";
import { usePenaltyText, useStore } from "../../../store";
import { Light, type LightHandle } from "../friend/Light";
import { linesOf } from "../lines";
import { CALM, type Neon } from "../neon/neon";
import { lit, mainColor } from "../neon/show";
import { Replay } from "../Replay";
import { drawSound } from "../sound";
import { sparks } from "../useLights";
import { wide } from "../Word";
import { Clink, useClink } from "./Clink";
import { DangoFace } from "./Dango";
import { HaButton, Laughs, useLaughs, useOthersLaugh } from "./Ha";
import { SaidText } from "./said";

const GEL = "#ff5fa2";
const GO = "#4be38f";
const OFF = "#ffb82e";

/** Where a book is: the drawing on the board, what was to be drawn, and what it was taken for. */
export function stand(s: PassShow) {
  const { pages } = s;
  let k = pages.length - 1;
  while (k >= 0 && !pages[k].ink) k--;
  const was: PassPage | undefined = k < 0 ? pages[0] : pages[k - 1];
  const off = pages.findIndex((p) => p.ok === false);
  return { k, drawing: k < 0 ? undefined : pages[k], was, took: k < 0 ? undefined : pages[k + 1], /** the page where it first went wrong */ off };
}

/**
 * What the light board does while a book is told, on a phone and on the big screen: a drawing lights up line by line; what it
 * was taken for brings its light on, or makes it stumble. `notes`: this screen has the notes (the phones of a whole table
 * playing the same tune a moment apart would only be noise); `heard`: the rest of it is heard here (of two big screens, one).
 */
export function useTelling(v: PassView, neon: Neon | null, light: RefObject<LightHandle | null>, notes: boolean, heard = true) {
  const s = v.show!;
  const book = `${v.round}.${s.book}`;
  const up = s.pages.length;
  const seen = useRef<{ book: string; up: number; over: boolean } | null>(null);
  const stumble = useRef(0);
  useEffect(() => () => window.clearTimeout(stumble.current), []);
  useEffect(() => {
    const was = seen.current;
    seen.current = { book, up, over: s.over };
    /** it happened just now, before our eyes (not: this screen has just been opened) */
    const now = !!was && (was.book !== book || was.up !== up || was.over !== s.over);
    const { drawing, took, off, k } = stand(s);
    const page = s.pages[up - 1];
    const lines = linesOf(drawing?.ink);
    const color = mainColor(lines, GEL);
    window.clearTimeout(stumble.current);
    const look = (l: Partial<Neon["look"]>) => {
      if (!neon) return;
      neon.tick = null;
      Object.assign(neon.look, l);
      neon.wake(700);
    };
    if (s.over) {
      const well = off < 0;
      light.current?.show([]);
      look({ ...CALM, gel: well ? GO : OFF, frameColor: well ? GO : OFF, frame: 0.7, fuse: 1 });
      setLight(well ? GO : OFF, 0.5);
      if (now && was?.over !== true) {
        if (heard) well ? drawSound.cinema() : sfx.sadTrombone(0.7);
        haptic(well ? [14, 40, 14] : [30, 60, 40]);
      }
      return;
    }
    if (!page || !drawing) {
      light.current?.show([]);
      look({ ...CALM, gel: GEL, frameColor: GEL });
      setLight(GEL);
      if (now && page) {
        if (heard) drawSound.ready();
        haptic(12);
      }
      return;
    }
    if (page === drawing) {
      look({ ...CALM, gel: GEL, frameColor: GEL });
      if (now) light.current?.play(lines, () => {}, () => {}, { ms: LIGHT_MS * pace(s.of), hush: !notes });
      else light.current?.show(lines);
      return;
    }
    // what it was taken for
    light.current?.show(lines);
    const well = took?.ok === true;
    look(well ? lit(color) : { ...CALM, gel: OFF, frameColor: OFF, frame: 0.6, lit: 0.9 });
    if (!now) return;
    if (well) {
      if (neon && !reduced()) sparks(neon, lines, 34);
      if (heard) drawSound.yes();
      haptic([12, 30, 12]);
      return;
    }
    if (heard) off === k + 1 ? sfx.rimshot(0.9) : sfx.boop(0.9);
    haptic([20, 40, 30]);
    if (neon && !reduced()) {
      // (one dip and back: it lost its footing)
      look({ lit: 0.3, frame: 0.15 });
      stumble.current = window.setTimeout(() => look({ lit: 0.9, frame: 0.6 }), 130);
    }
    // (once for each page that goes up)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, up, s.over, neon]);
}

/** The whole book on one board: the word it began with, the pictures and what was made of them, and what it ended as. */
export function Whole({ s, nameOf }: { s: PassShow; nameOf: (pid: string) => string }) {
  const zh = useStore().lang === "zh";
  const { pages } = s;
  const { off } = stand(s);
  const last = pages[pages.length - 1];
  return (
    <div className="dgp-whole" data-well={off < 0 ? "" : undefined} style={{ "--ink": off < 0 ? GO : OFF } as CSSProperties}>
      <p className="dgp-from">
        <SaidText said={pages[0].said ?? ""} most={7} rows={2} />
      </p>
      <ol style={{ "--n": pages.length - 2 } as CSSProperties}>
        {pages.slice(1, -1).map((p, i) => (
          <li key={i} data-off={i + 1 === off || i + 2 === off ? "" : undefined} data-text={p.ink ? undefined : ""}>
            {p.ink ? <Replay ink={linesOf(p.ink)} play={false} /> : <SaidText said={p.said ?? ""} most={pages.length > 5 ? 3 : 4} rows={pages.length > 5 ? 4 : 3} quote={false} />}
            <small>{p.dango ? (zh ? "团子" : "Dumpling") : nameOf(p.by)}</small>
          </li>
        ))}
      </ol>
      <ArrowDown className="dgp-arrow" size={26} strokeWidth={3} aria-hidden="true" />
      <p className="dgp-to">
        <SaidText said={last?.said ?? ""} most={6} rows={2} />
      </p>
    </div>
  );
}

/** Whose page it is. */
function By({ p, size, nameOf }: { p: PassPage; size: number; nameOf: (pid: string) => string }) {
  const { room } = useRoom();
  const zh = useStore().lang === "zh";
  const seat = room?.seats.find((x) => x.id === p.by);
  return (
    <span className="dgp-by">
      {p.dango ? <DangoFace size={size} /> : <SeatFace seat={seat} size={size} />}
      <b>{p.dango ? (zh ? "团子" : "Dumpling") : nameOf(p.by)}</b>
    </span>
  );
}

/**
 * A book of 传画 told on a phone: on top what was to be drawn, on the board what was drawn, under it what that was taken for.
 * Then what it was taken for goes up to the top, and the next drawing comes. The big screen tells it at the same time.
 */
export function Tell({ v, neon, board, nameOf }: { v: PassView; neon: Neon | null; board: RefObject<HTMLDivElement | null>; nameOf: (pid: string) => string }) {
  const { me, isHost, g, room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const { isCustom: custom, text: pen } = usePenaltyText();
  const s = v.show!;
  const light = useRef<LightHandle>(null);
  useTelling(v, neon, light, isHost || s.owner === me);
  const { laughs, add } = useLaughs();
  useOthersLaugh(add);
  const { k, drawing, was, took, off } = stand(s);
  const turns = isHost || s.owner === me;
  const owner = room?.seats.find((x) => x.id === s.owner);
  const at = `${s.book}.${s.over ? "over" : k}`;
  const more = s.book + 1 < s.of;
  const word = !drawing && !!was;
  const guilty = useMemo(() => (off > 0 ? [s.pages[off - 1], s.pages[off]] : []), [s.pages, off]);
  // (团子 has nothing to drink, and whoever has gone neither)
  const two = guilty.filter((p) => !p.dango && room?.seats.some((x) => x.id === p.by && !x.watch)).map((p) => p.by);
  const hit = useClink(true);
  const cheers = () => {
    if (!two.length) return zh ? "从这儿歪了" : "This is where it went off";
    const other = two.find((id) => id !== me);
    if (custom) return two.includes(me) ? (two.length > 1 ? (zh ? `你和${nameOf(other!)}：${pen}` : `You and ${nameOf(other!)}: ${pen}`) : zh ? `你带歪的：${pen}` : `Your doing: ${pen}`) : zh ? `从这儿歪了：${pen}` : `It went off here: ${pen}`;
    if (two.includes(me)) return two.length > 1 ? (zh ? `你和${nameOf(other!)}，碰一杯！` : `You and ${nameOf(other!)}: cheers!`) : zh ? "你带歪的，喝一口" : "Your doing: have a sip";
    return two.length > 1 ? (zh ? "从这儿歪了，碰一杯" : "It went off here. Cheers!") : zh ? "从这儿歪了，喝一口" : "It went off here: a sip";
  };
  return (
    <>
      <div className="dg-top dgp-tell-top" key={s.over ? `${s.book}.over` : drawing ? at : `${s.book}.cover`}>
        {s.over || !drawing || !was ? (
          <p className="dg-line dgp-line">{zh ? <>第 {s.book + 1} 本，共 {s.of} 本</> : <>Book {s.book + 1} of {s.of}</>}</p>
        ) : (
          <p className="dgp-was">
            <small>{k === 1 ? (zh ? `${nameOf(s.owner)}的词` : `${nameOf(s.owner)}'s word`) : zh ? "照着画" : "Draw this"}</small>
            <SaidText said={was.said ?? ""} most={9} rows={2} />
          </p>
        )}
      </div>
      <div className="dg-stage">
        <div ref={board} className="dg-board">
          <Light ref={light} neon={neon} gel={GEL} />
          {!s.over && !was && (
            <div className="dgp-big is-cover" key={s.book}>
              <SeatFace seat={owner} size={112} />
              <span className={zh ? "zh-display" : "en-display"}>{zh ? `${nameOf(s.owner)}的词` : `${nameOf(s.owner)}'s word`}</span>
              <small>{zh ? "传了一圈，变成什么了？" : "What became of it?"}</small>
            </div>
          )}
          {!s.over && word && (
            <div className="dgp-big is-word" key={`${s.book}.word`}>
              <small>{zh ? "一开始是" : "It began as"}</small>
              <SaidText said={was.said ?? ""} most={6} />
            </div>
          )}
          {s.over && <Whole s={s} nameOf={nameOf} />}
          {drawing && !s.over && (
            <span className="dgp-hand" key={at}>
              <By p={drawing} size={30} nameOf={nameOf} />
              <small>{zh ? (drawing.dango ? "描的" : "画的") : drawing.dango ? "traced it" : "drew it"}</small>
            </span>
          )}
          <AnimatePresence>
            {took && !s.over && (
              <motion.p
                key={at}
                className="dgp-took"
                data-ok={took.ok ? "" : undefined}
                initial={reduced() ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced() ? { opacity: 0 } : { opacity: 0, y: -160, scale: 0.7 }}
                transition={{ type: "spring", stiffness: 420, damping: 20 }}
              >
                <By p={took} size={36} nameOf={nameOf} />
                <SaidText said={took.said ?? ""} most={7} rows={3} />
                {took.ok && <Check size={24} strokeWidth={3.4} aria-label={zh ? "对了" : "right"} />}
              </motion.p>
            )}
          </AnimatePresence>
          <Laughs laughs={laughs} />
        </div>
      </div>
      <div className="dg-foot dgp-tell-foot">
        <div className="dgp-verdict" key={at}>
          {s.over ? (
            guilty.length ? (
              <div>
                <Clink who={guilty.map((p) => <By key={p.by} p={p} size={36} nameOf={nameOf} />)} size={26} hit={hit} drinks={guilty.map((p) => !custom && !p.dango && two.includes(p.by))} />
                <strong style={{ "--w": wide(cheers()).toFixed(1) } as CSSProperties}>{cheers()}</strong>
              </div>
            ) : (
              <div>
                <strong className="is-well">{zh ? "一路都传对了！" : "It came through in one piece!"}</strong>
              </div>
            )
          ) : (
            <span className="dgp-beads" aria-hidden="true">
              {Array.from({ length: s.all }, (_, i) => (
                <i key={i} data-on={i < s.pages.length ? "" : undefined} data-pic={i % 2 ? "" : undefined} data-off={s.pages[i]?.ok === false ? "" : undefined} />
              ))}
            </span>
          )}
        </div>
        <div className="dg-rack">
          <HaButton key={`${s.book}.${s.pages.length}`} off={s.pages.length < 2} add={add} />
          {turns && (
            <button type="button" className={`btn btn-lg ${s.over ? "btn-primary" : "btn-ghost"} dgp-on`} onClick={() => (haptic(8), g("on"))} aria-label={s.over ? (more ? (zh ? "下一本" : "Next book") : zh ? "看结果" : "See the round") : zh ? "快一点" : "Skip ahead"}>
              {s.over ? <span>{more ? (zh ? "下一本" : "Next") : zh ? "看结果" : "Results"}</span> : <SkipForward size={20} aria-hidden="true" />}
              {s.over && <ArrowRight size={20} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
      <p className="ui-visually-hidden" aria-live="polite">
        {took?.said && !s.over ? (zh ? `${nameOf(took.by)} 说这是${typeof took.said === "string" ? took.said : took.said.zh}` : `${nameOf(took.by)} says it's ${typeof took.said === "string" ? took.said : took.said.en}`) : ""}
      </p>
    </>
  );
}
