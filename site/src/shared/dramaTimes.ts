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
/**
 * 谢幕: from the curtain coming down to the awards. Last place's stamp lands LAST_PAYS in and stays about
 * five seconds, and the awards wait for it; with nobody to pay there's nothing to wait for.
 */
export const LAST_PAYS = 3_000;
export const GALA_AFTER_PAY = 8_000;
export const GALA_NOW = 3_600;
/** a screen flies a line only while it's this fresh */
export const SAY_FRESH = 5_000;

/** How long after the truth 客厅日报 is out (party/drama/press.tsx): the mask, the cards and the stars have had their turn. */
export const PAPER_AFTER = 4_900;
/** And the forfeit's stamp: the headline has been read out, and laughed at. */
export const STAMP_AFTER = 9_600;

/* 不 NG 挑战 (engine/games/dramaNg.ts) */
/** 「三，二，一」, before a team's clock starts */
export const NG_COUNT = 3_000;
/** one judge's NG waits this long for the others' */
export const NG_WINDOW = 5_000;
/** stopped: back to your places (the clock is still going) */
export const NG_STOP = 2_600;
/** they say that's it: this long to object */
export const NG_CHECK = 6_000;
/** a team's time, up on the board, before the next one's go */
export const NG_OUT = 5_000;
/** the most a team's clock runs: past it, they didn't finish */
export const NG_CAP = 300_000;
/** the most NGs a team can be given: the take after the last of them counts, however it goes */
export const NG_MOST = 3;
/** to go over the lines, once the original has been on */
export const NG_REHEARSE = 120_000;
