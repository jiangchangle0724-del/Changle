/**
 * The powers out on the table (Dec 22): the cards somebody kept, small, in a row by the thumb, each with
 * its keeper's 团子 looking over its edge, and what a tap on it does. A card that can't be used again
 * turns grey. The one phone, every phone online and the TV show the same row.
 */
import { HandGrab } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { memo, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import type { Power, Rank } from "../data/rogue13";
import { haptic } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { seatArt } from "./rogueArt";
import type { Spot } from "./rogueDeck";
import { CardFace } from "./rogueCards";

export type Held = {
  power: Power;
  rank: Rank;
  /** who keeps it, and their 团子's colour */
  who: string;
  color: number;
  mine?: boolean;
  /** its one go has gone */
  used?: boolean;
  /** somebody may come and take it (抢票) */
  risky?: boolean;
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

/** Where a card about to be kept goes: the end of the row by the thumb. */
export function handSpot(el: HTMLElement | null): Spot | null {
  if (!el) return null;
  const slots = el.querySelectorAll(".rgh-slot");
  const last = slots[slots.length - 1]?.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: last ? Math.min(r.right - 34, last.right + 34) : r.left + r.width / 2, y: r.top + 40, w: 54, tip: 0, turn: -4 };
}

const Kept = memo(function Kept({ rank, who, color, mine, used, risky, action, onTap, disabled }: Held) {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const body = (
    <>
      <span className="rgh-card" aria-hidden="true">
        <CardFace rank={rank} lang={lang} custom={custom} small />
        <i className="rgh-face" style={{ "--tc": AV_COLORS[color] } as CSSProperties}>
          <img src={seatArt(color, "idle")} alt="" draggable={false} />
        </i>
        {risky && (
          <i className="rgh-risk">
            <HandGrab size={13} strokeWidth={2.6} />
          </i>
        )}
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
