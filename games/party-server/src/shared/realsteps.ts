// The real steps in words, for someone who has never danced: how to stand, what the feet and the hands
// do on each count (apart, so they can be learned apart), the words a teacher calls, one a count, what to
// keep in mind, and the mistake nearly everybody makes at first with what puts it right. Chinese and
// English, mirrored like the coach: "right" is your right. The moves themselves are in
// client/coach/basics.ts and hits.ts; where each was looked up, in docs/dance-along.md.
import type { Line, Steps } from "./steps";

/** The words a teacher calls: one a count. (Each is spoken too: assets/voice.) */
export const CUES = {
  right: ["右", "Right"],
  left: ["左", "Left"],
  together: ["并", "Together"],
  tap: ["点", "Tap"],
  clap: ["拍", "Clap"],
  forward: ["上", "Forward"],
  back: ["退", "Back"],
  side: ["走", "Side"],
  behind: ["后", "Behind"],
  cross: ["叉", "Cross"],
  out: ["开", "Out"],
  in: ["合", "In"],
  home: ["收", "Home"],
  heel: ["跟", "Heel"],
  kick: ["踢", "Kick"],
  knee: ["抬", "Knee"],
  curl: ["勾", "Curl"],
  turn: ["转", "Turn"],
  rock: ["晃", "Rock"],
  hold: ["停", "Hold"],
  chacha: ["恰恰", "Cha-cha"],
  cha: ["恰", "Cha"],
  slide: ["滑", "Slide"],
  stamp: ["跺", "Stamp"],
  twist: ["扭", "Twist"],
  down: ["下", "Down"],
  up: ["起", "Up"],
  hip: ["胯", "Hip"],
  point: ["指", "Point"],
  roll: ["绕", "Roll"],
  open: ["打开", "Open"],
  push: ["推", "Push"],
  pull: ["拉", "Pull"],
  legs: ["腿", "Legs"],
  over: ["叠", "Over"],
  change: ["换", "Change"],
  fist: ["拳", "Fist"],
  thumb: ["拇指", "Thumb"],
  inside: ["里", "In"],
  outside: ["外", "Out"],
  take: ["拿", "Take"],
  drop: ["放", "Drop"],
  wave: ["摇", "Wave"],
  high: ["高", "High"],
  low: ["低", "Low"],
  snap: ["响指", "Snap"],
  big: ["大步", "Lunge"],
  punch: ["打", "Punch"],
  you: ["你", "You"],
  me: ["我", "Me"],
  sky: ["天", "Sky"],
  float: ["飘", "Float"],
  fly: ["飞", "Fly"],
  hug: ["抱", "Hug"],
  throw: ["抛", "Throw"],
  fan: ["扇", "Fan"],
  brush: ["掸", "Brush"],
  look: ["看", "Look"],
  swim: ["划", "Swim"],
  bounce: ["弹", "Bounce"],
  pop: ["顶", "Pop"],
  hey: ["嘿", "Hey"],
  hop: ["跳", "Hop"],
  whip: ["甩", "Whip"],
  flash: ["闪", "Flash"],
  shake: ["抖", "Shake"],
  heart: ["比心", "Heart"],
  come: ["招", "Come"],
  listen: ["听", "Listen"],
  flip: ["翻", "Flip"],
  shoulder: ["肩", "Shoulder"],
  head: ["头", "Head"],
  pocket: ["兜", "Pocket"],
  flick: ["拐", "Flick"],
  y: ["Y", "Y"],
  m: ["M", "M"],
  c: ["C", "C"],
  a: ["A", "A"],
  shout: ["喊", "Shout"],
  scoop: ["捧", "Scoop"],
  eat: ["吃", "Eat"],
  drink: ["喝", "Drink"],
  cheers: ["干杯", "Cheers"],
  knock: ["敲", "Knock"],
  front: ["前", "Front"],
  raise: ["举", "Raise"],
  bend: ["弯", "Bend"],
  squat: ["蹲", "Squat"],
  toes: ["踮", "Toes"],
  slap: ["拍腿", "Slap"],
  wipe: ["擦", "Wipe"],
} as const satisfies Record<string, readonly [string, string]>;
export type Cue = keyof typeof CUES;

/** A count or several: what the feet do, and what the hands do (either can be nothing new); `whole`: said of both together, when it isn't just the one and then the other. */
export type Both = [from: number, to: number, feet: readonly [string, string] | null, hands: readonly [string, string] | null, whole?: readonly [string, string]];
/** the first letter big: a line that stands by itself */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function real(cue: string, ready: [string, string], lines: Both[], tip?: [string, string], slip?: [string, string]): Steps {
  const one = (k: 2 | 3): Line[] => lines.flatMap((l) => (l[k] ? [[l[0], l[1], l[k][0], cap(l[k][1])] as Line] : []));
  return {
    ready,
    counts: lines.map(([a, b, f, h, w]) => [a, b, w?.[0] ?? [f?.[0], h?.[0]].filter(Boolean).join("；"), cap(w?.[1] ?? [f?.[1], h?.[1]].filter(Boolean).join("; "))]),
    feet: one(2),
    hands: one(3),
    // ("_": nothing new on that count, so nothing's called)
    cue: cue.split(" ").map((c) => (c === "_" ? null : (c as Cue))),
    ...(tip ? { tip } : {}),
    ...(slip ? { slip } : {}),
  };
}
const ZH: Readonly<Record<string, string>> = { 左: "右", 右: "左" };
/** A line with its lefts and rights changed over: the same thing done the other way round. */
export const swapped = ([zh, en]: readonly [string, string]): [string, string] => [
  zh.replace(/[左右]/g, (c) => ZH[c]!),
  en.replace(/\b(left|right)\b/gi, (w) => {
    const to = w.toLowerCase() === "left" ? "right" : "left";
    return w[0] === w[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to;
  }),
];
export const swapCue = (line: string) => line.split(" ").map((c) => (c === "left" ? "right" : c === "right" ? "left" : c)).join(" ");
/** real(), the other way round */
export const otherWay = (...[cue, ready, lines, tip, slip]: Parameters<typeof real>): Steps =>
  real(swapCue(cue), swapped(ready), lines.map(([a, b, f, h, w]): Both => (w ? [a, b, f && swapped(f), h && swapped(h), swapped(w)] : [a, b, f && swapped(f), h && swapped(h)])), tip && swapped(tip), slip && swapped(slip));
const SAME = ["再来一遍", "the same again"] as const;
const AGAIN = (a: number): Both => [a, 8, SAME, SAME, SAME];
/** The other way: the feet's words, and the hands' where they have some. */
const LEFT_NOW = (zh: string, en: string, hands?: readonly [string, string], whole?: readonly [string, string]): Both => {
  const to = (w: readonly [string, string]) => [`反过来往左：${w[0]}`, `now to the left: ${w[1]}`] as const;
  return [5, 8, to([zh, en]), hands ? to(hands) : ["换到左边，一样的手", "the same hands, to the left"], to(whole ?? [zh, en])];
};

/** 浪子踢球, kicked with the right foot (the left one is this the other way round) */
const KICK_THE_BALL: Parameters<typeof real> = [
  "squat hold curl hold kick hold hold home",
  ["双臂像翅膀一样抬到两边，踮一下脚", "Arms out and up like wings, up on your toes"],
  [
    [1, 2, ["膝盖弯下去，站在左脚上", "sink down onto your left foot"], ["双臂往下压，眼睛看左前方的地上，像盯着一个球", "arms press down, eyes on the floor to your front left, as if a ball lay there"]],
    [3, 4, ["右小腿往后勾起来，定住", "right foot cocked up behind you, and hold it"], ["手臂不动", "arms stay where they are"]],
    [5, 7, ["右脚贴着地往左前方一踢，停在那儿", "right foot swings low across you and kicks to the front left, and stays there"], ["手心翻上来，上身往后靠一点", "palms turn up, and you lean back a little"]],
    [8, 8, ["右脚收回来，双脚并拢", "right foot back, feet together"], ["手放下", "hands down"]],
  ],
  ["没有球，可是眼睛要跟着它飞出去", "There's no ball, but your eyes follow it all the way"],
  ["站不稳？左膝一直弯着，脚踢低一点", "Wobbly? Keep the left knee bent and kick lower"],
];

export const REAL_STEPS: Readonly<Record<string, Steps>> = {
  // ================================ 花鼓灯: quick as a flash, and stopped dead (client/coach/huagu.ts)
  "hg-cart": real(
    "right left",
    ["膝盖微微弯，身体半转向右边：右手横在肚子前，左手放低伸在身后", "Knees soft, half turned to your right: right forearm across your belly, left arm low and out behind"],
    [
      [1, 1, ["右脚踩下去，左脚跟提起来", "step on your right, left heel up"], ["双臂跟着脚一上一下，像踩水车", "both arms ride up and down with your feet, like pedalling a water wheel"]],
      [2, 2, ["换左脚踩，右脚跟提起来", "now the left, right heel up"], null],
      [3, 4, ["再踩：右、左", "again: right, left"], null],
      [5, 8, ["脚不停，一拍一步", "keep treading, a step a count"], ["身体转向左边，手也换过来：左手在肚子前，右手在身后", "turn to your left and swap your arms: left across your belly, right out behind"]],
    ],
    ["胯跟着脚扭，越松越像", "Let your hips roll with your feet: the looser, the better"],
    ["人一蹦一蹦的？只有脚在踩，头顶一直在一个高度", "Bobbing up and down? Only the feet tread: your head stays at one height"],
  ),
  "hg-flash": real(
    "flash together hold hold flash together hold hold",
    ["膝盖弯一点，身体拧向左边，攒着劲", "Knees bent, wound up to your left, ready to go"],
    [
      [1, 1, ["右脚往右一大步蹿出去", "right foot shoots out to the right"], ["右手甩出去，左手护在肚子前，上身往左边一闪", "right arm flies out, left hand at your belly, your trunk flicking away to the left"]],
      [2, 2, ["左脚马上并过去", "left foot snaps in beside it"], ["人立刻站直", "and you're straight up at once"]],
      [3, 4, ["刹住，一动不动", "stop dead: not a hair moves"], null],
      [5, 6, ["换边：左脚往左蹿，右脚并过去", "the other way: left foot shoots out, right foot snaps in"], ["左手甩出去，右手护在肚子前", "left arm flies out, right hand at your belly"]],
      [7, 8, ["刹住", "stop dead"], null],
    ],
    ["溜得快，刹得住：快的只有一下，停住的两拍才帅", "Off like a shot, then dead still: the two counts you don't move are what looks so good"],
    ["刹不住？步子小一点，落地时膝盖弯着", "Can't stop? Take a smaller step and land with your knees bent"],
  ),
  "hg-kick": real(...KICK_THE_BALL),
  "hg-kick-l": otherWay(...KICK_THE_BALL),
  "hg-bear": real(
    "raise shake",
    ["双手举过头顶，踮起脚", "Hands up over your head, up on your toes"],
    [
      [1, 1, ["人往上提", "rise up"], ["双手举过头顶，从脸前面落下来", "hands go up overhead, then down past your face"]],
      [2, 2, ["双脚跳开", "jump your feet apart"], ["双臂往两边打开，全身抖起来", "arms fall open, and shiver all over"]],
      [3, 3, ["再往上提", "rise again"], ["双手再举高", "hands up again"]],
      [4, 4, ["双脚交叉落地，右脚在前", "land with your feet crossed, the right one in front"], ["打开，再抖", "open, and shiver again"]],
      [5, 8, ["再来一遍，最后换左脚在前", "the same again, the left one in front at the end"], ["一样：举、抖、举、抖", "the same: up, shiver, up, shiver"]],
    ],
    ["像大狗熊从河里上来，把一身水抖掉：手指、肩膀、头一起抖", "Like a bear out of the river shaking itself dry: fingers, shoulders and head all at once"],
    ["不想跳就不跳：脚踩开、踩回来，抖照样抖", "No need to jump: step your feet apart and back in, and keep the shiver"],
  ),
  "hg-sway": real(
    "right _ right _ left _ left _",
    ["双脚分开，坐下去一点，手掌立在胸前", "Feet wide, sit down into your knees, a palm up in front of your chest"],
    [
      [1, 2, ["坐稳，脚不动", "stay low, feet planted"], ["右手从脸前面往右画一个大圈，收回胸前；头跟着一起转", "right arm draws a big circle, past your face, out to the right and home; your head goes round with it"]],
      [3, 4, null, ["右手再画一圈", "another one with the right"]],
      [5, 8, null, ["换左手画两圈，头跟着往左转", "now the left arm, twice, your head going round to the left"]],
    ],
    ["手到哪儿，眼睛就看到哪儿", "Look where your hand goes"],
    ["头晕？头不转，只画手", "Dizzy? Leave your head out of it and just draw with the arm"],
  ),
  "hg-tiger": real(
    "big hold hold together",
    ["双脚并拢，双拳放在胸前", "Feet together, fists in front of your chest"],
    [
      [1, 3, ["右脚往右跨一大步，坐下去，左腿伸直，定住", "a big step to the right, sink into it, left leg straight, and hold it"], ["右拳弯着举过头，左拳放在肋骨前，头转向左边一瞪", "right fist arched over your head, left fist at your ribs, and glare back to the left"]],
      [4, 4, ["收回来，双脚并拢", "back up, feet together"], ["双拳回到胸前", "fists back to your chest"]],
      [5, 7, ["换边：左脚往左跨一大步，坐下去，定住", "the other way: a big step to the left, sink into it, and hold it"], ["左拳举过头，右拳在肋骨前，头转向右边一瞪", "left fist over your head, right fist at your ribs, glare to the right"]],
      [8, 8, ["收回来", "and back"], ["收回来", "and back"]],
    ],
    ["武松打虎的架势：停住的两拍，眼神最要紧", "The hero who killed the tiger: while you hold it, it's all in the glare"],
    ["膝盖对着脚尖，坐到舒服的地方就停", "Knee in line with your toes, and only as low as feels good"],
  ),
  // ================================ on the spot, side to side
  march: real(
    "right left",
    ["双脚并拢站直，膝盖别绷死，手肘弯着放在身体两边", "Feet together, standing tall, knees loose, elbows bent at your sides"],
    [
      [1, 1, ["右脚踩下去", "step on your right foot"], ["左手甩到前面", "left hand swings forward"]],
      [2, 2, ["左脚踩下去", "step on your left"], ["右手甩到前面", "right hand forward"]],
      [3, 8, ["右、左、右、左，一拍一步", "right, left, right, left: one step a beat"], ["手自然前后甩", "the arms swing by themselves"]],
    ],
    ["两步中间把膝盖提起来，像小跑", "Lift a knee between the steps, like jogging on the spot"],
    ["同手同脚了？先把手放下只走路，走顺了手自己会甩", "Same arm and same leg together? Drop your arms and just walk: they'll swing once it feels easy"],
  ),
  "march-clap": real(
    "right clap",
    ["双脚并拢，双手打开放在胸前", "Feet together, hands open in front of your chest"],
    [
      [1, 1, ["右脚踩", "step right"], ["双手打开", "hands apart"]],
      [2, 2, ["左脚踩", "step left"], ["胸前拍一下手", "clap in front of your chest"]],
      [3, 8, ["一直走，一拍一步", "keep walking, one step a beat"], ["左脚落地就拍手", "clap each time the left foot lands"]],
    ],
    ["拍手落在 2、4、6、8 上", "The claps fall on 2, 4, 6 and 8"],
    ["拍早了？记住「左脚落地＝拍手」", "Clapping early? Left foot down, hands together"],
  ),
  "side-step-touch": real(
    "right tap left tap",
    ["双脚并拢，膝盖微微弯，双手放在身体两边", "Feet together, knees soft, hands at your sides"],
    [
      [1, 1, ["右脚往右跨一步，人跟过去", "step out to the right, and go with it"], ["双手打开", "hands open"]],
      [2, 2, ["左脚收到右脚旁边，点一下地", "left foot in beside it, just a tap"], ["拍手", "clap"]],
      [3, 3, ["左脚往左跨一步", "step out to the left"], ["双手打开", "hands open"]],
      [4, 4, ["右脚收过来，点一下", "right foot in, tap"], ["拍手", "clap"]],
      AGAIN(5),
    ],
    ["「点」的那只脚不踩实，下一拍就是它先走", "The foot that taps takes no weight: it's the one that goes next"],
    ["下一步迈错脚？多半是「点」的时候踩实了，让它轻轻碰地就好", "Wrong foot next? You stood on the tap. Let it only brush the floor"],
  ),
  "side-close": real(
    "right together right tap left together left tap",
    ["双脚并拢，双手放低", "Feet together, hands low"],
    [
      [1, 1, ["右脚往右一步", "step to the right"], ["双手从下面开始往右甩", "the hands start low, swinging to the right"]],
      [2, 2, ["左脚并过去，踩实", "bring the left foot in and stand on it"], null],
      [3, 3, ["右脚再往右一步", "step right again"], ["双手甩到右上方", "hands up to the upper right"]],
      [4, 4, ["左脚收过去，点一下", "left foot in, tap"], ["拍手", "clap"]],
      LEFT_NOW("左、并、左、点", "left, together, left, tap"),
    ],
    ["比「踏并步」多走一步，人就挪出去了", "One step more than a step touch, and you travel"],
    ["第 2 拍的「并」要踩实，第 4 拍的「点」不踩实", "On 2 the closing foot takes your weight; on 4 it only taps"],
  ),
  "heel-tap": real(
    "heel home heel home",
    ["双脚并拢，双手放在腰两边，手心朝下", "Feet together, hands by your waist, palms down"],
    [
      [1, 1, ["右脚往前伸，脚跟点地，脚尖翘起来", "right heel out in front, toes up"], ["双手往下按一下", "press both hands down"]],
      [2, 2, ["右脚收回来站好", "bring it home and stand on it"], ["手收回来", "hands back up"]],
      [3, 3, ["左脚跟往前点", "left heel out"], ["往下按", "press down"]],
      [4, 4, ["左脚收回来", "and home"], ["收回来", "back up"]],
      AGAIN(5),
    ],
    ["后面那条腿膝盖弯一点，人就稳了", "Bend the knee you're standing on and you'll be steady"],
    ["站不稳？脚伸近一点，脚跟轻轻碰地就行", "Wobbly? Reach less far: the heel only has to brush the floor"],
  ),
  "step-knee-lift": real(
    "right knee left knee",
    ["双脚分开一点，双手举过头", "Feet a little apart, arms up over your head"],
    [
      [1, 1, ["右脚踩", "step on your right foot"], ["双手举高", "arms up high"]],
      [2, 2, ["左膝盖抬起来", "left knee up"], ["双手从两边落到膝盖两侧", "hands come down round to the knee"]],
      [3, 3, ["左脚踩下去", "step on your left"], ["双手再举高", "arms up again"]],
      [4, 4, ["右膝盖抬起来", "right knee up"], ["双手落下来", "hands down to it"]],
      AGAIN(5),
    ],
    ["站着的那条腿微微弯，肚子收紧，更稳", "Keep the standing knee soft and your tummy tight"],
    ["别弯腰去够膝盖，让膝盖上来找手", "Don't fold down to the knee: bring the knee up to your hands"],
  ),
  "leg-curl": real(
    "right curl left curl",
    ["双脚分开，双手握拳放在胸前", "Feet apart, fists at your chest"],
    [
      [1, 1, ["右脚往右踩", "step to the right"], ["双拳往前伸", "both fists out in front"]],
      [2, 2, ["左脚跟往屁股后面勾", "left heel up behind you"], ["双拳拉回腰边", "pull your fists back to your ribs"]],
      [3, 3, ["左脚往左踩", "step to the left"], ["双拳往前伸", "fists out"]],
      [4, 4, ["右脚跟往后勾", "right heel up behind"], ["拉回来", "pull back"]],
      AGAIN(5),
    ],
    ["手像拉一根皮筋：踩的时候伸出去，勾的时候拉回来", "Like stretching a rubber band: out as you step, back as you curl"],
    ["膝盖朝下，只有小腿往后，大腿别抬", "Knee pointing at the floor: only the lower leg comes up"],
  ),
  "hip-bump": real(
    "right right left left right left right left",
    ["双脚站宽，膝盖弯，双手叉腰", "Feet wide, knees bent, hands on your hips"],
    [
      [1, 2, ["胯往右顶两下", "bump your hips out to the right, twice"], ["双手一直叉腰", "hands stay on your hips"]],
      [3, 4, ["往左顶两下", "twice to the left"], null],
      [5, 8, ["右、左、右、左，一拍一下", "right, left, right, left: one a beat"], null],
    ],
    ["想象用屁股关车门", "Think of shutting a car door with your hip"],
    ["肩膀别跟着晃，只有胯出去", "Keep your shoulders still: only the hips go"],
  ),

  // ================================ going somewhere
  grapevine: real(
    "right behind right tap left behind left tap",
    ["双脚并拢，双手往两边打开", "Feet together, arms out to the sides"],
    [
      [1, 1, ["右脚往右一步", "step to the right"], ["双手打开", "arms open"]],
      [2, 2, ["左脚从右脚后面交叉过去", "left foot crosses behind"], ["收一点", "in a little"]],
      [3, 3, ["右脚再往右一步", "step right again"], ["打开", "open"]],
      [4, 4, ["左脚收过来，点一下", "left foot in, tap"], ["拍手", "clap"]],
      LEFT_NOW("左、右脚后交叉、左、点", "left, right foot behind, left, tap"),
    ],
    ["身体一直朝前，像螃蟹横着走", "Your chest faces front the whole time: you travel sideways like a crab"],
    ["老低头看脚？第 2 步小一点，脚尖先着地", "Staring at your feet? Make the step behind small, toes first"],
  ),
  "grapevine-turn": real(
    "right turn right tap left turn left tap",
    ["双脚并拢，双手打开", "Feet together, arms open"],
    [
      [1, 1, ["右脚往右一步，脚尖朝右", "step right, toes pointing right"], ["双手打开", "arms open"]],
      [2, 2, ["左脚跨过去，转到背面", "left foot swings past: you're facing the back"], ["双手收到胸前，转得快", "arms in, it helps you spin"]],
      [3, 3, ["右脚再一步，转回正面", "step right again: facing front"], ["打开", "open"]],
      [4, 4, ["左脚收过来，点一下", "left foot in, tap"], ["拍手", "clap"]],
      LEFT_NOW("左、转、左、点", "left, turn, left, tap"),
    ],
    ["眼睛先找回前面，人就不晕", "Look for the front again as early as you can and you won't get dizzy"],
    ["转不过来就先走不转的：右、后、右、点，拍数一样", "Not ready to spin? Do the plain one, right, behind, right, tap: it's the same counts"],
  ),
  "v-step": real(
    "out out in in",
    ["双脚并拢，双手放在身体两边", "Feet together, arms down"],
    [
      [1, 1, ["右脚往右前方踩", "right foot out to the front right"], ["右手举起来", "right arm up"]],
      [2, 2, ["左脚往左前方踩，双脚分开", "left foot out to the front left"], ["左手也举起来", "left arm up"]],
      [3, 3, ["右脚退回原位", "right foot back home"], ["右手放下", "right arm down"]],
      [4, 4, ["左脚退回原位", "left foot home"], ["左手放下", "left arm down"]],
      AGAIN(5),
    ],
    ["脚在地上画一个 V：开、开、合、合", "Your feet draw a V on the floor: out, out, in, in"],
    ["手记不住？哪只脚动，就动哪只手", "Forgot the arms? The arm goes with the foot that moves"],
  ),
  "k-step": real(
    "forward tap back tap back tap forward tap",
    ["双脚并拢，双手放在胸前", "Feet together, hands at your chest"],
    [
      [1, 1, ["右脚往右前方一步", "step to the front right corner"], null],
      [2, 2, ["左脚跟过去，点一下", "left foot follows, tap"], ["高高地拍手", "clap up high"]],
      [3, 3, ["左脚退回中间", "step back to the middle on your left"], null],
      [4, 4, ["右脚收回来，点一下", "right foot in, tap"], ["拍手", "clap"]],
      [5, 5, ["右脚往右后方一步", "step to the back right corner"], null],
      [6, 6, ["左脚跟过去，点一下", "left foot follows, tap"], ["低低地拍手", "clap down low"]],
      [7, 7, ["左脚回到中间", "back to the middle on your left"], null],
      [8, 8, ["右脚收回来，点一下", "right foot in, tap"], ["拍手", "clap"]],
    ],
    ["走的线像字母 K 的两条斜边", "You're walking along the two slanted arms of a K"],
    ["每走一步，另一只脚跟过去点一下，永远不会走错", "Every step, the other foot follows with a tap: that's all there is to it"],
  ),
  "walk-kick": real(
    "right left right kick back back back tap",
    ["双脚并拢，手肘弯着", "Feet together, elbows bent"],
    [
      [1, 3, ["往前走三步：右、左、右", "walk forward: right, left, right"], ["手前后甩", "arms swinging"]],
      [4, 4, ["左脚往前踢", "kick your left foot"], ["双手举高", "arms up"]],
      [5, 7, ["往后退三步：左、右、左", "walk back: left, right, left"], ["手甩起来", "arms swinging"]],
      [8, 8, ["右脚收过来，点一下", "right foot in, tap"], ["拍手", "clap"]],
    ],
    ["踢到小腿高就够帅了", "A kick at shin height looks great already"],
    ["踢完那只脚别在前面落地，直接往后退", "The foot that kicked doesn't land in front: take it straight back"],
  ),
  "walk-swing": real(
    "right left right together back back back together",
    ["双脚并拢，手肘弯着", "Feet together, elbows bent"],
    [
      [1, 3, ["往前走三步：右、左、右", "walk forward: right, left, right"], ["手大大地前后甩", "swing your arms, big"]],
      [4, 4, ["左脚并过来，踩实", "left foot in, stand on it"], null],
      [5, 7, ["往后退三步：右、左、右", "walk back: right, left, right"], ["继续甩", "keep swinging"]],
      [8, 8, ["左脚并回来，踩实", "left foot in, stand on it"], null],
    ],
    ["往前走的时候可以跟对面的人打个招呼", "Going forward, say hello to whoever's in front of you"],
    ["越走越靠前？往后退的步子要和往前一样大", "Creeping forward? Make the steps back as big as the steps up"],
  ),
  "jazz-box": real(
    "cross back side together",
    ["双脚并拢，双手打开", "Feet together, arms open"],
    [
      [1, 1, ["右脚跨到左脚前面", "right foot crosses over in front"], ["右手甩到身前", "right arm swings across"]],
      [2, 2, ["左脚往后退一步", "step back on your left"], ["收回来", "back"]],
      [3, 3, ["右脚往右一步", "step to the right"], ["双手打开", "arms open"]],
      [4, 4, ["左脚往前并好", "left foot comes up beside it"], ["收到胸前", "in to your chest"]],
      AGAIN(5),
    ],
    ["四步踩出一个方块的四个角", "Four steps, the four corners of a box"],
    ["第 1 步要真的站上去，再走第 2 步", "Really stand on step 1 before you take step 2"],
  ),
  "rocking-chair": real(
    "forward rock back rock",
    ["双脚并拢，双手放在胸前，手心朝前", "Feet together, hands at your chest, palms forward"],
    [
      [1, 1, ["右脚往前踩", "step forward on your right"], ["双手往前推", "push both hands out"]],
      [2, 2, ["重心回到左脚", "rock back onto your left"], ["收回来", "hands in"]],
      [3, 3, ["右脚往后踩", "step back on your right"], ["双手往后拉", "pull them back past your hips"]],
      [4, 4, ["重心回到左脚", "rock forward onto your left"], ["收回来", "hands in"]],
      AGAIN(5),
    ],
    ["左脚一直没离开原地，你就是一把摇椅", "Your left foot never leaves its spot: you're the rocking chair"],
    ["身体要真的前后移，不是只伸脚", "Move your whole body forward and back, not just the foot"],
  ),
  skater: real(
    "slide behind slide behind",
    ["双脚并拢，膝盖弯，上身往前倾一点", "Feet together, knees bent, leaning forward a little"],
    [
      [1, 1, ["右脚往右滑一大步", "a long slide to the right"], ["双手放开", "arms loose"]],
      [2, 2, ["左脚收到右脚后面，脚尖点地", "left foot tucks in behind, toes down"], ["左手甩到身前，右手甩到身后", "left arm swings across, right arm back"]],
      [3, 3, ["左脚往左滑一大步", "a long slide to the left"], ["放开", "loose"]],
      [4, 4, ["右脚收到后面点地", "right foot tucks in behind"], ["右手甩到身前，左手到身后", "right arm across, left arm back"]],
      AGAIN(5),
    ],
    ["像在冰上滑：步子长、人要低", "Like skating on ice: long and low"],
    ["哪只脚在后面，就把哪边的手甩到前面", "The foot behind and the arm in front are on the same side"],
  ),
  charleston: real(
    "forward kick back tap",
    ["双脚并拢，手肘弯着，手心朝下", "Feet together, elbows bent, palms down"],
    [
      [1, 1, ["右脚往前一步", "step forward on your right"], ["双手放在身前", "hands in front of you"]],
      [2, 2, ["左脚往前踢", "kick your left foot forward"], ["一起甩到左边", "both swing to the left"]],
      [3, 3, ["左脚往后退一步", "step back on your left"], ["回到身前", "back through the middle"]],
      [4, 4, ["右脚尖往后点地", "tap your right toes behind"], ["一起甩到右边", "both swing to the right"]],
      AGAIN(5),
    ],
    ["一百年前爵士酒吧里的舞：越弹越好看", "A hundred years old, from the jazz clubs: the bouncier the better"],
    ["踢低一点，踢完直接放到后面，别停在旁边", "Kick low, and take that foot straight back without stopping"],
  ),

  // ================================ from the square
  wipe: real(
    "right right left left",
    ["双脚站宽，膝盖微微弯，双手叉腰", "Feet wide, knees soft, hands on your hips"],
    [
      [1, 2, ["重心移到右脚", "weight onto your right foot"], ["右手手心朝前，从中间往右擦一个大半圆", "right palm forward: wipe half a circle from the middle out to the right"]],
      [3, 4, ["重心移到左脚", "weight onto your left"], ["换左手，往左擦一个半圆", "left hand: wipe out to the left"]],
      AGAIN(5),
    ],
    ["前面真的有一块大玻璃，擦干净它", "There really is a big window in front of you: get it clean"],
    ["光动手不好看：胯要跟着手一起过去", "Not just the hand: let your hip go over with it"],
  ),
  "cross-step": real(
    "cross cross back back",
    ["双脚并拢，双手各拿一条手绢（没有就空手）", "Feet together, a handkerchief in each hand (or none)"],
    [
      [1, 1, ["右脚往左前方踩，跨到左脚前面", "right foot forward, across in front of the left"], ["右手甩到胸前", "right hand across your chest"]],
      [2, 2, ["左脚往右前方踩，跨到右脚前面", "left foot forward, across in front of the right"], ["换左手甩到胸前", "now the left hand"]],
      [3, 3, ["右脚往后退一步", "right foot steps back"], ["右手", "right hand"]],
      [4, 4, ["左脚退回来，站好", "left foot back beside it"], ["左手", "left hand"]],
      AGAIN(5),
    ],
    ["扭秧歌最经典的一步：叉、叉、退、退", "The classic yangge step: cross, cross, back, back"],
    ["腿打结了？步子小一点，脚尖一直朝前", "Legs in a knot? Smaller steps, toes facing front"],
  ),
  "yangge-twist": real(
    "forward forward back back",
    ["双脚并拢，双手各拿一条手绢（没有就空手）", "Feet together, a handkerchief in each hand (or none)"],
    [
      [1, 1, ["右脚往前一步", "right foot forward"], ["右手甩到胸前，左手甩到身后", "right hand across your chest, left hand behind"]],
      [2, 2, ["左脚跟上去", "left foot up beside it"], ["换手", "swap hands"]],
      [3, 3, ["右脚退回来", "right foot back"], ["换手", "swap"]],
      [4, 4, ["左脚退回来", "left foot back"], ["换手", "swap"]],
      AGAIN(5),
    ],
    ["扭的是腰，笑得越开心越像", "It's all in the waist, and the smile"],
    ["手脚顾不过来？先走「上、上、退、退」，走熟了再加手", "Too much at once? Walk it first, forward, forward, back, back, then add the hands"],
  ),
  "cha-side": real(
    "chacha right behind right chacha left behind left",
    ["双脚并拢，双手打开，膝盖放松", "Feet together, arms open, knees loose"],
    [
      [1, 2, ["往右三小步：右、并、右（数「1 和 2」）", "three little steps to the right: right, together, right (one-and-two)"], ["双手往两边打开", "arms open"]],
      [3, 3, ["左脚踩到右脚后面", "rock back: left foot behind"], ["右手到身前，左手到身后", "right hand in front, left behind"]],
      [4, 4, ["重心回到右脚", "and forward onto the right again"], ["收回来", "back in"]],
      LEFT_NOW("左、并、左，右脚后面踩，回到左脚", "left, together, left, rock back on the right, forward onto the left"),
    ],
    ["三小步要小，脚贴着地", "Keep the three steps tiny, your feet close to the floor"],
    ["来不及？把「恰恰恰」走成一步，后面照旧", "Too fast? Make the cha-cha-cha one single step and keep the rest"],
  ),
  jianzi: real(
    "inside down inside down outside down outside down",
    ["双脚分开一点，双臂往两边打开", "Feet a little apart, arms out to the sides"],
    [
      [1, 1, ["右脚从里面往上踢", "right foot up on the inside"], ["左手去碰脚", "left hand down to meet it"]],
      [2, 2, ["右脚放下", "put it down"], ["打开", "arms out"]],
      [3, 3, ["左脚从里面往上踢", "left foot up on the inside"], ["右手去碰脚", "right hand to it"]],
      [4, 4, ["左脚放下", "down"], ["打开", "out"]],
      [5, 5, ["右脚往外踢", "right foot up on the outside"], ["右手去碰脚", "right hand to it"]],
      [6, 6, ["右脚放下", "down"], ["打开", "out"]],
      [7, 7, ["左脚往外踢", "left foot up on the outside"], ["左手去碰脚", "left hand to it"]],
      [8, 8, ["左脚放下", "down"], ["打开", "out"]],
    ],
    ["像踢毽子：里、里、外、外", "Like kicking a shuttlecock: in, in, out, out"],
    ["碰不到脚没关系，手往脚那边伸就好看", "Can't touch your foot? Just reach towards it: it looks right all the same"],
  ),
  "eight-step-sway": real(
    "forward heel back tap out out in in",
    ["双脚并拢，双手放松放在胸前", "Feet together, hands loose in front of your chest"],
    [
      [1, 1, ["右脚往前一步", "right foot forward"], ["双手跟着胯左右摆", "the hands go with your hips"]],
      [2, 2, ["左脚跟往前点一下", "left heel out in front"], null],
      [3, 3, ["左脚退回来", "left foot back"], null],
      [4, 4, ["右脚收回来，点一下", "right foot in, tap"], null],
      [5, 5, ["右脚往右踩", "right foot out to the right"], null],
      [6, 6, ["左脚往左踩", "left foot out to the left"], null],
      [7, 7, ["右脚收回来", "right foot in"], null],
      [8, 8, ["左脚收回来", "left foot in"], null],
    ],
    ["八步里每一步胯都要送出去", "Send your hip out on every one of the eight"],
    ["先只走脚：前四拍一前一后，后四拍开开合合；熟了再甩胯", "Feet first: four counts up and back, four counts out and in. Then add the hips"],
  ),
  "kemusan-hand-twirl": real(
    "right knee left knee",
    ["双脚分开，膝盖弯一点，双手放在右边胯前", "Feet apart, knees soft, hands over your right hip"],
    [
      [1, 1, ["右脚往右踩", "step to the right"], ["双手在右边胯前互相绕一圈", "roll your hands round each other over the right hip"]],
      [2, 2, ["左膝盖往里扣，脚尖点地", "left knee turns in, toes down"], ["再绕一圈", "once round again"]],
      [3, 3, ["左脚往左踩", "step to the left"], ["手换到左边胯前绕", "roll them over the left hip"]],
      [4, 4, ["右膝盖往里扣，脚尖点地", "right knee turns in"], ["再绕一圈", "and again"]],
      AGAIN(5),
    ],
    ["手腕要软，一拍一圈，像在搓一个小球", "Soft wrists, one circle a beat, as if rolling a little ball"],
    ["手脚打架？先练手：右边两圈，左边两圈", "Hands and feet fighting? Hands first: two circles on the right, two on the left"],
  ),

  // ================================ Latin
  "cha-basic": real(
    "forward back chacha cha back forward chacha cha",
    ["双脚并拢，手肘弯着，膝盖放松", "Feet together, elbows bent, knees loose"],
    [
      [1, 1, ["右脚往前踩", "rock forward on your right"], ["左手在前", "left hand in front"]],
      [2, 2, ["重心回到左脚", "back onto your left"], null],
      [3, 4, ["原地三小步：右、左、右（恰恰恰）", "three little steps on the spot: right, left, right (cha-cha-cha)"], ["双手放在两边", "hands at your sides"]],
      [5, 5, ["左脚往后踩", "rock back on your left"], ["右手在前", "right hand in front"]],
      [6, 6, ["重心回到右脚", "forward onto your right"], null],
      [7, 8, ["原地三小步：左、右、左", "three little steps: left, right, left"], ["双手放在两边", "hands at your sides"]],
    ],
    ["膝盖一弯一直，胯自己就会动", "Bend one knee, straighten the other: the hips move by themselves"],
    ["恰恰恰要踩满三步，下一个才会是另一只脚", "Take all three steps of the cha-cha-cha, or you'll be on the wrong foot"],
  ),
  "salsa-side": real(
    "right rock together hold left rock together hold",
    ["双脚并拢，手肘弯着", "Feet together, elbows bent"],
    [
      [1, 1, ["右脚往右踩", "step out to the right"], ["右手打开", "right arm opens"]],
      [2, 2, ["重心回到左脚", "back onto your left"], ["收回来", "in again"]],
      [3, 3, ["右脚并回来", "bring the right foot in"], null],
      [4, 4, ["停一拍", "wait a beat"], null],
      LEFT_NOW("左、回、并、停", "left, rock, together, hold"),
    ],
    ["停的那一拍让胯慢慢摆过去", "On the hold, let your hip drift over"],
    ["第 4 拍别抢，走三步，停一拍", "Don't rush the 4: three steps, then wait"],
  ),

  // ================================ the party
  "disco-fever": real(
    "sky down sky down sky down sky down",
    ["双脚站宽，左手叉腰，右手伸出食指", "Feet wide, left hand on your hip, right finger ready"],
    [
      [1, 1, ["重心到右脚", "weight on your right foot"], ["右手往右上方指天", "point up to the upper right"]],
      [2, 2, ["重心到左脚", "over onto your left"], ["右手斜着往下，指左边胯", "point down across to your left hip"]],
      [3, 4, ["再右、再左", "right again, left again"], ["再指天、再指下来", "up again, down again"]],
      [5, 8, ["反过来：左、右、左、右", "the other way: left, right, left, right"], ["换左手指，右手叉腰", "now the left hand points, right hand on your hip"]],
    ],
    ["眼睛看着手指，胯用力甩：1977 年的迪厅就这么跳", "Eyes on your finger, hips flying: straight out of 1977"],
    ["手指天的时候，重心在同一边；指下来就换脚", "Finger up: your weight's on that side. Finger down: change feet"],
  ),
  "raise-roof": real(
    "right tap left tap",
    ["双手举到肩膀两边，手心朝上", "Hands by your shoulders, palms facing up"],
    [
      [1, 1, ["右脚往右跨一步", "step out to the right"], ["双手手心往上顶", "push the roof up with both palms"]],
      [2, 2, ["左脚收过来，点一下", "left foot in, tap"], ["再顶一下", "push again"]],
      [3, 3, ["左脚往左跨一步", "step to the left"], ["顶", "push"]],
      [4, 4, ["右脚收过来，点一下", "right foot in, tap"], ["顶", "push"]],
      AGAIN(5),
    ],
    ["手腕往后折，手心真的朝着天花板", "Bend your wrists back so your palms really face the ceiling"],
    ["每一拍都顶，不只是跨步那一拍", "Push on every beat, not only when you step"],
  ),
  "cabbage-patch": real(
    "roll roll roll roll",
    ["双脚站宽，膝盖弯，双手握拳并在一起，放在胸前", "Feet wide, knees bent, both fists together at your chest"],
    [
      [1, 2, ["重心到右脚", "weight to the right"], ["双拳平着画一个大圈：前、右、后、左", "draw a big flat circle with your fists: front, right, back, left"]],
      [3, 4, ["重心到左脚", "weight to the left"], ["再画一圈", "round again"]],
      [5, 8, ["再右、再左", "right and left again"], ["反方向画两圈", "two circles the other way"]],
    ],
    ["像抱着一口大锅在搅，上身跟着往前探、往后靠", "Like stirring a huge pot: your chest leans in and out with it"],
    ["用上身画圈，不是只转手腕", "Draw the circle with your whole upper body, not your wrists"],
  ),
  sprinkler: real(
    "rock rock rock rock rock rock back back",
    ["左手放在脑后，右手往右前方伸直，双脚站宽", "Left hand behind your head, right arm out to the front right, feet wide"],
    [
      [1, 6, ["重心左右换，一拍一下", "shift from foot to foot, one a beat"], ["右手从右边一格一格扫到左边", "the right arm ticks round from right to left"]],
      [7, 8, ["继续换", "keep shifting"], ["一口气扫回右边", "and sweeps all the way back"]],
    ],
    ["就是草坪上那个「嗒、嗒、嗒」的洒水器", "It's the garden sprinkler: tick, tick, tick"],
    ["每一格都要停一下，停住才像", "Stop at every tick: the stops are what make it"],
  ),
  lawnmower: real(
    "down pull down pull push push push push",
    ["双脚站宽，左手扶着割草机，右手抓住拉绳", "Feet wide, left hand on the mower, right hand on the cord"],
    [
      [1, 1, ["重心到右脚", "weight to the right"], ["右手往下抓住绳子", "reach down for the cord"]],
      [2, 2, ["重心到左脚", "weight to the left"], ["用力往上一拉", "and pull it up hard"]],
      [3, 4, ["再右、再左", "right, left"], ["再拉一次", "pull it once more"]],
      [5, 8, ["往前走小步：右、左、右、左", "little steps: right, left, right, left"], ["双手推着走", "push it along with both hands"]],
    ],
    ["拉第二次才打着火，记得开心一下", "It starts on the second pull: look pleased"],
  ),
  "shopping-cart": real(
    "take drop take drop take drop take drop",
    ["双手放在身前，像扶着购物车", "Hands out in front, as if on a shopping cart"],
    [
      [1, 1, ["原地踏步，一拍一步，右脚先", "march on the spot, right foot first"], ["右手伸到高处拿一样东西", "right hand takes something off the top shelf"]],
      [2, 2, null, ["放进车里", "drop it in the cart"]],
      [3, 4, null, ["右手从旁边再拿一样，放进去", "one more from the shelf below, and in"]],
      [5, 8, ["继续踏步", "keep marching"], ["换左手拿两样", "two things with your left hand"]],
    ],
    ["想想今天要买什么，一样一样拿", "Think of your shopping list and take the things one by one"],
  ),
  swim: real(
    "swim swim swim swim down down up up",
    ["双脚站宽，膝盖弯", "Feet wide, knees bent"],
    [
      [1, 4, ["重心左右换，一拍一下", "shift from foot to foot, one a beat"], ["双手轮流从头上往前划水：左、右、左、右", "front crawl, over the top: left, right, left, right"]],
      [5, 6, ["慢慢往下蹲", "sink down slowly"], ["左手捏住鼻子，右手举高招手", "left hand holds your nose, right hand waves up high"]],
      [7, 8, ["慢慢站起来", "and come up again"], ["继续招手", "still waving"]],
    ],
    ["潜下去的时候扭着往下沉", "Wiggle as you go under"],
    ["划水的手要从耳朵边上过去，别只在胸前画圈", "Take the hand up past your ear, not just round in front of you"],
  ),
  twist: real(
    "twist twist down down up up twist twist",
    ["双脚和肩膀一样宽，脚跟抬起来一点，手肘弯着", "Feet as wide as your shoulders, heels just off the floor, elbows bent"],
    [
      [1, 1, ["脚尖和膝盖一起往右拧", "swivel your toes and knees to the right"], ["双手往左甩", "arms go to the left"]],
      [2, 2, ["往左拧", "swivel to the left"], ["双手往右甩", "arms to the right"]],
      [3, 4, ["一边拧，一边慢慢往下蹲", "keep twisting, down you go"], null],
      [5, 8, ["一边拧，一边慢慢站起来", "keep twisting, and up again"], null],
    ],
    ["脚下像踩灭一个小火苗，手上像拿着毛巾擦背", "Put something out with your toes while you dry your back with a towel"],
    ["膝盖不舒服就别蹲，站着拧一样好看", "Knees unhappy? Don't go down: twisting tall is just as good"],
  ),
  floss: real(
    "right right left left",
    ["双脚和肩膀一样宽，双手握拳，手臂伸直", "Feet as wide as your shoulders, fists closed, arms straight"],
    [
      [1, 1, ["胯往左，再往右", "hips left, then right"], ["双手一起甩到右边，马上甩到左边", "swing both arms to the right, then straight to the left"]],
      [2, 2, ["胯往左，停", "hips left, hold"], ["再甩到右边：右手绕到身后，左手在身前", "right again: right arm behind you, left in front"]],
      [3, 3, ["胯往右，再往左", "hips right, then left"], ["双手甩到左边，马上甩到右边", "both arms left, then right"]],
      [4, 4, ["胯往右，停", "hips right, hold"], ["再甩到左边：左手绕到身后，右手在身前", "left again: left arm behind you, right in front"]],
      AGAIN(5),
    ],
    ["胯永远和手反着走", "Your hips always go the opposite way to your arms"],
    ["跟不上就先不管身后：手只管右、左、右，左、右、左", "Lost? Forget the 'behind' for now: right, left, right, then left, right, left"],
  ),
  "body-roll": real(
    "wave down wave down",
    ["双脚站宽，膝盖弯，双手放松放在身体两边", "Feet wide, knees bent, arms loose at your sides"],
    [
      [1, 2, ["重心在右脚", "weight on your right"], ["一个波浪从上到下：先送胸口，再肚子，再胯，膝盖一弯", "one wave from top to bottom: chest out, then tummy, then hips, and the knees give"]],
      [3, 4, ["重心在左脚", "weight on your left"], ["再来一个", "and another"]],
      AGAIN(5),
    ],
    ["想象前面有一道栏杆，胸、肚子、胯一节一节从下面钻过去", "Imagine ducking under a rope: chest, tummy, hips, one after the other"],
  ),
  "arm-roll": real(
    "roll roll roll open roll roll roll open",
    ["双脚并拢，双手小臂平放在胸前", "Feet together, forearms level in front of your chest"],
    [
      [1, 1, ["右脚往右一步", "step to the right"], ["双手小臂一个绕一个，像卷毛线", "roll your forearms round each other, like winding wool"]],
      [2, 2, ["左脚并过去", "left foot in"], ["一边绕一边往上", "rising as they roll"]],
      [3, 3, ["右脚再往右一步", "step right again"], ["继续绕", "keep rolling"]],
      [4, 4, ["左脚收过去，点一下", "left foot in, tap"], ["双手往两边打开！", "throw them open!"]],
      LEFT_NOW("左、并、左、点", "left, together, left, tap", ["绕、绕、绕、打开", "roll, roll, roll, open"], ["绕、绕、绕、打开", "roll, roll, roll, open"]),
    ],
    ["第 4 拍打开的时候可以喊一声", "Give a shout as you throw them open on 4"],
    ["手打架了？两只手离远一点，圈画大一点", "Hands bumping? Keep them further apart and make bigger circles"],
  ),
  "kick-ball-change": real(
    "kick change kick change forward forward back together",
    ["双脚并拢，双手握拳放在胸前", "Feet together, fists at your chest"],
    [
      [1, 1, ["右脚往前轻轻踢，马上收到后面踩一下", "a little kick with the right foot, then straight back onto the ball of it"], ["左手在前", "left hand in front"]],
      [2, 2, ["左脚踩", "step on your left"], ["收回胸前", "back to your chest"]],
      [3, 4, ["再来一次：踢、后、踩", "again: kick, ball, change"], null],
      [5, 6, ["往前走两步：右、左", "walk forward: right, left"], ["双手慢慢打开、举高", "arms opening up high"]],
      [7, 8, ["往后退一步，并好", "step back, together"], ["收回来，第 8 拍拍手", "bring them down, and clap on 8"]],
    ],
    ["数「1 和 2」，中间那一下很轻", "Count one-and-two: the one in the middle is very light"],
    ["踢小一点，脚尖离地就行", "Kick small: toes just off the floor"],
  ),
  "running-man": real(
    "right left",
    ["双脚并拢，膝盖弯，双手握拳", "Feet together, knees bent, fists closed"],
    [
      [1, 1, ["右脚往前踩，左脚同时往后滑，马上抬左膝盖", "right foot steps forward as the left slides back; then the left knee comes up"], ["双拳往前推，再收回来", "push both fists out, and in"]],
      [2, 2, ["左脚往前踩，右脚同时往后滑，马上抬右膝盖", "left foot forward as the right slides back; right knee up"], ["推、收", "out, and in"]],
      [3, 8, ["左右轮流，像在原地跑", "keep swapping: running on the spot"], null],
    ],
    ["口诀：踩、抬、踩、抬", "Say it as you go: step, lift, step, lift"],
    ["越跑越靠前？往后滑的那只脚要滑得和前面一样远", "Running away forwards? Slide the back foot as far back as the front one steps"],
  ),
  "t-step": real(
    "right right right right left left left left",
    ["重心放在左脚，右脚轻轻抬着", "All your weight on your left foot, the right one just off the floor"],
    [
      [1, 4, ["左脚脚尖、脚跟轮流转，带着你往右挪；右脚每拍点一下、收一下", "the left foot swivels, toes, heel, toes, heel, and carries you to the right; the right foot taps out and lifts in, once a beat"], ["双手跟着右脚打开、收回", "arms out and in with the tap"]],
      [5, 8, ["换过来：重心在右脚，往左挪，左脚点、收", "swap: weight on the right, travelling left, the left foot tapping"], null],
    ],
    ["先不挪，原地练「点、收、点、收」，再加上转脚", "Start on the spot, tap, lift, tap, lift, then add the swivel"],
    ["转不动？膝盖弯一点，脚跟别压死；地毯上先别转", "Can't swivel? Bend the knee and lighten the heel; on carpet, leave the swivel out"],
  ),

  // ================================ the arms alone (standing or sitting)
  "shoulder-roll": real(
    "up back up back",
    ["站直或者坐直，手臂放松垂着", "Stand or sit tall, arms hanging loose"],
    [
      [1, 2, null, ["双肩往前、往上、往后、往下，绕一个圈", "roll both shoulders forward, up, back and down"]],
      [3, 8, null, ["两拍一圈，慢慢绕", "one slow circle every two beats"]],
    ],
    ["往上的时候吸气，往下的时候呼气", "Breathe in on the way up, out on the way down"],
  ),
  "open-arms": real(
    "open home",
    ["双手平放在胸前，手心朝下", "Hands level in front of your chest, palms down"],
    [
      [1, 1, null, ["双臂往两边打开，挺胸", "open your arms wide, chest up"]],
      [2, 2, null, ["收回胸前", "and back in"]],
      [3, 8, null, ["一开一合", "open and close"]],
    ],
    ["打开的时候吸气，收回来呼气", "Breathe in as they open, out as they close"],
  ),
  "side-wave": real(
    "right up left up",
    ["双手举过头，手心朝前", "Both arms up over your head, palms forward"],
    [
      [1, 2, null, ["双手一起往右挥，再回到中间", "wave both arms to the right, and back to the middle"]],
      [3, 4, null, ["往左挥，再回来", "to the left, and back"]],
      [5, 8, null, ["再来一遍", "the same again"]],
    ],
    ["像在演唱会上挥荧光棒", "Like waving a light at a concert"],
  ),
  "handkerchief-flower": real(
    "right left",
    ["双手往两边打开，各拿一条手绢（没有就空手）", "Arms open to the sides, a handkerchief in each hand (or none)"],
    [
      [1, 1, null, ["右手高、左手低，手腕转着画圈", "right hand high, left hand low, both wrists circling"]],
      [2, 2, null, ["换左手高、右手低，手腕别停", "left high, right low: keep circling"]],
      [3, 8, null, ["一拍换一次", "swap on every beat"]],
    ],
    ["手腕一直转，手绢才会像花一样开", "Keep the wrists turning and the handkerchiefs open like flowers"],
    ["先只练手腕画圈，再加高低", "Wrists first, then add the high and low"],
  ),
  "hand-jive-1": real(
    "legs legs clap clap over over change change",
    ["坐着站着都行，双手放在大腿上", "Sitting or standing, hands on your thighs"],
    [
      [1, 2, null, ["拍大腿两下", "pat your thighs twice"]],
      [3, 4, null, ["拍手两下", "clap twice"]],
      [5, 6, null, ["手心朝下，右手在上、左手在下，交叉挥两下", "palms down, slide the right hand over the left, twice"]],
      [7, 8, null, ["换左手在上，再两下", "left hand over the right, twice"]],
    ],
    ["嘴里念出来最好记：腿、腿、拍、拍、叠、叠、换、换", "Say it out loud: legs, legs, clap, clap, over, over, change, change"],
    ["每样都是两下，不多不少", "Everything comes in twos"],
  ),
  "hand-jive-2": real(
    "fist fist change change thumb thumb change change",
    ["双手握拳，放在胸前", "Make two fists in front of your chest"],
    [
      [1, 2, null, ["右拳在上，往左拳上敲两下", "knock your right fist on top of the left, twice"]],
      [3, 4, null, ["换左拳在上，敲两下", "left on top, twice"]],
      [5, 6, null, ["右手竖大拇指，往右肩后面指两下；左手叉腰", "right thumb over your right shoulder, twice; left hand on your hip"]],
      [7, 8, null, ["左手竖大拇指，往左肩后面指两下", "left thumb over your left shoulder, twice"]],
    ],
    ["接在「拍腿拍手」后面，就是一整套 Hand Jive", "Put it after the pats and claps and you have the whole hand jive"],
    ["也是样样两下", "Twos again, all the way"],
  ),
  "disco-roll": real(
    "roll roll roll roll sky down sky down",
    ["双手小臂平放在胸前", "Forearms level in front of your chest"],
    [
      [1, 4, null, ["双手小臂一个绕一个，越绕越高", "roll your forearms round each other, higher and higher"]],
      [5, 5, null, ["右手往右上方指天，左手叉腰", "point up to the upper right, left hand on your hip"]],
      [6, 6, null, ["斜着往下，指左边胯", "point down across to your left hip"]],
      [7, 8, null, ["再指天、再指下来", "up again, down again"]],
    ],
    ["指天的时候眼睛看着手指", "Look along your finger when it's up"],
  ),

  // ================================ Dynamite
  "dyn-fire": real(
    "in open in open big hold big hold",
    ["双脚并拢，双手放在胸前", "Feet together, hands at your chest"],
    [
      [1, 1, ["右脚踩", "step right"], ["双手在胸前", "hands at your chest"]],
      [2, 2, ["左脚踩", "step left"], ["右手往右打开", "right arm opens out"]],
      [3, 3, ["右脚踩", "right"], ["收回胸前", "back in"]],
      [4, 4, ["左脚踩", "left"], ["左手往左打开", "left arm opens"]],
      [5, 6, ["右脚往右跨一大步，蹲低", "a big lunge to the right"], ["右手从额头前面往右上方划出去", "right arm sweeps past your forehead, up to the right"]],
      [7, 8, ["重心换到左边，蹲低", "lunge to the left"], ["左手往左上方划出去", "left arm sweeps up to the left"]],
    ],
    ["前四拍小，后四拍大，一下子炸开", "Small for four, then huge for four"],
    ["跨大步的时候膝盖对着脚尖", "In the lunge, keep your knee over your toes"],
  ),
  "dyn-head": real(
    "right left punch punch high high open kick",
    ["双脚站宽，双手放在脑后", "Feet wide, hands behind your head"],
    [
      [1, 2, ["重心右、左摇", "rock right, left"], ["双手放在脑后，手肘打开", "hands behind your head, elbows wide"]],
      [3, 4, ["继续右、左", "right, left"], ["右拳往下打，左拳往下打", "punch down with your right, then your left"]],
      [5, 6, ["原地两步", "two steps on the spot"], ["双手张开放在耳朵两边", "open hands beside your ears"]],
      [7, 7, ["右脚收过来，点一下", "right foot in, tap"], ["双手往两边大大打开", "arms wide open"]],
      [8, 8, ["右脚往前踢", "kick your right foot"], ["双手举高", "arms up"]],
    ],
    ["最后那一踢，身体往后靠一点更帅", "Lean back a little on the kick"],
  ),

  // ================================ Gentleman
  "gm-arrogant": real(
    "right left right left",
    ["双脚站得很宽，膝盖弯；左手横在肚子前，右手肘搭在左手上，右手摸着下巴", "Feet very wide, knees bent; left arm across your tummy, right elbow resting on it, right hand at your chin"],
    [
      [1, 1, ["胯往右甩", "swing your hips to the right"], ["手一直不动", "the hands never move"]],
      [2, 2, ["胯往左甩", "to the left"], null],
      [3, 8, ["右、左、右、左，一拍一下", "right, left, right, left: one a beat"], null],
    ],
    ["下巴抬高，眼睛往下看人，越拽越好", "Chin up, look down your nose at everyone: the cockier the better"],
    ["上身别跟着晃，只有胯在动", "Keep the top half still: only the hips swing"],
  ),
  "gm-snap": real(
    "snap snap snap snap",
    ["双脚站宽，膝盖弯，双手举到头两边", "Feet wide, knees bent, hands up beside your head"],
    [
      [1, 1, ["胯往右甩", "hips right"], ["双手打响指", "snap both hands"]],
      [2, 2, ["胯往左甩", "hips left"], ["再打一下", "snap again"]],
      [3, 8, ["一拍一下", "one a beat"], ["一直打", "keep snapping"]],
    ],
    ["打不响没关系，样子对就行", "No sound? Never mind, as long as it looks the part"],
  ),
  "gm-turn": real(
    "turn turn hip hip turn turn hip hip",
    ["双脚并拢，双手叉腰", "Feet together, hands on your hips"],
    [
      [1, 2, ["踩两步，往右转到背面：右、左", "two steps, turning right to face the back: right, left"], ["双手一直叉腰", "hands stay on your hips"]],
      [3, 4, ["背对大家，胯甩两下", "with your back to everyone, swing your hips twice"], null],
      [5, 6, ["再踩两步，转回正面：右、左", "two more steps, round to the front: right, left"], null],
      [7, 8, ["正面再甩两下", "swing them twice more"], null],
    ],
    ["转过去的时候，回头看大家一眼", "Look back over your shoulder at them"],
  ),

  // ================================ Levitating
  "lev-moon": real(
    "right tap left tap you me out sky",
    ["双脚并拢，双手放在胯边，手心朝下", "Feet together, hands by your hips, palms down"],
    [
      [1, 4, ["小小的左右点步：右、点、左、点", "little steps side to side: right, tap, left, tap"], ["手心往下按，肩膀抖起来", "press the air down and shimmy your shoulders"]],
      [5, 5, ["继续点步", "keep stepping"], ["右手指前面", "right hand points in front"]],
      [6, 6, null, ["收回胸口", "back to your chest"]],
      [7, 7, null, ["往右边打开", "out to the right"]],
      [8, 8, null, ["指向天上", "and up to the sky"]],
    ],
    ["左手一直叉腰，右手像在画星星", "Left hand on your hip while the right one draws the stars"],
  ),
  "lev-need": real(
    "right left right left turn turn turn turn",
    ["双脚站宽一点，右手放脑后，左手叉腰", "Feet a little wide, right hand behind your head, left on your hip"],
    [
      [1, 4, ["胯左右摇：右、左、右、左", "sway your hips: right, left, right, left"], ["右手在脑后，左手叉腰", "right hand in your hair, left on your hip"]],
      [5, 8, ["走四步，往右转一整圈：右、左、右、左", "four steps, once round to the right: right, left, right, left"], ["右手指天", "right hand up to the sky"]],
    ],
    ["转的时候步子小，像踩着一个小圆圈", "Small steps, as if walking round a dinner plate"],
    ["怕晕就转半圈，或者原地踏四步", "Dizzy? March on the spot for those four instead"],
  ),
  "lev-float": real(
    "right float tap float left float tap float",
    ["双脚并拢，双手放在胯边，手心朝上", "Feet together, hands by your hips, palms up"],
    [
      [1, 4, ["右脚往右一步，第 3 拍左脚慢慢点过来", "step right, and on 3 the left foot drifts in to a tap"], ["手心朝上，从胯边慢慢托到头顶", "palms up, lifting slowly from your hips to over your head"]],
      [5, 8, ["左脚往左一步，第 7 拍右脚点过来", "step left, and on 7 the right foot taps in"], ["手心翻过来，慢慢落下去", "turn them over and float down again"]],
    ],
    ["越慢越好看，像在水里", "The slower the better, as if under water"],
  ),
  "lev-fly": real(
    "fly fly tap hug fly fly tap hug",
    ["双脚并拢，双手抱在胸前", "Feet together, arms folded round you"],
    [
      [1, 2, ["右脚往右跨一大步", "a long step to the right"], ["双臂像翅膀一样打开，扇一下", "arms out like wings, one beat of them"]],
      [3, 4, ["左脚收过来，点一下", "left foot in, tap"], ["双手抱住自己", "wrap your arms round yourself"]],
      LEFT_NOW("跨一大步，右脚收过来点一下", "a long step, and the right foot in to tap", ["展翅、抱住", "wings, and hug"], ["展翅、抱住", "wings, and hug"]),
    ],
    ["手臂从背开始用力，不是只动手腕", "Open from your back, not just your hands"],
  ),

  // ================================ Waka Waka
  "waka-eh": real(
    "right left right left throw throw right left",
    ["双脚并拢，膝盖弯，双手合掌放在胸前", "Feet together, knees soft, palms together at your chest"],
    [
      [1, 4, ["原地踏步，胯跟着甩：右、左、右、左", "march on the spot with your hips: right, left, right, left"], ["合着的手一拍一拍往上顶", "push your joined hands up a little on every beat"]],
      [5, 6, ["继续踏步", "keep marching"], ["双手往上往外抛开，两下", "throw both arms up and open, twice"]],
      [7, 8, null, ["合掌收回胸前", "palms together again"]],
    ],
    ["抛手的时候抬头，全场一起喊", "Look up as you throw, and everybody shout"],
  ),
  "waka-hips": real(
    "right right right right left left left left",
    ["身体转向右边，双手举过头，膝盖弯", "Turn half to the right, both arms up over your head, knees bent"],
    [
      [1, 4, ["朝右边原地踏步，每一拍屁股往后送", "facing right, step on the spot and push your hips back on every beat"], ["双手一直举过头", "arms stay up"]],
      [5, 8, ["转向左边，再来四下", "turn to face left, four more"], null],
    ],
    ["屁股往后，胸口往前，像波浪", "Hips back, chest forward, like a wave"],
    ["腰不舒服就幅度小一点，别硬撅", "Go easy if your back complains"],
  ),
  "waka-stomp": real(
    "stamp stamp",
    ["双脚站宽，蹲低，上身往前倾", "Feet wide, down low, leaning forward"],
    [
      [1, 1, ["右脚用力跺地", "stamp your right foot"], ["双手往右甩", "both arms swing right"]],
      [2, 2, ["左脚跺", "stamp your left"], ["双手往左甩", "arms swing left"]],
      [3, 8, ["一拍一脚", "one a beat"], ["跟着甩", "keep swinging"]],
    ],
    ["越低越有劲，抬头看前面", "The lower the stronger; eyes up"],
  ),

  // ================================ Uptown Funk
  "uf-snap": real(
    "right snap left snap",
    ["双脚并拢，双手放低", "Feet together, hands low"],
    [
      [1, 1, ["右脚往右一步", "step to the right"], ["双手放低", "hands low"]],
      [2, 2, ["左脚在后面点一下", "left foot taps behind"], ["双手往右甩起来，打响指", "both arms swing up to the right, and snap"]],
      [3, 3, ["左脚往左一步", "step to the left"], ["放低", "low"]],
      [4, 4, ["右脚在后面点一下", "right foot taps behind"], ["往左甩，打响指", "to the left, and snap"]],
      AGAIN(5),
    ],
    ["肩膀放松，整个人懒懒的才有味道", "Loose shoulders, a little lazy: that's the style"],
    ["后面那只脚只是点一下，下一步还是它走", "The foot behind only taps: it's the one that steps next"],
  ),
  "uf-hot": real(
    "fan fan fan fan up up brush brush",
    ["双脚站宽，弯腰蹲低，双手放在身前", "Feet wide, bent low, hands in front of you"],
    [
      [1, 4, ["蹲着左右踩：右、左、右、左", "down low, step right, left, right, left"], ["双手在身前快快地扇风", "fan yourself fast with both hands"]],
      [5, 6, ["站起来", "stand up"], ["双手往上往外举开", "throw both arms up"]],
      [7, 7, ["右脚点一下", "right foot taps"], ["右手掸一掸左肩", "right hand brushes off your left shoulder"]],
      [8, 8, null, ["左手掸一掸右肩", "left hand brushes off your right"]],
    ],
    ["前四拍演得真的很烫", "Act it: it really is that hot"],
  ),
  "uf-watch": real(
    "slide tap slide tap open open look point",
    ["双脚并拢，双手放低", "Feet together, hands low"],
    [
      [1, 2, ["右脚往右滑一大步，左脚跟过来点一下", "a long slide to the right, left foot follows with a tap"], ["双手甩到右边", "arms swing to the right"]],
      [3, 4, ["往左滑一大步，右脚跟过来点一下", "slide to the left, right foot taps"], ["双手甩到左边", "arms to the left"]],
      [5, 6, ["双脚站宽，左右摇", "feet wide, rocking"], ["双手摊开，手心朝上：不信？", "palms up: don't believe it?"]],
      [7, 7, null, ["两根手指指着自己的眼睛", "two fingers at your own eyes"]],
      [8, 8, null, ["指向大家", "and point at everyone"]],
    ],
    ["最后那一指要停住，盯着人看", "Freeze on that last point and stare"],
  ),

  // ================================ CAN'T STOP THE FEELING!
  "cs-tube": real(
    "right left right left right left down up",
    ["双脚站开，双手举过头，手臂放松得像没有骨头", "Feet apart, arms up over your head, loose as if they had no bones"],
    [
      [1, 6, ["重心左右换：右、左、右、左、右、左", "shift from side to side, one a beat"], ["手臂跟着身体甩来甩去，像店门口的充气人", "your arms flop over after your body, like the wind man outside a car wash"]],
      [7, 7, ["膝盖一弯", "knees give"], ["没气了：弯腰，手臂垂下去", "the air's gone: fold over, arms dangling"]],
      [8, 8, ["站直", "straight up"], ["又充满气：弹起来！", "and it's back: shoot up!"]],
    ],
    ["越没骨头越好笑，别怕丑", "The floppier the funnier: nobody looks cool doing this"],
  ),
};
