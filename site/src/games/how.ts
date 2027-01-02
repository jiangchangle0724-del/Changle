/** How each game is played, in two or three lines: on its card where it has no pictures (rules/frames.ts), in search results, on the seasonal pages. */
import type { T } from "../i18n";
import { LC_CALL } from "../shared/lastcard/name";
import type { GameId } from "./registry";

const t = (zh: string, en: string): T => ({ zh, en });

/** 最后一张: one text, its last words the table's penalty. */
const lcHow = (zh: string, en: string) =>
  t(`每人 7 张，跟颜色、数字或符号出牌，出不了就摸。剩一张要喊「${LC_CALL.zh}」，没喊被抓到摸 2 张。先出完的赢，剩牌最多的${zh}。`, `Seven cards each: match the colour, number or symbol, or draw. Call it at one card, or draw 2 if caught. First out wins; most cards left ${en}.`);

/** `custom`: the same lines when this phone has its own penalty instead of drinking (games whose lines say drink); `family`: in 全家模式, for a game with an edition of its own for it */
export const HOW: Record<GameId, { how: T; custom?: T; family?: T }> = {
  truth: {
    how: t("瓶子停在谁面前，谁就选真心话或大冒险。不想答也不想做，就认罚。", "The person the bottle points to picks truth or dare. Don't want to do it? Take the penalty."),
  },
  rogue: {
    how: t("轮流抽牌，A 到 K 每张都有一条规矩：指定喝、陪酒、厕所券、摸鼻子……赶时间就开快局，只用半副牌。", "Take turns drawing. Ace to King, every card carries a rule: make someone drink, a drinking buddy, a bathroom pass, touch your nose… In a hurry, play the quick one with half a deck."),
    custom: t("轮流抽牌，A 到 K 每张都有一条规矩：指定谁受罚、陪罚、厕所券、摸鼻子……赶时间就开快局，只用半副牌。", "Take turns drawing. Ace to King, every card carries a rule: hand someone the penalty, a penalty buddy, a bathroom pass, touch your nose… In a hurry, play the quick one with half a deck."),
  },
  trip: {
    how: t(
      "掷骰子绕地球一圈，买下 22 座真城、盖民宿收租金。每座城都有一条按它真实特点定的规则：威尼斯涨潮租金减半，东京早高峰被挤到下一格。2 到 6 队，每队 1 到 3 人，人不够就加电脑队。",
      "Roll your way round the world: buy 22 real cities, build, collect rent. Every city has a rule from a real fact: Venice floods and rent halves, Tokyo's rush hour shoves you on a space. 2 to 6 teams of 1 to 3, with computer teams to fill in.",
    ),
  },
  superlatives: {
    how: t(
      "主持人每轮念一个称号，数到三一起指，或者悄悄投票，再拆信封开奖。拿奖的人上台，喝一口，台下的人往台上扔花。也能玩偷偷问：一个人看题当众点名，被点的喝一口才能看题。最后拍大合照，每个人都有一个称号。",
      "An announcer reads out a title. Point together on three, or vote in secret and open the envelope. The winner takes the stage and a drink while the rest throw flowers. Or play paranoia: one person reads the title and names someone, who drinks to see it. It ends with a group photo and a title for everyone.",
    ),
    custom: t(
      "主持人每轮念一个称号，数到三一起指，或者悄悄投票，再拆信封开奖。拿奖的人上台受罚，台下的人往台上扔花。也能玩偷偷问：一个人看题当众点名，被点的受罚才能看题。最后拍大合照，每个人都有一个称号。",
      "An announcer reads out a title. Point together on three, or vote in secret and open the envelope. The winner takes the stage and the penalty while the rest throw flowers. Or play paranoia: one person reads the title and names someone, who takes the penalty to see it. It ends with a group photo and a title for everyone.",
    ),
  },
  king: {
    how: t(
      "每人拔一支签，按住才看得到。拔到王冠的是国王：从三道圣旨里挑一道，点几个号码，点到谁谁照做，不做就喝。多出来那支签是国王自己的号码，所以国王也会点到自己。不服可以造反，抛皇冠定输赢，输的喝两口。",
      "Everyone pulls a stick; it shows only while you hold it. The crown is king: pick one of three orders and call numbers. Whoever's called does it, or drinks. The spare stick is the king's own number, so a king can call himself. Won't bow? Revolt: toss the crown, and the loser drinks two.",
    ),
    custom: t(
      "每人拔一支签，按住才看得到。拔到王冠的是国王：从三道圣旨里挑一道，点几个号码，点到谁谁照做，不做就受罚。多出来那支签是国王自己的号码，所以国王也会点到自己。不服可以造反，抛皇冠定输赢，输的受罚两次。",
      "Everyone pulls a stick; it shows only while you hold it. The crown is king: pick one of three orders and call numbers. Whoever's called does it, or takes the penalty. The spare stick is the king's own number, so a king can call himself. Won't bow? Revolt: toss the crown, and the loser takes it twice.",
    ),
  },
  drama: {
    how: t(
      "每一幕几个人上台，照着手机念台词，演一出狗血剧，其中一个人偷偷是坏人。台下猜是谁，再给演技打星。坏人被揪出来就受罚，没揪出来就罚猜错的。",
      "Each act, a few players go on stage and read their lines off the phone. It's a soap opera, and one of them is secretly the culprit. Everyone else guesses who, and gives the acting stars. Get caught and you pay; get away with it, and whoever guessed wrong does.",
    ),
  },
  postit: {
    how: t("每个人额头上一张便利贴，别人都看得到，只有你看不到。轮流问是非题，猜错喝一口，最后一个没猜出来的喝一杯。一部手机有三种玩法：举到额头上大家给提示，分队只许比划，或者两个人面对面轮流问。", "A note on every forehead that everyone sees except you. Take turns asking yes or no questions; a wrong guess is a sip, and the last one still guessing drinks a glass. On one phone there are three ways: to your forehead while the room gives clues, in sides that may only act it out, or flat between two people who ask by turns."),
    custom: t("每个人额头上一张便利贴，别人都看得到，只有你看不到。轮流问是非题，猜错受罚，最后一个没猜出来的也受罚。一部手机有三种玩法：举到额头上大家给提示，分队只许比划，或者两个人面对面轮流问。", "A note on every forehead that everyone sees except you. Take turns asking yes or no questions; a wrong guess takes the penalty, and so does the last one still guessing. On one phone there are three ways: to your forehead while the room gives clues, in sides that may only act it out, or flat between two people who ask by turns."),
  },
  limbo: {
    how: t("手机屏幕朝外贴在胸口，往后仰，它测你仰了多少度，过了这一杆横杆再降。看不见屏幕也不怕，提示音告诉你该再仰还是回来。没过的出局喝一口。还有稳住、跟着动的杆、歪着过三种玩法，派对玩法每杆随机一种；最难的是走过去：仰着往前走四步，真的从杆子底下钻过去，手机数着步子。盲仰玩法：看不到自己的角度，凭感觉仰到目标，离得最远的喝。也可以拉一根真杆子，手机放音乐记分。腰硬的、老人小孩，可以让他的横杆高两格。", "Hold the phone to your chest, screen out, and lean back: it measures how far you go, and its sounds tell you whether to go lower or come up. Clear the bar and it drops again. Miss and you're out (drink). Also hold steady, moving bar and tilt through; party mode picks one at random each bar. The hard one is walk under: four steps bent over backwards, counted by the phone, and out on the other side. Blind lean: hit a target angle without seeing your own; furthest off drinks. Or use a real bar, and the phone does the music and the score. Anyone with a stiff back, and kids and grandparents, can have their own bar two notches up."),
    custom: t("手机屏幕朝外贴在胸口，往后仰，它测你仰了多少度，过了这一杆横杆再降。看不见屏幕也不怕，提示音告诉你该再仰还是回来。没过的出局受罚。还有稳住、跟着动的杆、歪着过三种玩法，派对玩法每杆随机一种；最难的是走过去：仰着往前走四步，真的从杆子底下钻过去，手机数着步子。盲仰玩法：看不到自己的角度，凭感觉仰到目标，离得最远的受罚。也可以拉一根真杆子，手机放音乐记分。腰硬的、老人小孩，可以让他的横杆高两格。", "Hold the phone to your chest, screen out, and lean back: it measures how far you go, and its sounds tell you whether to go lower or come up. Clear the bar and it drops again. Miss and you're out (penalty). Also hold steady, moving bar and tilt through; party mode picks one at random each bar. The hard one is walk under: four steps bent over backwards, counted by the phone, and out on the other side. Blind lean: hit a target angle without seeing your own; furthest off takes the penalty. Or use a real bar, and the phone does the music and the score. Anyone with a stiff back, and kids and grandparents, can have their own bar two notches up."),
  },
  prompts: {
    how: t(
      "念一句“我曾经……”，做过的人喝。也可以换成“谁最有可能”，大家一起指人；或者“谁干的”，每人偷偷交一件真干过的事，大家猜是谁。",
      "Read “Never have I ever…”. Anyone who has, drinks. Switch to Most Likely To and everyone points at once. Or to Who Did It: everyone secretly hands in something they've done, and the table guesses whose it is.",
    ),
    custom: t(
      "念一句“我曾经……”，做过的人受罚。也可以换成“谁最有可能”，大家一起指人；或者“谁干的”，每人偷偷交一件真干过的事，大家猜是谁。",
      "Read “Never have I ever…”. Anyone who has takes the penalty. Switch to Most Likely To and everyone points at once. Or to Who Did It: everyone secretly hands in something they've done, and the table guesses whose it is.",
    ),
    family: t(
      "每人五根手指。念一句“我曾经……”，做过的人弯一根，谁先弯完谁上台演个小节目。也可以换成“谁最有可能”，大家一起指人；或者“谁干的”，每人偷偷交一件真干过的事，大家猜是谁。",
      "Five fingers each. Read “Never have I ever…”: anyone who has folds one, and the first to run out goes on stage with a little act. Switch to Most Likely To and everyone points at once. Or to Who Did It: everyone secretly hands in something they've done, and the table guesses whose it is.",
    ),
  },
  euchre: {
    how: t("四个人两队，每人五张牌，一人出一张，最大的拿走这一墩，叫主的一队抢到三墩就得分，先到 10 分赢。人不够电脑来坐。不会也没关系，轮到你时队友悄悄教你。", "Two teams of two, five cards each. Everyone plays one and the highest takes the trick; the team that names trump needs three to score. First to 10 wins. Computers fill the empty chairs, and if you're new to it your partner whispers what to do."),
  },
  dice: {
    how: t("掷到七往公杯里倒酒，倒多少自己定，溢出来自己喝光。八喝一半，九全喝，双一点别人喝。谁喝了谁接着掷。", "Throw a seven and pour into the shared glass, as much as you dare: spill it, and you drink it all. Eight, drink half. Nine, drink it all. Snake eyes, pick who drinks. Whoever drank throws next."),
    custom: t("掷到七往杯里放糖，几颗糖罚几次，装不下全归你。八罚一半，九全罚，双一点别人罚。谁受罚谁接着掷。", "Throw a seven and drop sweets in the glass, one for each time of the penalty: too many, and they're all yours. Eight, take half. Nine, take them all. Snake eyes, pick who takes them. Whoever took it throws next."),
  },
  freeze: {
    how: t("音乐响就跳，突然停下时所有人定住不动。动了的人喝。联机时每部手机同时停。", "Dance while it plays. When it cuts out, everyone freezes. Whoever moves, drinks. Online, every phone stops at the same moment."),
    custom: t("音乐响就跳，突然停下时所有人定住不动。动了的人受罚。联机时每部手机同时停。", "Dance while it plays. When it cuts out, everyone freezes. Whoever moves takes the penalty. Online, every phone stops at the same moment."),
  },
  wheel: {
    how: t("轮到谁谁甩转盘，指针停在哪格就做哪格：真心话、全桌小游戏，或者一条新规矩。六套现成的，玩过的格子会换成新的；也能自己做一个发给朋友。", "Take turns flinging the wheel and do what the pointer says: a truth, a quick game for everyone, a new rule. Six ready-made wheels, where a new slice takes the place of what you've played. Or make your own and send it to friends."),
  },
  undercover: {
    how: t("每人拿到一个词，卧底的词和大家不同。轮流描述，投票找出卧底。人多就玩快局：说一圈、投一次，当场揭晓。词有日常的、温哥华的，也能自己出题。", "Everyone gets a word; the undercover's is slightly different. Describe yours in turn, then vote out the undercover. A big group plays the quick game: once round, one vote, and the truth. Play with everyday words, Vancouver ones, or your own."),
  },
  passphrase: {
    how: t(
      "雨夜里一栋楼 25 扇窗，每扇窗后面藏着一个人：红队蓝队的特工、睡不着的住户，还有一个刺客。谁是谁，只有两个队长看得到。队长一次只说一个词加一个数字，比如「海边，3」，队员去敲窗。敲错了换对方，敲到刺客当场输，先找齐自己特工的队赢。词有中文、英文、中英混合三种，还有只给成年人的午夜场。2 到 3 个人也能玩。",
      "A building on a rainy night, with somebody behind each of its 25 windows: red agents, blue agents, neighbours who can't sleep and one assassin. Only the two captains know who is who. A captain says one word and one number (\"beach, 3\") and the team knocks. A wrong window ends the turn, the assassin ends the game, and the first team to find all its agents wins. English words, Chinese words or both, and an adults-only set called After dark. Two or three people can play too.",
    ),
  },
  spill: {
    how: t(
      "每人的手机都是一碗快满出来的汤，平放在掌心端着走。音乐慢的时候动一点就洒，音乐快的时候可以快走，也可以伸手去碰别人的手。最后一个没洒的赢，三局两胜。只有一部手机就围着桌子传，音乐停在谁手里，或者在谁手里洒了，谁喝一口。",
      "Everyone's phone is a bowl of soup, full to the brim and flat on the palm. When the music is slow, one jolt spills it. When it speeds up you can move fast and go for other people's hands. The last full bowl wins, best of three. With one phone, pass it round the table: if the music stops on you or it spills on you, take a sip.",
    ),
    custom: t(
      "每人的手机都是一碗快满出来的汤，平放在掌心端着走。音乐慢的时候动一点就洒，音乐快的时候可以快走，也可以伸手去碰别人的手。最后一个没洒的赢，三局两胜。只有一部手机就围着桌子传，音乐停在谁手里，或者在谁手里洒了，谁受罚。",
      "Everyone's phone is a bowl of soup, full to the brim and flat on the palm. When the music is slow, one jolt spills it. When it speeds up you can move fast and go for other people's hands. The last full bowl wins, best of three. With one phone, pass it round the table: if the music stops on you or it spills on you, take the penalty.",
    ),
  },
  shot: {
    how: t(
      "分 2 到 4 队，每队 2 到 5 人，一部手机就能玩。轮到一队，对手给每个人排好位置、挑好动作，这一队有 10 秒记住。然后对手拿着手机到处走 20 秒，全队摆着动作追着跑，手机自己挑时候拍三张，不倒数。每张照片：入镜 1 分，动作对了再加 1 分，全队都入镜又都对再加 3 分。总分最低的队一人一口。地方小就开原地版，人不走，只转镜头。照片只在手机里，不上传。",
      "Two to four squads of two to five, and one phone is enough. When your squad is up, the others put you in a line, pick everybody a pose and give you 10 seconds to learn it. Then they walk off with the camera for 20 seconds while you run after it, still in your poses, and it takes three photos without warning. In each one it's a point for being in it, another for the right pose, and three more if the whole squad got both. The lowest squad takes a sip each. In a small room, play on the spot and only turn the camera. Photos stay on the phone.",
    ),
    custom: t(
      "分 2 到 4 队，每队 2 到 5 人，一部手机就能玩。轮到一队，对手给每个人排好位置、挑好动作，这一队有 10 秒记住。然后对手拿着手机到处走 20 秒，全队摆着动作追着跑，手机自己挑时候拍三张，不倒数。每张照片：入镜 1 分，动作对了再加 1 分，全队都入镜又都对再加 3 分。总分最低的队全队受罚。地方小就开原地版，人不走，只转镜头。照片只在手机里，不上传。",
      "Two to four squads of two to five, and one phone is enough. When your squad is up, the others put you in a line, pick everybody a pose and give you 10 seconds to learn it. Then they walk off with the camera for 20 seconds while you run after it, still in your poses, and it takes three photos without warning. In each one it's a point for being in it, another for the right pose, and three more if the whole squad got both. The lowest squad takes the penalty. In a small room, play on the spot and only turn the camera. Photos stay on the phone.",
    ),
  },
  saynext: {
    how: t(
      "分两队，手机放中间当话筒，屏幕上是一根烧着的引线。大声说出答案，拍一下手机，引线就到对面；也能点名让谁来接。每次 10 秒，越接越快，最短 4 秒，烧完在谁手里谁输这局。三种题：成语接龙、像「绿油油」的叠词、首字母造句（s t y d s：上堂要抖擞）。说得不对就喊不算，大家来定。三局两胜，输的队一人一口。",
      "Two teams with the phone in the middle, and a fuse burning on it. Say your answer out loud and slap the phone to send the fuse over, or slap a name and only that person may answer. You get ten seconds, then less every time, down to four. If it burns out on your side, you lose the round. Three kinds of card: Last Letter, Word Chain (rainbow, bow tie) and Initials, where you make a sentence from the letters. If an answer sounds wrong, stop the fuse and let everybody decide. Best of three, and the losing team takes a sip each.",
    ),
    custom: t(
      "分两队，手机放中间当话筒，屏幕上是一根烧着的引线。大声说出答案，拍一下手机，引线就到对面；也能点名让谁来接。每次 10 秒，越接越快，最短 4 秒，烧完在谁手里谁输这局。三种题：成语接龙、像「绿油油」的叠词、首字母造句（s t y d s：上堂要抖擞）。说得不对就喊不算，大家来定。三局两胜，输的队全队受罚。",
      "Two teams with the phone in the middle, and a fuse burning on it. Say your answer out loud and slap the phone to send the fuse over, or slap a name and only that person may answer. You get ten seconds, then less every time, down to four. If it burns out on your side, you lose the round. Three kinds of card: Last Letter, Word Chain (rainbow, bow tie) and Initials, where you make a sentence from the letters. If an answer sounds wrong, stop the fuse and let everybody decide. Best of three, and the losing team takes the penalty.",
    ),
  },
  strike: {
    how: t(
      "一条石道，两头各一座炉子。按住屏幕，从你的炉口往外打烧红的铁珠，把「天」「地」两块铁饼撞进对面的炉子。打空了就松手，从火里舀；等珠子烧白了再打，又快又重。五种玩法：抢天地、推磨、点灯，还有两边联手的打年兽和五行。一个人打学徒，两个人一部手机面对面，每人有手机就开一桌，最多 8 对 8，空着的炉口有人补上。输的那边一人一口。",
      "A stone lane with a forge at each end. Hold the screen to fire red-hot beads from your spout and knock two lumps of iron, Heaven and Earth, into the other fire. Empty? Let go to scoop more, and wait until they glow white: they fly faster and hit harder. Five ways to play: Duel, Mill and Lamps, plus Nian and Five, where both ends work together. Take on the apprentice alone, share one phone face to face, or open a table with a phone each, up to 8 v 8. The house plays the empty spouts. The losing side takes a sip each.",
    ),
    custom: t(
      "一条石道，两头各一座炉子。按住屏幕，从你的炉口往外打烧红的铁珠，把「天」「地」两块铁饼撞进对面的炉子。打空了就松手，从火里舀；等珠子烧白了再打，又快又重。五种玩法：抢天地、推磨、点灯，还有两边联手的打年兽和五行。一个人打学徒，两个人一部手机面对面，每人有手机就开一桌，最多 8 对 8，空着的炉口有人补上。输的那边全队受罚。",
      "A stone lane with a forge at each end. Hold the screen to fire red-hot beads from your spout and knock two lumps of iron, Heaven and Earth, into the other fire. Empty? Let go to scoop more, and wait until they glow white: they fly faster and hit harder. Five ways to play: Duel, Mill and Lamps, plus Nian and Five, where both ends work together. Take on the apprentice alone, share one phone face to face, or open a table with a phone each, up to 8 v 8. The house plays the empty spouts. The losing side takes the penalty.",
    ),
  },
  topoff: {
    how: t(
      "手机就是一杯满满的水。躺在垫子上，把它平放在额头，手拿开，听到「起！」就站起来，仰着头走到终点。歪了就洒，越歪越快；手一扶、手机一掉，这趟白走。到了把手机一斜，剩下的倒进自己队的桶里，桶更满的队赢，输的队一人一口。一部手机接力就能玩，每人有手机就两队同时走。一个人也能破自己的纪录。",
      "Your phone is a very full glass of water. Lie on a mat, lay it flat on your forehead, hands off, and when it says Up! get to your feet and walk to the finish looking at the ceiling. Lean and it runs, faster the further you go. Hold it or drop it and that trip is worth nothing. At the finish you tip what's left into your team's tub. The fuller tub wins, and the other team takes a sip each. One phone does for a relay; with a phone each, both teams go at once. Or play alone against your own record.",
    ),
    custom: t(
      "手机就是一杯满满的水。躺在垫子上，把它平放在额头，手拿开，听到「起！」就站起来，仰着头走到终点。歪了就洒，越歪越快；手一扶、手机一掉，这趟白走。到了把手机一斜，剩下的倒进自己队的桶里，桶更满的队赢，输的队全队受罚。一部手机接力就能玩，每人有手机就两队同时走。一个人也能破自己的纪录。",
      "Your phone is a very full glass of water. Lie on a mat, lay it flat on your forehead, hands off, and when it says Up! get to your feet and walk to the finish looking at the ceiling. Lean and it runs, faster the further you go. Hold it or drop it and that trip is worth nothing. At the finish you tip what's left into your team's tub. The fuller tub wins, and the other team takes the penalty. One phone does for a relay; with a phone each, both teams go at once. Or play alone against your own record.",
    ),
  },
  crack: {
    how: t(
      "两个人并排对着手机坐好，其他人照着屏幕上的提示逗他们，谁先笑谁喝一口，手机的前置摄像头当裁判。一轮 45 秒，都没笑就对视 15 秒。赢的人守擂，连守三次封石头脸。也能一个人坐镜头前，全场轮流来逗。每人有手机就开一桌，各看各的，最后一个没笑的赢。画面只在手机里看，不上传。",
      "Two people sit side by side facing the phone while everyone else does whatever the screen says to make them laugh. First to crack takes a sip, and the front camera is the judge. A round is 45 seconds, then 15 of staring at each other. The winner keeps the chair, and three in a row makes a Stone Face. Or put one person in the chair against the whole room. With a phone each, every phone watches its owner and the last straight face wins. The picture never leaves the phone.",
    ),
    custom: t(
      "两个人并排对着手机坐好，其他人照着屏幕上的提示逗他们，谁先笑谁受罚，手机的前置摄像头当裁判。一轮 45 秒，都没笑就对视 15 秒。赢的人守擂，连守三次封石头脸。也能一个人坐镜头前，全场轮流来逗。每人有手机就开一桌，各看各的，最后一个没笑的赢。画面只在手机里看，不上传。",
      "Two people sit side by side facing the phone while everyone else does whatever the screen says to make them laugh. First to crack takes the penalty, and the front camera is the judge. A round is 45 seconds, then 15 of staring at each other. The winner keeps the chair, and three in a row makes a Stone Face. Or put one person in the chair against the whole room. With a phone each, every phone watches its owner and the last straight face wins. The picture never leaves the phone.",
    ),
  },
  straightface: {
    how: t(
      "每轮一个裁判、一个冷门词。每人一本词典，只有老实人那本印了释义，拿到空白的就现编。大家轮流一本正经地解释，裁判追问，把问号贴给最可疑的人，最后指认老实人。被指认的人得分，不管是不是老实人；指对了裁判也得分。裁判看走眼喝一口，骗到裁判的人指定一个人喝。一个人也能玩：三个人都说知道，你来当裁判，每天五个词。",
      "Each round: a judge and an obscure word. Everyone gets a dictionary, but only the honest one's has the meaning in it; whoever opens a blank page makes one up. Explain it in turn with a straight face; the judge asks, puts the question mark on a suspect, then names the honest one. Whoever is named scores, honest or not; a right judge scores too. A fooled judge drinks, and the bluffer who fooled them picks someone to drink. On your own you are the judge: three people swear they know, five words a day.",
    ),
    custom: t(
      "每轮一个裁判、一个冷门词。每人一本词典，只有老实人那本印了释义，拿到空白的就现编。大家轮流一本正经地解释，裁判追问，把问号贴给最可疑的人，最后指认老实人。被指认的人得分，不管是不是老实人；指对了裁判也得分。裁判看走眼受罚，骗到裁判的人指定一个人受罚。一个人也能玩：三个人都说知道，你来当裁判，每天五个词。",
      "Each round: a judge and an obscure word. Everyone gets a dictionary, but only the honest one's has the meaning in it; whoever opens a blank page makes one up. Explain it in turn with a straight face; the judge asks, puts the question mark on a suspect, then names the honest one. Whoever is named scores, honest or not; a right judge scores too. A fooled judge takes the penalty, and the bluffer who fooled them picks someone to take it. On your own you are the judge: three people swear they know, five words a day.",
    ),
  },
  tune: {
    how: t(
      "挑一张唱片放上去，谁听出来就拍自己的团子，10 秒内从四个歌名里点出对的。唱针越靠外越值钱，答错喝一口。三个人起，还能放「一人一首」：每人偷偷放一首自己的歌，先猜歌名，再猜是谁放的。一个人也能玩，每天有一张今日唱片。",
      "Put a record on. Know the song? Slap your own dumpling and pick the right one of four titles in 10 seconds. The sooner, the more it's worth; wrong is a sip. Three or more? Our Mixtape: everyone sneaks in a song of their own; name it, then guess whose it is. Works alone too, with a new Today's Record every day.",
    ),
    custom: t(
      "挑一张唱片放上去，谁听出来就拍自己的团子，10 秒内从四个歌名里点出对的。唱针越靠外越值钱，答错受罚。三个人起，还能放「一人一首」：每人偷偷放一首自己的歌，先猜歌名，再猜是谁放的。一个人也能玩，每天有一张今日唱片。",
      "Put a record on. Know the song? Slap your own dumpling and pick the right one of four titles in 10 seconds. The sooner, the more it's worth; wrong takes the penalty. Three or more? Our Mixtape: everyone sneaks in a song of their own; name it, then guess whose it is. Works alone too, with a new Today's Record every day.",
    ),
  },
  punchline: {
    how: t("每个题目两个人各写一个答案，其他人投票。票少的喝，全票通过有加分。", "Two players answer each prompt, everyone else votes. Fewer votes, you drink. A clean sweep scores a bonus."),
    custom: t("每个题目两个人各写一个答案，其他人投票。票少的受罚，全票通过有加分。", "Two players answer each prompt, everyone else votes. Fewer votes, you take the penalty. A clean sweep scores a bonus."),
  },
  draw: {
    how: t("轮到的人看词作画，其他人猜。一分钟没人猜中，画的人喝。", "The drawer sees a word and draws it; everyone else guesses. Nobody gets it in a minute? The drawer drinks."),
    custom: t("轮到的人看词作画，其他人猜。一分钟没人猜中，画的人受罚。", "The drawer sees a word and draws it; everyone else guesses. Nobody gets it in a minute? The drawer takes the penalty."),
  },
  dj: {
    how: t(
      "电视或电脑打开 changle.ca/dj（没有的话，一台公用手机投屏也行），大家扫码进来。手机上点一首，电视就放整首的 MV，一首接一首；谁都能暂停、切歌。把表情往上一甩，它飞到电视上；大家一起甩满，全场沸腾。散场时，今晚的歌压成一张唱片海报，每人存一张。",
      "Open changle.ca/dj on a TV or computer (or mirror a shared phone) and scan in. Tap a song on your phone and the TV plays the whole video, one after another; anyone can pause or skip. Flick a face up and it flies onto the TV; fill the room's heat together and the whole stage goes off. At the end, tonight's songs become one record to keep.",
    ),
  },
  hide: {
    how: t(
      "每人用自己的手机控制人群里的一个人，走得像电脑带着的路人，别人就认不出你。认出对手就出拳；打错了人，你会晕两秒，拳头还要歇一会儿。默认玩淘汰挑战赛：8 个上场，打 5 关，每关换一种玩法（混战、烫手团子、抢皇冠、木头人），淘汰几个，人不够电脑来补；超过 8 个人就先一起走一关木头人，前 8 名过关，出局的人变捣蛋鬼，还能复活。也可以只玩一种。没过关的喝一口。电视上看全场，不标出谁是真人。",
      "Everyone steers one person in a crowd of computer-run passers-by from their own phone. Walk like them and nobody can tell it's you. Spot a rival and punch; hit a passer-by and you stand there dizzy, your fist sore for a while. It opens on the Gauntlet: eight go in, five stages, each a different way to play (a brawl, a hot dumpling, a crown to grab, statues) with a few out, and computers in the empty places. More than eight of you? Everyone walks Statues first and eight go on; whoever's out turns trickster and can come back. Or play just one of them. Whoever doesn't get through takes a sip. The TV shows the whole crowd and never marks who's human.",
    ),
    custom: t(
      "每人用自己的手机控制人群里的一个人，走得像电脑带着的路人，别人就认不出你。认出对手就出拳；打错了人，你会晕两秒，拳头还要歇一会儿。默认玩淘汰挑战赛：8 个上场，打 5 关，每关换一种玩法（混战、烫手团子、抢皇冠、木头人），淘汰几个，人不够电脑来补；超过 8 个人就先一起走一关木头人，前 8 名过关，出局的人变捣蛋鬼，还能复活。也可以只玩一种。没过关的受罚。电视上看全场，不标出谁是真人。",
      "Everyone steers one person in a crowd of computer-run passers-by from their own phone. Walk like them and nobody can tell it's you. Spot a rival and punch; hit a passer-by and you stand there dizzy, your fist sore for a while. It opens on the Gauntlet: eight go in, five stages, each a different way to play (a brawl, a hot dumpling, a crown to grab, statues) with a few out, and computers in the empty places. More than eight of you? Everyone walks Statues first and eight go on; whoever's out turns trickster and can come back. Or play just one of them. Whoever doesn't get through takes the penalty. The TV shows the whole crowd and never marks who's human.",
    ),
  },
  lastcard: {
    how: lcHow("喝一口", "drinks"),
    custom: lcHow("受罚", "takes the penalty"),
  },
  dance: {
    how: t(
      "电视或电脑打开 changle.ca/party/screen 当舞台，大家扫码进来。电视上的 3D 老师先一段一段教，再跟着音乐一起跳，手里的手机知道你有没有踩在拍子上。科目三、闪身步、第三套广播体操、江南Style……28 首歌加 7 支练习舞，零基础也能跳完一首。",
      "Open changle.ca/party/screen on a TV or computer: that's the stage. Everyone scans in. A 3D coach on the TV teaches a few easy moves, then everyone dances to the music, and the phone in your hand knows if you're on the beat. Kemusan, the flash step, China's school exercises, Gangnam Style: 28 songs and seven practice dances. Anyone can finish one.",
    ),
  },
  hangon: {
    how: t(
      "电视或电脑打开 changle.ca/hang-on 当大屏，大家用手机扫码进来当手柄；没有电视，就在一部手机上打开，大家都在自己手机上看。每人是一个糯米团，不能跳，只有两只手：按住就抓，松开就放，摇杆管身体往哪边荡。1 到 6 个人合作，全队都到顶才算过关，摔下去会在存档点复活；可以拉着队友荡过去，也可以把队友丢过去。48 关：从年夜饭桌一路爬到温哥华海湾，难关里有竹签、热油锅、电线、会动的台子和转杆；还有后厨、雪山缆车、老宅、太空站，每处都有自己的机关。开局前还能选比谁先（先到顶的赢）和坐不住（摔了不复活，最后挂着的赢）；4 到 6 个人还能选大团队，有几段非得大家一起才过得去。",
      "Open changle.ca/hang-on on a TV or computer as the big screen. Everyone scans in, and each phone becomes a controller. No TV? Open it on one phone, and everyone plays on their own screen. You're a rice dumpling with two arms and no jumping: hold a button to grab, let go to drop, and the stick swings your body. 1 to 6 players work together, and the whole team has to reach the top. Fall and you come back at the last checkpoint. Swing a teammate across, or throw one. 48 levels, from a family dinner table to Vancouver's harbour, with skewers, hot woks, live wires, moving platforms and spinning bars on the hard ones. Then a restaurant kitchen, a snowy cable car, an old house and a space station, each with its own gadgets. Before you start you can also pick Race (first to the top wins) or Last one hanging (no respawns: the last one still holding on wins). With 4 to 6 players there's also Big team, where some stretches need everyone together.",
    ),
  },
};
