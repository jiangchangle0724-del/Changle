/** 顶住了 in words. Each language says it its own way. */
import type { Lang, T } from "../../i18n";
import type { End, Glass, Pose, Side } from "../../shared/topoff/rules";

export const SIDE: Record<Side, T> = { pink: { zh: "西柚队", en: "Grapefruit" }, mint: { zh: "薄荷队", en: "Mint" } };
export const sideName = (s: Side, zh: boolean) => SIDE[s][zh ? "zh" : "en"];
/** the colour of a team, wherever it is seen */
export const SIDE_COLOR: Record<Side, string> = { pink: "var(--gel-pink)", mint: "var(--gel-mint)" };
export const GLASS: Record<Glass, T> = { small: { zh: "小杯", en: "Small" }, large: { zh: "大杯", en: "Large" }, brim: { zh: "满杯", en: "Brimful" } };
export const POSE: Record<Pose, T> = { lie: { zh: "躺着起", en: "From the floor" }, sit: { zh: "坐着起", en: "From a chair" } };

/** One look before anybody lies down. */
export const safety = (pose: Pose, pillow: boolean): T[] => [
  pose === "lie" ? { zh: "地上铺垫子，走的路清空，旁边站一个人护着", en: "Mat on the floor, path clear, one person walking alongside" } : { zh: "椅子放稳，周围清空，旁边站一个人护着", en: "A chair that won't slide, clear space, one person standing by" },
  pillow ? { zh: "怀里抱个枕头，手机掉下来有东西接", en: "Hug a pillow. If the phone goes, it lands on something soft" } : { zh: "手机戴好壳。掉了自己负责", en: "Keep the case on. If it falls, that's on you" },
  pose === "lie" ? { zh: "腰或脖子不舒服、怀孕、喝多了：别躺着起，选「坐着起」或当裁判", en: "Bad back or neck, pregnant, or a few drinks in? Start from a chair, or referee" } : { zh: "脖子不舒服、喝多了：当裁判", en: "Sore neck, or a few drinks in? Referee this one" },
];

/** What to do, a step at a time, for whoever is up. */
export const steps = (pose: Pose, zh: boolean): string[] =>
  pose === "lie"
    ? zh
      ? ["躺到垫子上，手机屏幕朝上，平放在额头", "手拿开。放稳了手机会数三下，喊「起！」", "起身，仰着头走到终点，手碰到桌子再拿下来"]
      : ["Lie on the mat. Phone flat on your forehead, screen up", "Hands off. Once it's steady it counts three and says Up!", "Get up, walk face to the ceiling, touch the table, then take it down"]
    : zh
      ? ["坐好，仰头，手机屏幕朝上，平放在额头", "手拿开。放稳了手机会数三下，喊「起！」", "站直，原地转一圈，手碰到椅背再拿下来"]
      : ["Sit, head back, phone flat on your forehead, screen up", "Hands off. Once it's steady it counts three and says Up!", "Stand up straight, turn once on the spot, touch the chair, then take it down"];

export const END: Record<Exclude<End, "home">, { title: T; line: T }> = {
  drop: { title: { zh: "掉了！", en: "Down it went!" }, line: { zh: "这杯没了", en: "Nothing for the tub" } },
  hand: { title: { zh: "上手了！", en: "Hands!" }, line: { zh: "扶了就不算", en: "Holding it doesn't count" } },
  dry: { title: { zh: "洒光了！", en: "Bone dry!" }, line: { zh: "一滴没剩", en: "Not a drop left" } },
  late: { title: { zh: "时间到！", en: "Too slow!" }, line: { zh: "没走到，不算", en: "Never made it to the table" } },
  away: { title: { zh: "人不见了", en: "Gone" }, line: { zh: "手机离开了游戏", en: "The phone left the game" } },
};
/** Got there: how well, in a word. */
export const homeTitle = (share: number): T =>
  share >= 0.9 ? { zh: "几乎没洒！", en: "Barely a drop!" } : share >= 0.6 ? { zh: "送到了！", en: "Delivered!" } : share >= 0.3 ? { zh: "洒了一路", en: "Left a trail" } : { zh: "就剩一口", en: "One sip left" };

export const rulesText = (lang: Lang, custom: boolean): string[] =>
  lang === "zh"
    ? [
        "手机就是一杯满满的饮料。躺在垫子上，把它平放在额头，不用手扶，站起来，走到终点，剩下的倒进自己队的桶。",
        "放稳以后手机数三下，喊「起！」。那一刻的角度就是水平。歪了就洒，越歪洒得越快；走路的小颠簸不算，猛晃会溅出来。",
        "你看着天花板，所以全靠听：滴水声越急越危险，最后 10 秒有倒数。",
        "到了终点，手先碰桌子，再拿下手机点「到了」，把手机一斜，倒进桶里。拿手机的那一下不算洒。",
        "这几种这一趟算 0：手机掉了、用手扶、洒光、超时。手指碰到屏幕会先提醒一次。旁边的人看见扶了，可以点「扶了」。",
        `两队轮着来。人少的队有人多跑一趟，次数一样。桶里多的队赢，另一队${custom ? "全队受罚" : "一人一口"}。`,
        "一个人也能玩：看看自己一趟最多能送到多少。",
      ]
    : [
        "Your phone is a very full glass. Lie on the mat, lay it flat on your forehead and get up without touching it. Whatever is left at the finish goes in your team's tub.",
        "Once it's steady the phone counts three and says Up! However it lay then is level. Lean and it runs, faster the further you lean. Footsteps are fine. A real jolt splashes.",
        "You're looking at the ceiling, so listen: the quicker the drips, the worse it is. The last ten seconds tick.",
        "At the finish, touch the table first, then take the phone down, tap Made it and tip it over the tub. Taking it down costs you nothing.",
        "Drop it, hold it, empty it or run out of time and that trip is worth nothing. A finger on the screen gets one warning. Anyone who sees a hand can call it.",
        `Teams take turns, and a smaller team sends someone twice. The fuller tub wins; the other team ${custom ? "takes the penalty" : "takes a sip each"}.`,
        "On your own? See how much you can get there in one go.",
      ];
export const mlSay = (ml: number) => `${ml} ml`;
