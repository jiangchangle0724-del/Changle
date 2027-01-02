/**
 * 打碟 · DJ Booth: the booth's rules on the rooms server. A big screen opened at changle.ca/dj
 * opens the booth by itself; the music starts when that screen (the speaker) says it is playing;
 * then the night runs warm-up → build → peak → wind-down → end, moving on by itself on a clock the
 * host can override, and every set ends 4 hours after its music started.
 *
 * The room also takes and keeps what the table asks of the DJ: 🔥 and ❄️, everyone's style knobs,
 * drop requests and described songs. Turning those into the music is the DJ's (A4, A5), not this.
 * And it runs the beginner deck: the decks and the fader, the pads, the build-up and the drop, the
 * picks, and songs asked for by name, each loaded on the deck off the air for the next drop.
 */
import { SONG_ROWS } from "../../../data/songs";
import { ENERGY, FAKE_MIX, heatLean, LEAN_MS, mixFor, playing } from "../../dj/curve";
import { fillOf, meterAdd, resting, TOSS } from "../../dj/boil";
import { DANMU, DANMU_READY, maskDanmu } from "../../dj/danmu";
import { ahead, mostSay, midnightOk, wants } from "../../dj/midnight";
import { PLAN } from "../../dj/plan";
import { relayHints } from "../../dj/relayHints";
import { other, relayAct, relayLeave, relayTimer, relayView, type RelayHelp, type RelayState } from "../../dj/relay";
import { SFX, SFX_TIMES } from "../../dj/sfx";
import { okStep, TAPS } from "../../dj/step";
import { aim, beatAt, beatMsOf, chargeNow, cued, deckWeights, freshDeck, grade, hasB, leader, offAir, onAir, reaim, reqOrder, rested, styleOn } from "../../dj/deck";
import { hintOf, styleForRequest, trackFor } from "../../dj/requests";
import {
  ASK_CHARS,
  ASKS_EACH,
  CHECKED,
  CRATE_MAX,
  DECK,
  DJ_TIMES,
  FIRE_TAKE_MS,
  KEEP_DONE,
  KNOB_STEP,
  MOVES,
  OVER_SONG,
  PAD_IDS,
  QUEUE_MAX,
  REQ_CHARS,
  CHEER,
  CLOSER,
  GIFT,
  BDAY_WORDS,
  SET_PHASES,
  SHARED_BY,
  SONG_SENT,
  STYLE_IDS,
  WAITING,
  MIX_FX,
  MIX_KNOBS,
  MIXER,
  freshMixer,
  type MixFx,
  type MixKnob,
  type CrateSong,
  type DjPhase,
  type PadId,
  type RoomState,
  type SetPhase,
  type SongReq,
  type StyleId,
  type Track,
} from "../../dj/types";
import type { DeckView, DjTrack, DjView } from "../../protocol";
import { YT_ID } from "../../dj/youtube";
import { fromRow, type Song } from "../../songs";
import { clean, num, type Api, type GameDef } from "../api";

/** 🔥 and ❄️ presses kept (each) */
const KEEP_REACTS = 40;
const KEEP_DROPS = 20;
/** The speaker reports at most this often (it sends once a minute; a screen can't be kicked). */
const STATS_GAP_MS = 30_000;

function fresh(set: number): RoomState {
  return {
    phase: "wait",
    liveAt: 0,
    phaseAt: 0,
    nextAt: 0,
    capAt: 0,
    seenAt: 0,
    mix: mixFor("wait", FAKE_MIX),
    source: "fake",
    fires: [],
    total: {},
    colds: [],
    knobs: {},
    drops: [],
    queue: [],
    speaker: { at: 0, stalls: 0, resets: 0, seconds: 0 },
    set,
    deck: freshDeck(),
    crate: [],
    crateV: 0,
    mine: false,
    voice: true,
    shuffle: false,
    // (点歌模式 always since Nov 12: the phones have the player, not the deck)
    juke: true,
    rev: 2,
    full: false,
    danmu: [],
    danmuN: 0,
    danmuOn: true,
    danmuAt: {},
    dancer: true,
    closerAt: 0,
    walks: false,
    wearAt: 0,
    wear: 0,
    sfxAt: {},
    sfxLast: [],
    cheerAt: {},
    autoNext: true,
    tossAt: {},
    heat: { m: 0, at: 0 },
    boil: { at: 0, n: 0 },
    first: { list: [], done: null, on: true },
    plan: null,
    relay: null,
    relayPast: { seen: [], best: 0 },
  };
}

/** A booth saved before a field existed gets it empty (the state is stored whole). */
function norm(s: RoomState): RoomState {
  s.colds ??= [];
  s.knobs ??= {};
  s.drops ??= [];
  s.queue ??= [];
  s.crate ??= [];
  s.crateV ??= 0;
  s.mine ??= false;
  s.voice ??= true;
  s.shuffle ??= false;
  // a booth saved before Nov 12 goes over to 点歌模式 once (the phones' deck is gone: Steve, "不需要drop了")
  if ((s.rev ?? 0) < 2) {
    s.juke = true;
    s.rev = 2;
  }
  s.full ??= false;
  // (跟着跳's counts, kept by a booth from before Steve took it out on Nov 14: let go of)
  const old = s as unknown as Record<string, unknown>;
  delete old.dance;
  delete old.danceBar;
  delete old.combo;
  s.danmu ??= [];
  s.danmuN ??= 0;
  s.danmuOn ??= true;
  s.danmuAt ??= {};
  s.dancer ??= true;
  s.closerAt ??= 0;
  s.walks ??= false;
  s.wearAt ??= 0;
  s.wear ??= 0;
  s.sfxAt ??= {};
  s.sfxLast ??= [];
  s.cheerAt ??= {};
  s.autoNext ??= true;
  s.tossAt ??= {};
  s.heat ??= { m: 0, at: 0 };
  s.boil ??= { at: 0, n: 0 };
  s.first ??= { list: [], done: null, on: true };
  s.plan ??= null;
  s.relay ??= null;
  s.relayPast ??= { seen: [], best: 0 };
  s.seenAt ??= 0;
  // a deck saved before a field existed gets it fresh
  s.deck = { ...freshDeck(), ...s.deck };
  return s;
}

/* ------------------------------------------------------------------ the beginner deck */

/** What the speaker plays follows the decks: their styles, blended by the fader. */
function syncMix(s: RoomState) {
  s.mix = { ...s.mix, weights: deckWeights(s.deck) };
}

/** The floor's pick goes on the deck that's off the air (unless it's what's on the air already). */
function load(s: RoomState) {
  const d = s.deck;
  const next = leader(d.votes);
  // (a song asked for, up next, has that deck until its drop)
  if (next && !d.up && styleOn(d, onAir(d)) !== next) {
    if (offAir(d) === "b") d.b = next;
    else d.a = next;
  }
  syncMix(s);
}

/** The taps waiting, added to the build-up (no faster than DECK.maxRise a second); full arms the drop. */
function fold(s: RoomState, api: Api) {
  const d = s.deck;
  const now = api.now;
  const since = Math.min(1000, Math.max(0, now - d.chargeAt));
  const rise = Math.min(d.pending * DECK.tapStep, (DECK.maxRise * since) / 1000);
  d.charge = Math.min(1, chargeNow(d, now) + rise);
  d.chargeAt = now;
  d.pending = 0;
  if (d.charge >= 1) arm(s, api);
}

/** The build-up is full: the countdown to the next drop bar starts. */
function arm(s: RoomState, api: Api) {
  const d = s.deck;
  const t = aim(d.grid, api.now);
  // a swap when the floor's pick is cued on the deck off the air (and really plays there)
  d.drop = { ...t, misses: 0, auto: false, hits: [], to: cued(d, s.source === "lyria") ?? onAir(d) };
  d.charge = 1;
  api.timer("drop", t.at);
}

/** The drop lands: the fader jumps to its deck, the build-up starts over. */
function land(s: RoomState, api: Api) {
  const d = s.deck;
  const dr = d.drop!;
  d.last = { at: dr.at, bar: dr.bar, hits: dr.hits, auto: dr.hits.length === 0, to: dr.to, style: styleOn(d, dr.to) ?? d.a, ...(dr.quiet ? { quiet: true } : {}) };
  for (const h of dr.hits) if (h.grade === "perfect") d.perfects[h.pid] = (d.perfects[h.pid] ?? 0) + 1;
  const was = onAir(d);
  d.fader = dr.to === "b" ? 1 : 0;
  d.faderBy = null;
  d.drop = null;
  d.charge = 0;
  d.chargeAt = api.now;
  d.pending = 0;
  // the drop hits whole: the mixer's knobs go back to 0 on its bar (its effects stay on)
  d.mixer = { ...d.mixer, knobs: freshMixer().knobs, knobBy: {}, knobAt: {} };
  // the decks swapped: the picks were for this one, they start over; a song asked for plays now
  if (onAir(d) !== was) swapped(s, api);
  syncMix(s);
  // the drop didn't go into the song up next (its deck wasn't playing it yet): it waits again
  if (d.up) api.timer("req", api.now + (s.juke ? DECK.jukeWaitMs : DECK.reqWaitMs));
  else nextReq(s, api);
  refill(s, api);
  // a host's song still ending (the drop stayed on it): the DJ tries again in a moment
  if (d.ending) api.timer("end", api.now + 3000);
}

/**
 * The decks swapped (a drop, or the fader across the middle): the picks start over; a song asked
 * for, up next, is on the air now (its remix plays; the screens name it for a while), and one that
 * was playing went off the air.
 */
function swapped(s: RoomState, api: Api) {
  const d = s.deck;
  d.votes = {};
  d.ending = null;
  api.clear("end");
  if (d.up) {
    // (导入歌单 from another app: no video found in time, it plays as the DJ's remix)
    delete d.up.find;
    d.now = d.up;
    // its player's next song waits behind the others' for a while; the recap keeps it
    d.reqOn[d.up.by] = api.now;
    d.heard = keep([...d.heard, d.up], DECK.heardMax);
    // 真歌时间: a song from YouTube plays whole on the big screen, from the drop's bar (the screen
    // had it ready while it was up next; the DJ lets go with the drop's boom); so does a song file a
    // phone sent it (Nov 13), unless the night plays the host's songs on the decks
    const whole = d.up.yt ? { yt: d.up.yt } : d.up.local && !d.local ? { local: d.up.local, ...(d.up.video ? { video: true as const } : {}) } : null;
    if (whole) {
      d.song = { id: d.up.id, ...whole, by: d.up.by, at: api.now, ...(d.up.out && whole.yt ? { out: true as const } : {}) };
      // 唱歌模式: a karaoke video sung along to, its lyrics over the whole TV
      if (d.up.sing && whole.yt && !d.up.out) {
        d.song.sing = true;
        if (!s.full) {
          s.full = true;
          d.song.full = true;
        }
      }
      // (a switch that landed while the room was paused: its time starts with 播放)
      if (!d.paused) api.timer("song", d.song.at + wholeMs(s));
    }
    d.up = null;
    api.clear("req");
    api.timer("now", api.now + DECK.reqPlayMs);
  } else if (d.now) {
    d.now = null;
    api.clear("now");
  }
  air(s, api);
}

/** How long the song playing whole may: a file from a phone its own length and a little (a long video), another DECK.songMaxMs. */
function wholeMs(s: RoomState) {
  const id = s.deck.song?.local;
  const file = id ? s.crate.find((x) => x.id === id) : undefined;
  return Math.max(DECK.songMaxMs, file ? (file.s + 30) * 1000 : 0);
}

/**
 * 真歌时间 is over (the big screen says the song ended, someone skipped it, or the time ran out): the
 * DJ comes back, and plays a while before it drops into the next song asked for by itself (songs and
 * the DJ take turns); the table can build up and drop into it sooner. 点歌模式: the next song at once
 * (`straight`); where it can't be yet (its video still looked for) or shouldn't (`between`: this one never played, or
 * it's midnight), in a few seconds, the DJ just between them, or, `soon` (切歌), the switch into it starts now.
 */
function songOver(s: RoomState, api: Api, soon = false, between = false) {
  const d = s.deck;
  // 唱歌模式: the big screen's 唱完了 (who sang, the cheers); the video back in its corner
  const was = d.song;
  if (was?.sing) {
    // (one skipped as it began, or that never played: nobody sang)
    if (api.now - was.at >= DECK.sungMs) d.sung = { id: was.id, by: was.by, n: was.cheers ?? 0, at: api.now };
    // (on the night's list too, for the poster's 麦霸)
    const h = d.heard.find((x) => x.id === was.id);
    if (h) h.cheers = was.cheers ?? 0;
  }
  if (was?.full && s.full) s.full = false;
  d.song = null;
  d.tap = false;
  api.clear("song");
  if (!d.up) nextReq(s, api);
  if (!d.up || d.drop) return;
  if (!between && straight(s, api)) return;
  if (soon) autoDrop(s, api, "req", DECK.ctlBeats);
  else api.timer("req", api.now + (s.juke ? DECK.jukeGapMs : DECK.songGapMs));
}

/**
 * 点歌模式: the song up next is on, now (Steve on Dec 24: "我要每首歌结束后就自动放下一首歌，不需要停顿"; till then about five seconds
 * of the DJ in between, which an iPhone as the TV played as silence). Only one that plays whole, its video known; the
 * DJ's remix waits for its deck. False: it isn't on.
 */
function straight(s: RoomState, api: Api): boolean {
  const d = s.deck;
  if (!s.juke || !playing(s.phase) || d.song || d.drop || d.paused || !d.up || d.up.find || !(d.up.yt || (d.up.local && !d.local))) return false;
  d.drop = { ...aim(d.grid, api.now, 0, 1), at: api.now, cue: api.now, misses: 0, auto: true, hits: [], to: offAir(d), quiet: true };
  api.clear("drop");
  land(s, api);
  return true;
}

/**
 * The night's first song asked for (Dec 25: the TV opens straight into the party, on a song of the DJ's own choosing):
 * with only those played so far (not a list someone had the DJ pick), it goes on now, not after the one playing: 点一首，马上放.
 */
function cutIn(s: RoomState, api: Api) {
  const d = s.deck;
  if (!s.juke || !d.song || d.paused || d.drop || !d.up || d.up.auto || d.up.find || !(d.up.yt || (d.up.local && !d.local))) return;
  if (!d.heard.every((r) => r.auto && !r.plan)) return;
  // (one nobody heard, the TV still waiting for its tap: not on the night's list)
  if (!d.song.len) d.heard = d.heard.slice(0, -1);
  songOver(s, api, true);
}

/** The recap's record (今晚回顾): what's on the air, kept each time it changes. */
function air(s: RoomState, api: Api) {
  if (!playing(s.phase)) return;
  const d = s.deck;
  const style = d.local ? "mine" : (styleOn(d, onAir(d)) ?? d.a);
  if (d.aired.at(-1)?.style === style) return;
  d.aired = keep([...d.aired, { at: api.now, style }], DECK.airedMax);
}

/** How often the room reads the floor again while it reacts (on a fixed grid: presses in between
 *  don't move the timer). */
const READ_MS = 15_000;

/**
 * 读场 (the plan's reading of the room): the last minute's 🔥 and ❄️ lean the stretch's energy,
 * the density and brightness Lyria plays (`heatLean`); read again every 15 s while the floor
 * reacts, back to the stretch's own a minute after it stops.
 */
function readRoom(s: RoomState, api: Api) {
  if (!playing(s.phase)) return;
  const lean = heatLean(s.fires, s.colds, api.now);
  const m = mixFor(s.phase, s.mix, lean);
  if (m.density !== s.mix.density || m.brightness !== s.mix.brightness) s.mix = { ...s.mix, density: m.density, brightness: m.brightness };
  const last = Math.max(s.fires.at(-1)?.at ?? 0, s.colds.at(-1)?.at ?? 0);
  if (api.now - last < LEAN_MS || lean !== 0) api.timer("heat", Math.ceil((api.now + 1) / READ_MS) * READ_MS);
  else api.clear("heat");
}

/**
 * The next song asked for goes on the deck off the air (its style there; the picks wait for it),
 * once the music plays and no drop is on its way; if the table hasn't dropped into it in
 * DECK.reqWaitMs, the DJ does (timer "req").
 */
function nextReq(s: RoomState, api: Api) {
  const d = s.deck;
  if (d.up || d.drop || !playing(s.phase)) return;
  const r = takeNext(s, api);
  if (r) putUp(s, r, api);
}

/** The next song, taken off the 歌单: the one asked for whose turn it is, else the DJ's own list's (null: none can play now). */
const takeNext = (s: RoomState, api: Api): SongReq | null => (s.deck.reqs.length ? takeAsked(s, api) : null) ?? takePlanned(s, api);

/**
 * DJ 配歌 (Dec 21, plan.ts): the next of the DJ's own list, as the table's (`auto`: one asked for goes
 * before it), skipping any the table heard tonight already. None on a night of the host's own songs.
 */
function takePlanned(s: RoomState, api: Api): SongReq | null {
  const d = s.deck;
  if (d.local) return null;
  for (;;) {
    const one = s.plan?.songs.shift();
    if (!one) return null;
    const [yt, text, artist] = one;
    if (d.heard.some((r) => r.yt === yt)) continue;
    return { id: trackId(s, api), by: SHARED_BY, text, ...(artist ? { artist } : {}), yt, ytT: text, style: styleForRequest(`${text} ${artist}`), track: trackFor(text), at: api.now, auto: true, plan: true };
  }
}

/** The song asked for whose turn it is, taken off the 歌单 (null: none can play now). */
function takeAsked(s: RoomState, api: Api): SongReq | null {
  const d = s.deck;
  // a night of the host's songs plays the ones asked for from them (the others wait for the stand-in)
  const ok = (r: SongReq) => !d.local || (!!r.local && s.crate.some((x) => x.id === r.local));
  // first come, first played, but one player's two songs 10 minutes apart: the others' go first
  // (alone, it plays: nobody's turn is taken); the host's 随机: any of the waiting ones (of the
  // rested players', while there are some)
  const all = reqOrder(d.reqs, d.reqOn, api.now).filter(ok);
  if (!all.length) return null;
  // (歌单空了自动续歌: the speaker's pick only once no song asked for waits, 随机 too)
  const asked = all.filter((r) => !r.auto);
  const line = asked.length ? asked : all;
  const fair = line.filter((r) => rested(d.reqOn, r.by, api.now));
  const from = fair.length ? fair : line;
  // (one 上一曲 put back comes first, 随机 or not)
  const first = line[0].back ? line[0] : s.shuffle ? from[api.int(from.length)] : line[0];
  return d.reqs.splice(d.reqs.indexOf(first), 1)[0];
}

/**
 * Another song goes in on the switch already on its way (点歌模式's quiet one: the speaker keeps its
 * bar), its style on that deck; none, the switch goes to the DJ.
 */
function retarget(s: RoomState, r: SongReq | null) {
  const d = s.deck;
  d.up = r;
  if (!r || !d.drop) return;
  if (d.local) d.songs[d.drop.to] = r.local!;
  else if (d.drop.to === "b") d.b = r.style;
  else d.a = r.style;
  syncMix(s);
}

/** Whether another video can be looked for in the place of one that won't play: once a song, by the
 *  name it goes by. (One from another app's playlist was found by its name to begin with.) Two of those
 *  refused as well, and it's YouTube that won't play on this screen, whatever the video: no more
 *  searches for it, they're the whole site's (till one does play: `len`). Theirs to sing: its next KTV
 *  version, `singTries` videos in all. */
const mend = (r: SongReq, d: RoomState["deck"]) => !!r.text && (d.lostN ?? 0) < 2 && (r.sing ? (r.tries ?? 0) < DECK.singTries - 1 : !r.lost && !r.from);
/** What `r` is while another video is looked for in the place of `yt`. */
const mended = (r: SongReq, yt: string): SongReq => ({ ...r, find: true, lost: yt, ...(r.sing ? { tries: (r.tries ?? 0) + 1 } : {}) });

/** `r` is up next: its style (or the host's song) on the deck off the air, the picks waiting for it. */
function putUp(s: RoomState, r: SongReq, api: Api) {
  const d = s.deck;
  d.up = r;
  if (d.local) d.songs[offAir(d)] = r.local!;
  else if (offAir(d) === "b") d.b = r.style;
  else d.a = r.style;
  d.votes = {};
  syncMix(s);
  // (导入歌单 from another app: a moment more for the speaker to find its video)
  api.timer("req", api.now + (s.juke ? (r.find ? DECK.findMs : DECK.jukeWaitMs) : DECK.reqWaitMs));
}

/**
 * The DJ starts the countdown itself (an `auto` drop: anyone can still press for a grade) into the
 * deck off the air, once that deck really plays what it should; else it tries again in a moment.
 */
function autoDrop(s: RoomState, api: Api, key: "req" | "end", beats: number = DECK.jukeBeats) {
  const d = s.deck;
  if (d.drop) return;
  // a whole song plays: the DJ drops once it's over
  if (d.song) {
    api.timer(key, api.now + 5000);
    return;
  }
  // 点歌模式 doesn't wait for the DJ's deck to have a YouTube song's style: the song plays whole
  // (the DJ quiet under it), and that deck has its length to get there
  const juke = s.juke;
  const whole = !!d.up?.yt || (!!d.up?.local && !d.local);
  const side = juke && whole && key === "req" ? offAir(d) : cued(d, s.source === "lyria");
  if (!side) {
    api.timer(key, api.now + (key === "end" ? 3000 : 5000));
    return;
  }
  // (点歌模式: the switch, on a bar a few seconds on, no countdown and no boom)
  const t = juke ? aim(d.grid, api.now, beats, 1) : aim(d.grid, api.now);
  d.drop = { ...t, misses: 0, auto: true, hits: [], to: side, ...(juke ? { quiet: true } : {}) };
  d.charge = juke ? 0 : 1;
  d.chargeAt = api.now;
  api.timer("drop", t.at);
}

/* ------------------------------------------------------------------ a night of the host's songs */

/**
 * The next of the host's songs: one not played tonight, other than `not` (the one on the other deck);
 * all played, they start over (so two songs take turns; one alone has nothing to follow it).
 */
function pickSong(s: RoomState, api: Api, not: string | null): string | null {
  const d = s.deck;
  let pool = s.crate.filter((x) => x.id !== not && !d.played.includes(x.id));
  if (!pool.length) {
    d.played = not ? [not] : [];
    pool = s.crate.filter((x) => x.id !== not);
  }
  return pool.length ? pool[api.int(pool.length)].id : null;
}

/**
 * On a night of the host's songs every deck has one: the deck on the air keeps its own (counted as
 * played), and the deck off the air the next (the one asked for, when one is up next; a fresh pick
 * when it still holds the one that just went off the air).
 */
function refill(s: RoomState, api: Api) {
  const d = s.deck;
  if (!d.local) return;
  const has = (id: string | null): id is string => !!id && s.crate.some((x) => x.id === id);
  const on = onAir(d);
  const off = offAir(d);
  if (!has(d.songs[on])) d.songs[on] = pickSong(s, api, d.songs[off]);
  const playingNow = d.songs[on];
  if (playingNow && !d.played.includes(playingNow)) d.played = [...d.played, playingNow].slice(-CRATE_MAX);
  if (d.up?.local) return;
  const next = d.songs[off];
  if (!has(next) || d.played.includes(next)) d.songs[off] = pickSong(s, api, d.songs[on]);
}

/** The music now comes from the host's songs, or no longer does. */
function setLocal(s: RoomState, on: boolean, api: Api) {
  const d = s.deck;
  if (d.local === on) return;
  d.local = on;
  d.ending = null;
  api.clear("end");
  // what's up next was for the other kind of night: back to the front of the line
  if (d.up && !!d.up.local !== on && on) {
    d.reqs.unshift(d.up);
    d.up = null;
    api.clear("req");
  }
  d.votes = {};
  refill(s, api);
  nextReq(s, api);
  air(s, api);
}

/** The host's songs a view shows: the two on the decks, by name. */
const crateSong = (s: RoomState, id: string | null): CrateSong | null => (id ? (s.crate.find((x) => x.id === id) ?? null) : null);

/** The song list by id (made the first time a song is asked for from it). */
let LIBRARY: Map<number, (typeof SONG_ROWS)[number]> | null = null;
function listed(id: unknown): Song | null {
  if (typeof id !== "number" || !Number.isSafeInteger(id)) return null;
  LIBRARY ??= new Map(SONG_ROWS.map((r) => [r[0], r]));
  const r = LIBRARY.get(id);
  return r ? fromRow(r) : null;
}

/**
 * A song a phone found on YouTube (a link, or a search): [video id, its title, its channel], every
 * field checked, else null. It plays whole on the big screen, in YouTube's player.
 */
function fromYt(v: unknown): { id: string; t: string; a: string } | null {
  if (!Array.isArray(v) || v.length !== 3) return null;
  const [id, t, a] = v as unknown[];
  if (typeof id !== "string" || !YT_ID.test(id)) return null;
  // (word-filtered, as the 弹幕 are: the whole table reads them since Dec 21)
  const title = maskDanmu(cleanAsk(t, REQ_CHARS.max));
  if (!title) return null;
  return { id, t: title, a: maskDanmu(cleanAsk(a, 40)) };
}

/** The phone's own mark on what it asks for. */
const KEY = /^[a-z0-9]{1,12}$/;
const keyOf = (v: unknown) => (typeof v === "string" && KEY.test(v) ? v : undefined);
/** Whether the room has that very tap already (a phone that didn't hear back says it again). */
const taken = (d: RoomState["deck"], by: string, key: string | undefined) => !!key && [d.up, d.now, ...d.reqs, ...d.heard.slice(-5)].some((r) => r?.by === by && r.key === key);

/**
 * A song asked for (`by`: a player, or the big screen's own 点歌, `SHARED_BY`): its remix goes on
 * the deck off the air, in its style; `each`, how many `by` can have in the 歌单 (the one up next
 * counted). False: not taken (too soon after their last, the list full, or nothing to play).
 * `gap`: one a second from a phone (a song file it sent, the moment the big screen has it: no).
 */
function ask(s: RoomState, by: string, g: { [k: string]: unknown }, api: Api, each: number, gap = true, chip = true): boolean {
  const d = s.deck;
  const now = api.now;
  if (s.phase === "end" || (gap && (d.reqAt[by] ?? -Infinity) > now - DECK.reqGapMs)) return false;
  const theirs = d.reqs.filter((r) => r.by === by).length + (d.up?.by === by ? 1 : 0);
  const key = keyOf(g.key);
  if (d.reqs.length >= DECK.reqMax || theirs >= each || taken(d, by, key)) return false;
  let r: SongReq;
  const c = typeof g.local === "string" ? s.crate.find((x) => x.id === g.local) : undefined;
  if (d.local || c) {
    // a song file on the big screen's computer (named for everyone): on a night of the host's
    // songs the only kind, on the decks; else one a phone sent, played whole like a YouTube one
    if (!c) return false;
    r = { id: trackId(s, api), by, text: c.t, ...(c.a ? { artist: c.a } : {}), local: c.id, ...(c.v ? { video: true as const } : {}), style: styleForRequest(`${c.t} ${c.a}`), track: trackFor(c.t), at: now };
  } else {
    // picked from the song list: its title and artist, the list's (the whole table reads them);
    // with the phone's YouTube find for it, or one found on YouTube by itself (a link, a search):
    // the whole song plays on the big screen, the DJ's remix in its style after; or the name they
    // typed (the remix alone)
    const song = listed(g.song);
    const yt = fromYt(g.yt);
    const text = song ? song.t : yt ? yt.t : maskDanmu(cleanAsk(g.text, REQ_CHARS.max));
    if (Array.from(text).length < REQ_CHARS.min) return false;
    const style = song ? styleForRequest(`${song.t} ${song.a} ${song.ae}`, hintOf(song)) : styleForRequest(yt ? `${yt.t} ${yt.a}` : text);
    const tube = yt ? { yt: yt.id, ytT: yt.t, ...(g.out === true ? { out: true as const } : {}) } : {};
    const what = song ? { artist: song.a, song: song.id, ...tube } : yt ? { ...(yt.a ? { artist: yt.a } : {}), ...tube } : {};
    r = { id: trackId(s, api), by, text, ...what, style, track: trackFor(text), at: now };
  }
  // 点给谁: who it's for and a line to them (either may be left out; the 弹幕's word filter on both:
  // the whole room reads them on the TV), a birthday song
  const to = maskDanmu(cleanAsk(g.to, GIFT.to));
  const note = maskDanmu(cleanAsk(g.note, GIFT.note));
  if (to) r.to = to;
  if (note) r.note = note;
  if (g.bday === true || (note && BDAY_WORDS.test(note))) r.bday = true;
  if (g.sing === true) r.sing = true;
  if (key) r.key = key;
  if (g.auto === true) {
    // 歌单空了自动续歌: the speaker's pick, with its video, one at a time, while the host has it on
    if (by !== SHARED_BY || !s.autoNext || !r.yt || d.reqs.some((x) => x.auto) || d.up?.auto) return false;
    r.auto = true;
  } else if (d.up?.auto && !d.drop) {
    // a song asked for goes before the speaker's pick up next (that one waits after it)
    d.reqs.push(d.up);
    d.up = null;
    api.clear("req");
  }
  // (one of the DJ's list asked for: theirs now, not played twice)
  if (r.yt && !r.auto && s.plan) {
    d.reqs = d.reqs.filter((x) => !x.plan || x.yt !== r.yt);
    s.plan.songs = s.plan.songs.filter((x) => x[0] !== r.yt);
  }
  d.reqAt[by] = now;
  d.reqs.push(r);
  // (the TV's chip, "Mia 点了一首歌": not for the speaker's own pick; one for a whole playlist)
  if (!r.auto && chip) api.fx("req", by);
  const first = !d.heard.length && !d.song && !d.up;
  nextReq(s, api);
  // (the DJ's opening song: on at once; and the first one asked for takes its place)
  if (r.auto && first) straight(s, api);
  else cutIn(s, api);
  return true;
}

/**
 * 导入歌单 from another app (网易云, QQ 音乐, Spotify): a song by its name and singer there, on `by`'s
 * 歌单, its video to be found on YouTube when it's up next (`find`). Both word-filtered: the whole
 * table reads them. Checked as a song asked for by name otherwise (room on the 歌单, theirs).
 */
function named(s: RoomState, by: string, one: unknown, from: "ne" | "qq" | "sp" | "am", sing: boolean, api: Api): boolean {
  if (!Array.isArray(one)) return false;
  const text = maskDanmu(cleanAsk(one[0], REQ_CHARS.max));
  const artist = maskDanmu(cleanAsk(one[1], 60));
  if (Array.from(text).length < REQ_CHARS.min) return false;
  const d = s.deck;
  const theirs = d.reqs.filter((r) => r.by === by).length + (d.up?.by === by ? 1 : 0);
  if (s.phase === "end" || d.reqs.length >= DECK.reqMax || theirs >= DECK.reqEach) return false;
  const r: SongReq = { id: trackId(s, api), by, text, ...(artist ? { artist } : {}), from, find: true, ...(sing ? { sing: true as const } : {}), style: styleForRequest(`${text} ${artist}`), track: trackFor(text), at: api.now };
  d.reqAt[by] = api.now;
  d.reqs.push(r);
  nextReq(s, api);
  return true;
}

/** A song taken back off the 歌单, or from up next: `by`'s own, or any by the host. */
function unask(s: RoomState, id: unknown, by: string, host: boolean, api: Api): boolean {
  const d = s.deck;
  const i = d.reqs.findIndex((r) => r.id === id);
  if (i >= 0) {
    if (d.reqs[i].by !== by && !host) return false;
    d.reqs.splice(i, 1);
    return true;
  }
  // up next: its deck keeps the style, the picks are back (and the next one asked for comes up)
  if (!d.up || d.up.id !== id || (d.up.by !== by && !host)) return false;
  d.up = null;
  api.clear("req");
  nextReq(s, api);
  return true;
}

/** 点歌模式 on or off (no build-up, no DROP, no picks: the songs asked for one after another). */
function setJuke(s: RoomState, on: boolean, api: Api): boolean {
  if (s.juke === on) return false;
  s.juke = on;
  const d = s.deck;
  if (on) {
    d.charge = 0;
    d.pending = 0;
    d.chargeAt = api.now;
    d.votes = {};
  }
  // a song up next waits as long as the deck it's in now says (a song playing: it waits for that)
  if (d.up && !d.drop) api.timer("req", api.now + (on ? DECK.jukeWaitMs : DECK.reqWaitMs));
  return true;
}

/* ------------------------------------------------------------------ the phones' player */

/**
 * The player on every phone (Steve on Nov 12: "手机上点完歌后可以直接在玩家手机上一键播放，切歌，暂停，
 * 上一曲"), anyone at the table's or the shared phone's: 暂停 holds the room's music, 播放 carries it
 * on, 切歌 plays the next song now, 上一曲 the one before again. False: nothing to do (no music yet,
 * nothing to skip to, a switch already on its way, or another phone's 切歌 a moment ago).
 */
function control(s: RoomState, what: unknown, api: Api): boolean {
  if (!playing(s.phase)) return false;
  const d = s.deck;
  // (a song on YouTube itself: nothing of it here to hold)
  if (what === "pause") return !d.song?.out && hold(s, api);
  if (what === "play") return carryOn(s, api);
  if (what !== "next" && what !== "prev") return false;
  // (a switch on its way with a countdown can't be taken back; a quiet one (点歌模式) takes
  // another song on its bar; and two phones pressing at once skip one song, not two)
  if ((d.drop && !d.drop.quiet) || api.now - d.ctlAt < DECK.ctlGapMs) return false;
  if (!(what === "next" ? skip(s, api) : stepBack(s, api))) return false;
  d.ctlAt = api.now;
  return true;
}

/** 暂停: the song's video stops where it is, the DJ goes quiet, and nothing comes up next. */
function hold(s: RoomState, api: Api): boolean {
  const d = s.deck;
  if (d.paused) return false;
  d.paused = api.now;
  api.clear("song");
  api.clear("req");
  return true;
}

/**
 * No screen plays the night (Dec 23): it holds where it stopped, `at` (the TV's line closed then), as
 * 暂停 would, so nobody's song goes by unheard, until a screen plays again (its 播放: `carryOn`).
 */
function stand(s: RoomState, at: number, api: Api): boolean {
  const d = s.deck;
  if (d.still || !playing(s.phase)) return false;
  d.still = true;
  // (held already by someone at the table: from then, and it stays held when a screen is back)
  if (hold(s, api)) d.paused = Math.min(api.now, Math.max(at, d.song?.at ?? 0));
  else d.keep = true;
  return true;
}

/**
 * A screen plays the night again: on from where it stood. Somebody at the table had paused it before the screen went (an
 * iPad left on 暂停 goes dark, or loads its page again): it stays paused till a 播放 (Steve on Dec 26: "视频点了暂停过一会却会
 * 自动播放").
 */
function backOn(s: RoomState, api: Api): boolean {
  const d = s.deck;
  if (!d.still) return false;
  if (!d.keep) return carryOn(s, api);
  d.still = false;
  delete d.keep;
  return true;
}

/** 播放 after 暂停: the song carries on from where it stopped (else the DJ), and what's up next comes up again. */
function carryOn(s: RoomState, api: Api): boolean {
  const d = s.deck;
  if (!d.paused) return false;
  const held = api.now - d.paused;
  d.paused = 0;
  d.still = false;
  delete d.keep;
  if (d.song) {
    d.song = { ...d.song, at: d.song.at + held };
    api.timer("song", d.song.at + wholeMs(s));
    cutIn(s, api);
  } else if (d.up && !d.drop) api.timer("req", api.now + (s.juke ? DECK.jukeGapMs : DECK.reqWaitMs));
  return true;
}

/**
 * 快退 30 秒 and 快进 30 秒 (Steve on Nov 18: "手机控制端也要有一个快进和快退30秒的功能"): the song playing
 * whole jumps `by` seconds on (back, less than nothing), never to before its start; paused, it stays
 * paused there. Past its end, it ends (the big screen says so). False: no song playing whole.
 */
function seek(s: RoomState, g: { [k: string]: unknown }, api: Api): boolean {
  const d = s.deck;
  if (!playing(s.phase) || !d.song || d.song.out) return false;
  const here = d.paused || api.now;
  const into = here - d.song.at;
  let to: number;
  if (typeof g.to === "number" && Number.isFinite(g.to)) {
    // (Dec 21: the bar dragged, to a place in the song; never past its last moments)
    to = Math.round(Math.max(0, Math.min(d.song.len ? Math.max(0, d.song.len - 2) : wholeMs(s) / 1000, g.to))) * 1000;
  } else if (typeof g.by === "number" && Number.isFinite(g.by)) to = Math.max(0, into + Math.round(Math.max(-DECK.seekMaxS, Math.min(DECK.seekMaxS, g.by))) * 1000);
  else return false;
  if (to === into) return false;
  d.song = { ...d.song, at: here - to };
  if (!d.paused) api.timer("song", d.song.at + wholeMs(s));
  return true;
}

/**
 * 切歌: the song playing ends now, the next straight on (the DJ for a bar or so between); none
 * playing, the one up next now; on its way in already, that one's skipped too and the one after it
 * goes in on the same bar (none after it: the DJ plays on).
 */
function skip(s: RoomState, api: Api): boolean {
  const d = s.deck;
  if (d.drop) {
    if (!d.up) return false;
    d.paused = 0;
    retarget(s, takeNext(s, api));
    return true;
  }
  if (!d.song && !d.up) return false;
  d.paused = 0;
  if (d.song) songOver(s, api, true);
  else if (!straight(s, api)) autoDrop(s, api, "req", DECK.ctlBeats);
  return true;
}

/**
 * 上一曲: the song before the one playing (none playing: the last one) plays again now. The one that
 * was playing and the one that was up next (or on its way in) go back on the 歌单, first in line, so
 * they come after it as they did; the night's list of songs played steps back with them (each is
 * on it once).
 */
function stepBack(s: RoomState, api: Api): boolean {
  const d = s.deck;
  const list = d.heard;
  const cur = d.song && list.at(-1)?.id === d.song.id ? list.at(-1)! : null;
  const i = list.length - (cur ? 2 : 1);
  const back = list[i];
  // (a night of the host's songs plays theirs alone, while they're on the speaker's computer)
  if (!back || (d.local && !(back.local && s.crate.some((x) => x.id === back.local)))) return false;
  d.paused = 0;
  d.heard = list.slice(0, i);
  if (d.up) d.reqs.unshift({ ...d.up, back: true });
  if (cur) d.reqs.unshift({ ...cur, id: trackId(s, api), back: true });
  const { back: _back, ...again } = back;
  // (a switch into the next one on its way already: it goes in on that bar instead)
  if (d.drop) {
    retarget(s, { ...again, id: trackId(s, api) });
    return true;
  }
  putUp(s, { ...again, id: trackId(s, api) }, api);
  if (d.song) songOver(s, api, true);
  else if (!straight(s, api)) autoDrop(s, api, "req", DECK.ctlBeats);
  return true;
}

/**
 * 点给谁 and 我来唱 after the song was asked for (Dec 21: a tap puts it on the 歌单, the rest comes
 * after, if they like): `by`'s own song, waiting or up next. Singing it takes its karaoke video
 * (`yt`), not once its switch is on the way. False: nothing changed.
 */
function dress(s: RoomState, by: string, g: { [k: string]: unknown }, api: Api): boolean {
  const d = s.deck;
  const r = d.up?.id === g.id ? d.up : d.reqs.find((x) => x.id === g.id);
  if (!r || r.by !== by || r.auto) return false;
  const was = JSON.stringify(r);
  if (typeof g.to === "string") {
    const to = maskDanmu(cleanAsk(g.to, GIFT.to));
    if (to) r.to = to;
    else delete r.to;
  }
  if (typeof g.note === "string") {
    const note = maskDanmu(cleanAsk(g.note, GIFT.note));
    if (note) r.note = note;
    else delete r.note;
    if (note && BDAY_WORDS.test(note)) r.bday = true;
  }
  if (g.bday === true) r.bday = true;
  else if (g.bday === false) delete r.bday;
  if (typeof g.sing === "boolean" && !(r === d.up && d.drop)) {
    const yt = fromYt(g.yt);
    if (yt) {
      r.yt = yt.id;
      r.ytT = yt.t;
      delete r.out;
      delete r.find;
      delete r.ytNo;
    }
    if (g.sing && r.yt) r.sing = true;
    else if (!g.sing) delete r.sing;
  }
  if (JSON.stringify(r) === was) return false;
  // (up next: a moment for the big screen to load the other video)
  if (r === d.up && !d.drop && !d.paused && playing(s.phase)) api.timer("req", api.now + (s.juke ? DECK.jukeWaitMs : DECK.reqWaitMs));
  return true;
}

/** The host: a waiting song plays next (Dec 21); the one that was up next waits right after it. */
function bump(s: RoomState, id: unknown, api: Api): boolean {
  const d = s.deck;
  const i = d.reqs.findIndex((r) => r.id === id);
  if (i < 0) return false;
  const [one] = d.reqs.splice(i, 1);
  const { back: _back, auto: _auto, plan: _plan, ...r } = one;
  if (d.drop || !playing(s.phase)) {
    d.reqs.unshift({ ...r, back: true });
    return true;
  }
  if (d.up) d.reqs.unshift({ ...d.up, back: true });
  putUp(s, r, api);
  return true;
}

/** A song played tonight, asked for again as `by`'s (Dec 21): the song only, not who it was for. */
function redo(s: RoomState, by: string, g: { [k: string]: unknown }, api: Api): boolean {
  const d = s.deck;
  const old = d.heard.find((r) => r.id === g.id);
  if (!old || s.phase === "end" || (d.reqAt[by] ?? -Infinity) > api.now - DECK.reqGapMs) return false;
  const theirs = d.reqs.filter((r) => r.by === by).length + (d.up?.by === by ? 1 : 0);
  const key = keyOf(g.key);
  if (d.reqs.length >= DECK.reqMax || theirs >= DECK.reqEach || taken(d, by, key)) return false;
  if (old.local && !s.crate.some((x) => x.id === old.local)) return false;
  const { to: _to, note: _note, bday: _bday, sing: _sing, auto: _auto, plan: _plan, back: _back, cheers: _cheers, key: _key, first: _first, ...song } = old;
  d.reqAt[by] = api.now;
  d.reqs.push({ ...song, id: trackId(s, api), by, at: api.now, ...(key ? { key } : {}) });
  api.fx("req", by);
  nextReq(s, api);
  return true;
}

/**
 * 教她踩拍子 (Dec 31): a player tapped along with the song playing whole. Said to the big screen as an event, nothing stored: it knows where its video
 * is, works the step out (step.ts) and says it (`step`, below).
 */
function taps(s: RoomState, pid: string, g: { [k: string]: unknown }, api: Api) {
  const song = s.deck.song;
  if (!song || song.out || song.id !== g.id || s.deck.paused || !Array.isArray(g.t) || g.t.length < TAPS.known || g.t.length > TAPS.most) return;
  // (one lot a second from each; the same clock as 甩表情's: nobody does both at once)
  if ((s.tossAt[pid] ?? -Infinity) > api.now - 1000) return;
  const t = g.t.map((x) => within(x, api.now - 60_000, api.now + 2000));
  if (t.some((x, i) => x === null || (i > 0 && x <= t[i - 1]!))) return;
  s.tossAt[pid] = api.now;
  api.fx("taps", pid, t.map((x) => Math.round(x!)));
}

/**
 * 甩表情 (Dec 21): `n` faces flicked at the big screen. Said to every screen at once, nothing stored
 * and no view sent (a party throws a lot): the night's count, the DJ's reading of the floor and a
 * singer's cheers keep them in here till the next change. Together they fill the meter; full, 全场沸腾.
 * True when it was full.
 */
function toss(s: RoomState, pid: string, g: { [k: string]: unknown }, api: Api): boolean {
  const now = api.now;
  const k = typeof g.k === "number" && Number.isInteger(g.k) && g.k >= 0 && g.k < TOSS.kinds ? g.k : -1;
  const n = typeof g.n === "number" && Number.isFinite(g.n) ? Math.max(1, Math.min(TOSS.most, Math.round(g.n))) : 1;
  if (k < 0 || (s.tossAt[pid] ?? -Infinity) > now - TOSS.takeMs) return false;
  s.tossAt[pid] = now;
  const at = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(0, Math.min(1, v)) * 100) : d);
  api.fx("toss", pid, [k, n, at(g.px, 50), at(g.v, 60)]);
  if (k === TOSS.cold) {
    s.colds = keep([...s.colds, { pid, at: now }], KEEP_REACTS);
    return false;
  }
  s.total[pid] = (s.total[pid] ?? 0) + n;
  s.fires = keep([...s.fires, { pid, at: now }], KEEP_REACTS);
  const song = s.deck.song;
  if (song?.sing && !s.deck.paused) song.cheers = (song.cheers ?? 0) + n;
  if (!playing(s.phase) || resting(s.boil.at, now)) return false;
  s.heat = meterAdd(s.heat, n, now);
  if (s.heat.m < fillOf(api.ids().filter((p) => api.online(p)).length)) return false;
  s.heat = { m: 0, at: now };
  s.boil = { at: now, n: s.boil.n + 1 };
  api.fx("boil", pid, [s.boil.n]);
  return true;
}

/**
 * 跨年 (Dec 21, midnight.ts): `pid` wants this song as the new year's first: one put forward (`yt`), or
 * one that is already (`id`). One each: wanting another moves their vote. False: nothing changed.
 */
function wish(s: RoomState, pid: string, g: { [k: string]: unknown }, api: Api): boolean {
  if (!s.first.on || s.phase === "end") return false;
  const yt = fromYt(g.yt);
  const next = wants(s.first.list, pid, yt ? { yt: yt.id, text: yt.t, ...(yt.a ? { artist: yt.a } : {}), at: api.now } : typeof g.id === "string" ? g.id : "");
  if (JSON.stringify(next) === JSON.stringify(s.first.list)) return false;
  s.first.list = next;
  return true;
}

/** 跨年: what `pid`'s phone says its clock is ahead of UTC, in minutes. True: the table's own (what most of them say) is another now. */
function hereSaid(s: RoomState, pid: string, off: unknown, api: Api): boolean {
  if (typeof off !== "number" || !Number.isInteger(off) || off < -720 || off > 840 || s.first.here?.[pid] === off) return false;
  const was = tableClock(s, api);
  s.first.here = { ...s.first.here, [pid]: off };
  return tableClock(s, api) !== was;
}
const tableClock = (s: RoomState, api: Api) => mostSay(s.first.here ?? {}, api.ids(), api.ids().find((p) => api.isHost(p)) ?? null);

/**
 * Midnight, as the speaker counted it: the song on now ends, and the new year's first goes in: the one
 * the most want; none put forward, the next on the 歌单; nothing on it, the speaker's own (`yt`). Once
 * for each midnight. On a night of the host's own songs, the next of those asked for.
 */
function newYear(s: RoomState, g: { [k: string]: unknown }, api: Api): boolean {
  if (!s.first.on || s.first.done === g.key || !midnightOk(g.key, api.now, api.anyDay)) return false;
  s.first.done = g.key;
  const d = s.deck;
  const best = d.local ? null : ahead(s.first.list);
  s.first.list = [];
  if (!playing(s.phase)) return true;
  const spare = best || d.local || d.up || d.reqs.length ? null : fromYt(g.yt);
  const song = best ? { yt: best.yt, t: best.text, a: best.artist ?? "", by: best.by } : spare ? { yt: spare.id, t: spare.t, a: spare.a, by: SHARED_BY } : null;
  if (song) {
    const r: SongReq = { id: trackId(s, api), by: song.by, text: song.t, ...(song.a ? { artist: song.a } : {}), yt: song.yt, ytT: song.t, style: styleForRequest(`${song.t} ${song.a}`), track: trackFor(song.t), at: api.now, first: g.key, ...(spare ? { auto: true as const } : {}) };
    if (d.up) d.reqs.unshift({ ...d.up, back: true });
    // (a switch into another on its way: this one goes in on that bar)
    if (d.drop) retarget(s, r);
    else putUp(s, r, api);
  } else {
    if (!d.up && !d.drop) nextReq(s, api);
    if (d.up) d.up.first = g.key;
  }
  if (!d.up) return true;
  d.paused = 0;
  // (the DJ under the cheers and the fireworks for a moment first)
  if (d.song) songOver(s, api, true, true);
  else if (!d.drop) autoDrop(s, api, "req", DECK.ctlBeats);
  return true;
}

/** The DJ's list's songs waiting (`auto`), off the 歌单: up next too, unless its switch is on its way. */
function dropPlanned(s: RoomState, api: Api) {
  const d = s.deck;
  d.reqs = d.reqs.filter((r) => !r.plan);
  if (!d.up?.plan || d.drop) return;
  d.up = null;
  api.clear("req");
}

/**
 * DJ 配歌 (Dec 21, plan.ts): `pid`'s list for tonight, as the AI or the rules picked it on their phone:
 * each song checked as one found on YouTube is, none twice, none the table has heard or has waiting. It
 * takes the place of the list before; the songs asked for go on as they were, always first.
 */
function plan(s: RoomState, by: string, g: { [k: string]: unknown }, api: Api): boolean {
  const d = s.deck;
  if (s.phase === "end" || !Array.isArray(g.songs) || (d.reqAt[by] ?? -Infinity) > api.now - DECK.reqGapMs) return false;
  const have = new Set([...d.heard, ...d.reqs.filter((r) => !r.plan), ...(d.up && !d.up.plan ? [d.up] : [])].map((r) => r.yt));
  const songs: [string, string, string][] = [];
  for (const one of g.songs.slice(0, PLAN.most)) {
    const yt = fromYt(one);
    if (!yt || have.has(yt.id)) continue;
    have.add(yt.id);
    songs.push([yt.id, yt.t, yt.a]);
  }
  if (!songs.length) return false;
  const two = (v: unknown, most: number) => {
    const [zh, en] = Array.isArray(v) ? v.slice(0, 2).map((x) => maskDanmu(cleanAsk(x, most * 2))) : [];
    return zh && en ? { zh, en } : null;
  };
  d.reqAt[by] = api.now;
  dropPlanned(s, api);
  s.plan = { name: two(g.name, PLAN.name), say: two(g.say, PLAN.say), by, at: api.now, n: songs.length, songs };
  api.fx("plan", by);
  nextReq(s, api);
  return true;
}

/** One song off the DJ's list (`yt`), or the whole list: whoever had it picked, or the host. False: nothing changed. */
function unplan(s: RoomState, by: string, host: boolean, g: { [k: string]: unknown }, api: Api): boolean {
  const p = s.plan;
  if (!p || (p.by !== by && !host)) return false;
  if (typeof g.yt === "string") {
    const left = p.songs.filter((x) => x[0] !== g.yt);
    if (left.length === p.songs.length) return false;
    p.songs = left;
    return true;
  }
  if (g.yt !== undefined || (!p.songs.length && !s.deck.up?.plan && !s.deck.reqs.some((r) => r.plan))) return false;
  p.songs = [];
  dropPlanned(s, api);
  nextReq(s, api);
  return true;
}

/* ------------------------------------------------------------------ 禁词接歌 (relay.ts, Dec 24) */

/** What the game asks of the booth: the music held while they sing, songs to sing from, a typed word filtered. */
const relayHelp = (s: RoomState, api: Api): RelayHelp => ({
  hold: () => control(s, "pause", api),
  go: () => void control(s, "play", api),
  hints: (r, ban) => relayHints(r.deck, r.card, r.say, ban),
  filter: maskDanmu,
  past: s.relayPast,
});

/** How long everyone looks at why a round was lost before its team drinks. */
const RELAY_LOOK_MS = 5200;

/** A phone pressed something in the game. False: nothing changed. */
function relay(s: RoomState, pid: string, g: { [k: string]: unknown }, api: Api): boolean {
  if (s.phase === "end") return false;
  const was = s.relay?.at;
  if (s.relay) s.relayPast = { seen: s.relay.seen, best: s.relay.best };
  const r = relayAct(s.relay, pid, g, api, relayHelp(s, api));
  if (r === undefined) return false;
  s.relay = r;
  relaySaid(s, was, api);
  return true;
}

/** After a change in the game: a round just lost has its team drink in a moment (taken back, it doesn't). */
function relaySaid(s: RoomState, was: RelayState["at"] | undefined, api: Api) {
  const now = s.relay?.at;
  if (now === "out" && was !== "out") api.timer("relaysip", api.now + RELAY_LOOK_MS);
  else if (now !== "out" && was === "out") api.clear("relaysip");
}

function relaySip(s: RoomState, api: Api) {
  const o = s.relay?.out;
  if (!s.relay || !o) return;
  const ban = s.relay.bans[o.side];
  api.penalty(s.relay.teams[o.side], "sip", o.why === "ban" ? { zh: `唱到了禁词「${ban}」`, en: `Sang the forbidden word: ${ban}` } : { zh: "没接上", en: "Nothing left to sing" });
}

function relayOver(s: RoomState, api: Api) {
  s.relay = null;
  api.clear("relay");
  api.clear("relaysip");
}

/** No music: nothing building, nothing on its way (a song up next waits, first in line). */
function calm(s: RoomState, api: Api) {
  const d = s.deck;
  d.drop = null;
  d.charge = 0;
  d.pending = 0;
  if (d.up) d.reqs.unshift(d.up);
  d.up = null;
  d.now = null;
  d.ending = null;
  // and the mixer as the music plays; the recap notes the music stopped; no whole song (a sung
  // one's video back in its corner)
  d.mixer = freshMixer();
  if (d.song?.full && s.full) s.full = false;
  d.song = null;
  d.paused = 0;
  d.tap = false;
  api.clear("song");
  if (d.aired.length && d.aired.at(-1)!.style !== "off") d.aired = keep([...d.aired, { at: api.now, style: "off" }], DECK.airedMax);
  api.clear("drop");
  api.clear("req");
  api.clear("now");
  api.clear("end");
  api.clear("mix");
  api.clear("heat");
}

/** The mixer's effects go off by themselves MIXER.fxMs after they went on: the first of them due. */
function mixTimer(s: RoomState, api: Api) {
  const ats = Object.values(s.deck.mixer.fx).map((x) => x!.at + MIXER.fxMs);
  if (ats.length) api.timer("mix", Math.min(...ats));
  else api.clear("mix");
}

/** Move the night to `phase` now, and set when it moves on by itself. */
function goTo(s: RoomState, phase: DjPhase, api: Api) {
  const now = api.now;
  s.phase = phase;
  s.phaseAt = now;
  s.mix = mixFor(phase, s.mix, heatLean(s.fires, s.colds, now));
  let next = 0;
  if (phase === "warm") next = now + DJ_TIMES.warm;
  else if (phase === "build") next = now + DJ_TIMES.build;
  else if (phase === "cool") next = now + DJ_TIMES.cool;
  // nothing runs past the cap
  if (next && s.capAt) next = Math.min(next, s.capAt);
  s.nextAt = next;
  if (next) api.timer("next", next);
  else api.clear("next");
  if (phase === "end") {
    api.clear("wind");
    api.clear("cap");
    api.clear("idle");
    relayOver(s, api);
  }
  if (!playing(phase)) calm(s, api);
}

/** The set ends itself at `at`, winding down before it. */
function capped(s: RoomState, at: number, api: Api) {
  s.capAt = at;
  api.timer("wind", at - DJ_TIMES.cool);
  api.timer("cap", at);
}

/** The music started on the speaker: the set begins, with its cap. */
function begin(s: RoomState, api: Api) {
  s.liveAt = api.now;
  s.seenAt = api.now;
  capped(s, api.now + (s.source === "lyria" ? DJ_TIMES.cap : DJ_TIMES.night), api);
  api.timer("idle", api.now + DJ_TIMES.idle);
  goTo(s, "warm", api);
  // a night of the host's songs: the decks take them
  setLocal(s, s.source === "local", api);
  // a song asked for before the music started goes on first
  nextReq(s, api);
  air(s, api);
}

/** When `pid` last pressed in `list` (-Infinity: never). */
function lastAt(list: { pid: string; at: number }[], pid: string) {
  for (let i = list.length - 1; i >= 0; i--) if (list[i].pid === pid) return list[i].at;
  return -Infinity;
}

const keep = <X>(list: X[], n: number) => (list.length > n ? list.slice(-n) : list);

/**
 * A sound from the board (`who`: a player, or the big screen's own, SHARED_BY): sound `i` on the
 * big screen at once, over whatever plays; one per SFX_TIMES.takeMs from each, and the same sound
 * once per SFX_TIMES.roomGapMs for the room. True when it plays.
 */
function sfx(s: RoomState, who: string, g: { [k: string]: unknown }, api: Api): boolean {
  const i = typeof g.i === "number" && Number.isInteger(g.i) && g.i >= 0 && g.i < SFX.length ? g.i : -1;
  const now = api.now;
  if (i < 0 || s.phase === "end" || (s.sfxAt[who] ?? -Infinity) > now - SFX_TIMES.takeMs) return false;
  if (s.sfxLast.some((x) => x.i === i && x.at > now - SFX_TIMES.roomGapMs)) return false;
  s.sfxAt[who] = now;
  s.sfxLast = keep([...s.sfxLast.filter((x) => x.at > now - SFX_TIMES.roomGapMs), { i, at: now }], 20);
  api.fx("sfx", who, [i]);
  return true;
}

/**
 * The screen that is the speaker: the one giving the bars (any screen until one has, or once it has
 * said nothing at all for DECK.speakerQuietMs: it says the bars every 10 s while it plays). Another
 * screen with the table's code can't speak for it. Whatever the speaker says, taken or not, shows
 * it's still there (kept in memory only: nothing to store for it).
 */
function fromSpeaker(s: RoomState, sid: string, api: Api) {
  const d = s.deck;
  if (d.gridFrom === sid) d.speakerAt = api.now;
  return !d.gridFrom || d.gridFrom === sid || (d.goneAt > 0 && api.now - d.goneAt >= DECK.goneMs) || api.now - d.speakerAt >= DECK.speakerQuietMs;
}

/** A number inside the range, or null (outside it is nonsense, not something to clamp). */
function within(v: unknown, lo: number, hi: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
}

/** What a player wrote, cleaned: one line, no invisible characters, `max` characters at most. */
function cleanAsk(text: unknown, max: number = ASK_CHARS.max) {
  const raw = typeof text === "string" ? text.replace(/[\r\n\t]+/g, " ") : "";
  const line = clean(raw, max * 4).replace(/[​-‏‪-‮⁠-⁩﻿]/g, "");
  return Array.from(line).slice(0, max).join("").trim();
}

function trackId(s: RoomState, api: Api) {
  for (;;) {
    const id = `t${api.now.toString(36)}${api.int(36 ** 4).toString(36)}`;
    const d = s.deck;
    if (!s.queue.some((t) => t.id === id) && !d.reqs.some((r) => r.id === id) && d.up?.id !== id && d.now?.id !== id) return id;
  }
}

/** Keep the waiting songs and the one playing, and the latest KEEP_DONE of the rest. */
function trimDone(queue: Track[]): Track[] {
  const done = queue.filter((t) => !WAITING.includes(t.status) && t.status !== "playing");
  if (done.length <= KEEP_DONE) return queue;
  const old = new Set(done.slice(0, done.length - KEEP_DONE).map((t) => t.id));
  return queue.filter((t) => !old.has(t.id));
}

export const dj: GameDef<RoomState> = {
  id: "dj",
  min: 1,
  auto: true,
  // (禁词接歌: whoever watches knows both words, and may call them)
  watcherActs: ["relay"],

  init() {
    return fresh(1);
  },

  act(s, pid, g, api) {
    norm(s);
    s.seenAt = api.now;
    const host = api.isHost(pid);
    switch (g.x) {
      case "fire":
      case "cold": {
        // a tap many times a minute: sent at once, saved with the next save
        api.light();
        // one 🔥 or ❄️ per FIRE_TAKE_MS a phone: a held thumb can't flood the room
        const since = api.now - FIRE_TAKE_MS;
        if (lastAt(s.fires, pid) > since || lastAt(s.colds, pid) > since) return api.quiet();
        if (g.x === "fire") {
          s.fires = keep([...s.fires, { pid, at: api.now }], KEEP_REACTS);
          s.total[pid] = (s.total[pid] ?? 0) + 1;
          api.fx("fire", pid);
        } else {
          s.colds = keep([...s.colds, { pid, at: api.now }], KEEP_REACTS);
          api.fx("cold", pid);
        }
        readRoom(s, api);
        return;
      }
      case "knob": {
        // a knob can be turned a lot: light, like 🔥
        api.light();
        const style = g.style as StyleId;
        if (!STYLE_IDS.includes(style)) return api.quiet();
        const v = num(g.value, -1, 1);
        if (v === null) return api.quiet();
        // on the grid; `|| 0` keeps -0 out
        const value = Math.round(v / KNOB_STEP) * KNOB_STEP || 0;
        const mine = { ...s.knobs[pid] };
        if ((mine[style] ?? 0) === value) return api.quiet();
        if (value) mine[style] = value;
        else delete mine[style];
        if (Object.keys(mine).length) s.knobs[pid] = mine;
        else delete s.knobs[pid];
        return;
      }
      case "ask": {
        // (turned away: nothing to send or store)
        const text = cleanAsk(g.text);
        if (Array.from(text).length < ASK_CHARS.min) return api.quiet();
        const waiting = s.queue.filter((t) => WAITING.includes(t.status));
        if (waiting.length >= QUEUE_MAX) return api.quiet();
        if (waiting.filter((t) => t.by === pid).length >= ASKS_EACH) return api.quiet();
        const style = STYLE_IDS.includes(g.style as StyleId) ? (g.style as StyleId) : null;
        s.queue = trimDone([...s.queue, { id: trackId(s, api), by: pid, ask: text, style, status: "queued", at: api.now }]);
        api.fx("ask", pid);
        return;
      }
      case "unask": {
        const i = s.queue.findIndex((t) => t.id === g.id);
        if (i < 0) return api.quiet();
        const t = s.queue[i];
        if (t.by !== pid && !host) return api.quiet();
        // once it's being checked or made, it's the song pipeline's (A5)
        if (t.status !== "queued" && t.status !== "refused" && t.status !== "failed") return api.quiet();
        s.queue.splice(i, 1);
        return;
      }
      case "req": {
        // a song asked for by name: its remix goes on the deck off the air, in its style
        if (!ask(s, pid, g, api, DECK.reqEach)) return api.quiet();
        return;
      }
      case "import": {
        // 导入歌单 (Steve on Dec 2): a YouTube playlist's songs onto the 歌单 at once, in its order, as
        // many as the player has room for, each checked as one asked for by itself; one chip on the TV
        // (another app's: each [name, singer], word-filtered for the whole table, their videos found
        // on YouTube by the speaker once each is up next)
        const from = g.from === "ne" || g.from === "qq" || g.from === "sp" || g.from === "am" ? g.from : null;
        const list = Array.isArray(g.yt) ? g.yt.slice(0, DECK.reqEach) : from && Array.isArray(g.names) ? g.names.slice(0, DECK.reqEach) : [];
        if (!list.length || (s.deck.reqAt[pid] ?? -Infinity) > api.now - DECK.reqGapMs) return api.quiet();
        let n = 0;
        for (const one of list) if (from ? named(s, pid, one, from, g.sing === true, api) : ask(s, pid, { yt: one }, api, DECK.reqEach, false, false)) n++;
        if (!n) return api.quiet();
        api.fx("req", pid);
        return;
      }
      case "unreq": {
        if (!unask(s, g.id, pid, host, api)) return api.quiet();
        return;
      }
      case "dress": {
        if (!dress(s, pid, g, api)) return api.quiet();
        return;
      }
      case "bump": {
        if (!host || !bump(s, g.id, api)) return api.quiet();
        return;
      }
      case "redo": {
        if (!redo(s, pid, g, api)) return api.quiet();
        return;
      }
      case "taps": {
        // (the change comes with the big screen's answer)
        taps(s, pid, g, api);
        return api.quiet();
      }
      case "toss": {
        // (the throw goes out as an event either way; only 全场沸腾 is a change)
        if (!toss(s, pid, g, api)) return api.quiet();
        return;
      }
      case "first": {
        if (!wish(s, pid, g, api)) return api.quiet();
        return;
      }
      case "here": {
        if (!hereSaid(s, pid, g.off, api)) return api.quiet();
        return;
      }
      case "plan": {
        if (!plan(s, pid, g, api)) return api.quiet();
        return;
      }
      case "unplan": {
        if (!unplan(s, pid, host, g, api)) return api.quiet();
        return;
      }
      case "relay": {
        if (!relay(s, pid, g, api)) return api.quiet();
        return;
      }
      case "midnight": {
        // anyone: the countdown on or off
        const on = g.on === true;
        if (s.first.on === on) return api.quiet();
        s.first = { ...s.first, on };
        return;
      }
      case "drop": {
        // DROP counts in the countdown only, once a phone
        const d = s.deck;
        if (!playing(s.phase) || !d.drop || d.drop.quiet || d.drop.hits.some((h) => h.pid === pid)) return api.quiet();
        // when it was pressed, by the phone's clock (never later than now, nor much earlier)
        const c = typeof g.c === "number" && Number.isFinite(g.c) ? Math.min(api.now, Math.max(api.now - 1000, g.c)) : api.now;
        const gr = grade(d.drop, d.grid, c, api.now);
        if (!gr) return api.quiet();
        api.light();
        d.drop.hits.push({ pid, grade: gr });
        s.drops = keep([...s.drops, { pid, at: api.now }], KEEP_DROPS);
        api.fx("drop", pid, [gr === "perfect" ? 1 : 0]);
        return;
      }
      case "pad": {
        const d = s.deck;
        const pad = g.pad as PadId;
        // (over a whole song from YouTube: the pads that are a sound of their own)
        if (!playing(s.phase) || !PAD_IDS.includes(pad) || ((d.song || d.paused) && !OVER_SONG.includes(pad))) return api.quiet();
        const now = api.now;
        // a phone's per padTakeMs, and the same pad once for the whole room per roomPadGapMs (two
        // people on the horn at the same moment is one horn): a table mashing can't pile them up
        if ((d.padAt[pid] ?? -Infinity) > now - DECK.padTakeMs) return api.quiet();
        if (d.pads.some((p) => p.pad === pad && p.at > now - DECK.roomPadGapMs)) return api.quiet();
        // a move (the brake, a scratch, a rewind) takes the music itself: one at a time for the
        // room, not while a drop is on its way, and not often
        if (MOVES.includes(pad) && (d.drop || d.brakeAt > now - DECK.brakeGapMs)) return api.quiet();
        api.light();
        d.padAt[pid] = now;
        if (MOVES.includes(pad)) d.brakeAt = now;
        d.pads = keep([...d.pads, { pid, pad, at: now }], DECK.keepPads);
        api.fx("pad", pid, [PAD_IDS.indexOf(pad)]);
        return;
      }
      case "charge": {
        const d = s.deck;
        const n = num(g.n, 0, DECK.maxTaps);
        // (while a whole song plays, the deck waits; 点歌模式 has no build-up)
        if (!playing(s.phase) || d.drop || d.song || s.juke || n === null) return api.quiet();
        d.pending += Math.round(n);
        // the taps are added a few times a second, and only then does the table hear about it (a
        // phone says 0 once its taps stop, so the last ones are never left waiting)
        if (!d.pending || api.now - d.chargeAt < DECK.foldMs) return api.quiet();
        fold(s, api);
        // full arms the drop and sets its timer: a real change; filling is light
        if (!d.drop) api.light();
        return;
      }
      case "vote": {
        const style = g.style as StyleId;
        const d = s.deck;
        // (while a drop is on its way the picks wait: it lands on the deck the floor had cued; and
        // while a song asked for is up next: the deck off the air is its)
        if (s.phase === "end" || s.juke || d.drop || d.up || d.local || !STYLE_IDS.includes(style) || (d.voteAt[pid] ?? -Infinity) > api.now - DECK.voteGapMs) return api.quiet();
        d.voteAt[pid] = api.now;
        const mine = d.votes[pid];
        delete d.votes[pid];
        // the same one again takes it back; a new one counts as the latest
        if (mine !== style) d.votes[pid] = style;
        load(s);
        return;
      }
      case "fader": {
        const d = s.deck;
        const v = num(g.value, 0, 1);
        // nothing to blend into while deck B is empty
        if (!playing(s.phase) || v === null || !hasB(d) || d.song) return api.quiet();
        const now = api.now;
        // the fader is whoever's moving it: the others wait for them to let go
        if (d.faderBy && d.faderBy !== pid && now - d.faderAt < DECK.faderHoldMs) return api.quiet();
        const value = Math.round(v * 100) / 100;
        if (value === d.fader && d.faderBy === pid) {
          d.faderAt = now;
          return api.quiet();
        }
        const was = onAir(d);
        d.fader = value;
        d.faderBy = pid;
        d.faderAt = now;
        // the decks swapped: the picks were for the other one, they start over (and a song asked
        // for, up next, plays now: a real change, stored)
        if (onAir(d) !== was) {
          swapped(s, api);
          nextReq(s, api);
          refill(s, api);
        } else api.light();
        syncMix(s);
        return;
      }
      case "phase": {
        // (anything turned away costs nothing: Api.quiet)
        if (!host || s.phase === "wait" || s.phase === "end") return api.quiet();
        const to = g.phase as SetPhase | "end";
        if (to !== "end" && !SET_PHASES.includes(to as SetPhase)) return api.quiet();
        if (to === s.phase) return api.quiet();
        goTo(s, to, api);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return api.quiet();
        const next = fresh(s.set + 1);
        // the night's 🔥 count, everyone's knobs, the songs asked for and the speaker's record
        // carry on into the next set (❄️ and drops are about the moment)
        next.total = s.total;
        next.knobs = s.knobs;
        next.queue = s.queue;
        next.speaker = s.speaker;
        // the decks as the floor left them, and the night's perfect drops
        const k = s.deck;
        next.deck = { ...freshDeck(), a: k.a, b: k.b, fader: k.fader, votes: k.votes, grid: k.grid, perfects: k.perfects, sounding: k.sounding, gridFrom: k.gridFrom, gridSetAt: k.gridSetAt, speakerAt: k.speakerAt, reqs: k.reqs, songs: k.songs, played: k.played, reqOn: k.reqOn, aired: k.aired, heard: k.heard };
        // the host's songs stay on the speaker's computer: the next set can play them again
        next.crate = s.crate;
        next.crateV = s.crateV;
        next.mine = s.mine;
        next.voice = s.voice;
        next.shuffle = s.shuffle;
        next.juke = s.juke;
        // 弹幕's switch and its count (a screen shows each line once)
        next.danmuOn = s.danmuOn;
        next.danmuN = s.danmuN;
        next.dancer = s.dancer;
        next.wear = s.wear;
        next.walks = s.walks;
        next.autoNext = s.autoNext;
        next.first = s.first;
        next.plan = s.plan;
        Object.assign(s, next);
        syncMix(s);
        api.clear("next");
        api.clear("wind");
        api.clear("idle");
        api.clear("cap");
        api.clear("drop");
        api.clear("req");
        api.clear("now");
        api.clear("end");
        return;
      }
      case "mix": {
        // a mixer knob: anyone, while the music plays; whoever moved it holds it a moment (like
        // the crossfader). Light: a finger turning one sends it ten times a second
        const d = s.deck;
        const knob = MIX_KNOBS.includes(g.knob as MixKnob) ? (g.knob as MixKnob) : null;
        const v = typeof g.value === "number" && Number.isFinite(g.value) ? Math.max(-1, Math.min(1, g.value)) : null;
        if (!playing(s.phase) || !knob || v === null) return api.quiet();
        const m = d.mixer;
        const now = api.now;
        const by = m.knobBy[knob];
        if (by && by !== pid && now - (m.knobAt[knob] ?? 0) < MIXER.holdMs) return api.quiet();
        const value = Math.round(Math.round(v / MIXER.step) * MIXER.step * 100) / 100 || 0;
        m.knobBy[knob] = pid;
        m.knobAt[knob] = now;
        if (value === m.knobs[knob]) return api.quiet();
        m.knobs[knob] = value;
        api.light();
        return;
      }
      case "mixfx": {
        // a mixer effect on or off: anyone, while the music plays, a switch a phone per MIXER.fxGapMs
        const d = s.deck;
        const fx = MIX_FX.includes(g.fx as MixFx) ? (g.fx as MixFx) : null;
        const on = g.on === true;
        if (!playing(s.phase) || !fx || (d.mixAt[pid] ?? -Infinity) > api.now - MIXER.fxGapMs) return api.quiet();
        const m = d.mixer;
        if (!!m.fx[fx] === on) return api.quiet();
        d.mixAt[pid] = api.now;
        if (on) m.fx = { ...m.fx, [fx]: { at: api.now, by: pid } };
        else {
          const { [fx]: _gone, ...rest } = m.fx;
          m.fx = rest;
        }
        api.fx("mix", pid, [MIX_FX.indexOf(fx), on ? 1 : 0]);
        mixTimer(s, api);
        return;
      }
      case "mixoff": {
        // the whole mixer back to as the music plays
        const d = s.deck;
        const m = d.mixer;
        const busy = Object.values(m.knobs).some((v) => v !== 0) || Object.keys(m.fx).length > 0;
        if (!playing(s.phase) || !busy || (d.mixAt[pid] ?? -Infinity) > api.now - MIXER.fxGapMs) return api.quiet();
        d.mixAt[pid] = api.now;
        d.mixer = freshMixer();
        api.fx("mix", pid, [-1, 0]);
        mixTimer(s, api);
        return;
      }
      case "mine": {
        // the host, from their phone: the night on their songs (the speaker switches once it has
        // some and the song on the air is ready), or back to the stand-in
        const on = g.on === true;
        if (!host || s.mine === on) return api.quiet();
        s.mine = on;
        return;
      }
      case "play":
      case "pause":
      case "next":
      case "prev":
      case "songskip": {
        // the player, anyone at the table (an older page's 切歌: songskip); no screen to play it, nothing to press
        if (s.deck.still || !control(s, g.x === "songskip" ? "next" : g.x, api)) return api.quiet();
        return;
      }
      case "seek": {
        // the player's 快退 and 快进 30 秒, anyone at the table
        if (!seek(s, g, api)) return api.quiet();
        return;
      }
      case "voice": {
        // anyone: 报幕 on the big screen, on or off
        const on = g.on === true;
        if (s.voice === on) return api.quiet();
        s.voice = on;
        return;
      }
      case "shuffle": {
        // anyone at the table (Steve on Dec 24: "为什么只有我能看到shuffle 和设置，应该所有人都能看到"; the host till then): the 歌单 in a
        // random order, or first come, first played
        const on = g.on === true;
        if (s.shuffle === on) return api.quiet();
        s.shuffle = on;
        return;
      }
      case "full": {
        // anyone at the table: the song's video over the whole TV, or back in its corner (a
        // phone's choice stays after a sung song: the room no longer puts it back)
        const on = g.on === true;
        if (s.full === on) return api.quiet();
        s.full = on;
        if (s.deck.song?.full) delete s.deck.song.full;
        return;
      }
      case "cheer": {
        // 唱歌模式: a cheer for whoever sings (👏 🔥 ❤️ 🎉), counted for them, flying up the big
        // screen; one per CHEER.gapMs a phone. Light: a party sends lots
        const k = typeof g.k === "number" && Number.isInteger(g.k) && g.k >= 0 && g.k < CHEER.kinds ? g.k : -1;
        const song = s.deck.song;
        if (k < 0 || !song?.sing || s.deck.paused || (s.cheerAt[pid] ?? -Infinity) > api.now - CHEER.gapMs) return api.quiet();
        s.cheerAt[pid] = api.now;
        song.cheers = (song.cheers ?? 0) + 1;
        api.fx("cheer", pid, [k]);
        api.light();
        return;
      }
      case "say": {
        // 弹幕 (Steve on Nov 13): a ready line (`p`) or one's own words (`t`, the worst masked), across
        // the big screen; one per DANMU.gapMs a phone, while the host has them on. Light: a party
        // sends lots (sent now, stored with the next save)
        if (!s.danmuOn || (s.danmuAt[pid] ?? -Infinity) > api.now - DANMU.gapMs) return api.quiet();
        const p = typeof g.p === "number" && Number.isInteger(g.p) && g.p >= 0 && g.p < DANMU_READY.length ? g.p : null;
        const t = p === null ? maskDanmu(cleanAsk(g.t, DANMU.chars)) : "";
        if (p === null && !t) return api.quiet();
        s.danmuAt[pid] = api.now;
        s.danmuN += 1;
        s.danmu = keep([...s.danmu, { n: s.danmuN, pid, at: api.now, ...(p !== null ? { p } : { t }) }], DANMU.keep);
        api.light();
        return;
      }
      case "sfx":
        // the sound board (Steve on Nov 13: his own sounds, in categories, for everyone). Light: a
        // party presses lots
        if (!sfx(s, pid, g, api)) return api.quiet();
        api.light();
        return;
      case "danmu": {
        // anyone: 弹幕 on or off (off: the lines on their way go too)
        const on = g.on === true;
        if (s.danmuOn === on) return api.quiet();
        s.danmuOn = on;
        if (!on) s.danmu = [];
        return;
      }
      case "dancer": {
        // the dancer on the big screen, on or off: anyone at the table (Steve on Dec 24: the button beside
        // 视频铺满电视, in everybody's player), the host's 派对设置 too
        const on = g.on === true;
        if (s.dancer === on) return api.quiet();
        s.dancer = on;
        return;
      }
      case "closer":
        // 叫她过来 (Jan 1): she walks up to the glass; the big screen knows whether she can just now
        if (!s.dancer || !s.walks || !playing(s.phase) || api.now - s.closerAt < CLOSER.gapMs) return api.quiet();
        s.closerAt = api.now;
        api.fx("closer", pid);
        return;
      case "wear":
        // 换一套: she puts on something else, for every song from now on
        if (!s.dancer || !playing(s.phase) || api.now - s.wearAt < CLOSER.wearGapMs) return api.quiet();
        s.wearAt = api.now;
        s.wear = (s.wear + 1) % 840;
        return;
      case "autonext": {
        // anyone: 歌单空了自动续歌 on or off (off: the speaker's pick waiting goes)
        const on = g.on === true;
        if (s.autoNext === on) return api.quiet();
        s.autoNext = on;
        if (!on) {
          const d = s.deck;
          // (a list someone had the DJ pick for tonight was asked for: it plays on)
          d.reqs = d.reqs.filter((r) => !r.auto || r.plan);
          if (d.up?.auto && !d.up.plan && !d.drop) {
            d.up = null;
            api.clear("req");
            nextReq(s, api);
          }
        }
        return;
      }
      default:
        // a command the booth doesn't know: nothing to send or store
        return api.quiet();
    }
  },

  screen(s, sid, g, api) {
    norm(s);
    switch (g.x) {
      case "live": {
        if (s.phase !== "wait") return false;
        // (a night of the host's songs needs some)
        s.source = g.source === "lyria" ? "lyria" : g.source === "local" && s.crate.length ? "local" : "fake";
        // (the one that plays from now on, before it has given any bars: a screen opened after it stays quiet)
        s.deck.gridFrom = sid;
        s.deck.speakerAt = api.now;
        s.deck.goneAt = 0;
        begin(s, api);
        return true;
      }
      case "src": {
        // the speaker switched where its music comes from mid-set (Lyria came in, or fell back to
        // the stand-in): only while music plays, only a real change, only from the speaker, at most
        // once a second (it says it again until the room has it)
        if (!fromSpeaker(s, sid, api) || s.phase === "wait" || s.phase === "end") return false;
        const source = g.source === "lyria" ? "lyria" : g.source === "fake" ? "fake" : g.source === "local" && s.crate.length ? "local" : null;
        if (!source || source === s.source || api.now - s.deck.srcAt < DECK.gridGapMs) return false;
        s.source = source;
        // (Lyria coming in on a set already going: its own four hours from here, at most)
        if (source === "lyria" && s.capAt > api.now + DJ_TIMES.cap) capped(s, api.now + DJ_TIMES.cap, api);
        s.deck.srcAt = api.now;
        setLocal(s, source === "local", api);
        return true;
      }
      case "stats": {
        if (!fromSpeaker(s, sid, api) || (s.speaker.at && api.now - s.speaker.at < STATS_GAP_MS)) return false;
        // a minute's worth at most (a report covers the minute since the last one)
        const stalls = num(g.stalls, 0, 600);
        const resets = num(g.resets, 0, 60);
        const seconds = num(g.seconds, 0, 120);
        if (stalls === null || resets === null || seconds === null) return false;
        s.speaker = {
          at: api.now,
          stalls: s.speaker.stalls + Math.round(stalls),
          resets: s.speaker.resets + Math.round(resets),
          seconds: s.speaker.seconds + Math.round(seconds),
        };
        return true;
      }
      case "walks": {
        // the dancer's walk up to the glass: what this screen can show
        const can = g.can === true;
        if (!fromSpeaker(s, sid, api) || s.walks === can) return false;
        s.walks = can;
        return true;
      }
      case "grid": {
        // where the speaker's bars fall (a new stream, Lyria came in, or its clock drifted)
        const at = within(g.at, api.now - 60_000, api.now + 60_000);
        const bar = within(g.bar, 0, 1e7);
        const bpm = within(g.bpm, 60, 200);
        if (at === null || bar === null || bpm === null) return false;
        const d = s.deck;
        // one screen gives the bars (another can take over once it's gone quiet), not too often
        if (!fromSpeaker(s, sid, api)) return false;
        // (back on its line: heard again, and saved, as its going was)
        const back = d.goneAt > 0 || d.still;
        d.goneAt = 0;
        // (it gives the bars, so it plays: the night goes on, whether or not its page said 播放)
        if (d.still) backOn(s, api);
        if (d.gridFrom === sid && api.now - d.gridSetAt < DECK.gridGapMs) return back;
        const next = { at: Math.round(at), bar: Math.round(bar), bpm: Math.round(bpm * 100) / 100 };
        const was = d.grid;
        // the same bars, near enough (a twentieth of a beat): nothing to tell (the speaker saying
        // so every 10 s just shows it's still there)
        if (was && d.gridFrom === sid && was.bpm === next.bpm && Math.abs(beatAt(was, next.at) - next.bar * 4) < 0.05) return back;
        d.grid = next;
        d.gridFrom = sid;
        d.gridSetAt = api.now;
        d.speakerAt = api.now;
        const dr = d.drop;
        // (a quiet switch, 点歌模式's, keeps its moment: no countdown to start over, and bars that
        // kept moving, as a speaker's whose sound had stopped, put it off for good; the speaker
        // lands it on its own next bar)
        if (dr && !dr.quiet) {
          // the same stream a little off (a drift, a stall): the same bar at its corrected time,
          // every press kept; moments before it lands, it stays where it is (the speaker lands it
          // on its own bar anyway)
          const drift = was && was.bpm === next.bpm && Math.abs(beatAt(was, next.at) - next.bar * 4) < 1;
          const atNow = dr.bar >= 0 ? next.at + (dr.bar - next.bar) * 4 * beatMsOf(next) : dr.at;
          if (drift && dr.bar >= 0) {
            if (atNow - api.now >= DECK.leadMs && dr.at - api.now >= DECK.leadMs) {
              d.drop = { ...dr, at: atNow, cue: atNow - beatMsOf(next) };
              api.timer("drop", atNow);
            }
          } else {
            // new bars (a new stream): the countdown starts over on them
            const t = aim(d.grid, api.now);
            d.drop = { ...dr, ...t, hits: [] };
            api.timer("drop", t.at);
          }
        }
        return true;
      }
      case "decks": {
        // the styles the speaker's two decks really sound now (at most once a second: it says it
        // again until the room has it)
        if (!fromSpeaker(s, sid, api)) return false;
        const a = g.a as StyleId;
        const b = g.b === null ? null : (g.b as StyleId);
        if (!STYLE_IDS.includes(a) || (b !== null && !STYLE_IDS.includes(b))) return false;
        const d = s.deck;
        // (on a night of the host's songs: which of them each deck really has)
        const song = (v: unknown) => (typeof v === "string" && SONG_ID.test(v) ? v : null);
        const next = g.sa !== undefined || g.sb !== undefined ? { a, b, sa: song(g.sa), sb: song(g.sb) } : { a, b };
        if (JSON.stringify(d.sounding) === JSON.stringify(next) || api.now - d.decksAt < DECK.gridGapMs) return false;
        d.sounding = next;
        d.decksAt = api.now;
        return true;
      }
      case "crate": {
        // the host's songs on the speaker's computer (their names; the files stay there), at most
        // once a second from the speaker
        const d = s.deck;
        if (!fromSpeaker(s, sid, api) || api.now - d.crateAt < DECK.gridGapMs || !Array.isArray(g.songs)) return false;
        const seen = new Set<string>();
        const crate: CrateSong[] = [];
        for (const row of (g.songs as unknown[]).slice(0, CRATE_MAX)) {
          if (!Array.isArray(row)) continue;
          const [id, t, a, bpm, sec, from, video] = row as unknown[];
          if (typeof id !== "string" || !SONG_ID.test(id) || seen.has(id)) continue;
          // (a name from a file anyone at the table may have sent: the worst words starred, as in 弹幕)
          const title = maskDanmu(cleanAsk(t, 40));
          const b = within(bpm, 40, 250);
          const len = within(sec, 5, 1800);
          if (!title || b === null || len === null) continue;
          seen.add(id);
          // (sent from a phone: whose, while they're at the table)
          const by = typeof from === "string" && from && api.has(from) ? from : null;
          crate.push({ id, t: title, a: maskDanmu(cleanAsk(a, 30)), bpm: Math.round(b * 10) / 10, s: Math.round(len), ...(by ? { by } : {}), ...(video === 1 ? { v: 1 as const } : {}) });
        }
        if (JSON.stringify(crate) === JSON.stringify(s.crate)) return false;
        const before = new Set(s.crate.map((x) => x.id));
        s.crate = crate;
        s.crateV += 1;
        d.crateAt = api.now;
        // a song file a phone sent (Steve on Nov 13: everyone's, not only the host's): on the 歌单
        // the moment the big screen has it, theirs, played whole when its turn comes
        for (const c of crate) if (c.by && !before.has(c.id)) ask(s, c.by, { local: c.id }, api, DECK.reqEach, false);
        // songs no longer there leave the line and the decks
        const has = new Set(crate.map((x) => x.id));
        d.reqs = d.reqs.filter((r) => !r.local || has.has(r.local));
        if (d.up?.local && !has.has(d.up.local)) {
          d.up = null;
          api.clear("req");
        }
        for (const side of ["a", "b"] as const) if (d.songs[side] && !has.has(d.songs[side]!)) d.songs[side] = null;
        d.played = d.played.filter((id) => has.has(id));
        // (one playing whole that's gone: the big screen can't play it, the next comes on)
        if (d.song?.local && !has.has(d.song.local)) songOver(s, api);
        refill(s, api);
        nextReq(s, api);
        return true;
      }
      // the big screen's own 点歌 (a shared phone everyone uses, its screen on the TV; Steve on
      // Nov 11): songs as the table's (SHARED_BY, the table's limit only), its own taken back, the
      // player (暂停, 播放, 切歌, 上一曲), 随机, the video over the whole TV. Only from the speaker
      // (another screen with the code can't)
      case "req":
        return fromSpeaker(s, sid, api) && ask(s, SHARED_BY, g, api, DECK.reqMax);
      // its own 音效 too (Steve on Nov 14: "投屏的手机也可以发音效"), as the table's
      case "sfx":
        return fromSpeaker(s, sid, api) && sfx(s, SHARED_BY, g, api);
      case "newyear":
        return fromSpeaker(s, sid, api) && newYear(s, g, api);
      // (the shared phone's own: the DJ's list, as the table's)
      case "plan":
        return fromSpeaker(s, sid, api) && plan(s, SHARED_BY, g, api);
      case "unplan":
        return fromSpeaker(s, sid, api) && unplan(s, SHARED_BY, true, g, api);
      case "found": {
        // 导入歌单 from another app, or a song whose video wouldn't play here (`nosong`): the video the
        // speaker found on YouTube for the song up next (none: it plays as the DJ's remix); its switch
        // then starts as any other's
        const d = s.deck;
        // (its switch on its way already, as the DJ's remix: too late)
        if (!fromSpeaker(s, sid, api) || !d.up?.find || d.up.id !== g.id || d.drop) return false;
        const yt = g.yt === undefined ? null : fromYt(g.yt);
        if (g.yt !== undefined && !yt) return false;
        delete d.up.find;
        // (`out`: it plays on YouTube itself, the one that wouldn't play here too)
        const out = g.out === true;
        if (yt && (out || yt.id !== d.up.lost)) {
          d.up.yt = yt.id;
          d.up.ytT = yt.t;
          if (out) d.up.out = true;
        } else if (d.up.lost) d.up.ytNo = true;
        // (nothing on: the room has waited enough)
        if (d.up.lost && d.up.yt && s.juke && !d.song && !d.paused && playing(s.phase)) autoDrop(s, api, "req", DECK.ctlBeats);
        else if (s.juke) api.timer("req", api.now + DECK.jukeWaitMs);
        cutIn(s, api);
        return true;
      }
      case "photo": {
        // 照片墙 (Steve on Dec 2): a photo a player's phone sent is on the big screen's wall (the
        // photo stays there): counted for them, for the phones and the night's recap. Light
        if (!fromSpeaker(s, sid, api) || typeof g.by !== "string" || !api.online(g.by) || s.phase === "end") return false;
        const d = s.deck;
        d.photos[g.by] = (d.photos[g.by] ?? 0) + 1;
        api.fx("photo", g.by);
        api.light();
        return true;
      }
      case "unreq":
        return fromSpeaker(s, sid, api) && unask(s, g.id, SHARED_BY, false, api);
      case "play":
      case "pause":
      case "next":
      case "prev":
      case "songskip": {
        if (!fromSpeaker(s, sid, api)) return false;
        // (接着放 pressed there: it's the one that plays now)
        if (s.deck.still && g.x === "play") {
          s.deck.gridFrom = sid;
          s.deck.speakerAt = api.now;
          s.deck.goneAt = 0;
          // (`press`: somebody's finger on 接着放 there, not its page going on by itself)
          return g.press === true ? carryOn(s, api) : backOn(s, api);
        }
        return !s.deck.still && control(s, g.x === "songskip" ? "next" : g.x, api);
      }
      case "seek":
        return fromSpeaker(s, sid, api) && seek(s, g, api);
      case "still": {
        // (Dec 23) the TV's page opened again in the middle of the night, waiting for a press on 接着放:
        // the same browser's at once; another screen only once the one that played is gone for good
        const d = s.deck;
        if (d.gridFrom && d.gridFrom !== sid && !(d.goneAt && api.now - d.goneAt >= DECK.goneMs)) return false;
        return stand(s, d.goneAt || api.now, api);
      }
      case "tap": {
        // its YouTube player wants a tap on the video (an iPhone's, the night's first song): the phones say so
        const on = g.on === true;
        if (!fromSpeaker(s, sid, api) || s.deck.tap === on) return false;
        s.deck.tap = on;
        return true;
      }
      // (the build-up and DROP back on: no page asks for it now; the engine's tests do)
      case "juke":
        return fromSpeaker(s, sid, api) && setJuke(s, g.on === true, api);
      case "shuffle": {
        const on = g.on === true;
        if (!fromSpeaker(s, sid, api) || s.shuffle === on) return false;
        s.shuffle = on;
        return true;
      }
      case "full": {
        const on = g.on === true;
        if (!fromSpeaker(s, sid, api) || s.full === on) return false;
        s.full = on;
        return true;
      }
      case "mine": {
        // the big screen's own 我的歌 switch (the host at the speaker)
        const on = g.on === true;
        if (!fromSpeaker(s, sid, api) || s.mine === on) return false;
        s.mine = on;
        return true;
      }
      case "songdone": {
        // the whole song from YouTube ended on the big screen (or couldn't play): the DJ comes back
        if (!fromSpeaker(s, sid, api) || !s.deck.song || s.deck.song.id !== g.id) return false;
        songOver(s, api);
        return true;
      }
      case "len": {
        // (Dec 21) how long the song playing whole is, once its player knows: the bar on the phones
        const song = s.deck.song;
        const sec = within(g.s, 5, 6 * 3600);
        if (!fromSpeaker(s, sid, api) || !song || song.id !== g.id || sec === null || song.len === Math.round(sec)) return false;
        song.len = Math.round(sec);
        delete s.deck.lostN;
        return true;
      }
      case "step": {
        // (Dec 31) where the song's beats fall, from the table's taps or somebody's before
        const song = s.deck.song;
        const step = okStep(g.bpm, g.first);
        if (!fromSpeaker(s, sid, api) || !song || song.id !== g.id || !step) return false;
        const n = (song.step?.n ?? 0) + (g.taught === true ? 1 : 0);
        if (song.step && song.step.n === n && song.step.bpm === step.bpm && song.step.first === step.first) return false;
        song.step = { ...step, n };
        return true;
      }
      case "place": {
        // (Dec 22) where the video really is in the song: an ad or a slow start held it back, and the
        // phones' bar ran ahead of it. (A phone's jump just now changed `at`: this word is about before it)
        const song = s.deck.song;
        const at = within(g.at, api.now - 6 * 3_600_000, api.now + 1000);
        if (!fromSpeaker(s, sid, api) || !song?.yt || song.id !== g.id || song.at !== g.was || at === null || s.deck.paused) return false;
        const start = Math.min(api.now, Math.round(at));
        // (Dec 31: its beats known, the phones pulse on them: to a few hundredths of a second then)
        if (Math.abs(start - song.at) < (song.step ? 30 : 250)) return false;
        s.deck.song = { ...song, at: start };
        api.timer("song", start + wholeMs(s));
        return true;
      }
      // (the shared phone: its own songs dressed, one moved up, one again)
      case "dress":
        return fromSpeaker(s, sid, api) && dress(s, SHARED_BY, g, api);
      case "bump":
        return fromSpeaker(s, sid, api) && bump(s, g.id, api);
      case "redo":
        return fromSpeaker(s, sid, api) && redo(s, SHARED_BY, g, api);
      case "nosong": {
        // the big screen heard from YouTube that a song's video won't play here (removed, private, kept
        // from this country or from other sites), getting it ready or as it came on: another is found
        // by its name (`mend`). None, or that one won't either: it plays on YouTube itself, a tap on the
        // big screen away, when YouTube only keeps it to its own site (`out`, Dec 25); else up next it
        // plays as the DJ's remix, on the air it's over
        const d = s.deck;
        const there = g.out === true;
        if (!fromSpeaker(s, sid, api)) return false;
        const no = d.up?.id === g.id ? d.up : d.song?.id === g.id ? d.heard.at(-1) : null;
        // (a song to sing counts once, when it has no more to try: a KTV version refused says little of the screen)
        if (no?.lost && no.yt && no.id === g.id && !(no.sing && mend(no, d))) d.lostN = (d.lostN ?? 0) + 1;
        // the DJ's own choosing (歌单空了自动续歌, its list, the one that opens the night): nobody asked for this one, so
        // another of its songs takes its place, no search spent on it and no trip to YouTube
        const own = !!no?.auto && !no.first && (!d.drop || !!d.drop.quiet);
        if (own && d.up?.id === g.id) {
          d.up = null;
          if (d.drop) {
            d.drop = null;
            api.clear("drop");
          }
          nextReq(s, api);
          if (d.up && !d.song && !d.paused && s.juke) autoDrop(s, api, "req", DECK.ctlBeats);
          return true;
        }
        if (d.up && d.up.id === g.id && d.up.yt) {
          const { yt: _yt, ytT: _ytT, ...rest } = d.up;
          if (mend(d.up, d) && (!d.drop || d.drop.quiet)) {
            d.up = mended(rest, d.up.yt);
            // (one player, one video: with a song on, the next is first tried between the two, its quiet
            // switch on the way already. That waits for the other video, the DJ playing on)
            if (d.drop) {
              d.drop = null;
              api.clear("drop");
            }
            if (!d.paused) api.timer("req", api.now + DECK.findMs);
          } else d.up = there ? { ...d.up, out: true } : { ...rest, ytNo: true };
          return true;
        }
        if (!d.song?.yt || d.song.id !== g.id) return false;
        const on = d.heard.at(-1);
        if (own && on?.id === d.song.id) d.heard = d.heard.slice(0, -1);
        else if (on?.id === d.song.id && on.yt && !on.out && !d.paused && !d.drop && (there || mend(on, d))) {
          const { yt, ytT: _t, ...rest } = on;
          // (nobody heard it: it goes back up next, and what was up next waits right after it)
          d.heard = d.heard.slice(0, -1);
          if (d.up) d.reqs.unshift({ ...d.up, back: true });
          putUp(s, mend(on, d) ? mended(rest, yt) : { ...on, out: true }, api);
        }
        // (one that never played: not straight on, or a TV YouTube plays nothing on would go through the whole list)
        songOver(s, api, false, true);
        if (d.up?.find && !d.drop) api.timer("req", api.now + DECK.findMs);
        return true;
      }
      case "song": {
        // how a song file sent from a player's phone went: told to that phone
        const code = typeof g.code === "number" && Number.isInteger(g.code) && g.code >= 0 && g.code < SONG_SENT.length ? g.code : -1;
        const id = typeof g.id === "number" && Number.isSafeInteger(g.id) && g.id >= 0 ? g.id : -1;
        // (to a phone still at the table, a host who just watches too)
        if (!fromSpeaker(s, sid, api) || typeof g.by !== "string" || !api.online(g.by) || code < 0 || id < 0) return false;
        api.fx("song", g.by, [code, id]);
        // the same song file as one the big screen has already (`local`): on the 歌单 as theirs too
        if (SONG_SENT[code] === "there" && typeof g.local === "string") ask(s, g.by, { local: g.local }, api, DECK.reqEach, false);
        return true;
      }
      case "ending": {
        // the host's song on the air is nearly over: the DJ drops into the next
        const d = s.deck;
        if (!fromSpeaker(s, sid, api) || !d.local || !playing(s.phase)) return false;
        const id = typeof g.id === "string" ? g.id : "";
        if (!id || id !== d.songs[onAir(d)] || d.ending === id) return false;
        d.ending = id;
        autoDrop(s, api, "end");
        return true;
      }
    }
    return false;
  },

  screenGone(s, sid, api) {
    norm(s);
    const d = s.deck;
    if (d.gridFrom === sid && playing(s.phase) && !d.still) d.goneAt = api.now;
  },

  timer(s, key, _data, api) {
    norm(s);
    if (key === "relay" && s.relay) {
      const was = s.relay.at;
      if (!relayTimer(s.relay, api, relayHelp(s, api))) return;
      relaySaid(s, was, api);
      if (s.relay.at === "over" && s.relay.out) api.won(s.relay.teams[other(s.relay.out.side)]);
      return;
    }
    if (key === "relaysip") return relaySip(s, api);
    if (s.phase === "wait" || s.phase === "end") return;
    if (key === "drop") {
      const d = s.deck;
      if (!d.drop) return;
      if (d.drop.hits.length || d.drop.auto) land(s, api);
      else {
        // nobody pressed: another whole countdown, and after DECK.maxMisses the DJ drops it
        const misses = d.drop.misses + 1;
        const t = reaim(d.drop, d.grid);
        d.drop = { ...d.drop, ...t, misses, auto: misses >= DECK.maxMisses, hits: [] };
        api.timer("drop", t.at);
      }
      return;
    }
    if (key === "req") {
      // the song up next has waited: the DJ starts the countdown into it (anyone can still press
      // DROP for a grade; nobody pressing, it drops anyway), once its deck really plays it
      const d = s.deck;
      // (暂停: nothing comes up until 播放)
      if (!d.up || d.drop || d.paused) return;
      autoDrop(s, api, "req");
      return;
    }
    if (key === "end") {
      const d = s.deck;
      if (!d.ending || d.ending !== d.songs[onAir(d)] || d.drop) return;
      autoDrop(s, api, "end");
      return;
    }
    if (key === "song") {
      // (nobody's there to say it ended, and nobody heard it: the night waits for its TV)
      if (s.deck.goneAt) stand(s, s.deck.goneAt, api);
      // (its video still waits for the TV's tap: nobody has heard any of it)
      else if (s.deck.tap && s.deck.song && !s.deck.song.len) api.timer("song", api.now + 60_000);
      else songOver(s, api);
      return;
    }
    if (key === "now") {
      s.deck.now = null;
      return;
    }
    if (key === "heat") {
      readRoom(s, api);
      return;
    }
    if (key === "mix") {
      // effects whose time is up go off
      const m = s.deck.mixer;
      const due = (Object.keys(m.fx) as MixFx[]).filter((f) => m.fx[f]!.at + MIXER.fxMs <= api.now);
      if (!due.length) return mixTimer(s, api);
      const fx = { ...m.fx };
      for (const f of due) delete fx[f];
      m.fx = fx;
      mixTimer(s, api);
      return;
    }
    if (key === "next") {
      if (s.phase === "warm") goTo(s, "build", api);
      else if (s.phase === "build") goTo(s, "peak", api);
      else if (s.phase === "cool") goTo(s, "end", api);
      return;
    }
    if (key === "wind") {
      if (s.phase !== "cool") goTo(s, "cool", api);
      return;
    }
    if (key === "cap") {
      goTo(s, "end", api);
      return;
    }
    if (key === "idle") {
      // the party's over and nobody said so: no phone touched for hours, nothing asked for left to play
      const d = s.deck;
      const theirs = [d.up, d.song && d.heard.at(-1), ...d.reqs].some((r) => r && !r.auto);
      if (api.now < s.seenAt + DJ_TIMES.idle) api.timer("idle", s.seenAt + DJ_TIMES.idle);
      else if (theirs) api.timer("idle", api.now + 15 * 60_000);
      else goTo(s, "end", api);
    }
  },

  leave(s, pid, api) {
    norm(s);
    if (!s.relay) return;
    const was = s.relay.at;
    s.relay = relayLeave(s.relay, pid, api, relayHelp(s, api));
    relaySaid(s, was, api);
  },

  view(s, pid, api): DjView {
    norm(s);
    // nothing a player types reaches anyone else unchecked: before the text check only they and
    // the host read it (a big screen is nobody: it sees what the table sees)
    const host = api.isHost(pid);
    const queue: DjTrack[] = [];
    for (const t of s.queue) {
      const theirs = t.by === pid || host;
      if (theirs || CHECKED.includes(t.status)) queue.push(t);
      else if (t.status !== "refused") queue.push({ ...t, ask: null });
    }
    return {
      id: "dj",
      phase: s.phase,
      liveAt: s.liveAt,
      phaseAt: s.phaseAt,
      nextAt: s.nextAt,
      capAt: s.capAt,
      mix: s.mix,
      energy: ENERGY[s.phase].density,
      source: s.source,
      fires: s.fires,
      total: s.total,
      colds: s.colds,
      knobs: s.knobs,
      drops: s.drops,
      queue,
      // the private Lyria test: one of the site owner's accounts has a seat at the table (a phone
      // that locks keeps its seat, and the music)
      lab: api.ids().some((p) => api.isOwner(p)),
      set: s.set,
      deck: deckView(s),
      crateN: s.crate.length,
      crateV: s.crateV,
      mine: s.mine,
      voice: s.voice,
      shuffle: s.shuffle,
      juke: s.juke,
      full: s.full,
      onDecks: { a: crateSong(s, s.deck.songs.a), b: crateSong(s, s.deck.songs.b) },
      speaker: { stalls: s.speaker.stalls, resets: s.speaker.resets, seconds: s.speaker.seconds },
      // (the lines still flying: a screen opened later doesn't get the night's old ones)
      danmu: s.danmu.filter((l) => api.now - l.at < DANMU.freshMs),
      danmuOn: s.danmuOn,
      dancer: s.dancer,
      closer: s.closerAt,
      walks: s.walks,
      wear: s.wear,
      autoNext: s.autoNext,
      boil: s.boil,
      first: { list: s.first.list, done: s.first.done, on: s.first.on, ...(s.first.here ? { off: tableClock(s, api) ?? undefined } : {}) },
      plan: s.plan,
      relay: s.relay && relayView(s.relay, pid, api.online(pid)),
      // (its line is still open, whether or not it has said anything lately)
      ...(playing(s.phase) && !api.has(pid) && s.deck.gridFrom && s.deck.gridFrom !== pid && !s.deck.goneAt ? { other: true } : {}),
    };
  },

  // the host's song list is big and rarely changes: phones fetch it (GET /room/CODE/data) when they
  // need it, instead of it coming with every view
  data(s) {
    norm(s);
    return { v: s.crateV, crate: s.crate };
  },
};

/** A host's song's id, as the speaker names it. */
const SONG_ID = /^[a-z0-9]{1,12}$/i;

/**
 * The deck as every phone and screen reads it: the taps the room is about to add stay in the room,
 * and so does its bookkeeping. (Until Dec 21 a song's name a player typed, or found on YouTube, went
 * only to them and the host; now everyone reads it, word-filtered as it came in: `fromYt`, `ask`.)
 */
function deckView(s: RoomState): DeckView {
  const { pending: _pending, padAt: _padAt, voteAt: _voteAt, reqAt: _reqAt, mixAt: _mixAt, gridFrom: _gridFrom, speakerAt: _speakerAt, goneAt: _goneAt, decksAt: _decksAt, srcAt: _srcAt, crateAt: _crateAt, ctlAt: _ctlAt, lostN: _lostN, keep: _keep, ...rest } = s.deck;
  return rest;
}
