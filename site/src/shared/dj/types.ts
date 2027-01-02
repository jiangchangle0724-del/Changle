/**
 * 打碟 · DJ Booth: the shapes every part of the booth agrees on: the rules on the rooms server,
 * the speaker (the big screen that plays the music), the phones, and later the Lyria relay and
 * the song pipeline. CONTRACTS.md beside this file says how they fit together.
 */
import type { T } from "../../i18n";
import type { DanmuLine } from "./danmu";
import type { FirstSong } from "./midnight";
import type { Plan } from "./plan";
import type { RelayPast, RelayState } from "./relay";
import type { Step } from "./step";

/* ------------------------------------------------------------------ the night */

/**
 * The night's energy curve, in order. `wait`: the booth is open, no music yet (the speaker
 * starts it). `warm` → `build` → `peak` → `cool`: the set. `end`: the set is over.
 */
export type DjPhase = "wait" | "warm" | "build" | "peak" | "cool" | "end";
export const DJ_PHASES: DjPhase[] = ["wait", "warm", "build", "peak", "cool", "end"];
/** The stretches of the set the host can drag the night to. */
export const SET_PHASES = ["warm", "build", "peak", "cool"] as const satisfies readonly DjPhase[];
export type SetPhase = (typeof SET_PHASES)[number];

/** How long each stretch runs before the night moves on by itself (the peak waits for the host). */
export const DJ_TIMES = {
  warm: 15 * 60_000,
  build: 15 * 60_000,
  /** the wind-down: it starts this long before the cap, or when the host picks it, then the set ends */
  cool: 15 * 60_000,
  /** a set on Lyria ends itself 4 hours after the music starts (the cost cap) */
  cap: 4 * 60 * 60_000,
  /** any other plays on all night (Dec 21: a party from eight o'clock was cut off at midnight, songs and all) */
  night: 12 * 60 * 60_000,
  /** and ends once nobody has touched a phone for this long, with nothing they asked for left to play */
  idle: 3 * 60 * 60_000,
} as const;

/* ------------------------------------------------------------------ styles and the mix */

/** The 12 styles. Their presets (C1) say how each one sounds. */
export type StyleId = "latin" | "house" | "techno" | "trance" | "bass" | "dnb" | "hiphop" | "rnb" | "afro" | "kpop" | "cpop" | "bhangra";
export const STYLE_IDS: StyleId[] = ["latin", "house", "techno", "trance", "bass", "dnb", "hiphop", "rnb", "afro", "kpop", "cpop", "bhangra"];

/** Lyria RealTime's keys: each one names a major key and its relative minor. */
export type Scale =
  | "C_MAJOR_A_MINOR"
  | "D_FLAT_MAJOR_B_FLAT_MINOR"
  | "D_MAJOR_B_MINOR"
  | "E_FLAT_MAJOR_C_MINOR"
  | "E_MAJOR_D_FLAT_MINOR"
  | "F_MAJOR_D_MINOR"
  | "G_FLAT_MAJOR_E_FLAT_MINOR"
  | "G_MAJOR_E_MINOR"
  | "A_FLAT_MAJOR_F_MINOR"
  | "A_MAJOR_G_FLAT_MINOR"
  | "B_FLAT_MAJOR_G_MINOR"
  | "B_MAJOR_A_FLAT_MINOR"
  | "SCALE_UNSPECIFIED";

/** One prompt with its weight, the way Lyria RealTime takes them (a weight is never 0). */
export type WeightedPrompt = { text: string; weight: number };

/**
 * A style's preset, written once and shared by every table (C1 writes all 12). Prompt words come
 * only from Lyria's prompt guide; the BPM range is where this style lives (Lyria takes 60 to 200).
 */
export type Preset = {
  id: StyleId;
  name: T;
  prompts: WeightedPrompt[];
  bpm: [number, number];
  /** the home key; the key lock only ever moves to a neighbour of it */
  scale: Scale;
  /** density and brightness (0 to 1) at the middle of the energy curve */
  density: number;
  brightness: number;
};

/**
 * What the speaker is playing, as the DJ set it: a blend of styles by weight (latin 1 with house
 * 0.6), a tempo, a key and the energy knobs. With Lyria this becomes its prompts and config.
 */
export type Mix = {
  weights: Partial<Record<StyleId, number>>;
  bpm: number;
  scale: Scale;
  /** 0 to 1 */
  density: number;
  /** 0 to 1 */
  brightness: number;
  muteDrums?: boolean;
  muteBass?: boolean;
};

/** Where the music comes from: the recorded stand-in (now), or Lyria RealTime (A2). */
export type Source = "fake" | "lyria" | "local";

/**
 * A song file on the big screen's computer (`local`: Steve's ask on Nov 2, the host's own; since
 * Nov 13 anyone's, sent from their phone: "要允许所有玩家都可以上传自己的歌上去，不仅是host"), as the
 * room keeps it: the computer has the file and plays it (nothing is kept online); the room has its
 * name, to show and to ask for. `t` its title, `a` its artist, `bpm` its tempo, `s` its seconds;
 * `by`, the player whose phone sent it (none: added on the computer itself).
 */
export type CrateSong = { id: string; t: string; a: string; bpm: number; s: number; by?: string; /** (Dec 22) a video, its picture on the TV too */ v?: 1 };
/** the host's songs a night keeps at most (their names go to the room in one message) */
export const CRATE_MAX = 200;

/* ------------------------------------------------------------------ songs players ask for */

/**
 * A song a player asked for (A5): they describe it, it is checked, Lyria 3.5 makes it at the
 * base's tempo and key, the DJ mixes it in on a phrase and fades back to the base after.
 */
export type Track = {
  id: string;
  /** who asked for it */
  by: string;
  /** what they wrote: a style, a mood, a line of lyrics */
  ask: string;
  style: StyleId | null;
  status: "queued" | "checking" | "making" | "ready" | "playing" | "played" | "refused" | "failed";
  /** why it was turned down (the text check, or Lyria's own filter), shown to whoever asked */
  why?: T;
  bpm?: number;
  scale?: Scale;
  seconds?: number;
  /** where the speaker fetches it once it is made */
  url?: string;
  /** server time it was asked for */
  at: number;
};

/** Still to be played: being checked, made or waiting its turn. */
export const WAITING: Track["status"][] = ["queued", "checking", "making", "ready"];
/** Past the text check: what the player wrote can be shown to the whole table. */
export const CHECKED: Track["status"][] = ["making", "ready", "playing", "played", "failed"];
/** A described song is 2 to 120 characters (an emoji or a Chinese character counts as one). */
export const ASK_CHARS = { min: 2, max: 120 } as const;
/** Songs one player can have waiting at once, and the whole table. */
export const ASKS_EACH = 1;
export const QUEUE_MAX = 12;
/** Played, refused and failed songs kept for the night's recap. */
export const KEEP_DONE = 20;

/* ------------------------------------------------------------------ the dancers */

/**
 * The list beside the dancers' 3D files, `/dancers/manifest.json` (site/public/dancers/): the asset
 * pipeline writes it (C2), the dance floor reads it (C3). Every move fits every character: they
 * share Mixamo's skeleton.
 */
export type DancerManifest = {
  /** when the files were made, YYYY-MM-DD */
  made: string;
  characters: {
    id: string;
    /** its URL, e.g. "/dancers/c1.glb" */
    file: string;
    bytes: number;
    /** standing height in metres */
    height: number;
  }[];
  moves: DancerMove[];
};

/** One dance move: a loop any character can play. */
export type DancerMove = {
  id: string;
  file: string;
  bytes: number;
  /** one loop */
  seconds: number;
  /** the move's own tempo: it plays at (the music's BPM ÷ this) to land on the beat */
  bpm: number;
  /** beats in one loop */
  beats: number;
  /** measured from the motion, or set by hand */
  bpmFrom: "measured" | "hand";
  /** someone has watched it against a click at that tempo and it lands */
  bpmChecked: boolean;
  /** the styles it suits */
  styles: StyleId[];
  /** "drop": the big moves the whole floor switches to on a drop */
  energy: "low" | "mid" | "drop";
};

/* ------------------------------------------------------------------ the beginner deck */

/**
 * The beginner deck: everyone at the table DJs at once from their phone, and nothing they press
 * can trainwreck. Two decks play in step, at one tempo and in one key (the stand-in plays every
 * style at 125 BPM in A minor); the crossfader blends them; the effect pads, the build-up and the
 * drop all land on the beat. CONTRACTS.md, "The beginner deck".
 */
export type PadId = "echo" | "sweep" | "horn" | "brake" | "siren" | "laser" | "scratch" | "rewind" | "vinyl" | "bassdrop" | "reverse" | "whistle";
/** in this order on the phones (two rows of four); the room's `pad` event names a pad by its place here */
/** (the last four Steve's ask on Nov 2: more club sounds, "airhorn blasts, vinyl record") */
export const PAD_IDS: PadId[] = ["echo", "sweep", "horn", "brake", "siren", "laser", "scratch", "rewind", "vinyl", "bassdrop", "reverse", "whistle"];
/** the pads that move the music itself (the brake, a scratch, a rewind): one at a time, never into a drop */
export const MOVES: PadId[] = ["brake", "scratch", "rewind"];
/** the pads that are a sound of their own, not something done to the music: they also play over a
 *  whole song from YouTube (Steve on Nov 2: "在播放youtube 音乐的时候我还是要可以放DJ 相关的音效来热场") */
export const OVER_SONG: PadId[] = ["horn", "siren", "laser", "vinyl", "bassdrop", "reverse", "whistle"];

export type DeckSide = "a" | "b";

/** How a DROP press landed: on the cue beat (perfect), or anywhere else in the countdown (good). */
export type DropGrade = "perfect" | "good";

/** A drop on its way: the build-up is full and the countdown runs to a bar. */
export type DropState = {
  /** the bar it lands on (the speaker's count, see `grid`; -1: the speaker hasn't said) and when, server time */
  bar: number;
  at: number;
  /** the cue, one beat before: press DROP on it (server time) */
  cue: number;
  /** countdowns that came and went with nobody pressing */
  misses: number;
  /** after DECK.maxMisses the DJ drops it by itself */
  auto: boolean;
  /** who pressed in time, first first */
  hits: { pid: string; grade: DropGrade }[];
  /** the deck it lands on: the one off the air when the floor has loaded a new style there (a swap) */
  to: DeckSide;
  /** 点歌模式 (the jukebox, Steve on Nov 5): the switch into the next song, on its bar all the same,
   *  with no countdown, nothing to press and no boom */
  quiet?: boolean;
};

/** A drop that landed: what the screens celebrate, and the night's record. */
export type LandedDrop = { at: number; bar: number; hits: { pid: string; grade: DropGrade }[]; auto: boolean; to: DeckSide; style: StyleId; quiet?: boolean };

/**
 * A song asked for by name on the beginner deck (Steve's ask on Nov 1). With its video on YouTube
 * (`yt`: a pasted link, or a search) the whole song plays on the big screen in YouTube's own player
 * once the table drops into it (真歌时间, Steve on Nov 2), and the DJ's remix in its style carries on
 * after it; without one, the remix alone. One the player picked from the site's song list (`song`)
 * shows its title and artist, the list's, to the whole table; a name they typed themself, or a
 * video's title from YouTube, only they and the host read (the others see that they asked for a
 * song): nothing a player sends reaches the big screen unchecked.
 */
/**
 * Who asked for a song picked on the big screen itself (Steve on Nov 11: "公用手机（投屏电视）...
 * 这个手机是可以在YouTube上点歌的": one phone everyone shares, its screen on the TV): the table's,
 * nobody's seat. Its songs count against the table's `reqMax` only, and everyone reads their names
 * (they were typed on the screen everyone watches).
 */
export const SHARED_BY = "~shared";

export type SongReq = {
  id: string;
  /** who asked for it */
  by: string;
  /** the song's title (from the song list, or Apple's for one found there), or what the player typed */
  text: string;
  /** its artist, from the song list (or Apple) */
  artist?: string;
  /** the song list's id for it (Apple's track id) */
  song?: number;
  /** the whole song on YouTube (a video id), played on the big screen in YouTube's own player
   *  (Steve on Nov 2, his plan's 观众点歌: never downloaded, never mixed), and its title there */
  yt?: string;
  ytT?: string;
  /** its video won't play here (removed, private, kept from this country or from other sites) and no
   *  other was found: its remix plays alone */
  ytNo?: boolean;
  /** the video of it that wouldn't play here (Dec 22): the speaker finds another by its name (`find`),
   *  once a song */
  lost?: string;
  /** (theirs to sing) videos of it refused so far: many a KTV version is kept to YouTube's own site, so the
   *  next one is tried, `singTries` in all, the original last (find.ts) */
  tries?: number;
  /** (a clip the DJ can play over its drums: no licensed source sets one now; LICENSES.md) */
  p?: string;
  /** one of the host's own songs (a night of them): its id in the room's `crate` */
  local?: string;
  /** the style its remix is made in (requests.ts) */
  style: StyleId;
  /** the stand-in's song for the remix (requests.ts `trackFor`): the same name, the same remix */
  track: number;
  /** server time it was asked for */
  at: number;
  /** put back on the 歌单 by 上一曲 (the song that was playing, and the one that was up next): first
   *  in line, in that order, whatever the order or 随机 */
  back?: true;
  /** 点给谁 (Steve on Dec 2): who it's for, and a line to them, shown big on the TV when it comes on;
   *  `bday`, a birthday song (cake and confetti on the TV, every phone lit) */
  to?: string;
  note?: string;
  bday?: true;
  /** YouTube plays it only on its own site or in its app (for signed-in adults, or not on other sites; Steve on Dec 25:
   *  "我希望这个网站可以放所有的音乐，不需要自己上传的那种"): when its turn comes, a tap on the big screen opens it there */
  out?: true;
  /** 唱歌模式 (Steve on Dec 2): its player sings it. Its video is a karaoke one (the phone searched
   *  YouTube for it with KTV or karaoke), over the whole TV while it plays, the singer named on it
   *  and the table's cheers flying up */
  sing?: true;
  /** 歌单空了自动续歌 (Steve on Dec 2): the speaker's pick when the 歌单 ran out (a song like
   *  tonight's, from the song list, with its video), the table's (`SHARED_BY`); one at a time, the
   *  songs asked for always before it */
  auto?: true;
  /** DJ 配歌 (Dec 21, plan.ts): one of the DJ's own list for tonight (`auto` too: the songs asked for go first) */
  plan?: true;
  /** 唱歌模式: a song sung, as it ended: the table's cheers for it (for the night's poster) */
  cheers?: number;
  /** 跨年 (Dec 21, midnight.ts): the first song of a new year, by that midnight's key */
  first?: string;
  /** the phone's own mark on what it asked for (Dec 21): how it knows the song on the 歌单 is that tap's */
  key?: string;
  /** (Dec 22) `local` is a video: its picture plays on the TV too */
  video?: true;
  /** 导入歌单 from another app (网易云 `ne`, QQ 音乐 `qq`, Spotify `sp`): a song named in its playlist,
   *  its name and singer the app's (word-filtered, for the whole table); `find`, its video still to be
   *  found on YouTube, which the speaker does once it's up next (one search a song that plays; none
   *  found: the DJ's remix) */
  from?: "ne" | "qq" | "sp" | "am";
  find?: true;
};

/** 唱歌模式: the cheers a phone sends while someone sings (👏 🔥 ❤️ 🎉), one per `gapMs` a phone */
export const CHEER = { kinds: 4, gapMs: 250 } as const;

/**
 * 叫她过来 and 换一套 (Jan 1, Steve: "感觉人物像是能走出屏幕撩你的感觉"): anyone at the table calls the TV's dancer up to the glass, or has her put on
 * something else; once in so long for the whole room (her walk is eighteen seconds long).
 */
export const CLOSER = { gapMs: 40_000, wearGapMs: 4_000 } as const;

/** 点给谁: the most characters of who a song is for, and of the line to them */
export const GIFT = { to: 16, note: 40 } as const;

/** a line that says it's a birthday (a birthday song without the 🎂 picked) */
export const BDAY_WORDS = /生日|生快|birthday|b-?day|\bhbd\b/i;

/** A song's name typed in: 1 to 60 characters (an emoji or a Chinese character counts as one). */
export const REQ_CHARS = { min: 1, max: 60 } as const;

/** The beginner deck's part of the booth. */
export type DeckState = {
  /** the two decks' styles; B stays empty until the floor picks a style */
  a: StyleId;
  b: StyleId | null;
  /** the crossfader: 0 is all deck A, 1 all deck B */
  fader: number;
  /** who has the fader: whoever moved it last, until DECK.faderHoldMs after their last move */
  faderBy: string | null;
  faderAt: number;
  /** each phone's pick for the next style; it goes on the deck that's off the air */
  votes: Record<string, StyleId>;
  /** the build-up, 0 to 1, as it stood at `chargeAt` (it falls back by itself when nobody pushes) */
  charge: number;
  chargeAt: number;
  /** taps the room hasn't added yet (it adds them a few times a second) */
  pending: number;
  drop: DropState | null;
  /** the latest drop that landed */
  last: LandedDrop | null;
  /** where the speaker's bars fall: bar `bar` starts at server time `at`, at `bpm` (sent by the speaker) */
  grid: { at: number; bar: number; bpm: number } | null;
  /** effect pads pressed lately, oldest first (the latest 12) */
  pads: { pid: string; pad: PadId; at: number }[];
  /** perfect drops per player, all night */
  perfects: Record<string, number>;
  /**
   * The styles the speaker's decks are sounding now, as it says (a deck takes a new style at its
   * next section, once recorded): a drop swaps to the floor's pick only once it really plays there.
   */
  sounding: { a: StyleId; b: StyleId | null; sa?: string | null; sb?: string | null } | null;
  /**
   * A night of the host's own songs (the room's source is `local`): each deck has one of them
   * (`songs`, ids in the room's `crate`) instead of a style; the ones already on the air tonight
   * (`played`); the one on the air the speaker says is nearly over (`ending`: the DJ drops into the
   * next). The speaker says which songs its decks really have (`sounding.sa`, `sounding.sb`).
   */
  local: boolean;
  songs: { a: string | null; b: string | null };
  played: string[];
  ending: string | null;
  /**
   * Songs asked for by name (`req`): the ones waiting their turn, oldest first; the one up next,
   * its style on the deck off the air (the picks wait for it: the next drop onto that deck plays
   * its remix); and the one whose remix is on the air.
   */
  reqs: SongReq[];
  up: SongReq | null;
  now: SongReq | null;
  /** when each player's last song asked for came on the air: within DECK.reqAgainMs the others'
   *  waiting songs go first (the plan: one person's two songs 10 minutes apart) */
  reqOn: Record<string, number>;
  /** tonight, for the night's recap (今晚回顾): what went on the air and when (a style, the host's
   *  songs: `mine`, or nothing between sets: `off`), and the songs asked for that played, oldest
   *  first. Another set carries them on, like the night's 🔥 */
  aired: { at: number; style: StyleId | "mine" | "off" }[];
  heard: SongReq[];
  /** 真歌时间: a song asked for from YouTube (`yt`), or a song file a phone sent the big screen
   *  (`local`, Nov 13), plays whole on the big screen (from `at`, after the DJ fades out, moved on by
   *  the time a pause took, and back or on by the player's 快进 and 快退); the deck waits until it
   *  ends, someone skips it, or 12 minutes of it have played */
  song: {
    id: string;
    yt?: string;
    local?: string;
    /** (Dec 22) that file is a video */
    video?: true;
    by: string;
    at: number;
    /** it plays on YouTube itself, a tap on the big screen away (SongReq `out`) */
    out?: true;
    /** 唱歌模式: its player sings it, `cheers` the table's so far; `full`, the room put its video
     *  over the whole TV for it (back in its corner after, unless a phone moved it meanwhile) */
    sing?: true;
    cheers?: number;
    full?: true;
    /** (Dec 21) how long it is, in seconds, once the big screen's player knows */
    len?: number;
    /** (Dec 31) 教她踩拍子: where its beats fall (step.ts), once the big screen knows; `n`: how many times this table tapped it (0: another table did, or this one before) */
    step?: Step & { n: number };
  } | null;
  /** 唱歌模式: the last song sung, as it ended (who sang it, the cheers): the big screen's 唱完了 */
  sung: { id: string; by: string; n: number; at: number } | null;
  /** 照片墙 (Steve on Dec 2): the photos each player's phone sent the big screen tonight, as it got
   *  them (the photos stay on the big screen's page, never on the rooms server) */
  photos: Record<string, number>;
  /** 暂停 (the phones' player, Steve on Nov 12: "一键播放，切歌，暂停，上一曲"): the room's music held
   *  since this server time, 0 while it plays. The song's video stops where it is and the DJ goes
   *  quiet; nothing comes up next until 播放 */
  paused: number;
  /** the big screen's YouTube player wants a tap on the video before it plays with sound (an
   *  iPhone's or Safari's, the night's first song): the speaker says so, the phones pass it on */
  tap: boolean;
  /** (Dec 23) no screen plays the night: the TV's page was opened again (or another took its place) and
   *  waits for a press on 接着放, or it went and nobody came back. The room holds the music where it
   *  stopped (`paused`), and the phones say what to do; 播放 from the screen that plays ends it */
  still: boolean;
  /** (Dec 26; the room's own) it was on 暂停 already when the screen went: it stays so when one is back */
  keep?: true;
  /** the table's mixer on the speaker's output (混音台) */
  mixer: MixerState;
  /** the room's own bookkeeping (not sent to the phones): when each phone last had a pad, a pick,
   *  a song asked for and a mixer switch taken, the last brake, which screen gives the bars, when
   *  it last moved them and when it last said anything at all (it says the bars every 10 s while it
   *  plays), and when the decks and the source were last taken from it */
  padAt: Record<string, number>;
  mixAt: Record<string, number>;
  voteAt: Record<string, number>;
  reqAt: Record<string, number>;
  brakeAt: number;
  gridFrom: string | null;
  gridSetAt: number;
  speakerAt: number;
  /** when the line of the screen that plays closed (its page shut, its Wi-Fi gone: it may play on), 0 while it's here */
  goneAt: number;
  decksAt: number;
  srcAt: number;
  crateAt: number;
  /** the last 切歌 or 上一曲 the room took (two phones pressing at once skip one song, not two) */
  ctlAt: number;
  /** videos found in the place of one that wouldn't play here and refused as well, in a row: two, and
   *  no more are looked for (it isn't the video; a search is the whole site's) */
  lostN?: number;
};

/* ------------------------------------------------------------------ the mixer (混音台) */

/**
 * 混音台 (Steve on Nov 2: "professional mixing, more electronic, knobs"): every phone has the
 * table's mixer on the speaker's output. Four knobs, -1 to 1, 0 as the music plays: `low`, `mid`,
 * `high` (the EQ: -1 cuts the band right out, 1 lifts it) and `filter` (left a low-pass closing in,
 * right a high-pass thinning the music out). Four effects, on or off, each switching on the next
 * beat: `pump` (the music ducks on every beat and swells back, as under a sidechained kick), `gate`
 * (cut into sixteenths, a trance gate), `flange` (a jet's sweep) and `crush` (lo-fi, a few bits).
 */
export const MIX_KNOBS = ["low", "mid", "high", "filter"] as const;
export type MixKnob = (typeof MIX_KNOBS)[number];
export const MIX_FX = ["pump", "gate", "flange", "crush"] as const;
export type MixFx = (typeof MIX_FX)[number];

/** The mixer as the room keeps it. */
export type MixerState = {
  knobs: Record<MixKnob, number>;
  /** who has each knob: whoever moved it last, until MIXER.holdMs after their last move */
  knobBy: Partial<Record<MixKnob, string>>;
  knobAt: Partial<Record<MixKnob, number>>;
  /** the effects that are on: when (server time) and by whom */
  fx: Partial<Record<MixFx, { at: number; by: string }>>;
};

export const MIXER = {
  /** knobs move in steps of this much */
  step: 0.05,
  /** a phone sends a knob at most this often while a finger turns it */
  sendMs: 100,
  /** a knob stays with whoever moved it for this long after their last move */
  holdMs: 1500,
  /** a phone switches an effect (or resets the mixer) at most this often */
  fxGapMs: 400,
  /** an effect goes off by itself this long after it went on (32 bars at 125 BPM): nobody leaves the
   *  night crushed by accident */
  fxMs: 61_440,
} as const;

/** The mixer as the music plays: every knob at 0, no effects. */
export const freshMixer = (): MixerState => ({ knobs: { low: 0, mid: 0, high: 0, filter: 0 }, knobBy: {}, knobAt: {}, fx: {} });

/** The beginner deck's numbers. */
export const DECK = {
  /** the fader stays with whoever moved it for this long after their last move */
  faderHoldMs: 1200,
  /** a phone sends the fader at most this often while a finger drags it */
  faderSendMs: 120,
  /** the build-up: each tap adds this much, the room at most `maxRise` a second; this long after
   *  the last tap it falls back `fall` a second */
  tapStep: 0.03,
  maxRise: 0.25,
  idleMs: 1500,
  fall: 0.12,
  /** the room adds waiting taps at most this often (and only then tells the table) */
  foldMs: 200,
  /** a phone sends its taps at most this often, this many at most */
  chargeSendMs: 250,
  maxTaps: 8,
  /** an effect pad: a phone sends one per `padGapMs` and the room takes one per `padTakeMs` (a
   *  little under, as the network bunches presses up); the same pad once for the whole room per
   *  `roomPadGapMs`; a move (MOVES: brake, scratch, rewind) once per `brakeGapMs` for the room, and
   *  never while a drop is on its way */
  padGapMs: 600,
  padTakeMs: 500,
  roomPadGapMs: 150,
  brakeGapMs: 4000,
  /** a phone's picks: one per this long (and none while a drop is on its way: it lands on the deck
   *  the floor had cued) */
  voteGapMs: 300,
  /** the speaker's bars, decks and source: each taken at most this often, from the screen that
   *  gives the bars (another screen can take over once it has said nothing for `speakerQuietMs`) */
  gridGapMs: 1000,
  speakerQuietMs: 30_000,
  /** the speaker's line closed this long ago: another screen can take its place at once (a TV back on its Wi-Fi sooner stays it) */
  goneMs: 8000,
  /** the countdown: `countFrom` down to 1, `countBeats` beats each (about a second), then DROP for
   *  the cue's beat, the beat before the bar: 17 beats, about 8 seconds at 125 BPM */
  countFrom: 8,
  countBeats: 2,
  /** a drop lands on a bar that's a multiple of this, at least `minBeats` beats after the build-up
   *  is full (the whole countdown fits) */
  every: 2,
  minBeats: 17,
  /** countdowns nobody pressed before the DJ drops it by itself */
  maxMisses: 1,
  /** songs asked for by name (the night's 歌单, Steve on Nov 2: "很多人点歌要把它们放到一个
   *  playlist"): `reqMax` waiting for the whole table, `reqEach` each (waiting or up next; Steve
   *  on Nov 12: "一个人一次性可以至少点24首歌", it was 3), a phone's taken one per `reqGapMs` (a
   *  second till Dec 21; songs are one tap now, and people tap a few in a row). Up next: if the table hasn't dropped into it
   *  `reqWaitMs` after it's ready, the DJ starts the countdown itself (and drops it if nobody
   *  presses); its remix is named on the screens for `reqPlayMs` after its drop */
  reqMax: 100,
  reqEach: 30,
  reqGapMs: 300,
  reqWaitMs: 40_000,
  /** 导入歌单 from another app: how long a song up next waits for the speaker to find its video on
   *  YouTube before it plays as the DJ's remix (found: it starts as any other) */
  findMs: 8000,
  /** a song to sing: this many of its videos are tried, one refused after another (they're all from one search), the
   *  last the original; and it was sung (唱完了 on the big screen) once it's been on this long */
  singTries: 4,
  sungMs: 20_000,
  reqPlayMs: 90_000,
  /** a whole song from YouTube starts on its drop's bar (the big screen has it cued and buffered
   *  while it's up next, and the DJ lets go with the drop's boom), and plays at most this long (the
   *  big screen says when it ends; this is in case it never does) */
  songMaxMs: 12 * 60_000,
  /** after a whole song, the DJ plays at least this long before it drops into the next one by
   *  itself (Steve: "歌和 DJ 轮流"); the table can build up and drop into it sooner */
  songGapMs: 60_000,
  /** 点歌模式, a song coming on over the DJ: it starts this soon (a moment for the big screen to load it), and
   *  the switch lands on the first bar at least `jukeBeats` beats on; `ctlBeats` after 上一曲. After another
   *  song it's on at once (dj.ts `straight`, Dec 24), unless its video isn't known yet or the last one never
   *  played: the DJ comes back for `jukeGapMs`, and the switch is set then. 切歌 and 上一曲: one per `ctlGapMs` */
  jukeWaitMs: 1500,
  jukeGapMs: 1000,
  jukeBeats: 8,
  ctlBeats: 4,
  ctlGapMs: 1500,
  /** the player's 快退 and 快进: a jump this many seconds (each press), and the most one message can */
  seekS: 30,
  seekMaxS: 300,
  /** a player whose song came on the air this recently waits behind the others' songs (alone, it
   *  still plays: nobody's turn is taken) */
  reqAgainMs: 600_000,
  /** how much of the night the recap keeps: style changes, songs that played */
  airedMax: 200,
  heardMax: 30,
  /** a DROP press has to reach the room this long before the bar, so the speaker can land it; a
   *  phone counts `pressTripMs` for getting there. So a press counts until a little over a quarter
   *  second after the cue (people press a moment after they see DROP), and a word that reaches the
   *  speaker a moment late lands at once, not a beat later */
  leadMs: 120,
  pressTripMs: 80,
  /** within this much of a beat of the cue: perfect */
  perfect: 0.25,
  /** pads kept */
  keepPads: 12,
} as const;

/* ------------------------------------------------------------------ what the table can say */

/**
 * Everything a phone or the speaker can tell the booth: the game action `{ x, ...data }`. The room
 * takes and keeps all of them (CONTRACTS.md says how); what the DJ does with the knobs, the ❄️ and
 * the drops is A4, making the songs is A5.
 */
export type DjCommand =
  // anyone at the table
  | { x: "fire" }
  /** too much: the other side of 🔥 */
  | { x: "cold" }
  /** more or less of a style, -1 to 1 in steps of KNOB_STEP (0 takes it back) */
  | { x: "knob"; style: StyleId; value: number }
  /** describe a song: what they wrote, and a style if they picked one */
  | { x: "ask"; text: string; style?: StyleId }
  /** take back a song that isn't being checked or made yet (the host can take back anyone's) */
  | { x: "unask"; id: string }
  /** ask for a song by name (the deck): `song`, the song list's id when they picked it there;
   *  `yt`, its video on YouTube (a pasted link or a search): [video id, title, channel];
   *  on a night of the host's songs, `local`: one of them. `to`, `note`, `bday`: 点给谁 (SongReq) */
  | { x: "req"; text?: string; song?: number; yt?: [string, string, string]; local?: string; to?: string; note?: string; bday?: boolean; sing?: boolean; auto?: boolean; out?: boolean; key?: string }
  /** the host: 歌单空了自动续歌 on or off */
  | { x: "autonext"; on: boolean }
  /** 导入歌单: a YouTube playlist's songs at once, each [video id, title, channel]; or another app's
   *  (`from`), each [name, singer], their videos found later; `sing`: theirs to sing, KTV versions */
  | { x: "import"; yt?: [string, string, string][]; names?: [string, string][]; from?: "ne" | "qq" | "sp" | "am"; sing?: boolean }
  /** the speaker: the video it found on YouTube for the song up next named in another app's playlist (none: `yt` left out) */
  | { x: "found"; id: string; yt?: [string, string, string]; /** it plays on YouTube itself (SongReq `out`) */ out?: boolean }
  /** the speaker: a photo from player `by` is on the wall */
  | { x: "photo"; by: string }
  /** 唱歌模式: a cheer (CHEER's kind `k`) for whoever sings now */
  | { x: "cheer"; k: number }
  /** (Jan 1) anyone: the TV's dancer comes up to the glass; she puts on something else (CLOSER: once in so long for the room) */
  | { x: "closer" }
  | { x: "wear" }
  /** the player (anyone at the table, and the speaker: the shared phone): 播放 (carry on after 暂停),
   *  暂停, 切歌 (the next song now) and 上一曲 (the one before, again); `songskip`, an older page's 切歌 */
  | { x: "play" }
  | { x: "pause" }
  | { x: "next" }
  | { x: "prev" }
  | { x: "songskip" }
  /** the player's 快退 and 快进 30 秒: the song playing whole jumps `by` seconds (-30 or 30; at most DECK.seekMaxS) */
  | { x: "seek"; by: number }
  /** (Dec 21) the same bar dragged: to `to` seconds into the song */
  | { x: "seek"; to: number }
  /** (Dec 21) after it was asked for: its own player says who it's for, a line, 🎂, or that they'll sing
   *  it (`yt`: its karaoke video); what's left out stays as it was, "" takes a word off */
  | { x: "dress"; id: string; to?: string; note?: string; bday?: boolean; sing?: boolean; yt?: [string, string, string] }
  /** (Dec 21) the host: this waiting song plays next */
  | { x: "bump"; id: string }
  /** (Dec 21) a song played tonight, asked for again as this player's */
  | { x: "redo"; id: string; key?: string }
  /** (Dec 21) 甩表情: `n` faces of kind `k` (TOSS_FACES) flicked at the big screen, from `px` across it
   *  (0 to 1), as hard as `v` (0 to 1) */
  | { x: "toss"; k: number; n: number; px: number; v: number }
  /** (Dec 31) 教她踩拍子: this player's taps along with the song playing whole (`t`: when, on this phone's estimate of the server's clock). Passed on to the big
   *  screen, which knows where its video is: its answer is `step` */
  | { x: "taps"; id: string; t: number[] }
  /** (Dec 21) 跨年: this player wants a song as the new year's first: one put forward (`yt`: id, title,
   *  singer), or one that is already (`id`, its video's) */
  | { x: "first"; yt: [string, string, string] }
  | { x: "first"; id: string }
  /** (Dec 21) the host: the countdown to midnight on or off */
  | { x: "midnight"; on: boolean }
  /** (Dec 22) near a new year: what this phone's own clock is ahead of UTC, in minutes. The table counts down on what most of them say */
  | { x: "here"; off: number }
  /** (Dec 21) DJ 配歌 (plan.ts): the DJ's list for tonight (each: video, title, singer), in place of the one before */
  | { x: "plan"; songs: [string, string, string][]; name?: [zh: string, en: string] }
  /** (Dec 21) one song off the DJ's list (`yt`), or all of it: whoever had it picked, or the host */
  | { x: "unplan"; yt?: string }
  /** take back a song asked for by name, waiting or up next (the host can take back anyone's) */
  | { x: "unreq"; id: string }
  /** DROP, pressed during the countdown; `c`: when, on this phone's estimate of the server's clock */
  | { x: "drop"; c?: number }
  // the beginner deck (anyone at the table)
  /** an effect pad */
  | { x: "pad"; pad: PadId }
  /** taps on the build-up since the last send (1 to DECK.maxTaps; 0 once the taps stop: add what's waiting) */
  | { x: "charge"; n: number }
  /** pick a style for the deck that's off the air (the same one again takes the pick back) */
  | { x: "vote"; style: StyleId }
  /** the crossfader, 0 (deck A) to 1 (deck B) */
  | { x: "fader"; value: number }
  // the host
  | { x: "phase"; phase: SetPhase | "end" }
  /** a new set after the end */
  | { x: "again" }
  // the speaker (a big screen; it has no seat)
  /** the music started on the speaker: the set begins */
  | { x: "live"; source: Source }
  /** the speaker's music now comes from elsewhere, mid-set (Lyria came in, or it fell back) */
  | { x: "src"; source: Source }
  /** how the playing has gone since the last report */
  | { x: "stats"; stalls: number; resets: number; seconds: number }
  /** (Jan 2) whether the dancer can come up to the glass on this screen (only her films as video have it): till it says so no phone offers it */
  | { x: "walks"; can: boolean }
  /** where the speaker's bars fall: bar `bar` starts at server time `at`, at `bpm` */
  | { x: "grid"; at: number; bar: number; bpm: number }
  /** the styles its two decks are sounding now (and on a night of the host's songs, which songs) */
  | { x: "decks"; a: StyleId; b: StyleId | null; sa?: string | null; sb?: string | null }
  /** the song files on this computer: [id, title, artist, bpm, seconds, the phone that sent it ("": this computer's own)] each */
  | { x: "crate"; songs: [string, string, string, number, number, string?][] }
  /** the host's song on the air is nearly over */
  | { x: "ending"; id: string }
  /** (Dec 31) where the song's beats fall: `taught`, from this table's taps just now, else as somebody tapped them before */
  | { x: "step"; id: string; bpm: number; first: number; taught?: boolean }
  /** the host (their phone, or the big screen's 我的歌): the night on their songs, or back to the stand-in */
  | { x: "mine"; on: boolean }
  | { x: "voice"; on: boolean }
  /** the host: the dancer on the big screen, on or off */
  | { x: "dancer"; on: boolean }
  | { x: "shuffle"; on: boolean }
  /** 点歌模式 (the host): no build-up and no DROP, the songs asked for one after another */
  | { x: "juke"; on: boolean }
  /** anyone at the table: the song's video over the whole TV, or back in its corner */
  | { x: "full"; on: boolean }
  // the mixer (anyone at the table)
  /** a knob, -1 to 1 (0: as the music plays) */
  | { x: "mix"; knob: MixKnob; value: number }
  /** an effect on or off */
  | { x: "mixfx"; fx: MixFx; on: boolean }
  /** every knob back to 0, every effect off */
  | { x: "mixoff" }
  /** the speaker: how a song file sent from a player's phone went (`code`: SONG_SENT), for that phone (`by`), the file's number (`id`); one it had already: its id on the list (`local`) */
  | { x: "song"; by: string; id: number; code: number; local?: string }
  | { x: "songdone"; id: string }
  /** (Dec 21) the speaker: how long the song playing whole is, in seconds (YouTube's player says) */
  | { x: "len"; id: string; s: number }
  /** (Dec 22) the speaker: the song playing whole really started at server time `at` there, not at `was` (an
   *  ad before it or in it, a slow start): the bar, what comes next and the dance go by the video */
  | { x: "place"; id: string; at: number; was: number }
  /** the speaker: a song's video won't play here (YouTube's answer, getting it ready or as it came on):
   *  another is found by its name, once; none, and it plays as the DJ's remix alone */
  | { x: "nosong"; id: string; /** YouTube keeps it to its own site: it plays there */ out?: boolean }
  /** the speaker: its YouTube player wants a tap on the video (or doesn't any more) */
  | { x: "tap"; on: boolean }
  /** (Dec 23) a screen in the middle of the night that plays nothing yet: its page was opened again and waits for 接着放 */
  | { x: "still" };

/** Most 🔥 or ❄️ a phone sends: one per this many ms. */
export const FIRE_GAP_MS = 400;
/** The room takes one (🔥 or ❄️) per this many ms a phone: a little under, as the network bunches taps up. */
export const FIRE_TAKE_MS = 300;
/** Knobs move in steps of this much. */
export const KNOB_STEP = 0.25;

/* ------------------------------------------------------------------ the booth's state */

/**
 * The booth's part of the table, kept by the rooms server (seats, host and the rest belong to the
 * table itself). Pure data: it is saved whole after every change.
 */
export type RoomState = {
  phase: DjPhase;
  /** server time the music started (the set began); 0 before */
  liveAt: number;
  /** when this phase began, and when it moves on by itself (0: only the host moves it) */
  phaseAt: number;
  nextAt: number;
  /** the set ends itself here: DJ_TIMES.night (Lyria's: `cap`) after the music started (0 before) */
  capAt: number;
  /** when anyone at the table last did anything */
  seenAt: number;
  /** what the speaker plays */
  mix: Mix;
  source: Source;
  /** 🔥 presses, oldest first (the latest 40) */
  fires: { pid: string; at: number }[];
  /** 🔥 per player, all night */
  total: Record<string, number>;
  /** ❄️ presses, oldest first (the latest 40) */
  colds: { pid: string; at: number }[];
  /** each player's knobs, -1 (less) to 1 (more); a style at 0 is left out, and a player with none */
  knobs: Record<string, Partial<Record<StyleId, number>>>;
  /** DROP presses that counted, oldest first (the latest 20) */
  drops: { pid: string; at: number }[];
  /** songs asked for, oldest first: the waiting ones (QUEUE_MAX at most) and the latest KEEP_DONE done */
  queue: Track[];
  /** the speaker's reports added up, for the night's recap (C8) */
  speaker: { at: number; stalls: number; resets: number; seconds: number };
  /** how many sets this table has started (a new one after "again") */
  set: number;
  /** the beginner deck: what the table is doing to the music */
  deck: DeckState;
  /** the host's own songs, when the speaker has some (a night of them: source `local`); `crateV` counts their changes */
  crate: CrateSong[];
  crateV: number;
  /** the host wants the night on their songs (from their phone or the big screen): the speaker plays them once it has some */
  mine: boolean;
  /** 报幕: the big screen says who a song asked for is from as the countdown into it starts (the host can turn it off) */
  voice: boolean;
  /** the 歌单 in a random order (the host's switch, Steve on Nov 2: "可选择随机排序或按顺序"):
   *  the next song asked for is any of the waiting ones, else first come, first played */
  shuffle: boolean;
  /**
   * 点歌模式 (Steve on Nov 5: "关闭 drop ... 当成一个点歌器，播放完一首歌，下一首歌就自动播放"): no
   * build-up, no DROP and no picks; the songs asked for play one after another, the DJ for a few
   * seconds between them, and on its own when there are none. Always, since Nov 12 ("不需要drop了"):
   * the phones have the player instead of the deck. Off (the build-up and DROP, still in here) only
   * from the speaker's word, which no page sends now
   */
  juke: boolean;
  /** which rules the booth was saved under: 2 since Nov 12 (点歌模式 always; a booth saved before
   *  gets it once) */
  rev?: number;
  /** the song's video over the whole TV (anyone at the table, Steve on Nov 5), else in its corner */
  full: boolean;
  /** 弹幕 (shared/dj/danmu.ts, Steve on Nov 13): the latest lines and their count, the host's switch,
   *  and when each phone sent its last */
  danmu: DanmuLine[];
  danmuN: number;
  danmuOn: boolean;
  danmuAt: Record<string, number>;
  /** the dancer on the big screen (the host's switch, Steve on Nov 18: "需要有个按钮可以关闭模特跳舞") */
  dancer: boolean;
  /** when somebody last called her over, and last had her change; how many times she has tonight */
  closerAt: number;
  /** (Jan 2) the big screen has said that she can */
  walks: boolean;
  wearAt: number;
  wear: number;
  /** the sound board (shared/dj/sfx.ts, Steve on Nov 13): when each phone last played one, and the
   *  latest sounds played (each sound once per SFX_TIMES.roomGapMs for the room) */
  sfxAt: Record<string, number>;
  sfxLast: { i: number; at: number }[];
  /** 唱歌模式: when each phone last cheered */
  cheerAt: Record<string, number>;
  /** 歌单空了自动续歌 (the host's switch, on unless they turn it off): the speaker picks a song when the
   *  歌单 runs out */
  autoNext: boolean;
  /** 甩表情 and 全场沸腾 (shared/dj/boil.ts, Dec 21): when each phone last threw, the meter everyone's
   *  throws fill, and the last time it was full (`n`: how many tonight) */
  tossAt: Record<string, number>;
  heat: { m: number; at: number };
  boil: { at: number; n: number };
  /** 跨年 (midnight.ts, Dec 21): the songs wanted as the new year's first; the last midnight this table
   *  counted down to, by its key; and the host's switch, on unless they turn it off */
  first: { list: FirstSong[]; done: string | null; on: boolean; /** what each phone's clock is ahead of UTC, in minutes, near a new year (`mostSay`) */ here?: Record<string, number> };
  /** DJ 配歌 (plan.ts, Dec 21): the DJ's list for tonight, what's left of it, played whenever no song
   *  asked for waits (empty once it's all played: its name stays for the ones still on) */
  plan: Plan | null;
  /** 禁词接歌 (relay.ts, Dec 24): two teams singing in turn, the music held meanwhile */
  relay: RelayState | null;
  relayPast: RelayPast;
};

/**
 * How a song file sent from the host's phone went (the speaker says, the room tells that phone):
 * added, or why not (not a sound file, under 45 s, over 15 minutes, can't be played, no room for
 * more, or there already).
 */
export const SONG_SENT = ["added", "kind", "short", "long", "unreadable", "full", "there"] as const;
export type SongSent = (typeof SONG_SENT)[number];
