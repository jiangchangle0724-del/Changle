import type { Lang } from "../../i18n";
import { SHOT_POSES } from "../../shared/shot/poses";

/** 追着镜头跑's words (docs/briefs/shot.md): each language its own. */
export const SQUADS = [
  { zh: "红队", en: "Red", gel: "coral" },
  { zh: "蓝队", en: "Blue", gel: "cyan" },
  { zh: "黄队", en: "Yellow", gel: "lemon" },
  { zh: "绿队", en: "Green", gel: "mint" },
] as const;
export const squadName = (i: number, zh: boolean) => SQUADS[i % 4][zh ? "zh" : "en"];
export const squadGel = (i: number) => `var(--gel-${SQUADS[i % 4].gel})`;
export const poseSay = (i: number, zh: boolean) => SHOT_POSES[i]?.[zh ? "zh" : "en"] ?? "";

export const PRIVATE = {
  zh: "照片只在这部手机里，不上传。关掉页面就没了，想留就自己存。",
  en: "Photos stay on this phone. Close the page and they're gone, unless you save them.",
};
export const SAFE = {
  zh: ["先把地上清空", "只横着走，不倒退", "离楼梯和桌角远一点"],
  en: ["Clear the floor first", "Go sideways, never backwards", "Keep away from stairs and table corners"],
};

export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        "分 2 到 4 队，每队 2 到 5 人。轮到一队，别的队给他们每个人排好位置，挑一个动作。",
        "这一队有 10 秒记住。然后对手派一个人拿着手机，屏幕朝他们，20 秒里左右上下地走。全队跟着跑，动作不能散。",
        "手机自己挑时候拍，不倒数，一共三张。晃得太快它不拍，站着不动它会催。",
        "每张照片：入镜 1 分，动作也对再加 1 分，全队都入镜又都对，再加 3 分。拿不准的，大家看照片定。",
        `每队拍完比总分，人数不一样就比得分率。最低的队${custom ? "全队受罚" : "一人一口"}。`,
        "先清空地上。只横着走，不倒退，离楼梯远一点。地方小就开「原地版」：人不走，只有镜头转。",
        "照片只在拍照的那部手机里，不上传。",
      ]
    : [
        "Two to four squads of two to five. When a squad is up, the others put them in a line and give each of them a pose.",
        "The squad has 10 seconds to learn it. Then one of the others carries the phone around for 20, screen towards them, and the whole squad has to stay in the picture without dropping their poses.",
        "The phone takes three photos whenever it likes, with no countdown. Whip it round and it won't shoot; stand still and it complains.",
        "In each photo you get a point for being in it and one more for the right pose. Everybody in and everybody right is worth three extra. If the phone can't tell, look at the photo and decide.",
        `Highest total wins; squads of different sizes are compared by the share of points they got. The lowest squad ${custom ? "takes the penalty" : "takes a sip each"}.`,
        "Clear the floor first. Go sideways, never backwards, and stay away from stairs. Not much room? Turn on On the spot: nobody walks, only the camera turns.",
        "Photos stay on the phone that took them.",
      ];
}
