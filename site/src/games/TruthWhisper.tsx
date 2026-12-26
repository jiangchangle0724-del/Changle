import { Coins, Eye, EyeOff, LockKeyhole, Fingerprint } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { From } from "../data/truthWorld";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { TRUTH_FLIP_MS } from "../shared/protocol";
import { CardWords } from "./TruthCard";
import { TruthFrom } from "./TruthFrom";
import { useFitLine } from "./TruthReveal";
import "./TruthDare.css";

/**
 * 悄悄话, read alone: the question shows only while a finger holds the bar at the bottom of the card,
 * and is covered the instant it lets go, so nobody has to remember to hide the phone. A keyboard (or
 * a screen reader) turns it over and back with a press. `onRead`: they've had a look.
 */
export function WhisperRead({ text, says, lang, onRead, world }: { text: string; says: string; lang: Lang; onRead: () => void; /** (from another country) */ world?: From }) {
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const read = useRef(onRead);
  read.current = onRead;
  const show = (on: boolean) => {
    setOpen(on);
    haptic(on ? 12 : 6);
  };
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => read.current(), 450);
    // the phone put down, another app, a call: covered
    const cover = () => setOpen(false);
    window.addEventListener("blur", cover);
    document.addEventListener("visibilitychange", cover);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("blur", cover);
      document.removeEventListener("visibilitychange", cover);
    };
  }, [open]);
  return (
    <div className="td-hush" data-open={open ? "" : undefined}>
      <div className="td-hush-room">
        <div className="td-hush-words" aria-hidden={!open}>
          {world && <TruthFrom from={world} lang={lang} />}
          <CardWords text={text} />
        </div>
        <div className="td-hush-cover" aria-hidden={open}>
          <LockKeyhole aria-hidden="true" />
          <p>{says}</p>
        </div>
      </div>
      <button
        type="button"
        className="td-hold"
        aria-pressed={open}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* letting go outside the bar is caught by pointercancel */
          }
          show(true);
        }}
        onPointerUp={() => show(false)}
        onPointerCancel={() => show(false)}
        // (letting go covers it, and is no tap besides: split/held.ts)
        onTouchEnd={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => e.detail === 0 && show(!open)}
      >
        <Fingerprint aria-hidden="true" />
        {open ? (zh ? "松手就盖上" : "Let go to cover it") : zh ? "按住看题" : "Hold to read"}
      </button>
    </div>
  );
}

/** Whom they named. Who said it stands over the card already, so here there's only the name they gave (`by`: for a screen reader). */
export function WhisperNamed({ by, name, face, lang, mine = false }: { by: string; name: string; face: ReactNode; lang: Lang; mine?: boolean }) {
  const line = useFitLine<HTMLElement>(name);
  return (
    <p className="whisper-named">
      <span className="whisper-said">
        {!mine && <span className="ui-visually-hidden">{by} </span>}
        {lang === "zh" ? (mine ? "你说的是" : "说的是") : mine ? "You named" : "named"}
      </span>
      <span className="whisper-whom">
        {face}
        <strong ref={line}>{name}</strong>
      </span>
    </p>
  );
}

/**
 * 悄悄话's coin: up spinning, then how it landed. Heads (open), the table hears the question; tails
 * (hidden), it stays with the one who read it, unless whoever was named (`named`) pays to see it.
 */
export function WhisperCoin({ landed, lang, named }: { landed: "open" | "hidden" | null; lang: Lang; named?: string }) {
  const zh = lang === "zh";
  const Face = landed === "open" ? Eye : landed === "hidden" ? EyeOff : Coins;
  return (
    <div className={`whisper-coin-wrap${landed ? ` is-${landed}` : ""}`} aria-live="polite">
      <motion.div
        className="whisper-coin"
        initial={{ rotateX: 0, y: 0, scale: 1 }}
        animate={landed || reduced() ? { rotateX: 0, y: 0, scale: 1 } : { rotateX: 1800, y: [0, -96, 0], scale: [1, 1.35, 1] }}
        transition={{ duration: landed ? 0 : TRUTH_FLIP_MS / 1000, ease: "linear", y: { duration: TRUTH_FLIP_MS / 1000, ease: ["easeOut", "easeIn"] }, scale: { duration: TRUTH_FLIP_MS / 1000, ease: ["easeOut", "easeIn"] } }}
        aria-hidden="true"
      >
        <Face />
      </motion.div>
      <div className="whisper-coin-words">
        <p className="whisper-coin-says">
          {!landed
            ? zh
              ? "正面公开，反面保密……"
              : "Heads: everyone sees the question. Tails: it stays secret…"
            : landed === "open"
              ? zh
                ? "问题公开！"
                : "Here's the question"
              : zh
                ? "反面：问题保密"
                : "Tails: it stays secret"}
        </p>
        {landed === "hidden" && named && <p className="whisper-self">{zh ? `${named} 认罚就能看` : `${named} can take the penalty to see it`}</p>}
      </div>
    </div>
  );
}

/** Whom the one picked named out loud: a tap on the name, so the phone (and the room) knows. A full table is faces with names under them, as round the bottle. */
export function WhisperNames({ people, onPick, lang, ask }: { people: { id: string; name: string; face?: ReactNode }[]; onPick: (id: string) => void; lang: Lang; ask: string }) {
  return (
    <div className="whisper-names" role="group" aria-label={ask} data-many={people.length > 8 ? "" : undefined}>
      <p className="whisper-ask">{ask}</p>
      <div className="whisper-chips">
        {people.map((p) => (
          <button key={p.id} type="button" className="whisper-chip" onClick={() => onPick(p.id)}>
            {p.face}
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      <p className="whisper-self">{lang === "zh" ? "说自己也可以" : "You can also name yourself"}</p>
    </div>
  );
}
