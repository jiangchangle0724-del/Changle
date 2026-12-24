import type { T } from "../i18n";

/**
 * 额头便利贴 online: questions to ask with one tap, for whoever is up and can't think of one. Each can
 * be answered yes or no. What comes next follows from what is known already: nobody is offered "can
 * I fly?" before they know they are an animal, or "am I a place?" once they know they are a person.
 */
export type Kind = "person" | "animal" | "thing" | "food" | "place" | "doing" | "work";
export type Answer = "yes" | "no";
export type Question = {
  id: string;
  t: T;
  /** what they know once it has been answered, in a few words: yes, no */
  yes: T;
  no: T;
  /** for these kinds only (the question that finds the kind has its id) */
  kind?: Kind;
  /** only once this has been answered so */
  after?: [id: string, answer: Answer];
};

const q = (id: string, zh: string, en: string, yes: [string, string], no: [string, string], kind?: Kind, after?: [string, Answer]): Question => ({
  id,
  t: { zh, en },
  yes: { zh: yes[0], en: yes[1] },
  no: { zh: no[0], en: no[1] },
  kind,
  after,
});

export const KINDS: Kind[] = ["person", "animal", "thing", "food", "place", "doing", "work"];

export const QUESTIONS: Question[] = [
  // what am I?
  q("person", "我是人物吗？真的假的都算", "Am I a person or a character?", ["是人物", "A person"], ["不是人物", "Not a person"]),
  q("animal", "我是动物吗？", "Am I an animal?", ["是动物", "An animal"], ["不是动物", "Not an animal"]),
  q("thing", "我是一样东西吗？", "Am I an object?", ["是一样东西", "An object"], ["不是东西", "Not an object"]),
  q("food", "我能吃或者能喝吗？", "Can you eat or drink me?", ["能吃喝", "Food or drink"], ["不能吃喝", "Not edible"]),
  q("place", "我是一个地方吗？", "Am I a place?", ["是个地方", "A place"], ["不是地方", "Not a place"]),
  q("doing", "我是一件要做的事吗？", "Am I something you do?", ["是件要做的事", "Something you do"], ["不是要做的事", "Not something you do"]),
  q("work", "我是电影、电视或者书吗？", "Am I a film, a show or a book?", ["是影视或者书", "A film, show or book"], ["不是影视或书", "Not a film or book"]),

  // a person
  q("real", "我是真有其人吗？", "Was I ever a real person?", ["真有其人", "Really existed"], ["虚构的", "Made up"], "person"),
  q("alive", "我现在还活着吗？", "Am I alive today?", ["还活着", "Alive today"], ["不在世了", "No longer alive"], "person", ["real", "yes"]),
  q("woman", "我是女的吗？", "Am I a woman?", ["女的", "A woman"], ["不是女的", "Not a woman"], "person"),
  q("chinese", "我是中国的吗？", "Am I from China?", ["中国的", "From China"], ["不是中国的", "Not from China"], "person"),
  q("century", "我是一百多年前的人吗？", "Did I live over a hundred years ago?", ["一百多年前的", "Over 100 years ago"], ["近一百年的", "The last 100 years"], "person", ["real", "yes"]),
  q("ruler", "我管过一个国家吗？", "Did I ever rule a country?", ["管过国家", "Ruled a country"], ["没管过国家", "Never ruled"], "person", ["real", "yes"]),
  q("star", "我演戏或者唱歌吗？", "Do I act or sing?", ["演戏或唱歌", "Acts or sings"], ["不演戏不唱歌", "No acting or singing"], "person", ["real", "yes"]),
  q("athlete", "我是运动员吗？", "Am I an athlete?", ["运动员", "An athlete"], ["不是运动员", "Not an athlete"], "person", ["real", "yes"]),
  q("thinker", "学校里会教我吗？", "Would you learn about me at school?", ["课本里有", "Taught at school"], ["课本里没有", "Not taught at school"], "person", ["real", "yes"]),
  q("cartoon", "我是动画片里的吗？", "Am I from a cartoon?", ["动画片里的", "From a cartoon"], ["不是动画里的", "Not from a cartoon"], "person", ["real", "no"]),
  q("powers", "我有超能力吗？", "Do I have superpowers?", ["有超能力", "Has superpowers"], ["没有超能力", "No superpowers"], "person", ["real", "no"]),
  q("human", "我长得像人吗？", "Do I look human?", ["长得像人", "Looks human"], ["长得不像人", "Doesn't look human"], "person", ["real", "no"]),
  q("goodie", "我是好人吗？", "Am I one of the good ones?", ["是好人", "One of the good ones"], ["不算好人", "Not a good one"], "person", ["real", "no"]),
  q("kids", "小朋友都认识我吗？", "Do little kids know me?", ["小朋友都认识", "Kids know them"], ["小朋友不认识", "Kids don't know them"], "person"),
  q("costume", "我有招牌打扮吗？", "Do I always wear the same outfit?", ["有招牌打扮", "Always the same outfit"], ["没有招牌打扮", "No set outfit"], "person"),

  // an animal
  q("legs", "我有四条腿吗？", "Do I have four legs?", ["四条腿", "Four legs"], ["不是四条腿", "Not four legs"], "animal"),
  q("fly", "我会飞吗？", "Can I fly?", ["会飞", "Can fly"], ["不会飞", "Can't fly"], "animal"),
  q("water", "我住在水里吗？", "Do I live in water?", ["住在水里", "Lives in water"], ["不住水里", "Not in water"], "animal"),
  q("bigger", "我比人大吗？", "Am I bigger than a person?", ["比人大", "Bigger than a person"], ["没有人大", "Smaller than a person"], "animal"),
  q("pet", "有人把我当宠物养吗？", "Do people keep me as a pet?", ["能当宠物", "Kept as a pet"], ["不当宠物", "Not a pet"], "animal"),
  q("fur", "我身上有毛吗？", "Do I have fur?", ["有毛", "Has fur"], ["没有毛", "No fur"], "animal"),
  q("danger", "碰到我要小心吗？", "Should you be careful around me?", ["碰到要小心", "Be careful"], ["不危险", "Harmless"], "animal"),
  q("zoo", "看我要去动物园吗？", "Would you go to a zoo to see me?", ["动物园里有", "Lives in zoos"], ["不在动物园", "Not a zoo animal"], "animal"),

  // an object
  q("home", "一般家里有我吗？", "Would you find me at home?", ["家里有", "Found at home"], ["家里没有", "Not at home"], "thing"),
  q("plug", "我要用电吗？", "Do I need electricity?", ["要用电", "Needs power"], ["不用电", "No power needed"], "thing"),
  q("small", "我比手机小吗？", "Am I smaller than a phone?", ["比手机小", "Smaller than a phone"], ["比手机大", "Bigger than a phone"], "thing"),
  q("wear", "能把我穿戴在身上吗？", "Can you wear me?", ["能穿戴", "Can be worn"], ["不能穿戴", "Can't be worn"], "thing"),
  q("today", "你今天用过我吗？", "Have you used me today?", ["今天用过", "Used today"], ["今天没用过", "Not used today"], "thing"),
  q("pricey", "我很贵吗？", "Am I expensive?", ["很贵", "Expensive"], ["不贵", "Not expensive"], "thing"),
  q("round", "我是圆的吗？", "Am I round?", ["圆的", "Round"], ["不是圆的", "Not round"], "thing"),
  q("ride", "能坐着我去别的地方吗？", "Can you ride me somewhere?", ["能坐", "Can be ridden"], ["不能坐", "Can't be ridden"], "thing"),
  q("fun", "我是拿来玩的吗？", "Am I for playing with?", ["拿来玩的", "For play"], ["不是玩的", "Not for play"], "thing"),

  // food and drink
  q("drink", "我是喝的吗？", "Am I a drink?", ["喝的", "A drink"], ["不是喝的", "Not a drink"], "food"),
  q("sweet", "我是甜的吗？", "Am I sweet?", ["甜的", "Sweet"], ["不是甜的", "Not sweet"], "food"),
  q("hot", "我要趁热吃吗？", "Am I best served hot?", ["趁热吃", "Served hot"], ["不用趁热", "Not served hot"], "food"),
  q("chinesefood", "我是中餐吗？", "Am I Chinese food?", ["中餐", "Chinese food"], ["不是中餐", "Not Chinese food"], "food"),
  q("meat", "我里面有肉吗？", "Is there meat in me?", ["有肉", "Has meat"], ["没有肉", "No meat"], "food"),
  q("grown", "我是长出来的吗？", "Did I grow on a plant?", ["长出来的", "Grows on a plant"], ["不是长出来的", "Doesn't grow"], "food"),
  q("hands", "吃我要用手拿吗？", "Do you eat me with your hands?", ["用手吃", "Eaten by hand"], ["不用手吃", "Not eaten by hand"], "food"),
  q("everyday", "你这星期吃过我吗？", "Have you had me this week?", ["这星期吃过", "Had it this week"], ["这星期没吃过", "Not this week"], "food"),

  // a place
  q("inchina", "我在中国吗？", "Am I in China?", ["在中国", "In China"], ["不在中国", "Not in China"], "place"),
  q("incanada", "我在加拿大吗？", "Am I in Canada?", ["在加拿大", "In Canada"], ["不在加拿大", "Not in Canada"], "place", ["inchina", "no"]),
  q("nature", "我是大自然的一部分吗？", "Am I part of nature?", ["大自然", "Part of nature"], ["不是大自然", "Not nature"], "place"),
  q("building", "我是一栋建筑吗？", "Am I a building?", ["一栋建筑", "A building"], ["不是建筑", "Not a building"], "place"),
  q("been", "在场有人去过我这里吗？", "Has anyone here been to me?", ["有人去过", "Someone's been"], ["没人去过", "Nobody's been"], "place"),
  q("everycity", "每个城市都有我吗？", "Does every city have one of me?", ["每个城市都有", "In every city"], ["不是到处有", "Not in every city"], "place"),

  // something you do
  q("wholebody", "要动全身吗？", "Does it take your whole body?", ["要动全身", "Whole body"], ["不用动全身", "Not the whole body"], "doing"),
  q("byyourself", "一个人能做吗？", "Can you do it alone?", ["一个人能做", "Can do alone"], ["一个人做不了", "Not alone"], "doing"),
  q("didtoday", "你今天做过吗？", "Have you done it today?", ["今天有人做过", "Done today"], ["今天没做过", "Not done today"], "doing"),
  q("outdoors", "一般在外面做吗？", "Is it usually done outdoors?", ["在外面做", "Outdoors"], ["不在外面做", "Not outdoors"], "doing"),
  q("sport", "算运动吗？", "Is it a sport?", ["算运动", "A sport"], ["不算运动", "Not a sport"], "doing"),

  // a film, a show, a book
  q("animated", "我是动画吗？", "Am I animated?", ["是动画", "Animated"], ["不是动画", "Not animated"], "work"),
  q("series", "我是一集一集的吗？", "Do I come in episodes?", ["一集一集的", "Has episodes"], ["不分集", "No episodes"], "work"),
  q("madeinchina", "我是中国拍的吗？", "Was I made in China?", ["中国拍的", "Made in China"], ["不是中国拍的", "Not made in China"], "work"),
  q("sequel", "我拍过续集吗？", "Do I have a sequel?", ["有续集", "Has a sequel"], ["没有续集", "No sequel"], "work"),
  q("romance", "我讲的是爱情吗？", "Am I a love story?", ["讲爱情", "A love story"], ["不讲爱情", "Not a love story"], "work"),
  q("cried", "看我会哭吗？", "Would I make you cry?", ["看了会哭", "Makes you cry"], ["不会看哭", "No tears"], "work"),

  // anything at all, and the ones that start a fight
  q("famous", "全世界都认识我吗？", "Does the whole world know me?", ["全世界都认识", "World famous"], ["不算世界闻名", "Not world famous"]),
  q("vancouver", "在温哥华见得到我吗？", "Could you see me in Vancouver?", ["温哥华见得到", "Seen in Vancouver"], ["温哥华见不到", "Not in Vancouver"]),
  q("likeme", "在场有人像我吗？", "Is anyone here like me?", ["在场有人像", "Someone here is like it"], ["在场没人像", "Nobody here is like it"]),
  q("everyone", "大家都喜欢我吗？", "Does everyone like me?", ["人见人爱", "Everyone likes it"], ["不是人人爱", "Not everyone's thing"]),
  q("scared", "有人怕我吗？", "Are some people afraid of me?", ["有人怕", "Some are afraid"], ["没人怕", "Nobody's afraid"]),
  q("photo", "你手机里有我的照片吗？", "Is there a photo of me on your phone?", ["手机里有照片", "On someone's phone"], ["手机里没照片", "On nobody's phone"]),
  q("words", "我的名字超过两个字吗？", "Is my name more than one word?", ["名字超过两个字", "More than one word"], ["名字不超过两个字", "One word"]),
  q("table", "我比这张桌子大吗？", "Am I bigger than this table?", ["比桌子大", "Bigger than the table"], ["没有桌子大", "Smaller than the table"]),
  q("red", "我是红色的吗？", "Am I red?", ["红色的", "Red"], ["不是红色", "Not red"]),
  q("buy", "花钱买得到我吗？", "Can money buy me?", ["买得到", "Can be bought"], ["买不到", "Can't be bought"]),
  q("seentoday", "今天有人见过我吗？", "Has anyone here seen me today?", ["今天有人见过", "Seen today"], ["今天没人见过", "Not seen today"]),
  q("funny", "说起我大家会笑吗？", "Do people laugh about me?", ["说起来会笑", "Gets a laugh"], ["不好笑", "Not funny"]),
  q("new", "我是最近十年才有的吗？", "Am I less than ten years old?", ["最近十年才有", "Under ten years old"], ["早就有了", "Over ten years old"]),
  q("night", "晚上更容易见到我吗？", "Am I more of a night thing?", ["晚上更容易见到", "More at night"], ["不分晚上", "Not a night thing"]),
];
export const QUESTION = new Map(QUESTIONS.map((x) => [x.id, x]));

/** What each deck is mostly made of: that kind's questions are worth offering before anything is known. */
export const DECK_KIND: Record<string, Kind | undefined> = { animals: "animal", food: "food", act: "doing", people: "person", places: "place", things: "thing", movies: "work" };

/**
 * A handful of good questions to ask next, given what the table has answered (question id → yes or
 * no), and which deck the notes come from. Never one already asked, never one the answers rule out.
 */
export function suggest(known: Record<string, Answer>, asked: string[], deck = "mix", n = 6): Question[] {
  const open = (x: Question) => !asked.includes(x.id) && !(x.id in known) && (!x.after || known[x.after[0]] === x.after[1]);
  const kind = KINDS.find((k) => known[k] === "yes");
  const guess = kind ?? DECK_KIND[deck];
  const out: Question[] = [];
  const add = (list: Question[], most: number) => {
    for (const x of list) {
      if (out.length >= n || most <= 0) return;
      if (open(x) && !out.includes(x)) {
        out.push(x);
        most--;
      }
    }
  };
  if (!kind) {
    // still finding out what it is: the deck's own kind first
    const first = guess ? [guess, ...KINDS.filter((k) => k !== guess)] : KINDS;
    add(first.map((k) => QUESTION.get(k)!), 4);
  }
  // (the ones an answer has just opened up come before the ones that were always there)
  if (guess) add([...QUESTIONS.filter((x) => x.kind === guess && x.after), ...QUESTIONS.filter((x) => x.kind === guess && !x.after)], kind ? n - 1 : 1);
  // and one for anything at all, a different one as the questions go by
  const any = QUESTIONS.filter((x) => !x.kind && !KINDS.includes(x.id as Kind));
  const from = asked.length % any.length;
  add([...any.slice(from), ...any.slice(0, from)], n);
  return out;
}
