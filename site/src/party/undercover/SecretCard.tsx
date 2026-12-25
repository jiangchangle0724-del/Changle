import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { haptic, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import { UC_ART } from "./cast";
import { Fingerprint } from "./Fingerprint";
import { wordEms } from "./fit";
import { WordText } from "./WordText";

/** Long enough to have read it: shorter, and they're shown how it works. */
const READ = 320;
/** A second quick tap opens it for this long, for whoever can't keep a finger down. */
const TAPPED = 2600;

/** The bar at the top of every game: an open card stops under it. */
const BAR = 56;

/** From shut to edge-on to open, by how far it has turned. */
const between = (turn: number, shut: number, edge: number, open: number) => (turn <= 90 ? shut + (edge - shut) * Math.max(0, turn / 90) : edge + (open - edge) * Math.min(1, (turn - 90) / 90));

/**
 * The word card: face down it's lacquer and gold with a fingerprint on it. Hold it and it turns
 * over; let go and it turns back, so a word is never left lying about for the next person to see.
 * With hints on it (`tips`) it opens bigger than it lay there and comes up over the finger, which
 * would be on top of them otherwise.
 */
export function SecretCard({
  lang,
  title,
  word,
  second,
  note,
  tips = [],
  hint,
  color,
  onOpen,
  onSeen,
  seen = false,
  label,
  mini = false,
}: {
  lang: "zh" | "en";
  /** over the word: 你的词 */
  title: string;
  word: string;
  /** the word in the other language */
  second?: string | null;
  note?: string | null;
  /** small questions to answer for whoever can't think of a line (data/ucTips.ts) */
  tips?: string[];
  /** on the back, under the fingerprint */
  hint?: string;
  color: number;
  onOpen?: (open: boolean) => void;
  /** it was held long enough to read */
  onSeen?: () => void;
  seen?: boolean;
  /** whose it is, for a screen reader */
  label: string;
  /** kept in the corner while the game goes on: held, it comes up full size */
  mini?: boolean;
}) {
  const zh = lang === "zh";
  const turn = useMotionValue(0);
  /** how big it lies there, of how big it opens; and how far it comes up when it does */
  const shut = useMotionValue(mini ? 0.28 : 1);
  const rise = useMotionValue(6);
  const lift = useTransform([turn, rise], ([t, r]: number[]) => -between(t, 0, Math.max(10, r * 0.7), r));
  const size = useTransform([turn, shut], ([t, b]: number[]) => (b < 1 ? between(t, b, b + (1 - b) * 0.67, 1) : between(t, 1, 1.035, 1.03)));
  const grow = useRef<HTMLSpanElement>(null);
  const [opens, setOpens] = useState(1);
  const [open, setOpen] = useState(false);
  const isOpen = useRef(false);
  const card = useRef<HTMLButtonElement>(null);
  /** the word is only on the page while its side can be seen, or is about to be */
  const [face, setFace] = useState(false);
  const [taught, setTaught] = useState(0);
  const since = useRef(0);
  const taps = useRef(0);
  const auto = useRef(0);
  const calls = useRef({ onOpen, onSeen });
  calls.current = { onOpen, onSeen };

  // it is set in the size it opens to, and lies there scaled down: how much is up to the screen (Undercover.css)
  const hints = tips.length > 0;
  useLayoutEffect(() => {
    const box = card.current;
    const big = grow.current;
    if (!hints || !box || !big) return;
    const read = () => {
      if (!box.offsetHeight || !big.offsetHeight) return;
      shut.set(Math.min(1, box.offsetHeight / big.offsetHeight));
      setOpens(Math.max(1, big.offsetHeight / box.offsetHeight));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(box);
    ro.observe(big);
    return () => ro.disconnect();
  }, [hints, shut]);

  useMotionValueEvent(turn, "change", (v) => {
    // which side faces us: said in the same frame as the turn itself, which React would be a frame late for
    card.current?.toggleAttribute("data-face", v > 90);
    setFace(v > 45);
  });

  const show = useCallback(
    (on: boolean) => {
      if (isOpen.current !== on) {
        isOpen.current = on;
        setOpen(on);
        calls.current.onOpen?.(on);
      }
      if (reduced()) turn.set(on ? 180 : 0);
      else animate(turn, on ? 180 : 0, { type: "spring", stiffness: on ? 420 : 560, damping: on ? 32 : 40 });
    },
    [turn],
  );
  // times are the finger's own (the event's), not when a busy phone got round to them: a quick tap
  // on a slow phone would count as a hold otherwise, and pass the word by unread
  const press = (at: number) => {
    window.clearTimeout(auto.current);
    since.current = at;
    const box = card.current;
    const big = grow.current;
    // clear of the finger, as far as the top of the screen lets it
    if (hints && box && big && shut.get() < 0.99) rise.set(Math.max(6, Math.min(big.offsetHeight * (mini ? 0.04 : 0.22), box.getBoundingClientRect().bottom - big.offsetHeight - BAR)));
    haptic(12);
    sfx.flip();
    show(true);
  };
  const release = (at: number) => {
    if (!since.current) return;
    const held = at - since.current;
    since.current = 0;
    if (held >= READ) {
      taps.current = 0;
      sfx.cardSlide();
      haptic(6);
      show(false);
      calls.current.onSeen?.();
      return;
    }
    taps.current += 1;
    if (taps.current >= 2) {
      // they'd rather tap: it stays open long enough to read, then closes itself
      taps.current = 0;
      auto.current = window.setTimeout(() => {
        show(false);
        calls.current.onSeen?.();
      }, TAPPED);
      return;
    }
    show(false);
    setTaught((n) => n + 1);
  };
  // the phone is put away, a call comes in: never with the word showing
  useEffect(() => {
    const hide = () => {
      since.current = 0;
      window.clearTimeout(auto.current);
      show(false);
    };
    const gone = () => document.hidden && hide();
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", gone);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", gone);
      window.clearTimeout(auto.current);
    };
  }, [show]);

  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press(e.timeStamp);
  };
  const up = (e: PointerEvent) => release(e.timeStamp);
  const key = (e: KeyboardEvent, on: boolean) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (on && !e.repeat) press(e.timeStamp);
    if (!on) release(e.timeStamp);
  };
  const style = { "--c": AV_COLORS[color], "--up": opens.toFixed(3) } as CSSProperties;
  return (
    <button
      ref={card}
      type="button"
      className={`uc-card${mini ? " is-mini" : ""}${hints ? " has-tips" : ""}`}
      style={style}
      data-open={open || undefined}
      data-seen={seen || undefined}
      data-copy-off
      aria-label={face ? [`${title}: ${word}`, ...tips].join(". ") : `${label}. ${zh ? "按住看，松手就盖上" : "Hold to look, let go to hide"}`}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={(e) => key(e, true)}
      onKeyUp={(e) => key(e, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* it grows from its corner and turns about its own middle: two movements, two elements */}
      <motion.span ref={grow} className="uc-card-grow" style={{ y: lift, scale: size }}>
      <motion.span className="uc-card-turn" style={{ rotateY: turn }}>
        <span className="uc-card-side is-back" key={taught} data-taught={taught > 0 || undefined}>
          <img src={`${UC_ART}/card-back.webp`} alt="" decoding="sync" draggable={false} />
          <span className="uc-card-print">
            <Fingerprint />
            <i className="uc-card-scan" />
          </span>
          <span className="uc-card-hint">{taught > 0 && !seen ? (zh ? "按住，别松手" : "Keep holding") : (hint ?? (mini ? (zh ? "我的词" : "My word") : zh ? "按住看词" : "Hold to look"))}</span>
        </span>
        <span className="uc-card-side is-face" aria-hidden={!face}>
          <img src={`${UC_ART}/card-front.webp`} alt="" decoding="sync" draggable={false} />
          {face && (
            <span className="uc-card-word">
              <small>{title}</small>
              <strong className={zh ? "zh-display" : "en-display"} style={{ "--ems": wordEms(word).toFixed(2) } as CSSProperties}>
                <WordText>{word}</WordText>
              </strong>
              {/* (a word of somebody's own is the same in both) */}
              {second && second !== word && <em>{second}</em>}
              {note && <span>{note}</span>}
              {hints && (
                <span className="uc-card-tips">
                  <b>{zh ? "想不出来？答一个就行" : "Stuck? Answer one of these"}</b>
                  {tips.map((x) => (
                    <i key={x}>{x}</i>
                  ))}
                </span>
              )}
            </span>
          )}
        </span>
      </motion.span>
      </motion.span>
    </button>
  );
}
