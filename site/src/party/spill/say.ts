/** 端稳了 in words. Each language says it its own way. */
import type { Lang, T } from "../../i18n";
import type { Gear } from "../../shared/spill/rules";
import type { SensorStatus } from "../sensors";

export const GEARS: Record<Gear, { name: T; line: T }> = {
  slow: { name: { zh: "小火", en: "Simmer" }, line: { zh: "动一点就洒，别动", en: "One jolt spills it. Hold still" } },
  fast: { name: { zh: "大火", en: "Boil" }, line: { zh: "快走，去碰别人的手", en: "Move! Go for their hands" } },
};

export const SAFE: T[] = [
  { zh: "先清出一块空地，手机握紧", en: "Clear some floor. Grip your phone" },
  { zh: "只碰手和小臂，不推人、不跑、不上楼梯", en: "Hands and forearms only. No pushing, no running, no stairs" },
];
export const TIPSY: T = { zh: "喝多了就坐下来玩「传碗」", en: "Had a few? Sit down and pass the bowl instead" };

export const rulesText = (lang: Lang, custom: boolean): string[] =>
  lang === "zh"
    ? [
        "手机就是一碗快满出来的汤。平放在掌心，屏幕朝上，最后一个没洒的赢。",
        "小火的时候音乐很慢，动一点就洒。大火的时候音乐变快，可以快走，可以伸手去碰别人的手和小臂。换火之前半秒有提示音，屏幕颜色也会变。",
        "手机竖起来、翻过去，汤也会倒掉。玩到后面碗越来越满，越来越容易洒。",
        "洒了的人有一次「上菜啦」：按一下，全场的汤一起晃，吓他们一跳。它不影响判定。",
        `三局两胜。没人先赢两局，就看总分：你撑过几个人，就得几分。第一个洒的${custom ? "受罚" : "喝一口"}。`,
        "6 个人以上可以分两队，一队全洒就输。",
        "只有一部手机就玩「传碗」：围着桌子传，音乐停的时候在谁手里，或者在谁手里洒了，就是谁。",
        "锁屏、切走、断线，有 5 秒回来，回不来就算洒。",
      ]
    : [
        "Your phone is a bowl of soup, full to the brim. Lay it flat on your palm, screen up. The last bowl with soup in it wins.",
        "On Simmer the music creeps, and one jolt spills it. On Boil it races: walk fast, reach out, go for hands and forearms. A chime comes half a second before the change, and the screen changes color.",
        "Stand the phone up or turn it over and the soup pours out. Bowls get fuller as the round goes on.",
        "Spilled? You get one Order up!: tap it and everyone's soup lurches. It only looks and sounds bad. It never counts.",
        `Best of three. If nobody wins two, points decide: one for each person you outlast. First to spill ${custom ? "takes the penalty" : "takes a sip"}.`,
        "Six or more can split into two teams. A team with every bowl empty loses.",
        "Only one phone? Pass the Bowl: send it round the table. If the music stops on you, or it spills on you, it's you.",
        "Locked your phone, switched away, lost the signal? You have 5 seconds to come back, or it counts as a spill.",
      ];

const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
const IPHONE = /iPhone|iPad|iPod/.test(ua);
export const WECHAT = /MicroMessenger/i.test(ua);

/** Why this phone can't be a bowl, and what to do about it, a step at a time (null when it can). */
export function sensorTrouble(status: SensorStatus, zh: boolean, /** the button that asks */ press = zh ? "端起来" : "Pick it up"): { title: string; steps: string[]; /** where to press, drawn (Parts.tsx) */ shows: "menu" | "allow" | "site" | null } | null {
  if (status !== "denied" && status !== "none") return null;
  if (WECHAT)
    return {
      shows: "menu",
      title: zh ? "微信里感应不到手机在动" : "WeChat won't let the phone feel itself move",
      steps: zh ? ["点右上角的 ···", IPHONE ? "选「在 Safari 中打开」" : "选「在浏览器打开」", `到了那边再点「${press}」`] : ["Tap ··· at the top right", IPHONE ? "Choose Open in Safari" : "Choose Open in Browser", `Tap ${press} there`],
    };
  if (status === "denied")
    return {
      shows: IPHONE ? "allow" : "site",
      title: zh ? "没拿到动作感应的权限" : "Motion access is off",
      steps: IPHONE
        ? zh
          ? ["把 Safari 整个关掉，再打开这个页面", `点「${press}」`, "弹出来的框里选「允许」"]
          : ["Close Safari completely and open this page again", `Tap ${press}`, "Choose Allow when it asks"]
        : zh
          ? ["点地址栏左边的图标，打开网站设置", "把「动作传感器」改成允许", `刷新页面，再点「${press}」`]
          : ["Tap the icon left of the address, then site settings", "Set Motion sensors to Allow", `Reload, then tap ${press}`],
    };
  return {
    shows: null,
    title: zh ? "这里感应不到动作" : "No motion sensor here",
    steps: zh ? ["用手机打开，Safari 或 Chrome 都行", "这一台可以当观众"] : ["Open it on a phone, in Safari or Chrome", "This one can watch"],
  };
}

export const seconds = (ms: number, zh: boolean) => (zh ? `${(ms / 1000).toFixed(1)} 秒` : `${(ms / 1000).toFixed(1)}s`);
