// Celebration in words: the band in its video, an instrument a move, and what a party does to it (client/coach/dances/
// celebration.ts), a word a beat, 121 a minute. Written as the school exercises are (figure.ts). Mirrored like the coach:
// "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const SOFT: Words = ["双脚分开，膝盖放松", "Feet apart, knees loose"];
const ROCK: Words = ["左右换重心，一拍一下，胯跟着甩", "rock side to side, one a beat, hips and all"];
const STEP_TAP: Words = ["右脚踩、左脚点，左脚踩、右脚点", "step right, tap; step left, tap"];
const RL8 = "right left right left right left right left";
const TAPS = "right tap left tap right tap left tap";
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet = RL8, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });

export const CELEBRATION: Readonly<Record<string, Figure>> = {
  "cb-sax": one(["吹萨克斯", "The sax"], ["双手一上一下抱着萨克斯，往右甩，往左甩；身体往后仰，把它吹上天", "Hold a sax, one hand over the other: swing it right, swing it left, then lean back and blow it up at the ceiling"], ["双手在身体前面，左手高，右手低", "Hands in front of you, left over right"], [
    [1, 4, ["右脚踩、左脚点，左脚踩、右脚点", "step right, tap; step left, tap"], ["抱着萨克斯甩到右边，甩到左边", "swing the sax to the right, then to the left"]],
    [5, 8, ["左右换重心", "rock side to side"], ["身体往后仰，萨克斯抬高吹三拍，放下来", "lean back and lift it for three, then bring it down"]],
  ], "right tap left tap up up up down", "right tap left tap right left right left"),
  "cb-bass": one(["弹贝斯", "The bass"], ["左手往左伸出去握住琴颈，右手在肚子前面一拍弹一下，头跟着点", "Left hand out on the neck of a bass, right hand slapping it in front of your belly, one a beat, your head going with it"], ["双脚站宽，左手伸出去，右手放在肚子前面", "Feet wide, left hand out, right hand at your belly"], [[1, 8, ["左右弹，一拍一下", "bounce from side to side, one a beat"], ["右手一拍弹一下，第 4 拍和第 8 拍左手往里滑", "slap with your right hand on every beat; on 4 and 8 the left slides in"]]], "slap slap slap slide slap slap slap slide"),
  "cb-drums": one(["打架子鼓", "The drums"], ["双手轮流敲，三拍，右上方敲一下镲；从右敲到左，三拍，左上方敲一下镲", "Both sticks going for three, and a crash up on your right; round the drums from right to left for three, and a crash up on your left"], ["双脚站宽，握好鼓棒", "Feet wide, sticks in your hands"], [
    [1, 3, ["左右换重心，膝盖弯着", "rock side to side, knees bent"], ["双手在前面轮流敲，一拍两下", "both hands drumming in front, two a beat"]],
    [4, 4, null, ["右手敲右上方的镲", "right hand, a crash up high"]],
    [5, 7, null, ["从右边敲到左边", "round the drums from right to left"]],
    [8, 8, null, ["左手敲左上方的镲", "left hand, a crash up high"]],
  ], "knock knock knock up knock knock knock up"),
  "cb-keys": one(["弹键盘", "The keys"], ["往右走三步，手指从左弹到右，双手抬高按一下；往左走三步弹回来，再按一下", "Three steps to the right, fingers running up the keys, and a big chord; three to the left, running down them, and a chord"], ["双手放在前面的琴键上", "Hands on the keys in front of you"], [
    [1, 4, ["右脚开，左脚并，右脚开，左脚点", "right, together, right, tap"], ["手指从左往右弹，双手抬高，按下去", "fingers run from left to right, hands up, and down on a chord"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, tap"], ["从右往左弹回来，双手抬高，按下去", "run back from right to left, hands up, and down on a chord"]],
  ], "right together right push left together left push", "right left right tap left right left tap", { hands: "roll roll roll push roll roll roll push" }),
  "cb-clap": one(["跟着主唱拍手", "Clap with the singer"], ["右脚踩，右肩旁边拍手；左脚踩，左肩旁边拍手；再来一遍，举到头顶拍", "Step right and clap by your right shoulder; step left and clap by your left; and again, over your head"], ["双脚并拢，双手打开", "Feet together, hands open"], [
    [1, 4, STEP_TAP, ["第 2 拍在右肩旁边拍，第 4 拍在左肩旁边拍", "clap by your right shoulder on 2, by your left on 4"]],
    [5, 8, null, ["第 6 拍、第 8 拍在头顶拍", "clap over your head on 6 and 8"]],
  ], "open clap open clap open clap open clap", TAPS),
  "cb-yahoo": one(["欢呼撒花", "Hooray"], ["跳开，双手一下举到最高，抖两拍；手指抖着往两边落下来，两拍；再来一遍", "Jump your feet apart and throw both arms up, shaking for two; let them fall at your sides, fingers still shaking, for two; and again"], ["双脚并拢，准备跳开", "Feet together, ready to jump"], [
    [1, 2, ["跳开，左右弹", "jump wide, and bounce"], ["双手举到最高，抖起来", "both arms all the way up, shaking"]],
    [3, 4, null, ["手指抖着往两边落下来，像撒花", "down at your sides, fingers shaking, like confetti"]],
    [5, 8, null, ["再来一遍：举高抖两拍，落两拍", "again: up and shaking for two, down for two"]],
  ], "up shake down shake up shake down shake"),
  "cb-come": one(["都进来", "Come on in"], ["右手往右伸出去，招进来，两次；左手往左伸出去，招进来，两次", "Right arm out to the side, and scoop them in, twice; left arm out, and scoop them in, twice"], ["双脚分开，双手叉腰", "Feet apart, hands on your hips"], [
    [1, 4, ["重心右、左、右、左", "weight right, left, right, left"], ["右手伸出去，手心朝上，招到胸前；再来一次", "right arm out, palm up, and in to your chest; again"]],
    [5, 8, ["重心还是右、左、右、左", "still right, left, right, left"], ["换左手，右手叉腰", "the left arm, your right hand on your hip"]],
  ], "open come open come open come open come"),
  "cb-hustle": one(["哈娑舞步", "The hustle"], ["往后走三步，拍手；往前走三步，右手指向天花板", "Three steps back, and clap; three steps forward, and point at the ceiling"], ["双脚并拢，后面留一点空", "Feet together, a little room behind you"], [
    [1, 4, ["往后走：右、左、右，左脚点", "back: right, left, right, tap"], ["双手跟着走路摆，第 4 拍拍手", "arms swinging as you walk, and clap on 4"]],
    [5, 8, ["往前走：左、右、左，右脚点", "forward: left, right, left, tap"], ["第 8 拍右手指向右上方，左手叉腰", "on 8 point up to the right, your left hand on your hip"]],
  ], "back back back clap forward forward forward point", "right left right tap left right left tap", { slip: ["后面没地方就原地踏步", "No room behind you? March on the spot"] }),
  "cb-round": one(["搭着肩膀摇", "Arms round each other"], ["双手搭在两边人的肩膀上，一起往右倒、往左倒，四拍；右脚轻轻踢一下，左脚轻轻踢一下", "Arms round the people on both sides: lean right together, lean left, for four; then a little kick with your right foot, and with your left"], ["双手往两边平伸，搭在旁边的人肩膀上", "Arms out to the sides, round your neighbours' shoulders"], [
    [1, 4, ["重心右、左、右、左", "weight right, left, right, left"], ["手搭着不放，身体一起倒过去", "arms stay where they are, everybody leans together"]],
    [5, 8, ["右脚往前轻轻一踢，踩回来；左脚一踢，踩回来", "a little kick with the right, step; with the left, step"], ["手还是搭着", "arms stay round each other"]],
  ], "right left right left kick down kick down", "right left right left kick right kick left", { hands: "hold hold hold hold hold hold hold hold", slip: ["旁边没人就往两边平伸", "Nobody next to you? Just hold your arms out"] }),
  "cb-train": one(["开火车", "The party train"], ["双手搭在前面那个人的肩膀上：走三步，左脚往旁边踢；走三步，右脚往旁边踢", "Hands on the shoulders of whoever's in front: three steps, and kick your left foot out; three steps, and kick your right foot out"], ["双手往前伸，搭在前面的人肩膀上", "Arms forward, hands on the shoulders in front of you"], [
    [1, 4, ["右、左、右，左脚往左边踢", "right, left, right, and kick the left out to the side"], ["手搭着前面的人", "hands stay on the shoulders in front"]],
    [5, 8, ["左、右、左，右脚往右边踢", "left, right, left, and kick the right out to the side"], null],
  ], "right left right kick left right left kick", "right left right kick left right left kick", { hands: "hold hold hold hold hold hold hold hold" }),
  "cb-wave": one(["跟主唱挥手", "Wave with the singer"], ["右手举高，左右挥，四拍；双手一起举高，左右挥，四拍", "Right hand up high, waving from side to side for four; then both hands, for four"], SOFT, [
    [1, 4, ROCK, ["右手举高，往右挥、往左挥，左手叉腰", "right hand high, over to the right, over to the left, the other on your hip"]],
    [5, 8, null, ["双手都举高，一起往右、往左", "both hands high, right and left together"]],
  ], "wave wave wave wave wave wave wave wave"),
};
