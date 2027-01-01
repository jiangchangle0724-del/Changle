// Watch Me in words: the dances it calls, and what the people in its video do between the calls
// (client/coach/dances/watchme.ts), a word a beat, 140 a minute. Written as the school exercises are (figure.ts). Mirrored
// like the coach: "right" is your right. The words are this site's own.
import type { Figure, Words } from "../figure";

const SOFT: Words = ["双脚分开，膝盖放松", "Feet apart, knees loose"];
const ROCK: Words = ["左右换重心，一拍一下", "rock side to side, one a beat"];
const STEP_TAP: Words = ["右脚踩、左脚点，左脚踩、右脚点", "step right, tap; step left, tap"];
const RL8 = "right left right left right left right left";
const TAPS = "right tap left tap right tap left tap";
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet = RL8, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });

export const WATCHME: Readonly<Record<string, Figure>> = {
  "wm-watch": one(["看我的", "Eyes on me"], ["右手两根手指点一下自己的眼睛，再指向大家；换左手再来一次", "Two fingers of your right hand at your own eyes, then out at everybody; and again with your left"], SOFT, [
    [1, 2, ROCK, ["右手两根手指指自己的眼睛，左手叉腰", "two fingers of your right hand at your eyes, the left on your hip"]],
    [3, 4, null, ["往前一指，指大家", "point them out in front, at everybody"]],
    [5, 8, null, ["换左手：眼睛，往前指", "with the left: your eyes, then out in front"]],
  ], "me look point you me look point you"),
  "wm-whip": one(["甩方向盘，举手挥（Whip、Nae Nae）", "The whip, the nae nae"], ["双手握方向盘弹两下；右手往前一甩，身体往后靠，停住；右手举到最高，左右挥，四拍", "Hands on a wheel, two bounces; throw your right arm straight out and lean back from it, hold; then that arm up high, swaying from side to side for four"], ["双脚分开，双手像握着方向盘", "Feet apart, hands on a steering wheel"], [
    [1, 2, ["弹两下：右、左", "two bounces: right, left"], ["双手握着方向盘，左右转", "hands on the wheel, turning it each way"]],
    [3, 4, ["右脚跟往前点，停住", "right heel out in front, and hold"], ["右拳往前甩直，身体往后靠", "right fist straight out in front, lean back from it"]],
    [5, 8, ["右脚踩回来，左右摇，膝盖弯着", "step the right back in, sway from side to side, knees bent"], ["右手举到最高，左右挥，左手垂着", "right hand all the way up, over to the right, over to the left, the other arm hanging"]],
  ], "turn turn whip hold wave wave wave wave", "right left heel _ right left right left"),
  "wm-whip2": one(["甩两下，举手挥", "Whip twice, the nae nae"], ["右手往前一甩，收，再一甩，停住；右手举到最高，左右挥，四拍", "Throw your right arm straight out, pull it in, throw it out again, hold; then that arm up high, swaying from side to side for four"], ["双脚分开，双手像握着方向盘", "Feet apart, hands on a steering wheel"], [
    [1, 2, ["右脚跟往前点，收回来", "right heel out in front, and back"], ["右拳往前甩直，收回来", "right fist straight out, and back to the wheel"]],
    [3, 4, ["右脚跟再往前点，停住", "right heel out again, and hold"], ["再甩一次，身体往后靠", "out again, leaning back from it"]],
    [5, 8, ["右脚踩回来，左右摇，膝盖弯着", "step the right back in, sway from side to side, knees bent"], ["右手举到最高，左右挥，左手垂着", "right hand all the way up, swaying, the other arm hanging"]],
  ], "whip in whip hold wave wave wave wave", "heel right heel _ right left right left"),
  "wm-stanky": one(["转膝盖（Stanky Leg）", "The stanky leg"], ["右脚尖点在旁边，膝盖往里扣、往外转，四拍；换左脚，四拍；双手跟着甩", "Right leg out on its toes, the knee rolled in, then out, for four; then the left leg for four; your arms swing with it"], ["重心放在左脚，右脚尖点在旁边", "Weight on your left, right toes out to the side"], [
    [1, 4, ["右膝盖往里扣、往外转、往里扣，踩下去", "right knee in, out, in, and step on it"], ["扣进来双手低低甩到身体前面，转出去右手肘抬高", "swing your arms low across you as it goes in, right elbow up as it goes out"]],
    [5, 8, ["换左膝盖：里、外、里，踩下去", "the left knee: in, out, in, and step on it"], ["一样，换左手肘抬高", "the same, with the left elbow"]],
  ], "in out in out in out in out", "tap tap tap right tap tap tap left"),
  "wm-break": one(["扣膝盖（Break Your Legs）", "Break your legs"], ["弯下腰，膝盖往里扣，双手在前面交叉；膝盖往外开，双手往两边打开；一拍一次", "Down over your legs: knees in and arms crossed in front; knees out and arms open; one a beat"], ["双脚站宽，身体往前弯一点", "Feet wide, leaning forward a little"], [[1, 8, ["小小跳一下：膝盖往里扣，再跳一下：往外开", "a little hop with your knees in, a little hop with your knees out"], ["扣进来双手交叉，开出去双手打开", "arms crossed on the way in, open on the way out"]]], "in out in out in out in out", "right right right right right right right right", { slip: ["跳不动就脚不离地，只扣膝盖", "No hopping? Keep your feet down and just knock your knees"] }),
  "wm-bop": one(["横着弹（Bop）", "The bop"], ["往右走：开、并、开、点，拳头在右边胯旁边往回拉；往左走回来，拳头抬到胸前拉", "Off to the right: wide, close, wide, tap, your fists rowing by your right hip; and back to the left with them up at your chest"], ["双脚并拢，双手握拳放在身体前面", "Feet together, fists in front of you"], [
    [1, 4, ["右脚开，左脚并，右脚开，左脚点，每一拍往下弹", "right, together, right, tap, dropping on every beat"], ["两个拳头一起往右边胯旁边拉", "both fists pulled back by your right hip"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, tap"], ["拳头抬到胸前，往左边拉", "fists up at your chest, pulled to the left"]],
  ], "bounce bounce bounce bounce bounce bounce bounce bounce", "right left right tap left right left tap", { hands: "pull pull pull pull pull pull pull pull" }),
  "wm-yule": one(["绕拳头，超人飞（Yule、Superman）", "The yule, and Superman"], ["身体后靠，拳头在右边胯旁边绕，三拍；往左上方一甩；蹲一下；双手往前伸直，右脚往后抬，飞三拍", "Lean back, fists rolling by your right hip for three; fling them out high to the left; down; then both arms straight out in front, right foot up behind you, and fly for three"], ["双脚分开，双手握拳放在右边胯旁边", "Feet apart, fists by your right hip"], [
    [1, 3, ["重心右、左，右脚再踩开一点", "weight right, left, and the right foot wider"], ["拳头在右边胯旁边绕圈", "fists rolling round each other by your right hip"]],
    [4, 4, ["重心甩到左边", "weight over to the left"], ["双手往左上方甩出去", "fling both arms out high to the left"]],
    [5, 5, ["双脚收近，蹲一下", "feet close, and down"], ["双手收到胯旁边", "hands down by your hips"]],
    [6, 8, ["左脚站稳，右脚往后抬", "stand on the left, right foot up behind you"], ["双手往前伸直，身体往前倾：超人", "both arms straight out in front, leaning forward: Superman"]],
  ], "roll roll roll throw down fly fly fly", "right left right left right curl _ _"),
  "wm-duff": one(["抬手肘，甩胯（Duff）", "The duff"], ["右手肘抬高，手放胸前，两拍；换左手肘，两拍；双手打开，交叉；右手肘，左手肘；胯一直左右甩", "Right elbow up high with the hand at your chest, for two; the left, for two; arms open, and crossed; right elbow, left elbow; your hips going all the way through"], SOFT, [
    [1, 2, ["左右换重心，胯用力甩", "rock side to side, hips swinging hard"], ["右手肘抬高，手放在胸前，左手垂着", "right elbow high, the hand at your chest, the left arm down"]],
    [3, 4, null, ["换左手肘", "the left elbow"]],
    [5, 6, null, ["双手往两边打开，再在前面交叉", "arms open, then crossed in front"]],
    [7, 8, null, ["右手肘，左手肘", "right elbow, left elbow"]],
  ], "up hold up hold open cross up up"),
  "wm-me": one(["红衣男孩", "The boy in red"], ["双手交叉抱胸，甩开；右手指自己，手肘撑开；双手往右下方甩，拳头叠起来；双手扶头，往左上方 dab", "Arms crossed, and thrown open; point at yourself, elbows out; swing both arms low to the right, one fist over the other arm; hands by your head, and a dab to the left"], SOFT, [
    [1, 2, ["右脚踩，左脚往左踩开", "step right, step the left out wide"], ["双手交叉在胸前，往两边下方甩开", "arms crossed at your chest, then thrown open, low"]],
    [3, 4, ["重心右、左", "weight right, left"], ["右手指自己胸口，手肘撑开", "right hand at your own chest, then both elbows out"]],
    [5, 6, null, ["双手往右下方甩，右拳叠到左手上面", "both arms low to the right, then your right fist up over the left arm"]],
    [7, 8, ["重心右，左脚踩开", "weight right, step the left out"], ["双手扶着头，往左上方伸直，脸躲进右手臂", "hands by your head, then both arms up to the left, your face tucked behind the right one"]],
  ], "cross open me out low over head whip"),
  "wm-ball": one(["运球投篮", "Dribble, and shoot"], ["右手运球两下，换左手运两下；双手抱球蹲一下，跳投，手腕压下去", "Dribble twice with your right hand, twice with your left; the ball in both hands, bend your knees, and shoot, your wrist snapping over"], ["双脚站宽，膝盖弯着", "Feet wide, knees bent"], [
    [1, 2, ["左右换重心，蹲低一点", "rock side to side, a little low"], ["右手往下拍球，两下", "right hand bounces the ball, twice"]],
    [3, 4, null, ["换左手，两下", "left hand, twice"]],
    [5, 6, ["双脚收近，蹲一下", "feet closer, bend your knees"], ["双手抱球在胸前", "the ball in both hands at your chest"]],
    [7, 8, ["站直", "stand tall"], ["双手往上投出去，右手腕压下去，停住", "up and let it go, right wrist over, and hold it there"]],
  ], "bounce bounce change bounce hold down throw hold"),
  "wm-moms": one(["三位妈妈", "The mothers"], ["左手挎着包，小小地左右踩点，肩膀一边一下；后面四拍，右手小小地挥一挥", "A handbag on your left arm, small steps from side to side, a shoulder each; and for the last four a very small wave"], ["双脚并拢，左手弯着，像挎着包", "Feet together, left arm bent, a handbag on it"], [
    [1, 4, ["右脚小小踩一步，左脚点；左脚踩，右脚点", "a small step right, tap; a small step left, tap"], ["左手挎包不动，肩膀一上一下", "the bag stays where it is, one shoulder up and then the other"]],
    [5, 8, null, ["右手在肩膀旁边小小地挥", "right hand by your shoulder, a tiny wave"]],
  ], "shoulder shoulder shoulder shoulder wave wave wave wave", TAPS),
  "wm-cheer": one(["啦啦队", "The cheerleaders"], ["握拳收胸前，双手举成 V；收，平伸；收，往下打开；拍手，右拳打到头顶", "Fists in at your chest, and up in a V; in, and straight out to the sides; in, and down low; clap, and punch the sky with your right"], ["双脚并拢，双手握拳放在胸前", "Feet together, fists at your chest"], [
    [1, 2, STEP_TAP, ["收在胸前，举成 V", "in at your chest, up in a V"]],
    [3, 4, null, ["收，往两边平伸", "in, straight out to both sides"]],
    [5, 6, null, ["收，往两边下方打开", "in, down low on both sides"]],
    [7, 8, null, ["拍手；右拳打到头顶，左手叉腰", "clap; right fist straight up, left hand on your hip"]],
  ], "in up in out in low clap punch", TAPS),
  "wm-ref": one(["裁判手势", "The referee"], ["双手在胸前绕，走步！右手往右一指；双手比个 T，暂停；双手举直，三分有效", "Arms rolling in front of you: travelling! Point to the right; make a T with your hands: time out; and both arms straight up: it counts"], SOFT, [
    [1, 2, ROCK, ["前臂在胸前绕圈", "forearms rolling in front of your chest"]],
    [3, 4, null, ["右手往右平着一指，左手叉腰", "right arm straight out to the right, left hand on your hip"]],
    [5, 6, null, ["右手平放在左手指尖上，比个 T", "right hand flat on top of your left fingertips: a T"]],
    [7, 8, null, ["双手举直", "both arms straight up"]],
  ], "roll roll point hold high hold up hold"),
  "wm-crowd": one(["看台人浪", "The stand"], ["蹲下去，两拍；双手带着身体站起来举高，两拍；双手在头顶左右挥，四拍", "All the way down for two; rise with your arms going up, for two; then wave both arms over your head from side to side for four"], SOFT, [
    [1, 2, ["膝盖弯下去", "bend your knees, right down"], ["双手放在膝盖前面", "hands in front of your knees"]],
    [3, 4, ["站起来", "up you come"], ["双手从前面举到最高", "arms up in front of you, all the way"]],
    [5, 8, ["左右换重心", "rock side to side"], ["双手在头顶往右挥，往左挥", "both arms over to the right, over to the left"]],
  ], "down down up up wave wave wave wave"),
};
