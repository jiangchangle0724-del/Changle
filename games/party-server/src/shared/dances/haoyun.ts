// 好运来 in words: 王广成's square dance to it, whole (client/coach/dances/haoyun.ts), a word a beat, 112 a minute. Written
// as the school exercises are (figure.ts). Mirrored like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const CLOSED: Words = ["双脚并拢，双手放在身体两边", "Feet together, hands at your sides"];
const SIT: Words = ["坐着也能跳：脚在原地踏，手一样", "Sitting down? March on the spot, the arms are the same"];
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet: string, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });

const TO_RIGHT: Words = ["左臂往左伸平，右手摆到胸前；下一拍换过来", "left arm out level, right hand across your chest; and the other way on the next beat"];
const ROLL: Words = ["双手像捧着一个球：从肚子前面滚到左胸前，再滚到右胸前，一拍一边", "hands round a ball: from your belt up to your left side, then up to your right, a side a beat"];
const SQUAT: Words = ["球落到肚子前面；双手提到胸口，手肘抬高", "the ball drops to your belt; then hands up to your chest, elbows high"];

export const HAOYUN: Readonly<Record<string, Figure>> = {
  // the chorus
  "hy-fling": one(["一步一甩手", "Fling an arm up"], ["踩哪只脚就把哪边的手甩到天上，另一只脚往后勾：右、左、右、右，左、右、左、左", "Step, and fling up the arm on that side, the other heel flicking behind: right, left, right, right; left, right, left, left"], CLOSED, [
    [1, 3, ["右脚踩，左脚往后勾；左脚踩，右脚往后勾；再换右脚", "step right, left heel up behind; step left, right heel up behind; and right again"], ["踩哪边，哪边的手甩到头顶，另一只手往旁边伸", "the arm over that foot flies up, the other one goes out to its side"]],
    [4, 4, ["右脚再颠一下", "bounce once more on the right"], ["右手再甩一次", "the right arm up again"]],
    [5, 8, ["左、右、左，左脚再颠一下", "left, right, left, and bounce again on the left"], ["左手、右手、左手，左手再甩一次", "left arm, right arm, left arm, and the left again"]],
  ], "right left right right left right left left", "right left right hop left right left hop", { hands: "up up up up up up up up", tip: ["手肘先起来，手腕最后一甩", "The elbow goes first, the wrist flicks last"], slip: SIT }),
  "hy-low": one(["左右荡手", "Swing along"], ["往右走两步再往左走两步，双手一起往旁边荡：左、右、左，停；右、左、右，停", "Two steps to the right and two to the left, both arms swinging: left, right, left, hold; right, left, right, hold"], CLOSED, [
    [1, 3, ["右脚开，左脚并，右脚开", "right, together, right"], ["双手一起荡到左边、右边、左边", "both arms swing to the left, the right, the left"]],
    [4, 4, ["左脚点一下", "tap the left foot in"], ["双手停在左上方，身体跟着靠过去", "both arms stay up on the left and you lean after them"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, and tap the right in"], ["荡到右边、左边、右边，停在右上方", "swing right, left, right, and stay up on the right"]],
  ], "right together right tap left together left tap", "right left right tap left right left tap", { hands: "left right left hold right left right hold", slip: SIT }),
  "hy-ten": one(["秧歌十字步", "The yangge cross step"], ["右脚往前交叉，左脚往前交叉，右脚退，左脚退，走两遍；手一拍一边往下甩", "Right foot across in front, left foot across in front, right back, left back, twice; the arms swing low, a side a beat"], CLOSED, [
    [1, 2, ["右脚踩到左脚前面，左脚再踩到右脚前面", "right foot across the left, then left foot across the right"], ["左手往外甩，右手摆到肚子前面；再换过来", "left arm out, right hand across your belly; and the other way"]],
    [3, 4, ["右脚往后退，左脚往后退", "right foot back, left foot back"], ["一拍换一边", "change sides on every beat"]],
    [5, 8, ["再走一遍十字", "and the cross again"], ["一拍换一边，最后一拍双手打开", "change sides on every beat, and open both on the last"]],
  ], "cross cross back back cross cross back back", "right left right left right left right left", { hands: "left right left right left right left open", tip: ["肩膀和胯反着扭，就有秧歌味", "Twist your shoulders against your hips and it's yangge"], slip: SIT }),
  // between two verses
  "hy-open": one(["举高，慢慢打开", "Up, and slowly open"], ["双手在胸前交叉，举过头顶，用四拍慢慢往两边打开，落下来", "Cross your arms at your chest, lift them over your head, and take four beats to open them wide and down"], CLOSED, [
    [1, 2, ["站稳，身体轻轻晃", "stay where you are, swaying a little"], ["胸前交叉，举过头顶", "cross at your chest, then up over your head"]],
    [3, 6, ["左右慢慢换重心", "shift slowly from side to side"], ["双手从头顶往两边慢慢打开，落到腿边", "arms open from over your head, wide, and down to your legs"]],
    [7, 8, ["换回左脚", "onto your left foot"], ["双手收到胸前", "hands back in to your chest"]],
  ], "cross up open hold hold down in hold", "right hold left hold right hold left hold", { slip: SIT }),
  "hy-horse": one(["扎马步，扬手", "Sit wide, arm high"], ["右脚往右迈一大步坐下去，右手弯在头顶抖三下；收回来；换左边", "A big step to the right and sit, your right arm curled high over your head and shaken; in again; and the same to the left"], CLOSED, [
    [1, 3, ["右脚往右迈一大步，蹲住", "a big step to the right, and sit into it"], ["右手弯在头顶上抖，左手往左伸长", "right hand shakes over your head, left arm long"]],
    [4, 4, ["右脚收回来", "right foot in"], ["双手放下来", "both arms down"]],
    [5, 8, ["左脚往左迈一大步，蹲住，再收回来", "a big step to the left, sit, and in again"], ["换左手在头顶上抖", "now the left hand shakes over your head"]],
  ], "right shake shake in left shake shake in", "right left right in left right left in", { hands: "up shake shake down up shake shake down", slip: SIT }),
  "hy-vee": one(["举手，收拳", "Up, and fists in"], ["双手举成V，收拳；右手举，收；左手举，收；再举成V，胸前交叉", "Both arms up in a V, fists in; right arm up, in; left arm up, in; the V again, and cross at your chest"], CLOSED, [
    [1, 2, ["右脚开，左脚开，站宽", "right foot out, left foot out, standing wide"], ["双手举高，再收拳到肩膀前面", "both arms up high, then fists in by your shoulders"]],
    [3, 6, ["重心右、左、右、左", "weight right, left, right, left"], ["右手举高，收；左手举高，收", "right arm up, in; left arm up, in"]],
    [7, 8, ["右脚收，左脚收", "right foot in, left foot in"], ["双手再举高；胸前交叉", "both arms up again; and crossed at your chest"]],
  ], "up in right in left in up cross", "right left right left right left right left", { slip: SIT }),
  "hy-bow": one(["打开，深鞠躬", "Open, and a deep bow"], ["双手从胸前举过头顶，往两边打开，顺着往下深深鞠一躬，再慢慢起来", "Arms from your chest up over your head and wide open, and go on down with them into a deep bow; then slowly up"], CLOSED, [
    [1, 4, ["双脚并拢站好", "feet together"], ["胸前交叉，举过头顶，往两边打开", "cross at your chest, up over your head, and wide open"]],
    [5, 6, ["膝盖放松，弯腰", "knees soft, and bow"], ["双手跟着往下划，快碰到小腿", "both arms sweep down with you, nearly to your shins"]],
    [7, 8, ["慢慢站直", "slowly up again"], ["双手收回胸前", "hands back in to your chest"]],
  ], "cross up open hold down down up hold", "right left hold hold right left hold hold", { slip: SIT }),
  // the verse
  "hy-cross": one(["扭秧歌往前走", "Yangge, going forward"], ["一脚跨到另一脚前面往前扭，再退回来；手一边伸平，一边在胸前；最后指向右边", "One foot over the other, twisting forward and back again; one arm out level, the other hand at your chest; then point along to the right"], CLOSED, [
    [1, 2, ["右脚跨到左脚前面，左脚再跨到右脚前面", "right foot over the left, then left foot over the right"], TO_RIGHT],
    [3, 4, ["右脚往右退，左脚往左退", "right foot back and out, left foot back and out"], ["一拍换一边", "change sides on every beat"]],
    [5, 6, ["再跨两步", "and two more over each other"], ["一拍换一边", "change sides on every beat"]],
    [7, 8, ["右脚往右迈，左脚并", "right foot out, left foot in"], ["右手指向右边，眼睛看过去；双手收到肚子前面", "right arm points along to the right, and look; then both hands to your belt"]],
  ], "cross cross back back cross cross point in", "right left right left right left right left", { hands: "left right left right left right point in", slip: SIT }),
  "hy-cross-l": one(["扭秧歌，指左边", "Yangge, point left"], ["一脚跨到另一脚前面往前扭，再退回来；最后指向左边", "One foot over the other, twisting forward and back again; then point along to the left"], CLOSED, [
    [1, 2, ["右脚跨到左脚前面，左脚再跨到右脚前面", "right foot over the left, then left foot over the right"], TO_RIGHT],
    [3, 5, ["右脚退，左脚退，右脚再跨", "right back, left back, and right over again"], ["一拍换一边", "change sides on every beat"]],
    [6, 8, ["左脚往左迈，右脚并，左脚踩", "left foot out, right foot in, and left"], ["左手指向左边，眼睛看过去；双手收到肚子前面", "left arm points along to the left, and look; then both hands to your belt"]],
  ], "cross cross back back cross point hold in", "right left right left right left right left", { hands: "left right left right left point hold in", slip: SIT }),
  "hy-ball": one(["滚大球，往右走", "Roll the ball, right"], ["往右走：右脚开，左脚踩到后面；双手像滚一个大球，左胸前、右胸前，一拍一边；蹲一下，再踮起来", "Along to the right: right foot out, left foot behind it; roll a big ball from one side of your chest to the other, a side a beat; then a squat, and up"], CLOSED, [
    [1, 6, ["右脚开，左脚踩到右脚后面；再来；右脚开，左脚并", "right foot out, left foot behind it; again; right foot out, left foot in"], ROLL],
    [7, 8, ["蹲一下；站直", "squat; and straight up"], SQUAT],
  ], "right behind right behind right together down up", "right left right left right left right left", { hands: "roll roll roll roll roll roll down up", slip: SIT }),
  "hy-ball-l": one(["滚大球，往左走", "Roll the ball, left"], ["往左走：右脚踩到后面，左脚开；双手像滚一个大球，右胸前、左胸前，一拍一边；蹲一下，再踮起来", "Along to the left: right foot behind, left foot out; roll a big ball from one side of your chest to the other, a side a beat; then a squat, and up"], CLOSED, [
    [1, 6, ["右脚踩到左脚后面，左脚开；再来；右脚并，重心回左脚", "right foot behind the left, left foot out; again; right foot in, weight back on the left"], ["双手像捧着一个球：先滚到右胸前，再滚到左胸前，一拍一边", "hands round a ball: up to your right side, then up to your left, a side a beat"]],
    [7, 8, ["蹲一下；站直", "squat; and straight up"], SQUAT],
  ], "behind left behind left together left down up", "right left right left right left right left", { hands: "roll roll roll roll roll roll down up", slip: SIT }),
  "hy-lunge": one(["往右大弓步", "Lunge to the right"], ["右脚往右迈一大步，双手往右上方甩；往下压；站起来，左手往左伸平，右手翻在下巴旁边，停一拍；再来一遍", "A big step to the right, both arms thrown up that way; press them down; up you come, left arm long to the left, right hand turned out by your chin, and hold; and again"], CLOSED, [
    [1, 2, ["右脚往右迈一大步，弯右膝", "a big step to the right, right knee bent"], ["双手往右上方甩高，再往下压到右膝前面", "throw both arms up to the right, then press them down in front of that knee"]],
    [3, 4, ["重心回左脚，右脚尖点在前面", "back onto your left foot, right toes crossed in front"], ["左手往左伸平，右手翻掌在下巴旁边，眼睛看右上方", "left arm long and level, right palm turned out by your chin; look up to the right"]],
    [5, 8, ["再来一遍", "and the same again"], ["再来一遍", "and the same again"]],
  ], "up down cross hold up down cross hold", "right hold left hold right hold left hold", { tip: ["步子迈大，手就好看", "The bigger the step, the better the arms look"], slip: SIT }),
  "hy-lunge-l": one(["往左大弓步", "Lunge to the left"], ["左脚往左迈一大步，双手往左上方甩；往下压；站起来，右手往右伸平，左手翻在下巴旁边，停一拍；再来一遍", "A big step to the left, both arms thrown up that way; press them down; up you come, right arm long to the right, left hand turned out by your chin, and hold; and again"], CLOSED, [
    [1, 2, ["左脚往左迈一大步，弯左膝", "a big step to the left, left knee bent"], ["双手往左上方甩高，再往下压到左膝前面", "throw both arms up to the left, then press them down in front of that knee"]],
    [3, 4, ["重心回右脚，左脚尖点在前面", "back onto your right foot, left toes crossed in front"], ["右手往右伸平，左手翻掌在下巴旁边，眼睛看左上方", "right arm long and level, left palm turned out by your chin; look up to the left"]],
    [5, 8, ["再来一遍，最后踩左脚", "and the same again, ending on your left foot"], ["再来一遍", "and the same again"]],
  ], "up down cross hold up down cross hold", "left hold right hold left hold right hold", { slip: SIT }),
  "hy-turn": one(["弓步，右转一圈", "Lunge, and turn right"], ["双手收在胸前踩两下；往右一个大弓步，双手甩高、压下；再往右转一整圈", "Hands in at your chest for two steps; one big lunge to the right, arms up and down; then right round to the right"], CLOSED, [
    [1, 2, ["右脚、左脚原地踩", "right, left, on the spot"], ["双手收在胸前", "hands in at your chest"]],
    [3, 4, ["右脚往右迈一大步，重心回左脚", "a big step to the right, and back onto the left"], ["往右上方甩高，再往下压", "arms thrown up to the right, then pressed down"]],
    [5, 8, ["往右转一圈：右、左、右、左", "right round to the right: right, left, right, left"], ["左手先伸平，转起来双手打开", "left arm long first, then both open as you turn"]],
  ], "right left up down turn turn turn open", "right left right left right left right left", { hands: "in hold up down open open open in", slip: SIT }),
  "hy-turn-l": one(["弓步，左转一圈", "Lunge, and turn left"], ["双手收在胸前踩两下；往左一个大弓步，双手甩高、压下；再往左转一整圈", "Hands in at your chest for two steps; one big lunge to the left, arms up and down; then right round to the left"], CLOSED, [
    [1, 2, ["右脚、左脚原地踩", "right, left, on the spot"], ["双手收在胸前", "hands in at your chest"]],
    [3, 4, ["左脚往左迈一大步，重心回右脚", "a big step to the left, and back onto the right"], ["往左上方甩高，再往下压", "arms thrown up to the left, then pressed down"]],
    [5, 8, ["往左转一圈：左、右、左、左", "right round to the left: left, right, left, and left"], ["右手先伸平，转起来双手打开", "right arm long first, then both open as you turn"]],
  ], "right left up down turn turn turn open", "right left left right left right left left", { hands: "in hold up down open open open in", slip: SIT }),
  // the end
  "hy-finish": one(["扬手，转一圈", "Sail, and turn"], ["双手往右上方扬，停；往左上方扬，停；双手打开转一圈，最后举高", "Sweep both arms up to the right, and hold; up to the left, and hold; then open them and turn right round, arms up at the end"], CLOSED, [
    [1, 2, ["重心在右脚", "weight on your right foot"], ["双手往右上方扬起来，停住", "both arms sweep up to the right, and stay"]],
    [3, 4, ["重心换左脚", "weight on your left foot"], ["换到左上方，停住", "up to the left, and stay"]],
    [5, 8, ["往右转一圈：右、左、右、左", "right round to the right: right, left, right, left"], ["双手伸平打开；转回来举高", "both arms open level; up high as you come round"]],
  ], "right hold left hold turn turn turn up", "right hold left hold right left right left", { hands: "up hold up hold open open open up", slip: SIT }),
};
