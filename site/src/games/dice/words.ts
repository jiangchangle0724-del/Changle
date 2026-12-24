import type { T } from "../../i18n";
import { SIPS, sipsOf } from "../../shared/engine/games/dice";
import type { DiceOutcome, DiceView } from "../../shared/protocol";
import type { Tone } from "./table";

/** What 七八九 says, on one phone, on everyone's phones and on the big screen: the same few words everywhere. */

const t = (zh: string, en: string): T => ({ zh, en });
const sips = (n: number) => `${n} ${n === 1 ? "sip" : "sips"}`;

/** The strip under the bowl: what each throw does. It lights up as it happens, so nobody has to learn it first. */
export const LEGEND: { o: DiceOutcome; n: T; say: T; own: T }[] = [
  { o: "seven", n: t("7", "7"), say: t("倒酒", "Pour"), own: t("放糖", "Add") },
  { o: "eight", n: t("8", "8"), say: t("喝一半", "Half"), own: t("罚一半", "Half") },
  { o: "nine", n: t("9", "9"), say: t("全喝", "All"), own: t("全罚", "All") },
  { o: "ones", n: t("1+1", "1+1"), say: t("点人喝", "Pick"), own: t("点人罚", "Pick") },
  { o: "double", n: t("对子", "Pair"), say: t("反转", "Reverse"), own: t("反转", "Reverse") },
];

export type Says = { big: string; line: T; sub?: T };
/** The light in the room for each. */
export const TONE: Record<DiceOutcome, Tone> = { safe: "calm", seven: "pour", eight: "drink", nine: "drink", ones: "fire", double: "turn" };

/**
 * What the dice have just said. `custom`: the glass holds the table's own penalty (a sweet for each time) and
 * nobody is told to drink. `theirs`: whoever reads it isn't the one who threw (the other phones, the big screen).
 */
export function saysOf(v: DiceView, o: { custom: boolean; name: (id: string) => string; two: boolean; theirs?: boolean }): Says {
  const { custom, name, two, theirs = false } = o;
  const [a, b] = v.dice;
  const sum = String(a + b);
  switch (v.outcome) {
    case "seven":
      if (v.phase === "result" && v.full !== false) return pouredSays(v, o);
      if (v.full === false) return custom ? { big: "7", line: t("多放一颗", "One more in") } : { big: "7", line: t("加酒", "Pour some more in") };
      if (theirs)
        return custom
          ? { big: "7", line: t("放糖，放几颗 TA 说了算", "They drop some in: how many is up to them"), sub: t("装不下了，全归 TA", "Too many, and they're all theirs") }
          : { big: "7", line: t("倒酒，倒多少 TA 说了算", "They pour, as much as they dare"), sub: t("溢出来，TA 自己喝", "Spill it, and they drink it") };
      return custom
        ? { big: "7", line: t("放糖，放几颗你说了算", "Drop some in. How many is up to you."), sub: t("装不下了，全归你", "Too many, and they're all yours") }
        : { big: "7", line: t("倒酒，倒多少你说了算", "Pour. As much as you dare."), sub: t("溢出来，自己喝", "Spill it, and you drink it") };
    case "eight":
      return { big: "8", line: custom ? t("罚一半", "Take half") : t("喝一半", "Drink half") };
    case "nine":
      return { big: "9", line: custom ? t("全罚", "Take them all") : t("全喝", "Drink it all") };
    case "ones":
      if (theirs) return { big: "1+1", line: custom ? t("TA 点一个人，全罚", "They pick who takes them all") : t("TA 点一个人，喝光", "They pick who drinks it all") };
      return { big: "1+1", line: custom ? t("点一个人，全罚", "Pick who takes them all") : t("点一个人，喝光", "Pick who drinks it all") };
    case "double":
      return { big: `${a}+${b}`, line: two ? t("对子，再掷一次", "A pair: throw again") : t("对子，反转", "A pair: the other way round"), sub: two || !v.next ? undefined : t(`${name(v.next)} 掷`, `${name(v.next)} throws`) };
    default:
      return { big: sum, line: t("安全", "Safe"), sub: v.next ? t(`${name(v.next)} 掷`, `${name(v.next)} throws`) : undefined };
  }
}

/** After a pour: how much went in, and what that means for whoever comes next. */
function pouredSays(v: DiceView, { custom, name }: { custom: boolean; name: (id: string) => string }): Says {
  if (v.over)
    return custom
      ? { big: "7", line: t("装不下了！", "Too many!"), sub: t(`${name(v.turn)} 全罚`, `${name(v.turn)} takes them all`) }
      : { big: "7", line: t("溢出来了！", "Over the rim!"), sub: t(`${name(v.turn)} 自己喝光`, `${name(v.turn)} drinks it all`) };
  if (custom) {
    const full = v.pot >= 6;
    return { big: "7", line: full ? t("装满了", "It's full") : t(`杯里 ${v.pot} 颗了`, `${v.pot} in the glass`), sub: full ? t("下一个掷到 7 的人，完了", "Whoever throws the next seven is done for") : undefined };
  }
  const doomed = v.level > 0.88;
  return {
    big: "7",
    line: doomed ? t("满到杯口！", "Right to the rim!") : t(`杯里约 ${sipsOf(v.level)} 口了`, `About ${sips(sipsOf(v.level))} in it now`),
    sub: doomed ? t("下一个掷到 7 的人，完了", "Whoever throws the next seven is done for") : v.level > 0.6 ? t("越来越满了", "It's getting full") : undefined,
  };
}

/** The tag beside the glass: what is at stake. */
export const tagOf = (level: number, sweets: number | null): T => (sweets !== null ? t(`${sweets} 颗`, `${sweets}`) : t(`约 ${sipsOf(level)} 口`, sips(sipsOf(level))));

/** In the glass while somebody drinks: how much is still to go. */
export const leftOf = (n: number): { lead?: T; n?: number; unit?: T; done?: T } =>
  n > 0 ? { lead: t("还有", ""), n, unit: t("口", n === 1 ? "sip to go" : "sips to go") } : { done: t("喝完了", "All done") };

/** The rules, in as few lines as they go into. */
export function rulesOf(custom: boolean, full = true): T[] {
  const list = custom
    ? [
        t("中间是大家共用的杯子，里面几颗糖，惩罚就做几次。轮流掷两颗骰子。", "One glass in the middle for everyone. Each sweet in it is one time round of the penalty. Take turns throwing two dice."),
        t("7：往杯里放糖，放几颗你说了算。最多装 6 颗，多一颗就全归你。", "7: drop sweets in, as many as you like. It holds six. One more, and they're all yours."),
        t("8：罚一半。9：全罚。", "8: take half of them. 9: take them all."),
        t("两个 1：点一个人，全罚。", "Double ones: pick somebody to take them all."),
      ]
    : [
        t("中间是大家共用的一杯。轮流掷两颗骰子，按点数来。", "One glass in the middle for everyone. Take turns throwing two dice, and do what they say."),
        t("7：往杯里倒酒，倒多少你说了算。溢出来，自己喝光。", "7: pour into the glass, as much as you dare. Spill it, and you drink it all."),
        t("8：喝一半。9：全喝。", "8: drink half. 9: drink it all."),
        t("两个 1：点一个人，喝光。", "Double ones: pick somebody to drink it all."),
      ];
  if (full)
    list.push(
      t("其他对子（2+2、3+3、5+5、6+6）：转的方向反过来。", "Any other pair (2+2, 3+3, 5+5, 6+6): the turn goes the other way round."),
      custom ? t("谁受罚，谁接着掷。", "Whoever took the penalty throws next.") : t("谁喝了，谁接着掷。", "Whoever drank throws next."),
    );
  if (!custom)
    list.push(
      t("轮到你喝，手机就是酒杯：像拿杯子一样往嘴边倒，或者按住喝。", "Your turn to drink? The phone is the glass: tip it like one, or hold the button."),
      t(`满杯算 ${SIPS} 口，照着喝自己杯里的就行。`, `A full one counts as ${SIPS} sips. Drink them from your own.`),
    );
  return list;
}
