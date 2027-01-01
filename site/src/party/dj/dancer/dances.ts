/**
 * The big screen's dancer since Nov 18 (Steve on Nov 14: "我要跟真人看起来一样…包括动作这些方面都需要去深度优化"):
 * a real dancer's motion capture (Adobe Mixamo, free to use in a project, downloaded with Steve's
 * account) on her figure (made by site/scripts/dj-dancer/, README there; figure.ts loads it). This
 * file says what she wears and dances when; no three.js here.
 *
 * Her looks (Steve on Nov 18: "要根据不同风格的歌跳不同的舞，比如快节奏就跳街舞sexy一点的，抒情的感情歌就要穿
 * 的像初恋纯真一样的短裙，跳温柔柔和一点的。不同的曲风设计不同的衣服，不同的舞蹈，包括背景的灯光"): a song's
 * own tempo says which: a ballad (sweet: the first-love skirt, gentle dances, soft lights), one in
 * between (party), a fast one (club: her club outfit, street dances, hard lights). With the DJ playing,
 * the night's stretch says.
 *
 * Each dance is a loop of whole bars cut on its own beat, played on the speaker's: a beat of the song
 * is a beat of the dance. So the dances picked are the ones whose own tempo is near the song's (within
 * a quarter), from the look's, eight bars each, then the next.
 */
import type { Mood } from "../../../shared/dj/dance";

export const DANCER_DIR = "/models/dancer";
export type Look = "sweet" | "party" | "club";
export const LOOKS: readonly Look[] = ["sweet", "party", "club"];
/**
 * Her outfits (made over on Dec 22 with the figure; Steve: "模特还是要全面大改造"): five cuts, made by site/scripts/dj-dancer/body,
 * each its own file (`fig/<cut>.fig.gz`), and each in a few colours (after the slash; COLOURS below says what of it changes).
 * cloud (Dec 24; Steve: "惊艳美丽，逼真，细节"): snow white running into ice blue, silk under tulle to the floor, a veil of net sewn with
 * blossoms, two wide sleeves that float, blossoms and pearls in her hair. sweet: a short one of silk and tulle, white running into
 * rose, sweetheart neck, a fine sash. party: a rose-gold sequin slip, a deep V. gown: a satin evening
 * gown, slit up one thigh. club: a black leather top and skirt, a short leather jacket, boots. qipao: brocade, plum blossoms in
 * gold. Each look has its own; a song wears one of them (outfitFor), the first one with no song.
 */
export const OUTFITS: Record<Look, readonly string[]> = {
  sweet: ["cloud", "sweet", "qipao/pink", "cloud/rose", "sweet/sky", "cloud/jade", "qipao/jade", "gown/midnight"],
  party: ["party", "gown", "qipao", "cloud/rose", "party/ice", "gown/emerald", "sweet/rose"],
  club: ["club", "party", "club/red", "party/ruby", "club/violet"],
};
/** A cut in another colour: its stuffs (as its file names them) and what they're made of instead (dancer/stuff.ts). */
export const COLOURS: Record<string, Record<string, string>> = {
  "cloud/rose": { "silkbloom:e3eaf7-bfd4f4": "silkbloom:f8e9ec-f0b9c6", "silk:dbe5f6-a4c3f1-68": "silk:f7e6ea-efb0c0-68", "tulle:e6eefc-86b2ef": "tulle:fbeef1-ee97ad", "tulle:e4edfb-93bcf2-76": "tulle:fbeef1-f0a4b7-76", "gem:9cc6ff": "gem:ff9db4", "cotton:c9d8f0": "cotton:f3d3da" },
  "cloud/jade": { "silkbloom:e3eaf7-bfd4f4": "silkbloom:e9f4ee-a9d8c6", "silk:dbe5f6-a4c3f1-68": "silk:e6f3ec-8fcab5-68", "tulle:e6eefc-86b2ef": "tulle:edf8f2-6dbca2", "tulle:e4edfb-93bcf2-76": "tulle:edf8f2-7dc6ad-76", "gem:9cc6ff": "gem:7fe0bd", "cotton:c9d8f0": "cotton:cfe8dd" },
  "sweet/sky": { "silkbloom:f8efe9-f3bcc8": "silkbloom:eaf1fb-9dc0f2", "satin:f3b4c4": "satin:9fc3f5", "silk:f8eee8-f4c3cd-44": "silk:e6effc-a9caf6-44", "tulle:fbf1ed-f3b3c1-46": "tulle:eef4fe-8fb9f3-46", "silk:f8efe9-f8efe9-900": "silk:eaf1fb-eaf1fb-900", "cotton:f3dcdc": "cotton:cfe2f8" },
  "sweet/rose": { "silkbloom:f8efe9-f3bcc8": "silkbloom:f5c2cd-e06a86", "satin:f3b4c4": "satin:e8839b", "silk:f8eee8-f4c3cd-44": "silk:f3b7c4-ee8fa4-44", "tulle:fbf1ed-f3b3c1-46": "tulle:f7c6d0-e8748f-46", "silk:f8efe9-f8efe9-900": "silk:f5c2cd-f5c2cd-900", "cotton:f3dcdc": "cotton:f1b9c5" },
  "party/ice": { sequin: "sequin:dfe6f2", gold: "silver" },
  "party/ruby": { sequin: "sequin:e23a55" },
  "gown/emerald": { "satin:7a1022": "satin:0d5a47" },
  "gown/midnight": { "satin:7a1022": "satin:1b2f73" },
  "club/red": { leather: "leather:7d0d18" },
  "club/violet": { leather: "leather:43167a" },
  "qipao/pink": { "brocade:b01020": "brocade:e59aa9" },
  "qipao/jade": { "brocade:b01020": "brocade:2f7d68" },
};
/** the cut an outfit is (its file), without its colour */
export const cutOf = (outfit: string) => outfit.split("/")[0];
/** The outfit she wears for a song (its id: the same song, the same outfit), in its look. */
export function outfitFor(look: Look, song: string | null): string {
  const list = OUTFITS[look];
  if (!song) return list[0];
  return list[numberOf(song) % list.length];
}
/** A song's own number, from its id: the same on every screen (what she wears for it, which of her dances it starts with). */
export function numberOf(song: string): number {
  let h = 2166136261;
  for (let i = 0; i < song.length; i++) h = Math.imul(h ^ song.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const FIG_DIR = `${DANCER_DIR}/fig`;
/**
 * Which making of her files this is, in their addresses: a browser keeps them four hours, and an old figure on a new page
 * comes apart. tests/dancer.test.ts works it out from the files and says what to write here when they've changed.
 */
export const MADE = "45d7699f";
export const figFile = (outfit: string) => `${FIG_DIR}/${cutOf(outfit)}.fig.gz?v=${MADE}`;
export const danceFile = (id: string) => `${DANCER_DIR}/dance/${id}.bin.gz?v=${MADE}`;

/** A whole song's look by its own tempo (as found): under 90 beats a minute a ballad, from 115 a fast one. */
export const SWEET_BPM = 90;
export const CLUB_BPM = 115;
export function lookOf(songBpm: number | null | undefined, mood: Mood): Look {
  if (typeof songBpm === "number" && Number.isFinite(songBpm) && songBpm >= 40) return songBpm < SWEET_BPM ? "sweet" : songBpm < CLUB_BPM ? "party" : "club";
  // the DJ playing (or a song whose tempo wasn't found): the night's stretch
  return mood === "cool" || mood === "slow" ? "sweet" : mood === "warm" ? "party" : "club";
}

/**
 * Her dances: the file's id, its own tempo (beats a minute, as the motion's own beat was found), the
 * looks it goes with. Mixamo's names in site/scripts/dj-dancer/README.md.
 */
export const DANCES: readonly { id: string; bpm: number; looks: readonly Look[]; rare?: boolean; still?: boolean; slow?: number }[] = [
  // Chinese classical dance (古典舞身韵, the arm-swing set 摇臂组合), learnt from a front-on demonstration
  // in practice clothes found on YouTube (Nov 21; Steve: "你自己去youtube 找视频学习"): the two phrases of
  // eight that passed the motion checks. First of all since Dec 24: what she opens the night with, in the gown
  // (`slow`: a flowing one may go slower still, half-time to the DJ's 125)
  { id: "shenyun5", bpm: 107.7, looks: ["sweet"], slow: 0.57 },
  { id: "rumba", bpm: 101.4, looks: ["sweet", "party"], slow: 0.6 },
  { id: "bodywave", bpm: 128.6, looks: ["club"] },
  // (Nov 21, Steve: "这个舞蹈动作我不喜欢少出现一点": half as often as the others)
  { id: "belly", bpm: 124.1, looks: ["party", "club"] },
  { id: "booty", bpm: 100.2, looks: ["club"] },
  { id: "hiphop", bpm: 117.2, looks: ["club"] },
  { id: "samba", bpm: 87.3, looks: ["party"] },
  // (standing, swaying: gentle enough for a ballad, at its tempo; only when fewer than two of her dances are near it)
  { id: "idle", bpm: 120.1, looks: ["sweet"], still: true },
  { id: "idle2", bpm: 111, looks: ["sweet"], still: true },
  // Nov 20 (Steve: "要根据不同风格的歌跳不同的舞"): a shy one and a salsa step for a ballad, salsa for the
  // party, sexier street ones for the club
  { id: "timid", bpm: 98.1, looks: ["sweet"] },
  { id: "salsa_side", bpm: 105.9, looks: ["sweet", "party"] },
  { id: "salsa", bpm: 111.2, looks: ["party"] },
  { id: "ribpops", bpm: 93.1, looks: ["party", "club"] },
  { id: "shimmy", bpm: 145.6, looks: ["club"] },
  // Nov 21 (Steve: "学习这两个视频的舞蹈动作", two YouTube dance covers): phrases of ILLIT "It's Me"
  // and KATSEYE "Gnarly", learnt from the videos (site/scripts/dj-dancer/mocap/fromvideo.ts); the
  // phrases that didn't pass the motion checks left out
  { id: "itsme1", bpm: 143.6, looks: ["club"] },
  { id: "itsme4", bpm: 143.6, looks: ["club"] },
  { id: "itsme5", bpm: 143.6, looks: ["club"] },
  { id: "gnarly1", bpm: 136, looks: ["club"] },
  { id: "gnarly4", bpm: 136, looks: ["club"] },
  { id: "gnarly5", bpm: 136, looks: ["club"] },
  { id: "gnarly7", bpm: 136, looks: ["club"] },
  // ballet (a centre adagio and port de bras), learnt from a teacher's class demonstration found on YouTube
  // (Nov 21; Steve: "一个接一个继续做"): the two phrases of seven that passed every check, turned to face the room
  { id: "ballet3", bpm: 92.3, looks: ["sweet"], slow: 0.6 },
  // (Nov 21: "kickstep" left out. Her feet slid more in it than the dancer's did: tests/dancer.test.ts)
];

/**
 * Her walk across the stage, one a look (Steve on Nov 18: "她是可以在整个舞台从左到右走动的"): Mixamo's
 * walks done in place (Feminine Walk Forward, Catwalk Walk Forward, Female Sexy Walk), cut and packed
 * like her dances. Their own steps a minute, and how far a step takes her (`stride`, metres: how far
 * her planted foot slides back in one, so the stage going by under her keeps her feet still on it).
 */
export const WALKS: Record<Look, { id: string; bpm: number; stride: number }> = {
  sweet: { id: "walk_soft", bpm: 124.1, stride: 0.73 },
  party: { id: "walk_cat", bpm: 100, stride: 0.57 },
  club: { id: "walk_sexy", bpm: 87.8, stride: 0.68 },
};

/**
 * Steps a beat when she walks to a song at `bpm`: one, or one every other beat when the song is much
 * faster than the walk's own pace (a strut on a fast song, not a hurry). A slow song: slow steps.
 */
export const stepsPerBeat = (walkBpm: number, bpm: number) => (bpm / walkBpm > Math.SQRT2 ? 0.5 : 1);

/** Standing, swaying a little, when no song plays: at their own tempo. */
export const IDLES: readonly { id: string; bpm: number }[] = [
  { id: "idle", bpm: 120.1 },
  { id: "idle2", bpm: 111 },
];

/** How long she dances one dance before the next: eight bars. */
export const DANCE_BEATS = 32;
/** A dance's own tempo this near the song's (a quarter faster or slower) looks right on it. */
// (Nov 25; Steve: "看看舞蹈的速度能不能稍微慢一点看起来要真实自然": a dance sped up 20 to 25% to a song looked
// hurried. A dance is danced at most 12% faster than it was danced, and as much as 20% slower; a song too
// fast for it may have it half-time, a step every two beats.)
const FASTEST = 1.12;
const SLOWEST = 0.8;
/** How a dance goes to a song: 1 on its beats, 0.5 half-time; null when neither looks natural. */
export function danceRate(id: string | { bpm: number; slow?: number }, bpm: number): 1 | 0.5 | null {
  const d = typeof id === "string" ? DANCES.find((x) => x.id === id) : id;
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  if (!d) return null;
  const f = t / d.bpm;
  if (f <= FASTEST && f >= SLOWEST) return 1;
  // (half-time may go slower still: a ballad's beat is often heard twice as fast as it's felt)
  if (f / 2 <= FASTEST && f / 2 >= (d.slow ?? 0.65)) return 0.5;
  return null;
}

/** Dances a cut isn't worn in: a gown to the floor in a low wide stance is all hem. */
const NOT_IN: Record<string, readonly string[]> = { cloud: ["salsa_side"] };

/**
 * The dance on beat `b` of a song at `bpm`, in `look` and `outfit`: every 32 beats the next of the look's that are
 * near its tempo (the nearest two if fewer are: never one dance all song), the same on every screen.
 */
export function danceAt(b: number, look: Look, bpm: number, outfit = ""): string {
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  // (how far from natural: faster counts double)
  const off = (d: { bpm: number }) => {
    const f = [t / d.bpm, t / d.bpm / 2].reduce((a, b) => (Math.abs(Math.log(b)) < Math.abs(Math.log(a)) ? b : a));
    return f > 1 ? 2 * Math.log(f) : -Math.log(f);
  };
  const pool = DANCES.filter((d) => d.looks.includes(look) && !NOT_IN[cutOf(outfit)]?.includes(d.id));
  const near = pool.filter((d) => danceRate(d.id, t) !== null);
  const moving = near.filter((d) => !d.still);
  const some = moving.length >= 2 ? moving : near.length >= 2 ? near : [...pool].sort((x, y) => off(x) - off(y)).slice(0, 2);
  // (round them twice, a rare one only the second time)
  const list = [...some.filter((d) => !d.rare), ...some];
  const k = Math.floor(b / DANCE_BEATS);
  return list[((k % list.length) + list.length) % list.length].id;
}

/** The dance after the one on beat `b` (fetched before it's needed). */
export const danceNext = (b: number, look: Look, bpm: number, outfit = "") => danceAt(b + DANCE_BEATS, look, bpm, outfit);

/** Her idle, when nothing plays: one, then the other, a minute each. */
export function idleAt(seconds: number): { id: string; bpm: number } {
  return IDLES[Math.floor(seconds / 60) % IDLES.length];
}

/**
 * A dance file's header (`mm`: how many millimetres one of its hips' numbers is; 1 when it doesn't say). `own`: made for her,
 * her collarbones and every finger the dancer's (scripts/dj-dancer/mocap/onto.py; for her films): nothing of it is put right.
 */
export type DanceHead = { id: string; fps: number; frames: number; beats: number; beat: number; bpm: number; energy: number; bones: string[]; mm?: number; own?: boolean };

/**
 * A dance file, unzipped, read: its header, then each frame's bone turns (four 16-bit numbers a bone)
 * and the hips' place over where they stand (millimetres, or the header's `mm`). site/scripts/dj-dancer/mocap/pack.ts writes them.
 */
export function readDance(buf: ArrayBuffer): { head: DanceHead; q: Int16Array; hips: Int16Array } {
  const v = new DataView(buf);
  const n = v.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as DanceHead;
  const at = 4 + n + ((4 - ((4 + n) % 4)) % 4);
  const qn = head.frames * head.bones.length * 4;
  if (buf.byteLength < at + qn * 2 + head.frames * 6) throw new Error("dance file short");
  const q = new Int16Array(buf, at, qn);
  const hips = new Int16Array(buf, at + qn * 2, head.frames * 3);
  return { head, q, hips };
}
