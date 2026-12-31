import type { Lang } from "../../i18n";
import { SHOT_POSES } from "../../shared/shot/poses";
import { all, type Pic } from "../../shared/shot/rules";
import type { Spoken } from "./voice";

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
  zh: "先清空地上。只横着走，不倒退，离楼梯和桌角远一点",
  en: "Clear the floor first. Go sideways, never backwards, and keep away from stairs and table corners",
};

/* ------------------------------------------------------------------ who does what, now */
/*
 * Steve, 2026-12-26, with the old line-up screen in front of him: 「有点难理解这个游戏怎么玩，能不能告诉各个玩家具体他们要怎么玩」,
 * and why the squad that is up mayn't look. So every screen says it to whoever it is for: the squad that is up, the
 * ones who pick for them, and whoever holds the phone (who can't see its screen once it is turned round: they are
 * told everything before that).
 */
/** Everybody who isn't up: the other squad by name, or all of them. */
export const othersSay = (up: number, squads: number, zh: boolean) => (squads === 2 ? squadName(1 - up, zh) : zh ? "别的队" : "Everyone else");
/** (beside what they do, where there's little room) */
export const othersTag = (up: number, squads: number, zh: boolean) => (squads === 2 || zh ? othersSay(up, squads, zh) : "The rest");
export const othersGel = (up: number, squads: number) => (squads === 2 ? squadGel(1 - up) : "var(--color-text-2)");

/** Before the first turn: what each squad does in it. The first one runs, the next one has the phone, the rest help. (Two side by side on a phone: a line each.) */
export function firstJob(squad: number, still: boolean, zh: boolean): { title: string; does: string[] } {
  if (squad === 0)
    return zh
      ? { title: "先追", does: ["先背过身去", "10 秒记住动作", still ? "站着别动，别散" : "摆着动作追镜头"] }
      : { title: "runs first", does: ["Turn your backs", "10 seconds to learn it", still ? "Hold it, stay put" : "Hold it and chase"] };
  if (squad === 1)
    return zh
      ? { title: "先拿手机", does: ["给他们挑动作", "把屏幕给他们看", still ? "站着，慢慢转手机" : "拿着手机横着走"] }
      : { title: "films first", does: ["Pick their poses", "Show them the screen", still ? "Slowly turn the phone" : "Walk off sideways"] };
  return zh ? { title: "先帮忙", does: ["一起挑动作", "很快轮到你们"] } : { title: "helps first", does: ["Help pick the poses", "You're up soon"] };
}
export const FIRST_NOTE = {
  zh: "手机随时拍 3 张，看照片算分，再换过来",
  en: "The phone takes 3 photos without warning. Add up the points, then swap",
};
/** (nobody has put in a name: people are their seats' numbers) */
export const SEATS_NOTE = {
  zh: "不知道自己几号？从拿手机的人往左数",
  en: "Which seat are you? Count left from whoever has the phone",
};

/** While the poses are being picked: why the squad that is up looks away. */
export const LOOK_AWAY = {
  zh: "背过身去，先别看。等下只给 10 秒记，现在看就太容易了",
  en: "Turn round, no peeking. You'll get 10 seconds to learn it, and looking now makes it too easy",
};
export const HOW_TO_PICK = {
  zh: "点小人换动作，点箭头换左右",
  en: "Tap a figure to change the pose. The arrows swap places",
};
/** What there is to hear when it starts: the voice (voice.ts), only the music, or nothing. */
export type Cue = "voice" | "music" | null;
/** Whoever holds the phone, before they turn it round. (The voice calls the squad round itself, so it had better be heard.) */
export function holdSteps(team: string, still: boolean, cue: Cue, zh: boolean): string[] {
  return zh
    ? [
        cue === "voice" ? `声音开大，屏幕朝着${team}` : `屏幕朝着${team}，喊他们转过来`,
        `先别动，让${team}记 10 秒`,
        `${cue === "voice" ? "听到「开拍」" : cue ? "音乐一响" : "他们记完"}${still ? "，人别走，手机慢慢左右转" : "就走：慢慢横着走，也能举高、放低"}`,
      ]
    : [
        cue === "voice" ? `Volume up, screen facing ${team}` : `Point the screen at ${team} and tell them to turn round`,
        `Stand still. ${team} gets 10 seconds to learn it`,
        `${cue === "voice" ? "When you hear “Action!”" : cue ? "When the music starts" : "When they've got it"}, ${still ? "stay put and slowly turn the phone from side to side" : "move: slowly sideways, up and down too"}`,
      ];
}
export const holdNote = (still: boolean, cue: Cue, zh: boolean) =>
  zh
    ? `想办法让他们出画。${still ? "转" : "走"}太快它不拍${cue ? `，${still ? "停着不转" : "站着不动"}它会${cue === "voice" ? "喊你" : "嘀嘀催你"}` : ""}`
    : `Try to lose them. Too fast and it won't shoot${cue ? `, ${still ? "stop turning" : "stand still"} and it ${cue === "voice" ? "tells you off" : "beeps at you"}` : ""}`;
/** The squad that is up, with the poses in front of them: what comes next. */
export const nextSay = (still: boolean, zh: boolean) =>
  still
    ? zh ? "等下镜头会转，人别动，动作别散" : "Next the camera starts turning. Stay put and hold it"
    : zh ? "等下镜头会走。摆着动作跟上，别出画" : "Next the camera walks off. Hold your pose, keep up, stay in the picture";
/** The same squad, each on a phone of their own, while the others pick. */
export function waitSteps(still: boolean, zh: boolean): string[] {
  return zh
    ? ["看清自己站哪、摆什么，10 秒记住", still ? "放下手机，摆好站着，20 秒别动" : "放下手机，摆着动作追 20 秒", "它随时拍，一共 3 张。人在画面里、动作没散，就有分"]
    : ["See where you stand and what to do. You get 10 seconds", still ? "Put this down, take your pose and hold it for 20 seconds" : "Put this down, hold the pose and run after the camera for 20 seconds", "It takes 3 photos without warning. Be in them, pose and all, and you score"];
}
/** Somebody's place in the line, as the picture shows it. */
export function placeSay(i: number, n: number, zh: boolean): string {
  const last = n - 1;
  if (n > 2 && i * 2 === last) return zh ? "中间" : "in the middle";
  const left = i * 2 < last;
  const k = left ? i : last - i;
  if (k === 0) return zh ? (n < 4 ? (left ? "左边" : "右边") : left ? "最左边" : "最右边") : n < 4 ? (left ? "on the left" : "on the right") : left ? "on the far left" : "on the far right";
  return zh ? `${left ? "左" : "右"}边第 ${k + 1} 个` : `second from the ${left ? "left" : "right"}`;
}
/** What it says of the three pictures once it has looked at them, only what is certain; null: people have to look. */
export function remark(pics: readonly Pic[]): Spoken | null {
  const every = pics.flat();
  if (every.every((m) => !m.sure)) return null;
  if (every.every((m) => !m.seen)) return "none";
  if (every.every((m) => m.seen && m.ok && m.sure)) return "all";
  // (a picture nothing is known of counts as right until people have looked: it is no reason to cheer)
  if (pics.some((p) => all(p) && p.some((m) => m.sure))) return "full";
  if (every.some((m) => !m.seen)) return "some";
  return every.some((m) => !m.ok) ? "poses" : null;
}
/** Between two turns: who does what in the one that comes. */
export const nextTurnSay = (up: number, squads: number, zh: boolean) =>
  zh ? `下一轮：${squadName(up, true)}追，${othersSay(up, squads, true)}拿手机` : `Next: ${squadName(up, false)} runs, ${squads === 2 ? `${squadName(1 - up, false)} films` : "the others film"}`;
export const POINTS_NOTE = {
  zh: "入镜 1 分，动作对再加 1 分，全队都对再加 3 分",
  en: "1 point for being in it, 1 more for the pose, 3 more if you all got both",
};

/** The rules, to read in one go: what the two sides do comes first. */
export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        "分 2 到 4 队，每队 2 到 5 人。一队摆动作追镜头，别的队挑动作、拿手机，拍完就换。",
        "轮到你们追：先背过身去。动作亮出来只给 10 秒记，提前看就太容易了。然后摆着动作跟着镜头跑 20 秒，人别出画，动作别散。",
        "轮到你们拿手机：给对面每人挑一个动作，排好左右。派一个人拿手机，屏幕一直朝着他们，先站 10 秒让他们记，再慢慢横着走，也能举高、放低，想办法让他们出画。走太快它不拍，站着不动它会喊，声音开大一点。",
        "手机自己挑时候拍，不倒数，一共三张。",
        "每张照片：入镜 1 分，动作也对再加 1 分，全队都入镜又都对，再加 3 分。拿不准的，大家看照片定。",
        `每队拍完比总分，人数不一样就比得分率。最低的队${custom ? "全队受罚" : "一人一口"}。`,
        "先清空地上。只横着走，不倒退，离楼梯远一点。地方小就开「原地版」：人不走，只有镜头转。",
        "照片只在拍照的那部手机里，不上传。",
      ]
    : [
        "Two to four squads of two to five. One squad holds poses and chases the camera. The others pick the poses and carry the phone. Then you swap.",
        "When it's your turn to run: turn round first. You get 10 seconds to learn your poses, and peeking makes it too easy. Then hold them and chase the camera for 20 seconds. Stay in the picture and keep your pose.",
        "When it's your turn to film: pick a pose for each of them and put them in order. One of you holds the phone, screen towards them the whole time. Stand still for 10 seconds while they learn it, then walk sideways, slowly, up and down too, and try to lose them. Too fast and it won't shoot. Stand still and it complains, out loud: turn the volume up.",
        "The phone takes three photos whenever it likes, with no countdown.",
        "In each photo you get a point for being in it and one more for the right pose. Everybody in and everybody right is worth three extra. If the phone can't tell, look at the photo and decide.",
        `Highest total wins; squads of different sizes are compared by the share of points they got. The lowest squad ${custom ? "takes the penalty" : "takes a sip each"}.`,
        "Clear the floor first. Go sideways, never backwards, and stay away from stairs. Not much room? Turn on On the spot: nobody walks, only the camera turns.",
        "Photos stay on the phone that took them.",
      ];
}
