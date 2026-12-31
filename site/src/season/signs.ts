import type { T } from "../i18n";

/** 新年签: what a stick from the jar says of the year to come. Nothing here frightens anybody; `q`, two lines; what to do of it, and what not. */
export type Sign = { name: T; q: T; do: T; dont: T };
const s = (name: [string, string], q: [string, string], d: [string, string], n: [string, string]): Sign => ({ name: { zh: name[0], en: name[1] }, q: { zh: q[0], en: q[1] }, do: { zh: d[0], en: d[1] }, dont: { zh: n[0], en: n[1] } });

export const SIGNS: readonly Sign[] = [
  s(["上上签", "The best one"], ["灯火还在，人也还在。\n今年缺的，明年慢慢补上。", "The lights are on and so are your people.\nWhat this year missed, the next one fills in."], ["约老朋友吃饭", "Dinner with old friends"], ["说「改天」", "Saying “some other time”"]),
  s(["财运签", "Money"], ["钱会来的，\n先把觉睡好。", "The money will come.\nSleep first."], ["早睡", "Early nights"], ["半夜看股票", "Checking stocks at 2 a.m."]),
  s(["桃花签", "Love"], ["那个人已经在路上，\n只是还没找到停车位。", "They're on the way.\nJust circling for parking."], ["出门", "Leaving the house"], ["已读不回", "Leaving people on read"]),
  s(["远行签", "Travel"], ["有一张机票，\n在等你按下付款。", "There's a ticket out there\nwaiting for you to press Pay."], ["请假", "Booking the days off"], ["等便宜", "Waiting for a better price"]),
  s(["回家签", "Home"], ["妈妈做的那道菜，\n今年至少吃三回。", "That dish your mom makes?\nAt least three times this year."], ["打电话回家", "Calling home"], ["只发表情", "Only sending stickers"]),
  s(["转运签", "A turn"], ["以前绕的远路，\n都算热身。", "All those detours\nwere just the warm-up."], ["重新开始", "Starting over"], ["翻旧账", "Old grudges"]),
  s(["贵人签", "A helping hand"], ["有人会帮你一个大忙，\n记得请他吃饭。", "Somebody is about to do you a big favor.\nBuy them dinner."], ["说谢谢", "Saying thank you"], ["硬撑", "Doing it all alone"]),
  s(["学艺签", "A new skill"], ["学一样没用的东西，\n它会变得很有用。", "Learn something useless.\nIt will turn out to matter."], ["报个班", "Signing up for a class"], ["三天打鱼", "Quitting on day three"]),
  s(["健康签", "Health"], ["楼梯、早饭、八杯水，\n一个都不会亏待你。", "Stairs, breakfast, water.\nNone of them will let you down."], ["走路去", "Walking there"], ["再看一集", "One more episode"]),
  s(["搬家签", "A new place"], ["新地方的第一盏灯，\n会是你自己开的。", "The first light in a new place\nwill be the one you switch on."], ["扔东西", "Letting things go"], ["搬没拆过的箱子", "Moving boxes you never opened"]),
  s(["升职签", "A raise"], ["你做的事有人看见了，\n就差你自己开口。", "Somebody has noticed your work.\nNow say it out loud."], ["谈加薪", "Asking for the raise"], ["说「都行」", "Saying “anything's fine”"]),
  s(["友情签", "Friends"], ["真朋友不多，\n今晚这桌都算。", "Real friends are few.\nEveryone at this table counts."], ["再来一局", "One more round"], ["提前走", "Leaving early"]),
  s(["雨伞签", "An umbrella"], ["雨会停的，\n停之前先买把好伞。", "The rain will stop.\nUntil then, buy a good umbrella."], ["晴天请假", "Calling in sunny"], ["抱怨天气", "Complaining about the weather"]),
  s(["开口签", "Nerve"], ["想问的那句话，\n对方也在等你问。", "The question you keep not asking?\nThey're waiting for it."], ["先开口", "Going first"], ["再等等", "“Maybe next week”"]),
  s(["平安签", "Peace"], ["没有大新闻的一年，\n就是好年。", "A year without big news\nis a very good year."], ["好好吃饭", "Proper meals"], ["自己吓自己", "Worst-case scenarios"]),
  s(["发财签", "Riches"], ["口袋会鼓起来，\n先把洞补上。", "Your pockets will fill up.\nMend the hole first."], ["记账", "Writing down what you spend"], ["半夜下单", "Midnight shopping"]),
  s(["惊喜签", "A surprise"], ["十月有一件好事，\n现在说就没意思了。", "Something good happens in October.\nTelling you now would spoil it."], ["留个空", "Keeping October free"], ["追问", "Asking what it is"]),
  s(["放下签", "Letting go"], ["有些人不回来了，\n你会过得很好。", "Some people aren't coming back.\nYou'll be more than fine."], ["换个发型", "A new haircut"], ["看前任动态", "Your ex's stories"]),
  s(["动手签", "Making"], ["脑子里那件事，\n做出来只要一个周末。", "That thing in your head?\nIt takes one weekend to make."], ["周六就开始", "Starting on Saturday"], ["只收藏不做", "Saving it for later"]),
  s(["毛孩子签", "Fur"], ["会有毛茸茸的东西，\n认定你是它的人。", "Something furry will decide\nthat you're its person."], ["摸猫", "Petting the cat"], ["说自己不喜欢狗", "Saying you're not a dog person"]),
  s(["厨艺签", "The kitchen"], ["盐少放一点，\n朋友会多来几次。", "A little less salt,\nand they'll keep coming back."], ["请客", "Having people over"], ["拿外卖充数", "Passing off takeout as yours"]),
  s(["胆子签", "Courage"], ["去年不敢的，\n今年会笑着讲给别人听。", "What scared you last year\nis this year's funny story."], ["报名", "Signing up"], ["想太多", "Overthinking it"]),
  s(["团圆签", "Reunion"], ["好久没见的人，\n今年会坐在你对面。", "Someone you've missed\nwill be sitting across from you."], ["多摆一双筷子", "Setting one more place"], ["客气", "Being too polite about it"]),
  s(["隐藏签", "The rare one"], ["这支签很少有人抽到，\n今晚第一杯你说了算。", "Hardly anyone draws this one.\nTonight's first glass is your call."], ["点名敬酒", "Making a toast"], ["低调", "Keeping quiet about it"]),
];
/** the rare one comes this seldom */
const RARE = 1 / 40;
/** One of them, not the one before. */
export function draw(was: number | null, rand = Math.random): number {
  const last = SIGNS.length - 1;
  if (rand() < RARE && was !== last) return last;
  let n = Math.floor(rand() * last);
  if (n === was) n = (n + 1) % last;
  return n;
}
