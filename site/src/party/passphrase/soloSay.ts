/** 今晚的案子: what its screens, its picture and its message say (Solo.tsx, soloPoster.ts). */
import type { End } from "./solo";

/** What somebody is who did it like this. */
export const rankOf = (e: End, zh: boolean) =>
  e.how === "killer"
    ? zh ? "惊动刺客" : "Met the assassin"
    : e.how === "late"
      ? zh ? "来晚一步" : "One step late"
      : ((zh ? ["王牌特工", "老手", "实习特工"] : ["Ace agent", "Old hand", "Trainee"])[e.misses] ?? (zh ? "全楼的熟人" : "Everyone's neighbour"));

export const lineOf = (e: End, zh: boolean) =>
  e.how === "killer"
    ? zh ? "他说，下次早点来。" : "He says to come earlier next time."
    : e.how === "late"
      ? zh ? "蓝队的人先走光了。" : "All of the blue team got away first."
      : ((zh
          ? ["一扇没敲错，邻居都不知道你来过。", "只敲错一扇，说声打扰了就走。", "敲错两扇，鞋都差点跑丢。"]
          : ["Not one wrong door. The neighbours never knew.", "One wrong door. You said sorry and kept walking.", "Two wrong doors. You nearly lost a shoe."])[e.misses] ??
        (zh ? `敲错 ${e.misses} 扇，整栋楼都认识你了。` : `${e.misses} wrong doors. The whole building knows you now.`));

const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** the same in numbers: 5 封电报，敲错 1 扇 */
export const sumOf = (e: End, zh: boolean) => (zh ? `${e.rounds} 封电报，${e.misses ? `敲错 ${e.misses} 扇` : "一扇没敲错"}` : `${s(e.rounds, "telegram", "telegrams")}, ${e.misses ? s(e.misses, "wrong door", "wrong doors") : "not one wrong door"}`);

/** A friend has sent this case: how it went for them. */
export const friendSays = (e: End, zh: boolean) =>
  e.how === "killer"
    ? zh ? "朋友在这栋楼里撞上了刺客，你小心" : "Your friend met the assassin in here. Mind your step"
    : e.how === "late"
      ? zh ? "朋友晚了一步，看你的了" : "Your friend was one step late. Your turn"
      : zh ? `朋友用了 ${sumOf(e, true)}，你来试试` : `Your friend: ${sumOf(e, false)}. Your turn`;
export const againstSays = (sign: number, zh: boolean) => (sign > 0 ? (zh ? "比你朋友厉害" : "Better than your friend") : sign < 0 ? (zh ? "这次是你朋友厉害" : "Your friend did better this time") : zh ? "和你朋友一模一样" : "Exactly like your friend");

export const caseSays = (id: number, zh: boolean) => (zh ? `第 ${id + 1} 案` : `Case ${id + 1}`);
/** nights in a row (one is none) */
export const runSays = (days: number, zh: boolean) => (days > 1 ? (zh ? `连着第 ${days} 晚` : `${days} nights in a row`) : "");

const SQUARE = { red: "🟥", blue: "🟦", civil: "🟨", killer: "⬛" } as const;
/** The message: how it went, a row for each telegram, and nothing of what was on the windows. */
export const messageOf = (o: { id: number; end: End; rows: (keyof typeof SQUARE)[][]; days: number }, zh: boolean) =>
  [`${zh ? "接头暗号" : "Passphrase"} · ${caseSays(o.id, zh)} · ${rankOf(o.end, zh)}`, ...o.rows.map((r) => r.map((w) => SQUARE[w]).join("")), [sumOf(o.end, zh), runSays(o.days, zh)].filter(Boolean).join(" · ")].join("\n");
