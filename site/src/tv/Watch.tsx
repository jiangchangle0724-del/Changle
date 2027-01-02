import { Camera, Eye, Luggage, MonitorSpeaker, UsersRound, Volume2, VolumeX, WifiOff, type LucideIcon } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GAME_BY_ID } from "../games/registry";
import { audioRunning } from "../lib/audio/engine";
import { onAudioState, soundBlocked, unlockAudio } from "../lib/sfx";
import { setSoundEnabled } from "../lib/sound";
import { howToMirror } from "../online/mirror";
import { pickSound, soundsHere, usePicked } from "../online/oneSound";
import { useRoom } from "../online/RoomContext";
import { DANCE } from "../party/dance/link";
import { HANGON } from "../party/hangon/link";
import { hideUrl, markWent as markWentHide } from "../party/hide/link";
import { FreezeCamera, freezeCamera } from "../party/freeze/camera";
import { markWent as markWentStage, type StageLink } from "../party/stage/link";
import { useWakeLock } from "../party/sensors";
import { markWent, tripUrl } from "../party/trip/link";
import type { DanceView, GameView, HangOnView, HideView, TripView } from "../shared/protocol";
import { BigScreen } from "../components/bigScreen";
import { useStore } from "../store";
import { useStage } from "./Frame";
import { stageOf } from "./stageOf";
import { Fireworks } from "../online/fire/Fireworks";
import { nyeNear } from "../online/eve/useNye";
import { Loud } from "../online/loud/Loud";
import { Shouts } from "../online/table/Shouts";
import { TvVote } from "./TvVote";
import { TvCorner } from "./corner";
import { TvPenalties } from "./penalty";
import { useTellMute } from "./mute";
import { siteHost } from "./parts";
import { Room } from "./Room";
import { useRoomMusic } from "./roomMusic";
import { TvLobby } from "./TvLobby";
import { TvView } from "./views";
import { AskWay, useUnseen, Ways } from "./ways";
import "../styles/tv.css";
import "../styles/tv-show.css";
import { Skeleton } from "../ui/Skeleton";
import "./states.css";

// the table counting off for its seats
const TvCount = lazy(() => import("../online/table/Count").then((m) => ({ default: m.TvCount })).catch(() => ({ default: () => null })));
// New Year's Eve only
const EveTv = lazy(() => import("../online/eve/EveTv").catch(() => ({ default: () => null })));

/**
 * A phone that only watches: what the big screen shows, full screen, to mirror to a TV: the game, or
 * between games the lobby (no `v`), with the code for everyone who is still to sit down. Held sideways it fills the screen; held upright it lies on its side, so turning the
 * phone reads it, rotation lock or not. The screen stays awake. It is the table's one loudspeaker when
 * no big screen is showing this table (this phone is likely the one on the TV), or when asked to be; else it is as
 * silent as every other phone (online/oneSound.ts).
 * A few buttons fade in at a tap: language, sound, and the ways off it (ways.tsx): 变回玩家, and 退出, which
 * leaves the table (this phone has a seat at it, unlike a TV).
 */
export default function Watch({ v }: { v?: GameView }) {
  const { room, act, status, me, leave, now } = useRoom();
  const { lang, setLang, sound, ownSound, setSound } = useStore();
  const zh = lang === "zh";
  useWakeLock(true);
  useStage();
  useEffect(() => {
    document.documentElement.classList.add("watch-mode");
    return () => document.documentElement.classList.remove("watch-mode");
  }, []);

  // whether this phone sounds the table: by itself, when there is no big screen; a tap decides otherwise
  const want = soundsHere(room, usePicked());
  const armed = useArmed();
  const showSound = want && sound && armed;
  const blocked = useSyncExternalStore(onAudioState, soundBlocked, () => false);
  useTellMute(!sound || !armed || blocked);
  // (it is the TV then: the music that a TV plays)
  useRoomMusic(showSound, v?.id ?? room?.playing ?? null);
  const toggleSound = () => {
    if (want && sound) return pickSound(false);
    pickSound(true);
    if (!ownSound) {
      setSound(true);
      setSoundEnabled(true);
    }
    unlockAudio();
  };

  const [idle, wake] = useIdle(v || room?.eve?.show ? 5000 : 20000);
  const unseen = useUnseen(idle);
  const [exiting, setExiting] = useState(false);
  const box = useBox();
  // upright, the stage lies on its side
  const turned = box.h > box.w;
  const W = turned ? box.h : box.w;
  const H = turned ? box.w : box.h;

  const [front, setFront] = useState("#ff5fa2");
  const gel = v ? GAME_BY_ID[v.id].gel : front;
  let body: ReactNode;
  // (this phone sounds the table itself, as every phone at it does)
  if (!v) body = room && <TvLobby room={room} audio={false} mirrored onGel={setFront} />;
  else if (v.id === "trip") body = <TripAway v={v} />;
  else if (v.id === "hide") body = <HideAway v={v} />;
  else if (v.id === "dance") body = <StageAway v={v} link={DANCE} />;
  else if (v.id === "hangon") body = <StageAway v={v} link={HANGON} />;
  else if (v.id === "dj") body = <DjAway />;
  // (零点节目 is on: nothing of the game under it is heard, as on the big screen's own page)
  else body = <TvView v={v} sound={showSound && !room?.eve?.show} fallback={<Loading />} />;

  return createPortal(
    <BigScreen.Provider value>
      <div className="watch" onPointerDown={wake} onKeyDown={wake}>
        <div className={`watch-turn ${turned ? "is-turned" : ""}`} style={{ width: W, height: H }}>
          <div className="watch-behind" style={stageOf(W, H, false)}>
            <Room gel={gel} soft={!!v} />
          </div>
          <div className={`watch-canvas ${v ? "" : "is-loose"}`} style={{ ...stageOf(W, H, !!v), ["--gel" as string]: gel } as CSSProperties}>
            {body}
            {room && room.seats.length > 2 && (
              <Suspense fallback={null}>
                <TvCount sound={showSound} />
              </Suspense>
            )}
            {room && <TvCorner room={room} on={v?.id ?? null} chip={!!v && !["dj", "trip", "hide", "dance", "hangon"].includes(v.id)} gel={gel} sound={false} />}
            <Shouts screen />
            <TvVote sound={showSound} />
            <Loud screen />
            <Fireworks screen />
            {room && (nyeNear(now()) || room.eve?.show) && (
              <Suspense fallback={null}>
                <EveTv audio={showSound} lobby={!v && !room.playing} lead={want} />
              </Suspense>
            )}
            {/* (this phone already stamps a penalty out loud, as every phone at the table does) */}
            {room && <TvPenalties room={room} sound={false} />}
          </div>

          <p className={`watch-note ${idle && status === "open" ? "is-idle" : ""}`} role="status">
            {status === "open" ? <Eye size={16} /> : <WifiOff size={16} />}
            <span>
              {status !== "open"
                ? zh
                  ? "正在重新连接…"
                  : "Reconnecting…"
                : howToMirror(zh)}
            </span>
          </p>
          {want && sound && !armed && (
            <button type="button" className="watch-gate" onClick={() => unlockAudio()}>
              <Volume2 size={18} />
              {zh ? "点一下，打开声音" : "Tap for sound"}
            </button>
          )}
          <div className={`watch-bar ${idle ? "is-idle" : ""} ${unseen}`}>
            <button type="button" className="watch-btn is-icon" onClick={() => setLang(zh ? "en" : "zh")} aria-label={zh ? "EN, switch to English" : "中，切换到中文"}>
              {zh ? "EN" : "中"}
            </button>
            <button
              type="button"
              className="watch-btn is-icon"
              aria-pressed={want && sound}
              onClick={toggleSound}
              aria-label={want && sound ? (zh ? "这台手机不放大屏的声音" : "No show sound on this phone") : zh ? "这台手机放大屏的声音" : "Play the show's sound on this phone"}
            >
              {want && sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            {/* 木头人蹦迪: this phone, stood on the table, can judge through its camera (it then shows the game's camera screen) */}
            {v?.id === "freeze" && v.cam !== me && v.phase !== "end" && FreezeCamera.supported() && (
              <button
                type="button"
                className="watch-btn"
                onClick={() => {
                  void freezeCamera().start();
                  act({ a: "g", g: { x: "cam", on: true } });
                }}
              >
                <Camera size={18} />
                {zh ? "当摄像头裁判" : "Be the camera judge"}
              </button>
            )}
            <Ways play look="watch-btn" main="watch-btn is-main" onWay={(way) => (way === "play" ? act({ a: "watch", on: false }) : setExiting(true))} />
          </div>
          {exiting && (
            <AskWay
              way="exit"
              text={zh ? "这台手机会离开这桌，别人接着玩。想回来，再扫一次码就行。" : "This phone leaves the table, and everyone else plays on. To come back, scan the code again."}
              onYes={leave}
              onStay={() => setExiting(false)}
            />
          )}
        </div>
      </div>
    </BigScreen.Provider>,
    document.body,
  );
}

/* ------------------------------------------------------------------ the phone's own state */

/** Whether this phone's sound can play yet: a phone needs a tap first (an iPhone always does). */
function useArmed() {
  const [armed, setArmed] = useState(() => audioRunning());
  useEffect(() => {
    if (armed) return;
    const arm = () => {
      unlockAudio();
      setArmed(true);
    };
    const events = ["pointerup", "click", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, arm));
    return () => events.forEach((e) => window.removeEventListener(e, arm));
  }, [armed]);
  return armed;
}

/** The buttons show at first and after any tap, then fade, so a mirrored TV shows only the game. */
function useIdle(ms: number): [boolean, () => void] {
  const [idle, setIdle] = useState(false);
  const timer = useRef(0);
  const wake = () => {
    setIdle(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setIdle(true), ms);
  };
  const shown = useRef(true);
  shown.current = !idle;
  useEffect(() => {
    // (something has begun while they were up: they go as soon as it wants them gone)
    if (shown.current) wake();
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms]);
  return [idle, wake];
}

/** The screen's size, kept up to date (a phone turning round, Safari's bars coming and going). */
function useBox() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [box, setBox] = useState(read);
  useLayoutEffect(() => {
    const on = () => setBox(read());
    on();
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return box;
}

/* ------------------------------------------------------------------ games with big screens of their own */

function Away({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="watch-away">
      <span className="watch-away-icon">
        <Icon size={78} strokeWidth={1.8} />
      </span>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

function Loading() {
  const { lang } = useStore();
  return (
    <div className="watch-away">
      <Skeleton lang={lang} shape="block" width="calc(var(--tap) * 12)" height="calc(var(--tap) * 6)" slowText={lang === "zh" ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      <p>{lang === "zh" ? "加载中" : "Loading"}</p>
    </div>
  );
}

/** 到此一游 plays on a page of its own, with a big screen of its own: the way there. */
function TripAway({ v }: { v: TripView }) {
  const { code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  if (!v.code) return <Away icon={Luggage} title={zh ? "到此一游：等主人在手机上开局" : "Been There, Bought That: the host opens the game on their phone"} />;
  return (
    <Away
      icon={Luggage}
      title={zh ? "到此一游有自己的大屏" : "Been There, Bought That has a big screen of its own"}
      text={zh ? "地图、城市和每一步都在那一页上。打开它，这台手机就是大屏，投到电视上大家一起看。" : "The map, the cities and every move are on that page. Open it and this phone is the big screen, to mirror to a TV."}
    >
      <button
        type="button"
        className="tv-btn tv-btn-main"
        onClick={() => {
          markWent(v.code!, true);
          window.location.assign(tripUrl(v.code!, code, true));
        }}
      >
        {zh ? "打开到此一游的大屏" : "Open its big screen"}
      </button>
    </Away>
  );
}

/** 藏在人群里 plays on a page of its own too, with a big screen of its own (the whole crowd): the way there. */
function HideAway({ v }: { v: HideView }) {
  const { code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  if (!v.code) return <Away icon={UsersRound} title={zh ? "藏在人群里：主人的手机正在开局" : "Hide in the Crowd: the host's phone is opening the game"} />;
  return (
    <Away
      icon={UsersRound}
      title={zh ? "藏在人群里有自己的大屏" : "Hide in the Crowd has a big screen of its own"}
      text={zh ? "整个人群都在那一页上，不标出谁是真人。打开它，这台手机就是大屏，投到电视上大家一起看。" : "The whole crowd is on that page, and it never marks who's human. Open it and this phone is the big screen, to mirror to a TV."}
    >
      <button
        type="button"
        className="tv-btn tv-btn-main"
        onClick={() => {
          markWentHide(v.code!, true);
          window.location.assign(hideUrl(v.code!, code, true));
        }}
      >
        {zh ? "打开藏在人群里的大屏" : "Open its big screen"}
      </button>
    </Away>
  );
}

/** 一起跳 and 抓紧了 play on pages of their own too, each with a stage of its own (party/stage): the way there. */
function StageAway({ v, link }: { v: DanceView | HangOnView; link: StageLink }) {
  const { code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const name = zh ? GAME_BY_ID[link.id].name.zh : GAME_BY_ID[link.id].name.en;
  const stage = zh ? link.stageName.zh : link.stageName.en;
  if (!v.code) return <Away icon={link.icon} title={zh ? `${name}：主人的手机正在开局` : `${name}: the host's phone is opening the game`} />;
  // a phones-only room (抓紧了 opened when no big screen was at the table): the host's phone is its stage
  if (v.id === "hangon" && v.phone)
    return <Away icon={link.icon} title={zh ? "这局是在主人的手机上开的" : "This game was opened on the host's phone"} text={zh ? `主人的手机就是${stage}，大家都在自己手机上看。` : `That phone is the ${stage}, and everyone watches on their own phone.`} />;
  return (
    <Away icon={link.icon} title={zh ? `${name}有自己的${stage}` : `${name} has a ${stage} of its own`} text={zh ? link.stageLead.zh : link.stageLead.en}>
      <button
        type="button"
        className="tv-btn tv-btn-main"
        onClick={() => {
          markWentStage(link.id, v.code!, true);
          window.location.assign(link.stageUrl(v.code!, code));
        }}
      >
        {zh ? `打开${name}的${stage}` : `Open its ${stage}`}
      </button>
    </Away>
  );
}

/** The DJ booth's big screen is its speaker: the music and the lights come out of it. */
function DjAway() {
  const { code, room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const on = (room?.screens ?? 0) > 0;
  const where = `${siteHost()}/tv/${code}`;
  return (
    <Away
      icon={MonitorSpeaker}
      title={zh ? "打碟的大屏就是音箱" : "The DJ booth's big screen is its speaker"}
      text={
        on
          ? zh
            ? `已经有一台音箱在放了。想让这台手机也当大屏，打开 ${where}。`
            : `A speaker is already playing. To make this phone a big screen too, open ${where}.`
          : zh
            ? `音乐和灯光都从那一页出来：${where}。打开它，这台手机就是音箱，可以投到电视。`
            : `The music and the lights come from that page: ${where}. Open it and this phone is the speaker, to mirror to a TV.`
      }
    >
      <button type="button" className="tv-btn tv-btn-main" onClick={() => window.location.assign(`/tv/${code}`)}>
        {zh ? "打开音箱页" : "Open the speaker page"}
      </button>
    </Away>
  );
}
