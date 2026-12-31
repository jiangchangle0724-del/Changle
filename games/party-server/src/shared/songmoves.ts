// The songs' own dances' moves (the library's are games/dance's): what each is called, what it moves, at
// what tempo it's shown on /party/moves. The coach dances them (client/coach) and words.ts and steps.ts
// say how to do each. Drawn by the coach, not from asset files: no icon or clip.
import type { Move } from "./catalog";
import { EXERCISE_MOVES } from "./exercise";

const m = (id: string, name_zh: string, name_en: string, body: Move["body"], native_bpm: number, seated_ok = body === "arms"): Move => ({
  id,
  name_zh,
  name_en,
  difficulty: "easy",
  beats: 8,
  body,
  seated_ok,
  icon: "",
  clip: "",
  template: [0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5],
  native_bpm,
});

export const SONG_MOVES: readonly Move[] = [
  // 江南Style
  m("gangnam-bounce", "小PSY律动", "Little PSY groove", "full", 132),
  m("horse-ride", "骑马舞", "Horse ride", "full", 132),
  m("hey-point", "嘿！指一下", "Point on hey", "arms+steps", 132),
  m("disco-point", "蹦迪指天", "Disco point", "full", 132),
  m("horse-lasso", "甩绳", "Lasso", "full", 132),
  m("sexy-lady", "叉腰抖臀", "Sexy lady hip shake", "full", 132),
  m("gangnam-strut", "嘚瑟走", "Strut", "full", 132),
  m("gangnam-pose", "收尾造型", "Final pose", "full", 132),
  // Macarena
  m("macarena-arms", "玛卡蕾娜手", "Macarena arms", "arms", 103),
  m("macarena-hips", "玛卡蕾娜扭胯", "Macarena hips", "full", 103),
  // 科目三
  m("kms-bow", "抱拳鞠躬", "Fist salute", "arms", 130),
  m("kms-guai", "左右拐脚", "Ankle rolls", "full", 130),
  m("kms-swing", "摆手绕手", "Swing and roll", "full", 130),
  m("kms-roll-throw", "甩手", "Throw it up", "full", 130),
  m("kms-cross", "交叉打开", "Cross and open", "full", 130),
  m("kms-open-up", "摇花手", "Flower hands", "full", 130),
  m("kms-open-guai", "擦桌子", "Wipe the table", "full", 130),
  m("kms-xiao", "左擦右擦", "Wipe, wipe, ta-da", "full", 130),
  // 最炫民族风
  m("zx-swing", "甩手", "Swing the fists", "arms+steps", 127),
  m("zx-raise", "举手", "Hands up", "full", 127),
  m("zx-push-walk", "平举前进", "Push and walk", "full", 127),
  m("zx-oath", "宣誓", "Fist by the temple", "full", 127),
  m("zx-travel-clap", "行进拍手", "Travel and clap", "full", 127),
  m("zx-flower", "献花", "Offer the flower", "full", 127),
  m("zx-reach-pull", "伸手回收", "Reach and pull", "full", 127),
  m("zx-wave-high", "头上挥手", "Wave up high", "full", 127),
  m("zx-pose", "结束造型", "Final pose", "full", 127),
  // 爱你
  m("aini-wings", "展翅弹跳", "Wings and bounce", "arms+steps", 100),
  m("aini-jianzi", "踢毽子", "Shuttlecock kicks", "full", 100),
  m("aini-skip-turn", "转身小跳", "Skip and turn", "full", 100),
  m("aini-heart", "比心", "Finger heart", "arms", 100),
  // APT.
  m("apt-stack", "叠手", "Hand stack", "arms", 74.5),
  m("apt-drum", "拍腿打鼓", "Thigh drums", "arms+steps", 74.5),
  m("apt-rlr-clap", "右左右拍", "Right, left, right, clap", "arms+steps", 74.5),
  m("apt-climb", "往上爬", "Climb up", "arms+steps", 74.5),
  m("apt-headphones", "戴耳机", "Headphones", "arms+steps", 74.5),
  // Cupid Shuffle
  m("cupid-right", "向右走", "To the right", "full", 143.6),
  m("cupid-left", "向左走", "To the left", "full", 143.6),
  m("cupid-kick", "踢脚", "Kick", "full", 143.6),
  m("cupid-walk", "边走边转", "Walk it round", "full", 143.6),
  // Cha-Cha Slide (each the move its call asks for)
  m("cha-left", "往左滑", "Slide left", "full", 131),
  m("cha-right", "往右滑", "Slide right", "full", 131),
  m("cha-back", "往后退", "Take it back", "full", 131),
  m("cha-hop", "跳一下", "One hop", "full", 131),
  m("cha-hop2", "跳两下", "Two hops", "full", 131),
  m("cha-hops", "连着跳", "Hop it out", "full", 131),
  m("cha-stomp-r", "右脚跺", "Right foot stomp", "full", 131),
  m("cha-stomp-l", "左脚跺", "Left foot stomp", "full", 131),
  m("cha-stomp2-r", "右脚跺两下", "Right foot, two stomps", "full", 131),
  m("cha-stomp2-l", "左脚跺两下", "Left foot, two stomps", "full", 131),
  m("cha-cha", "恰恰", "Cha cha", "full", 131),
  m("cha-turn", "转个方向", "Turn it out", "full", 131),
  m("cha-criss", "交叉跳", "Criss cross", "full", 131),
  m("cha-knees", "手扶膝盖", "Hands on your knees", "full", 131),
  m("cha-funky", "随便扭", "Get funky", "full", 131),
  m("cha-clap", "拍手", "Clap your hands", "arms+steps", 131),
  m("cha-freeze", "定住", "Freeze", "full", 131),
  m("cha-low", "越蹲越低", "How low can you go", "full", 131),
  m("cha-top", "站起来", "Bring it to the top", "full", 131),
  m("cha-reverse", "转身", "Reverse", "full", 131),
  m("cha-charlie", "查理布朗", "Charlie Brown", "full", 131),
  // Y.M.C.A.
  m("ymca-groove", "踏步拍手", "Step and clap", "arms+steps", 127),
  m("ymca-pump", "举拳", "Fist pumps", "arms+steps", 127),
  m("ymca-letters", "Y-M-C-A", "Y-M-C-A", "arms+steps", 127),
  // Watch Me (Whip/Nae Nae)
  m("wm-watch", "看我", "Watch me", "arms+steps", 140),
  m("wm-whip", "Whip + Nae Nae", "Whip, nae nae", "full", 140),
  m("wm-whip2", "Whip Whip + Nae Nae", "Whip whip, nae nae", "full", 140),
  m("wm-stanky", "Stanky Leg 转膝盖", "Stanky leg", "full", 140),
  m("wm-break", "Break Your Legs 扣膝", "Break your legs", "full", 140),
  m("wm-bop", "Bop 弹跳", "Bop", "full", 140),
  m("wm-yule", "Yule + 超人", "Yule, Superman", "full", 140),
  m("wm-duff", "Duff 摆胯", "Duff", "full", 140),
  // The Ketchup Song (Aserejé)
  m("ketchup-sway", "扭胯拍手", "Sway and clap", "arms+steps", 92.5),
  m("ketchup-hands", "交叉手、竖拇指、绕手", "Cross, thumbs, roll", "arms", 92.5),
  m("ketchup-head", "手搭额头扭一扭", "Look out and wiggle", "arms+steps", 92.5),
  // Gee
  m("gee-groove", "可爱律动", "Cute groove", "arms+steps", 100),
  m("gee-crab", "Gee 螃蟹步", "Gee crab step", "full", 100),
  m("gee-shy", "捂脸害羞", "Shy", "arms+steps", 100),
  m("gee-sparkle", "眼睛闪闪", "Sparkle", "arms", 100),
  m("gee-surprise", "吓一跳", "Startled", "full", 100),
  m("gee-shiver", "浑身发麻", "Tingle", "arms+steps", 100),
  // 海草舞
  m("hc-seaweed", "海草摇", "Seaweed sway", "arms+steps", 128),
  m("hc-look", "人海茫茫", "Look out to sea", "arms+steps", 128),
  m("hc-float", "随波逐流", "Drift with the waves", "full", 128),
  m("hc-dream", "人生如梦", "Life's a dream", "arms+steps", 128),
  m("hc-where", "你在哪里", "Where are you", "arms+steps", 128),
  m("hc-bounce", "说唱律动", "Rap bounce", "arms+steps", 128),
  m("hc-hero", "小人物英雄", "Little hero", "full", 128),
  // 極楽浄土
  m("gj-sway", "和服袖摇", "Sleeve sway", "arms+steps", 131),
  m("gj-step", "张手抬膝", "Open and knee up", "full", 131),
  m("gj-butterfly", "蝴蝶步", "Butterfly walk", "full", 131),
  m("gj-peek", "偷看", "Peek", "arms+steps", 131),
  m("gj-beckon", "招财猫招手", "Beckon", "arms", 131),
  m("gj-sing", "转圈抬膝", "Spin and knee up", "full", 131),
  m("gj-voice", "侧耳听", "Let me hear", "arms+steps", 131),
  m("gj-dance", "举手抬膝", "Arms up, knees up", "full", 131),
  m("gj-bloom", "花开", "Bloom", "arms+steps", 131),
  // Real steps only some of the songs dance (the library has the rest)
  m("march-clap", "踏步拍手", "March and clap", "arms+steps", 112),
  m("hip-bump", "顶胯", "Hip bumps", "full", 120),
  m("skater", "滑冰步", "Skaters", "full", 103),
  m("walk-kick", "走三步踢一脚", "Walk, walk, walk, kick", "arms+steps", 115),
  m("shopping-cart", "推购物车", "Shopping cart", "arms+steps", 113),
  // Dynamite
  m("dyn-fire", "点燃：开胸大弓步", "Light it up", "full", 114),
  m("dyn-head", "抱头摇、踢一脚", "Hands behind the head, and kick", "full", 114),
  // Gentleman
  m("gm-arrogant", "傲慢舞", "The arrogant dance", "full", 120),
  m("gm-snap", "举手打响指", "Hands up, snap", "full", 120),
  m("gm-turn", "转身秀背影", "Show them your back", "full", 120),
  // Levitating
  m("lev-moon", "月光：指你、指天", "Moonlight", "arms+steps", 103),
  m("lev-need", "撩头发转一圈", "Hand in your hair, and turn", "full", 103),
  m("lev-float", "漂浮", "Levitate", "arms+steps", 103),
  m("lev-fly", "展翅飞走", "Fly away", "arms+steps", 103),
  // Waka Waka
  m("waka-eh", "合掌踏步、抛手", "Waka waka, eh eh", "full", 127),
  m("waka-hips", "侧身甩胯", "Side-on hips", "full", 127),
  m("waka-stomp", "低身跺步", "Low stomp", "full", 127),
  // Uptown Funk
  m("uf-snap", "点步响指", "Step, tap and snap", "arms+steps", 115),
  m("uf-hot", "太烫了", "Too hot", "full", 115),
  m("uf-watch", "看好了", "Just watch", "full", 115),
  // CAN'T STOP THE FEELING!
  m("cs-tube", "充气人", "The wind man", "full", 113),
  // The New Year songs (恭喜发财, 好运来, 拜新年, 欢乐中国年, Celebration): every one can be danced sitting down
  m("ny-gongxi", "拱手拜年", "New Year salute", "arms+steps", 132, true),
  m("ny-thumbs", "点个赞", "Thumbs up", "arms+steps", 132, true),
  m("ny-come-go", "请过来·请走开", "Come in, go away", "arms", 132),
  m("ny-mahjong", "搓麻将", "Shuffle the mahjong", "arms", 132),
  m("ny-swagger", "大摇大摆", "Swagger", "full", 132, true),
  m("ny-shout", "喊出来", "Shout it out", "arms", 132),
  m("ny-zhaocai", "招财进宝", "Scoop in the luck", "arms+steps", 132, true),
  m("ny-firework", "放烟花", "Fireworks", "arms", 132),
  m("ny-drum", "敲锣打鼓", "Beat the drum", "arms+steps", 132, true),
  m("ny-scoop", "捧好运", "Lift up the luck", "arms", 112),
  m("ny-circle", "团团圆圆", "All round", "arms", 112),
  m("ny-ribbon", "红飘带", "Red ribbons", "arms+steps", 112, true),
  m("ny-crane", "千纸鹤", "Paper crane", "arms", 112),
  m("ny-lantern", "灯笼摇", "Swing the lanterns", "arms+steps", 112, true),
  m("ny-knock", "敲敲门", "Knock knock", "arms", 106),
  m("ny-dumpling", "吃饺子", "Eat a dumpling", "arms", 106),
  m("ny-toast", "举杯", "Raise a glass", "arms", 106),
  // 第三套广播体操 七彩阳光
  ...EXERCISE_MOVES,
];

/** 花鼓灯's steps: 闪身步, 浪子踢球 and what goes round with them since September 2026 (the practice dance flash-step; client/coach/huagu.ts). */
export const HUAGU_MOVES: readonly Move[] = [
  m("hg-flash", "闪身步", "Flash step", "full", 126),
  m("hg-kick", "浪子踢球", "Kick the ball", "full", 126),
  m("hg-kick-l", "左脚踢球", "Kick it left", "full", 126),
  m("hg-cart", "车水步", "Water wheel", "full", 126),
  m("hg-bear", "狗熊哆嗦毛", "Shaking bear", "full", 126),
  m("hg-sway", "摇头晃脑", "Head and arm circles", "full", 126),
  m("hg-tiger", "打虎式", "Tiger hero", "full", 126),
];

/** More real steps, in no dance yet: to learn one by one on /party/moves. */
export const MORE_MOVES: readonly Move[] = [
  m("k-step", "K字步", "K step", "arms+steps", 116),
  m("rocking-chair", "摇椅步", "Rocking chair", "arms+steps", 112),
  m("cha-basic", "恰恰基本步", "Cha-cha basic", "arms+steps", 112),
  m("salsa-side", "萨尔萨侧步", "Salsa side step", "arms+steps", 100),
  m("kick-ball-change", "踢换步", "Kick, ball, change", "arms+steps", 110),
  m("body-roll", "身体波浪", "Body roll", "full", 90),
  m("sprinkler", "洒水器", "The sprinkler", "full", 116),
  m("lawnmower", "割草机", "The lawnmower", "full", 112),
];

/** The real steps as /party/moves puts them up: what to learn first, then by where they come from. Every one of them once. */
export const STEP_SHELVES: readonly { zh: string; en: string; moves: readonly string[] }[] = [
  { zh: "全网都在跳：闪身步", en: "All over the internet: the flash step", moves: HUAGU_MOVES.map((m) => m.id) },
  { zh: "先学这几步", en: "Start here", moves: ["march", "side-step-touch", "heel-tap", "side-close", "step-knee-lift", "leg-curl", "v-step", "grapevine"] },
  { zh: "广场舞", en: "From the square", moves: ["wipe", "walk-swing", "cross-step", "yangge-twist", "handkerchief-flower", "cha-side", "jianzi", "eight-step-sway", "kemusan-hand-twirl"] },
  { zh: "派对经典", en: "Party classics", moves: ["disco-fever", "raise-roof", "twist", "swim", "charleston", "cabbage-patch", "arm-roll", "hip-bump", "shopping-cart", "sprinkler", "lawnmower", "body-roll", "running-man", "floss"] },
  { zh: "再上一层", en: "The next level", moves: ["march-clap", "k-step", "jazz-box", "rocking-chair", "skater", "walk-kick", "cha-basic", "salsa-side", "kick-ball-change", "grapevine-turn", "t-step"] },
  { zh: "坐着也能跳", en: "In your chair", moves: ["hand-jive-1", "hand-jive-2", "disco-roll", "side-wave", "shoulder-roll", "open-arms"] },
];
