import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FEEL_NAMES, VOICED, type Feel, type Voiced } from "../../shared/loud";
import type { Reaction, SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { hasNoise } from "../onTv";
import { LASTS } from "../loud/lasts";
import { useReactionLabel } from "../reactions";
import { useRoom, useRoomEvent } from "../RoomContext";
import { fetchFaces } from "./Guest";
import { Sitter } from "./Sitter";
import { FEELS } from "./useCrowd";
import "./shouts.css";

/** one of the four words, a line with a voice, or a mood they have just put on (shared/loud.ts) */
type Say = { r: Reaction } | { v: Voiced } | { f: Feel };
type Shout = { seat: SeatView; say: Say; n: number; times: number; x: number; going?: boolean };
const STAY = 2000;
const FEELS_STAY = 3000;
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
 * already, and say it there. `screen`: a big screen; with one at the table they come up on it and not on
 * the phones (Steve, 2026-12-25).
 */
export function Shouts({ screen = false }: { screen?: boolean }) {
  const { room, me } = useRoom();
  const { lang } = useStore();
  const label = useReactionLabel();
  const [up, setUp] = useState<Record<string, Shout>>({});
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(0);
  const timers = useRef(new Map<string, number>()).current;
  const count = useRef(0);
  const playing = !!room?.playing;
  const here = screen || hasNoise(room, me);
  useEffect(() => {
    if (!playing || !here) return setUp({});
    const id = window.setTimeout(fetchFaces, 3000);
    return () => window.clearTimeout(id);
  }, [playing, here]);
  useEffect(() => () => timers.forEach((id) => window.clearTimeout(id)), [timers]);

  useRoomEvent((e) => {
    if (!room?.playing || !here) return;
    // (a line with a voice: on a phone it comes down in the middle, clear of the game's buttons: loud/Loud.tsx)
    const voice = e.k === "loud" && screen ? VOICED.find((v) => v.id === e.v) : undefined;
    const say: Say | undefined = e.k === "react" ? { r: e.r } : e.k === "feel" ? { f: e.f } : voice && { v: voice };
    if (!say || !("pid" in e)) return;
    const pid = e.pid!;
    // (whoever sits at 尤克牌's own table says it from their chair there: party/euchre/people.ts)
    if ("r" in say && room.game?.id === "euchre" && room.game.seats.some((s) => s.pid === pid)) return;
    const i = room.seats.findIndex((s) => s.id === pid);
    if (i < 0) return;
    const n = ++count.current;
    setOver(lift(box.current));
    const same = (was: Say) => ("r" in was && "r" in say && was.r === say.r) || ("v" in was && "v" in say && was.v === say.v);
    setUp((all) => {
      const was = all[pid];
      const again = was && !was.going && same(was.say);
      return { ...all, [pid]: { seat: room.seats[i], say, n, times: again ? was.times + 1 : 1, x: (i + 0.5) / room.seats.length } };
    });
    window.clearTimeout(timers.get(pid));
    const gone = () => setUp(({ [pid]: _, ...rest }) => rest);
    const duck = () => {
      setUp((all) => (all[pid] ? { ...all, [pid]: { ...all[pid], going: true } } : all));
      timers.set(pid, window.setTimeout(gone, DUCK));
    };
    timers.set(pid, window.setTimeout(duck, "v" in say ? Math.max(2600, (LASTS[say.v.id]?.[lang] ?? 2) * 1000 + 900) : "f" in say ? FEELS_STAY : STAY));
  });

  if (!here) return null;
  /** in the mood they have just put on, or the one that goes with what they say, for as long as they are up */
  const as = (seat: SeatView, feel?: Feel): SeatView => (feel ? { ...seat, feel: { f: feel, until: Infinity } } : seat);
  return (
    <div className="shouts" ref={box} style={{ ["--lift" as string]: `${over}px` } as CSSProperties} aria-live="polite">
      {Object.entries(up).map(([id, s]) => {
        const { say } = s;
        return (
          <div key={id} className={`shout ${s.going ? "is-going" : ""}`} style={{ ["--x" as string]: s.x, zIndex: s.n } as CSSProperties}>
            <div className="shout-body">
              {"r" in say ? <Sitter seat={s.seat} crown={id === room?.host} mood={FEELS[say.r]} /> : <Sitter seat={as(s.seat, "f" in say ? say.f : say.v.feel)} crown={id === room?.host} mood={"v" in say && !say.v.feel ? "cheer" : "idle"} />}
            </div>
            <span key={s.n} className={`shout-word ${"r" in say ? `shout-${say.r}` : "v" in say ? "is-voice" : "is-feel"}`}>
              <b>
                {"v" in say && <Art name={say.v.toy} eager />}
                <span>{"r" in say ? label(say.r) : "v" in say ? say.v[lang] : FEEL_NAMES[say.f][lang]}</span>
                {s.times > 1 && <i>×{s.times}</i>}
              </b>
              <small>{s.seat.name}</small>
            </span>
          </div>
        );
      })}
    </div>
  );
}
