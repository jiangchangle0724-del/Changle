import { setRecording } from "../../lib/audio/core";

/**
 * 朗读, 「手机听着走」: the phone's ear while someone reads out loud to it.
 *
 * Where the browser has speech recognition (Safari, Chrome), it's the phone's own that listens, and only
 * the words it heard come here (follow.ts finds them in the text). Where it hasn't (WeChat, a page kept on
 * the home screen, a phone with dictation off), the microphone only says whether there's a voice: the words
 * move on while there is, and wait when there isn't. Nothing is recorded or sent anywhere by us either way.
 *
 * One ear for the page, because it has to be opened inside a tap: 「准备好了，开始读！」, before the reading's
 * own page is up. It keeps itself open: a phone ends every session after a minute or a silence, and an
 * iPhone's sometimes goes deaf without saying so (WebKit bug 321436).
 *
 * And a phone may never answer at all (Steve on Dec 24: 「开了麦克风之后直接卡住了」, his iPhone, from the home
 * screen): nothing on the page waits for it. Until it has opened the words are read by hand (along.ts), and an
 * ear that hasn't opened by OPEN_MS is given up.
 */
type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Recogniser = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: Heard) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start(): void;
  abort(): void;
};

const wechat = () => /MicroMessenger/i.test(navigator.userAgent);
/** Opened from an iPhone's home screen: the recogniser is there, and never starts (WebKit bug 225298). */
const homeScreen = () => (navigator as { standalone?: boolean }).standalone === true;
const recogniser = (): (new () => Recogniser) | null => {
  if (typeof window === "undefined" || wechat() || homeScreen()) return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** What this phone can do: follow the words, follow a voice, or neither. */
export function hearing(): "words" | "voice" | null {
  if (typeof window === "undefined") return null;
  if (recogniser()) return "words";
  return typeof navigator.mediaDevices?.getUserMedia === "function" && "AudioContext" in window ? "voice" : null;
}

/**
 * What moves the words: the reader's own finger, their voice, or nothing but the clock. By hand until this phone
 * says otherwise (Steve on Dec 24: 「设置一个不用麦克风的选项玩家可以手动滑着自己读」): it can't fail, asks for nothing,
 * and leaves the phone free to play the reading's music.
 */
export type ReadWay = "hand" | "listen" | "glide";
const KEPT = "dm-read-way";
export const readWay = (): ReadWay => {
  try {
    const w = localStorage.getItem(KEPT);
    return w === "listen" || w === "glide" ? w : "hand";
  } catch {
    return "hand";
  }
};
export const keepWay = (w: ReadWay) => {
  try {
    localStorage.setItem(KEPT, w);
  } catch {
    /* not kept */
  }
};

/**
 * `off`: closed. `asking`: the phone is asking whether it may, or hasn't answered yet. `words`, `voice`: open, and
 * what it follows. `refused`: the reader said no, or there is no microphone to be had.
 */
export type EarState = "off" | "asking" | "words" | "voice" | "refused";

type Watcher = { state?: (s: EarState) => void; words?: (text: string, fresh: boolean) => void };

/** No word for this long, and it is opened again: it may have gone deaf. */
const DEAF_MS = 9000;
/** Not a sign of it for this long since it was asked for (two questions to say yes to, on an iPhone): given up. */
const OPEN_MS = 20_000;
/** Before that, for this long it's only the phone asking; after it, it's late, and the page says so. */
const LATE_MS = 3500;

class Ear {
  state: EarState = "off";
  /** a voice is heard right now (`voice`), or words came a moment ago (`words`) */
  get speaking(): boolean {
    return this.state === "voice" ? performance.now() - this.loudAt < 260 : performance.now() - this.wordAt < 900;
  }
  /** how loud, 0 to 1, for the bars on the button (`words` has no level of its own: they move with the words) */
  level = 0;
  private wanted = false;
  private zh = true;
  private rec: Recogniser | null = null;
  private stream: MediaStream | null = null;
  private room: AudioContext | null = null;
  private meter = 0;
  private dog = 0;
  private again = 0;
  private late = 0;
  private askedAt = 0;
  /** which opening this is: a phone that says yes to one given up long ago is told no, thank you */
  private turn = 0;
  private startedAt = 0;
  private wordAt = -1e9;
  private loudAt = -1e9;
  private quick = 0;
  private fresh = true;
  private watchers = new Set<Watcher>();

  watch(w: Watcher): () => void {
    this.watchers.add(w);
    return () => void this.watchers.delete(w);
  }
  private say(s: EarState) {
    if (s === this.state) return;
    this.state = s;
    this.watchers.forEach((w) => w.state?.(s));
  }

  /** Open it. From inside a tap, the first time. */
  open(zh: boolean) {
    if (this.wanted && this.zh === zh && this.state !== "refused") return;
    this.shut(false);
    this.zh = zh;
    this.wanted = true;
    this.quick = 0;
    setRecording(true);
    this.askedAt = performance.now();
    this.late = window.setTimeout(() => this.state === "asking" && this.refuse(), OPEN_MS);
    this.say("asking");
    if (recogniser()) this.listen();
    else void this.measure();
  }
  /** It was asked for a while ago, and there's still no sign of it. */
  get slow(): boolean {
    return this.state === "asking" && performance.now() - this.askedAt > LATE_MS;
  }

  /** Closed, and the phone's sound is the page's again. */
  close() {
    if (!this.wanted && this.state === "off") return;
    this.shut(true);
    this.say("off");
  }

  private shut(over: boolean) {
    this.wanted = false;
    this.turn++;
    window.clearInterval(this.dog);
    window.clearTimeout(this.again);
    window.clearTimeout(this.late);
    window.clearInterval(this.meter);
    const r = this.rec;
    this.rec = null;
    if (r) {
      r.onend = r.onerror = r.onresult = r.onstart = null;
      try {
        r.abort();
      } catch {
        /* not started yet */
      }
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.room?.close().catch(() => {});
    this.room = null;
    this.level = 0;
    if (over) setRecording(false);
  }

  /* ---------- the phone's speech recognition ---------- */

  private listen() {
    const R = recogniser();
    if (!R || !this.wanted) return;
    const r = new R();
    this.rec = r;
    this.fresh = true;
    r.lang = this.zh ? "zh-CN" : "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = () => {
      if (this.rec === r) this.say("words");
    };
    r.onresult = (e) => {
      if (this.rec !== r) return;
      this.say("words");
      this.wordAt = performance.now();
      this.quick = 0;
      this.level = 0.5 + Math.random() * 0.5;
      const text = Array.from({ length: e.results.length }, (_, i) => e.results[i][0]?.transcript ?? "").join(this.zh ? "" : " ");
      const fresh = this.fresh;
      this.fresh = false;
      this.watchers.forEach((w) => w.words?.(text, fresh));
    };
    r.onerror = (e) => {
      if (this.rec !== r) return;
      // said no, or the phone's dictation is off (then the microphone alone may still do)
      if (e.error === "not-allowed") this.give(true);
      else if (e.error === "service-not-allowed" || e.error === "language-not-supported" || e.error === "audio-capture") this.give(false);
      else if (e.error === "network" && ++this.quick > 2) this.give(false);
    };
    r.onend = () => {
      if (this.rec !== r || !this.wanted) return;
      // over as soon as it began, again and again: it isn't going to work here
      if (performance.now() - this.startedAt < 500 && ++this.quick > 3) return this.give(false);
      this.again = window.setTimeout(() => this.listen(), 90);
    };
    this.startedAt = performance.now();
    try {
      r.start();
    } catch {
      this.again = window.setTimeout(() => this.listen(), 400);
      return;
    }
    window.clearInterval(this.dog);
    this.dog = window.setInterval(() => {
      if (this.state !== "words" || this.rec !== r) return;
      const quiet = performance.now() - Math.max(this.wordAt, this.startedAt);
      this.level *= 0.5;
      if (quiet < DEAF_MS) return;
      // (`onend` opens a new one)
      try {
        r.abort();
      } catch {
        this.listen();
      }
    }, 300);
  }

  /** The words can't be had: the voice alone, or (`no`: the reader said no) nothing. */
  private give(no: boolean) {
    window.clearInterval(this.dog);
    const r = this.rec;
    this.rec = null;
    if (r) r.onend = r.onerror = r.onresult = r.onstart = null;
    if (no) return this.refuse();
    void this.measure();
  }
  private refuse() {
    this.shut(true);
    this.say("refused");
  }

  /* ---------- only whether there's a voice ---------- */

  private async measure() {
    const { turn } = this;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!this.wanted || turn !== this.turn) return stream.getTracks().forEach((t) => t.stop());
      this.stream = stream;
      const room = new AudioContext();
      this.room = room;
      void room.resume().catch(() => {});
      const eye = room.createAnalyser();
      eye.fftSize = 1024;
      room.createMediaStreamSource(stream).connect(eye);
      const buf = new Float32Array(eye.fftSize);
      // the room's own noise, learned as it goes: a voice is well above it
      let floor = 0.006;
      this.meter = window.setInterval(() => {
        eye.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const x of buf) sum += x * x;
        const loud = Math.sqrt(sum / buf.length);
        floor = loud < floor ? floor * 0.9 + loud * 0.1 : floor * 0.998 + Math.min(loud, 0.05) * 0.002;
        this.level = Math.min(1, loud * 9);
        if (loud > Math.max(0.011, floor * 2.6)) this.loudAt = performance.now();
      }, 50);
      this.say("voice");
    } catch {
      if (turn === this.turn) this.refuse();
    }
  }
}

export const ear = new Ear();
if (import.meta.env?.DEV && typeof window !== "undefined") (window as unknown as { __ear?: Ear }).__ear = ear;
