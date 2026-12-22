// A room, on a phone or a big screen: the line to the server, then the lobby, the round, the
// penalty and the result. Back buttons lead to the changle.ca table the game came from; when the
// host takes everyone back, every page follows by itself.
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { ARENAS } from "../../engine";
import type { ClientMsg, Lang, Role, RoomView, ServerMsg } from "../../room/protocol";
import { backToTable, BASE, onChangle, screenUrl, tableFrom } from "../base";
import { afterGap } from "../fresh";
import { t } from "../i18n";
import { openRoomClient, type ConnectionState, type RoomConnection } from "../net";
import { usePlacesAhead } from "../placeFiles";
import { openPractice } from "../practice";
import { identity, savedName } from "../prefs";
import { IconButton, Sheet, TopBar } from "./chrome";
import { HomeScreenGuide, useHomeGuide } from "./HomeScreen";
import { Lobby, PracticePick } from "./Lobby";
import { Menu } from "./Menu";
import { PenaltyStamp } from "./Penalty";
import { Play } from "./Play";
import { inRound, Result } from "./Result";
import { TurnSideways, useUpright } from "./Sideways";
import { useLanded } from "./useLanded";
import { TvPage } from "./Tv";
import { audible, installAudioUnlock, loadVoices, watchAudible } from "../sound";
import { newFrameClock, placeFrame, resetFrameClock } from "../clock";
import { Rules } from "./Rules";

export interface Session {
  generation: number;
  view: RoomView | null;
  status: ConnectionState;
  fatal: "noRoom" | "full" | "identity" | null;
  /**
   * the moment of the latest frame, on this device's clock: when it would have come had it come as quickly
   * as the quickest lately (a frame held up on the way is still drawn as of when it was made)
   */
  receivedAt: number;
  /** server clock minus this device's */
  offset: number;
  /** the line to the room: its quickest round trip lately, and how late the latest frames came (ms) */
  net: NetStats;
  /** false when it couldn't go out (the line is down) */
  send: (message: ClientMsg) => boolean;
  /** what the room says besides its views, as it comes (the lobby's warm-up); returns how to stop listening */
  listen: Listen;
}

export type Listen = (hear: (message: ServerMsg) => void) => () => void;

export interface NetStats {
  trip: number;
  late: number;
}

/** how late the latest frames came is shown (?fps=1) over this many */
const FRAMES_KEPT = 20;

function useSession(open: (onMessage: (message: ServerMsg) => void, onStatus: (status: ConnectionState) => void) => RoomConnection, key: string): Session {
  const [generation, setGeneration] = useState(0);
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [fatal, setFatal] = useState<Session["fatal"]>(null);
  const [receivedAt, setReceivedAt] = useState(0);
  const offset = useRef(0);
  const awaiting = useRef(false);
  const connection = useRef<RoomConnection | null>(null);
  const late = useRef<number[]>([]);
  const listeners = useRef(new Set<(message: ServerMsg) => void>());
  useEffect(() => {
    const clock = newFrameClock();
    const visibleEvents = afterGap();
    let gap = false;
    let hiddenAt = document.hidden ? Date.now() : null;
    const asleep = () => hiddenAt !== null && Date.now() - hiddenAt > 3_000;
    const markGap = () => {
      if (!gap) setGeneration((n) => n + 1);
      gap = true;
    };
    const visibility = () => {
      if (asleep()) markGap();
      hiddenAt = document.hidden ? Date.now() : null;
    };
    document.addEventListener("visibilitychange", visibility);
    late.current = [];
    const conn = open(
      (message) => {
        if (message.t === "fatal") return setFatal(message.key);
        if (message.t !== "view") {
          for (const hear of listeners.current) hear(message);
          return;
        }
        if (awaiting.current) {
          awaiting.current = false;
          setStatus("online");
        }
        const now = Date.now();
        // (frames come unevenly over the air: each is placed by when the room made it, by the room's
        // clock as the quickest frames tell it, so the crowd moves on evenly: clock.ts)
        const madeAt = placeFrame(clock, message.view.now, now);
        offset.current = clock.offset ?? 0;
        late.current.push(now - madeAt);
        if (late.current.length > FRAMES_KEPT) late.current.shift();
        const { game } = message.view;
        const events = game && visibleEvents(game.events, gap || asleep());
        setView(game && events && events !== game.events ? { ...message.view, game: { ...game, events } } : message.view);
        gap = false;
        setReceivedAt(madeAt);
        // (for the browser tests and anyone curious: what this page was last told)
        (window as unknown as { __hide?: RoomView }).__hide = message.view;
      },
      (next) => {
        // (a new line to the room: the old one's trip says nothing about this one's)
        if (next === "online") {
          resetFrameClock(clock);
          late.current = [];
        }
        // Opening the socket does not make the last picture current.
        if (next === "offline") {
          awaiting.current = true;
          markGap();
        }
        if (!awaiting.current || next === "offline") setStatus(next);
      }
    );
    connection.current = conn;
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      conn.close();
      connection.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const send = useCallback((message: ClientMsg) => !awaiting.current && (connection.current?.send(message) ?? false), []);
  const listen = useCallback<Listen>((hear) => {
    listeners.current.add(hear);
    return () => void listeners.current.delete(hear);
  }, []);
  const net = { trip: connection.current?.roundTrip?.() ?? 0, late: late.current.length ? Math.max(...late.current) : 0 };
  return { generation, view, status, fatal, receivedAt, offset: offset.current, net, send, listen };
}

export function useRoomSession(code: string, role: Role, lang: Lang): Session {
  return useSession(
    (onMessage, onStatus) => openRoomClient(code, role, identity(role === "screen"), role === "screen" ? "TV" : savedName() || t("you"), lang, onMessage, onStatus),
    `${code}:${role}`
  );
}

export function usePracticeSession(lang: Lang): Session {
  return useSession((onMessage, onStatus) => openPractice(lang, savedName() || t("you"), onMessage, onStatus), "practice");
}

/** Full screen for the game (Android, iPads, computers); an iPhone has none: it gets the Home Screen guide. */
function useFullscreen() {
  const [on, setOn] = useState(false);
  const [available] = useState(() => {
    const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: unknown };
    return typeof root.requestFullscreen === "function" || typeof root.webkitRequestFullscreen === "function";
  });
  useEffect(() => {
    const update = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setOn(Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement));
    };
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("webkitfullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      document.removeEventListener("webkitfullscreenchange", update);
    };
  }, []);
  const toggle = async () => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
    if (document.fullscreenElement ?? doc.webkitFullscreenElement) {
      try {
        await (document.exitFullscreen?.bind(document) ?? doc.webkitExitFullscreen?.bind(document))?.();
      } catch {
        // the phone's own gesture also leaves full screen
      }
      return;
    }
    const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    const request = root.requestFullscreen?.bind(root) ?? root.webkitRequestFullscreen?.bind(root);
    if (!request) return;
    try {
      await request();
      // (the game is played sideways: hold it there while full screen, where the phone allows)
      const orientation = screen.orientation as ScreenOrientation & { lock?: (value: string) => Promise<void> };
      if (typeof orientation?.lock === "function") void orientation.lock("landscape").catch(() => undefined);
    } catch {
      // not allowed just now: the button stays
    }
  };
  return { on, available, toggle: () => void toggle() };
}

/** Keep the screen awake while a round is on (and on a big screen, always). */
function useWakeLock(want: boolean) {
  useEffect(() => {
    if (!want || !("wakeLock" in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let live = true;
    const ask = async () => {
      try {
        const next = await (navigator as Navigator & { wakeLock: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen");
        if (live) lock = next;
        else void next.release();
      } catch {
        // not allowed now (a hidden page): asked again when it comes back
      }
    };
    const again = () => document.visibilityState === "visible" && void ask();
    void ask();
    document.addEventListener("visibilitychange", again);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", again);
      void lock?.release();
    };
  }, [want]);
}

export interface PageProps {
  lang: Lang;
  onLang: (lang: Lang) => void;
  reduced: boolean;
  onReduced: (on: boolean) => void;
}

/**
 * The sound, ready before the first round: the first touch in the lobby unlocks it (a round's opening
 * whistle used to wait for a touch during the round), and the announcer's lines load then, not at the
 * first tag.
 */
function useSoundReady(): void {
  useEffect(() => {
    installAudioUnlock();
    loadVoices();
  }, []);
}

/** The phone's or the big screen's page for one room. */
export function RoomPage(props: PageProps & { code: string; role: Role }) {
  useSoundReady();
  const session = useRoomSession(props.code, props.role, props.lang);
  const { view } = session;
  const table = tableFrom(view);
  useWakeLock(props.role === "screen" || view?.phase === "playing");
  // the next round's place, fetched while everyone's still in the lobby or on the results
  const next = view?.result?.knockout?.next ?? view?.result?.match?.next ?? null;
  const picked = view && view.phase === "lobby" ? ARENAS.filter((arena) => view.arenaVotes[arena] > 0).sort((a, b) => view.arenaVotes[b] - view.arenaVotes[a]) : [];
  usePlacesAhead(!!view && view.phase !== "playing", next ? [next] : picked);
  // a big screen tells the room whether its sound can be heard (it has been clicked, and is on), now
  // and after every reconnection: the phones say the announcer's calls for one that can't
  const online = session.status === "online";
  useEffect(() => {
    if (props.role !== "screen" || !online) return;
    return watchAudible((on) => session.send({ t: "ears", on }));
  }, [props.role, online, session.send]);
  // (and should the room ever think no big screen can be heard while this one can, it's told again)
  const unheard = props.role === "screen" && online && view?.speakers === 0;
  useEffect(() => {
    if (unheard && audible()) session.send({ t: "ears", on: true });
  }, [unheard]);

  // the host took everyone back to the table: go there too (or, on a computer by itself, home)
  useEffect(() => {
    if (!view?.ended) return;
    const timer = window.setTimeout(() => {
      if (table) backToTable(table, { screen: props.role === "screen", over: props.code });
      else location.assign(`${BASE}/`);
    }, 1_200);
    return () => window.clearTimeout(timer);
  }, [view?.ended]);

  const fatalText = session.fatal ? t(session.fatal) : view?.ended ? t(props.role === "screen" ? "wentBack" : "ended") : null;
  if (props.role === "screen") return <TvPage reconnecting={session.status === "offline"} online={online} generation={session.generation} view={view} receivedAt={session.receivedAt} net={session.net} send={session.send} listen={session.listen} table={table} notice={fatalText ?? (session.status === "offline" && !view ? t("reconnecting") : null)} />;
  return <PhoneRoom {...props} session={session} table={table} fatalText={fatalText} />;
}

export function PracticePage(props: PageProps) {
  useSoundReady();
  const session = usePracticeSession(props.lang);
  useWakeLock(session.view?.phase === "playing");
  return <PhoneRoom {...props} code="0000" role="player" session={session} table={null} fatalText={null} practice />;
}

function PhoneRoom(props: PageProps & { code: string; role: Role; session: Session; table: string | null; fatalText: string | null; practice?: boolean }) {
  const { session, table } = props;
  const { view, send } = session;
  const [menu, setMenu] = useState(false);
  const [rules, setRules] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [stampSeen, setStampSeen] = useState(0);
  const landed = useLanded(view?.phase === "over", view?.result?.round ?? 0, !!view?.result?.winner);
  const fullscreen = useFullscreen();
  // (the round is played sideways; the lobby and the results read either way: a guest scans the code
  // with the phone upright, and is in at once)
  const upright = useUpright() && view?.phase === "playing";
  // an iPhone: no full screen for a page, so the Home Screen guide (from the lobby's line, the menu, the full-screen button)
  const home = useHomeGuide();
  const full = home.wanted || fullscreen.available ? { on: fullscreen.on, toggle: home.wanted ? home.show : fullscreen.toggle } : null;

  // the host going back to the table takes everyone (after a question)
  const endsForEveryone = !props.practice && !!(view?.you.host && table && !view.ended);
  const leave = () => {
    // (practice came from the game's card on changle.ca: back to it, not to the page that sent us here)
    if (props.practice) return location.assign(onChangle() ? "/g/hide-in-the-crowd" : `${BASE}/`);
    if (endsForEveryone) return setConfirmEnd(true);
    send({ t: "leave" });
    if (table) backToTable(table);
    else location.assign(`${BASE}/`);
  };
  const endForEveryone = () => {
    setConfirmEnd(false);
    send({ t: "end" });
    // the room says so to everyone; this phone goes now
    window.setTimeout(() => (table ? backToTable(table, { over: props.code }) : location.assign(`${BASE}/`)), 250);
  };

  const custom = view?.settings.custom ?? "";
  const top = (
    <TopBar
      onBack={leave}
      backLabel={t(table ? "backToTable" : "back")}
      right={
        <>
          <IconButton icon="help" label={t("rulesTitle")} onClick={() => setRules(true)} />
          <IconButton icon="more" label={t("menu")} onClick={() => setMenu(true)} />
        </>
      }
    />
  );
  const sheets = (
    <>
      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        lang={props.lang}
        onLang={props.onLang}
        reduced={props.reduced}
        onReduced={props.onReduced}
        fullscreen={fullscreen.available ? fullscreen : undefined}
        homeScreen={home.wanted}
        screenHref={view && !props.practice ? screenUrl(view.code, table) : null}
        leave={
          view
            ? {
                label: t(props.practice ? "endPractice" : table ? "backToTable" : "back"),
                ask: endsForEveryone,
                // (the menu stays open: this page is on its way out)
                go: endsForEveryone ? endForEveryone : leave
              }
            : undefined
        }
        custom={custom}
      />
      <Sheet open={rules} title={t("rulesTitle")} onClose={() => setRules(false)}>
        <Rules custom={custom} />
      </Sheet>
      <HomeScreenGuide guide={home} />
      <Sheet open={confirmEnd} title={t("endTitle")} onClose={() => setConfirmEnd(false)}>
        <p class="sheet-text">{t("endBody")}</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-quiet" onClick={() => setConfirmEnd(false)}>
            {t("stay")}
          </button>
          <button type="button" class="btn btn-primary" onClick={endForEveryone}>
            {t("endYes")}
          </button>
        </div>
      </Sheet>
    </>
  );

  // a round held upright: one screen asks to turn the phone; the round goes on underneath
  const turn = upright && <TurnSideways />;
  if (props.fatalText || !view)
    return (
      <>
      <main class="page" inert={upright}>
        {top}
        <div class="page-body notice-body">
          {!props.fatalText && <span class="spinner" aria-hidden="true" />}
          <p class="notice-text" role="status">
            {props.fatalText ?? t(session.status === "offline" ? "reconnecting" : "connecting")}
          </p>
          {props.fatalText && table && !view?.ended && (
            <button type="button" class="btn btn-primary btn-lg" onClick={() => backToTable(table)}>
              {t("backToTable")}
            </button>
          )}
        </div>
        {sheets}
      </main>
      {turn}
      </>
    );

  // (practice opens on the four places to pick from; a room on its lobby)
  if (view.phase === "lobby" || !view.game)
    return (
      <>
      <main class={props.practice ? "page is-picking" : `page has-dock${view.stage ? " has-warm" : ""}`} inert={upright}>
        {top}
        {session.status === "offline" && (
          <p class="conn-banner" role="status">
            {t("reconnecting")}
          </p>
        )}
        {props.practice ? <PracticePick view={view} send={send} /> : <Lobby view={view} table={table} send={send} listen={session.listen} onHomeGuide={home.wanted ? home.show : undefined} />}
        {sheets}
      </main>
      {turn}
      </>
    );

  const result = view.result;
  // (the last blow lands, in slow motion, before the penalty and the results cover the arena)
  const stamp = view.phase === "over" && landed && result?.penalty && stampSeen !== result.round;
  const results = view.phase === "over" && landed && !stamp;
  return (
    <>
    <main class="room-play" inert={upright}>
      <Play reconnecting={session.status === "offline"} generation={session.generation} landed={landed} view={view} game={view.game} receivedAt={session.receivedAt} serverOffset={session.offset} net={session.net} send={send} onMenu={() => setMenu(true)} fullscreen={full} music={props.practice} results={results} fullGuide={home.wanted ? home.show : undefined}>
        {session.status === "offline" && (
          <p class="conn-banner is-floating" role="status">
            {t("reconnecting")}
          </p>
        )}
        {results && <Result view={view} send={send} onTable={props.practice ? undefined : table ? leave : undefined} practice={props.practice} />}
      </Play>
      {stamp && result?.penalty && <PenaltyStamp penalty={result.penalty} table={inRound(view)} custom={custom} onDone={() => setStampSeen(result.round)} />}
      {sheets}
    </main>
    {turn}
    </>
  );
}
