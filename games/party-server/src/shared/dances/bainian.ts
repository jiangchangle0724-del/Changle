// 拜新年 in words: the square dance's seven eights (client/coach/dances/bainian.ts), a word a beat, 106 a minute. Written as
// the school exercises are (figure.ts). Mirrored like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const CLOSED: Words = ["双脚并拢，双手放在身体两边", "Feet together, hands at your sides"];
const SIT: Words = ["坐着也能跳：脚在原地踏，手一样", "Sitting down? March on the spot, the arms are the same"];
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet: string, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });
const WRIST: Words = ["手肘抬高，手腕往上提，指尖朝下；手肘落下，手掌翻上来，一拍一次", "elbows lift and your hands hang from the wrists; elbows drop and the palms flip up, once a beat"];

export const BAINIAN: Readonly<Record<string, Figure>> = {
  "bx-wrists": one(["十字步，提手腕", "Cross step, lift your wrists"], ["右脚往前交叉，左脚往前交叉，右脚退，左脚退，走两遍；双手在胸前，一拍提一下手腕", "Right foot across in front, left foot across in front, right back, left back, twice; hands at your chest, wrists lifting once a beat"], CLOSED, [
    [1, 2, ["右脚踩到左脚前面，左脚再踩到右脚前面", "right foot across the left, then left foot across the right"], WRIST],
    [3, 4, ["右脚往后退，左脚往后退", "right foot back, left foot back"], ["一样", "the same"]],
    [5, 8, ["再走一遍十字", "and the cross again"], ["一样", "the same"]],
  ], "cross cross back back cross cross back back", "right left right left right left right left", { hands: "up up up up up up up up", slip: SIT }),
  "bx-knees": one(["抬腿放烟花", "Knee up, fireworks"], ["右腿抬起来，双手从胸前往头顶炸开；脚点地，双手落到两边；右腿两次，左腿两次", "Right knee up as your hands burst open over your head; toe down as they come down at your sides; the right knee twice, then the left twice"], CLOSED, [
    [1, 4, ["右腿抬，点地；再抬，踩下去", "right knee up, toe down; up again, and step"], ["膝盖抬的时候双手往头顶打开，脚落的时候放到两边", "burst open over your head as the knee comes up, down at your sides as the foot does"]],
    [5, 8, ["左腿抬，点地；再抬，踩下去", "left knee up, toe down; up again, and step"], ["一样", "the same"]],
  ], "up down up down up down up down", "knee tap knee right knee tap knee left", { hands: "open down open down open down open down", tip: ["像放烟花，手指张开", "Like a firework: fingers wide"], slip: SIT }),
  "bx-slant": one(["斜着举手，摊开手", "Slant, and palms up"], ["往前走三步再点一下：左手斜着举高，右手放胸口，再换右手；左脚跟往左点，双手摊开，再换右边", "Three steps forward and a tap: left arm up in a slant, right hand on your heart, then the other way; left heel out with both palms up, then the right"], CLOSED, [
    [1, 4, ["往前走：右、左、右，左脚点一下", "forward: right, left, right, and tap the left"], ["两拍左手往左上方举，右手放胸口；两拍换右手", "left arm up to the left for two, right hand on your heart; then the right arm for two"]],
    [5, 6, ["左脚跟往左边点，收回来", "left heel out to the side, and in"], ["双手在两边摊开，手心朝上；放下", "both palms turned up at your sides; and down"]],
    [7, 8, ["右脚跟往右边点，收回来", "right heel out to the side, and in"], ["再摊开一次；放下", "palms up again; and down"]],
  ], "left hold right hold open down open down", "right left right tap heel left heel tap", { hands: "up hold up hold open down open down", slip: SIT }),
  "bx-swing": one(["双手荡上去", "Swing up to the side"], ["左右踩点步；双手一起往左上方荡两次，再往右上方荡两次", "Step and tap, side to side; swing both arms up to the left twice, then up to the right twice"], CLOSED, [
    [1, 4, ["右脚踩，左脚点；左脚踩，右脚点", "step right, tap left; step left, tap right"], ["双手往左上方荡起来，落下；再来一次", "both arms swing up to the left, and fall; and again"]],
    [5, 8, ["右脚踩，左脚点；左脚踩，右脚点", "step right, tap left; step left, tap right"], ["换右上方，荡两次", "now up to the right, twice"]],
  ], "left down left down right down right down", "right tap left tap right tap left tap", { slip: SIT }),
  "bx-ear": one(["耳边挥手，提手腕", "Wave, and lift your wrists"], ["右手在耳朵旁边挥，左手往旁边放低；换左手挥；再走一个十字步，提四下手腕", "Wave your right hand by your ear, left arm out low; then wave the left; then one cross step, wrists lifting four times"], CLOSED, [
    [1, 2, ["右脚往前踩，左脚点", "step forward right, tap the left"], ["右手在耳朵旁边挥两下，左手往左下方伸", "right hand waves by your ear, left arm out low"]],
    [3, 4, ["左脚往前踩，右脚点", "step forward left, tap the right"], ["换左手挥", "now the left hand waves"]],
    [5, 8, ["十字步：右前、左前、右后、左后", "the cross step: right over, left over, right back, left back"], WRIST],
  ], "wave hold wave hold cross cross back back", "right tap left tap right left right left", { hands: "wave hold wave hold up up up up", slip: SIT }),
  "bx-greet": one(["左右鞠躬拜年", "Bow to each side"], ["右脚跟往右点，双手抱拳往右边拜一下，收回来；左边也拜一下；再来一遍", "Right heel out, fist in palm, and a little bow to the right, and in; the same to the left; and again"], ["双脚并拢，右手握拳抵在左手心上", "Feet together, right fist against your left palm"], [
    [1, 2, ["右脚跟往右边点，收回来", "right heel out to the side, and in"], ["抱拳往右边拜下去，再收回胸前", "bow to the right over your hands, and back to your chest"]],
    [3, 4, ["左脚跟往左边点，收回来", "left heel out to the side, and in"], ["往左边拜下去，再收回来", "bow to the left, and back"]],
    [5, 8, ["再来一遍", "and the same again"], ["右边拜，左边拜", "to the right, and to the left"]],
  ], "right in left in right in left in", "heel right heel left heel right heel left", { hands: "down in down in down in down in", tip: ["拜下去的时候笑一个", "Smile as you bow"], slip: SIT }),
  "bx-cross": one(["交叉，举成V", "Cross, and a V"], ["往前走四步：双手在下巴前面交叉，绕下来，举成V，放下；往后退四步，再来一遍", "Four steps forward: cross your arms under your chin, take them down and round, up into a V, and down; four steps back with the same"], CLOSED, [
    [1, 2, ["往前走：右、左", "forward: right, left"], ["双手在下巴前面交叉；往下绕到两边", "arms crossed under your chin; then down and out to your sides"]],
    [3, 4, ["再往前：右、左", "forward again: right, left"], ["双手举成V；放下来", "both arms up in a V; and down"]],
    [5, 8, ["往后退四步", "four steps back"], ["再来一遍：交叉，绕，举，放", "the same again: cross, round, up, down"]],
  ], "cross down up down cross down up down", "right left right left right left right left", { slip: SIT }),
};
