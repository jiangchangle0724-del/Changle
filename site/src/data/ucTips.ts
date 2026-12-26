import type { T } from "../i18n";

/**
 * 谁是卧底's hints: small questions on everybody's card. Whoever can't think of a line answers one of
 * them. They go by what kind of thing the pair is, never by the word: both words of a pair can answer
 * every one of them, so a hint can't say whose side anybody is on.
 */
export type Kind = "food" | "drink" | "place" | "ride" | "thing" | "wear" | "who" | "animal" | "nature" | "do" | "show" | "day" | "body" | "feel" | "app" | "paper" | "love" | "spicy" | "night" | "any";

const q = (zh: string, en: string): T => ({ zh, en });

export const TIPS: Record<Kind, T[]> = {
  food: [
    q("什么时候最想吃？", "When do you crave it?"),
    q("什么味道？", "What does it taste like?"),
    q("贵不贵？", "Is it pricey?"),
    q("软的还是脆的？", "Soft or crunchy?"),
    q("在哪儿买？", "Where do you buy it?"),
    q("家里现在有吗？", "Got any at home now?"),
    q("跟什么一起吃？", "What goes with it?"),
    q("小孩爱吃吗？", "Do kids like it?"),
    q("什么颜色？", "What colour is it?"),
    q("吃多了会怎样？", "What if you eat too much?"),
    q("用手还是用餐具？", "Hands or cutlery?"),
    q("减肥能吃吗？", "OK on a diet?"),
  ],
  drink: [
    q("什么时候喝？", "When do you have it?"),
    q("热的还是冰的？", "Hot or iced?"),
    q("甜不甜？", "Is it sweet?"),
    q("什么颜色？", "What colour is it?"),
    q("喝完什么感觉？", "How do you feel after?"),
    q("跟谁一起喝？", "Who do you have it with?"),
    q("多少钱一杯？", "How much a glass?"),
    q("一天能喝几杯？", "How many in a day?"),
    q("小孩能喝吗？", "Can kids have it?"),
    q("配什么吃？", "What do you eat with it?"),
    q("在哪儿买？", "Where do you buy it?"),
    q("谁最爱喝？", "Who loves it most?"),
  ],
  place: [
    q("上次去是什么时候？", "When were you last there?"),
    q("去那儿干什么？", "What do you go there for?"),
    q("去一趟花多少钱？", "What does a visit cost?"),
    q("跟谁去合适？", "Who would you go with?"),
    q("人多不多？", "Is it crowded?"),
    q("好停车吗？", "Easy to park?"),
    q("白天去还是晚上去？", "By day or by night?"),
    q("一般待多久？", "How long do you stay?"),
    q("拍照好看吗？", "Good for photos?"),
    q("下雨能去吗？", "Fine in the rain?"),
    q("离家远吗？", "Is it far from home?"),
    q("会带爸妈去吗？", "Would you take your parents?"),
  ],
  ride: [
    q("上次用是什么时候？", "When did you last use one?"),
    q("一般去哪儿用？", "Where do you use it?"),
    q("贵不贵？", "Is it pricey?"),
    q("快不快？", "Is it fast?"),
    q("下雨天怎么样？", "What about in the rain?"),
    q("一个人还是一群人？", "Alone or with people?"),
    q("几点最挤？", "When is it busiest?"),
    q("你怕不怕？", "Does it scare you?"),
    q("这时候你在干什么？", "What do you do meanwhile?"),
    q("带行李方便吗？", "Any good with luggage?"),
    q("会给游客推荐吗？", "Would you tell a visitor to?"),
    q("没有它怎么办？", "What if there weren't any?"),
  ],
  thing: [
    q("什么时候用？", "When do you use it?"),
    q("一般放在哪儿？", "Where do you keep it?"),
    q("贵不贵？", "Is it pricey?"),
    q("多久换一次？", "How often do you replace it?"),
    q("比手掌大吗？", "Bigger than your hand?"),
    q("什么做的？", "What is it made of?"),
    q("坏了怎么办？", "What if it breaks?"),
    q("没有它用什么？", "What would you use instead?"),
    q("谁用得最多？", "Who uses it most?"),
    q("出门会带吗？", "Do you take it out with you?"),
    q("会当礼物送吗？", "Would you give one as a gift?"),
    q("你有几个？", "How many have you got?"),
  ],
  wear: [
    q("什么场合用？", "What occasion is it for?"),
    q("什么季节？", "Which season?"),
    q("贵不贵？", "Is it pricey?"),
    q("谁用最合适？", "Who does it suit?"),
    q("你有几件？", "How many have you got?"),
    q("会借给别人吗？", "Would you lend it?"),
    q("你爸会用吗？", "Would your dad wear it?"),
    q("面试合适吗？", "OK for an interview?"),
    q("会当礼物送吗？", "Would you give it as a gift?"),
    q("什么颜色好看？", "Which colour is best?"),
    q("舒服吗？", "Is it comfortable?"),
    q("一般用多久？", "How long do you keep it on?"),
  ],
  who: [
    q("在哪儿能碰到？", "Where would you meet one?"),
    q("你认识一个吗？", "Do you know one?"),
    q("穿成什么样？", "What do they wear?"),
    q("一天都在干什么？", "What do they do all day?"),
    q("有钱吗？", "Are they rich?"),
    q("你想当吗？", "Would you want to be one?"),
    q("见面第一句说什么？", "What do you say first?"),
    q("适合谈恋爱吗？", "Good to date?"),
    q("最怕什么？", "What scares them?"),
    q("白天多还是晚上多？", "More by day or by night?"),
    q("会请他吃饭吗？", "Would you buy them dinner?"),
    q("像你哪个朋友？", "Which friend is like that?"),
  ],
  animal: [
    q("住在哪儿？", "Where does it live?"),
    q("吃什么？", "What does it eat?"),
    q("能养吗？", "Could you keep one?"),
    q("你怕不怕？", "Does it scare you?"),
    q("快还是慢？", "Fast or slow?"),
    q("比你大吗？", "Bigger than you?"),
    q("叫声什么样？", "What noise does it make?"),
    q("摸起来怎么样？", "What does it feel like?"),
    q("家附近有吗？", "Any near your home?"),
    q("白天出来还是晚上？", "Out by day or by night?"),
    q("像你哪个朋友？", "Which friend is like it?"),
    q("看见了会拍照吗？", "Would you take a photo?"),
  ],
  nature: [
    q("什么时候看得到？", "When do you see it?"),
    q("在哪儿看最好？", "Best place to see it?"),
    q("喜欢还是怕？", "Love it or fear it?"),
    q("会拍照吗？", "Would you take a photo?"),
    q("什么颜色？", "What colour is it?"),
    q("能持续多久？", "How long does it last?"),
    q("跟谁一起看？", "Who would you see it with?"),
    q("要带什么？", "What would you bring?"),
    q("有声音吗？", "Does it make a sound?"),
    q("小时候见过吗？", "Seen it as a kid?"),
    q("会影响你出门吗？", "Does it change your plans?"),
    q("你家那边多吗？", "Common where you live?"),
  ],
  do: [
    q("上次是什么时候？", "When was the last time?"),
    q("要几个人？", "How many people?"),
    q("要带什么？", "What do you bring?"),
    q("累不累？", "Is it tiring?"),
    q("花钱吗？", "Does it cost money?"),
    q("难不难？", "Is it hard?"),
    q("一次要多久？", "How long does it take?"),
    q("一般在哪儿？", "Where, usually?"),
    q("完了什么感觉？", "How do you feel after?"),
    q("最怕出什么事？", "What could go wrong?"),
    q("爸妈会支持吗？", "Would your parents approve?"),
    q("会发朋友圈吗？", "Would you post about it?"),
  ],
  show: [
    q("上次是什么时候？", "When was the last time?"),
    q("一次要多久？", "How long does it go on?"),
    q("跟谁一起？", "Who with?"),
    q("在家还是出门？", "At home or out?"),
    q("花钱吗？", "Does it cost money?"),
    q("爸妈爱不爱？", "Do your parents like it?"),
    q("完了什么心情？", "How do you feel after?"),
    q("最精彩的是哪儿？", "What's the best bit?"),
    q("吵不吵？", "Is it loud?"),
    q("要动脑子吗？", "Do you have to think?"),
    q("你擅长吗？", "Are you any good at it?"),
    q("会上瘾吗？", "Is it addictive?"),
  ],
  day: [
    q("那时候冷不冷？", "Is it cold then?"),
    q("会吃什么？", "What do you eat?"),
    q("放假吗？", "Do you get time off?"),
    q("跟谁一起过？", "Who do you spend it with?"),
    q("要花多少钱？", "What does it cost you?"),
    q("要准备什么？", "What do you get ready?"),
    q("小时候最期待什么？", "What did you love as a kid?"),
    q("朋友圈会看到什么？", "What's all over your feed?"),
    q("街上有什么不一样？", "What changes in the streets?"),
    q("会熬夜吗？", "Do you stay up late?"),
    q("要送礼吗？", "Any presents?"),
    q("热闹还是安静？", "Loud or quiet?"),
  ],
  body: [
    q("上次是什么时候？", "When was the last time?"),
    q("疼不疼？", "Does it hurt?"),
    q("一般怎么办？", "What do you do about it?"),
    q("要看医生吗？", "Do you need a doctor?"),
    q("别人看得出来吗？", "Can people tell?"),
    q("花钱吗？", "Does it cost money?"),
    q("年纪大了会更多吗？", "More of it as you age?"),
    q("会告诉别人吗？", "Would you tell anyone?"),
    q("睡一觉有用吗？", "Does sleep help?"),
    q("你妈会怎么说？", "What would your mum say?"),
    q("能持续多久？", "How long does it last?"),
    q("羡慕还是同情？", "Envy or pity?"),
  ],
  feel: [
    q("上次是什么时候？", "When was the last time?"),
    q("因为谁？", "Because of whom?"),
    q("脸上看得出来吗？", "Does it show on your face?"),
    q("好事还是坏事？", "Good thing or bad?"),
    q("会告诉别人吗？", "Would you tell anyone?"),
    q("多久会过去？", "How long does it last?"),
    q("身边谁最像？", "Who is most like that?"),
    q("会做什么傻事？", "What silly things come of it?"),
    q("配什么歌？", "What song fits?"),
    q("喝一杯有用吗？", "Does a drink help?"),
    q("你妈怎么看？", "What would your mum say?"),
    q("白天多还是晚上多？", "More by day or by night?"),
  ],
  app: [
    q("一天几次？", "How many times a day?"),
    q("几点用得最多？", "What time of day?"),
    q("爸妈会用吗？", "Can your parents use it?"),
    q("花钱吗？", "Does it cost money?"),
    q("没网怎么办？", "What if you're offline?"),
    q("出过错吗？", "Ever got it wrong?"),
    q("跟谁用得最多？", "Who with, mostly?"),
    q("会上瘾吗？", "Is it addictive?"),
    q("十年前有吗？", "Around ten years ago?"),
    q("最烦它什么？", "What bugs you about it?"),
    q("怕别人看见吗？", "Mind other people seeing?"),
    q("上班时会用吗？", "Do you use it at work?"),
  ],
  paper: [
    q("多久弄一次？", "How often do you deal with it?"),
    q("要排队吗？", "Do you have to queue?"),
    q("花多少钱？", "What does it cost?"),
    q("丢了怎么办？", "What if you lose it?"),
    q("一般放在哪儿？", "Where do you keep it?"),
    q("几岁开始有的？", "How old were you?"),
    q("你搞得懂吗？", "Do you understand it?"),
    q("要带什么去办？", "What do you bring to get it?"),
    q("最烦的是哪一步？", "Which step is the worst?"),
    q("会跟朋友聊吗？", "Do you talk about it?"),
    q("网上能办吗？", "Can you do it online?"),
    q("看到它什么心情？", "How do you feel seeing it?"),
  ],
  love: [
    q("你经历过吗？", "Been there?"),
    q("一般多久？", "How long does it last?"),
    q("会告诉朋友吗？", "Would you tell your friends?"),
    q("在哪儿最常见？", "Where does it happen most?"),
    q("几岁的人最多？", "What age is it for?"),
    q("甜的还是苦的？", "Sweet or bitter?"),
    q("爸妈知道了会怎样？", "What if your parents knew?"),
    q("后悔过吗？", "Ever regretted it?"),
    q("会发朋友圈吗？", "Would you post about it?"),
    q("谁先开始？", "Who makes the first move?"),
    q("要花钱吗？", "Does it cost money?"),
    q("配什么歌？", "What song fits?"),
  ],
  spicy: [
    q("你试过吗？", "Tried it?"),
    q("一般在哪儿？", "Where, usually?"),
    q("开灯还是关灯？", "Lights on or off?"),
    q("要准备什么？", "What do you get ready?"),
    q("谁主动？", "Who starts it?"),
    q("会告诉朋友吗？", "Would you tell your friends?"),
    q("能持续多久？", "How long does it last?"),
    q("会藏在哪儿？", "Where would you hide it?"),
    q("被撞见怎么办？", "What if someone walks in?"),
    q("喝了酒会更敢吗？", "Braver after a drink?"),
    q("十分能打几分？", "Out of ten?"),
    q("几点最合适？", "What time is best?"),
  ],
  night: [
    q("上次是什么时候？", "When was the last time?"),
    q("一般几点？", "What time, usually?"),
    q("跟谁一起？", "Who with?"),
    q("第二天怎么样？", "How is the next day?"),
    q("花多少钱？", "What does it cost?"),
    q("你能撑多久？", "How long can you last?"),
    q("谁最厉害？", "Who is best at it?"),
    q("会拍下来吗？", "Would you film it?"),
    q("后悔过吗？", "Ever regretted it?"),
    q("怎么回家？", "How do you get home?"),
    q("清醒的时候敢吗？", "Would you do it sober?"),
    q("吵不吵？", "Is it loud?"),
  ],
  // for words people wrote themselves, and whenever there's a blank in the game
  any: [
    q("上次碰到是什么时候？", "When did you last meet it?"),
    q("让你想到谁？", "Who does it remind you of?"),
    q("用一个字形容？", "One word for it?"),
    q("喜欢还是烦？", "Love it or hate it?"),
    q("小时候有吗？", "Around when you were little?"),
    q("你妈会怎么说？", "What would your mum say?"),
    q("多久碰到一次？", "How often does it come up?"),
    q("在哪儿最常见？", "Where do you find it most?"),
    q("没有它行吗？", "Could you live without it?"),
    q("花钱吗？", "Does it cost money?"),
    q("一个人还是一群人？", "Alone or with people?"),
    q("怎么跟老外解释？", "How would you explain it?"),
  ],
};

/** How many hints a card has. */
export const TIPS_EACH = 3;

/** The same small number for the same text, so that a card looked at twice has the same hints on it. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

/**
 * The hints on one player's card: the whole list goes round the table, shuffled, before any comes up
 * again, so neighbours don't get the same ones. `seed`: this deal (its words will do); `at`: which
 * card of it.
 */
export function tipsFor(kind: Kind | undefined, seed: string, at: number, each = TIPS_EACH): T[] {
  const all = TIPS[kind ?? "any"] ?? TIPS.any;
  const lap = Math.floor((at * each) / all.length);
  let h = seedOf(`${seed}#${lap}`);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h;
  };
  const deck = [...all];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const from = (at * each) % all.length;
  return Array.from({ length: each }, (_, i) => deck[(from + i) % all.length]);
}
