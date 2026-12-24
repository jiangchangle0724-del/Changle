import type { T } from "../i18n";
import type { Season } from "../shared/season";
import { DARES, SECRETS, TRUTHS, type Heat, type Prompt } from "./truthDare";

/*
 * Truth or dare on the nights people have each other over: Christmas, New Year's, Lunar New Year
 * (shared/season.ts). These come up on those nights only, one card in three (`woven`), and the rules
 * for writing one are the deck's own (truthDare.ts). On top of them:
 *  - mild ones are for a table with grandparents and small children at it: nothing that gives Santa away;
 *  - New Year's cards are dealt on both sides of midnight, so they say 过去这一年 and 新的一年 ("this past
 *    year", "the new year"), never 今年, 明年 or 去年;
 *  - somebody who doesn't keep the feast can still answer.
 */
type Festive = Prompt & { season: Season };
type Line = readonly [zh: string, en: string, custom?: T];
const night = (season: Season, heat: Heat, lines: readonly Line[]): Festive[] => lines.map(([zh, en, custom]) => ({ zh, en, heat, season, ...(custom ? { custom } : {}) }));

const FESTIVE_TRUTHS: Festive[] = [
  ...night("xmas", 1, [
    ["你收到过最离谱的圣诞礼物是什么？后来它去哪了？", "What's the worst Christmas present you've ever been given, and where is it now?"],
    ["你有没有把别人送的礼物又转手送了出去？送给了谁？", "Have you ever regifted a present? Who ended up with it?"],
    ["圣诞老人的两张名单，你今年在“乖”的那张，还是“淘气”的那张？凭什么？", "Naughty list or nice list this year? Make your case."],
    ["今年给谁挑礼物最让你头疼？", "Who was the hardest person to shop for this year?"],
    ["收到不喜欢的礼物，你会怎么说？原话来一句。", "What do you say when you hate a present? Give us the exact line."],
    ["在座谁送礼物最用心？谁的最像路上随手买的？", "Who here gives the best presents, and whose look like they were grabbed on the way over?"],
    ["Boxing Day 打折，你买过最后悔的东西是什么？", "What's your biggest Boxing Day regret?"],
    ["你今年最想收到在座谁送的礼物？想要什么？", "Whose present here would you most like to open this year, and what's in it?"],
    ["你过过最惨的一个圣诞节是什么样的？", "What's the worst Christmas you've ever had?"],
    ["圣诞大餐里，哪样东西你每年都在假装爱吃？", "Which Christmas dish do you pretend to like every single year?"],
    ["去 VanDusen 花园看圣诞灯，只能带在座一个人，你带谁？", "You've got one spare ticket to the Christmas lights at VanDusen. Who here comes with you?"],
    ["你有没有偷偷拆开礼物看过，再原样包回去？", "Have you ever peeked at a present and wrapped it back up?"],
  ]),
  ...night("xmas", 2, [
    ["你有没有在公司的圣诞派对上跟人暧昧过？", "Have you ever flirted with someone at the office Christmas party?"],
    ["圣诞节那天，你有没有没忍住，给前任发过消息？", "Have you ever caved and texted an ex on Christmas Day?"],
    ["你有没有赶在圣诞节前跟人分手？是不是为了省一份礼物？", "Have you ever broken up with someone right before Christmas? Was it to save on a present?"],
    ["如果圣诞老人能把在座一个人包成礼物，放到你床头，你要谁？", "If Santa could leave someone here gift-wrapped by your bed, who would you ask for?"],
    ["送过前任最贵的圣诞礼物是什么？现在想想亏不亏？", "What's the most expensive Christmas present you ever gave an ex? Still think it was worth it?"],
    ["你有没有只是不想一个人过圣诞，就跟谁谈过一阵恋爱？", "Have you ever dated someone just so you wouldn't be alone at Christmas?"],
    ["前任送的礼物，你现在还留着哪一件？舍不得，还是懒得扔？", "Which present from an ex do you still have? Sentimental, or just lazy?"],
    ["你收到过最暧昧的一份圣诞礼物是什么？谁送的？", "What's the flirtiest Christmas present you've ever been given, and who was it from?"],
  ]),
  ...night("xmas", 3, [
    ["你过过最放纵的一个平安夜是什么样的？", "What's the wildest Christmas Eve you've ever had?"],
    ["你送过或者收过最见不得人的圣诞礼物是什么？", "What's the naughtiest Christmas present you've ever given or been given?"],
    ["你今年做过的哪件事，最该让你上圣诞老人的淘气名单？", "What did you do this year that put you at the top of the naughty list?"],
    ["你有没有一边陪家里人吃圣诞大餐，一边偷偷给人发很撩的消息？", "Have you ever sat at Christmas dinner with your family while sending someone very flirty texts?"],
    ["你有没有收下过一份礼物，心里清楚对方想要的不只是一句谢谢？", "Have you ever accepted a present knowing they were hoping for more than a thank-you?"],
  ]),
  ...night("nye", 1, [
    ["过去这一年，你立的目标里，哪一个放弃得最快？", "Which of your goals from this past year did you give up on first?"],
    ["过去这一年，哪一天你最想原样再过一遍？", "Which day of this past year would you live all over again, exactly as it was?"],
    ["过去这一年，在座谁帮你最多？当面谢 TA 一句。", "Who here helped you the most this past year? Thank them now."],
    ["过去这一年，你花得最值的一笔钱买了什么？", "What was the best money you spent this past year?"],
    ["过去这一年，你明知道自己错了还嘴硬到底的是哪件事？", "What did you argue to the bitter end this past year, knowing full well you were wrong?"],
    ["一年以后再聚，你觉得在座谁的变化会最大？", "When we all meet again a year from now, who here will have changed the most?"],
    ["新的一年，你最想改掉自己哪个毛病？在座的人同意吗？", "Which bad habit are you dropping in the new year? Does everyone here agree that's the one?"],
    ["过去这一年，你偷偷为自己骄傲的一件事是什么？", "What did you do this past year that you're secretly proud of?"],
    ["过去这一年，你对谁说了最多次“下次一定”？", "Who heard “next time, I promise” from you the most this past year?"],
    ["如果过去这一年是一部电影，片名叫什么？你是主角吗？", "If this past year were a movie, what would it be called? And were you even the lead?"],
    ["新年的第一条消息，你发给谁？", "Who gets your very first text of the new year?"],
    ["过去这一年，谁的消息你到现在还没回？", "Whose message from this past year have you still not answered?"],
  ]),
  ...night("nye", 2, [
    ["过去这一年，让你心动过的有几个人？今晚在座有没有？", "How many people gave you butterflies this past year? Are any of them here tonight?"],
    ["跨年零点的时候你亲过谁？还是每次都在看别人亲？", "Who have you kissed at midnight on New Year's Eve? Or do you just watch everyone else?"],
    ["过去这一年，你最不该跟谁暧昧？", "Who should you never have flirted with this past year?"],
    ["新的一年，你打算跟谁彻底断干净？", "Who are you finally done with in the new year?"],
    ["过去这一年，你喜欢过谁，却一直没说出口？", "Who did you have feelings for this past year and never tell?"],
    ["跨年倒数的时候，你最想牵着在座谁的手？", "Whose hand here would you most want to be holding during the countdown?"],
    ["过去这一年，你为感情做过最傻的一件事是什么？", "What's the silliest thing you did for love this past year?"],
    ["现在的暧昧对象，你打算带进新的一年吗？有几个？", "Is whoever you're flirting with coming with you into the new year? And how many of them are there?"],
  ]),
  ...night("nye", 3, [
    ["过去这一年，你一共亲过几个人？只说数字。", "How many people did you kiss this past year? Just the number."],
    ["过去这一年，你做过最不想让在座的人知道的事是什么？", "What did you do this past year that you'd least like anyone here to know about?"],
    ["你最疯的一个跨年夜是怎么过的？第二天在哪儿醒的？", "What's the wildest New Year's Eve you've ever had, and where did you wake up?"],
    ["新的一年，你最想和在座谁发生点什么？", "Who here would you most like something to happen with in the new year?"],
    ["过去这一年，你说过最大的一个谎是什么？到现在还没被拆穿吗？", "What's the biggest lie you told this past year, and has anyone caught on yet?"],
  ]),
  ...night("cny", 1, [
    ["你小时候的压岁钱，最后都去哪儿了？", "Where did all your red envelope money end up when you were a kid?"],
    ["过年被亲戚问过最离谱的问题是什么？你怎么回的？", "What's the most outrageous thing a relative has asked you at New Year's, and what did you say?"],
    ["你收过最大的一个红包是谁给的？", "Who gave you the fattest red envelope you've ever had?"],
    ["年夜饭上，哪道菜一端上来，你就知道没人会动？", "Which dish at New Year's dinner does nobody ever touch?"],
    ["拜年的时候，你把谁的称呼叫错过？叫成了什么？", "Which relative have you greeted by the wrong name at New Year's? What did you call them?"],
    ["你打麻将或者打牌，输得最惨的一次是什么情况？", "What's the worst you've ever lost at mahjong or cards?"],
    ["今年过年，你最怕被问到哪个问题？", "Which question are you dreading this New Year's?"],
    ["离家在外过年，你最想家的是哪一刻？", "When have you missed home the most at New Year's?"],
    ["在座谁发红包最大方？谁最可能只发八毛八？", "Who here gives the fattest red envelopes, and who would send eighty-eight cents?"],
    ["你小时候过年闯过最大的祸是什么？", "What's the worst trouble you got into at New Year's as a kid?"],
    ["过年的哪个习俗，你到现在也没搞懂？", "Which New Year's tradition do you still not get?"],
    ["你发过或者收过最敷衍的一条拜年消息是什么？", "What's the laziest New Year's greeting you've ever sent or been sent?"],
  ]),
  ...night("cny", 2, [
    ["如果必须租在座一个人假扮对象，带回家过年，你租谁？", "If you had to hire someone here as your pretend date for New Year's with the family, who would it be?"],
    ["过年催婚，家里人对你说过最狠的一句话是什么？", "What's the harshest thing your family's ever said about you still being single?"],
    ["你带回家过年，后来又没成的，有几个？", "How many people have you brought home for New Year's that didn't work out?"],
    ["要给在座一个人发 520 的红包，你发给谁？", "You have to send someone here a $520 red envelope (in Chinese it sounds like “I love you”). Who gets it?"],
    ["前任给你发“新年快乐”，你会怎么回？", "An ex texts you “Happy New Year.” What do you text back?"],
    ["过年同学聚会，你最想见又最怕见的是哪个人？", "At a New Year's class reunion, who would you most want to see and most dread running into?"],
    ["你有没有瞒着家里人谈恋爱，过年差点说漏嘴？", "Have you ever been secretly dating someone and nearly let it slip at New Year's?"],
  ]),
  ...night("cny", 3, [
    ["过年回老家，你有没有偷偷去见过前任？后来呢？", "Have you ever snuck off to see an ex when you went home for New Year's? What happened?"],
    ["关于感情，你跟家里人撒过最大的谎是什么？", "What's the biggest lie you've ever told your family about your love life?"],
    ["你有没有带人回家过年，晚上差点被家里人撞见？", "Have you ever brought someone home for New Year's and nearly been walked in on at night?"],
    ["年夜饭桌上，你手机里的哪样东西最不能被全家人看到？", "What's the one thing on your phone your whole family must never see over New Year's dinner?"],
  ]),
];

const FESTIVE_DARES: Festive[] = [
  ...night("xmas", 1, [
    ["用手边的东西给左边的人做一顶圣诞帽，TA 戴到下一轮。", "Make a Santa hat for the person on your left out of whatever's in reach. They wear it until the next round."],
    ["把《铃儿响叮当》唱成一首伤心的歌，越惨越好。", "Sing “Jingle Bells” like your heart's just been broken. The sadder the better."],
    ["用圣诞老人的声音，宣布在座每个人今年乖不乖，理由要具体。", "In your best Santa voice, tell everyone here whether they've been good this year. Be specific."],
    ["你是一块姜饼人：在座每个人指一处，指到哪儿，哪儿就被吃掉了，不许再动，直到下一轮。", "You're a gingerbread man. Everyone points at one part of you: it's been eaten, so you can't move it until the next round."],
    ["给圣诞老人口述一封投诉信，投诉去年送错的礼物，三句话，要非常正式。", "Dictate a complaint letter to Santa about last year's present. Three sentences, very formal."],
    ["在手边找一样东西，当圣诞礼物送给对面的人，说出非 TA 不可的理由。", "Find something within reach and give it to the person across from you for Christmas. Explain why it had to be them."],
    ["不许出声，演圣诞老人从烟囱里往下挤，还卡住了。", "Without a sound, act out Santa squeezing down a chimney and getting stuck."],
    ["你是一串圣诞灯：大家拍一次手你就亮，再拍一次你就灭，直到下一轮。", "You're a string of Christmas lights. One clap and you're on, another clap and you're off, until the next round."],
    ["用 30 秒讲一个圣诞故事，主角是在座的一个人。", "Tell a Christmas story in 30 seconds. The hero is someone here."],
    ["你来当圣诞老人：右边的人许一个小愿望，你现在就想办法办到。", "You're Santa. The person on your right makes one small wish, and you find a way to make it happen right now."],
  ]),
  ...night("xmas", 2, [
    ["在头顶举一样东西当槲寄生，让旁边的人亲你一下，亲脸颊还是额头由 TA 挑。", "Hold something over your head as mistletoe. The person next to you gives you a kiss, cheek or forehead, their pick."],
    ["在左边的人耳边，用气声念你的圣诞愿望清单：三样东西，最后一样必须跟 TA 有关。", "Whisper your Christmas wish list in the ear of the person on your left. Three things, and the last one has to involve them."],
    ["给对面的人系一个蝴蝶结（纸巾、充电线都行），宣布 TA 是你今年的圣诞礼物。", "Tie a bow on the person across from you (a napkin, a charging cable, anything) and announce they're your Christmas present this year."],
    ["用最撩的声音，对着左边的人唱两句圣诞歌。", "Sing two lines of a Christmas song to the person on your left, as seductively as you can."],
    ["和旁边的人从房间两头跑向对方，演圣诞电影里的机场重逢，最后抱 10 秒。", "You and the person next to you run to each other from opposite ends of the room, like the airport scene in every Christmas movie, and finish with a 10-second hug."],
    ["录一条最撩的“圣诞快乐”语音，放给大家听，大家投票要不要发给你的暧昧对象。", "Record your flirtiest “Merry Christmas” as a voice message, play it for everyone, and let them vote on whether it goes to whoever you've been flirting with."],
    ["和对面的人额头贴着额头，一起把《铃儿响叮当》唱完一遍，谁都不许笑场。", "Forehead to forehead with the person across from you, sing “Jingle Bells” all the way through together. No cracking up."],
    ["像拆礼物一样，慢慢帮旁边的人脱掉外套（没穿就摘一样配饰），只拆这一件。", "Unwrap the person next to you like a present: slowly take off their jacket (or one accessory, if there's no jacket). Just that one thing."],
    ["和对面的人摆一张圣诞贺卡上的情侣照，越肉麻越好，定住 10 秒。", "Pose with the person across from you for the cheesiest couple's Christmas card ever. Hold it for 10 seconds."],
  ]),
  ...night("xmas", 3, [
    ["你来当槲寄生：站到左边两个人中间举起手，他们俩亲一下脸颊。有一个不愿意，你认罚。", "You're the mistletoe. Stand between the two people on your left and raise your hand: they kiss on the cheek. If either would rather not, you take the penalty."],
    ["让左边的人在你手腕上系一个蝴蝶结，像领走礼物一样，牵着你绕房间走一圈。", "Let the person on your left tie a bow around your wrist and lead you once around the room like a present they've just picked up."],
    ["旁边的人是你的圣诞树：TA 指三个地方（只许指脸、手和肩膀），你每处挂一样小东西，再亲一下。", "The person next to you is your Christmas tree. They point to three spots (face, hands or shoulders only); you hang something small on each and give it a kiss."],
    ["看着左边的人的眼睛，用最撩的声音坦白你今年不乖的三件事，说一件就靠近一点。", "Look the person on your left in the eye and confess three ways you've been naughty this year in your most seductive voice, leaning in closer each time."],
  ]),
  ...night("nye", 1, [
    ["带着大家倒数十秒，喊完送上一句最夸张的新年祝福。", "Lead everyone in a ten-second countdown, then give the most over-the-top New Year's wish you can."],
    ["你是跨年晚会的主持人，隆重介绍在座每个人出场。", "You're hosting the New Year's Eve gala. Introduce everyone here like a superstar."],
    ["给在座每个人颁一个年度大奖，奖名现编。", "Give everyone here an award for the past year. Make the titles up on the spot."],
    ["用 30 秒演完你过去的一整年。", "Act out your entire past year in 30 seconds."],
    ["你就是“新的一年”，刚推门进来：做个自我介绍，再向大家保证一件事。", "You're the new year, and you've just walked in. Introduce yourself and make everyone one promise."],
    ["把你过去这一年最爱说的口头禅，用五种语气各说一遍，再宣布新的一年戒掉它。", "Say your catchphrase from this past year in five different tones, then swear you're giving it up in the new year."],
    ["给一年后的自己录一段 20 秒的语音，存在自己手机里。", "Record a 20-second voice note to yourself a year from now. Keep it on your phone."],
    ["给家里人发一条语音，用三种语言说“新年快乐”。", "Send a family member a voice message saying “Happy New Year” in three languages."],
    ["演一遍：你在雨里等了一晚上烟花，结果一朵都没放。", "Act it out: you waited all night in the rain for the fireworks, and not a single one went off."],
    ["跳一段舞，把过去一年的霉运全抖掉，抖到大家说“干净了”为止。", "Dance off all of this past year's bad luck until everyone agrees you're clean."],
    ["倒着走一圈，给过去这一年倒带，边走边喊出三件发生过的事。", "Walk a lap backwards to rewind the past year, calling out three things that happened."],
    ["和对面的人用 30 秒商量好一件新的一年要一起做的事，今晚就把日子定下来。", "You and the person across from you have 30 seconds to agree on one thing you'll do together in the new year. Pick the date tonight."],
  ]),
  ...night("nye", 2, [
    ["和旁边的人一起倒数十秒，数到零，亲一下 TA 的脸颊。", "Count down ten seconds with the person next to you and kiss them on the cheek at zero."],
    ["对着左边的人来一段跨年表白，开头必须是“新的一年，我想和你”。", "Give the person on your left a midnight confession. It has to start with “In the new year, you and I…”"],
    ["和对面的人碰杯喝一口，各说一句憋了一整年的话。", "Clink glasses with the person across from you, take a sip, and each say something you've been holding in all year.", { zh: "和对面的人击个掌，各说一句憋了一整年的话。", en: "High-five the person across from you and each say something you've been holding in all year." }],
    ["和旁边的人演偶像剧里的跨年表白，台词越俗越好，大家负责配烟花的声音。", "You and the person next to you play the New Year's Eve confession from a K-drama, as corny as you can. Everyone else does the fireworks."],
    ["用最撩的声音从五倒数到一，每个数字看着一个不同的人。", "Count down from five in your most seductive voice, looking at a different person for each number."],
    ["和左边的人拍一张跨年情侣照，大家打分，不到八分就重拍。", "Take a New Year's couple photo with the person on your left. Everyone scores it; anything under eight, do it again."],
    ["对面的人替你定一条新的一年的恋爱规矩，你举手发誓，念三遍。", "The person across from you writes your dating rule for the new year. Raise your hand and swear it three times."],
  ]),
  ...night("nye", 3, [
    ["和对面的人一起倒数十秒，每数一下就靠近一点，数到零亲不亲由 TA 决定。", "Count down ten seconds with the person across from you, leaning closer with every number. At zero, they decide whether there's a kiss."],
    ["让左边的人用嘴叼着笔，在你手背上写下新的一年是哪年，留到游戏结束。", "The person on your left holds a pen in their mouth and writes the new year on the back of your hand. It stays on till the game ends."],
    ["抱住旁边的人，把过去这一年想谢 TA 的话说到 TA 起鸡皮疙瘩，说不出来就认罚。", "Hold the person next to you and thank them for this past year until they get goosebumps. Run out of words and take the penalty."],
    ["和对面的人额头贴着额头闭上眼，数到三，同时说出新的一年最想一起去的地方，对不上你认罚。", "Forehead to forehead with the person across from you, eyes closed, count to three and both say where you'd run off to together in the new year. If you don't match, take the penalty."],
  ]),
  ...night("cny", 1, [
    ["用“恭喜发财，红包拿来”开头，现编一段四句的顺口溜给大家拜年。", "Make up a four-line rhyme to wish everyone a happy New Year. It has to start with “Gong xi fa cai!”"],
    ["和右边的人演 30 秒年夜饭抢着买单，谁都不许让。", "You and the person on your right act out 30 seconds of fighting over the bill at New Year's dinner. Nobody gives in."],
    ["你是一挂鞭炮：大家喊“点火”，你就从头噼里啪啦响到尾，最后一声要最响。", "You're a string of firecrackers. When everyone shouts “Light it!”, go off from one end to the other, and make the last bang the biggest."],
    ["把对面的人当成家里最难讨好的长辈，给 TA 拜年，拜到 TA 愿意掏红包为止。", "Wish the person across from you a happy New Year like they're the family's hardest relative to please, until they'd hand over a red envelope."],
    ["只用两只手，像做手影一样比出一个生肖，比到大家猜中为止。", "Using just your two hands, like a shadow puppet, make a zodiac animal until everyone guesses it."],
    ["给家里长辈发一条语音拜年，用你最地道的家乡话。", "Send an older relative a voice message wishing them a happy New Year, in your family's own dialect or accent."],
    ["你是财神：绕场一圈，给每个人送一样不一样的财运。", "You're the God of Wealth. Go around and hand everyone a different kind of fortune."],
    ["左边的人扮过年来串门的亲戚，问你三个问题；你得笑着躲过去，一个都不许正面回答。", "The person on your left is the nosy auntie at New Year's with three questions for you. Smile and dodge every one. No straight answers."],
    ["不许说话，用动作给左边的人拜年，演到 TA 猜出你在祝 TA 什么。", "No talking: act out a New Year's wish for the person on your left until they guess what it is."],
    ["假装在包饺子，边包边讲解，像在上美食节目。", "Mime folding dumplings and explain every step like you're on a cooking show."],
    ["用 20 秒夸对面的人，每一句都要带一个“福”字。", "Compliment the person across from you for 20 seconds. Every line has to have the word “lucky” in it."],
  ]),
  ...night("cny", 2, [
    ["和旁边的人扮新婚小两口第一次回家拜年，对面的人演家长。", "You and the person next to you are newlyweds, home for your first New Year's. The person across from you plays the parents."],
    ["用纸巾给左边的人包一个“红包”，里面写一张兑换券，TA 今晚随时能用。", "Make the person on your left a “red envelope” out of a napkin, with a coupon written inside. They can cash it in any time tonight."],
    ["对旁边的人说三句吉祥话，每一句都要撩。", "Give the person next to you three New Year's wishes, every one of them a pickup line."],
    ["牵着旁边的人的手，绕桌子一圈给大家拜年，像一对。", "Hold hands with the person next to you and go around the table wishing everyone a happy New Year, like a couple."],
    ["和对面的人干一杯，各说一句最肉麻的祝酒词。", "Drink a toast with the person across from you, each with the cheesiest line you can come up with.", { zh: "和对面的人握个手，各说一句最肉麻的新年祝福。", en: "Shake hands with the person across from you and each give the cheesiest New Year's wish you can." }],
    ["给左边的人现编一副春联，夸 TA 的魅力，上联下联都要念出来，横批大家定。", "Make up a New Year's couplet about how irresistible the person on your left is. Read out both lines; everyone else picks the title that goes on top."],
    ["和对面的人演一场过年相亲，30 秒，演完大家投票成没成。", "You and the person across from you are on a New Year's blind date your families set up. 30 seconds, then everyone votes on whether it's a match."],
  ]),
  ...night("cny", 3, [
    ["让对面的人用口红（没有就用笔）在你额头点一个红点，再亲一下讨个吉利，亲哪儿由 TA 挑：脸颊、额头或者手背。", "The person across from you dots your forehead with lipstick (or a pen) for luck, then seals it with a kiss wherever they like: cheek, forehead or the back of your hand."],
    ["抱着左边的人一起“守岁”，抱到下一次有人认罚，TA 随时可以松手。", "Hold the person on your left and see the old year out together, until the next time somebody takes a penalty. They can let go whenever they like."],
    ["对面的人就是你的红包：慢慢翻 TA 的外套口袋，摸出一样东西，猜它的来历，猜错认罚。", "The person across from you is your red envelope. Slowly go through their jacket pockets, pull out one thing and guess the story behind it. Guess wrong and take the penalty."],
  ]),
];

const FESTIVE_SECRETS: Festive[] = [
  ...night("xmas", 1, [
    ["在座谁最可能把你送的礼物转手送人？", "Who here is most likely to regift whatever you give them?"],
    ["在座谁今年肯定在圣诞老人的淘气名单上？", "Who here is definitely on Santa's naughty list this year?"],
    ["在座谁最可能等不到圣诞节，就把礼物偷偷拆了？", "Who here could never wait until Christmas to open their presents?"],
    ["在座谁最可能 Boxing Day 天没亮就去排队？", "Who here is most likely to be lining up before dawn on Boxing Day?"],
    ["在座谁最可能平安夜才开始买礼物？", "Who here is most likely to start shopping on Christmas Eve?"],
    ["在座谁最可能把圣诞歌从十一月放到一月？", "Who here plays Christmas songs from November till January?"],
  ]),
  ...night("xmas", 2, [
    ["在座你最想和谁一起被大雪困在小木屋里？", "Who here would you most like to be snowed in at a cabin with?"],
    ["在座谁最可能在公司圣诞派对上闹出绯闻？", "Who here is most likely to be the talk of the office after the Christmas party?"],
    ["在座谁今年的圣诞礼物，最可能有一份是暧昧对象送的？", "Who here most likely got a present from someone they're not officially dating?"],
    ["站在槲寄生下面，在座谁来亲你，你不会躲？", "You're caught under the mistletoe. Whose kiss here would you not dodge?"],
  ]),
  ...night("xmas", 3, [
    ["在座谁是你最想亲手拆开的礼物？", "Who here is the present you'd most like to unwrap?"],
    ["在座谁收到过最见不得人的圣诞礼物？猜的也算。", "Who here has been given the naughtiest Christmas present? A guess counts."],
  ]),
  ...night("nye", 1, [
    ["在座谁的新年目标最可能撑不过一个星期？", "Whose New Year's resolution here won't last a week?"],
    ["在座谁最可能还没到跨年零点就睡着了？", "Who here is most likely to be asleep before midnight on New Year's Eve?"],
    ["在座谁过去这一年变化最大？", "Who here has changed the most this past year?"],
    ["在座谁新的一年最可能发财？", "Who here is most likely to get rich in the new year?"],
    ["在座谁最可能一月办健身卡，二月就不去了？", "Who here will join a gym in January and quit by February?"],
    ["在座你最想和谁再一起跨一次年？", "Who here would you most like to see in another new year with?"],
  ]),
  ...night("nye", 2, [
    ["在座谁新的一年最可能脱单？", "Who here is most likely to find someone in the new year?"],
    ["在座谁最可能在跨年零点亲错人？", "Who here is most likely to kiss the wrong person at midnight?"],
    ["在座谁过去这一年桃花最旺？", "Who here had the busiest love life this past year?"],
    ["在座谁的新年第一条消息，最可能是发给前任的？", "Whose first text of the new year is most likely to go to an ex?"],
  ]),
  ...night("nye", 3, [
    ["在座谁，你想在新的一年里跟 TA 不只做朋友？", "Who here would you like to be more than friends with in the new year?"],
    ["在座谁过去这一年藏的秘密最多？", "Who here is hiding the most from this past year?"],
  ]),
  ...night("cny", 1, [
    ["在座谁最可能一天就把压岁钱花光？", "Who here would blow all their red envelope money in a single day?"],
    ["在座谁打麻将最会装？", "Who here has the best poker face at mahjong?"],
    ["在座谁最可能年夜饭吃到偷偷解扣子？", "Who here is most likely to secretly undo a button at New Year's dinner?"],
    ["在座谁最可能抢红包抢到手机没电？", "Who here would drain their phone grabbing red envelopes in the group chat?"],
    ["在座谁以后最可能变成催婚的长辈？", "Who here will grow into the auntie asking “So when are you getting married?”"],
  ]),
  ...night("cny", 2, [
    ["在座谁最可能收到暧昧对象发来的 520 红包？", "Who here is most likely to get a $520 red envelope (it sounds like “I love you”) from someone they're flirting with?"],
    ["在座谁在长辈面前最乖，谈起恋爱来最野？", "Who here is every auntie's favourite, and secretly the wildest in love?"],
    ["在座谁最可能过年回家，偷偷跑去见前任？", "Who here is most likely to sneak off and see an ex at New Year's?"],
  ]),
  ...night("cny", 3, [["在座你最想单独给谁拜年？", "Who here would you most like to wish a happy New Year in private?"]]),
];

export type CardKind = "truth" | "dare" | "secret";
export type Card = Prompt & { season?: Season };

const DECK: Record<CardKind, Card[]> = { truth: TRUTHS, dare: DARES, secret: SECRETS };
export const FESTIVE: Record<CardKind, readonly (Prompt & { season: Season })[]> = { truth: FESTIVE_TRUTHS, dare: FESTIVE_DARES, secret: FESTIVE_SECRETS };
/** The festive ones' places start here, out of the deck's way: a game under way keeps its cards as places, and the deck still grows. */
const FEASTS_FROM = 1000;

/** The card at this place in its kind's list: how a game keeps a card, and a pile the cards to come. */
export const cardAt = (kind: CardKind, at: number): Card | undefined => (at < FEASTS_FROM ? DECK[kind][at] : FESTIVE[kind][at - FEASTS_FROM]);

/** The places of the cards a table may be dealt at this heat, on this night. */
export const placesOf = (kind: CardKind, heat: Heat, season: Season | undefined): number[] => [
  ...DECK[kind].flatMap((c, i) => (c.heat === heat ? [i] : [])),
  ...FESTIVE[kind].flatMap((c, i) => (c.heat === heat && c.season === season ? [FEASTS_FROM + i] : [])),
];

/** Whether a card kept in a pile is still one to deal: of its heat, and of tonight if it's a feast's (a pile outlives the feast, and a new version). */
export const dealsNow = (card: Card | undefined, heat: Heat, season: Season | undefined): card is Card => card?.heat === heat && (!card.season || card.season === season);

/**
 * A shuffled pile, dealt from its end, with the night's own cards spread through it: the very first one,
 * and then one in three while they last. A pile without any stays as it is.
 */
export function woven<X>(pile: X[], ofTonight: (x: X) => boolean): X[] {
  const tonight = pile.filter(ofTonight);
  if (!tonight.length) return pile;
  const rest = pile.filter((x) => !ofTonight(x));
  const out: X[] = [];
  while (tonight.length || rest.length) out.push(...[tonight.pop(), rest.pop(), rest.pop()].filter((x) => x !== undefined));
  return out.reverse();
}
