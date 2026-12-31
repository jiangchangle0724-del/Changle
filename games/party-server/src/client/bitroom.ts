// The room of a song's short turn (/party/bit, tv/bit.ts), in the page itself: server/session.ts with nobody
// else on the line. Only that page's script has it (bitpage.ts): the TV's and the phones' carry no server around.
import { Session, type From } from "../server/session";
import { LOOKS } from "../shared/looks";
import type { ClientMsg, HostAction, ServerMsg } from "../shared/protocol";
import { getLang, pageClock } from "./common";
import type { Guest, OwnRoom } from "./tv/bit";

const SPEAKER: From = { role: "speaker", playerId: null };
const dancer = (i: number): From => ({ role: "player", playerId: `bit-dancer-${i}` });
/** party-base's full room */
const MOST = 15;

/** The 团子 nearest in colour to theirs at the table (the room gives the next free one when two are alike). */
export function lookFor(color: string): number {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb(/^#[0-9a-f]{6}$/i.test(color) ? color : LOOKS[0]!.color) as [number, number, number];
  let best = 0;
  let near = Infinity;
  LOOKS.forEach((l, i) => {
    const [x, y, z] = rgb(l.color) as [number, number, number];
    const far = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
    if (far < near) [best, near] = [i, far];
  });
  return best;
}

/** The room that lives in the page: everybody at the table in it, the first of them its host (what they'd press, this page presses). */
class Room implements OwnRoom {
  readonly isOpen = true;
  /** no song to be had: the dance goes to the teacher's own drums */
  drums = false;
  private readonly s = new Session(Session.create("BITS", pageClock(), pageClock()), pageClock);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly song: string,
    people: readonly Guest[],
    private readonly onMsg: (m: ServerMsg) => void,
  ) {
    this.s.connect(SPEAKER);
    const list = people.length ? people.slice(0, MOST) : [{ name: "", color: "" }];
    list.forEach((p, i) => {
      this.s.connect(dancer(i), p.name, { look: lookFor(p.color), lang: getLang() });
      this.s.handle(dancer(i), { t: "how", how: "hand" });
    });
    this.s.flush();
  }

  begin() {
    this.host({ type: "START_LEARNING", routineId: this.song, mode: "bit" });
  }

  host(action: HostAction) {
    this.s.handle(dancer(0), { t: "act", action });
    this.deliver();
  }

  send(m: ClientMsg) {
    // (its clock is the page's own)
    if (m.t === "ping") return;
    if (m.t === "songFailed") {
      this.drums = true;
      m = { t: "songReady" };
    }
    this.s.handle(SPEAKER, m);
    this.deliver();
  }

  /** The song's video stopped and doesn't come back: on without it, from where the dance was held. */
  onWithDrums() {
    const { state, routine } = this.s.d;
    this.drums = true;
    if (state.routineStartAt !== null && routine?.heldAt !== undefined) this.send({ t: "songAt", startAt: state.routineStartAt + (pageClock() - routine.heldAt) + 400 });
  }

  end() {
    clearTimeout(this.timer);
  }

  pause() {}

  private deliver() {
    // (as a line would carry them: nobody holds on to what the room itself goes on with)
    for (const o of this.s.flush().out) if ("msg" in o && (o.to === "all" || o.to === "speaker")) this.onMsg(JSON.parse(JSON.stringify(o.msg)) as ServerMsg);
    clearTimeout(this.timer);
    const at = this.s.nextWake();
    if (at === null) return;
    this.timer = setTimeout(() => {
      this.s.tick();
      this.deliver();
    }, Math.min(2 ** 31 - 1, Math.max(0, at - pageClock())));
  }
}

window.partyRoom = (song, people, onMsg) => new Room(song, people, onMsg);
