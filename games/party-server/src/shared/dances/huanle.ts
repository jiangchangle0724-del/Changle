// 欢乐中国年 in words: the square dance (client/coach/dances/huanle.ts), a word a beat, 129 a minute. Written as the school
// exercises are (figure.ts). Mirrored like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const CLOSED: Words = ["双脚并拢，双手放在身体两边", "Feet together, hands at your sides"];
const SIT: Words = ["坐着也能跳：脚在原地踏，手一样", "Sitting down? March on the spot, the arms are the same"];
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet: string, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });
const BURST: Words = ["膝盖抬起来的时候双手在胸前一合，往头顶打开，再落到两边", "hands meet at your chest as the knee comes up, burst open over your head, and come down at your sides"];
const SWING: Words = ["双手往右摆平，再往左摆平", "swing both arms out to the right, then out to the left"];

export const HUANLE: Readonly<Record<string, Figure>> = {
  "hn-walk": one(["向前走，抬腿开花", "Up, and burst open"], ["往前走四步，双手往右摆、往左摆；右腿抬两次，双手从胸前往头顶打开，像放花", "Four steps forward, arms swinging right, then left; then lift your right knee twice, hands bursting open over your head each time"], CLOSED, [
    [1, 4, ["往前走四步：右、左、右、左", "four steps forward: right, left, right, left"], SWING],
    [5, 8, ["右腿抬起来，点地；再抬，再点地", "right knee up, toe down; up again, and down"], BURST],
  ], "right left right left up open up open", "right left right left knee tap knee tap", { hands: "wave hold wave hold up open up open", slip: SIT }),
  "hn-back": one(["往后退，抬腿开花", "Back, and burst open"], ["往后退三步，左脚点地，双手往右摆、往左摆；左腿抬两次，双手从胸前往头顶打开", "Three steps back and a tap, arms swinging right, then left; then lift your left knee twice, hands bursting open over your head each time"], CLOSED, [
    [1, 4, ["往后退：右、左、右，左脚点地", "back: right, left, right, and tap the left"], SWING],
    [5, 8, ["左腿抬起来，点地；再抬，踩下去", "left knee up, toe down; up again, and step"], BURST],
  ], "back back back tap up open up open", "right left right tap knee tap knee left", { hands: "wave hold wave hold up open up open", slip: SIT }),
  "hn-sleeve": one(["扬起长袖横着走", "Long sleeves, along"], ["往右走三步，左手高高扬在后面，右手放在胸前；往左走三步，换右手扬起来", "Three steps to the right with your left arm flying high behind you, right hand at your chest; three to the left with the right arm high"], CLOSED, [
    [1, 4, ["右脚开，左脚并，右脚开，左脚点", "right, together, right, tap"], ["左手往左上方扬，像甩长袖；右手放胸前", "left arm up and out like a long sleeve, right hand at your chest"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, tap"], ["换右手往右上方扬，左手放胸前", "the right arm up and out, left hand at your chest"]],
  ], "right together right high left together left high", "right left right tap left right left tap", { hands: "up fly fly fly change fly fly fly", slip: SIT }),
  "hn-wings": one(["展翅，抖肩膀", "Wings, and shoulders"], ["往前走四步，双手在两边举起来，一拍扇一下；往后退四步，双手收在胸前，肩膀一上一下抖", "Four steps forward with your hands up at both sides, a flap on every beat; four back with your hands at your chest and your shoulders shaking"], CLOSED, [
    [1, 4, ["往前走四步", "four steps forward"], ["手肘和肩膀一样高，小臂一拍往上翻一下", "elbows at shoulder height, forearms flipping up on every beat"]],
    [5, 8, ["往后退四步", "four steps back"], ["双手指尖在胸前碰着，肩膀一上一下", "fingertips together at your chest, shoulders up and down"]],
  ], "fly fly fly fly shoulder shoulder shoulder shoulder", "right left right left right left right left", { slip: SIT }),
  "hn-salute": one(["左右拱手拜年", "A salute each side"], ["右脚跟往右点，双手抱拳往右上方拱一下；左脚跟往左点，往左上方拱一下；再来一遍", "Right heel out, hands clasped, and a New Year's salute up to the right; left heel out, and one to the left; and again"], ["双脚并拢，右手握拳放在左手心里", "Feet together, right fist in your left palm"], [
    [1, 2, ["右脚跟往右前方点，收回来", "right heel out to the side, and back in"], ["抱着拳往右上方拱两下", "two little shakes, up by your right shoulder"]],
    [3, 4, ["左脚跟往左前方点，收回来", "left heel out to the side, and back in"], ["抱着拳往左上方拱两下", "two little shakes, up by your left shoulder"]],
    [5, 8, ["再来一遍：右，左", "again: right, and left"], ["右边拱，左边拱", "to the right, to the left"]],
  ], "right shake left shake right shake left shake", "heel right heel left heel right heel left", { slip: SIT }),
  "hn-lift": one(["捧起福气，抬腿", "Lift it, and let it fly"], ["走四步，双手从下面往右边捧起来，往左边捧起来；右腿抬、左腿抬，双手往头顶打开", "Four steps, lifting good luck up to your right, then up to your left; then right knee, left knee, and your hands burst open over your head"], CLOSED, [
    [1, 4, ["走四步：右、左、右、左", "four steps: right, left, right, left"], ["双手手心朝上，从肚子前面往右捧，再往左捧", "palms up, from your belly up to the right, then up to the left"]],
    [5, 8, ["右腿抬起来，踩下；左腿抬起来，踩下", "right knee up, and step; left knee up, and step"], BURST],
  ], "raise hold raise hold up open up open", "right left right left knee right knee left", { slip: SIT }),
  "hn-open": one(["拍手，侧身打开", "Clap, and open out"], ["往右一步，下巴前面拍手；身体转向右边，双手打开成一条斜线；换左边再来", "A step to the right and a clap under your chin; turn to the right and open your arms in one long line; and the same to the left"], CLOSED, [
    [1, 2, ["右脚开，左脚并", "right foot out, left together"], ["在下巴前面拍一下手", "a clap under your chin"]],
    [3, 4, ["右脚往右迈，身体转过去，左脚在后面点", "right foot out again, turning with it, left toes behind"], ["右手往前平伸，左手在后面举高", "right arm out level in front, left arm high behind"]],
    [5, 8, ["换左边：开、并、迈、点", "to the left: out, together, out, toes behind"], ["拍手；左手往前平伸，右手在后面举高", "clap; then left arm out in front, right arm high behind"]],
  ], "right clap open hold left clap open hold", "right left right tap left right left tap", { hands: "in clap open hold in clap open hold", slip: SIT }),
  "hn-sky": one(["举手望天，后勾脚", "Arms to the sky"], ["双手从左边甩过头顶，往天上打开，四次；前两次走四步，后两次踩一步、脚往后勾一下", "Both arms over your head to the left, then open to the sky, four times; the first two over four steps, the last two with a step and a foot flicked up behind"], CLOSED, [
    [1, 4, ["走四步：右、左、右、左", "four steps: right, left, right, left"], ["双手甩到左边头顶，再打开举高，两次", "both arms over to the left, then open up high, twice"]],
    [5, 8, ["右脚踩，左脚往后勾；左脚踩，右脚往后勾", "step right, flick the left up behind; step left, flick the right"], ["还是一样，再两次", "the same again, twice"]],
  ], "over open over open over open over open", "right left right left right curl left curl", { slip: SIT }),
};
