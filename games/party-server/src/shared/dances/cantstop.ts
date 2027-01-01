// Can't Stop the Feeling in words: what everybody in its video dances, a person a move (client/coach/dances/cantstop.ts), a
// word a beat, 113 a minute. Written as the school exercises are (figure.ts). Mirrored like the coach: "right" is your
// right. The words are this site's own.
import type { Figure, Words } from "../figure";

const SOFT: Words = ["双脚分开，膝盖放松", "Feet apart, knees loose"];
const ROCK: Words = ["左右换重心，一拍一下，胯跟着甩", "rock side to side, one a beat, hips and all"];
const STEP_TAP: Words = ["右脚踩、左脚点，左脚踩、右脚点", "step right, tap; step left, tap"];
const RL8 = "right left right left right left right left";
const TAPS = "right tap left tap right tap left tap";
type Line = Figure["lines"][number];
/** eight counts of it: the cue is called for the hands too, unless they have their own */
const one = (name: Words, how: Words, ready: Words, lines: Line[], cue: string, feet = RL8, more: Partial<Figure> = {}): Figure => ({ name, how, ready, lines, cue, feet, hands: cue, held: [], once: true, ...more });

export const CANTSTOP: Readonly<Record<string, Figure>> = {
  "cs-waitress": one(["餐厅服务员", "The waitress"], ["双手摸头发，两拍；双手放在胸前，肩膀和胯左右扭，四拍；往下抚平围裙，右脚跟点出去，叉腰", "Hands up to your hair for two; hands at your chest, shoulders and hips from side to side for four; smooth your apron down, and a heel out with your hands on your hips"], SOFT, [
    [1, 2, ROCK, ["双手摸着两边的头发", "both hands up to your hair"]],
    [3, 6, null, ["双手放在胸前，手心朝下，肩膀一上一下", "hands at your chest, palms down, one shoulder up and then the other"]],
    [7, 8, ["右脚跟往前点，收回来", "right heel out in front, and back"], ["双手往下抚平围裙，叉腰", "smooth your apron down, hands on your hips"]],
  ], "head head shake shake shake shake wipe hip", "right left right left right left heel tap"),
  "cs-imagine": one(["想象一下", "Just imagine"], ["双手两根手指点着太阳穴，两拍；往外一放，两拍；再来一次，放得更大", "Two fingers of each hand at your temples for two, and out it comes for two; again, and bigger"], SOFT, [
    [1, 4, ROCK, ["双手各伸两根手指，点着太阳穴；往外放开", "two fingers of each hand at your temples; then open them out"]],
    [5, 8, null, ["再点太阳穴；这次放到头顶两边", "temples again; and this time out and up high"]],
  ], "point point open open point point open open"),
  "cs-barber": one(["理发师", "The barber"], ["右脚往旁边点，右手跟着往下一甩，收，两次；右手平伸，举高，转一圈，指向右上方", "Right toes out to the side with a low flick of your right hand, and in, twice; the arm out, up, all the way round under it, and point up to the right"], ["双脚并拢，左手叉腰", "Feet together, left hand on your hip"], [
    [1, 4, ["右脚往右点，收；再点，踩回来", "right toes out, in; out, and step in"], ["右手往右下方甩一下手指，收，两次", "flick your right hand low to the side, and in, twice"]],
    [5, 5, ["左脚踩稳", "step on the left"], ["右手往右平伸", "right arm straight out"]],
    [6, 8, ["往右转一圈：右、左、左脚踩开", "all the way round to the right, and land with your feet apart"], ["右手举高，最后指向右上方", "the arm up high, then point up to the right"]],
  ], "whip in whip in out up turn point", "tap tap tap right left turn turn left"),
  "cs-laundry": one(["洗衣房阿姨", "The laundromat"], ["双手抱着自己，双脚交叉往前走两步；双手抓头发，胯左右顶；双手一起往右甩，两拍，往左甩，两拍", "Arms wrapped round yourself, two steps crossing over in front; hands in your hair, a hip each way; then both arms thrown to the right for two, to the left for two"], SOFT, [
    [1, 2, ["右脚往前交叉，左脚往前交叉", "right foot across in front, left foot across"], ["双手抱着腰", "arms wrapped round your waist"]],
    [3, 4, ["右脚踩开，左脚踩开", "step out right, step out left"], ["双手抓着头发", "both hands in your hair"]],
    [5, 8, ["重心右、左、右、左", "weight right, left, right, left"], ["双手一起甩到右边，停一拍；甩到左边，停一拍", "both arms thrown to the right, hold; to the left, hold"]],
  ], "cross cross hip hip whip hold whip hold", "cross cross right left right left right left"),
  "cs-carwash": one(["洗车大爷", "The car wash"], ["膝盖弹起来，手肘打开，双手举在耳朵旁边，一直快快地抖", "Knees bouncing, elbows out, both hands up by your ears, shaking all the way"], ["双脚站宽，双手举在耳朵旁边", "Feet wide, hands up by your ears"], [[1, 8, ["左右弹，一拍一下", "bounce from side to side, one a beat"], ["手肘打开，手掌快快地抖", "elbows out, hands shaking fast"]]], "shake shake shake shake shake shake shake shake"),
  "cs-florist": one(["花店老板", "The florist"], ["双手举高，拉下来，两次；右手放在耳朵后面，往右听，两拍；换左手，往左听，两拍", "Both arms up, and pull them down, twice; a hand behind your right ear, leaning in to hear for two; then the left for two"], SOFT, [
    [1, 4, ROCK, ["双手举高，手肘往下拉，两次", "both arms up, and pull your elbows down, twice"]],
    [5, 6, null, ["右手放在右耳后面，身体往右倒", "right hand behind your right ear, leaning to the right"]],
    [7, 8, null, ["左手放在左耳后面，身体往左倒", "left hand behind your left ear, leaning to the left"]],
  ], "up pull up pull listen listen listen listen"),
  "cs-groove": one(["弯下腰律动", "Low by the car"], ["弯下腰，拳头在胸前一上一下，四拍；双手往两边打开；右手从左手臂上滑下去；双手往前推", "Lean over your knees, fists going up and down in front for four; arms spread; the right hand slides down your left arm; and both palms out in front"], ["双脚站宽，身体往前倾", "Feet wide, leaning forward"], [
    [1, 4, ["左右换重心，膝盖弯着", "rock side to side, knees bent"], ["拳头在胸前一上一下", "fists in front of you, one up and one down"]],
    [5, 5, null, ["双手往两边打开，低低的", "arms spread wide and low"]],
    [6, 7, null, ["左手往前伸，右手从上面滑下去", "left arm out in front, the right hand sliding down it"]],
    [8, 8, null, ["双手心往前推", "both palms pushed out"]],
  ], "roll roll roll roll open brush brush push"),
  "cs-garden": one(["花园甩手", "In the garden"], ["双手甩到右边，打开，甩到左边，打开；再右、左；双手在胸前绕，两拍", "Both arms thrown to the right, wide open, to the left, wide open; right, left; and your arms rolling in front for two"], SOFT, [
    [1, 4, ROCK, ["双手一起甩到右边，往两边打开，甩到左边，再打开", "both arms to the right, open wide, to the left, open wide"]],
    [5, 6, null, ["甩到右边，甩到左边，不打开了", "right, and left, with no stop between"]],
    [7, 8, null, ["前臂在胸前绕圈", "forearms rolling in front of your chest"]],
  ], "whip open whip open whip whip roll roll"),
  "cs-clerk": one(["超市店员", "The clerk"], ["右手往右一指，像扫价枪，收回来吹一口；右手举高，左手举高，胯往外顶，一拍一边，六拍", "Right arm out to the right like a price gun, back in and blow on it; then right arm up high, left arm up high, hips out, one a beat for six"], SOFT, [
    [1, 2, ROCK, ["右手往右平着一指，收到脸前面吹一口", "aim out to the right, then bring it in and blow on it"]],
    [3, 8, null, ["右手举高、左手举高，另一只手叉腰", "right arm up, left arm up, the other hand on your hip"]],
  ], "point you up up up up up up"),
  "cs-clap": one(["两边拍手", "Clap it high"], ["双手打开，右上方拍手，打开，左上方拍手；手肘一收，打开，头顶拍手，双手举高", "Arms open, a clap up to the right, open, a clap up to the left; elbows in sharp, open, a clap over your head, and both arms up"], ["双脚并拢，双手打开", "Feet together, arms open"], [
    [1, 4, STEP_TAP, ["打开，右上方拍；打开，左上方拍", "open, clap up to the right; open, clap up to the left"]],
    [5, 6, null, ["双手收到胸前，手肘抬平，再打开", "hands in at your chest with your elbows up, and open"]],
    [7, 8, null, ["头顶拍手，双手举高", "clap over your head, and both arms up"]],
  ], "open clap open clap in open clap up", TAPS),
  "cs-donut": one(["甜甜圈店", "The donut shop"], ["弯下去，双手从右边捞，上来绕手；从左边捞，上来绕手；绕手扭四拍", "Down, and scoop it up on your right, hands rolling as you come up; scoop on your left, and roll; then roll and twist for four"], ["双脚站宽，膝盖放松", "Feet wide, knees loose"], [
    [1, 4, ["重心右、左、右、左，蹲一下起来一下", "weight right, left, right, left: down, up, down, up"], ["双手从右下方捞，起来绕；从左下方捞，起来绕", "scoop low on the right, up and roll; scoop low on the left, up and roll"]],
    [5, 8, null, ["前臂在胸前一直绕", "forearms rolling in front of your chest"]],
  ], "scoop roll scoop roll roll roll roll roll"),
  "cs-dryer": one(["甩干机", "The dryer"], ["整个人往右甩出去，双手打开；缩成一团；往左甩出去；缩成一团；再来一遍", "Throw yourself out to the right, arms wide; curl up small; out to the left; curl up; and again"], ["双脚站宽", "Feet wide"], [
    [1, 4, ["重心甩到右边，停；甩到左边，停", "weight out to the right, hold; out to the left, hold"], ["双手打开，抱住自己；打开，抱住自己", "arms wide, hug yourself; arms wide, hug yourself"]],
    [5, 8, ["再来一遍：右边，左边", "again: right, and left"], ["打开、抱住、打开、抱住，头发也甩起来", "wide, hug, wide, hug, and let your hair fly"]],
  ], "whip hug whip hug whip hug whip hug", "right _ left _ right _ left _"),
  "cs-skater": one(["滑板小子", "The skater"], ["跳开蹲低；双手平伸，像波浪一样传过去，两拍；平伸；双手扶帽子往下躲，弹起来，双手平伸", "Jump wide and sit low; arms out level, a wave through them for two; level; duck with your hands at your cap, up you pop, and level again"], ["准备跳开", "Ready to jump wide"], [
    [1, 1, ["跳开，蹲低", "jump wide, and down"], ["双手放在膝盖前面", "hands in front of your knees"]],
    [2, 5, ["蹲着，左右弹", "stay low, bouncing side to side"], ["双手往两边平伸；右高左低，左高右低；再平伸", "arms out level; right up, left down; left up, right down; level"]],
    [6, 8, null, ["双手扶帽子低头躲，举高，平伸", "duck with your hands at your cap, arms up, and level"]],
  ], "down open wave wave open down up open"),
  "cs-brush": one(["打响指，掸肩膀", "Snap, and brush it off"], ["右手打响指，左手打响指，双手举起来抖；右手掸左肩膀两下，左手掸右肩膀两下", "Snap up with your right, snap with your left, both hands up; brush your left shoulder twice with your right hand, your right shoulder twice with your left"], SOFT, [
    [1, 2, ["右脚踩、左脚点", "step right, tap"], ["右手在头旁边打一下响指", "a snap up by your head with your right"]],
    [3, 4, ["左脚踩、右脚点", "step left, tap"], ["左手打一下响指，双手举高", "a snap with your left, then both hands up"]],
    [5, 8, ["再踩、点，踩、点", "step, tap; step, tap"], ["右手掸左肩膀两下，左手掸右肩膀两下", "brush your left shoulder twice, then your right shoulder twice"]],
  ], "snap hold snap up brush brush brush brush", TAPS),
  "cs-suit": one(["西装大叔", "The man in the suit"], ["右手臂从头顶绕过去，放下来，双手拉衣领；换左手臂绕，放下来；双手搭肩膀，打开", "Your right arm goes right over your head, and drops; straighten your lapels; the left arm over, and drops; hands on your shoulders, and open"], ["双脚并拢站直", "Feet together, standing tall"], [
    [1, 3, ["小小地左右换重心", "small shifts from side to side"], ["右手臂从头顶绕过去，落到胸前，双手拉一下衣领", "right arm over your head, down to your chest, then pull your lapels straight"]],
    [4, 5, null, ["左手臂从头顶绕过去，落到胸前", "left arm over your head, and down to your chest"]],
    [6, 8, null, ["双手搭肩膀，手肘抬高；往外打开，停住", "hands on your shoulders, elbows high; open them out, and hold"]],
  ], "over down pull over down shoulder open hold"),
  "cs-hop": one(["跳起来，转一圈", "Kick, and round"], ["右脚踩，左脚踩，双手打开；右脚踢过去，双手举高；落地蹲一下；转一圈，双手举高", "Step right, step left with your arms wide; kick your right foot across, both arms up; land low; and all the way round, arms up at the end"], SOFT, [
    [1, 2, ["右脚踩，左脚踩", "step right, step left"], ["双手往两边打开", "open your arms wide"]],
    [3, 5, ["右脚往左前方踢，踩回来，左脚踩开", "kick your right foot across, step it back, step the left out"], ["双手举高，再放下来", "both arms up, then down"]],
    [6, 8, ["往右转一圈：右、左、左脚踩开", "all the way round to the right, and land with your feet apart"], ["双手收在胸前转，最后举高", "arms in as you turn, then up"]],
  ], "right open kick down down turn turn up", "right left kick right left turn turn left"),
  "cs-tv": one(["电视店店员", "The TV shop"], ["双手放胸前，往两边打开；双手框住脸，举高；收回胸前，右手甩出去，举高，摸头发", "Hands on your chest, and out; frame your face, and up; back to your chest, the right arm out, up high, and into your hair"], SOFT, [
    [1, 2, ROCK, ["双手交叉放胸前，往两边打开", "hands crossed on your chest, then out to the sides"]],
    [3, 4, null, ["双手框住脸，往头顶举", "hands framing your face, then up over your head"]],
    [5, 8, null, ["收回胸前；右手往右下方甩，举到右上方，再摸头发", "back to your chest; the right arm out low, up high to the right, and a hand to your hair"]],
  ], "heart out front up heart out up head"),
  "cs-run": one(["原地跑步舞", "The running man"], ["抬右膝，踩下去，左脚往后滑；抬左膝，踩下去，右脚往后滑；一拍一次，双手跟着摆", "Right knee up, step, and the left foot slides back; left knee up, step, and the right slides back; one a beat, arms swinging"], ["双脚并拢，握拳", "Feet together, fists closed"], [[1, 8, ["一拍抬一次膝盖：右、左，落下去的时候另一只脚往后滑", "a knee on every beat, right, left; as it comes down the other foot slides back"], ["握拳，和膝盖反着摆", "fists swinging against your knees"]]], "knee knee knee knee knee knee knee knee", "knee knee knee knee knee knee knee knee", { hands: "whip whip whip whip whip whip whip whip", slip: ["滑不了就原地高抬腿", "Can't slide? Just lift your knees"] }),
  "cs-boy": one(["泳池小孩", "The boy by the pool"], ["双手秀肌肉，两拍；双手叉腰，胯右、左；握拳在肚子前面一使劲，两拍；右手秀，左手秀", "Show your muscles for two; hands on your hips, bump right, bump left; fists at your belly and squeeze for two; the right arm, and the left"], SOFT, [
    [1, 2, ROCK, ["双手弯起来秀肌肉，使劲两下", "both arms bent, showing your muscles, twice"]],
    [3, 4, null, ["双手叉腰，胯往右顶、往左顶", "hands on your hips, bump right, bump left"]],
    [5, 6, null, ["握拳在肚子前面，使劲两下", "fists together at your belly, squeeze twice"]],
    [7, 8, null, ["右手秀肌肉，换左手，另一只手叉腰", "right arm up, then the left, the other hand on your hip"]],
  ], "up up hip hip in in up up"),
  "cs-mechanic": one(["修车师傅", "The mechanic"], ["双手插在腰带上，肩膀一上一下，膝盖弹，六拍；往右看一眼，往左看一眼", "Thumbs in your belt, one shoulder up and then the other, knees bouncing, for six; a look to the right, a look to the left"], ["双脚站宽，双手放在腰带上", "Feet wide, thumbs in your belt"], [
    [1, 6, ["左右弹，一拍一下", "bounce from side to side, one a beat"], ["手不动，肩膀一上一下", "hands stay, shoulders go up and down"]],
    [7, 8, null, ["头往右看，往左看", "look to the right, look to the left"]],
  ], "shoulder shoulder shoulder shoulder shoulder shoulder look look", RL8, { hands: "hold hold hold hold hold hold look look" }),
  "cs-roll": one(["侧面波浪", "Roll it, side on"], ["转向右边，双手往下够，胸口往上一卷，双手收回来，三次；转回正面，右手托下巴", "Turn to the right: reach down in front, and roll up through your chest as your hands come in, three times; round to the front with a hand at your chin"], ["转向右边，双脚一前一后", "Turned to the right, one foot in front of the other"], [
    [1, 6, ["重心前后换", "weight from foot to foot"], ["双手往前往下够，收回来，胸口跟着一卷，三次", "reach forward and down, pull back and let your chest roll up, three times"]],
    [7, 8, ["转回正面：右、左", "round to the front: right, left"], ["右手托下巴，左手扶着右手肘", "right hand at your chin, left hand under that elbow"]],
  ], "down roll down roll down roll head hold"),
  "cs-star": one(["转一圈，变星星", "Round, and a star"], ["往右转一圈，三拍；缩成一团蹲下；跳开，双手举高，弹四拍", "All the way round to the right in three; curl up small; then jump open with both arms up, and bounce for four"], ["双脚并拢，双手收在胸前", "Feet together, arms in"], [
    [1, 3, ["往右转一圈：右、左、右", "all the way round to the right: right, left, right"], ["双手收在胸前", "arms in at your chest"]],
    [4, 4, ["左脚踩稳，蹲一下", "the left foot down, and bend your knees"], ["双手抱住自己", "hug yourself"]],
    [5, 8, ["跳开，左右弹", "jump open, and bounce side to side"], ["双手举高，打开成星星", "both arms up and open: a star"]],
  ], "turn turn turn down up up up up"),
  "cs-everybody": one(["大家一起跳", "Everybody"], ["往右走三步，双手前后推，第四拍拍手；往左走三步，再拍手", "Three steps to the right, arms pumping back and forth, and clap on four; three steps to the left, and clap"], ["双脚并拢，握拳", "Feet together, fists closed"], [
    [1, 4, ["右脚开，左脚并，右脚开，左脚点", "right, together, right, tap"], ["双手往后、往前、往后，拍手", "arms back, forward, back, and clap"]],
    [5, 8, ["左脚开，右脚并，左脚开，右脚点", "left, together, left, tap"], ["双手往后、往前、往后，拍手", "arms back, forward, back, and clap"]],
  ], "right together right clap left together left clap", "right left right tap left right left tap", { hands: "pull push pull clap pull push pull clap" }),
  "cs-diagonal": one(["斜斜一条线", "One long line"], ["右脚大弓步，右手往右上方，左手往左下方，伸成一条线，弹四拍；换左边，弹四拍", "A long lunge to the right, right arm up, left arm down, one line from the floor to the sky, and bounce for four; then the left for four"], SOFT, [
    [1, 4, ["右脚往右一大步，膝盖弯着弹", "a big step to the right, bouncing on that knee"], ["右手伸到右上方，左手伸到左下方", "right arm up to the right, left arm down to the left"]],
    [5, 8, ["重心换到左边，弹", "over to the left, and bounce"], ["左手伸到左上方，右手伸到右下方", "left arm up to the left, right arm down to the right"]],
  ], "right up up up left up up up", "right bounce bounce bounce left bounce bounce bounce", { hands: "up up up up change up up up" }),
};
