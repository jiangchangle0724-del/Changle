// 第三套全国中小学生广播体操《七彩阳光》: what each figure is called, how it's done, what's called on the counts,
// and on which of them you stand still. The figures themselves are in client/coach/exercise.ts, from the film.
// Written here once, started to the left as the school does it; the same figure started to the right (`…-r`)
// is this one with its lefts and rights changed over. The words are this site's own.
import type { Move } from "./catalog";
import { otherWay, real, swapCue, swapped, type Cue } from "./realsteps";
import type { Steps } from "./steps";

type Words = readonly [zh: string, en: string];
interface Figure {
  name: Words;
  /** in one line (a teacher says it) */
  how: Words;
  ready: Words;
  lines: Parameters<typeof real>[2];
  /** called on the counts: of all of it, of the feet alone, of the hands alone */
  cue: string;
  feet: string;
  hands: string;
  /** the counts to stand still on */
  held: readonly number[];
  tip?: Words;
  slip?: Words;
  /** it's the same to both sides, or it goes to both: there's no other way round */
  once?: true;
}

const DOWN: Words = ["手放下", "arms down"];
const BACK: Words = ["收回来站好", "back to standing"];
const STAND: Words = ["双脚并拢站直，手放在身体两边", "Feet together, standing tall, arms at your sides"];
const FRONT: Words = ["双臂往前伸平", "both arms straight out in front"];
const WIDE: Words = ["双臂往两边伸平", "both arms straight out to the sides"];

const FIGURES: Readonly<Record<string, Figure>> = {
  "gb-ready-1": {
    name: ["预备节（一）", "Get ready, 1"],
    how: ["双臂慢慢抬成一个大 V，再踮脚四下，手腕跟着转", "Float your arms up into a big V, then rise on your toes four times, twisting your wrists"],
    ready: STAND,
    lines: [
      [1, 4, null, ["双臂从两边慢慢抬起来，抬成一个大 V，抬头", "arms float up from your sides into a big V, chin up"]],
      [5, 8, ["踮脚四下，一拍一下", "up on your toes four times, once a count"], ["五指张开，手腕跟着转", "fingers spread, wrists twisting with it"]],
    ],
    cue: "raise _ _ _ toes toes toes toes",
    feet: "_ _ _ _ toes toes toes toes",
    hands: "raise _ _ _ turn turn turn turn",
    held: [2, 3, 4],
    tip: ["慢慢抬，数到 4 才到最高", "Take all four counts to get up there"],
    once: true,
  },
  "gb-ready-2": {
    name: ["预备节（二）", "Get ready, 2"],
    how: ["双手在头上交叉，从脸前落下来打开，再踮脚四下", "Cross your hands overhead, bring them down past your face and open; then rise on your toes four times"],
    ready: ["双臂还举在头上，成一个 V", "Arms still up in the V"],
    lines: [
      [1, 2, null, ["双手在头上交叉，从脸前面落下来", "hands cross overhead and come down past your face"]],
      [3, 4, null, ["往两边打开，放低", "and open out, low"]],
      [5, 8, ["踮脚四下", "up on your toes four times"], ["手腕跟着转", "wrists twisting"]],
    ],
    cue: "cross _ open _ toes toes toes toes",
    feet: "_ _ _ _ toes toes toes toes",
    hands: "cross _ open _ turn turn turn turn",
    held: [2, 4],
    once: true,
  },
  "gb-ready-3": {
    name: ["预备节（三）", "Get ready, 3"],
    how: ["往左迈一步，左臂伸平，看过去；收回来，再换右边", "Step left, left arm out, look along it; back; then the same to the right"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚往左迈一步", "left foot steps out to the left"], ["左臂往左伸平，右臂弯在胸前，头转向左边", "left arm straight out, right arm bent at your chest, look left"]],
      [3, 4, BACK, DOWN],
      [5, 6, ["右脚往右迈一步", "right foot steps out to the right"], ["右臂往右伸平，左臂弯在胸前，头转向右边", "right arm straight out, left arm bent at your chest, look right"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "left _ home _ right _ home _",
    feet: "left _ home _ right _ home _",
    hands: "out _ home _ out _ home _",
    held: [2, 4, 6, 8],
    once: true,
  },
  "gb-ready-4": {
    name: ["预备节（四）", "Get ready, 4"],
    how: ["踮脚，双臂往前，放下；再叉腰踮三下", "Rise with your arms in front, and down; then hands on your hips for three more"],
    ready: STAND,
    lines: [
      [1, 2, ["踮一下脚", "up on your toes once"], FRONT],
      [3, 4, ["再踮一下", "and once more"], DOWN],
      [5, 7, ["踮脚三下", "three times more"], ["双手叉腰", "hands on your hips"]],
      [8, 8, ["站好", "stand"], DOWN],
    ],
    cue: "front _ home _ toes toes toes home",
    feet: "toes _ toes _ toes toes toes _",
    hands: "front _ home _ hip _ _ home",
    held: [2, 4],
    once: true,
  },

  "gb-stretch-1": {
    name: ["伸展运动（左）", "Stretch, left"],
    how: ["左脚尖往前点，双臂往前；再半蹲，左臂伸平，右臂举直", "Left toe forward, arms in front; then a half squat, left arm out, right arm up"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚尖往前点一下", "left toe taps out in front"], FRONT],
      [3, 4, BACK, DOWN],
      [5, 6, ["膝盖弯，半蹲", "bend your knees, halfway down"], ["左臂往左伸平，右臂举直，头转向左边", "left arm straight out to the left, right arm straight up, look left"]],
      [7, 8, ["站起来", "stand up"], ["手从两边放下", "arms down through the sides"]],
    ],
    cue: "front _ home _ raise _ home _",
    feet: "forward _ home _ squat _ up _",
    hands: "front _ home _ raise _ home _",
    held: [2, 4, 6, 8],
    tip: ["手臂伸直，像要够到墙", "Reach as if you could touch the wall"],
  },
  "gb-stretch-2": {
    name: ["伸展二（左）", "Stretch 2, left"],
    how: ["踮脚举臂，蹲下交叉，再迈左脚，双臂举成 V", "Up on your toes, down and cross, then step left with your arms in a V"],
    ready: STAND,
    lines: [
      [1, 2, ["踮起脚", "up on your toes"], ["双臂从两边举到头顶，抬头", "arms up overhead through the sides, chin up"]],
      [3, 4, ["半蹲", "bend your knees, halfway down"], ["双手落下来，在身前交叉，低头", "hands come down and cross in front, head down"]],
      [5, 6, ["左脚往左迈一步", "left foot steps out to the left"], ["双臂往斜上方举成 V，抬头", "arms up in a V, chin up"]],
      [7, 8, BACK, ["手从两边放下", "arms down through the sides"]],
    ],
    cue: "raise _ squat _ raise _ home _",
    feet: "toes _ squat _ left _ home _",
    hands: "raise _ cross _ raise _ home _",
    held: [2, 4, 6, 8],
  },

  "gb-chest-1": {
    name: ["扩胸运动（左）", "Open chest, left"],
    how: ["握拳、前伸、后拉、再前伸；左脚往前，双臂打开挺胸", "Fists up, reach, pull back, reach; then left foot forward and open your chest"],
    ready: STAND,
    lines: [
      [1, 1, ["膝盖弯一下", "bend your knees"], ["双手握拳，小臂竖在胸前", "make fists, forearms upright at your chest"]],
      [2, 2, ["站直", "straight again"], FRONT],
      [3, 3, null, ["手肘弯着往后拉", "elbows bent, pull them back"]],
      [4, 4, null, ["再往前伸平", "and out in front again"]],
      [5, 6, ["左脚往前迈一步", "left foot steps forward"], ["双臂往两边打开，手心朝上，挺胸", "arms wide, palms up, chest out"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "in front pull front open _ home _",
    feet: "squat up _ _ forward _ home _",
    hands: "in front pull front open _ home _",
    held: [6, 8],
    tip: ["往后拉的时候夹一下肩胛骨，坐久了的人最该做这一节", "Squeeze your shoulder blades as you pull: just what a day of sitting asks for"],
  },
  "gb-chest-2": {
    name: ["扩胸二（左）", "Open chest 2, left"],
    how: ["转向左边，前伸后拉，再弓步打开双臂", "Turn to the left, reach and pull, then a lunge with your arms wide"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚往左迈一步，身体转向左边", "left foot steps to the left, and turn to face that way"], ["小臂竖在身前", "forearms upright in front of you"]],
      [3, 3, null, ["手肘弯着往后拉", "elbows bent, pull them back"]],
      [4, 4, null, ["往前伸平", "and out in front"]],
      [5, 6, ["左膝弯下去，成弓步", "left knee bends into a lunge"], ["双臂往两边打开，挺胸", "arms wide, chest out"]],
      [7, 8, ["转回来站好", "turn back and stand"], DOWN],
    ],
    cue: "turn _ pull front big _ home _",
    feet: "left _ _ _ big _ home _",
    hands: "raise _ pull front open _ home _",
    held: [2, 6, 8],
  },

  "gb-kick-1": {
    name: ["踢腿运动（左）", "Kicks, left"],
    how: ["左脚上一步，右腿往前踢；再右、左点地，小臂平放胸前", "Left foot forward, kick with your right; then a toe out to each side, forearms level"],
    ready: STAND,
    lines: [
      [1, 1, ["左脚往前迈一小步", "left foot takes a small step forward"], FRONT],
      [2, 2, ["右腿伸直往前踢", "right leg kicks out in front, straight"], ["双臂往后摆", "arms swing back"]],
      [3, 3, ["右脚落回原处", "right foot back where it was"], FRONT],
      [4, 4, ["左脚收回来", "left foot back"], DOWN],
      [5, 5, ["左膝弯，右脚往右点地", "left knee bends, right toe out to the right"], ["小臂平放在胸前", "forearms level at your chest"]],
      [6, 6, BACK, DOWN],
      [7, 7, ["右膝弯，左脚往左点地", "right knee bends, left toe out to the left"], ["小臂平放在胸前", "forearms level at your chest"]],
      [8, 8, BACK, DOWN],
    ],
    cue: "front kick front home right home left home",
    feet: "left kick back home right home left home",
    hands: "front down front home in home in home",
    held: [],
    slip: ["踢不高没关系，腿伸直就好，人别往后仰", "A low kick is fine: keep the leg straight and don't lean back"],
  },
  "gb-kick-2": {
    name: ["踢腿二（左）", "Kicks 2, left"],
    how: ["叉腰抬左膝、右膝，左腿往旁边踢；再抬膝，双臂伸平", "Hands on hips: left knee, right knee, left leg out to the side; then a knee up with your arms wide"],
    ready: ["双脚并拢，双手叉腰", "Feet together, hands on your hips"],
    lines: [
      [1, 1, ["抬左膝", "left knee up"], ["双手叉腰", "hands on your hips"]],
      [2, 2, ["换右膝", "right knee up"], null],
      [3, 3, ["左腿往左边踢", "left leg kicks out to the left"], null],
      [4, 4, BACK, DOWN],
      [5, 5, ["抬右膝", "right knee up"], ["双臂往两边伸平，头转向右边", "arms straight out to the sides, look right"]],
      [6, 6, BACK, DOWN],
      [7, 7, ["抬左膝", "left knee up"], ["双臂往两边伸平，头转向左边", "arms straight out to the sides, look left"]],
      [8, 8, BACK, DOWN],
    ],
    cue: "knee knee kick home knee home knee home",
    feet: "knee knee kick home knee home knee home",
    hands: "hip _ _ home open home open home",
    held: [],
  },

  "gb-side-1": {
    name: ["体侧运动（左）", "Side bend, left"],
    how: ["手搭肩踮脚两下，拍手两下，左脚跟点地，身体往左倒", "Fingers on your shoulders, two rises, two claps, then left heel out and lean left"],
    ready: STAND,
    lines: [
      [1, 2, ["踮脚两下", "up on your toes twice"], ["指尖搭在肩膀上，手肘抬平", "fingertips on your shoulders, elbows level"]],
      [3, 4, ["再踮两下", "twice more"], ["在下巴前面拍两下手", "clap twice in front of your chin"]],
      [5, 6, ["右膝弯，左脚跟往左边点地", "right knee bends, left heel out to the left"], ["双手叉腰，身体往左边倒", "hands on your hips, lean to the left"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "toes toes clap clap heel _ home _",
    feet: "toes toes toes toes heel _ home _",
    hands: "shoulder _ clap clap hip _ home _",
    held: [6, 8],
  },
  "gb-side-2": {
    name: ["体侧二（左）", "Side bend 2, left"],
    how: ["双臂往前，左臂举直放下，再举右臂，往左弯腰", "Arms in front, left arm up and down, then right arm over your head and bend left"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚往左迈一步", "left foot steps out to the left"], FRONT],
      [3, 4, null, ["左臂举直，再从旁边落下来", "left arm straight up, and down through the side"]],
      [5, 6, null, ["左手叉腰，右臂举过头，身体往左边弯", "left hand on your hip, right arm over your head, bend to the left"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "front _ raise _ bend _ home _",
    feet: "left _ _ _ _ _ home _",
    hands: "front _ raise _ bend _ home _",
    held: [2, 6, 8],
    slip: ["往旁边弯，不是往前弯：肩膀和胯在一条线上", "Bend sideways, not forwards: shoulders right above your hips"],
  },

  "gb-twist-1": {
    name: ["体转运动（左）", "Twist, left"],
    how: ["双手举高交叉两下，转向左边，再转向右边", "Cross your hands overhead twice, twist left, then twist right"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚往左迈一步", "left foot steps out to the left"], ["双手举高，在头上交叉晃两下", "arms up, hands crossing overhead twice"]],
      [3, 4, null, ["左手叉腰，右手放在脑后，上身转向左边", "left hand on your hip, right hand behind your head, twist to the left"]],
      [5, 6, null, ["右手叉腰，左臂伸直，上身转向右边", "right hand on your hip, left arm straight out, twist to the right"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "cross cross turn _ turn _ home _",
    feet: "left _ _ _ _ _ home _",
    hands: "cross cross turn _ turn _ home _",
    held: [4, 6, 8],
    tip: ["脚别动，从腰开始转", "Feet still: the twist comes from your waist"],
  },
  "gb-twist-2": {
    name: ["体转二（左）", "Twist 2, left"],
    how: ["蹲一点，双臂往前；转向左边看左手，再转向右边", "A small squat, arms in front; twist left and look at your left hand, then twist right"],
    ready: STAND,
    lines: [
      [1, 2, ["左脚往左迈一步，蹲一点", "left foot steps out to the left, knees bent"], FRONT],
      [3, 4, ["站直", "straighten up"], ["左臂往左打开，右臂弯在胸前，转向左边，眼睛看左手", "left arm opens to the left, right arm bent at your chest, twist left and look at your left hand"]],
      [5, 6, null, ["右手叉腰，左臂弯在胸前，转向右边", "right hand on your hip, left arm bent at your chest, twist right"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "squat _ turn _ turn _ home _",
    feet: "left _ up _ _ _ home _",
    hands: "front _ turn _ turn _ home _",
    held: [2, 4, 6, 8],
  },

  "gb-bend-1": {
    name: ["腹背运动（左）", "Bend over, left"],
    how: ["小臂叠起来，迈左脚弯腰，双臂往后打开，再往下交叉", "Fold your arms, step left and bend, arms back like wings, then cross them down low"],
    ready: STAND,
    lines: [
      [1, 2, ["膝盖弯一下", "bend your knees"], ["两条小臂叠在胸前", "fold your forearms at your chest"]],
      [3, 4, ["左脚往左迈一大步", "left foot takes a big step to the left"], ["上身往前弯，双臂往后上方打开，抬头", "bend forward, arms back and up like wings, look up"]],
      [5, 6, null, ["再往下弯，双手在下面交叉", "bend lower, arms crossing down below"]],
      [7, 8, BACK, DOWN],
    ],
    cue: "squat _ bend _ cross _ home _",
    feet: "squat _ left _ _ _ home _",
    hands: "in _ fly _ cross _ home _",
    held: [2, 4, 6, 8],
    slip: ["背要平，从胯开始弯；腰不好的人弯到一半就行", "Keep your back flat and bend from the hips. With a bad back, go halfway"],
  },
  "gb-bend-2": {
    name: ["腹背二（左）", "Bend over 2, left"],
    how: ["双手举高打开，弯腰够地板，再蹲下去扶膝盖", "Hands up and open, reach for the floor, then squat with your hands on your knees"],
    ready: STAND,
    lines: [
      [1, 1, ["左脚往左迈一步", "left foot steps out to the left"], ["双手在头上交叉", "hands cross overhead"]],
      [2, 2, null, ["往两边打开成 V", "and open into a V"]],
      [3, 4, null, ["弯下腰，手指去够地板", "bend down and reach your fingers for the floor"]],
      [5, 6, ["左脚收回来，蹲下去", "left foot in, and squat right down"], ["双手扶膝盖，抬头", "hands on your knees, look up"]],
      [7, 8, ["站起来", "stand up"], DOWN],
    ],
    cue: "cross open down _ squat _ up _",
    feet: "left _ _ _ squat _ up _",
    hands: "cross open down _ in _ home _",
    held: [4, 6, 8],
    slip: ["够不到地板没关系，膝盖可以弯一点", "Can't reach the floor? Bend your knees a little"],
  },

  "gb-jump-1": {
    name: ["跳跃运动（左）", "Jumps, left"],
    how: ["跳着拍手，左边两下，右边两下，再踢着脚跟跳三步", "Hop and clap, twice on the left, twice on the right, then three hops kicking your heels back"],
    ready: ["双脚并拢，双手抬到胸前", "Feet together, hands up at your chest"],
    lines: [
      [1, 2, ["双脚并着跳两下", "two hops, feet together"], ["在左肩旁边拍两下手，头转向左边", "two claps by your left shoulder, look left"]],
      [3, 4, ["再跳两下", "two hops more"], ["换到右肩旁边拍两下", "two claps by your right shoulder"]],
      [5, 7, ["左、右、左，一脚一跳，另一只脚跟往后踢", "left, right, left: a hop on each, the other heel kicking back"], ["双臂弯着打开，往前绕圈", "bent arms out wide, circling forward"]],
      [8, 8, ["双脚落地站好", "land on both"], DOWN],
    ],
    cue: "clap clap clap clap hop hop hop home",
    feet: "hop hop hop hop left right left hop",
    hands: "clap clap clap clap open roll roll home",
    held: [],
    slip: ["楼下住人？踮脚代替跳，手照做", "Someone living downstairs? Rise on your toes instead of jumping, and keep the arms"],
  },
  "gb-jump-2": {
    name: ["开合跳", "Jumping jacks"],
    how: ["开合跳：双臂前、上、两边、收，再两边、收", "Jumping jacks: arms in front, arms up, out, in, out, in"],
    ready: STAND,
    lines: [
      [1, 2, ["跳开，再原地跳一下", "jump your feet apart, and hop there once"], FRONT],
      [3, 4, ["跳回来并拢，再跳一下", "jump them together, and hop once"], ["双臂举直", "both arms straight up"]],
      [5, 5, ["跳开", "apart"], WIDE],
      [6, 6, ["跳回来", "together"], DOWN],
      [7, 7, ["跳开", "apart"], WIDE],
      [8, 8, ["跳回来", "together"], DOWN],
    ],
    cue: "front hop raise hop out in out in",
    feet: "out hop in hop out in out in",
    hands: "front _ raise _ open down open down",
    held: [],
    tip: ["脚落地要轻，膝盖弯一点接住", "Land softly and let your knees give"],
    slip: ["跳不动了？左右脚轮流往旁边点，手照做", "Out of breath? Tap one foot out and then the other, and keep the arms"],
    once: true,
  },

  "gb-calm-1": {
    name: ["整理运动（左）", "Cool-down, left"],
    how: ["上两步拍手，退两步拍腿，再拍手两下，拍腿两下", "Two steps up with claps, two back slapping your thighs, two claps, two slaps"],
    ready: STAND,
    lines: [
      [1, 1, ["左脚往前一步", "left foot steps forward"], ["胸前拍手", "clap at your chest"]],
      [2, 2, ["右脚跟上去", "right foot joins it"], ["再拍一下", "clap again"]],
      [3, 3, ["左脚退回来", "left foot steps back"], ["双手拍大腿", "slap your thighs"]],
      [4, 4, ["右脚退回来", "right foot joins it"], ["再拍一下腿", "slap again"]],
      [5, 6, ["膝盖弯两下", "bend your knees twice"], ["拍手两下", "clap twice"]],
      [7, 8, ["站直", "stand tall"], ["拍腿两下", "slap your thighs twice"]],
    ],
    cue: "clap clap slap slap clap clap slap slap",
    feet: "forward together back together squat squat up _",
    hands: "clap clap slap slap clap clap slap slap",
    held: [],
  },
  "gb-calm-2": {
    name: ["整理二（左）", "Cool-down 2, left"],
    how: ["叉腰，迈左脚，踢右腿，收回来，再踏步，双臂抬平放下", "Hands on hips, step left, kick with your right, back, then march as your arms rise and fall"],
    ready: STAND,
    lines: [
      [1, 1, ["左脚往左前方迈一步", "left foot steps out to the front left"], ["双手叉腰", "hands on your hips"]],
      [2, 2, ["右腿往左前方踢出去", "right leg swings across and kicks to the front left"], null],
      [3, 3, ["右脚收回原处", "right foot back where it was"], null],
      [4, 4, ["左脚收回来", "left foot in"], DOWN],
      [5, 6, ["原地踏步：左、右", "march on the spot: left, right"], ["双臂往两边抬平", "arms rise to your sides, level"]],
      [7, 8, ["再踏：左、右", "again: left, right"], ["双臂慢慢放下", "arms float down"]],
    ],
    cue: "left kick right home left right left right",
    feet: "left kick right home left right left right",
    hands: "hip _ _ home raise _ down _",
    held: [],
    tip: ["慢慢来，把气喘匀", "Take it easy and get your breath back"],
  },
};

// ---------- the other way round

/** Every figure by its move's id, and whether it's the one started to the right. */
const ALL = Object.entries(FIGURES).flatMap(([id, f]): { id: string; f: Figure; right: boolean }[] => [{ id, f, right: false }, ...(f.once ? [] : [{ id: `${id}-r`, f, right: true }])]);
const by = <T>(of: (f: Figure, right: boolean, id: string) => T): Readonly<Record<string, T>> => Object.fromEntries(ALL.map(({ id, f, right }) => [id, of(f, right, id)]));

/** Which tempo each section goes at in the film (BPM). */
const TEMPO: Readonly<Record<string, number>> = { ready: 130, stretch: 130, chest: 130, kick: 124, side: 134, twist: 130, bend: 130, jump: 146, calm: 117 };
const cues = (line: string): (Cue | null)[] => line.split(" ").map((c) => (c === "_" ? null : (c as Cue)));

export const EXERCISE_MOVES: readonly Move[] = ALL.map(({ id, f, right }) => {
  const [name_zh, name_en] = right ? swapped(f.name) : f.name;
  return {
    id,
    name_zh,
    name_en,
    difficulty: "easy",
    beats: 8,
    body: "full",
    seated_ok: false,
    icon: "",
    clip: "",
    template: [0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5],
    native_bpm: TEMPO[id.split("-")[1]!]!,
  };
});
export const EXERCISE_STEPS = by((f, right): Steps => (right ? otherWay : real)(f.cue, [...f.ready], f.lines, f.tip && [...f.tip], f.slip && [...f.slip]));
export const EXERCISE_HALVES = by((f, right) => ({ feet: cues(right ? swapCue(f.feet) : f.feet), hands: cues(right ? swapCue(f.hands) : f.hands) }));
export const EXERCISE_HOW = by((f, right): [string, string] => (right ? swapped(f.how) : [...f.how]));
/** The counts of each to stand still on (held.ts). */
export const EXERCISE_HELD = by((f) => f.held);
