import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { haptic, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import { UC_ART } from "./cast";
import { Fingerprint } from "./Fingerprint";

/** Long enough to have read it: shorter, and they're shown how it works. */
const READ = 320;
/** A second quick tap opens it for this long, for whoever can't keep a finger down. */
const TAPPED = 2600;

/**
 * How many letters' width a word takes set on its card, in ems: up to four Chinese characters go on
 * one line and more on two; an English word is never broken, so the longest one says how big
 * (and a very short one, My ex, isn't blown up to fill the card).
 */
export function wordEms(text: string): number {
  if (/[ᄀ-￿]/.test(text)) {
    const all = lineEms(text);
    if (all <= 4.2) return all;
    // letters among the characters (Grouse Grind 步道) aren't broken either
    return Math.max(3, all / 2 + 0.3, ...(text.match(/[^\sᄀ-￿]+/g) ?? []).map((w) => lineEms(w) * 1.05));
  }
  const words = text.split(/[\s/]+/).filter(Boolean);
  // one word in several parts goes on two lines, broken after a hyphen: Save-On- / Foods
  const parts = words.length === 1 ? (text.match(/[^-]+-?|-/g) ?? []) : [];
  const half = parts.slice(1).map((_, i) => Math.max(lineEms(parts.slice(0, i + 1).join("")), lineEms(parts.slice(i + 1).join(""))));
  return Math.max(2.6, half.length ? Math.min(...half) : Math.max(...words.map(lineEms), lineEms(text) / 3)) * 1.05;
}
const letter = (c: string) => (c.length > 1 ? 1.3 : /[ᄀ-￿]/.test(c) ? 1 : /[A-Z0-9mwMW]/.test(c) ? 0.94 : /[iljtfr' -]/.test(c) ? 0.5 : 0.78);
/** The same on a single line, however long. */
export const lineEms = (text: string) => [...text].reduce((n, c) => n + letter(c), 0);

/**
 * The word card: face down it's lacquer and gold with a fingerprint on it. Hold it and it turns
 * over; let go and it turns back, so a word is never left lying about for the next person to see.
 */
export function SecretCard({
  lang,
  title,
  word,
  second,
  note,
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
  const lift = useTransform(turn, [0, 90, 180], [0, -10, -6]);
  const size = useTransform(turn, [0, 90, 180], mini ? [0.28, 0.76, 1] : [1, 1.035, 1.03]);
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
  const style = { "--c": AV_COLORS[color] } as CSSProperties;
  return (
    <button
      ref={card}
      type="button"
      className={`uc-card${mini ? " is-mini" : ""}`}
      style={style}
      data-open={open || undefined}
      data-seen={seen || undefined}
      data-copy-off
      aria-label={face ? `${title}: ${word}` : `${label}. ${zh ? "按住看，松手就盖上" : "Hold to look, let go to hide"}`}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={(e) => key(e, true)}
      onKeyUp={(e) => key(e, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* it grows from its corner and turns about its own middle: two movements, two elements */}
      <motion.span className="uc-card-grow" style={{ y: lift, scale: size }}>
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
                {word}
              </strong>
              {/* (a word of somebody's own is the same in both) */}
              {second && second !== word && <em>{second}</em>}
              {note && <span>{note}</span>}
            </span>
          )}
        </span>
      </motion.span>
      </motion.span>
    </button>
  );
}
