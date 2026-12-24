import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { T } from "../../i18n";
import { setRecording } from "../../lib/audio/core";
import type { Turn } from "./head";
import { trouble } from "./trouble";

/*
 * 回放: the phone on a forehead looks straight at everybody giving clues, so it can film them. Only when
 * somebody turns it on, for this sitting, and everything stays in this phone: the films live in the page's
 * memory, are sent nowhere, and go when the page does.
 *
 * What the camera sees is recorded as it is (every browser that films at all does that well); the words
 * are laid over it when it plays (overlay.ts), and written into it only when somebody keeps it (keep.ts).
 */

/** One word of the turn: from when it came up to when it went, in the film's own time (ms). */
export type Shot = { word: T; from: number; to: number; /** null: still up when the time ran out */ ok: boolean | null };
export type Film = {
  id: string;
  who: string;
  blob: Blob;
  url: string;
  /** how long it runs, and when the time was up (ms) */
  ms: number;
  over: number;
  /** what was on the clock as the film began (ms) */
  total: number;
  /** how far the picture is turned to stand upright: as the words were, for a phone held sideways */
  turn: Turn;
  /** the picture as it was recorded, before it is turned */
  w: number;
  h: number;
  shots: Shot[];
};

/** A clock that stops while the turn is paused: the film's own time. */
export class FilmClock {
  private since: number | null = null;
  private ran = 0;
  start(now: number) {
    if (this.since === null) this.since = now;
  }
  stop(now: number) {
    if (this.since !== null) this.ran += now - this.since;
    this.since = null;
  }
  at(now: number) {
    return this.ran + (this.since === null ? 0 : now - this.since);
  }
}

/** The words of a turn, as they come and go. */
export class Script {
  readonly shots: Shot[] = [];
  /** `at`: when it came up. The one before it ends there, if nobody said how it went. */
  word(word: T, at: number) {
    this.end(null, at);
    this.shots.push({ word, from: Math.max(0, at), to: Infinity, ok: null });
  }
  answer(ok: boolean, at: number) {
    this.end(ok, at);
  }
  end(ok: boolean | null, at: number) {
    const last = this.shots[this.shots.length - 1];
    if (last && last.to === Infinity) {
      last.to = Math.max(last.from, at);
      last.ok = ok;
    }
  }
}

/**
 * What a phone may record, the best first: MP4 where it can (it plays everywhere it is sent), else WebM.
 * The picture has to fit in the level that is asked for. 720p doesn't in the one every example asks for
 * (3.0, avc1.42E01E): WebKit says it can, and then records nothing at all.
 */
const TYPES = ["video/mp4;codecs=avc1.42E028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/mp4", "video/webm"];
export function filmTypes(): string[] {
  if (typeof MediaRecorder === "undefined") return [];
  return TYPES.filter((t) => {
    try {
      return MediaRecorder.isTypeSupported(t);
    } catch {
      return false;
    }
  });
}
export const canFilm = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && filmTypes().length > 0;

const RATES = { videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 96_000 };
/** smaller than this it is a file's opening and no pictures */
const EMPTY = 4000;
/**
 * What this phone really records: what it says and what it does aren't always the same, so each is given a
 * moment of the camera until one has something to show for it. (None: the first, it may yet.)
 */
export async function whatRecords(stream: MediaStream, patience = 2000): Promise<string> {
  const types = filmTypes();
  for (const mimeType of types) {
    const works = await new Promise<boolean>((done) => {
      let got = 0;
      const end = () => {
        clearTimeout(id);
        done(got >= EMPTY);
      };
      const id = setTimeout(end, patience + 1500);
      try {
        const rec = new MediaRecorder(stream, { mimeType, ...RATES });
        const stop = () => {
          if (rec.state !== "inactive") rec.stop();
        };
        rec.ondataavailable = (e) => {
          got += e.data.size;
          if (got >= EMPTY) stop();
        };
        rec.onstop = rec.onerror = end;
        rec.start(200);
        setTimeout(stop, patience);
      } catch {
        end();
      }
    });
    if (works) return mimeType;
  }
  trouble(`nothing records, of ${types.length} kinds`);
  return types[0];
}

async function openCamera(): Promise<MediaStream> {
  setRecording(true);
  const video: MediaTrackConstraints = { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
  try {
    // (the room as it sounds: a call's clean-up would cut everybody talking at once to one voice)
    return await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch (e) {
    // no microphone, or not for us: a silent film is still a film
    if (e instanceof DOMException && (e.name === "NotFoundError" || e.name === "NotReadableError" || e.name === "InvalidStateError")) return navigator.mediaDevices.getUserMedia({ video });
    throw e;
  }
}
/** (somebody who says no, or has no camera, is no trouble) */
const noCamera = (e: unknown) => {
  if (!(e instanceof Error && ["NotAllowedError", "NotFoundError"].includes(e.name))) trouble("the camera didn't open", e);
  return null;
};
function closeCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
  setRecording(false);
}

/** What was recorded: the picture's own size, and how long it really runs (null: it doesn't say). */
const lookAt = (url: string) =>
  new Promise<{ w: number; h: number; ms: number | null } | null>((done) => {
    const v = document.createElement("video");
    const end = (what: { w: number; h: number; ms: number | null } | null) => {
      window.clearTimeout(id);
      v.removeAttribute("src");
      done(what);
    };
    const id = window.setTimeout(() => end(null), 2500);
    v.muted = v.playsInline = true;
    v.preload = "metadata";
    v.onloadedmetadata = () => end(v.videoWidth ? { w: v.videoWidth, h: v.videoHeight, ms: Number.isFinite(v.duration) ? v.duration * 1000 : null } : null);
    v.onerror = () => end(null);
    v.src = url;
    v.load();
  });
/**
 * A page that stays upright while the phone lies on its side is given the camera's picture lying on its
 * side as well, so it is turned like the words. Unless the browser has done that already, going by which
 * way is down: then the picture is wider than it is tall, though the page is not.
 */
export const turnOf = (held: Turn, size: { w: number; h: number }): Turn => ((held === 90 || held === -90) && size.w > size.h ? 0 : held);

/** One turn being filmed. */
export class Reel {
  readonly clock = new FilmClock();
  readonly script = new Script();
  over = Infinity;
  private readonly chunks: Blob[] = [];
  private readonly rec: MediaRecorder;
  private readonly done: Promise<void>;
  private total: number;
  constructor(
    readonly stream: MediaStream,
    private readonly type: string,
    readonly id: string,
    readonly who: string,
    total: number,
    /** when `total` was on the clock (performance.now()) */
    since: number,
    readonly turn: Turn,
  ) {
    this.total = total;
    this.rec = new MediaRecorder(stream, { mimeType: type, ...RATES });
    this.rec.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.done = new Promise((go) => {
      this.rec.onstop = () => go();
      this.rec.onerror = () => go();
    });
    // (its first picture comes a moment after it is asked for: the words are timed from there)
    this.rec.onstart = () => {
      this.clock.start(performance.now());
      this.total = total - (performance.now() - since);
    };
    this.rec.start();
  }
  now() {
    return this.clock.at(performance.now());
  }
  pause() {
    try {
      if (this.rec.state === "recording") this.rec.pause();
    } catch {
      /* it films on: the pause is in it */
      return;
    }
    this.clock.stop(performance.now());
  }
  resume() {
    try {
      if (this.rec.state === "paused") this.rec.resume();
    } catch {
      return;
    }
    if (this.rec.state === "recording") this.clock.start(performance.now());
  }
  /** `ended`: nothing more is wanted of the camera (the film itself takes a moment longer). */
  async stop(ended?: () => void): Promise<Film | null> {
    const ms = this.now();
    this.clock.stop(performance.now());
    try {
      if (this.rec.state !== "inactive") this.rec.stop();
    } catch {
      /* it had stopped by itself: what it has is kept */
    }
    await Promise.race([this.done, new Promise((r) => window.setTimeout(r, 4000))]);
    ended?.();
    const blob = new Blob(this.chunks, { type: this.type.split(";")[0] });
    if (ms < 1000) return null;
    if (blob.size < EMPTY) {
      trouble(`an empty film, ${blob.size} bytes of ${this.type}`);
      return null;
    }
    const over = Math.min(this.over, ms);
    this.script.end(null, over);
    const url = URL.createObjectURL(blob);
    const seen = (await lookAt(url)) ?? { w: 720, h: 1280, ms: null };
    // (a busy phone hears that it films a moment after it began to: the film is that much longer than our
    // clock says, all of it at the start, and the words are put back by as much)
    const lead = seen.ms === null ? 0 : Math.max(0, Math.min(2000, seen.ms - ms));
    const shots = this.script.shots.map((s, i) => ({ ...s, from: i ? s.from + lead : s.from, to: Math.min(s.to, ms) + lead }));
    return { id: this.id, who: this.who, blob, url, ms: ms + lead, over: over + lead, total: this.total + lead, turn: turnOf(this.turn, seen), w: seen.w, h: seen.h, shots };
  }
}

export type FilmState = /** it can't, here */ "none" | "off" | "asking" | "on" | "denied";
export type Filming = ReturnType<typeof useFilm>;

/** Films, on this phone, while the page is open: off until somebody turns it on. */
export function useFilm() {
  const [state, setState] = useState<FilmState>(() => (canFilm() ? "off" : "none"));
  const [films, setFilms] = useState<Record<string, Film>>({});
  /** a turn whose film is being put away */
  const [cutting, setCutting] = useState<string | null>(null);
  /** the camera is running, now */
  const [rolling, setRolling] = useState(false);
  /** a turn that was to be filmed, and wasn't (the camera was busy, or gave nothing) */
  const [lost, setLost] = useState<string | null>(null);
  const on = useRef(false);
  const live = useRef(true);
  /** what this phone records, once it has been seen to */
  const type = useRef<string | null>(null);
  /** the camera, open or on its way */
  const camera = useRef<Promise<MediaStream | null> | null>(null);
  /** the camera as it is asked for the first time */
  const opening = useRef<Promise<MediaStream | null> | null>(null);
  const reel = useRef<Reel | null>(null);
  /** this turn's words before the camera was ready */
  const early = useRef<{ id: string; word: T | null } | null>(null);
  const kept = useRef(films);
  kept.current = films;

  const shut = useCallback(() => {
    const c = camera.current;
    camera.current = null;
    if (c) void c.then(closeCamera);
  }, []);

  /** Ask now, while whoever tapped is looking: not once the phone is on a forehead. */
  const turnOn = useCallback(async () => {
    if (on.current || opening.current) return;
    setState("asking");
    const mine = openCamera().then(async (stream) => {
      type.current ??= await whatRecords(stream);
      return stream;
    });
    opening.current = mine.catch(noCamera);
    const stream = await opening.current;
    // (a turn that didn't wait for this has it already)
    const taken = camera.current === opening.current;
    opening.current = null;
    on.current = !!stream;
    if (stream && !taken) closeCamera(stream);
    if (!stream) setRecording(false);
    if (live.current) setState(stream ? "on" : "denied");
  }, []);
  const turnOff = useCallback(() => {
    on.current = false;
    shut();
    setState(canFilm() ? "off" : "none");
  }, [shut]);

  /** The phone is on its way up: open the camera, so it is ready when the words are. */
  const arm = useCallback(() => {
    if (camera.current) return;
    if (opening.current) return void (camera.current = opening.current);
    if (!on.current) return;
    camera.current = openCamera().catch((e) => {
      setRecording(false);
      return noCamera(e);
    });
  }, []);

  const roll = useCallback((o: { id: string; who: string; total: number; turn: Turn; word: T | null }) => {
    if (!camera.current) return;
    setLost(null);
    early.current = { id: o.id, word: o.word };
    const since = performance.now();
    const mine = camera.current;
    void mine.then((stream) => {
      // (the turn was left, or is over, before the camera opened)
      if (!stream || camera.current !== mine || early.current?.id !== o.id) return;
      try {
        const r = new Reel(stream, type.current ?? filmTypes()[0], o.id, o.who, o.total, since, o.turn);
        if (early.current.word) r.script.word(early.current.word, 0);
        reel.current = r;
        setRolling(true);
      } catch (e) {
        reel.current = null;
        trouble("the film didn't start", e);
      }
      early.current = null;
    });
  }, []);
  const word = useCallback((w: T) => {
    if (reel.current) reel.current.script.word(w, reel.current.now());
    else if (early.current) early.current.word = w;
  }, []);
  const answer = useCallback((ok: boolean) => {
    const r = reel.current;
    if (r) r.script.answer(ok, r.now());
  }, []);
  const pause = useCallback(() => reel.current?.pause(), []);
  const resume = useCallback(() => reel.current?.resume(), []);
  /** The gong: the last word is over, and a moment more is filmed (their faces). */
  const timeUp = useCallback(() => {
    const r = reel.current;
    early.current = null;
    if (!r) return;
    r.resume();
    r.over = r.now();
    r.script.end(null, r.over);
  }, []);
  /** The turn is done: the film is kept, and the camera goes off. */
  const cut = useCallback(async (id: string) => {
    const r = reel.current;
    setRolling(false);
    reel.current = null;
    early.current = null;
    if (r) setCutting(r.id);
    // (the camera goes off as soon as it has given everything, so the next turn may have it)
    const film = r ? await r.stop(shut) : (shut(), null);
    if (!live.current) return void (film && URL.revokeObjectURL(film.url));
    setCutting(null);
    if (!film) return void (on.current && setLost(id));
    setFilms((all) => {
      if (all[film.id]) URL.revokeObjectURL(all[film.id].url);
      return { ...all, [film.id]: film };
    });
  }, [shut]);
  /** The turn was left half way: nothing is kept of it. */
  const cancel = useCallback(() => {
    const r = reel.current;
    setRolling(false);
    reel.current = null;
    early.current = null;
    if (r) void r.stop().then((f) => f && URL.revokeObjectURL(f.url));
    shut();
  }, [shut]);
  const drop = useCallback((id?: string) => {
    setFilms((all) => {
      for (const f of Object.values(all)) if (!id || f.id === id) URL.revokeObjectURL(f.url);
      if (!id) return {};
      const { [id]: _, ...rest } = all;
      return rest;
    });
  }, []);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      const r = reel.current;
      reel.current = null;
      early.current = null;
      if (r) void r.stop().then((f) => f && URL.revokeObjectURL(f.url));
      shut();
      Object.values(kept.current).forEach((f) => URL.revokeObjectURL(f.url));
    };
  }, [shut]);

  return useMemo(() => ({ state, films, cutting, rolling, lost, turnOn, turnOff, arm, roll, word, answer, pause, resume, timeUp, cut, cancel, drop }), [state, films, cutting, rolling, lost, turnOn, turnOff, arm, roll, word, answer, pause, resume, timeUp, cut, cancel, drop]);
}
