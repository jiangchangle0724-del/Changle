import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { haptic, sfx } from "../../lib/sfx";
import type { SeatView } from "../../shared/protocol";
import { VOTE, type VoteView } from "../../shared/vote";
import { useStore } from "../../store";
import { amid, first } from "../names";
import { useRoom, useRoomEvent, useTicker } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import "./vote.css";

/** How long what came of it stays up on a big screen. */
const SAID_MS = 3600;
/** An answer is in: the card says so, and then makes room for the game. */
const TUCK_MS = 900;

/**
 * 投票请离桌 (shared/vote.ts), over whatever the table is at. Somebody has asked whether somebody else should leave: every
 * phone gets the question, with two buttons, and the card makes room for the game once it is answered. Whoever it is
 * about sees it too, without the buttons. `screen`: the big screen shows how it stands, and what came of it.
 */
export function Vote({ screen = false, sound = false }: { screen?: boolean; /** a big screen that can be heard */ sound?: boolean }) {
  const { room, me, now } = useRoom();
  const v = room?.vote;
  useTicker(!!v, 500);
  // (whoever has just been sent off has no seat any more: who it was about is kept for what is said at the end)
  const about = useRef<SeatView | undefined>(undefined);
  if (v) about.current = room?.seats.find((s) => s.id === v.who) ?? about.current;
  const [said, setSaid] = useState<{ seat: SeatView; how: "out" | "stays" | "back" } | null>(null);
  useRoomEvent((e) => {
    if (e.k === "vote") {
      setSaid(null);
      if (screen ? sound : true) sfx.vote(0);
      if (!screen && e.pid !== me) haptic([12, 50, 12]);
    }
    const over = e.k === "left" && e.voted ? "out" : e.k === "stays" ? (e.back ? "back" : "stays") : null;
    if (!screen || !over || !about.current) return;
    setSaid({ seat: about.current, how: over });
    if (sound) (over === "out" ? sfx.leave : sfx.correct).call(sfx);
  });
  useEffect(() => {
    if (!said) return;
    const id = window.setTimeout(() => setSaid(null), SAID_MS);
    return () => window.clearTimeout(id);
  }, [said]);
  const seat = v && room?.seats.find((s) => s.id === v.who);
  const left = v ? Math.max(0, Math.ceil((v.until - now()) / 1000)) : 0;
  if (screen) return <OnScreen v={v && seat ? v : null} seat={seat} left={left} said={said} />;
  return <AnimatePresence>{v && seat && <Card key={v.n} v={v} seat={seat} left={left} />}</AnimatePresence>;
}

/** As many marks as it takes, and how many are in. `most`: past that many, in figures (a big screen's card would grow a second row). */
function Marks({ v, most = 99 }: { v: VoteView; most?: number }) {
  if (v.need > most)
    return (
      <b className="vote-figures tabular" aria-hidden="true">
        {v.yes}
        <i>/{v.need}</i>
      </b>
    );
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

function useWords(v: VoteView | null, seat: SeatView | undefined) {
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

/** The big screen: who it is about, how many are in, where to answer; then what came of it. */
function OnScreen({ v, seat, left, said }: { v: VoteView | null; seat: SeatView | undefined; left: number; said: { seat: SeatView; how: "out" | "stays" | "back" } | null }) {
  const { lang } = useStore();
  const w = useWords(v, seat);
  const zh = lang === "zh";
  const who = seat ?? said?.seat;
  if (!who || (!v && !said)) return null;
  const name = first(who.name);
  const title = v ? w.ask : said!.how === "out" ? (zh ? `${name}离席了` : `${who.name} has been voted off`) : said!.how === "back" ? (zh ? `${name}回来了` : `${who.name} is back`) : zh ? `${name}留下` : `${who.name} stays`;
  const line = v ? [w.gone || w.by, zh ? "在手机上投票" : "vote on your phones"].join(" · ") : said!.how === "out" ? (zh ? "过半数同意" : "More than half said yes") : said!.how === "back" ? (zh ? "投票取消" : "No need to vote any more") : zh ? "投票没通过" : "The vote didn't pass";
  return (
    <div className="tv-vote" role="status" data-said={!v || undefined} key={v ? v.n : "said"}>
      <span className="vote-face" aria-hidden="true">
        <Sitter seat={who} mood={v ? (who.on ? "wow" : "sleep") : said!.how === "out" ? "wave" : "cheer"} />
      </span>
      <span className="vote-words">
        <b>{title}</b>
        <small>{line}</small>
      </span>
      {v && (
        <span className="tv-vote-count">
          <Marks v={v} most={5} />
          <small className="tabular">{zh ? `还差 ${Math.max(0, v.need - v.yes)} 票 · ${left} 秒` : `${Math.max(0, v.need - v.yes)} more · ${left} s`}</small>
        </span>
      )}
    </div>
  );
}
