/**
 * When a dancer's own beats fall in her films (Dec 31; Steve: "感觉她的舞步不够真实…目前看起来还有点像ai").
 *
 * A film used to go to a song as if the dancer had kept even time from its first picture on. She hadn't: a real dancer lingers on a turn and hurries a
 * step, one dance's sway was slower than it was filed (her hips never on the beat, whatever the song), and the idol dance's motion runs a third of a beat
 * ahead of its own music in the file it comes from. Here each of her beats is where the dance itself has it (scripts/dj-dancer/mocap/beats.py: hips
 * lowest, feet landing, the body stopping), and the page puts it on a beat of the song: between two she's a little quicker or slower than she was, which
 * nobody sees; a landing between two beats they do.
 */

/** Hundredths of a second from the first picture of a dance (all its films, one after another), beat by beat of hers; the last is where it ends. */
const OWN: Record<string, readonly number[]> = {
  // 114.8 a minute (her sides, one every two beats); a beat of hers is 0.92 to 1.08 of that
  sway: [17, 69, 122, 176, 231, 286, 340, 392, 443, 493, 543, 594, 645, 700, 756, 812, 868, 922, 976, 1032, 1087, 1139, 1190, 1238, 1287, 1335, 1384, 1433, 1481, 1530, 1581, 1635, 1690],
  // 107.5 a minute; a beat of hers is 0.93 to 1.18 of that
  silly: [3, 60, 117, 174, 232, 288, 341, 394, 446, 500, 554, 608, 662, 715, 770, 824, 876, 928, 980, 1033, 1086, 1140, 1195, 1251, 1307, 1363, 1422, 1485, 1551, 1616, 1677, 1734, 1789],
  // 146.8 a minute; a beat of hers is 0.94 to 1.05 of that
  cool: [0, 42, 83, 124, 164, 204, 245, 286, 327, 368, 408, 447, 485, 524, 563, 604, 645, 687, 729, 771, 813, 854, 896, 939, 982, 1024, 1066, 1107, 1148, 1189, 1229, 1269, 1308],
  // 153.9 a minute; a beat of hers is 0.84 to 1.14 of that
  fierce: [2, 39, 78, 117, 157, 196, 235, 272, 305, 338, 375, 417, 462, 503, 542, 582, 622, 662, 701, 739, 776, 816, 858, 899, 939, 979, 1020, 1060, 1100, 1141, 1180, 1218, 1255, 1290, 1325, 1362, 1402, 1442, 1482, 1522, 1561],
  // 67.5 a minute; a beat of hers is 0.93 to 1.09 of that
  calm: [13, 100, 184, 266, 354, 445, 536, 627, 716, 801, 886, 972, 1058, 1149, 1243, 1338, 1435],
  // 68.5 a minute; a beat of hers is 0.88 to 1.07 of that
  tender: [0, 77, 169, 263, 353, 442, 532, 623, 715, 807, 896, 983, 1070, 1154, 1234, 1315, 1401],
  // the same dance, all of it. 69.5 a minute; a beat of hers is 0.86 to 1.08 of that
  melt: [0, 78, 170, 263, 353, 443, 532, 624, 716, 807, 896, 984, 1071, 1154, 1234, 1316, 1401, 1488, 1575, 1659, 1742, 1827, 1913, 1996, 2071],
  // (her hips and feet are `sway`'s, in a mirror: scripts/dj-dancer/mocap/tease.py)
  tease: [17, 69, 122, 176, 231, 286, 340, 392, 443, 493, 543, 594, 645, 700, 756, 812, 868, 922, 976, 1032, 1087, 1139, 1190, 1238, 1287, 1335, 1384, 1433, 1481, 1530, 1581, 1635, 1690],
};
/** Dances in even time whose beats come this much before the ones they were cut on, in beats: danced to music, but filed ahead of it; or cut from a recording with none. */
const EARLY: Record<string, number> = { idol: 0.31, idolb: 0.31, idolc: 0.31, ballet3: 0.36 };

/** A dance's own tempo, by its own beats (null: as it was filed). */
export function ownBpm(dance: string): number | null {
  const at = OWN[dance];
  return at ? ((at.length - 1) * 6000) / (at[at.length - 1] - at[0]) : null;
}
/** How many beats of hers a dance has; `filed`: how many its films were cut to. */
export const ownBeats = (dance: string, filed: number) => (OWN[dance] ? OWN[dance].length - 1 : filed);

/** Where in a dance's films she is on her beat `b`, in the beats they were cut on (`bpm`): what a film counts in. */
export function placeAt(dance: string, b: number, bpm: number): number {
  const at = OWN[dance];
  if (!at) return b - (EARLY[dance] ?? 0);
  const k = Math.max(0, Math.min(at.length - 2, Math.floor(b)));
  return ((at[k] + (at[k + 1] - at[k]) * (b - k)) / 6000) * bpm;
}
/** And her beat at a place in them. */
export function beatAt(dance: string, place: number, bpm: number): number {
  const at = OWN[dance];
  if (!at) return place + (EARLY[dance] ?? 0);
  const t = (place / bpm) * 6000;
  let k = 0;
  while (k < at.length - 2 && at[k + 1] <= t) k++;
  return k + (t - at[k]) / (at[k + 1] - at[k]);
}
