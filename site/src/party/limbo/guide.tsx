import type { ReactNode } from "react";
import { WALK_STEPS, type LimboMode } from "../../shared/engine/games/limbo";
import type { LimboBar, LimboKind } from "../../shared/protocol";
import { useStore } from "../../store";
import { FALL_DEG, STAND_FREE, fallLine } from "./measure";

/**
 * 林波舞 in words, as few as will do: the ways to play, how each goes in three pictures, what one bar
 * asks for, and (on the rules page, for whoever opens it) the whole of it.
 */

/** Every way to play, as the pickers name them; one phone adds a real bar. */
export type LimboPick = LimboMode | "bar";
const NAMES: Record<LimboPick, [zh: string, en: string]> = {
  classic: ["经典", "Classic"],
  steady: ["稳住", "Hold steady"],
  moving: ["跟着动的杆", "Moving bar"],
  tilt: ["歪着过", "Tilt through"],
  walk: ["走过去", "Walk under"],
  party: ["派对", "Party"],
  blind: ["盲仰", "Blind lean"],
  bar: ["真杆子", "Real bar"],
};
export const modeName = (m: LimboPick, zh: boolean) => NAMES[m][zh ? 0 : 1];
/** ...and what each is about, in as many words as fit on a line (Modes.tsx). */
const SAYS: Record<LimboPick, [zh: string, en: string]> = {
  classic: ["仰到横杆，撑一秒就过", "Lean to the bar, hold a second"],
  steady: ["仰到横杆，一动不动撑住", "Lean to the bar, then don't move"],
  moving: ["横杆上下浮动，跟住它", "The bar floats up and down: follow it"],
  tilt: ["往后仰，还要往边上歪", "Lean back, and to one side"],
  walk: ["最难：仰着走四步，真钻过去", "The hard one: four steps, bent back"],
  party: ["每一杆换一种玩法", "Another twist every bar"],
  blind: ["看不到角度，全凭感觉", "No numbers: go by feel"],
  bar: ["拉根杆子，手机放音乐记分", "Your own stick; the phone keeps score"],
};
export const modeSays = (m: LimboPick, zh: boolean) => SAYS[m][zh ? 0 : 1];

// ---------------------------------------------------------------- three pictures

/** Little drawings in one line weight: a phone on a chest, a body going back, and what comes of it. */
const art = (d: ReactNode) => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    {d}
  </svg>
);
const HEAD = (x: number, y: number) => <circle cx={x} cy={y} r="4.4" className="is-solid" />;
const PIC = {
  chest: art(
    <>
      {HEAD(20, 8)}
      <path d="M11 36V23a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v13" />
      <rect x="15.6" y="20" width="8.8" height="13" rx="2" className="is-lit" />
    </>,
  ),
  lean: art(
    <>
      {HEAD(33, 13)}
      <path d="M28.5 16.5 17 25l-7-1M17 25l-5 11" />
      <path d="M12 6c5-2.6 10-2.4 14 .2M22.6 2.6l3.6 3.7-4.6 2" className="is-lit" />
    </>,
  ),
  hold: art(
    <>
      <path d="M4 12h32" className="is-lit" />
      <path d="M4 7v29M36 7v29" className="is-thin" />
      {HEAD(28.6, 21.5)}
      <path d="M24 23.5 15 28l-5-1M15 28l-2 8" />
    </>,
  ),
  still: art(
    <>
      {HEAD(20, 9)}
      <path d="M20 14v11M20 25l-5 11M20 25l5 11M20 17l-7 4M20 17l7 4" />
      <path d="M7 6v10M33 6v10" className="is-lit" />
    </>,
  ),
  wave: art(
    <>
      <path d="M4 15c5.300-7 10.700-7 16 0s10.700 7 16 0" className="is-lit" />
      {HEAD(28, 27)}
      <path d="M23.600 28.500 15 31l-5-1.500M15 31l-2 6" />
    </>,
  ),
  tilt: art(
    <>
      <path d="M4 9 36 17" className="is-lit" />
      {HEAD(25, 19)}
      <path d="M22.500 23 17 31M17 31l-5 6M17 31l5 6M21 25l-8-1M21 25l7 5" />
    </>,
  ),
  walk: art(
    <>
      <path d="M4 8h32" className="is-lit" />
      {HEAD(29.5, 17)}
      <path d="M25 19.500 16.500 23M16.500 23 9.500 21l-2 9M16.500 23l-1.500 4.500 3.500 4" />
      <path d="M27 36.500H12M16 33l-4 3.500 4 3" className="is-lit" />
    </>,
  ),
  dice: art(
    <>
      <rect x="7" y="7" width="26" height="26" rx="6" />
      <circle cx="14.500" cy="14.500" r="2.400" className="is-dot" />
      <circle cx="25.500" cy="25.500" r="2.400" className="is-dot" />
      <circle cx="20" cy="20" r="2.400" className="is-dot" />
    </>,
  ),
  eye: art(
    <>
      <path d="M5 21c4-6.500 9-9.500 15-9.500S31 14.500 35 21M10 26l-3 4M17 28.500l-1 5M24 28.500l1 5M31 26l3 4" />
    </>,
  ),
  target: art(
    <>
      <circle cx="20" cy="20" r="14" />
      <circle cx="20" cy="20" r="7.500" />
      <circle cx="20" cy="20" r="2.600" className="is-dot" />
    </>,
  ),
  rope: art(
    <>
      {HEAD(6.500, 12)}
      {HEAD(33.500, 12)}
      <path d="M6.500 17v19M33.500 17v19" />
      <path d="M7 22c8 3.500 18 3.500 26 0" className="is-lit" />
    </>,
  ),
  judge: art(
    <>
      <path d="M8 21l8 8L33 11" className="is-lit" />
    </>,
  ),
  out: art(
    <>
      <path d="M12 6h16l-2.500 28h-11z" />
      <path d="M13 17h14" className="is-lit" />
    </>,
  ),
};
type Pic = keyof typeof PIC;
/** The one drawing that says most about each way to play. */
export const MODE_PICS: Record<LimboPick, ReactNode> = { classic: PIC.lean, steady: PIC.still, moving: PIC.wave, tilt: PIC.tilt, walk: PIC.walk, party: PIC.dice, blind: PIC.eye, bar: PIC.rope };
type Step = [Pic, zh: string, en: string];
const STEPS: Record<LimboPick, [Step, Step, Step]> = {
  classic: [["chest", "手机贴胸口", "Phone on chest"], ["lean", "往后仰", "Lean back"], ["hold", "撑一秒就过", "Hold one second"]],
  steady: [["chest", "手机贴胸口", "Phone on chest"], ["lean", "往后仰", "Lean back"], ["still", "一动不动", "Don't move"]],
  moving: [["chest", "手机贴胸口", "Phone on chest"], ["wave", "跟着杆起落", "Follow the bar"], ["hold", "跟住不丢", "Don't lose it"]],
  tilt: [["chest", "手机贴胸口", "Phone on chest"], ["tilt", "边仰边歪", "Lean and tilt"], ["hold", "撑一秒就过", "Hold one second"]],
  walk: [["chest", "手机贴胸口", "Phone on chest"], ["lean", "仰到横杆", "Lean to the bar"], ["walk", "仰着走四步", "Walk four steps"]],
  party: [["chest", "手机贴胸口", "Phone on chest"], ["dice", "每杆换玩法", "A new twist each bar"], ["hold", "照着做就过", "Do it to pass"]],
  blind: [["chest", "手机贴胸口", "Phone on chest"], ["eye", "凭感觉仰", "Go by feel"], ["target", "最不准的出局", "Furthest off is out"]],
  bar: [["rope", "两人拉根绳", "Two hold a rope"], ["hold", "轮流钻过去", "Take turns under"], ["judge", "点谁过了", "Tap who made it"]],
};

/** How it goes: three pictures with a few words each, whichever way it's played. */
export function HowTo({ mode }: { mode: LimboPick }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="lb-howto">
      <ol className="lb-how" key={mode}>
        {STEPS[mode].map(([pic, a, b]) => (
          <li key={pic + a}>
            {PIC[pic]}
            <span>{zh ? a : b}</span>
          </li>
        ))}
      </ol>
      {/* (nobody goes walking backwards-bent into a coffee table) */}
      {mode === "walk" && <p className="lb-how-note">{zh ? "先空出两米，后面站个人护着" : "Clear two metres, with someone behind"}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- one bar

/** Seconds, to one decimal place when there is one (2, 2.5). */
const secs = (ms: number) => String(Math.round(ms / 100) / 10);

/** A bar's variant in a few words ("" for a classic bar, unless in party mode). */
export function barTag(bar: LimboBar, zh: boolean, party: boolean) {
  switch (bar.kind) {
    case "steady":
      return zh ? `稳住 ${secs(bar.hold)} 秒` : `Hold still ${secs(bar.hold)}s`;
    case "moving":
      return modeName("moving", zh);
    case "tilt":
      return zh ? `往${bar.side > 0 ? "右" : "左"}歪 ${Math.abs(bar.side)}°` : `Tilt ${bar.side > 0 ? "right" : "left"} ${Math.abs(bar.side)}°`;
    case "walk":
      return zh ? `仰着走 ${stepsOf(bar)} 步` : `${stepsOf(bar)} steps under`;
    default:
      return party ? modeName("classic", zh) : "";
  }
}

/** How many steps under this bar get somebody through. */
export const stepsOf = (bar: LimboBar) => bar.steps ?? WALK_STEPS;

/** What this bar asks for, in one line. */
export function barAsk(bar: LimboBar, angle: number, zh: boolean) {
  const line = fallLine(angle);
  const far = line === null || bar.kind === "moving" ? "" : zh ? `，别仰过 ${line}°` : `, not past ${line}°`;
  switch (bar.kind) {
    case "steady":
      return zh ? `往后仰到 ${angle}°，一动不动 ${secs(bar.hold)} 秒${far}` : `Lean back to ${angle}° and keep dead still for ${secs(bar.hold)}s${far}`;
    case "moving":
      return zh ? `横杆在 ${angle - bar.swing}° 到 ${angle}° 之间起落，跟住它` : `The bar floats between ${angle - bar.swing}° and ${angle}°: stay with it`;
    case "tilt":
      return zh ? `往后仰到 ${angle}°，再往${bar.side > 0 ? "右" : "左"}歪 ${Math.abs(bar.side)}°${far}` : `Lean back to ${angle}° and tilt ${bar.side > 0 ? "right" : "left"} ${Math.abs(bar.side)}°${far}`;
    case "walk":
      return zh ? `仰到 ${angle}°，再仰着往前走 ${stepsOf(bar)} 步，起来就碰杆` : `Lean back to ${angle}°, then walk ${stepsOf(bar)} steps: come up and you hit the bar`;
    default:
      return zh ? `往后仰到 ${angle}°，撑一秒${far}` : `Lean back to ${angle}° and hold a second${far}`;
  }
}

/** From a bar this deep on people do go over for real: somebody stands behind them (or something soft does). Sooner when they walk. */
const SPOT_DEG = 56;
const SPOT_WALK_DEG = 38;
/** Said instead of how to hold the phone, which everyone knows by then; null for a bar that isn't deep. */
export function spotLine(angle: number, alone: boolean, zh: boolean, kind: LimboKind = "classic") {
  if (kind === "walk") {
    if (angle < SPOT_WALK_DEG) return null;
    return alone ? (zh ? "前面空出两米，身后是床或沙发" : "Two metres clear ahead, a sofa behind") : zh ? "前面空两米，后面有人跟着护" : "Two metres clear ahead, someone behind";
  }
  if (angle < SPOT_DEG) return null;
  return alone ? (zh ? "身后放张床或沙发，再开始" : "Have a bed or a sofa behind you") : zh ? "后面站个人护着，再开始" : "Have someone stand behind you";
}

const zhNumber = (n: number) => "零一二三四五六七八九"[n] ?? String(n);

/** The variants and party mode, in a line each (the big screen's lobby). */
export function variantLine(m: LimboKind | "party", zh: boolean) {
  switch (m) {
    case "steady":
      return zh ? "仰到横杆的角度以后一动不动撑住，一晃就重来。每杆要撑得更久。" : "Reach the bar's angle, then hold dead still. Any wobble starts the hold again, and each bar is longer.";
    case "moving":
      return zh ? "横杆上下浮动，跟着它仰下去又回来。跟丢超过 3 秒就出局。" : "The bar floats up and down: follow it down and back up. Lose it for over three seconds and you're out.";
    case "tilt":
      return zh ? "往后仰的同时往左或往右歪到指定角度，每杆方向随机。" : "Lean back and tilt left or right to the angle shown. The side is random each bar.";
    case "walk":
      return zh ? `仰到横杆的角度以后，仰着往前走${zhNumber(WALK_STEPS)}步，手机数着。走完就过，半路起来就碰杆，出局。` : `Reach the bar's angle, then walk ${WALK_STEPS} steps bent back; the phone counts them. Come up on the way and you hit the bar.`;
    case "party":
      return zh ? "每杆随机一种：经典、稳住、跟着动的杆、歪着过。" : "Each bar is one of these at random: classic, hold steady, moving bar or tilt through.";
    default:
      return zh ? "往后仰到横杆的角度，坚持一秒多就过。" : "Lean back to the bar's angle and hold it for a second.";
  }
}

/** How to hold the phone: upright on the chest, screen out. That is the way the sensor reads a lean, and it means they don't see the screen: the coach (coach.ts) says what it shows. */
export const holdLine = (zh: boolean) => (zh ? "手机竖着贴在胸前，屏幕朝外，背面贴着胸口。" : "Phone upright on your chest, screen facing out, its back against you. ");

// ---------------------------------------------------------------- the rules page

/** What the coach's sounds mean. */
export const earRules = (zh: boolean) =>
  zh
    ? "手机在胸前自己看不见，靠听：两个音往下掉是再往后仰，往上走是回来一点，嗒嗒声是到位了，连着三下短响是再往旁边歪，撑住的时候嗡声往上升，升到头就过，低低一响是晃了。走过去的时候每走一步响一声，一声比一声高。屏幕是给大家看的：越接近横杆，水面越亮，到位了整个屏幕变亮，仰过头变红。盲仰什么都不提示。"
    : "You can't see the phone on your own chest, so you play by ear: two notes falling mean lean back more, rising mean come up a bit, a tick means you're there, three quick clicks mean tilt further, and while you hold, a hum climbs until you're through; a low buzz means you moved. Walking under, every step rings, each higher than the last. The screen is for everyone else: the water lights up as you near the bar, the whole screen when you're there, and red when you've gone too far. Blind lean says nothing.";

/** The two rules about the body the phone is on: too far is a fall, and standing straight is where a lean starts from. */
export function bodyRules(zh: boolean) {
  return zh
    ? `别仰过头：仰过横杆 ${FALL_DEG}° 以上还不回来，就算往后摔倒，出局（跟着动的杆没有这条，横杆低到 ${90 - FALL_DEG}° 以后也没有）。快到的时候手机会喊你回来一点。倒数的时候站直：手机会记下你站直时的读数，超过 ${STAND_FREE}° 的部分不算，胸口本来就斜的人起步不占便宜。`
    : `Don't overdo it: lean more than ${FALL_DEG}° past the bar and stay there, and you go over backwards and are out (a moving bar has no such line, nor does a bar at ${90 - FALL_DEG}° or deeper). The phone calls you back up as you get near. Stand straight during the count-in: the phone notes what it reads then, and anything over ${STAND_FREE}° doesn't count, so a sloping chest is no head start.`;
}

/** Looking after yourself. */
export const careRules = (zh: boolean) =>
  zh
    ? `先清出一块空地。横杆低到 ${SPOT_DEG}° 以后，仰的人后面要站个人护着；一个人练，就在床或沙发前面仰。走过去更容易摔：前面空出两米，地上别有水和杯子，${SPOT_WALK_DEG}° 起后面就要有人跟着走。腰背不舒服的、喝多了的，别硬仰。`
    : `Clear some floor first. From the ${SPOT_DEG}° bar on, have someone stand behind whoever leans; on your own, practise in front of a bed or a sofa. Walking under is easier to fall at: two clear metres ahead, nothing spilled or standing on the floor, and someone walking behind you from ${SPOT_WALK_DEG}° on. If your back complains or you've had a few, don't push it.`;

/** A bar two notches higher, for whoever wants it (ease.ts). */
export const easeRules = (zh: boolean, onePhone: boolean) =>
  zh
    ? `横杆高两格：给腰硬的、老人和小孩。开局前点一下${onePhone ? "他的小人" : "自己的小人"}打开，${onePhone ? "轮到他的时候横杆升高两格" : "你的横杆就总比别人高两格"}，每一杆都少仰一截。输赢照旧，比谁撑到最后；一杆谁都没过的时候，比谁离自己的横杆最近。盲仰${onePhone ? "和真杆子" : ""}没有这个。`
    : `Two notches up: for stiff backs, kids and grandparents. Tap ${onePhone ? "their figure" : "your own figure"} before the game and switch it on, and ${onePhone ? "the bar goes up two notches on their turn" : "your bar is always two notches higher than everyone else's"}, so every bar asks less. Winning is the same, the last one standing; when nobody gets under a bar, whoever came closest to their own takes it. Not in blind lean${onePhone ? " or with a real bar" : ""}.`;

/** The other ways to play, a paragraph each. */
export function modeRules(zh: boolean, drink: string, onePhone: boolean): string[] {
  const all = zh
    ? [
        "稳住：仰到位以后要一动不动撑住，一晃就重来，每杆要撑的时间更长。跟着动的杆：横杆上下浮动，要跟着它仰下去又回来，跟丢超过 3 秒就出局。歪着过：除了往后仰，还要往左或往右歪到指定角度，每杆方向随机。派对：每杆随机一种。",
        `走过去（最难）：先仰到横杆的角度，再仰着往前走 ${WALK_STEPS} 步，手机贴在胸口数着，走完就算钻过去了。走的时候身子会晃，比横杆高一点没关系，起来太多就碰杆，出局。手机只数步子，量不出你走了多远，原地踏步也算，所以请朋友盯着点。脚步太轻它可能数不到，踩实一点。`,
        `盲仰：每轮一个目标角度，看不到自己仰了多少，凭感觉仰到位，停住不动一秒半就锁定。离目标最远的出局${drink}。`,
      ]
    : [
        "Hold steady: reach the bar, then hold dead still. Any wobble starts the hold again, and each bar is a longer hold. Moving bar: the bar floats up and down; follow it down and back up, and lose it for over three seconds and you're out. Tilt through: lean back and also tilt left or right to the angle shown; the side is random each bar. Party: each bar is one of these or classic, at random.",
        `Walk under (the hard one): lean back to the bar's angle, then walk ${WALK_STEPS} steps bent over backwards. The phone on your chest counts them, and after the last one you're through. A body bobs as it walks, so a little higher than the bar is fine; come up too far and you hit it, and you're out. The phone counts steps, it can't measure how far you went: steps on the spot count too, so friends keep an eye out. Tread firmly, or it may miss one.`,
        `Blind lean: each round has a target angle and you can't see your own lean; lean to what feels right and hold still for a second and a half to lock it. Furthest from the target is out (${drink}).`,
      ];
  if (onePhone) all.push(zh ? "真杆子：两个人拉一根杆子或绳子，手机放音乐、记分，裁判点谁过了谁没过。" : "Real bar: two people hold a stick or a rope, the phone plays the music and keeps score, and the judge taps who made it.");
  return all;
}
