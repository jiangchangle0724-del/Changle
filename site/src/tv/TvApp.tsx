import { Crown, Maximize, Minimize, Smartphone, Volume2, VolumeX } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { GAME_BY_ID, type GameId } from "../games/registry";
import { track } from "../lib/track";
import { audioRunning, onAudioState, soundBlocked, tryAudio, unlockAudio } from "../lib/sfx";
import { fetchInfo, isCode, lastShown, newCode, saveShown } from "../online/config";
import { howToMirror } from "../online/mirror";
import { SeatFace } from "../online/People";
import { NetGame } from "../online/games/NetGame";
import { RoomProvider, useRoom } from "../online/RoomContext";
import { Serve, useCurtainFirst } from "../online/table/Serve";
import { Fireworks } from "../online/fire/Fireworks";
import { nyeNear } from "../online/eve/useNye";
import { Loud } from "../online/loud/Loud";
import { Shouts } from "../online/table/Shouts";
import { useWakeLock } from "../party/sensors";
import { cameBackFromEnd, markWent, tripUrl, wentTo } from "../party/trip/link";
import { readdress } from "../router";
import { useRoomMusic } from "./roomMusic";
import type { GameView, RoomView, TripView } from "../shared/protocol";
import { TablePenalty, useStore } from "../store";
import { TvHide } from "../party/hide/TvHide";
import { DANCE } from "../party/dance/link";
import { HANGON } from "../party/hangon/link";
import { TvStage } from "../party/stage/TvStage";
import "../styles/tv.css";
import { TvCorner } from "./corner";
import { useScreenFx } from "./moments";
import { TvPenalties } from "./penalty";
import { Wordmark } from "./parts";
import { Room } from "./Room";
import { hasTvView, loadTvView, TvView } from "./views";
import { Art } from "../ui/Art";
import { Fit } from "./Frame";
import { useFullscreen } from "./fullscreen";
import { JoinForm } from "./JoinForm";
import { TvLoadingStage } from "./TvLoading";
import { TvLobby } from "./TvLobby";
import { AskWay, playHere, toHall, useAwake, useUnseen, Ways, type Way } from "./ways";
import "./states.css";
// the DJ booth brings the speaker (its own sound chain and music): only DJ tables load it
const TvDj = lazy(() => import("../party/dj/TvDj"));
// New Year's Eve only
const EveTv = lazy(() => import("../online/eve/EveTv").catch(() => ({ default: () => null })));

/**
 * changle.ca/tv: a TV or a computer becomes the table's big screen. It opens a table (or shows
 * one that is already going), puts the code and a QR up for the phones, and then shows the game.
 * A game with a big-screen view of its own (views.tsx: Punchline's whole show, Superlatives,
 * Undercover, Name That Tune, Drama Queens) plays it here; every other game shows here too,
 * large, as the table sees it. Nobody at the screen can touch the game. A phone that only
 * watches shows the same views (Watch.tsx).
 */
/** `back`: the table this screen showed before its page was closed (gone meanwhile: a new one, without a word). */
type Table = { code: string; create: boolean; n: number; back?: boolean };
const anew = (n = 0): Table => ({ code: newCode(), create: true, n });
/** Saying which table it shows this often; quiet for twice that, no other tab of this browser shows it. */
const SHOWN_MS = 10_000;
/** The table's answer that takes longer isn't waited for. */
const ASK_MS = 3000;

export function TvApp({ code: given, game }: { code?: string; game?: GameId }) {
  const [table, setTable] = useState<Table | null>(() => (given && isCode(given) ? { code: given, create: false, n: 0 } : game === "dj" && lastShown() ? null : anew()));
  // the DJ booth's TV, its browser closed in the middle of a night (2026-12-23): changle.ca/dj opened
  // again used to start another table, away from everybody's phones and their songs. Now it goes back
  // to its own while anyone has a seat there; with no answer (the TV's Wi-Fi waking up) it tries it
  useEffect(() => {
    if (table) return;
    const last = lastShown();
    const ctl = new AbortController();
    const late = window.setTimeout(() => ctl.abort(), ASK_MS);
    const mine = !last ? Promise.resolve(false) : fetchInfo(last.code, ctl.signal).then((t) => t.exists && t.game === game && t.seated > 0 && (!t.screens || last.ago > SHOWN_MS * 2), () => true);
    let gone = false;
    void mine.then((yes) => {
      window.clearTimeout(late);
      if (!gone) setTable(yes && last ? { code: last.code, create: false, n: 0, back: true } : anew());
    });
    return () => {
      gone = true;
      window.clearTimeout(late);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // it never dims or sleeps in the middle of a game
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  if (!table) return null;
  const n = table.n + 1;
  return (
    <RoomProvider key={`${table.code}:${table.n}`} code={table.code} name="" create={table.create} screen game={table.create ? game : undefined} onShow={(code) => setTable({ code, create: false, n })}>
      <TvScreen create={table.create} back={!!table.back} onFresh={() => setTable(anew(n))} onJoin={(code) => setTable({ code, create: false, n })} onAgain={() => setTable({ ...table, create: false, n })} />
    </RoomProvider>
  );
}

function TvScreen({ create, back, onFresh, onJoin, onAgain }: { create: boolean; back: boolean; onFresh: () => void; onJoin: (code: string) => void; onAgain: () => void }) {
  const { room, stopped, code, status, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const gate = useSoundGate();
  const audio = gate.armed && sound;
  // (零点节目 is on: nothing of the game under it is heard)
  const plays = audio && !room?.eve?.show;
  const full = useFullscreen();
  // (the DJ booth asks for its own tap: it starts the speaker)
  const ask = askFor(gate, full, room?.playing === "dj");
  // the room's light: the dish at the front of the table, or the game that is on
  const [gel, setGel] = useState("#ff5fa2");
  const on = room?.game?.id ?? room?.playing;
  // a game with a view of its own sounds its moments here too (a card dealt, a reveal, the win)
  const own = hasTvView(room?.game?.id);
  useScreenFx(plays && own);
  // (from the click that lets this screen make a sound)
  useRoomMusic(audio, on ?? null);
  // the phones are silent for it, so while it can't be heard yet the host's says so (打碟 asks for its own tap)
  useEars(sound && !gate.armed && on !== "dj");

  // a fresh code that turned out to be taken, or the last table gone: quietly try another
  useEffect(() => {
    if (stopped?.kind === "error" && ((stopped.code === "exists" && create) || (stopped.code === "no-room" && back))) onFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped]);
  // the DJ's night on here: the table this screen goes back to, till it's over (`lastShown`)
  const night = room?.game?.id === "dj" ? (room.game.phase === "end" ? "over" : "on") : null;
  // (left on purpose: a slow TV takes a moment to open the hall, and kept the table again meanwhile)
  const off = useRef(false);
  useEffect(() => {
    if (!night) return;
    if (night === "over") return saveShown(null);
    saveShown(code);
    const id = window.setInterval(() => !off.current && saveShown(code), SHOWN_MS);
    return () => window.clearInterval(id);
  }, [night, code]);
  // once the table is up, a reload of this page comes back to the same table
  const up = !!room;
  useEffect(() => {
    if (up && create && room.playing) track("start", room.playing, "tv"); // TV opens already playing (DJ), without a host tap
    if (up) readdress(`/tv/${code}`);
  }, [up, code]);

  // the game mounts once the curtain is under way: a stage that takes a while to set up doesn't hold it back
  const served = useCurtainFirst(room?.game?.id ?? null);

  let body: ReactNode;
  if (stopped?.kind === "error" && (stopped.code === "paused" || stopped.code === "banned"))
    body = <TvNotice title={stopped.code === "paused" ? (zh ? "changle 暂停中" : "changle is closed for now") : (zh ? "这台设备已被停用" : "This device has been blocked")}>
      <p>{stopped.code === "paused" ? (zh ? "站长在整理，过一会儿再来。" : "The owner is tidying up. Come back in a while.") : (zh ? "有问题请联系站长。" : "Ask the site's owner if you think this is a mistake.")}</p>
    </TvNotice>;
  else if (stopped?.kind === "error" && !(stopped.code === "exists" && create))
    body = (
      <TvNotice title={stopped.code === "no-room" ? (zh ? `没有 ${code} 这张桌，可能已经散了` : `Table ${code} isn't open, or it has ended`) : zh ? "连不上这张桌" : "Can't reach this table"}>
        <button type="button" className="tv-btn tv-btn-main" onClick={onFresh}>
          {zh ? "开一张新桌" : "Open a new table"}
        </button>
        <JoinForm onJoin={onJoin} />
      </TvNotice>
    );
  else if (stopped?.kind === "replaced")
    body = (
      <TvNotice title={zh ? "这张桌换到另一个窗口显示了" : "This table moved to another window"}>
        <button type="button" className="tv-btn tv-btn-main" onClick={onAgain}>
          {zh ? "在这里显示" : "Show it here"}
        </button>
      </TvNotice>
    );
  else if (!room) body = <TvLoadingStage />;
  else if (room.game && !served) body = null;
  else if (room.game && own) body = <TvView v={room.game} sound={plays} fallback={<TvNotice title={zh ? GAME_BY_ID[room.game.id].name.zh : GAME_BY_ID[room.game.id].name.en} spinning />} />;
  else if (room.game?.id === "trip") body = <TvTrip v={room.game} table={code} />;
  else if (room.game?.id === "hide") body = <TvHide v={room.game} table={code} Notice={TvNotice} />;
  else if (room.game?.id === "dance") body = <TvStage v={room.game} link={DANCE} table={code} Notice={TvNotice} />;
  else if (room.game?.id === "hangon") body = <TvStage v={room.game} link={HANGON} table={code} Notice={TvNotice} />;
  else if (room.game?.id === "dj")
    body = (
      <Suspense fallback={<TvNotice title={zh ? "正在打开 DJ 台…" : "Opening the DJ booth…"} spinning />}>
        <TvDj v={room.game} />
      </Suspense>
    );
  else if (room.game) body = <TvGame room={room} v={room.game} />;
  else if (room.playing) body = <TvNowPlaying room={room} id={room.playing} />;
  else body = <TvLobby room={room} audio={gate.armed} ask={ask && <FirstClick ask={ask} lobby />} onJoin={onJoin} onGel={setGel} />;

  // off the big screen (ways.tsx). It asks first when that takes away what others are looking at: 退出 with anyone at the
  // table, 变回玩家 in the middle of a game
  const [way, setWay] = useState<Way | null>(null);
  const live = !!room && !stopped;
  const take = (w: Way) => {
    off.current = true;
    saveShown(null);
    if (w === "exit") return toHall();
    full.leave();
    playHere(code);
  };
  const want = (w: Way) => (live && (room.playing || (w === "exit" && room.seats.some((s) => s.on))) ? setWay(w) : take(w));
  const speaker = room?.playing === "dj";
  const why = speaker
    ? way === "exit"
      ? zh ? "歌是从这台放出来的，退出就停了。" : "The songs play from this screen, so they stop when you exit."
      : zh ? "歌是从这台放出来的，变回玩家就停了。" : "The songs play from this screen, so they stop when you play."
    : way === "exit"
      ? zh ? "桌子还在，大家在手机上接着玩。" : "The table stays open, and everyone plays on with their phones."
      : zh ? "大屏画面会关掉，大家在手机上接着玩。" : "The big picture goes away, and everyone plays on with their phones.";

  const light = on ? GAME_BY_ID[on].gel : gel;
  // (the DJ booth is drawn round a 16:9 video: its stage stays as it is, and its sky and its floor go on past it)
  return (
    <Fit
      main
      outside={
        <>
          <TvUpright gate={gate} play={live} turn={!speaker} onWay={want} />
          {way && <AskWay way={way} text={why} onYes={() => take(way)} onStay={() => setWay(null)} />}
        </>
      }
      behind={<Room gel={light} soft={!!on || !!stopped} />}
      grow={(!!on && on !== "dj") || !!stopped}
      loose={(!on || on === "dj") && !stopped}
    >
      <TablePenalty value={room?.penalty ?? ""}>
        {body}
        {room && <Serve room={room} ready={loadTvView} />}
        {status === "reconnecting" && <div className="tv-reconnecting" role="status">{zh ? "网断了，正在重连" : "Connection lost. Reconnecting"}</div>}
        {room && <TvCorner room={room} on={on ?? null} chip={on !== "dj"} gel={light} sound={audio} />}
        {room && <Shouts screen />}
        {room && <Loud screen />}
        {room && <Fireworks screen />}
        {room && !stopped && (nyeNear(now()) || room.eve?.show) && (
          <Suspense fallback={null}>
            <EveTv audio={audio} lobby={!room.playing} />
          </Suspense>
        )}
        {room && <TvPenalties room={room} sound={plays} />}
        <TvControls gate={gate} full={full} at={stopped ? "notice" : room?.playing ? "game" : "lobby"} ask={room ? ask : null} play={live} onWay={want} />
      </TablePenalty>
    </Fit>
  );
}

/* ------------------------------------------------------------------ the 1600x900 canvas, scaled to the screen */

/**
 * A phone or a tablet held upright (someone mirroring it to a TV) fits the 16:9 stage into its width, small, with
 * the rest of the screen empty. The stage's own buttons would be too small to press, so they are out here: this
 * screen's language and sound at the top, the ways off it under the picture; and a word to turn it sideways.
 * The style shows them only on an upright screen (ways.css), the word only on a touch screen (tv.css).
 */
function TvUpright({ gate, play, turn, onWay }: { gate: Gate; play: boolean; /** (the DJ booth asks for that itself) */ turn: boolean; onWay: (way: Way) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <>
      <div className="tv-up is-top">
        <LangKey look="watch-btn is-icon" />
        <SoundKey look="watch-btn is-icon" gate={gate} />
      </div>
      <div className="tv-up is-ways">
        <Ways play={play} look="watch-btn" main="watch-btn is-main" onWay={onWay} />
      </div>
      {turn && (
        <div className="tv-turn">
          <Smartphone className="tv-turn-icon" size={24} strokeWidth={2} aria-hidden="true" />
          <span className="tv-turn-text">
            <strong>{zh ? "投到电视，再横过来拿" : "Put it on the TV, then hold it sideways"}</strong>
            <small>{howToMirror(zh)}</small>
            <small>{zh ? "锁了屏幕方向的话，先解开" : "If rotation is locked, unlock it first"}</small>
          </span>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ sound: a TV needs one click first */

/** Tells the table that this screen still waits for the click that lets it sound (`waits`), and when it has had it. */
function useEars(waits: boolean) {
  const { ears, status } = useRoom();
  const told = useRef(false);
  useEffect(() => {
    if (status !== "open") return void (told.current = false);
    if (!waits) {
      if (told.current) ears(true);
      told.current = false;
      return;
    }
    // (a browser that lets the site play by itself has shown so by then)
    const id = window.setTimeout(() => {
      told.current = true;
      ears(false);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [waits, status, ears]);
}

type Gate = { armed: boolean; sound: boolean; setSound: (on: boolean) => void };

function useSoundGate(): Gate {
  // sound already playing on this page (the table before this one) needs no click
  const [armed, setArmed] = useState(() => audioRunning());
  const blocked = useSyncExternalStore(onAudioState, soundBlocked, () => false);
  const { sound, setSound } = useStore();
  // nor does a browser that lets the site play by itself (Safari with auto-play allowed for it,
  // Chrome once the site is a regular): try, and hear whether it plays (Steve 2026-11-23)
  useEffect(() => onAudioState(() => audioRunning() && setArmed(true)), []);
  useEffect(() => {
    if (!sound) return;
    // (after the store has turned the sound on: its effect runs after this one)
    const id = window.setTimeout(tryAudio, 50);
    return () => window.clearTimeout(id);
  }, [sound]);
  useEffect(() => {
    const arm = () => {
      unlockAudio();
      setArmed(true);
    };
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, []);
  // M mutes, as everywhere on a computer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      if (e.key === "m" || e.key === "M") setSound(!sound);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sound, setSound]);
  // (sound that stopped since, a tab hidden and back, asks for the click again)
  return { armed: armed && !blocked, sound, setSound };
}

/** Safari on a Mac, which can be told to let a site play sound by itself (its per-site auto-play setting). */
const macSafari = () => /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(navigator.userAgent) && navigator.maxTouchPoints < 2;

type Full = ReturnType<typeof useFullscreen>;

/** What the first click on this screen would do: nothing left to ask for, or the sound, full screen, or both. */
const askFor = (gate: Gate, full: Full, noGate?: boolean) => {
  const sound = !gate.armed && gate.sound && !noGate;
  return sound && full.waiting ? "both" : sound ? "sound" : full.waiting ? "full" : null;
};

/** The one thing this screen itself needs from whoever put it up. In the lobby it takes the line under the table (TvLobby). */
function FirstClick({ ask, lobby }: { ask: "both" | "sound" | "full"; lobby?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className={`tv-gate ${lobby ? "is-lobby" : ""}`} role="status">
      {ask === "sound" ? <Volume2 size={30} /> : <Maximize size={28} strokeWidth={2.6} />}
      {ask === "both"
        ? zh ? "点一下屏幕：全屏，打开声音" : "Click anywhere for full screen and sound"
        : ask === "sound"
          ? zh ? "点一下屏幕，打开声音" : "Click anywhere to turn the sound on"
          : zh ? "点一下屏幕，进入全屏" : "Click anywhere for full screen"}
      {ask !== "full" && macSafari() && (
        <span className="tv-gate-tip">
          {zh ? "想以后一打开就有声音：Safari 设置 > 网站 > 自动播放，changle.ca 选「允许全部自动播放」" : "For sound without the click next time: Safari Settings > Websites > Auto-Play, set changle.ca to Allow All Auto-Play"}
        </span>
      )}
    </div>
  );
}

function LangKey({ look }: { look: string }) {
  const { lang, setLang } = useStore();
  const zh = lang === "zh";
  return (
    <button type="button" className={look} onClick={() => setLang(zh ? "en" : "zh")} aria-label={zh ? "EN, switch to English" : "中，切换到中文"}>
      {zh ? "EN" : "中"}
    </button>
  );
}

function SoundKey({ look, gate }: { look: string; gate: Gate }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <button type="button" className={look} onClick={() => gate.setSound(!gate.sound)} aria-label={gate.sound ? (zh ? "静音（M）" : "Mute (M)") : zh ? "打开声音（M）" : "Sound on (M)"}>
      {gate.sound ? <Volume2 size={24} /> : <VolumeX size={24} />}
    </button>
  );
}

/** A finger has to find its button again after the tap that brought the row back; a mouse is on its way there already. */
const fingers = () => window.matchMedia("(any-pointer: coarse)").matches;

/**
 * This screen's own buttons: language, sound, full screen, and the two ways off it (ways.tsx). Top right in the lobby,
 * top middle in a game, gone while nobody touches the mouse or the screen. With no table up there is nothing else to
 * look at, and they stay.
 */
function TvControls({ gate, full, at, ask, play, onWay }: { gate: Gate; full: Full; at: "lobby" | "game" | "notice"; ask: ReturnType<typeof askFor>; play: boolean; onWay: (way: Way) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const game = at === "game";
  const awake = useAwake(game ? (fingers() ? 6000 : 2600) : 15000) || at === "notice";
  const unseen = useUnseen(!awake);
  useEffect(() => {
    document.documentElement.classList.toggle("is-still", !awake);
    return () => document.documentElement.classList.remove("is-still");
  }, [awake]);
  return (
    <>
      <div className={`tv-controls is-${at} ${awake ? "" : "is-idle"} ${unseen}`}>
        <div>
          <LangKey look="tv-ctl" />
          <SoundKey look="tv-ctl" gate={gate} />
          {full.can && (
            <button type="button" className="tv-ctl" onClick={full.toggle} aria-label={full.full ? (zh ? "退出全屏（F）" : "Leave full screen (F)") : zh ? "全屏（F）" : "Full screen (F)"}>
              {full.full ? <Minimize size={24} /> : <Maximize size={24} />}
            </button>
          )}
        </div>
        <div>
          <Ways play={play} look="tv-ctl is-word" onWay={onWay} />
        </div>
      </div>
      {game && ask && <FirstClick ask={ask} />}
    </>
  );
}

/* ------------------------------------------------------------------ pieces */


/**
 * 到此一游 plays on its own big-screen page at changle.ca/trip: the TV goes there by itself once the
 * host has opened the game, and comes back here when the game's last screen sends it back.
 */
function TvTrip({ v, table }: { v: TripView; table: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [state, setState] = useState<"going" | "back" | "over">("going");
  useEffect(() => {
    if (!v.code) return;
    if (cameBackFromEnd(v.code)) return setState("over");
    if (wentTo(v.code, true)) return setState("back");
    markWent(v.code, true);
    window.location.assign(tripUrl(v.code, table, true));
  }, [v.code, table]);
  if (!v.code) return <TvNotice title={zh ? "到此一游：等主人在手机上开局" : "Been There, Bought That: the host opens the game on their phone"} spinning />;
  if (state === "going") return <TvNotice title={zh ? "正在打开到此一游…" : "Opening Been There, Bought That…"} spinning />;
  if (state === "over") return <TvNotice title={zh ? "这局玩完了，等主人带大家回到桌上" : "That trip is over. The host takes everyone back to the table"} />;
  return (
    <TvNotice title={zh ? "到此一游还在进行" : "The trip is still on"}>
      <button
        type="button"
        className="tv-btn tv-btn-main"
        onClick={() => {
          markWent(v.code!, true);
          window.location.assign(tripUrl(v.code!, table, true));
        }}
      >
        {zh ? "回到这局" : "Back to the game"}
      </button>
    </TvNotice>
  );
}

function TvNotice({ title, spinning, children }: { title: string; spinning?: boolean; children?: ReactNode }) {
  return (
    <div className="tv-notice">
      <Wordmark />
      {spinning && <span className="tv-spinner" aria-hidden="true" />}
      <h1 className="tv-notice-title">{title}</h1>
      {children && <div className="tv-notice-actions">{children}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ the games */

/**
 * A game without a big-screen view of its own yet: the game itself in the middle (the same screen
 * the phones show, drawn for someone with no seat, so no secrets and nothing to press), the table
 * down the side.
 */
function TvGame({ room, v }: { room: RoomView; v: GameView }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const meta = GAME_BY_ID[v.id];
  return (
    <div className="tv-game" style={{ ["--gel" as string]: meta.gel } as React.CSSProperties}>
      <div className="tv-glow" aria-hidden="true" />
      <header className="tv-head tv-game-head">
        <Wordmark />
        <span className="tv-game-title">
          <Art name={meta.id} />
          <span>{zh ? meta.name.zh : meta.name.en}</span>
          <small>{zh ? meta.name.en : meta.name.zh}</small>
        </span>
      </header>
      <div className="tv-game-main">
        <div className="tv-game-phone">
          <NetGame view={v} onLeave={() => {}} />
        </div>
        <aside className="tv-game-side">
          <h2 className="tv-seats-title tabular">{zh ? `${room.seats.filter((s) => !s.watch).length} 人在玩` : `${room.seats.filter((s) => !s.watch).length} playing`}</h2>
          <ul className="tv-game-seats">
            {room.seats.filter((s) => !s.watch).map((s) => (
              <li key={s.id} className={s.on ? "" : "is-away"}>
                <SeatFace seat={s} size={44} />
                <span>{s.name}</span>
                {s.id === room.host && <Crown size={14} strokeWidth={2.6} className="tv-game-crown" />}
              </li>
            ))}
          </ul>
          <p className="tv-game-note">{zh ? "这里只看，操作在各自的手机上" : "Watch here; everyone plays on their own phone"}</p>
        </aside>
      </div>
    </div>
  );
}

function TvNowPlaying({ room, id }: { room: RoomView; id: GameId }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const meta = GAME_BY_ID[id];
  return (
    <div className="tv-now" style={{ ["--gel" as string]: meta.gel } as React.CSSProperties}>
      <div className="tv-glow" aria-hidden="true" />
      <header className="tv-head">
        <Wordmark />
      </header>
      <div className="tv-now-card">
        <span className="tv-now-icon">
          <Art name={meta.id} set="hero" eager />
        </span>
        <h1 className="tv-now-name">{zh ? meta.name.zh : meta.name.en}</h1>
        <p className="tv-now-other">{zh ? meta.name.en : meta.name.zh}</p>
        <p className="tv-now-sub">{zh ? "这一局在手机上玩，看自己的手机" : "This one plays on your phones"}</p>
        <ul className="tv-now-seats">
          {room.seats.map((s) => (
            <li key={s.id} className={s.on ? "" : "is-away"}>
              <SeatFace seat={s} size={56} />
              <span>{s.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
