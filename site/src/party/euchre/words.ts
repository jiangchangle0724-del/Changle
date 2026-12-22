import type { Advice, Why } from "../../shared/euchreBrain";
import type { ESuit, EuchreView } from "../../shared/protocol";
import { SUIT_NAME } from "./Cards";

/*
 * Everything the table says, in both languages. Short: it is read at a glance, between two cards. The
 * jack of trump is 大王 and the other jack of its colour 小王, which anyone who has played 斗地主 knows
 * without being told.
 */

export type Lang = "zh" | "en";
const z = (lang: Lang) => lang === "zh";
export const suitWord = (s: ESuit, lang: Lang) => SUIT_NAME[s][lang];
const Cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const SuitWord = (s: ESuit, lang: Lang) => (z(lang) ? SUIT_NAME[s].zh : Cap(SUIT_NAME[s].en));

/** What a partner would whisper: what to do, and the one reason for it. */
export function whisper(a: Advice, lang: Lang): string {
  const w = a.why;
  const zh = z(lang);
  const alone = (a.move.t === "order" || a.move.t === "call") && !!a.move.alone;
  if (alone && "suit" in w) return zh ? `${SUIT_NAME[w.suit].zh}强到能单干！` : `${Cap(SUIT_NAME[w.suit].en)}: strong enough to go alone!`;
  return SAY(w, zh);
}

function SAY(w: Why, zh: boolean): string {
  switch (w.k) {
    case "up-right":
      return zh ? "你有大王，要！" : "You hold the top jack. Take it!";
    case "up-many":
      return zh ? `${SUIT_NAME[w.suit].zh}你有 ${w.n} 张，要！` : `You have ${w.n} ${SUIT_NAME[w.suit].en}. Take it!`;
    case "up-ours":
      return zh ? "牌归队友，要！" : "It goes to your partner. Take it!";
    case "up-good":
      return zh ? "这手够强，要！" : "Strong enough. Take it!";
    case "no-theirs":
      return zh ? "要了牌归对方，别要" : "They'd get the card. Pass.";
    case "no-few":
      return zh ? `${SUIT_NAME[w.suit].zh}太少，别要` : `Too few ${SUIT_NAME[w.suit].en}. Pass.`;
    case "no-weak":
      return zh ? "还差一点，别要" : "Not quite enough. Pass.";
    case "call-right":
      return zh ? `叫${SUIT_NAME[w.suit].zh}，你有大王` : `${Cap(SUIT_NAME[w.suit].en)}: you hold the top jack.`;
    case "call-many":
      return zh ? `叫${SUIT_NAME[w.suit].zh}，你有 ${w.n} 张` : `${Cap(SUIT_NAME[w.suit].en)}: you have ${w.n}.`;
    case "call-good":
      return zh ? `叫${SUIT_NAME[w.suit].zh}，够强` : `${Cap(SUIT_NAME[w.suit].en)}: strong enough.`;
    case "call-stuck":
      return zh ? `必须叫一门，${SUIT_NAME[w.suit].zh}最好` : `You have to pick. ${Cap(SUIT_NAME[w.suit].en)} is best.`;
    case "call-no":
      return zh ? "都不够强，别叫" : "Nothing strong enough. Pass.";
    case "bury-void":
      return zh ? `扔这张，以后没${SUIT_NAME[w.suit].zh}就能用主牌压` : `Throw this: out of ${SUIT_NAME[w.suit].en}, you can trump them.`;
    case "bury-low":
      return zh ? "扔这张，最没用" : "Throw this, it's the least use.";
    case "only":
      return zh ? "只能出这张" : "It's the only one you may play.";
    case "lead-pull":
      return zh ? "先出主牌，把对方的主牌逼出来" : "Lead trump and pull theirs out.";
    case "lead-boss":
      return zh ? "这门它最大，先出" : "Nothing left beats it. Lead it.";
    case "lead-low":
      return zh ? "先出这张探探路" : "Lead this one and see.";
    case "lead-last":
      return zh ? "最后一张，上！" : "Last card. Go!";
    case "mate-has-it":
      return zh ? "队友赢着，出张小的" : "Your partner has it. Play small.";
    case "win-last":
      return zh ? "压住，这墩就是我们的" : "Beat it and the trick is ours.";
    case "win-trump":
      return zh ? "没有这门，用主牌压！" : "You're out of that suit. Trump it!";
    case "win-high":
      return zh ? "用大的抢" : "Go high and take it.";
    case "cant-win":
      return zh ? "赢不了，扔张小的" : "Can't win this one. Throw a small one.";
  }
}

/** What someone calls out as they bid. */
export const callOut = (act: "pass" | "order" | "call", suit: ESuit | undefined, alone: boolean | undefined, lang: Lang) =>
  act === "pass" ? (z(lang) ? "不要" : "Pass") : alone ? (z(lang) ? `${SuitWord(suit!, lang)}，单干！` : `${SuitWord(suit!, lang)}, alone!`) : z(lang) ? `${act === "order" ? "要" : ""}${SuitWord(suit!, lang)}！` : `${SuitWord(suit!, lang)}!`;

/** The banner when trump is named, and under it who named it. */
export const namedTitle = (s: ESuit, lang: Lang) => (z(lang) ? `${SuitWord(s, lang)}做主` : `${SuitWord(s, lang)} are trump`);

export type Outcome = "made" | "march" | "alone" | "euchre";
export const outcomeOf = (r: NonNullable<EuchreView["result"]>): Outcome => (r.euchre ? "euchre" : r.march ? (r.alone ? "alone" : "march") : "made");

/** A hand's end: the big words, and a line under them that says why, for whoever is still learning. */
export function handEnd(r: NonNullable<EuchreView["result"]>, us: 0 | 1, side: (t: 0 | 1) => string, watching: boolean, lang: Lang): { title: string; why: string } {
  const zh = z(lang);
  const mine = !watching && r.team === us;
  const who = side(r.team);
  const other = side((1 - r.team) as 0 | 1);
  switch (outcomeOf(r)) {
    case "euchre":
      return {
        title: watching || mine ? (zh ? "尤克！" : "Euchred!") : zh ? "被尤克了" : "Euchred",
        why: watching ? (zh ? `${other}叫了主，没拿到 3 墩` : `${other} named trump and fell short of 3 tricks`) : mine ? (zh ? "对方叫了主，没拿到 3 墩" : "They named trump and fell short of 3 tricks") : zh ? "我们叫了主，没拿到 3 墩" : "We named trump and fell short of 3 tricks",
      };
    case "alone":
      return { title: zh ? "单干，全拿！" : "Alone, all five!", why: zh ? `${who}一个人拿了 5 墩` : `${who} took all 5 without a partner` };
    case "march":
      return { title: zh ? "五墩全拿！" : "All five!", why: zh ? `${who}叫了主，5 墩都是${watching ? "他们" : mine ? "我们" : "对方"}的` : `${who} named trump and took every trick` };
    default:
      return { title: mine ? (zh ? "成了！" : "Made it!") : watching ? (zh ? `${who}成了` : `${who} made it`) : zh ? "对方成了" : "They made it", why: zh ? `${who}叫了主，拿够了 3 墩` : `${who} named trump and took at least 3` };
  }
}
