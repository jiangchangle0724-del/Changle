/**
 * A 公仔 at the table: itself from the waist up in every mood it can be in there, drawn on the phone that
 * dressed it (account/toy/seat.ts) and shown on everybody else's as it is (online/table/Mini.tsx), so
 * nobody at the table waits for 3D.
 *
 * All of it is one JPEG, for an iPhone's Safari writes no other small picture: the moods in rows, and under
 * them the same rows again in white on black, where white is the toy (its see-through edge). A mood is
 * a place in this list: only add at the end. The last four are the words shouted across a table (干杯, 喝,
 * 哈哈, 好); a picture from before Dec 23, 2026 has the first three rows only (`rowsIn`).
 */
export const SEAT_MOODS = ["idle", "blink", "left", "right", "down", "happy", "cheer", "wave", "wow", "dizzy", "squeeze", "sleep", "toast", "drink", "laugh", "love"] as const;
export type SeatMood = (typeof SEAT_MOODS)[number];
export const SEAT = { cell: 256, cols: 4, rows: 4 } as const;

/** How many rows of moods such a JPEG has, from the size it says it is; 0 if it doesn't say. */
export function rowsIn(jpeg: ArrayBuffer): number {
  const v = new DataView(jpeg);
  for (let at = 2; at + 9 < v.byteLength && v.getUint8(at) === 0xff; at += 2 + v.getUint16(at + 2)) {
    const kind = v.getUint8(at + 1);
    // (a frame's own header: how it is coded, then its height and its width)
    if (kind >= 0xc0 && kind <= 0xc3) return Math.round(((v.getUint16(at + 5) / 2) * SEAT.cols) / Math.max(1, v.getUint16(at + 7)));
  }
  return 0;
}

/** a figure's version (`fg` of a seat) from here up: a 公仔, with a picture of it at a table */
export const SEATED = 2_000_000;
export const isSeated = (fg: number | undefined): fg is number => (fg ?? 0) >= SEATED;
