/*
 * 戏精大赏's timings that both the rules and the screens go by. A screen takes them from here, not from the
 * rules (engine/games/drama.ts), which have the whole library of scenes behind them.
 */

/** reading the cards, before the curtain */
export const BRIEF_MS = 60_000;
/** 台下喊一嗓子: each person watching calls out this many times an act, never on top of the last call */
export const CALLS_EACH = 2;
export const CALL_GAP = 8_000;
/** 台下送花、扔番茄、飘弹幕: each person watching throws once every TOSS_GAP and sends a line once every SAY_GAP */
export const TOSS_GAP = 450;
export const SAY_GAP = 2_500;
/** a screen flies a line only while it's this fresh */
export const SAY_FRESH = 5_000;
