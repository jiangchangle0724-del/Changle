import { Hand, Loader2, Pause } from "lucide-react";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { onAir } from "../../shared/dj/deck";
import type { DjView } from "../../shared/protocol";
import { appleTouch } from "./device";
import { REFUSALS, REFUSED, THERES } from "./out";
import type { Speaker } from "./speaker/speaker";
import { loadYt, tapFirst, Tube, type TubeStatus } from "./tube";
import { oops } from "../../lib/oops";
import { EmptyState } from "../../ui/EmptyState";
import "./states.css";

/** How fast the DJ lets go on the drop's bar into a whole song (the boom rings on over its start), and how slowly it comes back after. */
const LET_GO_S = 0.12;
const HEARD_S = 0.3;
const BACK_S = 3;
/** The room's place in the song and the video's this near (seconds): the same (right after 暂停 or 播放, a little further: a start takes its time). */
const SAME_S = 0.8;
const SAME_HELD_S = 2.5;
/** The video this far from where the room has it: the room's told, at most this often. */
const APART_MS = 600;
/** (Dec 31) and once its beats are known: near enough for a phone's record to pulse on them */
const CLOSE_MS = 40;
/** where the video began, said anew when it's this far from what was said before (each look at it is a little off) */
const STEADY_MS = 35;
const PLACE_GAP_MS = 3000;
/** On an iPhone or iPad: how often it's looked at whether a finger has been on the video. */
const TOUCH_LOOK_MS = 120;
/** The room still has a song on this long after it ended here: said again. */
const OVER_AGAIN_MS = 4000;
/** what the DJ gave way to, for a song on YouTube itself (out.ts): no video of this player's */
const THERE = "there";

/** The song playing or about to: its server time, and (a drop's) the bar it starts on. */
type Target = { id: string; yt: string; by: string; at: number; bar?: number; room: boolean };

/**
 * 真歌时间 on the big screen (Steve on Nov 2: whole real songs, his plan's 观众点歌): a song asked for
 * from YouTube plays in YouTube's own player (never downloaded, never mixed). While it's up next it
 * waits in a corner of the TV, loaded and ready (tube.ts); on its drop's bar it starts and comes to
 * the middle, the DJ letting go with the drop's boom (Steve on Nov 4: the drop and the song should
 * meet). When it ends, it goes straight on with the next (Steve on Dec 24: "不需要停顿"), or, none or one that
 * can't be played, the screen tells the room and the DJ comes back; any
 * phone can pause it, carry it on, skip it or go back (the phones' player, Steve on Nov 12), and
 * hears from here when this browser wants a tap on the video first.
 */
export function TubePlayer({
  v,
  zh,
  now,
  speaker,
  barTime,
  done,
  nosong,
  tap,
  len,
  place,
  hand,
  sounds,
  asks,
  quiet = false,
  stopped = false,
  low = false,
  gone = false,
  began,
}: {
  v: DjView;
  zh: boolean;
  now: () => number;
  speaker: Speaker | null;
  /** the audio time the speaker plays bar `bar` of its stream at (null: it can't say) */
  barTime: (bar: number) => number | null;
  done: (id: string) => void;
  /** YouTube won't play it here (`there`: on its own site or in its app it does, out.ts) */
  nosong: (id: string, there: boolean) => void;
  /** this browser wants a tap on the video before it plays with sound (or doesn't any more): the room tells the phones */
  tap: (on: boolean) => void;
  /** how long the song playing is, in seconds, once YouTube's player knows: the room's bar */
  len: (id: string, seconds: number) => void;
  /** the song really started at server time `at` here, not at `was` as the room has it (an ad before it, a slow start): the room's bar follows */
  place: (id: string, at: number, was: number) => void;
  /** someone paused the video at this screen, or played it on: the room, and every phone's player, with it */
  hand: (on: boolean) => void;
  /** a song's video is heard here now, or isn't any more */
  sounds?: (on: boolean) => void;
  /** the video itself waits for this browser's tap, or doesn't any more: the page asks for no other */
  asks?: (on: boolean) => void;
  /** the night just opened, its first song on its way: the DJ doesn't start up for those two seconds */
  quiet?: boolean;
  /** this page's own sound stopped (a phone's screen locked, a call): it wants a tap too */
  stopped?: boolean;
  /** the song's sound down under something else (the year's last seconds) */
  low?: boolean;
  /** the song on plays on YouTube itself, opened there from this screen (out.ts) */
  gone?: boolean;
  /** (Dec 31) kept here: when the song playing really began (server time), to a few hundredths of a second: for her step (tempo/useStep.ts) */
  began?: MutableRefObject<{ id: string; at: number } | null>;
}) {
  const d = v.deck;
  const slot = useRef<HTMLDivElement>(null);
  const tube = useRef<Tube | null>(null);
  const [{ status, armed }, setState] = useState<{ status: TubeStatus; armed: boolean }>({ status: "idle", armed: true });
  // the song playing (the room's), or the one the drop under way goes into: it plays from the drop's
  // bar once someone has pressed in time, or the DJ drops it itself
  // (a song only YouTube itself plays, `out`, isn't for this player: tv/OutScreen.tsx)
  const up = d.up?.yt && !d.up.out ? d.up : null;
  const drop = d.drop;
  const coming: Target | null = !d.song && up && drop && (drop.hits.length > 0 || drop.auto) && drop.to !== onAir(d) ? { id: up.id, yt: up.yt!, by: up.by, at: drop.at, bar: drop.bar, room: false } : null;
  // (a song file from a phone plays in PhoneSong.tsx, not here)
  const tubeSong = d.song?.yt && !d.song.out ? { ...d.song, yt: d.song.yt } : null;
  const target: Target | null = tubeSong ? { ...tubeSong, room: true } : coming;
  // the song up next, got ready while the DJ plays
  // (not under the button for a song on YouTube itself: an ad before it would play out of sight, and YouTube's rules are against that)
  const next = !target && up && !d.song?.out ? up : null;
  // while one plays: the one the room puts on the moment it ends (点歌模式; dj.ts `straight`)
  const after = v.juke && d.song && up && !up.find && !d.drop ? up.yt! : null;
  // 暂停 (the phones' player): the song held where it is, the DJ quiet with it, till 播放
  const held = !!d.paused;
  const latest = useRef({ target, next, after, speaker, now, barTime, done, nosong, tap, held, hand, file: false });
  latest.current = { target, next, after, speaker, now, barTime, done, nosong, tap, held, hand, file: !!d.song?.local };
  /** the song the DJ has given way to (or is set to, on its drop's bar) */
  const away = useRef<{ yt: string } | null>(null);
  /**
   * When something heard at server time `at` is heard, on this page's clock (performance.now()):
   * for a drop's bar, from the speaker's own beat, exactly as it will play it; else from the room's
   * clock (a page's estimate of it can be a little off).
   */
  const whenOf = (at: number, bar?: number) => {
    const L = latest.current;
    const sp = L.speaker;
    if (sp && bar !== undefined && bar >= 0) {
      const t = L.barTime(bar);
      if (t !== null) return performance.now() + (t - sp.heardTime()) * 1000;
    }
    return performance.now() + (at - L.now());
  };
  const back = (seconds: number) => {
    if (!away.current) return;
    away.current = null;
    // (paused: the DJ stays quiet till 播放; straight on with a song from a phone: it stays away)
    if (latest.current.held || latest.current.file) return;
    latest.current.speaker?.giveWay(false, seconds);
  };
  /** The song's over here: the room's told, and again while it still has it on (the word lost with a connection). */
  const over = (id: string, times = 5) => {
    latest.current.done(id);
    if (times > 1)
      window.setTimeout(() => {
        const on = latest.current.target;
        if (tube.current && on?.room && on.id === id && !tube.current.playingNow(on.yt)) over(id, times - 1);
      }, OVER_AGAIN_MS);
  };
  /** YouTube won't play this one here. (Still on a moment later, a rooms server that only knows it of a song up next: it's over.) */
  const refused = (t: Target) => {
    const there = !!tube.current?.playsThere(t.yt);
    if (there) THERES.add(t.yt);
    latest.current.nosong(t.id, there);
    if (!t.room) return;
    window.setTimeout(() => {
      const on = latest.current.target;
      if (on?.room && on.id === t.id && on.yt === t.yt) latest.current.done(t.id);
    }, 2500);
  };

  useEffect(() => {
    const t = new Tube({
      now: () => latest.current.now(),
      status: (s, a) => { setState({ status: s, armed: a }); if (s === "offline") back(0.6); },
      // its start is set (ready, and allowed to start by itself): the DJ lets go on that moment, the
      // drop's bar, the boom ringing on over the song's start (said again if the moment moves)
      timed: (yt, when) => {
        const L = latest.current;
        const sp = L.speaker;
        if (!sp || L.target?.yt !== yt) return;
        away.current = { yt };
        sp.giveWay(true, LET_GO_S, sp.heardTime() + (when - performance.now()) / 1000);
      },
      playing: (yt) => {
        const L = latest.current;
        REFUSALS.row = 0;
        // heard: the DJ gives way now, if it wasn't already set to on the drop's bar
        if (L.target?.yt !== yt || away.current?.yt === yt) return;
        away.current = { yt };
        L.speaker?.giveWay(true, HEARD_S);
      },
      // it won't start by itself (the browser wants a tap on it): the DJ plays on till it's heard
      blocked: () => back(0.6),
      // (told to the site: nobody at a party can say what their iPad did)
      again: (why) => oops("error", `dj tv: a tap asked for again, songs were heard already: ${why}`),
      // (and while a slow line brings it)
      slow: () => back(0.6),
      ended: (yt) => {
        const L = latest.current;
        if (L.target?.yt === yt && L.target.room) over(L.target.id);
      },
      // straight on with the next, not waiting to hear it from the room (which puts the same one on)
      next: (yt) => {
        const L = latest.current;
        return L.target?.room && L.target.yt === yt && !L.held ? L.after : null;
      },
      bad: (yt, there) => {
        const L = latest.current;
        REFUSED.add(yt);
        REFUSALS.row++;
        // YouTube won't play it here: the room has another video found for it, or goes on without it
        if (L.target?.yt === yt) {
          back(0.6);
          refused(L.target);
        } else if (L.next?.yt === yt) {
          if (there) THERES.add(yt);
          L.nosong(L.next.id, there);
        }
      },
      hand: (on, yt) => {
        const L = latest.current;
        if (L.target?.room && L.target.yt === yt && L.held === on) L.hand(on);
      },
    });
    if (slot.current) t.attach(slot.current);
    tube.current = t;
    // local runs: what the checks read
    if (import.meta.env.DEV) (window as unknown as { __tube: Tube }).__tube = t;
    setState({ status: t.status, armed: t.armed });
    // (the speaker lives as long as the page: back from any song an earlier screen gave way to)
    if (!latest.current.target) latest.current.speaker?.giveWay(false, 0.3);
    return () => {
      t.dispose();
      tube.current = null;
      back(0.5);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => tube.current?.low(low), [low]);
  // a click on the video goes to YouTube's page inside it, and the keys would too from then on (F, M, a
  // remote's OK): this page has them back, and hears of the hand on the mouse (its buttons come up)
  useEffect(() => {
    const video = () => {
      const at = document.activeElement;
      return at instanceof HTMLIFrameElement && slot.current?.contains(at) ? at : null;
    };
    // (it stayed in there though asked back: one finger, not a new one at every look)
    let kept = false;
    const look = () => {
      const at = video();
      if (at && !kept) {
        // (a click on it: a stop right now is theirs, tube.ts)
        tube.current?.touched();
        at.blur();
        window.focus();
        window.dispatchEvent(new PointerEvent("pointermove"));
      }
      kept = !!at && !!video();
    };
    const out = () => window.setTimeout(look, 0);
    window.addEventListener("blur", out);
    // (a page nobody has touched hasn't the focus on an iPhone or iPad: a finger in there blurs nothing, Dec 26. Looked at instead)
    const id = appleTouch() ? window.setInterval(look, TOUCH_LOOK_MS) : 0;
    return () => {
      window.removeEventListener("blur", out);
      window.clearInterval(id);
    };
  }, []);

  // YouTube's player loads as soon as a song from YouTube is asked for, not on its drop
  const asked = !!up || !!tubeSong || d.reqs.some((r) => !!r.yt && !r.out);
  useEffect(() => {
    if (asked) void loadYt().catch(() => {});
  }, [asked]);

  // the song up next, ready in its corner (and still, as its drop comes: the drop plays it from there)
  const ready = next?.yt ?? (target && !target.room ? target.yt : null);
  useEffect(() => {
    tube.current?.prepare(ready);
  }, [ready]);

  // a drop on its way into it, nobody in time yet: a ready video rolls muted from just before the
  // bar, so a press that reaches the TV late still starts it right on the bar (tube.ts `expect`)
  const maybe = !d.song && up && drop && !coming && drop.to !== onAir(d) ? `${up.yt}@${drop.at}` : "";
  useEffect(() => {
    if (maybe && up?.yt && drop) tube.current?.expect(up.yt, drop.at, whenOf(drop.at, drop.bar));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maybe]);

  // its drop: it plays from the bar
  const key = target ? `${target.id}:${target.yt}` : "";
  useEffect(() => {
    const t = tube.current;
    if (!t) return;
    const L = latest.current;
    if (!target) {
      // over, skipped, or the drop isn't going into it after all: the DJ comes back
      t.stop();
      back(BACK_S);
      t.prepare(L.next?.yt ?? null);
      return;
    }
    if (t.isBad(target.yt)) {
      refused(target);
      return;
    }
    // 暂停: held where it is (a song this page hasn't started yet, or a switch into one that lands
    // meanwhile, waits for 播放, from where the room is)
    if (held) {
      if (target.room) t.pause();
      return;
    }
    // (ready, and allowed to start by itself, it says when through `timed`: the DJ lets go then;
    // else the DJ gives way once the song is heard; 播放 after 暂停 carries it on)
    t.play(target.yt, target.at, whenOf(target.at, target.bar));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, target?.at, held]);

  // 快退, 快进 and the bar dragged (a phone's): the room's place in the song moved, and the video here
  // goes to it. (播放 after 暂停 moves the song's start by the time it was held, and the room hears
  // from here where the video is: the video's there already)
  const was = useRef<{ id: string; at: number; paused: boolean } | null>(null);
  useEffect(() => {
    const w = was.current;
    was.current = tubeSong ? { id: tubeSong.id, at: tubeSong.at, paused: held } : null;
    if (!tubeSong || !w || w.id !== tubeSong.id || w.at === tubeSong.at) return;
    tube.current?.goTo(tubeSong.yt, ((d.paused || now()) - tubeSong.at) / 1000, w.paused === held ? SAME_S : SAME_HELD_S, w.paused === held);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tubeSong?.id, tubeSong?.at, held]);

  // where the video really is in the song (an ad before it or in it, a slow start, a jump that had to
  // load): the room's told when they're apart, so the phones' bar, the TV's and what comes next are
  // right, and the floor dances from the song's own start
  const sayPlace = useRef(place);
  sayPlace.current = place;
  const roomAt = tubeSong?.at ?? 0;
  const playingYt = tubeSong?.yt ?? null;
  const playingId = tubeSong?.id ?? null;
  const near = tubeSong?.step ? CLOSE_MS : APART_MS;
  useEffect(() => {
    if (!playingId || !playingYt || held || status !== "playing") return;
    let last = -Infinity;
    const id = window.setInterval(() => {
      const started = tube.current?.startedAt(playingYt) ?? null;
      if (started === null) return;
      const at = Math.round(latest.current.now() + (started - performance.now()));
      if (began && (began.current?.id !== playingId || Math.abs(began.current.at - at) > STEADY_MS)) began.current = { id: playingId, at };
      // (once it matters to a few hundredths: what was made of many looks, not this one)
      const say = began?.current && near === CLOSE_MS ? began.current.at : at;
      if (performance.now() - last < PLACE_GAP_MS || Math.abs(say - roomAt) < near) return;
      last = performance.now();
      sayPlace.current(playingId, say, roomAt);
    }, 500);
    return () => window.clearInterval(id);
  }, [playingId, playingYt, roomAt, held, status, near, began]);

  // 暂停 holds the DJ too (no song, or one not heard yet); 播放 brings it back, unless a song it gave
  // way to plays on
  // (a phone's song file playing: PhoneSong.tsx holds the DJ back while it plays)
  const fileSong = !!d.song?.local;
  // (a fresh speaker, made when the sound stopped, mid-song: it gives way too)
  useEffect(() => {
    if (!speaker) return;
    if (held) speaker.giveWay(true, 0.4);
    else if (away.current) speaker.giveWay(true, 0.3);
    else if (quiet) speaker.giveWay(true, 0);
    else if (!fileSong) speaker.giveWay(false, 0.8);
  }, [held, speaker, fileSong, quiet]);

  // a song on YouTube itself: the DJ's quiet from the tap that opened it there, and after it till the next one's heard
  const wasGone = useRef(false);
  useEffect(() => {
    if (gone) {
      away.current = { yt: THERE };
      speaker?.giveWay(true, 0.3);
    } else if (wasGone.current && !latest.current.target) back(0.6);
    wasGone.current = gone;
  }, [gone, speaker]);

  const said = useRef({ sounds, asks });
  said.current = { sounds, asks };
  useEffect(() => said.current.sounds?.(status === "playing"), [status]);
  const asking = status === "tap" || (status === "ready" && !armed && !!(next || target));
  useEffect(() => said.current.asks?.(asking), [asking]);
  useEffect(
    () => () => {
      said.current.sounds?.(false);
      said.current.asks?.(false);
    },
    [],
  );
  // (any browser but Safari: a tap or a key anywhere on this page is the one it wants)
  useEffect(() => {
    if (status !== "tap") return;
    const go = () => tube.current?.again();
    document.addEventListener("click", go);
    document.addEventListener("keydown", go);
    return () => {
      document.removeEventListener("click", go);
      document.removeEventListener("keydown", go);
    };
  }, [status]);
  // an iPhone's or iPad's one sound is the video's while it plays (speaker.ts `lend`)
  // (or YouTube's own app's, a song there; and straight on from it to the next one's)
  const theirs = appleTouch() && (status === "playing" || status === "starting" || status === "ad" || gone || (!!target?.room && away.current?.yt === THERE));
  useEffect(() => {
    if (!speaker) return;
    speaker.lend(theirs);
    return () => speaker.lend(false);
  }, [speaker, theirs]);

  // this browser wants a tap on the video (Safari, an iPhone: the night's first song), or this
  // page's sound stopped: the room keeps it, the phones say so (said again whenever the room has it
  // otherwise)
  // (a song that's heard needs no tap, whatever this page's own sound, quiet under it, is doing)
  // (a song on YouTube itself: the tap that opens it there)
  const wants = d.song?.out ? !gone : (stopped && status !== "playing") || asking;
  const roomTap = !!d.tap;
  useEffect(() => {
    if (wants !== roomTap) latest.current.tap(wants);
  }, [wants, roomTap]);

  // how long the song is, said once the player knows (and again if the room hasn't got it)
  const songId = tubeSong?.id ?? null;
  const songYt = tubeSong?.yt ?? null;
  const known = d.song?.len ?? 0;
  const sayLen = useRef(len);
  sayLen.current = len;
  useEffect(() => {
    if (!songId || !songYt || known || status !== "playing") return;
    const id = window.setInterval(() => {
      const s = tube.current?.length(songYt) ?? 0;
      if (s > 0) sayLen.current(songId, s);
    }, 1000);
    return () => window.clearInterval(id);
  }, [songId, songYt, known, status]);

  // on the TV, in its corner: playing once it's heard (or the room says it plays, or it wants a
  // tap), ready while it's up next and as its drop comes; over the whole TV while it plays when
  // someone asks from their phone; out of sight between songs (paused, kept)
  const heard = status === "playing" || status === "tap" || status === "paused" || (status === "ad" && !!target);
  const mode = tubeSong || (target && heard) ? "on" : next || target ? "next" : "off";
  return (
    <section className={`dj-tube is-${mode}${mode === "on" && v.full ? " is-full" : ""}${status === "offline" ? " is-offline" : ""}`} aria-hidden={mode === "off" ? true : undefined} aria-label={zh ? "整首歌" : "The whole song"}>
      {/* YouTube's player goes in here (tube.ts): nothing of React's inside it */}
      {/* (the player in a frame of its own: an iPhone's or iPad's keeps one size inside, dj.css) */}
      <div className="dj-tube-slot">
        <div className="dj-tube-frame" ref={slot} />
      </div>
      <div className={`dj-tube-note ${status === "tap" || (mode === "next" && status === "ready" && !armed) ? "is-ask" : ""}`} role="status">
        {status === "offline" ? <EmptyState tone="error" title={zh ? "没连上 YouTube，正在自己重试。检查一下网络" : "Couldn't reach YouTube. Trying again by itself. Check your connection"} action={{ label: zh ? "现在就试" : "Try now", onClick: () => tube.current?.retry() }} /> : mode === "next" ? <NextNote status={status} armed={armed} zh={zh} /> : <OnNote status={held ? (v.full ? "paused" : "playing") : status} zh={zh} />}
      </div>
    </section>
  );
}

/** Under the song up next: how ready it is. */
function NextNote({ status, armed, zh }: { status: TubeStatus; armed: boolean; zh: boolean }) {
  if (status === "bad") return <>{zh ? "YouTube 不让这首在这里放，轮到它放 DJ 的 Remix" : "YouTube won't play this one here. The DJ plays its remix instead"}</>;
  if (status === "ad")
    return (
      <>
        <Loader2 size={16} className="dj-spin" aria-hidden="true" />
        {zh ? "YouTube 先放广告（静音），放完就准备好" : "YouTube is playing an ad first (muted). Ready once it's over"}
      </>
    );
  if (status === "ready" && !armed)
    return (
      <>
        <Hand size={18} aria-hidden="true" />
        {zh ? "这个浏览器要先点一下视频（会响一下），轮到它的时候才能自己开始" : "This browser needs one tap on the video (it plays a moment) to start it by itself when its turn comes"}
      </>
    );
  // (getting ready, or ready: the song's own title card says it's coming, tv/Stage.tsx)
  return null;
}

/** Over the song playing: only what someone has to know or do. */
function OnNote({ status, zh }: { status: TubeStatus; zh: boolean }) {
  if (status === "paused")
    return (
      <>
        <Pause size={18} aria-hidden="true" />
        {zh ? "暂停了，手机上点「播放」接着放" : "Paused. Press Play on a phone to carry on"}
      </>
    );
  if (status === "tap")
    return (
      <>
        <Hand size={18} aria-hidden="true" />
        {tapFirst() ? (zh ? "点一下视频，开始放歌" : "Tap the video to start the music") : zh ? "点一下屏幕，开始放歌" : "Tap the screen to start the music"}
      </>
    );
  if (status === "slow")
    return (
      <>
        <Loader2 size={16} className="dj-spin" aria-hidden="true" />
        {zh ? "网有点慢，这首正在加载，DJ 先接着放" : "The connection is slow. This song is loading, the DJ plays on till then"}
      </>
    );
  if (status === "ad")
    return (
      <>
        <Loader2 size={16} className="dj-spin" aria-hidden="true" />
        {zh ? "YouTube 先放广告，放完就开始，DJ 先接着放" : "YouTube plays an ad first. The song starts after it, the DJ plays on till then"}
      </>
    );
  return null;
}
