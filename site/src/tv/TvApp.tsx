import { Crown, House, Maximize, Minimize, Smartphone, Volume2, VolumeX } from "lucide-react";
import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { GAME_BY_ID, type GameId } from "../games/registry";
import { track } from "../lib/track";
import { holdBackground, startBackground, stopBackground } from "../lib/music";
import { audioRunning, onAudioState, soundBlocked, tryAudio, unlockAudio } from "../lib/sfx";
import { isCode, newCode } from "../online/config";
import { SeatFace } from "../online/People";
import { NetGame } from "../online/games/NetGame";
import { RoomProvider, useRoom } from "../online/RoomContext";
import { Serve, useCurtainFirst } from "../online/table/Serve";
import { Fireworks } from "../online/fire/Fireworks";
import { Shouts } from "../online/table/Shouts";
import { useWakeLock } from "../party/sensors";
import { cameBackFromEnd, markWent, tripUrl, wentTo } from "../party/trip/link";
import { readdress } from "../router";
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
import { HallButton } from "../ui/HallButton";
import { Fit } from "./Frame";
import { useFullscreen } from "./fullscreen";
import { JoinForm } from "./JoinForm";
import { TvLoadingStage } from "./TvLoading";
import { TvLobby } from "./TvLobby";
import "./states.css";
// the DJ booth brings the speaker (its own sound chain and music): only DJ tables load it
const TvDj = lazy(() => import("../party/dj/TvDj"));
/** Games with music of their own, on the phones and here, or with a stage of their own: no background music under them. */
const OWN_MUSIC = new Set<GameId | null>(["limbo", "tune", "drama", "freeze", "dj", "punchline", "trip", "hide", "dance", "hangon"]);

/**
 * changle.ca/tv: a TV or a computer becomes the table's big screen. It opens a table (or shows
 * one that is already going), puts the code and a QR up for the phones, and then shows the game.
 * A game with a big-screen view of its own (views.tsx: Punchline's whole show, Superlatives,
 * Undercover, Name That Tune, Drama Queens) plays it here; every other game shows here too,
 * large, as the table sees it. Nobody at the screen can touch the game. A phone that only
 * watches shows the same views (Watch.tsx).
 */
export function TvApp({ code: given, game }: { code?: string; game?: GameId }) {
  const [table, setTable] = useState(() => ({ code: given && isCode(given) ? given : newCode(), create: !given || !isCode(given), n: 0 }));
  // it never dims or sleeps in the middle of a game
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  return (
    <RoomProvider key={`${table.code}:${table.n}`} code={table.code} name="" create={table.create} screen game={table.create ? game : undefined} onShow={(code) => setTable((t) => ({ code, create: false, n: t.n + 1 }))}>
      <TvScreen
        create={table.create}
        onFresh={() => setTable((t) => ({ code: newCode(), create: true, n: t.n + 1 }))}
        onJoin={(code) => setTable((t) => ({ code, create: false, n: t.n + 1 }))}
        onAgain={() => setTable((t) => ({ ...t, create: false, n: t.n + 1 }))}
      />
    </RoomProvider>
  );
}

function TvScreen({ create, onFresh, onJoin, onAgain }: { create: boolean; onFresh: () => void; onJoin: (code: string) => void; onAgain: () => void }) {
  const { room, stopped, code, status } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const gate = useSoundGate();
  const audio = gate.armed && sound;
  const full = useFullscreen();
  // (the DJ booth asks for its own tap: it starts the speaker)
  const ask = askFor(gate, full, room?.playing === "dj");
  // the room's light: the dish at the front of the table, or the game that is on
  const [gel, setGel] = useState("#ff5fa2");
  const on = room?.game?.id ?? room?.playing;
  // a game with a view of its own sounds its moments here too (a card dealt, a reveal, the win)
  const own = hasTvView(room?.game?.id);
  useScreenFx(audio && own);
  // the background music plays here as on the phones, the same song on the same beat
  // (lib/station.ts), from the click that lets this screen make a sound; a game with a soundtrack
  // of its own holds it while it is up, as it does on the phones
  useEffect(() => {
    if (!audio) return;
    startBackground("tv");
    return () => stopBackground("tv");
  }, [audio]);
  const soundtrack = OWN_MUSIC.has(room?.game?.id ?? room?.playing ?? null);
  useEffect(() => (soundtrack ? holdBackground() : undefined), [soundtrack]);

  // a fresh code that turned out to be taken: quietly try another
  useEffect(() => {
    if (stopped?.kind === "error" && stopped.code === "exists" && create) onFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped]);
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
  else if (room.game && own) body = <TvView v={room.game} sound={audio} fallback={<TvNotice title={zh ? GAME_BY_ID[room.game.id].name.zh : GAME_BY_ID[room.game.id].name.en} spinning />} />;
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

  const light = on ? GAME_BY_ID[on].gel : gel;
  // (the DJ booth is drawn round a 16:9 video: its stage stays as it is)
  return (
    <Fit outside={<TvTurn />} behind={<Room gel={light} soft={!!on || !!stopped} />} grow={(!!on && on !== "dj") || !!stopped} loose={!on && !stopped}>
      <TablePenalty value={room?.penalty ?? ""}>
        {body}
        {room && <Serve room={room} ready={loadTvView} />}
        {status === "reconnecting" && <div className="tv-reconnecting" role="status">{zh ? "网断了，正在重连" : "Connection lost. Reconnecting"}</div>}
        {room && <TvCorner room={room} on={on ?? null} chip={on !== "dj"} gel={light} sound={audio} />}
        {room && <Shouts />}
        {room && <Fireworks screen />}
        {room && <TvPenalties room={room} sound={audio} />}
        <TvControls gate={gate} full={full} game={!!room?.playing} ask={room ? ask : null} />
      </TablePenalty>
    </Fit>
  );
}

/* ------------------------------------------------------------------ the 1600x900 canvas, scaled to the screen */

/**
 * A phone or a tablet held upright (someone mirroring it to a TV) fits the 16:9 stage into its
 * width, small, with the rest of the screen empty: a word in that empty space to turn it sideways.
 * The style shows it only on an upright touch screen; a TV or a computer never sees it.
 */
function TvTurn() {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <>
      {/* (the stage's own round buttons are too small to press here) */}
      <div className="tv-hall">
        <HallButton lang={lang} onClick={toHall} />
      </div>
      <div className="tv-turn">
        <Smartphone className="tv-turn-icon" size={24} strokeWidth={2} aria-hidden="true" />
        <span className="tv-turn-text">
          <strong>{zh ? "横过来拿，画面才够大" : "Hold it sideways for the full picture"}</strong>
          <small>{zh ? "锁了屏幕方向的话，先解开" : "If rotation is locked, unlock it first"}</small>
        </span>
      </div>
    </>
  );
}

/** Back to the hall is a page load of its own: full screen and the music end with this page, and the table goes on without the screen. */
const toHall = () => window.location.assign("/");

/* ------------------------------------------------------------------ sound: a TV needs one click first */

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

/** Whether anyone has moved the mouse (or pressed a key of a remote) in the last few seconds. */
function useAwake(ms: number) {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let id = 0;
    const wake = () => {
      setAwake(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => setAwake(false), ms);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      window.clearTimeout(id);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return awake;
}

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

/** The way to the hall, language, sound, full screen: top right in the lobby, bottom left in a game, gone while nobody touches the mouse. */
function TvControls({ gate, full, game, ask }: { gate: Gate; full: Full; game: boolean; ask: ReturnType<typeof askFor> }) {
  const { lang, setLang } = useStore();
  const zh = lang === "zh";
  const awake = useAwake(game ? 2600 : 15000);
  useEffect(() => {
    document.documentElement.classList.toggle("is-still", !awake);
    return () => document.documentElement.classList.remove("is-still");
  }, [awake]);
  return (
    <>
      <div className={`tv-controls ${game ? "is-game" : ""} ${awake ? "" : "is-idle"}`}>
        <button type="button" className="tv-ctl" onClick={toHall} aria-label={zh ? "回大厅" : "Back to the home page"}>
          <House size={24} />
        </button>
        <button type="button" className="tv-ctl" onClick={() => setLang(zh ? "en" : "zh")} aria-label={zh ? "EN, switch to English" : "中，切换到中文"}>
          {zh ? "EN" : "中"}
        </button>
        <button type="button" className="tv-ctl" onClick={() => gate.setSound(!gate.sound)} aria-label={gate.sound ? (zh ? "静音（M）" : "Mute (M)") : zh ? "打开声音（M）" : "Sound on (M)"}>
          {gate.sound ? <Volume2 size={24} /> : <VolumeX size={24} />}
        </button>
        {full.can && (
          <button type="button" className="tv-ctl" onClick={full.toggle} aria-label={full.full ? (zh ? "退出全屏（F）" : "Leave full screen (F)") : zh ? "全屏（F）" : "Full screen (F)"}>
            {full.full ? <Minimize size={24} /> : <Maximize size={24} />}
          </button>
        )}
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
