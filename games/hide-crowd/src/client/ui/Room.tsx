// A room, on a phone or a big screen: the line to the server, then the lobby, the round, the
// penalty and the result. Back buttons lead to the changle.ca table the game came from; when the
// host takes everyone back, every page follows by itself.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ARENAS, MAX_PLAYERS } from "../../engine";
import { readChallenge, type Challenge } from "../../room/challenge";
import { dailyId, dayIn, dayOf } from "../../room/daily";
import type { ClientMsg, Lang, Role, RoomView, ServerMsg } from "../../room/protocol";
import { backToTable, BASE, onChangle, screenUrl, tableFrom } from "../base";
import { afterGap } from "../fresh";
import { t } from "../i18n";
import { openRoomClient, roomInfo, type ConnectionState, type RoomConnection } from "../net";
import { asHat, noteHats, type Hat } from "../dango";
import { afterTry, hatsWon, loadLevels, savedHat, saveHat, whereNow, type LevelRecord, type Records } from "../levels";
import { hold, wallNow } from "../now";
import { usePlacesAhead } from "../placeFiles";
import { openPractice } from "../practice";
import { identity, savedName } from "../prefs";
import { afterGo, beginGo, loadDays, recordOf, TODAY, type DayRecord, type Days } from "../today";
import { trackToday } from "../track";
import { IconButton, Sheet, TopBar } from "./chrome";
import { HatRack, type Wardrobe } from "./Hats";
import { HomeScreenGuide, useHomeGuide } from "./HomeScreen";
import { LevelAsks, LevelMap, LevelResult, SoloTabs, type SoloTab } from "./Levels";
import { Lobby, PracticePick } from "./Lobby";
import { Menu } from "./Menu";
import { PenaltyStamp } from "./Penalty";
import { Play } from "./Play";
import { inRound, Result } from "./Result";
import { TurnHint, useTurned } from "./Sideways";
import { TodayPage, TodayResult } from "./Today";
import { useLanded } from "./useLanded";
import { TvPage } from "./Tv";
import { audible, hushMusic, installAudioUnlock, loadVoices, setElsewhere, watchAudible } from "../sound";
import { RoomClock, type Placed } from "../clock";
import { LineKeeper, NO_LINE, picturesASecond, type NetStats } from "../line";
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
  /** the same, for this phone's own body: up to when that frame had heard its stick (clock.ts) */
  heardAt: number;
  /** server clock minus this device's */
  offset: number;
  /** the line to the room: its quickest round trip lately, how late frames come, and whether it's a slow one (line.ts) */
  net: NetStats;
  /** what to tell the room of its line now, if it's time to (line.ts) */
  word: LineKeeper["word"];
  /** false when it couldn't go out (the line is down) */
  send: (message: ClientMsg) => boolean;
  /** what the room says besides its views, as it comes (the lobby's warm-up); returns how to stop listening */
  listen: Listen;
}

export type Listen = (hear: (message: ServerMsg) => void) => () => void;

function useSession(open: (onMessage: (message: ServerMsg) => void, onStatus: (status: ConnectionState) => void) => RoomConnection, key: string): Session {
  const [generation, setGeneration] = useState(0);
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [fatal, setFatal] = useState<Session["fatal"]>(null);
  const [placed, setPlaced] = useState<Placed>({ madeAt: 0, heardAt: 0 });
  const offset = useRef(0);
  const awaiting = useRef(false);
  const connection = useRef<RoomConnection | null>(null);
  /** how this device's line to the room is (line.ts) */
  const line = useRef(new LineKeeper());
  const [net, setNet] = useState<NetStats>(NO_LINE);
  const listeners = useRef(new Set<(message: ServerMsg) => void>());
  useEffect(() => {
    const clock = new RoomClock();
    const visibleEvents = afterGap();
    let gap = false;
    let hiddenAt = document.hidden ? wallNow() : null;
    const asleep = () => hiddenAt !== null && wallNow() - hiddenAt > 3_000;
    const markGap = () => {
      if (!gap) setGeneration((n) => n + 1);
      gap = true;
    };
    const visibility = () => {
      if (asleep()) markGap();
      hiddenAt = document.hidden ? wallNow() : null;
    };
    document.addEventListener("visibilitychange", visibility);
    line.current.reset();
    setFatal(null);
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
        const now = wallNow();
        // (frames come unevenly over the air: each is placed by when the room made it, by the room's
        // clock as the quickest frames tell it, so the crowd moves on evenly: clock.ts)
        const { game } = message.view;
        const when = clock.place(message.view.now, now, game?.phase === "playing" && !game.off);
        offset.current = clock.offset;
        setNet(line.current.frame(now - when.madeAt, connection.current?.roundTrip?.() ?? 0, now, picturesASecond()));
        noteHats(message.view.players);
        const events = game && visibleEvents(game.events, gap || asleep());
        setView(game && events && events !== game.events ? { ...message.view, game: { ...game, events } } : message.view);
        gap = false;
        setPlaced(when);
        // (for the browser tests and anyone curious: what this page was last told)
        (window as unknown as { __hide?: RoomView }).__hide = message.view;
      },
      (next) => {
        // (a new line to the room: the old one's trip says nothing about this one's)
        if (next === "online") {
          clock.reset();
          line.current.reset();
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
      noteHats([]);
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
  const word = useCallback((now: number, round: number, fps: number) => line.current.word(now, round, fps), []);
  return { generation, view, status, fatal, receivedAt: placed.madeAt, heardAt: placed.heardAt, offset: offset.current, net, word, send, listen };
}

/** In a round, the room is told how this phone's line is: at its start, and when it changes (line.ts). */
function useLineTold({ view, status, word, send }: Session): void {
  const playing = status === "online" && view?.phase === "playing" && !!view.game?.me;
  useEffect(() => {
    if (!playing || !view) return;
    const said = word(wallNow(), view.round, picturesASecond());
    if (said) send({ t: "line", ...said });
  }, [playing, view]);
}

/** a phone at the door of a full room asks this often whether there's a place */
const DOOR_MS = 5_000;

export function useRoomSession(code: string, role: Role, lang: Lang): Session {
  const [knock, setKnock] = useState(0);
  const session = useSession(
    (onMessage, onStatus) => openRoomClient(code, role, identity(role === "screen"), role === "screen" ? "TV" : savedName() || t("you"), lang, onMessage, onStatus),
    `${code}:${role}:${knock}`
  );
  // (nine at a table for eight: whoever is left at the door goes in by themselves when somebody leaves, and goes back to
  // the table with everyone when the game is over)
  const waiting = session.fatal === "full" && role === "player";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void roomInfo(code).then(
        (info) => {
          if (!info.exists || !info.full) setKnock((n) => n + 1);
        },
        () => undefined
      );
    }, DOOR_MS);
    return () => window.clearInterval(timer);
  }, [waiting, code]);
  return session;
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
  // and after every reconnection: the phones are silent for it, and the host's says so for one that can't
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

  const fatalText = session.fatal ? t(session.fatal === "full" && props.role === "screen" ? "fullTv" : session.fatal, { n: MAX_PLAYERS }) : view?.ended ? t(props.role === "screen" ? "wentBack" : "ended") : null;
  if (props.role === "screen") return <TvPage reconnecting={session.status === "offline"} online={online} generation={session.generation} view={view} receivedAt={session.receivedAt} net={session.net} send={session.send} listen={session.listen} table={table} notice={fatalText ?? (session.status === "offline" && !view ? t("reconnecting") : null)} />;
  return <PhoneInRoom {...props} session={session} table={table} fatalText={fatalText} />;
}

/** The big screen has been gone this long before the phones sound again: one opened again, or off its Wi-Fi for a moment, is back by then. */
const TV_GONE_MS = 8_000;
/** With a big screen in the room the sound is there, and this phone is silent (sound.ts). */
function useQuiet(screens: number): void {
  const there = screens > 0;
  useEffect(() => {
    if (there) return setElsewhere(true);
    const timer = window.setTimeout(() => setElsewhere(false), TV_GONE_MS);
    return () => window.clearTimeout(timer);
  }, [there]);
  useEffect(() => () => setElsewhere(false), []);
}

function PhoneInRoom(props: Omit<Parameters<typeof PhoneRoom>[0], "wardrobe">) {
  useLineTold(props.session);
  useQuiet(props.session.view?.screens ?? 0);
  return <PhoneRoom {...props} wardrobe={useWardrobe(props.session)} />;
}

/**
 * The hat your 团子 has on (闯关's, kept on this phone): the room is told once you're in it, and again
 * whenever it has it otherwise (another hat put on, a room joined anew).
 */
function useWardrobe({ view, status, send }: Session): Wardrobe {
  const [hat, setHat] = useState<Hat>(savedHat);
  const me = view?.players.find((player) => player.you);
  const told = me && asHat(me.hat);
  const online = status === "online";
  useEffect(() => {
    if (online && told !== undefined && told !== hat) send({ t: "hat", hat });
  }, [online, told, hat]);
  const wear = useCallback((next: Hat) => {
    saveHat(next);
    setHat(next);
  }, []);
  return { hat, wear };
}

/**
 * The phone's back button while a round is on: never straight off the page. (On many phones a swipe in from the
 * edge of the glass is one, and that's where a thumb on the stick starts; in WeChat it closed the page.) By
 * yourself it's the way out of the round; with friends the round goes on, and the menu comes up (`stays`), where
 * leaving is a button.
 */
function useBackFromRound(on: boolean, back: () => void, stays: boolean): void {
  const act = useRef({ back, stays });
  act.current = { back, stays };
  useEffect(() => {
    if (!on) return;
    const ours = () => !!(history.state as { hcRound?: boolean } | null)?.hcRound;
    let popped = false;
    const onPop = () => {
      // (a sheet over the round closed: still in it)
      if (ours()) return;
      if (act.current.stays) history.pushState({ hcRound: true }, "");
      else popped = true;
      act.current.back();
    };
    // (after the sheet that started it has taken its own step back)
    const timer = window.setTimeout(() => {
      // (there already after a reload in the middle of one)
      if (!ours()) history.pushState({ hcRound: true }, "");
      window.addEventListener("popstate", onPop);
    }, 160);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
      if (!popped) window.setTimeout(() => ours() && history.back(), 160);
    };
  }, [on]);
}

/**
 * A round by yourself waits for you: while a sheet is over it, and from the moment the page is put away
 * (`away` opens the menu, so it's still waiting when you're back).
 */
function usePause(running: boolean, covered: boolean, away: () => void): void {
  const stopped = running && covered;
  useEffect(() => {
    if (!stopped) return;
    hold(true);
    hushMusic(true);
    return () => {
      hold(false);
      hushMusic(false);
    };
  }, [stopped]);
  useEffect(() => {
    if (!running) return;
    const hidden = () => {
      if (!document.hidden) return;
      hold(true);
      away();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [running]);
}

/** Playing by yourself: which third is open (闯关, 今日一关, or whatever you like), and what this phone has got through. */
interface Solo {
  tab: SoloTab;
  setTab: (tab: SoloTab) => void;
  records: Records;
  /** the level just played: how it stood before this try, which one your 团子 was up to then, and the hat it won (0: none) */
  played: { round: number; id: number; before: LevelRecord; at: number; hat: Hat } | null;
  /** the map has been seen since: nothing left to hop to */
  seen: () => void;
  /** 今日一关: what each day came to, and how the one just played stood before; a friend's time to beat; and a go at a day's */
  days: Days;
  lastGo: { round: number; before: DayRecord } | null;
  dare: Challenge | null;
  goAt: (day: number) => void;
}

/** A friend's time to beat, from the page's own address (?c=); none when it's the one this phone sent. */
function dareFrom(days: Days): Challenge | null {
  const code = new URLSearchParams(location.search).get("c");
  const dare = readChallenge(code, Date.now());
  if (!dare || (dare.name === savedName() && Math.floor(recordOf(days, dare.day).ms / 100) * 100 === dare.ms)) return null;
  try {
    // (counted once, however often the page is opened again)
    if (sessionStorage.getItem("hc.dare") !== code) trackToday("open");
    sessionStorage.setItem("hc.dare", code!);
  } catch {
    // no session storage: every time counts
  }
  return dare;
}

/** The page's address goes with the tab that's open: opened again, or sent from the browser's menu, it's the same one. */
function addressOf(tab: SoloTab): string {
  const search = new URLSearchParams(location.search);
  for (const asked of ["c", "from", "arena", "play", "level"]) search.delete(asked);
  const rest = search.toString();
  return `${tab === "today" ? TODAY : `${BASE}/practice`}${rest ? `?${rest}` : ""}`;
}

function useSolo(view: RoomView | null, wear: Wardrobe["wear"], send: Session["send"], today: boolean): Solo {
  const [tab, openTab] = useState<SoloTab>(() => (today ? "today" : /[?&](arena|play)=/.test(location.search) ? "free" : "levels"));
  const setTab = useCallback((next: SoloTab) => {
    openTab(next);
    history.replaceState(history.state, "", addressOf(next));
  }, []);
  // (each from its top; the map finds its own place)
  useLayoutEffect(() => {
    if (tab !== "levels") window.scrollTo(0, 0);
  }, [tab]);
  const [records, setRecords] = useState<Records>(loadLevels);
  const [played, setPlayed] = useState<Solo["played"]>(null);
  const [days, setDays] = useState<Days>(loadDays);
  const [lastGo, setLastGo] = useState<Solo["lastGo"]>(null);
  const [dare] = useState(() => dareFrom(days));
  const goes = useRef(0);
  const level = view?.level;
  const end = level?.end;
  useEffect(() => {
    if (!view || !level || !end || played?.round === view.round || lastGo?.round === view.round) return;
    const day = dayIn(level.id);
    if (day !== null) {
      const before = recordOf(days, day);
      setLastGo({ round: view.round, before });
      setDays(afterGo(days, day, end, dayOf(Date.now())));
      if (dare?.day === day && end.passed) {
        if (!before.ms) trackToday("fill");
        if (end.ms < dare.ms && !(before.ms && before.ms < dare.ms)) trackToday("set");
      }
      return;
    }
    const next = afterTry(records, level.id, end);
    // (a place's last one through: its hat goes on by itself)
    const hat = hatsWon(next).find((won) => !hatsWon(records).includes(won)) ?? 0;
    if (hat) wear(hat);
    setPlayed({ round: view.round, id: level.id, before: records[level.id - 1], at: whereNow(records), hat });
    setRecords(next);
  }, [view?.round, !!end]);
  const seen = useCallback(() => setPlayed((last) => last && { ...last, at: 0 }), []);
  const goAt = (day: number) => {
    trackToday(goes.current++ ? "again" : "start");
    const next = beginGo(days, day);
    setDays(next);
    // (everyone's first go meets the same crowd, everyone's second the next: room/daily.ts)
    send({ t: "level", id: dailyId(day), card: false, go: recordOf(next, day).goes - 1 });
  };
  return { tab, setTab, records, played, seen, days, lastGo, dare, goAt };
}

export function PracticePage(props: PageProps & { today?: boolean }) {
  useSoundReady();
  const session = usePracticeSession(props.lang);
  const wardrobe = useWardrobe(session);
  const solo = useSolo(session.view, wardrobe.wear, session.send, !!props.today);
  useWakeLock(session.view?.phase === "playing");
  return <PhoneRoom {...props} code="0000" role="player" session={session} table={null} fatalText={null} wardrobe={wardrobe} practice={solo} />;
}

function PhoneRoom(props: PageProps & { code: string; role: Role; session: Session; table: string | null; fatalText: string | null; wardrobe: Wardrobe; practice?: Solo }) {
  const { session, table, wardrobe, practice: solo } = props;
  const { view, send } = session;
  const [menu, setMenu] = useState(false);
  const [rules, setRules] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [stampSeen, setStampSeen] = useState(0);
  const landed = useLanded(view?.phase === "over", view?.result?.round ?? 0, !!view?.result?.winner);
  const fullscreen = useFullscreen();
  // (the round is played sideways, whichever way the page is; the lobby and the results read either way: a
  // guest scans the code with the phone upright, and is in at once)
  const turned = useTurned(!view?.game || view.phase === "lobby" ? null : view.phase === "playing" ? "round" : "results");
  // an iPhone: no full screen for a page, so the Home Screen guide (from the lobby's line, the menu, the full-screen button)
  const home = useHomeGuide();
  const full = home.wanted || fullscreen.available ? { on: fullscreen.on, toggle: home.wanted ? home.show : fullscreen.toggle } : null;

  // the host going back to the table takes everyone (after a question)
  const endsForEveryone = !solo && !!(view?.you.host && table && !view.ended);
  const playing = !!view && view.phase !== "lobby" && !!view.game;
  const leave = () => {
    // (by yourself: out of a round, back to the map or the picker; from there, back to the game's card on
    // changle.ca, not to the page that sent us here)
    if (solo && playing) {
      setMenu(false);
      send({ t: "lobby" });
      return;
    }
    if (solo) return location.assign(onChangle() ? "/g/hide-in-the-crowd" : `${BASE}/`);
    if (endsForEveryone) return setConfirmEnd(true);
    send({ t: "leave" });
    if (table) backToTable(table);
    else location.assign(`${BASE}/`);
  };
  useBackFromRound(playing && !view?.ended, solo ? leave : () => setMenu(true), !solo);
  usePause(!!solo && view?.phase === "playing", menu || rules, () => rules || setMenu(true));
  const endForEveryone = () => {
    setConfirmEnd(false);
    send({ t: "end" });
    // the room says so to everyone; this phone goes now
    window.setTimeout(() => (table ? backToTable(table, { over: props.code }) : location.assign(`${BASE}/`)), 250);
  };

  // (今日一关: which day's is on)
  const day = view?.level ? dayIn(view.level.id) : null;
  const quit = t(day !== null ? "todayLeave" : view?.level ? "levelQuit" : "freeQuit");
  const custom = view?.settings.custom ?? "";
  const seat = view?.players.find((player) => player.you)?.seat ?? 0;
  // (what's been won, read again each time the menu opens)
  const records = useMemo(() => solo?.records ?? loadLevels(), [solo?.records, menu]);
  const top = (
    <TopBar
      hall={!!solo && !playing}
      onBack={leave}
      backLabel={t(table ? "backToTable" : "back")}
      tabs={solo && !playing && <SoloTabs tab={solo.tab} due={!recordOf(solo.days, dayOf(Date.now())).ms} onTab={solo.setTab} />}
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
        screenHref={view && !solo ? screenUrl(view.code, table) : null}
        tvSound={!solo && (view?.screens ?? 0) > 0}
        line={solo || session.status !== "online" ? 0 : session.net.ms}
        uneven={session.net.uneven}
        pictures={playing ? picturesASecond() : 0}
        leave={
          view
            ? {
                label: solo && playing ? quit : t(solo ? "endPractice" : table ? "backToTable" : "back"),
                ask: endsForEveryone,
                // (the menu stays open: this page is on its way out)
                go: endsForEveryone ? endForEveryone : leave
              }
            : undefined
        }
        pause={
          solo && view?.phase === "playing"
            ? {
                about: view.level && !view.knockout && <LevelAsks level={view.level} />,
                again: view.level
                  ? () => {
                      setMenu(false);
                      if (day !== null) solo.goAt(day);
                      else send({ t: "level", id: view.level!.id, card: false });
                    }
                  : undefined,
                out: { label: quit, go: leave }
              }
            : undefined
        }
        hats={!playing && hatsWon(records).length > 0 && <HatRack {...wardrobe} records={records} seat={seat} />}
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

  if (props.fatalText || !view)
    return (
      <main class="page">
        {top}
        <div class="page-body notice-body">
          {(!props.fatalText || session.fatal === "full") && <span class="spinner" aria-hidden="true" />}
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
    );

  // (by yourself it opens on the levels' map, or on what to play and where; a room on its lobby)
  if (view.phase === "lobby" || !view.game)
    return (
      <main class={solo ? `page ${solo.tab === "levels" ? "is-map" : solo.tab === "today" ? "is-day" : "is-picking"}` : `page has-dock${view.stage ? " has-warm" : ""}`}>
        {top}
        {session.status === "offline" && (
          <p class="conn-banner" role="status">
            {t("reconnecting")}
          </p>
        )}
        {solo?.tab === "levels" && <LevelMap records={solo.records} seat={seat} wardrobe={wardrobe} from={solo.played?.at || undefined} picked={solo.played?.id} onSeen={solo.seen} send={send} />}
        {solo?.tab === "today" && <TodayPage days={solo.days} dare={solo.dare} seat={seat} onGo={solo.goAt} />}
        {solo?.tab === "free" && <PracticePick view={view} send={send} />}
        {!solo && <Lobby view={view} table={table} send={send} listen={session.listen} onHomeGuide={home.wanted ? home.show : undefined} />}
        {sheets}
      </main>
    );

  const result = view.result;
  const level = view.level;
  // (the last blow lands, in slow motion, before the penalty and the results cover the arena)
  const stamp = view.phase === "over" && landed && result?.penalty && stampSeen !== result.round;
  const results = view.phase === "over" && landed && !stamp;
  return (
    <main class="room-play">
      <Play reconnecting={session.status === "offline"} generation={session.generation} landed={landed} view={view} game={view.game} receivedAt={session.receivedAt} heardAt={session.heardAt} serverOffset={session.offset} net={session.net} send={send} onMenu={() => setMenu(true)} fullscreen={full} music={!!solo} results={results} fullGuide={home.wanted ? home.show : undefined}>
        {session.status === "offline" && (
          <p class="conn-banner is-floating" role="status">
            {t("reconnecting")}
          </p>
        )}
        {results && level?.end && solo && day === null && <LevelResult key={view.round} view={view} level={level} records={solo.records} before={solo.played?.round === view.round ? solo.played.before : solo.records[level.id - 1]} hat={solo.played?.round === view.round ? solo.played.hat : 0} send={send} />}
        {results && level?.end && solo && day !== null && <TodayResult key={view.round} view={view} level={level} day={day} days={solo.days} before={solo.lastGo?.round === view.round ? solo.lastGo.before : recordOf(solo.days, day)} dare={solo.dare} onGo={solo.goAt} send={send} />}
        {results && !level?.end && <Result view={view} receivedAt={session.receivedAt} send={send} onTable={solo ? undefined : table ? leave : undefined} practice={!!solo} />}
      </Play>
      {stamp && result?.penalty && <PenaltyStamp penalty={result.penalty} table={inRound(view)} custom={custom} onDone={() => setStampSeen(result.round)} />}
      {sheets}
      {turned && <TurnHint />}
    </main>
  );
}
