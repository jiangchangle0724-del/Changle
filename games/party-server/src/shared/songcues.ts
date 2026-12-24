// The songs' own moves, for the lesson: the word a teacher calls on each count (CUES, realsteps.ts), and,
// for a move with two halves worth learning apart, what the feet do and what the hands do. The whole of
// each is in steps.ts; which foot really comes down where, in client/coach/songfeet.ts. Mirrored like the
// coach: "right" is your right. ("_": nothing new on that count, so nothing's called.)
import type { Cue } from "./realsteps";

type Line = [from: number, to: number, zh: string, en: string];
export interface Parts {
  cue: string;
  feet?: Line[];
  hands?: Line[];
  slip?: [string, string];
}

const AGAIN: Line = [5, 8, "再来一遍", "The same again"];
/** out to the right, the left foot taps in; out to the left, the right foot taps in */
const TOUCH: Line[] = [
  [1, 1, "右脚往右跨一步", "Step out to the right"],
  [2, 2, "左脚收过来，点一下地，不踩实", "Left foot in beside it, just a tap"],
  [3, 3, "左脚往左跨一步", "Step out to the left"],
  [4, 4, "右脚收过来，点一下地", "Right foot in, just a tap"],
  AGAIN,
];
/** out to one side and home, one foot then the other */
const OUT_HOME: Line[] = [
  [1, 1, "右脚往右迈一步", "Step out to the right"],
  [2, 2, "右脚收回来", "Bring it home"],
  [3, 3, "左脚往左迈一步", "Step out to the left"],
  [4, 4, "左脚收回来", "Bring it home"],
  AGAIN,
];
const CLAPS: Line[] = [
  [1, 1, "双手打开", "Hands apart"],
  [2, 2, "拍手", "Clap"],
  [3, 3, "双手打开", "Hands apart"],
  [4, 4, "拍手", "Clap"],
  AGAIN,
];
const PUNCHES: Line[] = [
  [1, 1, "右拳往天上打", "Punch your right fist up at the sky"],
  [2, 2, "收回肩膀前", "Back to your shoulder"],
  [3, 3, "左拳往天上打", "Punch your left fist up"],
  [4, 4, "收回来", "Back"],
  AGAIN,
];
const GALLOP: Line[] = [
  [1, 1, "右脚踩", "Right"],
  [2, 2, "左脚踩", "Left"],
  [3, 3, "右脚踩", "Right"],
  [4, 4, "右脚再小跳一下，左脚离地", "Hop on the right again, left foot up"],
  [5, 5, "左脚踩", "Left"],
  [6, 6, "右脚踩", "Right"],
  [7, 7, "左脚踩", "Left"],
  [8, 8, "左脚再小跳一下，右脚离地", "Hop on the left again, right foot up"],
];
const ANKLES: Line[] = [
  [1, 1, "右脚踝往外一拐，脚外侧轻轻点地", "Tip your right ankle out, just touching with the outer edge"],
  [2, 2, "收回来", "Back in"],
  [3, 3, "左脚踝往外一拐", "Tip the left ankle out"],
  [4, 4, "收回来", "Back in"],
  AGAIN,
];

export const SONG_PARTS: Readonly<Record<string, Parts>> = {
  // ---------- 江南Style
  "horse-ride": {
    cue: "right left right hop left right left hop",
    feet: GALLOP,
    hands: [[1, 8, "两只手腕交叉在胸前，一拍往下压一次，像拉缰绳", "Wrists crossed at your chest, both fists pressing down once a beat, like tugging the reins"]],
    slip: ["脚乱了？记住：右左右右、左右左左。同一只脚连踩两下，就换边", "Feet in a tangle? Right-left-right-right, left-right-left-left: the same foot twice, then it's the other side's turn"],
  },
  "horse-lasso": {
    cue: "right left right hop left right left hop",
    feet: GALLOP,
    hands: [[1, 8, "右手举过头顶转圈，一拍一圈；左小臂横在胸前", "Circle your right hand over your head, once a beat; left forearm flat across your chest"]],
  },
  "sexy-lady": { cue: "right left right left", slip: ["顶不出去？先把膝盖弯一点，胯就松开了", "Hips won't go? Bend your knees a little and they loosen up"] },
  "disco-point": { cue: "sky sky sky sky wave wave wave wave" },
  "gangnam-strut": { cue: "right tap left tap" },
  "gangnam-bounce": { cue: "bounce pop bounce pop" },
  "hey-point": { cue: "right left right hey left right left hey" },
  "gangnam-pose": { cue: "kick hold _ _ _ _ _ _" },
  // ---------- Macarena
  "macarena-arms": { cue: "right left flip flip shoulder shoulder head head", slip: ["总是慢一拍？别等手放好了才想下一个，先记顺序：伸、伸、翻、翻、肩、肩、头、头", "Always a beat behind? Learn the order first: out, out, flip, flip, shoulder, shoulder, head, head"] },
  "macarena-hips": { cue: "hip hip pocket pocket roll roll roll hop" },
  // ---------- 科目三
  "kms-bow": { cue: "fist _ down _ _ up _ _" },
  "kms-swing": {
    cue: "flick home flick home",
    feet: ANKLES,
    hands: [
      [1, 2, "双手一起摆到右边，手腕翻一下", "Swing both hands to the right, turning your wrists over"],
      [3, 4, "双手摆到左边，手腕翻一下", "Swing them to the left, wrists over"],
      AGAIN,
    ],
    slip: ["手脚同一边：手往哪边摆，就拐哪只脚", "Hands and foot go the same way: whichever side your hands swing to, that ankle tips out"],
  },
  "kms-roll-throw": { cue: "roll roll roll roll throw hold _ _" },
  "kms-guai": { cue: "flick home flick home", slip: ["脚踝不用使劲压：膝盖往外一甩，脚自己就拐出去了", "Don't force the ankle: swing your knee out and the foot goes with it"] },
  "kms-open-up": {
    cue: "flick home flick home flick home flick home",
    feet: [
      [1, 2, "右脚拐出去，收回来", "Tip the right ankle out, and in"],
      [3, 4, "左脚拐出去，收回来", "Tip the left ankle out, and in"],
      [5, 6, "右脚交叉到左脚前面拐一下，收回来", "Cross the right foot in front of the left and tip it, then back"],
      [7, 8, "左脚交叉到右脚前面拐一下，收回来", "Cross the left foot in front of the right and tip it, then back"],
    ],
    hands: [
      [1, 4, "双手往两边打开，和肩一样高", "Arms open to the sides at shoulder height"],
      [5, 8, "双手举过头顶，手腕一直翻（摇花手）", "Hands up over your head, wrists turning over and over"],
    ],
  },
  "kms-open-guai": { cue: "flick home flick home" },
  "kms-cross": {
    cue: "cross open cross open",
    feet: ANKLES,
    hands: [
      [1, 1, "两只小臂在胸前交叉", "Cross your forearms in front of your chest"],
      [2, 2, "往两边打开", "Open them out"],
      [3, 3, "再交叉", "Cross again"],
      [4, 4, "再打开", "Open again"],
      AGAIN,
    ],
  },
  "kms-xiao": { cue: "cross open cross open up down up down" },
  "kms-slow-xiao": { cue: "down _ _ _ down _ _ _" },
  // ---------- 最炫民族风
  "zx-swing": { cue: "left _ right _" },
  "zx-raise": {
    cue: "up home up home",
    feet: OUT_HOME,
    hands: [
      [1, 1, "双手直直举过头顶", "Both arms straight up"],
      [2, 2, "拳头收回胸前", "Fists back to your chest"],
      [3, 3, "再举高", "Up again"],
      [4, 4, "收回来", "Back"],
      AGAIN,
    ],
  },
  "zx-push-walk": {
    cue: "forward forward forward together back back back together",
    feet: [
      [1, 3, "右、左、右，往前走三步", "Right, left, right: three steps forward"],
      [4, 4, "左脚并上", "Bring the left foot in"],
      [5, 7, "右、左、右，往后退三步", "Right, left, right: three steps back"],
      [8, 8, "左脚并上", "Bring the left foot in"],
    ],
    hands: [
      [1, 1, "双手往前推出去", "Push both hands out in front"],
      [2, 2, "收回胸前", "Back to your chest"],
      [3, 8, "一推一收，一拍一下", "Out and back, one a beat"],
    ],
  },
  "zx-oath": {
    cue: "fist home fist home",
    feet: OUT_HOME,
    hands: [
      [1, 1, "右拳举到右边太阳穴旁，左手叉腰", "Right fist up by your right temple, left hand on your hip"],
      [2, 2, "双拳收回胸前", "Fists back to your chest"],
      [3, 3, "左拳举到左边太阳穴旁，右手叉腰", "Left fist by your left temple, right hand on your hip"],
      [4, 4, "收回来", "Back"],
      AGAIN,
    ],
  },
  "zx-travel-clap": {
    cue: "left together left clap clap open clap home",
    feet: [
      [1, 1, "左脚往左迈", "Step left"],
      [2, 2, "右脚并过去，踩实", "Bring the right foot in and stand on it"],
      [3, 3, "左脚再往左迈", "Left again"],
      [4, 4, "右脚收过去，点一下地", "Right foot in, just a tap"],
      [5, 5, "右脚往右走回来", "Back the other way: step right"],
      [6, 6, "左脚并过去", "Left foot in"],
      [7, 7, "右脚再往右", "Right again"],
      [8, 8, "左脚并上，回到中间", "Left foot in: back in the middle"],
    ],
    hands: [
      [1, 3, "双手往两边打开", "Arms open to the sides"],
      [4, 4, "胸前拍手", "Clap in front of your chest"],
      [5, 5, "在右肩上方拍手", "Clap over your right shoulder"],
      [6, 6, "双手打开", "Arms open"],
      [7, 7, "在左肩上方拍手", "Clap over your left shoulder"],
      [8, 8, "双手打开", "Arms open"],
    ],
  },
  "zx-flower": {
    cue: "right push home _ left push home _",
    feet: [
      [1, 2, "右脚往右前方迈一步", "Step to the front right"],
      [3, 4, "收回来", "Bring it home"],
      [5, 6, "左脚往左前方迈一步", "Step to the front left"],
      [7, 8, "收回来", "Bring it home"],
    ],
    hands: [
      [1, 1, "双手捧在胸前，像捧着花", "Hands cupped at your chest, holding a flower"],
      [2, 2, "往前上方送出去", "Offer it up and forward"],
      [3, 5, "收回胸前", "Back to your chest"],
      [6, 6, "再送出去", "Offer it again"],
      [7, 8, "收回来", "Back"],
    ],
  },
  "zx-reach-pull": {
    cue: "push _ pull _ push _ pull _",
    feet: [
      [1, 2, "右脚往前一步", "Step forward on the right"],
      [3, 4, "收回来", "Bring it home"],
      [5, 6, "左脚往前一步", "Step forward on the left"],
      [7, 8, "收回来", "Bring it home"],
    ],
    hands: [
      [1, 2, "双手往前平伸，手心朝上", "Both arms out in front, palms up"],
      [3, 4, "握拳，拉回腰边", "Make fists and pull them back to your waist"],
      AGAIN,
    ],
  },
  "zx-wave-high": {
    cue: "right together left together",
    feet: [
      [1, 1, "右脚往右迈一步", "Step out to the right"],
      [2, 2, "左脚并过去", "Bring the left foot in"],
      [3, 3, "左脚往左迈回来", "Step back out to the left"],
      [4, 4, "右脚收过去，点一下地", "Right foot in, just a tap"],
      AGAIN,
    ],
    hands: [
      [1, 2, "双手举高成 V 字，往右摆", "Arms up in a V, swaying right"],
      [3, 4, "往左摆", "Swaying left"],
      AGAIN,
    ],
  },
  "zx-pose": { cue: "up hold _ _ _ _ _ _" },
  // ---------- 爱你
  "aini-wings": { cue: "right _ left _" },
  "aini-jianzi": { cue: "kick kick", slip: ["踢不起来？不用踢高，脚心往上翻一下，像把毽子轻轻一垫", "Can't get it up? Low is fine: just turn the sole up, as if tapping the shuttlecock"] },
  "aini-skip-turn": { cue: "turn turn turn turn right left right left" },
  "aini-heart": { cue: "right _ left _" },
  // ---------- APT.
  "apt-stack": { cue: "right left right left right left hold down", slip: ["叠乱了？每次都是最下面那只拳头挪到最上面", "Lost the order? It's always the bottom fist that goes to the top"] },
  "apt-drum": { cue: "right left right left right left clap up" },
  "apt-rlr-clap": { cue: "right left right clap left right left clap" },
  "apt-climb": { cue: "right left right left open _ _ _" },
  "apt-headphones": {
    cue: "right home left home clap left right left",
    feet: [
      [1, 1, "右脚往右迈一步", "Step out to the right"],
      [2, 2, "收回来", "Bring it home"],
      [3, 3, "左脚往左迈一步", "Step out to the left"],
      [4, 4, "收回来", "Bring it home"],
      [5, 8, "站住，胯跟着拍子左右晃", "Stay there, hips swaying with the beat"],
    ],
    hands: [
      [1, 1, "右手往右伸出去", "Right hand out to the right"],
      [2, 2, "收回来", "Back"],
      [3, 3, "左手往左伸出去", "Left hand out to the left"],
      [4, 4, "收回来", "Back"],
      [5, 5, "在右边拍一下手", "One clap over to the right"],
      [6, 8, "双手捂住耳朵，像戴着耳机", "Hands over your ears, like headphones"],
    ],
  },
  // ---------- Cupid Shuffle
  "cupid-right": { cue: "right together right together right together right tap", slip: ["最后一下别踩实：左脚只点一下地，下一拍它要往左走", "Don't stand on the last one: the left foot only taps, because it goes next"] },
  "cupid-left": { cue: "left together left together left together left tap", slip: ["最后一下右脚只点一下地，下一拍它要踢", "The last one is only a tap with the right foot: it kicks next"] },
  "cupid-kick": { cue: "kick home kick home" },
  "cupid-walk": { cue: "right left right left", slip: ["一下子转过头了？四步转一半，八步正好转完", "Turned too far? Halfway round after four steps, all of it after eight"] },
  // ---------- Cha-Cha Slide
  "cha-left": { cue: "left slide hold _ _ _ _ _" },
  "cha-right": { cue: "right slide hold _ _ _ _ _" },
  "cha-back": { cue: "back back back together hold _ _ _" },
  "cha-hop": { cue: "hop hold _ _ _ _ _ _" },
  "cha-hop2": { cue: "hop hop hold _ _ _ _ _" },
  "cha-hops": { cue: "hop hop" },
  "cha-stomp-r": { cue: "stamp hold _ _ _ _ _ _" },
  "cha-stomp-l": { cue: "stamp hold _ _ _ _ _ _" },
  "cha-stomp2-r": { cue: "stamp stamp hold _ _ _ _ _" },
  "cha-stomp2-l": { cue: "stamp stamp hold _ _ _ _ _" },
  "cha-cha": { cue: "forward back chacha _ forward back chacha _" },
  "cha-turn": { cue: "turn turn hold _ _ _ _ _" },
  "cha-criss": { cue: "cross open hold _ _ _ _ _" },
  "cha-knees": { cue: "in out in out" },
  "cha-clap": { cue: "clap clap" },
  "cha-low": { cue: "down down" },
  "cha-top": { cue: "up up" },
  "cha-reverse": { cue: "turn hold _ _ _ _ _ _" },
  "cha-charlie": { cue: "forward kick back tap" },
  // ---------- Y.M.C.A.
  "ymca-groove": { cue: "right clap left clap", feet: TOUCH, hands: CLAPS },
  "ymca-pump": { cue: "punch home punch home", feet: TOUCH, hands: PUNCHES },
  "ymca-letters": { cue: "y m c a right clap left clap", slip: ["C 比反了？双手都往左边弯，对面看过来才是 C", "C the wrong way round? Both arms curve to your left: then it reads as a C from the front"] },
  // ---------- Watch Me
  "wm-watch": { cue: "look _ you _ right left right left" },
  "wm-whip": { cue: "bounce bounce whip hold right left right left" },
  "wm-whip2": { cue: "whip home whip hold right left right left" },
  "wm-stanky": { cue: "in out in out" },
  "wm-break": { cue: "in home in home" },
  "wm-bop": { cue: "bounce bounce" },
  "wm-yule": { cue: "right left right left hop fly hold _" },
  "wm-duff": { cue: "right left" },
  // ---------- The Ketchup Song
  "ketchup-sway": { cue: "right clap left clap", feet: TOUCH, hands: CLAPS },
  "ketchup-hands": { cue: "cross open cross open thumb thumb roll roll" },
  "ketchup-head": { cue: "right left right left" },
  // ---------- Gee
  "gee-groove": { cue: "right tap left tap", feet: TOUCH, hands: [[1, 8, "双手轻轻握拳放在下巴前，头往走的那边歪", "Soft fists under your chin, head tilting the way you step"]] },
  "gee-crab": { cue: "right right right right left left left left", slip: ["一直站直了？膝盖要从头弯到尾，身体才像螃蟹", "Popping up straight? Keep your knees bent all the way through"] },
  "gee-shy": { cue: "right _ left _" },
  "gee-sparkle": { cue: "flash flash" },
  "gee-surprise": { cue: "hop hold hop hold" },
  "gee-shiver": { cue: "shake shake" },
  // ---------- 海草舞
  "hc-seaweed": { cue: "right left right left right left right left" },
  "hc-look": { cue: "look hold _ _ look hold _ _" },
  "hc-float": { cue: "down up down up" },
  "hc-dream": { cue: "right _ _ _ left _ _ _" },
  "hc-where": { cue: "heart _ _ _ push _ _ _" },
  "hc-bounce": { cue: "punch home punch home", feet: TOUCH, hands: PUNCHES },
  "hc-hero": { cue: "down _ _ _ up _ _ _" },
  // ---------- 極楽浄土
  "gj-sway": {
    cue: "right tap left tap",
    feet: TOUCH,
    hands: [
      [1, 2, "右手臂往右边平平展开，左手放胸前", "Spread the right arm out flat to the side, left hand at your chest"],
      [3, 4, "换左手臂展开，右手放胸前", "Swap: the left arm out, right hand at your chest"],
      AGAIN,
    ],
  },
  "gj-step": {
    cue: "open cross knee open hold cross knee open",
    feet: [
      [1, 2, "站稳", "Stand steady"],
      [3, 3, "右膝抬高", "Right knee up"],
      [4, 4, "放下来", "Down"],
      [5, 6, "站稳", "Steady"],
      [7, 7, "左膝抬高", "Left knee up"],
      [8, 8, "放下来", "Down"],
    ],
    hands: [
      [1, 1, "双臂往两边平平张开", "Arms out flat to the sides"],
      [2, 2, "收到身前交叉", "Cross your hands in front"],
      [3, 3, "举到头的两边", "Hands up by your head"],
      [4, 5, "张开", "Arms wide"],
      [6, 6, "交叉", "Cross"],
      [7, 7, "举到头的两边", "Up by your head"],
      [8, 8, "张开", "Wide"],
    ],
  },
  "gj-butterfly": { cue: "right left" },
  "gj-peek": { cue: "look hold _ _ look hold _ _" },
  "gj-beckon": { cue: "come come" },
  "gj-sing": { cue: "turn open knee open in _ knee open" },
  "gj-voice": { cue: "listen _ _ _ push _ listen _" },
  "gj-dance": { cue: "up knee up knee" },
  "gj-bloom": { cue: "in _ open _ right left up _" },
  // ---------- 新年
  "ny-gongxi": { cue: "fist fist right _ left _ down up" },
  "ny-thumbs": {
    cue: "thumb home thumb home",
    feet: TOUCH,
    hands: [
      [1, 1, "右手竖大拇指往前一推，左手叉腰", "Push a right thumbs-up out in front, left hand on your hip"],
      [2, 2, "收回胸前", "Back to your chest"],
      [3, 3, "左手大拇指往前推，右手叉腰", "Left thumbs-up out in front, right hand on your hip"],
      [4, 4, "收回来", "Back"],
      AGAIN,
    ],
  },
  "ny-come-go": { cue: "come in come in push pull push pull" },
  "ny-mahjong": { cue: "roll roll roll roll up right left right" },
  "ny-swagger": { cue: "right left" },
  "ny-shout": { cue: "shout _ up _" },
  "ny-zhaocai": {
    cue: "open scoop open scoop",
    feet: TOUCH,
    hands: [
      [1, 1, "右手手心朝上，往右前方伸出去", "Reach out to the front right with your right hand, palm up"],
      [2, 2, "往怀里一捞", "Scoop it in to you"],
      [3, 3, "换左手伸出去", "Now the left hand reaches out"],
      [4, 4, "捞回来", "Scoop it in"],
      AGAIN,
    ],
  },
  "ny-firework": { cue: "down up open down" },
  "ny-drum": { cue: "right left up down" },
  "ny-scoop": { cue: "scoop _ in _ up _ open _" },
  "ny-circle": { cue: "open _ up _ right left hug _" },
  "ny-ribbon": { cue: "right tap left tap", feet: TOUCH, hands: [[1, 2, "双手举高往右摇，手腕转着甩飘带", "Arms high, swaying right, wrists twirling the ribbons"], [3, 4, "往左摇", "Swaying left"], AGAIN] },
  "ny-crane": { cue: "flip flip open _ fly fly fly fly" },
  "ny-lantern": { cue: "right left" },
  "ny-knock": { cue: "knock knock" },
  "ny-dumpling": { cue: "take eat take eat roll roll roll roll" },
  "ny-toast": { cue: "up cheers drink down" },
};

/** A cue line as the counts it's for. */
export const cueOf = (line: string): (Cue | null)[] => line.split(" ").map((c) => (c === "_" ? null : (c as Cue)));
