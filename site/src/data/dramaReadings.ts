import type { ReadPiece } from "./dramaReadingKinds";
import { READ_BOTH } from "./dramaReadingsBoth";
import { READ_EN } from "./dramaReadingsEn";
import { READ_ZH } from "./dramaReadingsZh";

/**
 * 戏精大赏 · 朗读 (read aloud): one person reads a piece out loud, the way it asks (through tears, with
 * a straight face, in a courtier's voice, from the heart...), and the audience gives stars. A piece
 * takes a minute and a half or so out loud.
 *
 * Three sets, picked by the host: bits from the Chinese internet (`zh`: 疯狂星期四, 发疯文学, 奏折和朱批,
 * 直播带货...), from the English internet (`en`: LinkedIn posts, Notes-app apologies, slam poetry,
 * infomercials...), and pieces about things everyone knows (`both`: the Wi-Fi, the alarm clock, the
 * cat), written to work in either language. Every piece is in both languages, so a table of mixed
 * readers can share a set.
 *
 * Every word is our own, written in the style of the format; nothing is copied from the posts and
 * videos the formats come from. `lines` are read in order, one breath each.
 */

export * from "./dramaReadingKinds";

export const READINGS: ReadPiece[] = [...READ_ZH, ...READ_EN, ...READ_BOTH];
