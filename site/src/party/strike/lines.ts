/**
 * 趁热打铁: everything the old smith who calls the match can say. One table for three readers: the game (which recording to
 * play, what to write under it), the script that had MiniMax record it, and the check that it was said right.
 * id: [Chinese, English, how it is said]. Each is what one would shout in that language, not a translation of the other.
 * calm: telling the rule; up: a shout; wild: the loudest; low: a let-down; count: one number. A line changed here has to be
 * recorded again (voice.ts says where each is in its file): docs/briefs/strike.md.
 */
export const LINES: Record<string, [zh: string, en: string, how: string]> = {
  // the count, and the clock
  ready: ["两边站好！", "Take your places!", "up"],
  n5: ["五！", "Five!", "count"],
  n4: ["四！", "Four!", "count"],
  n3: ["三！", "Three!", "count"],
  n2: ["二！", "Two!", "count"],
  n1: ["一！", "One!", "count"],
  go: ["开炉！", "Light it up!", "wild"],
  thirty: ["还有三十秒！", "Thirty seconds left!", "up"],
  ten: ["最后十秒！", "Ten seconds!", "wild"],
  time: ["时间到！", "Time's up!", "wild"],
  op0: ["今晚的对手，是学徒！", "Tonight, you face the apprentice!", "up"],
  op1: ["今晚的对手，是师傅！", "Tonight, you face the smith!", "up"],
  op2: ["今晚的对手，是宗师！小心了！", "Tonight, you face the master! Good luck!", "wild"],
  big: ["八对八！全场开炉！", "Eight against eight! Light them all up!", "wild"],
  join: ["又来一个炉口！", "Another spout is in!", "up"],
  full: ["人齐了！", "Everyone's here!", "wild"],
  away: ["有人掉线了，徒弟先顶上！", "Someone dropped out. The house will fill in!", "up"],
  // one sentence for each way to play
  inDuel: ["抢天地！把圆的、方的，都撞进对面的炉子！", "Heaven and Earth! Knock them both into the other fire!", "calm"],
  inMill: ["推磨！一块大磨盘，推进对面的炉子就赢！", "The Millstone! One big stone. Push it into their fire!", "calm"],
  inLamp: ["点灯！珠子滚过哪盏灯，哪盏灯就归你！", "Lanterns! Roll a bead over a lamp, and it's yours!", "calm"],
  inNian: ["打年兽！它冲谁，谁就顶住！对面的，打它屁股！", "The Nian! If it charges you, hold it! If it doesn't, hit it from behind!", "calm"],
  inFive: ["五行归位！两边一起，把五块石头，推回自己的圈里！", "Five Elements! Both sides together! Push each stone home!", "calm"],
  // goals
  gold: ["金炉得分！", "Gold scores!", "up"],
  jade: ["青炉得分！", "Jade scores!", "up"],
  s2: ["连进两个！", "Two in a row!", "up"],
  s3: ["连进三个！拦不住了！", "Three straight! Unstoppable!", "wild"],
  s4: ["四个了！给对面留条活路吧！", "Four! Have some mercy!", "wild"],
  s5: ["封神了！封神了！", "Legendary! Absolutely legendary!", "wild"],
  both: ["一炮双响！", "Two at once!", "wild"],
  own: ["哎哟！推进自己家炉子了！", "Oh no! That was your own fire!", "low"],
  save: ["救回来了！", "What a save!", "wild"],
  save2: ["又救回来了！铁门啊！", "Saved again! That's a wall!", "wild"],
  close: ["就差一点点！", "Ooh, so close!", "low"],
  team: ["合力！漂亮！", "Now that's teamwork!", "wild"],
  extra: ["打平！加时十秒！", "Tied! Ten more seconds!", "wild"],
  tie: ["追平了！", "All tied up!", "up"],
  turn: ["翻盘了！翻盘了！", "What a comeback!", "wild"],
  pg: ["金炉，还差一个！", "Gold needs one more!", "up"],
  pj: ["青炉，还差一个！", "Jade needs one more!", "up"],
  last: ["最后一个！谁进谁赢！", "Last one! Next goal wins!", "wild"],
  late: ["风箱拉满！珠子不凉了！", "Bellows up! Nothing cools now!", "wild"],
  hurry: ["都愣着干嘛？打呀！", "What are you waiting for? Fire!", "up"],
  white: ["等它烧白了，再打！", "Wait till it's white-hot!", "calm"],
  light: ["磨盘变轻了！使劲推！", "The stone's getting lighter! Push!", "wild"],
  // lanterns
  row: ["一整排，全亮了！", "A whole row lights up!", "wild"],
  gup: ["金炉领先！", "Gold is ahead!", "up"],
  jup: ["青炉领先！", "Jade is ahead!", "up"],
  even: ["一样多！", "Dead even!", "up"],
  // the Nian
  nian: ["年兽来了！", "The Nian is here!", "wild"],
  tog: ["它冲金炉去了！顶住！", "It's going for Gold! Hold it!", "wild"],
  toj: ["它冲青炉去了！顶住！", "It's going for Jade! Hold it!", "wild"],
  back: ["打它屁股！", "Hit it from behind!", "up"],
  ice: ["冰块来了！打碎它！", "Ice coming! Smash it!", "up"],
  scared: ["它怕了！接着打！", "It's scared! Keep hitting!", "wild"],
  rage: ["它急眼了！小心！", "Now it's angry! Watch out!", "wild"],
  lost: ["灭了一个火苗！", "We lost a flame!", "low"],
  one: ["只剩最后一个火苗了！", "One flame left!", "wild"],
  nwin: ["年过去了！放铁花！", "It's gone! Light up the sky!", "wild"],
  nlose: ["全让它给吃了！再来！", "It ate everything! Go again!", "low"],
  // the five elements
  metal: ["金，归位！", "Metal, home!", "up"],
  wood: ["木，归位！", "Wood, home!", "up"],
  water: ["水，归位！", "Water, home!", "up"],
  fire: ["火，归位！", "Fire, home!", "up"],
  earth: ["土，归位！", "Earth, home!", "up"],
  f1: ["还差最后一块！", "One to go!", "up"],
  easy: ["轻点！过头了！", "Easy! Too far!", "low"],
  fwin: ["五行归位，成了！", "All five are home!", "wild"],
  fnext: ["再来一圈，更快！", "Again, and faster!", "up"],
  flose: ["时间到！没拼上！", "Out of time!", "low"],
  // the weather turns
  snow: ["下雪了！珠子凉得快！", "Snow! Your beads cool fast!", "up"],
  rain: ["天上掉珠子了！", "It's raining iron!", "wild"],
  dark: ["熄灯！看着火光打！", "Lights out! Follow the glow!", "up"],
  // the end of it
  gwin: ["金炉，赢了！", "Gold wins!", "wild"],
  jwin: ["青炉，赢了！", "Jade wins!", "wild"],
  zero: ["一个都没让！", "A clean sweep!", "wild"],
  best: ["今晚最会打铁的，是……", "And tonight's best smith is...", "calm"],
  tgoal: ["进得最多！", "Top scorer!", "up"],
  tsave: ["守得最稳！", "Best keeper!", "up"],
  thot: ["火候最准！", "Hottest hands!", "up"],
  tshot: ["手速最快！", "Fastest finger!", "up"],
  town: ["专帮对面！", "Best friend of the other side!", "up"],
  swap: ["换个边，再来一局？", "Swap ends and go again?", "calm"],
};
/** Where the voice has to be given something else to read than what is on the screen, so that it comes out right. */
export const SPOKEN = {
  zh: {
    go: "开炉——！",
    jade: "青炉！得分！",
    water: "水！归位！",
    fire: "火！归位！",
    s2: "连进！两个！",
    inMill: "推磨！一块，大磨盘！推进对面的炉子，就赢！",
    turn: "翻，盘了！翻，盘了！",
    jup: "青炉，领先！",
  },
  en: {
    nian: "The N'yen is here!",
    inNian: "The N'yen! If it charges you, hold it! If it doesn't, hit it from behind!",
    white: "Wait until it's white, hot!",
    thot: "The hottest, hands!",
    tshot: "The fastest, finger!",
    fwin: "All five, are home!",
    late: "Bellows, up! Nothing cools, now!",
  },
};
/** What the people round the table shout: each word by many voices, put together into one crowd. */
export const CROWD = { hao: ["好！", "Yeah!"], wa: ["哇！", "Whoa!"], aiya: ["哎呀！", "Aww!"], jiayou: ["加油！", "Come on!"] };
