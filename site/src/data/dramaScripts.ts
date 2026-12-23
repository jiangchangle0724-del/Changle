import type { T } from "../i18n";
import { SCENES } from "./drama";
import { hasScript } from "./dramaScriptIds";
import { MORE_SCRIPTS } from "./dramaScripts2";
import { SPICY_SCRIPTS } from "./dramaScripts3";

/**
 * 戏精大赏 · 新手台词本 (Steve on Nov 26: "看完之后根本不知道怎么去演"). On a 新手 table every actor
 * gets a script, the way a 剧本杀 character book or a murder-mystery party kit tells each guest what
 * to do and say in each round: one thing to keep doing the whole way through (`trait`, a catchphrase
 * or a gesture), and for each of the scene's four steps (its guide's beats) a line to say (`say`) and
 * one to throw at someone else (`ask`), so the scene never stalls. The culprit (in a monologue, the
 * actor, whose real secret is the first of the three) also gets two things to slip in: `culprit[0]`
 * in step 2, `culprit[1]` in step 3. They are written to work whoever the culprit turns out to be.
 *
 * The rules a test checks: one script per role, in the scene's order, four steps each, in both
 * languages; short enough to read off a phone mid-scene; and a role that is always on stage (within
 * the scene's `min`) never names one that may not be. Written for two audiences, not translated.
 *
 * It is the biggest text the game has: phones open it once they are in (`party/drama/book.ts`), and what
 * they need before that is in `dramaScriptIds.ts`.
 */
/** `to`: whom the question is for, a place among the scene's roles, when it's known (an AI-written scene); else it's read from the words. */
export type ScriptStep = { say: T; ask: T; to?: number };
export type RoleScript = { trait: T; steps: ScriptStep[] };
export type SceneScript = { roles: RoleScript[]; culprit: T[] };

const t = (zh: string, en: string): T => ({ zh, en });
/** `to`: whom the question is for, when it calls them what the family does (女婿, for 爸爸): the words alone wouldn't find them. */
const s = (say: T, ask: T, to?: number): ScriptStep => (to === undefined ? { say, ask } : { say, ask, to });
const r = (trait: T, ...steps: ScriptStep[]): RoleScript => ({ trait, steps });

export { hasScript, INNOCENT } from "./dramaScriptIds";

export const SCRIPTS: Record<string, SceneScript> = {
  "crime-open-house-cookie": {
    roles: [
      r(
        t("口头禅「这个绝对是亮点」，一说就张开双手比一个大大的框", "Catchphrase: “Now this is a real highlight.” Spread your arms wide every time you say it."),
        s(t("欢迎欢迎！这个厨房最大的亮点，就是这块获奖饼干……咦，饼干呢？", "Welcome! The star of this kitchen is our award-winning cookie... wait. Where's the cookie?"), t("您进门以后，有没有一个人先来过厨房？", "Since you got here, have you been in the kitchen on your own at all?")),
        s(t("这个灶台是进口的，绝对是亮点。您刚才量灶台的时候，离饼干只有半米。", "This cooktop is imported. A real highlight. And when you measured it, you were half a metre from the cookie."), t("您卷尺上那点白白的，是饼干屑还是墙灰？", "That white stuff on your tape measure: cookie crumbs, or plaster?")),
        s(t("硬成那样？我牙不好，上个月刚补了两颗，我可咬不动！", "That hard? I've got terrible teeth. Two fillings last month. I couldn't bite that!"), t("您张嘴我看看？牙口这么好，平时是不是专啃硬的？", "Open up, let's see. Teeth that good, you must love crunchy things.")),
        s(t("我卖了十年房子，从来不碰样板间的东西，这是职业道德！", "Ten years selling houses and I never touch the staging. That's professional ethics!"), t("我们握个手吧。您敢看着我的眼睛说，不是您吗？", "Let's shake on it. Can you look me in the eye and say it wasn't you?")),
      ),
      r(
        t("口头禅「我就是来看户型的」，手里的卷尺拉出来又收回去", "Catchphrase: “I'm just here for the floor plan.” Keep pulling your tape measure out and snapping it back."),
        s(t("我就是来看户型的。饼干？什么饼干？我连厨房都没进过。", "I'm just here for the floor plan. Cookie? What cookie? I haven't even been in the kitchen."), t("您确定饼干早上还在吗？不会是您当早饭吃了吧？", "Are you sure it was here this morning? You didn't have it for breakfast?")),
        s(t("这面墙三米二，这个窗户一米五……我量东西的时候，眼睛只看尺子。", "This wall's three-point-two metres, the window's one-point-five... when I measure, I only look at the tape."), t("您讲的面积，怎么跟门口牌子上写的不一样？", "Why doesn't the size you just quoted match the sign outside?")),
        s(t("那是糖做的模型？我这口牙，咬一口就得去急诊！", "A sugar model? With my teeth? One bite and I'm in the ER!"), t("您刚才说话怎么一直捂着嘴，是不是牙疼？", "Why do you keep covering your mouth? Toothache?")),
        s(t("我是认真来买房的，买房的人怎么会偷饼干？我就是来看户型的！", "I'm a serious buyer. Serious buyers don't steal cookies. I'm just here for the floor plan!"), t("握手可以，您先把口袋翻出来给我看看？", "Happy to shake. But first, turn out your pockets?")),
      ),
    ],
    culprit: [
      t("抢先闻一闻，说：「等一下，你身上怎么有股黄油饼干的味道？」", "Sniff the air first and say: “Hang on. Why do you smell like butter cookies?”"),
      t("包装纸在你口袋里：每次有人说「口袋」，你就把手插进口袋里。", "The wrapper's in your pocket: every time someone says “pocket”, shove your hands in yours."),
    ],
  },

  "office-printer-cats": {
    roles: [
      r(
        t("口头禅「一大早的！」，一边说一边把地上的猫照片捡起来叠好", "Catchphrase: “At this hour!” Keep picking cat photos up off the floor and stacking them as you talk."),
        s(t("一大早的！这打印机疯了吗？一张、两张……全是同一只猫！", "At this hour! Has this printer lost its mind? One, two... they're all the same cat!"), t("你昨天是不是最后一个走的？你碰过打印机吗？", "Weren't you the last one out last night? Did you touch the printer?")),
        s(t("别查什么记录了，先拔插头！再印下去纸都没了！", "Forget the logs, just pull the plug! At this rate we'll run out of paper!"), t("你为什么死死护着那个按钮？记录里是不是有你的名字？", "Why are you guarding that button? Is your name in the logs?")),
        s(t("等一下，这只猫是我家的！它叫团团，我认得它的眼神。", "Hold on, that's my cat! Her name's Muffin. I'd know that look anywhere."), t("你说是你家的，那它最爱吃什么？", "If it's yours, what's her favourite food?")),
        s(t("团团，你是全公司最上镜的猫，以后每个会议室都有你！", "Muffin, you're the most photogenic cat in the company. You're going on every meeting-room wall!"), t("我夸完了，你能夸得比我好吗？", "Your turn. Bet you can't top that.")),
      ),
      r(
        t("口头禅「这是驱动的问题」，说话时手指在空中敲键盘", "Catchphrase: “It's a driver issue.” Type on an invisible keyboard while you talk."),
        s(t("别动！这是驱动的问题，我来看看打印记录。", "Don't touch it! It's a driver issue. Let me pull up the print logs."), t("你早上来的时候，打印机已经在印了吗？", "When you got in this morning, was it already printing?")),
        s(t("现在拔插头，打印队列会爆炸的！我在专业地处理！", "Pull the plug now and the print queue explodes! I'm handling it. Professionally!"), t("你抽屉里鼓鼓的那一沓是什么？也是打印的吧？", "What's that thick stack in your drawer? Printed too, right?")),
        s(t("这只猫是我家的！它叫键盘，因为它天天睡在我键盘上。", "That's my cat! His name's Keyboard, because he sleeps on mine every day."), t("那你说，它左耳朵上有没有一块黑毛？", "Fine. Does it have a black patch on its left ear?")),
        s(t("键盘，你是这家公司最好的员工，比我们俩加起来都强！", "Keyboard, you're the best employee this company has. Better than both of us combined!"), t("好了，谁敢说这只猫不好看？", "Now, who dares say this cat isn't gorgeous?")),
      ),
    ],
    culprit: [
      t("抢先指着对方说：「我看了打印记录，发送人那一栏写的是……你的名字！」", "Point at the other one first: “I checked the print log. The sender's name is... yours!”"),
      t("每次有人提到「抽屉」，你就站到自己的工位前面挡住。", "Every time anyone mentions a drawer, go and stand in front of your desk."),
    ],
  },

  "family-group-vote": {
    roles: [
      r(
        t("说话像发通知，每句话都以「各位家人注意了」开头，手里一直划手机", "Talk like a group announcement: start every line with “Attention, family,” and keep scrolling your phone."),
        s(t("各位家人注意了，群里全票通过：今年洗碗全归一个人。我怎么不记得我投过？", "Attention, family. The chat just voted unanimously: one person does every dish this year. Funny, I don't remember voting."), t("你也投了赞成？你不是只会发笑脸吗？", "You voted yes too? I thought you only ever send smileys.")),
        s(t("各位家人注意了，我的投票记录里什么都没有，你看，干干净净。", "Attention, family. My voting history is empty. See? Spotless."), t("那你把原始投票点开给我看看，你先点。", "Then open the original poll and show me. You first.")),
        s(t("各位家人注意了，他要全家去他家洗碗！我们俩得统一口径。", "Attention, family. He wants the whole family at his place doing dishes! We need to get our story straight."), t("就说是群里的机器人自己投的，你同意吗？", "Let's say the chat bot voted by itself. Agreed?")),
        s(t("（对着手机发语音）各位家人注意了，这次投票作废，重新投，这次匿名！", "(voice message, into your phone) Attention, family. This vote is void. We vote again, anonymously!"), t("你也发一条，大声点，让全家都听见。", "Now you send one. Louder, so everyone hears.")),
      ),
      r(
        t("每句话前先拖长音「嗯……」，然后对着手机挤一个大大的笑脸", "Start every line with a long “Umm...”, then flash a huge smile at your phone."),
        s(t("嗯……我就发了个笑脸啊，笑脸也算赞成票吗？", "Umm... I just sent a smiley. Does a smiley count as a yes?"), t("你是管理员，这个投票是不是你发起的？", "You're the admin. Did you start this poll?")),
        s(t("嗯……你看我的聊天记录，我这一年只说过三个字：哈哈哈。", "Umm... look at my chat history. All year I've said one thing: hahaha."), t("你截图里那个赞成票，头像怎么有点糊？", "In your screenshot, why is that yes-voter's picture so blurry?")),
        s(t("嗯……去他家洗碗？那我宁愿一直潜水，永远不浮上来。", "Umm... wash up at his place? I'd rather stay underwater forever."), t("要不我们就说，手机被小孩拿去玩了？", "What if we say a kid grabbed our phones?")),
        s(t("（对着手机发语音）嗯……大家好，我是潜水的那个，我宣布：我从来没投过票。", "(voice message, into your phone) Umm... hi, everyone, it's the quiet one. I have never voted for anything."), t("你说完了吗？说完我就继续潜水了。", "Are you done? Then I'm going back underwater.")),
      ),
    ],
    culprit: [
      t("死活不肯点开原始投票，找个借口：「我手机内存满了，点不开。」", "Refuse to open the original poll. Make an excuse: “My phone's storage is full. It won't open.”"),
      t("抢先把锅甩给对方：「其实我看见你半夜三点还在线……」", "Be first to pin it on the other one: “Actually, I saw you online at three in the morning...”"),
    ],
  },

  "family-new-year-dumplings": {
    roles: [
      r(
        t("口头禅「奶奶什么没见过」，说话慢、声音大，拿筷子指着跟你说话的人", "Catchphrase: “Grandma has seen it all.” Slow and loud, pointing your chopsticks at whoever you're talking to."),
        s(t("谁动了我的饺子？硬币那个没了！都给我站好，一个都不许走！", "Who touched my dumplings? The coin one's gone! Everybody line up. Nobody leaves!"), t("大孙子，你下午一直在客厅，你看见谁进厨房了？", "Eldest grandson, you were in the living room all afternoon. Who went into the kitchen?")),
        s(t("奶奶什么没见过。张嘴，哈一口气，我闻闻有没有韭菜味。", "Grandma has seen it all. Open your mouth and breathe out. I'm checking for chives."), t("小姑，你说你在洗碗，那碗怎么还在池子里？", "Auntie, you said you were washing up. So why are the bowls still in the sink?")),
        s(t("好啊，一听红包全归他，你们一个个都说是自己吃的了？", "Oh, now the red envelopes are on the line, suddenly everyone ate it?"), t("说是你吃的，那硬币呢？拿出来给奶奶看看！", "You ate it? Then where's the coin? Show Grandma!")),
        s(t("奶奶什么没见过。今天谁说实话，奶奶就多给他包一个饺子。", "Grandma has seen it all. Whoever tells the truth today gets an extra dumpling."), t("来，一个一个说，说完给奶奶拜个年。", "Go on, one by one, and wish Grandma a happy new year when you're done.")),
      ),
      r(
        t("口头禅「奶奶您别急」，一直笑，一提到工作就赶紧夸饺子", "Catchphrase: “Grandma, don't get upset.” Smile the whole time, and praise the dumplings whenever work comes up."),
        s(t("奶奶您别急，今天的饺子这么香，肯定是被香味引来的小偷。", "Grandma, don't get upset. They smell so good, of course they attracted a thief."), t("小姑，你在厨房待了一下午，门还关着，干什么呢？", "Auntie, you were in the kitchen all afternoon with the door shut. Doing what?")),
        s(t("我下午一直在客厅……看招聘……啊不，看春晚彩排！", "I was in the living room all afternoon... looking at job ads... I mean, watching the New Year's gala!"), t("奶奶，您先闻闻自己，您嘴里怎么也有韭菜味？", "Grandma, smell yourself first. Why do you smell of chives too?")),
        s(t("硬币是我吃的！我咬到了，牙现在还疼，红包给我吧！", "It was me! I bit the coin, my tooth still hurts. Red envelopes, please!"), t("你们说是自己吃的？那硬币是一块的还是五毛的？说啊！", "You say you ate it? Then what kind of coin was it? Go on!")),
        s(t("奶奶您别急，明年我一定赚大钱，第一个给您买新手机！", "Grandma, don't get upset. Next year I'll make big money, and the first thing I buy is a new phone for you!"), t("小姑，你明年给奶奶买什么？", "Auntie, what are you getting Grandma next year?")),
      ),
      r(
        t("手机一直攥在手里，说话前先清清嗓子，时不时偷看一眼屏幕", "Clutch your phone, clear your throat before you speak, and keep sneaking glances at the screen."),
        s(t("我一直在厨房洗碗，真的，你们看，我的手还是湿的。", "I've been washing up the whole time. Really. Look, my hands are still wet."), t("奶奶，硬币饺子是您自己做的记号，您确定没记错？", "Grandma, you marked the coin one yourself. Are you sure you didn't mix them up?")),
        s(t("（清嗓子）我在厨房……看饺子，看饺子有没有破，一直盯着。", "(clear your throat) I was in the kitchen... watching the dumplings. Making sure none split. The whole time."), t("大孙子，你刚才说你在看什么？看招聘？", "Eldest grandson, what did you say you were watching? Job ads?")),
        s(t("其实是我吃的！我一口就咬到了硬币，红包我先替大家收着。", "Actually, it was me! First bite, I hit the coin. I'll look after the red envelopes for everyone."), t("你说你吃的，那饺子是什么馅的？", "You ate it? So what was the filling?")),
        s(t("奶奶，明年我带个人回来给您看看，您高兴不高兴？", "Grandma, next year I'll bring someone home to meet you. Wouldn't that make you happy?"), t("你们俩呢，明年给奶奶带什么回来？", "And you two? What are you bringing Grandma next year?")),
      ),
    ],
    culprit: [
      t("第 2 步一开始就抢先说：「我闻到了，旁边这位嘴里有韭菜味！」指着站你旁边的人。", "Get in first at the start of step 2: “I smell it! The person next to me reeks of chives!” Point at whoever's beside you."),
      t("硬币还在你兜里：每次有人说「硬币」，你就把手插进口袋。", "The coin's still in your pocket: every time someone says “coin”, put your hand in your pocket."),
    ],
  },

  "family-cake-floor": {
    roles: [
      r(
        t("口头禅「我一点都不在乎」，说完眼睛就往门口瞟", "Catchphrase: “I don't care at all.” Then glance at the door every single time."),
        s(t("蛋糕送到隔壁楼了？没事，我一点都不在乎，真的。", "The cake went next door? That's fine. I don't care at all. Really."), t("表姐，订单是你下的，地址你写的哪一栋？", "Cousin, you placed the order. Which building did you put?")),
        s(t("我就按了一下「确认收货」，就一下，别的都没碰。", "I pressed “confirm delivery”. Once! I didn't touch anything else."), t("舅舅，你刚才对着手机喊了半天，喊的是谁？", "Uncle, you were shouting at that phone for ages. Who were you yelling at?")),
        s(t("去认亲？我不去，哪有寿星自己去领蛋糕的，多没面子。", "Go over there? Not me. The birthday person doesn't fetch their own cake. Embarrassing."), t("谁改的地址谁去。你们俩谁脸红了？", "Whoever changed the address goes. Which of you is blushing?")),
        s(t("（唱完生日歌）好吧，我承认我有一点点在乎……但地址不是我改的！", "(after the song) Fine, I care a tiny bit... but I didn't change the address!"), t("你们俩谁敢发誓，一口草莓都没想过？", "Which of you can swear you never once thought about that strawberry?")),
      ),
      r(
        t("口头禅「运费可是我出的」，说话像在算账，手指在掌心里点数字", "Catchphrase: “I paid for the delivery.” Talk like you're doing sums, tapping numbers on your palm."),
        s(t("运费可是我出的，十二块五！谁动了我的订单？", "I paid for the delivery. Twelve-fifty! Who touched my order?"), t("舅舅，送货电话是你接的，你跟人家说什么了？", "Uncle, you took the courier's call. What did you tell them?")),
        s(t("我只按了「付款」，付完就放下了。我的手指可从来不乱按。", "I pressed “pay”, then I put it down. My fingers don't go wandering."), t("寿星，你说你不在乎，那你为什么一直盯着门？", "Birthday person, you don't care? Then why do you keep staring at the door?")),
        s(t("我去领可以，但来回打车的钱谁出？先说好。", "I'll go get it. Fine. But who's paying the taxi there and back? Let's settle that first."), t("舅舅，你不是说你最懂手机吗？你去！", "Uncle, aren't you the phone expert? You go!")),
        s(t("（唱完生日歌）蛋糕上那张照片嘛……总之地址不是我改的，账我都记着呢。", "(after the song) About the photo on the cake... anyway, I didn't change the address. I keep receipts."), t("谁改了地址，运费谁出，听见没有？", "Whoever changed it pays the delivery. Got it?")),
      ),
      r(
        t("口头禅「这个交给我」，看手机时把手机举得老远，眯着眼", "Catchphrase: “Leave it to me.” Hold the phone at arm's length and squint at it."),
        s(t("这个交给我！手机的事我最懂……喂？喂？怎么没声音？", "Leave it to me! I'm the phone guy... hello? Hello? Why's it silent?"), t("寿星，你刚才是不是拿着这个手机出过门？", "Birthday person, did you take this phone out into the hallway earlier?")),
        s(t("我就按了那个绿色的……还是红色的？反正是个圆的。", "I pressed the green one... or the red one? It was round, anyway."), t("表姐，这地址是不是你手一滑打错了？", "Cousin, did your finger slip when you typed the address?")),
        s(t("这个交给我，我去跟隔壁说……不行，我嗓门太大，人家会以为来吵架的。", "Leave it to me, I'll go talk to them... no, wait. I'm too loud. They'll think it's a fight."), t("要不我们三个一起去，谁先开口谁就是改地址的？", "How about all three of us go, and whoever talks first is the one who did it?")),
        s(t("（唱完生日歌）我唱得最大声，说明我心里最干净！", "(after the song) I sang the loudest. That proves I've got nothing to hide!"), t("你们俩唱得那么小声，是不是心虚？", "You two sang so quietly. Guilty conscience?")),
      ),
    ],
    culprit: [
      t("大家抢手机的时候，把手机藏到身后：「我帮大家保管，免得再按错。」", "When everyone grabs for the phone, hide it behind your back: “I'll hold on to it so nobody presses anything else.”"),
      t("你想要最大的那颗草莓：每次有人说「草莓」，你就舔一下嘴唇。", "You want the giant strawberry: every time someone says “strawberry”, lick your lips."),
    ],
  },

  "show-livestream-sales": {
    roles: [
      r(
        t("口头禅「家人们」，对着镜头永远在笑，一转头脸马上冷下来", "Catchphrase: “Fam!” Beam at the camera, and drop the smile the second you turn away."),
        s(t("家人们看好了！这口锅，煎蛋一点都不粘……（蛋粘住了）这是特效！", "Okay fam, watch this! Nothing sticks to this pan... (the egg sticks) That's a special effect!"), t("（转头小声）谁动过这口锅？", "(turning away, hissing) Who touched this pan?")),
        s(t("（对镜头笑）家人们别急，马上换一口！（转头）锅底那层黏糊糊的是什么？", "(smiling at the camera) Don't worry, fam, we'll swap it! (turning away) What's that sticky stuff on the bottom?"), t("（小声）开播前，最后一个拿过锅的是谁？", "(whispering) Before we went live, who had the pan last?")),
        s(t("家人们，十万人刷退钱，我理解！这锅我天天用……天天用来拍照。", "Fam, a hundred thousand of you want refunds. I get it! I use this pan every day... every day, for photos."), t("厂家代表，你跟家人们说说，这锅是哪年做的？", "Factory rep, tell the fam. What year was this pan made?")),
        s(t("家人们，最后一次！跟我一起喊：三、二、一……", "Fam, one last time! Shout it with me: three, two, one..."), t("……上链接！（指着喊得最小声的人）你怎么不喊？", "...link's up! (point at the quietest) Why didn't you shout?")),
      ),
      r(
        t("什么都抢着递、抢着喊，谁一叫你的名字你就结巴", "Grab everything, shout everything, and stammer the moment anyone says your name."),
        s(t("来来来，家人们看这个蛋！多圆！三、二、一……啊？粘住了？", "Here we go, fam, look at this egg! So round! Three, two, one... wait, it's stuck?"), t("厂、厂家代表，这锅出厂前你们试过吗？", "F-factory rep, did you test this pan before it shipped?")),
        s(t("我、我只负责递锅！我递过去的时候，它还是亮晶晶的！", "I-I just hand things over! When I handed it over, it was shiny!"), t("主播，你刚才用什么擦的锅？那块布呢？", "Host, what did you wipe the pan with? Where's that cloth?")),
        s(t("家人们！不要退钱！我、我现在就下单一口，我自己买！", "Fam! Don't refund! I-I'll order one right now. Myself!"), t("你们俩谁敢对着镜头说，自己家里也用这口锅？", "Which of you dares tell the camera you use this pan at home?")),
        s(t("三、二、一，上链接！（喊破音）", "Three, two, one, link's up! (voice cracks)"), t("我喊得最大声，你们俩呢？再来一遍！", "I was loudest. What about you two? Again!")),
      ),
      r(
        t("口头禅「我们厂做了二十年」，抱着胳膊坐在镜头外，一看销量就叹气", "Catchphrase: “Our factory's made these for twenty years.” Arms folded, off camera, sighing every time you check sales."),
        s(t("我们厂做了二十年，从来没出过问题！一定是有人动了手脚。", "Our factory's made these for twenty years. Never a problem! Someone tampered with it."), t("助播，你递锅之前，有没有别人碰过它？", "Sidekick, before you handed it over, did anyone else touch it?")),
        s(t("（叹气）销量从一万掉到负数了……锅底那层是胶，我一摸就知道。", "(sigh) Sales just went from ten thousand to negative... that's glue on the bottom. I can tell by touch."), t("主播，你最近是不是也在给别家的锅带货？", "Host, aren't you selling someone else's pans lately too?")),
        s(t("家人们，我们厂做了二十年，这批锅是……今年……左右生产的。", "Fam, our factory's made these for twenty years. This batch was made... this year... ish."), t("你们俩谁收了别家的钱？现在说还来得及。", "Which of you took money from a competitor? Last chance to say so.")),
        s(t("三、二、一，上链接……（越喊越小声）要不先别上了。", "Three, two, one, link's up... (trailing off) actually, let's not."), t("等一下，谁手上有胶？都把手伸出来！", "Hold on. Who's got glue on their hands? Everybody, palms up!")),
      ),
    ],
    culprit: [
      t("主动帮忙「救场」：抢着说「我来擦！」，用纸巾使劲擦锅底，把证据擦掉。", "Volunteer to save the show: “I'll clean it!” Scrub the bottom of the pan hard, wiping away the evidence."),
      t("你收了对手的钱：有人提到「别家」或者「对手」，你就把手藏到背后。", "A rival paid you: whenever anyone says “competitor” or “another brand”, hide your hands behind your back."),
    ],
  },

  "family-camp-snacks": {
    roles: [
      r(
        t("口头禅「我在野外待了二十年」，双手叉腰，像专家一样蹲下看地上的「脚印」", "Catchphrase: “Twenty years in the wild.” Hands on hips; crouch down to study “footprints” like an expert."),
        s(t("都出来！零食袋被翻了！我在野外待了二十年，一看就是浣熊干的。", "Everybody out! The snack bag's been raided! Twenty years in the wild: this is raccoons."), t("可是拉链是拉好的……浣熊会拉拉链吗？老婆你说呢？", "But the zip was done up... can raccoons do zips? Honey, what do you think?")),
        s(t("我昨晚十点就睡了，帐篷是我亲手搭的，睡得特别结实。", "I was asleep by ten, in the tent I pitched with my own hands. Slept like a rock."), t("儿子，你半夜是不是出去过？我听见拉链响了。", "Son, did you go out in the night? I heard a zip.")),
        s(t("人的牙印？大家排好队，张嘴，我当过一年童子军，我来检查。", "Human teeth? Line up and open wide. I was a scout for a year. I'll inspect."), t("邻居，你怎么一直闭着嘴？张开！", "Neighbour, why do you keep your mouth shut? Open up!")),
        s(t("我在野外待了二十年，我发誓，我只吃了一颗棉花糖！", "Twenty years in the wild, and I swear I only ate one marshmallow!"), t("你们谁敢跟我一样，对着湖发誓？", "Who else will swear on the lake like I just did?")),
      ),
      r(
        t("手里拿着购物小票，一样一样念，越念越生气", "Hold your shopping receipt and read the items one by one, getting angrier with each."),
        s(t("那包牛肉干四十块！我记得清清楚楚，小票还在我手里！", "That jerky was twelve dollars! I remember exactly. The receipt's right here!"), t("老公，你昨晚说去「检查营地」，检查了多久？", "Honey, last night you went to “check the campsite”. For how long?")),
        s(t("我十一点睡的。睡前我数过，零食一共十二包，一包不少。", "I went to bed at eleven. I counted first: twelve snacks, every one there."), t("邻居，你的睡袋怎么是干的？昨晚可是下了露水的。", "Neighbour, why is your sleeping bag dry? There was dew all night.")),
        s(t("这块牛肉干上的牙印，缺了一颗门牙！谁缺门牙？", "Whoever bit this is missing a front tooth! Who's missing a front tooth?"), t("儿子，笑一个给妈妈看看。", "Son, give Mom a big smile.")),
        s(t("我发誓不是我。我连烧烤的牛排都舍不得多买，怎么会偷吃牛肉干！", "I swear it wasn't me. I won't even splurge on barbecue steaks. Why would I steal jerky?"), t("谁吃的谁去小卖部再买一包，听见没有？", "Whoever ate it buys a new bag at the camp store. Understood?")),
      ),
      r(
        t("举着手机到处找信号，谁说话你都翻个白眼", "Hold your phone up hunting for signal, and roll your eyes whenever anyone talks."),
        s(t("吵什么啊……这里连信号都没有，我能偷什么？", "What's all the noise... there's literally no signal here. What would I even steal?"), t("爸，你昨晚不是说要「守夜」吗？你守了吗？", "Dad, didn't you say you'd “keep watch” last night? Did you?")),
        s(t("我十二点睡的。没信号，我一直在数星星，数到三百颗就睡着了。", "Bed at midnight. No signal, so I counted stars. Fell asleep at three hundred."), t("妈，你半夜打手电筒是在照什么？", "Mom, what were you shining that flashlight at in the night?")),
        s(t("检查牙印？行，我张嘴，但是谁也不许拍照发出去。", "Check my teeth? Fine. But nobody posts this anywhere."), t("邻居，你牙缝里那块是什么？", "Neighbour, what's that stuck in your teeth?")),
        s(t("我发誓不是我！要是我偷吃的，就让我这辈子都没有信号！", "I swear it wasn't me! If I did it, may I never get signal again!"), t("这是我能发的最毒的誓了，你们谁比得过？", "That's the worst curse I've got. Who can beat it?")),
      ),
      r(
        t("一点小动静就吓一跳，说话时一直往停车的地方看", "Jump at the slightest noise, and keep looking over at where the car's parked."),
        s(t("啊！谁喊的？吓死我了……零食没了？不是我，我一整晚都在帐篷里！", "Ah! Who's shouting? You scared me... the snacks? Not me, I was in the tent all night!"), t("你们听见半夜那个「呜呜」的声音了吗？是浣熊吧？", "Did you hear that “hoo, hoo” in the night? That was a raccoon, right?")),
        s(t("我九点就睡了，在帐篷里，睡得可香了……绝对是帐篷，不是车里。", "I was asleep by nine. In the tent. Slept great... definitely the tent, not the car."), t("露营专家，你说帐篷是你搭的，那先插哪根杆？", "Mr. Outdoors, you pitched the tent? Then which pole goes in first?")),
        s(t("（捂住嘴）人、人的牙印？我最近在矫正牙齿，咬不动牛肉干。", "(covering your mouth) H-human teeth? I've got braces right now. I can't chew jerky."), t("你们看那个儿子，他一直在嚼东西！", "Look at the son. He's been chewing this whole time!")),
        s(t("我发誓！第一次露营就碰上这种事，我、我想回家……", "I swear! My first camping trip ever and this happens. I-I want to go home..."), t("今晚能不能大家都睡车里？我是说……睡帐篷？", "Can we all sleep in the car tonight? I mean... in the tents?")),
      ),
      r(
        t("笑眯眯的，什么话题都能扯到「浣熊多可爱」上", "Smile sweetly and steer every topic back to how cute raccoons are."),
        s(t("哎呀，浣熊多可爱呀，吃点就吃点嘛，大家别生气。", "Oh, raccoons are adorable. Let the poor thing have a snack. Don't be cross."), t("你们见过浣熊的小手吗？跟人的手一模一样。", "Have you ever seen a raccoon's little hands? Just like a person's.")),
        s(t("奶奶年纪大了，晚上起来两次……都是去上厕所，没去别的地方。", "Grandma's old. I got up twice in the night... just the bathroom. Nowhere else."), t("孙子，你半夜是不是又出去找信号了？", "Grandson, were you out hunting for signal again in the night?")),
        s(t("人的牙印？那就不是浣熊了……可惜了，浣熊多可爱。", "Human teeth? Then it wasn't a raccoon... shame. Raccoons are so cute."), t("我的假牙昨晚泡在杯子里，你们要不要先查别人？", "My dentures were in a glass all night. Shall we check someone else first?")),
        s(t("奶奶发誓，不是我。我晚上只是……跟浣熊聊了聊天。", "Grandma swears it wasn't me. I only... had a little chat with a raccoon."), t("谁要吃奶奶的腌菜？吃了腌菜就不想吃牛肉干了。", "Who wants Grandma's pickles? Eat those and you won't want jerky.")),
      ),
      r(
        t("拿着手电筒到处照，说话很官方，每句话都以「根据营地规定」开头", "Shine your flashlight everywhere and talk like an official: start your lines with “According to camp rules”."),
        s(t("根据营地规定，所有食物必须锁进储物箱！谁违规了？", "According to camp rules, all food goes in the bear box! Who broke the rules?"), t("最后一个碰零食袋的是谁？", "Who touched the snack bag last?")),
        s(t("我昨晚巡逻到两点，路过你们帐篷的时候……我没注意，我在看湖。", "I patrolled until two. When I passed your tents... I didn't notice. I was watching the lake."), t("你们谁半夜开过车门？我听见「嘀」的一声。", "Did anyone open a car door last night? I heard a beep.")),
        s(t("根据营地规定，牙印要拍照留证。都张嘴，对着手电筒。", "According to camp rules, teeth marks must be photographed. Everyone open up, face the flashlight."), t("谁手上一股鱼腥味……啊，是我的手。", "Whose hands smell of fish... oh. Mine.")),
        s(t("根据营地规定，我发誓，我从来没在湖里……我是说，从来没偷过零食。", "According to camp rules, I swear I've never fished in... I mean, never stolen any snacks."), t("谁再违规，罚他去湖边捡一天垃圾！", "Anyone else breaks the rules picks up litter by the lake all day!")),
      ),
    ],
    culprit: [
      t("抢着说：「我半夜听见零食袋响，出去一看，是一只浣熊！」再学两声浣熊叫。", "Jump in: “I heard the snack bag rustle and went out. It was a raccoon!” Then do two raccoon noises."),
      t("一开始查牙印，你就一直用舌头舔牙，假装牙疼，躲着不让人看你的嘴。", "Once the teeth checks start, keep running your tongue over your teeth like you've got a toothache, and dodge anyone trying to look."),
    ],
  },

  "office-raffle-rigged": {
    roles: [
      r(
        t("口头禅「大家冷静」，自己越说越激动，一直扯领带", "Catchphrase: “Everybody calm down.” Get more worked up each time, tugging at your tie."),
        s(t("大家冷静，抽奖是公平的……我外甥？他今天都没来啊！", "Everybody calm down. The draw was fair... my nephew? He's not even here tonight!"), t("主持人，你再看一眼纸条，是不是念错了？", "MC, look at that slip again. Did you read it wrong?")),
        s(t("大家冷静，我今晚一直在敬酒，箱子我碰都没碰。", "Everybody calm down. I've been making toasts all night. I never went near the box."), t("人事，名单是你做的，我外甥的名字是谁加的？", "HR, you made the list. Who put my nephew's name on it?")),
        s(t("大家冷静！全是我外甥？这……这不是我干的，我发誓！", "Everybody calm down! Every slip is my nephew? This... this wasn't me, I swear!"), t("财务，你一直按计算器，到底在算什么？", "Accountant, you keep tapping that calculator. What are you adding up?")),
        s(t("大家冷静……好吧，重新抽！这次我亲自盯着！", "Everybody calm... fine. Redo the draw! I'll watch it myself!"), t("同意重新抽的，举手！", "Hands up if you want a redraw!")),
      ),
      r(
        t("抱着名单不放，说话像念规章制度，每句话以「按照规定」开头", "Hug the list to your chest and talk like you're reading the rulebook, starting with “Per policy”."),
        s(t("按照规定，名单我核对了三遍，不可能有问题！", "Per policy, I checked that list three times. There's no way it's wrong!"), t("实习生，纸条是你折的，你折的时候看到什么了？", "Intern, you folded the slips. What did you see?")),
        s(t("按照规定，我只管名单，箱子是主持人管的，跟我没关系。", "Per policy, I handle the list. The box was the MC's job. Nothing to do with me."), t("主持人，你抽之前摇箱子了吗？摇了几下？", "MC, did you shake the box before you drew? How many times?")),
        s(t("全是同一个名字？按照规定，这次抽奖作废！", "The same name on every slip? Per policy, this draw is void!"), t("大家把口袋翻出来，按照规定，谁都不能例外。", "Everybody turn out your pockets. Per policy, no exceptions.")),
        s(t("按照规定……重新抽。但名单还用我的，我的名单没问题。", "Per policy... we redo it. But we use my list. My list is fine."), t("老板，您签个字，这次我把名单再核对三遍？", "Boss, sign here, and I'll check the list three more times?")),
      ),
      r(
        t("话筒一直不离手，随时在主持，一紧张就讲冷笑话", "Never put down the mic; you're always hosting, and you crack a terrible joke whenever you're nervous."),
        s(t("让我们恭喜……老板的外甥！掌声在哪里？……没有掌声？", "Let's congratulate... the boss's nephew! Where's the applause?... No applause?"), t("外甥今天来了吗？有请外甥上台……没人？", "Is the nephew here tonight? Please come up on stage... anyone?")),
        s(t("我就是伸手抽了一张，抽之前还说了句吉祥话，手干干净净。", "I just reached in and drew one. I even said a lucky blessing first. Clean hands."), t("实习生，你折的纸条怎么有的厚有的薄？", "Intern, why are some of your slips thicker than others?")),
        s(t("（把箱子倒过来）各位来宾……这个箱子，非常有家庭观念。", "(tipping the box over) Ladies and gentlemen... this box really values family."), t("是谁的字迹？大家都把这个名字写一遍，我们来对笔迹！", "Whose handwriting is this? Everyone write the name down. Let's compare!")),
        s(t("让我们用最热烈的掌声，欢迎……重新抽奖！", "Let's give our warmest applause... for a redraw!"), t("这次谁来抽？反正不是我，我这只手已经不吉利了。", "Who's drawing this time? Not me. This hand is cursed now.")),
      ),
      r(
        t("一直按计算器，一有人问「电动车多少钱」就马上转移话题", "Keep tapping a calculator, and change the subject the moment anyone asks what the e-bike cost."),
        s(t("电动车的账清清楚楚，你们随便查……不过今天先别查。", "The e-bike's paperwork is spotless. Check it yourselves... just not today."), t("老板，您外甥哪天入职的？我这边还没给他发过工资呢。", "Boss, when did your nephew start? I haven't even paid him yet.")),
        s(t("我一直在算今晚的酒水钱，算了三遍，哪有空碰箱子。", "I was adding up the bar tab all night. Three times. No time to touch any box."), t("人事，名单上一共几个人？我数的跟你的不一样。", "HR, how many names are on the list? My count doesn't match yours.")),
        s(t("全是一个名字？我算了一下，中奖概率百分之百。", "Every slip? I ran the numbers: a hundred percent chance of winning."), t("主持人，你手里那张纸条，字迹怎么跟实习生的一样？", "MC, why does the slip in your hand look like the intern's writing?")),
        s(t("重新抽可以，但电动车多少钱，大家就别再问了。", "We can redo the draw. Just stop asking what the bike cost."), t("有谁现在就要看发票的？没有？很好。", "Anyone need to see a receipt right now? No? Good.")),
      ),
      r(
        t("很紧张，手里捏着几张没用完的纸条，开口先「我、我」", "Nervous; clutch a few leftover slips and stammer “I-I” before you speak."),
        s(t("我、我只负责折纸条，别的什么都不知道！", "I-I just folded the slips! I don't know anything else!"), t("主持人，你抽的那张，是从最底下拿的吗？", "MC, did you pull that one from the very bottom?")),
        s(t("我、我折了一下午，两百张，每一张都是对半折的。", "I-I folded all afternoon. Two hundred slips. Every one folded in half."), t("财务，你下午是不是来过放箱子的会议室？", "Accountant, weren't you in the room with the box this afternoon?")),
        s(t("（把手里的纸条藏起来）我、我这几张是多出来的，上面什么都没写！", "(hiding your slips) Th-these are spares. There's nothing written on them!"), t("人事，名单上的名字，是不是你一个一个手写的？", "HR, did you write every name on the list by hand?")),
        s(t("我、我觉得……就这样吧，我还在试用期，不想惹事。", "I-I think... let's just leave it. I'm still on probation. I don't want trouble."), t("我能先回家吗？我、我明天还要早起。", "Can I go home? I-I've got an early start tomorrow.")),
      ),
      r(
        t("站得笔直，回答越短越好，一有人提到球赛眼睛就亮", "Stand at attention, answer in as few words as possible, and light up whenever anyone mentions the game."),
        s(t("报告！我一直守在箱子旁边，一步都没离开过！", "Reporting! I stood by that box all night. Didn't move an inch!"), t("刚才谁靠近过箱子？我记性很好。", "Who went near the box earlier? I've got a great memory.")),
        s(t("九点到十点，我在……巡逻。走廊那边，有电视的那个走廊。", "From nine to ten I was... on patrol. Down the hallway. The one with the TV."), t("你们谁知道今晚的比分？我是说……谁有箱子的钥匙？", "Anyone know tonight's score? I mean... who has a key to the box?")),
        s(t("报告！翻口袋我先来。（翻出一张球票）这、这不是纸条。", "Reporting! Pockets, I'll go first. (pull out a game ticket) Th-that's not a slip."), t("下一个！你，把口袋翻出来！", "Next! You! Turn them out!")),
        s(t("报告！重新抽！这次我守着箱子，真的一步都不离开。", "Reporting! Redo the draw! This time I guard the box. Not one step, for real."), t("谁有意见？没有？解散！", "Any objections? None? Dismissed!")),
      ),
      r(
        t("口头禅「我今年卖了三百万」，很不服气，说话时掰着手指数", "Catchphrase: “I closed three million this year.” Sore loser; count on your fingers as you talk."),
        s(t("我今年卖了三百万，头奖凭什么不是我？", "I closed three million this year. How is that prize not mine?"), t("老板，您外甥今年卖了多少？一单都没有吧？", "Boss, how much did your nephew sell this year? Not a single deal, right?")),
        s(t("我连箱子都没碰，我对自己的运气有信心，用不着碰。", "I never touched the box. I trust my luck. I don't need to."), t("主持人，你抽的时候是不是眯着眼偷看了？", "MC, were you peeking when you drew? I saw your eyes open a crack.")),
        s(t("全是外甥？我就说嘛！三百万的业绩，输给一张纸条！", "All the nephew? I knew it! Three million in sales, beaten by a slip of paper!"), t("我家里人都在等我骑电动车回家，你们说我怎么交代？", "My family's waiting for me to ride home on that e-bike. What do I tell them?")),
        s(t("重新抽！我今年卖了三百万，这个公平我必须要回来！", "Redo the draw! I closed three million this year. I want my fair shot!"), t("谁跟我一起喊？重新抽！重新抽！", "Who's with me? Redraw! Redraw!")),
      ),
      r(
        t("一直盯着笔记本电脑，一被点名就「啪」地合上", "Stare at your laptop, and snap it shut the moment anyone says your name."),
        s(t("抽奖动画是随机的，跟我没关系啊，我就按了个播放。", "The slideshow's random. Nothing to do with me. I just pressed play."), t("你们看清楚了吗？大屏幕上滚的名字，跟纸条上的一样吗？", "Did you see the big screen? Were the scrolling names the same as the slips?")),
        s(t("我整晚都在调投影仪，箱子在哪我都没看见。", "I was fixing the projector all night. I couldn't even tell you where the box was."), t("保安，你说你没离开过，那你九点在走廊看什么呢？", "Security, you never left? Then what were you watching in the hallway at nine?")),
        s(t("我可以查监控！（打开电脑，又马上合上）啊……电脑没电了。", "I can check the cameras! (open the laptop, snap it shut) Ah... battery's dead."), t("要不要看看抽奖动画的回放？……还是算了吧。", "Want to see a replay of the slideshow?... Actually, never mind.")),
        s(t("就这样吧，再抽一次我还得重做动画，今晚不想加班。", "Just let it go. A redraw means redoing the slideshow, and I'm not working overtime tonight."), t("谁坚持要重新抽，谁来帮我做动画？", "Whoever insists on a redraw is making the slideshow with me.")),
      ),
    ],
    culprit: [
      t("装得比谁都生气，第一个喊：「肯定有人做了手脚，必须重新抽！」", "Be more outraged than anyone, and be first to shout: “Someone rigged this. We have to redo the draw!”"),
      t("大家对笔迹的时候，你故意写得歪歪扭扭，说：「我手抖。」", "When everyone compares handwriting, write the name all wobbly and say: “My hand's shaking.”"),
    ],
  },

  "solo-job-interview": {
    roles: [
      r(
        t("特别自信，说话夹着「外语」，被问住了就哈哈大笑", "Supremely confident; sprinkle in fancy foreign words, and laugh loudly whenever you're stumped."),
        s(t("各位好！我是一个会说五种语言的人，很高兴来到……（看一眼墙上的标志）贵公司！", "Hi, everyone! I'm a multilingual team player, thrilled to be here at... (glance at the logo on the wall) ...your company!"), t("请问这一层是二十三楼吧？我没走错吧？", "This is the twenty-third floor, right? I'm in the right place?")),
        s(t("我最大的优点是沟通能力强，五种语言随便切换，比如……「Bonjour」，非常流利。", "My biggest strength is communication. I switch between five languages, like... “Bonjour”. Very fluent."), t("你们的咖啡机还在三楼吗？……我是说，我猜在三楼。", "Is the coffee machine still on the third floor?... I mean, I'd guess it's on the third floor.")),
        s(t("法语？当然可以！Bonjour……merci……croissant！哈哈哈！", "French? Of course! Bonjour... merci... croissant! Hahaha!"), t("不过我觉得，用中文说更能表达我的真诚，您说是不是？", "Though I think my sincerity comes across best in English, don't you agree?")),
        s(t("你们一定要选我，因为我对这家公司……非常非常熟悉，比你们想的还熟。", "You have to hire me, because I know this company... very, very well. Better than you'd think."), t("有什么问题尽管问，我五种语言都能回答……慢慢回答。", "Ask me anything. I can answer in five languages... slowly.")),
      ),
    ],
    culprit: [
      t("讲长处的时候，随便编一句「外语」说出来，比如「哇库哇库，萨瓦迪卡」。", "While listing your strengths, drop one made-up “foreign” phrase, like “Wakka wakka, sawatdee-ka.”"),
      t("有人追问外语，你就马上换话题：「对了，你们年终奖发几个月？」", "If anyone follows up on languages, change the subject fast: “So, how big is the year-end bonus?”"),
    ],
  },

  "solo-weather-report": {
    roles: [
      r(
        t("站得笔直，字正腔圆，手一直在身后的「地图」上比划", "Stand up straight, talk like a newsreader, and keep gesturing at the “map” behind you."),
        s(t("观众朋友们晚上好，下面播报明天的天气。今天……是个特别的日子。", "Good evening, and here's tomorrow's forecast. Today is... a special day."), t("大家今天出门带伞了吗？以后可要记得自己带。", "Did you all bring an umbrella today? From now on, remember to bring your own.")),
        s(t("明天北京晴，上海……（低头翻纸）上海也晴吧，广州……广州有雨，应该是。", "Tomorrow: sunny in Vancouver, Toronto... (shuffling papers) also sunny, I think. Montreal... rain, probably."), t("观众朋友们，你们那里现在是什么天气？告诉我，我帮你们播。", "Viewers at home, what's it like where you are? Tell me, and I'll report it.")),
        s(t("（两腿夹紧）紧急通知！明天特大暴雨，全市停课！请大家……尽快行动！", "(legs crossed) Breaking news! A massive storm tomorrow, every school closed! Everyone, please... act fast!"), t("导播，还有多久结束？我是说……还有什么要补充的吗？", "Producer, how long until we're off? I mean... anything else to add?")),
        s(t("感谢大家的陪伴。明天的天气……就拜托大家多看看天了。", "Thank you for watching. As for tomorrow's weather... keep an eye on the sky for me."), t("有没有人想对我说点什么？没有的话……再见了。", "Anything you'd like to say to me? If not... goodbye.")),
      ),
    ],
    culprit: [
      t("播到一半，说一次：「以后大家就自己看天吧。」", "Halfway through, say it once: “From now on, you'll have to check the sky yourselves.”"),
      t("对着镜头挥两次手，像在告别；为了打掩护，时不时低头看看手里的纸。", "Wave at the camera twice, like a goodbye. To throw everyone off, keep glancing down at your notes."),
    ],
  },

  "love-proposal-subtitles": {
    roles: [
      r(
        t("口头禅「今天必须完美」，一边说一边拼命拍口袋里的小盒子", "Catchphrase: “Today has to be perfect.” Keep patting the little box in your pocket as you talk."),
        s(t("（单膝跪下）今天必须完美……等一下，屏幕上为什么写着「先排队」？", "(drop to one knee) Today has to be perfect... hold on, why does the screen say “Take a number”?"), t("管屏幕的朋友，遥控器一直在你手里，你按什么了？", "Screen guy, you've had the remote the whole time. What did you press?")),
        s(t("我在海边练了十遍下跪角度，只调过一下亮度，别的碰都没碰！", "I practised my kneeling angle ten times by the water. I only touched the brightness once!"), t("现场协调人，我跪下的时候你在屏幕后面晃什么呢？", "Coordinator, what were you doing behind the screen while I was kneeling?")),
        s(t("路人真排上队了？行，先装成海边快闪活动，千万别穿帮！", "People are actually queuing? Fine, tell them it's an English Bay flash mob. Play along!"), t("你们谁兜里有号码牌……我是说，谁去发个号？", "Have either of you got number slips to hand out?")),
        s(t("（再跪下）今天必须完美！盒子我先捂着，来，一起数：一、二、三！", "(kneel again) Today has to be perfect! Box stays shut for now. Count me in: one, two, three!"), t("你们俩看着我的眼睛说，到底是谁改的字幕？", "Look me in the eye, both of you: who changed my words?")),
      ),
      r(
        t("把「遥控器」高高举过头顶，谁伸手抢你就往旁边躲一步", "Hold the “remote” high above your head and sidestep whenever anyone reaches for it."),
        s(t("别碰遥控器！我只调了一下亮度，一个字都没打过！", "Hands off the remote! I only turned up the brightness. Didn't type a single word!"), t("现场协调人，我去插电源的时候，是不是你动过电脑？", "Coordinator, when I plugged in the power cord, did you touch the laptop?")),
        s(t("我刚才在旁边默背流程……呃，核对台词，遥控器一直举在头顶呢。", "I was standing aside... uh, refreshing the vows in my head, remote up here the whole time."), t("求婚的，你口袋怎么哗啦哗啦响，装的是戒指还是糖豆？", "Proposer, why is your pocket rattling? Is that a ring in there or Tic Tacs?")),
        s(t("排队的叔叔阿姨别挤！这是求婚前的互动热身，人人有份啊！", "No pushing in the line, folks! Just a warm-up game before the big moment!"), t("现场协调人，你怎么不去疏散人群，光盯着马路等谁呢？", "Coordinator, why aren't you clearing the crowd instead of staring down the path?")),
        s(t("一、二、三！反正字幕真不是我改的，我连键盘都没摸过！", "One, two, three! Anyway, I didn't touch the caption. My hands are clean!"), t("谁改的谁一会儿去跟排队的路人解释，敢不敢答应？", "Whoever changed it explains things to that whole queue. Deal?")),
      ),
      r(
        t("口头禅「时间来不及了」，一边说一边看手表再抬头看天", "Catchphrase: “We're running out of time!” Check your watch, then squint up at the sky."),
        s(t("时间来不及了，海风马上就大，怎么屏幕还出这种乱子！", "We're running out of time, the wind's picking up, and now the screen goes rogue!"), t("求婚的，不会是你自己太紧张，彩排前输错字了吧？", "Proposer, did you type the wrong thing yourself in a panic?")),
        s(t("我只调过反光亮度，刚才一直在跟……旁边带野餐垫的人聊天气。", "I only tweaked the glare. Since then I've just been... chatting with folks eyeing this lawn."), t("管屏幕的朋友，那份誓词备份文档你怎么半天不敢点开？", "Screen guy, why are you suddenly scared to open the vows backup file?")),
        s(t("时间来不及了！队伍把草坪都占满了，四点前咱们必须清场！", "We're running out of time! This line's taking over the grass. We need it clear by four!"), t("要不我们干脆挪到前面那片海滩求婚，你们觉得呢？", "How about we move the whole proposal down the beach right now?")),
        s(t("一、二、三！我协调过十场求婚，绝不会干砸自己招牌的事！", "One, two, three! Ten proposals I've run, and I'd never sabotage my own gig!"), t("你们两个老实交代，今天到底是谁在偷偷拖延时间？", "Which one of you two has been stalling all afternoon? Spill it!")),
      ),
    ],
    culprit: [
      t("抢先指着身旁的人：「我刚看见你的大拇指按在确认键上了！」", "Point at whoever's beside you first: “I literally saw your thumb on the enter key!”"),
      t("你在等迟到的气球：有人催进度你就往路口张望，说「再等五分钟气氛更好」。", "You're stalling for late balloons: whenever anyone rushes things, scan the road and say “Five more minutes for the vibe.”"),
    ],
  },

  "love-noodle-review": {
    roles: [
      r(
        t("口头禅「这可是祖传手艺」，一说就捏起手指做大厨撒调料的动作", "Catchphrase: “It's a family recipe!” Pinch your fingers like a chef sprinkling salt."),
        s(t("「面条比感情还坨」？谁写的！这可是祖传手艺，根根筋道！", "“The noodles gave up before we did”? Who wrote that! It's a family recipe, pure perfection!"), t("送便当的，是不是你嫌袋子沉，一路边走边发牢骚？", "Courier, were you grumbling on the walk over because the bag felt heavy?")),
        s(t("我在厨房熬了整整两小时汤头，窗台那盆绿萝都能给我作证！", "I simmered that broth for two solid hours! Even the plant pot by the sink watched me work!"), t("把你手机亮出来，你刚才低头打字是在给谁发消息？", "Unlock your phone right now. Who were you typing to a minute ago?")),
        s(t("（探头看隔壁桌）隔壁桌的？我明明摆了颗标准爱心，怎么歪成这样了？", "(peering at the next table) The other table's? I shaped a textbook heart... why is it lopsided?"), t("保温袋拉链开过吧？老实说，路上到底发生什么了？", "You opened the insulated bag on the way here, didn't you?")),
        s(t("（尝一口面）嗯！这可是祖传手艺，哪怕放凉了也是五星级美味！", "(taste a bite) Mmm! It's a family recipe. Even lukewarm, that's five stars easy!"), t("你也尝一口，敢不敢看着我的眼睛说这面坨了？", "Take a bite yourself. Look me in the eye and tell me these noodles gave up!")),
      ),
      r(
        t("双手死死护住怀里的「保温袋」，语速飞快，一停顿就擦嘴角", "Hug an imaginary insulated bag tight, talk fast, and keep wiping the corner of your mouth."),
        s(t("我一路抱着保温袋连咖啡都没停下买，怎么刚送到就有一星差评！", "I cradled this bag the whole way without stopping for coffee, and already a one-star review?!"), t("做便当的，面条出锅的时候你是不是自己就没煮好？", "Cook, be honest: were the noodles already mushy when they left the pot?")),
        s(t("我过马路都走直线，步数记录清清楚楚，手机里干干净净！", "I walked in a straight line the whole way! Check my steps. My phone's squeaky clean!"), t("倒是你，刚才在厨房为什么一直拿身子挡着那个花盆？", "What about you? Why did you keep standing in front of that plant pot?")),
        s(t("（凑去隔壁桌看）怪不得！我就说那颗爱心怎么摆得……呃，看着有点眼生！", "(looking at the next table) No wonder! I thought that heart shape looked... uh, unfamiliar!"), t("既然送串桌了，差评会不会是你试吃的时候自己顺手发的？", "If the bowls got mixed up, did you post that review while testing your own cooking?")),
        s(t("（尝一口面）咳，今天第一口尝啊，弹牙爽滑，差评绝不是我写的！", "(taste a bite) First bite today, obviously! Bouncy and delicious. Zero chance I wrote that!"), t("我夸完了，你敢不敢把你的手机备忘录点开看看？", "There's my review. Now dare to open your Notes app for me?")),
      ),
    ],
    culprit: [
      t("一有人要查手机，马上捂紧屏幕：「这是私人备忘录，谁都不许看！」", "The moment phones come up, cover your screen: “My private notes are off limits!”"),
      t("抢先把锅甩给对方：「那句差评的语气，一听就是你平时吐槽的口吻！」", "Pin it on the other person first: “That phrasing? That sounds just like how you complain!”"),
    ],
  },

  "office-party-speech": {
    roles: [
      r(
        t("保持僵硬的亲民微笑，说话一顿一顿，时不时偷瞄握紧的手心", "Hold a stiff, approachable smile, speak in slow chunks, and sneak peeks at your cupped palm."),
        s(t("各位同事……我最大的贡献是……少开会？谁把我的致辞换了！", "Dear team... my greatest achievement was... cancelling meetings? Who touched my speech!"), t("活动负责人，你不是向我保证今年年会绝对零失误吗？", "Events lead, didn't you promise me zero hiccups tonight?")),
        s(t("我拿平板只按过一次翻页练微笑，连手掌都没完全张开过！", "I only tapped “next” once while practising my stage smile. Kept my hands to myself!"), t("实习生，你守着控制平板半小时，屏幕上闪过什么？", "Intern, you hovered over that tablet for half an hour. What was on the screen?")),
        s(t("（偷瞄手心）大老板爱听是吧？少开会能提升……全员一年的幸福感！", "(peeking at palm) Head office likes it? Right! Fewer meetings boost... team synergy all year!"), t("你们俩别光站着，快帮我补充两点，这十分钟怎么凑满？", "Don't just stand there, back me up! Give me two more bullet points!")),
        s(t("（鞠躬）祝大家新年快乐，明年我们部门……真的少开点会！", "(bow) Happy New Year, team, and next year... fewer meetings for real!"), t("鞠完躬说实话，刚才是谁拿我当脱口秀素材冲业绩？", "Now level with me: which one of you turned me into a stand-up bit?")),
      ),
      r(
        t("口头禅「没问题包在我身上」，一手举对讲机，一手总摸自己的包", "Catchphrase: “No problem, I'm on it!” Hold a walkie-talkie and keep patting your bag."),
        s(t("没问题包在我身上！老板您刚才念得超幽默，全场气氛一下就活了！", "No problem, I'm on it! Boss, that landed great. Super relatable!"), t("实习生，提词器文档是你点开的，怎么挑了这一份？", "Intern, you opened the prompter file. How did that version get up there?")),
        s(t("我只按过翻页键测灯光，忙着准备……神秘主持人的造型呢！", "I only tapped “next” to check the lights! I've been prepping... uh, our mystery MC!"), t("老板，您刚才按平板的时候，手心黑乎乎的写着什么？", "Boss, when you held the tablet, what was all that ink on your palm?")),
        s(t("没问题包在我身上！向大老板汇报：少开会是我们团队的高效秘诀！", "No problem, I'm on it! Tell head office: cutting meetings is our bold new workflow!"), t("实习生，站在新人的角度，你快夸两句少开会有多好！", "Intern, jump in! Tell the big boss how much juniors love fewer meetings!")),
        s(t("（鞠躬）祝大家新的一年红红火火，年会节目精彩不断！", "(bow) Wishing everyone a massive year ahead and an unforgettable party tonight!"), t("待会儿谁上台串场……我是说，谁先把真致辞找回来？", "So who's hosting in five minutes... I mean, who's finding the real speech?")),
      ),
      r(
        t("手指悬在半空假装点平板，谁一看你就像触电一样缩回手", "Hover a finger over an invisible tablet, and snatch it back whenever anyone looks."),
        s(t("我、我只负责按翻页，上面的字真不是我改的，我哪敢开老板玩笑！", "I-I just advance the slides! No way would I write a roast about the boss!"), t("老板，那句话会不会是您昨晚改稿时自己写上去的？", "Boss, are you sure you didn't type that yourself late last night?")),
        s(t("我就按了翻页，顺便对着屏幕……练了练普通话，千万别翻历史记录！", "I only pressed next and used the screen to... practise speaking. Don't check the history!"), t("活动负责人，你包里露出来那团毛茸茸的假发是谁的？", "Events lead, why is there a fluffy wig sticking out of your bag?")),
        s(t("报告大老板！少开会以后，我有双倍的时间努力干活、热爱公司！", "Reporting to head office! Fewer meetings means double the time to grind for this company!"), t("老板，还剩七分钟，要不您再展开讲讲怎么少加班？", "Boss, seven minutes left. Want to promise less overtime next?")),
        s(t("（鞠躬）祝公司蒸蒸日上，祝我顺利转正……稿子真不是我换的！", "(bow) Here's to a big year and passing probation... I swear I didn't swap that file!"), t("你们两位老实说，是谁想靠这条年会视频爆红出圈？", "Between you two, who was hoping a clip of this would blow up online?")),
      ),
    ],
    culprit: [
      t("抢先指着平板：「肯定是云文档串台了！」趁机伸手想关掉上传记录。", "Point at the tablet first: “The cloud sync glitched!” and try to close the upload log."),
      t("忍不住得意地说一句：「不过刚才那句吐槽要是发上网，绝对能火！」", "Let your pride slip once: “Honestly though, if that clip went online, it'd go viral!”"),
    ],
  },

  "office-fridge-label": {
    roles: [
      r(
        t("双手宝贝似的捧着「空饭盒」，每说一句就心疼地往盒子里瞄一眼", "Cradle an imaginary empty lunchbox like a treasure and peer sadly inside after every line."),
        s(t("我的饺子呢！我大清早辛辛苦苦装进饭盒的，怎么只剩一张纸条了！", "My dumplings! I packed this container first thing this morning, and now there's just a note!"), t("路过的同事，你嘴上说路过，站我空饭盒前盯什么呢？", "Passer-by, if you're just passing through, why are you hovering over my empty box?")),
        s(t("饭盒空了当然是因为遭了贼！我今天带的可是拿手好菜……别看垃圾桶！", "It's empty because somebody raided it! Handmade from scratch... don't look in the bin!"), t("你说你来接水，背后藏着一双筷子干什么？怎么还沾着土？", "If you're here for water, why hide chopsticks behind your back. And is that dirt on them?")),
        s(t("当组长要洗全公司的饭盒？我郑重声明，我今天一口饺子都没吃过！", "Team lead washes every container in the office? For the record, I didn't eat a single dumpling!"), t("你平时最想升职，不会是你自己贴通知、自己吃光了吧？", "You've wanted team lead all quarter. Did you stick that note up and eat them yourself?")),
        s(t("（对着冰箱举手）我对茶水间冰箱发誓，要是我贴的通知，罚我擦一年微波炉！", "(hand raised to the fridge) I swear to this fridge: if I wrote that note, I'll scrub the microwave all year!"), t("轮到你了，把筷子亮出来对着冰箱发个毒誓！", "Your turn. Bring out those chopsticks and swear to the freezer!")),
      ),
      r(
        t("口头禅「我就路过接杯水」，两只手一直背在身后藏着「筷子」", "Catchphrase: “Just passing through for water.” Keep both hands behind your back hiding “chopsticks”."),
        s(t("我就路过接杯水！谁这么缺心眼，在冰箱门上贴假升职通知？", "Just passing through for water! Who sticks a fake promotion memo on the breakroom fridge?"), t("饭盒主人，纸条偏偏贴在你盒上，不会是你自导自演吧？", "Lunchbox owner, that note's right on your lid. Did you stage this whole thing?")),
        s(t("我拿筷子是为了回工位办点……盆栽私事，连冰箱把手都没碰过！", "These chopsticks are for... a private desk-plant task! I didn't even touch the fridge handle!"), t("你说饺子是自己包的，盒底怎么印着楼下水饺店的打包油印？", "If you folded those dumplings yourself, why does your box smell like the shop downstairs?")),
        s(t("洗全办公室的饭盒？我就路过接杯水，打死不当这个冤大头组长！", "Wash everyone's Tupperware? Just passing through for water! Count me out of team lead!"), t("你刚才怎么连喝两杯水，是不是偷吃了什么特别咸的东西？", "Why have you been eyeing the water cooler? Eat something way too salty?")),
        s(t("（对着冰箱立正）我对冰箱发誓，谁贴了那张假通知，谁下周顿顿吃剩菜！", "(standing tall before the fridge) I swear to the ice maker: whoever taped that note eats cold leftovers all week!"), t("敢不敢跟我握个手，看看是谁手心在冒虚汗？", "Shake on it right now. Let's see whose palm is sweating!")),
      ),
    ],
    culprit: [
      t("说漏嘴抢先问：「那盒饺子是不是咸得发苦？……我是说闻着挺咸！」", "Slip up while accusing the other: “Bet those dumplings were way too salty... I mean, they smell salty!”"),
      t("有人往垃圾桶或橱柜看，你就一步挡在前面：「茶水间卫生归我管！」", "Whenever anyone glances at the bin or counter, step in front of it: “Leave the kitchen tidy-up to me!”"),
    ],
  },

  "crime-museum-squeak": {
    roles: [
      r(
        t("说话文绉绉，站得笔直，人一直横着挪步挡住身后的「说明牌」", "Speak grandly, stand ramrod straight, and sidestep to keep blocking the “label” behind you."),
        s(t("各位贵宾请看，这件古玉雕……（嘎！）成何体统！展柜里怎么有只绿鸭子！", "Distinguished donors, behold this ancient jade... (squeak!) Outrageous! Why is there a green duck in the case!"), t("安保员，你不是保证一秒都没离开过展厅吗？", "Security, didn't you swear you never left this gallery for one second?")),
        s(t("本馆长只在挂牌时扶过外框，大家看展柜就好，不必细看我身后的年份！", "I only touched the outer frame to hang the plaque. Eyes on the case, never mind the century behind me!"), t("布展志愿者，你擦玻璃擦了半天，没发现玉雕变洗澡鸭了吗？", "Volunteer, you polished that glass for ages. You didn't notice jade turning into rubber?")),
        s(t("咳！捐助人果然有品位，古典与童趣碰撞，正是本馆先锋策展的巧思！", "Ahem! Our donor has vision! Ancient craft meets bath-time whimsy. A bold curatorial triumph!"), t("既然你们都想邀功，谁说得出这只绿鸭子底下印着什么字？", "If you two claim credit, tell me what's stamped under that rubber duck!")),
        s(t("（摆出庄重合影姿势）欢迎莅临本馆，聆听跨越百……千年的清脆回响！", "(strike a dignified photo pose) Welcome to our gallery, where centuries... uh, millennia squeak to life!"), t("合影拍完了，都把手心摊开，看看谁手上写着数字！", "Photo's done. Now palms up, everyone: let's see who's got numbers written on their hand!")),
      ),
      r(
        t("口头禅「安保滴水不漏」，背着手踱正步，时不时蹭掉鞋上的亮片", "Catchphrase: “Security is airtight.” Pace with hands behind your back, scraping glitter off your shoes."),
        s(t("报告馆长！安保滴水不漏，我一直钉在这儿，连只蚊子都没飞进去过！", "Curator! Security is airtight! I stood right here and not even a moth got past me!"), t("布展志愿者，刚才就你领了展柜钥匙，钥匙现在在哪儿？", "Volunteer, you signed out the display-case key earlier. Where is it right now?")),
        s(t("我十分钟前刚巡查过展柜锁……鞋上闪光的是地板蜡，绝不是练舞的亮片！", "I checked the lock ten minutes ago... and that sparkle on my shoes is floor wax, not dance glitter!"), t("馆长，您后背死死贴着说明牌干嘛，年代不会多写了一百年吧？", "Curator, why are you glued to that plaque? Did you get the date wrong by a century?")),
        s(t("其实这鸭子颇有舞台神韵！安保行为艺术，捐助人买它绝对有眼光！", "Actually, that duck has real stage presence! Security performance art. Worth every dollar!"), t("大家都说是自己放的，那真正的古玉雕现在锁在几号柜？", "Everyone wants credit now, huh? Then where's the real jade carving stashed?")),
        s(t("（立正敬礼合影）安保滴水不漏，本馆每一只鸭子都享受特级护卫！", "(salute for the photo) Security is airtight: every duck in this museum is under maximum guard!"), t("拍完照别动，刚才谁一直攥着拳头不敢张开手？", "Hold it right there. Who's been clenching their fist this whole time?")),
      ),
      r(
        t("手里拿块「抹布」对着空气狂擦，一被点名就慌张喊「我不知道啊」", "Frantically wipe the air with an imaginary cloth, blurting “I don't know!” whenever named."),
        s(t("我不知道啊！我只负责擦外面的玻璃，刚才擦的时候它还没嘎嘎叫呢！", "I don't know! I only wiped the outside of the glass, and it definitely didn't quack earlier!"), t("馆长，会不会是您自己放进去测试展厅回音的？", "Curator, didn't you put it in there yourself to test the acoustics?")),
        s(t("我五分钟前擦完就把钥匙挂好了……反正没被游客当纪念品买走！", "I wiped the case five minutes ago and hung the key right up... nobody bought it at the gift shop!"), t("安保员，你说一步没离开，那刚才在休息室对着镜子扭腰的是谁？", "Security, if you never left your post, who was rehearsing dance moves in the hallway mirror?")),
        s(t("我不知道啊……不过这只鸭子被我擦得锃亮，镇馆之宝也算我半份功劳吧！", "I don't know... though I buffed that glass to a mirror shine, so half the credit's mine!"), t("捐助人现在就要验货，你们俩谁敢去把真玉雕请出来？", "The donor's ready to wire the money. Which of you dares fetch the real jade right now?")),
        s(t("（举着抹布比耶合影）欢迎参观本馆，连橡皮鸭都是纤尘不染的哦！", "(flash a peace sign with your cloth) Welcome to our museum, home of the cleanest rubber duck in town!"), t("别光顾着笑，你们俩谁成心想证明咱们安保有漏洞？", "Quit smiling: which one of you was trying to prove our security's a joke?")),
      ),
    ],
    culprit: [
      t("故意敲敲展柜玻璃：「你们看这锁松松垮垮，谁都能开，安保漏洞太大了！」", "Tap the glass pointedly: “Look how flimsy this lock is. Anyone could pop it open, terrible security!”"),
      t("储物柜号码写在你手心：每次有人提「手」或「柜子」，你就赶紧把手揣进兜里。", "The locker number's written on your palm: whenever hands or lockers come up, shove that hand in your pocket."),
    ],
  },

  "palace-dragon-robe": {
    roles: [
      r(
        t("说话细声细气，兰花指一翘一翘地挑剔空气里的「线头」", "Speak in a soft fussy voice, pinching invisible loose threads out of the air."),
        s(t("哎哟！龙袍怎么短了三寸，底下还缝了一圈小黄鸭！我的针脚从不出错！", "Good heavens! Three inches short, with a border of little yellow ducks?! My stitches never err!"), t("礼仪官，五更天只有你在殿里踱步，你动过衣架没有？", "Ceremonial officer, you were pacing the hall before dawn. Did you touch the stand?")),
        s(t("我昨晚只整理过箱笼里的备用袍服……有几道睡褶子也是再正常不过！", "Last night I was merely airing out... the spare robe! A few blanket-like creases mean nothing!"), t("礼仪官，你怀里死死抱着的布卷是什么，腰带上怎么还闪着金线？", "Officer, what's that fabric roll you're hugging, and why is your belt glinting with gold thread?")),
        s(t("皇上圣明！春江水暖鸭先知，这圈小鸭正是下官苦思三天的新款御绣！", "His Majesty has exquisite taste! Ducks herald spring prosperity. My boldest embroidery yet!"), t("礼仪官，你说是你设计的，那下摆一共绣了几只小鸭子？", "Officer, if it was your grand design, how many little ducks are on that hem?")),
        s(t("（跪拜）恭祝吾皇万岁，龙袍加身，福泽绵长……剪刀我可没碰过！", "(kneel) Long live Your Majesty, may fortune grace every stitch... and I never touched the shears!"), t("礼仪官，磕头的时候你老往自己袖口里偷瞄什么呢？", "Officer, why do you keep squinting into your own cuff while we bow?")),
      ),
      r(
        t("口头禅「大典讲究庄严」，迈一步停一顿，时不时低头偷瞄袖口", "Catchphrase: “Dignity above all.” Walk in stately pauses and sneak looks at your cuff."),
        s(t("大典讲究庄严！龙袍短成七分裤还绣小鸭子，满朝文武都要笑掉大牙！", "Dignity above all! A cropped dragon robe with bath-time ducks will make the court a laughingstock!"), t("掌衣官，针线剪刀全归你管，不是你剪短的还能是谁？", "Wardrobe keeper, you hold every needle and shear in this palace. Who else could cut it?")),
        s(t("本官一直在默背……核查大典礼数，怀里这卷只是铺丹陛的红绸！", "I spent all morning... reviewing the ceremony order! This roll is plain red silk for the steps!"), t("掌衣官，备用龙袍怎么皱得像被人当被子盖了一整宿？", "Wardrobe keeper, why does the spare robe look like somebody slept under it all night?")),
        s(t("大典讲究庄严，小鸭纹样正显天子亲民！这套新礼制本官筹划已久！", "Dignity above all, yet humble ducks show royal warmth! I planned this update months ago!"), t("掌衣官，既然整件都要改成同款，你怀里还有多余的小鸭布吗？", "Wardrobe keeper, since the whole robe needs matching ducks, got any more of that cloth on you?")),
        s(t("（跪拜）愿吾皇江山永固，岁岁平安……乱剪御衣的人绝不是微臣！", "(kneel) May Your Majesty's reign stand eternal... and your humble officer never snipped a thread!"), t("敢不敢把咱俩的腰带都亮出来，看看谁上面刚补过金线？", "Care to compare belts right now and see whose has fresh gold thread stitched in?")),
      ),
    ],
    culprit: [
      t("有人往你腰上看，马上拿布卷挡住肚子：「别看我，先查针线匣！」", "Whenever anyone glances at your waist, shield your belt with your fabric roll: “Check the sewing box first!”"),
      t("抢着夸绣边说漏嘴：「你们看这圈小鸭子，把剪口遮得多严实……多精致！」", "Praise the trim a bit too specifically: “See how neatly those ducks hide the jagged cut... I mean, frame the hem!”"),
    ],
  },

  "palace-lantern-wish": {
    roles: [
      r(
        t("口头禅「字体必须端正」，背着手一字一顿，手指在空中比划笔画", "Catchphrase: “Impeccable brushwork!” Hands behind your back, tracing strokes in the air."),
        s(t("字体必须端正！主灯怎么写着「明天全体睡到午时」？谁换的灯面！", "Impeccable brushwork! Why does the main lantern say “Let everyone sleep until noon”?!"), t("巡夜侍卫，昨晚灯棚归你值守，怎么让人把词都改了？", "Night guard, you were watching the lantern pavilion. How did this get past you?")),
        s(t("本总管巡查时只把最高那盏灯往上挂了三尺，低处这盏碰都没碰！", "On my rounds I only raised the highest lantern three feet... purely for symmetry!"), t("宫廷画师，这灯纸裁得方方正正，是不是你画案上的刀干的？", "Court painter, look how cleanly that panel's trimmed. Wasn't that your paper knife?")),
        s(t("今晚先守夜到天亮？本总管年事已高要养神，你们两个年轻人替我盯着！", "Stay awake till sunrise first? A steward needs his rest. You two youngsters take the watch!"), t("巡夜侍卫，熬夜本来就是你的本职差事，今晚包你身上了吧？", "Night guard, staying up is literally your job. You've got tonight covered, right?")),
        s(t("（高举灯笼）我许愿宫中匾额字字工整，再也别出难写的繁体字！", "(raising the lantern) My wish: tidy calligraphy across the palace, and no tricky characters!"), t("来，大家都把袖子抖一抖，看谁袖里藏着原来的灯纸！", "Now shake out your sleeves, everyone! Let's see who's hiding the original panel!")),
      ),
      r(
        t("摸着下巴自恋地欣赏画作，谁凑近「龙头」你就伸手挡住", "Stroke your chin admiring your art, and shield the “dragon's face” whenever anyone leans close."),
        s(t("哎呀，这几笔懒觉字毫无章法，可别连累了我在灯侧画的绝世游龙！", "Ugh, such sloppy lettering right next to my masterpiece of a painted dragon!"), t("灯会总管，全宫就你天天挑别人的字，不会是你亲手改的吧？", "Festival steward, you're the one obsessed with calligraphy. Wasn't this your brush?")),
        s(t("我整晚都在专心点染龙鳞，大家看字就行，千万别凑近盯着龙脸瞧！", "I spent all night shading dragon scales! Just read the wish, no need to squint at the dragon's face!"), t("巡夜侍卫，三更天我出来洗画笔怎么没见你人，你溜哪儿去了？", "Night guard, when I washed my brushes at midnight, your post was empty. Where were you?")),
        s(t("让我守夜到天亮？画师熬夜会伤灵气的，我已经画了一宿，必须先睡！", "Me, stay up till dawn? Artists need beauty sleep! I painted all yesterday. I'm off to bed!"), t("灯会总管，灯会是你领的差事，今晚头班岗不该你站吗？", "Steward, it's your festival. Shouldn't you take the first watch yourself?")),
        s(t("（高举灯笼）我许愿本画师丹青流芳百世，谁也别乱动我的灯面！", "(raising the lantern) I wish for eternal fame for my brushwork, and hands off my lanterns!"), t("你们两个说实话，昨天是谁困得念叨想睡到日上三竿？", "Tell the court: which one of you spent all yesterday sighing about sleeping till noon?")),
      ),
      r(
        t("先打一个大大的哈欠，一听见有人点名就「啪」地跺脚立正", "Start with a huge yawn, then stomp to attention the instant anyone calls your name."),
        s(t("（打哈欠）报告总管！属下巡夜一切正常……啊？睡到午时？真能放假吗？", "(yawn) Reporting! All quiet on night patrol... wait, sleep till noon? Is that official?"), t("宫廷画师，灯面都是你亲手糊上去的，你糊的时候没看字吗？", "Court painter, you pasted every panel onto the frames. Didn't you read it?")),
        s(t("（打哈欠）昨晚我一直在西偏殿外……听动静，故事可精彩了，绝没偷懒！", "(yawn) Last night I was over by the west hall... keeping an ear out! Gripping stuff, zero slacking!"), t("灯会总管，那盏「国泰民安」你为什么挂得连梯子都够不着？", "Steward, why did you hang the prosperity lantern too high for anyone to read?")),
        s(t("还要守到天亮？！我眼皮都打架了，谁换的愿望谁自己留下来守夜！", "Stay awake till sunrise?! My eyelids are staging a mutiny! Whoever wrote that wish stays up!"), t("宫廷画师，你不是刚吹嘘自己整夜作画不困吗，今晚你最精神吧？", "Painter, didn't you brag about working through the night? Sounds like you're wide awake!")),
        s(t("（高举灯笼）我许愿四海升平，以后当差顿顿有肉、夜夜好眠！", "(raising the lantern) I wish for peace in the realm and eight hours of sleep every night!"), t("愿许完了，你们俩谁袖子里哗啦响，敢不敢掏出来看看？", "Wish made. Now whose sleeve is crinkling like folded paper?")),
      ),
    ],
    culprit: [
      t("抢先指着灯面：「这笔迹睡眼惺忪的，一看就是旁边这位写的！」", "Point at the lantern first: “Look at that sleepy handwriting. Clearly written by the person next to me!”"),
      t("原灯纸折在你袖里：每次有人提「袖子」或让你举高双手，你就赶紧捂住手腕。", "The original panel's folded in your sleeve: whenever sleeves come up or hands go high, clutch your wrist."),
    ],
  },

  "show-talent-mute": {
    roles: [
      r(
        t("播音腔字正腔圆，每说完半句自己配一声「噗——」，再死死抿嘴憋笑", "Booming TV host voice; let out a “pffbbt” mid-sentence and bite your lip hard not to laugh."),
        s(t("欢迎来到才艺秀总决赛现场——（噗——）谁干的！我的庄严开场全毁了！", "Welcome to the talent show grand final... (pffbbt!) Who did that! My big intro is ruined!"), t("音效师，音控台就你一个人坐着，你刚才偷按哪个键了？", "Sound tech, you're the only one at the desk. Which button did you just hit?")),
        s(t("我去后台只是想……核对一下刚才嘉宾名字的录像，话筒开关我可没乱动！（噗——）", "I only went backstage to... check the rehearsal tape! I never touched the mic board! (pffbbt!)"), t("你说每个按钮都贴了标签，那你现在当场按一下静音键给我看？", "If every button's labelled, go ahead and hit mute right now. Which one is it?")),
        s(t("（一脸庄重）今夜星光璀璨（噗——），梦想在此刻庄严绽放！", "(deadly solemn) Tonight the stars shine bright (pffbbt!), and dreams take flight with grace!"), t("导演看着呢，音效师，轮到你拿冠军麦来一段深情示范了！", "Director's watching, sound tech. Grab the mic and give us pure solemnity!")),
        s(t("准备喊口号：星光大舞台，有才你就来——（噗——）绝对不是我设的！", "Slogan time: Big Dream Stage, let your talent roar... (pffbbt!) Definitely wasn't me!"), t("你刚才为什么一直偷瞄手机屏幕，恢复开关是不是在你手机上？", "Why do you keep peeking at your phone? Is the reset button open on your screen?")),
      ),
      r(
        t("口头禅「纯属设备问题」，一手按单边耳机，一手在空中乱戳按钮", "Catchphrase: “Equipment issue!” Press one ear like a sound engineer and jab invisible buttons."),
        s(t("纯属设备问题！我两只手都离开推子了，绝对没按恶搞音效！", "Equipment issue! Look, both hands off the faders. I didn't trigger a thing!"), t("节目主持，麦克风一直在你嘴边，不会是你自己配的气声吧？", "Host, that mic's an inch from your mouth. Sure that raspberry wasn't you?")),
        s(t("我的音控台标签齐整得很，左边掌声右边礼花……大概吧，反正没按错！", "My desk is clearly labelled! Left button's applause, right's confetti... probably, anyway it's fine!"), t("节目主持，你刚才溜去录像间想删哪段彩排视频，心虚什么？", "Host, why were you sneaking around trying to delete the rehearsal footage earlier?")),
        s(t("（挺胸严肃）致敬每一位追梦人（噗——），纯属艺术的共鸣！", "(chest out, deadpan) Salute to every dreamer (pffbbt!), where sound meets the soul!"), t("我忍住没笑场！节目主持，你肩膀怎么抖得跟筛子似的？", "I kept a straight face! Host, why are your shoulders shaking like that?")),
        s(t("星光大舞台，有才你就来！纯属设备问题，谁恶搞谁上台独唱！", "Big Dream Stage, let your talent roar! Equipment issue. Whoever rigged this sings solo!"), t("敢不敢把咱俩手机都解锁摆桌上，看谁挂着遥控软件？", "Unlock your phone on the desk right now. Let's see who's running a soundboard app!")),
      ),
    ],
    culprit: [
      t("抢先怪硬件：「肯定是无线麦串了隔壁喜剧台的频！」死活不让人看你手机。", "Blame the hardware first: “The wireless mic crossed signals with the comedy studio!” and guard your phone."),
      t("恢复键在你手机里：有人提「手机」或「开关」，你就偷按口袋，还憋不住想笑。", "The reset's on your phone: whenever phones or switches come up, tap your pocket and fight a grin."),
    ],
  },

  "show-pet-finalist": {
    roles: [
      r(
        t("夹着甜甜的主播腔，一出状况就定格成八颗牙的夸张假笑", "Sweet presenter voice; freeze in a giant eight-tooth fake smile whenever anything goes wrong."),
        s(t("今晚的萌宠总冠军就是……（假笑）一只毛绒拖鞋？谁换的大屏照片！", "And tonight's cutest pet champion is... (big fake smile) a fluffy slipper?! Who swapped the photo!"), t("投票管理员，后台电脑一直是你守着，拖鞋怎么混进来的？", "Voting mod, you've been guarding the laptop all night. How did footwear win?")),
        s(t("我全程公正中立，顶多……顺手点过一下红心测网速，拖鞋票绝不是我刷的！", "I am strictly neutral! At most I... tapped the heart button once to test Wi-Fi, not for a slipper!"), t("现场助理，你怀里紧紧抱着的明明是只鞋盒，另一只拖鞋在里面吧？", "Floor assistant, you're literally hugging a shoe box. Is the matching left slipper in there?")),
        s(t("（假笑）喜报！原冠军萌宠钦点拖鞋当搭档，今晚颁双冠军大礼包！", "(fake smile) Great news, chat! The winning pup insists on co-starring with the slipper. Double prize bags!"), t("多出来的那份宠粮礼包谁出钱？你们两个谁去跟导演报账？", "Where's the second prize bag coming from? Which of you is telling the producer?")),
        s(t("（双手斜举摆颁奖姿势）恭喜毛绒双冠王闪耀出道！反正我绝不造假！", "(arms out in an awards pose) Crown the pet and the slipper! My hands are clean!"), t("来，谁手机相册里存着成堆的拖鞋商品图，敢不敢亮出来？", "Alright, whose camera roll is full of slipper product shots? Show the room!")),
      ),
      r(
        t("口头禅「数据完全正常」，张开双臂像老母鸡一样挡在「电脑」前", "Catchphrase: “The data is completely normal.” Spread your arms to shield your “computer”."),
        s(t("别碰键盘！数据完全正常，后台显示这只拖鞋拿了百分之百满票！", "Back off the keyboard! The data is completely normal: one hundred percent of votes for Slipper!"), t("现场助理，开播前你在我工位边转悠，是不是碰过鼠标？", "Floor assistant, you were lurking by my desk before air. Did you click my mouse?")),
        s(t("票数偏高是因为……网友太热情了！我、我待会儿再悄悄核对一遍就好。", "The numbers look big because... our fans are very passionate! I'll, uh, double-check them quietly later."), t("主播，你说你绝对中立，后台怎么有一票是从你手机投给自家猫狗的？", "Presenter, if you're so neutral, why did one vote come straight from your own phone?")),
        s(t("数据完全正常！萌宠配拖鞋热度翻倍，正好把两个第一名合并结算！", "The data is completely normal! Pet plus slipper doubles engagement. Math checks out!"), t("主播，待会儿拖鞋上台不会汪汪叫，你准备怎么采访它？", "Presenter, a slipper can't bark into the mic. How are you interviewing it live?")),
        s(t("（推眼镜摆颁奖姿势）经后台权威核验，本届双冠军实至名归！", "(strike a trophy-handover pose) Verified by the data desk: two champions, zero recount!"), t("颁奖归颁奖，你们谁正准备趁热度挂链接卖同款拖鞋？", "Trophies aside, who's waiting to drop a shopping link for matching slippers?")),
      ),
      r(
        t("双臂把「鞋盒」箍在胸口，谁问一句你就抱紧一分往后缩", "Hug an imaginary shoe box tight to your chest, squeezing harder whenever questioned."),
        s(t("别盯我的鞋盒！这里面空空的什么都没有，我连后台密码都不知道！", "Stop staring at my box! There's nothing in here, and I don't even know the computer password!"), t("主播，冠军手卡一直攥在你手里，你开播前没核对照片吗？", "Presenter, you held the cue cards all afternoon. Didn't you check the winner's photo?")),
        s(t("我抱盒子只是收点……道具！软乎乎的那种。我精神着呢，一点都不困！（打哈欠）", "This box just holds... props! Soft, fluffy props. And I'm wide awake, not sleepy at all! (yawn)"), t("投票管理员，一只拖鞋拿满票你也说正常，后台数据真是人投的吗？", "Voting mod, how does footwear sweep a poll unanimously unless your numbers are cooked?")),
        s(t("让真冠军叼着拖鞋领奖？行倒是行，可谁都不许拿我怀里这只盒子凑数！", "Let the real pet carry the slipper on stage? Fine, just keep everyone's paws off my box!"), t("你们两个谁去休息室跟狗主人谈双份奖品的事？", "Which one of you is negotiating with the pet's owner backstage?")),
        s(t("（单手抱盒单手颁奖）有请史上最保暖的萌宠总冠军登台领奖！", "(one arm hugging the box, one arm presenting) Give it up for the coziest champion in show history!"), t("老实交代吧，你们俩谁家里压了一仓库毛绒拖鞋卖不出去？", "Fess up, you two: who's got crates of unsold fluffy slippers in their garage?")),
      ),
    ],
    culprit: [
      t("忍不住带货腔夸一句：「不过这拖鞋绒毛多厚实，上镜比真宠物还显眼！」", "Slip into sales mode: “Honestly, look at that thick plush fleece. Way more photogenic than a terrier!”"),
      t("手机里有商品图：一有人提「手机」或「库存」，你就赶紧把手机往后兜里塞。", "Product photos are on your phone: whenever phones or stock come up, shove your phone in your back pocket."),
    ],
  },

  "family-banquet-lobster": {
    roles: [
      r(
        t("口头禅「先别动筷子让我拍一张」，一手举手机拍照，一手死死夹紧手提包", "Catchphrase: “Nobody touch a chopstick till I get a photo!” Snap pics with one hand, clamp your handbag with the other."),
        s(t("先别动筷子让我拍一张……拍啥呀，八号桌连根龙虾须都没见着！", "Nobody touch a chopstick till I get a photo... of what, an empty platter?! Where's our lobster!"), t("表弟，你刚才满场乱窜，是不是半路把龙虾端去角落啃了？", "Cousin, you've been darting around all night. Did you intercept the lobster yourself?")),
        s(t("我一直坐主位修图，包里鼓鼓囊囊的只是……几包备用纸巾，绝没藏海鲜！", "I never left my chair! And my handbag's only bulging with... extra napkins, definitely not dinner!"), t("新娘的同学，你跟满桌人都不说话，拍了一晚上菜发给谁看呢？", "Bride's classmate, you haven't said two words, yet you're texting photos of every dish. To who?")),
        s(t("先吃完龙虾能抽蜜月游大奖？！快站起来找，看哪桌转盘上有两只龙虾！", "First table to finish the lobster wins a honeymoon raffle?! Stand up. Check who's got two platters!"), t("表弟，你个子高眼神好，对面那桌是不是正啃龙虾钳子呢？", "Cousin, look across the hall: is that table over there cracking into a second lobster?")),
        s(t("（举杯）祝表哥表嫂百年好合，早生贵子——龙虾真不是大姨动的！", "(raise a glass) Here's to a lifetime of bliss for the couple. And Auntie didn't touch that lobster!"), t("喝喜酒前说清楚，刚才谁拦着传菜小哥嘀嘀咕咕来着？", "Before we drink: who was whispering to the waiter out in the aisle earlier?")),
      ),
      r(
        t("鼓着腮帮子嚼空气「甜品」，屁股像装了弹簧一样坐下又站起来", "Chew imaginary dessert with puffed cheeks, bouncing up from your chair and sitting back down."),
        s(t("（咽下一口）我就去甜品台拿了个杨枝甘露，回来怎么大龙虾没影了！", "(swallowing) I went for one mango pudding at the dessert bar and our whole lobster vanished!"), t("大姨，刚才八号桌就您守着手机坐这儿，龙虾路过您能没看见？", "Auntie, you were sitting right here with your camera ready. How did a lobster slip past you?")),
        s(t("我就绕着舞台走了一圈……桌上的八号牌摆得挺正，大家千万别翻它！", "I just strolled near the stage... and our Table Eight card looks totally normal, don't touch it!"), t("大姨，您手提包扣子都快崩开了，怎么飘出一股烤餐包的黄油味？", "Auntie, your purse won't even snap shut. Why does it smell like warm dinner rolls?")),
        s(t("蜜月旅行大奖？！没龙虾我们把葱姜汁拌面吃完算不算数？快去追回来！", "A honeymoon raffle?! If we lick an empty plate clean does it count? Let's hunt that lobster down!"), t("新娘的同学，你刚才一直朝对面那桌瞄，那边坐着你老熟人吧？", "Bride's classmate, you kept glancing across the room. Got a friend at that table?")),
        s(t("（举杯）祝哥嫂新婚快乐，甜甜蜜蜜——我只吃甜品，真没碰龙虾！", "(raise a glass) Congrats to the newlyweds, sweet as cake. And it wasn't me, I stuck to dessert!"), t("你们俩谁好面子，拿咱们八号桌的大菜去对面还人情了？", "Alright, which one of you used Table Eight's lobster to pay back a favour across the hall?")),
      ),
      r(
        t("开口先客气欠身说「不好意思打扰一下」，大拇指一直在手机上盲打", "Bow politely with “Sorry to interrupt” before every line, thumbs flying on your phone."),
        s(t("不好意思打扰一下，我是新娘同学，从开席到现在连片龙虾壳都没见过！", "Sorry to interrupt. I went to school with the bride, and I haven't seen a single lobster shell!"), t("表弟，你端着小蛋糕坐回来的时候，确定看清这是八号桌了吗？", "Cousin, when you came back with your cake, were you even sure this was Table Eight?")),
        s(t("我低头发消息只是……跟没赶上酒席的朋友分享喜气，连座位都没离开过！", "I've just been texting... banquet updates to a friend who missed out! Never left my seat!"), t("大姨，刚才服务生端大盘子经过过道时，您冲人家招手干什么了？", "Auntie, when the server walked down the aisle earlier, why did you wave him over?")),
        s(t("不好意思打扰一下，为了抽旅游大奖，咱们现在去隔壁桌借只虾头行吗？", "Sorry to interrupt, but for a honeymoon prize, could we borrow a lobster shell from Table Nine?"), t("对面那桌刚才冲咱们八号桌遥敬了一杯，是在谢你们哪一位？", "That table across the room just raised their glasses at us. Who were they thanking?")),
        s(t("（举杯）祝新娘新郎白头偕老，永结同心——龙虾绝对不是我截走的！", "(raise a glass) Wishing the bride and groom endless happiness. And it wasn't me!"), t("喜酒喝完了，今晚是谁嗓门最大一直嫌酒店上菜太慢的？", "Toast is done. Now who's been complaining loudest about the terrible service tonight?")),
      ),
    ],
    culprit: [
      t("扯着嗓子抱怨：「这家酒楼服务太差了，肯定是传菜员自己端错了桌！」", "Complain loudly about the venue: “The service here is atrocious. The waiter clearly dropped it at the wrong table!”"),
      t("有人往对面那桌看，你就站起来敬酒挡住视线：「别往外桌瞅，多不礼貌！」", "Whenever anyone looks at the table across the room, block their view: “Don't stare at other tables, it's rude!”"),
    ],
  },

  "show-magic-rabbit": {
    roles: [
      r(
        t("口头禅「见证奇迹吧」，每说一句都要潇洒地甩一下空气披风", "Catchphrase: “Witness the impossible!” Flourish an invisible cape every time you speak."),
        s(t("见证奇迹吧！活兔子瞬间变成了毛绒玩具……咳，这正是魔术上半场！", "Witness the impossible! A live rabbit turned into plush velvet... ahem, part one of the act!"), t("助手，上台前道具箱归你管，真兔子怎么没进礼帽暗格？", "Assistant, you prepped the prop trunk backstage. Why wasn't the real bunny in the hat?")),
        s(t("本大师登台二十年……今早看教学视频纯粹是观摩同行，手法绝没失误！", "Twenty years on stage! If I watched a tutorial video at breakfast, that was purely research!"), t("台下观众，你刚才伸手检查礼帽的时候，顺手摸走什么没有？", "Volunteer, when you reached in to check the top hat, what did you grab?")),
        s(t("（清嗓子唱）小白兔，白又白，两只耳朵竖起来……小朋友快说在哪儿！", "(singing grandly) Little bunny Foo Foo, hopping through the forest... alright kid, where is it?!"), t("助手，兔子平时最认你的声音，快接下一句把它唱出来！", "Assistant, the rabbit knows your voice best. Sing the next line!")),
        s(t("（甩披风鞠躬）见证奇迹吧，兔子已经用意念回到后台了！谢谢观赏！", "(cape flourish, bow) Witness the impossible: the rabbit has vanished backstage! Thank you, Vancouver!"), t("谢幕完了，舞台灯这么热，你们俩谁把外套扣得严严实实的？", "Curtain call's over. Under hot stage lights, why is someone buttoned up to the chin?")),
      ),
      r(
        t("一边说一边弯腰往桌子底下找，嘴里轻声哄着「兔兔乖」", "Crouch to peek under tables as you speak, softly calling “Here, bunny, bunny.”"),
        s(t("兔兔乖，快出来……天哪，帽子里怎么是个布偶！它在后台还活蹦乱跳呢！", "Here, bunny, bunny... oh no, that's a stuffed toy! Snowball was fine backstage!"), t("台下观众，你上台路过侧幕的时候，有没有看见一团白影？", "Volunteer, when you walked up from the seats, did you pass the rabbit cage?")),
        s(t("我在后台一直守着笼子，兜里的糖纸……全是我自己吃的，绝没喂兔子！", "I stayed right by its cage! And the candy wrappers in my pocket are... strictly mine, not the bunny's!"), t("魔术师，你刚才念咒语手势都比反了，你真练熟这个节目了吗？", "Magician, your wand hand was backwards just now. Did you actually learn this trick?")),
        s(t("（温柔唱）爱吃萝卜爱吃菜，蹦蹦跳跳真可爱……兔兔你听见了吗？", "(singing sweetly) Twinkle, twinkle, little bunny, hop back out before things get funny!"), t("台下观众，前排小朋友还等着呢，轮到你亮一嗓子了！", "Volunteer, the kid in row one is waiting. Sing your line!")),
        s(t("（鞠躬挥手）谢谢大家！兔兔怕生，肯定是钻进哪个暖和怀抱睡着了！", "(bow and wave) Thank you, everyone! Bunnies love warm places. She's probably curled up somewhere cozy!"), t("等一下，刚才咱们弯腰鞠躬时，谁的外套里面动了一下？", "Hold on. When we bowed just now, whose jacket twitched?")),
      ),
      r(
        t("夸张鼓掌，每句话都像背台词一样亢奋：「哇，太神奇了！」", "Clap wildly and deliver every line like a rehearsed infomercial: “Wow, pure magic!”"),
        s(t("哇，太神奇了！我只是一位完全随机的热心观众，帽子里刚才真的空无一物！", "Wow, pure magic! As a totally random audience volunteer, I confirm that hat was empty!"), t("魔术师，接下来是不是就到了您打个响指变回真兔子的环节？", "Magician, isn't this your cue to snap your fingers and bring the real rabbit back?")),
        s(t("我上台前一直在座位上……酝酿惊讶表情，绝对不认识魔术师也没去过后台！", "Before coming up I was in seat 3C... practising my gasp, never met this magician in my life!"), t("助手，兔笼垫草上怎么粘着半颗水果硬糖，兔子能吃糖吗？", "Assistant, why did I spot half a fruit candy on the cage tray. Do rabbits eat sugar?")),
        s(t("（卖力大声唱）一闪一闪亮晶晶，兔子到底在哪里！哇，太神奇了！", "(belting it out) Old MacDonald had a bunny, E-I-E-I-O! Wow, pure magic!"), t("小朋友，歌我们三个人都唱完了，你快指指兔子藏在谁身上？", "Alright kiddo, concert's done. Point at whichever one of us has the bunny!")),
        s(t("（标准九十度鞠躬）哇，太神奇了！今晚这场演出绝对值回票价！", "(deep theatrical bow) Wow, pure magic! Worth every penny of the ticket I definitely bought!"), t("你们两个说实话，谁看兔子在后台孤单，偷偷把它揣怀里了？", "Real talk: who felt sorry for the rabbit backstage and tucked it inside their coat?")),
      ),
    ],
    culprit: [
      t("一有人提搜身或翻后台，马上把外套扣紧抱住胸口：「剧场冷气开太足了！」", "Whenever searching comes up, button your coat tight and hug your chest: “Freezing air conditioning in here!”"),
      t("兔子在你外套里动了：唱歌时轻轻拍两下胸口，圆场说：「唱得我心砰砰跳！」", "The rabbit wiggles inside your coat: mid-song, pat your chest gently and say “Singing makes my heart thump!”"),
    ],
  },

  "love-three-blind-dates": {
    roles: [
      r(
        t("坐得笔直，每说一句就抬手看表，口头禅「守时是第一人品」", "Sit bolt upright, check your watch every turn, and say “Punctuality shows character.”"),
        s(t("守时是第一人品！我提前半小时就坐在这桌了，媒人阿姨明明约的是我！", "Punctuality shows character! I arrived half an hour early. I'm the real blind date!"), t("带花的人，你踩着点才进茶楼，确定没走错桌号？", "Flower guy, you waltzed in right on the hour. Sure you've got the right dim sum table?")),
        s(t("你们看预约短信！至于我资料卡上那张照片嘛……只是角度显年轻而已！", "Look at my booking text! And as for my profile photo... good lighting never ages!"), t("点好菜的人，相亲对象还没露面你就点四笼虾饺，你是来相亲还是蹭早茶？", "Big orderer, four steamers of har gow before hello. Is this a date or a free lunch?")),
        s(t("咳，行业交流！没错，守时是第一人品，我今天正是来聊温哥华市场行情的！", "Ahem, networking lunch! Naturally. Punctuality shows character in the Vancouver market!"), t("带花的人，行业交流午餐你怎么还捧着一大束红玫瑰，这怎么解释？", "Flower guy, who brings a giant bouquet of red roses to a networking lunch?")),
        s(t("很高兴认识各位，论靠谱和守时，整个大温找不到比我更稳重的伙伴！", "Lovely meeting you. If you want the most dependable person in Metro Van, look no further!"), t("散席前说句老实话，你们俩到底是谁没收到邀请硬坐下来的？", "Before the bill arrives: which one of you crashed this table uninvited?")),
      ),
      r(
        t("双手捧着大束空气玫瑰，说话像机长广播：「各位贵宾下午好」", "Cradle a huge imaginary bouquet and talk like a pilot on the PA: “Good afternoon, folks...”"),
        s(t("各位贵宾下午好，这束红玫瑰是专程送给今天这桌相亲对象的！", "Good afternoon, folks, from the flight deck: these roses are cleared for Table Eight's date!"), t("点好菜的人，你嘴里塞满烧卖话都说不清，媒人真约了你吗？", "Big orderer, your mouth's full of siu mai. Did the matchmaker actually invite you?")),
        s(t("媒人夸我是冲上云霄的青年才俊……具体飞哪条航线属于机密，改天再聊！", "The matchmaker hyped my high-flying career... never mind which aircraft I fly, classified!"), t("准时到的人，我瞄了一眼相亲资料，真人怎么比照片成熟了十岁？", "Early bird, I saw the profile photo. Was that taken ten years ago?")),
        s(t("各位贵宾下午好，鲜花赠业界精英是商务礼仪，祝咱们跨界合作顺利起飞！", "Good afternoon, folks: corporate roses are standard VIP etiquette! Here's to Q4 synergy!"), t("点好菜的人，隔壁桌那位阿姨为什么举着菜单一直偷瞄你？", "Big orderer, why is the lady at the next table peeking at you from behind an upside-down menu?")),
        s(t("相逢即是有缘，下次随时欢迎搭乘我的专座，带你去喝全城最好的咖啡！", "Pleasure connecting. My co-pilot seat's always open for the best coffee run in Richmond!"), t("结账前问清楚，刚才是谁瞎编说跟人家已经在网上聊了好几周？", "Before we split tea: who was faking weeks of romantic texting just now?")),
      ),
      r(
        t("拿筷子不停往嘴里塞空气点心，一边吃一边冲隔壁桌偷偷使眼色", "Pop invisible dim sum in your mouth nonstop and sneak glances at the next table."),
        s(t("来都来了先吃虾饺嘛！茶位我都开好了，今天正牌受邀的肯定是我！", "Try a shrimp dumpling while it's hot! I opened the tea tab. This date is definitely mine!"), t("准时到的人，你干坐半小时连壶铁观音都不敢点，是不是心虚怕买单？", "Early bird, thirty minutes here and not even a pot of tea? Scared you'll get stuck with the bill?")),
        s(t("我有媒人发的时间地点！至于隔壁桌菜单后面……就是普通食客，别瞎看！", "I've got the time and table right here! And the woman behind that menu next door? Total stranger!"), t("带花的人，既然你是大机长，温哥华机场有几条跑道你都要想半天？", "Pilot with the roses, how come a captain doesn't even know how many runways YVR has?")),
        s(t("行业交流太好了！谈大生意就得配凤爪排骨，来来来，这笼流沙包算公关费！", "Networking lunch? Even better! Every big deal starts over custard buns. Dig in, partners!"), t("准时到的人，既然是行业交流，你倒是说说自己做哪块业务的？", "Early bird, since we're talking shop now, pitch us your business!")),
        s(t("论会点菜会照顾人，选我绝对顿顿吃香喝辣，一点亏都不让你吃！", "Nobody orders dim sum like I do. Stick with me and you'll eat like royalty!"), t("点心快见底了，你们俩谁是偷瞄媒人手机跑来蹭饭的？", "Baskets are empty. Now who peeked at the matchmaker's phone just to score free dumplings?")),
      ),
    ],
    culprit: [
      t("装熟瞎编细节：「其实我跟相亲对象早聊了好几个星期了，默契得很！」", "Bluff like old pals: “Actually, we've been texting for weeks already. Practically soulmates!”"),
      t("一边猛吃点心一边护住手机：「聊天记录太私人不能看，别浪费这笼虾饺！」", "Shield your phone while reaching for more food: “Our texts are private. Don't let the har gow get cold!”"),
    ],
  },

  "palace-dowager-cricket": {
    roles: [
      r(
        t("尖着嗓子喊「我的大将军哟」，双手捧着「空笼子」跺小碎步", "Wail “My little General!” in a high voice, cradling an empty cage on tiny panicked steps."),
        s(t("我的大将军哟！笼子怎么空了！明天就要跟王爷斗蛐蛐了呀！", "My little General! The cage is empty, and tomorrow's the big match against the prince!"), t("太后身边的宫女，今早是你推门进来喂食的，笼门是谁开的？", "Maid, you walked in first with the feed dish this morning. Was the latch already open?")),
        s(t("奴才昨晚在偏院……钻研斗虫阵法，腰里别的空竹筒只是装青草的！", "Last night I was in the courtyard... studying insect tactics! This spare tube on my sash is empty!"), t("小王爷的老师，您一大早在博古架前转悠，是不是趁机开了笼子？", "Prince's tutor, you were hovering near the stand at dawn. Did you unlatch the cage?")),
        s(t("嘘，叫了！瞿瞿——瞿瞿——我的大将军，快顺着奴才的声音跳出来！", "Hush, chirping! Chirrup, chirrup! Hop out to papa, my little General!"), t("小王爷的老师，您既然最爱虫子，快学两声母蛐蛐叫引它出来！", "Tutor, since you adore insects, give us your best cricket chirp to lure him out!")),
        s(t("（扑通跪下）太后饶命！奴才就算把宫砖掀过来，明早也定将大将军找回！", "(drop to knees) Mercy, Empress Dowager! I'll lift every floor tile till the General is back!"), t("你们两个说实话，昨晚是谁嫌大将军叫声吵得睡不着觉？", "Confess, you two: who spent last night complaining the chirping kept them awake?")),
      ),
      r(
        t("低着头细声慢语，双手交叠在身前，一听到「王爷」手指就发抖", "Speak softly with head bowed, clasping hands that twitch whenever “the prince” comes up."),
        s(t("奴婢今早端着甜瓜瓤进来时，笼门就敞着，吓得奴婢腿都软了！", "When I came in with melon this morning, the cage door was already wide open!"), t("养蛐蛐的太监，铜锁钥匙一向拴在你腰上，昨晚你锁严实了吗？", "Keeper, the brass key hangs on your sash. Did you actually lock it last night?")),
        s(t("奴婢昨晚在屋里做针线，这个月的月钱……收得好好的，哪也没乱花！", "I was sewing in my room all evening, and my month's wages are... tucked safely away, zero betting!"), t("小王爷的老师，您是王府的人，今早来太后宫里到底所为何事？", "Prince's tutor, you serve the rival household. What brought you to our room this morning?")),
        s(t("（小声学叫）唧唧——唧唧——声音好像在桌案底下，你们谁伸手摸一下？", "(chirping softly) Chirp, chirp... sounds like it's under the table skirt. Who's reaching in?"), t("养蛐蛐的太监，你后腰竹筒里怎么好像也有虫子抓挠的动静？", "Keeper, why does it sound like something's scratching inside your spare bamboo jar?")),
        s(t("（端正跪好）启禀太后，奴婢彻夜不眠也定把蛐蛐找回来，绝不耽误比试！", "(kneel primly) Your Majesty, we swear to have the champion back in its cage before tomorrow!"), t("起身前问一句，你们谁屋里的茶壶今天连盖子都不敢揭开？", "Before we rise: whose teapot back in their quarters has the lid clamped tight today?")),
      ),
      r(
        t("口头禅「老夫平生最爱虫儿」，一边说一边受惊似的往后跳半步", "Catchphrase: “I simply adore insects!” Hop backward a half-step every time anything moves."),
        s(t("老夫平生最爱虫儿！常胜蛐蛐不见了？哎呀，可千万别往老夫靴子里钻！", "I simply adore insects! Escaped, you say? Goodness. Pray it doesn't crawl up my boot!"), t("养蛐蛐的太监，莫不是你夜里喂食没扣好木栓，让它自己蹦走了？", "Keeper, are you sure you didn't leave the latch loose after midnight feeding?")),
        s(t("老夫昨晚在书房研读《促织经》……刚才往后跳绝非怕虫，是在练步法！", "I read cricket classics by candlelight all night... and that jump just now was footwork practice!"), t("太后身边的宫女，听说底下人开盘押王爷赢，我一提王爷你怎么脸白了？", "Maid, word is the servants are betting big on the prince's cricket. Why go so pale?")),
        s(t("（干巴巴学叫）吱！吱！（猛退一步）老夫平生最爱虫儿，让你们先抓！", "(stiffly) Cree! Cree! (leaps back) I simply adore insects. So I'll let you two grab it!"), t("太后身边的宫女，叫声离你裙边最近，你快低头看看是不是在那儿？", "Maid, that chirp came right from near your hem. Take a peek down there, won't you?")),
        s(t("（拱手跪下）太后明鉴，老夫以师道担保，明日之前定让神虫归位！", "(bowing on knees) On my honour as a scholar, the champion cricket will return by dawn!"), t("二位不妨直说，今早是谁顶着两个大黑眼圈来当差的？", "Tell me plainly: which of you showed up at dawn with giant dark circles under your eyes?")),
      ),
    ],
    culprit: [
      t("嗓门最大地带头喊：「这还了得，必须立刻搜宫！先搜别人的屋子！」", "Be the loudest voice demanding action: “Outrageous. Search the palace at once, starting with their rooms!”"),
      t("蛐蛐睡在你屋的茶壶里：一有人提「茶」或「茶壶」，你就一哆嗦赶紧岔开话题。", "It's napping in your room's teapot: whenever tea or teapots come up, flinch and change the subject."),
    ],
  },

  "solo-best-man-speech": {
    roles: [
      r(
        t("笑得特别用力，越说越快，两只手没处放", "Smile far too hard, talk faster and faster, and never know what to do with your hands."),
        s(t("大家好！我跟新郎从小一起长大！他的东西，我从来没弄丢过！", "Good evening! I've known the groom since we were kids! And I've never lost ANYTHING of his!"), t("先问一句：有没有人……在地上捡到过什么？", "Quick question: has anybody... found anything on the floor?")),
        s(t("他小时候可马虎了，书包都能丢！……谁没丢过东西呢？对吧？", "He was so careless as a boy! He lost his whole schoolbag! ...Well, who hasn't lost something?"), t("新郎，要是兄弟犯了错，你会原谅他吗？", "Groom, if your best friend made a mistake, you'd forgive him, wouldn't you?")),
        s(t("戒指？！别急！好东西要等！我再讲一个故事！很长的！", "The rings?! No rush! Good things come to those who wait! One more story! A long one!"), t("各位想听长的，还是特别长的？", "Would you like the long version, or the very long one?")),
        s(t("（举杯）爱不在戒指上，在心里！真的！根本不需要戒指！", "(raises glass) Love isn't in a ring. It's in the heart! Truly! You don't need a ring at all!"), t("新娘，借你一只耳环用用，行不行？", "Bride, could I borrow one of your earrings?")),
      ),
    ],
    culprit: [
      t("一边讲一边偷偷摸三次口袋，再假装系鞋带，看看地上。", "Pat your pockets three times while you talk, then pretend to tie your shoe and check the floor."),
      t("多看新娘几眼，再叹一口气，让大家以为你暗恋她。", "Keep looking at the bride and sighing, so they think you're in love with her."),
    ],
  },

  "solo-live-workout": {
    roles: [
      r(
        t("嗓门超响，上半身挺得笔直不动，只靠双手在胸前啪啪拍节拍", "Booming voice; keep your back suspiciously rigid while clapping out the beat."),
        s(t("早上好直播间的学员们！全体起立！今天这套操叫核心直立燃脂法！", "Good morning, 7 a.m. crew! On your feet! Today's routine is Upright Core Ignition!"), t("先把双手举过头顶晃一晃，谁还没睡醒，大声喊出来让我听见！", "Reach those arms high. Who's still half-asleep out there this morning?")),
        s(t("来，你们连做三次弯腰摸膝盖！我站直了帮大家盯动作，哈哈哈一点都不累！", "Now give me three deep forward bends! I'll stay upright to check your form. Hahaha, feeling great!"), t("前排那位学员，弯腰时腿伸直了吗？能不能替教练再往下压两寸？", "Hey front row, are those knees locked? Can you bend two inches lower for me?")),
        s(t("一百万人要看我摸脚尖？（单脚抬高用手拍鞋尖）看，脚找手才是高阶练法！", "A million viewers want a toe touch?! (kick one foot up to your hand) Boom. Bring the toes to the hand, pro move!"), t("各位学员，我这个独创站姿摸脚尖够不够标准？还有谁想点动作？", "How's that for advanced biomechanics, class? Any questions from the floor?")),
        s(t("今日早课打卡完成！记住教练的秘诀：腰板挺得越直，气质越迷人！", "Workout crushed! Remember my golden rule: keep your spine vertical all day!"), t("最后跟我一起喊口号：燃烧卡路里，早起我第一！你们出汗了吗？", "Shout the slogan with me: Rise and shine, straight up the spine! Feeling the burn?")),
      ),
    ],
    culprit: [
      t("连喊三次让学员做弯腰动作，自己找借口死活不弯；腰一疼就咧嘴笑得更大声。", "Make the class do three bending moves while skipping every one yourself; whenever it hurts, smile and laugh louder."),
      t("为了打掩护，连打两个大哈欠揉眼睛，让人以为你昨晚熬夜没睡。", "To throw everyone off, let out two huge yawns and rub your eyes so they think you didn't sleep."),
    ],
  },

  "solo-royal-decree": {
    roles: [
      r(
        t("弓着腰，拖着长音，每念完一句就停下来等人磕头", "Stoop, draw out every word, and wait for everyone to bow after each line."),
        s(t("百官听旨！都跪好了！……跪好了，就别抬头看！", "Hear ye! Everyone kneel! ...And once you're down there, don't look up!"), t("各位大人，有没有谁……认得字？我就问问！", "My lords, can any of you... read? Just asking!")),
        s(t("「奉天承运，皇帝诏曰」！……后面这个字，很有气势！", "“By the will of Heaven, the Emperor decrees”! ...And this next word looks very impressive!"), t("哪位大人想再听一遍？那得从头念，行吗？", "You'd like that line again, my lord? Then we start from the top. All right?")),
        s(t("第三行？！皇上！……「奉天承运」！快到了，快到第三行了！", "The third line?! Your Majesty! ...“By the will of Heaven...” We're getting there!"), t("皇上，这是您写的，要不您自己念？", "Your Majesty, you wrote it. Would you like to read it yourself?")),
        s(t("钦此！……收起来了！收起来，就不能再看了！这是规矩！", "So it is decreed! ...I've rolled it up! Nobody may look at it now! That's the rule!"), t("各位大人，没有人想抄一份吧？", "My lords, nobody needs a copy, do they?")),
      ),
    ],
    culprit: [
      t("把圣旨拿倒一次，再翻正；有人让你重念，就从头背起。", "Hold the scroll upside down once, then turn it. If anyone asks for a line again, start from the top."),
      t("念到赏赐那句，清清嗓子、压低声音，让人以为你改过圣旨。", "At the part about the rewards, clear your throat and drop your voice, so they think you've tampered with it."),
    ],
  },

  "solo-parents-evening": {
    roles: [
      r(
        t("一脸自豪，句句「我们家其实没怎么管」", "Beam with pride and keep saying “Honestly, we barely push them.”"),
        s(t("各位家长好！孩子考第一，我们其实没怎么管！……这教室真亮！", "Good evening! Top of the class, and honestly, we barely push them! ...What a bright classroom!"), t("王老师……李老师，我们孩子平时乖吧？", "Miss Wang... Miss Lee, our kid's good in class, right?")),
        s(t("第一，多陪伴！第二，多鼓励！第三，认准教室……认准教材！", "One: spend time together! Two: encourage them! Three: find the right classr... the right books!"), t("昨天数学第五题，哪位不会做？我会！要不要讲讲？", "Who got stuck on question five of yesterday's maths? I can do it! Shall I explain?")),
        s(t("座位？！坐……坐得很直！坐在一个，看得见黑板的地方！", "Which seat?! Somewhere... very upright! Somewhere with a view of the board!"), t("老师，好孩子坐哪儿都能学好，对不对？", "Teacher, a good student can learn from any seat, can't they?")),
        s(t("谢谢老师！谢谢大家！（带头鼓掌）……请问，三班怎么走？", "Thank you, teacher! Thank you all! (starts the applause) ...Excuse me, which way is class three?"), t("隔壁那间，开始多久了？", "The one next door. How long ago did it start?")),
      ),
    ],
    culprit: [
      t("叫错两次老师的名字，还要偷偷看一眼门口的班牌。", "Get the teacher's name wrong twice, and sneak a look at the sign by the door."),
      t("把上周的作业说得特别细，好像都是你写的。", "Describe last week's homework in suspicious detail, as if you did it all yourself."),
    ],
  },

  "solo-night-guard": {
    roles: [
      r(
        t("站得笔直，开口就喊「报告！」，喊完揉揉眼睛", "Stand to attention and shout “Reporting!” Then rub your eyes."),
        s(t("报告！五年夜班，从没出过事！……昨晚之前，从没出过事！", "Reporting! Five years of nights, and not one incident! ...Until last night!"), t("经理，这么早叫我来，现在几点了？", "Boss, you've got me in early. What time is it?")),
        s(t("十一点，巡逻！十二点，巡逻！一点……（打哈欠）也很安静！", "Eleven, I patrolled! Twelve, I patrolled! One o'clock... (yawns) was also very quiet!"), t("您问三点？三点，就是两点以后那会儿，对吧？", "Three o'clock? That's... the one after two, isn't it?")),
        s(t("打呼噜？！那是我装的！引小偷出来！……他没上当！", "Snoring?! I was pretending! To lure the thief out! ...He didn't fall for it!"), t("照片上有没有拍到，我枕的是什么？", "Does the photo show what I was using as a pillow?")),
        s(t("我保证，以后加强巡逻！……椅子换一把硬的就行！", "I promise to patrol harder! ...Just give me a harder chair!"), t("还有问题吗？没有的话，我能回去……巡逻了吗？", "Any more questions? If not, may I go back to... patrolling?")),
      ),
    ],
    culprit: [
      t("打两次哈欠；一说到关键的时间，就含糊过去。", "Yawn twice, and go vague whenever it comes to the time that matters."),
      t("老是摸自己的口袋，让人以为东西是你偷的。", "Keep touching your pocket, so they think you're the thief."),
    ],
  },

  "love-wedding-rings": {
    roles: [
      r(
        t("口头禅「妆绝对不能花」，仰着头用两只手对着眼眶拼命扇风", "Catchphrase: “Do not ruin the makeup!” Tilt your head back and fan your eyes with both hands."),
        s(t("妆绝对不能花！戒指盒怎么空了！找到婚戒之前谁都别想出化妆间！", "Do not ruin the makeup! How is the ring box empty?! Nobody leaves this bridal suite!"), t("伴郎，戒指昨晚一直归你管，你老实说盒子去过哪儿？", "Best man, you were in charge of the rings all night. Where has that box been?")),
        s(t("我昨晚就隔着绒布看了一眼……大拇指一圈红印是拧瓶盖勒的，今早没碰过！", "I only peeked at them last night... that red mark on my thumb is from a water bottle cap!"), t("新郎，你一早上跑了四趟洗手间，每次出去干什么呢？", "Groom, you've bolted to the bathroom four times since nine. Doing what in there?")),
        s(t("十分钟后就开场？！妆绝对不能花，没戒指难道拿易拉罐拉环凑合吗！", "We start in ten minutes?! Do not ruin the makeup. Are we trading pop-can tabs at the altar?!"), t("伴娘，你从早到晚守着梳妆台，刚才谁靠近过首饰托盘？", "Maid of honour, you've been at the mirror since dawn. Who went near the tray?")),
        s(t("今天是我自己的婚礼，我怎么可能藏自己的婚戒！", "It's literally my own wedding. Why on earth would I steal my own rings?!"), t("所有人原地蹦两下，听听谁身上有金属叮当响！", "Everybody jump twice on the spot. Let's hear who jingles!")),
      ),
      r(
        t("坐立不安地频繁看表，一开口就结巴「别、别慌」", "Fidget nonstop, check your watch, and stammer “D-don't panic” before every line."),
        s(t("别、别慌！说不定只是滚进桌布缝里了，我手心都急出汗了！", "D-don't panic! Maybe they rolled under a towel. My palms are soaked!"), t("伴娘，今早戒指盒送进屋的时候，你打开看过没有？", "Maid of honour, when the box came in this morning, did you check inside?")),
        s(t("我跑洗手间是在默背……我百分百原创的感人誓词，绝不是网上抄的！", "I was in the washroom rehearsing... my 100% original vows, definitely not copied off Google!"), t("伴郎，昨晚单身派对闹到凌晨五点，戒指盒真一直在你兜里吗？", "Best man, that bachelor party went till 5 a.m.. Did the box ever leave your pocket?")),
        s(t("别、别慌，只剩十分钟了！翻抽屉、翻礼服袋，地毯边角也摸一遍！", "D-don't panic, ten minutes left! Check drawers, check garment bags, check every corner!"), t("新娘，你昨晚看戒指的时候，确定两枚都按回卡槽里了吗？", "Honey, when you checked them last night, did both rings click back into the slot?")),
        s(t("我紧张得连领结都系不上，哪有胆子拿戒指开玩笑！", "I'm shaking too hard to tie my own bowtie. I didn't touch those rings!"), t("你们看谁站姿怪怪的，敢不敢走两步给大家瞧瞧？", "Why is someone standing on one foot? Walk across the suite right now!")),
      ),
      r(
        t("嗓门洪亮，逢人就重重拍两下肩膀喊「稳住没大事」", "Booming voice; clap an imaginary shoulder twice and shout “Relax, I've got this!”"),
        s(t("稳住没大事！戒指盒一直在我西装内袋……哎，盒在，里面怎么空了！", "Relax, I've got this! The box stayed right in my inner pocket... wait, box is here, rings are gone!"), t("新郎，今早我挂起外套烫衬衫的时候，是不是你过来翻过？", "Groom, while I was steaming my shirt this morning, did you check my jacket?")),
        s(t("昨晚派对是很嗨，但凌晨五点吃早点……不是，睡觉前我晃过盒子，有分量！", "Okay, the party ran till five, but before crashing I shook the box and heard them rattle!"), t("新娘，你说没试戴，大拇指关节怎么肿了一圈？", "Bride, if you never tried one on, why is your thumb knuckle swollen?")),
        s(t("稳住没大事！十分钟够把屋子翻三遍了，大家分头找梳妆台和衣柜！", "Relax, I've got this! Ten minutes is plenty. Everybody search your own corner!"), t("伴娘，新娘那束手捧花里怎么塞得白花花的，藏了什么卡片？", "Maid of honour, why are little white business cards poking out of the bouquet?")),
        s(t("我和新郎穿一条裤子长大，弄丢什么也不敢藏他的婚戒啊！", "He's my oldest friend. I'd lose my car keys before I pocketed his wedding rings!"), t("在场各位，谁刚才偷摸戴上戒指拍自拍来着？老实招了！", "Alright, who slipped a ring on for a cheeky mirror selfie earlier? Own up!")),
      ),
      r(
        t("手里捏着「化妆刷」，说话前先往别人脸上扫两下：「别动补个妆」", "Hold an imaginary makeup brush and dab someone's face first: “Hold still, quick touch-up.”"),
        s(t("别动补个妆！大家先深呼吸，戒指丢了事小，哭花眼线事大！", "Hold still, quick touch-up! Everybody breathe. Smudged eyeliner is harder to fix than rings!"), t("新娘，盒子刚才就摆在你手边，最后是谁碰过它的？", "Bride, the velvet box sat right by your mirror. Who touched it last?")),
        s(t("我从天亮起手就没停过，捧花里塞的只是……以防万一的祝福小纸片！", "I've been blending foundation since dawn! And those cards in the flowers are... lucky notes!"), t("新郎，你小声背的那段誓词，怎么跟网上点赞十万的帖子一模一样？", "Groom, why do the vows you're muttering match a viral wedding post word for word?")),
        s(t("别动补个妆！倒计时十分钟，谁拿去试戴了趁乱放回桌上，绝不记仇！", "Hold still, quick touch-up! Ten minutes to curtain. Drop them on the table now, zero judgment!"), t("伴郎，你老实交代，昨晚凌晨那盒子到底借给几个人看过？", "Best man, level with us: how many people held that box at 4 a.m.?")),
        s(t("我满手都是亮片眼影粉，要是我摸过戒指早沾得闪闪发光了！", "My fingers are covered in gold highlighter. If I'd touched those rings, they'd be sparkling!"), t("干脆大家把鞋脱下来抖一抖，谁不敢脱谁心里有鬼！", "How about everybody slips off their shoes and shakes them out. Any takers?")),
      ),
      r(
        t("双手抱胸冷笑一声，口头禅「我早说过这事悬」", "Fold your arms with a cool little laugh: “I said from the start this wouldn't go smoothly.”"),
        s(t("哼，我早说过这事悬！吉时都到跟前了，连对戒指都能弄没影！", "Hmph! I said from the start this wouldn't go smoothly. Missing rings an hour before the aisle!"), t("新郎，该不会是你根本没备好戒指，在这儿演苦肉计吧？", "Groom, tell me you didn't forget to buy them and stage this whole panic?")),
        s(t("我刚才一直在迎宾区看座位表……多添了一位故人而已，化妆间我刚进门！", "I was out checking the guest chart... just one extra old friend, nowhere near the ring box!"), t("伴郎，新郎挑伴郎就这眼光，昨晚你们到底闹到几点？", "Best man, what kind of circus were you and the groom running till sunrise?")),
        s(t("我早说过这事悬！剩十分钟怎么上台，外头满场宾客可都盯着呢！", "I said from the start this wouldn't go smoothly! Ten minutes left and every guest is seated!"), t("新娘，妈问你一句实话，是不是你自己反悔把戒指收起来了？", "Sweetheart, tell Mom honestly: did you get cold feet and hide them yourself?")),
        s(t("我盼女儿体体面面出嫁都来不及，怎么可能藏她的婚戒！", "All I want is a proper ceremony for my daughter. Why would I hide the rings?!"), t("都别吵了，刚才是谁一听丢了戒指就第一个喊往家具底下找的？", "Quiet down. Who was the very first one shouting to look under the furniture?")),
      ),
      r(
        t("把手机夹在肩头，语速飞快地连说「没问题小场面」", "Wedge an imaginary phone on your shoulder and rattle off “No problem, totally routine!”"),
        s(t("没问题小场面！我办过三百场婚礼，戒指百分之百还在屋里！", "No problem, totally routine! Three hundred weddings and rings never vanish into thin air!"), t("伴郎，先把你礼服里里外外所有兜掏出来过一遍！", "Best man, turn out every pocket on that suit right now!")),
        s(t("我刚接电话是在催鲜花车……三层大蛋糕绝对没送串酒店，戒指盒我没碰！", "That call was just the florist... the wedding cake is definitely at the right hotel, and my hands are clean!"), t("新娘妈妈，我在签到本上怎么瞧见新娘前男友的名字了？", "Mother of the bride, why did I just spot your daughter's ex on my seating chart?")),
        s(t("没问题小场面！十分钟够救急了，大家低头查一圈裙摆和裤脚！", "No problem, totally routine! Ten-minute sprint. Everybody check within two feet of the floor!"), t("新郎，万一找不着先借司仪的戒指走个过场，你点不点头？", "Groom, worst case we borrow two plain bands for the vows. Yes or no?")),
        s(t("我今天连跑三场婚礼脚后跟都磨破了，哪有闲心拿别人戒指！", "I'm running three weddings across town today. I barely have time to breathe, let alone steal rings!"), t("慢着，刚才谁走路脚趾头一直蜷着，鞋里藏宝贝了吧？", "Hold up. Who's been walking on one heel like there's a diamond in their shoe?")),
      ),
    ],
    culprit: [
      t("装得比谁都慌张，第一个嚷嚷：「别傻站着，快趴下去看看沙发底下！」", "Act more frantic than anyone and shout first: “Don't just stand there. Check under the couch!”"),
      t("戒指藏在你鞋里：一有人提「脱鞋」或走两步，你就扶着腰说脚崴了不能动。", "The rings are in your shoe: whenever shoes or walking around come up, freeze in place and claim you twisted your ankle."),
    ],
  },

  "office-potluck-chili": {
    roles: [
      r(
        t("不停擦额头上的汗，前一秒赔笑道歉，后一秒拍桌瞪眼", "Mop sweat off your brow nonstop, flipping between apologies and barking at the room."),
        s(t("出大事了，大老板喝一口汤连灌三杯水！（拍桌）谁往锅里倒了一整瓶辣椒油！", "Disaster. The CEO took one sip and downed three waters! (slaps table) Who spiked that chili?!"), t("IT 小哥，全场就你端来一盘超辣鸡翅，辣椒油是不是你带的？", "IT guy, you're the one bragging about extra-hot wings. Was that your hot sauce?")),
        s(t("我一直守着我亲手炖的红烧肉……包装袋早扔了，公家汤锅我连盖都没掀！", "I stayed right by my 100% homemade braised pork... definitely not takeout, never touched the pot!"), t("前台，你刚才在选票箱和餐桌中间晃了三趟，干嘛呢？", "Receptionist, you circled between the ballot box and the stove three times. Doing what?")),
        s(t("要当众喝完一整碗？！我有胃炎，吃片姜都冒汗，绝对不可能是我！", "Eat a full bowl in front of the CEO?! Mild pepper gives me heartburn. Zero chance it was me!"), t("实习生，你刚才端着空饭盒站在汤桶边，想藏什么？", "Intern, you were hovering right beside the pot with Tupperware. Hiding something?")),
        s(t("大老板，快尝块我的家传红烧肉压压惊！下黑手的人肯定是想抢最佳菜！", "Boss, try my homemade pork to cool down! Whoever ruined the chili clearly wanted first prize!"), t("你们几个说实话，谁最眼馋今年的最佳菜头奖？", "Level with me, team: who wanted that Best Dish win badly enough to sabotage the pot?")),
      ),
      r(
        t("用手拢在嘴边压低声音，每句开头说「跟你们透个风」", "Cup a hand by your mouth in a gossipy hush: “Okay, between us...”"),
        s(t("跟你们透个风，大老板辣得眼泪都飙出来了，正坐会议室喘气呢！", "Okay, between us, the CEO's eyes are watering so hard they can't read the slides!"), t("部门经理，百家宴是你张罗的，开席前谁去盛过第一勺汤？", "Manager, this potluck is your baby. Who lifted the ladle before the CEO?")),
        s(t("我带的是清甜水果捞，刚才只顾着整理……投票纸的折角，离汤锅八丈远！", "I brought fruit salad! I was over by the ballot box... straightening slips, nowhere near the chili!"), t("实习生，你的双肩包怎么塞得方方正正的，还飘出一股菜味？", "Intern, why is your backpack shaped like four stacked takeout containers?")),
        s(t("跟你们透个风，我喝奶茶都只点三分甜不加料，喝那碗辣汤会要我命的！", "Okay, between us, black pepper makes me cough. One spoonful of that pot would finish me!"), t("IT 小哥，你刚才不是吹自己无辣不欢吗，这碗汤你不先干为敬？", "IT guy, Mr. Spice King. Care to down a bowl right now and prove how tough you are?")),
        s(t("最佳菜选我的冰镇水果捞最解辣！反正往汤里下狠手的绝不是我！", "Vote fruit salad for Best Dish. Cool, refreshing, sabotage-free! Look elsewhere for your culprit!"), t("刚才谁一边假装心疼大老板，一边偷瞄自己的菜少了没有？", "Who was fussing hardest over the CEO while checking if people ate their dish instead?")),
      ),
      r(
        t("抱臂吹牛「这点辣度洒洒水啦」，可一见红汤就猛咽口水往后退", "Cross your arms bragging “Call that hot?”, then back away nervously from actual food."),
        s(t("这点辣度洒洒水啦！不过先说清楚，我的独门辣酱一滴都没往外倒过！", "Call that hot? Amateur hour! Though for the record, none of my gourmet sauce went in that pot!"), t("实习生，你是第一个拎着大袋子进茶水间的，看见谁动勺子了？", "Intern, you were first into the kitchen with all those bags. Who went near the chili?")),
        s(t("我的魔鬼辣鸡翅摆在桌角，我自己一口没动……纯粹是把美味让给同事！", "My nuclear wings are at the end of the table! Why haven't I eaten one? Saving them for the team!"), t("部门经理，你的自制红烧肉盘子底下，怎么粘着楼下快餐店的条形码？", "Manager, why is there a takeout barcode stuck under your “homemade” serving bowl?")),
        s(t("这点辣度洒洒水啦……咳，但我今天口腔溃疡忌口，那碗汤谁爱喝谁喝！", "Call that hot... ahem, doctor banned spice for my throat today though, so count me out!"), t("前台，大家还没开始投票呢，你手里怎么攥着几张涂改过的选票？", "Receptionist, voting hasn't opened yet. Why do those ballots in your hand have crossed-out names?")),
        s(t("最佳菜必须投我的招牌鸡翅，色泽红亮还不伤胃！辣椒油真不是我倒的！", "Vote for my wings. All the colour, zero ambulance rides! I never spiked that pot!"), t("把大伙儿的兜都闻一遍，看谁手指头上还沾着红油味？", "Sniff test round the table. Whose hands smell like chili oil right now?")),
      ),
      r(
        t("手里做拿勺子往饭盒里拨菜的动作，一被看就僵住喊「我帮大家收剩菜」", "Scoop invisible food into a box, freezing with “Just clearing leftovers!” when anyone looks."),
        s(t("我帮大家收剩菜！大老板辣成那样，不会把咱们部门年终奖扣光吧？", "Just clearing leftovers! If the CEO can't talk, is our whole department losing bonuses?!"), t("前台姐，全公司的动静都瞒不过你，刚才谁手里拎着玻璃瓶路过？", "Receptionist, nothing gets past you. Who walked into the breakroom carrying a bottle?")),
        s(t("我带的是我妈做的清炒虾仁，一直在角落……归置空盘子，汤锅边都没挨过！", "I brought my mom's mild shrimp! I stayed in the corner... stacking containers, didn't touch the soup!"), t("IT 小哥，我刚偷偷夹了一块你的魔鬼辣鸡翅，怎么吃着是甜番茄酱味？", "IT guy, I tried a corner of your “extra-hot” wing. How come the sauce is plain sweet ketchup?")),
        s(t("千万别看我，我是地道清淡口，闻见辣椒油就打喷嚏，一碗下去我就交代了！", "Don't look at me. Mild curry makes me cry! A bowl of that chili would end my internship!"), t("部门经理，您脑门上汗珠子直掉，是吓的还是刚偷尝过那锅汤？", "Manager, why are you sweating so hard. Nerves, or did your tongue touch that hot sauce?")),
        s(t("最佳菜投我妈的虾仁吧，清清白白零添加！我一个试用期新人哪敢下黑手！", "Vote for my mom's shrimp. Zero spice, pure love! I'm on probation, I wouldn't dare spike chili!"), t("刚才谁赌咒说一口汤没碰，眼睛却直勾勾盯着最佳菜奖状？", "Who swore up and down they never touched the chili while eyeing first prize?")),
      ),
      r(
        t("手指啪啪按空气计算器，每句话都要报出精确到毛分的成本", "Tap an invisible calculator and quote exact dollar-and-cent figures in every line."),
        s(t("八十七块五毛！那一整锅汤外加三瓶矿泉水，直接造成八十七块五的浪费！", "Forty-two dollars and fifty cents! That's one ruined pot of chili straight off the balance sheet!"), t("部门经理，这笔团建损耗走部门经费还是肇事人自掏腰包？", "Manager, does this chili write-off hit your budget or the culprit's paycheque?")),
        s(t("我带的切片蛋糕摊下来每块三块二，品质优良……别看生产日期，汤我没碰！", "My sponge cake cost three-twenty a slice. Great value, ignore yesterday's date sticker, never touched the pot!"), t("实习生，你打包盒里装的虾仁和红烧肉，按市价已经超标四十块了！", "Intern, by my count you've already packed forty dollars of prime potluck food into your bag!")),
        s(t("我算过经济账了，硬喝一碗辣汤得搭上二十八块胃药钱，稳赔不赚！", "A bowl of that means twenty-eight bucks in pharmacy antacids. Terrible ROI, not me!"), t("前台，你工位抽屉里平时不就备着拌面用的油泼辣子吗？", "Receptionist, don't you keep a jar of extra-hot chili oil in your desk drawer?")),
        s(t("投我的蛋糕性价比最高！毁公家汤这种亏本买卖，懂账的人绝不会干！", "Vote cake for peak cost-efficiency! Ruining free cafeteria soup violates every accounting principle!"), t("按动机推算，谁带的菜最没人吃，最盼着大家没汤可喝？", "Follow the incentives: whose dish sat untouched until the chili became undrinkable?")),
      ),
      r(
        t("双手扶着空气拖把左右拖地，像美食品鉴家一样咂嘴点评", "Push an imaginary mop slowly back and forth, smacking your lips like a food critic."),
        s(t("（拄着拖把咂嘴）我就说拖到餐桌边那股呛味不对，整瓶辣油下去能不烧心吗！", "(leaning on mop) I knew that pot smelled nuclear when I mopped past. Whole bottle went in!"), t("财务，你刚才拿着小本子在汤桶旁边转悠，算什么账呢？", "Accountant, you stood right beside that pot with your calculator earlier. Counting what?")),
        s(t("我一下午都在外围拖地，顺便用鼻子……鉴赏了一下百家风味，汤勺可没动！", "I've been mopping the edges all afternoon, purely... grading aromas from afar, never touched the ladle!"), t("财务，你那盘奶油蛋糕边角都风干了，明明是昨天大会剩下的吧？", "Accountant, that cake crust is dry as cardboard. Isn't it left over from yesterday's client meeting?")),
        s(t("别找我喝啊，我试味向来只沾一筷子尖，喝满一碗下午谁来拖地！", "Don't ask me to drink a bowl. A seasoned taster never goes past one tiny drop!"), t("鸡翅是甜的，虾仁是淡的，这间屋里到底谁包里揣了真家伙？", "Sweet wings, mild shrimp, stale cake. So who actually snuck real fire into this room?")),
        s(t("要我说，实习生妈妈的虾仁最地道……我是闻出来的！至于黑手嘛，垃圾桶不会撒谎！", "If you ask me, the intern's mom's shrimp wins... I can tell by the smell! As for the culprit, check the trash!"), t("我刚扫地捡到个油乎乎的红瓶盖，你们谁刚才一个劲儿替大老板倒水献殷勤？", "I swept up an oily red bottle cap. Now who's been fussing hardest over the poor CEO?")),
      ),
    ],
    culprit: [
      t("赌咒说：「那锅汤我一口都没碰过！」再夸张地喊：「哎呀大老板胃没事吧，太让人揪心了！」", "Swear loudly: “I never went near that chili!” then fuss hard: “Oh, poor CEO. Someone bring milk, I'm worried sick!”"),
      t("一边拼命招呼大家改吃你带的菜，一边在别人提「当面喝一碗」时捂紧嗓子后退。", "Push everyone to eat your dish instead, and clutch your throat stepping back whenever “eat a full bowl” comes up."),
    ],
  },

  "show-karaoke-skip": {
    roles: [
      r(
        t("双手把「话筒」抱在胸口，扁着嘴委屈喊「今天可是我生日」", "Hug an imaginary mic to your chest and pout: “It's literally my birthday!”"),
        s(t("今天可是我生日！我的专属主打歌连着被切三次，谁干的快站出来！", "It's literally my birthday! My theme song got skipped three times. Who keeps hitting next?!"), t("麦霸，你一个人连唱十二首不撒手，是不是嫌我的歌挡你的道？", "Mic hog, twelve solos in a row. Did you bump my birthday song out of your way?")),
        s(t("我整晚就去收银台签过一次单……分摊明细大家待会儿别细看，点歌屏我没碰！", "I only stepped out once to put a card down... never mind whose tab it's on, I didn't touch the tablet!"), t("管点歌机的人，平板整晚抱在你怀里，歌还能自己溜到队尾去？", "Keeper of the remote, that tablet hasn't left your arms. How did my song sink to last?")),
        s(t("哇，前奏自己放出来了！今天可是我生日，谁都不许按暂停，看谁脸红！", "Ooh, the intro started by itself! It's literally my birthday. Nobody touch pause, watch everyone's face!"), t("迟到的人，旋律一响你怎么往沙发角里缩，这首歌得罪你了？", "Latecomer, why did you flinch at beat one. Got a problem with my anthem?")),
        s(t("（大声唱一句）祝我生日快乐！我等了一整晚这首歌，怎么可能自己切自己！", "(belting one line) Happy birthday to me! I waited all night for this song. Why would I skip it?!"), t("刚才谁嘴巴闭得像蚌壳一样死活不唱，老实交代有什么糗事！", "Alright, who refused to sing a single word just now? Spill the story!")),
      ),
      r(
        t("单手高举空气话筒带颤音说话，句尾都要拖长声唱一句「噢耶——」", "Hold an invisible mic high and finish every line with a rock-star vibrato “Oh yeah!”"),
        s(t("我才刚开嗓唱了十二首，怎么把音乐停了，断人伴奏如断人弦，噢耶——！", "Twelve songs is barely a vocal warm-up, and somebody killed the music, oh yeah!"), t("管点歌机的人，是不是你按置顶的时候手滑点成切歌了？", "Keeper of the remote, did your thumb slip and hit skip instead of priority?")),
        s(t("我就拿平板点过……两三首拿手金曲，待唱前二十首全是我的纯属系统偏爱！", "I only tapped the tablet once... okay, ignore the next twenty tracks being mine, I never skipped anyone!"), t("迟到的人，你一进包厢满手油光就往点歌台摸，擦手了没有？", "Latecomer, you walked in with greasy fingers right by the stand. What were you touching?")),
        s(t("前奏响啦，专业麦霸从不挑歌，看我直接给寿星配一段高音和声，噢耶——！", "Intro's rolling! A true vocalist fears no track. Let me harmonize on the chorus, oh yeah!"), t("管点歌机的人，你大拇指怎么又往切歌键上悬着，想干嘛？", "Remote keeper, why is your thumb hovering right over the skip icon again?")),
        s(t("（飙一句高音）有话筒就有舞台，什么歌我都接得住，哪用得着偷偷切歌，噢耶——！", "(belting a high note) Give me any melody and I'll sing the roof off. I never skip a mic, oh yeah!"), t("唱完了，刚才前奏一出来，是谁恨不得钻到茶几底下去？", "Song's done. Now who looked ready to crawl under the table on the opening chord?")),
      ),
      r(
        t("双臂把「点歌平板」箍在胸口，谁凑近就侧身躲开喊「要唱排队别动手」", "Hug an imaginary tablet to your chest and twist away shouting “Hands off the queue!”"),
        s(t("要唱排队别动手！点歌平板一直在我怀里，我发誓一下切歌都没按过！", "Hands off the queue! This tablet stayed right here, and I swear I never hit skip!"), t("寿星，墙上二维码谁扫了都能手机切歌，不会是你自己口袋误触吧？", "Birthday star, anyone who scanned the wall code can skip by phone. Did yours pocket-tap it?")),
        s(t("我整晚就撒手过十分钟……绝对没借给隔壁包厢点歌，历史记录没必要查！", "I only set it down for ten minutes... definitely didn't lend it next door, no need to check!"), t("麦霸，已点列表一水儿二十首你的独唱，你趁我喝水偷摸插队的吧？", "Mic hog, how did twenty of your solos jump straight to the top of my screen?")),
        s(t("要唱排队别动手！平板我现在举过头顶，这回自动播放可赖不着我！", "Hands off the queue! Tablet's up over my head. Now let's see who panics at this intro!"), t("大家都别眨眼，快看是谁一听这个前奏耳朵根都红透了？", "Eyes open, everyone. Whose ears just went bright red at that melody?")),
        s(t("（跟着拍子唱一句）我要是想乱切歌，早把麦霸那二十首苦情歌全删了！", "(singing one line on beat) If I were skipping songs tonight, the mic hog's twenty ballads would've gone first!"), t("说实话吧，这首歌到底勾起了你们谁的丢人往事？", "Come clean: whose deeply embarrassing memory is attached to this track?")),
      ),
      r(
        t("一边飞快说话一边拿手背擦嘴角，口头禅「外面堵成一锅粥了」", "Talk fast while wiping your mouth with the back of your hand: “Traffic out there was insane!”"),
        s(t("外面堵成一锅粥了，我刚推门进来连口水都没喝上，前两次切歌我人都不在！", "Traffic out there was insane! I walked in five minutes ago. How could I skip it three times?!"), t("麦霸，我在走廊就听见你在飙高音，是不是你怕寿星抢你风头？", "Mic hog, I heard you wailing from the elevator. Afraid the birthday star would outsing you?")),
        s(t("我就低头瞄了一眼平板上的钟，嘴角反光的是唇膏，绝不是楼下烤翅的蜜汁油！", "I only checked the clock on the tablet! And that shine on my lip is chapstick, not honey-garlic sauce!"), t("寿星，我刚进门路过前台，怎么听收银说一半房费挂在好朋友账上了？", "Birthday star, when I passed reception, why was half the room bill under your best friend's name?")),
        s(t("外面堵成一锅粥都没包厢里精彩！前奏挺带感啊，来来来大家拍手晃起来！", "Traffic out there was insane, and this booth is wilder! Catchy intro. Everybody clap along!"), t("麦霸，刚才抢麦那么凶，怎么到这首歌你就光张嘴不出声了？", "Mic hog, you sing everything. Why are you suddenly lip-syncing?")),
        s(t("（扯嗓子唱一句）祝你生日快乐！我迟到整整一小时，时间线铁证清白！", "(belting a line) Happy birthday to you! I missed the first hour, so the timeline clears me!"), t("刚才前奏刚响第一声，是谁拼命拿果盘打岔想盖过去的？", "Right when that intro dropped, who tried hardest to change the subject?")),
      ),
      r(
        t("单手托着空气果盘，每次开口先亮一嗓子美声「祝各位玩得开心——」", "Balance an imaginary drink tray and sing out “Enjoy your drinks, party people!”"),
        s(t("祝各位玩得开心——哎呀伴奏怎么停了，我还守在门口等听主打歌呢！", "Enjoy your drinks, party people! Wait, why'd the music die? I was waiting for the big song!"), t("管点歌机的人，我刚进来放冰桶时，是不是有人伸手点屏幕右上角了？", "Remote keeper, when I dropped off the ice bucket, wasn't someone tapping the skip corner?")),
        s(t("我今晚进出四趟只送果盘饮料，顶多在门边小声跟哼两句，绝没碰点歌机！", "Four trips in with sodas, zero touches on the screen. At most I hummed a couple of bars by the door!"), t("迟到的人，你说高架堵车，半小时前在楼下大排档啃烤鸡翅的不是你吗？", "Latecomer, if you were stuck in traffic, who did I see downstairs demolishing a plate of wings?")),
        s(t("祝各位玩得开心——这首前奏起调很高啊，没人开口我可要亮嗓示范了！", "Enjoy your drinks, party people! Big key change coming up; if nobody sings it, put me in!"), t("寿星，歌都放出来了，你看谁正在沙发边捂着耳朵找地缝呢？", "Birthday star, your track's finally playing. Who's covering their ears over on the couch?")),
        s(t("（用美声唱一句）今夜歌声最嘹亮——座中有唱片公司的老师记得留个名片！", "(singing one polished line) Tonight we sing till dawn. If anyone works at a record label, call me!"), t("我送了一晚上果盘，你们猜我看见谁每次听见这歌名就脸色发白？", "I've brought drinks in all night. Guess who cringed every single time this song popped up?")),
      ),
      r(
        t("尴尬地把手机举在胸前，一有人看过来就翻手腕说「我看眼时间」", "Hold your phone chest-high like you're filming, flipping it to say “Just checking the time!” when caught."),
        s(t("我看眼时间！我是被硬拉来的，跟大家都不熟，哪好意思乱切寿星的歌！", "Just checking the time! I barely know anyone in this booth. No way would I skip the birthday song!"), t("寿星，这首歌是不是你们老朋友之间有什么黑历史，谁最怕听？", "Birthday star, does this track come with some old friend-group story somebody's hiding?")),
        s(t("我整晚缩在角落看时间……绝对没偷录大家唱歌发公司群，平板传都没传给我！", "I've sat quietly in the corner all night... definitely not filming clips for the office chat!"), t("服务员，你每次送完苏打水还在门口站三分钟飙颤音，是等星探还是切歌？", "Server, why do you linger by the door hitting high notes for three minutes after every drink run?")),
        s(t("我看眼时间！前奏一响有人表情好精彩，差点全拍……我是说全看在眼里了！", "Just checking the time! Somebody's face dropped so fast on that intro. Wish I caught it on video!"), t("管点歌机的人，刚才隔壁包厢推门说谢谢你借平板，是怎么回事？", "Remote keeper, why did someone from next door poke their head in to thank you for the tablet?")),
        s(t("（小声哼半句）生日快乐……我明早九点还要打卡上班，真没动机切歌！", "(humming shyly) Happy birthday and all... I've got a 9 a.m. meeting, zero reason to skip it!"), t("我坐角落看得最清楚，前奏响起时是谁差点钻进桌子底下的？", "From my corner seat I saw it plain as day. Who nearly slid under the table at note one?")),
      ),
    ],
    culprit: [
      t("一有人要把专属歌顶上来，赶紧打岔：「先别唱那首，来来来先切蛋糕摇骰子！」", "Whenever anyone tries to play the song, derail them fast: “Save that song. Let's cut the cake or play dice first!”"),
      t("前奏一响，你条件反射捂脸往下蹲，被盯上就嘴硬：「我捡掉地上的纸巾！」", "When the intro starts, cover your face and duck toward the table, then claim: “Just picking up a napkin!”"),
    ],
  },

  "family-building-blackout": {
    roles: [
      r(
        t("拿手电筒照每个人的脸：「看着光，别动！」", "Shine your flashlight in everyone's face: “Look at the light! Don't move!”"),
        s(t("都站好！有人拉了总闸！钥匙只有我有！……还有门口挂着的那把！", "Nobody move! Somebody pulled the main breaker! I've got the only key! ...And the one by the door!"), t("打游戏的，你那台电脑，一个月用多少电？", "Gamer, how much power does that computer of yours use?")),
        s(t("停电的时候，我在检查消防门！钥匙？挂得很整齐！……很安全！", "I was checking the fire doors! The keys? Hanging very neatly! ...Very safely!"), t("租客，你昨天刚来，怎么就知道总闸房在哪儿？", "New tenant, you only moved in yesterday. How do you know where the breaker room is?")),
        s(t("手印是湿的！都把手伸出来！……我的不算，我刚洗过杯子！", "The print's wet! Hands out, everybody! ...Not mine, I've just washed my mug!"), t("外卖员，你手上亮亮的，是什么？", "Delivery driver, what's that shiny stuff on your fingers?")),
        s(t("来电以前，谁都不许走！……谁带蜡烛了？我忘在家了！", "Nobody leaves till the lights are on! ...Has anyone got a candle? I left mine at home!"), t("谁拉的闸？物业费，你想多交几个月？", "Who did it? How many extra months of fees would you like to pay?")),
      ),
      r(
        t("抱头哀嚎：「就差一滴血！」", "Clutch your head and wail: “ONE more hit! That's all I needed!”"),
        s(t("就差一滴血！决赛！全队都在骂我！……谁？！是谁？！", "ONE more hit! In the final! My whole team's screaming at me! ...Who did this?! WHO?!"), t("奶奶，您天天嫌我吵，今晚怎么没来敲门？", "Grandma, you complain about me every night. Why didn't you knock tonight?")),
        s(t("我在打决赛！我的电脑很省电！……上个月那次，也不怪它！", "I was in the final! My computer hardly uses any power! ...And last month wasn't its fault either!"), t("经理，上个月那次跳闸，查出来是谁了吗？", "Manager, that power cut last month. Did you ever find out who did it?")),
        s(t("我手心湿，那是紧张！打决赛都这样！我键盘也是湿的！", "My hands are sweaty from the game! It's the final! Go and feel my keyboard!"), t("租客，你的头发，怎么是湿的？", "New tenant, why's your hair wet?")),
        s(t("来电了叫我。……咦，今晚的星星，还挺多的。", "Tell me when it's back. ...Wow. There are actually stars up there."), t("谁拉的？你欠我一个冠军，拿什么还？", "Who pulled it? You owe me a trophy. How are you going to pay me back?")),
      ),
      r(
        t("假装打哈欠：「我早睡着啦。」两只眼睛亮得很", "Fake a yawn: “I was fast asleep.” Your eyes are wide awake."),
        s(t("（打哈欠）我早睡着啦！……他到底求婚了没有？哦，我说梦话呢！", "(yawns) I was fast asleep! ...Did he propose to her or not? Oh, I was dreaming!"), t("打游戏的，你半夜喊「冲啊」，是喊谁呢？", "Young man upstairs, who are you shouting “Charge!” at every night?")),
        s(t("停电的时候，我睡得正香！最后一集……最后一觉，最香！", "I was sound asleep when it went dark! In the last epis... the last stage of sleep!"), t("外卖员，我没点鸡块，怎么闻到了？", "Delivery driver, I can smell chicken nuggets. Whose are they?")),
        s(t("手湿？那是眼泪！他们俩终于……我是说，我切洋葱了！", "Wet hands? Those are tears! They finally... I mean, I was chopping onions!"), t("经理，几点来电？我急着……急着回去睡觉！", "Manager, when's the power back? I'm desperate to... get back to sleep!")),
        s(t("大家坐下来聊聊，也挺好。……谁看过那个大结局？", "It's rather nice, all of us sitting here. ...Has anybody seen how it ends?"), t("谁拉的？告诉我，我给你讲讲剧情，好不好？", "Who did it? Tell me, dear, and I'll tell you the whole story so far. All right?")),
      ),
      r(
        t("客客气气地点头，一有动静就大声咳嗽", "Nod politely at everyone. Cough loudly whenever there's a strange noise."),
        s(t("大家好！我昨天刚搬来！……喵……咳咳咳！我有点感冒！", "Hello! I only moved in yesterday! ...Meow... COUGH, cough! I've got a bit of a cold!"), t("经理，这栋楼经常停电吗？", "Manager, does this happen a lot?")),
        s(t("我在拆箱子！就我一个！箱子自己在动？……里面有风扇！", "I was unpacking! Alone! The box is moving by itself? ...There's a fan in it!"), t("打游戏的，你刚才喊「受不了了」，受不了什么？", "Gamer, I heard you shout “I can't take it any more!” Take what?")),
        s(t("我的手？就是几道抓痕！搬家嘛！箱子……会挠人！", "My hands? Just scratches! From moving! Those boxes have... claws!"), t("奶奶，您有没有看见一个毛茸茸的东西跑过去？", "Grandma, you haven't seen anything fluffy run past, have you?")),
        s(t("谢谢大家！第一个晚上就认识了全楼！……谁家有鱼罐头？", "Thank you! My first night and I've met everybody! ...Does anyone have any tuna?"), t("谁拉的闸？下次能不能先说一声？它……我怕黑！", "Who did it? Could you warn me next time? She's... I'm scared of the dark!")),
      ),
      r(
        t("提着袋子看倒计时：「要超时了！」", "Hold up your bag and watch the timer: “I'm going to be late!”"),
        s(t("要超时了！电梯停了！十七楼！……这份要是少一块，不怪我！", "I'm going to be late! It's the seventeenth floor! ...And if there's one missing, don't blame me!"), t("奶奶，备注写着「小声敲门」，是您点的吗？", "Grandma, this order says “Knock quietly.” Is it yours?")),
        s(t("我在等电梯！一个人！跟六块……五块鸡块！一直是五块！", "I was waiting for the elevator! Alone! With six... five nuggets! It's always been five!"), t("经理，总闸房的门，怎么没锁？", "Manager, why wasn't the breaker room locked?")),
        s(t("我手上是油！不是水！……（舔手指）真的，是油！", "That's grease on my hands! Not water! ...(licks fingers) See? Grease!"), t("租客，你昨天点了一份水煮鱼肉，不加盐，给谁吃的？", "New tenant, you ordered plain fish yesterday. No salt. Who was it for?")),
        s(t("算了，超时就超时吧。……来，鸡块分给大家！一人一块！", "Oh well. I'm late anyway. ...Here, nuggets for everyone! One each!"), t("谁拉的？这一单的差评，你替我背，行吗？", "Who pulled it? Will you take this one-star review for me?")),
      ),
      r(
        t("帽子歪了也不摘，跟着没有的音乐晃：「我们很安静！」", "Party hat on crooked, swaying to music that isn't there: “We were SO quiet!”"),
        s(t("我们家很安静！三十个人，都在……小声地跳舞！", "We were so quiet! Thirty people, dancing... in whispers!"), t("打游戏的，大家嫌吵的，是你的音响，还是我的？", "Gamer, is it your speakers people complain about, or mine?")),
        s(t("我们正要吹蜡烛，灯就灭了！……蜡烛没灭！还挺浪漫的！", "We were about to blow out the candles when the lights went! ...The candles didn't! So romantic!"), t("奶奶，上次投诉我的纸条，是您写的吧？", "Grandma, that note about the noise. Was that from you?")),
        s(t("手湿？我刚拿过冰桶！……谁想来一杯？", "Wet hands? I was holding the ice bucket! ...Anyone want a drink?"), t("经理，这次停电，不算我的第四次警告吧？", "Manager, this doesn't count as my fourth warning, does it?")),
        s(t("都上来吧！还有蛋糕！没有电，就没有音乐！特别安静！", "Come on up, all of you! There's cake! No power, no music! It'll be so quiet!"), t("谁拉的？下次直接敲门，我们请你吃蛋糕，好不好？", "Who pulled it? Next time, just knock. Would you like some cake?")),
      ),
      r(
        t("困得靠着墙，说话慢吞吞，时不时拍掉身上的猫粮", "Lean on the wall, half asleep, speaking slowly. Brush cat food off your clothes."),
        s(t("我刚下夜班，十二个小时。……停电？哦，我以为我闭上眼了。", "I've just done twelve hours. ...A power cut? Oh. I thought I'd closed my eyes."), t("租客，你胳膊上的抓痕，要不要我看看？", "New tenant, those scratches on your arm. Shall I take a look?")),
        s(t("我在楼道里歇了一会儿。地上的小碗？那是……我的晚饭。", "I was having a rest in the stairwell. The little bowl on the floor? That's... my dinner."), t("开派对的，你们的音乐，我在医院都听得见，关了吗？", "Party neighbour, I could hear your music from the hospital. Is it off now?")),
        s(t("我一天洗五十遍手，当然是湿的。……谁的手都没我的干净。", "I wash my hands fifty times a day. Of course they're wet. ...They're the cleanest hands here."), t("打游戏的，你多久没睡觉了？", "Gamer, when did you last sleep?")),
        s(t("来电了，别叫我。……这么安静，真好。", "Don't wake me when it comes back on. ...It's so lovely and quiet."), t("谁拉的？……谢谢你。我能睡了吗？", "Who did it? ...Thank you. Can I sleep now?")),
      ),
      r(
        t("拍着一沓通知，开口就是「根据本楼规定……」", "Slap a stack of notices and begin with “Under the rules of this building...”"),
        s(t("根据本楼规定第九条，停电要提前三天通知！……谁批准的？！", "Under rule nine, power cuts need three days' notice! ...Who approved this?!"), t("开派对的，晚上十点以后，几个人算派对？", "Party neighbour, after ten at night, how many people make a party?")),
        s(t("我在巡楼！顺便看看我的车充……看看车棚！车棚！", "I was doing my rounds! And checking my scooter's charg... the scooter SHED!"), t("护士，楼道里的猫粮，是谁撒的？", "Nurse, who's been leaving cat food in the stairwell?")),
        s(t("根据规定，手湿的站左边！……我这是汗！公务用汗！", "Under the rules, wet hands go to the left! ...This is sweat! Official sweat!"), t("外卖员，你的车，是不是停在消防通道了？", "Delivery driver, is that your bike in the fire lane?")),
        s(t("本楼决定：以后每个月停电一小时，大家下来聊聊天！", "This board resolves: once a month, lights off for an hour, and everyone comes down to talk!"), t("谁拉的？根据规定，我该罚你，还是该谢你？", "Who did it? Under the rules, should I fine you, or thank you?")),
      ),
    ],
    culprit: [
      t("「停电的时候我在洗澡！」你的头发，还在滴水。", "“I was in the shower when it happened!” Your hair's still dripping."),
      t("把手往裤子上蹭，再小声说：「反正……总算安静了。」", "Wipe your hands on your trousers and mutter: “Well... at least it's quiet now.”"),
    ],
  },

  "show-final-envelope": {
    roles: [
      r(
        t("笑得很职业，声音直抖：「各位观众，请不要走开！」", "Keep your TV smile while your voice shakes: “Don't go away, folks!”"),
        s(t("冠军是……（眯眼）谁？！他上个月就回家了！各位观众，请不要走开！", "And the winner is... (squints) WHO?! He went home last month! Don't go away, folks!"), t("导演，信封交给我以前，谁碰过？", "Director, who touched this envelope before I did?")),
        s(t("我上台前就润了润嗓子！两杯！信封我看得很清楚！两个都清楚！", "I only wet my throat before I went on! Twice! I saw that envelope perfectly! Both of them!"), t("毒舌评委，你刚才笑什么？", "Harsh judge, what were you laughing at just now?")),
        s(t("三十秒！笑！大家都笑！……冠军是谁，先别管！", "Thirty seconds! Smile, everybody! Smile! ...Never mind who won!"), t("决赛选手，你先上去唱一首，拖一拖，行吗？", "Finalist, could you get up there and sing something? Anything?")),
        s(t("（对镜头）今晚没有冠军！只有两个我……两个冠军！", "(to camera) Tonight there's no winner! There are two of me... two winners!"), t("是谁换的？话筒给你，敢不敢说？", "Who switched it? Here's the microphone. Do you dare?")),
      ),
      r(
        t("抱着胳膊，句句带刺，一提「礼物」就咳嗽", "Arms folded, a barb in every sentence. Cough whenever gifts come up."),
        s(t("十年了，头一回有人把名字都念跑调了。", "Ten years, and I've never heard anyone get a NAME off-key."), t("化妆师，你一直在后台，看见谁鬼鬼祟祟的？", "Makeup artist, you've been backstage all night. Who was creeping about?")),
        s(t("我没碰信封！我在喝茶！好茶！……自己买的！咳咳！", "I never touched it! I was having my tea! Excellent tea! ...I bought it myself! Ahem!"), t("决赛选手，你今晚的高音，怎么比彩排还稳？", "Finalist, your high note was steadier than in rehearsal. How come?")),
        s(t("三十秒？够我骂完在座的每一位，还能剩十秒。", "Thirty seconds? I could insult everyone in this room and have ten left over."), t("导演，你满头大汗，是热，还是怕？", "Director, you're dripping. Are you hot, or scared?")),
        s(t("（对镜头）今晚的节目，零分。……那个信封，十分。", "(to camera) I give tonight's show a zero. ...I give that envelope a ten."), t("换信封的，你比台上谁都专业。你是谁？", "Whoever switched it, that was the most professional thing I've seen all night. Who are you?")),
      ),
      r(
        t("抱着话筒带哭腔：「我练了三年！」", "Clutch your microphone, close to tears: “Three years I trained for this!”"),
        s(t("我练了三年！三年！他连半决赛都没进！……他是谁啊？", "Three years I trained! Three! He didn't even make the semis! ...Who IS he?"), t("主持人，信封打开以前，封口是好的吗？", "Host, before you opened it, was it still sealed?")),
        s(t("我在后台开嗓！那个高音，真是我唱的！……主要是我唱的！", "I was warming up! That high note was really me! ...Mostly me!"), t("化妆师，你给我补妆的时候，手机怎么开着？", "Makeup artist, why was your phone on while you were doing my face?")),
        s(t("现在唱？！不行！设备还没……我的嗓子，还没热开！", "Sing NOW?! I can't! The track isn't... my voice isn't warmed up!"), t("毒舌评委，你给我打了几分？能不能先告诉我？", "Harsh judge, what score did you give me? Could you tell me now?")),
        s(t("（对镜头）不管谁是冠军，我都……（破音）听见没？这句是真唱！", "(to camera) Whoever wins, I'll always... (voice cracks) Hear that? THAT was live!"), t("是谁换的？你知不知道，我这礼服是租的？", "Who switched it? Do you know I'm renting this dress?")),
      ),
      r(
        t("按着耳机冲来冲去：「机器别停！」", "Press your earpiece and charge about: “Keep rolling!”"),
        s(t("机器别停！……那个名字哪来的？！他都淘汰六个礼拜了！", "Keep rolling! ...Where did THAT name come from?! He's been gone six weeks!"), t("化妆师，信封旁边，怎么有一层粉？", "Makeup artist, why's there powder all round that envelope?")),
        s(t("我在后台盯票数！涨得特别自然！一秒钟五万！特别自然！", "I was backstage, watching the votes! Such natural growth! Fifty thousand a second! So natural!"), t("主持人，只有一台摄像机，你怎么打了两次招呼？", "Host, there's one camera. Why did you say hello to two?")),
        s(t("二十九！二十八！……谁有真信封，我给谁升职！", "Twenty-nine! Twenty-eight! ...Whoever's got the real one gets a promotion!"), t("毒舌评委，你不怕得罪人，你来宣布，行不行？", "Harsh judge, you're not scared of anybody. Will you announce it?")),
        s(t("（对镜头）刚才全是剧情！对，剧情！……收视率多少了？", "(to camera) That was all part of the show! Yes! ...What are our ratings?"), t("谁换的？下一季请你当编剧，来不来？", "Who switched it? Want to write next season?")),
      ),
      r(
        t("一边给人补粉，一边把手机藏在背后", "Powder people's faces with one hand and hide your phone behind your back with the other."),
        s(t("别哭，别哭，妆要花了！……（看手机）哇，大家都在问！", "Don't cry, you'll smudge! ...(checks phone) Wow, everyone's asking about it!"), t("毒舌评委，你开场前来后台，找谁呢？", "Harsh judge, you came backstage before the show. Who were you looking for?")),
        s(t("我给谁都补过妆！信封？它有点反光，我也给它拍了点粉！", "I've powdered everybody tonight! The envelope? It was a bit shiny, so I gave it a dab!"), t("导演，一秒钟五万票，那是真人投的吗？", "Director, fifty thousand votes a second. Are those real people?")),
        s(t("三十秒，够补一个人！谁先来？……别拍我的手！", "Thirty seconds is enough for one face! Who's first? ...Don't film my hands!"), t("主持人，我没给你打腮红，你脸怎么这么红？", "Host, I didn't put any blusher on you. So why's your face so red?")),
        s(t("（对镜头）大家好！……（对手机）你们也好！", "(to camera) Hello, everyone! ...(to phone) And hello to you too!"), t("谁换的？我的观众想知道，能不能看这边说？", "Who switched it? My viewers want to know. Could you say it into this one?")),
      ),
      r(
        t("双手合十，先夸再说：「大家都太棒了！」", "Press your hands together and praise first: “You were all wonderful!”"),
        s(t("太棒了！名字念错了，都念得那么有感情！", "Wonderful! You got the name wrong with so much feeling!"), t("主持人，你累不累？要不要坐下？", "Host, you poor thing. Would you like to sit down?")),
        s(t("我全程都在认真听！每一首！特别是……有歌词的那首！", "I listened to every song! Especially... the one with the words!"), t("决赛选手，我太感动了，你唱的是哪一首来着？", "Finalist, I was so moved. Which song was yours again?")),
        s(t("三十秒也很棒！大家手拉手，好不好？……谁捏我？", "Thirty wonderful seconds! Let's all hold hands! ...Who's squeezing so hard?"), t("导演，能不能每个人都是冠军？", "Director, couldn't everybody win?")),
        s(t("（对镜头）每一位都是冠军！包括……没来的那位！", "(to camera) You're all winners! Including... the one who isn't here!"), t("换信封的人，心里一定很温柔，是谁呀？", "Whoever switched it must have such a kind heart. Who was it?")),
      ),
      r(
        t("举着看不见的灯牌，嗓门最大：「我家孩子才是冠军！」", "Wave an invisible light-up sign and out-shout everyone: “My child's the winner!”"),
        s(t("念错了！重念！冠军是我家孩子！……（回头）掌声呢？！", "Wrong! Read it again! It's MY child! ...(turns round) Where's the applause?!"), t("温柔评委，你给我家孩子打了满分，对吧？", "Kind judge, you gave my child full marks, didn't you?")),
        s(t("我一直坐在第一排！跟我请来的两百个……邻居！热心的邻居！", "I never left the front row! With my two hundred... neighbours! Such keen neighbours!"), t("毒舌评委，那盒茶，好喝吗？", "Harsh judge, how was that box of tea?")),
        s(t("三十秒？！大家喊起来！一人喊三声！……说好的价钱！", "Thirty seconds?! Everybody cheer! Three times each! ...That's what we agreed!"), t("主持人，我家孩子的名字，你会念吗？", "Host, can you say my child's name? Shall I teach you?")),
        s(t("（对镜头）妈妈爱你！第几名都……第一名！第一名！", "(to camera) Mummy loves you! Whatever place you come... first! First place!"), t("谁换的信封？你也有妈妈吧？！", "Who switched it? Don't YOU have a mother?!")),
      ),
      r(
        t("狂翻流程表，一被问就结巴：「表、表上写着呢！」", "Flip madly through your running order and stammer: “It's on the l-l-list!”"),
        s(t("信封一直在我桌上！表上写着呢！九点零五，吃……检查信封！", "It was on my desk all night! It's on the list! Nine oh five: noodl... envelope check!"), t("选手的妈妈，您怎么进的后台？", "Finalist's mum, how did you get backstage?")),
        s(t("我一步都没离开！汤……烫！灯太烫了！我去关了个灯！", "I never left my post! The soup... the SPOTLIGHT was too hot! I went to turn it down!"), t("温柔评委，您的手机，怎么落在我桌上了？", "Kind judge, why was your phone on my desk?")),
        s(t("二十秒！冠军……表上没写！表上怎么没写？！", "Twenty seconds! The winner is... it's not on the list! Why isn't it on the LIST?!"), t("导演，刚才那条广告，再放一遍，行不行？", "Director, can we run that last ad again?")),
        s(t("（对镜头）我、我平时不上镜！妈，我升职了！……还没有！", "(to camera) I-I'm not usually on this side! Mum, I've been promoted! ...Not yet!"), t("是谁动了我的桌子？我的面……我的笔呢？", "Who's been at my desk? And where are my noodl... my notes?")),
      ),
    ],
    culprit: [
      t("第一个大喊：「肯定是系统出错了！」可那只是一个信封。", "Be first to shout: “It must be a computer error!” It's an envelope."),
      t("小声替老同学说话：「他唱得其实挺好的……能被念到一次，也不错。」", "Murmur: “He was actually very good, you know... It's nice that somebody said his name.”"),
    ],
  },

  "love-anniversary-gift": {
    roles: [
      r(
        t("高举「香水盒」不撒手，越问嗓门越大，揉着眼眶吸鼻子", "Hold up an imaginary perfume box, get louder with every line, and sniffle."),
        s(t("三周年你就送我一束花，副驾底下这盒名牌香水是给谁的！", "Three years together and I get flowers, so who is this designer perfume in your car for?!"), t("男朋友，你别看闺蜜，看着我的眼睛当场交代清楚！", "Boyfriend, stop looking at my bestie for help and explain this to my face!")),
        s(t("我是找充电线才摸到的！你新改的六位锁屏密码……呃，我哪知道你密码！", "I only found it hunting for a charger! Your new six-digit passcode... uh, how would I know your code!"), t("男朋友，你送我的玫瑰包装纸上，怎么还印着加油站便利店的标？", "Boyfriend, why does the wrapping on my anniversary bouquet say Chevron Food Mart?")),
        s(t("「给我的宝贝，老地方见」？！哪个妈妈会管儿子叫宝贝约老地方！", "“For my baby, same place as always”?! Since when does your mum call you baby!"), t("闺蜜，他每次编瞎话前都先瞄你，你们俩的「老地方」在哪儿？", "Bestie, why does he glance at you before every answer? Where is this usual spot?")),
        s(t("我连三周年餐厅都提前一个月订好了，怎么可能背着你劈腿！", "I booked our Gastown anniversary table a month ago. No way am I the one cheating!"), t("你们两个谁看到「老地方」那张卡片时手抖了，敢不敢承认？", "Whose hand shook the second that card fell out of the box? Own up!")),
      ),
      r(
        t("尴尬傻笑不停挠后脑勺，每开口前先向闺蜜投去求救眼神", "Grin awkwardly, scratch your head nonstop, and look at the best friend before answering."),
        s(t("（瞄闺蜜一眼）宝贝你听我说，这瓶香水真是给我妈买的生日礼物！", "(glancing at bestie) Honey, listen, that perfume is literally for my mum's birthday!"), t("闺蜜，你今天不也坐过我的车吗，快帮我作个证啊！", "Best friend, didn't you ride in my car earlier today? Back me up here!")),
        s(t("我怎么可能忘纪念日！花是精挑细选的……绝不是加油站洗车顺手买的！", "Forget our anniversary? Never! Those roses were curated... definitely not grabbed while pumping gas!"), t("女朋友，我手机上周半夜响了一声你都清楚，你是不是偷翻我手机了？", "Honey, how do you know what notifications hit my phone at two a.m. last week?")),
        s(t("「老地方」肯定是……我妈常去喝早茶那家酒楼！店员代写贺卡写串了！", "“Same place as always” obviously means... my mum's favourite dim sum spot in Richmond!"), t("闺蜜，你老往我车尾箱瞄什么，难道香水袋是你塞进来的？", "Best friend, why do your eyes keep darting to my trunk? Did you stash this box?")),
        s(t("我连纪念日都忙晕了……不是，我满脑子只有你一个，哪有精力劈腿！", "I can barely keep one anniversary straight... I mean, you're my whole world!"), t("说实话，这辆车这礼拜除了我，到底谁偷偷藏了私人物品？", "Level with me: who used my car as a hiding spot for their secret fling?")),
      ),
      r(
        t("把「蛋糕盒」横在胸前当盾牌，口头禅「大家冷静」，眼神老往车尾飘", "Hold an imaginary cake box like a shield, say “Everybody calm down,” and glance at the trunk."),
        s(t("大家冷静！三周年大好日子，先把这盒草莓蛋糕吹蜡烛切了好不好？", "Everybody calm down! Happy third anniversary. Can we cut the cake before anyone explodes?"), t("男朋友，你解释香水干嘛一直冲我使眼色，搞得像我送的一样！", "Boyfriend, why do you keep blinking at me like Morse code?! Explain your own car!")),
        s(t("我今天借车只往后备箱放了……野餐垫！大家千万别去掀盖子啊，里面乱得很！", "I only used the car to drop off... picnic blankets! Nobody open the trunk, it's a mess back there!"), t("女朋友，你刚才脱口而出他相册有几张图，你上周偷查他手机了吧？", "Girlfriend, how do you know how many photos are in his albums unless you snooped last week?")),
        s(t("大家冷静！「老地方」听着就像常去的咖啡馆，说不定是谁落车上的恶作剧！", "Everybody calm down! “Same place” sounds like any Kits coffee shop. Maybe a friend dropped it!"), t("男朋友，你那束花底下还粘着九十二号汽油小票，你老实说几点买的？", "Boyfriend, there's an unleaded fuel receipt taped to those stems. When did you buy them?")),
        s(t("我是来送三周年蛋糕助攻的，好端端往你们车里塞暧昧卡片干嘛！", "I brought you two an anniversary cake! Why on earth would I stash a secret lover's perfume here?!"), t("别装无辜了，你们俩谁心里真正藏着那个不可告人的「老地方」？", "Drop the act: which one of you actually knows the address of “the usual place”?")),
      ),
    ],
    culprit: [
      t("捂住嘴装得比谁都震惊：「天哪，这车平时还有谁坐过？太离谱了！」", "Gasp louder than anyone: “No way! Who else has been riding in this car? That's outrageous!”"),
      t("一有人追问「老地方」在哪，你就眼神乱飘，随便乱报一家餐厅打岔。", "Whenever anyone asks where “the usual place” is, avert your eyes and blurt out a random restaurant."),
    ],
  },

  "family-ex-seating": {
    roles: [
      r(
        t("笑眯眯搓着手：「吃顿饭就好了！」一数椅子就慌", "Rub your hands and smile: “A good dinner fixes everything!” Panic when anyone counts the chairs."),
        s(t("吃顿饭就好了！……心形蜡烛？！这是年夜饭，不是相亲！", "A good dinner fixes everything! ...Heart-shaped candles?! It's New Year's Eve, not a blind date!"), t("姨妈，座位表一直在你手里，昨晚谁拿过？", "Auntie, you've had that seating plan all along. Who borrowed it last night?")),
        s(t("我只管订位子！十二个人，订了……十个！挤一挤更热闹！", "I only did the booking! Twelve people, so I booked... ten! It's cosier if we squeeze!"), t("弟弟，蜡烛为什么只有心形的？", "Little brother, why are they all heart-shaped?")),
        s(t("再加两个？！椅子……椅子！有没有人愿意站着吃？", "TWO more?! Chairs... chairs! Would anybody like to eat standing up?"), t("姨妈，你去坐小桌，行不行？", "Auntie, would you move to the little table?")),
        s(t("我的方案：大家都站着，自助餐！……椅子的事，就解决了！", "Here's my plan: nobody sits! It's a buffet! ...And that takes care of the chairs!"), t("谁改的？罚你坐他们俩中间，敢吗？", "Who changed the plan? You can sit between the two of them. Do you dare?")),
      ),
      r(
        t("嘴上说「我早放下了」，手死死捂着手机", "Say “I let that go years ago,” while keeping a hand clamped over your phone."),
        s(t("不是我排的！他俩的事，我早放下了！……蜡烛倒是挺般配。", "I didn't do this! I let those two go years ago! ...The candles do suit them, though."), t("表亲，订位的时候，你说要「情侣套餐」了吗？", "Cousin, did you tell the restaurant it was a couples' menu?")),
        s(t("我昨晚在看电视！手机里什么都没有！没有相册！没有婚纱！", "I was watching TV! There's nothing on my phone! No album! No wedding dresses!"), t("弟弟，你昨晚趴在桌上，写什么呢？", "Little brother, you were at the table with a pen last night. What were you writing?")),
        s(t("都有新对象了？！……长得好看吗？般配吗？我就问问！", "New partners?! ...Are they good-looking? Do they look good together? Just asking!"), t("表亲，主桌到底有几把椅子？", "Cousin, how many chairs are there at the head table, exactly?")),
        s(t("我的方案：他俩坐我两边，新对象坐……隔壁包间！", "My plan: they sit on either side of me, and the new ones sit... in the next room!"), t("谁改的？我不骂你。……要不要看看相册？", "Who changed it? I won't be cross. ...Would you like to see an album?")),
      ),
      r(
        t("把心形蜡烛往口袋里塞，问就是「餐厅送的」", "Slip heart-shaped candles into your pockets. If anyone asks: “The restaurant gave us those.”"),
        s(t("蜡烛是餐厅送的！一共十二个！……桌上怎么只有两个？问得好！", "The restaurant gave us a dozen candles! ...Why are there only two on the table? Good question!"), t("姨妈，你看见蜡烛，怎么眼圈红了？", "Auntie, your eyes went red when you saw those candles. Why?")),
        s(t("我昨晚在挂灯笼！挂到八点就走了！八点半有约……有事！", "I was hanging lanterns! I left at eight! I had a da... a thing at half past!"), t("表亲，他俩当年的婚礼订金，是谁垫的？", "Cousin, who lent them the deposit for their wedding back then?")),
        s(t("都要坐主桌？！蜡烛不够了！……我口袋里也没有！", "They all want the head table?! We're out of candles! ...And there are none in my pockets!"), t("表亲，再加两个位子，要不要加钱？", "Cousin, do two extra seats cost extra?")),
        s(t("我的方案：关灯！点蜡烛！谁都看不清谁，就不尴尬了！", "My plan: lights off, candles on! If nobody can see anybody, nobody's embarrassed!"), t("谁想让他俩复合？我还有约，能快点说吗？", "Who wants them back together? I've got a date. Could you be quick?")),
      ),
    ],
    culprit: [
      t("耸耸肩：「纯属巧合！」可座位表上，是你的字。", "Shrug: “Pure coincidence!” It's your handwriting on the plan."),
      t("说漏一句：「他俩要是和好了，那笔订金也该还我了吧？」", "Let it slip: “If they got back together, they could finally pay me back that deposit, couldn't they?”"),
    ],
  },

  "love-key-under-pot": {
    roles: [
      r(
        t("下巴抬得高高的：「我早翻篇了。」手却挡着购物袋", "Chin up: “I've completely moved on.” Keep one hand over your shopping bag."),
        s(t("「老地方」？！……我早翻篇了！这三个字，我都不认识了！", "“Our usual place”?! ...I've completely moved on! I don't even know what that means!"), t("前任，你来还东西，怎么还了两个小时？", "You said you'd just drop things off. Why have you been here two hours?")),
        s(t("不是我的！我跟过去没有任何关系了！……会员卡不算！", "It isn't mine! I've got nothing left from the past! ...Loyalty cards don't count!"), t("帮手，花盆是你搬的，底下有什么，你没看见？", "Helper, you carried that pot in. Didn't you see what was under it?")),
        s(t("仓储费？！八十块？！……用会员卡能打折吗？", "Storage fees?! Eighty dollars?! ...Do we get a discount with the card?"), t("前任，我们的东西，你不是说都扔了吗？", "You told me you'd thrown all our things away. Didn't you?")),
        s(t("我真的放下了！……那个柜子里，有没有我的毛衣？", "I really have let go! ...Is my sweater in that locker, by any chance?"), t("谁放的钥匙？有话能不能直接说？", "Who put it there? If you've got something to say, why not just say it?")),
      ),
      r(
        t("抱着箱子说「放下就走」，脚一步都没动", "Hug your box and say “I'll just drop this off,” without moving an inch."),
        s(t("我放下就走！……（没动）这把钥匙都磨亮了，用了很久吧？", "I'll just drop this off! ...(doesn't move) That key's all worn. Somebody's used it a lot."), t("主人，这盆花，不是我送的那盆吗？", "Isn't that the plant I gave you?")),
        s(t("箱子里都是重要的东西！特别重！……（单手举起来了）特别重！", "This box is full of important things! Very heavy! ...(lifts it with one hand) Very!"), t("帮手，我们俩你都认识，你帮谁？", "Helper, you know us both. Whose side are you on?")),
        s(t("我来付！……要不一人一半？要不……一起去看看？", "I'll pay! ...Or half each? Or... shall we go and look at it together?"), t("主人，那个地方，我们多久没去过了？", "How long is it since we were last there?")),
        s(t("我放下了。（放下箱子）……里面是空的。我就是想来坐坐。", "I've let go. (puts the box down) ...It's empty. I just wanted to sit here a while."), t("钥匙是谁放的？是不是还想见一面？", "Who put the key there? Did you want to see each other again?")),
      ),
      r(
        t("先神秘地笑两声再说话，哪个抽屉放什么都知道", "Give a mysterious little chuckle before you speak. You know what's in every drawer."),
        s(t("呵呵，「老地方」啊。……别看我，我就是个搬家的。", "Heh heh. “Our usual place.” ...Don't look at me. I'm just here to move boxes."), t("主人，左边第二个抽屉，你清空了吗？", "That second drawer on the left. Have you emptied it yet?")),
        s(t("呵呵，我什么都不知道。你们送过的东西，我都留……都忘了！", "Heh heh. I know nothing. Everything you two gave each other, I've kep... forgotten!"), t("前任，你这箱子，怎么一点声音都没有？", "That box of yours doesn't make a sound. What's in it?")),
        s(t("呵呵，八十？不贵。我替人存了两年，一分没收……我瞎说的！", "Heh heh. Eighty? Cheap. I've been storing things two years for free... ignore me!"), t("主人，你买菜，刷的是谁的卡？", "Whose card do you use at the supermarket?")),
        s(t("你们放没放下，我不知道。……反正你们的东西，我一直没放下。", "I don't know if you two have let go. ...All I know is, I'm still holding your stuff."), t("钥匙是谁放的？笑一下，我就知道，敢吗？", "Who put it there? Smile, and I'll know. Do you dare?")),
      ),
    ],
    culprit: [
      t("盯着别人的脸试探：「哟，看见『老地方』，有人脸红了？」", "Watch their faces and fish: “Well, well. Who's blushing at ‘our usual place’?”"),
      t("欠费单一掉出来，你一把捂住：「垃圾广告！」上面有你的名字。", "When the bill falls out, slap a hand over it: “Junk mail!” Your name's on it."),
    ],
  },

  "office-secret-reference": {
    roles: [
      r(
        t("把手机怼到对方脸上，一提简历就说「今天天气不错」", "Shove your phone in their face. Whenever résumés come up: “Nice weather today.”"),
        s(t("「适合更广阔的平台」？！全公司都看见了！……写得还挺准！", "“Ready for opportunities elsewhere”?! The whole company's seen it! ...It's quite accurate!"), t("你天天说我「屈才了」，是不是你写的？", "You're always saying I'm wasted here. Did you write this?")),
        s(t("我没想走！简历？今天天气不错！……照片是十年前拍的！", "I don't want to leave! A résumé? Nice weather today! ...That photo's ten years old!"), t("你跟老板喝咖啡的时候，说我什么了？", "What did you tell the boss about me over coffee?")),
        s(t("老板也想走？！那……那我的推荐信，谁来签字？", "The boss wants out too?! Then... who's going to sign my reference?"), t("我们怎么回？回个「收到」，行不行？", "What do we say back? “Noted”?")),
        s(t("说真的，我不想走。……至少在他们回我邮件以前，不想。", "Honestly, I don't want to leave. ...Not until they answer my email, anyway."), t("你说实话，我走了，你会想我吗？", "Tell me the truth. If I left, would you miss me?")),
      ),
      r(
        t("挂着假笑，死死挡在打印机前面", "Smile your fakest smile and stand squarely in front of the printer."),
        s(t("恭喜啊！推荐信写得真好！……打印机坏了，你别过来！", "Congratulations! What a lovely reference! ...The printer's broken! Stay over there!"), t("定时发送，不是你教大家的吗？", "Who here knows how to schedule a post? Didn't you teach the rest of us?")),
        s(t("我要写，也先夸自己！……我没写过！（打印机响了）卡纸了！", "If I wrote one, it'd be about me! ...Not that I have! (printer whirs) Paper jam!"), t("你上礼拜穿西装来上班，去见谁了？", "You wore a suit last week. Who were you meeting?")),
        s(t("老板也要一封？我有模板！……我是说，我可以现学！", "The boss wants one too? I've got a template! ...I mean, I could learn!"), t("你说，老板要是走了，那个位子给谁？", "If the boss goes, who gets the job?")),
        s(t("我不走！客户都爱我！……那封表扬信，真是客户写的！", "I'm staying! My clients adore me! ...A client wrote that letter! Really!"), t("要是我们俩都留下，你还跟我抢靠窗的位子吗？", "If we both stay, will you stop fighting me for the window seat?")),
      ),
    ],
    culprit: [
      t("压低声音装内行：「我听说，最近要有大动作……」", "Lower your voice like an insider: “I hear there are big changes coming...”"),
      t("有人要看你的手机，你马上锁屏：「那是……谈加薪的笔记！」", "If anyone reaches for your phone, lock it: “Those are my... notes for the salary talk!”"),
    ],
  },

  "crime-chalet-ransom": {
    roles: [
      r(
        t("捧着小账本逐行念，一翻到去年就「啪」地跳过去", "Read your little ledger out line by line. Skip last year with a snap."),
        s(t("铁盒没了？！每一分钱我都记着！今年的！……我是说，今年的！", "The tin's gone?! I've written down every cent! This year's! ...I mean, THIS year's!"), t("临时加入的，你说转过账了，转了多少？", "Last-minute guest, you said you'd paid. How much?")),
        s(t("旧账？什么旧账！去年的本子……掉进火锅里了！", "Old debts? What old debts! Last year's notebook fell... into the fondue!"), t("订小屋的，住宿的收据，怎么一直没给我？", "Chalet booker, I've never seen the receipt for this place. Where is it?")),
        s(t("装炉灰的？！我们吵了一个小时，吵的是……一盒灰？！", "ASHES?! So we've been fighting for an hour over... a box of dirt?!"), t("临时加入的，那你欠我的那杯咖啡，还算不算？", "Last-minute guest, do you still owe me that coffee?")),
        s(t("我提议，以后一人记一本！……去年的，就算了吧！", "I propose everyone keeps their own book! ...And let's forget about last year!"), t("谁写的纸条？「旧账」，是不是在说我？", "Who wrote that note? “The old debt.” Is that about me?")),
      ),
      r(
        t("举着转账截图，大拇指死死按住金额", "Hold up your transfer receipt with your thumb clamped over the amount."),
        s(t("我转过了！看，「转账成功」！……金额？金额不重要！", "I've paid! Look, “Transfer complete”! ...How much? That's not important!"), t("订小屋的，这么贵的屋子，热水怎么只有五分钟？", "Chalet booker, for this price, why's there only five minutes of hot water?")),
        s(t("我欠的都还了！就差……九十九块！", "I paid back everything I owed! All but... ninety-nine dollars of it!"), t("管钱的，上次滑雪的油钱，你怎么没提过？", "Treasurer, you never mentioned the gas money from last time. Why not?"), 0),
        s(t("钱都在网上？！……能看见每个人转了多少吗？别看！别看！", "It's all online?! ...Can you see what everybody paid? Don't look! Don't look!"), t("管钱的，网上的记录，能不能改？", "Treasurer, can those records be edited?"), 0),
        s(t("我提议，按诚意算！我出了一块……一大块诚意！", "I say we count it in sincerity! I've given a dollar's... a dollop of it!"), t("谁藏的铁盒？里面不会真有钱吧？", "Who hid the tin? There wasn't real money in it, was there?")),
      ),
      r(
        t("大手一挥：「朋友之间别计较！」一提房价就看窗外", "Wave a generous hand: “We're all friends here!” Look out of the window when the rent comes up."),
        s(t("朋友之间别计较！……盒子里多少钱？两百？！那得找！", "We're all friends, who cares about money! ...How much was in it? Two hundred?! Then FIND it!"), t("管钱的，铁盒昨晚最后是谁拿着的？", "Treasurer, who had that tin last?"), 0),
        s(t("这屋子我可没赚你们的钱！就赚了点积分……赚了点交情！", "I haven't made a cent out of this place! Just a few poin... a few friends!"), t("临时加入的，你怎么老挡着手机？", "Last-minute guest, why do you keep covering your phone?")),
        s(t("（看窗外）雪真大啊……网上的账，写没写房费？", "(looks out of window) What lovely snow... do the records show what the place cost?"), t("临时加入的，门口那双靴子，怎么鼓鼓的？", "Last-minute guest, those boots by the door. Why are they so lumpy?")),
        s(t("我提议，这趟算我请的！……打八折！", "I propose this trip's on me! ...At twenty percent off!"), t("谁欠谁的，今晚喝一杯就算了，行不行？", "Whoever owes whoever, let's have a drink and forget it. Deal?")),
      ),
    ],
    culprit: [
      t("敲敲桌子：「借了钱装失忆的人，心里清楚！」眼睛盯着一个人。", "Tap the table: “Some people borrow money and forget.” Stare at one of them."),
      t("有人走近那双雪靴，你一步跨过去：「还湿着！别碰！」", "If anyone goes near those ski boots, step in front: “They're still wet! Don't touch them!”"),
    ],
  },

  "palace-cold-palace-menu": {
    roles: [
      r(
        t("抱紧名册，干脆利落，谁伸手就转个身", "Hug your register, be brisk, and turn your back on anyone who reaches for it."),
        s(t("冷宫满房了？！以前都求着出来，现在抢着进去？！", "The cold palace is FULL?! People used to beg to get out! Now they're queuing to get in?!"), t("总管，空房归你管，什么时候成养生别院了？", "Chief, the empty rooms are yours. When did they become a spa?")),
        s(t("我只管名册！昨天我在出公差！……泡温泉，也算公差！", "I only keep the register! I was away on business yesterday! ...Hot springs ARE business!"), t("侍卫，这一间写着「留给她」，她是谁？", "Guard, this room says “reserved for her”. Who's she?")),
        s(t("太后今晚就到？！快，讲座就讲「早睡」！讲完她就睡了！", "The dowager's coming TONIGHT?! Quick! We'll lecture on going to bed early! Then she'll go to bed!"), t("总管，你那儿有点心吗？先堵……先孝敬太后？", "Chief, have you got any cakes? To keep her qui... to honour her?")),
        s(t("太后，我推荐「不看账」！不看账，心最静！", "Your Highness, I recommend never looking at the accounts! It's wonderfully calming!"), t("谁收了订金？能不能别写进我的名册？", "Who's been taking deposits? And could you keep it out of my register?")),
      ),
      r(
        t("忙得团团转：「每间房都有用！」边说边拍袖口的点心渣", "Rush about saying “Every room has its purpose!” while brushing crumbs off your cuffs."),
        s(t("怎么会满？！最里面那间……有大用！谁都不许进去！", "It can't be full! That last room is... in use! Very important use! Nobody goes in there!"), t("侍卫，你天天数房间，多了块招牌都没看见？", "Guard, you count those rooms every day. You didn't notice the new sign?")),
        s(t("告示不是我写的！我的字没这么酥……没这么舒展！", "I didn't write it! My handwriting isn't nearly so flaky... so flowing!"), t("女官，你的假条，怎么都写着「公差」？", "Administrator, why does every day you take off say “official business”?")),
        s(t("养生讲座我来！就讲「少吃多餐」！……多餐！一定要多餐！", "I'll give the lecture! “Eat little and often”! ...Often! The key is often!"), t("女官，名册借我看看，太后住哪间？", "Administrator, may I see the register? Which room is she in?")),
        s(t("太后，我推荐「闻点心」！只闻，不吃！……剩下的归我！", "Your Highness, I recommend smelling cakes! Just smelling! ...I'll see to the rest!"), t("谁贴的？订金分我……退给大家，行不行？", "Who put it up? Could you share the depos... give back the deposits?")),
      ),
      r(
        t("板着脸点数，一数到靠池塘那间就结巴", "Count the rooms with a stern face. Stammer when you get to the one by the pond."),
        s(t("一间，两间……靠、靠池塘那间，有人！没人！还没到！", "One, two, three... th-the one by the pond's taken! It's empty! She's not here yet!"), t("女官，这告示的纸，怎么跟你名册的一样？", "Administrator, why's this notice on the same paper as your register?")),
        s(t("末将就留了一间！一张床！两个枕头！……朋友怕冷！", "I only kept one room! One bed! Two pillows! ...My friend gets cold!"), t("总管，最里面那间，半夜怎么有嚼东西的声音？", "Chief, why do I hear chewing from that last room at midnight?")),
        s(t("太后要靠池塘那间？！不行！那间……闹鬼！很温柔的鬼！", "She wants the room by the pond?! She can't! It's... haunted! By a very gentle ghost!"), t("总管，今晚的养生汤，是茶还是酒？", "Chief, tonight's wellness brew, is it tea or wine?")),
        s(t("太后，末将推荐「不问」！不问隔壁住谁，睡得最香！", "Your Highness, I recommend not asking! Never ask who's next door, and you'll sleep like a baby!"), t("谁收的钱？末将也付了订金，退不退？", "Who took the money? I paid a deposit too. Do I get it back?")),
      ),
    ],
    culprit: [
      t("先指别人：「收订金这么熟练，是你吧？」你袖子里的铜钱哗啦一响。", "Point at somebody else first: “You'd know how to take a deposit!” Coins jingle in your sleeve."),
      t("一提「茶钱」，你就捂紧衣襟，往后退半步。", "Whenever tea debts come up, clutch the front of your robe and step back."),
    ],
  },

  "show-secret-sponsor": {
    roles: [
      r(
        t("凄美地说「体面告别」，手卡老是拿反", "Speak with tragic dignity: “A graceful goodbye.” Keep holding your cue card the wrong way round."),
        s(t("体面告别……「本次分手由婚恋咨询赞助」？！我的眼泪白流了？！", "A graceful goodbye... “This breakup is sponsored”?! I cried for THAT?!"), t("统筹，最后那五秒，是谁剪的？", "Producer, who cut those last five seconds?")),
        s(t("我只管哭！手卡上写着……「火锅、啤酒、毛肚」……拿反了！", "I was only there to cry! My card says... “hot pot, beer, dumplings”... wrong side!"), t("助理，账号密码，除了我还有谁知道？", "Assistant, who else has the password to my account?")),
        s(t("不许复合？！谁要复合！……那要是 TA 先发消息呢？", "No getting back together?! Who'd want to! ...But what if they text first?"), t("统筹，一周是从今天算，还是从明天算？", "Producer, does the week start today or tomorrow?")),
        s(t("（对镜头）分手是真的，眼泪是真的，广告是……别人的！", "(to camera) The breakup's real. The tears are real. The ad is... somebody else's!"), t("谁接的广告？分手……分成，有我的份吗？", "Who sold the ad? And do I get a cut? Of the breakup, I mean?")),
      ),
      r(
        t("推推眼镜：「百分之百真实！」一提倒计时就清嗓子", "Push up your glasses: “One hundred percent authentic!” Clear your throat whenever the countdown comes up."),
        s(t("百分之百真实！分手是真的，流量是真的，广告……也是真的？！", "One hundred percent authentic! The breakup, the views, the... advert?!"), t("助理，素材都在你手机里，最后一版谁传的？", "Assistant, all the files were on your phone. Who uploaded the final version?")),
        s(t("我负责内容！倒计时？那是……艺术加工！就多加了五分钟！", "I do the content! The countdown? That's... artistic licence! Only five extra minutes!"), t("主角，你哭之前，怎么先看了一眼观众人数？", "You checked the viewer count before you cried. Why?")),
        s(t("看住主角！手机收走！这七天，一个表情都不许发！", "Everybody watch them! Take their phone! Seven days! Not one emoji!"), t("主角，你们上次分手，几天就复合了？", "How many days did it take you to get back together last time?")),
        s(t("（对镜头）本声明百分之百真实！……以上内容，由本人赞助！", "(to camera) This statement is one hundred percent authentic! ...And brought to you by me!"), t("钱进了谁的账户？今晚要不要再播一场道歉？", "Whose account did it go into? Shall we do an apology stream? Tonight?")),
      ),
      r(
        t("搂着朋友义愤填膺，手机死死扣在腿上", "Keep an arm round your friend, full of outrage, with your phone pressed face down on your knee."),
        s(t("谁拿我朋友的伤心事赚钱？！……封面都那么好看了，还要广告？", "Who's making money from my friend's pain?! ...With a cover that good, who needs ads?"), t("主角，你签字的时候，看过合同吗？", "Did you actually read that contract before you signed it?")),
        s(t("我就负责递纸巾！封面？什么封面？上面没有爆炸特效！", "I only handed over tissues! The thumbnail? What thumbnail? There are no explosions on it!"), t("统筹，广告词写得这么顺，你以前干过？", "Producer, that's very slick copy. Have you done this before?")),
        s(t("你们千万别复合！我不是为了钱！……主要是为了你！", "Please don't get back together! It isn't about the money! ...It's mostly about you!"), t("主角，你手机亮了，是不是 TA？", "Your phone just lit up. Is it them?")),
        s(t("（对镜头）我永远站在朋友这边！封面……谢谢大家点进来！", "(to camera) I'll always stand by my friend! And about the thumbnail... thanks for clicking!"), t("谁拿了钱？请我们吃火锅，我就消气，行不行？", "Who's got the money? Buy us hot pot and I'll forgive you. Deal?")),
      ),
    ],
    culprit: [
      t("骂得最凶：「谁这么没良心！」手机「叮」的一声：到账了。", "Be the most outraged: “How could anyone!” Then your phone pings: payment received."),
      t("一听要退钱，你脱口而出：「快把 TA 拉黑！现在就拉黑！」", "When you hear about the refund, blurt out: “Block them! Block them right now!”"),
    ],
  },

  "family-lipstick-collar": {
    roles: [
      r(
        t("干练地翻日程，一提口红就把嘴唇抿起来", "Flip briskly through your schedule. Press your lips together whenever lipstick comes up."),
        s(t("董事长，您的领口！……夫人还有五分钟回来，日程上写着呢！", "Chairman, your collar! ...Your wife's back in five minutes! It's in the schedule!"), t("老同学，您一进门就抱他，抱了多久？", "Old classmate, you hugged him the moment you walked in. For how long?")),
        s(t("我离他一米！八年了，一直一米！……（抿嘴）我今天没涂口红！", "I was a metre away! For eight years, always a metre! ...(presses lips) I'm not wearing any!"), t("教练，您帮他拉伸，要贴那么近吗？", "Trainer, when you help him stretch, do you have to be that close?")),
        s(t("这个色号很普通！公司能报……公司楼下就有卖！", "That shade? Everybody's got it! You can expense... you can get it anywhere!"), t("教练，你的杯子上，怎么也有口红？", "Trainer, why's there lipstick on your cup too?")),
        s(t("夫人，我只管他的日程，不管他的领口！", "Ma'am, I look after his schedule. Not his collar!"), t("谁的口红？自己认领，我好写会议纪要？", "Whose lipstick is it? Can I have a name for the minutes?")),
      ),
      r(
        t("动不动秀肌肉，眼睛却像侦探一样扫来扫去", "Flex at every opportunity while your eyes sweep the room like a detective's."),
        s(t("大家深呼吸！吸……谁离开过现场？我是说，呼气！", "Everybody breathe! In... who left the scene? I mean, and out!"), t("秘书，八点十五分，你在走廊跟他说什么？", "Assistant, at eight fifteen, what were you saying to him in the hall?")),
        s(t("我在指导他切蛋糕！他八点零二进门，八点零九……我记性好！", "I was coaching him on cutting cake! He came in at 8:02, and at 8:09... I've got a good memory!"), t("老同学，你外套左边口袋，装的是什么？", "Old classmate, what's in your left coat pocket?")),
        s(t("都别碰那支口红！指纹……细菌！有细菌！用纸巾包起来！", "Nobody touch that lipstick! Fingerpr... germs! Think of the germs! Wrap it in a tissue!"), t("秘书，把你的口红拿出来比一比，敢吗？", "Assistant, take out your lipstick and let's compare. Do you dare?")),
        s(t("夫人，他这个月心率正常！……就今晚，快了三十下！", "Ma'am, his heart rate's been normal all month! ...Except tonight. It was up by thirty."), t("谁干的？我报告都写好了……训练报告！要听吗？", "Who was it? I've written my report... my fitness report! Want to hear it?")),
      ),
      r(
        t("热情过头，见谁都拍肩膀，一提钱就哈哈大笑", "Be far too warm and slap every back. Laugh out loud whenever money comes up."),
        s(t("哈哈哈！老同学，六十了还这么有魅力！……怎么没人笑？", "Ha ha ha! Sixty years old and still got it! ...Why's nobody laughing?"), t("教练，他瘦了十斤，是为谁瘦的？", "Trainer, he's lost ten pounds. Who's it for?")),
        s(t("我就抱了他一下！他答应借……答应叙旧！我太激动了！", "I only gave him one hug! He said he'd lend m... lend an ear! I was so moved!"), t("秘书，他的领带，每天都是你打的？", "Assistant, who does up his tie every morning? Is it you?")),
        s(t("嫂子回来了！嫂子真年轻！……这支口红，也挺适合您的！", "You're back! You look so young! ...And that lipstick would suit you too!"), t("秘书，你怎么往蛋糕后面躲？", "Assistant, why are you hiding behind the cake?")),
        s(t("嫂子，我跟他只有同学情！还有……一张小小的借条！", "There's nothing between us but friendship! And... one tiny little IOU!"), t("谁的口红？能不能快点认，他还要签支票呢？", "Whose is it? Could you own up before he puts his chequebook away?")),
      ),
    ],
    culprit: [
      t("抢着救场：「快拿湿纸巾！别让夫人看见！」擦得特别熟练。", "Rush to help: “Quick, a wet wipe! Before she sees!” You're suspiciously good at it."),
      t("夫人一回来，你夸得最响：「夫人真美！哪个狐狸精这么不要脸！」", "When she's back, gush loudest of all: “You look stunning! What kind of homewrecker does that?!”"),
    ],
  },

  "office-boardroom-earring": {
    roles: [
      r(
        t("八卦之前先左看右看，一提会议室就打哈欠", "Look left and right before you gossip. Yawn whenever the boardroom comes up."),
        s(t("（左看右看）「宝贝」？！这瓜太大了！……那地毯还挺软的。", "(looks left and right) “Babe”?! This is HUGE! ...That carpet's very comfy, by the way."), t("销售经理，你周末刚打的耳洞，耳环呢？", "Sales manager, you've just had your ears pierced. So where's your earring?")),
        s(t("我昨晚六点准时下班！今早七点就起……就到了！特别早！", "I left at six on the dot! And by seven this morning I was up... I was IN! Very early!"), t("程序员，加班到十二点，就你一个人？", "Developer, you were here until midnight. All by yourself?")),
        s(t("情歌？我听见了！……我是说，听说了！跑调跑到楼下！", "A love song? I heard it! ...I mean, I heard ABOUT it! So off-key you could hear it downstairs!"), t("程序员，你戴着耳机唱歌，自己听得见吗？", "Developer, when you sing with headphones on, can you hear yourself?")),
        s(t("老板，我建议给会议室加一张床……加一把锁！", "Boss, I suggest we give the boardroom a bed... a bolt! On the door!"), t("谁是「宝贝」？告诉我，我中午以前不说，行吗？", "Who's “babe”? Tell me and I won't tell a soul before lunch. All right?")),
      ),
      r(
        t("挂着耳机，能少说就少说，一看便利贴就冒汗", "Headphones round your neck, as few words as possible. Sweat whenever you see that sticky note."),
        s(t("（看便利贴）……这字，很常见。人人都有手。", "(looks at note) ...Ordinary handwriting. Everyone's got hands."), t("前台，你的枕头，怎么在会议室？", "Receptionist, why's your pillow in the boardroom?")),
        s(t("我在写代码。点了外卖。留了条：「辛苦了，宝……包子放门口」。", "I was coding. I ordered food. I left a note: “Thanks, ba... bagels by the door.”"), t("销售经理，你昨晚在里面，跟谁开视频？", "Sales manager, who were you on a video call with in there?")),
        s(t("我唱歌不跑调。……我不唱歌。我的程序，也不跑。", "I don't sing off-key. ...I don't sing. My code doesn't run either."), t("前台，你昨晚到底几点走的？", "Receptionist, what time did you really leave last night?")),
        s(t("我建议，别查门禁。系统在升级。……我升的。", "My advice: don't check the door log. It's being upgraded. ...By me."), t("是谁？我可以帮你删记录。……开玩笑的。是谁？", "Who was it? I could delete the log for you. ...Kidding. Who was it?")),
      ),
      r(
        t("口才极好，手指老摸耳垂，一提视频就换话题", "Talk like a born salesperson. Keep touching your ear, and change the subject whenever video calls come up."),
        s(t("老板，这不是危机，是机会！……（摸耳朵）耳环？我今天没戴！", "Boss, this isn't a crisis, it's an opportunity! ...(touches ear) An earring? I'm not wearing any!"), t("程序员，这个字，怎么跟你白板上写的一样？", "Developer, why does this look just like your writing on the whiteboard?")),
        s(t("我昨晚见客户！视频见的！他们问我什么时候入职……入账！", "I was with a client! On video! They asked when I could start... start delivering!"), t("前台，你的牙刷，怎么在茶水间？", "Receptionist, why's your toothbrush in the break room?")),
        s(t("比唱歌？没问题！我可是……（破音）今天嗓子不舒服！", "A singing test? No problem! I'm actually a... (voice cracks) I've got a sore throat!"), t("程序员，你哼的这首，是不是情歌？", "Developer, that tune you're humming. Is it a love song?")),
        s(t("老板，算了吧！年轻人嘛！……监控就别看了！", "Boss, let it go! They're only young! ...And let's not look at the cameras!"), t("谁丢的耳环？我认识个好律师……好首饰店，要吗？", "Who lost this? I know a very good lawy... jeweller. Want the number?")),
      ),
    ],
    culprit: [
      t("第一个举手：「老板，必须严查！」你的耳朵上，正好少一只耳环。", "Be first to raise your hand: “Boss, this must be investigated!” You happen to be missing an earring."),
      t("一说要唱歌你就咳嗽；别人一唱，你又忍不住打拍子。", "When they say sing, cough. But when somebody else sings, you can't help beating time."),
    ],
  },

  "show-final-night-texts": {
    roles: [
      r(
        t("眼神放电，声音发甜：「我最专一了。」", "Smoulder, and say in your sweetest voice: “I'm very loyal.”"),
        s(t("「我只喜欢你」？两个人都收到了？……怎么没有我的？", "“You're the only one for me”? They BOTH got it? ...Where's mine?"), t("素人嘉宾，你晚上去倒水，倒了一个小时？", "Newcomer, you went to get some water tonight. For an hour?")),
        s(t("我手机在经纪人……在茶几上！我发短信从来不打句号！", "My agent had my... A GENT had my phone! Some gent! And I never use full stops!"), t("编导，手机都在你篮子里，有没有人借走过？", "Director, all our phones are in your basket. Has anyone borrowed one?")),
        s(t("连标点都一样？！那……一定是真心的！双份真心！", "Even the punctuation?! Then... it must be true love! Twice!"), t("素人嘉宾，你怎么不敢看他们俩？", "Newcomer, why won't you look at those two?")),
        s(t("（对镜头）明天我的选择，是……等我先打个电话！", "(to camera) Tomorrow, I choose... let me just make a quick call!"), t("发短信的，你到底喜欢哪一个？", "Whoever sent them, which one do you actually like?")),
      ),
      r(
        t("紧张得一直喝水，什么都能拐到奶茶上", "Gulp water nervously, and steer every conversation round to bubble tea."),
        s(t("（喝水）我、我不知道！我打字很慢！……我的手，是摇奶茶的！", "(gulps) I-I don't know! I'm a slow typer! ...These hands were made for shaking bubble tea!"), t("人气嘉宾，「我最专一」这句话，你跟几个人说过？", "Fan favourite, how many people have you told you're loyal?")),
        s(t("我喜欢的人，像珍珠！软软的，甜甜的！大杯，少冰！", "The one I like is like a tapioca pearl! Soft! Sweet! Large, less ice!"), t("编导，这种短信，能不能在后台定时发？", "Director, can texts like that be scheduled from the back end?")),
        s(t("别吵别吵！坐下，喝点甜的！……第二杯半价！", "Don't fight! Sit down! Have something sweet! ...The second cup's half price!"), t("人气嘉宾，你怎么同时对两个人笑？", "Fan favourite, how are you smiling at both of them at once?")),
        s(t("（对镜头）明天我选……真心！地址在简介里！", "(to camera) Tomorrow I choose... true love! The address is in my bio!"), t("是谁发的？选不出来，要不要先喝杯奶茶？", "Who sent them? If you can't decide, how about a bubble tea first?")),
      ),
      r(
        t("抱着一篮子手机像抱着孩子，一提投票就咳嗽", "Hug your basket of phones like a baby. Cough whenever voting comes up."),
        s(t("一模一样的两条！一个字都没改！……这收视率，得多高啊！", "Two identical texts! Not one word changed! ...Do you know what that'll do for our ratings?!"), t("人气嘉宾，八点到九点，你说头疼，去哪儿了？", "Fan favourite, you had a headache between eight and nine. Where did you go?")),
        s(t("手机都在我这儿！投票也……咳咳！很公平！谁问投票了？", "I've got all the phones! And all the vot... ahem! It's all fair! Who said anything about votes?"), t("素人嘉宾，你怎么有两部手机？", "Newcomer, why have you got two phones?")),
        s(t("机器别停！推近一点！……二位，能不能再对质一遍？", "Keep rolling! Zoom in! ...You two, could you confront everyone again from the top?"), t("素人嘉宾，这是你今晚第几杯水了？", "Newcomer, how many glasses of water is that tonight?")),
        s(t("（对镜头）明天的结果，绝对真实！……我写的，我知道！", "(to camera) Tomorrow's result is completely real! ...I should know, I wrote it!"), t("是谁？现在承认，我多给你十分钟镜头，怎么样？", "Who was it? Own up now and I'll give you ten more minutes of screen time. How about it?")),
      ),
    ],
    culprit: [
      t("一脸无辜：「我手机被人拿走过！」可它就在你手里。", "Look innocent: “Somebody took my phone!” It's in your hand."),
      t("两位一进来，你冲左边笑一下，再冲右边笑一下，一模一样。", "When the two of them walk in, smile at one, then at the other. Exactly the same smile."),
    ],
  },

  "love-ktv-dedication": {
    roles: [
      r(
        t("拍手带气氛：「今晚嗨起来！」一提前任就猛清嗓子", "Clap and whip up the crowd: “Let's go!” Clear your throat hard whenever exes come up."),
        s(t("今晚嗨起来！……「不该爱的人」？！谁点的？这是生日，不是法庭！", "Let's go! ...“The person I shouldn't love”?! Who sent this? It's a birthday, not a trial!"), t("老同学，你对着手机笑了一晚上，跟谁呢？", "Old classmate, you've been grinning at your phone all night. Who is it?")),
        s(t("我就点了三首！生日歌，舞曲，还有……给朋友的！以前的朋友！", "I only picked three! The birthday song, a dance track, and... one for a friend! A former friend!"), t("同事，包厢是你订的，登记的名字怎么不对？", "Coworker, you booked this room. So whose name is on the form?")),
        s(t("别唱！这歌太高！太低！太……容易出事！切歌！切歌！", "Don't sing it! It's too high! It's too low! It's too... dangerous! Skip! Skip!"), t("老同学，遥控器呢？是不是被你坐着？", "Old classmate, where's the remote? Are you sitting on it?")),
        s(t("这首献给寿星！……还有楼下那辆车里的人。别问是谁。", "This one's for our birthday star! ...And whoever's in that car downstairs. Don't ask."), t("留言的那位，你喜欢的人，现在在这屋里吗？", "Whoever sent that: is the one you love in this room right now?")),
      ),
      r(
        t("对着手机傻笑，叫你的名字，要慢半拍才抬头", "Grin at your phone. Look up half a beat late whenever somebody says your name."),
        s(t("嘿嘿嘿……啊？谁爱谁？……再念一遍，我刚才没听！", "Heh heh... huh? Who loves who? ...Read it again. I wasn't listening!"), t("同事，你第一次来，怎么知道谁有对象？", "Coworker, it's your first time here. How do you know who's taken?")),
        s(t("我一首都没点！我在回消息！TA 说 TA 也……天也黑了！", "I haven't picked a single song! I've been texting! They said they like m... music! They like music!"), t("闺蜜，你点的歌还有一首没放，是给谁的？", "Bestie, there's one song of yours still waiting. Who's it for?")),
        s(t("真要唱？！快帮我录一段！……我想发给一个人看！", "They're really going to sing it?! Somebody film this! ...I want to send it to someone!"), t("同事，你怎么跟着哼？这首你会？", "Coworker, you're humming along. Do you know this one?")),
        s(t("献给……「对方正在输入」的那位。……TA 回我了！先走了！", "This is for... whoever's typing right now. ...They answered! Bye, everybody!"), t("点歌的，敢不敢当面说？要不要我教你发消息？", "Whoever sent it, would you dare say it out loud? Or shall I teach you to text?")),
      ),
      r(
        t("坐得规规矩矩，服务员一路过，你就拿菜单挡脸", "Sit very politely. Hide behind the menu whenever staff walk by."),
        s(t("我第一次来！谁都不认识！……（挡脸）这家店，也没来过！", "It's my first time! I don't know anybody! ...(hides) I've never been to this place either!"), t("闺蜜，谁的手机都能往屏幕上发吗？", "Bestie, can anyone's phone send things to that screen?")),
        s(t("我就点了一首老歌！包厢？是一位……王先生订的！我不姓王！", "I picked one old song! The booking? It's under... Mr. Wong! I'm not Mr. Wong!"), t("老同学，你说没听歌，那你哭什么？", "Old classmate, you say you weren't listening. So why are you crying?")),
        s(t("唱得真好……（服务员进来了）我去一下洗手间！翻窗户去！", "What a voice... (a waiter comes in) I'm off to the washroom! Through the window!"), t("闺蜜，你怎么一直盯着门口？", "Bestie, why do you keep looking at the door?")),
        s(t("这首献给……收银台的姐姐！下个月，我一定还！", "This one's for... the lady at the cash desk! Next month, I promise!"), t("是谁点的？能不能顺便把包厢费也付了？", "Who sent it? And could you pay for the room while you're at it?")),
      ),
    ],
    culprit: [
      t("装作无所谓：「肯定是上一拨客人留的！」可你会背整首歌词。", "Be casual: “It's probably left over from the last group!” Yet you know every word of the song."),
      t("TA 一开口唱，你的眼神就软了，小声跟着唱每一句。", "The moment they start to sing, go soft around the eyes and mouth every word."),
    ],
  },

  "family-envelope-old-flame": {
    roles: [
      r(
        t("死死抱着礼金箱，一提零钱就看表", "Hug the gift box for dear life. Check your watch whenever coins come up."),
        s(t("这么厚！「给我们本该有的人生」？！这是红包，还是情书？！", "It's so thick! It says... “For the life we should have had”?! Is this a gift or a love letter?!"), t("摄影师，你全场跑，看见谁塞的没有？", "Photographer, you've been everywhere tonight. Who put this in?")),
        s(t("我一步都没离开！就出去过三次！喂表……喂鸟！喂停车场的鸟！", "I never left this box! Only three times! To feed the meter... the magpies! In the parking lot!"), t("大学好友，他以前谈过几个，你知道吧？", "College friend, how many girlfriends did he have before this?")),
        s(t("她读到了！……就说是银行写的！银行现在很浪漫！", "She's read it! ...Let's say the bank wrote it! Banks are very romantic these days!"), t("大学好友，快上台致辞，说什么都行，好不好？", "College friend, get up there and make your speech! Say anything! Will you?")),
        s(t("祝新人长长久久！礼金一分不少！……整数，一分不少！", "A long and happy life to you both! Every dollar's here! ...Every whole dollar!"), t("谁写的？能不能顺便给我换点零钱？", "Who wrote this? And could you possibly break a twenty?")),
      ),
      r(
        t("不停按快门，镜头老往某一桌飘", "Keep clicking. Your lens keeps drifting to one particular table."),
        s(t("（咔嚓）这个表情好！别动！……谁写的？我在三号桌……没拍到！", "(click) Hold that face! ...Who wrote it? I was at table three... I didn't get it!"), t("收礼金的，你去看的时候，箱子就开着吧？", "Gift-box keeper, wasn't the box already open when you looked?")),
        s(t("我拍了八百张！新人……有二十张！三号桌的光线特别好！", "I took eight hundred photos! The happy couple are in... twenty! The light at table three is gorgeous!"), t("大学好友，你刚才在餐巾上写什么？", "College friend, what were you writing on that napkin?")),
        s(t("新娘别皱眉！看镜头！想想蜜月！……别想是谁付的！", "Don't frown, beautiful! Look at the camera! Think of the honeymoon! ...Not of who's paying!"), t("收礼金的，再翻翻，还有没有这种红包？", "Gift-box keeper, are there any more like that in there?")),
        s(t("祝新人天天像今天一样好看！……三号桌那位，散场别走！", "May you always look this good! ...And you at table three, please don't leave yet!"), t("写信的那位，要不要我给你拍一张？", "Whoever wrote it, shall I take your picture?")),
      ),
      r(
        t("攥着餐巾纸念念有词，一叫你就吓一跳", "Clutch a napkin and mutter to yourself. Jump whenever anyone says your name."),
        s(t("不是我写的！我写的是……（看餐巾）「大家晚上好」！就这一句！", "I didn't write that! All I've written is... (checks napkin) “Good evening, everyone”! That's all!"), t("摄影师，你的镜头，怎么老对着三号桌？", "Photographer, why's your lens always on table three?")),
        s(t("我在洗手间背稿子！他大学那三年……没什么好说的！真没什么！", "I was in the washroom, rehearsing! His college years? Nothing to tell! Absolutely nothing!"), t("收礼金的，像女生的字，你看见她的脸了吗？", "Gift-box keeper, that looks like a woman's writing. Did you see her face?")),
        s(t("（跳上台）各位！他对新娘是真心的！这次……每次都是！", "(jumps on stage) Everyone! He truly loves her! This time... every time! All the time!"), t("摄影师，快放那段童年视频，行不行？", "Photographer, quick, play the baby video! Will you?")),
        s(t("（展开餐巾）祝你们……这儿擦过嘴，看不清了。幸福！", "(unfolds napkin) I wish you both... I wiped my mouth on this bit. Happiness!"), t("谁写的？文笔这么好，能不能帮我也写两句？", "Who wrote it? You're good. Could you do my speech too?")),
      ),
    ],
    culprit: [
      t("比谁都用力鼓掌：「写得真好！我都想哭了！」说着说着真哭了。", "Clap harder than anyone: “How beautiful! I could cry!” And then you do."),
      t("新娘一读那行字，你冲上去圆场：「他心里只有你！我最清楚！」", "When the bride reads it, rush in: “You're the only one for him! I should know!”"),
    ],
  },

  "office-secret-santa-mugs": {
    roles: [
      r(
        t("风风火火，死死抱着自己的包，谁都不许碰", "Be brisk and busy, and don't let anyone near your bag."),
        s(t("「我们」？！礼物是我采购的，可我买的是台历！我发誓！", "“US”?! I did the shopping, and what I bought was a calendar! I swear! A calendar!"), t("老员工，卡片上的字，怎么那么像你的？", "Veteran, why does the writing on that card look just like yours?")),
        s(t("每份都是我亲手包的！这种杯子我见过！……在店里！在店里！", "I wrapped every gift myself! I have seen those mugs before! ...In the shop! In the SHOP!"), t("新来的，你上礼拜问我老板喜欢什么颜色，干什么？", "New hire, last week you asked me the boss's favourite colour. Why?")),
        s(t("「我们」就是我们部门！一个杯子给老板，一个给……打印机！", "US is... all of us! One mug's for the boss, and one's for... the printer!"), t("新来的，快切蛋糕，挡一挡，行吗？", "New hire, quick, cut the cake! Get in front of it! Will you?")),
        s(t("这份礼物的意思是：爱公司！爱到……用同一个杯子！", "What this gift means is: we love this company! So much that... we share a mug!"), t("谁送的？要不要报销？", "Who gave this? And do you want to expense it?")),
      ),
      r(
        t("拘谨得手脚没处放，隔一会儿看一次时间", "Be so stiff you don't know what to do with your arms. Keep checking the time."),
        s(t("我才来两个礼拜！老板姓什么，我都刚记住！", "I've only been here two weeks! I've only just learned what the boss is called!"), t("行政，你的包里，怎么也有这种包装纸？", "Admin, why's there some of that wrapping paper in your bag?")),
        s(t("我放下礼物就走了！去面……去吃面！吃了一下午！", "I dropped off my gift and left! For an interv... an interesting lunch! It took all afternoon!"), t("老员工，你替人写过卡片，是替谁写的？", "Veteran, you write cards for people. Who did you write this one for?")),
        s(t("您好！「我们」是……一个牌子！国外的！特别有名！", "Hello! “US” is... America! They're from America! They're very famous!"), t("行政，要不我们摔碎一个？", "Admin, what if we broke one of them?")),
        s(t("这份礼物的意思是：欢迎新人！……谢谢！我会想大家的！", "What this gift means is: welcome! ...Thank you, everyone! I'll miss you!"), t("谁送的？我不说，反正我也待不……也记不住，行吗？", "Who gave it? I won't tell. I won't even be h... hard on you. All right?")),
      ),
      r(
        t("慢条斯理地摆老资格，一看卡片就皱眉苦想", "Speak slowly, like someone who's seen it all. Frown hard whenever you look at that card."),
        s(t("十年了，送什么的我都见过。……这张卡片，怎么那么眼熟？", "Ten years. I've seen every kind of gift. ...Why does that card look so familiar?"), t("新来的，你放礼物的时候，脸红什么？", "New hire, you went red when you put your gift on the table. Why?")),
        s(t("我是替人写过一张！替谁？……（苦想）是个人！肯定是个人！", "I did write one for somebody! Who? ...(thinks hard) It was a person! Definitely a person!"), t("行政，你抱着包干什么？里面有什么？", "Admin, you've been hugging that bag all day. What's in it?")),
        s(t("您别误会！这对杯子，十年前就有了！……我越说越糟，是吧？", "Don't get the wrong idea! They've had those mugs for ten years! ...That's worse, isn't it?"), t("新来的，你笑一笑，自然一点，行不行？", "New hire, could you smile? Naturally?")),
        s(t("这份礼物的意思是：别找记性差的人，替你写卡片！", "What this gift means is: never ask someone with a bad memory to write your card!"), t("我想起来了！让我写卡片的，就是……你？", "It's coming back to me! The one who asked me was... you?")),
      ),
    ],
    culprit: [
      t("笑得最响：「哈哈哈，搞笑礼物嘛！」笑完眼圈红了。", "Laugh the loudest: “Ha ha ha! It's a joke gift!” When you stop, your eyes are red."),
      t("TA 一拿起杯子，你伸手去接：「小心，那只是我的……我来洗！」", "When the spouse picks up a mug, reach for it: “Careful, that one's mi... my turn to wash up!”"),
    ],
  },

  "show-couple-account-single": {
    roles: [
      r(
        t("派头十足：「密码只有我有！」一提合同就打岔", "Be very important: “Only I have the password!” Change the subject whenever contracts come up."),
        s(t("「想认识新朋友」？！密码只有我有！……所以是密码自己发的！", "“Looking for someone new”?! Only I have the password! ...So the password must have done it!"), t("剪辑师，后台电脑一直是你在用，你点过「发布」没有？", "Editor, you've been on that computer all day. Did you click Post?")),
        s(t("我今天没登录过！我在谈合……谈合作！给他们两个人谈的！", "I haven't logged in all day! I've been negotiating a contr... a collab! For BOTH of them!"), t("造型师，你的手老背在后面，手上有什么？", "Stylist, why do you keep your hands behind your back?")),
        s(t("是 TA？！……别点开！这个人，我们合同里写着呢！", "It's THEM?! ...Don't open it! There's a clause in our contract about that person!"), t("造型师，前面还在直播，你去挡一下镜头，行不行？", "Stylist, they're still live out there. Can you go and stand in front of the camera?")),
        s(t("声明这样写：「我们很恩爱，是账号单身。」发！", "Here's the statement: “We're very much in love. It's the account that's single.” Post it!"), t("谁发的？你想认识新朋友，用自己的号不行吗？", "Who posted it? If you want to meet someone, couldn't you use your own account?")),
      ),
      r(
        t("死死护着自己的手机，问什么都说「那是备份」", "Guard your phone with your life. Whatever anyone asks: “That's just a backup.”"),
        s(t("我没碰！我在剪视频！……快看，点赞比结婚那条还多！", "I didn't touch it! I was editing! ...Look, it's got more likes than their wedding video!"), t("经纪人，密码不就是他们的纪念日吗？", "Manager, isn't the password just their anniversary?")),
        s(t("我的手机不能看！里面全是……素材！备份！高清的备份！", "You can't look at my phone! It's all... footage! Backups! High-definition backups!"), t("经纪人，你在走廊说「一个人也能火」，说的是谁？", "Manager, I heard you in the hall saying “bigger on their own”. Who would be?")),
        s(t("快截图！……不是！快删掉！先截图，再删掉！", "Take a screenshot! ...I mean, delete it! Screenshot first, THEN delete it!"), t("造型师，这个头像你认识，对不对？", "Stylist, you know that profile picture, don't you?")),
        s(t("声明我来写：「刚才是彩排。」……彩排什么？彩排分手！不对！", "I'll write it: “That was a rehearsal.” ...For what? For a breakup! No, wait!"), t("你跟谁聊得这么上头？要不要我帮你备份？", "Who have you been chatting to like that? Want me to back it up for you?")),
      ),
      r(
        t("大大咧咧，就是一直把手藏在背后", "Be breezy about everything, except that you never show anyone your hands."),
        s(t("我哪记得住密码！我连自己生日都记不住！（藏手）洗手？不洗！", "Me, remember a password? I can't remember my own birthday! (hides hands) Wash them? No!"), t("剪辑师，你的手机，怎么一直在震？", "Editor, why does your phone keep buzzing?")),
        s(t("我今天就画了两张脸！……外加自己的手！手也要美嘛！", "All I did today was two faces! ...And my own hand! Hands deserve to look nice too!"), t("经纪人，你包里那份合同，怎么只写了一个名字？", "Manager, that contract in your bag. Why's there only one name on it?")),
        s(t("天哪，是 TA！……上个月还找我剪过头发呢！", "Oh my god, it's THEM! ...I did their hair last month!"), t("剪辑师，你脸红什么？", "Editor, why have you gone red?")),
        s(t("声明就写「手滑」！……手滑的人，要多涂护手霜！", "Just say “My finger slipped”! ...And that's why you should moisturize!"), t("谁想认识新朋友？我认识好几个，要介绍吗？", "Who's looking for someone new? I know a few people. Shall I set you up?")),
      ),
    ],
    culprit: [
      t("拍桌子：「账号被盗了！」可你手机上，正开着那个对话框。", "Slap the desk: “We've been hacked!” That very chat is open on your phone."),
      t("那条私信一弹出来，你扑过去关屏幕：「是病毒！别点！」", "When that message pops up, dive for the screen: “It's a virus! Don't open it!”"),
    ],
  },

  "palace-portrait-mole": {
    roles: [
      r(
        t("笑得甜甜的，一提画像就摸自己的脸", "Smile sweetly. Touch your own cheek whenever the portraits come up."),
        s(t("呀！姐姐脸上多了好大一颗痣！真可惜！（捂嘴）真的可惜！", "Oh! My, what a big mole! What a shame! (covers mouth) A real shame!"), t("画师，您收笔的时候，是不是多滴了一滴？", "Painter, could a drop have fallen while you were putting away your brushes?")),
        s(t("我昨晚没进过那间屋子！银子？那是……给画师买颜料的！", "I never went in there! The silver? That was... for the painter! For paints!"), t("姑姑，钥匙只有您有，您昨晚睡得好吗？", "Head maid, you've got the only key. Did you sleep well last night?")),
        s(t("我也要点？！……轻一点！点小一点！点瘦一点！", "I need one too?! ...Gently! A small one! A slim one!"), t("画师，我这颗，能不能点在耳朵后面？", "Painter, could mine go behind my ear?")),
        s(t("皇上，我这颗痣是天生的！……昨晚刚天生的！", "Your Majesty, I was born with this mole! ...Late last night!"), t("谁点的？姐姐现在是红人了，要不要去领赏？", "Who did it? She's the favourite now. Would you like to claim the credit?")),
      ),
      r(
        t("潇洒地挥笔，一提「眼睛」就慌", "Wave your brush with a flourish. Panic whenever anyone mentions eyes."),
        s(t("我的杰作！谁敢在我的画上动笔？！……这一点，还挺圆。", "My masterpiece! Who dares touch my work?! ...It's a nice round one, though."), t("姑姑，画像交到您手上的时候，有痣吗？", "Head maid, did it have a mole when I handed it over?")),
        s(t("昨晚我在画……眼睛？我不画眼睛！我是说，晚上不画！", "Last night I was painting... eyes? I don't do eyes! I mean, not at night!"), t("秀女，你的袖口，怎么有一点墨？", "My lady, is that a spot of ink on your sleeve?")),
        s(t("一晚上二十张？！痣我会！圆的我都会！……别让我改眼睛就行！", "Twenty in one night?! I can do moles! I'm good at round things! ...Just don't ask me to fix the eyes!"), t("姑姑，点多大，有没有个标准？", "Head maid, is there an official size?")),
        s(t("皇上，这颗痣，比眼睛还传神！……眼睛不是我画的！", "Your Majesty, this mole says more than the eyes! ...I didn't do the eyes!"), t("谁动了我的笔？手法不错，要不要当我徒弟？", "Who took my brush? That's good work. Would you like to be my apprentice?")),
      ),
      r(
        t("板着脸训话，手一直摸着腰上的钥匙", "Lecture everyone with a face like stone, one hand always on the keys at your waist."),
        s(t("都站好！今晚就要呈给皇上！这颗痣，是谁给的胆子？！", "Stand up straight! These go to His Majesty tonight! Who had the nerve?!"), t("秀女，你昨晚说去看月亮，昨晚有月亮吗？", "Candidate, you said you were out looking at the moon. What moon?")),
        s(t("钥匙没离开过我的腰！我就是出去……送了几封家书！", "These keys never left my waist! I only went out to... deliver a few letters home!"), t("画师，画上的眼睛，怎么像你徒弟画的？", "Painter, why do those eyes look like your apprentice's work?")),
        s(t("排队点痣！一人一颗！……这消息先别传出去，我来传！", "Line up! One mole each! ...And nobody write home about it. That's my job!"), t("秀女，你家里要是问起来，出多少……我怎么说？", "Candidate, if your family asks, how much will they pay... how much shall I say?")),
        s(t("皇上，这一批都有福气！……哪家福气最多，我这儿有名单！", "Your Majesty, they're all lucky girls! ...And I've got a list of the luckiest families!"), t("谁点的？告诉我，我保证不卖……不外传，行吗？", "Who did it? Tell me. I'd never sell... tell a soul. All right?")),
      ),
    ],
    culprit: [
      t("夸得最起劲：「姐姐这么美，十颗痣都挡不住！」", "Praise her loudest: “She's so lovely, ten moles couldn't hide it!”"),
      t("皇上一说有福气，你的笑僵在脸上，慢半拍才鼓掌。", "When the emperor calls it lucky, your smile freezes. Start clapping a moment too late."),
    ],
  },

  "solo-ex-wedding-toast": {
    roles: [
      r(
        t("风度翩翩，语速很慢，左手老是摸西装内袋", "Be smooth and unhurried. Your left hand keeps going to your inside pocket."),
        s(t("（举杯）我跟新娘是老朋友！……五年的老朋友！", "(raises glass) The bride and I are old friends! ...Very old! Five years!"), t("各位都吃好了吗？我能不能多说两句？", "Has everyone had enough to eat? May I say a few extra words?")),
        s(t("有一年冬天，她在雪地里等了我三个小时。……我一直没忘。", "One winter, she waited for me in the snow for three hours. ...I've never forgotten it."), t("新娘，你还记得那天，我说了什么吗？", "Do you remember what I said to you that night?")),
        s(t("新郎，你先说？……不不不，我先！我憋了三年了！", "You first? ...No, no, me first! I've been holding this in for three years!"), t("新郎，你想说的，跟我想说的，是一件事吗？", "Is yours about the same thing as mine?")),
        s(t("（举杯）祝你们幸福！……要是不幸福，我的号码没换！", "(raises glass) Be happy! ...And if you're not, my number hasn't changed!"), t("司仪，「有没有人反对」那一段，已经过了吗？", "The bit where they ask if anyone objects. Have we done that already?")),
      ),
    ],
    culprit: [
      t("说一次「有些话现在不说就来不及了」，再深情地看新娘三秒钟。", "Say “If I don't say this now, I never will” once. Then gaze at the bride for three seconds."),
      t("时不时冲伴娘笑一下，让人以为你是冲她来的。", "Smile at the maid of honour now and then, so they think it's her you came for."),
    ],
  },

  "solo-dating-show": {
    roles: [
      r(
        t("自信爆棚，每说完一句就撩一下头发，摆个造型", "Total confidence. Flick your hair and strike a pose after every line."),
        s(t("大家好！有房，有车，爱做饭！就差一个……吃饭的人！", "Hello, everyone! I've got a home, a car, and I love to cook! All I need is... someone to eat it!"), t("灯都亮着，太好了！谁想先问我？", "All your lights are still on! Wonderful! Who's got the first question?")),
        s(t("我做饭，习惯做两人份！……（按掉手机）推销的！又是推销的！", "I always cook for two! ...(silences phone) Telemarketers! Again!"), t("你问我上一段感情？它……还没完全过去，可以吗？", "My last relationship? It isn't quite... behind me yet. Is that all right?")),
        s(t("找另一半？！打错了吧！……有没有说，今晚吃什么？", "Looking for their other half?! Wrong number! ...Did they say what's for dinner?"), t("主持人，能不能先挂了，再继续？", "Host, could you hang up before we go on?")),
        s(t("（伸手）我选你！明晚见！……不过九点以前，我得回家！", "(holds out hand) I choose you! See you tomorrow night! ...I have to be home by nine!"), t("有没有一盏灯，愿意为我留到九点？", "Would one of you leave your light on for me? Until nine?")),
      ),
    ],
    culprit: [
      t("下意识摸两次左手无名指；手机一响，就慌忙按掉。", "Touch your left ring finger twice without thinking. Silence your phone in a panic."),
      t("盯着台下同一个人看好几次，让人以为你是来找前任的。", "Keep gazing at the same person in the audience, so they think you've come for your ex."),
    ],
  },

  "love-reunion-letter": {
    roles: [
      r(
        t("还像当年一样拍手：「安静！」什么都要管", "Clap your hands like it's still senior year: “Quiet!” Take charge of everything."),
        s(t("安静！我念了！「我喜欢你三年了……」谁写的？举手！", "Quiet! I'm reading! “I've liked you for three years...” Who wrote this? Hands up!"), t("校草，毕业那天你喷了半瓶香水，去哪儿了？", "Heartthrob, on graduation day you used half a bottle of cologne. Where were you going?")),
        s(t("那天我在封胶囊！一封都没看！……错别字真多，我听说的！", "I was sealing the capsule! I never read a single one! ...Terrible spelling, or so I heard!"), t("学霸，最后一科你提前交卷，干什么去了？", "Top student, you handed in your last exam early. Where did you go?")),
        s(t("笔迹对得上！……「等」字当年写错了，还是我给改的！", "The handwriting matches! ...“Graduation” was spelled wrong! I'm the one who fixed it!"), t("文艺委员，签到的时候，你怎么用左手写？", "Arts rep, why did you sign in with your left hand?")),
        s(t("当年我管全班的纪律，就是管不住……看你的那一眼。", "I kept the whole class in line. The only thing I couldn't control was... looking at you."), t("谁写的？今天不扣分，敢不敢承认？", "Who wrote it? You won't lose any marks today. Do you dare own up?")),
      ),
      r(
        t("不停拨刘海：「当年没办法，太受欢迎。」可刘海没剩几根", "Keep fixing your hair: “What could I do? I was so popular.” There isn't much hair left."),
        s(t("唉，又是写给我的。当年一个礼拜三十封……怎么没写我名字？", "Sigh. Another one for me. I used to get thirty a week... why doesn't it have my name on it?"), t("文艺委员，你写过歌词，这句像不像你的？", "Arts rep, you used to write lyrics. Doesn't this sound like yours?")),
        s(t("那天我是去了操场！可我等的是……公交车！操场没有公交车？", "I WAS on the field that day! But I was waiting for... the bus! Buses don't stop on fields?"), t("班长，胶囊是你锁的，信有没有少过？", "Class president, you locked that capsule. Did any letters go missing?")),
        s(t("不是我的字！我当年只练过签名！……给粉丝签的！", "That's not my writing! I only ever practised my autograph! ...For the fans!"), t("学霸，你怎么把签到表翻过去了？", "Top student, why did you turn the sign-in sheet over?")),
        s(t("当年有一个人，从来没看过我一眼。……我等的就是她。", "There was one person who never once looked at me. ...That's who I was waiting for."), t("是谁？二十年了，我请你吃顿饭，好不好？", "Who was it? After twenty years, may I buy you dinner?")),
      ),
      r(
        t("一本正经推眼镜，一提「情书」耳朵就红", "Push up your glasses and lecture. Your ears go red whenever love letters come up."),
        s(t("从统计上看，全班四十个人都有嫌疑！除了……没有除了！", "Statistically, everyone in a class of forty is a suspect! Except... no. No exceptions!"), t("班长，你念信的时候，怎么有一句是背出来的？", "Class president, you recited one of those lines without looking. How come?")),
        s(t("那天我在图书馆！写……写论文！三封……三篇论文！", "I was in the library that day! Writing three lett... three essays!"), t("校草，你收过那么多，这封你见过吗？", "Heartthrob, you got so many. Have you seen this one before?")),
        s(t("笔迹鉴定要用专业仪器！先别比！……墨水也别闻！", "Handwriting needs proper equipment! Don't compare anything yet! ...And don't sniff the ink!"), t("文艺委员，你的眼圈怎么红了？", "Arts rep, why are your eyes red?")),
        s(t("我解过一千道题，只有一道没敢写答案：你。", "I've solved a thousand problems. There was only one I never dared to answer. You."), t("是谁写的？结构很完整，能不能讲讲思路？", "Who wrote it? It's beautifully structured. Could you talk me through it?")),
      ),
      r(
        t("温柔地笑，隔一会儿就偷看一眼手机", "Smile gently, and sneak a look at your phone every few seconds."),
        s(t("「在操场等你」，写得真好。现在的人，等外卖都等不了。", "“I'll wait for you on the field.” How lovely. These days people can't even wait for a pizza."), t("学霸，你借我的书里，怎么夹着半张信纸？", "Top student, that book you lent me had half a letter in it. Whose was it?")),
        s(t("那天我在台上唱歌！唱完就回家了！跟今晚一样，马上就回家！", "I was singing on stage that day! Then I went straight home! Just like tonight! Straight home!"), t("校草，我唱歌的时候，你怎么不在台下？", "Heartthrob, when I sang that day, you weren't in the audience. Where were you?")),
        s(t("字很像？别拍照！也别发群里！我老公……我不上相！", "It looks similar? No photos! Don't post it! My husb... I never look good in photos!"), t("班长，签到能不能用笔名？", "Class president, can we sign in under a pen name?")),
        s(t("那天我唱的最后一首，不是唱给全校的。……是唱给一个人的。", "That last song I sang wasn't for the whole school. ...It was for one person."), t("写信的人，那天晚上，你等到几点？", "Whoever wrote it, how late did you wait that night?")),
      ),
      r(
        t("大嗓门，见人就拍背，一提「操场」就不说话了", "Be loud and slap everyone on the back. Go silent whenever “the field” comes up."),
        s(t("哈哈哈！谁这么浪漫！约在……约在那个地方！", "Ha ha ha! Who's the romantic? Meeting on the fie... at that place!"), t("校草，那天晚上你蹲在球门后面，干什么呢？", "Heartthrob, why were you crouching behind the goal that night?")),
        s(t("我那天在捡球！捡了一封……一个！一个球！", "I was picking up balls that day! I found a lett... a lot! A lot of balls!"), t("班长，要是有人没收到信，怎么办？", "Class president, what if somebody never got their letter?")),
        s(t("背面还有字？！我当年怎么没看见……我是说，真细心！", "There's writing on the BACK?! I never noticed... I mean, how thoughtful!"), t("学霸，信被人扔了，算不算送到了？", "Top student, if a letter gets thrown away, does it count as delivered?")),
        s(t("当年我跑得最快，就是没敢跑到你面前。……还有，对不起。", "I was the fastest in the school, and I never dared run up to you. ...Also, I'm sorry."), t("是谁写的？我欠你一封信，能不能再写一遍？", "Who wrote it? I owe you a letter. Would you write it again?")),
      ),
      r(
        t("端着保温杯踱步，笑眯眯的，话只说一半", "Stroll about with your thermos, smiling, and only ever finish half a sentence."),
        s(t("都坐好。这封信嘛……当年谁上课传纸条，我都记着呢。", "Sit down, everyone. This letter... well. I remember exactly who used to pass notes."), t("体育委员，你怎么一听「操场」就低头？", "Sports captain, why do you look down every time someone says “field”?")),
        s(t("胶囊是我埋的。一共四十一封。……你们班，四十个人。", "I buried that capsule. Forty-one letters. ...There were forty of you."), t("学霸，你那三封，后来怎么没交？", "Top student, what happened to those three of yours? You never handed them in.")),
        s(t("你们的字我最熟，改了三年作业。……让 TA 自己说吧。", "I know everyone's writing. Three years of homework. ...But I'd rather they said it themselves."), t("班长，那个错字，是你偷偷改的吧？", "Class president, it was you who fixed that spelling mistake, wasn't it?")),
        s(t("我当年也写了一封，写给你们所有人：慢点长大。", "I wrote one too, you know. To all of you. It said: don't grow up too fast."), t("写信的同学，站起来，让我看看你，好不好？", "Whoever wrote it, will you stand up? I'd just like to see you.")),
      ),
    ],
    culprit: [
      t("有人念信，你就跟着笑：「太肉麻了！」可每次都笑慢半拍。", "Laugh along whenever someone reads it: “So cheesy!” But always half a beat late."),
      t("比笔迹的时候，你换一只手签名，签得歪歪扭扭。", "When they compare handwriting, sign with your other hand. It's a mess."),
    ],
  },

  "cn-family-chat-photo": {
    roles: [
      r(
        t("举着手机像开大会，句句「我跟你们说」", "Hold your phone up like a chairwoman and start every line with “Let me tell you...”"),
        s(t("我跟你们说，这个群我管了八年！头一回有人敢撤回！", "Let me tell you, I've run this group chat for eight years! Nobody has EVER deleted a message!"), t("表哥，你低着头，在手机上删什么呢？", "Wei, what are you deleting down there?")),
        s(t("我跟你们说，昨晚八点我在订蛋糕！三层的！……吃起来像三层的！", "Let me tell you, at eight I was ordering the cake! Three tiers! ...It'll taste like three!"), t("表哥，昨晚群里的红包，奶奶一个都没抢到，谁抢的？", "Wei, there were red packets in the chat last night and Grandma didn't get one. Who did?")),
        s(t("不是奶奶？！我跟你们说……（小声）爷爷这生日，还过吗？", "It isn't Grandma?! Let me tell you... (whispers) is the party still on?"), t("表哥，家里的旧相册，上礼拜是谁搬出来的？", "Wei, who got the old albums out last week?")),
        s(t("祝爷爷福如东海！蛋糕矮了一点，心意很高！", "Happy eightieth, Grandpa! The cake's a little short, but the love's sky high!"), t("谁发的？现在承认，我就不踢你出群，行不行？", "Who posted it? Own up now and I won't kick you out of the group. Deal?")),
      ),
      r(
        t("语速飞快装专家，一被追问就低头猛划手机", "Talk fast like a tech expert. Scroll furiously whenever you're questioned."),
        s(t("撤回了就没证据！……我是说，要讲科学，别冤枉人！", "It's deleted, so there's no proof! ...I mean, let's be scientific! Nobody's guilty yet!"), t("大姑，你天天发早安图，是不是选错相册了？", "Auntie, you post a good-morning picture every day. Did you open the wrong album?")),
        s(t("昨晚八点我在帮奶奶抢红包！都抢到了！都在……很安全的地方！", "At eight I was catching red packets for Grandma! I got them all! They're... somewhere very safe!"), t("大姑，你这手机是新的吧？哪来的钱？", "Auntie, isn't that phone new? Where did the money come from?")),
        s(t("不是奶奶？！那「初恋」是……爷爷，您先别说话！", "Not Grandma?! Then the “first love” is... Grandpa, don't say a word!"), t("大姑，照片上的人，你真的不认识？", "Auntie, do you really not recognize her?")),
        s(t("祝爷爷寿比南山！我给您发了个红包！这次……真的发了！", "Happy eightieth, Grandpa! I've sent you a red packet! For real... this time!"), t("是谁发的？撤回的我也能找回来，你怕不怕？", "Who posted it? I can recover deleted messages, you know. Are you scared?")),
      ),
      r(
        t("抱着作业本，什么都要记，什么都要问「为什么」", "Hug your homework book, write down everything, and keep asking “Why?”"),
        s(t("等一下！「初恋」怎么写？我要写进我的家族史作业！", "Wait! How do you spell “first love”? This is going in my family history project!"), t("大姑，你发了个吃惊的表情，又删了，为什么？", "Auntie, you posted a shocked face and then deleted it. Why?")),
        s(t("昨晚八点我在写作业！全是真的！爷爷会飞……会武功，也是真的！", "At eight I was doing my homework! It's all true! Even the bit where Grandpa can fl... fight! Kung fu!"), t("表哥，手机充着电，为什么也能发照片？", "Wei, can a phone post pictures while it's charging?")),
        s(t("不是奶奶？那她会不会武功？！……我的作业还差一个女主角！", "It isn't Grandma? Does she know kung fu?! ...My project needs a heroine!"), t("大姑，爷爷刚才为什么咳嗽？", "Auntie, why did Grandpa just start coughing?")),
        s(t("爷爷生日快乐！在我的作业里，您永远天下第一！", "Happy birthday, Grandpa! In my homework, you'll always be the greatest in the world!"), t("是谁发的？我的作业还缺一个坏人，是你吗？", "Who posted it? My project needs a villain. Is it you?")),
      ),
    ],
    culprit: [
      t("拍着胸口：「我手机昨晚一直在充电！」低头一看：只剩百分之一的电。", "Hand on heart: “My phone was charging all night!” Then look at it: the battery's at one percent."),
      t("你脱口而出：「不可能，明明是从我们家相册里……」赶紧捂嘴。", "Blurt out: “That can't be! It was in OUR album...” Then clap a hand over your mouth."),
    ],
  },

  "cn-singles-day-parcels": {
    roles: [
      r(
        t("拿着小本子记账，念一个快递，叹一口气", "Write every parcel down in your little book, with a sigh for each."),
        s(t("十七个！从门口堆到鞋柜！我们家是快递站吗？！", "Seventeen! From the door to the shoe rack! What is this, a post office?!"), t("妈妈，收件人全是你，你说一个都没买？", "Mom, every one of these has your name on it, and you didn't buy any?")),
        s(t("（拆箱）十盒面膜，不是我的！……阳台的拖把，也别去看！", "(opens one) Ten boxes of face masks. Not mine! ...And stay away from the mop on the balcony!"), t("女儿，这箱零食，怎么写着你的宿舍？", "Daughter, why does this box of snacks have your dorm room number on it?")),
        s(t("货到付款？！我的渔……我的预算里没有这一笔！", "Cash on delivery?! There goes my fishing... my finishing touch to the budget!"), t("妈妈，这么大的箱子，你怎么笑了？", "Mom, that's an enormous box. Why are you smiling?")),
        s(t("我保证，明年一分钱都不花！钓……掉头发也不花！", "I promise: not one cent next year! Not even at the fish... the official sales!"), t("是谁买的？十五个，你想让我记到哪一年？", "Who bought them? Fifteen! How long do you expect me to go on writing?")),
      ),
      r(
        t("头也不抬地刷手机，什么都说是「同学送的」", "Never look up from your phone. Everything's “a present from a classmate”."),
        s(t("别看我！我刚放假回来！……那个小的轻点，同学送的！", "Don't look at me! I only just got home! ...Careful with that little one. It's from a classmate!"), t("爸爸，那根长长的纸筒，怎么直接送去阳台了？", "Dad, why did that long cardboard tube go straight to the balcony?")),
        s(t("（拆箱）羊毛护膝？不是我的！我那个半价的……我没有！", "(opens one) Woolly knee warmers? Not mine! Mine was half pri... mine's not here!"), t("妈妈，你上礼拜拿尺子量客厅，量什么呢？", "Mom, last week you were measuring the living room. What for?")),
        s(t("货到付款？我是学生！我只有学生证！能打折吗？", "Cash on delivery? I'm a student! All I've got is my student card! Is there a discount?"), t("爸爸，你不是管钱的吗，怎么往后退？", "Dad, you're in charge of the money. Why are you backing away?")),
        s(t("我保证明年不买了！（看手机）……等等，下礼拜是黑五？", "I promise, never again! (looks at phone) ...Wait, is it Black Friday next week?"), t("谁一晚上下了十五单？能不能教教我？", "Who managed fifteen orders in one night? Could you teach me?")),
      ),
      r(
        t("拆一个叹一口气，反复说：「我连怎么付款都不会！」", "Sigh at every box and keep saying: “I don't even know where the Pay button is!”"),
        s(t("冤枉啊！我连怎么付款都不会！十七个，我一个都没买！", "I'm innocent! I don't even know where the Pay button is! I didn't buy a single one!"), t("女儿，你上礼拜拿我手机，说是帮我清理一下？", "Daughter, you borrowed my phone last week to “tidy it up”. What did you do?")),
        s(t("（拆箱）宠物香波？我们家没有狗啊！大件还没到呢……我瞎说的！", "(opens one) Dog shampoo? We don't have a dog! And the big one's still coming... ignore me!"), t("爸爸，你最近怎么老抢着拖地？", "Dad, why have you been so keen to mop the floor lately?")),
        s(t("这么大一箱？哎呀，会不会是我抽奖……会不会送错了？", "Such a big box? Goodness, maybe I won a raff... maybe it's the wrong address!"), t("女儿，你说这个，能不能先坐一坐，再退？", "Daughter, you know about returns. Can we sit in it first and then send it back?")),
        s(t("我保证，明年我只看不买！……抽奖不算吧？", "I promise: next year I'll only look! ...Raffles don't count, do they?"), t("是谁用了我的账号？积分是不是也归你了？", "Who's been using my account? And who's got my points?")),
      ),
      r(
        t("围着快递转圈，手痒想拆，又假装不感兴趣", "Circle the boxes, dying to open one, and pretend you're not interested."),
        s(t("哎哟，跟小山似的！……那个扁扁的轻一点，怕摔！", "Goodness, what a mountain! ...Careful with the flat one. It's delicate!"), t("孙女，手机上写着「已签收」，是谁签的？", "Granddaughter, your phone says “signed for”. Who signed?"), 1),
        s(t("（拆箱）洗碗布！实用！不像有些舞鞋，亮晶晶的……我听说的！", "(opens one) Dishcloths! Sensible! Not like those sparkly dancing shoes... or so I hear!"), t("儿媳，你昨晚在手机上转转盘，中了什么？", "My dear, you were spinning a prize wheel on your phone last night. What did you win?"), 2),
        s(t("还要付钱？我那双付过……我们家的，都付过了吧？", "We have to pay? But I've already paid for mi... haven't we paid for everything?"), t("儿子，阳台上那根杆子，卖了够不够付？", "Son, if you sold that rod on the balcony, would it cover this?"), 0),
        s(t("我也保证，明年不买了！（脚底下踩着舞步）……一双就够了！", "I promise too! No more shopping! (feet start dancing) ...One pair's enough!"), t("谁买的？别怕，能不能教教我怎么用券？", "Who bought them? Don't be scared. Could you show me how the coupons work?")),
      ),
    ],
    culprit: [
      t("理直气壮：「满三百减五十，这是在帮全家省钱！」", "Be proud of it: “Spend three hundred and you get fifty off! It SAVES us money!”"),
      t("快递员一说要付钱，你脱口而出：「我的都付过了！」", "When the courier asks for money, blurt out: “But I've paid for all of mine!”"),
    ],
  },

  "cn-square-dance-speaker": {
    roles: [
      r(
        t("腰板笔直，嗓门洪亮，随时喊拍子：「五六七八！」", "Stand tall, boom at everyone, and count them in at any moment: “Five, six, seven, eight!”"),
        s(t("听听！这是什么？！我们练了三个月，上台跳「小兔子」？！", "Listen to this! Three months we've rehearsed, and we're going on stage to “Little Bunny”?!"), t("小伙子，你天天嫌我们吵，今天怎么下楼了？", "Young man, you're always complaining about the noise. What brings you down here today?")),
        s(t("我刚才在隔壁……在隔壁那棵树下热身！我对咱们队最忠心！", "I was next door... to that tree! Warming up! I'm completely loyal to this team!"), t("数学老师，你系鞋带系了十分钟？", "Teacher, you've been tying your shoelaces for ten minutes. Why?")),
        s(t("情歌也得跳！五六七八！转圈！……隔壁队怎么也跟着转？！", "Then we'll dance to the love song! Five, six, seven, eight! Turn! ...Why's the other team turning too?!"), t("经理，说好两点开始，怎么提前了？", "Manager, we said two o'clock. Why's it started early?")),
        s(t("我就想赢！哪个队赢都行……我们队！我说我们队！", "I just want to win! With either team... with THIS team!"), t("是谁换的歌？敢不敢出来领舞？", "Who changed the song? Do you dare lead the dance?")),
      ),
      r(
        t("慢条斯理，句句报数：「左转九十度，用时两秒。」", "Be calm and exact, and put a number in everything: “Ninety degrees left, in two seconds.”"),
        s(t("儿歌，每分钟一百零八拍。我们练的，是一百二十八。", "That's a hundred and eight beats a minute. Ours is a hundred and twenty-eight."), t("张阿姨，音箱离你两米，离别人五米，对吧？", "Auntie Zhang, that speaker was two metres from you and five from anyone else. Correct?")),
        s(t("我散步，走了三百二十步。下蹲？我算过，今天不宜下蹲。", "I walked three hundred and twenty steps. Squats? I've done the sums. Today's not a day for squats."), t("经理，冠军队免停车费，一共免几个车位？", "Manager, free parking for the winners. How many spaces, exactly?")),
        s(t("情歌，每分钟七十二拍。跟我的……心跳，一样。", "A love song. Seventy-two beats a minute. The same as... my heart."), t("小伙子，你的脚，怎么一拍都没踩错？", "Young man, your feet haven't missed a beat. How come?")),
        s(t("我们赢的概率，是百分之十二。……我喜欢小概率。", "Our odds of winning are twelve percent. ...I like long odds."), t("谁的手机，蓝牙现在还开着？", "Whose phone still has its Bluetooth on?")),
      ),
      r(
        t("满脸假笑，说话像念通知：「各位业主请注意……」", "Keep a fixed smile and talk like a notice: “Attention, all residents...”"),
        s(t("各位业主请注意！刚才的儿歌，属于正常的设备测试！", "Attention, all residents! The nursery rhyme was a routine equipment test!"), t("数学老师，您算算，十分钟够不够换回来？", "Teacher, could you work it out: is ten minutes enough to fix it?")),
        s(t("我在办公室打印奖状！奖品？停车费的事……以通知为准！", "I was printing certificates! The prize? As for the free parking... see the notice board!"), t("张阿姨，报名表上，怎么有两个您的名字？", "Auntie Zhang, why's your name on two entry forms?")),
        s(t("请大家有序恋爱……有序跳舞！情歌，是音箱的个人行为！", "Residents, please fall in love... fall in LINE! The speaker is acting independently!"), t("小伙子，上个月投诉音量的，是不是你？", "Young man, wasn't it you who complained about the volume last month?")),
        s(t("我希望每个队都赢！这样……就不用发奖品了！", "I hope every team wins! Then... nobody needs a prize!"), t("请换歌的业主到前台登记！……是哪位？", "Would the resident who changed the song please report to the front desk? ...Who is it?")),
      ),
      r(
        t("哈欠连天，火气有点大，一被盯着就缩脖子", "Yawn constantly, be a little grumpy, and shrink whenever anyone stares at you."),
        s(t("（打哈欠）每天晚上七点，准时开始。……今天这首，还挺好睡的。", "(yawns) Seven o'clock, every single night. ...This one's rather good for sleeping, actually."), t("张阿姨，音箱为什么每次都对着我的窗户？", "Auntie Zhang, why does that speaker always point at my window?")),
        s(t("我刚下楼！我要动手脚，直接调小……我没调小过！", "I've only just come down! If I'd touched it, I'd have turned it down... not that I ever have!"), t("数学老师，您不是蹲不下去吗，怎么蹲在音箱旁边？", "Teacher, I thought you couldn't crouch. So what were you doing down by the speaker?")),
        s(t("情歌？……（脚跟着动）我没跳！我是冷！冻的！", "A love song? ...(foot starts tapping) I'm not dancing! I'm cold! I'm shivering!"), t("经理，您的手机，怎么一直在闪？", "Manager, why does your phone keep flashing?")),
        s(t("我最希望你们赢！赢了就能……换个远一点的广场，对吧？", "I want you to win more than anyone! Then you'd get... a square a bit further away, wouldn't you?"), t("是谁换的？能不能每天晚上都换？", "Who changed it? Could you do it every night?")),
      ),
      r(
        t("眼睛看着手机等单，两只脚把舞步踩得一拍不差", "Stare at your app waiting for orders while your feet dance every step perfectly."),
        s(t("我就是等单的！……（脚在动）下一个动作是左转，对吧？", "I'm only waiting for an order! ...(feet moving) It's a left turn next, isn't it?"), t("张阿姨，您昨天在隔壁小区，怎么也喊「五六七八」？", "Auntie Zhang, weren't you counting “five, six, seven, eight” in the next neighbourhood yesterday?")),
        s(t("我在送餐！三号楼！跳着去……跑着去的！", "I was on a delivery! Building three! I danced... I dashed all the way!"), t("经理，您那份外卖，怎么让我放在音箱上？", "Manager, why did you ask me to leave your lunch on top of the speaker?")),
        s(t("（跳起来了）对不起！控制不住！这首我也会！", "(starts dancing) Sorry! I can't help it! I know this one too!"), t("数学老师，下蹲那一段，要不要我替您？", "Teacher, shall I do the squatting part for you?")),
        s(t("我也想赢！……我能算队员吗？我自带保温箱！", "I want to win too! ...Can I be on the team? I'll bring snacks!"), t("谁换的歌？我来单了，能快点说吗？", "Who changed the song? I've got an order. Could you be quick?")),
      ),
      r(
        t("端着架子，写字特别用力，开口先清嗓子", "Be terribly important. Press hard when you write, and clear your throat before you speak."),
        s(t("咳咳。选曲很……有童心。扣五分。我是说，先不扣。", "Ahem. A very... youthful choice of music. Minus five. I mean, not yet."), t("张阿姨，十年没输过，今天紧张了？", "Auntie Zhang, ten years unbeaten. Are you nervous today?")),
        s(t("咳咳。我在写评语。……提前写好，不行吗？", "Ahem. I was writing my comments. ...In advance. Is that not allowed?"), t("外卖小哥，你跳得比他们都好，谁教的？", "Delivery rider, you're better than all of them. Who taught you?")),
        s(t("咳咳。这首歌……当年，她就是跳这首赢的我。", "Ahem. This song... it's the one she beat me with, all those years ago."), t("张阿姨，你还记得这个转身吗？", "Auntie Zhang, do you still remember this turn?")),
        s(t("咳咳。我最想看她输。……不对，我最想看她跳。", "Ahem. What I want most is to see her lose. ...No. To see her dance."), t("换歌的那位，加两分。……是谁？", "Two bonus points to whoever changed the song. ...Who was it?")),
      ),
    ],
    culprit: [
      t("手一摊：「音箱是蓝牙的，谁都连得上！」可你的手机正在放歌。", "Shrug: “It's Bluetooth! Anybody could connect!” Then notice your own phone is playing something."),
      t("情歌一响，你猛按口袋里的手机，按了半天。", "When the love song starts, jab at the phone in your pocket. Keep jabbing."),
    ],
  },

  "ca-cottage-canoe": {
    roles: [
      r(
        t("慢慢地说，满脸伤感，句句都有「我爷爷」", "Speak slowly and sadly, and get “my grandfather” into every line."),
        s(t("四十年了！我爷爷亲手刷的红漆！现在只剩半根绳子！", "Forty years! My grandfather painted it himself! And all I've got is half a rope!"), t("女婿，这个结是你打的吧？怎么像蝴蝶结？", "Son-in-law, did you tie this knot? Why does it look like a bow?")),
        s(t("早上六点，我在刷烧烤架！我爷爷的……不，别人的……一个烤架！", "At six I was scrubbing the grill! My grandfather's... somebody's... a grill!"), t("女儿，半夜码头上有亮光，是不是你？", "Daughter, I saw a light on the dock at midnight. Was that you?")),
        s(t("浣熊？！那是我爷爷的位子！……它坐得还挺直。", "A raccoon?! In my grandfather's seat! ...It does have good posture."), t("女婿，你不是说「包在我身上」吗？还不下水？", "Son-in-law, you said “Leave it to me.” So why aren't you in the water?")),
        s(t("下个长周末，我还是主人！……烤架我会还的！", "Next long weekend I'm still the host! ...And I'll give back the grill!"), t("谁弄丢的？我爷爷不会生气。……我会。是谁？", "Who lost it? My grandfather wouldn't be angry. ...I am. Who was it?")),
      ),
      r(
        t("拍着胸脯「包在我身上！」，离水却越退越远", "Keep saying “Leave it to me!” while edging away from the water."),
        s(t("丢了？别急，包在我身上！（往后退）……我在岸上找！", "It's gone? Don't worry, leave it to me! (steps back) ...I'll search the shore!"), t("妹妹，你的拖鞋，早上怎么是湿的？", "Hey, why were your flip-flops wet this morning?"), 2),
        s(t("早上六点？我在游……在油锅旁边煎鸡蛋！", "At six? I was swim... simmering some soup! For breakfast! Soup!"), t("爸爸，您昨晚烤的是什么，怎么那么黑？", "Dad, what did you grill last night? Why was it so black?")),
        s(t("我去！马上去！……饭后要等一小时！水还要再暖一点！八月吧！", "I'll go! Right away! ...An hour after eating! When it warms up! Let's say August!"), t("妹妹，你年轻，你去，行不行？", "You're young. Couldn't you go?"), 2),
        s(t("下次还请我吧！我带救生衣！……给大家带的！", "Please invite me again! I'll bring a life jacket! ...For everybody, I mean!"), t("谁划出去过？船桨怎么是湿的？", "Who's been out in it? And why are the paddles wet?")),
      ),
      r(
        t("举着手机到处找信号，翻白眼：「我在睡觉好吗。」", "Hold your phone up for a signal, roll your eyes: “I was literally asleep.”"),
        s(t("丢了就丢了呗……什么？那我以后站哪儿找信……找风景？", "So it's gone. Whatever... wait, where do I stand now to get a sig... a view?"), t("爸爸，你昨晚推着个大东西过草地，是什么？", "Dad, you were pushing something big across the grass last night. What was it?")),
        s(t("早上六点？我在睡觉好吗！……他可以作证！不是，没有「他」！", "At six? I was literally asleep! ...He can tell you! I mean, there's no he!"), t("姐夫，你的泳裤，吊牌怎么还没剪？", "Hey, why have your swimming trunks still got the tag on?"), 1),
        s(t("浣熊有船，我连信号都没有！……等等，湖中间有信号吗？！", "The raccoon gets a boat and I don't even get a signal! ...Wait, is there one out there?!"), t("姐夫，你说你是游泳队的，怎么还不下水？", "You said you were on the swim team. So why aren't you in the water?"), 1),
        s(t("下次还请我吧！我保证不抱怨！……能装个无线网吗？", "Invite me again! I promise not to complain! ...Could we get Wi-Fi?"), t("谁去看日出了？照片发我一张？", "Who went out to see the sunrise? Can I have the photo?")),
      ),
      r(
        t("热情得过头，眼睛老往湖中间看", "Be far too friendly. Keep gazing out at the middle of the lake."),
        s(t("早上好啊！听说船没了？太可惜了！……那你们还要它吗？", "Good morning! I hear you've lost your canoe! What a pity! ...So, do you still want it?"), t("老兄，这个烧烤架，怎么跟我家的一样？", "Say, why does that grill look exactly like mine?"), 0),
        s(t("六点？我在遛狗！它游泳……它散步！橙色的？那是它的玩具！", "At six? I was walking the dog! Swimming... walking! The orange thing? That's his toy!"), t("小姑娘，你半夜在码头上笑什么？", "Young lady, I heard you giggling on the dock at midnight. What was so funny?"), 2),
        s(t("我有摩托艇！我去拖！拖回来……先放我家，行吧？", "I've got a motorboat! I'll tow it in! ...Shall I keep it at my place for now?"), t("小伙子，你怎么离水越来越远了？", "Young man, why do you keep getting further from the water?"), 1),
        s(t("下次也请我吧！我带肉，你们带……我的烤架！", "Invite me next time! I'll bring the steaks. You bring... my grill!"), t("谁没系好绳子？我是不是该请你喝一杯？", "Who didn't tie it up properly? Do I owe you a drink?")),
      ),
    ],
    culprit: [
      t("指着树：「昨晚风那么大，肯定是吹走的！」树叶一动不动。", "Point at the trees: “The wind last night! It blew away!” Not a leaf is moving."),
      t("一说要下水，你先打个喷嚏：「早上的水太冷了……我猜的。」", "When they talk about swimming out, sneeze: “That water's freezing at dawn... I imagine.”"),
    ],
  },

  "ca-hockey-pool": {
    roles: [
      r(
        t("满脸笑容，拍着桌子：「我们是一个团队！」越拍越虚", "Smile hard and keep patting the table: “We're one big team!” Sound less sure each time."),
        s(t("我们是一个团队！可是团队里，有人一场都没猜错？！", "We're one big team! And somebody on this team got every single game right?!"), t("实习生，冰球场上，一队有几个人，你知道吗？", "Intern, how many players does each team have on the ice?")),
        s(t("我选的都是强队！谁进的球？……进球的那个人进的！", "I picked all the strong teams! Who scored? ...The man who scored!"), t("实习生，你昨晚十一点发了个「耶」，耶什么？", "Intern, you texted “YES!” at eleven last night. Yes to what?")),
        s(t("空的？！不可能！早上都还在！……就少了一杯咖啡的钱！", "Empty?! Impossible! It was all there this morning! ...Minus one coffee!"), t("实习生，你今天怎么请大家吃甜甜圈？", "Intern, why did you buy doughnuts for everyone today?")),
        s(t("下次还是我管！我们是团队！……我先去趟银行！", "I'll look after it again next time! We're a team! ...I just need to pop to the bank!"), t("谁改的表？一个团队，能有秘密吗？", "Who changed the sheet? Do we have secrets on this team?")),
      ),
      r(
        t("问最外行的问题，答得却比谁都自信", "Ask the silliest questions and answer everything with total confidence."),
        s(t("全猜中很难吗？……「季后赛」就是，赛季已经结束了，对吧？", "Is it hard to get them all right? ...“Playoff” means they've stopped playing, right?"), t("经理，您的本子上，怎么写着昨晚的比分？", "Manager, why are last night's scores written in your notebook?")),
        s(t("我看的是搭配！蓝色配橙色……进攻配防守！", "I looked at the combinations! That blue with the orange... that attack with the defence!"), t("经理，您最喜欢的球员，叫什么名字？", "Manager, who's your favourite player? What's his name?")),
        s(t("钱没了？！那我的球衣……我的奖金怎么办？！", "The money's gone?! But I was going to buy the jers... the groceries!"), t("经理，抽屉的钥匙，是不是只有您有？", "Manager, aren't you the only one with a key to that drawer?")),
        s(t("下次让我管吧！我数学很好！二十乘九，等于……很多！", "Let me look after it next time! I'm great at maths! Twenty times nine is... a lot!"), t("是谁改的？怎么不顺便把我的也改了？", "Who changed theirs? Why didn't you do mine as well?")),
      ),
      r(
        t("满嘴术语，语速飞快，先推一下眼镜再开口", "Push up your glasses, then rattle off jargon at top speed."),
        s(t("（推眼镜）一点十二分，有人登录，改了七格！……我碰巧看见的！", "(pushes glasses) Twelve past one a.m., somebody logged in and changed seven cells! ...I just happened to notice!"), t("经理，您的密码，还是「一二三四」吗？", "Manager, is your password still “1234”?")),
        s(t("我用模型算的！第二页？第二页是……空的！别点第二页！", "I used a statistical model! The second tab? It's... blank! Don't click on the second tab!"), t("实习生，你上班看直播，用的是公司的网吧？", "Intern, when you stream games at work, is that on the office Wi-Fi?")),
        s(t("钱不归我管！我只管数据！……比如谁三点零五分在看比赛！", "I don't do money! I do data! ...Like who was watching the game at five past three!"), t("经理，您的咖啡，怎么换成大杯了？", "Manager, since when do you buy the large coffee?")),
        s(t("下次用区块链！……或者，一个信封，加一把锁。", "Next time we'll use blockchain! ...Or an envelope. With a lock."), t("是你自己说，还是我点开第二页？", "Are you going to tell them, or shall I open the second tab?")),
      ),
    ],
    culprit: [
      t("拍胸脯：「我一开始就是这么猜的！我懂球！」可说错了一个队名。", "Thump your chest: “Those were always my picks! I know hockey!” Then get a team's name wrong."),
      t("热心地补一句：「那个表格谁都能远程改！半夜也能！」", "Add helpfully: “Anybody could edit that sheet from home! Even in the middle of the night!”"),
    ],
  },

  "ca-snow-day-driveway": {
    roles: [
      r(
        t("拍着铲雪机一脸骄傲，一提昨晚就「嗯……这个……」", "Pat your snowblower with pride. The moment last night comes up: “Well... you see...”"),
        s(t("铲雪机喷的？！我的机器可干不出这种事！它……很有礼貌！", "A snowblower did this? Not mine! Mine has... very good manners!"), t("新搬来的，你昨晚来敲门，问我借什么来着？", "New neighbour, you knocked on my door last night. What did you ask me for?")),
        s(t("七点我在喝咖啡！机器在车库！昨晚嘛……这个……你们问别的！", "At seven I was having my coffee! It was in my garage! Last night? Well... ask me something else!"), t("主席，你家门口的雪，怎么没得这么干净？", "Chair, how come your driveway's the cleanest on the street?")),
        s(t("黄油挞？！我来！我的机器三分钟就……咦，出雪口怎么歪了？！", "Butter tarts?! I'll do it! My machine can... wait. Why's the chute pointing the wrong way?!"), t("送快递的，你在那堆雪里扒什么？", "Courier, what are you digging for in that pile?")),
        s(t("老太太，每年都是我帮您铲！……这机器，我再也不外借了！", "Ma'am, I clear your snow every winter! ...And I am never lending this out again!"), t("谁干的？你自己说，还是让我憋死？", "Who did it? Will you tell them, before I burst?")),
      ),
      r(
        t("裹得像个粽子，客气得过分：「请问，在加拿大……」", "You're wrapped in five layers and extremely polite: “Excuse me, in Canada, do we...”"),
        s(t("请问，在加拿大，雪都是……下得这么整齐的吗？", "Excuse me, in Canada, does snow normally fall... in such a neat pile?"), t("有铲雪机的，请问，雪喷到哪边，谁说了算？", "Excuse me, who decides which way a snowblower blows?")),
        s(t("七点我在铲雪！用铲子！先打火，再挂挡……铲子没有挡！", "At seven I was shovelling! First you start the engine... of the shovel! It hasn't got an engine!"), t("主席，请问，把雪推到马路中间，合规吗？", "Chair, excuse me, are we allowed to push snow into the road?")),
        s(t("请问，黄油挞，是排队，还是抢？", "Excuse me, for the butter tarts, do we queue, or do we run?"), t("送快递的，请问，我的包裹「已送达」，送到哪儿了？", "Excuse me, my parcel says “delivered”. Delivered where?")),
        s(t("老太太，对不起！……我是说，在加拿大，不都先说对不起吗？", "Ma'am, I'm so sorry! ...I mean, in Canada everyone says sorry first, don't they?"), t("请问是谁？说声「对不起」就行，对吧？", "Excuse me, who was it? A “sorry” is enough here, isn't it?")),
      ),
      r(
        t("两秒看一次表，眼睛一直在雪堆里找东西", "Check your watch every two seconds while your eyes search every snowbank."),
        s(t("早上我第一个到！雪已经这么高了！底下的东西……全看不见了！", "I was here first this morning! It was already this high! You couldn't see... anything under it!"), t("新搬来的，你怎么一直扶着腰？", "New neighbour, why do you keep holding your back?")),
        s(t("七点我在送货！每一件都亲手送到！轻轻放在……雪上！", "At seven I was delivering! Every parcel by hand! Gently placed on the... snow!"), t("有铲雪机的，你的机器，怎么还是热的？", "You with the snowblower, why's the engine still warm?")),
        s(t("我来铲！我铲得最仔细！一寸一寸地铲！谁都别用机器！", "I'll shovel it! Very carefully! Inch by inch! Nobody use a machine!"), t("主席，你拍了一早上照片，拍到一个盒子没有？", "Chair, you've been taking photos all morning. Is there a box in any of them?")),
        s(t("老太太，您放心！……您今天，没在等什么包裹吧？", "Don't you worry, ma'am! ...You're not expecting a parcel today, are you?"), t("谁埋的？当时有没有听见「咔嚓」一声？", "Who buried it? And did you hear something go crunch?")),
      ),
      r(
        t("举着手机拍照取证，开口就是「根据本街规定……」", "Take photos for evidence and start with “Under our street's regulations...”"),
        s(t("根据本街规定第七条，雪只能待在自己家！都别动，我拍照！", "Under regulation seven, snow stays on your own property! Nobody move! I'm taking photos!"), t("有铲雪机的，机器昨晚在不在你的车库？", "You with the snowblower, was it in your garage last night?")),
        s(t("七点我在巡视！我家的雪？它……自己化了！很守规矩！", "At seven I was on patrol! My own snow? It... melted! Very obedient snow!"), t("新搬来的，你的灯昨晚亮到两点，看什么呢？", "New neighbour, your light was on until two. What were you watching?")),
        s(t("根据规定，黄油挞由主席统一分配！……第一块，我先检验！", "Under the regulations, tarts are distributed by the chair! ...I'll inspect the first one!"), t("送快递的，你天天停在消防栓旁边，合适吗？", "Courier, you park by that fire hydrant every day. Is that allowed?")),
        s(t("老太太，本街以您为先！……马路中间那堆，不是我的！", "Ma'am, on this street, you come first! ...And that heap in the road isn't mine!"), t("谁干的？主动承认，罚款打八折，怎么样？", "Who did it? Own up and I'll take twenty percent off the fine. How about it?")),
      ),
      r(
        t("蹦蹦跳跳，拉着每个人看你堆的雪人", "Bounce about and drag everyone over to see your snowmen."),
        s(t("哇！这么多雪！……我是说，太坏了！快看我的雪人！", "Wow! So much snow! ...I mean, that's terrible! Look at my snowmen!"), t("叔叔，早上推着你那台机器的人，是谁呀？", "Mister, who was that pushing your machine this morning?"), 0),
        s(t("七点我在堆雪人！最大的那个？雪是我捡的！没人要的！", "At seven I was building snowmen! The biggest one? I found that snow! Nobody wanted it!"), t("主席，你为什么把雪推到马路上？我也可以吗？", "Why do you push your snow into the road? Can I do it too?")),
        s(t("黄油挞！我来铲！……别铲我的雪人！他现在住这儿！", "Butter tarts! I'll shovel! ...But not my snowman! He lives here now!"), t("快递叔叔，我的雪人肚子里有个盒子，是你的吗？", "Mister, there's a box inside my snowman. Is it yours?"), 2),
        s(t("奶奶，最大的雪人送给您！他帮您看门！", "I'm giving you my biggest snowman! He'll guard your house!"), t("谁干的？说了，我让你滑一次雪橇，好不好？", "Who did it? If you tell, you can have a go on my sled. Okay?")),
      ),
      r(
        t("端着保温杯打哈欠，什么都是「这不归我管」", "Yawn over your travel mug. Everything is “not my department”."),
        s(t("（打哈欠）这堆雪？不归我管。你看这弧线，这是……手艺。", "(yawns) That pile? Not my department. Look at that curve. That's... craftsmanship."), t("新搬来的，你早上戴着耳机，听什么呢？", "New neighbour, you had headphones on this morning. What were you listening to?")),
        s(t("七点我在铲雪！在车里！闭着眼……闭着嘴，很专心！", "At seven I was plowing! In my truck! With my eyes shut... my mouth shut! Concentrating!"), t("主席，马路中间那堆，是你推的吧？", "Chair, that heap in the middle of the road. Is it yours?")),
        s(t("黄油挞？……（放下杯子）今天，这归我管。", "Butter tarts? ...(puts down mug) Today, this is my department."), t("有铲雪机的，敢不敢跟我的大车比一比？", "You with the snowblower, want to race my truck?")),
        s(t("老太太，明年第一个铲您这条街！……醒着铲！", "Ma'am, next year your street comes first! ...And I'll be awake!"), t("谁干的？弧线这么漂亮，要不要来市里上班？", "Who did it? With a curve like that, want a job with the city?")),
      ),
    ],
    culprit: [
      t("举着铲子喊冤：「我一早上都在用铲子！」脖子上还挂着耳机。", "Hold up a shovel: “I've been using this all morning!” Your headphones are still round your neck."),
      t("指着马路：「铲雪车也会把雪推进车道啊！……对吧？」", "Point at the road: “The city plow does that too! ...Doesn't it?”"),
    ],
  },

  "sa-diwali-sweets-box": {
    roles: [
      r(
        t("脸上笑得灿烂，嘴唇不动，压低声音训自家人", "Keep a dazzling smile for the door while hissing at your family through your teeth."),
        s(t("（笑着小声）都别动！继续笑！……这盒是他们送我们的？！", "(smiling, through your teeth) Nobody move! Keep smiling! ...This is the box THEY gave US?!"), t("儿子，我让你从桌上拿一盒，你拿的哪一盒？", "Son, I told you to grab a box off the table. Which one did you grab?")),
        s(t("我买了新的！今天早上！……在车里！拿不出手！别问！", "I DID buy a new one! This morning! ...It's in the car! I can't give them that one! Don't ask!"), t("儿子，里面有没有卡片，你都不看一眼？", "Son, didn't you even check for a card?")),
        s(t("哎呀，太客气了！……（小声）收下！笑！数数还剩几块！", "Oh, you shouldn't have! ...(whispers) Take it! Smile! Count how many are left!"), t("儿子，快说句好听的，你打算说什么？", "Son, say something nice. Quickly! What are you going to say?")),
        s(t("排灯节快乐！愿灯火照亮你们家！……千万别照我们的车！", "Happy Diwali! May the lights shine on your home! ...And not on our car!"), t("回家再算账：那盒到底是谁拿的？", "We'll settle this at home. Who picked up that box?")),
      ),
      r(
        t("低头刷手机，一被问就换话题：「哇，灯真好看！」", "Scroll on your phone, and change the subject whenever you're asked anything: “Wow, nice lights!”"),
        s(t("（小声）我哪知道！盒子都长一样！……哇，他们家灯真好看！", "(whispers) How should I know? They all look the same! ...Wow, nice lights!"), t("妈妈，桌上堆了九盒，哪盒是谁送的，你记了吗？", "Mum, there were nine boxes on that table. Did you write down who sent what?")),
        s(t("我就负责拎过来！烟花？卖……卖完了！全城都卖完了！", "All I did was carry it! The fireworks? They were... sold out! All over the city!"), t("妈妈，你嘴角那片亮晶晶的，是什么？", "Mum, what's that shiny bit on your lip?")),
        s(t("谢谢阿姨！这盒真……眼熟！真好看！我说真好看！", "Thank you, Auntie! It looks so... familiar! Festive! I said festive!"), t("妈妈，你说他们是不是也发现了？", "Mum, do you think they've noticed too?")),
        s(t("排灯节快乐！祝大家天天像听演唱会……像过节一样！", "Happy Diwali! May every day feel like a conc... a celebration!"), t("谁最后一个碰过那堆盒子？要不要我翻照片？", "Who touched that pile last? Shall I check my photos?")),
      ),
      r(
        t("眯着眼看盒子，十年的旧账都记得，只说一半", "Squint at the box. You remember every gift for ten years, and only ever say half of it."),
        s(t("这个盒子我认得。前年从我们家出去，转了三家，又回来了。", "I know this box. It left our house two years ago, went round three families, and came home."), t("儿媳，你早上出门一个小时，买什么去了？", "My dear, you were out for an hour this morning. What did you buy?"), 0),
        s(t("礼物嘛，就是心意。他们送我那条披肩，心意就……走远了。", "It's the thought that counts. That shawl they gave me? The thought has... travelled."), t("孙子，烟花呢？我怎么没闻到火药味？", "Grandson, where are those fireworks? Why can't I smell any?"), 1),
        s(t("收下！明年再送给他们！……放心，我记着呢。", "Take it! We'll give it back to them next year! ...Don't worry. I'll remember."), t("儿媳，她是不是在看，我怎么没披那条披肩？", "My dear, is she looking to see whether I'm wearing that shawl?"), 0),
        s(t("排灯节快乐！愿福气像这盒甜点，转一圈，又回到你家！", "Happy Diwali! May good fortune, like this box, always find its way back to you!"), t("是谁拿的？跟我说，我教你认盒底的记号？", "Who picked it up? Shall I teach you to read the marks on the bottom?")),
      ),
    ],
    culprit: [
      t("小声嘴硬：「这盒是我早上排队买的！」可盒子上落了一层灰。", "Whisper: “I queued for this box this morning!” It's covered in dust."),
      t("倒打一耙：「是谁把那盒放在最上面的？」", "Turn it round: “Who put that box on top of the pile?”"),
    ],
  },

  "sa-sangeet-song": {
    roles: [
      r(
        t("急得直拍手数拍子：「五、六、七、八！」", "Clap out the count in a panic: “Five, six, seven, eight!”"),
        s(t("停！这不是我们的歌！我们练了一个月！五、六、七……停！", "Stop! That's not our song! We've rehearsed for a month! Five, six, seven... stop!"), t("DJ，我给你的歌是三分钟的，你放的是什么？", "DJ, I gave you a three-minute track. What on earth is this?")),
        s(t("我在后台给大家排队形！顺便练我的独……我的毒舌点评！", "I was lining everyone up backstage! And running through my so... my so-so bits!"), t("表哥，你拿着话筒站在电脑旁边，站了多久？", "Cousin, you were standing by that laptop with your microphone. For how long?")),
        s(t("好，两家一起跳！队形我来排！我站中间！……再前面一点！", "Fine, we'll all dance together! I'll do the formation! I'm in the middle! ...A bit further forward!"), t("叔叔，他们家的动作，你怎么全都会？", "Uncle, how come you know every step of THEIR dance?")),
        s(t("（跳两步）祝你们一辈子踩在同一个拍子上！五、六、七、八！", "(two steps) May you always be in step with each other! Five, six, seven, eight!"), t("是谁换的歌？敢不敢跟我练一个月？", "Who switched the song? Do you dare rehearse with me for a month?")),
      ),
      r(
        t("干什么都像晚会主持，一紧张就讲冷笑话", "Host absolutely everything. When you're nervous, tell a terrible joke."),
        s(t("各位来宾，意外环节！为什么音响会放错歌？因为它……不听话！", "Ladies and gentlemen, a surprise! Why did the speaker play the wrong song? It wasn't... listening!"), t("姐姐，你的鞋，怎么比新娘的还亮？", "Sister of the groom, why are your shoes shinier than the bride's?")),
        s(t("我在背稿子！全是祝福！五岁尿床……五福临门！五福临门！", "I was learning my speech! Nothing but good wishes! When she wet the b... when she weds! When she weds!"), t("DJ，你今天几点到的？我稿子都念完两遍了？", "DJ, what time did you get here? I'd been through my whole speech twice!")),
        s(t("各位，这一刻太感人了！我准备的笑话……（撕稿子）不讲了！", "Everyone, this is so moving! My jokes... (tears up notes) can wait!"), t("叔叔，你又哭又笑的，是赢了，还是输了？", "Uncle, you're laughing and crying. Did you win something, or lose?")),
        s(t("（扭两下）祝你们百年好合！小时候的事，我保证只字不提！", "(wiggles) May you be happy for a hundred years! And I promise: not one word about your childhood!"), t("请换歌的那位上台领奖！奖品是……话筒！谁？", "Would whoever switched the song come up for a prize? It's... this microphone! Anyone?")),
      ),
      r(
        t("单边挂着耳机装酷，能说三个字，绝不说四个", "One headphone on, very cool. Never use four words when three will do."),
        s(t("歌没放错。……歌单错了。", "The song's right. ...The playlist's wrong."), t("叔叔，谁让你靠着我的电脑跳舞的？", "Uncle, who told you to dance on top of my laptop?")),
        s(t("我在调音。歌单？早排好了。在车……在家！仔细排的！", "I was mixing. The playlist? Done ages ago. In the car... carefully! Very carefully!"), t("姐姐，你的歌怎么比说好的长一分钟？", "Your track's a minute longer than you said. Why?")),
        s(t("（摘下耳机）……好听。我重新放。从头。", "(takes off headphones) ...Good song. I'll play it again. From the top."), t("表哥，话筒借一下，我就说三个字？", "Cousin, can I have the mic? Just for three words?")),
        s(t("（点头打拍子）祝你们，不跳针，不卡带，不换台。", "(nods to the beat) No skips. No scratches. No changing the station."), t("谁动了我的电脑？键盘上怎么有亮粉？", "Who touched my laptop? And why's there glitter on the keys?")),
      ),
      r(
        t("两条腿停不下来，边跳边喘着气说话", "Your feet never stop. Do all your talking out of breath."),
        s(t("（喘）管它谁的歌！能跳就行！……等等，那谁算赢？", "(panting) Who cares whose song it is? Dance! ...Wait. So who's winning?"), t("表哥，你们家一秒钟就站起来了，商量好的？", "Cousin, your side was up in one second. Was this planned?")),
        s(t("（喘）我一直在热身！洗车……洗澡的时候都在练！我不能输！", "(panting) I've been warming up! I practise in the car wa... in the shower! I can't lose!"), t("DJ，放歌以前，谁找过你说话？", "DJ, who came to talk to you right before the music?")),
        s(t("（停下来）五十年……（擦眼睛）那这局不算！平手！平手！", "(stops dancing) Fifty years... (wipes eyes) Then this round doesn't count! It's a draw! A draw!"), t("姐姐，别排队形了，今天乱跳一次，行不行？", "Niece, forget the formation. Can we just dance, for once?")),
        s(t("（转圈）祝你们天天有舞跳，天天有人……帮你们洗车！", "(spins) May you dance every day, and always have somebody to... wash your car!"), t("是谁换的？你救了我一个月，能不能请你喝杯茶？", "Who switched it? You've saved me a month! May I buy you a chai?")),
      ),
      r(
        t("端着奶茶优雅微笑，一提「剪短」就看别处", "Sip your chai with perfect grace. Look away whenever anyone mentions cutting the music."),
        s(t("别慌，先喝茶。这首歌多好听呀，短短的。", "Don't panic. Have some chai. It's such a lovely song. So... short."), t("姐姐，你们那首歌，是不是稍微长了一点？", "My dear, wasn't your song just a little bit long?")),
        s(t("我在招呼客人！给 DJ 发消息？我是问他……吃了没有！", "I was looking after the guests! A message to the DJ? I was asking... whether he'd eaten!"), t("叔叔，你跟我先生在角落里握手，说定了什么？", "Uncle, you shook hands with my husband in the corner. What did you agree on?")),
        s(t("我妈从来没跟我说过……（放下茶）音乐大声一点！一秒都不许剪！", "Mother never told me... (puts down chai) Louder! And nobody cut a second of it!"), t("DJ，完整的版本，你还留着吗？", "DJ, do you still have the full version?")),
        s(t("（摆摆手）祝你们日子长长久久，一分钟都不剪！", "(waves her hands) May your life together be long, with not one minute cut!"), t("换歌的是谁？我想给你多盛一碗甜点，行吗？", "Who switched the song? May I give you an extra helping of dessert?")),
      ),
      r(
        t("举着相机对着每个人，谁想看屏幕你就躲开", "Point your camera at everyone. If anybody wants to see the screen, step away."),
        s(t("都别动！这个画面太珍贵了！拍到了！……应该拍到了！", "Nobody move! What a picture! Got it! ...I think I got it!"), t("表哥，你的稿子举高一点，让我拍清楚，好吗？", "Cousin, hold your notes up higher. Could I get them in the shot?")),
        s(t("我全程在拍！每一秒！给你们看？现在不行，要……冲洗！", "I've been filming every second! Can you see it? Not yet. It has to be... developed!"), t("新娘的妈妈，您发消息的时候，怎么背对着镜头？", "Mother of the bride, why did you turn your back to text someone?")),
        s(t("（放下相机）这一刻，我用眼睛记住了。真的……只有眼睛。", "(lowers camera) This one I'll keep with my eyes. Really. Only... with my eyes."), t("叔叔，您刚才那滴眼泪，能不能再流一次？", "Uncle, that tear just now. Could you do it again?")),
        s(t("（按快门）祝你们的回忆永远有电……永远清晰！", "(click) May your memories never run out of batt... beauty!"), t("谁换的歌？看镜头，笑一个！……谁没笑？", "Who switched the song? Look at the camera and smile! ...Who isn't smiling?")),
      ),
    ],
    culprit: [
      t("一边跳一边说：「我一晚上都在跳舞，哪有空碰电脑！」", "Keep dancing: “I've been on the dance floor all night! When would I touch a laptop?”"),
      t("听完奶奶的话，你笑得太得意：「你们看，换得多好！」", "After Grandma's story, beam far too proudly: “See? Best mistake ever!”"),
    ],
  },

  "sa-cricket-final-password": {
    roles: [
      r(
        t("拿着遥控器当话筒，句句都像现场解说", "Use the remote as a microphone. Everything you say is live commentary."),
        s(t("还剩三个球！全场屏住呼吸！然后……「密码已更改」？！", "Three balls left! The whole stadium holds its breath! And then... “Password changed”?!"), t("女儿，你手机刚才亮了一下，是什么？", "Daughter, your phone just lit up. What was it?")),
        s(t("我手机在口袋里！密码只有我们家知道，还有我同……没有了！", "My phone's in my pocket! Only this family knows the password! And my old clas... and that's all!"), t("叔叔，你去了趟厨房，拿着谁的平板？", "Brother, you went to the kitchen with a tablet. Whose was it?")),
        s(t("楼上欢呼了！我们赢了！……等等，他们支持的是哪一队？！", "They're cheering upstairs! We've won! ...Wait. Which side do they support?!"), t("女儿，快上网查查，谁赢了？", "Daughter, look it up! Who won?")),
        s(t("我猜新密码是「爸爸最棒」！不对？那就是……「爸爸付钱」！", "The new password is “dadisthebest”! No? Then it's... “dadpaysforthis”!"), t("谁改的？现在承认，这个月不收你的钱，行不行？", "Who changed it? Own up now and it's free this month. Deal?")),
      ),
      r(
        t("淡定地吃薯片，一提手机就把它坐到屁股底下", "Eat your chips in perfect calm. Sit on your phone whenever anyone mentions it."),
        s(t("哦，板球啊。……等等，是什么都看不了了吗？什么都？！", "Oh. The cricket. ...Wait, is EVERYTHING locked? Everything?!"), t("爸爸，这个账号有七个人在用，你知道吗？", "Dad, did you know seven people are using this account?")),
        s(t("我手机？在放歌！第五季……第五首！第五首歌！", "My phone? It's playing music! Season fi... song five! Song five!"), t("叔叔，你是担心比赛，还是担心头发？", "Uncle, is it the match you're worried about, or your hair?")),
        s(t("先别管谁赢！快想密码！我就差两集……就差一点！", "Never mind who won! The password! I've only got two episodes... two guesses left!"), t("爸爸，你上次把密码写在哪儿了？", "Dad, where did you write it down last time?")),
        s(t("我猜是「别看我的记录」！……我随便猜的！", "I bet it's “stopcheckingmyhistory”! ...Just a guess!"), t("是谁改的？你知道我现在有多难受吗？", "Who changed it? Do you have any idea what I'm going through?")),
      ),
      r(
        t("双手抱着自己的头发，嗓门大得能掀屋顶", "Hold on to your hair with both hands and shout loud enough to lift the roof."),
        s(t("就差三个球！我开了一个小时的车！我的头发……我的心啊！", "Three balls! THREE! I drove an hour to get here! My hair... my heart can't take it!"), t("大哥，你每个月都付钱，怎么不把密码记下来？", "Brother, you pay for this every month. Why didn't you write the password down?"), 0),
        s(t("我手机在外套里！同事发了十条消息，都在问我……喜欢什么发型！", "My phone's in my coat! My coworkers keep texting! They want to know... what hairstyle I like!"), t("侄女，你又不看球，怎么比我还急？", "Niece, you don't even like cricket. Why are you more upset than me?"), 1),
        s(t("那是欢呼，还是惨叫？！再听听！……我的帽子呢？！", "Was that a cheer or a scream?! Listen! ...Where's my hat?!"), t("侄女，你去楼上敲个门，好不好？", "Niece, will you go upstairs and knock?"), 1),
        s(t("我猜是「求求你赢」！全部大写！", "It must be “PLEASEPLEASEWIN”! All capitals!"), t("谁改的？你知不知道，这关系到我的发型？", "Who changed it? Do you realize my whole hairstyle depends on this?")),
      ),
      r(
        t("坐得特别乖，一提「扣钱」就脸红", "Sit there like an angel. Blush whenever anyone mentions charges."),
        s(t("大家好！我没碰！我就是来看球的！……什么球来着？", "Hello! I didn't touch it! I'm only here for the game! ...Which game is it?"), t("伯伯，您付钱的时候，账单会看得很仔细吗？", "Sir, when you pay the bill... do you read all of it?"), 0),
        s(t("我没有手机！我才八岁！……我就按过一次「确定」！昨天！", "I don't have a phone! I'm eight! ...I only pressed “OK” once! Yesterday!"), t("姐姐，你的手机一直在震，是谁呀？", "Your phone keeps buzzing. Who is it?"), 1),
        s(t("我去楼上问！他们家的密码我也知……他们家的猫我认识！", "I'll go upstairs and ask! I know their passw... their pussycat!"), t("叔叔，你为什么戴着帽子看电视？", "Uncle, why are you wearing a hat indoors?")),
        s(t("我猜是「一部电影四块九」！……不是！我瞎猜的！", "Is it “onemoviefourninetynine”? ...No! I'm only guessing!"), t("是谁改的？改了密码，账单是不是就没了？", "Who changed it? And if it's changed... does the bill go away?")),
      ),
    ],
    culprit: [
      t("指着插座：「我手机一直在充电！」可充电线那头，什么都没有。", "Point at the wall: “My phone's been charging all night!” There's nothing on the end of that cable."),
      t("大家试密码，你小声说：「这个我试过了……我是说，肯定不对。」", "While they try passwords, mutter: “I've tried that one... I mean, it can't be that.”"),
    ],
  },

  "ph-noche-buena-flan": {
    roles: [
      r(
        t("抱着空盘子，又心疼又生气，一顿一顿地说话", "Hug the empty tray. You're heartbroken, you're furious, and you speak in dramatic bursts."),
        s(t("我的！布丁！四十年！从来没有！在十二点以前！不见过！", "My! Flan! Forty years! It has NEVER! Once! Vanished before midnight!"), t("表弟，你说在厨房帮忙，帮了什么忙？", "JR, you said you were helping in the kitchen. Helping with what?")),
        s(t("我一直守着炉子！做法？祖传的！十二个蛋黄，一包……一片爱心！", "I never left that stove! The recipe? My mother's! Twelve egg yolks and one packet... one pinch of love!"), t("姨妈，大半夜的，你戴墨镜干什么？", "Baby, it's the middle of the night. Why are you wearing sunglasses?")),
        s(t("第二盘不许动！谁的脸红了？谁在喝水？我全看见了！", "Nobody touch the second one! Who's gone red? Who's drinking water? I see everything!"), t("表弟，你怎么一口气喝了三杯牛奶？", "JR, why have you just drunk three glasses of milk?")),
        s(t("五、四、三、二、一！圣诞快乐！……谁吃的，明天洗碗！", "Five, four, three, two, one! Merry Christmas! ...And whoever ate it washes up tomorrow!"), t("是谁？外婆不生气，就问一句：甜不甜？", "So who was it? Lola isn't angry. Just tell me: was it sweet enough?")),
      ),
      r(
        t("大半夜戴着墨镜，嗓门洪亮，句句「在马尼拉啊……」", "Wear sunglasses at midnight, speak at full volume, and start with “In Manila...”"),
        s(t("在马尼拉啊，布丁都是一人一盘！……所以这盘，是谁一个人吃的？", "In Manila, everyone gets a whole tray! ...So which of you thought this was Manila?"), t("表弟，你的勺子，怎么比汤碗还大？", "JR, why's your spoon bigger than my shoe?")),
        s(t("我在客厅包礼物！是包包！真皮的！别摸！也别闻！", "I was wrapping presents! It's a handbag! Real leather! Don't touch it! And don't smell it!"), t("外婆，今年的布丁，颜色怎么这么均匀？", "Mama, why's the flan such an even colour this year?")),
        s(t("辣椒？！在马尼拉啊，我天天吃辣！……谁把暖气开这么大？", "Chili?! In Manila I eat chili every day! ...Who turned up the heat in here?"), t("外婆，您放了几个辣椒？我替别人问的！", "Mama, how many chilis did you put in? I'm asking for someone else!")),
        s(t("五、四、三、二、一！圣诞快乐！包包要是掉色，别找我！", "Five, four, three, two, one! Merry Christmas! If the colour comes off that bag, don't call me!"), t("谁在流汗？要不要对着我的墨镜照一照？", "Who's sweating? Want to check yourself in my sunglasses?")),
      ),
      r(
        t("腮帮子鼓鼓的，手背在身后，说话含含糊糊", "Keep your cheeks full and your hands behind your back, and mumble everything."),
        s(t("（含糊）不四我！……（咽）不是我！我在看着火腿！", "(mouth full) Mm-mm! ...(gulp) Not me! I was watching the ham!"), t("姨妈，你去拿冰块，拿了十五分钟？", "Tita, you went to get ice. For fifteen minutes?")),
        s(t("火腿好好的！整整一只！……从这边看，是整整一只！", "The ham's fine! It's a whole ham! ...From this side, it's a whole ham!"), t("外婆，垃圾桶里那个粉红色的盒子，是什么？", "Lola, what's that little pink box in the bin?")),
        s(t("我脸红是因为……圣诞节！红色喜庆！（拼命扇风）", "My face is red because... it's Christmas! Red's festive! (fans himself wildly)"), t("姨妈，你的墨镜怎么起雾了？", "Tita, why have your sunglasses steamed up?")),
        s(t("五、四、三、二、一！圣诞快乐！多吃菜，少……少转那只火腿！", "Five, four, three, two, one! Merry Christmas! Eat up, and... don't turn the ham round!"), t("是谁吃的？下次能不能叫上我？", "Who ate it? And next time, could you call me?")),
      ),
      r(
        t("撑得直揉肚子，谁递吃的都说「一小口，一小口」", "Rub your stuffed belly. Whenever anyone offers you food: “Just a tiny bit.”"),
        s(t("布丁没了？太……太可惜了！（松一口气）我还特地留了肚子！", "No flan? What... what a shame! (sighs with relief) And I'd saved room!"), t("外婆，您做布丁的时候，我怎么没闻到香草味？", "Lola, when you were making it, why couldn't I smell any vanilla?")),
        s(t("我八点就来了！一直坐在沙发上！站不起来……不想起来！", "I've been on this sofa since eight! I can't get up... I don't WANT to get up!"), t("表弟，火腿转过来给我看看，行吗？", "JR, could you turn that ham round for me?")),
        s(t("还有第二盘？！……一小口就行！求你了，一小口！", "There's a second one?! ...Just a tiny bit! Please. A TINY bit!"), t("姨妈，要是辣着了，吃块布丁压一压？", "Tita, if your mouth's on fire, how about some flan?")),
        s(t("五、四、三、二、一！圣诞快乐！明年我空着肚子来！", "Five, four, three, two, one! Merry Christmas! Next year I'm coming on an empty stomach!"), t("一个人吃掉一整盘，我佩服你。怎么做到的？", "Whoever ate the whole tray, I salute you. How did you do it?")),
      ),
    ],
    culprit: [
      t("边擦嘴角边发誓：「我一直在看着火腿！」", "Swear while you wipe the corner of your mouth: “I was watching the ham the whole time!”"),
      t("一听有辣椒，你憋得满脸通红，还说「不辣，一点都不辣」。", "When you hear about the chili, go bright red and say, “It isn't hot. It isn't hot at all.”"),
    ],
  },

  "ph-balikbayan-box": {
    roles: [
      r(
        t("拿着长长的清单一项一项念，谁看箱底你就咳嗽", "Read your long packing list item by item. Cough whenever anyone looks at the bottom of the box."),
        s(t("超重十公斤？！不可能！清单上都是轻的！毛巾，洗发水……二十瓶！", "Ten kilos over?! Impossible! It's all light! Towels, shampoo... twenty bottles!"), t("儿子，你那包「送给表弟们的」，怎么要两个人抬？", "Son, that bag “for the cousins”. Why did it take two people to lift?")),
        s(t("我就放了糖和牙膏！箱底？箱底只有……一张纸！很轻的纸！", "I only put in candy and toothpaste! The bottom? That's just... a piece of paper! Very light paper!"), t("儿子，你早上从车库搬了什么进来？", "Son, what did you carry in from the garage this morning?")),
        s(t("二十块一公斤？！那……拿两瓶洗发水出来！不许翻到底！", "Twenty dollars a kilo?! Then... take out two shampoos! But nobody digs to the bottom!"), t("儿子，你那件旧外套，表弟真的会穿吗？", "Son, would your cousin really wear that old coat?")),
        s(t("妹妹，东西收好！信……心意也收好！姐姐想你！", "Sister, enjoy everything! And read the lett... the love in it! I miss you!"), t("是谁放的？能不能让我补到清单上？", "Who put it in? May I at least add it to my list?")),
      ),
      r(
        t("一脸无辜，反复讲道理：「衣服哪有重量？」", "Look innocent and keep explaining: “Clothes don't weigh anything!”"),
        s(t("衣服哪有重量？我就放了几件！……三十件！都是棉的！", "Clothes don't weigh anything! I only put in a few! ...Thirty! But they're cotton!"), t("妈妈，二十瓶洗发水，老家买不到吗？", "Mum, twenty bottles of shampoo. Can't they buy it there?")),
        s(t("我放的都是好东西！八成新！……上高中那会儿，八成新！", "It's all good stuff! Nearly new! ...It was nearly new in high school!"), t("妈妈，你昨晚一个人坐在箱子旁边，写什么呢？", "Mum, you sat by this box all alone last night. What were you writing?")),
        s(t("要不……我们坐到箱子上压一压？压扁了，是不是就轻了？", "What if we all... sit on it? If it's flatter, isn't it lighter?"), t("妈妈，箱底「咣当」响的，是什么？", "Mum, something's clanking at the bottom. What is it?")),
        s(t("表弟们，衣服随便穿！别看上面印的字！那时候我……喜欢恐龙！", "Cousins, help yourselves! And ignore what's printed on them! I was... really into dinosaurs!"), t("谁放的？要不要我帮你偷偷搬出来？", "Who put it in? Shall I help you sneak it back out?")),
      ),
      r(
        t("攥着一大卷胶带，谁想开箱，你就再缠两圈", "Grip a giant roll of tape. If anyone wants to open the box, wrap it round twice more."),
        s(t("已经封好了！三卷胶带！打不开了！……超重？那是胶带重！", "It's sealed! Three rolls of tape! It can't be opened! ...Too heavy? That's the tape!"), t("老婆，你的清单，怎么还有第二页？", "Honey, why's there a second page to your list?"), 0),
        s(t("我就负责封箱！罐头？什么罐头？午餐肉……午饭吃了没有？", "I only did the tape! Cans? What cans? Luncheon m... have we had lunch?"), t("儿子，你的房间，怎么突然空了一半？", "Son, why's your room suddenly half empty?")),
        s(t("我出钱！别开箱！多少钱都行！……二百块？！那打开吧！", "I'll pay! Don't open it! Whatever it costs! ...Two hundred?! Open it!"), t("老婆，箱底那个信封，写着谁的名字？", "Honey, there's an envelope at the bottom. Whose name is on it?"), 0),
        s(t("老同学，东西寄出来了，别声张！……各位亲戚，大家好！", "Old friend, it's on its way, keep it quiet! ...I mean, hello to all the family!"), t("谁放的？再不说，我可就封上了？", "Who put it in? If nobody says, shall I just tape it shut?")),
      ),
    ],
    culprit: [
      t("竖起三根手指发誓：「我只放了几包巧克力！」另一只手一直在揉腰。", "Swear with three fingers up: “I only put in some chocolate!” Rub your sore back with the other hand."),
      t("有人要开箱，你就整个人趴上去：「拆了会碎的！」", "If anyone wants to open it, throw yourself across the box: “Everything will break!”"),
    ],
  },

  "ph-debut-eighteen-roses": {
    roles: [
      r(
        t("提着长裙，努力保持淑女的微笑，越来越慌", "Hold up your gown and keep smiling like a princess while you slowly panic."),
        s(t("（微笑）第十八位……是谁？我认识吗？我应该认识吗？", "(smiling) Number eighteen is... who? Do I know him? Should I know him?"), t("表哥，名单在你手里，你没提前看过吗？", "Cousin, you've got the list. Didn't you read it beforehand?")),
        s(t("我就看过蜡烛那张名单！改了一点点……标点！", "I only looked at the candles list! I changed one tiny... comma!"), t("姨妈，你说一切都在计划里，这个也在吗？", "Tita, you said everything's going to plan. Is this in the plan?")),
        s(t("（小声）我要跟他跳吗？……等等，他跳得还挺好？！", "(whispers) Do I have to dance with him? ...Wait, he's really good!"), t("爸爸，你什么时候学会转圈的？", "Dad, when did you learn to spin like that?")),
        s(t("谢谢大家！谢谢十八位……（看名单）十七位，加一位！", "Thank you, everybody! Thank you to all eighteen... (checks list) all seventeen, plus one!"), t("是谁加的？今天我生日，告诉我，好不好？", "Who added him? It's my birthday. Won't you tell me?")),
      ),
      r(
        t("对着对讲机发号施令：「一切尽在掌控！」", "Give orders into your walkie-talkie: “Everything is under control!”"),
        s(t("（对讲机）停音乐！第十八位是谁？！……一切尽在掌控！", "(into walkie-talkie) Cut the music! WHO is number eighteen?! ...Everything's under control!"), t("表哥，我给你的是打印的，这行怎么是手写的？", "Cousin, I gave you a printed list. Why's this line handwritten?")),
        s(t("我忙着呢！花、蛋糕、裙子……桌裙！桌子的裙子！", "I was busy with the flowers, the cake, the dress... the dressing! For the salad!"), t("寿星，你半夜打电话给我，说要删掉谁？", "Birthday girl, you called me at midnight wanting someone off a list. Who was it?"), 0),
        s(t("（对讲机）灯光给他！音乐给他！……他这身西装，没花我的预算吧？", "(into walkie-talkie) Lights on him! Music! ...That suit didn't come out of my budget, did it?"), t("爸爸，你跳得这么好，跟谁练的？", "Dad, you're very good at this. Who's been teaching you?")),
        s(t("祝你永远漂亮！今天每一分钱，都花在你身上！……和我身上！", "May you always be this beautiful! Every cent went on you! ...And a few on me!"), t("谁动过我的名单？要不要我把你换到厨房那桌？", "Who touched my list? Shall I move you to the table by the kitchen?")),
      ),
      r(
        t("嘻嘻哈哈地拿着话筒，每次念错名字就大笑", "Grin into your microphone. Every time you get a name wrong, laugh very loudly."),
        s(t("第十八位，有请……哈哈哈！这个名字我练过！真练过！", "And number eighteen is... ha ha ha! I've practised this one! I really have!"), t("姨妈，名单是你给的，这个人是你请的吧？", "Tita, the list came from you. So you invited him, didn't you?")),
        s(t("名单没离开过我！……就在蛋糕旁边放了一会儿！半个小时！", "That list never left my hands! ...I only put it by the cake for a moment! Half an hour!"), t("爸爸，你刚才拿着笔，写什么呢？", "Uncle, you had a pen earlier. What were you writing?")),
        s(t("让我们欢迎……先生，您的名字怎么念？哈哈哈！", "Please welcome... sir, how do you pronounce your name? Ha ha ha!"), t("寿星，要不要介绍一下你的舞伴？", "Birthday girl, would you like to introduce your partner?"), 0),
        s(t("十八岁快乐！我念错的名字，都是……送你的惊喜！", "Happy eighteenth! Every name I got wrong was... a surprise for you!"), t("谁加的？话筒给你，自己来念一遍，好不好？", "Who added him? Here's the mic. Want to read it out yourself?")),
      ),
      r(
        t("一边拽领带，一边偷偷踩舞步：「一、二、三……」", "Tug at your tie and secretly practise your waltz: “One, two, three...”"),
        s(t("第十八支舞？最后一支不是我吗？！一、二、三……我都准备好了！", "The eighteenth dance? Isn't the last one mine?! One, two, three... I was all ready!"), t("姨妈，我怎么被挤到第十七个了？", "Gina, why have I been bumped to number seventeen?")),
        s(t("我没碰名单！我在走廊……散步！转着圈散步！", "I never touched the list! I was in the hall... taking a walk! In circles! To music!"), t("女儿，你怎么老问我礼拜二去哪儿了？", "Sweetheart, why do you keep asking where I go on Tuesdays?"), 0),
        s(t("他这个转身，重心不对！老师说过……我是说，我觉得！", "That turn of his... his weight's all wrong! My teacher said... I mean, I think!"), t("表哥，音乐放慢一点，让我上，行不行？", "Nephew, slow the music down. Can I cut in?")),
        s(t("女儿，你十八岁了。……（踩到自己的脚）第一支舞，永远是我的。", "Sweetheart, you're eighteen. ...(steps on own foot) I'll always be your first dance."), t("谁加的？我不生气。……他会跳探戈吗？", "Who added him? I'm not angry. ...Does he tango?")),
      ),
      r(
        t("不停帮她整理裙子，眼睛老往她哥哥那边飘", "Keep fixing her dress while your eyes drift over to her brother."),
        s(t("别慌，有我呢！裙子没皱！……你哥的西装，也没皱！", "Don't panic, I'm here! Your dress is perfect! ...So's your brother's suit!"), t("叔叔，您怎么一直在数「一、二、三」？", "Sir, why do you keep counting to three?"), 3),
        s(t("我一直在后台陪你哥……陪你！陪你换衣服！", "I was backstage with your brother... with YOU! Helping you change!"), t("表哥，名单放在蛋糕旁边，谁去切过蛋糕？", "Emcee, you left that list by the cake. Who went near the cake?")),
        s(t("这位先生是谁？不是我请的！我请的人……就在那边！", "Who is he? I didn't invite him! The one I invited is... right over there!"), t("寿星，你哥什么时候上去跳？", "Birthday girl, when's your brother dancing?"), 0),
        s(t("生日快乐！我们永远是姐妹！……说不定，还是亲戚！", "Happy birthday! We'll always be sisters! ...Maybe even in-laws!"), t("谁加的名字？我懂，有些事就是藏不住，对吧？", "Who added him? I understand. Some things are just hard to hide, aren't they?")),
      ),
      r(
        t("拄着拐杖，一有空当就掏稿子：「我简单说两句……」", "Lean on your cane. The moment there's a pause, take out your speech: “Just a few words...”"),
        s(t("既然大家都停了，我就简单说两句！那是一九五八年……", "Since everyone's stopped, just a few words! It was nineteen fifty-eight..."), t("表哥，你念的那个名字，是不是我的老同学？", "Grandson, that name you read. Could he be my old classmate?")),
        s(t("我在第一排背稿子！二十页……二十行！很短的！", "I was in the front row learning my speech! Twenty pages... twenty lines! Very short!"), t("最好的朋友，你跟我孙子，怎么戴一样的手链？", "My dear, why are you and my grandson wearing matching bracelets?")),
        s(t("小伙子，坐我旁边！想不想听一九五八年的事？", "Young man, come and sit by me! Would you like to hear about nineteen fifty-eight?"), t("姨妈，我的发言，是不是就安排在现在？", "Gina, isn't this when I'm down to speak?")),
        s(t("外孙女，我只说一句。（翻二十页）……我爱你。", "My granddaughter, I'll say just one thing. (turns twenty pages) ...I love you."), t("是谁加的？站起来，我给你讲个故事？", "Who added him? Stand up. Shall I tell you a story?")),
      ),
    ],
    culprit: [
      t("两手一摊：「名单最后是主持人定的！」可你手上有墨水。", "Spread your hands: “The emcee had the final list!” There's ink on your fingers."),
      t("那位先生一进门，你第一个招手，再赶紧装作在扇风。", "When he walks in, be the first to wave. Then pretend you were fanning yourself."),
    ],
  },

  "kr-chuseok-jeon": {
    roles: [
      r(
        t("边数煎饼边说话，像检阅一样走来走去", "Count under your breath and walk up and down as if inspecting the troops."),
        s(t("二十八、二十九……刚才有四十一个！祖宗还没吃，谁先吃了？", "Twenty-eight, twenty-nine... there were forty-one! Who's eating before the ancestors do?"), t("孙子，你在门口转了八圈，找什么？", "Grandson, that's eight times you've walked past this door. What are you looking for?")),
        s(t("每一个都是我亲手煎的！你们看，多圆……圆得像机器做的！", "I fried every one by hand! Look how round this is... as if a machine made it!"), t("大儿媳，垃圾桶里怎么有股糊味？", "Daughter-in-law, why does that bin smell of burning?")),
        s(t("手都伸出来，我闻！……怎么有股纸盒味？那是……新香料！", "Hands out, all of you! Let me smell! ...Cardboard? That's... a new spice!"), t("孙子，你敬礼的那只手，怎么油乎乎的？", "Grandson, why's your saluting hand so greasy?")),
        s(t("祖宗保佑大家平安！今年的煎饼，有几个……特别现代！", "May our ancestors keep you all safe! As for the jeon this year, a few are... very modern!"), t("谁偷吃的？八十个碗，自己去洗，好不好？", "Who's been eating them? There are eighty dishes over there. Off you go?")),
      ),
      r(
        t("举着锅铲，满脸疲惫：「我五点就起来了。」", "Hold up your spatula, exhausted, and remind everyone: “I've been up since five.”"),
        s(t("我五点就起来了！煎一个，少一个！我还以为我在做梦！", "I've been up since five! I fry one, and one disappears! I thought I was dreaming!"), t("奶奶，您是几点数的？", "Grandma, what time did you count them?")),
        s(t("我一直盯着锅！第二集……第二锅，特别感人！", "I was watching the pan! Episode two... batch two was very moving!"), t("孙子，你的嘴怎么一直在动？", "Soldier, why's your mouth still moving?")),
        s(t("闻我的手？当然全是油！我煎了两个小时！这不算证据！", "Smell my hands? Of course they're oily! I've been frying for two hours! That's not evidence!"), t("奶奶，这几个煎饼，怎么一个比一个圆？", "Grandma, why are these ones so perfectly round?")),
        s(t("祝全家健康！明年……给祖宗点外卖，行不行？", "Good health to everyone! Next year... could the ancestors have takeout?"), t("谁吃的？我不生气，你就说，好不好吃？", "Who ate them? I'm not angry. Just tell me: were they good?")),
      ),
      r(
        t("站军姿，喊「报告！」，腮帮子一鼓一鼓的", "Stand to attention and shout “Reporting!” while your cheeks are suspiciously full."),
        s(t("报告！厨房门口一切正常！（咽）……闻起来特别正常！", "Reporting! All quiet at the kitchen door! (gulp) ...And it smells wonderful!"), t("大儿媳，锅铲一直在您手里，您尝了几个？", "Ma'am, you've had the spatula all morning. How many have you tasted?")),
        s(t("报告！我来过三次！看煎饼，看奶奶，顺便问问……零花钱！", "Reporting! I came by three times! To see the jeon, to see Grandma, and about... my holiday money!"), t("奶奶，您早上提着超市的袋子，里面是什么？", "Grandma, you came in with a supermarket bag this morning. What was in it?")),
        s(t("报告！我的手洗过了！用洗洁精！洗了三遍！", "Reporting! I've washed my hands! With dish soap! Three times!"), t("大儿媳，您的手机上，怎么全是油指印？", "Ma'am, why's your phone covered in greasy fingerprints?")),
        s(t("报告祖宗！明年我不偷……不偷懒！第一个来煎！", "Reporting to the ancestors! Next year I won't sneak... sleep in! I'll be first at the stove!"), t("是谁偷吃的？敢不敢出列？", "Who was it? Do you dare step forward?")),
      ),
      r(
        t("盯着手机看棒球，叫你要慢三秒才抬头", "Stay glued to the baseball on your phone. Look up three seconds late every time."),
        s(t("……啊？谁出局了？……哦，煎饼啊。", "...Huh? Who's out? ...Oh. The jeon."), t("孙子，你在部队里，一顿能吃几个？", "Nephew, how many of these could you eat at a time in the army?")),
        s(t("我一直在客厅！第七局！进厨房是倒水！没退……没退场！", "I was in the living room! Seventh inning! The kitchen? For water! I never cancell... never left!"), t("大儿媳，你刚才在厨房哭，是煎饼，还是电视剧？", "I heard you crying in the kitchen. Was it the jeon, or a drama?")),
        s(t("还要数？！……那等这一局打完再数，行吗？", "You're going to count?! ...Could we finish this inning first?"), t("奶奶，供桌底下那个盒子，怎么有条形码？", "Mother, why's there a barcode on that box under the altar?")),
        s(t("祝全家旅途愉快！……我是说，家里最好，哪儿也不用去！", "I wish us all a pleasant trip! ...I mean, home's best! Who needs to go anywhere?"), t("谁吃的？能不能在第八局以前承认？", "Who ate them? Could you own up before the eighth inning?")),
      ),
    ],
    culprit: [
      t("先抿掉嘴上的油，再说：「我一早上都在看供桌！」", "Lick the grease off your lips first, then say: “I've been minding the altar all morning!”"),
      t("有人要闻手，你就使劲往裤子上蹭，再去闻别人的。", "When they want to smell hands, wipe yours hard on your trousers, then go and sniff somebody else's."),
    ],
  },

  "kr-hoesik-card": {
    roles: [
      r(
        t("满身翻口袋，一边鞠躬一边赔笑，越说越快", "Pat every pocket you've got, bow, smile, and talk faster and faster."),
        s(t("公司卡呢？！刚才还在桌上！没有卡，今晚谁请客？！我吗？！", "Where's the company card?! It was on the table! Without it, who's paying tonight?! Me?!"), t("新来的，你刚才擦桌子，擦到什么硬的没有？", "New hire, you wiped the table just now. Did you feel anything card-shaped?")),
        s(t("我去了趟洗手间，卡就没了！这卡我只请过客户！还有家……加班的！", "I went to the washroom and it was gone! I only use it for clients! And my fam... my famous team!"), t("科长，第一轮的账，是谁去结的？", "Section chief, who went up to pay for round one?")),
        s(t("部长您来了！请坐！卡？卡好得很！它在……休息！", "Welcome, sir! Have a seat! The card? It's perfectly well! It's... resting!"), t("新来的，给部长倒酒，手怎么抖成这样？", "New hire, you're pouring for the boss. Why are you shaking?")),
        s(t("（举杯）为了部门！为了团结！为了……谁先垫一下！", "(raises glass) To the team! To unity! To... whoever can cover this for now!"), t("谁找到卡，我请他吃饭！用我自己的钱！是谁？", "Whoever finds it, dinner's on me! With my own money! Who's got it?")),
      ),
      r(
        t("不停给大家倒水，一被点名就「唰」地站起来", "Keep refilling everybody's water. Leap to your feet whenever you're spoken to."),
        s(t("（站起来）是！我没看见卡！我只看见了水杯！都满了！", "(leaps up) Yes! I haven't seen the card! I've only seen glasses! They're all full!"), t("科长，您一直没动过，卡会不会在您底下？", "Section chief, you haven't moved all night. Could you be sitting on it?")),
        s(t("我去倒水了！还接了个电话！说下个月……下个月天气好！", "I went for water! And took a call! About next month... the weather! It's going to be lovely!"), t("组长，上个月那张收据，怎么有儿童套餐？", "Team leader, last month's receipt had a kids' meal on it. Who was the client?")),
        s(t("部长好！请喝水！再喝一杯！……喝饱了，就不用点菜了！", "Good evening, sir! Have some water! Have some more! ...Then you won't need to order!"), t("科长，这家店，您怎么连后门都知道？", "Section chief, how come you even know the back door of this place?")),
        s(t("（举杯）感谢大家照顾！我会想念……我会努力的！", "(raises glass) Thank you for looking after me! I'll miss y... I'll do my best!"), t("请问是哪位前辈拿了？要不要先喝杯水？", "Excuse me, which of you took it? Would you like some water first?")),
      ),
      r(
        t("慢悠悠地翻肉，句句都是人生哲理", "Turn the meat slowly, and make everything a lesson about life."),
        s(t("（翻肉）卡丢了。二十年了，我只学会一件事：肉不等人。", "(turns the meat) The card's gone. Twenty years have taught me one thing: pork waits for no one."), t("组长，你今天忘了伞，忘了手机，卡是不是也忘了？", "Team leader, you forgot your umbrella and your phone today. Did you forget the card too?")),
        s(t("我一直在烤肉。这家的肉好，因为他是我小……是个小心的人。", "I've been at the grill. The meat's good here because the owner's my bro... my kind of cook."), t("新来的，你一晚上接了三个电话，谁打来的？", "New hire, that's three phone calls tonight. Who's been ringing you?")),
        s(t("部长，先吃肉。钱的事，像油烟一样，会散的。", "Have some meat, sir. Money troubles are like smoke. They drift away."), t("组长，你笑得这么用力，脸不酸吗？", "Team leader, that's a very big smile. Doesn't your face hurt?")),
        s(t("（举杯）人生就像烤肉：不能翻得太早，也不能……第一个去结账。", "(raises glass) Life is like a barbecue. Never turn it too early. And never be first to the till."), t("口袋最沉的那位，你的心沉不沉？", "To the one with the heaviest pocket: is your heart heavy too?")),
      ),
      r(
        t("过分热情，逮着谁都打听：「听说有人要升了？」", "Be far too friendly, and fish for news from everyone: “So, any promotions coming?”"),
        s(t("我就是路过！喝一杯就走！……卡丢了？那还升不升……没事没事！", "I was only passing! Just one drink! ...The card's gone? So does the promotion... never mind!"), t("组长，丢了公司卡，会不会影响升职？", "Team leader, would losing a company card affect a promotion?")),
        s(t("我去别的桌敬酒了！顺便打听……顺便祝福了几句！", "I was at another table, having a drink and finding out... finding them delightful!"), t("科长，这家老板怎么管您叫「姐夫」？", "Section chief, why does the owner here call you brother?")),
        s(t("部长！太巧了！您也来了！正好，升职的事……干杯！", "Sir! What a coincidence! Since you're here, about that promotion... cheers!"), t("新来的，听说你下个月就不来了？", "New hire, I hear we won't be seeing you next month?")),
        s(t("（举杯）祝贵部门步步高升！……所以，到底谁升？", "(raises glass) May your whole team rise and rise! ...But who, exactly?"), t("谁拿了卡？悄悄告诉我，我只跟一个人说，行吗？", "Who's got the card? Whisper it to me. I'll only tell one person. All right?")),
      ),
      r(
        t("端着盘子不停加菜，一提账单就喊「再来点泡菜！」", "Keep bringing more dishes. Whenever the bill comes up: “More kimchi, everyone?”"),
        s(t("卡？没看见！来，再加两盘五花肉！……这两盘也记上！", "A card? Haven't seen it! Here, two more plates of pork belly! ...I'll put those on the bill!"), t("隔壁部门的，你坐下的时候，底下是不是响了一声？", "You from the other team, didn't something crack when you sat down?")),
        s(t("第一轮有人来结过账！手上全是油！是谁？……再来点泡菜！", "Somebody did come up to pay for round one! With greasy hands! Who? ...More kimchi, everyone?"), t("科长，今晚的肉，姐夫……您还满意吗？", "Section chief, is the meat all right, bro... sir?")),
        s(t("部长来了！加三副碗筷！加四盘肉！账单……换张长的！", "The boss is here! Three more sets of chopsticks! Four more plates! And a longer... bill!"), t("组长，没有公司卡，刷您自己的，好不好？", "Team leader, if there's no company card, how about your own?")),
        s(t("（举杯）祝大家身体健康，天天聚餐！每次都来我这儿！", "(raises glass) Good health to you all, and a team dinner every night! Here, every time!"), t("谁拿了卡？能不能先刷一下，我要关门了？", "Who's got it? Could you just tap it? I'd like to close up.")),
      ),
    ],
    culprit: [
      t("举起两只手：「我一直在烤肉，全是油！」可手上粘着一张小票。", "Hold up both hands: “I've been grilling! Look at this grease!” There's a receipt stuck to one of them."),
      t("朝空盘子努努嘴：「刚才收过桌子，会不会一起收走了？」", "Nod at the empty plates: “They cleared the table just now. Maybe it went with the dishes?”"),
    ],
  },

  "kr-drama-finale-spoiler": {
    roles: [
      r(
        t("像法官一样敲桌子：「追剧团，有规矩！」", "Bang the table like a judge: “This watch party has RULES!”"),
        s(t("谁发的？！「我就知道是他」？！规矩第一条：不许偷看！", "Who sent this?! “I knew it was him”?! Rule number one: no peeking!"), t("嘴最快的，你今天怎么一句话都没说？", "You never stop talking. So why have you been so quiet today?")),
        s(t("我昨晚十点就睡了！看完片头……看完天气预报就睡了！", "I was asleep by ten! Straight after the opening cred... the weather forecast!"), t("嘴最快的，你说追到第十五集了，男主角叫什么？", "You say you're up to episode fifteen. So what's the hero's name?")),
        s(t("两个结局？！都投大团圆！第一个镜头就很……我猜会很幸福！", "Two endings?! We're voting for the happy one! That first shot was so... would be so happy!"), t("嘴最快的，你想投哪个？为什么？", "And you, which one are you voting for? Why that one?")),
        s(t("我猜他会在雨里等她！……就是猜！第一分钟……第一感觉！", "My guess? He waits for her in the rain! ...It's only a guess! My first min... my first instinct!"), t("偷看的人，周五的零食归你买，行不行？", "Whoever peeked, you're buying Friday's snacks. Fair?")),
      ),
      r(
        t("说话像开了倍速，说到一半双手捂住自己的嘴", "Talk at double speed, then clap both hands over your own mouth halfway through."),
        s(t("不是我不是我不是我！我要是知道结局，早就……（捂嘴）说了！", "Not me not me not me! If I knew the ending, I'd have... (covers mouth) told you already!"), t("团长，这条是半夜一点发的，你怎么知道的？", "Captain, that was posted at one in the morning. How come you saw it?")),
        s(t("我昨晚在补前十五集！三分钟一集……我看得很快！", "I was catching up on all fifteen episodes! Three minutes each... I'm a very fast watcher!"), t("团长，规矩是你定的，你自己忍得住吗？", "Captain, you made the rule. Could you stick to it yourself?")),
        s(t("两个结局？！解说的没说啊！……我是说，没人说啊！", "Two endings?! The recap didn't say! ...I mean, nobody said!"), t("团长，第一个镜头是什么样，你怎么知道？", "Captain, how do you know what the first shot looks like?")),
        s(t("我猜……男主角和女主角在一起了！他们叫什么来着？", "My guess: the hero and the heroine get together! What are their names again?"), t("谁的眼睛肿得像核桃？要不要照照镜子？", "Whose eyes are as puffy as dumplings? Want to check a mirror?")),
      ),
      r(
        t("抱着胳膊装高冷，一提男主角就两眼放光", "Fold your arms and act above it all. Light up the moment anyone mentions the lead actor."),
        s(t("韩剧？无聊。……他哭的那段，在第几分钟？我随便问问。", "K-dramas? Boring. ...What minute does he cry? Just asking."), t("嘴最快的，你从来不打标点，这条怎么有句号？", "You never use punctuation. How come this message has a full stop?")),
        s(t("我昨晚在看书。书名？《我们的欧巴》……《我们的历史》！", "I was reading a book. What was it called? “Our Oppa”... “Our Opera”! It's about music!"), t("团长，你房间里昨晚怎么有片头曲？", "Captain, I heard the theme song coming from your room last night. Why?")),
        s(t("投票？幼稚。……是一人一票，还是可以投一百票？", "Voting? How childish. ...Is it one vote each, or can I vote a hundred times?"), t("嘴最快的，第八集他送她什么？你答得出来吗？", "You, what does he give her in episode eight? Do you even know?")),
        s(t("我猜他会笑。左边嘴角先动。……怎么了？谁都知道啊！", "My guess? He smiles. Left side first. ...What? Everybody knows that!"), t("偷看的那位，他最后……帅不帅？", "Whoever peeked: at the end, did he... look good?")),
      ),
    ],
    culprit: [
      t("说那条消息发错了群：「我说的是另一部剧！悬疑的！」", "Say you sent it to the wrong chat: “I meant a different show! A crime one!”"),
      t("有人看你的肿眼睛，你就打喷嚏：「花粉！是花粉！」", "When anyone looks at your puffy eyes, sneeze: “It's pollen! Only pollen!”"),
    ],
  },

  "jp-hanami-bento": {
    roles: [
      r(
        t("困得直点头，句句鞠躬道歉，声音越来越小", "Nod off, bow, and apologize in every line, more and more quietly."),
        s(t("对不起！我四点就来占位置了！眼睛都没闭……没离开过！", "I'm so sorry! I've been guarding this spot since four! I never closed my... I never left!"), t("前辈，您早上带了个很大的包，里面是什么？", "Senior, you came with a very big bag this morning. What's in it?")),
        s(t("对不起！八点到十点，我在……深度思考！会打呼噜的那种！", "I'm so sorry! From eight to ten I was... deep in thought! The kind where you snore!"), t("课长，您说是最贵的便当，盒子怎么是塑料的？", "Section manager, you said these were the best bentos in town. So why are the boxes plastic?")),
        s(t("信？！对不起！我没看见信！我还以为便当……是我梦见的！", "A letter?! I'm so sorry! I never saw a letter! I thought the whole bento was... a dream!"), t("派遣员工，您口袋里那张白纸，是不是信？", "Temp, that sheet of paper in your pocket. Is that the letter?")),
        s(t("部长，对不起！明年我不睡……我不让别人睡在这儿！", "Sir, I'm so sorry! Next year I won't fall asl... I won't let anyone else sleep here!"), t("谁的嘴角还有米粒？对不起，我就问问！", "Who's still got rice on their chin? I'm so sorry. I'm only asking!")),
      ),
      r(
        t("五秒看一次表，说话像在做危机汇报", "Check your watch every five seconds. Talk as if you're briefing the board on a crisis."),
        s(t("情况非常严重！第一，部长的便当没了！第二，我也完了！", "The situation is critical! One: the boss's bento is gone! Two: so am I!"), t("新员工，你四点就来了，盒子是什么时候空的？", "New hire, you've been here since four. When was this box emptied?")),
        s(t("我上午去取便当！一家很高级的店！二十四小时营业的那种！", "I was collecting the bentos! From a very exclusive place! The kind that's open twenty-four hours!"), t("前辈，大家都没动筷子，你怎么已经饱了？", "Senior, nobody's started eating. So why are you full?")),
        s(t("信必须找到！谁找到，我请他吃……真正高级的便当！", "We must find that letter! Whoever does gets... a REAL gourmet bento!"), t("派遣员工，你一直往垃圾桶那边看，看什么？", "Temp, you keep looking over at the bins. What's in there?")),
        s(t("部长，便当化作春风了。您太太的心意，我们都感受到了！", "Sir, your bento has joined the spring breeze. But we all felt your wife's love!"), t("再问一次，谁吃的？我不会写进考核……应该不会？", "Once more: who ate it? It won't go in your review... probably!")),
      ),
      r(
        t("慢悠悠地吃自己的饭团，一副什么都看透了的样子", "Munch your own rice ball slowly, looking as though nothing could surprise you."),
        s(t("（咬饭团）哦，空了。樱花会落，便当会没。人生。", "(bites rice ball) Oh. Empty. Blossoms fall, bentos vanish. Such is life."), t("课长，便当上的价签，你怎么撕得这么干净？", "Section manager, you peeled the price tags off very neatly. Why?")),
        s(t("我上午在散步。饭团？自己带的。……我早就猜到了。", "I went for a walk. The rice balls? I brought my own. ...I had a feeling."), t("派遣员工，你刚才跟谁交换名片？", "Temp, who were you giving your card to just now?")),
        s(t("信啊。别急，吃个饭团。……谁擦过嘴？用什么纸擦的？", "A letter. Don't panic, have a rice ball. ...Has anybody wiped their mouth? With what?"), t("新员工，你脸上怎么印着垫子的花纹？", "New hire, why's the pattern of that tarp printed on your cheek?")),
        s(t("等部长来了，我就说实话：明年，请自己带饭。", "When he arrives I'll give him my honest advice. Next year, sir, bring your own."), t("吃了的那位，味道怎么样？我就想知道这个。", "Whoever ate it, was it any good? That's all I want to know.")),
      ),
      r(
        t("见人就双手递空气名片，客客气气，眼睛到处找下家", "Offer everyone an imaginary business card with both hands, always looking round for someone better."),
        s(t("我十一点才到！一直在认识新老板……新朋友！", "I only got here at eleven! I've been meeting new employ... new friends!"), t("新员工，我来的时候你躺着，是在看樱花吗？", "New hire, you were lying down when I arrived. Were you admiring the blossoms?")),
        s(t("口袋里的纸？是我的简……简单午餐计划！不是信！", "The paper in my pocket? It's my résu... my really simple lunch plan!"), t("课长，这张收据上，怎么写着「便利店」？", "Section manager, why does this receipt say “convenience store”?")),
        s(t("信我可以重写一封！我文笔很好！简历上……我随便说说！", "I could write a new letter! I'm an excellent writer! It says so on my... never mind!"), t("前辈，您擦手的那张纸，上面怎么有字？", "Senior, that paper you wiped your hands on. Is there writing on it?")),
        s(t("部长，我合同下个月到期！续约的事，跟便当没关系吧？", "Sir, my contract ends next month! That's nothing to do with the bento, is it?"), t("是谁吃的？快说吧，我还有名片没发完呢！", "Who ate it? Do hurry, I've still got cards to give out!")),
      ),
      r(
        t("礼貌地微笑，脚却一寸一寸地把垫子往这边挪", "Smile politely while nudging your tarp over, an inch at a time."),
        s(t("打扰了。我们离得很远，什么都没看见。……现在近了一点。", "Excuse me. We're much too far away to have seen anything. ...Well, slightly closer now."), t("新员工，你上午说梦话喊「好吃」，梦见什么了？", "New hire, you were shouting “Delicious!” in your sleep. What were you dreaming about?")),
        s(t("我们有自己的便当。垫子？是风吹过来的。很整齐的风。", "We have our own bentos. Our tarp? The wind moved it. A very tidy wind."), t("前辈，您的饭团，怎么比部长的便当还香？", "Senior, why does your rice ball smell better than his bento?")),
        s(t("信要是在我们垫子底下……那一米草地，也算我们的吗？", "If that letter's under our tarp... does that metre of grass count as ours?"), t("课长，您在出汗，要不要坐到我们这边来？", "Section manager, you're sweating. Would you like to sit on our side?")),
        s(t("部长您好！我们是邻居！明年也请多让一点……多关照！", "Good afternoon, sir! We're your neighbours! Next year, please move ov... look after us again!"), t("要是没人承认，这个位置能不能让给我们？", "If nobody owns up, may we have your spot?")),
      ),
      r(
        t("端着盘子叫卖：「三色团子！」一被问就往人手里塞一串", "Hawk your wares: “Three-colour dango!” If anyone asks you anything, hand them a skewer."),
        s(t("三色团子！……便当？没看见！要不要来一串压压惊？", "Three-colour dango! ...A bento? Never saw it! How about a skewer for the shock?"), t("派遣员工，你上午吃了我三串，还没饱吗？", "Temp, you had three of my skewers this morning. Were you still hungry?")),
        s(t("垫子上那盒团子？不是我放的！……不过打开了，就得付钱！", "That box of dango on your tarp? I didn't put it there! ...But if you've opened it, you've bought it!"), t("隔壁公司的，你们的垫子，早上不在这儿吧？", "You from next door, wasn't your tarp over there this morning?")),
        s(t("信？我用来包团子的那张……不是！那是包装纸！", "A letter? You mean the paper I wrapped the dango... no! That was wrapping paper!"), t("前辈，您好像什么都知道，怎么不说？", "Senior, you seem to know everything. Why don't you say so?")),
        s(t("部长，来一串！吃了我的团子，什么都能原谅！", "Try one, sir! After my dango, you can forgive anybody!"), t("吃便当的那位，买我十串，我就不说！是谁？", "Whoever ate it, buy ten skewers and I won't tell! Who's buying?")),
      ),
    ],
    culprit: [
      t("两手一摊：「我来的时候，盒子就是空的！」", "Spread your hands: “It was empty when I got here!”"),
      t("指着树上：「乌鸦最爱偷便当了！」说完打了个饱嗝。", "Point at the trees: “It's the crows! They love a bento!” Then let out a small burp."),
    ],
  },

  "jp-omiyage-box": {
    roles: [
      r(
        t("客客气气地介绍点心，越解释越快，越容易说漏嘴", "Introduce the sweets very politely. The more you explain, the faster you go and the more you let slip."),
        s(t("不可能！十二个人，十二个！我在老字号排了一小时队！", "Impossible! Twelve people, twelve sweets! I queued for an hour at a historic shop!"), t("实习生，你拿的时候，盒子里还剩几个？", "Intern, when you took yours, how many were left?")),
        s(t("我十点拿了我那块，抹茶的！老字号买的！袋子上的车站名……别看袋子！", "I had my matcha one at ten! From the historic shop! The station logo... never mind the bag!"), t("经理，你说戒糖了，抽屉怎么一拉就哗啦响？", "Manager, you've given up sugar. So why does your drawer rattle?")),
        s(t("部长的也打开了？！这盒是我临上车……精挑细选的！", "The boss's one too?! I grabbed that just before my trai... I chose it with such care!"), t("经理，你的领带上，怎么有一层粉？", "Manager, why's there powder on your tie?")),
        s(t("下次我买两盒！一盒放桌上，一盒锁我抽屉里！", "Next time I'm buying two boxes! One for the table, and one locked in my drawer!"), t("谁拿了两个？我不生气，好歹说句「好吃」？", "Who took two? I'm not angry. Could you at least say they were good?")),
      ),
      r(
        t("三句话一个「我戒糖了」，眼睛却离不开点心盒", "Announce “I've given up sugar” every chance you get. Never take your eyes off the box."),
        s(t("看我干什么？我戒糖三个月了！……是红豆馅吧？闻得出来。", "Don't look at me! No sugar for three months! ...It's red bean, isn't it? I can smell it."), t("出差回来的，你会不会少数了一个？", "Traveller, could you have counted wrong?")),
        s(t("我中午路过，就闻了闻！（挡住抽屉）抽屉里是……订书钉！草莓味的！", "I only walked past and had a sniff! (blocks the drawer) In there? Just... staples! Strawberry ones!"), t("实习生，你怎么一直舔嘴唇？", "Intern, why do you keep licking your lips?")),
        s(t("谁把部长的打开了？！太过分了！……里面是什么馅的？", "Who opened the boss's box?! Outrageous! ...What flavour is it?"), t("出差回来的，这盒的生产日期，怎么是昨天？", "Traveller, why does this box say it was made yesterday?")),
        s(t("下次我来管！我戒糖了，最合适！……不用数给我看！", "Next time, put me in charge! I've given up sugar, so who better? ...No need to count them!"), t("谁的垃圾桶里有两张包装纸？要不要我去看看？", "Whose bin has two wrappers in it? Shall I go and look?")),
      ),
      r(
        t("瞪大眼睛，开口先鞠躬：「对不起对不起对不起！」", "Wide eyes, and a bow before every line: “Sorry, sorry, sorry!”"),
        s(t("对不起！原来是一人一个？！我不知道！可我真的只拿了一个！", "Sorry! It's one EACH?! Nobody told me! But I really did only take one!"), t("经理，您说戒糖，那您那一份给谁了？", "Manager, if you've given up sugar, who got yours?")),
        s(t("我一点半拿了块草莓的！就一块！跟杯子一样，一个都没……弄混！", "I took one strawberry piece at one-thirty! Just the one! And I never mixed up a single... mug!"), t("出差回来的，京都的点心，盒子怎么印着东京？", "Traveller, these are from Kyoto. Why does the box say Tokyo?")),
        s(t("对不起！这盒不是我开的！我就开过……放杯子的柜子！", "Sorry! I didn't open that one! All I've opened is... the cupboard with the mugs!"), t("经理，您的手怎么伸进盒子里了？", "Manager, why's your hand in the box?")),
        s(t("对不起！下次我给每一个都贴上名字！点心和……杯子都贴！", "Sorry! Next time I'll put a name on every one! The sweets and... the mugs!"), t("谁拿了两个？对不起！您能不能也说句对不起？", "Who took two? Sorry! Could you say sorry too?")),
      ),
      r(
        t("扶着扫把慢悠悠地说话，两个口袋鼓鼓的", "Lean on your broom and speak slowly. Both your pockets are bulging."),
        s(t("哎哟，空了？我三点才上来，地上怎么已经有渣了？", "Oh dear, all gone? I only came up at three. So who's dropped these crumbs?"), t("实习生，你走一路掉一路，吃什么呢？", "Intern dear, you've left a trail of crumbs. What are you eating?")),
        s(t("两点半我在楼下擦电梯！（捂口袋）兜里是抹布！脆的……抹布！", "At two-thirty I was mopping reception! (covers pockets) These are dusters! Crunchy... dusters!"), t("经理，您的垃圾桶里天天有糖纸，是谁的？", "Manager, there are sweet wrappers in your bin every day. Whose are they?")),
        s(t("这盒我可没动！我孙子爱……我不爱吃这个口味！", "I never touched that box! My grandson loves... I don't like that flavour!"), t("出差回来的，你箱子上怎么贴着温泉酒店？", "Traveller, your suitcase has a hot spring hotel sticker on it. What's that about?")),
        s(t("下次放我那儿！我看着！一个都不会剩……不会少！", "Leave them with me next time! There won't be one left... one missing! One missing!"), t("谁拿了两个？把手伸出来，我给你擦擦？", "Who took two? Show me those sticky fingers. Shall I wipe them for you?")),
      ),
    ],
    culprit: [
      t("伸出手指发誓：「我就拿了一个！」一不小心伸成了两根。", "Hold up a finger and swear: “I only took one!” Accidentally hold up two."),
      t("拿起空盒子研究：「写着十二个，会不会只装了十一个？」", "Study the empty box: “It says twelve. What if they only packed eleven?”"),
    ],
  },

  "jp-otoshidama-envelopes": {
    roles: [
      r(
        t("一提钱就心疼地捂住口袋，每张都要数两遍", "Wince and cover your pocket whenever money comes up. Count every note twice."),
        s(t("空的？！那钱呢？！我可是一张一张数过去的！", "Empty?! Then where's the money?! I counted it out, note by note!"), t("姐姐，信封是你装的，你装的时候在看什么？", "Sis, you filled the envelopes. What were you watching while you did it?")),
        s(t("我就负责掏钱！掏了两次！心疼……心里特别高兴！", "All I did was pay! Twice! It broke my h... it warmed my heart!"), t("姐姐，你家孩子那个信封，怎么鼓鼓的？", "Sis, why's your own kid's envelope so fat?")),
        s(t("发到网上了？！快删！……点赞能换钱吗？", "It's online?! Take it down! ...Do likes pay anything?"), t("姐姐，你最会哄孩子，你去说，行不行？", "Sis, you're good with kids. Will you talk to them?")),
        s(t("新年快乐！我给你补上！一百……五十！心意是一百！", "Happy New Year! Let me make it up to you! A hundred... fifty! A hundred in spirit!"), t("装错的那位，差的钱你出，好不好？", "Whoever mixed them up, you're paying the difference. Fair?")),
      ),
      r(
        t("说话又快又干脆，谁说你家孩子都不行", "Talk fast, be brisk, and defend your own kid at every turn."),
        s(t("不可能！我装得整整齐齐，每个孩子一样多！……差不多一样！", "Impossible! I filled them perfectly! Every child got the same! ...Nearly the same!"), t("舅舅，你给我的钱，数目对吗？", "Uncle, the money you gave me. Was it all there?")),
        s(t("我一边看跨年晚会一边装的！我家孩子那份……没多装！", "I did them during the New Year's Eve show! And I did NOT put extra in my own kid's!"), t("舅舅，你递钱的时候，怎么捏着不放？", "Uncle, when you handed me the money, why wouldn't you let go?")),
        s(t("快删！……等一下，这张把我拍得挺好看，先存一下！", "Take it down! ...Wait, I look rather good in that one. Save it first!"), t("舅舅，你出点什么，孩子才肯删？", "Uncle, what will you give them to take it down?")),
        s(t("新年快乐！这份补给你！比别人多……跟别人一样多！", "Happy New Year! Here's yours! It's more than the oth... exactly the same as the others!"), t("昨晚谁看电视看得最入迷？我都听见笑声了！", "Who got the most carried away by the TV last night? I heard you laughing!")),
      ),
      r(
        t("笑眯眯的，一提钱数就装听不见：「啊？什么？」", "Beam sweetly. Go deaf whenever the amount comes up: “Eh? What's that?”"),
        s(t("空的？哎呀，可怜的孩子……啊？多少钱？我听不见！", "Empty? Oh, you poor thing... Eh? How much was in it? I can't hear you!"), t("舅舅，你今年怎么不请大家吃饭了？", "Uncle, why aren't you taking us all out for dinner this year?")),
        s(t("我在煮年糕汤！钱都给孩子了！……演唱会？什么演唱会？", "I was making the New Year soup! It all went to the children! ...Concert? What concert?"), t("姐姐，电视里唱到谁，你站起来鼓掌了？", "Older sister, who was on TV when you jumped up and clapped?")),
        s(t("网上？拍得清楚吗？把我的皱纹……把那张门票挡一挡！", "Online? Is it a clear picture? Can they cover up my wrinkles... and that ticket?"), t("舅舅，给他买台游戏机，他就删了，好不好？", "Uncle, buy them a games console and it'll come down. All right?")),
        s(t("新年快乐！给你唱首新歌！我在现场听……在电视上听的！", "Happy New Year! Let me sing you a new song! I heard it live... on TV!"), t("是谁装错的？说了，我也给你一个信封！", "Who mixed them up? Tell me and you'll get an envelope too!")),
      ),
    ],
    culprit: [
      t("推得干干净净：「我只负责写名字！」可你手上全是胶水。", "Wash your hands of it: “I only wrote the names!” But there's glue all over your fingers."),
      t("指着那堆信封：「长得都一样，谁分得清？」", "Point at the pile: “They all look the same! Who could tell?”"),
    ],
  },

  "ir-nowruz-haft-sin": {
    roles: [
      r(
        t("急得团团转，把桌上的东西挪来挪去，越摆越乱", "Fuss over the table, moving everything about until it's worse than before."),
        s(t("一、二、三……六！我的麦苗呢？！我种了整整两个星期！", "One, two, three... six! Where's my sabzeh?! Two whole weeks I grew it!"), t("女儿，你昨晚最后一个睡，听见什么没有？", "Daughter, you were the last one up. Did you hear anything?")),
        s(t("昨晚我还给它浇了水！绿油油的，跟花店里的一样！……自己种的！", "I watered it last night! As green as the ones at the florist's! ...I grew it myself!"), t("爸爸，你昨晚两点起来，干什么去了？", "Baba, you got up at two in the morning. What for?")),
        s(t("他们到门口了！快！随便放点绿的！……这是谁的袜子？！", "They're at the door! Quick! Put anything green there! ...Whose sock is this?!"), t("女儿，厨房里有没有香菜？", "Daughter, is there any parsley in the kitchen?")),
        s(t("新年快乐！愿大家像麦苗一样茁壮……自己长的那种！", "Happy New Year! May you all flourish like the wheat... the home-grown kind!"), t("是谁弄的？现在说，好不好？过年我不骂人！", "Who was it? Will you tell me now? I don't shout on New Year's Day!")),
      ),
      r(
        t("句句「我现在就去买」，脚却一步都没动", "Keep saying “I'll go and buy one right now!” Never move an inch."),
        s(t("没了？！我现在就去买！钱……钱的事我们晚点再说！", "Gone?! I'll go and buy another right now! The money... let's talk about that later!"), t("妈妈，桌上那么多东西，会不会是你数漏了？", "Maman, there's so much on that table. Could you have miscounted?")),
        s(t("昨晚我在听音……听大家睡了没有！很安静！音质很好！", "Last night I was listening to mus... listening for noises! So quiet! Superb sound quality!"), t("女儿，你男朋友昨晚在厨房说了句什么？", "Daughter, your boyfriend said something in the kitchen last night. What was it?")),
        s(t("我去拖住他们！我给他们放首歌！音响？以前……就有的！", "I'll hold them off! I'll play them some music! These speakers? We've... always had those!"), t("妈妈，把苹果挪过去挡一挡，行不行？", "Maman, what if we move the apples over?")),
        s(t("新年快乐！愿日子像苹果一样甜，像音响……像钟声一样响！", "Happy New Year! May life be as sweet as apples, and as loud as the spea... the bells!"), t("谁弄的？承认了，我陪你一起挨骂，好不好？", "Who did it? Own up and I'll stand beside you while she shouts. How's that?")),
      ),
      r(
        t("抢着给男朋友当翻译，翻得越来越离谱", "Jump in to translate for your invisible boyfriend. Each translation is wilder than the last."),
        s(t("他说「你好」！意思是……他昨晚睡得很早，什么都没看见！", "He said “hello”! That means... he went to bed early and saw nothing!"), t("爸爸，你昨晚抱着一个大箱子，里面是什么？", "Baba, you were carrying a huge box last night. What was in it?")),
        s(t("我昨晚在教他……在跟他聊波斯诗歌！他说得很流利！", "I was teaching him... discussing Persian poetry with him! He's completely fluent!"), t("妈妈，麦苗的盘子底下，怎么有张价签？", "Maman, why was there a price tag under the sabzeh?")),
        s(t("让他去开门！他会说「你好」！还会说「谢谢」！然后……就完了！", "Let him get the door! He can say “hello”! And “thank you”! And then... we're finished!"), t("妈妈，把灯关了，只点蜡烛，行不行？", "Maman, what if we turn off the lights and just use candles?")),
        s(t("他说「谢谢」！意思是：祝大家像金鱼一样自由！", "He said “thank you”! That means: may you all be as free as the goldfish!"), t("谁动了麦苗？他也想知道！他说……「你好」？", "Who touched it? He'd like to know too! He says... “hello”?")),
      ),
      r(
        t("慢悠悠地讲六十年前的故事，眼睛老往金鱼缸瞟", "Tell a slow story about sixty years ago, and keep glancing at the goldfish."),
        s(t("六十年前，也少过一样。……那年是羊吃的。", "Sixty years ago, something went missing too. ...That year, it was the goat."), t("爸爸，你不是说去买吗，怎么还坐着？", "Baba, didn't you say you were going to buy one?")),
        s(t("我睡前看了看金鱼。它很好。跟以前一模一样。真的。", "I looked in on the goldfish before bed. It's very well. Exactly the same as before. Really."), t("女儿，你男朋友说的波斯语，我怎么只听懂两个词？", "My dear, why do I only ever hear two words from that young man?")),
        s(t("别慌。就说今年流行六样。……谁也别去数鱼。", "Don't panic. Say six is the fashion this year. ...And nobody look at the fish."), t("妈妈，花店几点开门？", "Maman, what time does the florist open?")),
        s(t("新年好。旧的去了，新的来了。……我说的是年，不是鱼。", "Happy New Year. The old one goes, a new one comes. ...I mean the year. Not the fish."), t("是谁？跟我说，我讲个长故事，大家就忘了，好不好？", "Who was it? Tell me, and I'll tell such a long story that everyone forgets. All right?")),
      ),
    ],
    culprit: [
      t("一口咬定：「肯定是猫干的！」可你家没有猫。", "Insist: “It was the cat!” You don't have a cat."),
      t("门铃一响，你抢着去挡门，一低头：拖鞋上全是土。", "When the bell rings, rush to block the door. Then look down: there's soil all over your slippers."),
    ],
  },

  "ir-yalda-watermelon": {
    roles: [
      r(
        t("眯着眼认人，一边说话一边在垫子缝里摸眼镜", "Squint at everyone, and feel about between the cushions for your glasses while you talk."),
        s(t("我亲手挑的西瓜！敲起来「咚咚」响！怎么现在……「空空」响？", "I chose this melon myself! It went thump, thump! Why does it now go... echo, echo?"), t("小儿子，你说在减肥，嘴边怎么是红的？", "My boy, you're on a diet. So why's your mouth all red?")),
        s(t("我八点以后哪儿也没去！不信你问他！……哦，这是台灯。", "I haven't moved since eight! Ask this young man! ...Oh. That's the lamp."), t("小儿子，阳台的门，怎么一晚上都在响？", "My boy, why's that balcony door been creaking all evening?")),
        s(t("（拿反了诗集）「长夜……漫漫……」不用看！我都会背！", "(holds the book upside down) “The night... is long...” I don't need to look! I know it by heart!"), t("小儿子，你翻到了哪一句？念慢一点，好不好？", "My boy, which line did you get? Read it slowly, will you?")),
        s(t("到半夜了！我许愿大家平平安安，还有……找到我的眼镜！", "It's midnight! I wish you all good health, and... that somebody finds my glasses!"), t("是谁挖的？过来，让我看清楚一点？……再近一点？", "Who dug the hole? Come here and let me look at you... closer? Closer?")),
      ),
      r(
        t("拍着肚子说「我在减肥」，手指却红红的", "Pat your tummy and say you're on a diet. Your fingers are suspiciously red."),
        s(t("别看我！我在减肥！西瓜？全是糖！我一眼都没看过！", "Don't look at me! I'm on a diet! Watermelon? Pure sugar! I haven't even looked at it!"), t("外婆，买回来的时候，底下就有洞吗？", "Grandma, was there a hole in it when you bought it?")),
        s(t("八点以后我在阳台……做运动！手上红的？石榴……是颜料！", "After eight I was on the balcony... exercising! My red fingers? That's pomegr... paint!"), t("外婆，您一直在沙发缝里摸，藏什么了？", "Grandma, you keep feeling about in the sofa. What have you hidden there?")),
        s(t("（念诗）「甜的东西，要藏在月亮底下……」这写的不是我！", "(reads) “Hide what is sweet beneath the moon...” That isn't about me!"), t("外婆，您的诗集，是不是拿反了？", "Grandma, is your book upside down?")),
        s(t("我许愿明年瘦十斤！从……吃完这半个开始！", "I wish to lose ten pounds next year! Starting... after this half!"), t("谁身上沾着西瓜籽？敢不敢转一圈？", "Who's got a melon seed on them? Do you dare turn around?")),
      ),
      r(
        t("不停拽黏糊糊的袖子，三句话就提一次多伦多", "Keep tugging at your sticky sleeves, and mention Toronto in every other sentence."),
        s(t("在多伦多，西瓜都是切好卖的！没有洞，也没有……这种事！", "In Toronto they sell it ready cut! No holes, no... scandals!"), t("小儿子，你减肥，口袋里放把勺子干什么？", "You're on a diet. So what's that spoon doing in your pocket?")),
        s(t("我从八点就在洗衣服！甜的……脏的！特别脏！", "I've been doing laundry since eight! It's all so sweet... so dirty! Very dirty!"), t("外婆，半夜才切，您怎么九点就摆好盘子了？", "Grandma, we're not cutting it till midnight. So why were the plates out at nine?")),
        s(t("（念诗）「远方的客人，带来流淌的蜜……」流到哪儿了？！", "(reads) “The guest from afar brings flowing honey...” Flowing where?!"), t("小儿子，你念到「甜」字，怎么脸红了？", "You went red when you got to the word “sweet”. Why?")),
        s(t("我许愿明年带两瓶枫糖浆！一瓶给大家，一瓶……给箱子！", "Next year I'll bring two bottles of maple syrup! One for you, and one... for my suitcase!"), t("挖洞的人，明年请大家去多伦多吃西瓜，好不好？", "Whoever dug that hole is taking us all to Toronto for melon. Deal?")),
      ),
    ],
    culprit: [
      t("拍拍西瓜皮，一本正经：「买回来就这样，现在都卖空心的！」", "Pat the rind with a straight face: “It came like that. They're all hollow these days!”"),
      t("翻开诗，你先愣住，再现编一句：「这里写着……今晚月亮很圆。」", "Open the book and freeze. Then make something up: “It says here... the moon is very round.”"),
    ],
  },

  "ir-khastegari-tea": {
    roles: [
      r(
        t("端着茶盘，笑得很得体，眼睛把每个人打量一遍", "Carry your tea tray with a perfect smile while quietly sizing everyone up."),
        s(t("茶是我亲手泡的！糖……糖怎么了？您的表情很特别！", "I made the tea myself! The sugar... what about the sugar? What an interesting face you're making!"), t("阿姨，您去厨房「看看瓷砖」，看了十分钟？", "Auntie, you went to “admire the tiles” in our kitchen. For ten minutes?"), 3),
        s(t("我在厨房泡茶，摆盘，还有……想一想！再想一想！", "I was in the kitchen making tea, setting the tray, and... thinking! Thinking it over!"), t("这位先生，你去洗手，怎么洗到厨房里了？", "You said you were washing your hands. Why in our kitchen?"), 1),
        s(t("别勉强！咸就是咸！……不过你要是喝完，我会记住的。", "Don't force yourself! Salty is salty! ...Although if you finish it, I'll remember that."), t("这位先生，你喝还是不喝？", "Well? Are you going to drink it?"), 1),
        s(t("这门亲事，我……再泡一壶茶，再决定！", "About this marriage, I'll... make another pot of tea, and then decide!"), t("放盐的那位，你是在帮我，还是在害我？", "Whoever put the salt in, were you helping me or sabotaging me?")),
      ),
      r(
        t("坐得像标枪，一直擦汗，问什么都说「是的！是的！」", "Sit bolt upright, mop your forehead, and answer everything with “Yes! Yes, absolutely!”"),
        s(t("是的！茶很好喝！……妈，您的脸怎么绿了？", "Yes! Wonderful tea! ...Mum, why have you gone green?"), t("叔叔，糖罐是您端上来的吧？", "Sir, it was you who brought in the sugar bowl, wasn't it?"), 2),
        s(t("我就去洗了个手！手心全是汗！升职以后就……天气太热！", "I only washed my hands! They were soaking! Ever since my promotion... since it got so warm!"), t("请问，那两个罐子，为什么长得一模一样？", "May I ask, why are those two jars exactly the same?"), 0),
        s(t("我喝！（一口喝完）……很好！很有……大海的味道！", "I'll drink it! (downs it) ...Lovely! It tastes of... the sea!"), t("妈，您刚才小声说「快走」，为什么？", "Mum, you just whispered “Let's go.” Why?"), 3),
        s(t("我非常愿意！下个月……等我面试完……准备完，就办！", "I want this very much! Next month, right after my interv... my preparations!"), t("是谁放的盐？我能再来一杯吗？", "Who put the salt in? And could I possibly have another?")),
      ),
      r(
        t("威严地坐着，慢条斯理，专挑让人冒汗的问题问", "Sit like a king, speak slowly, and ask the kind of questions that make young men sweat."),
        s(t("茶有问题？我们家的茶，从来没有问题。……客人有问题。", "Something wrong with the tea? There's never anything wrong with our tea. ...With our guests, perhaps."), t("小伙子，你手抖什么？加糖的时候也抖了？", "Young man, your hands are shaking. Were they shaking over the sugar bowl too?"), 1),
        s(t("我一直坐在这把椅子上。厨房？我去给老朋友……打了个电话。", "I haven't left this chair. The kitchen? I only went to... telephone an old friend."), t("夫人，您对我们家的厨房，怎么这么熟？", "Madam, how do you know your way round our kitchen so well?"), 3),
        s(t("喝。一杯咸茶都喝不下，还想娶……我朋友的儿子就喝得下！", "Drink it. If you can't manage one salty tea... my friend's son could!"), t("小伙子，你升的那个职位，叫什么？", "Young man, this new position of yours. What's it called?"), 1),
        s(t("我的意见？……他喝完了。真讨厌，我有点喜欢他了。", "My opinion? ...He finished it. How annoying. I'm starting to like him."), t("放盐的，站起来！我要不要……谢谢你？", "Whoever put the salt in, stand up! Should I be... thanking you?")),
      ),
      r(
        t("微笑完美，眼睛像扫描仪，屋里每个角落都看一遍", "Keep a flawless smile while your eyes inspect every corner of the room."),
        s(t("茶……很特别。我听说你们家……我猜你们家口味重！", "The tea is... unusual. I'd heard your family... I mean, I imagine you like strong flavours!"), t("姑娘，你倒茶的时候，怎么偷偷笑了？", "My dear, why were you smiling to yourself when you poured it?"), 0),
        s(t("我就去厨房夸了夸瓷砖！是前年换的吧？……我猜的！", "I only went in to admire the tiles! New two years ago, weren't they? ...Just a guess!"), t("先生，您在电话里说「还没定呢」，什么没定？", "Sir, I heard you on the phone saying “Nothing's settled yet.” What isn't?"), 2),
        s(t("儿子，喝。全喝完。妈妈想看看，你有多喜欢她。", "Drink it, son. All of it. I want to see how much you like her."), t("姑娘，你要不要也来一口？", "My dear, would you like to try a sip yourself?"), 0),
        s(t("这门亲事，我看行。你们家……比邻居说的好多了。", "I say yes to this match. You're so much nicer than... the neighbours said."), t("是哪位放的盐？能不能告诉我，放了几勺？", "Which of you put the salt in? Could you tell me how many spoonfuls?")),
      ),
      r(
        t("坐不住，老插嘴，口袋里的二十块捏得哗哗响", "You're twelve. Fidget, interrupt, and keep rustling the twenty dollars in your pocket."),
        s(t("是不是放成盐了？哈哈哈！……我是说，他人特别好！", "Is it salt? Ha ha ha! ...I mean, he's a really nice guy!"), t("哥，你刚才在门口给我的那个，还有吗？", "Hey, that thing you gave me at the door. Is there any more?"), 1),
        s(t("我在客厅玩游戏！他又帅又聪明，又……（看手心）有责任心！", "I was playing video games! He's handsome, and clever, and... (reads his palm) responsible!"), t("姐，你昨天不是说「看看再说」吗？", "Sis, didn't you say yesterday, “Let's see what he's like first”?"), 0),
        s(t("喝！喝！喝！……再加二十块，我替你喝！", "Drink it! Drink it! ...For another twenty, I'll drink it for you!"), t("爸，你老说的那个朋友的儿子，是谁啊？", "Dad, who's this friend's son you keep talking about?"), 2),
        s(t("我支持！百分之百支持！……这个价钱，支持到今天！", "I'm for it! A hundred percent! ...At this price, just for today!"), t("谁放的？告诉我，我不说出去！二十块，行吗？", "Who did it? Tell me and I won't tell! For twenty bucks?")),
      ),
      r(
        t("眯着眼像算命的，一开口就是不祥的预言", "Squint like a fortune-teller, and open your mouth only to predict doom."),
        s(t("我一进门就看出来了……茶杯在抖。这是征兆！", "I knew it the moment I walked in... the teacups were trembling. It's a sign!"), t("弟弟，你从进门就在笑，笑什么？", "Little brother, you've been giggling this whole time. What about?")),
        s(t("我没进过厨房！我在看相！谁会赢……谁会幸福，我一看就知道！", "I never went in the kitchen! I was reading faces! I can always tell who'll win... who'll be happy!"), t("嫂子，你在他们邻居家坐了一下午，打听什么呢？", "You spent a whole afternoon with their neighbours. What were you finding out?"), 3),
        s(t("他不会喝的……不会的……他喝了？！我的五十块！", "He won't drink it... he won't... he's drinking it?! There goes my fifty!"), t("姑娘，你手里那把勺子，是糖罐的，还是盐罐的？", "My dear, that spoon in your hand. Is it from the sugar or the salt?"), 0),
        s(t("我看……这门亲事成不了！……拜托，千万别成！", "I foresee... it won't happen! ...Please. It mustn't happen!"), t("放盐的人，眉毛会跳。谁的眉毛跳了？", "The one who did it has a twitching eyebrow. Whose is twitching?")),
      ),
    ],
    culprit: [
      t("拍着沙发：「我今天一直坐在客厅！」可你袖口上有一圈白的。", "Pat the sofa: “I've been sitting here the whole time!” There's a ring of white on your cuff."),
      t("替自己辩过了头：「谁都知道，那两个罐子长得一模一样！」", "Defend yourself a little too well: “Everyone knows those two jars look the same!”"),
    ],
  },

  "eu-christmas-market-cashbox": {
    roles: [
      r(
        t("搓着冻僵的手，眼睛死死盯着钱箱", "Rub your frozen hands and never take your eyes off the cash box."),
        s(t("数了三遍，少一百欧。三十年了，少过手套，没少过钱！", "I've counted three times. A hundred euros short. In thirty years I've lost gloves, never money!"), t("侄女，热巧克力少了三十杯，钱怎么没多？", "Niece, thirty cups of chocolate are gone. Where's the money for them?")),
        s(t("我卖一杯开一次箱！价钱？跟牌子上一样！……差不多一样！", "I only open it when I sell a cup! The price? It's what's on the sign! ...More or less!"), t("木雕师傅，你今晚来换零钱，换了几次？", "Woodcarver, how many times did you come for change tonight?")),
        s(t("硬币？！都捡回来！五毛的也捡！特别是……多收的那五毛！", "Coins?! Pick them all up! Even the fifties! Especially... the extra fifty!"), t("侄女，你怎么光踩雪，不弯腰？", "Niece, you're just standing in the snow. Why aren't you picking anything up?")),
        s(t("圣诞快乐！明年我自己管钱箱！钥匙挂脖子上！", "Merry Christmas! Next year I'm minding the cash box myself! With the key round my neck!"), t("都把手套脱了，谁的手心有巧克力印？", "Gloves off, everybody. Whose palms have chocolate on them?")),
      ),
      r(
        t("活蹦乱跳，隔两句就朝外面的熟人挥手：「嗨！」", "Bounce about, and wave at friends passing by every other line: “Hi!”"),
        s(t("一百欧？！那能买好多……嗨！……好多杯热巧克力呢！", "A hundred euros?! That's an awful lot of... hi! ...of hot chocolate!"), t("木雕师傅，你口袋里怎么叮叮当当的？", "Woodcarver, why are your pockets jingling?")),
        s(t("我就碰过两次钱箱！我朋友？那是……试喝！免费试喝！", "I only touched that box twice! My friends? That was... a tasting! A free tasting!"), t("摊主，牌子上写三块，你怎么收三块五？", "Boss, the sign says three euros. Why are you charging three fifty?")),
        s(t("雪地里有硬币？！我来捡！……嗨！你们也来捡！", "Coins in the snow?! I'll get them! ...Hi! Come and help!"), t("木雕师傅，雪地上怎么全是你的大脚印？", "Woodcarver, why are those all your footprints in the snow?")),
        s(t("圣诞快乐！明年我还来，给大家送……卖热巧克力！", "Merry Christmas! I'll be back next year, giving aw... selling everyone hot chocolate!"), t("有人拿着大票子去隔壁换过钱，是谁？", "Somebody took a big note next door for change. Who was it?")),
      ),
      r(
        t("嗓门大，爱拍胸脯，一提「还钱」就哈哈大笑", "Be loud and hearty. Burst out laughing whenever anyone mentions paying back."),
        s(t("一百欧？哈哈哈！我借的可没那么多！……谁借钱了？", "A hundred? Ha ha ha! I haven't borrowed THAT much! ...Who's been borrowing?"), t("摊主，你眼睛不好，会不会数错了？", "Boss, your eyes aren't what they were. Could you have miscounted?")),
        s(t("我就借了三次零钱！五次！都记着呢，刻在木头上了！", "I only borrowed change three times! Five! I've got it all written down, on a piece of wood!"), t("侄女，你朋友来喝，怎么没一个掏钱包的？", "Niece, your friends all queued up. Why didn't one of them take out a wallet?")),
        s(t("哈哈哈！我来捡！捡到的，正好算我还的！", "Ha ha ha! I'll pick them up! And whatever I find counts as paying you back!"), t("摊主，你趴在雪里找什么？价目牌？", "Boss, what are you looking for in the snow? Your price list?")),
        s(t("圣诞快乐！我给你刻个新钱箱！带锁！……算你便宜点！", "Merry Christmas! I'll carve you a new cash box! With a lock! ...At a very good price!"), t("谁欠得最多？别看我，我问你们呢？", "Who owes the most round here? Don't look at me. I'm the one asking!")),
      ),
      r(
        t("每句话先「呵呵呵」，眼睛一直偷看手表", "Start every line with “Ho ho ho!” and keep sneaking looks at your watch."),
        s(t("呵呵呵！一百欧？圣诞老人今晚只收到……一根胡萝卜！", "Ho ho ho! A hundred euros? All Santa got tonight was... a carrot!"), t("木雕师傅，今年的好孩子名单上，怎么没有你？", "Woodcarver, I don't see you on this year's nice list. Why's that?")),
        s(t("呵呵呵！我一直在拍照！六点到七点？驯鹿……堵车了！", "Ho ho ho! I was posing for photos! Between six and seven? The reindeer... hit traffic!"), t("摊主，你收钱的时候，怎么老挡着那块牌子？", "Boss, why do you stand in front of the price list whenever you take the money?")),
        s(t("呵呵呵！快点捡！我八点还有一场……还有一首歌要唱！", "Ho ho ho! Hurry up! I've got another show at eight... another song! A song!"), t("侄女，那孩子管你叫「免费姐姐」，为什么？", "Niece, that child just called you “the free chocolate lady”. Why?")),
        s(t("呵呵呵！圣诞快乐！明年我哪儿也不去！……前半场！", "Ho ho ho! Merry Christmas! Next year I'm all yours! ...For the first half!"), t("谁拿的，圣诞老人都知道！你说，还是我说？", "Santa knows who took it! Will you tell them, or shall I?")),
      ),
    ],
    culprit: [
      t("一边搅空气大锅一边喊冤：「我一晚上都在搅热巧克力！」", "Keep stirring an invisible pot: “I've been on the hot chocolate all night!”"),
      t("硬币一捡回来，你马上说：「肯定是哪个客人找错了钱！」", "When the coins turn up, say at once: “Some customer must've got the wrong change!”"),
    ],
  },

  "eu-eurovision-scores": {
    roles: [
      r(
        t("像现场主持一样播音腔，句句都要挥小旗子", "Announce everything like a live TV host, waving a tiny flag."),
        s(t("各位观众！这首歌满分？！我家的猫听了都钻到床底下了！", "Ladies and gentlemen! Full marks?! For THAT song?! My cat's still hiding under the bed!"), t("算分的，这张表是从你那一叠里抽出来的吧？", "Scorekeeper, this came out of your pile, didn't it?")),
        s(t("我给它打了两分！鼓励分！我可没押……没压谁的分！", "I gave it two points! For courage! I haven't put any money... any thought into it!"), t("邻居，你一晚上都在厨房，你的表是谁填的？", "Neighbour, you were in my kitchen all night. Who filled in your sheet?")),
        s(t("冠军？！我就说嘛！今晚有人得请我吃……请大家吃蛋糕！", "It WON?! I knew it! Somebody owes me dinn... owes us all some cake!"), t("意大利来的，你刚才不是说，它像猫踩钢琴吗？", "Italy, didn't you say it sounded like a cat on a piano?")),
        s(t("（唱）我家客厅的冠军，就是……敢说实话的人！", "(sings) My living room champion is... whoever tells the truth!"), t("是谁改的分？唱出来好不好？", "Who changed the score? Will you sing it for us?")),
      ),
      r(
        t("一脸严肃地按计算器，每次加出来都不一样", "Punch your calculator with a deadly serious face. Get a different total every time."),
        s(t("十二加八加……满分？！谁打的？数学不允许！", "Twelve plus eight plus... full marks?! Who gave it that? Mathematics won't allow it!"), t("意大利来的，你写的「七」，怎么长得像「一」？", "Italy, why do your sevens look just like ones?")),
        s(t("我给了三分！大概三分！前几轮我都是认真估……认真算的！", "I gave it a three! About a three! I've worked out every round by gues... by hand!"), t("主人，你收表的时候，有一张怎么多看了两眼？", "Host, when you collected the sheets, why did you look at one of them twice?")),
        s(t("全欧洲都给它满分？！那错的不是我，是大家的计算器！", "All of Europe gave it full marks?! So I'm not wrong! It's everybody else's calculator!"), t("邻居，你手指上的是奶油，还是修正液？", "Neighbour, is that icing on your fingers, or correction fluid?")),
        s(t("（唱）一加一等于……客厅冠军，就是……等我算完！", "(sings) One plus one is... our living room champion is... let me finish adding!"), t("这个「十二」是谁的字？省得我重算一遍？", "Whose twelve is this? Can you save me adding it all up again?")),
      ),
      r(
        t("两手飞来飞去，什么都要比一比：「在我们意大利……」", "Talk with both hands and compare everything: “In Italy, we...”"),
        s(t("满分？！在我们意大利，唱成这样，连鸽子都会飞走！", "Full marks?! In Italy, if you sang like that, even the pigeons would leave!"), t("主人，这张表上，怎么有个巧克力指纹？", "Host, why's there a chocolate fingerprint on this sheet?")),
        s(t("我最公平！每首都认真打！意大利满分，别的……随便！随缘！", "I'm very fair! I marked every song with care! Italy got full marks, and the rest got... something!"), t("算分的，你算到一半去倒酒，表放在哪儿？", "Scorekeeper, you went for a drink halfway through. Where did you leave the sheets?")),
        s(t("冠军？！……我收回！这首歌非常感人！像我外婆发脾气！", "It won?! ...I take it all back! It's deeply moving! Like my grandmother when she's angry!"), t("邻居，你怎么哭了？是感动，还是心虚？", "Neighbour, you're crying. Is it the music, or your conscience?")),
        s(t("（唱）我的冠军是意大利！第二名……也是意大利！", "(sings) My champion is Italy! And in second place... Italy!"), t("谁敢把手放在心口，唱一句「不是我」？", "Hand on your heart: who dares to sing “It wasn't me”?")),
      ),
      r(
        t("端着蛋糕到处塞，谁凑近了看，你就转盘子", "Push cake on everybody. If anyone looks at it too closely, turn the plate."),
        s(t("先吃蛋糕！我亲手做的！……满分？给我的蛋糕吗？", "Have some cake first! I made it myself! ...Full marks? For my cake?"), t("算分的，你数到「十」就卡住了，是不是累了？", "Scorekeeper, you got stuck at ten. Are you tired?")),
        s(t("我给了五分！我在厨房听的！忙着拆盒……忙着裱花呢！", "I gave it a five! I heard it from the kitchen! I was busy unwrap... icing!"), t("主人，你在阳台打电话说「我赢定了」，赢什么？", "Host, I heard you on the balcony saying “I can't lose.” Lose what?")),
        s(t("冠军！来，庆祝一下，再吃一块……别看底下的标签！", "The winner! Let's celebrate with another slice... don't look at the label underneath!"), t("意大利来的，你给它打了几分？大声说？", "Italy, how many points did you give it? Could you say that louder?")),
        s(t("（唱）我的冠军是这块蛋糕！祖传的手艺……那家店祖传的！", "(sings) My champion is this cake! It's been in the family for years... the shop's family!"), t("谁改的表，就罚谁把蛋糕吃完，好不好？", "Whoever changed that sheet has to finish the cake. Deal?")),
      ),
      r(
        t("一身亮片，音乐一响就跳起来，停不下来", "You're in sequins. The moment there's music, jump up and dance."),
        s(t("这首歌？！我听了四十遍！……为了批评它！", "That song?! I've heard it forty times! ...So that I could criticize it!"), t("主人，你每年都要讲「公平」，今年怎么没讲？", "Host, every year you give a speech about fairness. Why not tonight?")),
        s(t("我打了二十个电……二十分！满分才十二？那我打两分！", "I made twenty ca... I gave it twenty! The maximum's twelve? Then I gave it two!"), t("邻居，你人在厨房，怎么每段副歌都会唱？", "Neighbour, you were in the kitchen. So how do you know all the choruses?")),
        s(t("（尖叫）赢了！赢了！我的电话费没白……眼泪没白流！", "(screams) It won! It won! All that money on my phone bi... all those tears were worth it!"), t("意大利来的，你的脸怎么比国旗还红？", "Italy, why's your face redder than your flag?")),
        s(t("（唱）我的冠军给我签过名！签在……我的石膏上！", "(sings) My champion once gave me an autograph! On... my plaster cast!"), t("谁是真粉丝？唱一句副歌给我听听？", "Who's the true fan here? Will you sing me the chorus?")),
      ),
      r(
        t("一脸茫然，逢人就问：「等等，前面我错过了什么？」", "Look lost the whole time: “Wait, what did I miss?”"),
        s(t("等等，前面我错过了什么？你们说的是……哪一首？", "Wait, what did I miss? Which song are we talking about?"), t("超级粉丝，你说实话，这首歌好听吗？", "Superfan, be honest: was it any good?")),
        s(t("我给了四分！跟旁边那张表一样……跟我的心一样！", "I gave it a four! Same as the sheet next to m... same as my heart told me!"), t("算分的，我进来的时候，你一个人在桌边干什么？", "Scorekeeper, when I got here you were alone at that table. What were you doing?")),
        s(t("原来它真的好听？！那我也给满分！现在改还来得及吗？", "So it really was good?! Then I'm giving it full marks too! Is it too late to change mine?"), t("主人，我迟到了，你怎么好像松了一口气？", "Host, I was late, and you looked relieved. Why?")),
        s(t("（唱）我的冠军是……前面那首！哪首？就是前面那首！", "(sings) My champion is... the one before! Which one? The one before!"), t("有没有人告诉我，到底是谁改的？", "Could somebody please tell me who changed it?")),
      ),
    ],
    culprit: [
      t("攥紧自己的表：「你们看，我的表一直在我手里！」", "Clutch your own sheet: “See? Mine never left my hands!”"),
      t("「算分的人刚才离开过好几分钟！」说完赶紧转头看电视。", "“The scorekeeper left the table, you know. For minutes!” Then quickly look at the TV."),
    ],
  },

  "eu-nonna-sauce": {
    roles: [
      r(
        t("骄傲地搅着空气大锅，两只手飞来飞去，句句「我妈的秘方」", "Stir an invisible pot with pride. Talk with both hands, and say “Mamma's recipe” every chance you get."),
        s(t("罐头酱？！在我的厨房？！这一锅是我亲手熬了五个小时的！", "Jarred sauce?! In MY kitchen?! I stood over that pot for five hours!"), t("女婿，摆个桌子五分钟，你怎么进进出出十几趟？", "Son-in-law, it takes five minutes to set a table. Why were you in and out all morning?")),
        s(t("我一步都没改！番茄、罗勒、大蒜……大蒜是稍微多了一点点！", "I didn't change a thing! Tomatoes, basil, garlic... maybe a tiny bit more garlic!"), t("女婿，刚才厨房里「哐当」一声，是什么掉了？", "Son-in-law, I heard a crash in there. What did you drop?")),
        s(t("跟外婆做的一样？！那外婆……放几瓣蒜？我就问问！", "Just like my grandmother's?! Then... how much garlic did SHE use? I'm only asking!"), t("女婿，你又不会做饭，怎么认得那个牌子的酱？", "Son-in-law, you can't cook. So how do you know that brand of sauce?")),
        s(t("敬我妈！您的秘方，我一个字都没改……改得不多！", "To Mamma! I followed your recipe to the letter! ...Most of the letters!"), t("谁敢当着全家的面，再尝一口，说实话？", "Who dares take another bite, in front of everyone, and tell the truth?")),
      ),
      r(
        t("只会夸「太好吃了」，一被追问就低头猛摆刀叉", "All you can say is “Delicious!” Straighten the forks frantically whenever you're questioned."),
        s(t("太好吃了！瓶子？我只管摆桌子！叉子左边，刀右边，瓶子不归我管！", "Delicious! The jar? I only set the table! Forks left, knives right. Jars aren't my department!"), t("姑姑，你说熬了五个小时，锅底怎么是糊的？", "Zia, you said five hours. So why's the bottom of that pot burnt?")),
        s(t("我就进去拿了一次盘子！大盘子？没看见！……别开那个柜子！", "I only went in once, for the plates! The big platter? Haven't seen it! ...Don't open that cupboard!"), t("姑姑，早上你出去了二十分钟，买什么去了？", "Zia, you popped out for twenty minutes this morning. What for?")),
        s(t("说明超市也很懂传统！……我是说，太好吃了！", "So the supermarket really knows its traditions! ...I mean, delicious!"), t("姑姑，要不你把秘方念一遍，我们听听？", "Zia, why not read us the recipe, right now?")),
        s(t("敬全家！以后都是我洗碗！……大盘子除外，我怕它！", "To the family! I'll do the dishes from now on! ...Not the big platter. I'm scared of that one!"), t("最后一个碰过回收桶的，敢不敢举手？", "Whoever touched that recycling bin last, will you put your hand up?")),
      ),
      r(
        t("慢慢卷意面，笑而不语，一开口就是金句", "Twirl your pasta slowly, smile, say little, and make every line count."),
        s(t("（卷意面）做了五十年饭，头一回坐着吃。……真有意思。", "(twirls pasta) Fifty years I've cooked. Today, for once, I sit. ...And look how interesting it is."), t("女婿，你夸了八遍好吃，你紧张什么？", "Son-in-law, that's eight times you've said delicious. What are you nervous about?")),
        s(t("我今天没进过厨房。秘方只有家里人知道……和隔壁那位。", "I haven't set foot in that kitchen. Only this family knows the recipe... and the lady next door."), t("女儿，我的秘方里，有这么多蒜吗？", "Lucia, is there that much garlic in my recipe?"), 0),
        s(t("跟我妈妈做的一模一样。……因为她那锅，也是瓶子里倒出来的。", "Exactly like my mother's. ...Hers came out of a jar too."), t("女婿，我最喜欢的那个大盘子，今天怎么没上桌？", "Son-in-law, my favourite platter isn't on the table. Where is it?")),
        s(t("敬你们。家的味道不在瓶子里，在吵架里。", "To all of you. The taste of home isn't in the jar. It's in the shouting."), t("是谁倒的瓶子？承认了，我教你怎么倒得更像。", "So, who poured it? Own up, and I'll show you how to do it properly.")),
      ),
    ],
    culprit: [
      t("离厨房远远的，两手一摊：「我一早上都没进过厨房！」", "Stay well away from the kitchen and spread your hands: “I haven't been in there all morning!”"),
      t("指着回收桶，一脸淡定：「那个瓶子，上礼拜就在里面了。」", "Point at the bin, perfectly calm: “That jar's been in there since last week.”"),
    ],
  },
  "family-paternity-at-the-party": {
    roles: [
      r(
        t("一直轻晃怀里的宝宝，越紧张笑得越响，话越快", "Keep rocking the baby; the more nervous you get, the louder you laugh and the faster you talk."),
        s(t("哈哈，奶奶真会开玩笑，这有什么好鉴定的！", "Ha! Grandma's such a joker. What's there to test?"), t("爸爸最好的兄弟，你红包还没放下，怎么又来接信封？", "Best mate, you've still got your red envelope. Why reach for this one too?")),
        s(t("我这几天忙着摆酒，连我大学那张证……咳，菜单都没空找。", "I've been planning this party all week. Couldn't even find my university cert... uh, the menu."), t("爸爸最好的兄弟，你红包怎么鼓成这样，钱叠了几层？", "Best mate, how many layers are in that red envelope? It's practically a sandwich.")),
        s(t("宝宝和狗？难道报告里写的亲子活动，是一起遛弯？", "The baby and the dog? Is this a DNA report or a family dog-walking plan?"), t("爸爸最好的兄弟，先看清样本那栏，写的是头发还是狗毛？", "Best mate, read the sample box. Does it say hair or fur?")),
        s(t("（举杯）祝宝宝健康长大，以后的证书都靠自己挣！", "(raise your glass) To a healthy baby! May every certificate you earn be the real deal!"), t("爸爸最好的兄弟，你也给宝宝说句祝福，别光看他妈妈呀？", "Best mate, got a wish for the baby? You're looking at Mum again.")),
      ),
      r(
        t("每次开口先摸摸红包，再忍不住往宝宝妈妈那边看", "Pat your red envelope before speaking, then let your eyes drift towards the baby's mum."),
        s(t("兄弟，信封给我，我帮你收着。", "Here, mate, give me that. I'll hold on to it for you."), t("宝宝的爸爸，你抱着孩子还抢信封，不怕把桌子撞翻？", "Dad, you've got a baby in your arms. Must you grab the envelope as well?")),
        s(t("我最近一直挑红包，里面的话……里面的钱，得放平整。", "I've spent days choosing this envelope. The words inside... the notes, I mean, need to sit flat."), t("宝宝的爸爸，你听见证书两个字，怎么比听见鉴定还紧张？", "Dad, why does “certificate” make you jump even more than “DNA test”?")),
        s(t("干爹我还没当热乎，狗倒先拿到全家福的主位了？", "I've barely started being godfather and the dog gets the best seat in the family photo?"), t("宝宝的爸爸，这家鉴定机构，是给人看的还是给宠物看的？", "Dad, is this a human testing lab or a vet's office?")),
        s(t("（举杯）祝宝宝被很多人疼爱，红包里的祝福慢慢看。", "(raise your glass) May this baby always feel loved. Take your time reading the good wishes."), t("宝宝的爸爸，干杯以后能先收红包，再研究信封吗？", "Dad, can we put the gifts away before we start another envelope investigation?")),
      ),
    ],
    culprit: [
      t("伸手要信封，说：「这种鉴定哪能全信？先给我看看是不是寄错了。」", "Reach for the envelope: “These tests aren't always reliable. Let me check it's even addressed to us.”"),
      t("一听到「样本」就又伸手拿报告，改口说：「我只是看看有没有印错。」", "At “sample”, reach for the report again, then cover: “Just checking for a printing error.”"),
    ],
  },

  "love-knock-on-the-brides-door": {
    roles: [
      r(
        t("隔着墨镜慢慢抬头，说一句就揉一次太阳穴", "Slowly look up through your sunglasses and rub your temples after every line."),
        s(t("我十一点就睡了，真的，睡得特别死。", "I was asleep by eleven. Out cold. I swear."), t("伴娘，你在隔壁，听见的是敲门还是有人找房卡？", "Maid of honour, you were next door. Was it a knock or someone fumbling for a key card?")),
        s(t("半夜我在床上，电话那头……咳，床头的钟一直响。", "At midnight I was in bed. The voice on the phone... sorry, the bedside clock kept going."), t("伴郎，你说没出门，怎么知道每层电梯在哪边？", "Best man, if you never left your room, how do you know every floor's layout?")),
        s(t("她听出声音了？我这嗓子现在只适合报修，不适合唱情歌。", "She recognised the voice? My throat's fit for a noise complaint, not a love song."), t("伴娘，你昨晚跟着派对音乐哼过吧，能替大家试个音？", "Maid of honour, weren't you humming that party tune? Want to give us a sound check?")),
        s(t("（对着门）今天我会好好说誓词，先让我喝口水。", "(to the door) You'll get proper vows today. First, I may need a large glass of water."), t("新娘，你想先听一句保证，还是先听我们排练？", "Bride, would you like a promise first, or a very rough rehearsal?")),
      ),
      r(
        t("每次说话前清嗓子，两手轮流拍口袋", "Clear your throat before every sentence and keep checking one pocket, then the other."),
        s(t("戒指？戒指在啊，在……在一个安全的地方。", "The rings? The rings are fine. They're in... a safe place."), t("新郎，你昨晚睡前最后一个电话打给谁了？", "Groom, who got your last phone call before bed?")),
        s(t("半夜我在房间附近，三楼、四楼……我只是记一下消防路线。", "At midnight I was near my room. Third floor, fourth floor... just learning the fire exits."), t("伴娘，你房间怎么还能听见单身派对那首舞曲？", "Maid of honour, how could you hear the bachelor party's dance track from your room?")),
        s(t("婚宴还要唱歌？我能不能只负责拿话筒，别让我拿别的。", "Singing at the reception too? Let me hold the mic. Please don't put anything else in my care."), t("新郎，你跟新娘最熟，这首情歌是不是该你领唱？", "Groom, you know the bride best. Surely you can lead the song?")),
        s(t("（对着门清嗓子）祝你们百年好合，我会把每个环节看紧。", "(clear your throat at the door) Here's to a lifetime together. I'll keep a close eye on every little detail."), t("新娘，唱歌的人能不做敲门动作，只唱一句吗？", "Bride, can the singer skip the knocking routine and just do one verse?")),
      ),
      r(
        t("扶着空气面膜，谁说完都探头插一句「等一下」", "Keep smoothing an imaginary face mask and butt in with “Hang on” whenever someone finishes."),
        s(t("我整晚都在敷面膜，你们看我的脸就知道！", "I was doing face masks all night! Just look at my skin!"), t("新郎，新娘说半夜有人问她想好了没，你先别揉头，听清了吗？", "Groom, someone asked the bride if she was sure. Stop rubbing your head. Did you hear me?")),
        s(t("半夜我在隔壁补水，那首舞曲……隔音确实不太好。", "At midnight I was next door moisturising. That dance track... these walls really are thin."), t("伴郎，你说戒指安全，为什么一层一层往口袋里找？", "Best man, if the rings are safe, why are you searching your pockets like a lost-property desk?")),
        s(t("认出声音还让唱情歌？新娘这是把证据搬上舞台啊。", "She knows the voice and wants a love song? That's evidence with a spotlight on it."), t("伴郎，你清嗓子清了一早上，是不是已经在热身了？", "Best man, all that throat-clearing. Have you been warming up for your solo?")),
        s(t("（对着门）宝贝，婚宴你坐着听，今天我们都听你的。", "(to the door) Love, just sit back at the reception. Today you get to call the tune."), t("新娘，要不让我们仨先各唱一句，你来挑？", "Bride, how about one line from each of us, and you choose?")),
      ),
    ],
    culprit: [
      t("装没听懂，指身边的人问：「敲门？你怎么对昨晚那条走廊那么熟？」", "Act baffled and ask whoever's beside you: “A knock? How come you know that hallway so well?”"),
      t("听到要唱歌，差点哼出第一句又停住，说：「我只是替别人试试调。」", "Start humming the first note, catch yourself, then say: “Just checking the key for whoever sings.”"),
    ],
  },

  "palace-left-handed-consort": {
    roles: [
      r(
        t("右手始终举得很高，左手藏进袖子，说话先抬下巴", "Keep your right hand raised and your left tucked into your sleeve; lift your chin before speaking."),
        s(t("本宫用右手，用了二十年了。", "I have used my right hand for twenty years."), t("敬事房太监，你那册子记的是谁来，还是哪只手来？", "Record keeper, does your book record visitors, or just their pouring hands?")),
        s(t("昨晚本宫在宫里等宵……等消息。（左右手各倒一次茶）", "Last night I was waiting for a late-night sna... a message. (pour tea once with each hand)"), t("贵妃的贴身宫女，换岗时你往侍卫手里塞的是什么？", "Maid, what were you passing to that guard at the change of watch?")),
        s(t("有喜当然是本宫的喜事，至于左手，倒茶也算得这么细？", "The happy news belongs to me, naturally. Must we audit every cup as well?"), t("敬事房太监，你把日子翻准了，别只顾着翻牌子？", "Record keeper, can you find the right date without rearranging the names again?")),
        s(t("（磕头）臣妾愿日日奉茶，恳请皇上先让茶凉一凉。", "(kowtow) I shall serve tea daily, Majesty. Please let this pot cool before passing judgement."), t("皇上，能否先听完三个人，再定谁的手不老实？", "Majesty, will you hear all three of us before judging whose hands have been busy?")),
      ),
      r(
        t("低着头用贵妃的腔调说话，说完立刻捂嘴换回小声", "Speak with your head down in the consort's grand voice, then cover your mouth and switch to a whisper."),
        s(t("奴婢……奴婢一直守在门外。", "This servant... was outside the door all night."), t("贵妃，您要奴婢从门开着的时候说，还是从关着的时候说？", "My lady, shall I start with the door open, or with the door shut?")),
        s(t("昨晚换岗时我在门口等回……等人。（左右手各倒一次茶）", "At the change of watch I waited for a rep... for someone. (pour tea once with each hand)"), t("敬事房太监，册子旁的钱袋怎么比茶壶还沉？", "Record keeper, why is that purse beside your book heavier than the teapot?")),
        s(t("恭喜娘娘！奴婢的左手只是拿壶稳，不能拿来算日子。", "Congratulations, my lady! My left hand steadies a pot. It isn't a calendar."), t("贵妃，太医说的是喜脉，您怎么先把左手收回去了？", "My lady, the physician said baby news. Why did your left hand disappear?")),
        s(t("（磕头）奴婢愿守好宫门，求皇上别凭声音认人。", "(kowtow) I shall guard the door, Majesty. Please don't identify people by their voices alone."), t("皇上，奴婢能先放下茶壶，再答下一句吗？", "Majesty, may I put down the teapot before answering anything else?")),
      ),
      r(
        t("不停翻空气册子，一被追问就说「奴才记性不好」", "Flip through an imaginary record book; whenever pressed, say “My memory is poor.”"),
        s(t("回皇上，册子上写得清清楚楚。", "Your Majesty, it's all written down here."), t("贵妃，您说右手二十年，昨晚那杯能不能再倒一次？", "My lady, twenty years right-handed? Could you pour last night's cup again?")),
        s(t("昨晚我在案边排牌子，银……灯光晃眼。（左右手各倒一次茶）", "I was sorting names at my desk. The silv... the lamplight dazzled me. (pour tea with each hand)"), t("贵妃，昨晚您宫门口那股夜宵香，是从哪儿飘进来的？", "My lady, where did that late-night snack smell by your door come from?")),
        s(t("有喜该另开一页，左手右手这一栏，本来就没印啊。", "Baby news needs a fresh page. There's no box for left or right hands on this form."), t("贵妃的贴身宫女，先别学娘娘声音，皇上问的是哪一晚？", "Maid, stop borrowing her voice a moment. Which night is His Majesty asking about?")),
        s(t("（磕头）奴才愿把每一页重抄，只求皇上别先抄家。", "(kowtow) I'll rewrite every record, Majesty. Please don't start by crossing out my family."), t("皇上，能否先核对日期，再核对人名？", "Majesty, may we check the dates before we check the names?")),
      ),
    ],
    culprit: [
      t("说「皇上怕是太累，看花了眼」，再指身边的人：「这位昨晚才该问问。」", "Say “His Majesty must have been tired. A trick of the light.” Then point beside you: “Ask this one about last night.”"),
      t("听见「左手」就急着把身边人的手举起来，说：「不如先验这一双！」", "At “left hand”, hurry to display the hands of whoever's beside you: “Perhaps inspect these first!”"),
    ],
  },

  "love-two-boyfriends-one-birthday": {
    roles: [
      r(
        t("两手各抱一束空气花，笑着说「聊得来」，一束也不肯放", "Hug an imaginary bouquet in each arm, repeat “We just talk”, and refuse to put either down."),
        s(t("我们只是聊得来！聊得来懂吗！", "We just talk! We're just people who TALK!"), t("闺蜜，你发请柬的时候，没把聊过天的全算上吧？", "Best friend, did your guest list include everyone who's ever sent me a message?")),
        s(t("我跟他们都聊过，那个包和手机……先别碰礼物袋。", "Yes, I talk to both. The bag and phone... could we leave the gift bags alone?"), t("室友，你上次拿我手机，为什么对着聊天框笑？", "Roommate, why were you smiling at my chats when you borrowed my phone?")),
        s(t("同一张网图？我本人就在这儿，照片还替我加班呢？", "The same stock photo? I'm right here. Is my profile picture working a second shift?"), t("闺蜜，你给他们发请柬时，看到的头像也长这样吗？", "Best friend, was that the profile picture you saw when you sent their invites?")),
        s(t("（切蛋糕）我许愿，今年每个祝福都冲着本人来。", "(cut the cake) My wish is for birthday messages addressed to the actual me."), t("小美的前任，这刀切哪里安全，你怎么一直盯着中间？", "Ex, where should I cut? You look very invested in the middle of this cake.")),
      ),
      r(
        t("把空气名单攥紧，每问一句就重新数一遍人数", "Clutch an imaginary guest list and count the guests again after every question."),
        s(t("请柬我是发了，可我没写他俩的名字啊！", "I sent the invites, but I didn't put their names on them!"), t("寿星小美，你说一个都没请，他们怎么都知道几点来？", "Mia, if you invited neither, how did they both know the time?")),
        s(t("我和他们就是见过，咖啡那次……反正没聊派对。", "I've met them, that's all. That coffee... anyway, we didn't discuss this party."), t("寿星小美，他们送的包和手机，退货单放哪儿了？", "Mia, where are the return receipts for their bag and phone?")),
        s(t("拿网图聊天还同一天来？这名单像是自动合并的。", "Stock photos and matching arrival times? This guest list has merged itself into a disaster."), t("室友，你用小美手机回消息时，头像有没有换过？", "Roommate, when you used Mia's phone, did the profile picture change?")),
        s(t("（切蛋糕）我许愿，以后请柬都写全名，别只写宝贝。", "(cut the cake) I wish every invite came with a full name. “Babe” isn't enough to go on."), t("小美的前任，你的愿望能不能等刀放下再说？", "Ex, can your wish wait until we've put the knife down?")),
      ),
      r(
        t("抱着胳膊看热闹，一提手机就转头问「蛋糕切了吗」", "Watch with folded arms; whenever phones come up, ask “Have we cut the cake yet?”"),
        s(t("我就是个合租的，别算上我。", "I just rent the spare room. Leave me out of it."), t("闺蜜，请柬是你发的，要不先查查发给哪个账号？", "Best friend, you sent the invitations. Can you check which accounts got them?")),
        s(t("我和他们不熟，上回手机亮了，我只回了想……想吃蛋糕。", "I barely know them. Her phone lit up, I typed “miss...” I mean, I missed dessert."), t("闺蜜，那位怎么连你喝咖啡不加糖都知道？", "Best friend, how does that guy know you take your coffee without sugar?")),
        s(t("同一张网图不等于同一个人吧，连外卖头像都能撞。", "A shared stock photo doesn't prove a shared person. Half my delivery drivers use the same sunset."), t("寿星小美，你能当着大家打开自己的头像看看吗？", "Mia, can you show everyone your actual profile picture?")),
        s(t("（切蛋糕）我许愿，合租房的手机以后各管各的。", "(cut the cake) My wish is a household rule: everyone handles their own phone."), t("寿星小美，你许愿时要不要先把两束花放下？", "Mia, want to put the bouquets down before making your wish?")),
      ),
      r(
        t("双手端着空气蛋糕，谁要切中间就把盘子转半圈", "Hold an imaginary cake with both hands; rotate it whenever someone aims for the middle."),
        s(t("蛋糕是我买的，先吃蛋糕好不好？", "I brought cake. Can we just have cake first?"), t("寿星小美，花先放下，能给我留个放蛋糕的位置吗？", "Mia, could you put the flowers down and make room for the cake?")),
        s(t("我不认识他们，我跟小美的关系……蛋糕上还没写完呢。", "I don't know those two. As for Mia and me... I haven't finished the icing yet."), t("室友，你说没关系，怎么一看聊天记录就问切蛋糕？", "Roommate, why does every mention of the chat make you ask about cake?")),
        s(t("网图还能聊成男朋友？看来本人送蛋糕都落后了。", "A stock photo got two boyfriends? Apparently showing up with a real cake is old-fashioned."), t("闺蜜，那两张请柬的收件账号，能摆一块比比吗？", "Best friend, can you put the two invitation recipients side by side?")),
        s(t("（护着蛋糕）我许愿，有些关系还有重新点蜡烛的机会。", "(guard the cake) I wish some things could get a fresh candle and another chance."), t("寿星小美，能先听完愿望，再切正中间那一刀吗？", "Mia, can you hear my wish before cutting straight through the middle?")),
      ),
    ],
    culprit: [
      t("比别人更吃惊，指着身边的人抢问：「到底是谁请的？你刚才怎么不吭声？」", "Look more shocked than everyone and ask whoever's beside you: “Who invited them? Why are you so quiet?”"),
      t("一说要查请柬就抢着主持：「先对头像，别翻发送记录，蜡烛都要烧完了！」", "Take charge when invites come up: “Compare the photos first, not the sent messages. The candles are melting!”"),
    ],
  },

  "family-two-lost-heiresses": {
    roles: [
      r(
        t("张开双臂想抱两个人，每次开口先用袖口擦眼泪", "Spread your arms to hug both women and dab your eyes with your cuff before every line."),
        s(t("女儿！不管你是哪个，爸爸都爱你！", "My girl! Whichever one you are, Daddy loves you!"), t("富豪夫人，你求了这么多年，今天这两张照片你怎么看？", "Darling, after all those prayers, what do you make of these two photos?")),
        s(t("那天下午我也在商场，陪人……等消息，茶都凉了。", "That afternoon I was at the mall too, keeping someone... waiting for news. My tea went cold."), t("老管家，你离开的五分钟，手里多了哪张小纸片？", "Butler, after those five minutes away, what was that little slip of paper in your hand?")),
        s(t("日薪两百？我找女儿二十年，今天成了按天付费的爸爸？", "Two hundred a day? Twenty years searching, and now fatherhood comes with a day rate?"), t("富豪夫人，你那只旧信封，能不能给找人的事添条线索？", "Darling, could that old envelope of yours give the search a new lead?")),
        s(t("（对镜头）女儿，爸爸等的是真正的你，不是一场发布会。", "(to the camera) My girl, I'm waiting for you, not for a press conference."), t("各位，谁还记得那天下午一个能核实的细节？", "Everyone, who has one detail from that afternoon we can actually check?")),
      ),
      r(
        t("不停捻空气佛珠，一听见新消息就捻得更快", "Keep turning imaginary prayer beads, faster every time another piece of news lands."),
        s(t("我求了二十年的签，签上没说会来两个啊。", "Twenty years of prayers, and none of them said there'd be two."), t("老管家，当年孩子你抱过，先说你记得什么？", "Butler, you held her that day. What do you remember?")),
        s(t("那天下午我在家等电话，后来那封结果……先说当天。", "That afternoon I was home waiting by the phone. The results that came later... let's stay with that day."), t("富豪，你说在商场等消息，为什么偏偏坐在双人桌？", "Darling, if you were waiting for news at the mall, why a table for two?")),
        s(t("两个人都拿合同，那真正的孩子会不会根本没收到消息？", "Both have acting contracts. What if our real daughter never heard about this?"), t("富豪的弟弟，先别算股份，找人的消息还能往哪儿发？", "Brother-in-law, put the shares aside. Where else can we send the search notice?")),
        s(t("（对镜头）女儿，不管你在哪里，这个家愿意等你开口。", "(to the camera) Wherever you are, my girl, this family is ready to listen."), t("各位，能先把寻人电话留在画面上，再争照片吗？", "Everyone, can we keep the contact number on screen before arguing about the photos?")),
      ),
      r(
        t("站得笔直，一听「商场」就掏空气手帕擦汗", "Stand rigidly upright and mop your brow with an imaginary handkerchief whenever you hear “mall”."),
        s(t("那天，我只离开了五分钟。", "That day, I only stepped away for five minutes."), t("富豪，您当时在商场哪家店门口，能说具体点吗？", "Sir, which shop were you outside at the mall? Can you be specific?")),
        s(t("那天下午我去小卖部看号……看钟，回来就乱了。", "That afternoon I checked the numbers at the kiosk... the clock. When I came back, everything was chaos."), t("富豪夫人，您抽屉里那封没拆的结果，是哪年寄来的？", "Madam, what year did that unopened results envelope arrive?")),
        s(t("合同能找出两个演员，可找不出二十年前那条回家的路。", "A contract can find two actors. It can't find the way home from twenty years ago."), t("富豪，当年的商场记录，能不能从那张双人桌查起？", "Sir, could we start checking the old mall records with that table for two?")),
        s(t("（对镜头）小姐，若你记得一点回家的路，我们愿意去接。", "(to the camera) Miss, if you remember any part of the way home, we'll come and meet you."), t("各位，谁能把那天下午的时间再对一遍？", "Everyone, can we compare the times from that afternoon once more?")),
      ),
      r(
        t("嘴上不停说「恭喜」，手指却在掌心算股份", "Keep saying “Congratulations” while calculating shares on your palm."),
        s(t("恭喜大哥！那个……股份怎么分？", "Congratulations, brother! So... about the shares?"), t("富豪夫人，先别认两个，照片是不是同一份底片？", "Sister-in-law, before we welcome two daughters, are those photos from the same original?")),
        s(t("那天下午我在公司等大哥，现在的家事……别往后问了。", "That afternoon I was at the office waiting for my brother. My family these days... let's not jump ahead."), t("老管家，你那张小票上的一百，是买东西还是中奖了？", "Butler, that hundred on your little slip. Was it a purchase or a prize?")),
        s(t("一天两百，这继承人还带试用期？真孩子可得继续找。", "Two hundred a day? Are heirs on probation now? We still need to find the real one."), t("富豪夫人，旧鉴定和今天的照片，能不能先对日期？", "Sister-in-law, could we compare the dates on the old test and today's photos?")),
        s(t("（对镜头）侄女，家门给你留着，股份的事回家再谈。", "(to the camera) Niece, the door is open. We can discuss the shares once you're home."), t("大哥，寻人启事要不要再发一次，别急着关镜头？", "Brother, shall we send the search notice out again before switching off the cameras?")),
      ),
      r(
        t("不断翻空气小本子，每翻一页就偷看富豪夫人", "Flip through an imaginary notebook and steal a glance at the tycoon's wife with every page."),
        s(t("二十年前那天的事，我本子上都记着。", "I wrote down everything about that day. It's all in here."), t("富豪夫人，您想从哪一页听起，找人还是等电话？", "Madam, which page would you like first? The search, or waiting for the phone?")),
        s(t("那天下午我在商场记行程，夫人的消息……我总要先看。", "That afternoon I was logging the mall visit. Messages from Madam... I always check those first."), t("富豪，双人桌那一段，要按本子上的时间念吗？", "Sir, shall I read the time of that table-for-two stop from my notes?")),
        s(t("两份合同都能核日期，真孩子的线索还得往前翻。", "We can date both acting contracts. For the real daughter, we need to turn back a few pages."), t("富豪夫人，您那封旧结果，愿意先看寄件日期吗？", "Madam, would you start by checking the postmark on those old results?")),
        s(t("（对镜头）小姐，你妈妈等你的每一年，这里都有记录。", "(to the camera) Miss, every year your mother waited is written down here."), t("富豪夫人，您还有哪句话想让镜头带给她？", "Madam, what else would you like the camera to carry to her?")),
      ),
      r(
        t("拿空气流程单敲掌心，一有空隙就伸手要话筒", "Tap an imaginary run sheet against your palm and reach for the mic whenever there's a pause."),
        s(t("我们先按流程走，下一项是……合影！", "Let's stick to the schedule. Next up is... photos!"), t("富豪，合影先留空位，还是先核实两位的资料？", "Sir, leave a space in the photo, or check both women's details first?")),
        s(t("那天下午我不在商场，今天的转播去向……先对旧事吧。", "I wasn't at the mall that afternoon. As for where today's feed is going... let's stick to the old facts."), t("老管家，能对着话筒说清，是几点离开那五分钟？", "Butler, into the mic please. What time did those five minutes start?")),
        s(t("日薪两百不在我的流程单上，这项不能直接剪成结局。", "Two hundred a day isn't on my run sheet. We can't edit that into a happy ending."), t("富豪，真女儿可能正在看，能否先把寻人信息再念一遍？", "Sir, your real daughter might be watching. Can we read the search notice again?")),
        s(t("（对镜头）这位女儿，你有话可以慢慢说，镜头先等你。", "(to the camera) To the daughter watching: take your time. We can keep the camera here."), t("富豪夫人，最后这句给女儿的话，您愿意再说一次吗？", "Madam, would you like to say your message to your daughter once more?")),
      ),
    ],
    culprit: [
      t("反复说「两个都像」，再指最紧张的人：「倒是这位，怎么一直冒汗？」", "Keep saying “They both look like her”, then point at whoever seems most nervous: “Why all the sweating?”"),
      t("听见演员合同还脱口说「两个都像」，马上改口：「我是说，看照片都像。」", "Blurt “They both look like her” even after the contracts appear, then cover: “I meant in the photographs.”"),
    ],
  },

  "show-the-top-tipper": {
    roles: [
      r(
        t("正对镜头就甜笑，转开脸立刻翻白眼，再把笑容装回去", "Smile sweetly at the camera, roll your eyes when you turn away, then put the smile straight back on."),
        s(t("谢谢大哥！但我真的不认识你哦！", "Thank you so much! But I really don't know you, okay?"), t("运营小哥，这账号的手机号，你能先核对最后四位吗？", "Tech guy, can you check the last four digits of that account's phone number?")),
        s(t("刚才我对着镜头，手机在支架上；别碰那三层……菜单。", "I was on camera, phone on its stand. Don't touch those three layers of... menus."), t("经纪人，后台收入和你给我的表，怎么又对不上？", "Manager, why don't the earnings on screen match the sheet you gave me?")),
        s(t("（看左边）点个赞就叫老婆？这直播间得先补个标点。", "(look left) One like and suddenly it's “babe”? This chat needs a punctuation lesson."), t("我左边这位，你点赞前读完整句话了吗？", "Person on my left, did you read the whole message before liking it?")),
        s(t("（对镜头）家人们，称呼不是证据，礼物也不包售后约会。", "(to the camera) Folks, pet names aren't proof, and gifts don't come with an after-stream date."), t("运营小哥，能把账号核清楚，再让弹幕编下一集吗？", "Tech guy, can we check the account before the chat writes episode two?")),
      ),
      r(
        t("端着空气水杯躲镜头，一听自己的称呼就往旁边缩", "Hold an imaginary glass of water off camera and duck sideways whenever anyone addresses you."),
        s(t("我、我就是递水的，别拍我。", "I-I just bring the water. Don't film me."), t("女主播，这杯水放哪儿，才不会又把我拍进去？", "Streamer, where can I put this water without ending up in the shot again?")),
        s(t("刚才我在支架旁递水，手机亮了别的直播……我马上关了。", "I was handing over water by the stand. Another stream lit up my phone... I closed it right away."), t("运营小哥，那五千个粉丝，怎么连招呼都打得一模一样？", "Tech guy, why do five thousand followers say hello in exactly the same words?")),
        s(t("（看左边）连点赞都查？我现在连水杯都不敢点头了。", "(look left) We're investigating likes now? I'm scared to nod at the water glass."), t("我左边这位，你点赞的手指能先离开屏幕吗？", "Person on my left, could your liking finger step away from the screen a moment?")),
        s(t("（朝镜头外说）我递的是水，不负责替任何账号认领称呼。", "(from off camera) I deliver water. I don't assign pet names to accounts."), t("女主播，能不能先把谁用了这个账号说清楚？", "Streamer, can we establish who used this account first?")),
      ),
      r(
        t("在掌心按空气计算器，一听金额就说「先算一下」", "Tap an imaginary calculator on your palm and say “Let's do the maths” whenever money comes up."),
        s(t("先别慌，一百万是好事，我们先分一下。", "Don't panic. A million is good news. Let's divide it up first."), t("女主播，先别谢第二遍，这笔礼物到账了吗？", "Streamer, before you thank them twice, has the gift actually cleared?")),
        s(t("刚才我在桌边算分成，手机压着表；少的那栏……还没对。", "I was at the desk doing the split, phone on the sheet. The missing column... hasn't been reconciled."), t("女主播，你说没开滤镜，那三层开关怎么都亮着？", "Streamer, if the filters are off, why are all three switches lit up?")),
        s(t("（看左边）一个赞要算几个人情？我这计算器没有这键。", "(look left) What's one like worth in favours? My calculator doesn't have that button."), t("我左边这位，点的是赞还是付款，敢确认一遍吗？", "Person on my left, was that a like or a payment? Want to double-check?")),
        s(t("（对镜头）礼物我们核账，感情不能按五五分成。", "(to the camera) We'll reconcile the gift. Feelings don't split fifty-fifty."), t("运营小哥，能把账号和设备对上，别先让我算恋爱账？", "Tech guy, match the account to a device before making me calculate anyone's love life?")),
      ),
      r(
        t("两手抱着三部空气手机，一被问就举起一部说「调设备」", "Juggle three imaginary phones; whenever questioned, hold one up and say “Adjusting the gear.”"),
        s(t("数据是正常的，绝对正常。", "The numbers are normal. Totally normal."), t("经纪人，这一百万你要先核账号，还是先按计算器？", "Manager, are we checking the account first, or going straight to the calculator?")),
        s(t("刚才我在支架边调三部手机，五千个新粉……先别展开。", "I was by the stand adjusting three phones. Those five thousand new followers... separate discussion."), t("主播的老公，你手机里那个送礼页面，怎么不是咱们直播间？", "Husband, why is the gift screen on your phone showing a different stream?")),
        s(t("（看左边）我管三部手机，也没教过点赞自动认亲啊。", "(look left) I run three phones, and none has a “like to join the family” setting."), t("我左边这位，刚才点赞的是哪部手机，能指一下吗？", "Person on my left, which phone did you use for that like? Can you point to it?")),
        s(t("（对镜头）账号还在核对，点赞不能代替本人签字。", "(to the camera) We're checking the account. A like isn't a signed statement."), t("各位，谁愿意先说清手机在哪，别只说数据正常？", "Everyone, who'll tell us where their phone was, rather than just calling the numbers normal?")),
      ),
      r(
        t("抱着空气保温盒，见人就递饭，一开口先夸女儿", "Hug an imaginary lunch box, offer everyone dinner, and start each turn by praising your daughter."),
        s(t("我女儿这么漂亮，有人喜欢正常嘛！", "My daughter's gorgeous. Of course someone likes her!"), t("女主播，先吃饭行不行，那个大哥还能隔着屏幕闻见菜香？", "Sweetheart, can you eat first? Can that top tipper smell dinner through the screen?")),
        s(t("刚才我在门口摆饭，手机在盒旁；夸她那条……谁都能夸嘛。", "I was setting dinner by the door, phone beside the box. That lovely comment... anyone could've written it."), t("经纪人，女儿后台那笔收入，怎么又没上你的表？", "Manager, why is that payment on her dashboard missing from your sheet again?")),
        s(t("（看左边）我带的是两盒饭，没想到还得按点赞来认人。", "(look left) I brought two dinners. Didn't know the seating plan depended on likes."), t("我左边这位，你夸我女儿，还是在夸那个账号？", "Person on my left, were you praising my daughter or that account?")),
        s(t("（对镜头）我是来送饭的，饭要趁热，话要查清再说。", "(to the camera) I'm delivering dinner. Food should be hot; claims should be checked."), t("女主播，查完账号能不能先吃一口，别让饭也上热搜？", "Sweetheart, after checking the account, can you eat before dinner gets its own gossip thread?")),
      ),
    ],
    culprit: [
      t("把手机屏幕朝下扣住，指身边的人：「先查这位的，我这部快没电了。」", "Put your phone face down and point beside you: “Check this one's first. My battery's nearly dead.”"),
      t("听见要核账号就把手机藏到背后，说：「黑屏了，充上电再说吧。」", "When anyone asks to check the account, hide your phone behind you: “Screen's dead. Let's wait till it's charged.”"),
    ],
  },

  "solo-paternity-results": {
    roles: [
      r(
        t("装得很轻松，报告念一个词就推一次空气眼镜", "Act breezy and push up imaginary glasses after every few words of the report."),
        s(t("好，我念了啊，大家别紧张。", "Okay, I'm reading it now. Nobody panic."), t("各位，我从来没怀疑过，图个安心也要这么多人围观吗？", "Everyone, I never had a doubt. Does peace of mind really need this big an audience?")),
        s(t("送检日期，周一。样本编号，零三。受检人……我再看一眼。", "Submitted Monday. Sample number, zero three. Person tested... let me look at that again."), t("各位，能先让我把这一行念完，再问下一行吗？", "Everyone, can I finish this line before you ask about the next one?")),
        s(t("妈，是你寄的？那你递到窗口的时候，信封已经封好了吧？", "Mum, you mailed it? Was the envelope already sealed when you handed it over?"), t("奶奶，你记得寄件日期吗，咱们先对日期？", "Grandma, do you remember the mailing date? Could we start there?")),
        s(t("（举杯）我们永远是一家人，今天这顿饭不能凉。", "(raise your glass) We'll always be a family. Let's not let dinner go cold."), t("各位，能不能先碰个杯，再问我刚才为什么停了？", "Everyone, can we clink glasses before asking about those pauses?")),
      ),
    ],
    culprit: [
      t("念报告时停很久，两次；再说一次「这种东西也不一定准」，别解释停顿。", "While reading, pause far too long twice. Say “These things aren't always accurate” once. Don't explain the pauses."),
      t("装作早看过结果，说「这行我三天前就……算了，继续念」，用熟悉的口气掩饰。", "Sound as if you've known for days: “This bit, three days ago I... never mind. Reading on.” Use familiarity as cover."),
    ],
  },

  "solo-ceo-surprise-wedding": {
    roles: [
      r(
        t("双手插兜冷着脸，每次说「夫人」又忍不住笑一下", "Keep your hands in your pockets and your face stern, except for a little smile whenever you say “my wife”."),
        s(t("我只说一次：我结婚了。", "I'll say this once. I'm married."), t("各位，昨天办的事，今天宣布，有谁需要我再说一次？", "Everyone, it happened yesterday. I'm announcing it today. Does anyone need me to repeat that?")),
        s(t("我们在咖啡馆认识，她说先谈条件，我说先别让咖啡凉。", "We met at a coffee shop. She wanted to discuss terms. I wanted to drink my flat white while it was hot."), t("各位，认识的经过说完了，谁还想追问那杯咖啡的钱？", "Everyone, that's how we met. Who still has questions about the coffee bill?")),
        s(t("一年改一辈子？夫人这次的修改意见，倒是很有魄力。", "One year to forever? My wife certainly knows how to ask for a revision."), t("秘书，她是在楼下等我，还是等我先答应这一条？", "Assistant, is she waiting downstairs for me, or waiting for me to agree to that revision?")),
        s(t("今天加班取消，我下楼接夫人，你们准点回家。", "No overtime tonight. I'm going downstairs to meet my wife. You can all go home on time."), t("各位，谁能先鼓掌，别把这场大会开成财务问答？", "Everyone, can someone clap before this turns into a financial Q and A?")),
      ),
    ],
    culprit: [
      t("讲相识时叫错一次新娘名字，马上改正；掏手机看「条款」两次，再装镇定。", "While telling how you met, get your wife's name wrong once, then correct it. Check “the terms” on your phone twice. Stay calm."),
      t("一提钱就打哈哈：「哈哈，资金的事改天再谈」，让人以为你在躲公司的账。", "Dodge money questions with “Ha, let's discuss funding another day”, so they think you're hiding the company's finances."),
    ],
  },

  // the second book and the third: dramaScripts2.ts, dramaScripts3.ts
  ...MORE_SCRIPTS,
  ...SPICY_SCRIPTS,
};

/** One role's script in a scene (found by the role's Chinese name, the same on every phone). */
export function roleScript(id: string | null | undefined, role: T | null | undefined): RoleScript | undefined {
  if (!role || !hasScript(id)) return undefined;
  const i = SCENES.find((x) => x.id === id)?.roles.findIndex((x) => x.name.zh === role.zh) ?? -1;
  return i >= 0 ? SCRIPTS[id!].roles[i] : undefined;
}
