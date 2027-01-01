import { Check, Film as FilmIcon, Mic, PartyPopper, RotateCcw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { seatColor } from "../../account/Avatar";
import { holdBackground } from "../../lib/music";
import { tapFirst, Tube, type TubeStatus } from "../../party/dj/tube";
import { SEAT_COLORS } from "../../shared/looks";
import { FILM_LATE_S, lacks, SOON_S, type EveShow, type EveSong } from "../../shared/eve";
import { playSong } from "../fire/music";
import { useRoom } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { dropFilm, keepFilm, keptFilm, type Film } from "./film";
import { Bye, Hearts, Lamps, Night, Words } from "./scenes";
import { SONG, VIDEOS } from "./sing";
import { filmFrom, STEP_NAMES, useNye, useRuns, useSince, useStep, useZh } from "./useNye";
import "../../tv/eve-tv.css";

/** its player is loaded by itself this long before midnight, s: whoever never opened the panel has the song all the same (and before anybody is told that it lacks a tap, shared/eve.ts LACK_S) */
const LOAD_S = 35 * 60;
/** a film that has stood still this long won't go on, ms */
const STUCK_MS = 14_000;
/** the film tried out: as much of it as shows that it plays, and is heard */
const TRY_MS = 5000;

/**
 * 零点节目 on the big screen (shared/eve.ts): the film, which this screen begins so long before midnight that it ends with the
 * year; the words, the song, the lanterns, the last picture; the countdown, the fireworks and the toast are online/fire's.
 * Before midnight, in the lobby, the two things only this screen can do: choose the film, which stays in this browser, and give
 * the song's player the one tap that Safari wants of it.
 * `audio`: this screen may sound. `lead`: it is the one that runs the program (a phone that shows the table too isn't).
 */
export default function EveTv({ audio, lobby, lead = true }: { audio: boolean; lobby: boolean; lead?: boolean }): ReactNode {
  const { room, act, status } = useRoom();
  const nye = useNye();
  const show = room?.eve?.show;
  const step = useStep(show);
  const [prep, setPrep] = useState(false);
  const film = useFilm();
  const song = useSong(room?.eve?.song ?? "voice", lead && (prep || !!show || (!!nye && nye.left < LOAD_S)));
  const runs = useRuns();
  const seated = !!room?.seats.length;
  // in the last half hour it says by itself what it hasn't got, over a game too, until somebody has been to see
  const [seen, setSeen] = useState(false);
  const lack = nye && !seen ? lacks({ film: film.len, sing: song.ready || undefined }, nye.left) : [];

  // what is ready here, for the host's phone and for what comes after what
  const mine = JSON.stringify({ ...(film.len ? { film: Math.round(film.len * 100) / 100 } : {}), ...(song.ready ? { sing: true } : {}) });
  const told = useRef("{}");
  useEffect(() => {
    if (status !== "open") return void (told.current = told.current === "{}" ? "{}" : "?");
    if (!lead || !seated || told.current === mine) return;
    told.current = mine;
    act({ a: "tv", has: JSON.parse(mine) });
  }, [mine, status, seated, lead, act]);

  // the film, so long before midnight that its last second is the old year's (once: the host may have had enough of it)
  const asked = useRef(0);
  const left = nye?.left ?? 0;
  useEffect(() => {
    if (!lead || !seated || status !== "open" || !nye || !film.len || film.bad || (show && !show.test)) return;
    if (left > film.len + SOON_S || left < FILM_LATE_S || Math.abs((room?.eve?.rolled ?? 0) - nye.at) < 600_000 || performance.now() - asked.current < 2500) return;
    asked.current = performance.now();
    act({ a: "tv", roll: film.len, key: nye.key, at: nye.at });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, film.len, status, seated, !!show]);

  useEffect(() => {
    if (show) setPrep(false);
  }, [!!show]);
  // (nothing else of this screen's sounds under it)
  useEffect(() => (show ? holdBackground() : undefined), [!!show]);

  // the lanterns have slow music, and the last picture; a film and the song bring their own
  const music = step === "lamps" || step === "words" ? "slow" : step === "bye" ? "newyear" : null;
  const { now } = useRoom();
  const from = useRef(0);
  useEffect(() => {
    if (!music || !audio) return void (from.current = 0);
    from.current ||= now();
    return playSong(music, () => (now() - from.current) / 1000);
  }, [music, audio, now]);

  const done = useCallback(() => show && runs?.done(show), [show, runs]);
  const filmOn = step === "film" && !!film.url && lead;
  const songOn = step === "sing" && lead;
  return (
    <>
      {show && (
        <div className="eve-tv" data-step={step}>
          <Night />
          {step === "lamps" && <Lamps key={show.n} show={show} />}
          {step === "words" && <Words key={show.n} show={show} />}
          {step === "sing" && <Singing show={show} status={song.status} armed={song.armed} lead={lead} />}
          {step === "bye" && <Bye key={show.n} show={show} />}
          {step === "film" && !filmOn && <Elsewhere lead={lead} />}
        </div>
      )}
      {filmOn && <Soon key={show!.n} show={show!} />}
      {lead && film.url && <FilmPlayer film={film} show={filmOn ? show! : null} prep={prep && !show} audio={audio} onDone={done} />}
      {lead && <SongPlayer song={song} show={songOn ? show! : null} prep={prep && !show} onDone={done} />}
      {show && (filmOn || step === "sing") && <Hearts />}
      {show?.test && <TestTag show={show} />}
      {lead && nye && (lobby || lack.length > 0) && !show && !prep && (
        <PrepKey film={film.len} before={nye.left > 0} song={song.ready} loaded={song.status !== "idle"} lack={lack.length > 0} onOpen={() => (setSeen(nye.left > 0 && nye.left < 1800), setPrep(true))} />
      )}
      {prep && !show && <Prep film={film} song={song} onClose={() => setPrep(false)} />}
    </>
  );
}

function TestTag({ show }: { show: EveShow }) {
  const zh = useZh();
  const step = useStep(show)!;
  return (
    <p className="eve-tag" role="status">
      {zh ? `彩排：${STEP_NAMES[step].zh}` : `Rehearsal: ${STEP_NAMES[step].en}`}
    </p>
  );
}

/** The film is about to begin: time to sit down. */
function Soon({ show }: { show: EveShow }) {
  const zh = useZh();
  const since = useSince(show.at, 100);
  if (since >= 0) return null;
  return (
    <div className="eve-soon" role="status">
      <strong>{zh ? "短片马上开始" : "The film is about to start"}</strong>
      <span>{zh ? "都坐过来，杯子倒上" : "Come and sit down, and fill your glasses"}</span>
      <b className="tabular">{Math.ceil(-since)}</b>
    </div>
  );
}

/** A second big screen, without the film. */
function Elsewhere({ lead }: { lead: boolean }) {
  const zh = useZh();
  return (
    <div className="eve-soon is-still" role="status">
      <strong>{lead ? (zh ? "短片在另一块大屏上" : "The film is on the other big screen") : zh ? "短片在大屏上" : "The film is on the big screen"}</strong>
    </div>
  );
}

/* ------------------------------------------------------------------ the film */

type FilmState = ReturnType<typeof useFilm>;
/** The film this screen has, as a file and as something a player can play. */
function useFilm() {
  const [film, setFilm] = useState<Film | null>(null);
  const [url, setUrl] = useState("");
  const [len, setLen] = useState(0);
  const [bad, setBad] = useState(false);
  /** kept in this browser: a page opened again has it too */
  const [safe, setSafe] = useState(true);
  useEffect(() => {
    let gone = false;
    void keptFilm().then((f) => !gone && f && setFilm((was) => was ?? f));
    return () => {
      gone = true;
    };
  }, []);
  useEffect(() => {
    setLen(0);
    setBad(false);
    if (!film) return setUrl("");
    const u = URL.createObjectURL(film.file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [film]);
  const choose = useCallback((file: File | undefined) => {
    if (!file) return;
    const next = { file, name: file.name, at: Date.now() };
    setFilm(next);
    void keepFilm(next).then(setSafe);
  }, []);
  const drop = useCallback(() => {
    setFilm(null);
    void dropFilm();
  }, []);
  const refuse = useCallback(() => {
    setBad(true);
    setLen(0);
  }, []);
  return { film, url, len, setLen, bad, refuse, safe, choose, drop };
}

/**
 * One player for the evening, in one place on the page: Safari lets the player that was tapped play by itself later, and no
 * other. A small picture in the panel; at its step, the whole screen.
 */
function FilmPlayer({ film, show, prep, audio, onDone }: { film: FilmState; show: EveShow | null; prep: boolean; audio: boolean; onDone: () => void }) {
  const { now } = useRoom();
  const zh = useZh();
  const el = useRef<HTMLVideoElement>(null);
  const [trying, setTrying] = useState(false);
  /** it plays without its sound: this browser wants a tap for that */
  const [mute, setMute] = useState(false);
  const over = useRef(onDone);
  over.current = onDone;
  const showing = useRef(false);
  showing.current = !!show;
  // any tap on this page is the one Safari wants
  useEffect(() => {
    let had = false;
    const tap = () => {
      const v = el.current;
      if (!v || had || showing.current || !v.paused) return;
      had = true;
      v.muted = true;
      void v.play().then(
        () => {
          if (showing.current) return;
          v.pause();
          v.currentTime = 0;
          v.muted = false;
        },
        () => {
          had = false;
        },
      );
    };
    window.addEventListener("click", tap);
    return () => window.removeEventListener("click", tap);
  }, [film.url]);

  const n = show?.n;
  /** its first picture is up */
  const [up, setUp] = useState(false);
  useEffect(() => {
    const v = el.current;
    if (!v) return;
    setUp(!!show && now() >= show.at);
    if (!show) {
      v.pause();
      v.playbackRate = 1;
      if (v.readyState > 0) v.currentTime = 0;
      setMute(false);
      return;
    }
    setTrying(false);
    let gone = false;
    let id = 0;
    let moved = { t: -1, at: performance.now() };
    const start = () => {
      if (gone) return;
      const into = (now() - show.at) / 1000;
      // (joined, or opened again, in the middle of it: where it is by now)
      v.currentTime = into > 0.6 && film.len && into < film.len ? into : 0;
      v.playbackRate = 1;
      setUp(true);
      v.muted = !audio;
      v.play().catch(() => {
        if (gone) return;
        v.muted = true;
        setMute(true);
        v.play().catch(() => {});
      });
    };
    const wait = window.setTimeout(start, Math.max(0, show.at - now()));
    // one that won't go on doesn't hold up the night
    id = window.setInterval(() => {
      if (now() < show.at || v.ended) return void (moved.at = performance.now());
      // its last second is somebody's midnight: it goes a hair faster or slower until it is where the table's clock has it
      if (show.zero && !v.paused && v.readyState > 2) {
        const off = (now() - show.at) / 1000 - v.currentTime;
        const far = Math.abs(off);
        if (far > 1.5) v.currentTime += off + 0.1;
        // (it begins when there is something to put right, and goes on until there is nothing: not one small step after another)
        const rate = far > 1.5 || far < 0.035 || (v.playbackRate === 1 && far < 0.07) ? 1 : off > 0 ? 1.05 : 0.95;
        if (v.playbackRate !== rate) v.playbackRate = rate;
      }
      if (v.currentTime !== moved.t) moved = { t: v.currentTime, at: performance.now() };
      else if (performance.now() - moved.at > STUCK_MS) {
        moved.at = Infinity;
        over.current();
      }
    }, 500);
    return () => {
      gone = true;
      window.clearTimeout(wait);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  useEffect(() => {
    if (show && el.current && !mute) el.current.muted = !audio;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio]);
  // the try: a few seconds of it, with its sound
  useEffect(() => {
    if (!trying) return;
    const id = window.setTimeout(() => setTrying(false), TRY_MS);
    return () => {
      window.clearTimeout(id);
      const v = el.current;
      if (!v || showing.current) return;
      v.pause();
      v.currentTime = 0;
    };
  }, [trying]);
  return (
    <div className="eve-film" data-at={show && up ? "show" : prep ? "prep" : "off"} aria-hidden={!show && !prep}>
      <video
        ref={el}
        src={film.url}
        playsInline
        preload="auto"
        // (an iPad mirrored to a TV stays mirrored: sent over by itself, the film would be seconds late for midnight, and alone on the TV)
        disableRemotePlayback
        {...{ "x-webkit-airplay": "deny" }}
        onLoadedMetadata={(e) => film.setLen(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 1)}
        onEnded={() => show && over.current()}
        onError={() => {
          film.refuse();
          if (show) over.current();
        }}
      />
      {show && mute && (
        <button
          type="button"
          className="eve-unmute"
          onClick={() => {
            const v = el.current;
            if (!v) return;
            v.muted = false;
            void v.play().catch(() => {});
            setMute(false);
          }}
        >
          {zh ? "点一下屏幕，打开声音" : "Tap the screen for the sound"}
        </button>
      )}
      {prep && !show && (
        <button
          type="button"
          className="eve-try"
          onClick={() => {
            const v = el.current;
            if (!v) return;
            if (trying) return setTrying(false);
            v.muted = false;
            v.currentTime = 0;
            void v.play().then(
              () => setTrying(true),
              () => {},
            );
          }}
        >
          {trying ? (zh ? "停" : "Stop") : zh ? "试放几秒" : "Play a few seconds"}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ the song */

type SongState = ReturnType<typeof useSong>;
/** YouTube's player for the song, made once and kept (party/dj/tube.ts): loaded, held at its start, and played at its step. */
function useSong(version: EveSong, load: boolean) {
  const { now } = useRoom();
  const slot = useRef<HTMLDivElement>(null);
  const tube = useRef<Tube | null>(null);
  const [{ status, armed }, setState] = useState<{ status: TubeStatus; armed: boolean }>(() => ({ status: "idle", armed: !tapFirst() }));
  const [no, setNo] = useState<string[]>([]);
  const ended = useRef<() => void>(() => {});
  const video = VIDEOS[version].find((v) => !no.includes(v)) ?? null;
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!load || tube.current || !slot.current) return;
    const t = new Tube({
      now,
      status: (s, a) => setState({ status: s, armed: a }),
      timed: () => {},
      playing: () => {},
      blocked: () => {},
      ended: () => ended.current(),
      next: () => null,
      bad: (v) => setNo((l) => (l.includes(v) ? l : [...l, v])),
      hand: () => {},
    });
    t.attach(slot.current);
    tube.current = t;
    setOn(true);
    // (a click on the video goes into YouTube's page, not to this one: a pause there is meant)
    const into = () => document.activeElement?.tagName === "IFRAME" && t.touched();
    window.addEventListener("blur", into);
    return () => window.removeEventListener("blur", into);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  useEffect(
    () => () => {
      tube.current?.dispose();
      tube.current = null;
    },
    [],
  );
  return { slot, tube, status, armed, video, on, ended, ready: armed && (status === "ready" || status === "playing" || status === "starting"), retry: () => tube.current?.retry() };
}

function SongPlayer({ song, show, prep, onDone }: { song: SongState; show: EveShow | null; prep: boolean; onDone: () => void }) {
  const { now } = useRoom();
  song.ended.current = () => show && onDone();
  const n = show?.n;
  // (another version asked for in the middle of it: from its start)
  const began = useRef({ n: 0, video: "" });
  useEffect(() => {
    const t = song.tube.current;
    if (!song.on || !t || !song.video) return;
    if (!show) {
      t.stop();
      began.current = { n: 0, video: "" };
      t.prepare(song.video);
      return;
    }
    const first = began.current.n !== show.n;
    if (!first && began.current.video === song.video) return;
    began.current = { n: show.n, video: song.video };
    if (!first) t.stop();
    t.play(song.video, first ? show.at : now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, song.video, song.on]);
  // none of them plays here: the night goes on
  useEffect(() => {
    if (!show || song.video) return;
    const id = window.setTimeout(onDone, 2500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, song.video]);
  return <div className="eve-song" ref={song.slot} data-at={show ? "show" : prep ? "prep" : "off"} aria-hidden={!show && !prep} />;
}

/** Under the song's picture, everybody with a light in their hand; whoever taps their phone jumps. */
function Singing({ show, status, armed, lead }: { show: EveShow; status: TubeStatus; armed: boolean; lead: boolean }) {
  const { room, on } = useRoom();
  const zh = useZh();
  const since = useSince(show.at, 1000);
  const here = (room?.seats ?? []).filter((s) => !s.watch);
  const row = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      on((e) => {
        if (e.k !== "spark") return;
        row.current?.querySelector<HTMLElement>(`[data-who="${e.pid}"]`)?.animate([{ transform: "none" }, { transform: "translateY(-26%) scale(0.96, 1.05)", easing: "ease-in" }, { transform: "none" }], { duration: 460, easing: "ease-out" });
      }),
    [on],
  );
  // (it can't start by itself here: the one tap it wants)
  const tap = lead && since > 3 && (status === "tap" || (!armed && status !== "playing"));
  return (
    <div className="eve-sing">
      <p className={tap ? "is-tap" : undefined} role="status">
        <b>{tap ? (zh ? "点一下视频，开唱" : "Tap the video to start") : zh ? "大合唱" : "Everybody sing"}</b>
        <span>{tap ? (zh ? "这台浏览器要点一下才肯出声" : "This browser wants one tap first") : `${SONG.name} · ${SONG.by}`}</span>
      </p>
      <div className="eve-crowd is-singing" ref={row} style={{ ["--n" as string]: here.length } as CSSProperties}>
        {here.map((s, i) => (
          <span key={s.id} data-who={s.id} style={{ ["--i" as string]: i, ["--c" as string]: SEAT_COLORS[seatColor(s)] } as CSSProperties}>
            <i aria-hidden="true" />
            <Sitter seat={s} crown={s.id === room?.host} mood="cheer" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ beforehand, in the lobby */

/** The lobby's way in: what is ready, and what still wants a hand here. */
function PrepKey({ film, before, song, loaded, lack, onOpen }: { /** how long it is, s */ film: number; before: boolean; song: boolean; loaded: boolean; /** midnight is near, and something isn't ready */ lack: boolean; onOpen: () => void }) {
  const zh = useZh();
  return (
    <button type="button" className={`eve-key ${lack ? "is-lack" : ""}`} onClick={onOpen}>
      <PartyPopper size={28} aria-hidden="true" />
      <b>{lack ? (zh ? "零点节目还没弄好，点这里" : "Midnight isn't ready yet. Tap here") : zh ? "零点节目" : "Midnight program"}</b>
      <span data-on={film > 0 || undefined}>{film ? <Check size={20} aria-hidden="true" /> : <FilmIcon size={20} aria-hidden="true" />}{film && before ? (zh ? `短片 ${filmFrom(film)} 开始` : `Film at ${filmFrom(film)}`) : zh ? "短片" : "Film"}</span>
      <span data-on={song || undefined}>{song ? <Check size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}{song || !loaded ? (zh ? "歌" : "Song") : zh ? "歌，点一下" : "Song: tap"}</span>
    </button>
  );
}

const lengthOf = (s: number, zh: boolean) => {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return zh ? `${m ? `${m} 分 ` : ""}${r} 秒` : `${m ? `${m} min ` : ""}${r} s`;
};

function Prep({ film, song, onClose }: { film: FilmState; song: SongState; onClose: () => void }) {
  const zh = useZh();
  const input = useRef<HTMLInputElement>(null);
  const pick = () => input.current?.click();
  const says =
    song.status === "offline"
      ? zh ? "连不上 YouTube" : "Can't reach YouTube"
      : !song.video
        ? zh ? "这首歌在这里放不出来" : "This song won't play here"
        : song.ready
          ? zh ? "准备好了，到时候自己唱起来" : "Ready. It starts by itself"
          : song.status === "ready" || song.status === "tap"
            ? zh ? "点一下上面的视频，它才能自己开始" : "Tap the video above once, so it can start by itself"
            : zh ? "正在准备…" : "Getting it ready…";
  return (
    <div className="eve-prep" role="dialog" aria-modal="true" aria-label={zh ? "零点节目" : "The midnight program"}>
      <button type="button" className="eve-shut" aria-label={zh ? "关掉" : "Close"} onClick={onClose}>
        <X size={34} aria-hidden="true" />
      </button>
      <h2>{zh ? "零点节目" : "The midnight program"}</h2>
      <p className="eve-lead">{zh ? "短片会自己开始，正好放到零点。下面两样在这台上弄好就行。" : "The film starts by itself and ends at midnight. Get these two ready here."}</p>
      <section className="eve-card-tv is-film" data-on={film.len > 0 || undefined}>
        {!film.url && (
          <button type="button" className="eve-pick" onClick={pick}>
            <FilmIcon size={56} strokeWidth={1.8} aria-hidden="true" />
            <b>{zh ? "选一个视频" : "Choose a video"}</b>
          </button>
        )}
        <h3>{zh ? "我们的短片" : "Our film"}</h3>
        <p>
          {film.bad
            ? zh ? "这个视频放不出来，换一个试试" : "This video won't play. Try another"
            : film.len > 0
              ? `${zh ? `放好了，${filmFrom(film.len)} 自己开始` : `Ready. Starts by itself at ${filmFrom(film.len)}`} · ${lengthOf(film.len, zh)}${film.safe ? "" : zh ? "，这页别关" : ". Keep this page open"}`
              : zh ? "只留在这台机器里，不会上传到网上" : "It stays on this device. Nothing is uploaded"}
        </p>
        {film.url && (
          <div className="eve-keys">
            <button type="button" onClick={pick}>{zh ? "换一个" : "Another one"}</button>
            <button type="button" onClick={film.drop}>
              <Trash2 size={22} aria-hidden="true" />
              {zh ? "不放了" : "No film"}
            </button>
          </div>
        )}
        <input ref={input} type="file" accept="video/*" hidden onChange={(e) => {
          film.choose(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }} />
      </section>
      <section className="eve-card-tv is-song" data-on={song.ready || undefined}>
        <h3>{zh ? `大合唱：${SONG.name}` : `Sing along: ${SONG.name}`}</h3>
        <p role="status">{says}</p>
        {song.status === "offline" && (
          <div className="eve-keys">
            <button type="button" onClick={song.retry}>
              <RotateCcw size={22} aria-hidden="true" />
              {zh ? "再试一次" : "Try again"}
            </button>
          </div>
        )}
      </section>
      <button type="button" className="eve-ok" onClick={onClose}>
        {zh ? "好了" : "Done"}
      </button>
    </div>
  );
}
