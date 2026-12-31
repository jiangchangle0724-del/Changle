/** 国王游戏 · what a turn of another game came to, in words: the same on one phone, at an online table and on the TV. */
import type { ReactNode } from "react";
import type { Play } from "../../../data/kingKit";
import type { Lang } from "../../../i18n";
import { due } from "../../../shared/kingPlay";
import type { KingPlayed } from "../../../shared/protocol";

export type Outcome = {
  /** the line at the top, and what it means for them */
  say: ReactNode;
  hint: ReactNode;
  /** who now has to do what the order says (nobody: it's settled) */
  owes: string[];
  /** who's glad of it: they cheer (the court's own Show, stage.ts) */
  glad: string[];
};

export function outcome({ play, over, called, king, all, lang, custom, name, me }: { play: Play; over: KingPlayed; /** the ones the order called, in order */ called: readonly string[]; king: string | null; all?: boolean; lang: Lang; custom: boolean; /** a few people by name, as this screen writes names */ name: (ids: readonly string[]) => ReactNode; /** this phone's own */ me?: string }): Outcome {
  const zh = lang === "zh";
  const { pays, king: kings, todo } = due(play, over);
  const lone = (ids: readonly string[]) => (ids.length === 1 && ids[0] !== me ? "s" : "");
  if (over.off) return { say: zh ? "这一出不算" : "That one doesn't count", hint: zh ? "再来一次，或者下一轮" : "Go again, or on to the next round", owes: [], glad: [] };

  const owes = !todo ? [] : play.then === "win" ? called.slice(0, 1) : play.then === "any" ? [...new Set(called)] : over.lose;
  const cost = (n: 1 | 2 | undefined) => (custom ? { zh: "受罚", en: "pay up" } : n === 2 ? { zh: "喝两口", en: "two sips" } : { zh: "喝一口", en: "a sip" });
  /** who pays, in a line: 小美 喝两口 */
  const bill = (ids: readonly string[], n: 1 | 2 | undefined): ReactNode =>
    ids.length > 3 ? (
      zh ? `${ids.length} 个人${cost(n).zh}` : `${ids.length} of you: ${cost(n).en}`
    ) : zh ? (
      <>
        {name(ids)} {cost(n).zh}
      </>
    ) : (
      <>
        {name(ids)}: {cost(n).en}
      </>
    );
  const owed: ReactNode = pays.length ? (
    bill(pays, play.pay)
  ) : kings && king ? (
    bill([king], play.king)
  ) : owes.length ? (
    owes.length > 3 ? (
      zh ? "没抢到的，照圣旨办" : "Everyone who got none: do as it says"
    ) : zh ? (
      <>{name(owes)}，照圣旨办</>
    ) : (
      <>{name(owes)}, do as it says</>
    )
  ) : null;

  if (play.game === "draw") {
    const [first] = over.win;
    if (first)
      return {
        say: zh ? "猜中了！" : "They got it!",
        // (who got it first may be what the order turns on: 谁先猜中，就亲谁一下)
        hint: owes.length ? zh ? <>{name([first])} 最先猜出来，照圣旨办</> : <>{name([first])} got it first. Now do as it says</> : (owed ?? (zh ? <>{name([first])} 最先猜出来，没人受罚</> : <>{name([first])} got it first. Nobody pays</>)),
        owes: [...owes],
        glad: [...new Set([...over.win, ...called])],
      };
    return { say: play.only && called[1] && called[1] !== called[0] ? (zh ? <>{name([called[1]])} 没猜中！</> : <>{name([called[1]])} missed it!</>) : zh ? "没人猜中！" : "Nobody got it!", hint: owed, owes: [...owes], glad: [] };
  }

  const alone = called.length === 1 && !all;
  if (alone) {
    if (over.win.length) return { say: zh ? "过关！" : "Through!", hint: owed ?? (zh ? "三首猜对两首以上，算他过关" : "Two or more out of three. Off the hook"), owes: [...owes], glad: [...over.win] };
    return { say: zh ? "没过关！" : "Not this time!", hint: owed, owes: [...owes], glad: [] };
  }
  if (!over.win.length) return { say: zh ? "一首都没人抢到！" : "Not a single song!", hint: owed ?? (zh ? "都没赢，谁也不用做" : "Nobody won, so nobody owes anything"), owes: [], glad: [] };
  if (all)
    return {
      say: !over.lose.length ? (zh ? "人人都抢到了！" : "Everyone got one!") : over.win.length > 3 ? (zh ? `${over.win.length} 个人抢到了！` : `${over.win.length} of you got one!`) : zh ? <>{name(over.win)} 抢到了！</> : <>{name(over.win)} got one!</>,
      hint: over.lose.length ? owed : zh ? "没人受罚" : "Nobody pays",
      owes: [...owes],
      glad: [...over.win],
    };
  if (!over.lose.length) return { say: zh ? "平手！" : "Dead heat!", hint: zh ? "谁也不用认输" : "Nobody lost, so nobody owes anything", owes: [], glad: [...over.win] };
  return { say: over.win.length > 1 ? (zh ? <>{name(over.win)} 并列第一！</> : <>{name(over.win)} tie for first!</>) : zh ? <>{name(over.win)} 赢了！</> : <>{name(over.win)} win{lone(over.win)}!</>, hint: owed, owes: [...owes], glad: [...over.win] };
}
