/**
 * A 公仔 at the table: itself from the waist up in every mood it can be in there, drawn on the phone that
 * dressed it (account/toy/seat.ts) and shown on everybody else's as it is (online/table/Mini.tsx), so
 * nobody at the table waits for 3D.
 *
 * All of it is one JPEG, for an iPhone's Safari writes no other small picture: the moods in rows, and under
 * them the same rows again in white on black, where white is the toy (its see-through edge). A mood is
 * a place in this list: only add at the end.
 */
export const SEAT_MOODS = ["idle", "blink", "left", "right", "down", "happy", "cheer", "wave", "wow", "dizzy", "squeeze", "sleep"] as const;
export type SeatMood = (typeof SEAT_MOODS)[number];
export const SEAT = { cell: 256, cols: 4, rows: 3 } as const;

/** a figure's version (`fg` of a seat) from here up: a 公仔, with a picture of it at a table */
export const SEATED = 2_000_000;
export const isSeated = (fg: number | undefined): fg is number => (fg ?? 0) >= SEATED;
