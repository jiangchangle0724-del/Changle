import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type CSSProperties } from "react";
import { haptic, sfx } from "../../lib/sfx";
import type { SeatView } from "../../shared/protocol";
import { VOTE, type VoteView } from "../../shared/vote";
import { useStore } from "../../store";
import { amid, first } from "../names";
import { useRoom, useRoomEvent, useTicker } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import "./vote.css";

/** An answer is in: the card says so, and then makes room for the game. */
const TUCK_MS = 900;

/**
 * 投票请离桌 (shared/vote.ts), over whatever the table is at. Somebody has asked whether somebody else should leave: every
 * phone gets the question, with two buttons, and the card makes room for the game once it is answered. Whoever it is
 * about sees it too, without the buttons. (The big screen's: tv/TvVote.tsx.)
 */
export function Vote() {
  const { room, me } = useRoom();
  const v = room?.vote;
  const left = useLeft(v);
  useRoomEvent((e) => {
    if (e.k !== "vote") return;
    sfx.vote(0);
    if (e.pid !== me) haptic([12, 50, 12]);
  });
  const seat = v && room?.seats.find((s) => s.id === v.who);
  return <AnimatePresence>{v && seat && <Card key={v.n} v={v} seat={seat} left={left} />}</AnimatePresence>;
}

/** How many seconds the table has left to make up its mind. */
export function useLeft(v: VoteView | undefined) {
  const { now } = useRoom();
  useTicker(!!v, 500);
  return v ? Math.max(0, Math.ceil((v.until - now()) / 1000)) : 0;
}

/** As many marks as it takes, and how many are in. */
export function Marks({ v }: { v: VoteView }) {
  return (
    <span className="vote-marks" aria-hidden="true">
      {Array.from({ length: v.need }, (_, i) => (
        <i key={i} data-in={i < v.yes || undefined}>
          {i < v.yes && <Check strokeWidth={4} />}
        </i>
      ))}
    </span>
  );
}

export function useWords(v: VoteView | null, seat: SeatView | undefined) {
  const { nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const more = v ? Math.max(0, v.need - v.yes) : 0;
  const name = seat?.name ?? "";
  return {
    ask: zh ? `请${amid(name)}离席？` : `Ask ${name} to leave?`,
    by: v ? (zh ? `${first(nameOf(v.by))}提议的` : `${nameOf(v.by)}'s idea`) : "",
    gone: seat && !seat.on ? (zh ? "TA 的手机掉线了" : "Their phone has dropped") : "",
    more: zh ? `还差 ${more} 票` : `${more} more to go`,
    zh,
  };
}

function Card({ v, seat, left }: { v: VoteView; seat: SeatView; left: number }) {
  const { room, me, act } = useRoom();
  const w = useWords(v, seat);
  const mine = v.who === me;
  const can = v.can.includes(me);
  const ballot = room?.ballot;
  /** out of the game's way: answered a moment ago, or put aside; a tap brings it back */
  const [small, setSmall] = useState(!can && !mine);
  const answered = ballot !== undefined;
  useEffect(() => {
    if (!answered) return;
    const id = window.setTimeout(() => setSmall(true), TUCK_MS);
    return () => window.clearTimeout(id);
  }, [answered, ballot]);
  const say = (yes: boolean) => {
    if (ballot === yes) return setSmall(true);
    act({ a: "ballot", n: v.n, yes });
    sfx.vote(yes ? 2 : 1);
    haptic(10);
  };
  const time = { "--for": `${VOTE.ms}ms`, "--at": `${left * 1000 - VOTE.ms}ms` } as CSSProperties;
  return (
    <motion.section
      className={`vote ${small ? "is-small" : ""}`}
      aria-label={w.zh ? "投票" : "A vote"}
      data-follow="no"
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -30, opacity: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
    >
      {small ? (
        <button type="button" className="vote-pill" onClick={() => setSmall(false)}>
          <span className="vote-face" aria-hidden="true">
            <Sitter seat={seat} mood={seat.on ? "idle" : "sleep"} />
          </span>
          <b>{mine ? (w.zh ? "在投你" : "About you") : w.ask}</b>
          <Marks v={v} />
          <small className="tabular">{left}</small>
        </button>
      ) : (
        <div className="vote-card">
          <button type="button" className="vote-head" aria-label={w.zh ? "收起来" : "Put it aside"} onClick={() => setSmall(true)}>
            <span className="vote-face" aria-hidden="true">
              <Sitter seat={seat} mood={seat.on ? (mine ? "wow" : "idle") : "sleep"} />
            </span>
            <span className="vote-words">
              <b>{mine ? (w.zh ? "大家在投票，要不要请你离席" : "The table is voting on whether you should leave") : w.ask}</b>
              <small>{[w.gone || w.by, w.more].join(" · ")}</small>
            </span>
            <span className="vote-clock tabular">{left}</span>
          </button>
          {can && (
            <div className="vote-ways">
              <button type="button" className="btn btn-ghost" aria-pressed={ballot === false} onClick={() => say(false)}>
                <ThumbsDown aria-hidden="true" />
                {w.zh ? "别，留下" : "No, stay"}
              </button>
              <button type="button" className="btn btn-primary" aria-pressed={ballot === true} onClick={() => say(true)}>
                <ThumbsUp aria-hidden="true" />
                {w.zh ? "同意" : "Yes"}
              </button>
            </div>
          )}
          <Marks v={v} />
          <i className="vote-time" style={time} aria-hidden="true" />
        </div>
      )}
      <p className="ui-visually-hidden" role="status">
        {`${w.ask} ${w.more}`}
      </p>
    </motion.section>
  );
}
