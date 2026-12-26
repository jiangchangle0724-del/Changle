import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { afterTable, botPic, MOODS, warm, type BotId, type Mood } from "./art";
import { Suit } from "./Cards";
import { Trim } from "./Moments";
import { Guest, type Mood as GuestMood } from "../../online/table/Guest";
import { Sitter, type Sits } from "../../online/table/Sitter";
import type { Hat } from "../../shared/looks";
import type { ESuit } from "../../shared/protocol";
import type { Layout, Rel } from "./space";

/** Someone as they look at every table on the site: their own 公仔 (`own`), or 骰子团子 in their own colour, in what they wear, the host with the crown. */
export type Look = { c: number; hat?: Hat | null; crown?: boolean; own?: Sits };
export const Body = ({ look: { own, ...look }, mood }: { look: Look; mood: GuestMood }) => (own ? <Sitter seat={own} crown={look.crown} mood={mood} /> : <Guest {...look} mood={mood} />);
/** Who sits somewhere: a person (as their 团子, or by a photo of their own), or one of the four sweets. */
export type Who = { name: string; bot?: BotId; look?: Look; face?: (size: number) => ReactNode; mine?: boolean; away?: boolean };

/** What a computer player's face does, done by a guest: whoever sits a hand out dozes off. */
const FEEL: Record<Mood, GuestMood> = { idle: "idle", blink: "sleep", think: "down", call: "wave", happy: "cheer", sad: "dizzy", wow: "wow", smug: "happy" };

/**
 * Whoever sits behind the rail: drawn under the table's picture, so the rail hides their feet. A computer
 * player changes its face with what happens and hops when it speaks; a person is their own picture.
 */
export const Figure = memo(function Figure({ rel, who, mood, feel, turn, dim, L }: { rel: Rel; who: Who; mood: Mood; /** what a person has just called out makes them do */ feel?: GuestMood; turn: boolean; dim: boolean; L: Layout }) {
  const p = L.face[rel];
  const facing = rel === 0 || rel === 2 ? "front" : "side";
  const [all, setAll] = useState(false);
  const bot = who.bot;
  useEffect(() => {
    if (!bot) return;
    // (the other faces come in once the table is up, not with it)
    let id = 0;
    const stop = afterTable(() => {
      warm(MOODS.map((m) => botPic(bot, facing, m)));
      id = window.setTimeout(() => setAll(true), 600);
    });
    return () => {
      stop();
      window.clearTimeout(id);
    };
  }, [bot, facing]);
  // (a guest's picture has room for a hat over it and the face low down: raised, so the name on the rail leaves it a mouth)
  const size = p.size * (bot ? 1 : who.look ? (rel === 0 ? 1.3 : 1.14) : 0.78);
  const up = bot ? 0 : who.look ? { 0: 0.36, 1: 0.17, 2: 0.21, 3: 0.17 }[rel] : 0.04;
  const style = { left: L.cx + p.x - size / 2, top: L.cy + p.y - size / 2 - p.size * up, width: size, height: size, ["--n" as string]: rel } as CSSProperties;
  return (
    <div className={`eu-fig is-${rel} ${bot ? "is-bot" : who.look ? "is-guest" : "is-person"} ${turn ? "is-turn" : ""} ${dim ? "is-dim" : ""}`} data-mood={mood} style={style} aria-hidden="true">
      <i className="eu-fig-light" />
      <span className="eu-fig-in">
        {bot ? (
          MOODS.filter((m) => all || m === "idle" || m === mood).map((m) => (
            <img key={m} className={`${m === "blink" ? "eu-blink" : ""} ${m === mood || (m === "blink" && (mood === "idle" || mood === "think")) ? "is-on" : ""}`} src={botPic(bot, facing, m)} alt="" draggable={false} />
          ))
        ) : who.look ? (
          <Body look={who.look} mood={who.away ? "sleep" : (feel ?? FEEL[mood])} />
        ) : (
          <span className="eu-person">{who.face?.(Math.round(size))}</span>
        )}
      </span>
    </div>
  );
});

export type Bubble = { id: string; text: string; suit?: ESuit; tone: "pass" | "call" | "think" | "chat"; feel?: GuestMood };

/** Where a seat's name stands on the rail: its middle, on the screen. */
export function tagAt(rel: Rel, L: Layout) {
  const p = L.face[rel];
  return {
    x: L.cx + (rel === 1 ? Math.max(p.x + p.size * 0.06, 8 - L.cx + 34) : rel === 3 ? Math.min(p.x - p.size * 0.06, L.w - 8 - L.cx - 34) : 0),
    y: rel === 2 ? L.cy - 0.735 * L.R : L.cy + p.y + p.size * 0.44,
  };
}

/** The name on the rail in front of them, and what they are saying. */
export function Tag({ rel, who, L, side, turn, note, bubble }: { rel: Rel; who: Who; L: Layout; side: "us" | "them"; turn: boolean; note?: string; bubble: Bubble | null }) {
  const { x, y } = tagAt(rel, L);
  const beside = rel === 1 || rel === 3;
  const tag = (
    <p className={`eu-tag is-${side} ${turn ? "is-turn" : ""} ${who.away ? "is-away" : ""} ${note ? "has-note" : ""}`} style={beside ? undefined : { left: x, top: y }}>
      <b>{who.name}</b>
      {note && <small>{note}</small>}
    </p>
  );
  return (
    <>
      {/* over the seat; at the sides a long name, or one with a word added, goes in from the screen's edge instead of out over it */}
      {beside ? (
        <div className="eu-tag-side" style={{ [rel === 1 ? "left" : "right"]: 8, top: y, minWidth: 2 * ((rel === 1 ? x : L.w - x) - 8) }}>
          {tag}
        </div>
      ) : (
        tag
      )}
      <Say rel={rel} bubble={bubble} L={L} hat={!!who.look} />
    </>
  );
}

/** A speech bubble; it pops up with what is said and shrinks away after it, and a new one takes the old one's place. */
function Say({ rel, bubble, L, hat }: { rel: Rel; bubble: Bubble | null; L: Layout; /** a head with something on it */ hat: boolean }) {
  const last = useRef<Bubble | null>(null);
  if (bubble) last.current = bubble;
  const b = bubble ?? last.current;
  if (!b) return null;
  const p = L.face[rel];
  const y = L.cy + p.y - p.size * (hat ? 0.74 : 0.5);
  const s: CSSProperties =
    rel === 2
      ? { left: L.cx, top: Math.max(L.top - 6, L.cy + p.y - p.size * 0.5 - 38) }
      : rel === 0
        ? { left: L.cx + p.size * 0.6, top: L.cy + p.y - p.size * 0.5 }
        : rel === 1
          ? { left: Math.max(10, L.cx + p.x - p.size * 0.3), top: y }
          : { right: Math.max(10, L.w - (L.cx + p.x + p.size * 0.3)), top: y };
  return (
    <span key={b.id} className={`eu-say is-${rel} is-${b.tone} ${bubble ? "" : "is-off"}`} style={s} aria-hidden="true">
      {b.tone === "think" ? (
        <>
          <i />
          <i />
          <i />
        </>
      ) : (
        <>
          {b.suit && <Suit suit={b.suit} />}
          <span>
            <Trim text={b.text} />
          </span>
        </>
      )}
    </span>
  );
}
