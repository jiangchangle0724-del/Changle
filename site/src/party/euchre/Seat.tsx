import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { afterTable, botPic, MOODS, warm, type BotId, type Mood } from "./art";
import { Suit } from "./Cards";
import { Trim } from "./Moments";
import type { ESuit } from "../../shared/protocol";
import type { Layout, Rel } from "./space";

/** Who sits somewhere: a person with a face of their own, or one of the four sweets. */
export type Who = { name: string; bot?: BotId; face?: (size: number) => ReactNode; mine?: boolean; away?: boolean };

/**
 * Whoever sits behind the rail: drawn under the table's picture, so the rail hides their feet. A computer
 * player changes its face with what happens and hops when it speaks; a person is their own picture.
 */
export const Figure = memo(function Figure({ rel, who, mood, turn, dim, L }: { rel: Rel; who: Who; mood: Mood; turn: boolean; dim: boolean; L: Layout }) {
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
  const size = bot ? p.size : p.size * 0.78;
  const style = { left: L.cx + p.x - size / 2, top: L.cy + p.y - size / 2 - (bot ? 0 : p.size * 0.04), width: size, height: size, ["--n" as string]: rel } as CSSProperties;
  return (
    <div className={`eu-fig is-${rel} ${bot ? "is-bot" : "is-person"} ${turn ? "is-turn" : ""} ${dim ? "is-dim" : ""}`} data-mood={mood} style={style} aria-hidden="true">
      <i className="eu-fig-light" />
      <span className="eu-fig-in">
        {bot ? (
          MOODS.filter((m) => all || m === "idle" || m === mood).map((m) => (
            <img key={m} className={`${m === "blink" ? "eu-blink" : ""} ${m === mood || (m === "blink" && (mood === "idle" || mood === "think")) ? "is-on" : ""}`} src={botPic(bot, facing, m)} alt="" draggable={false} />
          ))
        ) : (
          <span className="eu-person">{who.face?.(Math.round(size))}</span>
        )}
      </span>
    </div>
  );
});

export type Bubble = { id: string; text: string; suit?: ESuit; tone: "pass" | "call" | "think" | "chat" };

/** The name on the rail in front of them, and what they are saying. */
export function Tag({ rel, who, L, side, turn, note, bubble }: { rel: Rel; who: Who; L: Layout; side: "us" | "them"; turn: boolean; note?: string; bubble: Bubble | null }) {
  const p = L.face[rel];
  const y = rel === 2 ? L.cy - 0.735 * L.R : L.cy + p.y + p.size * 0.44;
  const x = L.cx + (rel === 1 ? Math.max(p.x + p.size * 0.06, 8 - L.cx + 34) : rel === 3 ? Math.min(p.x - p.size * 0.06, L.w - 8 - L.cx - 34) : 0);
  // (with a word added it is wider: beside the screen's edge it starts at the edge instead of standing over the seat)
  const edge = !!note && (rel === 1 ? x < 84 : rel === 3 && L.w - x < 84);
  const at: CSSProperties = edge ? { [rel === 1 ? "left" : "right"]: 8, top: y, transform: "translateY(-50%)" } : { left: x, top: y };
  return (
    <>
      <p className={`eu-tag is-${side} ${turn ? "is-turn" : ""} ${who.away ? "is-away" : ""} ${note ? "has-note" : ""}`} style={at}>
        <b>{who.name}</b>
        {note && <small>{note}</small>}
      </p>
      <Say rel={rel} bubble={bubble} L={L} />
    </>
  );
}

/** A speech bubble; it pops up with what is said and shrinks away after it, and a new one takes the old one's place. */
function Say({ rel, bubble, L }: { rel: Rel; bubble: Bubble | null; L: Layout }) {
  const last = useRef<Bubble | null>(null);
  if (bubble) last.current = bubble;
  const b = bubble ?? last.current;
  if (!b) return null;
  const p = L.face[rel];
  const s: CSSProperties =
    rel === 2
      ? { left: L.cx, top: Math.max(L.top - 6, L.cy + p.y - p.size * 0.5 - 38) }
      : rel === 0
        ? { left: L.cx + p.size * 0.6, top: L.cy + p.y - p.size * 0.5 }
        : rel === 1
          ? { left: Math.max(10, L.cx + p.x - p.size * 0.3), top: L.cy + p.y - p.size * 0.5 }
          : { right: Math.max(10, L.w - (L.cx + p.x + p.size * 0.3)), top: L.cy + p.y - p.size * 0.5 };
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
