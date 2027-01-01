// What the teachers say out loud, written out for scripts/voice.py: the words they call on the counts
// (CUES), the counts, what they say between the parts of a lesson, and for every move a lesson teaches
// its name and its one-line how. Prints JSON:  npx tsx scripts/voice-lines.ts > lines.json
import "./page-stub";
import { ROUTINES } from "../src/shared/catalog";
import { CUES } from "../src/shared/realsteps";
import { buildShow } from "../src/shared/show";
import { SONGS } from "../src/shared/songs";
import { setLang } from "../src/client/common";
import { OUTFITS } from "../src/client/stage/outfits";
import { moveHow, moveName } from "../src/client/words";
import type { Move } from "../src/shared/catalog";

/** Between the parts (voice.ts says when): [Chinese, English]. The praise is the screen's own (words.ts praise). */
const LINES: Record<string, [string, string]> = {
  p0: ["漂亮！", "Lovely!"],
  p1: ["跳得真棒！", "Nice!"],
  p2: ["学得真快！", "You've got it!"],
  p3: ["太好了！", "Great!"],
  n1: ["第一个动作！", "First move!"],
  n2: ["第二个！", "Number two!"],
  n3: ["第三个！", "Number three!"],
  n4: ["第四个！", "Number four!"],
  n5: ["第五个！", "Number five!"],
  n6: ["第六个！", "Number six!"],
  n7: ["第七个！", "Number seven!"],
  n8: ["第八个！", "Number eight!"],
  last: ["最后一个！", "Last one!"],
  watch: ["先看我跳！", "Watch me first!"],
  feet: ["只练脚！", "Just the feet!"],
  hands: ["只练双手！", "Just the hands!"],
  slow: ["手脚一起！", "All together!"],
  with: ["跟我跳！", "Now with me!"],
  full: ["原速！", "Full speed!"],
  link: ["连起来！", "Join them up!"],
  again: ["再来一遍！", "One more time!"],
  warm: ["先热热身，跟着我动一动！", "Let's warm up! Move with me!"],
  done: ["学会啦！准备，开跳！", "You've got it! Ready? Let's dance!"],
  cool: ["跳得真好！慢慢放松。", "Great dancing! Now slow it down."],
  up1: ["加油！", "Keep going!"],
  up2: ["就是这样！", "That's it!"],
  up3: ["再大一点！", "Make it bigger!"],
};
const COUNTS: [string, string][] = [["一", "one"], ["二", "two"], ["三", "three"], ["四", "four"], ["五", "five"], ["六", "six"], ["七", "seven"], ["八", "eight"]];

/** What a name or a line is out loud, where the screen's own trips a voice up (letters, another language's names). */
const SPOKEN: Record<string, { zh?: [name?: string, how?: string]; en?: [name?: string, how?: string] }> = {
  // (江南Style and APT. since they're danced as their videos do: 132 and 149 beats a minute leave no time for more)
  "horse-ride": { zh: [undefined, "一拍抬一次膝盖。右，左，右，右。左，右，左，左"], en: [undefined, "A knee up on every beat. Right, left, right, right. Left, right, left, left"] },
  "horse-lasso": { zh: [undefined, "左手横在胸前，右手在头顶甩圈，脚继续骑马"], en: [undefined, "Left arm across your chest, swing the rope over your head, and keep riding"] },
  "sexy-lady": { zh: [undefined, "双手叉腰，左右扭胯，再往右沉下去，滚回来"], en: [undefined, "Hands on hips, side to side, then sink low to the right and roll back up"] },
  "hey-point": { zh: [undefined, "挥拳三下，第四下跨一步，伸手一指"], en: [undefined, "Pump your fists three times, then lunge and point"] },
  "gangnam-bounce": { zh: ["小孩挺胸", "手肘架平，一拍往后掀一下，把胸挺出来"], en: ["Little Psy", "Elbows out, fling them back and pop your chest on every beat"] },
  "disco-point": { zh: [undefined, "左手往天上戳四下，再双手举高左右晃"], en: [undefined, "Jab your left hand at the sky four times, then both arms up and sway"] },
  "apt-monkey": { zh: [undefined, "两只拳头一上一下，一拍换一次"], en: [undefined, "One fist up, one fist down, swap on every beat"] },
  "apt-claps": { zh: [undefined, "右肩旁边拍两下，左肩旁边拍两下"], en: [undefined, "Clap twice by your right shoulder, twice by your left"] },
  "apt-twist": { zh: [undefined, "踮着前脚掌，一拍拧一次，手反着甩"], en: [undefined, "On the balls of your feet, one twist a beat"] },
  "apt-shimmy": { zh: [undefined, "往前弯，抖肩两拍，往后仰，再抖两拍"], en: [undefined, "Lean in and shake for two, lean back and shake for two"] },
  "apt-guitar": { zh: [undefined, "左手握着琴颈，右手抡一大圈，扫弦"], en: [undefined, "Left hand on the neck, swing your right arm round and strum"] },
  "ymca-letters": { zh: ["四个字母", "用双臂摆出四个字母，一拍一个，再踏步拍手"], en: ["The letters", "Spell the four letters with your arms, one a beat, then step and clap"] },
  "ymca-man": { zh: ["指人、喊、拍", "右手指一个人。双拳顶三下。双手围在嘴边喊。拍两下手"], en: [undefined, "Point at somebody. Three pumps with both fists. Shout through your hands. Two claps"] },
  "ymca-ready": { zh: ["拍手、蹲下", "头顶拍四下手。双手打开，晃两下。蹲下去，准备跳起来"], en: [undefined, "Four claps over your head. Arms wide, and shake. Down into a squat, ready to jump up"] },
  "ymca-kick": { zh: [undefined, "右脚踩，左腿往旁边甩出去，拍手。左脚踩，右腿甩出去，拍手"], en: [undefined, "Step right, flick your left leg out, and clap. Step left, flick your right leg out, and clap"] },
  "ymca-side": { zh: [undefined, "转向右边，颠着换脚，一拍拍一下手，四拍。再转向左边"], en: [undefined, "Turn to the right, bounce from foot to foot, a clap on every beat, for four. Then to the left"] },
  "ymca-back": { zh: [undefined, "两步转到背面，踏四步，手肘弯着摆。再两步转回来，拍一下手"], en: [undefined, "Turn your back in two steps. March four, elbows swinging. Two steps round again, and clap"] },
  "aini-hands": { zh: [undefined, "双手伸给两边的朋友。脚跟往后踢两下，再轮流抬膝盖"], en: [undefined, "Hands out to your friends. Heels up behind twice, then knees in turn"] },
  "aini-row": { zh: [undefined, "手还牵着。往右走，左脚从前面跨过去，再走回来"], en: [undefined, "Still hand in hand. To the right, left foot over in front, then back again"] },
  "aini-push": { zh: [undefined, "踢右脚双手举高，合上，打开，叠起来，再往右推四下"], en: [undefined, "Kick right, arms up, together, open, fold. Then push to the right four times"] },
  "aini-arc": { zh: [undefined, "一只手在头顶画彩虹，左右左右；再伸直，抱起来一扭，两边各一次"], en: [undefined, "A rainbow over your head, left, right, left, right. Then arms out, fold and twist, both sides"] },
  "aini-jianzi": { zh: [undefined, "双手叉腰，左右脚轮流往里踢，像踢毽子"], en: [undefined, "Hands on hips, kick each foot up on the inside, like a shuttlecock"] },
  "aini-shy": { zh: [undefined, "双手叠在身前，左右扭五下，头顶拍一下手"], en: [undefined, "Hands folded in front, sway five times, then clap over your head"] },
  "gm-up": { zh: [undefined, "站宽，胯左右甩，一拍一下。两只拳头举在头两边，跟着顶"], en: [undefined, "Feet wide, swing your hips, one a beat. Both fists up beside your head, pumping along"] },
  "gm-shoo": { zh: ["走开走开", "抬右膝盖，双手收到左边。踩下去，往右一甩，像赶猫。再换左边"], en: [undefined, "Right knee up, hands in to your left. Step, and flick them right, like shooing a cat. Then the other side"] },
  "gm-ball": { zh: [undefined, "叉腰看球。右脚退，左脚上，大踢一脚。手搭额头看，双手举高"], en: [undefined, "Hands on hips, look at the ball. Right foot back, left up to it, and kick! Watch it go, then arms up"] },
  "gm-lift": { zh: [undefined, "膝盖夹紧，小碎步。右手从上往下把按钮全按一遍，再夹住腿，左右扭"], en: [undefined, "Knees together, tiny steps. Press every button, top to bottom. Then hands between your knees, and wriggle"] },
  "gm-hug": { zh: [undefined, "抱住自己的肩膀，右边两拍，左边两拍，再右，左。双手一甩，敬礼"], en: [undefined, "Hug your own shoulders. Right for two, left for two, right, left. Arms wide, and salute"] },
  "hc-seaweed": { zh: [undefined, "左手臂横在胸前，右手臂立在上面，手掌一弯一直，四拍。换左手臂"], en: [undefined, "Left forearm across your chest. The right one stands on it, its hand flopping over and up, for four. Then change"] },
  "hc-waves": { zh: [undefined, "双手一起往左边伸直，手掌上下摆，像水波，四拍。再往右边，四拍"], en: [undefined, "Both arms straight out to the left, hands rippling like water, for four. Then to the right, for four"] },
  "hc-storm": { zh: [undefined, "右弓步，往右推，收。左弓步，往左推，收。双手举高，搭肩膀，举高，弯腰"], en: [undefined, "Lunge right and push, and in. Lunge left and push, and in. Arms up, shoulders, up, and down to the floor"] },
  "hc-free": { zh: [undefined, "双手在头两边，手掌一弯一直，四拍。右手举高两拍，指大家两拍"], en: [undefined, "Hands by your head, wrists loose, flopping, for four. Right arm up for two. Point at everybody for two"] },
  "hc-sink": { zh: [undefined, "张开手站直，蹲下去，两次。抬右膝盖，跳开站宽。右手举高"], en: [undefined, "Arms wide and tall, then sink. Twice. Right knee up, and land wide. Right arm up, and down"] },
  "hc-archer": { zh: [undefined, "双脚站宽，双手往右上方拉弓，一拍拉一下，四拍。再换左边，四拍"], en: [undefined, "Feet wide. Draw a bow up to the right, a pull on every beat, for four. Then to the left, for four"] },
  "zx-run": { zh: [undefined, "往右小跑，拳头甩起来。蹲下，双手交叉，再打开，两次"], en: [undefined, "Run to the right, fists pumping. Dip with your arms crossed, and open them wide. Twice"] },
  "zx-willow": { zh: [undefined, "脚在身后点一下，双手过头顶，左右摆。并脚，迈开，往下压"], en: [undefined, "Tap a foot behind you. Step wide, arms swaying over your head. Together, step wide, and press down"] },
  "zx-reach": { zh: ["举、拉、推、开", "往右一大步，双手举高，拉到腰，往右推。手臂叠起来，打开"], en: ["Up, pull, out, open", "A big step right. Both arms up, pull them down, shoot them out. Stack your arms, and open wide"] },
  "zx-swallow": { zh: [undefined, "往右一大步，弯腰，双手往下扫，往上扬。转回来，左手举高"], en: [undefined, "A long step right, fold over, hands sweeping down and up. Back to the front, left arm high"] },
  "zx-jog": { zh: [undefined, "抬右膝盖，拍手，跑三步。抬左膝盖，拍手，跑三步"], en: [undefined, "Right knee up and clap, then three running steps. Left knee and clap, and three more"] },
  "zx-yangge": { zh: [undefined, "右脚往前交叉，左脚往前交叉，退，退。双手往两边甩，腰扭起来"], en: [undefined, "Right foot across, left foot across, back, back. Swing your arms from side to side"] },
  "kt-tray": { zh: [undefined, "右手端盘子，左右并步，扭胯，四拍。左手拿一杯，递出去"], en: [undefined, "A tray on your right palm. Step, tap, hips, for four. Take a glass with your left, and hand it over"] },
  "kt-shaker": { zh: [undefined, "双手摇酒壶，右边两拍，左边两拍。举高倒酒。干杯，喝一口"], en: [undefined, "Shake it by your right shoulder, then your left. Pour from up high. Cheers, and a sip"] },
  "kt-snake": { zh: [undefined, "双手举高，手腕交叉，左右甩胯，四拍。右手滑下来叉腰，再换左手"], en: [undefined, "Arms up, wrists crossed, hips for four. Slide the right hand down to your hip, then the left"] },
  "lev-moon": { zh: [undefined, "双手按在胯边，抖肩四拍。左手指你，收回来。右手打开，指向天空"], en: [undefined, "Palms low, shake your shoulders for four. Left finger at you, and in. Right arm out, and up to the sky"] },
  "lev-need": { zh: [undefined, "左手绕过头顶，打开。转过身，双手举高。回头看，甩胯。转回来，双手打开"], en: [undefined, "Left arm over your head, and out. Turn your back, arms up. Look over your shoulder, hips. Turn, and open"] },
  "lev-shine": { zh: ["挡脸、亮相", "右手挡脸推两下。左手绕头顶，一手高一手低。甩下来，右手一亮，双手打开"], en: [undefined, "Push your palm out, twice. Arm over your head, one up, one down. Sweep, show, and both palms open"] },
  "lev-disco": { zh: [undefined, "左手指天，换右手。双手张开，左边拍一下。左脚踢，双手张开，收回来"], en: [undefined, "Left arm up, then right. Arms wide, clap on the left. Kick your left leg, arms wide, and pull it all in"] },
  "lev-skate": { zh: [undefined, "右脚往右滑一大步，左脚在后面勾起来。往左滑回去。身体往前倾，手臂甩"], en: [undefined, "Glide right, your left foot up behind. Glide back to the left. Lean forward, and swing your arms"] },
  "waka-eh": { zh: [undefined, "合掌在胸口，手肘一高一低，胯一拍一甩。第六拍，双手抛开"], en: [undefined, "Palms together at your heart, elbows up and down, hips on every beat. On six, throw your arms open, and back"] },
  "waka-africa": { zh: [undefined, "合掌甩两下胯。双手到头边张开、收回，来两次。举向天空，再合掌"], en: [undefined, "Two hips, palms together. Hands open by your head and back, twice. Up to the sky, and down to your heart"] },
  "waka-hips": { zh: [undefined, "侧过身，双手举过头顶不动，只有胯在动，一拍甩两下"], en: [undefined, "Turn side on, arms up over your head, quite still. Only your hips move, two swings to a beat"] },
  "waka-stomp": { zh: [undefined, "上身往前倾。右脚跺，抬左膝盖，左脚跺，抬右膝盖。拳头跟着砸"], en: [undefined, "Lean forward. Stamp right, left knee up, stamp left, right knee up, and pound your fists along"] },
  "waka-fall": { zh: [undefined, "往下蹲，双手够地，像摔倒了。站起来，双手举高使劲晃。再来一次"], en: [undefined, "Down you go, hands to the floor. Then stand up, arms in the air, and shake them. And again"] },
  "waka-open": { zh: [undefined, "往右一步，双手大大张开。往前捧给大家，收回来放在心口。再来一遍"], en: [undefined, "Step right, arms wide open. Hold your hands out to everybody, and back to your heart. And again"] },
  "gj-skip": { zh: [undefined, "勾脚，踢出去，像跳着走。右手举高两拍，左手举高两拍"], en: [undefined, "Heel back, kick out, as if you're skipping. Right arm up for two, left arm up for two"] },
  "gj-sing": { zh: [undefined, "甩开袖子，往上甩。左手举高，右手指平。双手举右，举左。踢脚，遮脸"], en: [undefined, "Sleeves open, and flung up. Left arm up, right arm out. Both up right, both up left. Kick, hide your face, and open"] },
  "gj-dance": { zh: [undefined, "双手往右上甩，举高，张开踢右脚，捂嘴。左袖子铺平，脚交叉，停，勾，勾"], en: [undefined, "Arms flung up right, up, open with a kick, hand at your mouth. Left sleeve out flat. Feet: cross, hold, heel, heel"] },
  "gj-flower": { zh: [undefined, "踢右脚，双手像花一样开。往左吹，往右吹，再往左。踢脚，合上"], en: [undefined, "Sleeve out for two, kick, and your arms open like a flower. Blown left, right, left. Kick, and close"] },
  "gj-peek": { zh: [undefined, "弯下腰，右手搭额头，从左慢慢看到右。踢右脚，左手举高，收"], en: [undefined, "Left sleeve out, and in. Bend, hand at your forehead, look slowly from left to right. Kick right, left arm up, and in"] },
  "gj-butterfly": { zh: [undefined, "往前倾，手往后张开像翅膀。右手伸平，一开一合。抬右膝盖，叉腰"], en: [undefined, "Wrap up, arms up. Lean forward, arms back like wings. Right arm out, open and close. Right knee up, hands on hips"] },
  "dyn-stars": { zh: [undefined, "拉衣领，手肘举过头，走两步。踩开，手臂盖过脸，往左大压，往右大压，收"], en: [undefined, "Pull your collar, elbow over your head, two steps. Wide, arm over your face. Deep to the left, deep to the right, and in"] },
  "dyn-fire": { zh: [undefined, "手肘抬起来，双手举高。弯腰踩三步。右手扶帽子，左手抓腰带，顶胯，跳开举手"], en: [undefined, "Elbows up, both arms up. Bow and step three. Hand on your hat, hand on your belt, hips, then jump wide, arms up"] },
  "dyn-funk": { zh: [undefined, "双手抱头。膝盖打开，双手举起，拉下来，往后一仰。走两步，再往左一大步"], en: [undefined, "Hands behind your head. Knees open, arms up, pull them down, lean back. Stroll two, then a big step left, hands over your head"] },
  "dyn-light": { zh: [undefined, "右脚伸直点着，拉弓。站直，双手举着左右扭。双手打开，右腿大踢"], en: [undefined, "Right leg out, draw a bow. Stand up, palms up, twist side to side. Arms wide, and a big kick with your right"] },
  "dyn-nana": { zh: ["往右交叉步", "蹲低往右走。右，后面交叉，右，再右，前面交叉，右手甩上去，停两拍"], en: [undefined, "Get low and go right. Right, behind, right, right, cross over, and fling your right arm up. Hold two"] },
  "dyn-disco": { zh: [undefined, "右手指右上方，指平，往下指。扫到左边，收回来，手到下巴，举过头"], en: [undefined, "Finger up to the right, straight out, then down. Sweep it across, back in, at your chin, over your head"] },
  "uf-walk": { zh: [undefined, "往右走三步，点一下；往左走三步，点一下。身体往后靠，手在下面甩"], en: [undefined, "To the right, three steps and tap. To the left, three and tap. Lean back, arms swinging low"] },
  "uf-hot": { zh: [undefined, "蹲低，双手快快扇风。往两边一甩，再大摇大摆走四步"], en: [undefined, "Get low and fan, fast. Throw both hands out, then stroll four steps"] },
  "uf-watch": { zh: [undefined, "双手一摊，抖肩膀。摇手指，指自己眼睛，再指大家"], en: [undefined, "Arms wide, shoulders. Wag your finger, point at your eyes, then at everyone"] },
  "uf-whip": { zh: [undefined, "蹲低，膝盖往外，弹四下。站起来，右手在头上甩圈"], en: [undefined, "Squat low and bounce, four times. Then up, and whip your right hand round over your head"] },
  "uf-halle": { zh: [undefined, "手心朝上，慢慢往上捧，胯跟着甩。双手举高，再左右打响指"], en: [undefined, "Palms up, lifting higher and higher, hips swinging. Hands up! Then snap from side to side"] },
  "gee-crab": { zh: ["螃蟹步", "叉腰横着走。膝盖往外一开一蹲，往右四步，往左四步"], en: [undefined, "Hands on hips, sideways like a crab. A knee out and sink, four to the right, four to the left"] },
  "gee-sparkle": { zh: [undefined, "双手在头两边闪，一上一下；挡住眼睛；再摇摇手指"], en: [undefined, "Flash your hands beside your head, down and up. Cover your eyes. Then wag a finger"] },
  "gee-surprise": { zh: [undefined, "左手一甩，叉腰，跳起来吓一跳，两次，再晃肩膀"], en: [undefined, "Throw an arm, hands on hips, jump twice, startled, then shoulders"] },
  "gee-shiver": { zh: [undefined, "右手举，左手举，放下来抖肩膀；举拳，缩起来，再来两下螃蟹步"], en: [undefined, "Right arm up, left arm up, drop and shake. Fists up, curl up, then two crab steps"] },
  "gee-scent": { zh: [undefined, "左手亲一下，往右推，叉腰，打开，搭在额头往远看，再侧身跑"], en: [undefined, "Kiss your hand, push right, hands on hips, arm out, look far away, then run"] },
  "apt-stack": { zh: [undefined, "拳头一层一层往上叠，叠到下巴，再甩下去"], en: [undefined, "Stack your fists up to your chin, then throw them down"] },
  "zx-wave-high": { zh: [undefined, "左右并步，双手在头上张开，跟着摆"] },
  // (the exercise's sections by their own names; the ball again, with the other foot)
  "gb-stretch-1": { en: ["The stretch"] },
  "gb-chest-1": { en: ["The chest opener"] },
  "gb-kick-1": { en: ["The kicks"] },
  "gb-side-2": { zh: ["体侧运动"], en: ["The side bend"] },
  "gb-bend-1": { en: ["The forward bend"] },
  "wd-stretch-1": { en: ["The stretch"] },
  "wd-chest-2": { zh: ["扩胸运动"], en: ["The chest opener"] },
  "wd-kick-1": { en: ["The kicks"] },
  "wd-side-1": { en: ["The side bend"] },
  "wd-twist-1": { en: ["The twist"] },
  "wd-jump-1": { zh: [undefined, "跳成弓步，跳回来。再跳，头上拍手。小跳两下，跳开，双臂举高"], en: ["The jumps", "Jump into a left lunge and back; again, clap overhead; two small hops, then apart, arms up and out"] },
  "ff-stretch-1": { zh: [undefined, "左脚往前，双臂斜着举高，绕一圈再举直，然后半蹲，竖起双拳"], en: ["The stretch", "Left foot forward, arms up and out, circle round and up, then half squat with your fists up"] },
  "ff-chest-2": { zh: ["扩胸运动"], en: ["The chest opener"] },
  "ff-kick-1": { en: ["The kicks"] },
  "ff-side-1": { en: ["The side bend"] },
  "ff-twist-2": { zh: ["体转运动", "上一步双手放肩前，再往前伸，蹲一下转向右边，往左迈，双臂举直"], en: ["The twist", "Step up, hands at your shoulders, feet together and reach, dip and twist right, then step left with your arms straight up"] },
  "ff-jump-1": { en: ["The jumps"] },
  "hg-kick-l": { zh: ["换左脚踢"], en: ["Now the left foot"] },
  "wm-whip": { zh: ["甩方向盘，举手挥", "弹两下，右手往前甩，再举高左右挥"], en: [undefined, "Two bounces, throw your right arm straight out, hold, then up high, swaying side to side"] },
  "wm-whip2": { zh: [undefined, "右手往前甩两下，再举到最高，左右挥四拍"], en: [undefined, "Throw your right arm out, twice, then up high, swaying side to side for four"] },
  "wm-stanky": { zh: ["转膝盖", "右脚尖点旁边，膝盖往里扣、往外转，四拍，换左脚"], en: [undefined, "Right leg out on its toes, roll the knee in, and out, for four, then the left leg"] },
  "wm-break": { zh: ["扣膝盖", "弯下腰，膝盖往里扣，双手交叉，往外开，双手打开"], en: [undefined, "Lean down, knees in and arms crossed, knees out and arms open, one a beat"] },
  "wm-bop": { zh: ["横着弹", "往右走三步，拳头往右边拉，往左走回来，拳头抬到胸前"], en: [undefined, "Off to the right, fists rowing by your hip, and back to the left with them up at your chest"] },
  "wm-yule": { zh: ["绕拳头，超人飞", "拳头在胯边绕，往左上甩，蹲下，往前飞"], en: [undefined, "Fists rolling by your hip, fling them up to the left, down, then arms straight out, and fly"] },
  "wm-duff": { zh: ["抬手肘，甩胯", "右手肘抬高，换左手肘，打开、交叉，再来"], en: [undefined, "Right elbow up, left elbow up, arms open, and crossed, then right, left, hips all the way"] },
  "hn-walk": { zh: [undefined, "往前走四步，右腿抬两次，双手往头顶打开"], en: [undefined, "Four steps forward, then your right knee up twice, hands bursting open"] },
  "hn-sleeve": { zh: [undefined, "往右走三步，左手高高扬在后面，往左走三步，换右手扬起来"], en: [undefined, "Three steps right, your left arm flying high behind you, three steps left, the right arm high"] },
  "hn-salute": { zh: [undefined, "右脚跟一点往右拱，左脚跟一点往左拱，再来一遍"], en: [undefined, "Right heel out, and a salute to the right, left heel out, and to the left, and again"] },
  "hn-lift": { zh: [undefined, "走四步，往右捧、往左捧，抬右腿、抬左腿，双手打开"], en: [undefined, "Four steps, lift to the right, lift to the left, then right knee, left knee, hands bursting open"] },
  "hn-open": { zh: [undefined, "往右一步拍手，转过去，双手打开成斜线，换左边"], en: [undefined, "Step right and clap, turn and open your arms in one long line, then to the left"] },
  "hn-sky": { zh: [undefined, "双手从左边甩过头顶，往天上打开，四次，最后勾脚"], en: [undefined, "Both arms over to the left, then open to the sky, four times, with a foot flicked up at the end"] },
  "gx-sweep": { zh: [undefined, "双手交叉，举过头，往右撒开，停，再往左撒开"], en: [undefined, "Cross your hands, up over your head, sweep them out to the right, hold, and again to the left"] },
  "gx-along": { zh: [undefined, "左手举高，右手叉腰，往右走，开、并、开、点，换手走回来"], en: [undefined, "Left arm high, right hand on your hip, side, together, side, tap, then swap arms and come back"] },
  "bx-greet": { zh: [undefined, "右脚跟往右点，抱拳往右拜，收回来，左边再拜，来两遍"], en: [undefined, "Right heel out, fist in palm, bow to the right, and in, then bow to the left, and again"] },
  "bx-cross": { zh: ["交叉，举高", "往前走，双手交叉，绕下来，往上打开，放下，往后退再来一遍"], en: [undefined, "Walking forward, cross your arms, take them round, up into a V, and down, then the same going back"] },
  "bx-wrists": { zh: [undefined, "右脚往前交叉，左脚往前交叉，右脚退，左脚退，一拍提一下手腕"], en: [undefined, "Right foot across, left foot across, back, back, and lift your wrists once a beat"] },
  "bx-knees": { zh: [undefined, "右腿抬起来，双手往头顶炸开，放下，右腿两次，左腿两次"], en: [undefined, "Right knee up, hands burst open over your head, and down, the right knee twice, then the left twice"] },
  "bx-slant": { zh: [undefined, "往前走，左手斜着举高，换右手，左脚跟点，双手摊开，再换右边"], en: [undefined, "Walk forward, left arm up in a slant, then the right, left heel out, palms up, then the right heel"] },
  "bx-swing": { zh: [undefined, "左右踩点，双手往左上方荡两次，再往右上方荡两次"], en: [undefined, "Step and tap, side to side, arms swinging up to the left twice, then up to the right twice"] },
  "hy-fling": { zh: [undefined, "踩哪只脚，甩哪边的手，右、左、右、右，左、右、左、左"], en: [undefined, "Step, and fling that arm up, right, left, right, right, then left, right, left, left"] },
  "hy-low": { zh: [undefined, "往右走两步，再往左走两步，双手荡到左、右、左，停，右、左、右，停"], en: [undefined, "Two steps right, two steps left, arms swinging left, right, left, hold, right, left, right, hold"] },
  "hy-ten": { zh: [undefined, "右脚往前交叉，左脚往前交叉，右脚退，左脚退，手左右甩"], en: [undefined, "Right foot across, left foot across, right back, left back, arms swinging low from side to side"] },
  "hy-cross": { zh: [undefined, "一脚跨过另一脚往前扭，再退回来，手左右摆，最后指右边"], en: [undefined, "Cross your feet going forward, and back again, arms side to side, then point along to the right"] },
  "hy-ball": { zh: [undefined, "往右走，双手滚一个大球，左边、右边，一拍一边，蹲一下，站直"], en: [undefined, "Along to the right, rolling a big ball from side to side, a side a beat, then squat, and up"] },
  "hy-lunge": { zh: [undefined, "往右大弓步，双手甩高，压下来，站起来左手伸平，停，再来一遍"], en: [undefined, "Big lunge to the right, arms thrown up, press them down, stand with your left arm long, hold, and again"] },
  "cb-clap": { zh: [undefined, "右脚踩，右肩旁边拍手，左脚踩，左肩旁边拍手，再来一遍，举到头顶拍"], en: [undefined, "Step right, clap by your right shoulder, step left, clap by your left, and again, over your head"] },
  "cb-hustle": { zh: [undefined, "往后走三步，拍手，往前走三步，右手指向天花板"], en: [undefined, "Three steps back, and clap, three steps forward, and point at the ceiling"] },
  "cb-sax": { zh: [undefined, "双手一上一下抱着萨克斯，往右甩，往左甩，身体往后仰，把它吹上天"], en: [undefined, "Hold a sax, swing it right, swing it left, then lean back and blow it up at the ceiling"] },
  "cb-round": { zh: [undefined, "双手搭着两边的人，一起往右倒、往左倒，四拍，右脚踢一下，左脚踢一下"], en: [undefined, "Arms round the people next to you, lean right, lean left, for four, then a little kick with each foot"] },
  "cs-clerk": { zh: [undefined, "右手平着一指，收回来吹一口，然后右手举高、左手举高，胯往外顶"], en: [undefined, "Aim your right arm like a price gun, blow on it, then one arm up high and the other, hips out"] },
  "cs-florist": { zh: [undefined, "双手举高，拉下来，两次，右手放在耳朵后面听，换左手再听"], en: [undefined, "Both arms up, pull them down, twice, then a hand behind your right ear, and behind your left"] },
  "cs-imagine": { zh: [undefined, "两根手指点着太阳穴，往外放开，再来一次，放得更大"], en: [undefined, "Two fingers of each hand at your temples, open them out, and again, bigger"] },
  "cs-everybody": { zh: [undefined, "往右走三步，双手前后推，拍手，往左走三步，再拍手"], en: [undefined, "Three steps to the right, arms pumping, and clap, three to the left, and clap"] },
  "cs-diagonal": { zh: [undefined, "右脚大弓步，右手往右上，左手往左下，弹四拍，换左边，弹四拍"], en: [undefined, "A long lunge to the right, one arm up, one arm down, and bounce for four, then the other side"] },
  "cs-tube": { zh: [undefined, "双手举高，软软地左右甩，第七拍瘪下去，第八拍弹起来"] },
  "v-step": { zh: ["微字步"] },
  "t-step": { zh: ["曳步踢字步"] },
  "macarena-arms": { zh: [undefined, "右手往前伸，左手也是。翻成手心向上。右手搭左肩，左手搭右肩。右手放脑后，左手也是"], en: [undefined, "Right arm out, then the left. Turn the palms up. Hands to your shoulders, then behind your head"] },
  "macarena-hips": { zh: [undefined, "手放胯前，右、左。手放后兜，右、左。扭三下胯，跳起来往左转"], en: [undefined, "Hands across to your hips, then to your back pockets. Roll your hips three times, jump and turn left"] },
};
const plain = (s: string) => s.replace(/（[^）]*）|\([^)]*\)/g, "").replace(/[「」'"]/g, "").replace(/；/g, "，").replace(/;/g, ",").replace(/·/g, "，").replace(/\s+/g, " ").trim();

/** Who teaches what, and how long they have to say it (s): a look's twelve beats, less a word before it. */
const who: Record<"f" | "m", Record<string, number>> = { f: {}, m: {} };
const moves = new Map<string, Move>();
for (const id of [...SONGS.map((s) => s.id), ...ROUTINES.map((r) => r.id)]) {
  const sex = OUTFITS[id]!.suit.endsWith("-b") ? "m" : "f";
  for (const b of buildShow(id, "learn")!.lead)
    if (b.part === "look" && b.ready && b.count === 5 && b.move) {
      moves.set(b.move.id, b.move);
      const room = (12 * b.ms) / 1000 - 1.5;
      who[sex][b.move.id] = Math.round(Math.min(who[sex][b.move.id] ?? 99, room) * 100) / 100;
    }
}
const out = { who, zh: {} as Record<string, unknown>, en: {} as Record<string, unknown> };
for (const [k, l] of (["zh", "en"] as const).entries()) {
  setLang(l, false);
  out[l] = {
    counts: COUNTS.map((c) => c[k]),
    cues: Object.fromEntries(Object.entries(CUES).map(([id, w]) => [id, w[k]])),
    lines: Object.fromEntries(Object.entries(LINES).map(([id, w]) => [id, w[k]])),
    moves: Object.fromEntries([...moves].map(([id, m]) => [id, { name: SPOKEN[id]?.[l]?.[0] ?? plain(moveName(m)), how: SPOKEN[id]?.[l]?.[1] ?? plain(moveHow(m)) }])),
  };
}
console.log(JSON.stringify(out, null, 1));
