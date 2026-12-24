// One phone on its own (changle.ca/hide/practice, the game card's one-phone button): the same room
// as online, run in the page, with computers (room/computers.ts) hidden in the crowd for rivals. It
// opens on the levels (闯关: room/levels.ts, drawn by ui/Levels.tsx), or what to play and where (Lobby.tsx);
// `?level=5` on the address starts that level at once, `?arena=market` 混战 there, `?play=hot` that way to
// play. No server, no penalty.
import { ARENAS, SIMULATION_STEP_MS, type ArenaId, type MatchState, type Mode } from "../engine";
import type { Level } from "../room/computers";
import { crowdOf, dayIn } from "../room/daily";
import { LEVELS } from "../room/levels";
import type { ClientMsg, Lang, Play, RoomView, ServerMsg } from "../room/protocol";
import { Room } from "../room/room";
import type { ConnectionState, RoomConnection } from "./net";
import { isHeld, wallNow } from "./now";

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
  const start = wallNow();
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
    const asked = Number(search.get("level"));
    const play = search.get("play");
    const known = (ARENAS as readonly string[]).includes(arena ?? "");
    if (known) room.handle(ME, { t: "vote", arena: arena as ArenaId }, start);
    if ((PLAYS as readonly string[]).includes(play ?? "")) settings.play = play as Play;
    else if (known) settings.play = "classic";
    if (LEVELS[asked - 1]) room.playLevel(asked, start);
    else if (known || play) {
      rivals();
      room.handle(ME, { t: "start" }, start);
    }
  }

  let stopped = false;
  /** the demo: when its last round ended */
  let overAt = 0;
  // (a frame says when its bodies were there: between two steps, they're as the last one left them)
  const send = () => {
    const now = room.playing ? Math.min(wallNow(), room.st.game?.lastTickAt ?? Infinity) : wallNow();
    onMessage({ t: "view", view: demo ? room.view(DEMO_VIEWER, "screen", now) : room.view(ME, "player", now) });
  };
  // a punch that begins or lands before the next step gets one of its own, right then, as in a room on the
  // server (worker.ts `plan`)
  let beatAt = 0;
  let between: number | undefined;
  const plan = () => {
    window.clearTimeout(between);
    const at = room.playing ? room.nextPunch() : null;
    if (at === null || at >= beatAt + SIMULATION_STEP_MS) return;
    between = window.setTimeout(() => {
      if (stopped || isHeld() || !room.playing) return;
      room.advance(Math.max(at, wallNow()));
      send();
      plan();
    }, Math.max(0, at - wallNow()));
  };
  const timer = window.setInterval(() => {
    // (held: a menu is open, or the page was put away. Nobody else is in it)
    if (stopped || isHeld()) return;
    const now = wallNow();
    beatAt = now;
    room.advance(now, true);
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
    plan();
  }, SIMULATION_STEP_MS);
  onStatus("online");
  send();

  return {
    send(message: ClientMsg) {
      const now = wallNow();
      if (message.t === "level") {
        // (from the start again, in the middle of it)
        if (room.st.game?.phase === "playing") room.st.game = null;
        const day = dayIn(message.id);
        room.playLevel(message.id, now, message.card, day === null ? undefined : crowdOf(day, message.go ?? 0));
      } else {
        // (picked by hand from the lobby: no level any more; the last level's own gauntlet goes on by itself)
        if (message.t === "start" && !room.st.game) room.playLevel(null, now);
        // Play again: a round over goes straight on to the next (a gauntlet's next stage, or a new round)
        if (message.t === "start" && !room.st.level) rivals();
        // (out of a round that's still on: nobody else is in it)
        if (message.t === "lobby") room.st.game = null;
        room.handle(ME, message, now);
      }
      // (a move counts from the next frame, as in the room: nothing new to show before it)
      if (message.t !== "move") {
        send();
        plan();
      }
      return true;
    },
    close() {
      stopped = true;
      window.clearInterval(timer);
      window.clearTimeout(between);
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
