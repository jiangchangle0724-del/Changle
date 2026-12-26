import { Check, CircleHelp, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { seatColor } from "../../account/Avatar";
import { QUESTION, type Answer } from "../../data/postitQuestions";
import { SeatFace } from "../../online/People";
import type { PostitClue, PostitReply, PostitView, SeatView } from "../../shared/protocol";
import { seatArt } from "../../games/rogueArt";
import { paperOn, type PaperColor } from "./art";
import { NoteSays, Who } from "./notes";
import "./clues.css";

/*
 * What the online game's phones and its big screen share: whoever is at the table with the note they
 * wear, the question in the air, who has said what, and what has been found out so far.
 */

export type Sitter = { id: string; name: string; seat: SeatView | undefined; color: number; paper: PaperColor };
/** Everyone in the game, in the order they ask. */
export function sittersOf(order: string[], seats: SeatView[], nameOf: (id: string) => string): Sitter[] {
  return order.map((id) => {
    const seat = seats.find((s) => s.id === id);
    const color = seat ? seatColor(seat) : 0;
    return { id, name: nameOf(id), seat, color, paper: paperOn(color) };
  });
}

/** Someone with their note on: a question mark for whoever isn't to know yet. */
export function Forehead({ p, v, zh, both = false, secret = false, className = "", mood }: { p: Sitter; v: PostitView; zh: boolean; both?: boolean; /** it is about to be shown some other way: not here, not yet */ secret?: boolean; className?: string; /** they have done something worth a face */ mood?: "cheer" | "tipsy" }) {
  const note = secret ? null : v.notes[p.id];
  if (mood)
    return (
      <span className={`pi-who ${className}`}>
        <img src={seatArt(p.color, mood)} alt="" width={280} height={280} decoding="async" draggable={false} />
      </span>
    );
  return (
    <Who color={p.color} paper={p.paper} className={className}>
      <NoteSays note={note} ink={secret ? undefined : v.inks?.[p.id]} zh={zh} both={both} />
    </Who>
  );
}

export const REPLY: Record<PostitReply, { zh: string; en: string }> = {
  yes: { zh: "是", en: "Yes" },
  no: { zh: "不是", en: "No" },
  maybe: { zh: "不好说", en: "Hard to say" },
};
export const ReplyIcon = ({ r, ...rest }: { r: PostitReply; size?: number; strokeWidth?: number }) => {
  const Icon = r === "yes" ? Check : r === "no" ? X : CircleHelp;
  return <Icon aria-hidden="true" strokeWidth={3.2} {...rest} />;
};

/** Everybody else's little faces, and the paddle each has put up. */
export function Paddles({ people, said, zh, size = 34 }: { people: Sitter[]; said: Record<string, PostitReply>; zh: boolean; size?: number }) {
  return (
    <ul className="pi-paddles">
      {people.map((p) => {
        const r = said[p.id];
        return (
          <li key={p.id} className={r ? `is-${r}` : ""} title={`${p.name}${r ? `: ${REPLY[r][zh ? "zh" : "en"]}` : ""}`}>
            <SeatFace seat={p.seat} size={size} />
            {r && (
              <i key={r}>
                <ReplyIcon r={r} size={Math.round(size * 0.42)} />
              </i>
            )}
            <span className="ui-visually-hidden">{`${p.name}: ${r ? REPLY[r][zh ? "zh" : "en"] : zh ? "还没回答" : "hasn't said"}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What the table made of a question: the most of yes and no, or nobody can say. */
export const verdictOf = (c: { yes: number; no: number }): PostitReply => (c.yes > c.no ? "yes" : c.no > c.yes ? "no" : "maybe");

/** The cards they have had answered (question id → yes or no), and every card asked. */
export function knownBy(clues: PostitClue[] = []) {
  const known: Record<string, Answer> = {};
  const asked: string[] = [];
  for (const c of clues) {
    if (!c.id) continue;
    asked.push(c.id);
    const r = verdictOf(c);
    if (r !== "maybe") known[c.id] = r;
  }
  return { known, asked };
}

/** What somebody has found out so far, in as few words as it takes. */
export function Clues({ clues, zh, children }: { clues: PostitClue[]; zh: boolean; children?: ReactNode }) {
  const lang = zh ? "zh" : "en";
  let aloud = 0;
  if (!clues.length) return null;
  return (
    <div className="pi-clues">
      {children}
      <ul>
        {clues.map((c, i) => {
          const r = verdictOf(c);
          const card = c.id ? QUESTION.get(c.id) : undefined;
          if (!c.q) aloud++;
          const text = card && r !== "maybe" ? card[r][lang] : c.q ? c.q[lang] : zh ? `大声问的第 ${aloud} 个` : `Asked aloud, no. ${aloud}`;
          return (
            <li key={i} className={`is-${r}`} style={{ "--i": i } as CSSProperties}>
              <ReplyIcon r={r} size={13} />
              {text}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The question on the table, in the reader's language when it has one. */
export const askingOf = (v: PostitView, zh: boolean) => (v.askingT ? v.askingT[zh ? "zh" : "en"] : v.asking);
