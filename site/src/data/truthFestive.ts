import type { T } from "../i18n";
import type { Season } from "../shared/season";
import { DARES, SECRETS, TRUTHS, type Heat, type Prompt } from "./truthDare";
import { GUEST_DARES, type Guest, type GuestCard } from "./truthGuests";
import { WORLD_DARES, WORLD_SECRETS, WORLD_TRUTHS, type From, type WorldCard } from "./truthWorld";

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
    ["你收到过最离谱的圣诞礼物是什么？后来它去哪了？", "What's the strangest Christmas present you've ever received? Where is it now?"],
    ["你有没有把别人送的礼物又转手送了出去？送给了谁？", "Have you ever given away a present that someone gave you? Who got it?"],
    ["圣诞老人的两张名单，你今年在“乖”的那张，还是“淘气”的那张？凭什么？", "Santa has a nice list and a naughty list. Which one are you on this year? Why?"],
    ["今年给谁挑礼物最让你头疼？", "Who was the hardest person to buy a present for this year?"],
    ["收到不喜欢的礼物，你会怎么说？原话来一句。", "What do you say when you get a present you don't like? Say your exact words."],
    ["在座谁送礼物最用心？谁的最像路上随手买的？", "Who here puts the most thought into presents? Whose presents look like they were bought on the way here?"],
    ["Boxing Day 打折，你买过最后悔的东西是什么？", "What did you buy in a Boxing Day sale that you regret the most?"],
    ["你今年最想收到在座谁送的礼物？想要什么？", "Who here do you most want a present from this year? What do you want it to be?"],
    ["你过过最惨的一个圣诞节是什么样的？", "What was your worst Christmas like?"],
    ["圣诞大餐里，哪样东西你每年都在假装爱吃？", "Which Christmas dish do you pretend to like every year?"],
    ["去 VanDusen 花园看圣诞灯，只能带在座一个人，你带谁？", "You can take only one person here to see the Christmas lights at VanDusen Garden. Who do you take?"],
    ["你有没有偷偷拆开礼物看过，再原样包回去？", "Have you ever secretly opened a present, looked inside, and wrapped it up again?"],
  ]),
  ...night("xmas", 2, [
    ["你有没有在公司的圣诞派对上跟人暧昧过？", "Have you ever flirted with someone at a work Christmas party?"],
    ["圣诞节那天，你有没有没忍住，给前任发过消息？", "Have you ever texted an ex on Christmas Day because you couldn't stop yourself?"],
    ["你有没有赶在圣诞节前跟人分手？是不是为了省一份礼物？", "Have you ever broken up with someone just before Christmas? Was it to save money on a present?"],
    ["如果圣诞老人能把在座一个人包成礼物，放到你床头，你要谁？", "If Santa could wrap up one person here and leave them by your bed, who would you want?"],
    ["送过前任最贵的圣诞礼物是什么？现在想想亏不亏？", "What's the most expensive Christmas present you ever gave an ex? Was it worth it?"],
    ["你有没有只是不想一个人过圣诞，就跟谁谈过一阵恋爱？", "Have you ever dated someone just because you didn't want to be alone at Christmas?"],
    ["前任送的礼物，你现在还留着哪一件？舍不得，还是懒得扔？", "Which present from an ex do you still have? Do you love it, or are you too lazy to throw it away?"],
    ["你收到过最暧昧的一份圣诞礼物是什么？谁送的？", "What's the flirtiest Christmas present you've ever received? Who gave it to you?"],
  ]),
  ...night("xmas", 3, [
    ["你过过最放纵的一个平安夜是什么样的？", "What was your wildest Christmas Eve like?"],
    ["你送过或者收过最见不得人的圣诞礼物是什么？", "What's the naughtiest Christmas present you've ever given or received?"],
    ["你今年做过的哪件事，最该让你上圣诞老人的淘气名单？", "What did you do this year that should put you on Santa's naughty list?"],
    ["你有没有一边陪家里人吃圣诞大餐，一边偷偷给人发很撩的消息？", "Have you ever sent someone very flirty texts in secret while eating Christmas dinner with your family?"],
    ["你有没有收下过一份礼物，心里清楚对方想要的不只是一句谢谢？", "Have you ever accepted a present when you knew the person wanted more than a thank-you?"],
  ]),
  ...night("nye", 1, [
    ["过去这一年，你立的目标里，哪一个放弃得最快？", "Which of your goals for the past year did you give up on first?"],
    ["过去这一年，哪一天你最想原样再过一遍？", "Which day of the past year would you most like to live again, exactly as it was?"],
    ["过去这一年，在座谁帮你最多？当面谢 TA 一句。", "Who here helped you the most in the past year? Say thank you to them now."],
    ["过去这一年，你花得最值的一笔钱买了什么？", "What was the best thing you spent money on in the past year?"],
    ["过去这一年，你明知道自己错了还嘴硬到底的是哪件事？", "In the past year, what did you keep arguing about even though you knew you were wrong?"],
    ["一年以后再聚，你觉得在座谁的变化会最大？", "When we all meet again in one year, who here will have changed the most?"],
    ["新的一年，你最想改掉自己哪个毛病？在座的人同意吗？", "Which bad habit do you most want to stop in the new year? Does everyone here agree?"],
    ["过去这一年，你偷偷为自己骄傲的一件事是什么？", "What did you do in the past year that you're secretly proud of?"],
    ["过去这一年，你对谁说了最多次“下次一定”？", "Who did you say “next time, I promise” to the most in the past year?"],
    ["如果过去这一年是一部电影，片名叫什么？你是主角吗？", "If the past year were a movie, what would it be called? Are you the main character?"],
    ["新年的第一条消息，你发给谁？", "Who will get your first text of the new year?"],
    ["过去这一年，谁的消息你到现在还没回？", "Whose message from the past year have you still not answered?"],
  ]),
  ...night("nye", 2, [
    ["过去这一年，让你心动过的有几个人？今晚在座有没有？", "How many people made your heart beat faster in the past year? Is one of them here tonight?"],
    ["跨年零点的时候你亲过谁？还是每次都在看别人亲？", "Who have you kissed at midnight on New Year's Eve? Or do you always watch other people kiss?"],
    ["过去这一年，你最不该跟谁暧昧？", "Who should you never have flirted with in the past year?"],
    ["新的一年，你打算跟谁彻底断干净？", "Who will you stop talking to for good in the new year?"],
    ["过去这一年，你喜欢过谁，却一直没说出口？", "Who did you like in the past year but never tell?"],
    ["跨年倒数的时候，你最想牵着在座谁的手？", "Whose hand here do you most want to hold during the New Year's countdown?"],
    ["过去这一年，你为感情做过最傻的一件事是什么？", "What's the silliest thing you did for love in the past year?"],
    ["现在的暧昧对象，你打算带进新的一年吗？有几个？", "Will you take the person you're flirting with into the new year? How many of them are there?"],
  ]),
  ...night("nye", 3, [
    ["过去这一年，你一共亲过几个人？只说数字。", "How many people did you kiss in the past year? Just say the number."],
    ["过去这一年，你做过最不想让在座的人知道的事是什么？", "What did you do in the past year that you least want the people here to know about?"],
    ["你最疯的一个跨年夜是怎么过的？第二天在哪儿醒的？", "What was your craziest New Year's Eve like? Where did you wake up the next day?"],
    ["新的一年，你最想和在座谁发生点什么？", "Who here do you most want something to happen with in the new year?"],
    ["过去这一年，你说过最大的一个谎是什么？到现在还没被拆穿吗？", "What's the biggest lie you told in the past year? Has anyone found out yet?"],
  ]),
  ...night("cny", 1, [
    ["你小时候的压岁钱，最后都去哪儿了？", "Where did all your red envelope money go when you were little?"],
    ["过年被亲戚问过最离谱的问题是什么？你怎么回的？", "What's the craziest question a relative has asked you at Lunar New Year? What did you say?"],
    ["你收过最大的一个红包是谁给的？", "Who gave you the biggest red envelope you've ever received?"],
    ["年夜饭上，哪道菜一端上来，你就知道没人会动？", "At Lunar New Year's dinner, which dish does nobody ever eat?"],
    ["拜年的时候，你把谁的称呼叫错过？叫成了什么？", "Which relative have you called by the wrong name at Lunar New Year? What did you call them?"],
    ["你打麻将或者打牌，输得最惨的一次是什么情况？", "What was your worst loss at mahjong or cards? What happened?"],
    ["今年过年，你最怕被问到哪个问题？", "Which question are you most afraid of this Lunar New Year?"],
    ["离家在外过年，你最想家的是哪一刻？", "When you spent Lunar New Year away from home, when did you miss home the most?"],
    ["在座谁发红包最大方？谁最可能只发八毛八？", "Who here gives the biggest red envelopes? Who is most likely to give only 88 cents?"],
    ["你小时候过年闯过最大的祸是什么？", "What's the worst trouble you got into at Lunar New Year when you were little?"],
    ["过年的哪个习俗，你到现在也没搞懂？", "Which Lunar New Year tradition do you still not understand?"],
    ["你发过或者收过最敷衍的一条拜年消息是什么？", "What's the laziest Lunar New Year message you've ever sent or received?"],
  ]),
  ...night("cny", 2, [
    ["如果必须租在座一个人假扮对象，带回家过年，你租谁？", "You have to hire someone here to be your fake partner at home for Lunar New Year. Who do you pick?"],
    ["过年催婚，家里人对你说过最狠的一句话是什么？", "What's the meanest thing your family has said to you at Lunar New Year about not being married?"],
    ["你带回家过年，后来又没成的，有几个？", "How many people have you brought home for Lunar New Year and then broken up with?"],
    ["要给在座一个人发 520 的红包，你发给谁？", "You have to send one person here a red envelope of $520. In Chinese, 520 sounds like “I love you.” Who gets it?"],
    ["前任给你发“新年快乐”，你会怎么回？", "Your ex texts you “Happy New Year.” What do you text back?"],
    ["过年同学聚会，你最想见又最怕见的是哪个人？", "At a class reunion during Lunar New Year, who do you most want to see but also most fear seeing?"],
    ["你有没有瞒着家里人谈恋爱，过年差点说漏嘴？", "Have you ever hidden a relationship from your family and almost told them by accident at Lunar New Year?"],
  ]),
  ...night("cny", 3, [
    ["过年回老家，你有没有偷偷去见过前任？后来呢？", "When you went home for Lunar New Year, did you ever secretly meet an ex? What happened after that?"],
    ["关于感情，你跟家里人撒过最大的谎是什么？", "What's the biggest lie you've ever told your family about your love life?"],
    ["你有没有带人回家过年，晚上差点被家里人撞见？", "Have you ever brought someone home for Lunar New Year and almost been caught with them at night?"],
    ["年夜饭桌上，你手机里的哪样东西最不能被全家人看到？", "At Lunar New Year's dinner, what on your phone must your family never see?"],
  ]),
];

const FESTIVE_DARES: Festive[] = [
  ...night("xmas", 1, [
    ["用手边的东西给左边的人做一顶圣诞帽，TA 戴到下一轮。", "Use things near you to make a Santa hat for the person on your left. They wear it until the next round."],
    ["把《铃儿响叮当》唱成一首伤心的歌，越惨越好。", "Sing “Jingle Bells” like a sad song. The sadder, the better."],
    ["用圣诞老人的声音，宣布在座每个人今年乖不乖，理由要具体。", "Use Santa's voice. Tell each person here if they were good this year, and say exactly why."],
    ["你是一块姜饼人：在座每个人指一处，指到哪儿，哪儿就被吃掉了，不许再动，直到下一轮。", "You are a gingerbread man. Each person here points to one part of you. That part has been eaten, so you can't move it until the next round."],
    ["给圣诞老人口述一封投诉信，投诉去年送错的礼物，三句话，要非常正式。", "Last year Santa gave you the wrong present. Complain to him in three very formal sentences."],
    ["在手边找一样东西，当圣诞礼物送给对面的人，说出非 TA 不可的理由。", "Find something near you and give it to the person across from you as a Christmas present. Explain why it has to be theirs."],
    ["不许出声，演圣诞老人从烟囱里往下挤，还卡住了。", "Without making a sound, act like Santa going down a chimney and getting stuck."],
    ["你是一串圣诞灯：大家拍一次手你就亮，再拍一次你就灭，直到下一轮。", "You are a string of Christmas lights. When everyone claps once, you turn on. When they clap again, you turn off. Do this until the next round."],
    ["用 30 秒讲一个圣诞故事，主角是在座的一个人。", "Tell a Christmas story in 30 seconds. The main character is someone here."],
    ["你来当圣诞老人：右边的人许一个小愿望，你现在就想办法办到。", "You are Santa. The person on your right makes one small wish. Find a way to make it come true right now."],
  ]),
  ...night("xmas", 2, [
    ["在头顶举一样东西当槲寄生，让旁边的人亲你一下，亲脸颊还是额头由 TA 挑。", "Hold something over your head like mistletoe. The person next to you kisses you on the cheek or the forehead. They choose which."],
    ["在左边的人耳边，用气声念你的圣诞愿望清单：三样东西，最后一样必须跟 TA 有关。", "Whisper your Christmas wish list in the ear of the person on your left. Say three things. The last one must be about them."],
    ["给对面的人系一个蝴蝶结（纸巾、充电线都行），宣布 TA 是你今年的圣诞礼物。", "Tie a bow on the person across from you. A napkin or a charging cable is fine. Then tell everyone they are your Christmas present this year."],
    ["用最撩的声音，对着左边的人唱两句圣诞歌。", "Sing two lines of a Christmas song to the person on your left in your sexiest voice."],
    ["和旁边的人从房间两头跑向对方，演圣诞电影里的机场重逢，最后抱 10 秒。", "You and the person next to you run to each other from opposite sides of the room, like an airport scene in a Christmas movie. End with a 10-second hug."],
    ["录一条最撩的“圣诞快乐”语音，放给大家听，大家投票要不要发给你的暧昧对象。", "Record a voice message saying “Merry Christmas” in your sexiest voice and play it for everyone. They vote on whether you send it to the person you've been flirting with."],
    ["和对面的人额头贴着额头，一起把《铃儿响叮当》唱完一遍，谁都不许笑场。", "Put your forehead against the forehead of the person across from you. Sing all of “Jingle Bells” together. Nobody can laugh."],
    ["像拆礼物一样，慢慢帮旁边的人脱掉外套（没穿就摘一样配饰），只拆这一件。", "Open the person next to you like a present. Slowly help them take off their jacket, or one accessory if they have no jacket. Only that one thing."],
    ["和对面的人摆一张圣诞贺卡上的情侣照，越肉麻越好，定住 10 秒。", "Pose with the person across from you like a couple on a Christmas card. Make it as cheesy as you can. Hold it for 10 seconds."],
  ]),
  ...night("xmas", 3, [
    ["你来当槲寄生：站到左边两个人中间举起手，他们俩亲一下脸颊。有一个不愿意，你认罚。", "You are the mistletoe. Stand between the two people on your left and raise your hand. They kiss each other on the cheek. If one of them says no, take the penalty."],
    ["让左边的人在你手腕上系一个蝴蝶结，像领走礼物一样，牵着你绕房间走一圈。", "The person on your left ties a bow around your wrist. Then they lead you around the room once, like a present they just picked up."],
    ["旁边的人是你的圣诞树：TA 指三个地方（只许指脸、手和肩膀），你每处挂一样小东西，再亲一下。", "The person next to you is your Christmas tree. They point to three places: only the face, hands or shoulders. Hang something small on each place, then kiss it."],
    ["看着左边的人的眼睛，用最撩的声音坦白你今年不乖的三件事，说一件就靠近一点。", "Look into the eyes of the person on your left. In your sexiest voice, tell them three naughty things you did this year. Move closer each time."],
  ]),
  ...night("nye", 1, [
    ["带着大家倒数十秒，喊完送上一句最夸张的新年祝福。", "Lead everyone in a ten-second countdown. Then make the biggest New Year's wish you can for everyone."],
    ["你是跨年晚会的主持人，隆重介绍在座每个人出场。", "You are the host of a big New Year's Eve show. Introduce each person here like a star."],
    ["给在座每个人颁一个年度大奖，奖名现编。", "Give each person here an award for the past year. Make up the names of the awards."],
    ["用 30 秒演完你过去的一整年。", "Act out your whole past year in 30 seconds."],
    ["你就是“新的一年”，刚推门进来：做个自我介绍，再向大家保证一件事。", "You are the new year, and you just walked in the door. Introduce yourself, then promise everyone one thing."],
    ["把你过去这一年最爱说的口头禅，用五种语气各说一遍，再宣布新的一年戒掉它。", "What phrase did you say the most in the past year? Say it in five different tones of voice. Then promise to stop saying it in the new year."],
    ["给一年后的自己录一段 20 秒的语音，存在自己手机里。", "Record a 20-second voice message to yourself one year from now. Save it on your phone."],
    ["给家里人发一条语音，用三种语言说“新年快乐”。", "Send a voice message to someone in your family. Say “Happy New Year” in three languages."],
    ["演一遍：你在雨里等了一晚上烟花，结果一朵都没放。", "Act this out: you waited in the rain all night for the fireworks, but there were none."],
    ["跳一段舞，把过去一年的霉运全抖掉，抖到大家说“干净了”为止。", "Dance to shake off all your bad luck from the past year. Keep going until everyone says “You're clean!”"],
    ["倒着走一圈，给过去这一年倒带，边走边喊出三件发生过的事。", "Walk around the room backwards to rewind the past year. Shout out three things that happened."],
    ["和对面的人用 30 秒商量好一件新的一年要一起做的事，今晚就把日子定下来。", "You and the person across from you have 30 seconds to agree on one thing to do together in the new year. Choose the date tonight."],
  ]),
  ...night("nye", 2, [
    ["和旁边的人一起倒数十秒，数到零，亲一下 TA 的脸颊。", "Count down ten seconds with the person next to you. At zero, kiss them on the cheek."],
    ["对着左边的人来一段跨年表白，开头必须是“新的一年，我想和你”。", "It's midnight on New Year's Eve. Tell the person on your left how you feel about them. You must start with “In the new year, you and I…”"],
    ["和对面的人碰杯喝一口，各说一句憋了一整年的话。", "Touch glasses with the person across from you and take a sip. Then you both say something you've kept inside all year.", { zh: "和对面的人击个掌，各说一句憋了一整年的话。", en: "High-five the person across from you and each say something you've been holding in all year." }],
    ["和旁边的人演偶像剧里的跨年表白，台词越俗越好，大家负责配烟花的声音。", "With the person next to you, act out a New Year's Eve love scene from a TV drama. Make it as cheesy as you can. Everyone else makes the sound of the fireworks."],
    ["用最撩的声音从五倒数到一，每个数字看着一个不同的人。", "Count down from five to one in your sexiest voice. Look at a different person for each number."],
    ["和左边的人拍一张跨年情侣照，大家打分，不到八分就重拍。", "Take a New Year's couple photo with the person on your left. Everyone gives it a score out of ten. If it gets less than eight, take it again."],
    ["对面的人替你定一条新的一年的恋爱规矩，你举手发誓，念三遍。", "The person across from you makes one dating rule for you for the new year. Raise your hand and promise to keep it. Say it three times."],
  ]),
  ...night("nye", 3, [
    ["和对面的人一起倒数十秒，每数一下就靠近一点，数到零亲不亲由 TA 决定。", "Count down ten seconds with the person across from you. Move closer with each number. At zero, they decide if you kiss."],
    ["让左边的人用嘴叼着笔，在你手背上写下新的一年是哪年，留到游戏结束。", "The person on your left holds a pen in their mouth and writes the number of the new year on the back of your hand. Keep it until the game ends."],
    ["抱住旁边的人，把过去这一年想谢 TA 的话说到 TA 起鸡皮疙瘩，说不出来就认罚。", "Hug the person next to you. Thank them for the past year until they get goosebumps. If you can't think of anything to say, take the penalty."],
    ["和对面的人额头贴着额头闭上眼，数到三，同时说出新的一年最想一起去的地方，对不上你认罚。", "Put your forehead against the forehead of the person across from you and close your eyes. On three, both say where you most want to go together in the new year. If you don't say the same place, take the penalty."],
  ]),
  ...night("cny", 1, [
    ["用“恭喜发财，红包拿来”开头，现编一段四句的顺口溜给大家拜年。", "Make up a four-line rhyme to wish everyone a happy New Year. It must start with “Gong xi fa cai!”"],
    ["和右边的人演 30 秒年夜饭抢着买单，谁都不许让。", "Act with the person on your right for 30 seconds: Lunar New Year's dinner is over, and you both fight to pay the bill. Nobody gives up."],
    ["你是一挂鞭炮：大家喊“点火”，你就从头噼里啪啦响到尾，最后一声要最响。", "You are a string of firecrackers. When everyone shouts “Light it!”, make the sound from beginning to end. The last bang must be the loudest."],
    ["把对面的人当成家里最难讨好的长辈，给 TA 拜年，拜到 TA 愿意掏红包为止。", "The person across from you is the relative who is the hardest to please. Wish them a happy New Year until they want to give you a red envelope."],
    ["只用两只手，像做手影一样比出一个生肖，比到大家猜中为止。", "Use only your two hands to make one of the 12 zodiac animals, like a shadow puppet. Keep going until everyone guesses it."],
    ["给家里长辈发一条语音拜年，用你最地道的家乡话。", "Send a New Year's voice message to an older person in your family. Use the dialect or accent you speak at home."],
    ["你是财神：绕场一圈，给每个人送一样不一样的财运。", "You are the God of Wealth. Walk around once and give each person a different kind of luck with money."],
    ["左边的人扮过年来串门的亲戚，问你三个问题；你得笑着躲过去，一个都不许正面回答。", "The person on your left is a relative visiting at New Year. They ask you three questions. Smile and don't give a direct answer to any of them."],
    ["不许说话，用动作给左边的人拜年，演到 TA 猜出你在祝 TA 什么。", "Don't speak. Act out a New Year's wish for the person on your left until they guess what you're wishing them."],
    ["假装在包饺子，边包边讲解，像在上美食节目。", "Pretend to make dumplings. Explain every step, like on a cooking show."],
    ["用 20 秒夸对面的人，每一句都要带一个“福”字。", "Say nice things about the person across from you for 20 seconds. Every sentence must have the word “lucky” in it."],
  ]),
  ...night("cny", 2, [
    ["和旁边的人扮新婚小两口第一次回家拜年，对面的人演家长。", "You and the person next to you just got married, and you're visiting home for your first New Year together. The person across from you plays the parents."],
    ["用纸巾给左边的人包一个“红包”，里面写一张兑换券，TA 今晚随时能用。", "Use a napkin to make a red envelope for the person on your left. Inside, write one thing you'll do for them. They can ask for it any time tonight."],
    ["对旁边的人说三句吉祥话，每一句都要撩。", "Give the person next to you three New Year's wishes. Every one of them has to be flirty."],
    ["牵着旁边的人的手，绕桌子一圈给大家拜年，像一对。", "Hold hands with the person next to you. Walk around the table and wish everyone a happy New Year, like a couple."],
    ["和对面的人干一杯，各说一句最肉麻的祝酒词。", "Drink a toast with the person across from you. You both say the cheesiest toast you can.", { zh: "和对面的人握个手，各说一句最肉麻的新年祝福。", en: "Shake hands with the person across from you and each give the cheesiest New Year's wish you can." }],
    ["给左边的人现编一副春联，夸 TA 的魅力，上联下联都要念出来，横批大家定。", "Make up two matching lines, like the ones people put on their doors at Lunar New Year, about how attractive the person on your left is. Read both out loud. Everyone else picks the title."],
    ["和对面的人演一场过年相亲，30 秒，演完大家投票成没成。", "You and the person across from you are on a blind date that your families set up at New Year. Act it out for 30 seconds. Then everyone votes: is it a match?"],
  ]),
  ...night("cny", 3, [
    ["让对面的人用口红（没有就用笔）在你额头点一个红点，再亲一下讨个吉利，亲哪儿由 TA 挑：脸颊、额头或者手背。", "The person across from you puts a red dot on your forehead with lipstick or a pen. Then they kiss you for good luck on the cheek, forehead or the back of the hand. They choose where."],
    ["抱着左边的人一起“守岁”，抱到下一次有人认罚，TA 随时可以松手。", "Hold the person on your left and stay up for the new year together, until the next time someone takes a penalty. They can let go at any time."],
    ["对面的人就是你的红包：慢慢翻 TA 的外套口袋，摸出一样东西，猜它的来历，猜错认罚。", "The person across from you is your red envelope. Slowly reach into their jacket pocket and take out one thing. Guess the story behind it. If you're wrong, take the penalty."],
  ]),
];

const FESTIVE_SECRETS: Festive[] = [
  ...night("xmas", 1, [
    ["在座谁最可能把你送的礼物转手送人？", "Who here is most likely to give away a present you gave them?"],
    ["在座谁今年肯定在圣诞老人的淘气名单上？", "Who here is surely on Santa's naughty list this year?"],
    ["在座谁最可能等不到圣诞节，就把礼物偷偷拆了？", "Who here is most likely to secretly open their presents before Christmas?"],
    ["在座谁最可能 Boxing Day 天没亮就去排队？", "Who here is most likely to be in line before sunrise on Boxing Day?"],
    ["在座谁最可能平安夜才开始买礼物？", "Who here is most likely to start buying presents on Christmas Eve?"],
    ["在座谁最可能把圣诞歌从十一月放到一月？", "Who here is most likely to play Christmas songs from November to January?"],
  ]),
  ...night("xmas", 2, [
    ["在座你最想和谁一起被大雪困在小木屋里？", "Who here would you most like to be stuck with in a small cabin in the snow?"],
    ["在座谁最可能在公司圣诞派对上闹出绯闻？", "Who here is most likely to start romantic gossip at a work Christmas party?"],
    ["在座谁今年的圣诞礼物，最可能有一份是暧昧对象送的？", "Who here is most likely to have a Christmas present this year from someone they're flirting with?"],
    ["站在槲寄生下面，在座谁来亲你，你不会躲？", "You're standing under the mistletoe. Whose kiss here would you not move away from?"],
  ]),
  ...night("xmas", 3, [
    ["在座谁是你最想亲手拆开的礼物？", "Who here is the present you most want to unwrap yourself?"],
    ["在座谁收到过最见不得人的圣诞礼物？猜的也算。", "Who here has received the naughtiest Christmas present? You can guess."],
  ]),
  ...night("nye", 1, [
    ["在座谁的新年目标最可能撑不过一个星期？", "Whose New Year's goal here will not last even one week?"],
    ["在座谁最可能还没到跨年零点就睡着了？", "Who here is most likely to fall asleep before midnight on New Year's Eve?"],
    ["在座谁过去这一年变化最大？", "Who here has changed the most in the past year?"],
    ["在座谁新的一年最可能发财？", "Who here is most likely to get rich in the new year?"],
    ["在座谁最可能一月办健身卡，二月就不去了？", "Who here is most likely to join a gym in January and stop going in February?"],
    ["在座你最想和谁再一起跨一次年？", "Who here would you most like to spend another New Year's Eve with?"],
  ]),
  ...night("nye", 2, [
    ["在座谁新的一年最可能脱单？", "Who here is most likely to find a partner in the new year?"],
    ["在座谁最可能在跨年零点亲错人？", "Who here is most likely to kiss the wrong person at midnight on New Year's Eve?"],
    ["在座谁过去这一年桃花最旺？", "Who here had the most luck in love in the past year?"],
    ["在座谁的新年第一条消息，最可能是发给前任的？", "Whose first text of the new year is most likely to go to an ex?"],
  ]),
  ...night("nye", 3, [
    ["在座谁，你想在新的一年里跟 TA 不只做朋友？", "Who here do you want to be more than friends with in the new year?"],
    ["在座谁过去这一年藏的秘密最多？", "Who here kept the most secrets in the past year?"],
  ]),
  ...night("cny", 1, [
    ["在座谁最可能一天就把压岁钱花光？", "Who here is most likely to spend all their red envelope money in one day?"],
    ["在座谁打麻将最会装？", "Who here is the best at hiding their feelings at mahjong?"],
    ["在座谁最可能年夜饭吃到偷偷解扣子？", "Who here is most likely to eat so much at Lunar New Year's dinner that they secretly undo a button?"],
    ["在座谁最可能抢红包抢到手机没电？", "Whose phone battery is most likely to die from grabbing red envelopes?"],
    ["在座谁以后最可能变成催婚的长辈？", "Who here will become the relative who always asks, “When are you getting married?”"],
  ]),
  ...night("cny", 2, [
    ["在座谁最可能收到暧昧对象发来的 520 红包？", "Who here is most likely to get a $520 red envelope from someone they're flirting with? In Chinese, 520 sounds like “I love you.”"],
    ["在座谁在长辈面前最乖，谈起恋爱来最野？", "Who here is the best-behaved in front of older relatives, but the wildest in love?"],
    ["在座谁最可能过年回家，偷偷跑去见前任？", "Who here is most likely to secretly meet an ex when they go home for Lunar New Year?"],
  ]),
  ...night("cny", 3, [["在座你最想单独给谁拜年？", "Who here would you most like to wish a happy New Year in private?"]]),
];

export type CardKind = "truth" | "dare" | "secret";
export type Card = Prompt & { season?: Season; from?: From; dry?: T; guest?: Guest };

const DECK: Record<CardKind, Card[]> = { truth: TRUTHS, dare: DARES, secret: SECRETS };
export const FESTIVE: Record<CardKind, readonly (Prompt & { season: Season })[]> = { truth: FESTIVE_TRUTHS, dare: FESTIVE_DARES, secret: FESTIVE_SECRETS };
/** From around the world (truthWorld.ts). */
export const WORLD: Record<CardKind, readonly WorldCard[]> = { truth: WORLD_TRUTHS, dare: WORLD_DARES, secret: WORLD_SECRETS };
/** Played with a piece of another game (truthGuests.ts). */
export const GUEST: Record<CardKind, readonly GuestCard[]> = { truth: [], dare: GUEST_DARES, secret: [] };
/** The festive ones' places start here, the world's here, and the guests' here, out of the deck's way: a game under way keeps its cards as places, and the deck still grows. */
const FEASTS_FROM = 1000;
const WORLD_FROM = 2000;
const GUESTS_FROM = 3000;

/** The card at this place in its kind's list: how a game keeps a card, and a pile the cards to come. */
export const cardAt = (kind: CardKind, at: number): Card | undefined => (at < FEASTS_FROM ? DECK[kind][at] : at < WORLD_FROM ? FESTIVE[kind][at - FEASTS_FROM] : at < GUESTS_FROM ? WORLD[kind][at - WORLD_FROM] : GUEST[kind][at - GUESTS_FROM]);

/** The places of the cards a table may be dealt at this heat, on this night. */
export const placesOf = (kind: CardKind, heat: Heat, season: Season | undefined): number[] => [
  ...DECK[kind].flatMap((c, i) => (c.heat === heat ? [i] : [])),
  ...FESTIVE[kind].flatMap((c, i) => (c.heat === heat && c.season === season ? [FEASTS_FROM + i] : [])),
  ...WORLD[kind].flatMap((c, i) => (c.heat === heat ? [WORLD_FROM + i] : [])),
  ...GUEST[kind].flatMap((c, i) => (c.heat === heat && (!c.season || c.season === season) ? [GUESTS_FROM + i] : [])),
];

/** Whether a card kept in a pile is still one to deal: of its heat, and of tonight if it's a feast's (a pile outlives the feast, and a new version). */
export const dealsNow = (card: Card | undefined, heat: Heat, season: Season | undefined): card is Card => card?.heat === heat && (!card.season || card.season === season);

/** One dare in this many is played with a piece of another game: a minute or two each, so a treat and not every time. The first of them is a new pile's third. */
const GUEST_EVERY = 4;
const GUEST_FIRST = 3;
/**
 * 走心: one card in six is a warm one, at any heat, so a table on 特辣 gets those moments too. That's one everyday card in this many (on a feast,
 * with a third as many everyday ones, every other). The first is a pile's second everyday card.
 */
const WARM_EVERY = 4;
const WARM_ON_A_FEAST = 2;

/**
 * The guests in turns: a dance, a drawing, a scene, a race to name songs, one of the small ones, each once in the order the shuffle has them, then round again;
 * the same kind twice running only once it's the last there is. (Most are songs: as shuffled, an evening could be nothing else.)
 */
function inTurns<X>(pile: X[], cardOf: (x: X) => Card | undefined): X[] {
  const kinds = new Map<string, X[]>();
  for (const x of pile) {
    const game = cardOf(x)?.guest?.game;
    const kind = game === "dance" || game === "draw" || game === "act" || game === "tune" ? game : "small";
    const same = kinds.get(kind);
    if (same) same.push(x);
    else kinds.set(kind, [x]);
  }
  const place = new Map(pile.map((x, i) => [x, i]));
  const out: X[] = [];
  let last = "";
  while (out.length < pile.length) {
    // (dealt from the end, so whichever lies nearest to it comes first)
    const round = [...kinds].filter(([, left]) => left.length).sort((a, b) => place.get(b[1][b[1].length - 1])! - place.get(a[1][a[1].length - 1])!);
    if (round.length > 1 && round[0][0] === last) round.push(round.shift()!);
    for (const [kind, left] of round) {
      out.push(left.pop()!);
      last = kind;
    }
  }
  return out.reverse();
}

/**
 * A shuffled pile, dealt from its end, with the cards that aren't everyday ones spread through it, in
 * threes: tonight's feast's, one from around the world, an everyday one. When the feast's have all been
 * dealt (or it's no feast), one from around the world and two everyday ones. The guests come in between,
 * after every three of those (`GUEST_EVERY`). Among the everyday ones the warm ones (走心) come evenly
 * (`WARM_EVERY`, or sooner where there are more of them). A pile without any of the four stays as it is.
 */
export function woven<X>(pile: X[], cardOf: (x: X) => Card | undefined): X[] {
  const feast: X[] = [];
  const world: X[] = [];
  const lent: X[] = [];
  const warm: X[] = [];
  const rest: X[] = [];
  for (const x of pile) {
    const card = cardOf(x);
    (card?.guest ? lent : card?.season ? feast : card?.from ? world : card?.warm ? warm : rest).push(x);
  }
  if (!feast.length && !world.length && !lent.length && !warm.length) return pile;
  const guests = inTurns(lent, cardOf);
  const evenly = Math.round((warm.length + rest.length) / (warm.length || 1));
  const gap = () => Math.min(evenly, feast.length ? WARM_ON_A_FEAST : WARM_EVERY);
  let apart = gap();
  /** everyday ones since the last warm one */
  let since = apart - 2;
  const everyday = () => {
    const now = warm.length > 0 && (!rest.length || since + 1 >= apart);
    since = now ? 0 : since + 1;
    return (now ? warm : rest).pop();
  };
  const out: X[] = [];
  while (feast.length || world.length || warm.length || rest.length) {
    apart = gap();
    const first = feast.length ? [feast.pop()] : [];
    // (an everyday one in the place of each that has run out)
    const next = [...first, world.length ? world.pop() : everyday()];
    while (next.length < 3) next.push(everyday());
    for (const x of next) {
      if (x === undefined) continue;
      if (guests.length && out.length % GUEST_EVERY === GUEST_FIRST - 1) out.push(guests.pop()!);
      out.push(x);
    }
  }
  out.push(...guests.reverse());
  return out.reverse();
}

/**
 * A shuffled pile with the cards the fewest at the table have met on top (it's dealt from its end), whatever
 * evening that was; `times`: how many have. Each lot has the feast's and the world's spread through it.
 */
export function freshest(kind: CardKind, pile: number[], times: (at: number) => number): number[] {
  const lots = new Map<number, number[]>();
  for (const at of pile) {
    const n = times(at);
    const lot = lots.get(n);
    if (lot) lot.push(at);
    else lots.set(n, [at]);
  }
  return [...lots.keys()].sort((a, b) => b - a).flatMap((n) => woven(lots.get(n)!, (at) => cardAt(kind, at)));
}

/**
 * 只玩走心, and every warm one of this pile has come up: those once more, spread through what's left of it. (That mode deals the warm
 * cards out of the same piles, so nothing comes up twice in an evening because somebody turned it on or off.)
 */
export const warmAgain = (kind: CardKind, pile: number[], heat: Heat, season: Season | undefined, shuffle: (a: number[]) => number[]): number[] =>
  woven([...pile, ...shuffle(placesOf(kind, heat, season).filter((i) => cardAt(kind, i)?.warm && !pile.includes(i)))], (i) => cardAt(kind, i));

/** Where a card lies, by its words: a phone used to remember them by those (truthRules.ts: readMet). */
export const placeOf = (kind: CardKind, zh: string): number | undefined => {
  const everyday = DECK[kind].findIndex((c) => c.zh === zh);
  if (everyday >= 0) return everyday;
  const feast = FESTIVE[kind].findIndex((c) => c.zh === zh);
  return feast >= 0 ? FEASTS_FROM + feast : undefined;
};

type Sizes = Record<CardKind, number> & { /** (a game from before 2026-12-26 has none of them) */ world?: Record<CardKind, number>; /** (...and one from before the 31st none of these) */ guest?: number };
/** How many cards each kind has, the feasts' aside: a game under way keeps this with its piles (`grown`). */
export const deckSizes = (): Sizes => ({ truth: TRUTHS.length, dare: DARES.length, secret: SECRETS.length, world: { truth: WORLD_TRUTHS.length, dare: WORLD_DARES.length, secret: WORLD_SECRETS.length }, guest: GUEST_DARES.length });

/**
 * The piles of a game that was going when new cards went up ("truth3": places still to come): the new ones
 * are shuffled into what's left of them, so nobody has to start again to get them. `was`: how many there
 * were when the piles were made (a game from before 2026-12-25 doesn't know: from the last one in the pile).
 */
export function grown(piles: Record<string, number[]>, was: Sizes | undefined, shuffle: (a: number[]) => number[]): Record<string, number[]> {
  const now = deckSizes();
  const kinds: CardKind[] = ["truth", "dare", "secret"];
  if (was && was.guest === now.guest && kinds.every((k) => was[k] === now[k] && was.world?.[k] === now.world?.[k])) return piles;
  return Object.fromEntries(
    Object.entries(piles).map(([key, pile]) => {
      const kind = key.slice(0, -1) as CardKind;
      const from = was?.[kind] ?? Math.max(-1, ...pile.filter((i) => i < FEASTS_FROM)) + 1;
      const abroad = WORLD_FROM + (was?.world?.[kind] ?? 0);
      const lent = GUESTS_FROM + (was?.guest ?? 0);
      const more = pile.length ? placesOf(kind, Number(key.slice(-1)) as Heat, undefined).filter((i) => (i < FEASTS_FROM ? i >= from : i < GUESTS_FROM ? i >= abroad : i >= lent)) : [];
      return [key, more.length ? woven(shuffle([...pile, ...more]), (i) => cardAt(kind, i)) : pile];
    }),
  );
}
