// 恭喜发财's steps between its greetings, in words (client/coach/dances/gongxi.ts), a word a beat, 132 a minute. Written as
// the school exercises are (figure.ts). Mirrored like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const CLOSED: Words = ["双脚并拢，双手放在身体两边", "Feet together, hands at your sides"];
const SIT: Words = ["坐着也能跳：脚在原地踏，手一样", "Sitting down? March on the spot, the arms are the same"];
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet: string, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });

export const GONGXI: Readonly<Record<string, Figure>> = {
  "gx-sweep": one(["举过头，往旁边撒", "Up, and sweep it out"], ["双手胸前交叉，举过头顶，顺着伸长的右腿往两边打开，像撒钱；停一拍；换左边", "Cross your hands at your chest, lift them over your head, and sweep them wide along your right leg, like throwing money; hold; then to the left"], CLOSED, [
    [1, 2, ["右脚、左脚原地踩", "right, left, on the spot"], ["胸前交叉，举过头顶", "cross at your chest, then up over your head"]],
    [3, 4, ["右脚跟往右边伸长，弯左膝", "right heel long out to the side, left knee bent"], ["双手打开成一条斜线，右手低，左手高，停住", "arms open in one long slant, right hand low, left hand high, and stay"]],
    [5, 8, ["右脚收回来；左脚跟往左边伸长，再收", "right foot in; left heel long out to the side, and in"], ["再交叉，再举高，往左边打开", "cross again, up again, and open to the left"]],
  ], "cross up open hold cross up open hold", "right left heel hold right hold heel left", { tip: ["膝盖弯下去，手就拉得长", "Bend that knee and the line gets longer"], slip: SIT }),
  "gx-wish": one(["抱拳小碎步", "Clasped hands, quick steps"], ["双手在下巴前面抱拳，头左右摆；右脚跨过左脚，往左走三步点一下，再跨回右边", "Fist in palm under your chin, your head going side to side; cross your right foot over and step along to the left, three and a tap, then back to the right"], ["双脚并拢，双手在下巴前面抱拳", "Feet together, fist in palm under your chin"], [
    [1, 4, ["右脚跨过来，左脚开，右脚再跨，左脚点", "right foot over, left out, right over again, and tap the left"], ["抱着拳，一拍点一下，头跟着左右摆", "hands stay clasped, a little nod of them on every beat, head side to side"]],
    [5, 8, ["左脚跨过来，右脚开，左脚再跨，右脚点", "left foot over, right out, left over again, and tap the right"], ["一样", "the same"]],
  ], "cross side cross tap cross side cross tap", "right left right tap left right left tap", { hands: "shake shake shake shake shake shake shake shake", slip: SIT }),
  "gx-roll": one(["绕拳头，左右晃", "Roll your fists"], ["右脚踩，左脚点，两个拳头在右脸旁边绕两拍；换左边；再来一遍", "Step right and tap, rolling your fists by the right side of your face for two beats; then the left; and again"], ["双脚并拢，双手握拳抬到胸前", "Feet together, both fists up at your chest"], [
    [1, 2, ["右脚踩，左脚点", "step right, tap the left"], ["拳头在右脸旁边绕，身体往右靠", "fists roll by the right side of your face, and lean that way"]],
    [3, 4, ["左脚踩，右脚点", "step left, tap the right"], ["换到左脸旁边绕", "roll them by the left side"]],
    [5, 8, ["再来一遍", "and the same again"], ["右边绕，左边绕", "right side, left side"]],
  ], "right roll left roll right roll left roll", "right tap left tap right tap left tap", { hands: "roll roll roll roll roll roll roll roll", slip: SIT }),
  "gx-along": one(["一手举高横着走", "One arm high, and along"], ["左手斜着举高，右手叉腰，往右走：开、并、开、点；换右手举高，往左走回来", "Left arm up in a slant, right hand on your hip, and along to the right: side, together, side, tap; then the right arm up, and back to the left"], CLOSED, [
    [1, 4, ["右脚开，左脚并，右脚开，左脚点", "right, together, right, and tap the left"], ["左手往左上方举高，手腕一拍一压；右手叉腰，眼睛看右边", "left arm up in a slant, the wrist pressing on every beat; right hand on your hip, eyes to the right"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, and tap the right"], ["换右手举高，左手叉腰，看左边", "the right arm up, left hand on your hip, eyes to the left"]],
  ], "right together right tap left together left tap", "right left right tap left right left tap", { hands: "up hold hold hold up hold hold hold", slip: SIT }),
};
