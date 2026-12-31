// 科目三 in words, as the video everybody learned it from dances it (client/coach/songmoves.ts has the moves).
// 拐, the ankle tipped out, goes on under all of it, a foot a beat; so the feet are learned once (左右拐脚) and
// after that each move is only what the hands do on top. Mirrored like the coach: "right" is your right.
import type { Cue } from "./realsteps";
import type { Line, Steps } from "./steps";

const ANKLES: Line[] = [
  [1, 1, "右脚踝往外一拐：膝盖跟着出去，脚外侧轻轻碰地，不踩实", "Tip your right ankle out: the knee goes with it, the outer edge just brushes the floor, no weight on it"],
  [2, 2, "收回来站住，左脚踝同时拐出去", "Bring it home and stand on it as the left ankle tips out"],
  [3, 8, "一拍一只脚：右、左、右、左", "A foot a count: right, left, right, left"],
];
const words = (line: string): (Cue | null)[] => line.split(" ").map((c) => (c === "_" ? null : (c as Cue)));

interface Hands {
  ready: [string, string];
  hands: Line[];
  cue: string;
  tip?: [string, string];
  slip?: [string, string];
}
const HANDS: Readonly<Record<string, Hands>> = {
  "kms-swing": {
    ready: ["膝盖放松，双手松松地放在胸前", "Knees loose, hands loose in front of your chest"],
    hands: [
      [1, 1, "双手一起往右边低低一甩", "Both hands swing out low to the right"],
      [2, 2, "往左边一甩", "And low to the left"],
      [3, 4, "再右、再左", "Right again, left again"],
      [5, 8, "两只小臂在胸前绕着对方转，一拍一圈", "Forearms roll round each other in front of your chest, once a count"],
    ],
    cue: "right left right left roll roll roll roll",
    tip: ["手往哪边甩，就拐哪只脚", "Whichever way your hands swing, that's the ankle that tips"],
    slip: ["手脚打架？先只拐脚，走顺了再把手加上去", "Hands and feet fighting? Do just the ankles till they run by themselves, then add the hands"],
  },
  "kms-roll-throw": {
    ready: ["双手放低，在身体左边攒着劲", "Both hands low on your left, ready to throw"],
    hands: [
      [1, 1, "双手从左下往右上一甩：右手举高伸直，左拳停在胸前", "Throw both hands from low on your left to high on your right: right arm long, left fist by your chest"],
      [2, 4, "手停在上面，脚接着拐", "The hands stay up there, the ankles go on"],
      [5, 8, "双手一松，垂在两边跟着扇", "Let them drop loose at your sides, flapping along"],
    ],
    cue: "throw hold _ _ flick flick flick flick",
    slip: ["人别跟着手倒过去：手往右上，身体往左边靠一点", "Don't fall after your hands: they go up to the right, you lean a little to the left"],
  },
  "kms-cross": {
    ready: ["双手松松地垂在两边", "Hands loose at your sides"],
    hands: [
      [1, 2, "手腕交叉架在脖子前，手肘抬平；头转右，再转左", "Wrists crossed at your neck, elbows up; look right, then left"],
      [3, 3, "双手往前翻开，像花开了", "The hands turn over and bloom in front of you"],
      [4, 4, "小臂放平，叠在胸前", "Forearms level, one over the other at your chest"],
      [5, 8, "双臂往两边打开伸平，跟着脚一弹一弹", "Arms wide open to the sides, bouncing with your ankles"],
    ],
    cue: "cross _ flip down open _ _ _",
  },
  "kms-open-up": {
    ready: ["双手举到下巴右边，手指张开", "Hands up by the right of your chin, fingers spread"],
    hands: [
      [1, 4, "手腕挨着手腕，手掌翻一圈又一圈，一拍一圈", "Wrist against wrist, the palms turn over and over, once a count"],
      [5, 8, "挪到下巴左边，接着翻", "Over to the left of your chin, still turning"],
    ],
    cue: "roll roll roll roll change roll roll roll",
    tip: ["这就是花手：像一朵花一直在开", "These are the flower hands: like a flower that keeps opening"],
    slip: ["翻不过来？先只转右手腕，左手跟着它", "Tangled? Turn just the right wrist and let the left one follow"],
  },
  "kms-open-guai": {
    ready: ["双手手心朝下，放在右前方，像按在桌上", "Palms down to your front right, as if on a table"],
    hands: [
      [1, 4, "双手往下一按一按，像在擦桌子", "Press down, once a count, like wiping a table"],
      [5, 8, "从下面划到左前方，接着擦", "Sweep underneath to your front left, and wipe there"],
    ],
    cue: "wipe wipe wipe wipe change wipe wipe wipe",
  },
  "kms-xiao": {
    ready: ["双手手心朝下，放在右前方", "Palms down to your front right"],
    hands: [
      [1, 1, "双手擦到右边", "Wipe to the right"],
      [2, 2, "擦到左边", "And to the left"],
      [3, 4, "再右、再左", "Right again, left again"],
      [5, 5, "双手往两边一摊", "Fling your hands open to the sides"],
      [6, 6, "收到肩膀旁边", "Back up by your shoulders"],
      [7, 8, "再摊一次，收回来", "Open again, and back"],
    ],
    cue: "right left right left open up open up",
  },
};

export const KEMUSAN_STEPS: Readonly<Record<string, Steps>> = {
  "kms-guai": {
    ready: ["双脚分开一点，膝盖放松，双手松松地垂在两边", "Feet a little apart, knees loose, hands loose at your sides"],
    counts: [
      [1, 1, "右脚踝往外一拐，膝盖跟着出去；人站在左脚上", "Tip your right ankle out, the knee going with it; you're standing on your left"],
      [2, 2, "右脚收回来站住，左脚踝拐出去", "Right foot home and stand on it, as the left ankle tips out"],
      [3, 8, "一拍一只脚，右、左、右、左；双手像企鹅一样在两边扇", "A foot a count, right, left, right, left, the hands flapping at your sides like a penguin's"],
    ],
    feet: ANKLES,
    cue: ["right", "left"],
    tip: ["学会这个，科目三就会一半了：后面每个动作脚都是它", "Learn this and you have half the dance: the feet do it all the way through"],
    slip: ["脚踝不用使劲压：膝盖往外一甩，脚自己就拐了，拐出去的脚不站人。脚踝受过伤的，只甩膝盖", "Never force the ankle: swing the knee out and the foot tips by itself, with no weight on it. If you've hurt an ankle before, just swing the knees"],
  },
  ...Object.fromEntries(
    Object.entries(HANDS).map(([id, { hands, cue, ...rest }]): [string, Steps] => [
      id,
      { ...rest, counts: hands.map(([a, b, zh, en], i): Line => (i ? [a, b, zh, en] : [a, b, `脚一拍一拐，一直不停；${zh}`, `The ankles tip all the way through. ${en}`])), feet: ANKLES, hands, cue: words(cue) },
    ]),
  ),
};

/** Taught in halves: the feet are the ankles', the hands their own. */
export const KEMUSAN_HALVES: Readonly<Record<string, { feet: (Cue | null)[]; hands: (Cue | null)[] }>> = Object.fromEntries(Object.entries(HANDS).map(([id, h]) => [id, { feet: words("right left"), hands: words(h.cue) }]));
