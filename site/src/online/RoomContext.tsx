import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Action, GameView, PenaltyEvent, RoomEvent, RoomView, ServerMsg, Stroke, StrokeOp } from "../shared/protocol";
import { clearIntent, isCode, keepTablePid, lastRoom, saveLastRoom, saveName, screenId, tablePid } from "./config";
import { useAccount } from "../account/AccountContext";
import { track } from "../lib/track";
import { useStore } from "../store";
import { penaltyHere } from "./penalty";
import { keep } from "./same";
import { refused } from "./shh";
import { TableClock } from "./now";
import { RoomSocket, type Status, type Stop } from "./socket";
import { savedLook, saveLook } from "./table/look";
import { isOver } from "./table/menu";

/** The drawing on the board, kept outside React: points arrive many times a second. */
export class StrokeStore {
  list: Stroke[] = [];
  private fns = new Set<() => void>();
  reset(list: Stroke[]) {
    this.list = list.map((s) => ({ ...s, p: [...s.p] }));
    this.emit();
  }
  apply(op: StrokeOp) {
    switch (op.o) {
      case "b":
        this.list.push({ id: op.id, c: op.c, w: op.w, p: [...op.p] });
        break;
      case "p": {
        const s = this.list.find((x) => x.id === op.id);
        if (s) s.p.push(...op.p);
        break;
      }
      case "u":
        this.list.pop();
        break;
      case "c":
        this.list = [];
        break;
      default:
        return;
    }
    this.emit();
  }
  subscribe(fn: () => void) {
    this.fns.add(fn);
    return () => {
      this.fns.delete(fn);
    };
  }
  private emit() {
    for (const fn of this.fns) fn();
  }
}

type RoomApi = {
  code: string;
  me: string;
  /** this device is a big screen showing the table (no seat) */
  screen: boolean;
  status: Status;
  room: RoomView | null;
  stopped: Stop | null;
  /** Server time minus this phone's time, in ms. */
  offset: number;
  now: () => number;
  isHost: boolean;
  act: (a: Action) => void;
  g: (x: string, rest?: Record<string, unknown>) => void;
  /** Draw on this phone's plate and send it to the table. */
  stroke: (op: StrokeOp) => void;
  /** Send only (the plate already drew it). */
  sendStroke: (op: StrokeOp) => void;
  on: (fn: (e: RoomEvent) => void) => () => void;
  /** A big screen, or a phone that is one: nothing can be heard from it, or now it can (tv/mute.ts). */
  mute: (on: boolean) => void;
  /** Binary messages: send (false when the line is down), how many bytes are still waiting to go, and listen (the DJ booth's song files). */
  sendBytes: (data: ArrayBuffer) => boolean;
  bytesWaiting: () => number;
  onBytes: (fn: (data: ArrayBuffer) => void) => () => void;
  strokes: StrokeStore;
  nameOf: (pid: string | null | undefined) => string;
  reconnect: () => void;
  /** Set this page's idea of the server's clock as well as it can be, over the next second and a half (socket.ts). */
  clock: () => void;
  leave: () => void;
  rename: (name: string) => void;
  /** Penalties waiting to be shown, oldest first. */
  pens: PenaltyEvent[];
  drank: Record<string, string[]>;
  dismissPen: (id: string) => void;
  /** the table as it is, for a screen that sees it changed (RoomAs) */
  real?: RoomApi;
};

const Ctx = createContext<RoomApi | null>(null);

/** A slow screen that took this long over one change, or longer, still shows the next one after no more than this. */
const REST_MS = 120;

/** A move made on a screen that may be stale waits this long at most for the view to be known current. */
const HOLD_MS = 6000;

/**
 * A move in the game (a vote, an answer, a guess, a spin): made on a stale screen it would land in
 * the next round. Table-keeping (leaving, renaming, a reaction, a penalty taken) is fine any time.
 */
const inGame = (a: Action) => a.a === "g" || (a.a === "spin" && a.scope !== "lobby");

/**
 * The game as it looks, to tell whether a move can still be made. 真心话大冒险's `head` isn't part of it: it only makes
 * the bottle fair to whoever comes late, and it can change as this very phone drops and is back (whoever has been picked
 * least), which would throw away a tap made meanwhile.
 */
const looks = (game: GameView | null) => JSON.stringify(game, game?.id === "truth" ? (k, x: unknown) => (k === "head" ? undefined : x) : undefined);

/** A move here that went down a dead line is made again on the next one (socket.ts, `lost`), if the game still looks the same. */
const madeAgain = (game: GameView | null) => game?.id === "truth";

export function RoomProvider({ code, name, create, children, screen = false, game, onShow }: { code: string; name: string; create: boolean; children: ReactNode; screen?: boolean; game?: string; /** a big screen: somebody at that table scanned this one, to have their table on it */ onShow?: (code: string) => void }) {
  // (a phone the table recognised as a seat that dropped takes that seat's id: onMessage, adopt)
  const [me, setMe] = useState(() => (screen ? screenId() : tablePid(code)));
  const [status, setStatus] = useState<Status>("connecting");
  const [room, setRoom] = useState<RoomView | null>(null);
  const [stopped, setStopped] = useState<Stop | null>(null);
  const [offset, setOffset] = useState(0);
  const [pens, setPens] = useState<PenaltyEvent[]>([]);
  const [drank, setDrank] = useState<Record<string, string[]>>({});
  const offsetRef = useRef(0);
  const listeners = useRef(new Set<(e: RoomEvent) => void>());
  const byteListeners = useRef(new Set<(data: ArrayBuffer) => void>());
  const strokes = useMemo(() => new StrokeStore(), []);
  const sock = useRef<RoomSocket | null>(null);
  /** this phone took a dropped seat's id: say hello to the table as it, not as a new table */
  const adopted = useRef(false);
  const nameRef = useRef(name);
  const show = useRef(onShow);
  show.current = onShow;
  // events can arrive before React has rendered the room message just before them
  const roomRef = useRef<RoomView | null>(null);
  // Whether the screen is known to be current (socket.ts, onFresh). Right after the phone wakes
  // from its lock screen, or while the line is being redialled, it still shows the view from
  // before, and the table may have moved on: a vote tapped then went to the next round. Moves made
  // in that moment wait here, each with the game as it looked when it was made; once the view is
  // current they go out only if the game still looks the same, else they're dropped (the screen
  // has changed under the tap, and the player sees the new one).
  const fresh = useRef(true);
  const held = useRef<{ a: Action; game: GameView | null; at: number }[]>([]);

  // Twenty people vote at once, and twenty changes come within half a second. A quick phone draws each as it comes; a
  // television that needs a while for one would still be drawing them when the vote is over, its motions standing still.
  // So a screen rests after each for as long as it took, and then draws how the table stands by then.
  const pace = useRef({ asked: 0, done: 0, cost: 0, next: 0 });
  useLayoutEffect(() => {
    const p = pace.current;
    p.done = performance.now();
    p.cost = Math.min(REST_MS, p.done - p.asked);
  }, [room]);
  useEffect(() => () => window.clearTimeout(pace.current.next), []);
  const draw = useCallback(() => {
    const p = pace.current;
    window.clearTimeout(p.next);
    p.next = 0;
    p.asked = performance.now();
    setRoom(roomRef.current);
  }, []);

  const onMessage = useCallback(
    (m: ServerMsg) => {
      switch (m.t) {
        case "room": {
          const was = roomRef.current;
          roomRef.current = keep(was, m.room, "v");
          if (import.meta.env.DEV) (window as unknown as { __room: RoomView }).__room = m.room;
          // (nothing in it that this screen didn't know, or it waits its turn already)
          if (roomRef.current === was || pace.current.next) return;
          const { done, cost } = pace.current;
          const rest = done + cost - performance.now();
          if (rest < 8) draw();
          else pace.current.next = window.setTimeout(draw, rest);
          return;
        }
        case "event": {
          const e = m.e;
          // (what happens, happens at the table as it is by then)
          if (pace.current.next) draw();
          if (e.k === "penalty" && !e.quiet) setPens((q) => [...q, e].slice(-6));
          if (e.k === "drank") setDrank((d) => ({ ...d, [e.pen]: [...(d[e.pen] ?? []), e.pid] }));
          for (const fn of listeners.current) fn(e);
          return;
        }
        case "stroke":
          strokes.apply(m.op);
          return;
        case "strokes":
          strokes.reset(m.list);
          return;
        case "adopt":
          // the table knows this person: their old seat, game and all (RoomEngine.claim)
          if (screen) return;
          sock.current?.stop();
          keepTablePid(code, m.pid);
          adopted.current = true;
          setMe(m.pid);
          return;
        case "show":
          if (screen && isCode(m.code)) show.current?.(m.code);
          return;
      }
    },
    [strokes, screen, code, draw],
  );

  const startSocket = useCallback(
    (asCreate: boolean) => {
      sock.current?.stop();
      setStopped(null);
      const s = new RoomSocket(
        code,
        me,
        nameRef.current,
        asCreate,
        {
          onStatus: (st) => {
            if (import.meta.env.DEV) (window as unknown as { __status: string }).__status = st;
            setStatus(st);
          },
          onMessage,
          onBytes: (data) => {
            for (const fn of byteListeners.current) fn(data);
          },
          onStop: setStopped,
          onOffset: (ms) => {
            offsetRef.current = ms;
            if (import.meta.env.DEV) (window as unknown as { __offset: number }).__offset = ms;
            setOffset(ms);
          },
          onFresh: (f) => {
            fresh.current = f;
            if (!f) return;
            const waiting = held.current.splice(0);
            const now = Date.now();
            const game = looks(roomRef.current?.game ?? null);
            for (const w of waiting) if (now - w.at < HOLD_MS && looks(w.game) === game) sock.current?.send({ t: "act", a: w.a });
          },
        },
        { screen, game },
      );
      sock.current = s;
      s.start();
    },
    [code, me, onMessage, screen, game],
  );

  // one socket for the provider's lifetime (it's keyed by table code), and a new one when the table
  // hands this phone a dropped seat's id
  useEffect(() => {
    startSocket(create && !adopted.current);
    return () => {
      sock.current?.stop();
      sock.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  // signing in or out (or a new photo) while seated: the table hears hello again and updates your face
  const { me: account } = useAccount();
  const faceKey = account ? `${account.id}:${account.av}:${account.ac}` : "";
  const firstFace = useRef(true);
  useEffect(() => {
    if (firstFace.current) {
      firstFace.current = false;
      return;
    }
    sock.current?.rehello();
  }, [faceKey]);

  // once seated: remember the table so a reload sits straight back down (a big screen has no seat)
  const seated = !!room && !screen;
  useEffect(() => {
    if (!seated) return;
    saveLastRoom(code);
    saveName(nameRef.current);
    clearIntent();
    // (put away: this is when the way back to the table starts to count, config.ts lastRoom)
    const away = () => document.hidden && lastRoom() && saveLastRoom(code);
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, [seated, code]);
  // asked to step away, or the table is over: nothing to come back to
  useEffect(() => {
    if (stopped?.kind === "error" && (stopped.code === "kicked" || stopped.code === "no-room")) saveLastRoom(null);
  }, [stopped]);
  // the first colour a table gives this phone is its own from then on
  const color = room?.seats.find((s) => s.id === me)?.c;
  useEffect(() => {
    if (seated && color !== undefined && savedLook().c === undefined) saveLook({ c: color });
  }, [seated, color]);

  const act = useCallback((a: Action) => {
    const no = refused(roomRef.current, me, a);
    if (no) return listeners.current.forEach((fn) => fn(no));
    if (!inGame(a)) return void sock.current?.send({ t: "act", a });
    const game = roomRef.current?.game ?? null;
    const later = () => void held.current.push({ a, game, at: Date.now() });
    if (!fresh.current) return later();
    sock.current?.send({ t: "act", a }, madeAgain(game) ? later : undefined);
  }, [me]);
  const g = useCallback(
    (x: string, rest: Record<string, unknown> = {}) => {
      // 再来一局, from a game's last screen (打碟 counts its own)
      const on = roomRef.current;
      if ((x === "again" || x === "next") && on?.playing && on.playing !== "dj" && isOver(on.game)) track("again", on.playing, on.screens ? "tv" : "net");
      act({ a: "g", g: { x, ...rest } });
    },
    [act],
  );
  const stroke = useCallback(
    (op: StrokeOp) => {
      strokes.apply(op);
      sock.current?.send({ t: "stroke", op });
    },
    [strokes],
  );
  const sendStroke = useCallback((op: StrokeOp) => {
    sock.current?.send({ t: "stroke", op });
  }, []);
  const on = useCallback((fn: (e: RoomEvent) => void) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);
  const mute = useCallback((m: boolean) => void sock.current?.send({ t: "mute", on: m }), []);
  const sendBytes = useCallback((data: ArrayBuffer) => sock.current?.sendBytes(data) ?? false, []);
  const bytesWaiting = useCallback(() => sock.current?.buffered ?? 0, []);
  const onBytes = useCallback((fn: (data: ArrayBuffer) => void) => {
    byteListeners.current.add(fn);
    return () => {
      byteListeners.current.delete(fn);
    };
  }, []);
  const now = useCallback(() => Date.now() + offsetRef.current, []);
  const clock = useCallback(() => sock.current?.clock(), []);
  const reconnect = useCallback(() => {
    if (!sock.current || sock.current.status === "stopped") startSocket(false);
    else sock.current.kick();
  }, [startSocket]);
  const leave = useCallback(() => {
    sock.current?.send({ t: "act", a: { a: "leave", hold: true } });
    // (the home page has the way back, in case it was a slip)
    saveLastRoom(code, true);
    // give the goodbye a moment to leave the phone
    const s = sock.current;
    window.setTimeout(() => s?.stop({ kind: "left" }), 120);
  }, [code]);
  const rename = useCallback(
    (n: string) => {
      const clean = n.trim().slice(0, 14);
      if (!clean) return;
      nameRef.current = clean;
      saveName(clean);
      sock.current?.rename(clean);
      act({ a: "rename", name: clean });
    },
    [act],
  );
  const dismissPen = useCallback((id: string) => setPens((q) => q.filter((p) => p.id !== id)), []);

  const nameOf = useCallback((pid: string | null | undefined) => {
    if (!pid) return "";
    return roomRef.current?.seats.find((s) => s.id === pid)?.name ?? "?";
  }, []);

  // (every game shows the penalty here in its own places: they all have it in this screen's language)
  const { lang } = useStore();
  const read = useMemo(() => {
    const penalty = room ? penaltyHere(room, lang) : "";
    return room && penalty !== room.penalty ? { ...room, penalty } : room;
  }, [room, lang]);

  const value = useMemo<RoomApi>(
    () => ({
      code,
      me,
      screen,
      status,
      room: read,
      stopped,
      offset,
      now,
      isHost: !!read && read.host === me,
      act,
      g,
      stroke,
      sendStroke,
      on,
      mute,
      sendBytes,
      bytesWaiting,
      onBytes,
      strokes,
      nameOf,
      reconnect,
      clock,
      leave,
      rename,
      pens,
      drank,
      dismissPen,
    }),
    [code, me, screen, status, read, stopped, offset, now, act, g, stroke, sendStroke, on, mute, sendBytes, bytesWaiting, onBytes, strokes, nameOf, reconnect, clock, leave, rename, pens, drank, dismissPen],
  );

  return (
    <TableClock value={now}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </TableClock>
  );
}

export function useRoom() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useRoom outside RoomProvider");
  return c;
}

/**
 * Another game's screens inside this one's, as if it were on at this table: 国王游戏 borrows 你画我猜 and 猜歌名 for a turn
 * (party/king/play/). `as`: what they see changed (whose turn it is to play or look on, where their moves go).
 */
export function RoomAs({ as, children }: { as: Partial<RoomApi>; children: ReactNode }) {
  const room = useRoom();
  const value = useMemo(() => ({ ...room, ...as, real: room }), [room, as]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** In there, whatever is about the table itself (who sits here, who hosts, the way out) has it as it is. */
export function RoomReal({ children }: { children: ReactNode }) {
  const room = useRoom();
  return room.real ? <Ctx.Provider value={room.real}>{children}</Ctx.Provider> : children;
}

/** The room, or null on a page that plays on one phone without one (戏精大赏's one-phone game reuses room screens). */
export function useRoomIfAny(): RoomApi | null {
  return useContext(Ctx);
}

/** Listen to the table's events (penalties, spins, reactions, effects). */
export function useRoomEvent(fn: (e: RoomEvent) => void) {
  const { on } = useRoom();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => on((e) => ref.current(e)), [on]);
}

/** True once the server clock passes `at`; re-renders exactly then. */
export function useReached(at: number | null | undefined) {
  const { now } = useRoom();
  const [tries, bump] = useState(0);
  const reached = at === null || at === undefined ? false : now() >= at;
  useEffect(() => {
    if (at === null || at === undefined || reached) return;
    const id = window.setTimeout(() => bump((n) => n + 1), Math.max(0, at - now()) + 20);
    return () => window.clearTimeout(id);
    // (`tries`: the server's clock can turn out a little earlier than this phone thought, after the
    // timer was set; then it has to wait again, or it would never be reached)
  }, [at, reached, now, tries]);
  return reached;
}

/** Re-render every `ms` while `on` (for countdown text). */
export function useTicker(on: boolean, ms = 250) {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => bump((n) => n + 1), ms);
    return () => window.clearInterval(id);
  }, [on, ms]);
}

/** Run `fn` when `cond` turns true (your turn came round, a phase began). */
export function useCue(cond: boolean, fn: () => void) {
  const prev = useRef(cond);
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (cond && !prev.current) ref.current();
    prev.current = cond;
  }, [cond]);
}
