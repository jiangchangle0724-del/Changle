// One phone on its own (changle.ca/hide/practice, the game card's one-phone button): the same room
// as online, run in the page, with computers (room/computers.ts) hidden in the crowd for rivals. It
// opens on what to play and where (the room's lobby, drawn as a picker in Lobby.tsx); `?arena=market`
// on the address starts 混战 there at once, `?play=hot` that way to play. No server, no penalty.
import { ARENAS, SIMULATION_STEP_MS, type ArenaId, type MatchState, type Mode } from "../engine";
import type { Level } from "../room/computers";
import type { ClientMsg, Lang, Play, RoomView, ServerMsg } from "../room/protocol";
import { Room } from "../room/room";
import type { ConnectionState, RoomConnection } from "./net";

export type { Level } from "../room/computers";

const ME = "practice-you";
/** how many rivals each way to play has (淘汰挑战赛 fills its own eight) */
const RIVALS: Record<Mode, number> = { classic: 3, hot: 4, crown: 3, statues: 5 };
/**
 * The big screen's demo (`openDemo`): four computers and no one else, watched as a big screen
 * watches, short rounds one after another round the four places, a breath between them
 */
const DEMO_VIEWER = "practice-screen";
const DEMO_RIVALS = 4;
export const DEMO_ROUND_MS = 45_000;
const DEMO_GAP_MS = 4_000;
const PLAYS: readonly Play[] = ["gauntlet", "classic", "hot", "crown", "statues"];

export function openPractice(
  lang: Lang,
  name: string,
  onMessage: (message: ServerMsg) => void,
  onStatus: (status: ConnectionState) => void,
  options: { demo?: boolean; level?: Level } = {}
): RoomConnection & { round(): MatchState | null } {
  const start = Date.now();
  const demo = !!options.demo;
  const level = options.level ?? 1;
  const room = Room.create("0000", start, Math.floor(Math.random() * 0x7fffffff), {}, demo ? { roundMs: DEMO_ROUND_MS } : undefined);
  const { settings } = room.st;
  settings.penalties = false;
  // (practice is a place at a time: the picker chooses each one)
  settings.match = false;
  const rivals = () => {
    const play = settings.play ?? "classic";
    room.st.crew = Array.from({ length: demo ? DEMO_RIVALS : RIVALS[play === "gauntlet" ? "classic" : play] }, () => level);
  };
  rivals();
  if (demo) {
    // the demo: watched as a big screen, and on at once
    room.join(DEMO_VIEWER, "", lang, "screen", start);
    room.begin(start);
  } else {
    room.join(ME, name, lang, "player", start);
    room.claimHost(start);
    settings.play = "gauntlet";
    // ?arena=market on the address starts there at once (and plays it again each round), ?play=hot that
    // way to play; otherwise the page waits in the lobby for the player to pick
    const search = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
    const arena = search.get("arena");
    const play = search.get("play");
    const known = (ARENAS as readonly string[]).includes(arena ?? "");
    if (known) room.handle(ME, { t: "vote", arena: arena as ArenaId }, start);
    if ((PLAYS as readonly string[]).includes(play ?? "")) settings.play = play as Play;
    else if (known) settings.play = "classic";
    if (known || play) {
      rivals();
      room.handle(ME, { t: "start" }, start);
    }
  }

  let stopped = false;
  /** the demo: when its last round ended */
  let overAt = 0;
  const send = () => onMessage({ t: "view", view: demo ? room.view(DEMO_VIEWER, "screen", Date.now()) : room.view(ME, "player", Date.now()) });
  const timer = window.setInterval(() => {
    if (stopped) return;
    const now = Date.now();
    room.advance(now);
    // (a gauntlet's next stage, by itself)
    room.goOn(now);
    // the demo: a breath after a round, then the next place
    if (demo && room.st.game?.phase === "over") {
      overAt ||= now;
      if (now - overAt >= DEMO_GAP_MS) {
        overAt = 0;
        room.begin(now);
      }
    }
    send();
  }, SIMULATION_STEP_MS);
  onStatus("online");
  send();

  return {
    send(message: ClientMsg) {
      const now = Date.now();
      // Play again: a round over goes straight on to the next (a gauntlet's next stage, or a new round)
      if (message.t === "start") rivals();
      room.handle(ME, message, now);
      // (a move counts from the next frame, as in the room: nothing new to show before it)
      if (message.t !== "move") send();
      return true;
    },
    close() {
      stopped = true;
      window.clearInterval(timer);
    },
    round: () => room.st.game
  };
}

/**
 * The big screen's lobby, while it waits for players (Steve, 2026-12-02: bold): a round of four
 * computers, run in the page, shown behind the lobby as a big screen shows a round. Silent; it
 * stops when `close` is called. Each view as it comes; `round`: the crowd as it stands, for the warm-up
 * to walk on from once someone comes in (playground.ts).
 */
export function openDemo(lang: Lang, onView: (view: RoomView) => void): { close(): void; round(): MatchState | null } {
  const connection = openPractice(lang, "", (message) => message.t === "view" && onView(message.view), () => undefined, { demo: true });
  return { close: () => connection.close(), round: () => connection.round() };
}
