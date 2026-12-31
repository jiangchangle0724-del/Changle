/**
 * Real-song previews for Name That Tune: 30-second clips streamed from Apple's preview server,
 * decoded into the app's own audio graph so every phone can start the same second of the same
 * song at the same moment (and the buzzer's sound ducks the music like any other cue). If a
 * phone can't decode the clip, a plain audio element plays it instead.
 */
import { bus, ctxTimeAt, isHushed, type Bus } from "./audio/engine";

/**
 * A decoded preview is ~11 MB of samples, and a phone tab that holds too many is closed by the phone:
 * keep the one playing and the next one. Whichever was asked for longest ago goes first, so the song
 * about to play is never dropped for the one after it (and then fetched and decoded all over again).
 */
const KEEP = 2;
const loads = new Map<string, Promise<AudioBuffer | null>>();
/** previews Apple's server says it no longer has */
const dead = new Set<string>();
export const isDead = (url: string) => dead.has(url);
/** previews this phone asked for twice and never got, and how many of those in a row */
const lost = new Set<string>();
let row = 0;
export const isLost = (url: string) => lost.has(url);
/** One song that doesn't come is that song. Two in a row is the connection. */
export const cutOff = () => row >= 2;

function decode(c: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    // older Safari only has the callback form
    const p = c.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
    if (p && typeof p.then === "function") p.then(resolve, reject);
  });
}

/** Decoded, or an error if that takes for ever. (The clock is stopped after it: one left running keeps the song alive) */
function opened(c: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  let id = 0;
  const never = new Promise<never>((_, no) => (id = window.setTimeout(() => no(new Error("it won't open")), OPENS)));
  return Promise.race([decode(c, data), never]).finally(() => window.clearTimeout(id));
}

/** nothing at all comes for this long: it's stuck (ms). The browser would wait a minute, and the table with it */
const STUCK = 6000;
/** a phone opens a song in a tenth of a second: one that takes this long never will (ms) */
const OPENS = 15_000;

/** the server's answer, when that isn't a song */
class Answer extends Error {
  constructor(readonly status: number) {
    super(String(status));
  }
}

/** The whole of it, however slowly it comes. An error when there's no connection, or one that has gone quiet. */
async function bytesOf(url: string): Promise<ArrayBuffer> {
  const quiet = new AbortController();
  let id = 0;
  const heard = () => {
    window.clearTimeout(id);
    id = window.setTimeout(() => quiet.abort(), STUCK);
  };
  heard();
  try {
    const r = await fetch(url, { mode: "cors", credentials: "omit", signal: quiet.signal });
    if (!r.ok) throw new Answer(r.status);
    if (!r.body) return await r.arrayBuffer();
    const from = r.body.getReader();
    const all: BlobPart[] = [];
    for (let bit = await from.read(); !bit.done; bit = await from.read()) {
      heard();
      all.push(bit.value);
    }
    return await new Blob(all).arrayBuffer();
  } finally {
    window.clearTimeout(id);
  }
}

/** Fetch and decode a preview (once per URL). Resolves null when it can't be played this way. */
export function loadPreview(url: string): Promise<AudioBuffer | null> {
  let p = loads.get(url);
  if (p) {
    // asked for again: now the most recent
    loads.delete(url);
    loads.set(url, p);
    return p;
  }
  p = (async () => {
    // (with the table's sound on the big screen this phone plays none of it, but it may still have to look into it: the
    // host's finds where a song's one second is. A context that never sounds opens it as well)
    const c = bus()?.c ?? (isHushed() && typeof OfflineAudioContext === "function" ? new OfflineAudioContext(2, 1, 44_100) : null);
    if (!c) return null;
    // (a phone between two cell towers: once more, a moment later)
    const data = await bytesOf(url)
      .catch((e: unknown) => {
        if (e instanceof Answer) throw e;
        return new Promise((go) => setTimeout(go, 700)).then(() => bytesOf(url));
      })
      .catch((e: unknown) => {
        if (e instanceof Answer) {
          row = 0;
          if (e.status === 403 || e.status === 404 || e.status === 410) dead.add(url);
        } else {
          lost.add(url);
          row++;
        }
        throw e;
      });
    lost.delete(url);
    row = 0;
    return await opened(c, data);
  })().catch(() => null);
  loads.set(url, p);
  // one that didn't work isn't kept: asked for again, it's tried again
  const mine = p;
  void mine.then((buf) => !buf && loads.get(url) === mine && loads.delete(url));
  while (loads.size > KEEP) loads.delete(loads.keys().next().value as string);
  return p;
}

/** Let go of the decoded previews (the game is over, or switched to melodies). */
export function forgetPreviews() {
  loads.clear();
}

/** `brake`: a hand on the record. The pitch falls away as it stops, instead of a plain fade. */
export type PreviewHandle = { stop: (fade?: number, brake?: boolean) => void };

/** Every song runs through one gate on its way to the music bus, and a meter listens there: the record
 *  player's lights read it (songMeter). */
const gates = new WeakMap<BaseAudioContext, { gate: GainNode; meter: AnalyserNode }>();
function songGate(b: Bus) {
  let g = gates.get(b.c);
  if (!g) {
    const gate = b.c.createGain();
    const meter = b.c.createAnalyser();
    meter.fftSize = 1024;
    meter.smoothingTimeConstant = 0.72;
    gate.connect(b.music);
    gate.connect(meter);
    g = { gate, meter };
    gates.set(b.c, g);
  }
  return g;
}
/** What the songs sound like now, or null where this phone has no sound. */
export function songMeter(): AnalyserNode | null {
  const b = bus();
  return b ? songGate(b).meter : null;
}

/**
 * Play a decoded preview from `offset` seconds, now or at a moment on the performance clock.
 * Starting late skips ahead, so a phone that loaded slowly joins at the right spot. With `seconds`
 * it fades out over the last `fadeOut` seconds (0.8 by default; a one-second snippet wants less).
 * `wind`: the record picks up speed over that many seconds, and is where it should be once it's there
 * (so phones that let go of it together stay together).
 */
export function playPreview(buf: AudioBuffer, opts: { startPerf?: number; offset?: number; seconds?: number; volume?: number; fadeIn?: number; fadeOut?: number; wind?: number } = {}): PreviewHandle | null {
  const b = bus();
  if (!b) return null;
  const c = b.c;
  const now = c.currentTime;
  let at = opts.startPerf !== undefined ? ctxTimeAt(b, opts.startPerf) : now + 0.03;
  let offset = Math.max(0, opts.offset ?? 0);
  // a start time that isn't a number would make the browser throw (and take the screen with it)
  if (!Number.isFinite(at)) at = now + 0.03;
  if (!Number.isFinite(offset)) offset = 0;
  if (at < now + 0.03) {
    offset += now + 0.03 - at;
    at = now + 0.03;
  }
  if (offset >= buf.duration - 0.25) return null;
  const src = c.createBufferSource();
  const g = c.createGain();
  const vol = opts.volume ?? 0.6;
  const fade = opts.fadeIn ?? 0.05;
  const end = Math.min(buf.duration - offset, opts.seconds ?? Infinity);
  try {
    src.buffer = buf;
    src.connect(g).connect(songGate(b).gate);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + fade);
    if (Number.isFinite(end)) {
      g.gain.setValueAtTime(vol, at + Math.max(fade, end - (opts.fadeOut ?? 0.8)));
      g.gain.linearRampToValueAtTime(0, at + end);
    }
    const wind = opts.wind ?? 0;
    if (wind > 0) {
      const slow = 0.25;
      src.playbackRate.setValueAtTime(slow, at);
      src.playbackRate.linearRampToValueAtTime(1, at + wind);
      offset = Math.min(buf.duration - 0.3, offset + (wind * (1 - slow)) / 2);
    }
    src.start(at, offset);
    if (Number.isFinite(end)) src.stop(at + end + 0.05);
  } catch {
    // this phone's audio said no: the round goes on without the song instead of the screen going blank
    src.disconnect();
    g.disconnect();
    return null;
  }
  let stopped = false;
  return {
    stop(f = 0.15, brake = false) {
      if (stopped) return;
      stopped = true;
      try {
        const t = c.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        if (brake) {
          src.playbackRate.cancelScheduledValues(t);
          src.playbackRate.setValueAtTime(1, t);
          src.playbackRate.linearRampToValueAtTime(0.05, t + f);
          g.gain.setValueAtTime(g.gain.value, t + f * 0.55);
        }
        g.gain.linearRampToValueAtTime(0, t + f);
        src.stop(t + f + 0.05);
      } catch {
        /* already done */
      }
      window.setTimeout(() => g.disconnect(), (f + 0.3) * 1000);
    },
  };
}

/** The fallback: a plain audio element, started `delayMs` from now at `offset` seconds. */
export function playElement(url: string, opts: { offset?: number; delayMs?: number; seconds?: number; volume?: number } = {}): PreviewHandle {
  if (isHushed()) return { stop() {} };
  const el = new Audio();
  el.preload = "auto";
  el.src = url;
  el.volume = Math.min(1, opts.volume ?? 0.8);
  let stopped = false;
  let timer = 0;
  let stopTimer = 0;
  const begin = () => {
    if (stopped) return;
    try {
      el.currentTime = Math.max(0, opts.offset ?? 0) + Math.max(0, -(opts.delayMs ?? 0)) / 1000;
    } catch {
      /* not seekable yet: start from where it is */
    }
    void el.play().catch(() => {});
    if (opts.seconds) stopTimer = window.setTimeout(() => el.pause(), opts.seconds * 1000);
  };
  timer = window.setTimeout(begin, Math.max(0, opts.delayMs ?? 0));
  return {
    stop() {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(stopTimer);
      el.pause();
      el.removeAttribute("src");
      el.load();
    },
  };
}

/** Songs this phone has played lately, so the next game picks new ones. */
const HEARD_KEY = "lazysusan.tune.heard";
const HEARD_KEEP = 400;

export function heardSongs(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(HEARD_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => Number.isSafeInteger(x)).slice(-HEARD_KEEP) : [];
  } catch {
    return [];
  }
}

export function rememberSong(id: number) {
  try {
    const list = heardSongs().filter((x) => x !== id);
    list.push(id);
    localStorage.setItem(HEARD_KEY, JSON.stringify(list.slice(-HEARD_KEEP)));
  } catch {
    /* private mode: fine */
  }
}
