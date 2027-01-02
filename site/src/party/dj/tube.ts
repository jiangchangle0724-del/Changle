/**
 * 打碟 · DJ Booth: the big screen's YouTube player for 真歌时间 (Steve on Nov 2: whole real songs, in
 * YouTube's own player, never downloaded or mixed). One player for the page, made the first time a
 * song from YouTube is up next and kept for the night. While the DJ plays, the song up next is
 * loaded in it, in sight in a corner of the TV, and its start buffered (played muted until its own
 * picture moves, then held at 0:00 with its sound back on), so that on the drop's bar it starts at
 * once (Steve on Nov 4: the video took seconds to load after the drop, and the two didn't meet).
 *
 * What a browser allows decides the rest. Chrome lets a video start with sound once the page has
 * had a tap (the speaker's start tap). Safari, and every browser on an iPhone or iPad, wants one tap
 * on the video itself first; after that the same player can start songs by itself all night. Until
 * a song is heard, the DJ plays on: a song that can't start by itself asks for a tap instead of
 * leaving the room silent. TubePlayer.tsx shows it and tells the speaker when to give way.
 *
 * One song after another (Steve on Dec 24: "我要每首歌结束后就自动放下一首歌，不需要停顿"): the moment a video ends
 * it goes straight on with the one up next, its sound on from its first moment, without waiting to hear it
 * from the room (`next`, `straightOn`): what's left between them is YouTube's own second or so of loading.
 *
 * The player's calls are messages to another page and answer late, so this doesn't trust them: it
 * looks at the player every tenth of a second and moves on from what it sees.
 */

/** The player as YouTube's IFrame API makes it (the parts used here). */
export type YtPlayer = {
  playVideo(): void;
  /** paused after it, whatever it was doing, a cover too (YouTube's words) */
  pauseVideo(): void;
  /** plays from there, unless it was paused: a cover too (YouTube's words), so never on one that waits for its tap */
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  cueVideoById(id: string, startSeconds?: number): void;
  loadVideoById(id: string | { videoId: string; startSeconds?: number }): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration?(): number;
  /** the video its words are about (its address) */
  getVideoUrl?(): string;
  destroy(): void;
};
type YtEvents = {
  onReady?: (e: { target: YtPlayer }) => void;
  onStateChange?: (e: { data: number }) => void;
  onError?: (e: { data: number }) => void;
  onAutoplayBlocked?: () => void;
};
type YtApi = {
  Player: new (el: HTMLElement, o: { host: string; videoId: string; width: string; height: string; playerVars: Record<string, number | string>; events: YtEvents }) => YtPlayer;
};

/** The player's states. */
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
const CUED = 5;

let api: Promise<YtApi> | null = null;
/** YouTube's IFrame API, loaded once: early, as soon as a song from YouTube is asked for. */
export function loadYt(): Promise<YtApi> {
  const w = window as unknown as { YT?: YtApi & { Player?: unknown }; onYouTubeIframeAPIReady?: () => void };
  api ??= new Promise<YtApi>((ok, no) => {
    if (w.YT?.Player) return ok(w.YT);
    const before = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      before?.();
      ok(w.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = null;
      no(new Error("YouTube's player didn't load"));
    };
    document.head.appendChild(s);
  });
  return api;
}

/**
 * Safari, or any browser on an iPhone or iPad: a video with sound starts only from a tap on it (the
 * first time; the same player can start later ones by itself).
 */
export function tapFirst(): boolean {
  const w = window as unknown as { __tubeTapFirst?: boolean };
  if (typeof w.__tubeTapFirst === "boolean") return w.__tubeTapFirst;
  const ua = navigator.userAgent;
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//.test(ua);
  return ios() || safari;
}

/** An iPhone or iPad, in any browser (an iPad says it's a Mac, with a touch screen). (The unit tests ask for it: `__tubeIos`.) */
function ios(): boolean {
  const w = window as unknown as { __tubeIos?: boolean };
  if (typeof w.__tubeIos === "boolean") return w.__tubeIos;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Whether this iPhone or iPad stopped a night's first song not long ago, for want of a tap (`now`: it just did). */
function stopsToday(now = false): boolean {
  try {
    if (now) localStorage.setItem(STOPS_KEY, String(Date.now()));
    return Date.now() - Number(localStorage.getItem(STOPS_KEY) ?? 0) < STOPS_FOR_MS;
  } catch {
    return false;
  }
}

/** YouTube's errors that mean this video won't play here whatever we do: a bad id (2), removed or
 *  private (100), its owner doesn't allow it outside YouTube (101, 150). */
const FOR_GOOD = new Set([2, 100, 101, 150]);
/** the ones of a video it keeps to its own site (its owner's wish, or it's for signed-in adults) */
const THERE = new Set([101, 150]);

/** What the player is doing, for the screen. */
export type TubeStatus =
  /** nothing to do */
  | "idle"
  /** YouTube's player is still being made */
  | "loading"
  /** loading its start (played muted, out of earshot) */
  | "buffering"
  /** YouTube plays an ad first (muted while the DJ plays) */
  | "ad"
  /** held at its start with its sound on: it starts at once */
  | "ready"
  /** asked to play, not heard yet */
  | "starting"
  /** the song is heard */
  | "playing"
  /** the browser wants a tap on the video before it plays with sound */
  | "tap"
  /** the room paused it (暂停 on a phone): held where it is */
  | "paused"
  /** asked to play, and the line's slow: it goes on trying by itself, the DJ plays on till it's heard */
  | "slow"
  /** YouTube couldn't be reached: tried again by itself every so often; it doesn't ban the video. */
  | "offline"
  /** YouTube won't play this video here */
  | "bad";

type Step =
  | "none"
  /** the video asked for: wait till the player has it */
  | "cue"
  /** playing muted till its own picture moves (an ad may come first) */
  | "buffer"
  /** paused and back at its start: wait till the player says so */
  | "hold"
  /** buffered at its start, paused, sound on */
  | "ready"
  /** the song's moment is coming (a timer) */
  | "wait"
  /** a drop may come into it (nobody's pressed in time yet): playing muted from just before the bar */
  | "roll"
  /** the word came while it rolled: its sound comes on on the bar (a timer) */
  | "rolled"
  /** asked to play (with sound, or muted till its own picture moves: from cold) */
  | "start"
  /** playing with sound */
  | "on"
  /** the browser wants a tap */
  | "tap"
  /** the room paused it: held where it is till 播放 */
  | "paused";

type Hooks = {
  /** the server's clock, ms */
  now(): number;
  /** what it's doing, and whether a song may start by itself (Safari's one tap done) */
  status(s: TubeStatus, armed: boolean): void;
  /** a start is set for `when` (performance.now() time), the video ready and allowed to start by
   *  itself: the DJ lets go then, on the drop's bar (said again if the moment moves) */
  timed(video: string, when: number): void;
  /** the song is heard (playing, with sound): the DJ gives way now if it hasn't already */
  playing(video: string): void;
  /** it couldn't start by itself (the browser wants a tap on the video): the DJ plays on */
  blocked(video: string): void;
  /** songs have been heard here tonight, and the browser wants a tap all the same: what it did */
  again?(why: string): void;
  /** nothing's come of it yet, the line's slow: the DJ plays on till it's heard */
  slow?(video: string): void;
  ended(video: string): void;
  /** `video` just ended: the one to go straight on with (null: the room says what's next) */
  next(video: string): string | null;
  /** YouTube won't play it here; `there`: on its own site or in its app it does (out.ts) */
  bad(video: string, there: boolean): void;
  /** someone at this screen paused YouTube's own player, or played it on (a click on the video, a key): the room does the same */
  hand(on: boolean, video: string): void;
};

/** How long a ready video takes to play once asked, at first (then learned: the middle of the last
 *  few), and the most it's taken to be. */
const LEAD_MS = 200;
const LEAD_MAX = 900;
/**
 * A ready video starts rolling (muted) this much more ahead of its moment than it takes to play, so
 * it's surely playing by then; its sound comes on on the moment (a tenth of a second or so of the
 * song's very start goes by unheard). How fast a video starts varies; turning its sound on doesn't.
 */
const ROLL_MS = 120;
/** The player says where it is a little late (a few times a second): its start is the earliest of this many ms of its words. */
const STARTS_MS = 2500;
/** Stopped this long in the middle of a song by someone at the screen (a jump stops it for a moment): the room's paused too. Said again as often as this till the room has it. */
const HAND_MS = 700;
const HAND_AGAIN_MS = 2000;
/** A click on the video reaches this page as its focus gone into YouTube's (`touched`), about when it stops. Later than this after it stopped, it's a click on a video that stands still: to play it. */
const TOUCH_MS = 1500;
const TOUCH_LATE_MS = 150;
/**
 * Heard for the first time, and stopped this soon after with nobody's hand on it: it only seemed to play. The browser stopped it
 * as its sound came on, and the player's word of that came late (a slow iPad: a black picture, and then the room on 暂停).
 */
const FIRST_MS = 2500;
/**
 * Stopped with nobody's hand on it (Steve on Dec 24: "为什么放一会会自动停下来": a phone's call or its screen
 * locked, another app's sound, a browser saving power): it's asked to play on, as often as this.
 */
const ON_AGAIN_MS = 1000;
/**
 * Stopped again this soon after it was played on: it's meant (a remote's or a headset's pause, which no page is told of). An
 * iPhone or iPad shows a finger on the video, and stops videos for reasons of its own: there it's played on twice first.
 */
const MEANT_MS = 6000;
const MEANT_AFTER = 1;
const MEANT_AFTER_IOS = 2;
/** A finger or a click on the video, and it plays this soon after: theirs. */
const PRESS_MS = 2500;
/** The room's 暂停 this soon after it was told of a stop here is its answer to that. */
const ANSWER_MS = 3000;
/** It plays though the room has it paused: a finger did it, and this long is enough to be sure of it; nobody did, and it's held again after this long (its words come late). */
const GOES_ON_MS = 300;
const STILL_ON_MS = 1000;
/** A tap on a video that waits for one, and it still doesn't play after this long: asked to, which the tap has allowed. */
const NUDGE_MS = 700;
/** An iPhone or iPad that stopped a night's first song today would stop the next one too: it isn't tried again for this long (the cover to tap comes at once). */
const STOPS_KEY = "changle.dj.tap";
const STOPS_FOR_MS = 12 * 3600_000;
/** It won't play on for this long: the room's paused after all. A browser that wants a tap says so soon; elsewhere it may be an ad, which takes its time. */
const GIVE_UP_MS = 6000;
const GIVE_UP_AD_MS = 45_000;
/** Going straight on with its sound up: no time passing for this long is an ad, muted till it's over. */
const AD_MS = 700;
/** The night's first start in Safari, and nothing seen: it wants its tap. (Stopped again as its sound came on, in any browser: sooner said) */
const BLOCKED_MS = 2500;
const STOPPED_MS = 900;
/**
 * Once a song's been heard from this player it may start the next by itself (and in any browser but Safari from the first on): nothing seen for a while
 * is a slow line then, not a browser that wants a tap. Only the browser's own no is: it says so, or it stops the video as its sound comes on. (Jan 1,
 * Steve after New Year's Eve, his iPad as the TV: "有个bug，放着放着他会要我再重新点一下屏幕": six seconds of a busy Wi-Fi were enough, and the whole night
 * after it waited for fingers.) The DJ's back after SLOW_MS; the song's asked for again, muted first, each time a while longer (longer still while it
 * says it's loading); after two of those the screen says YouTube can't be reached, and it's tried again by itself every so often.
 */
const SLOW_MS = 5000;
const ASK_AGAIN_MS = [12_000, 24_000, 30_000, 45_000, 60_000];
const LOADING_TIMES = 2.5;
const SAY_OFFLINE = 2;
const TRY_AGAIN_MS = [6000, 10_000, 20_000];
/**
 * Straight on with its sound up, and nothing seen for this long: once more, muted till its picture moves, as the night's
 * first song starts (a browser that lets this player play may still not have that; or the network's slow). Twice, or
 * the browser saying no itself: muted first from then on.
 */
const LOUD_MS = 3500;
/** No picture moving, nothing said, for this long in the middle of a song (its connection went, its player fell over): loaded again from where it was, this many times a song. */
const STUCK_MS = 45_000;
const STUCK_TIMES = 2;
/** A video put in starts loading within this long. */
const LOADS_MS = 8000;
/** Waiting for a tap, and its cover's gone (a stopped, black picture instead) with nobody's finger on it for this long: its cover again, this many times a song. */
const COVER_MS = 2500;
const COVER_TIMES = 5;

export class Tube {
  status: TubeStatus = "idle";
  /** a video has played with sound here, or this browser lets one start after the speaker's start tap */
  armed: boolean;
  /** a song's been heard from this very player: the next may start with its sound on by itself */
  private proved = false;
  /** when it was first heard, till that has held for a moment (FIRST_MS), 0 after */
  private firstAt = 0;
  /** this start was asked for with its sound up (`load`); and how often one of those didn't come (LOUD_MS) */
  private loudStart = false;
  private loudNo = 0;
  /** just loaded: the player's words come late, and may still be the video before's */
  private stale = false;
  /** someone tapped the video while it was held ready (Safari's one tap): it can start by itself now */
  tapped = false;
  /** how long a ready video takes to play once asked, ms (the middle of the last few starts) */
  lead = LEAD_MS;
  private took: number[] = [];
  /** when it was last asked to play (to learn how long that takes), 0 once learned */
  private askedAt = 0;
  private p: YtPlayer | null = null;
  private slot: HTMLElement | null = null;
  private making = false;
  /** the player has said it's ready */
  private live = false;
  /** the video in the player (or asked for) */
  private video = "";
  private step: Step = "none";
  /** when the step began (performance.now()) */
  private stepAt = 0;
  /** a song's moment: when it should be heard (performance.now()); and whether a song is going */
  private goAt = 0;
  private going = false;
  /** from cold: playing muted till its own picture moves (past any ad), then from its start with sound */
  private quiet = false;
  /** seconds into the song to pick up from (a page opened again mid-song) */
  private from = 0;
  /** playing with no time passing since (an ad, or a slow start) */
  private stillAt = 0;
  /** when a mute was first seen on a song meant to be heard */
  private mutedAt = 0;
  private blockedSaid = false;
  /** the browser has stopped one here, and none's been heard since: the next waits for its tap at once (`wait`) */
  private refused = false;
  /** it was heard before the room paused it (播放 carries it on from there, its sound on) */
  private wasOn = false;
  /** how loud a song plays here (100: whole) */
  private loud = 100;
  /** when the song playing would have started to be where it is now, by each of the player's last words (performance.now()) */
  private starts: { at: number; start: number }[] = [];
  /** where the player last said it was */
  private lastT = -1;
  /**
   * The player's last word that it moves, or stands still, when it came, and whether a finger did it (its own words: two looks a
   * tenth of a second apart miss a quick press on and off). A finger counts for one change: played on with it, and stopped a moment
   * later by the iPad itself, isn't stopped by that finger. `fingers`: the ones seen that no word has answered yet.
   */
  private moves = false;
  private turnAt = -Infinity;
  private byFinger = false;
  private fingers: number[] = [];
  /** what this page asked it to do itself, and till when that's what it does: that change is nobody's finger's */
  private asked: { moves: boolean; till: number } | null = null;
  private ours = false;
  /** since when it's paused though its song plays, and when the room was last told */
  private handAt = 0;
  private handSaid = 0;
  /** when the room was last told of a stop here, whatever's happened since */
  private toldAt = -Infinity;
  /** when a song the room had paused went on here with nobody's hand on it, and was held again */
  private heldAt = -Infinity;
  /** since when it plays though the room has it paused (0: it doesn't), and when the room was told to go on with it (0: it wasn't) */
  private onSince = 0;
  private onSaid = 0;
  /** 播放 after 暂停, and it isn't heard yet */
  private resuming = false;
  /** when someone here last clicked the video; when it was last asked to play on, and last did */
  private touchedAt = -Infinity;
  private onAgainAt = 0;
  private carriedAt = -Infinity;
  /** how often in a row it's been played on, each stop right after the last */
  private carried = 0;
  /** the room was paused for a stop nobody meant: seen again, it plays on */
  private lost = false;
  /** when its picture last moved in this song, and how often it's been loaded again */
  private movedAt = 0;
  private reloads = 0;
  private covers = 0;
  private timer = 0;
  private tick = 0;
  /** how often this song's been asked for and nothing came; how often in a row YouTube couldn't be reached, and the next try of it */
  private asks = 0;
  private downs = 0;
  private tryTimer = 0;
  /** stopped as its sound came on, and asked to go on once already */
  private nudged = false;
  private broken = new Set<string>();
  private there = new Set<string>();
  private retried = new Set<string>();
  private gone = false;

  constructor(private h: Hooks) {
    this.armed = !tapFirst();
    this.refused = ios() && stopsToday();
    document.addEventListener("visibilitychange", this.seen);
    window.addEventListener("online", this.online);
  }

  /** Someone clicked the video here, or put a finger on it (a stop right then is theirs). */
  touched() {
    const now = performance.now();
    this.touchedAt = now;
    // (seen a moment after it lands: what it did may be told already)
    if (!this.byFinger && !this.ours && now - this.turnAt < TOUCH_LATE_MS) this.byFinger = true;
    else this.fingers.push(now);
    // (it waits for this very tap. YouTube's player may only bring up its buttons for it: asked to play as well, which the tap
    // has allowed it from now on)
    if (this.step !== "tap") return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      const p = this.p;
      if (this.gone || !p || this.step !== "tap") return;
      const st = p.getPlayerState();
      if (st === PLAYING || st === BUFFERING) return;
      this.note(`tapped, and it doesn't play (${st}): asked to`);
      p.playVideo();
    }, NUDGE_MS);
  }

  /** The page in sight again (a phone unlocked, back from another app): what stopped meanwhile plays on. */
  private seen = () => {
    if (this.gone || document.visibilityState !== "visible") return;
    this.handAt = this.onAgainAt = 0;
    this.movedAt = performance.now();
    if (this.lost && this.step === "paused") this.h.hand(true, this.video);
    this.lost = false;
  };

  /** The line's back: no waiting for the next try, nor for an answer to one from before. */
  private online = () => {
    if (!this.gone && this.status === "slow" && this.step === "start") this.load(true);
    else this.retry();
  };

  /** Its sound down under something else for a while (the last seconds of the year), or back up. An iPhone's player has no volume of its own: nothing there. */
  low(on: boolean) {
    this.loud = on ? 18 : 100;
    if (this.p && this.live) this.p.setVolume(this.loud);
  }

  /** How long the video in the player is, in seconds (0: not known yet). */
  length(video: string): number {
    if (!this.p || !this.live || this.video !== video) return 0;
    try {
      return this.p.getDuration?.() || 0;
    } catch {
      return 0;
    }
  }

  /**
   * When the song playing here started, by where its video is now (performance.now(); null: it isn't
   * moving, or not known yet). Later than the room's start of it by however long an ad before it, or
   * a slow start, held it back (Dec 22: the phones' bar ran that much ahead).
   */
  startedAt(video: string): number | null {
    const now = performance.now();
    if (this.video !== video || this.step !== "on") return null;
    const last = this.starts[this.starts.length - 1];
    if (this.starts.length < 3 || !last || now - last.at > 700) return null;
    return Math.min(...this.starts.map((x) => x.start));
  }

  /** Where the player goes on the screen (it's made there the first time it's needed). */
  attach(el: HTMLElement) {
    this.slot = el;
  }

  /** Whether this is the song going here (loading, playing or held). */
  playingNow(video: string) {
    return this.going && this.video === video;
  }

  isBad(video: string) {
    return this.broken.has(video);
  }

  /** Won't play here, but does on YouTube itself. */
  playsThere(video: string) {
    return this.there.has(video);
  }

  /**
   * A drop is on its way into this song but nobody has pressed in time yet (a press reaches the TV
   * a moment before the bar, often too late to start a video then): a ready video starts rolling,
   * muted, just before the bar, so that when the word comes its sound comes on right on the bar.
   * No word by a moment after the bar (nobody pressed: the DJ counts down again), it goes back to
   * its start, ready.
   */
  expect(video: string, at: number, when = performance.now() - (this.h.now() - at)) {
    if (this.gone || this.going || !this.armed || this.video !== video || this.step !== "ready") return;
    this.goAt = when;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      const p = this.p;
      if (this.gone || !p || this.going || this.step !== "ready" || this.video !== video) return;
      p.mute();
      p.playVideo();
      this.askedAt = performance.now();
      this.to("roll", "ready");
    }, Math.max(0, when - this.lead - ROLL_MS - performance.now()));
  }

  /** Get the song up next ready (null: nothing up next). Not while a song is going. */
  prepare(video: string | null) {
    if (this.gone || this.going) return;
    if (!video) {
      // (one held ready stays held, paused at its start: nothing plays, and it may be asked for again)
      if (this.step === "ready" || this.step === "hold" || this.step === "roll") return;
      if (this.step === "cue" || this.step === "buffer") this.p?.pauseVideo();
      this.to("none", this.status === "bad" ? "bad" : "idle");
      return;
    }
    if (this.broken.has(video)) {
      this.video = video;
      return this.to("none", "bad");
    }
    if (this.video === video && (this.step === "cue" || this.step === "buffer" || this.step === "hold" || this.step === "ready" || this.step === "roll")) return;
    this.video = video;
    this.tapped = false;
    if (!this.p || !this.live) return this.make(video, "cue");
    this.p.cueVideoById(video);
    this.to("cue", "buffering");
  }

  /**
   * The song plays from server time `at` (now, if that has passed; a page opened mid-song picks it
   * up where the room is). Asked again for the same video, only its moment moves (until it starts).
   */
  play(video: string, at: number, when = performance.now() - (this.h.now() - at)) {
    if (this.gone) return;
    let waited: number | null = null;
    if (this.step === "paused" && this.video === video && this.p && this.live) {
      // 播放 after the room's 暂停: heard before, it carries on from where it stopped (the DJ stays
      // quiet: it gave way already); not heard yet, it starts where it was to start before that (the
      // room's clock ran on meanwhile, over a cover nobody had tapped)
      if (this.wasOn) {
        // (nothing to learn about how fast a start is from this one)
        this.askedAt = 0;
        const said = this.onSaid;
        if (said && Math.max(this.touchedAt, this.turnAt) > said && performance.now() - said < ANSWER_MS && this.stopped()) {
          // (the room's answer to a press here, and the next press has stopped it again meanwhile: the room hears of that one, `look`)
          this.note("carried on by the room for a press that's over: stopped");
          this.to("on", "playing");
          this.handAt = this.turnAt;
          return;
        }
        this.p.unMute();
        this.p.setVolume(this.loud);
        if (!this.stopped()) {
          // (pressed on here: it plays already, and isn't asked to; that would undo a press that stops it right now)
          this.armed = this.proved = true;
          this.refused = false;
          this.firstAt = 0;
          this.to("on", "playing");
          this.h.playing(video);
          return;
        }
        this.ask(true);
        this.to("start", "starting");
        this.resuming = true;
        return;
      }
      this.going = false;
      waited = this.from;
    }
    const late = this.h.now() - at;
    if (this.going && this.video === video) {
      // the drop's time corrected before it lands: the start moves with it (once it's started, the
      // room's word that it landed changes nothing)
      if (this.step === "wait") this.schedule(when);
      else if (this.step === "cue" || this.step === "buffer" || this.step === "hold") this.goAt = when;
      return;
    }
    window.clearTimeout(this.timer);
    this.reloads = this.covers = this.asks = 0;
    this.carriedAt = -Infinity;
    // (the bar a rolling video was started for, before this song's moment takes its place)
    const rolledFor = this.goAt;
    this.going = true;
    this.goAt = when;
    this.blockedSaid = false;
    this.from = waited ?? (late > 3000 ? late / 1000 : 0);
    if (this.broken.has(video)) {
      this.video = video;
      this.to("none", "bad");
      this.h.bad(video, this.there.has(video));
      return;
    }
    if (this.video === video && this.p && this.live) {
      // ready: on its moment; rolling (muted, the bar near): its sound on the bar; still loading its
      // start: it goes once it can (the DJ plays on till then)
      if (this.step === "ready") return this.schedule(when);
      if (this.step === "roll") {
        if (Math.abs(when - rolledFor) < 1000) return this.sound(when);
        // (rolled for a drop that didn't come, and this is the next one: back to its start first)
        this.p.pauseVideo();
        this.p.seekTo(0, true);
        this.to("hold", "ready");
        return;
      }
      if (this.step === "cue" || this.step === "buffer" || this.step === "hold") return;
    }
    // not got ready: 切歌 or 上一曲 in the middle of a song, from this one's start with its sound on, as
    // `straightOn`; else (a page opened mid-song, the night's first come on another way) from cold, muted
    // till its own picture moves (an ad first plays out of earshot while the DJ plays on)
    this.video = video;
    if (!this.p || !this.live) {
      this.quiet = true;
      return this.make(video, "start");
    }
    this.load();
  }

  /** The video on, from its start: with its sound at once where this player has been heard before; else, or from the middle, muted till its own picture moves. */
  private load(muted = false) {
    const p = this.p!;
    // (Safari stopped one already, and nobody has tapped the video since: this one would only stop too)
    if (this.refused && tapFirst()) return this.wait(this.from);
    this.quiet = muted || !(this.proved && this.armed && !this.from && this.loudNo < 2);
    if (this.quiet) p.mute();
    else {
      p.unMute();
      p.setVolume(this.loud);
    }
    this.nudged = false;
    this.asked = { moves: true, till: performance.now() + LOADS_MS };
    p.loadVideoById(this.video);
    this.to("start", "starting");
    this.stale = true;
    this.loudStart = !this.quiet;
  }

  /** It didn't start with its sound up: the way the night's first song does, muted till its picture moves. */
  private quieter(times = 1) {
    this.loudNo += times;
    this.note("nothing yet with its sound up: muted first");
    this.load(true);
  }

  /** The song ended: straight on with the one up next, if it's a video too; the room hears of the end, and puts that one on (`play`, asked for it then, finds it going). */
  private over() {
    const was = this.video;
    this.going = false;
    window.clearTimeout(this.timer);
    const next = this.live && this.proved ? this.h.next(was) : null;
    if (next && next !== was && !this.broken.has(next)) {
      this.video = next;
      this.tapped = false;
      this.going = true;
      this.goAt = performance.now();
      this.from = 0;
      this.reloads = this.covers = this.asks = 0;
      this.carriedAt = -Infinity;
      this.blockedSaid = false;
      this.note("straight on");
      this.load();
    } else this.to("none", "idle");
    this.h.ended(was);
  }

  /** 暂停 (the room's, from a phone): the song held where it is, quiet; `play` carries it on. */
  pause() {
    if (this.gone || !this.going || this.step === "paused") return;
    // (the room's answer to a stop here, and somebody has pressed it on again meanwhile: the room goes on with it)
    const told = this.toldAt;
    const answer = performance.now() - told < ANSWER_MS;
    this.toldAt = -Infinity;
    const pressed = this.touchedAt > Math.max(told, this.moves ? -Infinity : this.turnAt + TOUCH_LATE_MS);
    if (answer && this.step === "on" && (!this.handAt || (!this.onAgainAt && !this.stopped()) || pressed)) {
      this.note("paused by the room for a stop that's over: on");
      if (!ios() || pressed) return this.h.hand(true, this.video);
      // (an iPhone or iPad, and no finger seen since: one gets a moment to be seen, else it's held, `look`)
      window.clearTimeout(this.timer);
      this.wasOn = true;
      return this.to("paused", "paused");
    }
    window.clearTimeout(this.timer);
    this.wasOn = this.step === "on" || this.resuming;
    // (a cover that waits for its tap stays one: paused, YouTube's player may be a black picture with nothing to press. And one
    // stopped here isn't stopped again: a finger may be pressing it on right now)
    const stands = (this.step === "tap" || (this.step === "on" && !this.onAgainAt)) && this.stopped();
    if (!stands) this.ask(false);
    this.to("paused", "paused");
  }

  /** What the player says is about another video than the one it was given. */
  private another(): boolean {
    try {
      const id = /[?&]v=([\w-]{11})/.exec(this.p?.getVideoUrl?.() ?? "")?.[1];
      return !!id && id !== this.video;
    } catch {
      return false;
    }
  }

  /** The player says it stands still. */
  private stopped(): boolean {
    try {
      const st = this.p?.getPlayerState();
      return st !== PLAYING && st !== BUFFERING;
    } catch {
      return false;
    }
  }

  /**
   * 快退, 快进 or the bar dragged (the room's, from a phone): the song going is at `to` seconds now;
   * paused, it stays paused there; past its end, it ends. Within `slack` seconds of it already (the
   * room only heard from here where it is): nothing to do. (`jumped`: a phone's own; else only the
   * room's clock moved, as 播放 after 暂停 moves it.)
   */
  goTo(video: string, to: number, slack: number, jumped = true) {
    const p = this.p;
    if (this.gone || !p || !this.live || !this.going || this.video !== video) return;
    const want = Math.max(0, to);
    if (this.step === "tap" || (this.step === "paused" && !this.wasOn)) {
      // (under its cover: it starts there once it's tapped. Asked to go there, YouTube's player would play it, and an iPad stops
      // that: a black picture)
      if (!jumped) return;
      this.from = want;
      if (this.step === "tap") p.cueVideoById(video, want);
      return;
    }
    if (this.quiet) {
      // (from cold, or an ad first: it picks up from there once its own picture moves)
      this.from = want;
      return;
    }
    let t: number;
    try {
      t = p.getCurrentTime() || 0;
    } catch {
      return;
    }
    if (Math.abs(want - t) < slack) return;
    this.starts = [];
    p.seekTo(want, true);
    this.note(`from ${Math.round(t)} s to ${Math.round(want)} s`);
  }

  /** The song is over, skipped, or isn't coming after all: quiet, ready for the next. */
  stop() {
    window.clearTimeout(this.timer);
    const was = this.going;
    this.going = false;
    this.quiet = false;
    if (!was && this.step !== "on" && this.step !== "start" && this.step !== "tap" && this.step !== "wait" && this.step !== "rolled" && this.step !== "paused") return;
    this.p?.pauseVideo();
    this.to("none", "idle");
  }

  dispose() {
    this.gone = true;
    document.removeEventListener("visibilitychange", this.seen);
    window.removeEventListener("online", this.online);
    window.clearTimeout(this.timer);
    window.clearTimeout(this.tryTimer);
    window.clearInterval(this.tick);
    try {
      this.p?.destroy();
    } catch {
      /* already gone */
    }
    this.p = null;
  }

  /* ------------------------------------------------------------------ inside */

  /** what it did, for the checks: when, the step, the status */
  readonly log: [number, string, string][] = [];

  private to(step: Step, status?: TubeStatus) {
    if (step !== this.step || (status && status !== this.status)) {
      this.log.push([Math.round(performance.now()), step, status ?? this.status]);
      if (this.log.length > 80) this.log.splice(0, 40);
    }
    this.step = step;
    this.stale = this.loudStart = false;
    this.stepAt = performance.now();
    this.stillAt = 0;
    this.mutedAt = 0;
    this.starts = [];
    this.lastT = -1;
    this.handAt = 0;
    this.handSaid = 0;
    this.onAgainAt = 0;
    this.onSince = this.onSaid = 0;
    this.resuming = false;
    this.movedAt = this.stepAt;
    if (step !== "paused") this.lost = false;
    if (status && status !== this.status) {
      this.status = status;
      this.h.status(status, this.armed);
    }
    // watch the player while there's something to watch for
    const watch = step !== "none" && step !== "wait";
    if (watch && !this.tick) this.tick = window.setInterval(() => this.look(), 100);
    else if (!watch && this.tick) {
      window.clearInterval(this.tick);
      this.tick = 0;
    }
  }

  private say(status: TubeStatus) {
    if (status === this.status) return;
    this.status = status;
    this.h.status(status, this.armed);
  }

  /** The player, made once with its first video (`then`: what to do with it once it's ready). */
  private make(video: string, then: "cue" | "start") {
    this.to(then, "loading");
    if (this.p || this.making || !this.slot) return;
    this.making = true;
    const el = document.createElement("div");
    this.slot.appendChild(el);
    void loadYt().then(
      (YT) => {
        if (this.gone) return;
        this.p = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          videoId: video,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 0, playsinline: 1, rel: 0, modestbranding: 1 },
          events: {
            onReady: () => this.ready(),
            onStateChange: (e) => {
              this.turned(e.data);
              if (e.data === ENDED) this.look();
              if (e.data === PLAYING && this.step === "on") this.plays();
              if (e.data === PLAYING && this.step === "paused" && this.wasOn && performance.now() - this.stepAt > 300) this.wentOn();
            },
            onError: (e) => this.failed(e.data),
            onAutoplayBlocked: () => {
              const at = this.stepAt;
              if (this.step !== "start") return;
              // (or a finger stopped it as it was getting going, seen a moment later: that one's looked after in `look`)
              window.setTimeout(() => {
                if (this.gone || this.step !== "start" || this.stepAt !== at || (this.byFinger && !this.moves)) return;
                if (this.loudStart) this.quieter(2);
                else this.blocked("it won't start one");
              }, TOUCH_LATE_MS);
            },
          },
        });
      },
      () => {
        // YouTube's player didn't load (offline, blocked): nothing plays here till it does
        this.making = false;
        el.remove();
        if (this.video) this.offline();
      },
    );
  }

  /**
   * The room has it paused, and it plays: somebody pressed it on here, and the room goes on with it. On an iPhone or iPad only
   * with a finger seen on it: those hand a video its sound back after a call or another sound, and it plays on by itself
   * (Steve on Dec 26: "视频点了暂停过一会却会自动播放"). Held again then; on once more right after that, it's meant (a headset's key).
   */
  private wentOn() {
    const at = performance.now();
    // (a finger is seen a moment after it lands)
    window.setTimeout(() => {
      // (stopped again by the next press already: as the room has it. And on again after that: that one's own turn comes)
      if (this.gone || !this.p || this.step !== "paused" || this.stopped() || this.turnAt > at) return;
      // (or it was a stop nobody meant that paused the room: over now)
      if (!ios() || this.lost || this.byFinger || at - this.heldAt < MEANT_MS) return this.goOn();
      this.heldAt = at;
      this.note("played on by itself while paused: held again");
      this.ask(false);
    }, GOES_ON_MS);
  }

  /** The player's word of what it does: whether it moves or stands is another thing than before, and by whom. */
  private turned(st: number) {
    const moves = st === PLAYING || st === BUFFERING;
    if (moves === this.moves) return;
    const now = performance.now();
    this.moves = moves;
    this.turnAt = now;
    // (a video put in, its cover up, or at its end: no finger does that)
    const put = !moves && st !== PAUSED;
    this.ours = put || (this.asked?.moves === moves && now < this.asked.till);
    if (put) {
      this.byFinger = false;
      return;
    }
    if (this.ours || !moves) this.asked = null;
    // (the first finger not answered yet: on and off again, each has its own)
    this.fingers = this.fingers.filter((at) => now - at < TOUCH_MS);
    this.byFinger = !this.ours && this.fingers.shift() !== undefined;
  }

  /** Played on, or stopped, by this page and not a finger. */
  private ask(moves: boolean) {
    if (moves !== this.moves) this.asked = { moves, till: performance.now() + TOUCH_MS };
    if (moves) this.p?.playVideo();
    else this.p?.pauseVideo();
  }

  /** It plays on: its last stop is over. */
  private plays() {
    const now = performance.now();
    // (played on by itself: stopped again at once, it's someone's doing)
    if (this.handAt && this.onAgainAt) {
      this.carried = this.handAt - this.carriedAt < MEANT_MS ? this.carried + 1 : 1;
      this.carriedAt = now;
    }
    this.handAt = this.onAgainAt = this.handSaid = 0;
    if (this.firstAt && now - this.firstAt > FIRST_MS) this.firstAt = 0;
  }

  /** The room goes on with the video that plays here (said once; again only if it hasn't by then: `look`). */
  private goOn() {
    const now = performance.now();
    if (this.onSaid && now - this.onSaid < HAND_AGAIN_MS) return;
    this.onSaid = now;
    this.h.hand(true, this.video);
  }

  private ready() {
    if (this.gone || !this.p) return;
    this.live = true;
    const p = this.p;
    // made with its first video; carry on with whatever's wanted now
    if (this.going) return this.load();
    if (this.video) {
      p.cueVideoById(this.video);
      this.to("cue", "buffering");
    }
  }

  private failed(code: number) {
    const v = this.video;
    if (!v) return;
    if (!FOR_GOOD.has(code) && !this.retried.has(v)) {
      // (a hiccup in the player: once more)
      this.retried.add(v);
      window.setTimeout(() => {
        if (this.gone || this.video !== v || !this.p) return;
        if (this.going) this.load();
        else {
          this.p.cueVideoById(v);
          this.to("cue", "buffering");
        }
      }, 1500);
      return;
    }
    window.clearTimeout(this.timer);
    if (!FOR_GOOD.has(code)) return this.offline();
    this.broken.add(v);
    if (THERE.has(code)) this.there.add(v);
    this.to("none", "bad");
    this.h.bad(v, this.there.has(v));
  }

  /** YouTube can't be reached: the screen says so, and it's tried again in a while (Jan 1; it used to wait for somebody to press 再试一次 on the TV). */
  private offline() {
    window.clearTimeout(this.timer);
    window.clearTimeout(this.tryTimer);
    this.to("none", "offline");
    this.tryTimer = window.setTimeout(() => this.retry(), TRY_AGAIN_MS[Math.min(this.downs++, TRY_AGAIN_MS.length - 1)]);
  }

  /** Retry a connection failure without marking a playable video as forbidden. */
  retry() {
    if (this.gone || this.status !== "offline" || !this.video) return;
    window.clearTimeout(this.tryTimer);
    this.retried.delete(this.video);
    if (!this.p || !this.live) return this.make(this.video, this.going ? "start" : "cue");
    if (this.going) this.load(true);
    else {
      this.p.cueVideoById(this.video);
      this.to("cue", "buffering");
    }
  }

  /** Asked to play, and nothing's come of it for `age` ms, in a browser that lets it: the line's slow. */
  private nothing(st: number, age: number) {
    if (age > SLOW_MS && this.status !== "slow") {
      this.note(`nothing for ${Math.round(age / 1000)} s (${st}): a slow line`);
      this.say("slow");
      this.h.slow?.(this.video);
    }
    if (age < ASK_AGAIN_MS[Math.min(this.asks, ASK_AGAIN_MS.length - 1)] * (st === BUFFERING ? LOADING_TIMES : 1)) return;
    this.asks++;
    if (this.asks >= SAY_OFFLINE) return this.offline();
    this.note("asked for again, muted first");
    this.load(true);
    this.say("slow");
  }

  /** The song's moment: ask the ready video to play a little before it, by what starts have taken. */
  private schedule(when: number) {
    window.clearTimeout(this.timer);
    this.goAt = when;
    this.to("wait", "ready");
    // allowed to start by itself: it rolls in muted just ahead, its sound on on the moment; else it's
    // asked to play with sound then (and the browser will likely want a tap)
    const ahead = this.armed ? this.lead + ROLL_MS : this.lead;
    this.timer = window.setTimeout(() => (this.armed ? this.rollIn() : this.start()), Math.max(0, when - ahead - performance.now()));
    this.note(`start set, ${Math.round(when - performance.now())} ms off, it takes ${Math.round(this.lead)}`);
    if (this.armed) this.h.timed(this.video, when);
  }

  /** On its way to its moment: playing muted, its sound on on the moment. */
  private rollIn() {
    const p = this.p;
    if (this.gone || !p || !this.going) return;
    p.mute();
    p.playVideo();
    this.askedAt = performance.now();
    this.sound(this.goAt, false);
  }

  /** How long it took to play once asked: the next starts ask that much ahead (the middle of the last few). */
  private learn(t: number, now: number) {
    if (!this.askedAt) return;
    const took = now - t * 1000 - this.askedAt;
    this.askedAt = 0;
    if (!(took > 0 && took < 2000)) return;
    this.took = [...this.took.slice(-4), took];
    const sorted = [...this.took].sort((a, b) => a - b);
    this.lead = Math.min(LEAD_MAX, sorted[Math.floor(sorted.length / 2)]);
    this.note(`took ${Math.round(took)} ms to play, asks ${Math.round(this.lead)} ms ahead now`);
  }

  private note(what: string) {
    this.log.push([Math.round(performance.now()), "·", what]);
    if (this.log.length > 80) this.log.splice(0, 40);
  }

  /** Rolling: its sound on the moment (it's playing already: that's at once). */
  private sound(when: number, say = true) {
    window.clearTimeout(this.timer);
    this.goAt = when;
    this.to("rolled", "starting");
    this.note(`sound set, ${Math.round(when - performance.now())} ms off`);
    if (say && this.armed) this.h.timed(this.video, when);
    this.timer = window.setTimeout(() => {
      const p = this.p;
      if (this.gone || !p || !this.going) return;
      p.unMute();
      p.setVolume(this.loud);
      this.to("start", "starting");
    }, Math.max(0, when - 15 - performance.now()));
  }

  private start() {
    const p = this.p;
    if (this.gone || !p || !this.going) return;
    p.unMute();
    p.setVolume(this.loud);
    p.playVideo();
    this.askedAt = performance.now();
    this.quiet = false;
    this.to("start", "starting");
  }

  /** It can't start by itself: ask for a tap. */
  private blocked(why: string) {
    const p = this.p;
    if (!p || this.step === "tap") return;
    this.note(`wants a tap: ${why}`);
    if (this.proved && !this.firstAt) this.h.again?.(why);
    this.armed = this.proved = false;
    this.refused = true;
    if (ios()) stopsToday(true);
    // (one that was heard and wouldn't play on: from where it was)
    let t = 0;
    try {
      t = this.stale || this.quiet ? 0 : p.getCurrentTime() || 0;
    } catch {
      /* the player says nothing yet */
    }
    this.wait(t > 1 ? t : this.from);
  }

  /**
   * Waiting for a tap: YouTube's own cover of the song, its play button in the middle, its sound on. A tap anywhere on
   * that starts it, on every browser. (Till Dec 26 it was held paused where it had stopped: on Steve's iPad that was a
   * black picture with nothing to press, and a tap on it didn't start the song: "会这样黑屏幕，点了电视那一端也不行".)
   */
  private wait(from: number) {
    const p = this.p!;
    this.quiet = false;
    this.from = from;
    p.unMute();
    p.setVolume(this.loud);
    p.cueVideoById(this.video, from);
    this.to("tap", "tap");
    if (!this.blockedSaid) {
      this.blockedSaid = true;
      this.h.blocked(this.video);
    }
  }

  /** This page was tapped (any browser but Safari lets its videos play with sound from then on): the one that waited for it starts. */
  again() {
    if (this.gone || this.step !== "tap" || !this.going || tapFirst()) return;
    this.armed = true;
    this.start();
  }

  /** The song is heard. */
  private heard(t: number, now: number) {
    this.learn(t, now);
    this.note(`heard ${Math.round(now - t * 1000 - this.goAt)} ms off its moment`);
    // (started with a finger, it's surely heard, however long it took to load)
    this.firstAt = this.proved || this.touchedAt > Math.min(this.stepAt, now - PRESS_MS) ? 0 : now;
    this.armed = this.proved = true;
    this.refused = false;
    this.from = this.asks = this.downs = 0;
    this.to("on", "playing");
    this.h.playing(this.video);
  }

  /** Every tenth of a second: what the player is doing, and what to do about it. */
  private look() {
    const p = this.p;
    if (this.gone || !p || !this.live) return;
    let st: number;
    let t: number;
    let muted: boolean;
    try {
      st = p.getPlayerState();
      t = p.getCurrentTime() || 0;
      muted = p.isMuted();
    } catch {
      return;
    }
    const now = performance.now();
    const age = now - this.stepAt;
    switch (this.step) {
      case "cue": {
        // it has the video: play it muted to load its start (out of earshot, in sight in its corner)
        if (st === CUED || st === PAUSED || age > 900) {
          p.mute();
          p.playVideo();
          this.to("buffer", "buffering");
        }
        return;
      }
      case "buffer": {
        if (st === PLAYING && t >= 0.2) {
          // its own picture moves: its start is loaded
          if (this.going && now >= this.goAt - this.lead) {
            // (its moment came while it loaded: from its start, with sound, now; the DJ waits to hear it)
            p.seekTo(0, true);
            p.unMute();
            p.setVolume(this.loud);
            this.to("start", "starting");
            return;
          }
          p.pauseVideo();
          p.seekTo(0, true);
          this.to("hold", "buffering");
          return;
        }
        if (st === PLAYING && t < 0.05) {
          // playing, but not the song: YouTube's ad first (left to play, muted, in its corner)
          if (!this.stillAt) this.stillAt = now;
          else if (now - this.stillAt > 1500) this.say("ad");
          return;
        }
        // it wouldn't even play muted, or takes too long: from cold when its moment comes
        if ((age > 5000 && st !== PLAYING && st !== BUFFERING) || age > 60_000) {
          p.pauseVideo();
          p.unMute();
          this.to("none", "idle");
          if (this.going) {
            this.going = false;
            this.play(this.video, this.h.now());
          }
        }
        return;
      }
      case "hold": {
        const held = (st === PAUSED || st === CUED) && t < 0.5;
        if (held || age > 3000) {
          if (!held) {
            p.pauseVideo();
            p.seekTo(0, true);
          }
          // held at its start, its sound back on: a tap or its moment plays it heard
          p.unMute();
          if (this.going) this.schedule(this.goAt);
          else this.to("ready", "ready");
        }
        return;
      }
      case "roll": {
        // how long a ready video takes to play, for the next start (its first moving moment)
        if (st === PLAYING && t >= 0.03 && t < 3) this.learn(t, now);
        // no word by a moment after the bar: back to its start, ready for the next countdown
        if (now > this.goAt + 700) {
          p.pauseVideo();
          p.seekTo(0, true);
          this.to("hold", "ready");
        }
        return;
      }
      case "rolled": {
        if (st === PLAYING && t >= 0.03 && t < 3) this.learn(t, now);
        // (it stopped before its sound came on: start it again, with sound, now)
        if (st !== PLAYING && st !== BUFFERING && age > 600) {
          window.clearTimeout(this.timer);
          p.unMute();
          p.playVideo();
          this.to("start", "starting");
        }
        return;
      }
      case "ready": {
        // someone tapped the video in its corner (Safari's one tap): it may start by itself from now
        if (st === PLAYING) {
          this.armed = true;
          this.refused = false;
          this.tapped = true;
          p.pauseVideo();
          p.seekTo(0, true);
          this.to("hold", "ready");
          this.h.status("ready", true);
        }
        return;
      }
      case "start":
      case "tap": {
        // (just asked to wait: what the player says is still from before)
        if (this.step === "tap" && age < 300) return;
        if (this.step === "tap" && st === PAUSED && Math.min(age, now - this.turnAt, now - this.touchedAt) > COVER_MS && this.covers < COVER_TIMES) {
          // (tried, and stopped by the browser: nothing to press on a black picture)
          this.covers++;
          this.note("stopped while it waits for its tap: its cover again");
          p.cueVideoById(this.video, this.from);
          this.stepAt = now;
          return;
        }
        if (this.stale) {
          // (it says whose words they are; or it ended, or it plays further in than this one can have got: the video before's, still)
          if (this.another() || st === ENDED || (st === PLAYING && t > age / 1000 + 1)) {
            if (this.step === "start") this.nothing(st, age);
            return;
          }
          this.stale = false;
        }
        if (st === ENDED && age > 1500) return this.over();
        if (st === PLAYING && t < 0.05) {
          // playing, no time passing yet: its first moment, or an ad (out of earshot when from cold)
          if (this.step === "start") {
            if (!this.stillAt) this.stillAt = now;
            else if (!this.quiet && this.proved && now - this.stillAt > AD_MS) {
              // (an ad before it, its sound on: out of earshot, and the song from its start after)
              this.quiet = true;
              p.mute();
            } else if (now - this.stillAt > 1500) this.say("ad");
          }
          return;
        }
        if (st === PLAYING) {
          if (this.quiet) {
            // its own picture moves: from its start (or where the room is), with sound
            this.quiet = false;
            p.seekTo(this.from, true);
            p.unMute();
            p.setVolume(this.loud);
            this.from = 0;
            this.to("start", "starting");
            return;
          }
          if (muted) {
            // the browser started it without its sound: once more, then it needs a tap
            p.unMute();
            if (!this.mutedAt) this.mutedAt = now;
            else if (now - this.mutedAt > 700) this.blocked("it plays them without their sound");
            return;
          }
          this.heard(t, now);
          return;
        }
        // asked, and nothing: the browser won't start it by itself (a slow network gets longer)
        if (this.step !== "start") return;
        // a finger on it while it was getting going, and YouTube's player stopped it for that
        if (st === PAUSED && this.byFinger && this.turnAt > this.stepAt) {
          // (songs have been heard here: it's meant, `on` tells the room)
          if (this.proved) return this.to("on", "playing");
          // (the night's first, nothing heard yet: the tap this browser wants, only early. On it goes)
          this.note("tapped while it was getting going: on");
          this.ask(true);
          return this.to("start", "starting");
        }
        // (its sound came on, and the browser stopped it there: the night's first, nobody having touched the page. Later on in the night
        // it's asked to go on once: it may have been something else's doing)
        if (!this.quiet && !this.loudStart && st === PAUSED && age > STOPPED_MS) {
          if (!this.proved || (this.nudged && age > BLOCKED_MS)) return this.blocked("it stopped one as its sound came on");
          if (this.nudged) return;
          this.nudged = true;
          this.note("stopped as its sound came on: asked to go on");
          return this.ask(true);
        }
        // (the night's first in Safari: its tap is wanted anyway)
        if (!this.proved && tapFirst()) {
          if ((age > BLOCKED_MS && st !== BUFFERING) || age > 20_000) this.blocked("the night's first");
          return;
        }
        // (its sound up from the start, and it stands still at once: once more, muted till its picture moves)
        if (this.loudStart && st === PAUSED && age > LOUD_MS) return this.quieter();
        this.nothing(st, age);
        return;
      }
      case "paused": {
        // It plays all the same: a second press on the video right behind the one that stopped it, while the room's answer
        // to that came in (on a simulated iPad, Dec 31: the room stood on 暂停 and the song played on, and no 暂停 on a
        // phone could stop it); or this page's own 暂停 never got to the player.
        if (st !== PLAYING) {
          this.onSince = 0;
          return;
        }
        if (!this.onSince) this.onSince = now;
        const on = now - this.onSince;
        if (this.onSaid || this.lost || this.byFinger) {
          if (on < GOES_ON_MS) return;
          // (pressed under its cover, before it was ever heard: it's heard now)
          if (!muted) this.wasOn = true;
          return this.goOn();
        }
        if (on < STILL_ON_MS) return;
        this.onSince = 0;
        this.note("still plays while paused: held again");
        this.ask(false);
        return;
      }
      case "on": {
        if (st === ENDED) return this.over();
        if (st === PAUSED) {
          if (!this.handAt) this.handAt = now;
          if (this.firstAt && this.handAt - this.firstAt < FIRST_MS && this.touchedAt < this.firstAt) {
            // (it never was heard: the browser wants its tap. Any but Safari may let it play on, asked to: tried first)
            if (tapFirst() ? now - this.handAt > GOES_ON_MS : this.onAgainAt && now - this.handAt > BLOCKED_MS) return this.blocked("the night's first, stopped again");
            if (tapFirst()) return;
          }
          // a finger on it while it stood still: it's to play, and gets as long again to do so; stopped by one: theirs, from then
          const wanted = !this.moves && this.touchedAt > this.turnAt + TOUCH_LATE_MS;
          const theirs = !wanted && !this.moves && this.byFinger;
          const stopped = now - (wanted ? this.touchedAt : theirs ? this.turnAt : this.handAt);
          const again = this.handAt - this.carriedAt < MEANT_MS && this.carried >= (ios() ? MEANT_AFTER_IOS : MEANT_AFTER);
          const meant = theirs || (!wanted && ((!!this.handSaid && !this.lost) || again));
          const given = stopped > (tapFirst() ? GIVE_UP_MS : GIVE_UP_AD_MS);
          if (!meant && !given) {
            // (a finger is seen a moment after it lands)
            if (Math.min(stopped, now - this.turnAt) < HAND_MS || now - this.onAgainAt < ON_AGAIN_MS) return;
            this.onAgainAt = now;
            this.note("stopped by itself: asked to play on");
            this.ask(true);
            return;
          }
          if (stopped > HAND_MS && now - this.handSaid > HAND_AGAIN_MS) {
            this.handSaid = this.toldAt = now;
            this.lost = !meant;
            this.h.hand(false, this.video);
          }
          return;
        }
        if (st === PLAYING) this.plays();
        // (nothing moves and nothing's said: from where it was, muted till its picture moves)
        if (st !== PLAYING && now - this.movedAt > STUCK_MS && this.reloads < STUCK_TIMES && document.visibilityState === "visible") {
          this.reloads++;
          this.note(`stuck (${st}): loaded again`);
          this.from = Math.max(0, this.lastT);
          return this.load();
        }
        // where it is, each time it says so anew (an ad in the middle, a stall: it stands still)
        if (st !== PLAYING || t === this.lastT) return;
        this.lastT = t;
        this.movedAt = now;
        const start = now - t * 1000;
        // (it jumped, or stood still a while: what it said before is no use)
        const last = this.starts[this.starts.length - 1];
        if (last && Math.abs(start - last.start) > 600) this.starts = [];
        this.starts = [...this.starts.filter((x) => now - x.at < STARTS_MS), { at: now, start }];
        return;
      }
    }
  }
}
