/**
 * The powers out on the table (Dec 22): the cards somebody kept, small, in a row by the thumb, each with
 * its keeper's 团子 looking over its edge, and what a tap on it does. A card that can't be used again
 * turns grey. The one phone, every phone online and the TV show the same row.
 */
import { AnimatePresence, motion } from "motion/react";
import { memo, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import type { Power, Rank } from "../data/rogue13";
import { haptic } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { seatArt } from "./rogueArt";
import { CardFace } from "./rogueFace";

export type Held = {
  power: Power;
  rank: Rank;
  /** who keeps it, and their 团子's colour */
  who: string;
  color: number;
  mine?: boolean;
  /** its one go has gone */
  used?: boolean;
  /** what a tap does, in two or three words; none: it works by itself (the buddy) or belongs to another phone */
  action?: ReactNode;
  onTap?: () => void;
  disabled?: boolean;
};

export function Hand({ cards, className = "" }: { cards: Held[]; className?: string }) {
  const { lang } = useStore();
  return (
    <div className={`rgh ${className}`} role="group" aria-label={lang === "zh" ? "手里留着的牌" : "Cards being kept"}>
      <AnimatePresence initial={false}>
        {cards.map((c) => (
          <motion.div key={c.power} className="rgh-slot" data-power={c.power} layout initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ type: "spring", stiffness: 420, damping: 28 }}>
            <Kept {...c} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const Kept = memo(function Kept({ rank, who, color, mine, used, action, onTap, disabled }: Held) {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const body = (
    <>
      <span className="rgh-card">
        <CardFace rank={rank} lang={lang} custom={custom} small />
        <i className="rgh-face" style={{ "--tc": AV_COLORS[color] } as CSSProperties}>
          <img src={seatArt(color, "idle")} alt="" draggable={false} />
        </i>
      </span>
      <span className="rgh-do">{used && !action ? (zh ? "用过了" : "Used") : action ?? who}</span>
    </>
  );
  const cls = `rgh-one ${used ? "is-used" : ""} ${mine ? "is-mine" : ""} ${onTap ? "is-live" : ""}`;
  if (!onTap) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      className={cls}
      disabled={disabled}
      aria-label={zh ? `${who} 的牌：${typeof action === "string" ? action : ""}${used ? "（用过了）" : ""}` : `${who}'s card: ${typeof action === "string" ? action : ""}${used ? " (used)" : ""}`}
      onClick={() => {
        haptic(8);
        onTap();
      }}
    >
      {body}
    </button>
  );
});
