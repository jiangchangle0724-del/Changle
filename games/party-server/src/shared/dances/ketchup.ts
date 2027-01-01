// Between the choruses of The Ketchup Song: behind the bar and on the beach, as its video has it
// (client/coach/dances/ketchup.ts), a word a beat, 92.5 a minute. Written as the school exercises are (figure.ts).
// Mirrored like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const SOFT: Words = ["双脚分开，膝盖放松", "Feet apart, knees loose"];
const ROCK: Words = ["左右换重心，胯跟着甩", "rock side to side, hips and all"];
const RL8 = "right left right left right left right left";

export const KETCHUP: Readonly<Record<string, Figure>> = {
  "kt-tray": {
    name: ["端盘子送酒", "Carry the tray"],
    how: ["右手在肩膀旁边端盘子，左手叉腰，左右并步扭胯，四拍；左手从盘子上拿一杯，递出去", "A tray on your right palm by your shoulder, left hand on your hip, step-touch side to side for four; then the left hand takes a glass off it and hands it over"],
    ready: ["双脚并拢，右手心朝上端在肩膀旁边", "Feet together, right palm up by your shoulder"],
    lines: [
      [1, 4, ["右脚踩、左脚点，左脚踩、右脚点", "step right, tap; step left, tap"], ["右手端盘子，左手叉腰", "the tray on your right palm, left hand on your hip"]],
      [5, 6, ["再往右踩、点", "step right again, tap"], ["盘子放到身前，左手拿一杯", "bring the tray in front, and take a glass with your left"]],
      [7, 8, ["往左踩、点", "step left, tap"], ["左手递出去：你的！", "hand it over: that's yours!"]],
    ],
    cue: "right tap left tap take take you you",
    feet: "right tap left tap right tap left tap",
    hands: "up up up up take take you you",
    held: [],
    once: true,
  },
  "kt-shaker": {
    name: ["摇酒、倒酒、干杯", "Shake, pour, cheers"],
    how: ["双手抱着摇酒壶，在右肩膀旁边快快地摇，两拍，左肩膀旁边两拍；右手举高往下倒，两拍；举杯，喝一口", "The shaker in both hands, shaken fast by your right shoulder for two, by your left for two; pour from high up with your right for two; raise your glass, and a sip"],
    ready: SOFT,
    lines: [
      [1, 4, ROCK, ["双手一上一下抱着壶，右肩膀旁边摇两拍，左肩膀旁边摇两拍", "one hand on top, one underneath: shake it by your right shoulder for two, by your left for two"]],
      [5, 6, null, ["右手举高倒酒，左手在下面拿着杯子", "right hand pours from high up, left hand holds the glass below"]],
      [7, 8, null, ["右手举杯，再喝一口", "raise your glass with your right, and take a sip"]],
    ],
    cue: "shake shake shake shake up up cheers drink",
    feet: RL8,
    hands: "shake shake shake shake up up cheers drink",
    held: [],
    once: true,
  },
  "kt-snake": {
    name: ["举手摇胯", "Arms up, hips"],
    how: ["双手举过头顶，手腕交叉，胯左右甩，四拍；右手从头发旁边滑下来叉腰；再换左手", "Both arms up, wrists crossed, hips from side to side for four; the right hand slides down past your hair to your hip; then the left"],
    ready: ["双脚分开，双手举过头顶", "Feet apart, arms up over your head"],
    lines: [
      [1, 4, ROCK, ["双手举着，手腕交叉", "both arms up, wrists crossed"]],
      [5, 6, null, ["右手从头发旁边滑下来，叉腰", "the right hand slides down past your hair to your hip"]],
      [7, 8, null, ["左手也滑下来，叉腰", "the left one too"]],
    ],
    cue: "up hip hip hip down hip down hip",
    feet: RL8,
    hands: "up up up up down hip down hip",
    held: [],
    once: true,
  },
  "kt-sun": {
    name: ["晒太阳、看一眼", "Sunbathe, and peek"],
    how: ["双手枕在头后面往后靠，像躺在沙滩椅上，四拍；右手拉下墨镜看一眼，两拍；推回去，双手叉腰", "Hands behind your head, leaning back as if in a deck chair, for four; pull down your sunglasses for a look, for two; push them up, and hands on your hips"],
    ready: SOFT,
    lines: [
      [1, 4, ["右、左换重心，右脚往前点着", "shift right, left, then rest your right toes in front"], ["双手枕在头后面，身体往后靠", "hands behind your head, leaning back"]],
      [5, 6, ["重心右、左", "weight right, left"], ["右手拉下墨镜，左右看看", "pull your sunglasses down with your right hand, and look both ways"]],
      [7, 8, ["重心右、左", "weight right, left"], ["推回去，双手叉腰", "push them up, hands on your hips"]],
    ],
    cue: "head hold hold hold look look up hip",
    feet: "right left tap _ right left right left",
    hands: "head hold hold hold look look up hip",
    held: [4],
    once: true,
  },
  "kt-ball": {
    name: ["沙滩排球", "Beach ball"],
    how: ["蹲一下，双手把球抛上去，看着它，接住；再蹲一下，右手扣过去，双手打开，拍手", "Dip, and throw the ball up with both hands; watch it; catch it. Dip again, hit it over with your right hand, arms open, and clap"],
    ready: SOFT,
    lines: [
      [1, 2, ["重心右、左，先蹲再起来", "weight right, left: down, then up"], ["双手在身前捧球，往上抛", "both hands under the ball, and up it goes"]],
      [3, 4, ["重心右、左", "weight right, left"], ["抬头看着球，在胸前接住", "watch it, and catch it at your chest"]],
      [5, 6, ["重心右、左，再蹲再起来", "weight right, left: down, and up"], ["捧球，右手从头上扣过去", "under it again, and hit it over with your right hand"]],
      [7, 8, ["双脚并拢：右、左", "feet together: right, left"], ["双手打开，拍一下手", "arms open, and a clap"]],
    ],
    cue: "down throw look take down throw open clap",
    feet: RL8,
    hands: "down throw look take down throw open clap",
    held: [],
    once: true,
  },
};
