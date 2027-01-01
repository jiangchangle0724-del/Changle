// The songs: famous ones the whole room knows, played on the TV from YouTube's own player (never
// downloaded or copied: the video plays in YouTube's player, in sight, the way YouTube lets other
// sites show it).
//
// Every one has a dance of its own, laid along the song (`dance`), its parts placed from the song's timed
// lyrics. Seventeen are famous: 第三套全国中小学生广播体操, which everybody who went to school in China knows by
// heart, all three sets of it (七彩阳光, 舞动青春 and 放飞理想, section by section, as their films do them:
// shared/exercise.ts); 江南Style's horse dance, Macarena, 科目三, 最炫民族风's square dance, 爱你's sweet steps, APT.'s hand stack, the Cupid Shuffle's line dance, the Cha-Cha Slide's calls,
// Y.M.C.A.'s letters, Watch Me's whip and nae nae, the Ketchup Song's hands, Gee's crab step, 海草舞's
// seaweed arms and 極楽浄土's kimono sleeves (the moves: shared/songmoves.ts). Six party anthems (Dynamite,
// Gentleman, Levitating, Waka Waka, Uptown Funk, Can't Stop the Feeling: `anthem`) do what their own
// videos do: from end to end since 2026-12-31 (coach/dances/), but for the last, which has its video's
// best moves made simple, with real steps between. Five New Year songs (12 December:
// 恭喜发财, 好运来, 拜新年, 欢乐中国年, Celebration) have dances of their own made from their words
// (拜年, 招财, 千纸鹤, 敲门, 饺子, 举杯, 烟花), listed first from December to February.
// Every song's beat was measured in its video (2026-11-11 and 12, in a browser: the video played
// silently and its onsets fitted to a grid, the tempo and beat 0 to within ~10 ms), so a song starts
// as soon as a phone picks it: nobody taps along to find its beat (Steve, 2026-11-12: the players
// pick any song on their phones and it plays; the TV is touched for nothing). Every song is danced at
// its own speed (APT., the fastest at 149, on every beat of it).
//
// The videos are the artists' or labels' own uploads (YouTube's "Topic" channels are the labels'
// audio), but 海草舞's (there is none). Checked in a browser at home: all play embedded (the first
// twelve 2026-11-11; all of them again on the 12th, as their beats were measured). 最炫民族风's first one
// (6eGj6ZC5R4E) wouldn't (error 150: its owner doesn't let other sites play it); the label's Topic
// upload does. A data centre's address is refused most of them, so the cloud checks can't tell.
// Left out: 小苹果 (its official video stops the song for sketches), 学猫叫 (no official upload).
// Happy, Dance Monkey, Despacito and 24K Magic made way for songs with a dance of their own
// (2026-11-12). 極楽浄土's album video is a still picture: its band's dance video is used instead.
import type { Difficulty } from "../../../party-base/src/index";
import { otherSide } from "./exercise";

export interface Song {
  id: string;
  title_zh: string;
  title_en: string;
  artist_zh: string;
  artist_en: string;
  /** the YouTube video */
  videoId: string;
  bpm: number;
  /** when in the video the dance's first beat is (ms): a beat of the grid measured in the video */
  firstBeatMs: number;
  /** a party anthem without a famous dance: what its own video does (coach/dances/; Can't Stop the Feeling: hits.ts, with real steps between) */
  anthem?: true;
  /** the beats the dance lasts (whole 8-counts), over before the video is */
  beats: number;
  /** its dance, laid along the song's sections from firstBeatMs to its end, part by part */
  dance: Step[];
  /**
   * its dance doesn't keep to 8-counts: it follows a caller (the Cha-Cha Slide: each part what a call
   * asks for, from the beat it's called to the next call), or the song's lines run 12 beats (the
   * Ketchup Song). Each part lasts as long as it needs, counted from where it starts.
   */
  calls?: true;
  /** the moves its teaching goes through, when not all of them (a caller's song says the rest as it goes) */
  teach?: string[];
  /**
   * A song played by hand that slows down as it goes (Celebration): how late (ms) its beat comes
   * from its grid at beats of its dance, in straight lines between them, level beyond the last. The
   * TV moves the dance's beat along with it (songDrift), as it does when a video drifts.
   */
  drift?: readonly (readonly [beat: number, ms: number])[];
  /**
   * A song whose parts each go at a speed of their own (the school exercises: the kicks slower, the jumps
   * faster): a part's first beat, its tempo, and when it is in the video (ms). Every beat of the dance is
   * where the part it's in puts it (songTimes); `bpm` is the first part's.
   */
  tempos?: readonly (readonly [beat: number, bpm: number, ms: number])[];
  /** a New Year song: listed first from December to February (跨年, 春节) */
  festive?: true;
  difficulty: Difficulty;
}

/**
 * A part of a song's dance: a move for so many beats (whole 8-counts, or 4 where the song has half a
 * phrase), counted from 1 (or from `from`: 5 for a half phrase's pickup, "5, 6, 7, 8").
 */
export type Step = readonly [move: string, beats: number, from?: number];

// 江南Style as its official video has it, scene by scene (looked at half a beat at a time; 2026-12-31 the whole of it:
// until then eight moves went round and round): what's on the screen is what's danced. The moves: dances/gangnam.ts.
const GANGNAM: Step[] = [
  // the deck chair; little PSY; the stable, the playground, the stable again
  ["gs-lounge", 16], ["gangnam-bounce", 16], ["gs-strut", 8], ["gangnam-bounce", 8], ["horse-ride", 8], ["gs-elbows", 8],
  // walking into the storm of paper
  ["gs-strut", 8], ["gs-fling", 8], ["gs-fling", 8], ["gs-hair", 8],
  // the sauna and "hey!", twice; the bus; the explosion; the call before the chorus (half a phrase, counted 5 to 8)
  ["gs-lean", 8], ["hey-point", 8], ["gs-lean", 8], ["hey-point", 8], ["gs-bus", 8], ["gs-boom", 8], ["gs-ready", 4, 5],
  // the riding hall, the river, the tennis court, the carousel; the hook with the hips, the bus between
  ["horse-lasso", 8], ["horse-ride", 8], ["horse-ride", 8], ["horse-lasso", 8], ["sexy-lady", 8], ["disco-point", 8], ["sexy-lady", 8], ["gs-low", 8],
  // the car park: the dance-off, the man in the lift, off in the red car
  ["gs-shuffle", 8], ["gs-hair", 8], ["gs-pull", 8], ["gs-shuffle", 8], ["gs-elevator", 16], ["gs-pull", 8], ["gs-drive", 8],
  // the subway
  ["gs-subway", 8], ["hey-point", 8], ["gs-subway", 8], ["hey-point", 8], ["gs-wave", 8], ["gs-boom", 8], ["gs-ready", 4, 5],
  // the platform, and the riding hall again
  ["horse-ride", 8], ["horse-lasso", 8], ["horse-ride", 8], ["horse-lasso", 8], ["sexy-lady", 8], ["disco-point", 8], ["sexy-lady", 8], ["gs-low", 8],
  // the disco: clapping and pointing, rapping into the camera
  ["gs-clap", 16], ["gs-rap", 16], ["gs-bus", 8],
  // everybody
  ["horse-lasso", 8], ["horse-ride", 8], ["gs-low", 8], ["gs-hair", 8], ["gangnam-pose", 8],
];

/**
 * 科目三 as the video everybody learned it from has it (its first uploads of November 2023, watched half a beat
 * at a time, 2026-12-30): one round of 48 counts, the hands swung and rolled, thrown up, crossed and opened,
 * the flower hands, the table wiped, ta-da; and again. (Until then it went by steps written up in a magazine.)
 */
const KEMUSAN: Step[] = [["kms-swing", 8], ["kms-roll-throw", 8], ["kms-cross", 8], ["kms-open-up", 8], ["kms-open-guai", 8], ["kms-xiao", 8]];

/**
 * 七彩阳光: four eights to get ready, then eight sections of eight eights: a figure to the left and to
 * the right, a second one to the left and to the right, and all four again.
 */
const QCYG_SECTION = (id: string, second: Step[] = [[`gb-${id}-2`, 8], [`gb-${id}-2-r`, 8]]): Step[] => {
  const once: Step[] = [[`gb-${id}-1`, 8], [`gb-${id}-1-r`, 8], ...second];
  return [...once, ...once];
};
/**
 * 舞动青春 and 放飞理想, for the secondary schools: a section is sixteen counts to the left (two figures, one after
 * the other), the same sixteen to the right, and all of it again.
 */
const SIXTEENS = (a: string, b: string): Step[] => {
  const once: Step[] = [[a, 8], [b, 8], [otherSide(a), 8], [otherSide(b), 8]];
  return [...once, ...once];
};
const WDQC: Step[] = [
  ["wd-ready-1", 8], ["wd-ready-2", 8], ["wd-ready-1-r", 8], ["wd-ready-2-r", 8],
  ...["stretch", "chest", "kick", "side", "twist", "bend", "jump"].flatMap((id) => SIXTEENS(`wd-${id}-1`, `wd-${id}-2`)),
  ["wd-calm-1", 8], ["wd-calm-2", 8], ["wd-calm-1-r", 8], ["wd-calm-2-r", 8], ["wd-calm-3", 8], ["wd-calm-4", 8], ["wd-calm-3-r", 8], ["wd-calm-4-r", 8],
];
const FFLX: Step[] = [
  ["ff-ready-1", 8], ["ff-ready-2", 8], ["ff-ready-1-r", 8], ["ff-ready-2-r", 8],
  ...["stretch", "chest", "kick", "side", "twist", "bend", "jump"].flatMap((id) => SIXTEENS(`ff-${id}-1`, `ff-${id}-2`)),
  ["ff-calm-1", 8], ["ff-calm-1", 8], ["ff-calm-2", 8], ["ff-calm-3", 8], ["ff-calm-1-r", 8], ["ff-calm-1-r", 8], ["ff-calm-2-r", 8], ["ff-calm-3-r", 8], ["ff-calm-4", 8],
];
const QCYG: Step[] = [
  ["gb-ready-1", 8], ["gb-ready-2", 8], ["gb-ready-3", 8], ["gb-ready-4", 8],
  ...["stretch", "chest", "kick", "side", "twist", "bend"].flatMap((id) => QCYG_SECTION(id)),
  // (the second jump is the same to both sides)
  ...QCYG_SECTION("jump", [["gb-jump-2", 16]]),
  ...QCYG_SECTION("calm"),
];

/**
 * 最炫民族风, whole, as 王广成 dances it in his own demonstration (dances/minzufeng.ts): the verse is the run there and
 * back and the willow, the chorus the reach, the swallow to both sides and a run on the spot, all of it again the other way.
 */
const ZX_WAVES: Step[] = [["zx-wave", 8], ["zx-wave-low", 8], ["zx-wave", 8], ["zx-wave-low", 8]];
const ZX_VERSE: Step[] = [["zx-run", 8], ["zx-run-l", 8], ["zx-run", 8], ["zx-run-l", 8], ["zx-willow", 40]];
const ZX_CHORUS: Step[] = [["zx-reach", 8], ["zx-swallow", 8], ["zx-swallow-l", 8], ["zx-jog", 8], ["zx-reach-l", 8], ["zx-swallow-l", 8], ["zx-swallow", 8], ["zx-jog", 8]];

/** Y.M.C.A.: each verse's four lines, a couplet each, and the drums before the letters; the chorus, "Y-M-C-A" twice and two lines, twice over */
const YMCA_VERSE = (...eights: [string, string, string, string, string, string, string, string]): Step[] => [...eights.map((m): Step => [`ymca-${m}`, 8]), ["ymca-ready", 8]];
const YMCA_CHORUS: Step[] = [["ymca-letters", 16], ["ymca-side", 8], ["ymca-back", 8], ["ymca-letters", 16], ["ymca-kick", 8], ["ymca-pump", 8]];

/** Watch Me's chorus: "now watch me whip, now watch me nae nae", "whip, whip, nae nae", twice */
const WM_CHORUS: Step[] = [["wm-whip", 8], ["wm-whip2", 8], ["wm-whip", 8], ["wm-whip2", 8]];

/** a line of the Ketchup Song's chorus: 12 beats, the hands, then the forehead and the wiggle (counted 5 to 8) */
const KETCHUP_LINE: Step[] = [["ketchup-hands", 8], ["ketchup-head", 4, 5]];

/** Gee's chorus, a move a line: sparkling, startled, tingling, and the scent */
const GEE_CHORUS: Step[] = [["gee-sparkle", 8], ["gee-surprise", 8], ["gee-shiver", 8], ["gee-scent", 8]];

/** 海草舞: the seaweed's four lines; the chorus' eight; the rap's sixteen short ones; the blade of grass and the hero's eight */
const HC_WEED: Step[] = [["hc-seaweed", 8], ["hc-waves", 8], ["hc-storm", 8], ["hc-free", 8]];
const HC_CHORUS: Step[] = [["hc-crowd", 8], ["hc-shuffle", 8], ["hc-limbo", 8], ["hc-sink", 8], ["hc-archer", 8], ["hc-dream", 8], ["hc-dear", 8], ["hc-where", 8]];
const HC_RAP: Step[] = [["hc-elbow", 8], ["hc-flex", 8], ["hc-hips", 8], ["hc-sky", 8], ["hc-far", 8], ["hc-wings", 8], ["hc-elbow", 8], ["hc-flex", 8]];
const HC_HERO: Step[] = [["hc-grass", 8], ["hc-far", 8], ["hc-hero", 8], ["hc-fight", 8], ["hc-grass", 8], ["hc-hero", 8], ["hc-free", 8], ["hc-fight", 8]];

/** 極楽浄土's verse, a move a line: "月明かり昇る刻…" to "おいでませ 極楽浄土" */
const GJ_VERSE: Step[] = [["gj-moon", 8], ["gj-lantern", 8], ["gj-butterfly", 8], ["gj-flung", 8], ["gj-window", 8], ["gj-peek", 8], ["gj-fun", 8], ["gj-paradise", 8]];
/** its chorus, a move a line: 歌えや歌え, アナタの声を, 踊れや踊れ, 今宵共に あゝ狂い咲き */
const GJ_CHORUS: Step[] = [["gj-sing", 8], ["gj-voice", 8], ["gj-dance", 8], ["gj-flower", 8]];

/** Dynamite: what goes before its chorus ("This is getting heavy…"), the chorus, and "dyna-na-na-na" */
const DYN_BUILD: Step[] = [["dyn-heavy", 8], ["dyn-honey", 8], ["dyn-disco", 8], ["dyn-glow", 8]];
const DYN_CHORUS: Step[] = [["dyn-stars", 8], ["dyn-fire", 8], ["dyn-funk", 8], ["dyn-light", 8]];
const DYN_NANA: Step[] = [["dyn-nana", 8], ["dyn-nana-l", 8], ["dyn-life", 8], ["dyn-arm", 8]];

/** Uptown Funk: "I'm too hot…", four times; "Girls hit your hallelujah…" to "don't believe me, just watch"; and what they do when the horns come in */
const UF_HOT: Step[] = [["uf-hot", 8], ["uf-hot", 8], ["uf-cool", 8], ["uf-hot", 8]];
const UF_BUILD: Step[] = [["uf-halle", 8], ["uf-halle", 8], ["uf-give", 8], ["uf-watch", 8]];
const UF_DROP: Step[] = [["uf-walk", 8], ["uf-slide", 8], ["uf-cool", 8], ["uf-whip", 8], ["uf-walk", 8], ["uf-watch", 8]];

/** Can't Stop the Feeling: everybody in its video where they are in it (dances/cantstop.ts), eight beats each */
const CSF = (...who: string[]): Step[] => who.map((m): Step => [m.includes("-") ? m : `cs-${m}`, 8]);

/** 爱你: what leads up to the chorus; the chorus itself, a row of friends hand in hand */
const AINI_BUILD: Step[] = [["aini-push", 8], ["aini-arc", 8], ["aini-good", 8]];
const AINI_CHORUS: Step[] = [["aini-hands", 8], ["aini-row", 8], ["aini-pat", 8], ["aini-run", 8]];

/** 恭喜发财's chorus, a move a line */
const GXFC_CHORUS: Step[] = [["ny-gongxi", 8], ["ny-thumbs", 8], ["ny-come-go", 8], ["kms-bow", 8]];
/** its build to the chorus */
const GXFC_BUILD: Step[] = [["ny-swagger", 16], ["ny-gongxi", 8], ["ny-shout", 8]];
/** 好运来's chorus (dances/haoyun.ts: 王广成's square dance to it) */
const HYL_CHORUS: Step[] = [["hy-fling", 8], ["hy-low", 8], ["hy-fling", 8], ["hy-ten", 8]];
/**
 * its verse: four lines to the right and the same four to the left, and each half's last line 10 beats (the song puts in a bar of two)
 */
const HYL_VERSE: Step[] = [["hy-cross", 8], ["hy-ball", 8], ["hy-lunge", 8], ["hy-turn", 10], ["hy-cross-l", 8], ["hy-ball-l", 8], ["hy-lunge-l", 8], ["hy-turn-l", 10]];
/** 拜新年's chorus (dances/bainian.ts: the square dance's) */
const BXN_CHORUS: Step[] = [["bx-greet", 8], ["bx-cross", 8], ["bx-greet", 8], ["bx-cross", 8]];
/** before anybody sings, and between two verses */
const BXN_BAND: Step[] = [["bx-wrists", 8], ["bx-knees", 8]];
/** its verses' second half: the lanterns, the dinner, a heart, a greeting */
const BXN_HOME: Step[] = [["ny-lantern", 8], ["bx-slant", 8], ["aini-heart", 8], ["bx-ear", 8]];
/** 欢乐中国年: the square dance's verse and chorus (dances/huanle.ts), and the New Year's own moves where a verse comes round again */
const HLZGN_VERSE: Step[] = [["hn-walk", 8], ["hn-back", 8], ["hn-sleeve", 8], ["hn-wings", 8]];
const HLZGN_CHORUS: Step[] = [["hn-salute", 8], ["hn-lift", 8], ["hn-open", 8], ["hn-sky", 8]];
const HLZGN_LUCK: Step[] = [["ny-scoop", 8], ["ny-zhaocai", 8], ["ny-thumbs", 8], ["ny-drum", 8]];
/** Celebration: its verses (the room comes in, the hustle, and the band), its choruses, and "the band, one by one" */
const CELEB_VERSE: Step[] = [["cb-come", 8], ["cb-hustle", 8], ["cb-bass", 8], ["cb-drums", 8]];
const CELEB_CHORUS: Step[] = [["ny-firework", 8], ["ny-toast", 8], ["cb-clap", 8], ["ny-toast", 8]];
const CELEB_HORNS: Step[] = [["cb-yahoo", 8], ["cb-sax", 8], ["cb-yahoo", 8]];

/**
 * A caller's dance (Song.calls) from its calls: each call's move from the beat it's called (on the
 * video's beat grid) to the next call's, the dance from the first call to `end`.
 */
function fromCalls(end: number, calls: [beat: number, move: string][]): Step[] {
  return calls.map(([beat, move], i): Step => [move, (calls[i + 1]?.[0] ?? end) - beat]);
}

/**
 * The Cha-Cha Slide's calls, on its video's beat grid (131 BPM from 0.402 s; the dance from beat 64,
 * where the music settles on the grid). Placed from two sets of the song's timed lyrics (one timed
 * to this video, one to the album's, 27.6 s shorter at the start) and the song's 4-beat bars, to
 * within about a beat: each move starts as its call does.
 */
const CHA_CHA_CALLS: [number, string][] = [
  // (nothing called yet: as you like, and the teacher goes through what a club has always done to it)
  [64, "cha-funky"], [72, "cabbage-patch"], [80, "arm-roll"], [88, "cha-funky"], [92, "cha-clap"],
  // the basic steps, twice
  [114, "cha-left"], [116, "cha-back"], [120, "cha-hop"], [124, "cha-stomp-r"], [128, "cha-stomp-l"], [132, "cha-cha"],
  [142, "cha-turn"], [146, "cha-left"], [148, "cha-back"], [152, "cha-hop"], [156, "cha-stomp-r"], [160, "cha-stomp-l"], [164, "cha-cha"],
  // the caller lets you dance as you like
  [168, "cha-funky"], [172, "cha-right"], [176, "cha-left"], [180, "cha-back"], [184, "cha-hop"], [188, "cha-hop"], [192, "cha-stomp2-r"], [196, "cha-stomp2-l"],
  [202, "cha-left"], [204, "cha-right"], [208, "cha-criss"], [212, "cha-criss"], [216, "cha-cha"],
  // and sends you back to the steps
  [224, "cha-funky"], [230, "cha-left"], [232, "cha-back"], [236, "cha-hop2"], [240, "cha-hop2"], [244, "cha-stomp2-r"], [248, "cha-stomp2-l"], [252, "cha-knees"], [256, "cha-funky"], [264, "running-man"],
  [272, "cha-cha"], [276, "cha-turn"], [284, "cha-left"], [288, "cha-back"], [292, "cha-hops"],
  [300, "cha-stomp-r"], [304, "cha-stomp-l"], [308, "cha-stomp-r"], [312, "cha-stomp-l"], [316, "cha-stomp-r"], [320, "cha-stomp-l"],
  // the freeze (the music stops on 326), the claps, down low and back up
  [324, "cha-freeze"], [328, "cha-clap"], [346, "cha-low"], [362, "cha-top"],
  [374, "cha-hop"], [376, "cha-stomp-r"], [380, "cha-stomp-l"], [384, "cha-cha"],
  [392, "cha-turn"], [398, "cha-left"], [400, "cha-back"], [404, "cha-hop"], [408, "cha-hop"], [414, "cha-reverse"], [416, "cha-reverse"],
  [420, "cha-left"], [424, "cha-right"], [428, "cha-reverse"], [432, "cha-reverse"], [436, "cha-cha"],
  [452, "cha-turn"], [456, "cha-left"], [460, "cha-back"], [464, "cha-hop2"], [468, "cha-hop2"], [472, "cha-stomp-r"], [476, "cha-stomp-l"],
  [480, "cha-charlie"], [484, "cha-hops"], [488, "cha-right"], [492, "cha-left"], [496, "cha-back"], [500, "cha-cha"],
  // to the end
  [504, "cha-funky"], [512, "cabbage-patch"], [520, "running-man"], [528, "arm-roll"], [536, "cha-funky"],
];

// APT. as its official video has it (looked at half a beat at a time, 2026-12-31). The moves: dances/apt.ts.
const APT: Step[] = [
  // the chant, twice
  ["apt-stack", 8], ["apt-uh", 8], ["apt-stack", 8], ["apt-uh", 8],
  // verse one, line by line
  ["apt-kiss", 8], ["apt-phone", 8], ["apt-hearts", 8], ["apt-beckon", 8],
  // what leads up to the chorus, and the half phrase before it
  ["apt-drum", 8], ["apt-hair", 8], ["apt-crazy", 8], ["apt-meet", 8],
  // the chorus: the monkey, the game, the star glasses, the answer at the end
  ["apt-monkey", 8], ["apt-stack", 8], ["apt-glasses", 8], ["apt-uh", 8],
  // Bruno's verse, to 건배
  ["apt-bruno", 16], ["apt-club", 8], ["apt-cheers", 8],
  // the bow and arrow
  ["apt-hair", 8], ["apt-bow", 8], ["apt-crazy", 8], ["apt-meet", 8],
  // the second chorus
  ["apt-monkey", 8], ["apt-claps", 8], ["apt-pump", 8], ["apt-uh", 8],
  // what comes between, and the chase
  ["apt-bruno", 8], ["apt-beckon", 8],
  // the bridge, twice
  ["apt-holdon", 8], ["apt-headbang", 8], ["apt-holdon", 8], ["apt-guitar", 8],
  ["apt-holdon", 8], ["apt-headbang", 8], ["apt-holdon", 8], ["apt-headbang", 8],
  // both of them on guitars; hands together; the half phrase before the last chorus
  ["apt-guitar", 8], ["apt-crazy", 8], ["apt-claps", 8], ["apt-meet", 8],
  // the last chorus: down and up, the hips, the walk in profile, the monkey, the twist, the game, arms up, the end
  ["apt-shimmy", 8], ["apt-uh", 8], ["apt-swim", 8], ["apt-monkey", 8], ["apt-twist", 8], ["apt-stack", 8], ["apt-pump", 8], ["apt-finale", 8],
];

/** Song ids start with this (so a room tells them from the library's dances). */
export const SONG_PREFIX = "song-";

export const SONGS: readonly Song[] = [
  {
    id: "song-gangnam-style",
    title_zh: "江南Style",
    title_en: "Gangnam Style",
    artist_zh: "PSY",
    artist_en: "PSY",
    videoId: "9bZkp7q19f0",
    // (the video's first 8 beats are silent; it goes off the beat after the song, past 218 s)
    bpm: 132,
    firstBeatMs: 4009,
    beats: 472,
    dance: GANGNAM,
    teach: ["horse-ride", "horse-lasso", "sexy-lady", "hey-point", "gangnam-bounce"],
    difficulty: "easy",
  },
  {
    id: "song-apt",
    title_zh: "APT.",
    title_en: "APT.",
    artist_zh: "ROSÉ & Bruno Mars",
    artist_en: "ROSÉ & Bruno Mars",
    videoId: "ekr2nIex040",
    // (at its own speed; until 2026-12-31 it was danced on every other beat. From the first chant, after the call)
    bpm: 148.99,
    firstBeatMs: 6756,
    beats: 400,
    dance: APT,
    teach: ["apt-monkey", "apt-stack", "apt-claps", "apt-twist", "apt-shimmy"],
    difficulty: "easy",
  },
  {
    id: "song-ai-ni",
    title_zh: "爱你",
    title_en: "Ai Ni (Love You)",
    artist_zh: "王心凌",
    artist_en: "Cyndi Wang",
    videoId: "NAODcPQcy9U",
    // (the video's first 8 beats are silent: the song starts on beat 8 of its grid)
    bpm: 100,
    firstBeatMs: 5120,
    beats: 352,
    // (the dance: its dance video's, half a beat at a time; coach/dances/aini.ts)
    teach: ["aini-hands", "aini-row", "aini-push", "aini-arc", "aini-jianzi", "aini-shy"],
    dance: [
      // the beginning, before anyone sings
      ["aini-wings", 16],
      ["aini-waves", 8],
      ["aini-heels", 8],
      ["aini-skip", 8],
      ["aini-waves", 8],
      ["aini-collar", 8],
      // the lines up to the chorus
      ["aini-shy", 8],
      ["aini-think", 8],
      ["aini-ring", 8],
      ["aini-jianzi", 8],
      ...AINI_BUILD,
      ...AINI_CHORUS,
      // between; verse two
      ["aini-one", 8],
      ["aini-hair", 8],
      ["aini-flower", 8],
      ["aini-hug", 8],
      ["aini-bridge", 8],
      ["aini-jianzi", 8],
      ...AINI_BUILD,
      ...AINI_CHORUS,
      // the slow part, the chorus twice, the end
      ["aini-one", 8],
      ["aini-slow", 8],
      ["aini-wish", 8],
      ...AINI_CHORUS,
      ...AINI_CHORUS,
      ["aini-bye", 8],
      ["aini-end", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-cupid-shuffle",
    title_zh: "Cupid Shuffle",
    title_en: "Cupid Shuffle",
    artist_zh: "Cupid",
    artist_en: "Cupid",
    videoId: "uPna1dIeUHQ",
    // (its line dance's 32 counts over and over from the intro's chant (the
    // video's beat 32): the calls come at 128, 224, 256, 384 and 416, each on a
    // round's first count)
    bpm: 143.61,
    firstBeatMs: 13549,
    beats: 512,
    dance: Array.from({ length: 16 }, (): Step[] => [["cupid-right", 8], ["cupid-left", 8], ["cupid-kick", 8], ["cupid-walk", 8]]).flat(),
    difficulty: "easy",
  },
  {
    id: "song-cha-cha-slide",
    title_zh: "Cha-Cha Slide",
    title_en: "Cha-Cha Slide",
    artist_zh: "Mr. C The Slide Man",
    artist_en: "Mr. C The Slide Man",
    videoId: "wZv62ShoStY",
    // (the calls: CHA_CHA_CALLS)
    bpm: 131,
    firstBeatMs: 29715,
    calls: true,
    beats: 476,
    dance: fromCalls(540, CHA_CHA_CALLS),
    teach: ["cha-left", "cha-back", "cha-hop", "cha-stomp-r", "cha-stomp-l", "cha-cha", "cha-turn", "cha-criss"],
    difficulty: "easy",
  },
  {
    id: "song-ymca",
    title_zh: "Y.M.C.A.",
    title_en: "Y.M.C.A.",
    artist_zh: "Village People",
    artist_en: "Village People",
    videoId: "CS9OO0S5w2k",
    // (live drums: the beat wanders up to about 80 ms either side of this grid, the average of the
    // whole song; the letters fall on each 8-count's first four beats, from the timed lyrics)
    bpm: 127.44,
    firstBeatMs: 3878,
    beats: 488,
    // (the dance: the Village People's round the letters, half a beat at a time; coach/dances/ymca.ts)
    teach: ["ymca-letters", "ymca-man", "ymca-ready", "ymca-kick", "ymca-side", "ymca-back"],
    dance: [
      // the horns
      ["ymca-strut", 16],
      ...YMCA_VERSE("man", "strut", "kick", "reach", "man", "hero", "lean", "reach"),
      ...YMCA_CHORUS,
      ...YMCA_VERSE("man", "strut", "hero", "reach", "man", "kick", "hero", "lean"),
      ...YMCA_CHORUS,
      ...YMCA_VERSE("man", "hero", "lean", "reach", "strut", "strut", "kick", "man"),
      // and round and round to the end
      ["ymca-letters", 16], ["ymca-side", 8], ["ymca-kick", 8],
      ["ymca-letters", 16], ["ymca-side", 8], ["ymca-back", 8],
      ["ymca-letters", 16], ["ymca-hero", 8], ["ymca-pump", 8],
      ["ymca-letters", 16], ["ymca-ready", 8], ["ymca-letters", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-watch-me",
    title_zh: "Watch Me (Whip/Nae Nae)",
    title_en: "Watch Me (Whip/Nae Nae)",
    artist_zh: "Silentó",
    artist_en: "Silentó",
    videoId: "vjW8wmF5VWc",
    // (140 BPM; each call starts on a 4-beat bar, as the video's captions show: "WHIP" from 28.0 s;
    // the stanky leg, break your legs, bop, yule and Superman, duff, as the song calls them)
    bpm: 140,
    firstBeatMs: 14293,
    beats: 416,
    dance: [
      // between the calls: the people in the gym (dances/watchme.ts)
      ["wm-watch", 8], ["wm-me", 8], ["wm-ball", 8], ["wm-crowd", 8],
      ...WM_CHORUS,
      ["wm-watch", 8], ["wm-moms", 8], ["wm-me", 8], ["wm-cheer", 8],
      ["wm-stanky", 32],
      ["wm-break", 32],
      ["wm-bop", 16], ["wm-cheer", 8], ["wm-bop", 8],
      ...WM_CHORUS,
      ["wm-watch", 8], ["wm-ref", 8], ["wm-moms", 8], ["wm-me", 8],
      ["wm-yule", 32],
      ["wm-duff", 32],
      ["wm-bop", 16], ["wm-ref", 8], ["wm-bop", 8],
      ...WM_CHORUS,
      ["wm-watch", 8], ["wm-crowd", 8], ["wm-ball", 8], ["wm-me", 8],
    ],
    teach: ["wm-whip", "wm-whip2", "wm-stanky", "wm-break", "wm-bop", "wm-yule", "wm-duff"],
    difficulty: "easy",
  },
  {
    id: "song-ketchup",
    title_zh: "The Ketchup Song (Aserejé)",
    title_en: "The Ketchup Song (Aserejé)",
    artist_zh: "Las Ketchup",
    artist_en: "Las Ketchup",
    videoId: "V0PisGe66mY",
    // (the chorus lines are 12 beats, so its parts keep to the song's lines, not to 8-counts: the
    // choruses from the video's beats 54, 145 and 215, from the timed lyrics)
    bpm: 92.5,
    firstBeatMs: 9627,
    calls: true,
    beats: 297,
    dance: [
      // they run a bar on the beach, in the video (dances/ketchup.ts)
      ["kt-tray", 8], ["kt-shaker", 8], ["kt-snake", 8], ["kt-sun", 8], ["ketchup-sway", 8],
      ...KETCHUP_LINE, ...KETCHUP_LINE, ...KETCHUP_LINE,
      // (seven beats, and eight, before the second verse; the sunglasses come off where they do in the video)
      ["ketchup-sway", 7], ["kt-snake", 8],
      ["kt-tray", 8], ["kt-sun", 8], ["kt-shaker", 8], ["kt-ball", 8], ["kt-snake", 8],
      ...KETCHUP_LINE, ...KETCHUP_LINE, ...KETCHUP_LINE,
      // nothing but la la la
      ["kt-ball", 8], ["kt-snake", 8], ["ketchup-sway", 8], ["kt-snake", 10],
      ...Array.from({ length: 8 }, () => KETCHUP_LINE).flat(),
    ],
    teach: ["ketchup-hands", "ketchup-head", "kt-tray", "kt-shaker", "kt-snake"],
    difficulty: "easy",
  },
  {
    id: "song-gee",
    title_zh: "Gee",
    title_en: "Gee",
    artist_zh: "少女时代",
    artist_en: "Girls' Generation",
    videoId: "U7mPqycQ0tQ",
    // (the video's song comes in 18.2 s later than the record's, its beat dropping at
    // 38.6 s; the second half runs half a phrase later, after a 4-beat break)
    bpm: 100,
    firstBeatMs: 24250,
    beats: 316,
    teach: ["gee-crab", "gee-sparkle", "gee-surprise", "gee-shiver", "gee-scent"],
    // (the dance: the video that's nothing but the dance, half a beat at a time; coach/dances/gee.ts)
    dance: [
      // the intro; the lines before the hook, twice, with the crab on the hook
      ["gee-doll", 8],
      ["gee-knees", 8],
      ["gee-shrug", 8],
      ["gee-brush", 8],
      ["gee-crab", 8],
      ["gee-ear", 8],
      // the verse, and what leads up to the chorus
      ["gee-shy", 8],
      ["gee-v", 8],
      ["gee-plead", 8],
      ["gee-dream", 8],
      ["gee-tick", 8],
      ...GEE_CHORUS,
      // half a phrase in profile; verse two
      ["gee-bump", 4, 5],
      ["gee-ear", 8],
      ["gee-crab", 8],
      ["gee-shy", 8],
      ["gee-tick", 8],
      ["gee-v", 8],
      ["gee-plead", 8],
      ["gee-dream", 8],
      ["gee-antenna", 8],
      ...GEE_CHORUS,
      // the slow part
      ["gee-brush", 8],
      ["gee-heart", 8],
      ["gee-knock", 8],
      ["gee-lookout", 8],
      // the chorus twice
      ...GEE_CHORUS,
      ...GEE_CHORUS,
    ],
    difficulty: "easy",
  },
  {
    id: "song-hai-cao-wu",
    title_zh: "海草舞",
    title_en: "Hai Cao Wu (Seaweed Dance)",
    artist_zh: "萧全",
    artist_en: "Sammy Chan",
    videoId: "McfyHbZOO5I",
    // (an upload of the full video, not the artist's own: there is none. The video opens with a scene of its own, so its
    // song comes in 7 s later than the record's: the drums on the video's beat 20, the seaweed's first line on 36, the
    // chorus on 68, seen in its subtitles and heard in where the drums stop before each part (2026-12-31). Until then the
    // dance went by the record's times, 20 beats early. After each second verse the drums hold their breath for four beats)
    bpm: 128,
    firstBeatMs: 9571,
    beats: 592,
    // (the dance: the video's seaweed, and the choreography everybody learnt, half a beat at a time; coach/dances/haicaowu.ts)
    teach: ["hc-seaweed", "hc-waves", "hc-storm", "hc-free", "hc-sink", "hc-archer"],
    dance: [
      ["hc-start", 8],
      ["hc-cross", 8],
      ...HC_WEED,
      ...HC_CHORUS,
      ...HC_RAP,
      ...HC_HERO,
      ["hc-free", 4, 5],
      ...HC_CHORUS,
      ...HC_WEED,
      ...HC_RAP,
      ...HC_HERO,
      ["hc-free", 4, 5],
      ...HC_CHORUS,
      // two lines of its own, and the seaweed to the end
      ["hc-dear", 8],
      ["hc-where", 8],
      ["hc-seaweed", 8],
      ["hc-waves", 8],
      ["hc-storm", 8],
      ["hc-seaweed", 8],
      ["hc-free", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-gokuraku-jodo",
    title_zh: "極楽浄土（极乐净土）",
    title_en: "Gokuraku Jodo",
    artist_zh: "GARNiDELiA",
    artist_en: "GARNiDELiA",
    // (the band's own dance video, みうめ's choreography that everyone dances: its subtitles time the
    // lines; the dance from the video's beat 40, the verses on 72 and 200, the choruses on 136, 264
    // and, after the bridge's extra half phrase, 396)
    videoId: "BEULybZnLO8",
    bpm: 131,
    firstBeatMs: 18556,
    beats: 428,
    // (the dance: みうめ's own, from the same video, half a beat at a time; coach/dances/gokuraku.ts)
    teach: ["gj-skip", "gj-sing", "gj-dance", "gj-flower", "gj-peek", "gj-butterfly"],
    dance: [
      ["gj-wings", 8],
      ["gj-wings", 8],
      ["gj-skip", 8],
      ["gj-hop", 8],
      ...GJ_VERSE,
      ...GJ_CHORUS,
      ["gj-land", 8],
      ["gj-wings", 8],
      ["gj-skip", 8],
      ["gj-hop", 8],
      // the second verse opens with the three of them as one goddess
      ["gj-goddess", 8],
      ["gj-flung", 8],
      ["gj-lantern", 8],
      ["gj-butterfly", 8],
      ["gj-window", 8],
      ["gj-peek", 8],
      ["gj-fun", 8],
      ["gj-paradise", 8],
      ...GJ_CHORUS,
      // the bridge: the dance break, then the goddess again, then half a phrase
      ["gj-land", 8],
      ["gj-skip", 8],
      ["gj-wings", 8],
      ["gj-hop", 8],
      ["gj-goddess", 8],
      ["gj-skip", 8],
      ["gj-goddess", 8],
      ["gj-goddess", 8],
      ["gj-skip", 4, 5],
      // the whispered part, the invitation, the last chorus with its extra line, the end
      ["gj-peek", 8],
      ["gj-flung", 8],
      ["gj-window", 8],
      ["gj-paradise", 8],
      ...GJ_CHORUS,
      ["gj-flower", 8],
      ["gj-land", 8],
      ["gj-wings", 8],
      ["gj-skip", 8],
      ["gj-goddess", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-dynamite",
    title_zh: "Dynamite",
    title_en: "Dynamite",
    artist_zh: "防弹少年团 BTS",
    artist_en: "BTS",
    videoId: "gdZLi9oWNZg",
    // (114 BPM from 0.04 s; the video opens with a scene of its own, and the song starts on its beat 45: the drums come
    // in 16 beats after that, the first chorus 80, heard in the same places in the practice-room video. It was 48 until
    // 2026-12-31, three beats late)
    bpm: 114,
    firstBeatMs: 23724,
    beats: 368,
    anthem: true,
    // (the dance: BTS's own, from their practice room; coach/dances/dynamite.ts)
    teach: ["dyn-stars", "dyn-fire", "dyn-funk", "dyn-light", "dyn-nana", "dyn-disco"],
    dance: [
      // the opening lines
      ["dyn-sky", 8],
      ["dyn-snap", 8],
      // verse one acts out its words
      ["dyn-shoes", 8],
      ["dyn-kick", 8],
      ["dyn-jump", 8],
      ["dyn-phone", 8],
      ...DYN_BUILD,
      ...DYN_CHORUS,
      // verse two
      ["dyn-crowd", 8],
      ["dyn-wall", 8],
      ["dyn-dawn", 8],
      ["dyn-ball", 8],
      ...DYN_BUILD,
      ...DYN_CHORUS,
      ...DYN_NANA,
      ["dyn-nana", 8],
      ["dyn-nana-l", 8],
      ["dyn-life", 8],
      // the quiet part: everybody stands close
      ["dyn-friends", 16],
      ["dyn-snap", 8],
      // the first line again, and it all comes back a step higher
      ["dyn-sky", 8],
      ["dyn-heavy", 8],
      ...DYN_CHORUS,
      ...DYN_NANA,
    ],
    difficulty: "easy",
  },
  {
    id: "song-gentleman",
    title_zh: "Gentleman",
    title_en: "Gentleman",
    artist_zh: "PSY",
    artist_en: "PSY",
    videoId: "ASO_zypdnsQ",
    // (126 BPM from 0.123 s, the dance from its beat 8 to the full stop at beat 400; the video's
    // ending after it is off that grid)
    bpm: 126,
    firstBeatMs: 3933,
    beats: 392,
    anthem: true,
    // (the dance: his video's, scene by scene, half a beat at a time; coach/dances/gentleman.ts)
    teach: ["gm-arrogant", "gm-up", "gm-shoo", "gm-ball", "gm-lift", "gm-hug"],
    dance: [
      // home from the shops; the boutique; the playground; the treadmill; the chair; the lift; the library
      ["gm-bags", 8],
      ["gm-up", 8],
      ["gm-hair", 8],
      ["gm-point", 8],
      ["gm-up", 8],
      ["gm-box", 8],
      ["gm-up", 8],
      ["gm-shoo", 8],
      ["gm-run", 8],
      ["gm-shoo", 8],
      ["gm-chair", 8],
      ["gm-lift", 8],
      ["gm-lift", 8],
      ["gm-shoo", 8],
      ["gm-point", 8],
      // the hook: the pink jacket, the children's football
      ["gm-arrogant", 16],
      ["gm-ball", 8],
      ["gm-up", 8],
      // the pool, the restaurant, the gym, the street stall
      ["gm-hair", 8],
      ["gm-bags", 8],
      ["gm-chair", 8],
      ["gm-point", 8],
      ["gm-run", 8],
      ["gm-box", 8],
      ["gm-shoo", 8],
      ["gm-lift", 8],
      ["gm-shoo", 8],
      ["gm-noodle", 8],
      ["gm-noodle", 8],
      ["gm-hair", 8],
      // the night stage
      ["gm-up", 8],
      ["gm-arrogant", 8],
      ["gm-turn", 8],
      ["gm-hug", 8],
      ["gm-up", 8],
      // the crowd in the street, the water, the pool
      ["gm-hug", 8],
      ["gm-hair", 8],
      ["gm-bags", 8],
      ["gm-point", 8],
      ["gm-up", 8],
      ["gm-ball", 8],
      ["gm-hair", 8],
      // everybody, all over the hall
      ["gm-up", 8],
      ["gm-arrogant", 8],
      ["gm-turn", 8],
      ["gm-shoo", 8],
      ["gm-hop", 8],
      ["gm-hop", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-levitating",
    title_zh: "Levitating",
    title_en: "Levitating",
    artist_zh: "Dua Lipa",
    artist_en: "Dua Lipa",
    videoId: "TUVcZfQe-Kw",
    // (103 BPM from 0.559 s, the dance from its beat 8 to the stop at beat 344; the video's ending
    // after it is off that grid)
    bpm: 103,
    firstBeatMs: 5219,
    beats: 336,
    anthem: true,
    // (the dance: hers in the video, half a beat at a time, and what else goes on in that lift; coach/dances/levitating.ts)
    teach: ["lev-moon", "lev-need", "lev-shine", "lev-disco", "lev-skate", "lev-float"],
    dance: [
      // the first verse, at night by the car
      ["lev-beckon", 8], ["lev-star", 8], ["lev-beckon", 8], ["lev-star", 8],
      // into the lift
      ["lev-float", 8], ["lev-lift", 8],
      // the chorus: her dance
      ["lev-moon", 8], ["lev-need", 8], ["lev-shine", 8], ["lev-float", 8],
      // he gets in
      ["lev-rap", 8], ["lev-two", 8], ["lev-shake", 8], ["lev-who", 8], ["lev-rap", 8], ["lev-two", 8], ["lev-who", 8], ["lev-pals", 8],
      // up again
      ["lev-pals", 8], ["lev-float", 8],
      // the chorus: the roller rink
      ["lev-moon", 8], ["lev-skate", 16], ["lev-shine", 8],
      // the lit floor
      ["lev-disco", 8], ["lev-come", 8], ["lev-wave", 8], ["lev-disco", 8],
      // and on
      ["lev-who", 8], ["lev-clap", 8], ["lev-slide", 8], ["lev-snap", 8],
      // nearly there
      ["lev-halo", 8], ["lev-lift", 8],
      // no gravity
      ["lev-zero", 8], ["lev-fly", 8],
      // the ring in space
      ["lev-frame", 8], ["lev-disco", 8], ["lev-frame", 8], ["lev-halo", 8],
      // the last chorus
      ["lev-moon", 8], ["lev-shine", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-zui-xuan-min-zu-feng",
    title_zh: "最炫民族风",
    title_en: "Zui Xuan Min Zu Feng",
    artist_zh: "凤凰传奇",
    artist_en: "Phoenix Legend",
    videoId: "S0wHttDxEW0",
    // (the dance from the drums; every part where his is)
    bpm: 127,
    firstBeatMs: 7997,
    beats: 576,
    dance: [
      ...ZX_WAVES,
      ...ZX_VERSE,
      ...ZX_CHORUS,
      // the drums stop; fists; and everybody waves
      ["zx-shake", 8],
      ["zx-fling", 16],
      ...ZX_WAVES,
      ...ZX_VERSE,
      ...ZX_CHORUS,
      // the slow bridge (five and a half 8-counts)
      ["zx-cloud", 8],
      ["zx-cloud", 4, 5],
      ["zx-yangge", 32],
      ...ZX_CHORUS,
      // half a phrase to breathe, and the rap
      ["zx-wings", 4, 5],
      ["zx-heel", 16],
      ["zx-mirror", 16],
      ...ZX_CHORUS,
      ["zx-finish", 8],
    ],
    teach: ["zx-run", "zx-willow", "zx-reach", "zx-swallow", "zx-jog", "zx-yangge"],
    difficulty: "easy",
  },
  {
    id: "song-yi-xiao-jiang-hu",
    title_zh: "科目三",
    title_en: "Kemusan",
    artist_zh: "一笑江湖 · 闻人听書",
    artist_en: "Yi Xiao Jiang Hu · Wenren Tingshu",
    videoId: "b3rFbkFjRrA",
    // (the bow at the end of the intro, the round nine times through, the ankles alone, and a bow)
    bpm: 130,
    firstBeatMs: 14794,
    beats: 456,
    dance: [["kms-bow", 8], ...Array.from({ length: 9 }, () => KEMUSAN).flat(), ["kms-guai", 8], ["kms-bow", 8]],
    // (the ankles first: all the rest is danced on them)
    teach: ["kms-guai", "kms-swing", "kms-roll-throw", "kms-cross", "kms-open-up", "kms-open-guai"],
    difficulty: "easy",
  },
  {
    id: "song-qi-cai-yang-guang",
    title_zh: "七彩阳光",
    title_en: "Colorful Sunshine",
    artist_zh: "小学 · 第三套广播体操",
    artist_en: "Morning exercises, primary school",
    videoId: "d45yMlMZFkc",
    // (the teaching film, music and counting as every school played it. Each section goes at a speed of its own,
    // measured in the video, 2026-12-30: the music's onsets, and the voice counting. Count 1 is where it says 一:
    // measured again a day later on all three films, this one had been a beat early in every section)
    bpm: 130.03,
    firstBeatMs: 20271,
    beats: 544,
    tempos: [
      [0, 130.03, 20271], [32, 130.01, 35056], [96, 130.02, 64597], [160, 123.96, 94167],
      [224, 133.96, 125046], [288, 129.99, 153708], [352, 129.99, 183248], [416, 145.98, 212787], [480, 117, 238986],
    ],
    dance: QCYG,
    // (one from each half of it: enough to have the hang of the whole)
    teach: ["gb-stretch-1", "gb-chest-1", "gb-kick-1", "gb-side-2", "gb-bend-1", "gb-jump-2"],
    difficulty: "medium",
  },
  {
    id: "song-wu-dong-qing-chun",
    title_zh: "舞动青春",
    title_en: "Dancing Youth",
    artist_zh: "中学 · 第三套广播体操",
    artist_en: "Morning exercises, secondary school",
    videoId: "T92MNRZHV1Y",
    // (its film, measured the same way, 2026-12-31; the cool-down slows down twice as it goes)
    bpm: 132,
    firstBeatMs: 26856,
    beats: 544,
    tempos: [
      [0, 132, 26856], [32, 134, 41412], [96, 134, 70072], [160, 132, 98742], [224, 132, 127836], [288, 134, 156899],
      [352, 132, 185583], [416, 140, 214671], [480, 128, 242099], [512, 123, 257101], [528, 120, 264906],
    ],
    dance: WDQC,
    teach: ["wd-stretch-1", "wd-chest-2", "wd-kick-1", "wd-side-1", "wd-twist-1", "wd-jump-1"],
    difficulty: "medium",
  },
  {
    id: "song-fang-fei-li-xiang",
    title_zh: "放飞理想",
    title_en: "Let Dreams Fly",
    artist_zh: "中学 · 第三套广播体操",
    artist_en: "Morning exercises, secondary school",
    videoId: "9Zow4nWG0kE",
    // (its film, measured the same way, 2026-12-31. The music is cut in the middle of 伸展运动, at beat 72: the
    // part after it is a few hundredths of a second off the part before)
    bpm: 134.5,
    firstBeatMs: 25010,
    beats: 552,
    tempos: [
      [0, 134.5, 25010], [32, 137.5, 39291], [72, 138, 56620], [96, 134, 67087], [160, 130, 95770], [224, 127, 125342],
      [288, 127, 155597], [352, 127, 185865], [416, 144, 216097], [480, 122, 242800], [496, 122, 250718],
    ],
    dance: FFLX,
    teach: ["ff-stretch-1", "ff-chest-2", "ff-kick-1", "ff-side-1", "ff-twist-2", "ff-jump-1"],
    difficulty: "medium",
  },
  {
    id: "song-macarena",
    title_zh: "Macarena",
    title_en: "Macarena",
    artist_zh: "Los del Río",
    artist_en: "Los del Río",
    videoId: "zWaymcVmJ-A",
    // (the 16 counts over and over, the jump on the chorus' shout)
    bpm: 103.16,
    firstBeatMs: 5154,
    beats: 352,
    dance: Array.from({ length: 22 }, (): Step[] => [["macarena-arms", 8], ["macarena-hips", 8]]).flat(),
    difficulty: "easy",
  },
  {
    id: "song-waka-waka",
    title_zh: "Waka Waka",
    title_en: "Waka Waka",
    artist_zh: "夏奇拉 Shakira",
    artist_en: "Shakira",
    videoId: "pRpeEdMmmQ0",
    // (127 BPM from 0.288 s, the dance from its beat 40, where the drums come in, to the fade)
    bpm: 127,
    firstBeatMs: 19186,
    beats: 392,
    anthem: true,
    // (the dance: everybody's in the video, half a beat at a time, and what the football is doing where there's only
    // football; coach/dances/waka.ts)
    teach: ["waka-eh", "waka-africa", "waka-stomp", "waka-hips", "waka-fall", "waka-open"],
    dance: [
      // the drums come in
      ["waka-jump", 8], ["waka-stomp", 8], ["waka-goal", 8], ["waka-keeper", 8],
      // the first verse
      ["waka-soldier", 16], ["waka-roll", 8], ["waka-goal", 8], ["waka-keeper", 8], ["waka-open", 8],
      // up again when you fall
      ["waka-fall", 16],
      // the chorus
      ["waka-eh", 8], ["waka-africa", 8],
      // the drums on their own
      ["waka-goal", 8], ["waka-stomp", 16], ["waka-roll", 8],
      // the second verse
      ["waka-open", 16], ["waka-line", 8], ["waka-jump", 8], ["waka-open", 8], ["waka-goal", 8],
      // up again
      ["waka-low", 8], ["waka-fall", 8],
      // the chorus, twice
      ["waka-africa", 8], ["waka-eh", 16], ["waka-africa", 8],
      // the bridge
      ["waka-hips", 16], ["waka-roll", 8], ["waka-open", 8],
      // quietly
      ["waka-line", 16], ["waka-fall", 8], ["waka-africa", 8],
      // the chorus, twice
      ["waka-eh", 8], ["waka-africa", 8], ["waka-eh", 8], ["waka-africa", 8],
      // everybody
      ["waka-jump", 8], ["waka-whip", 8], ["waka-stomp", 8], ["waka-hips", 8], ["waka-whip", 8], ["waka-open", 8], ["waka-line", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-uptown-funk",
    title_zh: "Uptown Funk",
    title_en: "Uptown Funk",
    artist_zh: "Mark Ronson, Bruno Mars",
    artist_en: "Mark Ronson ft. Bruno Mars",
    videoId: "OPf0YbXqDm0",
    // (115 BPM from 0.28 s, the dance from the first verse, its beat 16, to the song's end)
    bpm: 115,
    firstBeatMs: 8628,
    beats: 496,
    anthem: true,
    // (the dance: its video's, half a beat at a time; coach/dances/uptown.ts)
    teach: ["uf-walk", "uf-hot", "uf-watch", "uf-whip", "uf-halle"],
    dance: [
      // the walk up; verse one
      ["uf-snap", 16],
      ["uf-cool", 8],
      ["uf-show", 8],
      ["uf-style", 8],
      ["uf-pretty", 8],
      ...UF_HOT,
      ...UF_BUILD,
      ...UF_DROP,
      // verse two: everything stops, and goes on
      ["uf-stop", 8],
      ["uf-sip", 8],
      ["uf-ride", 8],
      ["uf-show", 8],
      ...UF_HOT,
      ...UF_BUILD,
      ...UF_DROP,
      // the breakdown, the chant, the dance line, and the hook again
      ["uf-style", 8],
      ["uf-snap", 8],
      ["uf-up", 8],
      ["uf-up", 8],
      ["uf-pretty", 8],
      ["uf-up", 8],
      ["uf-jump", 8],
      ["uf-jump", 8],
      ["uf-show", 8],
      ["uf-watch", 8],
      ...UF_DROP,
      // on the stage, to the end
      ["uf-up", 8],
      ["uf-up", 8],
      ["uf-whip", 8],
      ["uf-up", 8],
      ["uf-walk", 8],
      ["uf-up", 8],
      ["uf-style", 8],
      ["uf-up", 8],
    ],
    difficulty: "easy",
  },
  {
    id: "song-cant-stop-the-feeling",
    title_zh: "CAN'T STOP THE FEELING!",
    title_en: "CAN'T STOP THE FEELING!",
    artist_zh: "贾斯汀 Justin Timberlake",
    artist_en: "Justin Timberlake",
    videoId: "ru0K8uYEZWw",
    // (113 BPM from 0.432 s, the dance from its beat 16 to just before the stop at beat 446; the video's last part after it is
    // off that grid. The last chorus comes half a phrase later than the eights before it: its first line is on beat 356,
    // as the others' are on 112 and 256. Until 2026-12-31 it was danced on 352, its counts half a phrase out to the end)
    bpm: 113,
    firstBeatMs: 8928,
    beats: 428,
    anthem: true,
    dance: [
      // downtown: the diner, the barber's, the laundromat, the car wash, the florist's
      ...CSF("waitress", "imagine", "barber", "laundry", "carwash", "florist", "groove", "garden"),
      ...CSF("shopping-cart", "clerk", "clap", "imagine"),
      ...CSF("donut", "dryer", "skater", "brush", "tube", "clerk"),
      // and there are more of them
      ...CSF("groove", "clap", "suit", "hop", "tv", "run", "boy", "hop", "florist", "suit", "mechanic", "imagine"),
      ...CSF("roll", "waitress", "run", "garden", "star", "clerk"),
      // the wind man's turn; he can't stop, half a phrase more
      ...CSF("tube", "carwash", "mechanic", "clap", "star", "tube"),
      ["cs-tube", 4, 5],
      // everybody, under the bridge
      ...CSF("everybody", "diagonal", "hop", "clerk", "everybody", "star", "diagonal", "tube", "boy", "florist", "star"),
    ],
    teach: ["cs-clerk", "cs-tube", "cs-florist", "cs-imagine", "cs-everybody", "cs-diagonal"],
    difficulty: "easy",
  },
  // The New Year songs (12 December): each video's beat measured the same way, the dances laid
  // along the songs' timed lyrics (欢乐中国年 and Celebration have none: along their sections).
  {
    id: "song-gong-xi-fa-cai",
    title_zh: "恭喜发财",
    title_en: "Gong Xi Fa Cai",
    artist_zh: "刘德华",
    artist_en: "Andy Lau",
    videoId: "8pifUrKaQQI",
    // (132 BPM from 0.268 s, the dance from its beat 8 to 436. The choruses start on 56, 196, 352
    // and 388; the music stops for half a phrase after three of them, a shout in the last, so the
    // phrases after them start four beats later)
    bpm: 132,
    firstBeatMs: 3904,
    festive: true,
    beats: 428,
    dance: [
      // (the chorus is the singer's own; between two of them, what the squares dance to it: dances/gongxi.ts)
      // intro: the salute, the gongs and drums, the luck scooped in
      ["ny-gongxi", 8],
      ["gx-wish", 8],
      ["ny-drum", 8],
      ["gx-sweep", 8],
      ["gx-along", 8],
      ["ny-zhaocai", 8],
      ...GXFC_CHORUS,
      ["ny-gongxi", 4, 5],
      // verse, a move a wish: the girls' weddings, the children's brains, the great-aunt's 36 rounds of mahjong, the great-uncle's business
      ["aini-heart", 8],
      ["gx-along", 8],
      ["ny-thumbs", 8],
      ["gx-roll", 8],
      ["ny-mahjong", 16],
      ["ny-zhaocai", 8],
      ["gx-sweep", 8],
      ...GXFC_BUILD,
      ["ny-gongxi", 8],
      ...GXFC_CHORUS,
      ["ny-gongxi", 4, 5],
      // the interlude
      ["gx-sweep", 16],
      ["gx-wish", 8],
      ["ny-drum", 8],
      ["gx-along", 8],
      ["gx-roll", 8],
      ["ny-shout", 8],
      // verse 2 (two wishes), the build, two choruses (a shout between), the end
      ["aini-heart", 8],
      ["gx-along", 8],
      ["ny-thumbs", 8],
      ["gx-roll", 8],
      ...GXFC_BUILD,
      ...GXFC_CHORUS,
      ["ny-shout", 4, 5],
      ...GXFC_CHORUS,
      ["ny-firework", 8],
      ["ny-gongxi", 8],
    ],
    // (its teaching: the chorus, and two of the squares' eights; the mahjong and the shout are easy to follow)
    teach: ["ny-gongxi", "ny-thumbs", "ny-come-go", "kms-bow", "gx-sweep", "gx-along"],
    difficulty: "easy",
  },
  {
    id: "song-hao-yun-lai",
    title_zh: "好运来",
    title_en: "Hao Yun Lai (Good Luck Comes)",
    artist_zh: "祖海",
    artist_en: "Zu Hai",
    videoId: "a8Z4A1Qz0ro",
    // (111.99 BPM from 0.521 s, the dance from its beat 13, the song's first line, to 385. The song
    // puts in a bar of two beats twice a verse, so its parts keep to its lines, not to 8-counts)
    bpm: 111.99,
    firstBeatMs: 7486,
    calls: true,
    festive: true,
    beats: 372,
    // (as he dances the whole of it, count for count)
    dance: [
      ...HYL_CHORUS,
      ["hy-open", 8],
      ...HYL_VERSE,
      ...HYL_CHORUS,
      ["hy-horse", 8],
      ["hy-vee", 8],
      ["hy-open", 4],
      ...HYL_VERSE,
      ...HYL_CHORUS,
      ...HYL_CHORUS,
      // the interlude, the last chorus, the outro, the last 好运来 (a New Year's salute)
      ["hy-horse", 12],
      ["hy-bow", 16],
      ...HYL_CHORUS,
      ["hy-finish", 16],
      ["ny-gongxi", 4],
    ],
    teach: ["hy-fling", "hy-low", "hy-ten", "hy-cross", "hy-ball", "hy-lunge"],
    difficulty: "easy",
  },
  {
    id: "song-bai-xin-nian",
    title_zh: "拜新年",
    title_en: "Bai Xin Nian (New Year Greetings)",
    artist_zh: "凤凰传奇",
    artist_en: "Phoenix Legend",
    videoId: "lXhqWyEb0kw",
    // (106 BPM from 0.031 s, the dance from its beat 10, the intro's greeting, to 378; the choruses
    // start on 114, 226, 290 and 322)
    bpm: 106,
    firstBeatMs: 5691,
    festive: true,
    beats: 368,
    dance: [
      ["ny-gongxi", 8],
      ...BXN_BAND,
      ...BXN_BAND,
      // verse: the winter's walk, the door, a swing, the dumpling, then home
      ["bx-slant", 8],
      ["ny-knock", 8],
      ["bx-swing", 8],
      ["ny-dumpling", 8],
      ...BXN_HOME,
      ...BXN_CHORUS,
      ...BXN_BAND,
      // verse 2: a happy year, the cups, a wish for everybody's health, then home
      ["bx-slant", 8],
      ["ny-toast", 16],
      ["bx-swing", 8],
      ...BXN_HOME,
      ...BXN_CHORUS,
      // the rap: 花炮, 秧歌 舞狮舞龙, 幸福来报到, 叫上全家
      ["ny-firework", 8],
      ["yangge-twist", 8],
      ["ny-zhaocai", 8],
      ["ny-circle", 8],
      ...BXN_CHORUS,
      ...BXN_CHORUS,
      ["bx-knees", 8],
      ["ny-firework", 8],
      ["ny-gongxi", 8],
    ],
    teach: ["bx-greet", "bx-cross", "bx-wrists", "bx-knees", "bx-slant", "bx-swing"],
    difficulty: "easy",
  },
  {
    id: "song-huan-le-zhong-guo-nian",
    title_zh: "欢乐中国年",
    title_en: "Huan Le Zhong Guo Nian (Happy Chinese New Year)",
    artist_zh: "孙悦",
    artist_en: "Sun Yue",
    videoId: "pYNc_Qx9DO8",
    // (129.27 BPM from 0.315 s, the dance from its beat 13 to 541. No timed lyrics: its sections
    // from where the music changes. Every phrase starts on a beat 5 of its grid, the chorus after
    // the music's stop on 84 and 276)
    bpm: 129.27,
    firstBeatMs: 6349,
    festive: true,
    beats: 528,
    dance: [
      ["ny-drum", 8],
      // before the singing, and the first verse
      ...HLZGN_VERSE,
      ...HLZGN_VERSE,
      ...HLZGN_CHORUS, ...HLZGN_CHORUS,
      ["ny-drum", 8], ["ny-lantern", 8], ["ny-drum", 8], ["ny-firework", 8],
      ...HLZGN_VERSE,
      ...HLZGN_LUCK,
      ...HLZGN_VERSE,
      ...HLZGN_CHORUS, ...HLZGN_CHORUS,
      ...HLZGN_CHORUS, ...HLZGN_CHORUS,
      ["ny-lantern", 8], ["ny-drum", 8], ["ny-lantern", 8], ["ny-firework", 8],
      ...HLZGN_CHORUS, ...HLZGN_CHORUS,
      ["hn-open", 8], ["hn-sky", 8], ["ny-firework", 8], ["hn-sky", 8],
      ["ny-gongxi", 8],
    ],
    teach: ["hn-walk", "hn-sleeve", "hn-salute", "hn-lift", "hn-open", "hn-sky"],
    difficulty: "easy",
  },
  {
    id: "song-celebration",
    title_zh: "Celebration",
    title_en: "Celebration",
    artist_zh: "Kool & The Gang",
    artist_en: "Kool & The Gang",
    videoId: "3GwjfUFyY6M",
    // (120.73 BPM from 0.272 s, the dance from its beat 32, once the band is in, to 504. Played by
    // hand: from its beat 270 or so the band slows, a whole beat behind the grid by the end, so the
    // TV follows its drift (measured in 8-beat windows, 2026-12-12). Its lines placed from a timed
    // copy of the album's version, 2.5 s earlier than this video)
    bpm: 120.73,
    firstBeatMs: 16175,
    festive: true,
    beats: 472,
    drift: [
      [0, 0],
      [36, 10],
      [60, -10],
      [68, -40],
      [108, 10],
      [124, 10],
      [140, -40],
      [156, -40],
      [196, 10],
      [204, 40],
      [236, 0],
      [244, 30],
      [260, 30],
      [276, 90],
      [324, 210],
      [380, 240],
      [412, 347],
      [420, 407],
      [444, 417],
      [460, 487],
      [468, 492],
    ],
    dance: [
      // the band comes in
      ["cb-bass", 8], ["cb-keys", 8],
      ...CELEB_HORNS,
      ["disco-point", 8], ["cb-clap", 8], ["disco-point", 8], ["cb-wave", 8],
      ...CELEB_VERSE,
      ...CELEB_CHORUS,
      // everybody together
      ["cb-round", 8], ["cb-train", 8], ["ny-circle", 8], ["cb-wave", 8],
      ...CELEB_HORNS,
      ["disco-point", 8], ["cb-clap", 8],
      ["ny-toast", 8], ["cb-hustle", 8],
      // the band, one by one
      ["cb-sax", 8], ["cb-drums", 8], ["cb-bass", 8], ["cb-keys", 8], ["cb-train", 8],
      // the drums go out: arms round each other
      ["cb-round", 8], ["cb-wave", 8], ["ny-circle", 8], ["cb-clap", 8], ["cb-round", 8], ["cb-wave", 8],
      ...CELEB_VERSE,
      ...CELEB_CHORUS,
      ["disco-point", 8],
      // and to the end
      ["ny-toast", 8], ["cb-train", 8], ["cb-round", 8], ["cb-wave", 8],
      ["cb-yahoo", 8], ["cb-sax", 8], ["disco-point", 8], ["cb-clap", 8],
      ["cb-hustle", 8], ["cb-yahoo", 8],
      ["ny-toast", 8],
    ],
    teach: ["disco-point", "cb-clap", "cb-hustle", "cb-sax", "cb-round", "ny-toast"],
    difficulty: "easy",
  },
];

const byId = new Map(SONGS.map((s) => [s.id, s]));
export const songById = (id: string): Song | null => byId.get(id) ?? null;
export const isSongId = (id: string) => id.startsWith(SONG_PREFIX);

/**
 * When each beat of a song's dance comes (ms from its first), and where the last one ends. A steady song's
 * are all the same length; one whose parts have tempos of their own keeps to each part's, and what's left
 * over (or short) where two parts are joined goes to the two beats before.
 */
export function songTimes(song: Song): number[] {
  const parts = song.tempos ?? [[0, song.bpm, song.firstBeatMs] as const];
  const out: number[] = [];
  parts.forEach(([from, bpm, ms], i) => {
    const next = parts[i + 1];
    const n = (next?.[0] ?? song.beats) - from;
    const at = ms - song.firstBeatMs;
    const beat = 60000 / bpm;
    for (let b = 0; b < n; b++) out.push(at + b * beat);
    if (!next) out.push(at + n * beat);
    // (the second to last beat is where it was; the last one halfway from it to the next part)
    else if (n > 2) out[out.length - 1] = (out[out.length - 2]! + next[2] - song.firstBeatMs) / 2;
  });
  return out;
}

/** How late (ms) the song's beat comes from its grid at a beat of its dance: 0 for a steady song (Song.drift). */
export function songDrift(song: Song, beat: number): number {
  const d = song.drift;
  if (!d || d.length === 0) return 0;
  if (!(beat > d[0]![0])) return d[0]![1];
  for (let i = 1; i < d.length; i++) {
    const [b1, m1] = d[i]!;
    if (beat <= b1) {
      const [b0, m0] = d[i - 1]!;
      return m0 + ((m1 - m0) * (beat - b0)) / (b1 - b0);
    }
  }
  return d[d.length - 1]![1];
}

/**
 * What everybody's dancing (Steve, 2026-12-26): 科目三 and 闪身步·浪子踢球 (a practice dance: catalog.ts). A row of
 * their own on the phones, over the rest, and the first things the coach shows in the lobby.
 */
export const HOT: readonly string[] = [`${SONG_PREFIX}yi-xiao-jiang-hu`, "flash-step"];
/** 第三套全国中小学生广播体操, the three of it side by side (Steve, 2026-12-31): the next row. */
export const EXERCISES: readonly string[] = [`${SONG_PREFIX}qi-cai-yang-guang`, `${SONG_PREFIX}wu-dong-qing-chun`, `${SONG_PREFIX}fang-fei-li-xiang`];

/** In December, January and February the New Year songs come first. */
export const festiveSeason = (month: number) => month === 11 || month === 0 || month === 1;

/** The song's move and its count on each beat of its dance; `over`: a call's move that goes on past 8 counts (lower and lower) has had this many. */
export function songBeat(song: Song, beat: number): { move: string; count: number; over?: number } {
  let b = beat;
  for (const [move, n, from = 1] of song.dance) {
    if (b < n) {
      const at = from - 1 + b;
      return { move, count: (at % 8) + 1, ...(song.calls && at >= 8 ? { over: at - (at % 8) } : {}) };
    }
    b -= n;
  }
  const last = song.dance[song.dance.length - 1]!;
  return { move: last[0], count: (beat % 8) + 1 };
}

/** Its moves, once each, in the order they first come (what the teaching goes through). */
export const songMoves = (song: Song): string[] => [...new Set(song.dance.map(([m]) => m))];
