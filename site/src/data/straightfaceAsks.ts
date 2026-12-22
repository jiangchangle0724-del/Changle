/**
 * 一本正经: what the judge could ask, and how to sound as if you knew. Any of them fits any word (an
 * idiom, a dish, a place, a phobia), none gives the answer away, and none is unkind. Written by hand.
 */
import type { T } from "../i18n";

const t = (zh: string, en: string): T => ({ zh, en });

/** One at a time on the judge's pile, shuffled for the round. */
export const ASKS: T[] = [
  t("它是哪一年冒出来的？", "What year did it first turn up?"),
  t("用它造个句。", "Use it in a sentence."),
  t("你第一次听到它是在哪？", "Where did you first hear it?"),
  t("解释给五岁小孩听。", "Explain it to a five-year-old."),
  t("它的反义词是什么？", "What is the opposite of it?"),
  t("用手比划一下它。", "Show us with your hands."),
  t("在温哥华哪里能碰到它？", "Where in Vancouver would you run into it?"),
  t("谁天天离不开它？", "Who can't get through a day without it?"),
  t("它贵不贵？", "Is it expensive?"),
  t("它最容易和什么搞混？", "What do people mix it up with?"),
  t("你爸妈知道它吗？", "Would your parents know it?"),
  t("没有它，世界会怎样？", "What would the world be without it?"),
  t("它闻起来是什么味道？", "What does it smell like?"),
  t("讲一件和它有关的小事。", "Tell us a short story about it."),
  t("它是好事还是坏事？", "Is it a good thing or a bad thing?"),
  t("再说一遍，只准用十个字。", "Say it again in ten words or fewer."),
  t("用新闻主播的口气再说一遍。", "Say it again like a newsreader."),
  t("看着我的眼睛再说一遍。", "Look me in the eye and say it again."),
  t("为什么偏偏叫这个名字？", "Why is it called that, of all things?"),
  t("第一个字是什么意思？", "What does the first part of it mean?"),
  t("学校里会教吗？", "Do they teach it at school?"),
  t("它有多大？跟什么差不多？", "How big is it? About as big as what?"),
  t("它要是一个人，是什么脾气？", "If it were a person, what would they be like?"),
  t("你敢为这个解释打赌吗？", "Would you put money on that?"),
  t("它能当礼物送人吗？", "Could you give it as a present?"),
  t("哪里的人最熟悉它？", "Where in the world does everyone know it?"),
  t("有人讨厌它吗？为什么？", "Does anyone hate it? Why?"),
  t("到现在为止，谁说得最离谱？", "So far, whose answer is the wildest?"),
  t("你左边那位说得对吗？", "Is the person on your left right?"),
  t("它跟吃的有关系吗？", "Has it got anything to do with food?"),
  t("一百年后还会有人知道它吗？", "Will anyone still know it in a hundred years?"),
  t("别说它是什么，说它不是什么。", "Don't say what it is. Say what it isn't."),
  t("你是怎么记住它的？", "How do you remember it?"),
  t("做一个最配它的表情。", "Do the face that goes with it."),
  t("说一个只有内行才知道的细节。", "Give us one detail only an expert would know."),
  t("有没有更简单的说法？", "Is there a simpler word for it?"),
  t("你上一次用到它是什么时候？", "When did you last need it?"),
  t("它会上新闻吗？上哪一版？", "Would it make the news? Which page?"),
  t("说错了它，会很尴尬吗？", "How embarrassing would it be to get it wrong?"),
  t("你刚才眨眼了。再说一遍。", "You blinked. Say it again."),
  t("最后一句，重说一遍。", "That last bit. Say it once more."),
  t("要是我现在上网查呢？", "And if I looked it up right now?"),
  t("谁教你的？", "Who taught you that?"),
  t("它白天多还是晚上多？", "Is there more of it by day or by night?"),
  t("能把它唱出来吗？", "Can you sing it?"),
  t("给它打几分？满分十分。", "Marks out of ten for it?"),
];

/** For the ones making it up: how to sound as if you had always known. */
export const BLUFF_TIPS: T[] = [
  t("报一个具体的年份，越具体越像真的。", "Give an exact year. The more exact, the truer it sounds."),
  t("编一个人名：「是林德曼发现的」。", "Make up a name: “Lindeman discovered it.”"),
  t("开头说：「很多人都搞错了」。", "Start with “Most people get this wrong.”"),
  t("说到一半停一下，像在回想。", "Stop halfway, as if you were remembering."),
  t("说你亲眼见过一次。", "Say you saw it once with your own eyes."),
  t("加一个没用的细节，比如颜色。", "Add a useless detail, such as its colour."),
  t("两句就停，别解释太多。", "Two sentences and stop. Don't over-explain."),
  t("最后说：「不过现在很少见了」。", "Finish with “You hardly see it these days.”"),
  t("用手比划一下它有多大。", "Show how big it is with your hands."),
  t("从名字的第一个字编起。", "Build it from the first part of the word."),
  t("先叹口气，好像这题太简单。", "Sigh first, as if this were too easy."),
  t("说是你奶奶告诉你的。", "Say your grandmother told you."),
  t("提一个真的地方：「在荷兰很常见」。", "Name a real place: “It's common in Holland.”"),
  t("说它有两个意思，你只讲一个。", "Say it has two meanings, and give only one."),
  t("说慢一点，比平时慢一半。", "Slow down. Half your usual speed."),
  t("自己纠正一次：「不对，是 1962 年」。", "Correct yourself once: “No, wait, 1962.”"),
];

/** For the one who knows: how not to sound as if you were reading it out. */
export const HONEST_TIPS: T[] = [
  t("用自己的话说，别背书。", "Use your own words. Don't recite."),
  t("别太流利，留一个小停顿。", "Not too smooth. Leave one small pause."),
  t("少说一点，等裁判来问。", "Say a little less and let the judge ask."),
  t("举个例子，比背定义可信。", "An example is more believable than a definition."),
  t("被裁判指到你就得分，要让人信你。", "You score when the judge picks you: be believed."),
  t("先别笑。笑了就像在编。", "Don't laugh. It looks like bluffing."),
];

/**
 * Which of a list this player gets this round: from the round and the seat, so nobody at the table gets
 * the same one, and looking at the page again shows the same one again.
 */
export const oneOf = <X>(list: readonly X[], round: number, seat: number): X => list[(round * 7 + seat * 5 + ((round * seat) % 3)) % list.length];
