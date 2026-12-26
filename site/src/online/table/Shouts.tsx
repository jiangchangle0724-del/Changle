import { useEffect, useRef, useState } from "react";
import type { Reaction, SeatView } from "../../shared/protocol";
import { useReactionLabel } from "../reactions";
import { useRoom, useRoomEvent } from "../RoomContext";
import { fetchFaces } from "./Guest";
import { Sitter } from "./Sitter";
import { FEELS } from "./useCrowd";
import "./shouts.css";

type Shout = { seat: SeatView; r: Reaction; n: number; times: number; x: number; going?: boolean };
const STAY = 2000;
const DUCK = 240;
/** how much of a phone's screen one of them takes, word and all, and the air between them and a button (px) */
const TALL = 112;
const AIR = 6;

/**
 * How far over the reaction buttons they come up on a phone: from behind the game's own buttons at the foot of the
 * screen, or a 开始 is there to press and nobody sees it. Never higher than half way up (taps go through them anyway).
 */
function lift(box: HTMLElement | null): number {
  if (!box || box.closest(".tv-canvas, .watch-canvas")) return 0;
  // (from where it would be without: several shout in one breath, and the page has only seen the first)
  const foot = box.getBoundingClientRect().bottom + (parseFloat(box.style.getPropertyValue("--lift")) || 0);
  const buttons = [...document.querySelectorAll(".net-screen :is(.btn:not(.btn-sm), .next-dish)")].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0 && r.top < foot);
  let edge = foot;
  for (const r of buttons.sort((a, b) => b.bottom - a.bottom)) {
    if (r.bottom < edge - TALL || r.top - AIR < window.innerHeight / 2) break;
    edge = Math.min(edge, r.top - AIR);
  }
  return Math.round(foot - edge);
}

/**
 * Someone calls out during a game: they pop up over the edge of the screen with the word over their head,
 * and duck down again. The same word again while they're up counts (干杯 ×3). Everyone has a place of
 * their own along the edge, the same on every phone and the TV. In the lobby they are at the table
 * already, and say it there.
 */
export function Shouts() {
  const { room } = useRoom();
  const label = useReactionLabel();
  const [up, setUp] = useState<Record<string, Shout>>({});
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(0);
  const timers = useRef(new Map<string, number>()).current;
  const count = useRef(0);
  const playing = !!room?.playing;
  useEffect(() => {
    if (!playing) return setUp({});
    const id = window.setTimeout(fetchFaces, 3000);
    return () => window.clearTimeout(id);
  }, [playing]);
  useEffect(() => () => timers.forEach((id) => window.clearTimeout(id)), [timers]);

  useRoomEvent((e) => {
    if (e.k !== "react" || !room?.playing) return;
    // (whoever sits at 尤克牌's own table says it from their chair there: party/euchre/people.ts)
    if (room.game?.id === "euchre" && room.game.seats.some((s) => s.pid === e.pid)) return;
    const i = room.seats.findIndex((s) => s.id === e.pid);
    if (i < 0) return;
    const n = ++count.current;
    setOver(lift(box.current));
    setUp((all) => {
      const was = all[e.pid];
      const again = was && !was.going && was.r === e.r;
      return { ...all, [e.pid]: { seat: room.seats[i], r: e.r, n, times: again ? was.times + 1 : 1, x: (i + 0.5) / room.seats.length } };
    });
    window.clearTimeout(timers.get(e.pid));
    const gone = () => setUp(({ [e.pid]: _, ...rest }) => rest);
    const duck = () => {
      setUp((all) => (all[e.pid] ? { ...all, [e.pid]: { ...all[e.pid], going: true } } : all));
      timers.set(e.pid, window.setTimeout(gone, DUCK));
    };
    timers.set(e.pid, window.setTimeout(duck, STAY));
  });

  return (
    <div className="shouts" ref={box} style={{ ["--lift" as string]: `${over}px` }} aria-live="polite">
      {Object.entries(up).map(([id, s]) => (
        <div key={id} className={`shout ${s.going ? "is-going" : ""}`} style={{ ["--x" as string]: s.x, zIndex: s.n }}>
          <div className="shout-body">
            <Sitter seat={s.seat} crown={id === room?.host} mood={FEELS[s.r]} />
          </div>
          <span key={s.n} className={`shout-word shout-${s.r}`}>
            <b>
              {label(s.r)}
              {s.times > 1 && <i>×{s.times}</i>}
            </b>
            <small>{s.seat.name}</small>
          </span>
        </div>
      ))}
    </div>
  );
}
