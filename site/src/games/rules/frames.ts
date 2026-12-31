import type { T } from "../../i18n";
import type { GameId } from "../registry";
import type { Scene } from "./kit";

/**
 * 看图就会 (grow-C11): every game on the board explains itself in three pictures. Frame 1 is the goal
 * or the setup, frame 2 a turn, frame 3 how it ends. Captions: at most 20 Chinese characters, 48 in
 * English. A frame that drinks, in words or picture, has `custom`: the strip shows it when the table
 * has its own penalty, 全家模式 included. A game that has an edition of its own for the family has
 * `family` too, which comes before `custom` there.
 */
export type RuleFrame = {
  say: T;
  scene: Scene;
  /** A photograph of the game itself (a file under /art/v1/how, 1080 × 454, in each language), for one
   * that looks like nothing drawn: it fills the stage, and the scene stands in until it has come. One
   * that shows a drink has another in `custom`, for the tables that don't. */
  photo?: T;
  custom?: { say: T; scene?: Scene; photo?: T };
  family?: { say: T; scene?: Scene; photo?: T };
};
type Three = [RuleFrame, RuleFrame, RuleFrame];

const t = (zh: string, en: string): T => ({ zh, en });
const f = (zh: string, en: string, scene: Scene, custom?: { say: T; scene?: Scene }): RuleFrame => ({ say: t(zh, en), scene, custom });
const how = (photo: string): T => t(`/art/v1/how/${photo}.webp`, `/art/v1/how/${photo}.webp`);
/** A frame that shows the game itself (`dry`: the one for a table with a penalty of its own). */
const real = (photo: string, frame: RuleFrame, dry?: string): RuleFrame => ({ ...frame, photo: how(photo), ...(frame.custom && dry ? { custom: { ...frame.custom, photo: how(dry) } } : {}) });
/** One with the game's own words in it: a picture for each language. */
const both = (photo: string): T => t(`/art/v1/how/${photo}.zh.webp`, `/art/v1/how/${photo}.en.webp`);
const pages = (photo: string, frame: RuleFrame): RuleFrame => ({ ...frame, photo: both(photo) });

export const FRAMES: Partial<Record<GameId, Three>> = {
  // (the game's own bottle, people and cards: scripts/art/truth_how.py)
  truth: [
    real("truth-spin", f("转瓶子，停在谁面前就是谁", "Spin the bottle. It picks someone.", { players: 4, center: { prop: "bottle", motion: "spin" } })),
    pages("truth-pick", f("选真心话，或者大冒险", "Pick truth or dare.", { left: { prop: "ask" }, center: { mascot: "think", mark: "?" }, right: { prop: "dare" } })),
    real(
      "truth-pay",
      f("都不想做？就认罚", "Won't do either? Take the penalty.", {
        left: { prop: "ask", mark: "cross" },
        center: { mascot: "shy", mark: "!" },
        right: { prop: "dare", mark: "cross" },
      }),
    ),
  ],
  // (the real table and its cards: scripts/art/rogue_how.py)
  rogue: [
    real("rogue-draw", f("轮到谁，谁往下拉一张牌", "On your turn, pull down a card.", { players: 4, center: { prop: "card", label: "?", motion: "flip" } })),
    real(
      "rogue-cards",
      f("A 到 K，每张一条规矩", "Ace to King: every card has a rule.", {
        left: { prop: "card", label: "A" },
        center: { prop: "card", label: "7" },
        right: { prop: "card", label: "K" },
      }),
    ),
    real("rogue-do", f("抽到什么，照着做", "Do what your card says.", { left: { prop: "card", label: "K" }, center: { mascot: "point", mark: "!" } })),
  ],
  // (the real 3D table: games/been-there)
  trip: [
    real(
      "trip-dice",
      f("掷骰子，绕地球一圈", "Roll the dice and travel the world.", {
        left: { prop: "dice", motion: "shake" },
        center: { prop: "globe", motion: "spin" },
        right: { mascot: "cheer" },
      }),
    ),
    real(
      "trip-town",
      f("买城市、盖房子，别人来了付租金", "Buy cities and build. Visitors pay you rent.", {
        left: { prop: "city" },
        center: { mascot: "cheer" },
        right: { prop: "coins", motion: "bounce" },
      }),
    ),
    real(
      "trip-party",
      f("总资产先到 $3,500 的赢", "First to $3,500 in cash and cities wins.", {
        left: { prop: "coins" },
        center: { mascot: "cheer", wear: "crown" },
        right: { prop: "city" },
      }),
    ),
  ],
  superlatives: [
    real("superlatives-title", f("看称号，想好最像谁", "Read the title. Who fits it best?", { players: 4, center: { prop: "trophy", motion: "pop" } })),
    real(
      "superlatives-point",
      f("数到三一起指，或者悄悄投票", "On three, everyone points. Or vote in secret.", {
        left: { prop: "hand" },
        center: { mascot: "shy", mark: 3 },
        right: { prop: "hand" },
      }),
    ),
    real(
      "superlatives-win",
      f(
        "票最多的上台领奖，也要喝",
        "Most votes takes the trophy, and a drink.",
        { left: { prop: "trophy" }, center: { mascot: "drink", mark: "star" } },
        { say: t("票最多的上台领奖，也受罚", "Most votes takes the trophy and the penalty."), scene: { left: { prop: "trophy" }, center: { mascot: "shy", mark: "star" } } },
      ),
    ),
  ],
  // (the court itself: scripts/art/king_how.py)
  king: [
    real("king-pull", f("每人拔一支签，按住偷看", "Pull a stick. Hold it to peek.", { players: 4, center: { prop: "slip", label: "?", motion: "shake" } })),
    real(
      "king-cloud",
      f("拔到王冠的是国王", "The crown makes you king.", {
        left: { prop: "slip", label: "2" },
        center: { mascot: "cheer", wear: "crown" },
        right: { prop: "slip", label: "3" },
      }),
    ),
    real(
      "king-call",
      f(
        "国王点号码，不做就喝",
        "The king calls numbers. Obey, or drink.",
        { left: { mascot: "point", wear: "crown" }, right: { prop: "slip", label: "3", mark: "!" } },
        { say: t("国王点号码，不做就受罚", "The king calls numbers. Obey, or pay.") },
      ),
    ),
  ],
  // (the game's own sets, curtain, puppets and tomatoes: scripts/art/drama_how.py)
  drama: [
    pages("drama-act", f("照着手机念台词，就是一出狗血剧", "Read your lines off the phone. Instant drama.", {
      left: { mascot: "dance", tint: 0 },
      center: { prop: "masks", motion: "pop" },
      right: { mascot: "shy", tint: 1 },
    })),
    real("drama-mask", f("台上有一个人在撒谎", "One person on stage is lying.", {
      left: { mascot: "idle", tint: 0 },
      center: { mascot: "hide", tint: 1, mark: "?" },
      right: { mascot: "idle", tint: 2, flip: true },
    })),
    pages("drama-caught", f("全桌一起指，被揪出来的受罚", "Everyone points. Get caught, and you pay.", {
      left: { mascot: "point" },
      center: { mascot: "dizzy", tint: 1, mark: "!" },
      right: { prop: "masks" },
    })),
  ],
  // (the game's own people, paper and pen: scripts/art/postit_how.py)
  postit: [
    pages("postit-wear", f("额头贴个词，只有自己看不到", "A word on your forehead. Only you can't see it.", {
      left: { mascot: "point", tint: 0 },
      center: { mascot: "think", wear: "note" },
      right: { mascot: "point", tint: 2, flip: true },
    })),
    pages("postit-clue", f("听大家给提示，或者问是不是", "Take clues, or ask yes-or-no questions.", {
      left: { prop: "ask" },
      center: { mascot: "think", wear: "note", mark: "?" },
      right: { prop: "speech" },
    })),
    real(
      "postit-last",
      f(
        "猜得最慢的喝一杯",
        "The slowest guesser drinks.",
        { center: { mascot: "drink", wear: "note" }, right: { prop: "glass" } },
        { say: t("猜得最慢的受罚", "The slowest guesser takes the penalty."), scene: { center: { mascot: "shy", wear: "note", mark: "!" } } },
      ),
      "postit-last-dry",
    ),
  ],
  // (the real 3D stage: scripts/art/how_limbo.py)
  limbo: [
    real(
      "limbo-chest",
      f("手机贴胸口，屏幕朝外", "Phone on your chest, screen facing out.", {
        left: { prop: "phone" },
        center: { mascot: "idle" },
        right: { prop: "bar" },
      }),
    ),
    real("limbo-under", f("往后仰，过了横杆再降", "Lean back under the bar. Then it drops.", { center: { mascot: "lean", motion: "sway" }, right: { prop: "bar" } })),
    real(
      "limbo-splash",
      f(
        "没过的出局，喝一口",
        "Miss it and you're out: drink.",
        { center: { mascot: "dizzy" }, right: { prop: "glass" } },
        { say: t("没过的出局，受罚", "Miss it and you're out: penalty."), scene: { center: { mascot: "dizzy", mark: "cross" }, right: { prop: "bar" } } },
      ),
    ),
  ],
  // (its own cards and gloves, and the people of the house: scripts/art/prompts_how.py)
  prompts: [
    {
      ...pages("prompts-cards", f("念一句：我曾经……", "Read one out: Never have I ever…", { players: 4, center: { prop: "quote", motion: "pop" } })),
      family: { say: t("念一句：我曾经……", "Read one out: Never have I ever…"), photo: both("prompts-family") },
    },
    {
      ...pages(
        "prompts-who",
        f(
          "做过的人就喝",
          "Anyone who has, drinks.",
          {
            left: { mascot: "drink", tint: 0 },
            center: { mascot: "idle", tint: 1 },
            right: { mascot: "drink", tint: 2, flip: true },
          },
          {
            say: t("做过的人受罚", "Anyone who has takes the penalty."),
            scene: {
              left: { mascot: "shy", tint: 0, mark: "!" },
              center: { mascot: "idle", tint: 1 },
              right: { mascot: "shy", tint: 2, mark: "!" },
            },
          },
        ),
      ),
      family: {
        say: t("做过的人弯一根手指", "Anyone who has folds a finger."),
        scene: {
          left: { mascot: "idle", tint: 0 },
          center: { mascot: "shy", tint: 1, mark: "!" },
          right: { mascot: "idle", tint: 2, flip: true },
        },
        photo: both("prompts-fold"),
      },
    },
    {
      ...real(
        "prompts-more",
        f("也能玩谁最有可能、谁干的", "Or play Most Likely To, or Who Did It?", {
          left: { mascot: "point", tint: 0 },
          center: { mascot: "shy", tint: 1, mark: "?" },
          right: { mascot: "point", tint: 2, flip: true },
        }),
      ),
      family: {
        say: t("谁先弯完，上台演个小节目", "Out of fingers first? On stage you go."),
        scene: { left: { mascot: "cheer", tint: 0 }, center: { mascot: "cheer", tint: 1, mark: "star" }, right: { mascot: "cheer", tint: 2, flip: true } },
        photo: how("prompts-show"),
      },
    },
  ],
  // (its own table: scripts/art/euchre_how.py)
  euchre: [
    real("euchre-seats", f("四个人两队，缺人电脑来坐", "Two teams of two. Computers fill empty chairs.", {
      left: { mascot: "idle", tint: 0 },
      center: { prop: "card", label: "J" },
      right: { mascot: "idle", tint: 1, flip: true },
    })),
    pages("euchre-trick", f("一人出一张，最大的拿走这一墩", "Each plays a card; the highest takes the trick.", {
      left: { prop: "card", label: "A" },
      center: { prop: "card", label: "J", mark: "star", motion: "flip" },
      right: { prop: "card", label: "K" },
    })),
    pages("euchre-three", f("叫主的一队抢到三墩就得分", "Name trump, then win three tricks to score.", {
      left: { mascot: "cheer", tint: 0 },
      center: { prop: "trophy", motion: "pop" },
      right: { mascot: "cheer", tint: 1 },
    })),
  ],
  // (the real 3D table: scripts/dice_still.py)
  dice: [
    real("dice-throw", f("轮流掷两颗骰子，按点数来", "Take turns throwing two dice.", { players: 4, center: { prop: "dice", motion: "shake" } })),
    real(
      "dice-pour",
      f(
        "七倒酒，倒多少你定；八喝一半，九全喝",
        "7: pour all you dare. 8: drink half. 9: all.",
        { left: { prop: "dice", mark: 7 }, center: { prop: "dice", mark: 8 }, right: { prop: "dice", mark: 9 } },
        { say: t("七放糖，几颗你定；八罚一半，九全罚", "7: add sweets. 8: take half. 9: take them all.") },
      ),
      "dice-sweets",
    ),
    real(
      "dice-spill",
      f(
        "溢出来，自己喝光；双一，点别人喝",
        "Spill it, drink it. Snake eyes: pick who drinks.",
        { left: { prop: "dice", mark: 1 }, center: { mascot: "point" }, right: { prop: "glass" } },
        {
          say: t("装不下，全归你；双一，点别人全罚", "Too many? All yours. Snake eyes: pick someone."),
          scene: { left: { prop: "dice", mark: 1 }, center: { mascot: "point" }, right: { mascot: "shy", mark: "!", flip: true } },
        },
      ),
      "dice-toomany",
    ),
  ],
  freeze: [
    real(
      "freeze2-dance",
      f("音乐一响就跳舞", "Dance while the music plays.", {
        left: { prop: "music", motion: "bounce" },
        center: { mascot: "dance", motion: "sway" },
        right: { mascot: "dance", tint: 1, flip: true, motion: "sway" },
      }),
    ),
    real(
      "freeze2-wood",
      f("音乐一停，全都变木头，别动", "When it stops, you're wood. Don't move.", {
        left: { prop: "music", mark: "cross" },
        center: { mascot: "cheer" },
        right: { mascot: "dance", tint: 1, flip: true },
      }),
    ),
    real(
      "freeze2-push",
      f(
        "谁动了，推倒谁，喝",
        "Whoever moves goes over, and drinks.",
        { center: { mascot: "dizzy", mark: "!" }, right: { prop: "glass" } },
        { say: t("谁动了，推倒谁，受罚", "Whoever moves goes over, and takes the penalty."), scene: { center: { mascot: "dizzy", mark: "!" } } },
      ),
    ),
  ],
  // (the game's own 3D wheel and its people: scripts/art/wheel_how.py)
  wheel: [
    pages("wheel-full", f("转盘上写满要做的事", "The wheel is full of things to do.", { players: 4, center: { prop: "wheel" } })),
    pages("wheel-write", f("也能大家来写，每人塞一格", "Or fill it together: everyone puts a slice on.", { left: { prop: "wheel" }, center: { prop: "pen", motion: "sway" } })),
    pages(
      "wheel-land",
      f("转到什么，就做什么", "Spin it. Do what it lands on.", {
        left: { prop: "wheel", motion: "spin" },
        center: { mascot: "point", flip: true, mark: "!" },
      }),
    ),
  ],
  // (its own room, people and cards: scripts/art/undercover_how.py)
  undercover: [
    pages(
      "undercover-word",
      f("每人一个词，卧底的不一样", "Everyone gets a word; the undercover's differs.", {
        left: { prop: "speech" },
        center: { mascot: "hide", tint: 1, mark: "?" },
        right: { prop: "speech" },
      }),
    ),
    pages(
      "undercover-say",
      f("轮流描述，别直接说出来", "Describe yours in turn, without saying it.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "speech", motion: "pop" },
        right: { mascot: "think", tint: 2, flip: true },
      }),
    ),
    real(
      "undercover-vote",
      f("投票，找出卧底", "Vote out the undercover.", {
        left: { prop: "hand" },
        center: { mascot: "dizzy", tint: 1, mark: "!" },
        right: { prop: "hand" },
      }),
    ),
  ],
  // (its own 3D things: proto/serious.tsx, ?s=how)
  // (its own windows and agents: scripts/art/passphrase_how.py)
  passphrase: [
    pages(
      "passphrase-eyes",
      f("只有队长看得到谁是自己人", "Only the captain sees who is who.", {
        left: { mascot: "hide", tint: 0 },
        center: { prop: "card", label: "?" },
        right: { mascot: "think", tint: 2, flip: true },
      }),
    ),
    pages(
      "passphrase-word",
      f("他只说一个词，加一个数字", "They say one word and one number.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "speech", motion: "pop" },
        right: { mascot: "think", tint: 2, flip: true },
      }),
    ),
    pages(
      "passphrase-knock",
      f("队友敲窗，先找齐的赢，别碰刺客", "Knock, find them all first. Mind the assassin.", {
        left: { prop: "hand" },
        center: { mascot: "cheer", tint: 0 },
        right: { prop: "card", label: "!" },
      }),
    ),
  ],
  // (its own bowls: scripts/art/spill_how.py)
  spill: [
    pages(
      "spill-hold",
      f("手机平放在掌心，就是一碗汤", "Lay your phone flat. It's a bowl of soup.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "spill-gears",
      f("小火别动，大火快走，去碰别人的手", "Simmer: hold still. Boil: go for their hands.", {
        left: { mascot: "hide", tint: 0 },
        center: { prop: "speech", motion: "pop" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "spill-last",
      f("洒了就出局，最后一碗赢", "Spill and you're out. Last full bowl wins.", {
        left: { mascot: "hide", tint: 1 },
        center: { mascot: "cheer", tint: 0 },
        right: { prop: "hand" },
      }),
    ),
  ],
  // (its own line of poses and prints: scripts/art/shot_how.py)
  shot: [
    pages(
      "shot-line",
      f("对手给你们每人挑一个动作", "The other squad picks your poses.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "shot-run",
      f("他们拿着手机走，你们摆着动作追", "They walk off with the phone. Pose and chase.", {
        left: { mascot: "cheer", tint: 0 },
        center: { prop: "phone", motion: "pop" },
        right: { mascot: "point", tint: 2, flip: true },
      }),
    ),
    pages(
      "shot-in",
      f("拍到你得 1 分，动作对再得 1 分", "In the photo: 1 point. In your pose: 1 more.", {
        left: { mascot: "cheer", tint: 1 },
        center: { prop: "phone" },
        right: { mascot: "hide", tint: 0 },
      }),
    ),
  ],
  // (its own fuse: scripts/art/saynext_how.py)
  saynext: [
    pages(
      "saynext-say",
      f("接着上一个说，要大声", "Say what comes next. Out loud.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "speech" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "saynext-slap",
      f("说完拍一下，引线到对面", "Slap it over. Now it's their fuse.", {
        left: { mascot: "cheer", tint: 0 },
        center: { prop: "hand", motion: "pop" },
        right: { mascot: "hide", tint: 2, flip: true },
      }),
    ),
    pages(
      "saynext-boom",
      f("引线烧完在谁手里，谁输", "If it burns out on you, you lose.", {
        left: { mascot: "cheer", tint: 1 },
        center: { prop: "phone" },
        right: { mascot: "hide", tint: 0 },
      }),
    ),
  ],
  // (pictures of the table itself: scripts/strike_shots.py)
  strike: [
    real(
      "strike-fire-2",
      f("按住就打，手指到哪就打到哪", "Hold to fire. It goes where you point.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    real(
      "strike-scoop-2",
      f("打空了松手，等珠子烧白了再舀", "Empty? Let go. Scoop when they glow white.", {
        left: { mascot: "cheer", tint: 1 },
        center: { prop: "hand", motion: "pop" },
        right: { mascot: "hide", tint: 2, flip: true },
      }),
    ),
    real(
      "strike-goal-2",
      f("把铁饼撞进对面的炉子就得分", "Knock the iron into the other fire to score.", {
        left: { mascot: "cheer", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "hide", tint: 1 },
      }),
    ),
  ],
  // (its own glass and tubs: scripts/art/topoff_how.py)
  topoff: [
    pages(
      "topoff-lie",
      f("躺下，手机平放额头，手拿开", "Lie down. Phone on your forehead, hands off.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "topoff-walk",
      f("听到「起！」就站起来走，歪了会洒", "At Up! you walk. Lean and it spills.", {
        left: { mascot: "hide", tint: 0 },
        center: { prop: "phone", motion: "pop" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "topoff-tubs",
      f("剩下的倒进桶里，桶更满的队赢", "Pour what's left. The fuller tub wins.", {
        left: { mascot: "hide", tint: 1 },
        center: { mascot: "cheer", tint: 0 },
        right: { prop: "hand" },
      }),
    ),
  ],
  // (its own faces: scripts/art/crack_how.py)
  crack: [
    pages(
      "crack-sit",
      f("两个人对着手机坐好，别笑", "Two of you face the phone. Straight faces.", {
        left: { mascot: "point", tint: 0 },
        center: { prop: "phone" },
        right: { mascot: "cheer", tint: 2, flip: true },
      }),
    ),
    pages(
      "crack-tease",
      f("其他人照着提示，想办法逗", "Everyone else does whatever the screen says.", {
        left: { mascot: "cheer", tint: 0 },
        center: { prop: "speech", motion: "pop" },
        right: { mascot: "hide", tint: 2, flip: true },
      }),
    ),
    pages(
      "crack-gone",
      f("谁先笑谁输，赢的守擂", "First to laugh loses. The winner stays.", {
        left: { mascot: "cheer", tint: 1 },
        center: { mascot: "hide", tint: 0 },
        right: { prop: "hand" },
      }),
    ),
  ],
  straightface: [
    real(
      "serious-books",
      f("每人一本词典，只有一本印了释义", "A dictionary each. Only one has the meaning.", {
        left: { prop: "book" },
        center: { mascot: "think", mark: "check" },
        right: { mascot: "think", tint: 1, mark: "?", flip: true },
      }),
    ),
    real(
      "serious-stand",
      f("轮流上台，一本正经地解释", "Take the stand and keep a straight face.", {
        left: { mascot: "point", tint: 0 },
        center: { mascot: "point", tint: 1 },
        right: { mascot: "point", tint: 2, flip: true },
      }),
    ),
    real(
      "serious-open",
      f("裁判指认老实人，翻开词典见分晓", "The judge names the honest one. Books open!", {
        left: { mascot: "point", mark: "check" },
        right: { mascot: "cheer", tint: 1, mark: "star" },
      }),
    ),
  ],
  // (its own screens and people in 3D: scripts/art/how_tune.py)
  tune: [
    pages("tune-1", f("挑一张唱片，手机放中间", "Put a record on, phone in the middle.", {
      players: 4,
      center: { prop: "disc", motion: "spin" },
    })),
    pages("tune-2", f("听出来了？拍自己的团子", "Know the song? Slap your own dumpling.", {
      left: { mascot: "think", tint: 0 },
      center: { mascot: "cheer", tint: 1, mark: "!", motion: "bounce" },
      right: { prop: "hand", motion: "pop" },
    })),
    pages("tune-3", f("四个歌名点对，越早越值钱", "Pick the title. Sooner scores more.", {
      left: { prop: "music", mark: "check" },
      center: { mascot: "cheer", tint: 1, mark: 3 },
      right: { prop: "trophy", motion: "pop" },
    })),
  ],
  // (its own two comics and its stage: scripts/art/punchline_how.py; nobody drinks in them)
  punchline: [
    pages(
      "punchline-write",
      f("每题两个人各写一个答案", "Two players each answer the prompt.", {
        left: { mascot: "think", tint: 0 },
        center: { prop: "pen", motion: "sway" },
        right: { mascot: "think", tint: 1, flip: true },
      }),
    ),
    pages("punchline-vote", f("其他人投票", "Everyone else votes.", { left: { prop: "hand" }, center: { mascot: "idle", mark: "check" }, right: { prop: "hand" } })),
    pages(
      "punchline-win",
      f(
        "票少的喝，全票有加分",
        "Fewer votes drinks. A sweep scores a bonus.",
        { left: { mascot: "drink", tint: 0 }, right: { mascot: "cheer", tint: 1, mark: "star" } },
        {
          say: t("票少的受罚，全票有加分", "Fewer votes takes the penalty. Sweep: bonus."),
          scene: { left: { mascot: "shy", tint: 0, mark: "!" }, right: { mascot: "cheer", tint: 1, mark: "star" } },
        },
      ),
    ),
  ],
  // (the game's own light board: scripts/art/draw_how.py)
  draw: [
    pages(
      "draw-word",
      f("轮到的人看词作画", "The drawer sees a word and draws it.", {
        left: { mascot: "think" },
        center: { prop: "palette" },
        right: { prop: "pen", motion: "sway" },
      }),
    ),
    pages(
      "draw-guess",
      f("其他人抢着猜", "Everyone else guesses.", {
        left: { mascot: "point", tint: 1, mark: "?" },
        center: { prop: "palette" },
        right: { mascot: "point", tint: 2, flip: true, mark: "?" },
      }),
    ),
    real(
      "draw-dark",
      f(
        "一分钟没人猜中，画的人喝",
        "Nobody gets it in a minute? The drawer drinks.",
        { left: { prop: "timer", motion: "pulse" }, center: { mascot: "drink" }, right: { prop: "glass" } },
        {
          say: t("一分钟没人猜中，画的人受罚", "Nobody in a minute? The drawer's penalty."),
          scene: { left: { prop: "timer", motion: "pulse" }, center: { mascot: "shy", mark: "!" } },
        },
      ),
    ),
  ],
  // (its own pages on a TV and phones: scripts/art/how_dj.py)
  dj: [
    pages("dj-1", f("电视当音箱，大家扫码进来", "The TV is the speaker. Everyone scans in.", { left: { prop: "tv" }, center: { prop: "qr" }, right: { prop: "phone" } })),
    pages("dj-2", f("手机点一首，电视马上放整首", "Tap a song. The TV plays it whole.", { left: { prop: "phone" }, center: { prop: "music", motion: "bounce" }, right: { prop: "tv" } })),
    pages("dj-3", f("表情往上一甩，飞到电视上", "Flick a face up. It lands on the TV.", { left: { prop: "phone" }, center: { mascot: "dance", motion: "sway" }, right: { prop: "tv" } })),
  ],
  // (the game's own crowd: games/hide-crowd/tools/studio/card.mjs)
  hide: [
    real(
      "hide-crowd",
      f("用手机控制人群里的一个人", "Steer one person in a crowd from your phone.", {
        players: 5,
        left: { prop: "phone" },
        center: { mascot: "hide", tint: 1 },
      }),
    ),
    real(
      "hide-walk",
      f("走得像路人，别被认出来", "Walk like the crowd so nobody spots you.", {
        players: 5,
        center: { mascot: "hide", tint: 1, mark: "?", motion: "sway" },
      }),
    ),
    real(
      "hide-punch",
      f("认出对手就出拳，每关换一种玩法", "Spot a rival and punch. A new game each stage.", {
        left: { mascot: "point", tint: 1, mark: "!" },
        center: { prop: "dare", motion: "pop" },
        right: { mascot: "dizzy", tint: 2, flip: true },
      }),
    ),
  ],
  // (its own stage, coach and dancers: scripts/art/dance_how.py)
  dance: [
    real(
      "dance-screens",
      f("投到电视，或者一台手机就能跳", "Dance on the TV, or on just one phone.", {
        left: { prop: "tv" },
        center: { mascot: "dance", motion: "sway" },
        right: { prop: "phone" },
      }),
    ),
    real(
      "dance-teach",
      f("老师先教动作，大家跟着跳", "The coach shows the moves. You follow.", {
        left: { prop: "tv" },
        center: { mascot: "dance", motion: "sway" },
        right: { mascot: "dance", tint: 1, flip: true },
      }),
    ),
    real(
      "dance-stars",
      f("手机看你踩没踩拍，跳完亮星星", "Your phone feels the beat. Then come the stars.", {
        left: { prop: "music", motion: "bounce" },
        center: { mascot: "dance", motion: "sway" },
        right: { prop: "phone", mark: "check" },
      }),
    ),
  ],
  // (the game itself: games/hang-on/scripts/pictures.mjs)
  hangon: [
    real(
      "hangon-climb",
      f("每人一个糯米团，手拉手往上爬", "You're each a dumpling. Climb hand in hand.", {
        players: 3,
        left: { prop: "mountain" },
        center: { prop: "grab", motion: "pulse" },
      }),
    ),
    real("hangon-grab", f("按住就抓，松开就放", "Hold to grab, let go to drop.", { left: { prop: "grab", motion: "pulse" }, center: { mascot: "cheer", motion: "sway" } })),
    real(
      "hangon-top",
      f("全队都爬到顶才过关", "The whole team must reach the top.", {
        players: 3,
        left: { prop: "mountain" },
        center: { mascot: "cheer" },
        right: { prop: "flag", motion: "sway" },
      }),
    ),
  ],
};
