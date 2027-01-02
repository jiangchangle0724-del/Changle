import { useEffect, useRef, useState } from "react";
import { sfx } from "../lib/sfx";
import { first } from "../online/names";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { Sitter } from "../online/table/Sitter";
import { Marks, useLeft, useWords } from "../online/vote/Vote";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import "./vote.css";

/** How long what came of it stays up. */
const SAID_MS = 3600;

/** 投票请离桌 (shared/vote.ts) on the big screen: who it is about, how many are in, where to answer; then what came of it. */
export function TvVote({ sound }: { /** this screen can be heard */ sound: boolean }) {
  const { room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const v = room?.vote;
  const left = useLeft(v);
  // (whoever has just been sent off has no seat any more: who it was about is kept for what is said at the end)
  const about = useRef<SeatView | undefined>(undefined);
  if (v) about.current = room?.seats.find((s) => s.id === v.who) ?? about.current;
  const [said, setSaid] = useState<{ seat: SeatView; how: "out" | "stays" | "back" } | null>(null);
  useRoomEvent((e) => {
    if (e.k === "vote") {
      setSaid(null);
      if (sound) sfx.vote(0);
    }
    const how = e.k === "left" && e.voted ? "out" : e.k === "stays" ? (e.back ? "back" : "stays") : null;
    if (!how || !about.current) return;
    setSaid({ seat: about.current, how });
    if (!sound) return;
    if (how === "out") sfx.leave();
    else sfx.correct();
  });
  useEffect(() => {
    if (!said) return;
    const id = window.setTimeout(() => setSaid(null), SAID_MS);
    return () => window.clearTimeout(id);
  }, [said]);

  const w = useWords(v ?? null, about.current);
  const who = v ? about.current : said?.seat;
  if (!who) return null;
  const name = first(who.name);
  const end = said && {
    out: { title: zh ? `${name}离席了` : `${who.name} has been voted off`, line: zh ? "过半数同意" : "More than half said yes" },
    stays: { title: zh ? `${name}留下` : `${who.name} stays`, line: zh ? "投票没通过" : "The vote didn't pass" },
    back: { title: zh ? `${name}回来了` : `${who.name} is back`, line: zh ? "投票取消" : "No need to vote any more" },
  }[said.how];
  return (
    <div className="tv-vote" role="status" key={v ? v.n : "said"}>
      <span className="tv-vote-face" aria-hidden="true">
        <Sitter seat={who} mood={v ? (who.on ? "wow" : "sleep") : said!.how === "out" ? "wave" : "cheer"} />
      </span>
      <span className="tv-vote-words">
        <b>{v ? w.ask : end!.title}</b>
        <small>{v ? [w.gone || w.by, zh ? "在手机上投票" : "vote on your phones"].join(" · ") : end!.line}</small>
      </span>
      {v && (
        <span className="tv-vote-count">
          {/* (more than these would take a second row) */}
          {v.need > 5 ? (
            <b className="tabular" aria-hidden="true">
              {v.yes}
              <i>/{v.need}</i>
            </b>
          ) : (
            <Marks v={v} />
          )}
          <small className="tabular">{zh ? `${w.more} · ${left} 秒` : `${w.more} · ${left} s`}</small>
        </span>
      )}
    </div>
  );
}
