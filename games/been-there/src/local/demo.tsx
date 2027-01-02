// Single-device demo: the whole room runs inside this page (no server). One device plays every
// human team in turn; the rest are computer teams. Progress is kept in this browser.
//
// It always opens on its start page (who plays, for how long, the rules; 邀请好友), as it was last left there. A
// game that wasn't finished waits on it, one tap away, until a new one starts; only a page loaded again in the
// middle of a game (or come back to) goes straight on with it. Its clocks stand still while nobody looks at it.
// 邀请好友 in the middle of a game takes that game to a room (client/invite.ts), and leaves the start page here.
import { render } from "preact";
import { netWorth } from "../engine";
import { WORLD_IDS, type WorldId } from "../engine/world";
import { carryOf } from "../room/carry";
import type { DropLook } from "../room/drop";
import type { ClientMsg, RoomView } from "../room/protocol";
import { Room, type RoomState } from "../room/room";
import { triviaSources } from "../room/trivia";
import { visit } from "../client/count";
import { setAlone, type Kept } from "../client/alone";
import { setLang, t } from "../client/i18n";
import { identity, prefs, seenTrivia } from "../client/prefs";
import { setTriviaSources } from "../client/triviaSources";
import { installAudioUnlock, setMuted } from "../client/sound";
import { installKeyboard } from "../client/keyboard";
import { installReports } from "../client/report";
import { onServer, setConn, update } from "../client/store";
import { disableWeather } from "../client/weather";
import { App } from "../client/ui/App";
import { setReduced, toggleMute } from "../client/ui/Settings";
import { keepStill } from "../../../../site/src/lib/still";

// As a room's page has it (client/main.tsx): a double tap never zooms, and what is pinned to an iPhone's screen stays put.
document.documentElement.addEventListener("click", () => {});
keepStill();

/** The game being played, or just over; and the start page as it was last left. */
const GAME = "bt.demo.room";
const TABLE = "bt.demo.table";
/** When the game was last put away; and (this tab only) which of the two was on the screen. */
const LEFT = "bt.demo.left";
const AT = "bt.demo.at";
const env = { now: () => Date.now(), random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 };
const me = identity(".demo");
let room!: Room;
/** The unfinished game waiting on the start page. */
let kept: RoomState | null = null;
/** Since when nobody has been looking at the page, or null: somebody is. */
let away: number | null = null;
/** Since when the game has stood still to go on in a room, or null; and whether it's there now. */
let leaving: number | null = null;
let gone = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Tests only: a browser test can script the dice (thrown in the order the teams were made), the pace
 * and the world events (how often, in ms, and which) before the page loads,
 * `window.__demoTest = { dice: [4, 5], speed: 0.3, worldEvery: 4000, worldOrder: ["meteor"], dropEvery: 2, dropLook: "red" }`, as it
 * fixes the map's sun with `__sunAt`. Anything else there is ignored.
 */
function testSettings(): { dice?: number[]; inOrder?: boolean; speed?: number; worldEvery?: number; worldOrder?: WorldId[]; dropEvery?: number; dropLook?: DropLook } {
  const t = (globalThis as { __demoTest?: { dice?: unknown; speed?: unknown; worldEvery?: unknown; worldOrder?: unknown; dropEvery?: unknown; dropLook?: unknown } }).__demoTest;
  if (!t || typeof t !== "object") return {};
  const dice = Array.isArray(t.dice) && t.dice.length && t.dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 6) ? (t.dice as number[]) : null;
  const speed = typeof t.speed === "number" && t.speed > 0 && t.speed <= 1 ? t.speed : null;
  const every = typeof t.worldEvery === "number" && t.worldEvery > 0 ? t.worldEvery : null;
  const order = Array.isArray(t.worldOrder) ? t.worldOrder.filter((id): id is WorldId => WORLD_IDS.includes(id)) : [];
  return {
    ...(dice ? { dice, inOrder: true } : {}),
    ...(speed ? { speed } : {}),
    ...(every ? { worldEvery: every } : {}),
    ...(order.length ? { worldOrder: order } : {}),
    ...(typeof t.dropEvery === "number" && t.dropEvery > 0 ? { dropEvery: Math.ceil(t.dropEvery) } : {}),
    ...(t.dropLook === "air" || t.dropLook === "red" ? { dropLook: t.dropLook } : {}),
  };
}

function fresh() {
  room = Room.create("DEMO", env, { hotseat: true, ...testSettings() });
  room.join(me.cid, me.key, { name: prefs.name || t("me"), lang: prefs.lang });
  room.handle(me.cid, { t: "seen", ids: seenTrivia() });
  room.handle(me.cid, { t: "team", op: "create", color: prefs.look ?? undefined });
  room.handle(me.cid, { t: "bot", op: "add", style: "balanced" });
  room.handle(me.cid, { t: "bot", op: "add", style: "gambler" });
  room.handle(me.cid, { t: "bot", op: "add", style: "tycoon" });
}

function read(key: string): RoomState | null {
  try {
    const st = JSON.parse(localStorage.getItem(key) ?? "null") as RoomState | null;
    return st?.v === 1 ? st : null;
  } catch {
    return null;
  }
}
function write(store: "localStorage" | "sessionStorage", key: string, value: string) {
  try {
    globalThis[store].setItem(key, value);
  } catch {
    // storage full or blocked: the demo still works, it just won't survive a reload
  }
}

/** Take up a room kept on this phone, its player back in it. False if it can't be read. */
function open(st: RoomState): boolean {
  try {
    const was = new Room(st, env);
    was.presence([]);
    if (!was.join(me.cid, me.key, { lang: prefs.lang })) return false;
    room = was;
    return true;
  } catch {
    return false;
  }
}

/** The same table before a game: who plays, as whom, by which rules. (A game puts its teams in the order they throw.) */
const before = (st: RoomState): RoomState => ({
  ...st,
  game: null,
  feed: [],
  teams: st.teams.map((x) => ({ ...x, autoplay: false })).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1))),
});

const unfinished = (st: RoomState | null) => (st?.game && !st.game.s.over ? st : null);
/** When `st` was put away: said as the page was left, else when something last happened in it. */
function leftAt(st: RoomState): number {
  let at = 0;
  try {
    at = Number(localStorage.getItem(LEFT)) || 0;
  } catch {
    // ignore
  }
  return Math.max(st.lastActive, Math.min(at, Date.now()));
}

/** On with a game, its clocks from where they stood. */
function goOn(st: RoomState): boolean {
  const left = leftAt(st);
  if (!open(st)) return false;
  room.cameBack(left);
  return true;
}

/** Whether this page was loaded again (or come back to) with the game on the screen. */
function wasPlaying(): boolean {
  const how = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  if (how !== "reload" && how !== "back_forward" && !(document as { wasDiscarded?: boolean }).wasDiscarded) return false;
  try {
    return sessionStorage.getItem(AT) !== "table";
  } catch {
    return true;
  }
}

function begin() {
  const last = read(GAME);
  if (last?.game && wasPlaying() && goOn(last)) return;
  kept = unfinished(last);
  const table = read(TABLE) ?? last;
  if (!table || !open(before(table))) fresh();
}

function persist() {
  const { st } = room;
  if (gone) return;
  write("localStorage", st.game ? GAME : TABLE, JSON.stringify(st));
  write("sessionStorage", AT, st.game ? "game" : "table");
  // (a new game takes the place of the one that waited)
  if (st.game) kept = null;
}

/** What the page gets is a copy, as it is over the network: the engine goes on changing its own numbers in place, and the
 * page keeps some as they were till their moment on the screen (ui/held.ts: a rival's cash, till its token is down). */
const shown = () => JSON.parse(JSON.stringify(room.view(me.cid))) as RoomView;

function pump() {
  const out = room.flush();
  for (const [id, msg] of out.direct) if (id === me.cid) onServer(msg);
  if (out.changed) {
    persist();
    onServer({ t: "view", view: shown() });
  }
  clearTimeout(timer);
  const wake = room.nextWake();
  if (away === null && leaving === null && wake !== null && wake - Date.now() < 2 ** 30)
    timer = setTimeout(() => {
      room.tick();
      pump();
    }, Math.max(0, wake - Date.now()));
}

/** Another room on the screen. */
function show() {
  pump();
  persist();
  onServer({ t: "view", view: shown() });
}

/** The start page, the game being played kept there. */
function anew() {
  const was = JSON.parse(JSON.stringify(room.st)) as RoomState;
  write("localStorage", LEFT, String(Date.now()));
  if (!open(before(was))) fresh();
  kept = unfinished(was);
  show();
}

/** The game that waits, as the start page shows it. */
function card(): Kept | null {
  const g = kept?.game;
  if (!kept || !g) return null;
  const seat = Math.max(0, g.seats.indexOf(kept.members[me.cid]?.team ?? ""));
  const end = g.s.cfg.end;
  return {
    color: kept.teams.find((x) => x.id === g.seats[seat])?.color ?? 0,
    worth: netWorth(g.s, seat),
    goal: end.kind === "target" ? end.amount : null,
    left: g.endsAt === null ? null : Math.max(0, g.endsAt - leftAt(kept)),
  };
}

setAlone({
  kept: card,
  resume() {
    const st = kept;
    kept = null;
    if (st && goOn(st)) show();
  },
  anew,
  carry() {
    const game = carryOf(room.st, me.cid, Date.now());
    if (!game) return null;
    leaving = Date.now();
    clearTimeout(timer);
    return game;
  },
  stay() {
    const from = leaving;
    leaving = null;
    if (from !== null) room.cameBack(from);
    if (away !== null) away = Date.now();
    pump();
  },
  moved() {
    gone = true;
    try {
      localStorage.setItem(TABLE, JSON.stringify(before(room.st)));
      localStorage.removeItem(GAME);
      sessionStorage.setItem(AT, "table");
    } catch {
      // (no storage of its own: nothing kept, then)
    }
    return startPage;
  },
});

/** The game that was here is in a room now: what's here is the start page, as it was set for that game. */
function startPage() {
  if (!gone) return;
  gone = false;
  leaving = null;
  kept = null;
  if (!open(before(room.st))) fresh();
  show();
}
// (come back to by the browser's back button, just as it was left)
addEventListener("pageshow", startPage);

// Nobody looking (another app, a locked phone, another tab): the game stands still, and goes on from there.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    away = Date.now();
    clearTimeout(timer);
    if (room.st.game) write("localStorage", LEFT, String(away));
  } else if (away !== null) {
    const from = away;
    away = null;
    // (one on its way to a room stands still already)
    if (leaving === null) room.cameBack(from);
    pump();
  }
});
addEventListener("pagehide", () => room.st.game && write("localStorage", LEFT, String(Date.now())));

// No server here to ask for the weather; the quiz's sources are in the page already (the room is).
disableWeather();
setTriviaSources(triviaSources());
setLang(prefs.lang);
setMuted(prefs.muted);
setReduced(prefs.reduced);
installAudioUnlock();
installKeyboard();
// (only at changle.ca/trip/demo: the page opened from a file or in an artifact has no server to tell)
installReports(() => ({
  screen: "demo",
  phase: !room?.st.game ? "lobby" : room.st.game.s.over ? "over" : "playing",
  lang: prefs.lang,
  online: true,
}));
// iPhone Safari only shows a button pressed (:active) when the page listens for touches.
document.addEventListener("touchstart", () => {}, { passive: true });
document.addEventListener("keydown", (e) => {
  const el = e.target as HTMLElement;
  if (e.key.toLowerCase() === "m" && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) toggleMute();
});

begin();
if (document.hidden) away = Date.now();
setConn({
  send(msg: ClientMsg) {
    if (leaving !== null) return;
    room.handle(me.cid, msg);
    pump();
  },
  close() {},
});
visit();
update({ status: "open" });
render(<App home={anew} demo />, document.getElementById("app")!);
show();
