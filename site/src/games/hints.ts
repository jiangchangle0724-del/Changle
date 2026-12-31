import type { T } from "../i18n";
import type { GameId } from "./registry";

const t = (zh: string, en: string): T => ({ zh, en });

/**
 * The line under 「一部手机」 on a game's card, for a game that plays differently on one phone (registry.ts, `solo`).
 * Kept apart from the registry, which the home page downloads first: only the card reads these.
 */
export const HINTS: Partial<Record<GameId, T>> = {
  rogue: t("手机放桌子中间，轮流抽牌", "Phone in the middle, take turns drawing"),
  trip: t("一个人也能玩，电脑队陪你；也能传着玩", "Play alone against computer teams, or pass it round"),
  superlatives: t("数到三一起指，或者传手机悄悄投票", "Point together on three, or pass it round for secret votes"),
  drama: t("手机传着看身份牌，演完全桌一起指", "Pass it round to read the cards, then everyone points"),
  postit: t("举到额头上，大家给提示", "Phone to forehead, the room gives clues"),
  limbo: t("手机测你后仰的角度，或者配真杆子", "The phone measures your lean, or use a real bar"),
  euchre: t("你和三个电脑玩家", "You and three computer players"),
  freeze: t("手机放音乐，一个人当裁判，或者让手机判", "The phone plays the music. One person judges, or the phone does"),
  straightface: t("4 到 9 人最好玩，手机传着看身份", "Best with 4 to 9. The phone goes round for a private peek"),
  tune: t("手机放桌子中间，听出来就拍自己的团子", "Phone in the middle. Know the song? Slap your dumpling"),
  punchline: t("手机传一圈，偷偷写答案", "Pass it round and write in secret"),
  draw: t("手机传着画，大家抢着猜", "Pass the phone to draw. Everyone shouts guesses"),
  hide: t("一台手机：闯 32 关，每天还有新的一关", "One phone: 32 levels, and a new one every day"),
  lastcard: t("只能联机", "Online only"),
  passphrase: t("手机放桌子中间，分两队，队长扫码看底牌", "The phone goes in the middle. Captains scan for the key"),
  shot: t("先清空地上，只横着走，离楼梯远一点", "Clear the floor. Go sideways, and keep away from stairs"),
  saynext: t("手机放中间，两队坐两边，大声说", "The phone in the middle, a team on each side, out loud"),
  strike: t("一个人打学徒，两个人面对面，人多就各用各的手机", "Alone, or two of you face to face. More people: a phone each"),
  topoff: t("一部手机两队接力，一个人也能破纪录", "One phone, two teams in turns. Or just you and your record"),
  crack: t("手机立在桌上看着两个人，其他人来逗", "The phone watches two of you. Everyone else is ridiculous"),
  spill: t("只有一部手机就玩传碗：音乐停在谁手里就是谁", "One phone: pass the bowl until the music stops"),
};
