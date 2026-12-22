import type { T } from "../i18n";
import { SCENES } from "./drama";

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
 */
/** `to`: whom the question is for, a place among the scene's roles, when it's known (an AI-written scene); else it's read from the words. */
export type ScriptStep = { say: T; ask: T; to?: number };
export type RoleScript = { trait: T; steps: ScriptStep[] };
export type SceneScript = { roles: RoleScript[]; culprit: T[] };

const t = (zh: string, en: string): T => ({ zh, en });
const s = (say: T, ask: T): ScriptStep => ({ say, ask });
const r = (trait: T, ...steps: ScriptStep[]): RoleScript => ({ trait, steps });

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
        t("全程用力假笑，语速越说越快，两只手不知道往哪儿放", "Grin way too hard, talk faster and faster, and fidget nonstop with both hands."),
        s(t("各位来宾晚上好！我和新郎从小玩到大，看他娶到这么美的新娘……真是羡慕！", "Good evening, everyone! I've known the groom since grade one, and seeing him marry a bride this stunning... lucky guy!"), t("前排的朋友顺便帮我瞄一眼，地毯刚吸过尘吗？我就随口问问！", "Quick question for the front tables: did they vacuum this carpet recently? Just curious!")),
        s(t("记得大学时新郎去约会，紧张得鞋带掉了都没发现……（低头扫一眼地板）咦，没东西。", "In college this guy tripped on his own shoelaces mid-date... (glancing at the floor) nope, nothing shiny down there."), t("认识新郎的朋友们，你们说他平时是不是也挺爱丢小东西的？", "Friends of the groom. Would you say losing tiny valuables runs in our friend group?")),
        s(t("现在就送婚戒？别急嘛！按老规矩，得先让新郎讲五分钟恋爱史，好戏要压轴！", "Bring up the rings right now? Hold on! Tradition says the groom tells a five-minute love story first!"), t("新娘今晚这么动人，大家想不想先听我再夸她三分钟？", "Look how gorgeous the bride is tonight. Who wants three more minutes of my toast first?")),
        s(t("（高举酒杯）祝新人百年好合，真爱本身就是最好的信物，哪分什么金啊钻的！", "(raising a glass) To the happy couple! True love binds two hearts tighter than any tiny metal circle!"), t("来，全场干杯！各位亲友还有什么问题想考考我这位伴郎吗？", "Everybody drink! Any last questions for the calmest best man in Vancouver?")),
      ),
    ],
    culprit: [
      t("讲糗事时偷偷摸三次西装口袋，再假装系鞋带低头往地上找一眼。", "Pat your suit pockets three times during your story, and find an excuse to scan the floor."),
      t("为了打掩护，深情地朝「新娘」那边多看几眼再叹口气，让人以为你暗恋她。", "To throw everyone off, sneak long wistful looks toward “the bride” and sigh, like you're in love with her."),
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
        t("微微弓着腰，扯着尖细长音喊「百官听旨——」，每句念完停一下等磕头", "Stoop slightly, draw out a high thin “Hear ye...”, and pause after every line for bows."),
        s(t("奉天承运，皇帝诏曰——满朝文武还不快快跪好，竖起耳朵听宣！", "By order of His Majesty, hear ye! Every minister in court, on your knees and listen close!"), t("底下哪位大人抬头瞄卷轴呢？御笔亲书岂是你们能随便偷看的？", "Who down there is squinting at my scroll? Royal ink isn't for peeking!")),
        s(t("兹有百官勤勉，四海升平……（眯眼盯黄绸）清蒸鲈鱼……啊不，风调雨顺！", "Whereas the court serves loyally... (squinting at the scroll) steamed sea bass... I mean, bountiful harvests!"), t("众位大人，前半段圣意可都记在心里了？有谁要上前问话？", "Ministers, is His Majesty's wisdom clear so far, or does anyone have a question?")),
        s(t("皇上要听第三行？天子金言岂能掐头去尾！奉天承运……容奴才从头背一遍！", "Just the third line, Sire? Royal words must flow whole! By order of His Majesty... let me take it from the top!"), t("列位大人评评理，圣旨一气呵成才显皇家气派，是不是这个理？", "Back me up, ministers. Doesn't a royal decree lose its majesty if you skip straight to line three?")),
        s(t("（飞快把圣旨卷紧）钦此——！百官平身，这道旨意咱家立刻送回内库锁好！", "(rolling the scroll shut fast) So it is decreed! Rise, everyone. This scroll goes straight into the vault!"), t("退朝之前，哪位大人还想考考咱家这二十年的传旨记性？", "Before court adjourns, does anyone wish to test my twenty years of perfect recall?")),
      ),
    ],
    culprit: [
      t("念旨时先把「圣旨」上下拿倒一次再翻正；谁让你重念某一句，必须从头背起。", "Hold the imaginary scroll upside down once; if anyone asks for one specific line, start again from the very top."),
      t("为了打掩护，念到赏赐那句先清嗓子再压低声音偷笑，像你私改过圣旨。", "To throw everyone off, clear your throat and drop your voice slyly on the reward line, as if you tampered with it."),
    ],
  },

  "solo-parents-evening": {
    roles: [
      r(
        t("满脸自豪微笑，把「成绩单」晃得哗哗响，口头禅「其实我们家也没怎么管」", "Beam with pride, wave an imaginary report card, and keep saying “Honestly, we barely push them.”"),
        s(t("各位家长好！其实我们家也没怎么管，就考了第一，全靠张老……李老师教得好！", "Evening, parents! Honestly, we barely push them. Somehow topped the class, thanks to Mr. Chen... uh, Ms. Lin!"), t("对了，咱们这间是三年级二班吧？墙上的奖状看着真喜庆！", "By the way, this is Room 204, right? Love what you've done with the wall charts!")),
        s(t("心得就三条：早睡早起、少看电视、还有每晚十点我亲自……指导手工作业排版！", "Three tips: early bedtimes, less screen time, and at ten every night I personally... oversee the diorama glue work!"), t("在座的家长们，你们平时辅导孩子功课，最头疼哪一科呀？", "Other parents in the room. Which subject gives your household the biggest headache?")),
        s(t("您问我家孩子坐哪个位子？好学生心怀全班，坐哪一排都是第一排，精神在讲台正中！", "Which seat is my child's? Why, an eager learner belongs to the whole room. Spiritually front and centre!"), t("再说咱们班不是每周轮换座位吗，各位家长难道背得出座位表？", "Doesn't this class rotate desks every Friday anyway. Can any parent here keep track?")),
        s(t("（带头热烈鼓掌）再次感谢王老……咱们敬爱的班主任！祝全班下学期再创佳绩！", "(leading the applause) Big round of applause for Coach... our wonderful homeroom teacher!"), t("散会之前，还有哪位家长想向我请教一下考第一的秘诀？", "Before we head out, any final parenting questions from the floor?")),
      ),
    ],
    culprit: [
      t("分享时故意叫错两次老师的姓，还要伸长脖子往教室门口的班牌偷看一眼。", "Get the teacher's name wrong twice, and crane your neck to sneak a peek at the class sign by the door."),
      t("为了打掩护，把上周作业的题目步骤讲得清清楚楚，好像全是你替孩子写的。", "To throw everyone off, describe last week's homework in suspicious detail, as if you did it all yourself."),
    ],
  },

  "solo-night-guard": {
    roles: [
      r(
        t("双脚并拢站得笔直，攥着空气手电筒乱晃，开口就喊「报告领导！」", "Stand stiffly at attention, wave an imaginary torch, and bark “Reporting, chief!”"),
        s(t("报告领导！夜班保安老王，昨晚十点到今早六点全程值守，眼皮都没合一下！", "Reporting, chief! Night shift ten to six, eyes peeled the entire eight hours!"), t("经理、警官，金店到底是几点几分进的贼，你们有准数了吗？", "Manager, officers. Do we know the exact minute the jewellery shop got hit?")),
        s(t("报告领导！零点我在正门，一点到四点嘛……就在各楼层灵活机动巡逻！", "Reporting, chief! Midnight at the main doors, and from one to four-ish... dynamic roving patrol!"), t("三楼电玩城昨晚机器没少币吧？我就随口关心一下消防安全！", "Nobody noticed any high scores on the third-floor arcade machines today, right? Just checking!")),
        s(t("监控拍到三点打呼噜？报告领导，那是我在闭目监听排风管里的可疑动静！", "Snoring at 3 a.m.?! Reporting, chief. My eyes were shut for acoustic vent surveillance!"), t("光凭一张黑白照片怎么听得出呼噜声，各位警官说是不是这个理？", "How does a silent security photo prove snoring anyway. Care to explain that, detectives?")),
        s(t("报告领导！（立正敬礼）今晚起我拎两壶浓茶绕金店跑圈，保证万无一失！", "Reporting, chief! (salute) Starting tonight, double espressos and laps around the gold counter!"), t("各位还有什么要盘问的？没有的话我先回保安室补……补写巡逻日志了！", "Any last questions before I head back to the guard room to... catch up on paperwork?")),
      ),
    ],
    culprit: [
      t("讲巡逻时间时连打两个大哈欠，一被问到凌晨具体几点就含糊其辞糊弄过去。", "Yawn twice during your timeline, and go vague whenever anyone presses you on an exact hour."),
      t("为了打掩护，时不时捂住沉甸甸的裤兜往后躲，让人以为金首饰是你偷的。", "To throw everyone off, keep patting and guarding your pocket as if the stolen gold is right in there."),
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
        t("举着空气手电筒挨个照别人的脸，审问口气：「都站好别躲光！」", "Shine an imaginary flashlight in people's faces like a detective: “Stay in the beam!”"),
        s(t("都站好别躲光！我刚查过配电房，不是故障，是有人故意把总闸拉下来的！", "Stay in the beam! That wasn't an outage. Somebody walked into the breaker room and pulled the switch!"), t("楼上打游戏的，断电那一秒整栋楼就听见你惨叫，你下过楼没有？", "Gamer upstairs, the whole stairwell heard you scream when the power died. Did you come down here?")),
        s(t("总闸钥匙归我管，从不离身……基本不离身！门口那颗钉子，大家就别盯着看了！", "I hold the master key, and it never leaves me... well, almost never! Nobody look at that hook by the door!"), t("新搬来的租客，你昨天才搬进楼，刚才黑灯瞎火在楼梯口转悠什么？", "New tenant, you moved in yesterday. What were you doing lingering near the basement stairs?")),
        s(t("都站好别躲光！总闸把手上留着一个湿手印，所有人把手伸出来验一验！", "Stay in the beam! There's a damp handprint right on the breaker. Everybody hold out your hands!"), t("外卖员，你手指头潮乎乎的，是冰可乐化了还是刚拉过电闸？", "Delivery driver, why are your hands wet. Cold drink condensation, or the main switch?")),
        s(t("我当物业经理最怕停电被业主投诉，吃饱了撑的才会拉自家大楼的闸！", "A blackout means thirty angry resident calls for me. Pulling my own breaker would ruin my night!"), t("合闸来电前最后问一句，今晚是谁顶着一头湿头发下楼的？", "Before I flip the lights back on: who walked into this lobby with wet hair tonight?")),
      ),
      r(
        t("双手抱头抓狂，每句话都要哀嚎一句「我的决赛就差一滴血！」", "Clutch your head in agony and wail “One hit away from winning the final!” every turn."),
        s(t("我的决赛就差一滴血！眼看就要捧杯突然断网，谁跟我的冠军过不去！", "One hit away from winning the final! The trophy was mine when the Wi-Fi died. Who ruined my match?!"), t("物业经理，配电房钥匙就你有，不会是你嫌半夜耗电自己拉的吧？", "Building manager, you're the only one with the key. Did you cut the power yourself?")),
        s(t("停电那刻我双手都在猛敲机械键盘！我那台电脑……超级省电的，大家千万别去查电表！", "Both hands were hammering my keyboard! And my gaming rig is... super energy-efficient. Nobody check the meter!"), t("楼下的奶奶，您平时九点雷打不动熄灯，怎么十一点半了眼睛还这么亮？", "Grandma downstairs, if you're in bed at nine sharp, how are you wide awake near midnight?")),
        s(t("查湿手印？你们摸，我这全是打团战紧张出来的干手汗，一滴水都没沾！", "A damp handprint? Check my palms. Pure dry gaming sweat, haven't washed up since dinner!"), t("新搬来的租客，你领口怎么湿了一小块，刚才在家干什么呢？", "New tenant, why does your collar look damp. What were you doing when the lights went?")),
        s(t("我的决赛就差一滴血，自拉电闸等于自毁前程，打死都不可能是我！", "One hit away from winning the final. Cutting my own internet would be gamer treason!"), t("你们细听，现在整栋楼静得掉根针都听见，到底谁最盼着安静？", "Listen to how dead quiet the building is right now. Who wanted silence most tonight?")),
      ),
      r(
        t("捂嘴假装打困哈欠，眼神却精神得很，口头禅「奶奶早睡着啦」", "Fake a sleepy yawn with wide-awake eyes: “Goodness, Grandma was asleep hours ago.”"),
        s(t("哎哟，奶奶早睡着啦，黑灯瞎火的你们聚在一楼大堂吵什么呀？", "Goodness, Grandma was asleep hours ago! What's all the commotion down in the lobby?"), t("外卖员，你不去送宵夜，黑漆漆站在电梯厅拐角摸什么呢？", "Delivery driver, instead of dropping off food, what were you doing down the dark hall?")),
        s(t("断电时我正闭着眼养神……才没躲被窝追四十集大结局呢，男女主到底成了没？", "I was resting my eyes in bed... definitely not streaming the season finale. Wait, did they kiss?!"), t("物业经理，你天天吹配电房锁得牢，那门框上晃荡的备用钥匙是谁挂的？", "Building manager, if that room's locked tight, whose spare key hangs right outside the door?")),
        s(t("奶奶早睡着啦，两只手干干爽爽，连床头温水杯都没碰过！", "Goodness, Grandma was asleep hours ago. Hands dry as parchment, haven't touched a tap since eight!"), t("楼上打游戏的，你冲下来时脑门湿亮湿亮的，刚洗过把冷水脸吧？", "Gamer upstairs, your hair looks damp around the temples. Splash cold water on yourself earlier?")),
        s(t("奶奶的大……大好美梦正做到最要紧那一秒！谁拉的闸，奶奶第一个饶不了他！", "Cutting power right at the big reveal... of my dream! Unforgivable. Nobody wants the lights back more than Grandma!"), t("大伙儿互相摸摸肩膀和头发，看谁身上还潮乎乎的？", "Check your neighbour's hair and sleeves, everyone. Who's still damp from a shower?")),
      ),
      r(
        t("客气得频频点头，一听见奇怪动静就大声咳嗽「咳咳咳！」掩盖", "Nod extra politely and let out a loud “COUGH, COUGH!” whenever there's a suspect sound."),
        s(t("各位邻居多多关照，我昨天才搬来……咳咳咳！刚才绝对没有猫叫，是我呛着了！", "Lovely meeting the neighbours, I moved in yesterday... COUGH! Nobody meowed, dry throat!"), t("楼下的奶奶，您既然睡熟了，怎么停电半分钟就穿好外套下楼了？", "Grandma downstairs, for someone sound asleep, how'd you beat everyone down to the lobby?")),
        s(t("断电时我在客厅拆搬家纸箱，房门反锁着，连地下室往哪儿拐都还不认识！", "I was unpacking moving boxes with the chain on. I don't even know where the breaker room is yet!"), t("外卖员，你手里那袋炸鸡封口贴怎么撕开了，嘴角还沾着脆皮渣？", "Delivery driver, why is the tamper seal torn on that order, with crumbs on your lip?")),
        s(t("咳咳咳！我两手全是拆纸箱蹭的灰尘，干巴巴的哪来半点水印子！", "COUGH! Both my hands are dusty from cardboard boxes. Not a drop of water on them!"), t("物业经理，你说总闸上有湿手印，该不会是你自己冒雨巡楼留下的吧？", "Building manager, sure you didn't leave that damp print yourself checking the switch?")),
        s(t("我刚交完押金住进来，巴不得邻里和睦，哪敢第二天就拉整栋楼的电闸！", "I moved in twenty-four hours ago. Why would I make enemies with the whole building on night two?!"), t("说句公道话，这阵子楼里到底谁家音响天天吵人睡觉？", "Honestly though, whose speakers have been keeping half this building awake for a month?")),
      ),
      r(
        t("拎着空气外卖袋狂看手机倒计时，口头禅「超时要扣钱了！」", "Hold up an imaginary delivery bag and check your phone timer: “My order's timing out!”"),
        s(t("超时要扣钱了！我刚按亮电梯灯就全黑了，十八楼爬上去腿都要断！", "My order's timing out! The elevator died right as I got here, and eighteen floors is brutal!"), t("新搬来的租客，我进门时听见安全通道铁门响了一声，是你走出来的吧？", "New tenant, I heard the stairwell door click right as the lights went out. Was that you?")),
        s(t("我老老实实站在电梯口等，盒里要是少块鸡块肯定是商家漏装，别赖骑手！", "I stood right by the elevator! If the customer's short one nugget, blame the restaurant!"), t("楼上打游戏的，听说上个月这栋楼跳闸也是被你那台大电脑带崩的？", "Gamer upstairs, didn't your giant setup trip the building's power last month too?")),
        s(t("超时要扣钱了！我手背上沾的是炸鸡热气油星，可不是浴室自来水！", "My order's timing out! That's warm takeout steam on my fingers, not tap water!"), t("楼下的奶奶，您说在睡觉，怎么手里还紧紧攥着电视遥控器？", "Grandma downstairs, if you were fast asleep, why did you bring the TV remote downstairs?")),
        s(t("停电一晚我少跑五单白干两小时，拉电闸就是跟我的钱包作对！", "Every dark minute costs me tips. Pulling a building breaker is the last thing I'd do!"), t("快查清楚好开电梯，刚才谁随口说停电那会儿自己在洗澡来着？", "Hurry up and find them. Who claimed they were in the shower when the power cut?")),
      ),
      r(
        t("头顶扶着歪掉的「派对尖帽」，跟着节奏晃肩膀说「我们派对超安静」", "Straighten an imaginary party hat and sway slightly: “Our party was super quiet!”"),
        s(t("我们派对超安静！生日歌刚起个头屋里就黑了，省得吹蜡烛前还要关灯！", "Our party was super quiet! Two bars into Happy Birthday and the whole unit went dark!"), t("物业经理，是不是有人打投诉电话，你干脆拉总闸给我们停音响？", "Building manager, did someone call in a complaint so you killed the power on my birthday?")),
        s(t("停电那刻我正双手捧着生日蛋糕许愿，蓝牙音箱才开两格，绝对不扰民！", "I was holding the birthday cake making a wish, and the speaker volume was barely on two!"), t("楼上打游戏的，你拍桌子的震动比音乐响多了，是不是你下楼拉的闸？", "Gamer upstairs, your desk-pounding shakes our ceiling. Did you flip the breaker to spite us?")),
        s(t("我们派对超安静，我指尖沾的是草莓奶油，甜丝丝的，可不是水渍！", "Our party was super quiet, and that's cake frosting on my fingers, not water!"), t("新搬来的租客，你就住我们隔壁，是不是嫌热闹溜下去关电了？", "New tenant, we share a wall. Did our singing send you marching down to the breaker?")),
        s(t("我家一屋子朋友还摸黑等切蛋糕呢，谁会在自己生日夜断电扫兴！", "I've got ten friends upstairs sitting in the dark. Why would I ruin my own birthday party?!"), t("敢做敢当，到底是谁嫌楼里吵想强行让全楼静音？", "Own up already: who pulled the plug just to force a quiet night on everybody?")),
      ),
      r(
        t("困得眼皮打架扶着空气墙，说话慢吞吞，时不时拍掉衣角「猫粮渣」", "Lean sleepily on an imaginary wall, speak slowly, and brush kibble dust off your scrubs."),
        s(t("刚值完十二小时夜班回来，钥匙还没插进锁眼就黑了，让我靠墙歇会儿……", "Twelve hours on hospital night shift and the lights die at my door. Let me lean here a second..."), t("开派对的邻居，我在一楼信箱那儿都听见你家重低音了，今晚还不消停？", "Party neighbour, your bass was rattling the lobby mailboxes. Still going strong tonight?")),
        s(t("断电时我在二楼楼梯拐角……歇脚，兜里沙沙响的是薄荷糖，绝不是猫粮！", "When it went dark I was on the stairs... catching my breath! My pocket's full of mints, not kibble!"), t("新搬来的租客，我摸黑路过你家门口，怎么听见屋里有小爪子挠门？", "New tenant, when I passed your door in the dark, what was scratching and purring inside?")),
        s(t("验手印随便摸，我在急诊室擦了二十遍酒精洗手液，手干得都裂口了！", "Check my hands anytime. A full shift of hospital sanitizer left them bone dry!"), t("开派对的邻居，你刚才从冰桶里捞饮料，两只手还没擦干吧？", "Party neighbour, weren't you fishing cans out of a bucket of melted ice five minutes ago?")),
        s(t("我现在沾着枕头就能睡死过去，给我一百块都没力气绕去地下室拉闸！", "I'm too exhausted to climb stairs, let alone hike down to the basement to flip switches!"), t("你们看大堂里，谁现在不用听噪音反而一脸神清气爽？", "Look around the lobby: who looks suspiciously happy that every speaker went silent?")),
      ),
      r(
        t("手里拍着一厚沓「通知纸」，开口必提「按本栋业主规约」", "Slap an imaginary stack of notices and start with “Per Condo Board Regulations...”"),
        s(t("按本栋业主规约，私动整栋电力设施必须严办，我现在就起草通报！", "Per Condo Board Regulations, tampering with main power calls for an emergency hearing!"), t("物业经理，总闸门锁形同虚设，你们物业今年还想不想续签合同了？", "Building manager, leaving the breaker accessible. Care to explain that at next month's review?")),
        s(t("停电时我在负一楼巡视公共走道……墙角插座绝对没连着我的电动车充电器！", "I was inspecting the parkade... and that cord plugged into the hallway outlet is definitely not my e-bike!"), t("夜班护士，规约三令五申禁止楼道投喂，拐角那碟猫粮是不是你放的？", "Night-shift nurse, the board banned stairwell feeding. Whose little bowl of kibble did I spot?")),
        s(t("按本栋业主规约，全体邻居排成一排伸手，谁手心潮湿谁重点说明情况！", "Per Condo Board Regulations, single-file palm inspection. Anyone damp owes the board answers!"), t("外卖员，今夜外头一滴雨没下，你衣袖怎么潮了一大片？", "Delivery driver, there isn't a cloud in the sky tonight. So why is your sleeve wet?")),
        s(t("公共电一停，我的车……咳，大堂门禁监控全歇菜了，我怎么会断自己的电！", "With main power off, my battery... uh, our lobby cameras can't charge! Never in a million years!"), t("现在举手投票：觉得是谁被楼里音响吵了一个月忍无可忍的，指出来！", "All in favour: point straight at whoever snapped after a month of noisy speakers!")),
      ),
    ],
    culprit: [
      t("一口咬定：「停电时我正在家洗澡呢，不信你们看，我头发梢还湿着！」", "Stick to your cover: “I was in the shower when it went dark. Look, my hair's still wet!”"),
      t("一听说总闸有湿手印，赶紧在背后蹭干手心，嘀咕：「反正今晚总算没人放破音响了！」", "Once the damp handprint comes up, wipe your palms on your clothes and mutter: “At least the loud music finally stopped!”"),
    ],
  },

  "show-final-envelope": {
    roles: [
      r(
        t("挂着职业直播微笑，声音却抖个不停，每句开头喊「各位观众稍安勿躁」", "Hold a frozen TV smile with a shaky voice, opening with “Folks at home, stay tuned!”"),
        s(t("各位观众稍安勿躁！刚才念出淘汰选手的名字……纯粹是节目组的致敬彩蛋！", "Folks at home, stay tuned! Reading out an eliminated singer's name was just a retro tribute!"), t("导演，信封是刚从侧幕递上来的，到底谁把卡片塞错了？", "Director, someone handed me that envelope thirty seconds ago. Who swapped the card?")),
        s(t("我上台前只抿了两口……胖大海茶壮胆，虽说字有点晃眼，拆封前绝对完好！", "I only had two sips of... throat tea backstage! Maybe the print looked blurry, but the seal was intact!"), t("毒舌评委，刚才切广告的时候，我怎么看见你往信封台那边溜达？", "Harsh judge, during the commercial break, didn't you stroll right past the envelope table?")),
        s(t("各位观众稍安勿躁，只剩三十秒回直播了！真冠军信封在谁身上快交出来！", "Folks at home. Thirty seconds till we're live again! Cough up the real winner's card right now!"), t("决赛选手，万一找不到真信封，我待会儿直接念你名字敢不敢接？", "Finalist, if the real card doesn't turn up in ten seconds, do I just call your name?")),
        s(t("（对镜头职业微笑）这就是直播的魅力，悬念永远留在最后一刻，感谢收看！", "(beaming straight to camera) That's the magic of live television. Suspense till the final second!"), t("趁片尾字幕在滚，老实说你们谁跟那位淘汰选手私底下最熟？", "Credits are rolling: which one of you is old friends with that eliminated singer?")),
      ),
      r(
        t("抱臂冷着一张脸说话刻薄，一有人提「收礼」就猛咳两声清嗓子", "Scowl with arms folded, drop sharp remarks, and cough loudly whenever gifts come up."),
        s(t("滑天下之大稽！那个跑调大王上个月就淘汰了，念他名字简直污染舞台！", "Utterly absurd! That off-key amateur went home weeks ago. Hearing their name hurts my ears!"), t("主持人，你满脸通红眼神发飘，是不是自己看串行念错字了？", "Host, your cheeks are flushed and you're squinting. Can you even read straight tonight?")),
        s(t("我去后台只是锁好老友送的……一盒普通茶叶，咳咳，绝没收名贵礼也没碰信封！", "I only went backstage to lock up... a humble gift box. COUGH. Nothing pricey, and zero envelopes!"), t("化妆师，你一整晚贴着后台每张桌子转，手机镜头往哪儿偷拍呢？", "Makeup artist, you've hovered by every desk backstage. What's your phone camera pointed at?")),
        s(t("三十秒？依我看把假信封撕了，让选手当场清唱四句定输赢最痛快！", "Thirty seconds left? Rip up the cards and make the finalists sing a cappella live. Settled!"), t("决赛选手，一提当场清唱刚才那个高音，你怎么吓得嘴唇都白了？", "Finalist, why do you go pale the second I suggest singing that high note without backing tracks?")),
        s(t("（对镜头冷哼）耳朵不会骗人，哪怕有人在后台搞小动作也改不了实力！", "(icy stare to camera) My ears never lie, even when somebody backstage pulls a cheap stunt!"), t("大家回忆一下，刚才念错名字时是谁第一个大喊系统出错打圆场的？", "Remind me: who yelled “technical glitch” louder than anyone the second that name came out?")),
      ),
      r(
        t("双手攥紧话筒贴在胸口，带着哭腔喊「我苦练了整整三年」", "Clutch the mic to your chest, voice wobbling: “Three whole years I trained for this!”"),
        s(t("我苦练了整整三年！总决赛之夜怎么能念出一个淘汰选手，太欺负人了！", "Three whole years I trained for this! How does someone eliminated a month ago get called?!"), t("毒舌评委，你从海选就挑我刺，是不是你故意换信封整我？", "Harsh judge, you've nitpicked me since round one. Did you swap the card to humiliate me?")),
        s(t("我唱完一直在侧幕含温水护嗓……刚才那个高音百分百是真唱，信封我没见过！", "After my song I stayed in the wings resting my voice... 100% live vocals, never saw the envelope!"), t("导演，投票通道关闭前五分钟，你在技术台让人猛刷什么数字呢？", "Director, five minutes before voting closed, what numbers were you telling the web team to pump?")),
        s(t("我苦练了整整三年，三十秒内找不出真信封，我就当着全国观众哭出来！", "Three whole years I trained for this. Find the real envelope in thirty seconds or I cry on air!"), t("化妆师，刚才你弯腰给我扑粉时，化妆包里露出的金色信封角是什么？", "Makeup artist, when you powdered my nose, wasn't that gold envelope paper in your kit?")),
        s(t("（对镜头含泪挥手）谢谢每一位支持我的听众，真正的冠军不怕任何调包！", "(tearful wave to camera) Thank you to everyone who voted. Real talent can't be swapped away!"), t("直播切掉了都别走，谁为了给老同学撑面子差点毁了我的决赛？", "Cameras are off. Who hijacked my grand final just to give an old buddy a moment?")),
      ),
      r(
        t("单手按着耳机冲来冲去，扯着嗓子喊「机位别停继续拍！」", "Press your earpiece and storm around barking “Keep the cameras rolling!”"),
        s(t("机位别停继续拍！收视率爆表了，但到底是谁敢动我总决赛的冠军信封！", "Keep the cameras rolling! Ratings just spiked, but who dared touch my winner's envelope?!"), t("化妆师，后台就你到处乱窜，信封桌边掉的那块粉扑是不是你的？", "Makeup artist, your powder puff was sitting two inches from the envelope tray. Explain!")),
        s(t("我在导播台只盯镜头切换……网上那些投票热度绝对天然，我哪有空去换信封！", "I stayed glued to the monitor wall... every online vote was totally real, never went near the desk!"), t("主持人，我离你半米远都闻见酒气了，你真没拿错上个月的手卡？", "Host, your breath smells like the greenroom bar. Sure you didn't grab an old card yourself?")),
        s(t("机位别停继续拍！倒计时三十秒，找不着信封就宣布悬念留到下周加赛！", "Keep the cameras rolling. Thirty seconds! Find that card or we announce a shock cliffhanger!"), t("毒舌评委，你休息室里那盒金灿灿的好茶，是哪位选手孝敬的？", "Harsh judge, which contestant gave you that fancy gold tin of tea in your dressing room?")),
        s(t("（对镜头竖起大拇指）真直播不彩排，这就是本季最炸裂的巅峰舞台！", "(thumbs-up to camera) Unscripted live TV at its wildest, folks. See you next season!"), t("好了信号切走了，谁把淘汰选手的名字塞进信封的，自己站出来！", "Broadcast is over. Now who slipped an eliminated name into my live finale?")),
      ),
      r(
        t("一手拿「粉扑」给人拍脸，另一只手一直背在身后藏手机", "Dab faces with an imaginary puff while hiding your phone behind your back."),
        s(t("别瞪眼，假睫毛要飞了！总决赛念错冠军这么大的瓜，满场都看呆了！", "Don't gasp so hard, your lashes will pop! Wrong name on live TV. My chat... uh, the studio's stunned!"), t("决赛选手，刚才大家都在前面候场，你怎么一个人绕去工作台后面了？", "Finalist, while everyone lined up on stage, why did you slip behind the prop desk?")),
        s(t("我在后台只忙着补口红，背后拿的只是……高光盘，绝对没开手机偷播后台！", "I was busy fixing lipstick all night! Behind my back? Just... contour palettes, definitely not livestreaming!"), t("导演，嘴上骂调包，刚才看实时收视破纪录的时候你怎么偷着乐？", "Director, if you're so mad about the mix-up, why were you grinning at the ratings screen?")),
        s(t("三十秒够全员吸个油了！谁兜里揣着真信封赶紧假装从地上捡起来救场！", "Thirty seconds. Blotting paper first! Whoever pocketed the real card, drop it and pretend you found it!"), t("主持人，你西装内袋露出一截金边卡纸，掏出来给大家瞧瞧？", "Host, what's that gold-edged card peeking out of your tux pocket?")),
        s(t("（对镜头抛个飞吻）不管奖杯归谁，今晚舞台上每张精致的脸都是我的作品！", "(blow a kiss to camera) Whoever wins the crown, every flawless face tonight was all me!"), t("别装了，刚才念出那个淘汰名字时，谁在边上露出了欣慰的微笑？", "Drop the act. Who smiled a proud little smile when that eliminated name got read out?")),
      ),
      r(
        t("双手合十温柔微笑，谁说完都先夸一句「大家都棒极了」", "Clasp hands with a warm smile and open every turn with “Honestly, everyone did so well!”"),
        s(t("大家都棒极了！就算是被淘汰的孩子，名字能再响彻总决赛也是种温暖呀！", "Honestly, everyone did so well! Even hearing an eliminated singer's name again feels heartwarming!"), t("毒舌评委，评委席我就坐你旁边，上一首歌中间你离席去哪儿了？", "Harsh judge, you sit right beside me. Where did you disappear to during the last ballad?")),
        s(t("我整晚都沉浸在歌声里闭目聆听……桌子底下绝没刷手机，信封更是没摸过！", "I stayed in my judge's chair feeling the music... definitely not scrolling my phone under the desk!"), t("决赛选手，你唱最高音那句时话筒都放下来了，歌声怎么还那么嘹亮？", "Finalist, you were magical, though how did that high note keep ringing after you lowered your mic?")),
        s(t("大家都棒极了！三十秒来不及找的话，不如宣布本季全员并列总冠军吧！", "Honestly, everyone did so well! With thirty seconds left, let's crown everybody co-champions!"), t("导演，总控电脑里肯定存着真实票数底稿，直接报出来不就行了？", "Director, doesn't your booth computer have the real winner's name right on screen?")),
        s(t("（对镜头双手比心）只要勇敢站上舞台开口唱，你们每个人都是我的冠军！", "(big heart gesture to camera) Every brave soul who stepped up to that mic tonight is a winner to me!"), t("温柔归温柔，你们当中到底谁和那位淘汰选手是多年老同学？", "Sweetness aside, which one of you went to school with that eliminated contestant?")),
      ),
      r(
        t("双手高举空气灯牌左右猛摇，嗓门最大：「我家孩子才是真冠军！」", "Wave an imaginary light-up sign overhead at full volume: “My kid is the real champion!”"),
        s(t("我家孩子才是真冠军！绝对有人搞鬼，淘汰几百年的名字凭什么上总决赛！", "My kid is the real champion! Total sabotage. How dare an eliminated name steal this spotlight!"), t("导演，我孩子一路唱进总决赛，你们节目组连个信封都看不住吗？", "Director, my kid sang all season to get here and your crew can't guard one envelope?!")),
        s(t("我整晚坐第一排带着左边两百位……纯路人歌迷摇灯牌，一步没踏进过后台！", "I sat front row leading two hundred... totally unpaid fans, didn't set one foot backstage!"), t("温柔评委，我家孩子飙高音最精彩的时候，我怎么看见你脸上有手机蓝光？", "Kind judge, right during my baby's big solo, why was your face glowing from a phone screen?")),
        s(t("我家孩子才是真冠军！剩三十秒别犹豫了，主持人上台直接念我孩子名字！", "My kid is the real champion! Thirty seconds left. Host, go out there and call my baby's name!"), t("化妆师，你后台每个角落都钻，看见谁伸手碰冠军信封了？", "Makeup artist, you're in and out of every room. Who did you spot near the gold envelope?")),
        s(t("（对着镜头猛晃灯牌）全国观众擦亮眼睛，我家宝贝的实力谁也挡不住！", "(waving neon sign at camera) Canada, remember my kid's name. Pure superstar!"), t("镜头关了，谁调包的信封赶紧站出来给我家孩子赔不是！", "Cameras are off. Now who owes my kid an apology for swapping that envelope?")),
      ),
      r(
        t("一手攥对讲机一手狂翻空气流程本，一被问就结巴「表、表上写着呢」", "Clutch a walkie-talkie and flip an imaginary binder, stammering “I-it's on the checklist!”"),
        s(t("表、表上写着呢，金色信封八点整就摆在我工作台正中间，火漆印好好的！", "I-it's on the checklist! Gold envelope placed on my wing desk at eight sharp, seal unbroken!"), t("主持人，我从台子上递给你走到舞台中央那十步路，谁撞过你没有？", "Host, in the ten steps from my desk to center stage, did anyone bump into you?")),
        s(t("信封整晚都在我台子上，我一步都没离开过！（擦擦嘴角）谁闻到葱花味了？", "That envelope never left my desk, and neither did I! (wipe your mouth) Why is everyone sniffing?"), t("选手的妈妈，开场前大巴车旁边排队找你领应援红包是怎么回事？", "Finalist's mom, before showtime, why were fifty audience members lining up by your van for cash envelopes?")),
        s(t("表、表上写着呢！还剩三十秒，备用结果锁在后台柜子里……钥匙呢？刚才还在兜里！", "I-it's on the checklist! Thirty seconds, and the backup result's in the locker... where's my key? It was right here!"), t("导演，能不能让乐队先奏两分钟颁奖进行曲救个急？", "Director, can the band loop the drumroll for two minutes while we check everyone's pockets?!")),
        s(t("（对镜头端正举起流程夹）本季总决赛舞台执行圆满收官……基本圆满！", "(holding clipboard to camera) Grand final stage management complete... mostly according to plan!"), t("我刚核对了纸张，假卡片是从第二期淘汰袋里抽出来的，谁认识二期选手？", "That card came out of the week-two elimination folder. Who here has an old friend from week two?")),
      ),
    ],
    culprit: [
      t("捂嘴装得比谁都震惊，第一个扯嗓子喊：「天哪，肯定是节目打分系统出故障了！」", "Gasp louder than anyone and shout first: “No way. It must be a technical glitch in the system!”"),
      t("忍不住替老同学帮腔一句：「不过被念到那位唱功也不错，能在决赛露个脸挺风光的！」", "Slip in praise for your old friend: “Honestly though, that eliminated singer deserved one big moment on live TV!”"),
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
        t("笑眯眯搓着手打圆场，口头禅「吃顿饭就好了」，一数椅子就慌", "Rub your hands cheerfully saying “Dinner fixes everything!” and panic if anyone counts chairs."),
        s(t("哎呀吃顿饭就好了！年夜饭热热闹闹的，谁把那对前任排在双人烛光桌的？", "Dinner fixes everything! Though seriously, who put the exes at a tiny table for two?!"), t("拿座位表的姨妈，名单一直在你手上，这桌是不是你特意圈出来的？", "Auntie, you've been guarding that seating chart all afternoon. Did you draw that little table?")),
        s(t("我只管跟酒楼订包厢，位置嘛……大家挤一挤更亲热，千万别挨个数椅子！", "I just booked the restaurant! Plenty of room if we squeeze cosy, so nobody count the chairs!"), t("负责布置的弟弟，你书包拉链没拉严，里面怎么塞满了粉红色心形蜡烛？", "Little brother, why is your backpack overflowing with extra pink heart-shaped candles?")),
        s(t("新对象都要来坐主桌？！吃顿饭就好了……要不今年咱们改站着吃自助？", "Both new partners want the head table?! Dinner fixes everything... how do we feel about a standing buffet?"), t("拿座位表的姨妈，主桌本来就紧巴巴的，再加俩人往哪儿塞呀？", "Auntie, the main table is already packed tight. Where are two extra partners supposed to sit?")),
        s(t("我的方案最简单：撤掉小圆桌大家拼一桌挤着坐，复合局绝不是我设的！", "My seating plan: push every table together and share chairs! I didn't rig any reunion!"), t("你们俩老实交代，谁最盼着那对前任破镜重圆？", "Come clean, you two: who's secretly rooting hardest for those exes to get back together?")),
      ),
      r(
        t("一手把「座位表」抱在胸前，一手死死捂住手机屏幕，嘴硬说早放下了", "Clutch the seating chart with one arm and shield your phone screen tight with the other."),
        s(t("多少年前的陈年旧账我早放下了！这张双人桌绝不是我排上去的！", "Ancient history, I moved past their breakup ages ago! I never put them at a sweetheart table!"), t("负责布置的弟弟，桌上那两根心形红蜡烛明明是你亲手摆上去的吧？", "Little brother, didn't you light those ridiculous heart candles with your own two hands?")),
        s(t("我只负责打印桌次！（死捂手机）屏幕刚弹出来的绝不是他俩当年的备婚相册！", "I only printed the chart! (covering phone) And that folder on my screen is definitely not their old wedding board!"), t("订餐的表亲，全家一共十二口人，酒楼迎宾牌上怎么写着十人位？", "Reservation cousin, twelve relatives were invited, so why does the booking say party of ten?")),
        s(t("两边新欢都要坐主桌？赶紧搬两把折叠椅塞过道，千万别让他们四个人对上眼！", "Both new flames at the head table?! Grab two folding chairs before this turns into a soap opera!"), t("负责布置的弟弟，还不快把那对心形蜡烛吹灭收起来，嫌不够乱吗？", "Little brother, blow out those heart candles right now before the new partners walk in!")),
        s(t("按我的方案，前任分坐包厢南北两头，中间隔八个长辈，清清白白！", "Put one ex by the kitchen door, the other by the window, and eight elders in between!"), t("刚才听说他俩带新对象来，是谁一脸失望直叹气的？", "Who let out a huge disappointed sigh the second we heard they have new partners?")),
      ),
      r(
        t("手指不停抠手里的「心形蜡烛」，眼神闪躲，张口就赖餐厅送的", "Fiddle nonstop with an imaginary heart candle, dodge eye contact, and blame the restaurant."),
        s(t("看我干嘛，蜡烛全是餐厅免费送的！我只管点火，哪管谁坐哪张桌！", "Don't look at me, the candles came free with the room! I just put them where there was space!"), t("订餐的表亲，包厢里有张双人情侣桌，不就是你订位时挑的房型吗？", "Reservation cousin, you booked the room. Why did our private dining hall come with a lovers' table?")),
        s(t("桌上的蜡烛我全摆出来了！包里鼓鼓的是……充电宝，绝没顺走剩蜡烛留着今晚约会用！", "Every candle went on the tables! My bag's only bulging with... a power bank, definitely not leftover candles for a date!"), t("拿座位表的姨妈，嘴上说早放下了，你手机壁纸相册怎么还存着他俩的喜糖盒？", "Auntie, if it's ancient history, why do you still save photos of their cancelled wedding favours?")),
        s(t("新对象也要上主桌？那这心形蜡烛更不能摆了，我赶紧帮大家全打包撤走！", "New partners incoming?! Better let me sweep every single romantic candle straight into my coat!"), t("订餐的表亲，本身就少俩座，再加俩人你打算让人坐转盘上吗？", "Reservation cousin, we were already short seats. Are people sitting on the lazy Susan now?")),
        s(t("我的方案：年轻人单开一桌涮火锅，谁搞鬼撮合前任谁坐中间买单！", "Put all the cousins at a hot pot table, and whoever staged this pays the tab!"), t("说实话，是不是你们谁还指望他俩复合好讨回当年的旧债？", "Be honest: is someone here hoping they reunite just to collect an old wedding debt?")),
      ),
    ],
    culprit: [
      t("耸耸肩假装纯属巧合：「排座位嘛，名字挨一块儿随手填的，纯属巧合！」", "Shrug it off breezily: “Names get dropped into random boxes on charts all the time. Pure coincidence!”"),
      t("忍不住嘀咕一句：「不过他俩要真复合了，当年欠的婚礼订金总算能还了吧！」", "Let your motive slip once: “Though if they did get back together, maybe old wedding-deposit loans get paid!”"),
    ],
  },

  "love-key-under-pot": {
    roles: [
      r(
        t("昂着下巴装洒脱，口头禅「我早就翻篇了」，手却直往买菜袋那儿挡", "Chin up acting unbothered, repeating “I've totally moved on” while shielding grocery receipts."),
        s(t("我早就翻篇了！新家花盆底下怎么会冒出一把挂着「老地方」的破钥匙！", "I've totally moved on! How did a key tagged “our usual place” end up under my new plant pot?!"), t("来还东西的前任，你刚进门就在阳台花架边站了半天，是你塞的吧？", "Ex, you lingered right by the balcony plants when you walked in. Did you slip that under there?")),
        s(t("过去的事我忘得一干二净！茶几上超市小票印着谁的积分卡号……纯属收银员刷串了！", "Ancient history! And if yesterday's grocery receipt shows an old loyalty number... cashier error!"), t("来还东西的前任，你抱着那个大纸箱说沉得要命，怎么风一吹箱子角都飘起来了？", "Ex, you say that box of my stuff weighs a ton, so why did a little breeze just lift it?")),
        s(t("每个月还要交仓储费？！我早就翻篇了，这笔冤枉钱谁放的钥匙谁自己去交！", "An overdue storage bill?! I've totally moved on. Whoever planted that key pays the locker fee!"), t("搬家帮手，全场就你清楚每件旧东西去哪了，那间储物柜是谁名下的？", "Moving helper, you know where every box went. Whose name is on that storage unit?")),
        s(t("我连门锁密码都换新的了，百分百彻底放下，绝不可能拿旧钥匙试探谁！", "New apartment, new locks, fresh start. I am one hundred percent over the past!"), t("你们两个老实说，刚才是谁盯着「老地方」三个字偷偷观察别人表情的？", "Tell the truth: who planted that tag just to fish around and see who still cares?")),
      ),
      r(
        t("双手抱着「大纸箱」嘴上喊「放下就走」，两只脚却像钉在地上一步不动", "Hug an imaginary moving box saying “Five minutes and I'm gone” without moving an inch."),
        s(t("东西还完我马上就走，最多五分钟！这把「老地方」钥匙可不是我带来的！", "Just dropping your stuff off, five minutes tops! That “usual place” key has nothing to do with me!"), t("搬家帮手，花盆是你刚从楼下搬上来的，底下有钥匙你能没看见？", "Moving helper, you carried that pot up from the truck ten minutes ago. Didn't you see the key?")),
        s(t("我这箱子里装的都是……很有分量的回忆，你们谁都别上手帮我拎啊，我这就走！", "This box is packed with... heavy sentimental items! Nobody lift it for me, I'm leaving right now!"), t("新房主人，你说早翻篇了，昨晚大统华买菜怎么还在刷我的会员卡攒积分？", "New tenant, for someone totally over me, why did my T&T app ping with your groceries last night?")),
        s(t("欠费通知单？！我马上就走的人，可不替别人的私人储物柜背这个月账单！", "Overdue storage fees?! Good thing I'm practically out the door. Not my locker, not my bill!"), t("新房主人，你不是最爱囤旧杂物舍不得扔吗，这储物柜不会是你租的吧？", "New tenant, weren't you always the one renting extra space instead of throwing things out?")),
        s(t("我早放下了，今天纯粹是清空房间腾地方……行行行我再站两分钟就走！", "I'm completely over it, just clearing closet space... right after one more minute!"), t("说句痛快话，到底是谁拿自己的柜子钥匙在这儿钓大家的心思？", "Out with it: whose storage key is sitting on this table as emotional bait?")),
      ),
      r(
        t("对屋里哪格抽屉放什么都门儿清，谁一发问就先神秘地笑两声", "Know every drawer by heart, and give a knowing little chuckle before answering anything."),
        s(t("（呵呵一笑）第三格抽屉拿剪刀是吧？先声明，花盆底下这把钥匙真不是我放的！", "(knowing chuckle) Scissors are in drawer two, by the way. And no, I didn't put that key there!"), t("新房主人，搬家前这盆琴叶榕一直摆在你旧客厅，你真没见过这把钥匙？", "New tenant, that plant sat in your old living room all year. Sure it's not yours?")),
        s(t("（笑一笑）我就是个出力搬箱子的！至于你们俩当年托我扔掉的旧礼物……肯定早处理啦！", "(little smile) I'm just free labour! And those old gifts you each told me to toss... totally gone!"), t("来还东西的前任，我刚替你扶了一把纸箱，里面怎么轻飘飘全是空鞋盒？", "Ex, when I steadied your moving box in the hall, why did it feel like three empty shoeboxes?")),
        s(t("（干笑两声）原来「老地方」是间欠费储物柜啊！谁去缴费记得顺便把东西清一清！", "(awkward laugh) Ha, “our usual place” is a self-storage locker! Whoever pays the bill clears it out!"), t("你们二位互相看看，当年到底是谁先说要把共同回忆锁起来的？", "Look at each other, you two: who's still hanging on to old history in secret?")),
        s(t("我一个帮忙搬家的局外人有什么放不下的，祝二位各自潇洒翻篇！", "Hey, it wasn't my relationship. I'm just here for the housewarming pizza!"), t("别演了，刚才是谁故意把花盆往旁边挪，生怕大家看不见那把钥匙的？", "Cut the act: who nudged that pot aside on purpose so everyone would spot the tag?")),
      ),
    ],
    culprit: [
      t("故意观察身边人的脸色钓话：「一看见『老地方』三个字，怎么有人脸红了？」", "Fish for a reaction from whoever's beside you: “Funny how someone blushed right at ‘our usual place’!”"),
      t("欠费通知一掉出来，赶紧伸手去捂单子角落：「破广告纸有什么好看的！」", "When the overdue storage bill slips out, reach fast to cover the account line: “Just junk mail!”"),
    ],
  },

  "office-secret-reference": {
    roles: [
      r(
        t("又气又委屈地把手机怼到对方眼前，一有人提「简历」就生硬岔开话题", "Wave your phone angrily in the other's face, changing the subject fast if résumés come up."),
        s(t("「适合更广阔的平台」？！定时发进全员大群，你这是巴不得我卷铺盖走人吧！", "“Ready for opportunities elsewhere”?! Posted straight to the company chat. Trying to push me out?!"), t("竞争同事，全组就你跟我抢年底晋升名额，这封黑心推荐信是不是你写的？", "Office rival, we're up for the same promotion. Did you schedule this to clear the field?")),
        s(t("我刚拿完季度标兵，安安心心干活，哪有投什么简历！十年前的证件照更没用过！", "I just won employee of the quarter, zero job-hunting! And my old college headshot isn't anywhere!"), t("竞争同事，你后背死死贴着打印机干嘛，待印队列里那封假客户表扬信是谁编的？", "Rival, why are you body-blocking the printer? Is that a fake client rave about yourself in the queue?")),
        s(t("老板居然回「能加我一个名字吗」？！快想词儿，怎么回才不像我想跳槽！", "The boss replied asking to add their name too?! Help me word a reply before HR sees this!"), t("要不我们统一回复说账号中了夸夸木马病毒，你敢不敢跟帖作证？", "Let's tell the chat an automated compliment bot went rogue. Back me up?")),
        s(t("我工位绿萝都养出新芽了，我一点都不想走，发信害人的绝对不是我！", "My desk plant finally sprouted. I'm staying right here, and I never scheduled that post!"), t("看着我的眼睛说，是不是你想制造高层变动假象好去谈涨薪？", "Look me in the eye: did you stage this whole stunt for leverage in your pay review?")),
      ),
      r(
        t("抱臂挂着职业假笑，两条腿像生了根一样死死挡在「打印机」正前方", "Smile coolly with arms folded, planted squarely in front of the imaginary printer."),
        s(t("人往高处走是个人自由，我从不多管闲事，不过这推荐信写得还挺客气嘛！", "Career moves are personal. I stay in my lane, though whoever wrote that was awfully polite!"), t("被推荐的人，该不会是你自己想跳槽试探老板口风，故意演苦肉计吧？", "Colleague, sure you didn't schedule that yourself to test the waters with management?")),
        s(t("我站打印机前纯属吹吹热风！屏幕里那封夸我力挽狂澜的信……绝对是客户亲笔！", "I just like standing by the warm printer! And that glowing letter in the queue is... from a real client!"), t("被推荐的人，我刚路过你工位瞥见招聘网了，头像怎么还是你十年前刚毕业那张？", "Colleague, when I walked past your monitor, why was a ten-year-old baby-faced photo on LinkedIn?")),
        s(t("连老板都排队想跳槽了！这时候谁先接茬谁倒霉，咱们发个捂脸表情包糊弄过去吧！", "Now the boss wants out too! Nobody type a word, just drop a thumbs-up emoji and back away slowly!"), t("既然老板都心动了，你老实交代手头是不是真有猎头内推名额？", "Since the boss is asking, do you actually have a recruiter lined up on the side?")),
        s(t("这家公司咖啡免费离天车站又近，我压根没想走，更犯不着写匿名信送神！", "Free espresso and two blocks from the SkyTrain. I'm not going anywhere, and I didn't post that!"), t("把手机定时发送后台亮出来瞧瞧，看谁刚才偷偷清了记录？", "Let's open our scheduled-message screens side by side right now. Deal?")),
      ),
    ],
    culprit: [
      t("故作高深地压低声音：「其实我早听猎头圈透风了，最近咱们部门要有大动作……」", "Drop your voice like a connected insider: “Word from my headhunter friends is big shake-ups are coming...”"),
      t("一有人要看手机定时页面，马上锁屏揣兜里：「私人薪资谈判备忘，概不外传！」", "Lock your phone the second anyone reaches for it: “Private salary-review notes, strictly off limits!”"),
    ],
  },

  "crime-chalet-ransom": {
    roles: [
      r(
        t("手里捧着「小账本」逐行点读，一翻到去年的页码就啪地跳过去", "Read entries line by line from an imaginary notebook, flipping past last year in a flash."),
        s(t("雪屋桌上的旅行基金铁盒没了，还留字条写「先付清旧账」！每一分钱我都记着呢！", "The trip-fund tin vanished, and somebody left a ransom note saying “Settle the old debt first”!"), t("临时加入的朋友，昨晚就你最晚进屋，进门时看见壁炉边的铁盒了吗？", "Last-minute guest, you arrived after midnight. Was the tin on the mantel when you walked in?")),
        s(t("今年缆车费买菜钱笔笔清楚！至于去年那页账嘛……装订粘住了，没必要往回翻！", "Every cent from Whistler this weekend balances! As for last year's page... stuck together, skip it!"), t("临时加入的朋友，你亮转账截图时大拇指干嘛死死按在金额数字上？", "Last-minute guest, why is your thumb covering the dollar figure on your e-Transfer receipt?")),
        s(t("那铁盒居然是装壁炉灰的？！咳，我就说真正的共同基金一直在我线上账户锁着嘛！", "That tin was for fireplace ash?! Right, obviously! Because our real fund stayed safe online!"), t("订小屋的人，既然铁盒是空的，刚才是谁借题发挥想催私下欠款的？", "Chalet booker, since the cash was never in there, who staged a ransom note over old IOUs?")),
        s(t("账本在此，这趟旅行我们按实付账单AA平摊，一分冤枉钱都不多收！", "Here's my proposal: receipts on the table, split straight down the middle to the penny!"), t("散会前去玄关看看，谁的滑雪靴塞得鼓鼓囊囊不敢让人碰？", "Before we hit the slopes, let's check the hall: whose ski boot is suspiciously stuffed?")),
      ),
      r(
        t("高举手机展示转账页面，大拇指却像焊在屏幕上一样死死挡住金额", "Hold up your phone screen proudly while keeping your thumb glued right over the amount."),
        s(t("「先付清旧账」看我干嘛？我临时加进来前早就电子转账了，有图为证！", "Don't look at me on “old debts”! I sent my share before we even hit the Sea-to-Sky Highway!"), t("订小屋的人，雪屋钥匙密码是你发的，昨晚除了我们仨还有谁进得来？", "Chalet booker, only you had the door code. Who else could swipe a tin off that table?")),
        s(t("你们看绿勾勾写着已收款！大拇指按屏幕纯属……手抽筋，反正钱绝对转过去了！", "See the green checkmark, transfer complete! My thumb's just... resting over the zeros, totally paid!"), t("订小屋的人，我刚在茶几底下捡到住宿确认单，怎么上面写着「积分全额抵扣」？", "Chalet booker, why does the booking printout say “Paid with Points” when you charged us full cash?")),
        s(t("闹半天丢的是炉灰盒啊！那大家扯平别翻旧账了，赶紧穿雪板出门滑雪吧！", "A fireplace ash tin?! Great, false alarm, nobody audit anything, let's hit the chairlift!"), t("管旅行基金的人，听到不用翻旧账，你怎么比谁都松了一大口气？", "Treasurer, why did you just let out the biggest sigh of relief in British Columbia?")),
        s(t("我的方案：线上账单多退少补，我回城信号好了立刻……核对一下转账尾数！", "Let's settle everything on the app once we're back in Vancouver with better Wi-Fi!"), t("老实招了吧，你们俩谁把炉灰铁盒当宝贝藏起来逼债的？", "Confess already: who kidnapped an ash bucket trying to collect a personal loan?")),
      ),
      r(
        t("大手一挥装豪爽喊「朋友间别计较」，一有人提房价就扭头猛看窗外雪景", "Wave grandly saying “Friends don't sweat pennies!” and stare out the window if rent comes up."),
        s(t("出来滑雪图个开心，朋友间别计较！谁这么小家子气，藏个铁盒还写赎金条？", "Friends don't sweat pennies on a ski trip! Who writes a ransom note at a cosy chalet?!"), t("管旅行基金的人，铁盒平时都是你收着，不会是你自己忘在车里了吧？", "Treasurer, you guard that tin like a hawk. Sure you didn't leave it in your trunk?")),
        s(t("旺季抢到这栋木屋全靠我手速！（扭头看窗外）平台原价明码标价，积分什么的别瞎打听！", "Snagging a Whistler cabin in peak season took miracles! (staring outside) Market rate is market rate!"), t("管旅行基金的人，你念账本怎么一念到去年夏天露营那笔就突然失声了？", "Treasurer, how come your voice cut out the second you flipped near last summer's balance?")),
        s(t("哈哈哈装炉灰的铁盒！朋友间别计较，谁藏的赶紧倒回壁炉旁，我绝不笑话你！", "Ha! An ash box! Friends don't sweat pennies. Put it back by the hearth and all is forgiven!"), t("临时加入的朋友，既然基金在线上，我数数总额怎么好像只多了一块钱？", "Last-minute guest, if the fund is digital, how come the total only went up by one loonie?")),
        s(t("要我说住宿按大伙儿商量好的整数结，吃喝平摊，谁藏盒子谁今晚负责生壁炉！", "Keep the cabin split simple, split groceries three ways, and the culprit cleans the fireplace!"), t("刚才有人往门口鞋架走，是谁紧张得差点扑过去拦着的？", "Who nearly tackled us five minutes ago when someone walked toward the boot rack?")),
      ),
    ],
    culprit: [
      t("冷哼一声敲敲桌子：「要我说，私下借钱装失忆的人，看到字条最心虚！」", "Tap the table pointedly: “Whoever's been dodging personal loans clearly needed this wake-up call!”"),
      t("一有人靠近门口滑雪靴，马上拦在前面：「靴子刚烘干烫手，谁也别乱翻！」", "Step right in front of the ski boots whenever anyone goes near: “Hands off the boots, they're drying!”"),
    ],
  },

  "palace-cold-palace-menu": {
    roles: [
      r(
        t("双臂紧抱「各院名册」说话干脆利落，谁一伸手看账簿就转身挡严实", "Clutch the register briskly, spinning away whenever anyone tries to peek at the ledger."),
        s(t("荒唐！冷宫何时成了「养生别院」，连早朝选秀都能免，预约簿竟还填满了！", "Outrageous! Who advertised the cold palace as a wellness retreat exempt from morning court?!"), t("内务总管，各院修缮牌匾皆归你管，门外那张告示是不是你贴的？", "Household chief, courtyard signage is your department. Did you paste up that retreat notice?")),
        s(t("本官掌管六宫名册从无疏漏！上月那五日出宫纯属……公差采办，考勤簿不必细看！", "My residence register is spotless! And those five days away last month were... official errands, ledger stays shut!"), t("内务总管，冷宫偏殿锁得好好的，怎么你一走近就飘出一股桂花枣泥糕的甜香？", "Household chief, why do the supposedly empty west rooms smell just like your sleeves: fresh cake?")),
        s(t("太后娘娘竟也订了套房今晚听养生讲座？！快把院里杂草拔了铺上软垫！", "The Empress Dowager booked a suite for tonight's lecture?! Sweep the courtyard and roll out carpets now!"), t("奉旨巡查的侍卫，你清单角落悄悄注着「留给故人」那间房，今晚腾不腾得出来？", "Inspecting guard, why does your room sheet have “saved for an old friend” scribbled on one chamber?")),
        s(t("启禀太后，本官推荐「闭目静坐抄经法」，清心寡欲，假告示绝非本官所贴！", "For Her Majesty's retreat, I pitch Silent Scroll Meditation! Pure calm, and zero fake adverts from me!"), t("你们二位谁袖子里揣着预约订金名单，还不趁太后驾到前招出来？", "Which of you two has the secret deposit list tucked in your robe right now?")),
      ),
      r(
        t("搓着手装得日理万机，口头禅「每间房都有大用处」，说话时偷拍袖口糕点渣", "Look frantically busy insisting “Every room has a purpose!” while brushing cake crumbs off your cuff."),
        s(t("冷宫每间房都有大用处，堆放旧器皿都嫌不够，谁敢私开养生别院揽客！", "Every room in the cold palace has an official purpose! Who turned my storage wing into a spa?!"), t("奉旨巡查的侍卫，今早唯有你领牌进去清点屋舍，告示莫非是你顺手贴的？", "Inspecting guard, you were the only one inside counting rooms at dawn. Did you post that bill?")),
        s(t("奴才卯时只去查过门锁！（拍掉衣袖碎屑）袖子上沾的是墙灰，哪来什么私房糕点渣！", "I only checked the padlocks at dawn! (brushing sleeve) That's plaster dust on my robe, definitely not pastry crumbs!"), t("后宫女官，你说整月在宫里当差，差旅账簿那一页怎么夹着江南游船的船票？", "Administrator, if last month was official palace business, why is a holiday boat ticket in your ledger?")),
        s(t("太后今晚就要听养生课？！每间房都有大用处……北屋那间太潮，千万别让太后进去！", "The Dowager wants a lecture tonight?! Every room has a purpose... keep everyone out of the north pantry room!"), t("后宫女官，太后点名要看入住花名册，你拿得出真正的预约名单吗？", "Administrator, when the Dowager asks for the guest list tonight, who actually holds that scroll?")),
        s(t("奴才给太后献上「五谷杂粮食补方」，甜而不腻最养人，收黑心订金的绝不是奴才！", "My pitch for the Dowager: Five-Grain Sweet Nourishment! Wholesome, royal, and I took nobody's deposit!"), t("说句实在话，这宫里最近到底是谁在茶楼欠了一屁股茶钱急着填窟窿？", "Let's be real: who here owes the teahouse outside the gate a small fortune?")),
      ),
      r(
        t("手里捏着「清点竹牌」板着脸点算，一数到靠池塘那间房就结巴卡壳", "Count sternly off an imaginary tally slip, stammering whenever you hit one specific room."),
        s(t("卑职奉旨清点冷宫屋舍，一间不差！结果推门一看，包袱铺盖都排到门槛外了！", "By royal order I came to count empty rooms, and found luggage queued all the way out the gate!"), t("后宫女官，没有各院通行印信谁能进来，是不是你私自放的人？", "Administrator, nobody moves bedding without a residence pass. Did you wave them through?")),
        s(t("东院五间、西院……呃，靠荷花池那间门栓生锈待修，卑职绝未私下许给什么故人清静！", "Five rooms east, four west... uh, the lotus-pond room has a jammed latch, definitely not saved for an old friend!"), t("内务总管，我路过北屋窗根闻见八珍酥香，里面堆的真是旧桌椅吗？", "Household chief, why did the locked “broken furniture” room smell freshly baked this morning?")),
        s(t("太后携四位娘娘今晚入住？！卑职这就去站岗迎驾，养生课谁擅长谁先顶上！", "The Dowager and four consorts arriving tonight?! I'll guard the gate while you two invent a spa!"), t("内务总管，讲座总得备点茶水点心，要不要把你锁着的那屋打开应个急？", "Household chief, a lecture needs refreshments. Care to unlock that mysterious north room for snacks?")),
        s(t("卑职向太后推荐「御花园太极吐纳功」，强身健体，骗订金的事卑职绝不沾边！", "I recommend Courtyard Breathing Exercises for Her Majesty! Good posture, clean conscience!"), t("你们两位摸摸良心，刚才是谁一提交出预约簿就拼命捂口袋的？", "Hands on hearts: who flinched the hardest when we asked where the booking deposits went?")),
      ),
    ],
    culprit: [
      t("义正词严先指着旁边的人：「收预约订金这么顺手，莫非是你私设的小金库？」", "Point accusingly at whoever's beside you: “Collecting room deposits sounds right up your alley!”"),
      t("一有人提「茶钱」或搜查预约名单，立刻捂紧胸口衣襟往后缩半步。", "Whenever tea debts or the reservation list come up, press a hand to your chest pocket and step back."),
    ],
  },

  "show-secret-sponsor": {
    roles: [
      r(
        t("神情凄美语速缓慢，口头禅「体面告别」，一低头看手卡就差点念反面", "Speak slowly in tragic dignity saying “A classy goodbye,” nearly reading the wrong side of your card."),
        s(t("我只想给这段感情一个体面告别，回放结尾那句「婚恋咨询赞助」是谁干的！", "All I asked for was a classy goodbye, so who slapped a relationship-coaching ad onto my breakup?!"), t("直播统筹，推流画面全归你切，片尾贴片不是你加的还能是谁？", "Producer, you ran the broadcast switcher. How did a sponsor banner roll on my final tear?")),
        s(t("我句句发自肺腑！（急忙捂住手卡背面）反面密密麻麻的只是……换气记号，绝不是什么单身狂欢菜单！", "Every word came from my broken heart! (covering back of card) Those notes on the flip side are... breathing cues, not a party menu!"), t("直播统筹，最后六十秒体面告别，你的直播倒计时怎么卡在一分钟整整停了五分钟？", "Producer, why did my “final sixty seconds” countdown clock stay frozen for five whole minutes?")),
        s(t("一周内复合就要全员直播退钱？！放心，体面告别就是彻底翻篇，绝无复合可能！", "If we reunite this week we refund the sponsor live?! Relax, a classy goodbye is permanent!"), t("朋友兼助理，一听说复合要退广告费，你怎么比我还紧张地攥紧拳头？", "Assistant, why did you start sweating bullets the second we read the no-reunion refund clause?")),
        s(t("（对镜头微仰下巴）体面告别，各自安好，本人对任何插播广告毫不知情！", "(chin up to camera) A classy goodbye needs zero sponsors. My heartbreak is strictly ad-free!"), t("镜头关了说实话，那笔待领取的赞助费链接到底发进谁邮箱了？", "Off camera now: whose inbox has the payout link for my breakup money?")),
      ),
      r(
        t("推着空气眼镜满口行业大词，口头禅「百分百真实」，一提倒计时就猛清嗓子", "Push up invisible glasses preaching “One hundred percent authentic,” clearing your throat at countdowns."),
        s(t("我们团队做内容向来百分百真实！看到片尾蹦出赞助商，我比观众还震惊！", "Our streams are one hundred percent authentic! Seeing a sponsor tag at the end floored me!"), t("朋友兼助理，我刚瞥见你手机里连大哭爆炸字封面图都做好了，广告是不是你也顺手挂的？", "Assistant, I spotted a wild clickbait thumbnail on your phone earlier. Did you slap an ad on too?")),
        s(t("（清嗓子）倒计时走得慢纯属……服务器留恋真情，我绝没故意拖五分钟拉留存率！", "(clear your throat) If the timer lagged five minutes, blame... emotional server latency, not view-count padding!"), t("声明主角，你刚才擦眼泪掉出来的手卡背面，怎么列着香槟气球和单身狂欢菜单？", "Star, when you dabbed your eyes, why did the back of your cue card say “Freedom Party Menu”?")),
        s(t("复合就得直播退钱？为了咱们团队百分百真实的口碑，这七天谁都不许替他俩传话！", "Live refund if they get back together?! For our authentic brand's sake, block your ex's number tonight!"), t("声明主角，你老实交底，昨晚前任发消息求见面你真没心软吧？", "Star, swear to us right now: zero midnight texts with your ex for at least seven days, right?")),
        s(t("（对镜头郑重双手合十）本场声明百分百真实无剧本，商务合作请走正规公账！", "(earnestly to camera) One hundred percent authentic feelings tonight. Unauthorized ads do not reflect us!"), t("你们两个谁最近手头紧，背着团队偷偷接了婚恋机构的私单？", "Which one of you cut a backroom deal with a dating coach behind my back?")),
      ),
      r(
        t("一手搭着朋友肩膀义愤填膺，另一只手把手机死死扣在腿上绝不翻面", "Pat your friend's shoulder protectively while keeping your phone clamped screen-down."),
        s(t("太过分了！我是来陪好朋友渡难关的，谁这么没良心拿失恋接商务恰烂钱！", "Unbelievable! I'm here supporting my heartbroken friend, and somebody sold ad space on their tears?!"), t("声明主角，今天找你询价的品牌方那么多，不会是你自己顺手接了一单回血吧？", "Bestie, three brands DM'd you this week. Sure you didn't click accept in a weak moment?")),
        s(t("我最看重姐妹义气！（死死按住扣着的手机）相册里绝对没有做大哭爆炸字博流量的封面图！", "Friendship comes before clicks! (pressing phone face-down) There is zero clickbait crying thumbnail on my screen!"), t("直播统筹，嘴上喊真实，后台那个被你手动往回拨了三次的假倒计时是怎么回事？", "Producer, Mr. Authentic, why did I catch you resetting the one-minute countdown clock three times?")),
        s(t("一周内复合要全员退费？！我举双手赞成你俩老死不相往来，谁回头谁请全组吃饭！", "A live refund if they reconcile?! Over my dead body. Stay broken up till next Tuesday minimum!"), t("直播统筹，你刚才是不是偷偷点开后台看那笔广告费能不能提现了？", "Producer, were you just checking if that sponsor payout clears before the seven-day window?")),
        s(t("（对镜头护在前面）朋友的真心不卖钱，乱加广告的人赶紧把收益捐出来！", "(stepping to camera) Real friendship isn't for sale, and whoever sold that slot owes an apology!"), t("别演了，刚才是谁一提待领取账户眼神就往自己手机通知栏瞟的？", "Cut the act: whose eyes darted straight to their notifications when the payout link came up?")),
      ),
    ],
    culprit: [
      t("痛心疾首地抢先骂道：「拿别人的伤心事换广告费，你们谁干得出这种事！」", "Act more disgusted than anyone: “Cashing in on a live breakup?! Which of you sank that low?!”"),
      t("一听一周内复合要直播退钱，脱口急喊：「这七天必须把前任拉黑锁死！」", "Once the seven-day refund clause lands, blurt out: “Block the ex everywhere for at least a week!”"),
    ],
  },

  "family-lipstick-collar": {
    roles: [
      r(
        t("手里端着空气日程平板干练利落，一有人提「口红」就立刻把上下嘴唇抿紧", "Hold an imaginary schedule tablet crisply, pressing your lips shut whenever lipstick comes up."),
        s(t("董事长六十大寿切蛋糕，白衬衫领口怎么多了一道大红口红印！夫人五分钟就回来了！", "Right as the chairman cuts his sixtieth-birthday cake, bright red lipstick on his collar! His wife's back in five!"), t("老同学，刚才在偏厅就你激动得往董事长怀里扑，是不是你蹭上去的？", "Old classmate, you practically tackled him in the foyer earlier. Did your face hit his collar?")),
        s(t("董事长今晚每分钟行程都在我表上！（使劲抿嘴）我涂的是豆沙淡彩，公卡报销也绝没有正红口红！", "I logged every minute of his evening! (pressing lips flat) Mine is sheer balm, definitely not expensed ruby red!"), t("私人健身教练，你一晚上躲在罗马柱后面举手机偷拍谁呢，练深蹲还用录像？", "Personal trainer, why have you been lurking behind pillars filming him instead of eating cake?")),
        s(t("夫人捡到口红了？！（嘴唇抿成一条线）这管外壳满大街都是，跟我的化妆包毫无关系！", "Mrs. Chen found the tube in the washroom?! (lips clamped tight) Half of Vancouver owns that brand!"), t("老同学，夫人正盯着色号比对呢，你怎么往餐桌底下缩脖子？", "Old classmate, she's matching the shade right now. Why are you hiding behind the centrepiece?")),
        s(t("夫人您最了解我，我跟了董事长八年只管公事，半步越界的事绝不会做！", "Ma'am, eight years I've managed his calendar down to the minute. Strictly business, always!"), t("五分钟到了，刚才谁一边帮夫人骂狐狸精，一边偷偷拿纸巾擦自己嘴角的？", "Time's up: who cursed the homewrecker loudest while sneakily wiping their own lips?")),
      ),
      r(
        t("随时随地曲起胳膊秀二头肌，嘴上喊燃脂，眼神却像雷达一样扫视全场", "Flex your biceps at every chance, talking fitness while scanning everyone like a detective."),
        s(t("（秀一把肌肉）董事长瘦十斤全靠自律！不过这领口的大红印子，可不在我的训练计划里！", "(flexing) Ten pounds down thanks to my cardio plan! Though collar lipstick wasn't on the workout chart!"), t("私人秘书，刚才切蛋糕前是你贴身替董事长整理领带的吧？", "Personal assistant, weren't you standing two inches away straightening his tie before the cake?")),
        s(t("我今晚站在三米外纯属观察董事长体态核心……绝对不是拿谁的钱做现场取证！", "I stood three metres back purely checking his posture... definitely not on anyone's investigative payroll!"), t("私人秘书，财务单上那支正红丝绒口红，色号怎么跟领口那道印子一模一样？", "Personal assistant, doesn't that crimson shade match the boutique lipstick charged to the company card?")),
        s(t("（抱臂端详口红管）这管口红膏体斜切面很新，用的人今晚肯定刚补过妆！", "(studying the tube) Fresh slant on that bullet. Whoever dropped it touched up ten minutes ago!"), t("老同学，听说董事长刚点头借钱你就激动抱了他三秒，嘴唇离领口有几厘米？", "Old classmate, right after he agreed to lend you money, you hugged him tight. How close to his collar?")),
        s(t("夫人明鉴，我连蛋白粉都是原味的，眼里只有体脂率，绝不掺和感情乱账！", "Ma'am, I live on unflavoured protein shakes and deadlifts. Zero lipstick in my gym bag!"), t("大家仔细品品，夫人一进门是谁夸她气色夸得最肉麻、最心虚的？", "Notice who laid the compliments on thickest the second the wife walked back in?")),
      ),
      r(
        t("满面红光重重拍空气肩膀，热情得有点过头，一提「借钱」就装耳背哈哈笑", "Clap imaginary shoulders with over-the-top warmth, laughing loudly if money comes up."),
        s(t("老同学六十花甲大喜呀！哎哟这领子上的红印子怎么回事，快趁夫人回来前处理掉！", "Sixty years young, old buddy! Whoa, bright red lipstick on the collar. Five minutes till his wife's back!"), t("私人健身教练，你一周上门三次跟家里人一样熟，今晚看见谁凑董事长跟前了？", "Personal trainer, you're at this house three days a week. Who slipped close to him before cake?")),
        s(t("大学毕业几十年头一回登门，我激动拥抱一下老同窗怎么了！绝没提半句周转借钱的事！", "First time at my uni pal's mansion, of course I gave him a big hug! Pure nostalgia, zero talk of loans!"), t("私人秘书，别人一说口红你就把嘴抿没了，敢不敢张嘴笑一个比比颜色？", "Personal assistant, why have your lips vanished since cake time? Give us a big open smile!")),
        s(t("洗手间捡到的口红？！我这大老远赶来贺寿的客人，洗手间往哪边拐我都还没摸清呢！", "Found in the powder room?! It's my first night in this house. I don't even know where the bathroom is!"), t("私人健身教练，你口袋里鼓鼓囊囊装着微型相机，到底是教练还是私家侦探？", "Personal trainer, why does a fitness guy carry a zoom lens and a notebook of timestamps?")),
        s(t("嫂夫人好福气！我们大学那会儿他就最怕老婆……我是说最敬重夫人，绝不是我干的！", "Wonderful banquet, ma'am! Back at UBC he was already devoted... my hands and lips are innocent!"), t("你们看清楚，刚才是谁第一个嚷嚷拿水擦领子想毁灭证物的？", "Think back: who rushed in first trying to scrub the evidence off his collar?")),
      ),
    ],
    culprit: [
      t("第一个冲上前假装救场：「快拿餐巾蘸水擦掉，千万别让夫人看见添堵！」", "Rush in first to “help”: “Quick, dab it off with sparkling water before his wife sees!”"),
      t("夫人一回来就满脸堆笑猛夸：「夫人今晚美若天仙！哪个狐狸精这么不要脸！」", "Gush over the wife louder than anyone: “You look radiant tonight, ma'am! Shame on whatever homewrecker did this!”"),
    ],
  },

  "office-boardroom-earring": {
    roles: [
      r(
        t("开口前先贼兮兮左右张望，全楼八卦张口就来，一提会议室就打大哈欠", "Glance left and right like a gossip pro, letting out a huge yawn whenever the boardroom comes up."),
        s(t("（左右瞄一眼）大瓜呀！老板在会议室捡到耳环，便利贴还写着「昨晚加班辛苦了，宝贝」！", "(glancing both ways) Huge tea! An earring in the boardroom and a sticky note calling somebody “babe”!"), t("程序员，门禁显示昨晚全层就你刷卡待到十二点，宝贝不会是在叫你吧？", "Developer, keycards say you stayed till midnight. Somebody bringing you late-night kisses?")),
        s(t("（打个大哈欠）我昨晚六点就回……宽敞大公寓了，会议室桌底卷着的毛毯绝不是我铺的！", "(giant yawn) I went straight home at six to my... totally un-evicted apartment! No blankets under that table!"), t("销售经理，你周末刚打完耳洞，昨晚九点会议室摄像头怎么拍到你在里面关门视频？", "Sales manager, fresh ear piercings this weekend, and locked in the boardroom on video at nine?")),
        s(t("昨晚十点会议室有人唱情歌还跑调？！来来来，每人清唱两句《月亮代表我的心》验嗓子！", "Off-key love songs at ten p.m.?! Everybody sing two bars right now, let's hear who's flat!"), t("程序员，你平时戴着降噪耳机哼歌全组都听见过，是不是你在里面深情献唱？", "Developer, we've all heard you humming terribly in headphones. Was that your serenade?")),
        s(t("依我看初犯就罚请全公司喝奶茶吧……当然老板要严查我也双手赞成，绝不是我！", "Honestly, maybe let young love off with a warning... though my record is spotless, boss!"), t("你们瞧，刚才是谁装嗓子哑死活不敢开口唱两句的？", "Notice who suddenly developed laryngitis the second the singing test started?")),
      ),
      r(
        t("脖子上挂着空气大耳机，回话能省则省，一瞥见便利贴字迹手心就冒汗", "Wear imaginary headphones, answer in clipped phrases, and tense up at the sticky note."),
        s(t("昨晚改线上故障到零点，代码提交记录精确到秒，没空谈恋爱。", "Pushed bug fixes till midnight. Timestamps are in Git. Zero time for romance."), t("销售经理，今早你一进公司就摸右耳朵，是不是少了一只耳环？", "Sales manager, you've been touching your earlobe all morning. Missing one of a pair?")),
        s(t("我昨晚一步没进会议室！平时顶多给外卖小哥留张字条……绝对没顺手写过什么宝贝！", "Never set foot in the boardroom! At most I leave sticky notes for delivery drivers... I definitely don't call them babe!"), t("前台，你说六点回家了，今早会议室饮水机旁怎么摆着你的漱口杯和行李箱？", "Receptionist, if you went home at six, why were your suitcase and toothbrush behind the whiteboard?")),
        s(t("让我唱歌？（平板毫无起伏哼两个音）啊——啊——我是标准理科平调，跑调情歌跟我无关。", "Test my singing? (monotone) La, la. Pure monotone. I don't know a single love song."), t("前台，昨晚十点我下楼拿宵夜，会议室灯还亮着，里面哼歌的是不是你？", "Receptionist, the boardroom blinds were glowing at ten last night. Singing yourself to sleep in there?")),
        s(t("建议老板核对隔壁部门昨晚的加班名单，反正我只跟服务器谈恋爱。", "Cross-check last night's Wi-Fi logs with the next floor. My only soulmate is Linux."), t("刚才老板一进门，是谁第一个跳出来喊严查到底贼喊捉贼的？", "Who jumped up loudest demanding a full investigation the second the boss walked in?")),
      ),
      r(
        t("口才极佳满脸自信微笑，手指不停摩挲耳垂，一提「视频会议」就猛转话题", "Smooth sales smile, fingers constantly touching your earlobes, dodging any mention of video calls."),
        s(t("公司三令五申禁办公室恋情，谁胆子这么肥，把耳环和肉麻纸条落主会议室了！", "Everyone knows the no-dating policy! Leaving an earring and a “babe” note in the boardroom is wild!"), t("前台，我今早八点进门见你顶着沙发压痕从会议室方向出来，昨晚里头还有谁？", "Receptionist, I saw you shuffling out near the boardroom with pillow creases at eight. Who else was there?")),
        s(t("我周末刚打的医用防敏钉，两只都在耳垂上焊着呢！昨晚进会议室只是……测跨国信号，绝没面试！", "Both my starter studs are right in my ears! And last night's room booking was... client prep, not an interview!"), t("程序员，茶水间冰箱上你上周留给保洁和骑手的字条，连「宝贝」俩字连笔都一模一样！", "Developer, doesn't that loopy handwriting match the notes you leave delivery drivers downstairs?")),
        s(t("（清两下嗓子）谈客户练出来的标准好嗓子，谁会在庄严的会议室里鬼哭狼嚎唱跑调情歌！", "(clearing throat) Please, I charm clients for a living. If I sang a ballad, it wouldn't be off key!"), t("你们两个谁最近跟隔壁市场部走得最近，午休总往楼下咖啡厅钻？", "Which of you two has been sneaking off for two-hour coffee runs with someone from Marketing?")),
        s(t("老板，办公室风气必须正本清源，查清是谁干的罚他包揽下半年团建经费！", "Boss, rules keep teams sharp. Make whoever left that note fund Friday drinks all quarter!"), t("大家摸摸口袋，另一只配对的耳环现在还揣在谁兜里呢？", "Empty your pockets, team: who's hiding the matching earring right now?")),
      ),
    ],
    culprit: [
      t("义正词严第一个举手建议：「老板，这种违规地下情必须拉门禁监控严查到底！」", "Be the very first to demand action: “Unacceptable, boss. Pull every keycard log and investigate!”"),
      t("一让大家轮流唱情歌验跑调，赶紧捂住嗓子猛咳：「哎呀今早感冒失声了！」", "Once the singing test begins, clutch your throat coughing: “Woke up with a terrible sore throat, can't sing!”"),
    ],
  },

  "show-final-night-texts": {
    roles: [
      r(
        t("眼神放电说话甜腻腻，口头禅「我最专一了」，一被问短信就扭头看天花板", "Turn on the charm with a sweet voice saying “I'm super loyal,” looking away if texts come up."),
        s(t("我最专一了！最后一晚谁匿名给两个人同时发「我只喜欢你」，败坏恋综风气！", "I'm super loyal! Who texted “You're the only one for me” to two people on finale night?!"), t("节目编导，全别墅的手机都收在你筐里，是不是你后台手滑群发的？", "Show director, you collect every phone in that basket. Did you fire off two texts yourself?")),
        s(t("我今晚连屏幕都没摸过！（抬头看灯）我平时的心动短信都是……发自内心，绝没让经纪人代写！", "I barely touched my phone tonight! (staring at ceiling) Every flirty text I send is... pure me, zero agent ghostwriting!"), t("节目编导，上一期心动投票截止前，我怎么瞅见你在后台偷偷改票数？", "Director, right before last week's popularity poll closed, why were you tweaking the vote totals?")),
        s(t("两位当事人都进来对标点符号了？！我最专一了，发句号从不带波浪号！", "Both contestants matched the punctuation?! I'm super loyal, and that comma style isn't mine!"), t("素人嘉宾，那两条短信结尾的波浪号，怎么跟你奶茶店菜单上一模一样？", "Newcomer, doesn't that cute little tilde match the promo board at your bubble tea shop?")),
        s(t("明天最终配对，我只选真正懂我的人，脚踏两条船的海王绝不是我！", "Tomorrow at the final coupling, my heart goes to one person only. Zero two-timing here!"), t("你们两个老实说，刚才是谁对进屋的两位嘉宾笑得一模一样舍不得撒手的？", "Be honest: who just flashed the exact same flirty grin at both contestants?")),
      ),
      r(
        t("捧着空气水杯不停猛灌，开口先清嗓子，三句话必定拐回自家奶茶店", "Gulp from an imaginary water cup, clear your throat, and steer every topic to bubble tea."),
        s(t("（猛喝一口水清嗓子）太吓人了，脚踏两条船比珍珠煮夹生了还让人倒胃口！", "(gulping water, clearing throat) Two-timing on finale night?! Worse than overcooked tapioca pearls!"), t("人气嘉宾，半栋小屋的人都暗恋你，不会是你怕得罪人干脆雨露均沾吧？", "Fan favourite, half the villa has a crush on you. Trying to keep two backups warm at once?")),
        s(t("（清嗓子）我今晚手机早就上交了！我上节目纯为找真爱……顺便提一嘴本店黑糖波波第二杯半价！", "(clear your throat) My phone was in the basket! I'm purely here for love... and half-price taro milk tea on Robson!"), t("人气嘉宾，昨晚发心动短信那会儿你两手都在剥虾，是谁替你在场外发的？", "Fan favourite, both your hands were peeling shrimp when last night's flirty text went out. Does your agent type for you?")),
        s(t("连标点符号都分毫不差？！（狂喝水）我平时发店庆群发短信才复制粘贴，谈恋爱哪敢这样！", "Identical punctuation?! (chugging water) Copy-paste is for store coupons, never romance!"), t("节目编导，两条匿名短信一秒钟同时发出，除了总控台谁有这手速？", "Director, both texts landed at the exact same second. Who else has backend access like that?")),
        s(t("明天我选谁都行，成不成我都请全组去列治文总店喝满杯水果茶！", "Tomorrow I choose sincerity, plus free large fruit teas for the whole cast in Richmond!"), t("别装无辜了，到底是谁昨晚溜回休息室偷拿自己手机发双份短信的？", "Cut the act: who snuck back to the lounge to double-text two crushes at once?")),
      ),
      r(
        t("双臂紧抱一筐「手机」像总指挥官，一有人提「投票」就捂嘴猛咳嗽", "Cradle an imaginary basket of phones like a general, coughing hard whenever votes come up."),
        s(t("所有人都给我站好！最后一晚闹出双份一模一样的表白短信，明天还怎么收官！", "Everybody freeze! Two identical “only one for me” texts on finale eve. My show is in chaos!"), t("素人嘉宾，刚才收手机前就你抱着屏幕躲在吧台后面戳个不停，发什么呢？", "Newcomer, you were hunched behind the kitchen island tapping furiously before hand-in. Typing what?")),
        s(t("手机收齐后我一直守着筐！咳咳，至于上周人气投票破纪录……纯属观众热情，绝没后台改票！", "This basket never left my arms! COUGH. And last week's vote spike was... organic hype, zero rigging!"), t("人气嘉宾，你每次念心动告白前都偷瞄经纪人的口型，你自己会写情话吗？", "Fan favourite, you check your manager's cue cards before every date. Do you even write your own texts?")),
        s(t("两位嘉宾当面把短信亮出来了！连感叹号位置都一样，绝对是复制粘贴的老手！", "Both recipients are standing right here comparing commas! Classic copy-paste job!"), t("你们俩老实交代，刚才茶歇那五分钟，谁谎称拿润唇膏回休息室摸过筐子？", "Confess: during the five-minute tea break, who ducked into the lounge near my phone basket?")),
        s(t("明天大结局镜头对准真爱，作为编导我绝不允许海王毁了本季口碑！", "Tomorrow's finale demands real romance, and I won't let a two-timer tank my ratings!"), t("大伙儿看仔细了，刚才谁一被问手机去向就急着赖别人乱动他手机的？", "Look closely, everyone: who was quickest to claim somebody else borrowed their phone?")),
      ),
    ],
    culprit: [
      t("摊开双手一脸无辜甩锅：「我手机刚才放休息室桌上，肯定被谁拿去恶作剧了！」", "Spread your hands innocently: “My phone was sitting on the lounge table. Somebody clearly borrowed it!”"),
      t("两位嘉宾进屋对质时，你两边都不敢得罪，冲左边笑完立马冲右边温柔点头。", "When both contestants walk in, flash the exact same warm smile left and right so you lose neither."),
    ],
  },

  "love-ktv-dedication": {
    roles: [
      r(
        t("拍着手热络张罗全场，口头禅「今晚嗨起来」，一提「前任」就猛清嗓子", "Clap enthusiastically saying “Keep the party rolling!” and clear your throat if exes come up."),
        s(t("今晚嗨起来……等一下，大屏幕谁发的「送给我不该爱的人，你已经有主了」？！", "Keep the party rolling... hold on, who put “For the person I shouldn't love, you're already taken” on screen?!"), t("老同学，你坐角落抱着手机傻乐了一整晚，这行酸词是不是你扫上去的？", "Old classmate, you've been grinning at your phone all night. Did you beam that up there?")),
        s(t("今晚寿星局全是我组的！（清嗓子）待唱里那首苦情歌只是……试低音炮的，绝不是点给前任的！", "I organized this whole birthday room! (clear your throat) That breakup ballad in the queue is... a bass check, not for my ex!"), t("同事，我去前台拿骰子时听店员叫你王先生，你不姓李吗，怎么用假名订房？", "Coworker, why did the front desk call this room “Mr. Wong's tab” when that's not your name?")),
        s(t("完了完了，寿星另一半拿起话筒真要唱这首了！今晚嗨起来……谁快去递杯酒拦一下！", "Oh no, the birthday star's partner grabbed the mic to sing it! Quick, somebody hand them a drink!"), t("老同学，人家正主都要开嗓了，你怎么还不放下手机帮着打个圆场？", "Old classmate, put the phone down and help me distract them before the chorus hits!")),
        s(t("我把下一首《祝你生日快乐》献给寿星，坦坦荡荡，暗恋有主之人的绝不是我！", "My dedication goes straight to my bestie: Happy Birthday, loud and proud, zero secret crushes!"), t("你们两个老实说，刚才寿星另一半一进门，是谁眼睛瞬间亮得像聚光灯的？", "Tell the truth: whose eyes lit up like neon signs the second the birthday star's partner walked in?")),
      ),
      r(
        t("全程低头对着手机傻笑，谁点你的名都要慢半拍才茫然抬头", "Grin foolishly at your phone nonstop, looking up a beat late whenever named."),
        s(t("（傻笑两秒才抬头）啊？大屏幕滚什么字了？我刚顾着回消息，一眼都没往上看！", "(grinning at screen, then looking up) Huh? What's on the big screen? I was typing a reply!"), t("寿星的闺蜜，包厢点歌码是你第一个扫的，不会是你自己喝多了乱发的吧？", "Bestie, you were first to scan the room QR code. Sure you didn't send a tipsy confession?")),
        s(t("我今晚真的一首歌都没点！手机里聊的是……正经学术探讨，绝不是刚加的新对象！", "I haven't queued one track all night! I'm just texting about... work spreadsheets, definitely not a cute match!"), t("寿星的闺蜜，已点列表第三首是你前任最爱唱的招牌歌，我一提你怎么狂清嗓子？", "Bestie, track three on the screen is your ex's signature song. Why clear your throat like that?")),
        s(t("寿星另一半要亲自唱？！哇，这要是唱到高潮被寿星推门听见，包厢屋顶都得掀翻！", "The partner is singing it themselves?! If the birthday star walks back in mid-chorus, we're doomed!"), t("同事，我看你从刚才起就往门后头缩，你怕见服务员还是怕听这首歌？", "Coworker, why are you crouching behind the coat rack? Hiding from staff, or from this song?")),
        s(t("我点一首欢快情歌献给我手机里……咳，献给天下有情人，绝不惦记朋友的对象！", "I dedicate a happy pop song to someone in my DMs... uh, to single folks everywhere!"), t("刚才每一首情歌响起都跟着深情小声哼唱的人，到底是谁？", "Who's been softly singing every single word to all the slow love songs tonight?")),
      ),
      r(
        t("双手规规矩矩放膝盖上倍儿客气，一看见门外有服务员路过就猛低头挡脸", "Sit super politely, ducking your head behind a menu whenever staff pass the door."),
        s(t("各位前辈好，我第一次来你们朋友局，连寿星对象长啥样也是今晚刚见着！", "Lovely meeting everyone, it's my first night out with your friend group! How could I crush on anyone here?"), t("寿星的闺蜜，你跟他们两口子认识好些年了，是不是知道谁心里藏着事？", "Bestie, you've third-wheeled this couple for years. Who's been carrying a torch in secret?")),
        s(t("我今晚就坐门边倒茶！（猛低头挡脸）前台喊错姓纯属店员眼花，我哪有欠店里酒水钱用假名订房！", "I've just been pouring tea! (ducking head) Reception misread my name, why would I use a fake name over an unpaid bar tab?!"), t("老同学，我们在台上唱破喉咙你连鼓掌都忘了，对着聊天框傻乐整晚跟谁热聊呢？", "Old classmate, twelve songs played and you didn't hear one note. Who's got you giggling at your screen?")),
        s(t("哎呀正主拿麦开唱了！要不我假装不小心踢掉电源线……不行，服务员进屋就麻烦了！", "Whoa, they're actually singing it! I'd trip over the power cord to save us, except staff might come in!"), t("你们看谁听得如痴如醉，连手里的果盘叉子掉了都没发觉？", "Look around the booth: who's staring at the singer right now like nobody else exists?")),
        s(t("我献一首励志老歌祝大家升职加薪，我对朋友的另一半百分百纯洁敬重！", "I dedicate a classic rock anthem to teamwork and pay raises! My conscience is crystal clear!"), t("老实招了吧，这条藏了一年的苦情弹幕到底是谁刚才偷摸发上去的？", "Spill it before the birthday star gets back: who's been nursing a forbidden crush all year?")),
      ),
    ],
    culprit: [
      t("装着毫不在意地跟着旋律哼两句：「害，指不定是上波客人留的定时弹幕呢！」", "Hum along casually like it's nothing: “Relax, probably a delayed message left over from the last group!”"),
      t("寿星的另一半一拿起话筒开唱，你眼神立刻发亮，忍不住小声跟着合唱每一句。", "Once the partner starts singing, let your eyes soften and quietly mouth every single lyric along with them."),
    ],
  },

  "family-envelope-old-flame": {
    roles: [
      r(
        t("双臂像焊死一样紧抱「礼金箱」神情严肃，一有人提「硬币零钱」就抬腕看表", "Hug an imaginary gift box with a stern face, checking your watch whenever coins come up."),
        s(t("不得了！礼金箱里翻出个砖头厚的大红包，写着「给我们本该有的人生。你知道我是谁」！", "Hold everything! Somebody dropped a brick-thick red envelope in the box: “For the life we should have had”!"), t("婚礼摄影师，你镜头整晚对着签到台扫，拍到是谁塞进箱子里的没有？", "Photographer, your camera pointed toward this foyer all night. Who slipped that envelope in?")),
        s(t("每笔礼金我都算得清清楚楚！（抬手看表）兜里叮当响的是钥匙，外头停车表我可没拿零钱去喂！", "Every gift matches my ledger! (checking watch) That jingling in my pocket is keys, definitely not coins for the parking meter!"), t("新郎的大学好友，刚才大家都在看第一支舞，你蹲在礼金桌底下拿笔狂写什么呢？", "College friend, while everyone watched the first dance, why were you scribbling furiously by the gift table?")),
        s(t("糟了，新娘念完那行字脸色变了！这厚红包度蜜月是够了，可千万别变成度劫啊！", "Uh-oh, the bride just read the note! Quick, somebody convince her it's a harmless movie quote!"), t("新郎的大学好友，新郎大学四年的情史你最熟，这字迹到底是哪位前任的？", "College friend, you knew him all four years at SFU. Whose handwriting is on that envelope?")),
        s(t("（举杯）祝新人白头偕老账目兴旺，我只是管箱子的亲戚，哪来什么本该有的人生！", "(raising a glass) To a lifetime of love and balanced budgets! I'm family, definitely not his ex!"), t("你们瞧，今晚全场是谁最卖力给新人鼓掌叫好、装得比亲妈还支持的？", "Think about it: who's been cheering for the couple way too hard all evening?")),
      ),
      r(
        t("双手端着空气单反咔嚓按快门，边说话镜头边不由自主往台下某桌宾客飘", "Click an imaginary camera nonstop, letting your lens drift dreamily toward one guest table."),
        s(t("咔嚓！这么劲爆的旧情厚红包，我要是抓拍到塞红包那只手，绝对拿年度摄影奖！", "Click! A mystery ex dropping a massive cash envelope. What a plot twist for the wedding album!"), t("新郎的大学好友，你刚才在签到台附近转了三圈，口袋鼓鼓的揣着什么？", "College friend, you circled the sign-in table three times before dinner. Carrying a thick envelope?")),
        s(t("我整晚都在找最佳光影！（镜头往角落偏）谁说我光拍四号桌那位了，我那是在测背景虚化！", "I've been chasing lighting all night! (lens drifting) Who says I took more shots of table four than the couple?! Pure focus tests!"), t("收礼金的人，礼金簿上怎么好几笔尾数都被划平了，你兜里哗啦响的全是硬币吧？", "Gift-box keeper, why are all the odd numbers rounded down in your ledger while your pockets jingle?")),
        s(t("新娘看过来了！快笑一个，就说这是匿名大客户送的新婚幽默盲盒贺卡！", "The bride's staring at the note! Smile wide, everyone, tell her it's a poetic blessing from an old mentor!"), t("收礼金的人，你守箱子守了一整晚，塞进这么厚一沓钱箱盖子响你都没听见？", "Gift-box keeper, a wad that thick practically thuds. How did it get past your elbows?")),
        s(t("（举杯）祝新人每一帧都甜美定格！我心里惦记的另有其人，绝不是新郎前任！", "(raising a glass) May every frame of your marriage shine! My crush isn't even on stage!"), t("大家仔细品品，刚才是谁一见新娘看字条就拼命冲上去打圆场的？", "Who scrambled fastest to smooth things over the second the bride read that line?")),
      ),
      r(
        t("手里死死攥着皱巴巴的「餐巾纸」念念有词，一被叫名字就吓一哆嗦", "Clutch a crumpled imaginary napkin muttering to yourself, jumping whenever named."),
        s(t("啊？！叫我吗？「本该有的人生」听着像偶像剧台词，谁在新郎婚礼上搞这套啊！", "Huh?! Me? “The life we should have had” sounds like a late-night drama. Who does that at a wedding?!"), t("收礼金的人，箱子钥匙只有你握着，该不会是你拿错别人托带的信封了吧？", "Gift-box keeper, nobody touches that slot without passing you. Who leaned over your table?")),
        s(t("我蹲桌边只是在润色……早就背得滚瓜烂熟的致辞，餐巾纸上绝不是现编的救场词！", "I was only polishing my... totally memorized toast! Zero last-minute rewriting on this cocktail napkin!"), t("婚礼摄影师，新郎新娘交换戒指你没拍着，镜头怎么一直追着四号桌那位客人拍特写？", "Photographer, during the ring exchange, why was your zoom lens locked onto one guest at table four?")),
        s(t("新娘别多心！我们大学宿舍常玩真心话大冒险，肯定是哪个损友写的恶搞祝福！", "Don't read into it, bride! Our dorm used to pull dramatic pranks like this all the time!"), t("婚礼摄影师，快翻翻你七点半的连拍原片，礼金箱旁边到底站着谁？", "Photographer, scroll back to 7:30 on your memory card. Who's standing beside the red box?")),
        s(t("（高举酒杯）祝好兄弟新婚快乐百年好合！我只欠他一顿烧烤，可不欠他一段人生！", "(raising a glass) To my old roommate and his brilliant bride! The only history we share is late-night ramen!"), t("说实话吧，你们当中谁跟新郎有过三年旧情，今晚还特意包大礼来送祝福的？", "Drop the mask: who dated the groom for three years and left their goodbye in cash?")),
      ),
    ],
    culprit: [
      t("比全场谁都卖力鼓掌叫好：「肯定是哪位疼爱新人的贵人，祝福写得太深沉了！」", "Clap harder than anyone in the hall: “Clearly a generous well-wisher with a flair for dramatic poetry!”"),
      t("新娘一低头念字，你立刻满脸真诚上前圆场：「新郎满心满眼都是你，绝对是印错的贺卡！」", "When the bride reads the note, step in warmly: “He adores you completely! Must be a misprinted card!”"),
    ],
  },

  "office-secret-santa-mugs": {
    roles: [
      r(
        t("做事风风火火，双臂把自己的「手提包」箍在胸口不许任何人碰", "Brisk and capable, hugging your own tote bag tight to your chest the whole time."),
        s(t("救命啊！已婚老板刚拆出一对印着「我们」的情侣杯，这会儿还笑着端去切蛋糕了！", "Code red! Our very married boss just unwrapped matching “US” mugs and strolled off for cake!"), t("老员工，全组礼物的祝福卡片不都是经你的手挂上去的吗？", "Veteran, didn't half the gift tags under that tree pass through your desk?")),
        s(t("礼物包装纸是我统一买的，可里面装啥我哪知道！（捂紧包）我包里硬邦邦的是饭盒，绝不是同款杯子！", "I only wrapped the outer boxes! (clutching bag) And the square box in my tote is... Tupperware, not matching mugs!"), t("新来的同事，这礼拜你每天下午两点准时消失一小时，拎着礼品袋去哪儿了？", "New hire, you've vanished every afternoon at two this week in a sharp blazer. Going where?")),
        s(t("老板爱人端着蛋糕过来问「我们是谁」了！快笑，就说是今年公司文化周边样品！", "The boss's spouse is holding up the mug asking who “US” is! Quick, call it corporate merch!"), t("老员工，你发呆皱眉想什么呢，快给老板爱人解释那张卡片的意思啊！", "Veteran, stop squinting at the ribbon and tell the spouse it's a team-spirit slogan!")),
        s(t("这对杯子真正意思是「我们全公司团结一心」！我自有对象疼，绝不暗恋老板！", "“US” obviously stands for United Staff! Happily spoken for here, zero crush on management!"), t("趁老板两口子去分蛋糕了，刚才谁笑得最大声拼命说是搞笑礼物的？", "While they cut the cake: who laughed way too loud calling those mugs a gag gift?")),
      ),
      r(
        t("拘谨得手脚都不知道往哪放，隔三秒瞄一眼手机时间，一提「面试」就结巴", "Stiff and nervous, checking the time on your phone nonstop and stammering at interviews."),
        s(t("我才入职两礼拜，连饮水机怎么换水都刚摸清，哪敢送老板印着「我们」的杯子！", "I started two weeks ago! I barely know the Wi-Fi password, let alone buy the boss couple mugs!"), t("行政，所有圣诞礼物都是你去市中心采购的，小票上没写谁订了情侣杯吗？", "Admin, you did the Robson Street gift run for everyone. Check your receipts!")),
        s(t("（偷看手机钟点）我下午出去只是……看牙洗牙，穿西装打领带纯属怕冷，绝没去别家面试！", "(checking phone clock) My afternoon errands were just... dentist visits! Wearing a suit was for warmth, zero job interviews!"), t("行政，你怀里那个帆布包刚才敞开一条缝，里面露出来的红盒子不也是同款情侣杯吗？", "Admin, when your tote tipped open, wasn't that the exact same “US” mug box peeking out?")),
        s(t("老板爱人盯着我们三个看呢！我、我举手证明，老板拆包时自己也一头雾水！", "The spouse is staring straight at us! Uh, welcome to the party, it's definitely a group gift!"), t("行政，要不你把包里那对也掏出来凑成四只，就说批发买一送一？", "Admin, want to pull out the pair in your bag so it looks like a bulk office order?")),
        s(t("在我看来「我们」就是甲乙方合作共赢！我一个试用期萌新绝没胆子撩老板！", "“US” clearly means us and our clients! I'm just trying to survive probation in peace!"), t("你们两位老同事说实话，夏天团建之后是谁一见老板就脸红心跳的？", "Between you two regulars, who's been starry-eyed around the boss since the summer patio party?")),
      ),
      r(
        t("端着老资格慢条斯理说话，一瞥见礼物上的卡片就紧锁眉头苦苦思索", "Speak slowly like a ten-year pro, furrowing your brow hard whenever you look at the gift tag."),
        s(t("在公司干满十年什么大风大浪没见过，可给已婚老板送「我们」情侣杯还是头一回！", "Ten years in this office and I thought I'd seen every holiday disaster. “US” mugs top the list!"), t("新来的同事，新人不懂规矩买错礼盒最常见，不会是你随手拿混了吧？", "New hire, rookies grab the wrong Secret Santa box all the time. Sure that wasn't yours?")),
        s(t("（盯着卡片直揉眉心）这钢笔字看着是有点眼熟……公司用黑笔的人多了，我哪记得替谁写过没有！", "(frowning hard at the tag) Okay, that ink looks a bit familiar... half the office uses black pens, why look at me?!"), t("新来的同事，你说下午去洗牙，怎么我朋友在对面大厦猎头公司前台撞见你了？", "New hire, if you were at the dentist Tuesday, how come my buddy spotted you interviewing downtown?")),
        s(t("嫂子别误会！咱们公司传统就是送无厘头礼物，「我们」代表全体老少员工的心意！", "Happy holidays! Around here Secret Santa is always a cheeky joke, “US” means the whole crew!"), t("新来的同事，你别光低头看手机倒计时，也帮着夸两句老板两口子多般配啊！", "New hire, stop checking the clock and back us up before this gets any weirder!")),
        s(t("这杯子寓意「我们明年业绩翻倍」！十年老黄牛只爱退休金，绝不搞办公室暗恋！", "Those mugs mean “US hitting Q1 targets”! After ten years, my only office crush is Friday at five!"), t("让我再想想，昨天递空白卡片让我代笔那只手，是不是就在你们俩中间？", "Wait a second... which one of you handed me a blank tag by the coffee machine yesterday?")),
      ),
    ],
    culprit: [
      t("仰头笑得比谁都大声：「哈哈哈这不明摆着是整蛊搞笑礼物嘛，太有梗了！」", "Laugh louder than anyone in the room: “Hahaha, relax, it's obviously a hilarious gag gift!”"),
      t("老板爱人一问起「我们」，你抢先拍手解释：「『我们』指咱们全部门一家亲呀！」", "When the spouse asks who “US” is, jump in grinning: “Why, ‘US’ means our big happy office family!”"),
    ],
  },

  "show-couple-account-single": {
    roles: [
      r(
        t("派头十足语速强硬，口头禅「密码只有我有」，一提「合同」就立刻打岔", "Take-charge tone repeating “Only I hold the password,” changing the subject if contracts come up."),
        s(t("疯了吧！两位情侣博主正在台前直播，百万粉大号谁发了句「想认识新朋友，私信我」！", "Are we insane?! Both stars are live on camera and their joint account just posted “Looking for someone new, DM me”!"), t("剪辑师，后台推流电脑刚才就挨着你手边，是不是你切错窗口发出去了？", "Editor, the studio desktop sat right beside your elbow. Did you post from the wrong tab?")),
        s(t("密码只有我有，外人绝登不上！至于我包里那份单人商务约……纯属行业调研，别乱打听！", "Only I hold the password! And that single-talent contract draft on my laptop is... market research, drop it!"), t("造型师，你嘴上说记不住密码，左手背怎么用眼线笔密密麻麻写着一串英文字母？", "Stylist, for someone hopeless with passwords, what's written in eyeliner across the back of your hand?")),
        s(t("天哪，第一条私信秒回进来了，头像居然是咱们全屋都认识的熟人！谁都不许点开！", "Hold up, the very first DM just landed and we all know that profile picture! Nobody click it!"), t("剪辑师，看到那个熟人头像，你怎么吓得差点把鼠标扔出去？", "Editor, why did you jump a foot in the air the second that person's name popped up?")),
        s(t("公关声明就写：账号遭异地异常登录，两位博主感情稳如泰山！绝不是我发的！", "Draft the statement: unauthorized login attempt, couple happier than ever! Definitely wasn't me!"), t("你们两个老实招，谁一直偷登大号拿百万粉光环去私聊暗恋对象的？", "Confess right now: who's been sliding into their crush's DMs from the company account?")),
      ),
      r(
        t("双臂把个人手机护在胸口，眼神四处乱飘，问什么都回「纯属素材备份」", "Clutch your personal phone tight, eyes darting everywhere, calling everything “just a backup”."),
        s(t("完蛋了弹幕全在问是不是官宣分手！我只管剪视频切片，社交账号动态我从不碰！", "Chat is losing its mind! I only cut highlight reels, I never touch the social-media stories!"), t("造型师，刚才两位博主上台前，后台平板一直搁在你化妆箱上吧？", "Stylist, wasn't the logged-in studio iPad sitting right on your makeup case ten minutes ago?")),
        s(t("我手机里全是正经工程文件！就算存了几张花絮……那叫异地备份，谁也别乱翻我私人相册！", "My phone is strictly work files! Anything in my camera roll is... standard backup protocol, nobody scroll it!"), t("经纪人，你说对两位一视同仁，刚才邮箱怎么弹出一份只签其中一人的单飞合同？", "Manager, if this couple is rock solid, why was a solo rebrand deal open on your screen earlier?")),
        s(t("这第一条发私信来的熟人，不就是总来咱们棚里探班那位吗！这瓜太大了！", "Wait, that first DM is from someone who visits this studio every week! Huge plot twist!"), t("经纪人，你手抖什么呀，这位发私信的熟人平时跟你走得挺近吧？", "Manager, why is your hand trembling? Don't you grab lattes with that exact person?")),
        s(t("声明写：新栏目互动测试，寻找素人嘉宾合拍！反正手滑把私信点成发布的不是我！", "Tell the fans it's a casting call for a new collab series! I never hit post by mistake!"), t("刚才动态一爆出来，是谁第一时间大喊被黑客盗号想糊弄过去的？", "Who yelled “hackers” within half a second before even checking the login log?")),
      ),
      r(
        t("大大咧咧甩着化妆刷，两只手却一直背在身后，嘴硬说自己记不住任何密码", "Act breezy while hiding both hands behind your back, swearing you forget every password."),
        s(t("我的妈呀，情侣号发单身交友动态！我连自家无线网密码都记不住，可赖不着我！", "Yikes, “DM me” on a couple's page! Good thing I can't even remember my own four-digit PIN!"), t("经纪人，全团队就你天天把「只有我有密码」挂嘴边，不是你登的还能是谁？", "Manager, you brag daily that only you know the login. Who else could post a story?")),
        s(t("我一直在整理卷发棒！（两手死死背在身后）手背上黑乎乎的是试眉笔色号，绝不是账号密码！", "I was busy unplugging curling irons! (hands behind back) That ink on my hand is brow tint, definitely not the password!"), t("剪辑师，正片早就导完了，你个人手机加密相册里怎么全是两位博主的私人合照？", "Editor, the vlog wrapped days ago, so why is your personal camera roll stuffed with their private selfies?")),
        s(t("哇塞，秒回私信的居然是咱们熟人！看来有人借着大号暗度陈仓聊了好久啊！", "No way, we all know who sent that DM! Somebody's been flirting from the main account on the sly!"), t("你们俩老实说，谁看见那个名字弹出通知时耳朵根一下红透了？", "Look at you two: whose ears just turned bright red seeing who replied first?")),
        s(t("声明就写：后台小助手切错测试号，罚抄一百遍密码！我连登录键在哪都不熟！", "Post an apology blaming a studio test-run! I barely know which app icon to tap!"), t("别装了，谁把发给心上人的私信手滑点成公开发布了，自己站出来！", "Own up: who meant to send a flirty DM and accidentally broadcast it to a million followers?")),
      ),
    ],
    culprit: [
      t("拍着桌子一口咬定：「别自己人猜自己人了，百分之百是被黑客盗号了！」", "Slap the desk with total conviction: “Stop pointing fingers backstage. The account was clearly hacked!”"),
      t("熟人私信一弹出来，你立刻扑过去想关屏幕：「木马钓鱼私信，千万别点开看！」", "The instant that familiar DM pops up, reach to kill the monitor: “Spam bot link, nobody read it!”"),
    ],
  },

  "palace-portrait-mole": {
    roles: [
      r(
        t("仪态万方笑得格外甜美，一有人议论画像美丑就下意识摸自己的脸颊", "Smile sweetly with courtly grace, touching your own cheek whenever portrait beauty comes up."),
        s(t("哎呀，头名姐姐的画像嘴角怎多了一颗大黑痣！今夜就要呈给皇上御览了呀！", "Goodness, a giant black mole right on the leading candidate's portrait, hours before His Majesty sees them!"), t("掌事姑姑，画阁铜锁钥匙唯独你一人掌管，昨夜是谁溜进去下的黑手？", "Head maid, you hold the only key to the portrait room. Who slipped past your lock last night?")),
        s(t("小女昨夜一直在绣楼温习礼仪！（轻摸脸颊）我那幅画脸型清瘦……纯属天生丽质，绝没塞银子润笔！", "I practised curtsies in my quarters all evening! (touching cheek) My portrait looks slimmer purely... from natural grace, zero silver bribes!"), t("掌事姑姑，前日我见各府家丁在角门往你袖里塞银袋，你在卖谁的闺中私事？", "Head maid, why were family stewards handing you coin pouches by the side gate yesterday?")),
        s(t("皇上竟夸这颗痣有大福气，命明早人人添一颗？！快把墨盘端来，给我点颗最圆的！", "His Majesty called the mole lucky and wants one on every scroll by dawn?! Hand me that brush first!"), t("宫廷画师，点福痣这么精细的活儿，你拿着画笔手抖什么呀？", "Court painter, it's one tiny lucky dot. Why is the master's brush hand shaking?")),
        s(t("你看我嘴角这颗新点的福气痣，端庄秀丽，昨夜毁人画像的绝非小女！", "Behold the auspicious new mole on my scroll: pure fortune, and zero sabotage from me last night!"), t("诸位细想，方才刚揭开画轴时，是谁一边假意惋惜一边夸姐姐好看夸得最起劲的？", "Think back: who praised the victim's beauty way too loudly right when the scroll unrolled?")),
      ),
      r(
        t("手执空气画笔潇洒比划，极好面子，一有人提「画眼睛」就神色慌张", "Wave an imaginary brush proudly, tensing up the moment anyone mentions painting eyes."),
        s(t("大胆狂徒！老夫呕心沥血绘就的选秀丹青，谁敢在佳人面上胡乱点墨！", "Outrageous! Every portrait is my masterwork. Who dared dab black ink on my finest scroll?!"), t("秀女，这批画像数那位姑娘风头最盛，莫非是你嫉恨对手夜入画室？", "Candidate, she was your biggest rival for the crown. Did jealousy guide a midnight brush?")),
        s(t("老夫昨夜亥时便封笔回房了！至于画上明眸善睐……名师从不轻易当众画眼睛，别让我现场补笔！", "I locked my brushes away at dusk! And don't ask me to demonstrate painting eyes live... masters guard their secrets!"), t("秀女，昨日黄昏是谁偷偷往老夫画案底下塞了十两碎银，求把双下巴收进去三分的？", "Candidate, didn't someone slip silver under my inkstone yesterday begging for a narrower jawline?")),
        s(t("圣旨要连夜给每幅画像添福痣？！妙哉，点痣可比画眼珠子省心多了！", "Imperial orders to add lucky moles to the whole batch?! Splendid, dots are much easier than pupils!"), t("掌事姑姑，今夜画阁灯火通明赶工，你可得把门看紧别再放闲人进来了！", "Head maid, stand right by the door while we dot these scrolls till sunrise!")),
        s(t("老夫添的这颗美人痣浑然天成，暗算改画的下作勾当绝非画师所为！", "Look at the brushwork on that lucky mole: pure artistry! I'd never vandalize my own work!"), t("方才圣旨夸那颗痣有福气时，是谁气得后槽牙都快咬碎了？", "When the decree praised that mole as a blessing, whose smile froze solid with regret?")),
      ),
      r(
        t("板着威严冷脸训话，左手一直搭在腰间摸「铜钥匙」，谁问都不松口", "Keep a stern expression and finger the imaginary brass keys at your waist nonstop."),
        s(t("放肆！选秀画卷一直锁在本姑姑库房，钥匙寸步不离腰间，怎会平白多颗黑痣！", "Silence! Those scrolls stayed locked in my storeroom, and the brass key never left my sash!"), t("宫廷画师，库房内室唯有你留了备用小门进出晾画，昨晚你回去过吧？", "Court painter, only your drying alcove connects to that room. Did you creep back after dark?")),
        s(t("本姑姑巡夜向来铁面无私！偶尔托人带信出宫只是……问候老家亲眷，绝没兜售秀女隐私！", "My night rounds are beyond reproach! Any notes sent outside the palace were... family greetings, never gossip for sale!"), t("宫廷画师，满屋仕女图的衣褶都是你的笔法，唯独每双眼睛怎么全是你小徒弟的手笔？", "Court painter, the robes are yours, so how come every pair of eyes matches your young apprentice's style?")),
        s(t("既是有福之兆，都别愣着了，研磨点灯，天亮前少点一幅仔细你们的脑袋！", "His Majesty loves it, so grind the ink! Every portrait gets a lucky mole before morning bell!"), t("秀女，轮到给你的画卷点黑痣了，你怎么护着脸蛋往后躲呀？", "Candidate, step up so we can dot your cheek too. Why suddenly shy away?")),
        s(t("这颗福星痣点在眉梢最衬皇家气派，本姑姑吃宫廷俸禄绝不干私改画卷之事！", "A mole of royal good fortune on every scroll! Twenty years serving court, my hands are clean!"), t("天快亮了说亮话，昨夜到底是谁想借一颗黑痣踢走头号劲敌的？", "Dawn's nearly here: who painted that blot hoping to knock the frontrunner out of selection?")),
      ),
    ],
    culprit: [
      t("对着受害画像比谁都起劲地猛夸：「姐姐倾国倾城，便多颗黑痣也是仙女下凡！」", "Praise her beauty louder than anyone: “She's so breathtaking, not even ink could dim that face!”"),
      t("一听皇上夸那颗痣有福气，脸色一僵差点捏断画笔，赶紧强挤出欢喜笑容。", "When the emperor declares the mole lucky, freeze in dismay for a beat before forcing a delighted smile."),
    ],
  },

  "solo-ex-wedding-toast": {
    roles: [
      r(
        t("风度翩翩语速缓慢，眼神深情款款，左手总下意识轻抚西装内袋", "Smooth and unhurried with soulful eyes, one hand brushing your inner suit pocket."),
        s(t("各位来宾晚上好，我是新娘认识五年的……老朋友。（冲伴娘方向灿烂一笑）今天场面真美！", "Good evening, everyone. Five years ago I knew the bride... pretty well. (warm smile at maid of honour) Stunning crowd tonight!"), t("主桌和伴娘团的朋友们，今晚我敬大家三杯，应该没人介意我上台吧？", "Friends at the head table and bridal party: nobody minds an old friend taking the mic, right?")),
        s(t("想起当年在温哥华淋雨等车的日子，有些话现在不说就来不及了……（深情凝视新娘三秒）", "Thinking back to rainy Kitsilano bus stops... if I don't say this now, I never will. (hold a three-second look at the bride)"), t("台下的各位说说看，遇到一辈子忘不掉的人，你们会甘心只当普通朋友吗？", "Tell me honestly, everyone out there: when someone's unforgettable, do you really settle for just friends?")),
        s(t("新郎官也有话对我说？别紧张嘛！（冲伴娘挑眉一笑）我西装袋里揣的可不是红包收据！", "The groom has words for me too? Easy, pal! (flashing the maid of honour a grin) No need to look so tense!"), t("新郎官，你是想当众谢我来捧场，还是怕我念出五年前一封没寄完的信？", "Groom, are you thanking me for showing up, or worried about an old letter in my pocket?")),
        s(t("（高举酒杯）祝新娘永远嫁给真心待她的人……万一哪天改主意，老朋友一直在老地方！", "(raising a glass) Here's to the bride's happiness... and knowing who's still waiting if she ever changes her mind!"), t("干杯之前，在座各位亲友还有什么尖锐问题想当场审审我这位前男友的？", "Before I drink, any bold questions from the tables for the calmest ex in Vancouver?")),
      ),
    ],
    culprit: [
      t("讲往事时必须说一次「有些话现在不说就来不及了」，再深情盯着「新娘」足足三秒。", "Say “If I don't say this now, I never will” once, then hold a long look at “the bride” for three full seconds."),
      t("为了打掩护，时不时冲侧面的「伴娘」挑眉微笑，让人以为你是冲伴娘来的。", "To throw everyone off, flash warm smiles toward “the maid of honour” now and then like she's why you came."),
    ],
  },

  "solo-dating-show": {
    roles: [
      r(
        t("笑容灿烂自信爆棚，每说完一句都要潇洒撩一下头发摆个造型", "Dazzling smile and total confidence, flicking your hair dramatically after every line."),
        s(t("二十位单身嘉宾晚上好！有房有车爱做饭说的就是我，今天专程来舞台寻觅良缘！", "Good evening to all twenty singles! Own place, own car, great cook, ready to mingle!"), t("灯还全亮着呢，哪位嘉宾平时最喜欢有人每天做好晚饭等回家？", "Every light's still glowing! Who out there loves coming home to a hot dinner?")),
        s(t("我煲汤习惯下两人份……（摸左手无名指，猛按掉震动手机）咳，外卖骚扰电话，别介意！", "I always cook for two by... meal-prep habit! (rubbing ring finger, killing buzzing phone) Spam call, ignore that!"), t("（紧盯台下同一位观众）三号灯那位嘉宾，你看着我的时候怎么这么像故人重逢？", "(locking eyes with one person) Number three in the front row, why does looking at you feel like unfinished history?")),
        s(t("热线观众找另一半？！大晚上的肯定是打错演播厅了，咱们节目收视率高夫妻都爱看！", "A caller looking for their spouse?! Must've dialled the wrong studio, married couples binge this show too!"), t("主持人先别接外线嘛，现场各位单身朋友还有什么问题想考考我的诚意？", "Host, keep that caller on hold! What else do our twenty singles want to ask me first?")),
        s(t("（朝盯了整晚的那位伸手）心动嘉宾我选你，只要约会九点前散场……因为我养生早睡！", "(reaching toward that same audience member) You're my final pick, provided dates wrap by nine... for beauty sleep!"), t("我话都说到这份上了，今晚全场二十盏灯你会为我留到最后吗？", "Cards are on the table: are you keeping your light on for me tonight, or hitting the buzzer?")),
      ),
    ],
    culprit: [
      t("介绍时下意识摩挲两次左手无名指；假装手机一响就慌忙按掉说「推销电话」。", "Rub your left ring finger twice without thinking, and frantically silence your phone as a “spam call”."),
      t("为了打掩护，反复深情盯着台下同一位观众看，让人以为你是来找前任的。", "To throw everyone off, keep staring meaningfully at the exact same person in the audience like they're your ex."),
    ],
  },

  "love-reunion-letter": {
    roles: [
      r(
        t("拿出当年管纪律的架势拍巴掌控场，捏着「信纸」念得抑扬顿挫", "Clap for order like senior year all over again, reading the letter with dramatic flair."),
        s(t("全体同学安静！时间胶囊挖出一封无名情书：「喜欢你三年，毕业那天操场等你」！", "Quiet down, class of '06! Look what came out of our time capsule: “I'll wait for you on the field”!"), t("当年的校草，全班就你抽屉情书最多，毕业那天傍晚你去没去操场？", "Old heartthrob, your locker stayed stuffed with notes back then. Were you on that field?")),
        s(t("胶囊封存前我只负责清点信封数……绝对没拆开偷看，更没拿红笔帮谁改过错别字！", "I only counted envelopes before burial... definitely didn't peek inside or fix anyone's spelling!"), t("当年的校草，散学典礼后有人看见你梳着油头在看台边晃悠，到底在等谁？", "Old heartthrob, two people spotted you pacing by the bleachers at sunset. Waiting for whom?")),
        s(t("背面居然还有一行小字！快把门口签到表拿过来，挨个比对「时间胶囊」四个字的笔锋！", "Tiny writing on the back! Bring over tonight's sign-in sheet, we're matching every stroke!"), t("学霸，你刚才签名字的时候故意写得像印刷体，是不是怕露馅？", "Top student, why did you print your name in stiff block letters at the door tonight?")),
        s(t("当年没出口的话：其实管你们这帮皮猴子三年，我比谁都舍不得毕业！信绝不是我写的！", "What I never said back then: bossing this noisy class around was the best three years! Not my letter!"), t("刚才我大声朗读情书的时候，是谁在旁边跟着傻笑装没事人的？", "When I read that confession out loud just now, who laughed way too casually?")),
      ),
      r(
        t("自恋地不停拨弄刘海整理发型，口头禅「当年魅力挡不住」", "Smooth your hair constantly with a vain grin: “Couldn't help being popular back then!”"),
        s(t("当年魅力挡不住，这封信十有八九是写给我的，就是不知道哪位女同学这么害羞！", "Couldn't help being popular back then! Ten bucks says that letter was meant for me!"), t("学霸，你高三总借口问数学题往我桌边凑，该不会是你写的吧？", "Top student, you sat behind me all grade twelve. Sure you didn't slip that in the box?")),
        s(t("毕业傍晚我是路过操场……纯粹找掉了的护腕，等没等到人跟这封信两码事！", "Okay, I walked past the field after graduation... looking for my wristband, definitely not waiting for someone else!"), t("学霸，毕业大扫除时你书桌洞里掉出三封没贴邮票的粉信封，写给谁的？", "Top student, on clean-out day three unsent pink envelopes fell out of your binder. Explain!")),
        s(t("对笔迹随便看！我当年字写得龙飞凤舞，信封背面这娟秀小字一看就比我工整！", "Check the sign-in sheet! My handwriting looks like doctors' scribbles, nothing like that neat note!"), t("文艺委员，轮到比对你的签名了，你拿手机挡住签到表那一行干嘛？", "Arts rep, we're comparing signatures. Why did your handbag just land right on your name?")),
        s(t("当年没说出口的话：其实毕业照我特意站了台阶，怕被人看出比同桌矮半寸！", "My secret from '06: I stood on tiptoe in our grad photo! Still didn't write that capsule letter!"), t("你们实话实说，二十年过去了，谁心里还装着操场没等到的那个人？", "Twenty years on, everybody: who waited on that grass till dark and never told a soul?")),
      ),
      r(
        t("一本正经推着空气眼镜掉书袋，一有人提「情书」耳根子就蹿红", "Push up invisible glasses like a professor, blushing scarlet whenever love letters come up."),
        s(t("（推眼镜脸红）从文献考证角度看，这封匿名信情感充沛，但本人当年只爱五三模拟卷！", "(pushing glasses, blushing) Purely academically speaking, passionate prose, though in high school I only loved calculus!"), t("文艺委员，全班就数你文采最浪漫，这排比句看着很像你的手笔啊？", "Arts rep, you wrote every school assembly poem. Doesn't that phrasing sound poetic?")),
        s(t("毕业那天我在图书馆还参考书！抽屉里那三份手稿……只是探讨函数对称美，一封都没送过！", "Graduation night I was returning library books! Those three drafts in my desk were... essay outlines, never sent!"), t("文艺委员，你从进包厢起按掉三个备注「老公」的电话了，他不知道你来同学会吧？", "Arts rep, you've declined three calls from “Hubby” tonight. Does he know you're at the reunion?")),
        s(t("（凑近端详背面）这横折钩的顿笔习惯，和今晚签到表上半数同学的写法高度吻合！", "(squinting at envelope) Fascinating stroke pressure on the Ts. Matches somebody on tonight's guest sheet!"), t("班长，当年所有信交到你手里封箱，你怎么一眼就认出这信封的折法？", "Class president, everyone handed their sealed letters to you. How'd you recognize that fold so fast?")),
        s(t("当年没说的话：高三每次全班抄的物理标准答案，其实第三题我也蒙错了！", "What I never admitted: in grade twelve I guessed on physics question four just like the rest of you!"), t("按概率推算，刚才谁越是被怀疑就越拿这封信开玩笑掩饰心虚？", "Statistically speaking, who's been laughing hardest at the letter just to hide old feelings?")),
      ),
      r(
        t("保持温婉甜笑细声说话，每隔几秒就心虚地低头瞄一眼静音手机", "Smile gently and speak softly, sneaking nervous glances at your silenced phone."),
        s(t("二十年一晃而过，听见这句「操场等你」，真是把大家的青春回忆全勾起来了呢。", "Twenty years flew right by, and hearing “wait on the field” brings grade twelve rushing back!"), t("班长，时间胶囊一直由你张罗保管，挖出来之前真没人动过吗？", "Class president, you kept track of that capsule for two decades. Nobody opened it early?")),
        s(t("毕业下午我在礼堂叠合唱演出服！（慌忙按掉来电）家里查岗？哪有的事，我出门前早报备过了！", "I was folding choir robes after grad! (silencing phone fast) Hide tonight from my husband? As if, he totally knows!"), t("班长，我当年放进盒里的信明明有个墨点，你怎么连谁的信改过词都一清二楚？", "Class president, how did you know what was inside everyone's sealed letters twenty years ago?")),
        s(t("比对签到表呀？我今晚拿左手涂鸦签着玩的，跟二十年前的钢笔字早不一样啦！", "Compare the sign-in sheet? People's handwriting changes plenty in twenty years anyway!"), t("当年的校草，看到背面写「如果你没来」，你怎么突然不拨刘海发呆了？", "Old heartthrob, right when we read “If you don't come,” why did your big grin vanish?")),
        s(t("当年没说的话：其实每次晚自习停电尖叫起哄，第一声都是我掐着嗓子喊的！", "My high school confession: I was the one starting the cheering every time the lights flickered!"), t("在座老同学摸着良心讲，当年毕业夜到底是谁独自在操场吹了一整晚冷风？", "Hand on heart, classmates: who sat out on those bleachers all evening waiting?")),
      ),
      r(
        t("大嗓门逢人就拍后背称兄道弟，一听见「操场」两个字立马闭嘴装哑巴", "Booming voice clapping backs heartily, going dead silent whenever “the field” comes up."),
        s(t("哈哈好久不见老同学们！一封陈年情书怕什么……（一顿）咳，写得挺带劲啊！", "Great seeing everybody! Just a little high-school crush letter... (stops short) uh, wild stuff!"), t("当年的校草，当年就你最爱耍帅招蜂引蝶，快招了是不是写给你的？", "Old heartthrob, half the bleachers used to cheer your name. Did you break somebody's heart?")),
        s(t("毕业那晚我去器材室锁篮球了！草坪边吹过来的信纸……我可没捡起来看，更没往垃圾桶塞！", "I was locking up basketballs! Any stray letter blowing across the grass... I definitely didn't read and bin it!"), t("当年的校草，那天太阳落山时我看你在球门底下对着小镜子梳头，等谁呢？", "Old heartthrob, I saw you combing your hair by the goalpost at dusk that day. Who stood you up?")),
        s(t("对笔迹算我一个！我从小写字像螃蟹爬，签到表上最歪最重那行就是我！", "Check my signature anytime! My writing still looks like playbook X's and O's!"), t("学霸，你高三练过三种字体写草稿，背面这行小字你瞧着眼熟不？", "Top student, didn't you have three folders of practice love notes in senior year?")),
        s(t("当年没说的话：高二运动会接力赛掉棒，其实是我手心出汗滑脱的！情书真不是我写的！", "What I never said: dropping the relay baton in grade eleven was sweaty palms, not bad shoes!"), t("你们看刚才念背面那句小字时，谁的眼圈一下红了还在硬撑着笑？", "Did anyone else catch whose eyes went glassy while pretending to laugh off that note?")),
      ),
      r(
        t("端着保温杯慢悠悠踱步像还在讲台巡堂，笑眯眯看透一切却只说半句", "Stroll slowly cradling an imaginary thermos like a homeroom pro, smiling knowingly."),
        s(t("你们这群孩子呀，二十年了还这么闹腾，当年的青涩心事我可都记在心里呢。", "Twenty years later and you kids still turn everything into an uproar. Ah, young hearts!"), t("班长，当年埋铁盒时你磨蹭到最后一个才交信，在树底下涂改什么呢？", "Class president, before we buried that tin box, why were you lingering behind the oak tree with white-out?")),
        s(t("铁盒当年是我亲手铲土埋进花坛的！顺手塞进去那封……只是班级名册，绝不是我私人的信！", "I buried that tin under the flagpole myself! That extra envelope I tucked in was... a class list, not my own letter!"), t("体育委员，毕业典礼散场后我在走廊望见你在操场边捡起张信纸看完就扔，怎么回事？", "Sports captain, from my classroom window after grad, didn't I see you read a dropped note on the turf and toss it?")),
        s(t("二十年光阴改得了容貌，改不了提笔起锋的习惯，签到表一比便知分晓。", "Faces age over twenty winters, class, yet penmanship habits stay remarkably loyal!"), t("文艺委员，你平时写黑板报最爱在句尾画个小钩，跟这封信背面像不像？", "Arts rep, you chalked every classroom banner for three years. Recognize those neat little loops?")),
        s(t("当年没说的话：其实你们晚自习传的每张闲话纸条，我站在后门玻璃窗全看清了！", "My confession after twenty years: from the back-door window, I saw every note you kids passed in study hall!"), t("好了下课铃响前，写信在操场苦等一晚的那位同学，还不给自己一个交代吗？", "Before I dismiss class tonight: which of my students waited on that field all evening?")),
      ),
    ],
    culprit: [
      t("每当有人念出信里的句子，你就跟着哈哈干笑：「写得太肉麻了，当年谁这么纯情啊！」", "Whenever anyone reads a line from the letter, laugh along breezily: “Oh man, peak teenage drama!”"),
      t("比对签到表笔迹时，你装作毫不在意地歪着拿笔，顺势调侃身边人的签名。", "When everyone compares signatures, hold the pen at an odd angle and tease whoever's beside you."),
    ],
  },

  "cn-family-chat-photo": {
    roles: [
      r(
        t("举着手机像主持大会，每句话都以「我跟你们说」开头", "Hold your phone high like a chairperson, opening every line with “Let me tell you...”"),
        s(t("我跟你们说，家族群我管了八年，昨晚谁发老照片还敢撤回！", "Let me tell you, eight years running this family chat and nobody's ever deleted a photo!"), t("表哥，奶奶的微信是你刚教会的，是不是你手滑发上去的？", "Cousin Wei, you just set up Grandma's app. Did your thumb slip in the chat?")),
        s(t("我跟你们说，昨晚八点我在核对菜单……新手机是攒钱买的，绝没把三层蛋糕改两层！", "Let me tell you, at eight I was confirming the menu... my shiny new phone came from savings, didn't shrink Grandpa's cake!"), t("表哥，昨晚八点群里连发五个红包，奶奶一个没摸着怎么全进你兜了？", "Cousin Wei, five red packets dropped in the chat at eight. How come every cent landed in your account?")),
        s(t("照片上居然不是奶奶？！我跟你们说，难怪看着像老电影女明星！", "That photo isn't even Grandma?! Let me tell you, she looks like a 1960s movie star!"), t("表哥，你成天翻家里老相册扫电子版，认得出这位是谁吗？", "Cousin Wei, you digitized half the family albums. Who is that woman?")),
        s(t("祝爷爷八十福如东海！这个家多亏我精打细算张罗寿宴！", "Happy eightieth, Grandpa! Good thing I keep this whole banquet running on budget!"), t("刚才听说照片来自旧相册时，是谁心虚得直捂手机充电口的？", "Who flinched the second we mentioned flipping through the old photo album?")),
      ),
      r(
        t("语速飞快装数码专家，谁一追问就低头猛划手机屏幕", "Talk fast like the family tech guru, scrolling furiously whenever questioned."),
        s(t("按理说两分钟内撤回不留痕迹的……咳，我教奶奶的时候好像教得太细了！", "Deleted messages vanish in two minutes... guess I taught Grandma the app a little too well!"), t("大姑，你是群主权限最大，该不会是你发早安图选错相册了吧？", "Auntie Lin, you post good-morning flowers daily. Sure you didn't tap the wrong album?")),
        s(t("昨晚八点我在测试群功能！（低头猛划屏幕）点开红包只是……帮奶奶验真伪，绝没私吞！", "At eight I was testing network speed! (scrolling fast) Tapping those red packets was... security testing for Grandma!"), t("大姑，寿宴订金单明明写着三层大寿桃蛋糕，怎么刚送来缩成两层了，你新手机哪来的钱？", "Auntie Lin, the receipt said three-tier cake, so why did two tiers arrive right with your brand-new phone?")),
        s(t("不是奶奶？！完了完了，那配文写「猜猜是谁的初恋」岂不是把爷爷卖了！", "Not Grandma?! Uh-oh, then captioning it “Guess whose first love” puts Grandpa on thin ice!"), t("你们猜，会不会是爷爷当年文工团合影里裁下来的老同学？", "Wait, could that be someone cropped out of Grandpa's old factory choir photo?")),
        s(t("祝爷爷松鹤延年，手速永远快过年轻人！我可最孝顺了！", "Happy eightieth, Grandpa, sharpest eyes in Richmond! Nobody's more devoted than me!"), t("说实话，昨晚到底是谁一边翻老相册准备寿宴游戏一边手抖点发送的？", "Own up: who was prepping a birthday guessing game and hit send a day early?")),
      ),
      r(
        t("抱紧小作业本到处记笔记，两眼放光追着大人十万个为什么", "Clutch a school notebook, scribble nonstop, and ask wide-eyed questions."),
        s(t("等一下，初恋大瓜！快讲清楚照片是谁发的，我要写进家族史作业！", "Hold on, a secret first love?! Tell me everything, this is gold for my family-history project!"), t("大姑，你每天第一个在群里打卡，昨晚八点真没看见是谁的头像？", "Auntie Lin, your eyes never leave that chat. Whose name popped up before it vanished?")),
        s(t("昨晚八点我在写家族史作业！（捂紧本子）字字考证……绝没瞎编爷爷是武林高手！", "At eight I was writing my history project! (hugging notebook) Pure facts... definitely didn't invent Grandpa knowing kung fu!"), t("表哥，你说帮奶奶抢手气最佳，怎么你自己微信零钱刚提现了两百块？", "Cousin Wei, if you grab red packets for Grandma, why did your own wallet just go up fifty bucks?")),
        s(t("哇，照片不是奶奶！难道是当年跟爷爷切磋武功的神秘女侠？！", "Not Grandma?! Maybe she was Grandpa's legendary martial-arts rival!"), t("大姑，你见多识广，快猜猜照片背面有没有写名字？", "Auntie Lin, look closely at her collar. Does she look like anyone from Grandpa's hometown?")),
        s(t("祝爷爷八十大寿青春不老！我的满分家族作业全靠爷爷镇场子！", "Happy eightieth, Grandpa! Best hero in my whole grade-five presentation!"), t("别装了，刚才是谁嘴硬说手机整晚都在卧室充电的？", "Come clean: who swore up and down their phone was on the charger all evening?")),
      ),
    ],
    culprit: [
      t("拍着胸口一口咬定：「昨晚八点我手机一直在里屋充电，碰都没碰过！」", "Insist right away: “My phone was plugged in charging in the other room all evening!”"),
      t("奶奶一说照片不是她，你脱口惊呼：「不可能，明明是从咱家旧相册翻出来的！」说完急忙捂嘴。", "When Grandma says it isn't her, blurt out: “Wait, it was right in our old album!” then clap a hand over your mouth."),
    ],
  },

  "cn-singles-day-parcels": {
    roles: [
      r(
        t("架着空气老花镜逐字念快递单，边念边拿小本记账，越念越吹胡子", "Peer over imaginary reading glasses, read labels aloud into a ledger, getting crosser."),
        s(t("双十一足足十七个大纸箱，收件人全写妈妈，今天不查清谁也别吃饭！", "Seventeen Singles' Day parcels at the door, all addressed to Mom! Nobody eats till this balances!"), t("妈妈，账号绑的是你的名字，你真敢发誓一个都没买？", "Mom, every shipping label has your name on it. Swear you didn't order one?")),
        s(t("这箱拆开是十盒面膜，老头子我脸皮厚用不着！阳台拖把后面……咳，那是旧竹竿，谁也别碰！", "Ten boxes of face masks, hardly mine! And behind the balcony mop is... an old broomstick, stay off the balcony!"), t("女儿，这盒游戏手柄收货电话尾号怎么跟你的校园卡一模一样？", "Daughter, why does this parcel's backup number match your university phone?")),
        s(t("门外又来一个货到付款的巨型木箱？！我的私房账本里可没这笔预算！", "Another giant crate outside, cash on delivery?! Not one cent from my household budget!"), t("妈妈，快递员说这大箱子重八十斤，你脸色怎么突然变了？", "Mom, the courier says this crate weighs eighty pounds. Why'd you suddenly gasp?")),
        s(t("我立字据：明年双十一谁再乱剁手，连钓鱼……连喝茶的零花钱一并停发！", "In ink: next Singles' Day I'm buying zero, not even fishing... uh, tea leaves!"), t("你们摸着良心说，刚才谁一边拆箱子一边嚷嚷凑满减是在帮家里省钱的？", "Hands on hearts: who claimed stacking coupons on fifteen boxes saved this family money?")),
      ),
      r(
        t("头也不抬猛刷手机，一被点名就指着箱子赖「同学送的」", "Eyes glued to your phone, blaming “a gift from my classmate” whenever named."),
        s(t("别看我呀，我刚放假回温哥华，这堆快递肯定是同学寄来的生日礼！", "Don't look at me, I just got home from campus! Probably early birthday gifts from friends!"), t("爸爸，你查账查得这么凶，昨天阳台上那个细长纸筒是谁签收的？", "Dad, Mr. Budget Police, what was that six-foot tube delivered to the balcony yesterday?")),
        s(t("这箱拆出来是羊毛护膝，显然不是我的！至于妈妈账号里的半价记录……肯定是系统乱推的！", "Thermal knee warmers, definitely not my style! And any half-price console alert on Mom's app is... spam!"), t("爸爸，拖把后面露出一截碳纤维轮子，那根天价钓鱼竿花了多少私房钱？", "Dad, why is a shiny carbon-fibre fishing reel peeking out behind the mop?")),
        s(t("货到付款要好几百块？！我一个穷大学生卡里就剩买奶茶的钱，谁买谁付！", "Cash on delivery?! I'm a broke student living on instant noodles, don't look at my wallet!"), t("妈妈，箱子侧面印着「豪华全身揉捏」，这该不会是你的神秘大奖吧？", "Mom, the side of the crate says Deluxe Shiatsu. Sure you didn't order a treat?")),
        s(t("我对天发誓，明年双十一把购物软件全卸载，再买一件我就包揽全家洗碗！", "Cross my heart, next November I'm deleting every shopping app and touching grass!"), t("说真的，十七个箱子里凑满减凑得最疯的那十五单到底是谁下的？", "Seriously though, who went on a fifteen-parcel coupon rampage at two a.m.?")),
      ),
      r(
        t("每拆一个箱子就长叹一口气，满脸委屈反复念叨「我连软件都不会用」", "Let out a dramatic sigh at every box, insisting “I barely know where the buy button is!”"),
        s(t("冤枉啊！（长叹一口气）我连购物车在哪都摸不清，这十七个箱子我一个都没买！", "Total frame-up! (heavy sigh) I barely know how to use that app, I bought zero parcels!"), t("女儿，上礼拜就你拿我手机说帮我清缓存，是不是你顺手绑了快捷支付？", "Daughter, didn't you borrow my phone last week to “clear storage” for twenty minutes?")),
        s(t("拆开是三瓶宠物香波，咱家连狗都没有！就算待会儿来个大件……那也肯定是商场抽奖白送的！", "Dog shampoo, and we don't even own a dog! Even if one big box shows up... maybe I won a store raffle!"), t("女儿，我账号订单回收站里那台半价游戏机，也是你同学送的？", "Daughter, how did a half-price game console end up in my deleted orders folder?")),
        s(t("货到付款？！（倒吸一口凉气）不对呀，抽奖中……咳，骗子快递肯定送错门牌号了，拒收！", "Cash on delivery?! (sharp gasp) Wait, raffle prizes... uh, scam couriers must have the wrong house!"), t("爸爸，你不是藏了买装备的小金库吗，要不你先垫上把快递打发走？", "Dad, want to dip into your secret balcony tackle fund to pay the courier?")),
        s(t("我发誓明年双十一绝不碰手机一下，连免费抽奖转盘我都不点！", "Next year I swear I won't tap a single sale banner, not even a free lucky spin!"), t("把那一个大件刨出去，剩下十五个日用品凑单包到底是谁的杰作？", "Set the big crate aside: who stacked fifteen random household deals on my account?")),
      ),
      r(
        t("围着快递堆转圈偷瞄，手痒想拆又不敢拆，眼神到处乱飘", "Circle the boxes curiously, itching to peek inside while dodging eye contact."),
        s(t("哎呀堆得跟小山似的……左上角那个亮晶晶的扁鞋盒是谁买的呀？", "My goodness, a mountain of cardboard... whose is that shiny shoebox on top?"), t("爸爸，你把老花镜擦亮瞧瞧，别把好心办年货的人冤枉了！", "Dad, check the labels twice before you scold the whole living room!")),
        s(t("这箱是厨房洗碗布，挺实用嘛！我这把老骨头省吃俭用……绝没用儿媳妇账号买亮片舞鞋！", "Kitchen sponges, very sensible! At my age I save every loonie... definitely didn't order sparkly dance shoes!"), t("妈妈，客厅角落你昨天特意腾出一大块空地，是不是早盼着什么大件进门？", "Mom, why did you measure an armchair-sized space by the TV with a tape measure yesterday?")),
        s(t("货到付款的大箱子？那肯定不是装鞋的小盒……咳，谁点的谁赶紧去门口刷卡！", "A giant cash-on-delivery crate? Good thing shoes come in tiny boxes... uh, somebody pay the man!"), t("女儿，你平时最懂网购退货规矩，当场拒收扣不扣运费呀？", "Daughter, you know all the online tricks. Can we send it back without paying shipping?")),
        s(t("奶奶跟你们一块儿保证，明年绝不跟孙女学网购，一分钱都不花！", "Grandma promises too: next year zero online shopping, I'll stick to window-shopping!"), t("来，刚才谁小声嘀咕「买得越多省得越多」的，站出来认领这十五个箱子！", "Now then, who just muttered “the more you buy, the more you save”? Step right up!")),
      ),
    ],
    culprit: [
      t("振振有词地拍着纸箱算账：「凑满三百减五十，这明明是在帮全家省大钱！」", "Pat the stack self-righteously: “Stacking those coupons saved this family a fortune, thank whoever did it!”"),
      t("货到付款的箱子一到，赶紧摇头撇清：「我的单全免运费付清了，这箱绝不是我的！」", "When the cash-on-delivery box arrives, blurt out: “Not mine, my orders all had free prepaid shipping!”"),
    ],
  },

  "cn-square-dance-speaker": {
    roles: [
      r(
        t("腰板笔直大嗓门，右手不停在空中打「五六七八」的拍子", "Stand ramrod straight with a booming voice, clapping out “Five, six, seven, eight!”"),
        s(t("五、六、七、八，停！苦练三个月的参赛曲，怎么放出来变成《两只老虎》了！", "Five, six, seven, eight, freeze! Three months of rehearsal and my speaker blasts Old MacDonald?!"), t("楼上的小伙子，就你天天嫌咱们音乐响，刚才是不是你溜过来换了U盘？", "Young guy upstairs, you complain about our music nightly. Did you mess with my speaker?")),
        s(t("十分钟前我在树后压腿！（捂紧运动包）包里那条红绸带是……擦汗巾，绝不是隔壁小区队服！", "Ten minutes ago I was stretching! (clutching bag) That extra red sash in my bag is... a towel, not the rival team's uniform!"), t("退休的数学老师，你平时踩点一秒不差，今天怎么一直低头盯着自己鞋带瞧？", "Maths teacher, you have the sharpest rhythm here, so why are you staring nervously at your shoelaces?")),
        s(t("怎么又自动切成情歌了？！五六七八别停，队形跟上，边跳边把内鬼揪出来！", "Now it switched to a love ballad?! Five, six, seven, eight, keep dancing while we talk!"), t("物业经理，比赛横幅都歪了你还傻乐，刚才在音响桌边鬼鬼祟祟干嘛呢？", "Building manager, stop grinning like a notice board! Were you fiddling with the audio table?")),
        s(t("我带队十年没输过，就算跳儿歌我也要拿第一，怎会毁自己的招牌！", "Ten years undefeated on this plaza! I want that trophy more than anyone alive!"), t("刚才谁脱口说「蓝牙音箱谁都能连」替自己打掩护的，站出来！", "Who jumped in way too fast saying “anyone's Bluetooth could connect”? Step forward!")),
      ),
      r(
        t("慢条斯理推着空气眼镜，每句话都要报出精确步数和角度", "Calm and exact, calculating steps, distances, and angles in every single sentence."),
        s(t("我站第三排右数第二个点，距离音箱整整十二步半，物理上绝无接触可能。", "From row three to that speaker is twelve point five paces. Mathematically impossible for me!"), t("物业经理，开场前十分钟就你在设备桌三米半径内转悠，碰没碰开关？", "Building manager, you stood within a two-metre radius of that speaker. Explain!")),
        s(t("刚才十分钟我在原地默算队形夹角……右腿微曲纯属热身，膝盖好得很，绝不会半路系鞋带！", "I was calculating formation angles... flexing my knee is warm-up science, zero plans to fake a loose shoelace!"), t("领队张阿姨，我刚算参赛表人数，隔壁小区报名单上怎么有个重名的张队长？", "Auntie Zhang, statistically speaking, why is your exact name on the next plaza's roster too?")),
        s(t("（踩着四拍慢摇）这首情歌每分钟七十六拍，比原曲慢百分之二十，不过下蹲动作倒省力了！", "(swaying on beat) Seventy-six beats per minute. Twenty percent slower, much gentler on the joints!"), t("楼上的小伙子，你嘴上说下来扔垃圾，两手空空连垃圾袋都没带？", "Young guy upstairs, if you came down to toss trash, where's the garbage bag?")),
        s(t("为了算出这套最优对称队形我画了八张坐标图，我比谁都盼着夺冠！", "I drafted eight geometry charts for this formation. Nobody wants first place more than me!"), t("按蓝牙有效距离十米推算，刚才掏手机点错歌的人就在咱们中间，是谁？", "Bluetooth range is ten metres max. Whose phone paired with that speaker by mistake?")),
      ),
      r(
        t("满脸堆着标准假笑频频看表，张口闭口像宣读物业通知", "Beam stiffly, check your watch nonstop, and speak like a printed building notice."),
        s(t("各位尊敬的业主请注意，比赛秩序井然，儿歌纯属赛前暖场小插曲！", "Attention valued residents, stay harmonious! Consider the nursery rhyme a cheerful warm-up!"), t("领队张阿姨，音箱归您私人保管，是不是昨晚在家里让小孙子拷错歌了？", "Auntie Zhang, it's your personal speaker. Did a grandkid load cartoons onto it at home?")),
        s(t("刚才十分钟我在主席台核对流程！至于免一年停车费的彩头……咳，内部激励口号，别找财务核实！", "I was confirming the schedule! And that rumour about a year of free parking for winners... unofficial pep talk, don't ask head office!"), t("楼上的小伙子，上个月二十号监控拍到有人半夜摸音箱旋钮，背影怎么那么像你？", "Young guy upstairs, last month someone snuck over and turned the volume knob down. Look familiar?")),
        s(t("（僵硬跟着扭两步）各位业主请继续微笑起舞！放情歌更显咱们和谐社区邻里情嘛！", "(doing stiff dance steps) Keep smiling and swaying, residents! Love songs build community spirit!"), t("退休的数学老师，一跳到高难度大下蹲你怎么立马弯腰摸鞋带去了？", "Maths teacher, right on the big squat beat, why did you suddenly duck down to tie your shoe?")),
        s(t("本场大赛关系我年底物业评优奖杯，谁砸场子就是砸我的年终奖！", "My annual property-management bonus rides on a smooth show. I need a clean win!"), t("大家看手机蓝牙列表，刚才谁悄悄把「已连接广场音箱」断开的？", "Check your phone screens: who just frantically clicked disconnect on Plaza Speaker?")),
      ),
      r(
        t("困得连连打哈欠，语气有点冲，一被盯着看就心虚缩脖子", "Yawn nonstop with a grumpy edge, shrinking back guiltily whenever people stare."),
        s(t("（打个大哈欠）我刚下夜班下来扔个快递盒，放儿歌关我什么事，都盯我干嘛！", "(huge yawn) I just came downstairs for fresh air! Why does everyone stare at me first?!"), t("退休的数学老师，刚才我在单元门就见你围着音箱绕圈数步子，干啥呢？", "Maths teacher, from the lobby door I saw you pacing circles around that speaker. Why?")),
        s(t("十分钟前我在便利店买冰美式！音箱背面音量键在哪我都不知道……呃，我怎么知道在背面！", "I was grabbing iced coffee! I don't even know the volume knob is on the back... wait, lucky guess!"), t("物业经理，我刚听前排大妈议论冠军免一年车位费，物业章你盖得下来吗？", "Building manager, people say you promised the panel free resident parking. Since when can you sign that?")),
        s(t("（打着哈欠被迫晃肩膀）放慢情歌不挺好嘛，起码震得我家窗户玻璃不嗡嗡响了！", "(swaying sleepily) Honestly, this quiet slow ballad is the best thing that speaker's played all summer!"), t("领队张阿姨，隔壁小区的领队刚才冲你比了个胜利手势，你们俩串通好了？", "Auntie Zhang, why did the rival plaza captain just wink and flash you a thumbs-up?")),
        s(t("你们赶紧顺顺利利比完拿冠军收摊，我今晚能睡个整觉比中彩票都强！", "Nobody wants you winning faster than me so this plaza goes quiet by nine!"), t("老实招了吧，刚才是谁偷连音箱想练舞，结果手滑点进儿歌文件夹的？", "Spill it: who connected their phone to practise and fat-fingered a kids' track?")),
      ),
      r(
        t("眼睛死盯外卖接单屏幕，两条腿却不受控制地精准踩着舞步", "Stare at your delivery app while both feet unconsciously nail every dance beat."),
        s(t("各位阿姨别看我，我在这儿等奶茶单呢……哎这拍子不对，第三拍该往左迈！", "Just waiting on a bubble tea pickup, folks... wait, beat three steps left, not right!"), t("楼上的小伙子，刚才我停电动车时见你站在音箱两步远发呆，干嘛呢？", "Young guy upstairs, when I parked my e-bike you were two feet from that speaker!")),
        s(t("十分钟前我在取餐口等麻辣烫！（脚尖精准点地）腿自己动是因为天冷跺脚，我可不会跳整支舞！", "I was waiting on spicy noodles! (feet tapping crisp rhythm) Just stamping my feet to stay warm, I don't know your routine!"), t("领队张阿姨，我刚送单去隔壁小区广场，宣传板主力队员照片怎么也是你？", "Auntie Zhang, I just delivered to the next block's plaza. Why is your photo on their team banner too?")),
        s(t("（熟练跟上转身动作）情歌也能跳！左手画圈右手推掌，这套云手接得丝滑吧！", "(spinning smoothly on beat) Hey, this love song works! Wave left, push right, fits our choreography!"), t("退休的数学老师，这拍该深蹲了，你鞋带系了三遍还没系好啊？", "Maths teacher, third time tying that spotless shoelace right on the squat beat?")),
        s(t("我天天站树底下偷师三个月，你们队要是不拿第一我都替大家不服气！", "After watching every night for three months, I'm practically your unofficial sixth dancer!"), t("刚才情歌一响，是谁吓得手忙脚乱往兜里塞手机的？", "Right when that love song started, who shoved their phone deep into their pocket?")),
      ),
      r(
        t("端着打分板正襟危坐，下笔极重，每次开口先清嗓子端架子", "Sit stiffly pressing hard on your clipboard, clearing your throat with grand authority."),
        s(t("（重重画勾）本裁判只看整齐度与艺术表现力！不过开场放儿歌……着实罕见呐！", "(pressing pen hard) I score technique, not drama! Though opening with a nursery rhyme is... bold!"), t("领队张阿姨，赛前三天你还放话稳拿第一，今天是准备改走童趣路线了？", "Auntie Zhang, after bragging all month, is toddler pop your secret new choreography?")),
        s(t("前十分钟本裁判一直在席位校对评分细则！（压住嘴角）老对手出岔子我心痛还来不及，绝没幸灾乐祸！", "I stayed seated reviewing score sheets! (hiding a grin) Seeing an old rival stumble pains me deeply, zero glee here!"), t("外卖小哥，你说你不懂跳舞，怎么连张阿姨队里最难的十字步都踩得比她准？", "Delivery rider, for someone just waiting on orders, how'd you nail the spin cleaner than row one?")),
        s(t("（板着脸脚尖打拍子）临危不乱跟着情歌变队形，倒有几分当年区汇演的风范！", "(tapping foot sternly) Adapting mid-song without breaking lines. Not bad, I'll give you half a point!"), t("物业经理，你刚才凑我耳边承诺冠军免一年停车费，物业公章批了吗？", "Building manager, that free-parking prize you whispered to me earlier: did your boss actually approve it?")),
        s(t("只有你们跳出最高水平堂堂正正分高下，本裁判这张满分票才给得服气！", "A judge wants a fierce contest won fair and square, not decided by a rogue speaker!"), t("音乐停了，刚才谁用手机误连蓝牙闹了乌龙，自己主动举手扣一分！", "Music's off: whoever paired their phone by mistake, raise your hand right now!")),
      ),
    ],
    culprit: [
      t("摊手把责任往蓝牙上推：「广场音箱蓝牙又不设密码，路过谁手机连不上啊！」", "Wave it off right away: “That speaker has open Bluetooth. Literally anyone's phone could pair!”"),
      t("情歌突然自己响起时，下意识低头猛按口袋里的手机音量键想关掉。", "When the love song comes on by itself, reflexively mash your pocket trying to mute your phone."),
    ],
  },

  "ca-cottage-canoe": {
    roles: [
      r(
        t("语速缓慢满脸伤感，不管说什么每句话都得提一次「我爷爷」", "Slow and sentimental, working “my grandfather” into every single sentence."),
        s(t("码头上只剩半截断绳！这条红独木舟，我爷爷传了整整四十年啊！", "Nothing on the dock but half a rope! My grandfather paddled that red canoe for forty years!"), t("女婿，昨晚睡前就你自告奋勇说去码头检查缆绳，你系死结了吗？", "Son-in-law, didn't you volunteer to check the dock lines last night like a big outdoorsman?")),
        s(t("早上六点我在露台擦栏杆！我爷爷最爱干净，对岸人家的烧烤架我昨晚绝没偷借烤糊！", "At six I was sweeping the deck! My grandfather loved tidy porches, definitely didn't borrow or scorch any grill across the bay!"), t("十几岁的女儿，你说小木屋没网睡大觉，今早码头尽头怎么落着你的粉色发圈？", "Daughter, if you slept till nine, how did your pink scrunchie end up at the far tip of the dock?")),
        s(t("独木舟漂在湖心还坐着只大浣熊？！我爷爷要是看见，非心疼坏了不可！", "Floating mid-lake with a raccoon aboard?! My grandfather's canoe is being captained by wildlife!"), t("女婿，你刚才不是吹牛说泳技一流吗，游两百米拖回来交给你了！", "Son-in-law, since you bragged about varsity swimming, want to dive in and tow it back?")),
        s(t("这间小木屋是我爷爷留下的根，下个长周末当然还得我烤汉堡招待全家人！", "It's my grandfather's cottage, and somebody has to host Victoria Day burgers next month!"), t("老实交代，刚才是谁一口咬定昨晚刮大风把船吹跑的？昨晚湖面平得像镜子！", "Wait a second: who blamed “crazy wind last night” when the lake was dead calm?!")),
      ),
      r(
        t("嘴上抢着喊「包在我身上」，脚底下只要一靠近水边就往后退两步", "Volunteer eagerly saying “Leave it to me!” while backing two steps away from the water."),
        s(t("爸您别急，找船这事包在我身上！我水里来浪里去……站在岸上望得更远！", "Don't worry, Dad, leave it to me! I'm practically part otter... though visibility's better up here!"), t("十几岁的女儿，半夜十二点我听见纱门响了一声，是不是你摸黑出去了？", "Teenager, I heard the screen door creak at midnight. Sneaking down to the water?")),
        s(t("早上六点我在屋里做俯卧撑热身！不往码头走纯属……怕露水滑鞋，我自由泳快得像飞鱼！", "At six I was doing push-ups indoors! Staying off the dock is just... slippery-plank safety, I swim like a torpedo!"), t("爸爸，您手指头上怎么全是黑木炭灰，对岸人家借您的烧烤架昨晚着火了吧？", "Dad, why are your knuckles covered in soot? Did you torch that borrowed barbecue last night?")),
        s(t("游过去抓浣熊？包在我身上……哎呀我突然小腿抽筋，下水太危险，拿长树枝勾吧！", "Swim out past a raccoon? Leave it to me... ouch, sudden calf cramp, doctor says no cold lakes!"), t("十几岁的女儿，你暑假不是刚考完救生员章吗，要不你下水露一手？", "Daughter, didn't you pass bronze medallion at Kits Pool? Hop right in!")),
        s(t("下个长周末我负责劈柴洗碗包揽全部陆地体力活，绝对是模范好女婿！", "Invite me back Labour Day and I'll chop every log on dry land, guaranteed!"), t("你们看清楚，刚才谁起得比太阳还早、鞋底还沾着清晨湿泥巴的？", "Check everyone's sneakers: whose soles are soaked with dawn dock dew?")),
      ),
      r(
        t("翻着大白眼把手机高高举过头顶找信号，一被问就拉长音说「我在睡觉」", "Roll your eyes, hold your phone high for signal, and drawl “I was literally asleep.”"),
        s(t("（翻白眼举高手机）我在睡觉好吗！这荒山野岭一格网都没有，谁稀罕碰破木船！", "(rolling eyes, holding phone up) I was literally asleep! Zero Wi-Fi out here, why would I touch a canoe?!"), t("爸爸，这条船平时除了您谁都不许碰，不会是您自己忘了拴绳子吧？", "Dad, nobody's allowed near that boat without a lecture. Sure you tied it up?")),
        s(t("六点钟我当然蒙头大睡！昨晚去码头尽头只是……吹风看星星，绝对没偷连一格信号跟男朋友视频！", "Dead asleep at six! Going to the tip of the dock at midnight was... stargazing, definitely not video-calling my boyfriend!"), t("女婿，你说你游泳像飞鱼，昨天水深才到膝盖你怎么死活要穿两件救生衣？", "Brother-in-law, if you swim like a pro, why did you wear a life vest in ankle-deep water yesterday?")),
        s(t("让我游去跟野生浣熊抢船？！（猛翻白眼）湖水冰得刺骨，我头发刚吹好绝不下水！", "Swim out to wrestle a lake bandit?! (massive eye-roll) That water's freezing and I just washed my hair!"), t("爸爸，那是您爷爷传下来的宝贝船，当家主的您怎么不亲自游过去救驾？", "Dad, it's your beloved family heirloom. Aren't you diving right in?")),
        s(t("下个长周末必须带我来，全家就我知道码头哪块木板能搜出一格热点信号！", "You need me next long weekend: I'm the only one who found where one bar of LTE lives!"), t("说真的，今早五点天没亮谁偷偷划船出去看日出没拴紧绳子的？", "For real though, who paddled out for a sunrise selfie and tied a granny knot?")),
      ),
      r(
        t("笑得格外热情爽朗，一边寒暄套近乎一边老往湖中心瞟", "Smile warmly like the friendliest cottager alive while your eyes keep drifting to the lake."),
        s(t("早啊老邻居！听说传家红独木舟漂没了？真可惜，万一找不着我那收购价还算数！", "Morning, folks! Heard the classic red canoe vanished. Shame, though my cash offer still stands!"), t("爸爸，昨晚十一点你家露台冒了好大一股黑烟，是在练夜间信号火吗？", "Dad, what was that giant cloud of black smoke billowing off your deck at eleven last night?")),
        s(t("早上六点我在自家码头喂狗呢！（往身后挡了挡）你们码头少件橙色救生衣？我家金毛绝没游过来叼走！", "At six I was pouring coffee on my porch! (stepping sideways) Missing a life jacket? My golden retriever definitely didn't swipe it!"), t("十几岁的女儿，昨晚半夜十二点半码头尽头亮着手机光甜笑叫宝贝的，是你吧？", "Teenager, whose giggling voice echoed clear across the lake from the dock at twelve-thirty?")),
        s(t("哈哈哈浣熊替你们试航呢！湖水才十度，我这老腰游不动，借你们一副望远镜慢慢看！", "Ha, raccoon captain at the helm! Water's ten degrees, count me out of the swim relay!"), t("女婿，全湖岸就你穿了一身专业速干泳裤，怎么往树林里头躲呀？", "Son-in-law, you're wearing pro swim trunks right now. Why are you backing into the pines?")),
        s(t("下个长周末来我家甲板吃烤鱼，只要别用我那个被烤黑一块的炉子就行！", "Come over next long weekend for blueberry pancakes, provided Dad stays ten feet from my grill!"), t("大伙儿想想，今早日出时分湖面上那道桨声，到底是谁划出去的？", "Think about it: who was awake at sunrise with a paddle in their hands?")),
      ),
    ],
    culprit: [
      t("指着树梢一脸笃定地甩锅：「昨晚湖上妖风那么大，肯定是风把绳扣吹松刮跑的！」", "Blame the weather right away: “The wind was howling off the lake last night, it blew right loose!”"),
      t("一商量谁下水救船就拼命推脱：「早上湖面太冷了，再说浣熊凶得很，谁去谁倒霉！」", "Scramble out of swimming first: “Dawn lake water is way too freezing, and raccoons bite!”"),
    ],
  },

  "ca-hockey-pool": {
    roles: [
      r(
        t("满脸职业笑容心里直发毛，不停拍桌子喊「咱们是一个团队」", "Beam nervously, patting the table nonstop while repeating “We're one big team here!”"),
        s(t("咱们是一个团队！季后赛每人二十块的竞猜表，怎么一夜之间有人全猜中了！", "We're one big team here! Twenty bucks each in the playoff pool, and suddenly someone's sheet is perfect?!"), t("实习生，上礼拜你还问冰球有几个加时赛，今天怎么连比分都全中？", "Intern, Friday you asked how many innings hockey has. How is your bracket flawless?!")),
        s(t("我选温哥华加人队纯靠三十年老球迷直觉！（按紧抽屉）奖金信封锁得好好的，绝没先借二十买拿铁！", "I picked the Canucks on thirty years of fan instinct! (guarding drawer) And the cash pot is untouched, zero coffee loans!"), t("实习生，你押埃德蒙顿七场全胜，那你说说他们队长穿几号球衣？", "Intern, you picked Edmonton in seven. Name literally one player on their roster!")),
        s(t("（拉开抽屉脸色煞白）信封怎么彻底空了？！咱们是一个团队……里头本来应该还剩好几百呢！", "(opening drawer, going pale) The pot envelope is completely empty?! Wait, most of the twenties were still in there!"), t("实习生，昨天下午我出去开会那半小时，就你在我办公室门口晃悠吧？", "Intern, when I stepped out for yesterday's meeting, weren't you lingering right by my desk?")),
        s(t("下次竞猜咱们改用电子转账锁进公用账户，我人格担保绝不经手现金！", "Next playoffs we use a locked e-Transfer account, nobody touches physical twenties!"), t("先别管信封，昨晚球赛刚吹终场哨，是谁半夜偷偷登录把预测表改了的？", "Cash aside, who logged into the shared sheet at midnight right after the buzzer?")),
      ),
      r(
        t("一脸天真地问最基础的常识，回答时却自信得像冰球解说员", "Ask totally clueless hockey questions while answering every challenge with supreme confidence."),
        s(t("冰球就是拿弯棍子在冰上追小黑饼那个对吧？全猜中难道不是基本操作吗！", "Hockey's the one where they chase the little rubber biscuit on ice, right? Easy game!"), t("经理，表格链接是您群发的，该不会是您自己改完想独吞奖金池吧？", "Manager, you emailed out the pool link. Sure you didn't rig your own bracket?")),
        s(t("球员数据全在我脑子里！选蓝色那队纯看战术阵型……绝不是哪件队服好看选哪队！", "Player stats are all in my head! Picking the blue team was... pure analytics, definitely not choosing the cutest jerseys!"), t("经理，今早您请全组喝手冲咖啡付的那张皱巴巴二十块加币，怎么看着那么眼熟？", "Manager, that crumpled twenty-dollar bill you paid the barista with this morning: look familiar?")),
        s(t("奖金信封空了？！天哪，我交的那张崭新二十块连冰球长啥样都没捂热呢！", "The cash envelope is empty?! Hey, I put a crisp green twenty in there on Tuesday!"), t("经理，刚才拉开抽屉前您干嘛先心虚说「里头本来还剩好几百」？少过钱啊？", "Manager, what did you mean just now by “most of the twenties were still in there”?!")),
        s(t("下次竞猜归前台玻璃罐保管，贴上封条大家天天盯着最公平！", "Next year put the cash in a taped mason jar at reception where everyone can see it!"), t("你们两个懂球帝老实说，刚才是谁嘴硬喊「我从第一天就是这么猜的」？", "Between the hockey fans here: who swore they picked every upset from day one?")),
      ),
      r(
        t("语速极快满口服务器术语，只要有人提问就先推一下眼镜", "Rattle off tech jargon at top speed, pushing up your glasses whenever questioned."),
        s(t("（推眼镜）从云端并发同步角度看，昨晚零点十四分确实有一条异常写入记录！", "(pushing up glasses) Speaking strictly from cloud-sync telemetry, someone edited cells at 12:14 a.m.!"), t("经理，您是文档创建者拥有最高读写权限，昨晚熬夜看加时赛了吧？", "Manager, you have owner permissions on that workbook. Up late watching overtime?")),
        s(t("我选球队全靠正态分布模型！（猛推眼镜）表格底下藏的那页工作表只是……宏测试，绝没记谁上班看直播！", "My picks run on regression math! (pushing glasses) That hidden tab at the bottom is... macro cache, not a log of who streams games at work!"), t("实习生，你连越位和打架罚几分钟都分不清，怎么可能算准加时赛绝杀？", "Intern, you thought icing meant cake frosting! How'd you nail three overtime winners?")),
        s(t("物理存储层信封竟然清零了？！（推眼镜）我只管数字表格，实体抽屉可没装传感器！", "A physical cash-layer breach?! (pushing glasses) Hey, I build spreadsheets, I don't touch desk drawers!"), t("经理，您工位垃圾桶里扔着四张咖啡店小票，加起来正好十九块八毛五吧？", "Manager, four Tim Hortons receipts on your desk add up to nineteen-eighty. Coincidence?")),
        s(t("下次奖金池直接上链智能合约自动发奖，技术部只出算法绝不碰钱！", "Next season I'm automating payouts by script so human hands never touch the pot!"), t("别扯远了，刚才谁一边吹自己最懂球一边提醒大家「表格谁都能远程改」的？", "Focus, people: who bragged about knowing hockey while reminding us anyone can edit remotely?")),
      ),
    ],
    culprit: [
      t("拍着胸脯自信吹牛：「我从第一天就是这么填的，懂球的人看一眼阵容就稳赢！」", "Puff out your chest right away: “Those were my picks from day one, I know playoff hockey!”"),
      t("顺嘴补上一句把水搅浑：「再说了，那个共享表格没设锁定，谁在家都能远程改！」", "Muddy the waters casually: “Besides, that shared sheet wasn't locked. Anyone could edit it from home!”"),
    ],
  },

  "ca-snow-day-driveway": {
    roles: [
      r(
        t("提起自家铲雪机就满脸自豪，可一问到昨晚去向就支支吾吾", "Beam with pride over your snowblower, going vague the instant last night comes up."),
        s(t("瞧这整齐的抛雪弧度，绝对是大马力铲雪机干的！谁把老夫妻车道堵成雪山了！", "Look at that high snow arc, classic twin-stage snowblower work! Who buried the corner driveway?!"), t("新搬来的爸爸，昨晚我见你在窗边盯着雪地比划半天，起大早练手了？", "New dad, your living-room light was glowing till midnight. Out testing winter gear at dawn?")),
        s(t("早上七点我拿铁锹铲自家台阶呢！至于我那台宝贝机器昨晚在哪……肯定在车库冬眠，别问借给谁了！", "At seven I was hand-shovelling my steps! And my snowblower spent all night... tucked in my garage, nobody borrowed it!"), t("业主协会主席，市里明文禁止把私家雪往马路中间推，你家门口怎么干干净净全堆路心了？", "Association chair, why is all your driveway snow pushed illegally into the middle of Maple Street?")),
        s(t("一整盘刚出炉的枫糖黄油挞？！邻里互助义不容辞，我这就回家推机器……不，拿大铲子挖！", "A whole tray of fresh homemade butter tarts?! Out of my way, neighbours, hand me a wide shovel!"), t("送快递的司机，大家都铲车道呢，你蹲在旁边雪堆里刨狗洞找什么呢？", "Delivery driver, the driveway's over here. Why are you digging frantic holes in the snowbank?")),
        s(t("张奶奶您放心，整条枫叶街十年冬天都是我义务开路，绝不会坑老邻居！", "Ma'am, ten winters I've cleared half this block for free. You know I've got your back!"), t("说实话，今早天没亮谁戴着降噪耳机推机器瞎喷一通的？", "Own up: who ran a machine before sunrise with earbuds blasting and didn't watch the chute?")),
      ),
      r(
        t("裹得像只大棕熊只露两只眼，客气得过分，句句请教加拿大过冬规矩", "Bundled in five layers, endlessly polite, asking about Canadian winter rules every turn."),
        s(t("各位邻居早安！请问在加拿大过冬，把雪喷到别人家车顶是某种传统欢迎礼吗？", "Good morning, neighbours! Forgive me, it's my first Canadian winter: is burying cars normal?!"), t("有铲雪机的邻居，整条街就数您家那台红色大机器最威风，今早发动过吗？", "Snowblower neighbour, isn't yours the only heavy-duty machine on our whole block?")),
        s(t("七点钟我在厨房给宝宝热牛奶！手机历史记录里……绝对没有连看十集「铲雪机新手教程」！", "At seven I was warming baby bottles! My YouTube history has... zero midnight “how to steer a snowblower” tutorials!"), t("有铲雪机的邻居，昨晚十点我倒垃圾见有人从您车库推走一台红机器，您不说在车库吗？", "Snowblower neighbour, if your machine stayed parked all night, why did wheel tracks leave your garage at ten?")),
        s(t("黄油挞？听说那是加拿大国宝级甜点！（卖力挥铲子）算我一份，我力气大铲最快！", "Warm butter tarts?! Folks told me those are a Canadian treasure! (shovelling fast) Put me on tart duty!"), t("业主协会主席，您边拿手机拍照边只铲一寸雪，也想分黄油挞吗？", "Association chair, does taking rules photos count as shovelling toward the butter-tart prize?")),
        s(t("老太太您好，我是六号刚搬来的新住户，以后下雪您喊一嗓子我随叫随到！", "Hello up there, ma'am! New dad from number six, happy to salt your steps all winter!"), t("刚才谁一边大喘气一边坚称自己一早上只摸过手动雪铲的？", "Wait: who insisted way too fast that they've only used a hand shovel all morning?")),
      ),
      r(
        t("火急火燎隔两秒看一次手表，说话时眼珠子直往路边厚雪堆里钻", "Check your watch every two seconds in a panic, scanning every snowbank as you talk."),
        s(t("赶时间赶时间，后面还有八十个件要派！我七点整拐进街口时这雪墙已经立在这儿了！", "Clock's ticking, eighty stops left today! That wall of snow was already piled high when I pulled in at seven!"), t("业主协会主席，您每天六点半就出来巡街，没瞅见是谁喷的雪吗？", "Association chair, you patrol this sidewalk at dawn. Didn't you see who blew that pile?")),
        s(t("七点我刚停稳货车！（伸脚踢踢雪堆）我可没把昨天哪个小包裹顺手搁雪堆顶上找不着了！", "At seven I was sorting boxes in my van! (poking snowbank) Definitely not hunting for a parcel I left on a drift yesterday!"), t("新搬来的爸爸，你眼睛熬得通红，昨晚是不是一直在研究什么机器？", "New dad, your eyes are bloodshot. Were you up all night studying some kind of machine?")),
        s(t("（眼睛一亮抄起雪锹）帮老太太铲通车道顺便还能把雪堆翻个底朝天……为了黄油挞拼了！", "(grabbing a shovel eagerly) Clearing every inch of this snowpile sounds fantastic... for the butter tarts, obviously!"), t("有铲雪机的邻居，您家机器出雪口卡扣是不是松的，转歪了都不带响？", "Snowblower neighbour, doesn't the chute on your model swing sideways if you don't lock the pin?")),
        s(t("老太太您慢点走，以后您的包裹我都亲手递进门廊，绝不往雪地边乱放！", "Safe trip to the doctor, ma'am! Your parcels go straight inside your storm door from now on!"), t("趁车道快通了，刚才是谁把黑锅往市政铲雪车头上推的？", "Hold on: city plows only block the curb, so who blamed the plow for burying a whole car?!")),
      ),
      r(
        t("举着手机咔嚓拍照取证，官腔十足，开口必背「按本街冬季管理条例」", "Snap evidence photos nonstop, starting every point with “Under Maple Street Winter Guidelines...”"),
        s(t("按本街冬季管理条例，私排积雪堵塞医疗出行属严重违规，我已三角度拍照留档！", "Under Maple Street Winter Guidelines, burying a neighbour's car is a violation. Photos taken!"), t("送快递的司机，今早全街最早的轮胎印就是你的货车，你看见可疑人员没？", "Delivery driver, your van tracks were first on the street. Who was out before seven?")),
        s(t("早上七点我在自家门前合规作业！马路中间那堆雪是……天上偏着下的，绝不是我推出去等公家车铲的！", "At seven I was clearing my walk by the book! That snow mound in the street... fell sideways from the sky, I never pushed it out!"), t("送快递的司机，五号院门牌底下埋着个湿透的棕色纸盒角，是不是你昨天扔丢的件？", "Delivery driver, is that soggy cardboard corner sticking out of snowbank five one of yours?")),
        s(t("按本街冬季管理条例，邻里甜点奖励应按铲雪立方米分配！（收起手机抢铲子）这块归我铲！", "Under street guidelines, butter tarts should be divided by cubic snow volume! (grabbing shovel) Out of my lane!"), t("新搬来的爸爸，你铲雪动作怎么跟网上教学视频一板一眼全对得上？", "New dad, why are you muttering step-by-step tutorial instructions while you scoop?")),
        s(t("老太太，本主席已将您家列为全街重点护航车道，包您准点看上医生！", "Ma'am, as street chair I declare your driveway top priority every snowfall this season!"), t("大家听听，刚才谁心虚提醒我们「市政铲雪车也会把雪推进车道」的？", "Think back: who tried pinning three metres of blown snow on the city plow?")),
      ),
      r(
        t("兴奋得原地蹦蹦跳跳，逢人就拽袖子让大家看路边那排雪人", "Bounce up and down with glee, tugging sleeves to show off your row of snowmen."),
        s(t("哇塞好高的雪滑梯！你们看我堆的一排雪人了吗，最高那个叫铲雪大队长！", "Whoa, giant snow mountain! Did everybody see my snowmen? The tall one's Captain Blizzard!"), t("有铲雪机的邻居，今天早上怎么没听见你家红机器突突突响呀？", "Snowblower neighbour, how come I didn't see you riding your loud red snow machine at eight?")),
        s(t("七点钟我在人行道滚雪球呢！大雪人肚子里的雪……是从路边刮的，绝不是从老爷爷车道挖的！", "At seven I was rolling snowballs! Captain Blizzard's belly came from... the curb, definitely not their driveway!"), t("业主协会主席，我亲眼看见你左右张望完把三铲子大雪推进马路中间！", "Association chair, I saw you look both ways and shove your snow straight into the road!")),
        s(t("老奶奶烤的黄油挞！我要带葡萄干的那块！（拿小塑料铲飞快刨雪）我刨得比大人还快！", "Homemade butter tarts?! Dibs on the gooey middle ones! (digging furiously with plastic shovel) Watch my speed!"), t("送快递的司机，我堆雪人时摸到一个方方正正的硬盒子，是不是你在找的？", "Delivery driver, Captain Blizzard's hat feels awfully like a square parcel box. Yours?")),
        s(t("老奶奶，我让铲雪大队长天天站您家门口站岗，再也没人敢乱喷雪啦！", "Don't worry, ma'am, Captain Blizzard will guard your driveway till April!"), t("大人们别赖皮，刚才谁耳朵里还塞着一只无线耳机没摘下来的？", "Hey grown-ups, check your ears: who still has one white earbud tucked under their toque?")),
      ),
      r(
        t("困得眼皮直打架，端着空气保温杯打哈欠，满嘴「这不归市政管」", "Yawn over an imaginary travel mug, dodging every complaint with “Not city jurisdiction.”"),
        s(t("（打长哈欠）先声明啊，市政大铲车只推柏油马路，这屋顶高的雪堆不归市政管！", "(long yawn) Let's be clear: city plows clear asphalt. Driveways piled to the roof aren't my department!"), t("业主协会主席，刚才是谁把自家积雪往路心推，害我铲刀差点颠飞的？", "Association chair, which culprit on this block shoved private snow out into my plow lane?")),
        s(t("七点整我正开着黄铲车……全神贯注巡线，前头榆树街漏铲半截纯属路面结冰，绝没打瞌睡十分钟！", "At seven I was alert behind the wheel... skipping half of Elm Street was icy traction, definitely not a ten-minute cab nap!"), t("拉雪橇的小孩，你那个巨无霸雪人底座就在老夫妻车道口，雪从哪儿运过去的？", "Sled kid, your giant snowman is sitting two feet from their buried car. Where'd its snow come from?")),
        s(t("（瞬间精神抖擞）热乎的黄油挞？！早说呀，这铲子给我，市政标兵三分钟清见底！", "(instantly wide awake) Fresh butter tarts?! Step aside, folks, watch municipal muscle clear a lane!"), t("有铲雪机的邻居，地面这道窄轮胎花纹，不就是你家那台手推铲雪机印出来的吗？", "Snowblower neighbour, don't those tire treads in the frost match your driveway machine?")),
        s(t("老太太您安心出门，往后经过您家路口我把铲刀往外偏半尺，绝不堵门！", "Safe drive to the clinic, ma'am! Next pass I'll angle my blade clear of your curb!"), t("行了雪清干净了，谁天没亮听着歌把出雪口喷反了方向，出来认个错吧！", "Driveway's clear! Now who blasted snow blind before dawn with music in their ears?")),
      ),
    ],
    culprit: [
      t("双手握着空气铁锹大喊冤枉：「看清楚了，我从大清早到现在一直用的都是手动铁锹！」", "Hold up an imaginary hand shovel: “Look at these blisters, I've used a plain shovel all morning!”"),
      t("顺手指着大马路甩锅：「大家都知道，市政大铲雪车一过，最爱把雪全推进路边车道里！」", "Point toward the street: “Everybody knows the city plow shoves giant walls of snow into driveways!”"),
    ],
  },

  "sa-diwali-sweets-box": {
    roles: [
      r(
        t("脸上焊死灿烂迎客笑，嘴唇不动压低嗓子训自家人", "Keep a dazzling host smile frozen in place while hissing at your family through your teeth."),
        s(t("（保持微笑压低声）都给我笑！夏尔马家门铃都按响了，谁把人家上周送咱的甜点盒拎来了！", "(beaming, hissing) Keep smiling! We just rang the Sharmas' bell holding the exact mithai box they gave us!"), t("儿子，出门前我让你去餐桌拿礼盒，你连里面夹的贺卡都不看一眼吗？", "Son, I told you to grab the gift box by the door. Didn't you check the tag?!")),
        s(t("（微笑咬牙）我下午明明去萨里甜品店买过新盒的……路上绝没嘴馋偷吃三块开心果糕没脸拿出来！", "(smiling through teeth) I bought a fresh box in Surrey earlier... I definitely didn't eat three pistachio pieces in the car!"), t("儿子，让你去买排灯节烟花的八十块钱呢，你后备箱怎么一串响声都没有？", "Son, where are the Diwali sparklers I gave you eighty bucks for? Why is your pocket full of ticket stubs?")),
        s(t("（笑容僵住又绽放）夏尔马太太好！哎呀巧了，您手里这盒印着我们卡普尔家名字的甜点看着真亲切！", "(beaming wider) Happy Diwali, Mrs. Sharma! What a lovely box... wait, I recognize that gold ribbon anywhere!"), t("儿子，快双手接过阿姨的礼盒夸两句，千万别让丝带松开露馅！", "Son, take Mrs. Sharma's box with both hands and compliment her lamps right now!")),
        s(t("祝夏尔马一家排灯节灯火辉煌甜甜蜜蜜！咱们两家情谊就像这盒甜点，有来有往！", "Shubh Diwali to the whole family! May joy keep circling safely between our homes all year!"), t("趁主人转身端奶茶，刚才在门廊谁心虚问「是谁把旧盒放最上面」的？", "Quick whisper while she pours chai: who blamed “whoever left that box on top of the pile”?")),
      ),
      r(
        t("低头飞快刷手机屏幕，一被质问就生硬扯别的话题打岔", "Scroll your phone rapidly, changing the subject fast whenever anyone corners you."),
        s(t("哎呀排灯节图个喜庆，开心果腰果糕长得都一样，谁吃之前还翻贺卡呀！", "Relax, mithai is mithai! Cashew fudge tastes amazing either way, nobody reads cards!"), t("妈妈，家里所有节礼进出全归您登记，这盒怎么没贴免转送标签？", "Mom, you run festival gifting like a general. How did an unlabelled box slip past you?")),
        s(t("我刚从宿舍赶回来连门厅桌子都没靠边！（猛按手机）烟花店今天……卖断货了，绝不是拿去买了演唱会票！", "I just got home from campus! (hiding phone) And fireworks were... sold out everywhere, definitely didn't buy concert tickets!"), t("妈妈，车座扶手箱里怎么粘着三张新甜点店的糖纸，您嘴角那点绿渣是开心果吧？", "Mom, if you bought a fresh box today, why are three empty sweet wrappers in the cupholder?")),
        s(t("哇夏尔马阿姨排灯节快乐！您家门口点的油灯太漂亮了，快进屋看板球……看灯去！", "Happy Diwali, Auntie! Gorgeous clay lamps on the steps, let's head straight inside!"), t("妈妈，两盒原封不动的甜点胜利会师了，您还不赶紧把贺卡悄悄抽出来？", "Mom, both regifted boxes just crossed paths. Slip our old card into your purse, quick!")),
        s(t("祝两家人排灯节快乐，财运像烟花一样炸满天！明年礼物我亲自跑腿去买！", "Happy Diwali, everyone! Bright lights, sweet mithai, and zero receipt checks!"), t("说真的，出门前餐桌堆了五盒点心，到底是谁闭着眼抓起最上面这盒就走的？", "Real talk on the doorstep: who grabbed the top box off the dining table without looking?")),
      ),
      r(
        t("慢悠悠眯起眼睛端详礼盒，家里十年送礼旧账门儿清却只说半截", "Squint slowly at the box, remembering ten years of family gifts while only telling half."),
        s(t("（眯眼细瞧）这金丝带我认得……上礼拜从夏尔马家来，上个月还是从古普塔家转过来的呢。", "(squinting closely) Ah, that gold ribbon... Sharmas last week, and before them it came from the Guptas!"), t("妈妈，你不是说今早专门去老字号挑了热乎的新鲜甜点吗，新盒子呢？", "Mom, didn't you boast at breakfast about buying fresh barfi straight from the sweet shop?")),
        s(t("我走路慢最后一个出门，手都没碰礼盒桌！去年夏尔马家送那条羊毛披肩……在衣柜最底下呢，绝没转送老姐妹！", "I walked out last with my cane! And that paisley shawl the Sharmas gave me last year is... deep in my closet, never regifted!"), t("儿子，刚才你掏手机时掉出两张下周温哥华体育馆前排票，烟花钱变门票啦？", "Grandson, did our festival firework money magically turn into Rogers Arena concert seats?")),
        s(t("（慈祥合十微笑）排灯节吉祥呀夏尔马太太！好甜点在好邻居手里转一圈，福气翻倍！", "(warmly folding hands) Happy Diwali, Mrs. Sharma! Good sweets travelling between old friends bring double blessings!"), t("妈妈，你看夏尔马太太递盒子时眼神也躲闪，要不要干脆两家笑着换回来？", "Mom, look how fast Mrs. Sharma hid the side label. Shall we trade boxes with a straight face?")),
        s(t("奶奶祝两家人岁岁平安灯火长明！甜点吃进肚子里才算真正落袋为安！", "Dadi wishes everyone health, light, and sweets we actually open and eat tonight!"), t("门关上前老实交代，刚才是谁嘴硬说「这盒是我今早刚从店里买的」？", "Before we step inside: who lied straight-faced that they bought this box fresh this morning?")),
      ),
    ],
    culprit: [
      t("压低声音嘴硬到底：「胡说，这盒明明是我今早专门排队去店里现买的！」", "Whisper fiercely on the porch: “Impossible, I bought this box fresh from the shop this morning!”"),
      t("顺势倒打一耙：「再说了，是谁把人家送来的旧礼盒摆在餐桌最上面的？」", "Flip the blame in a hiss: “Besides, who left last week's gift sitting right on top of the stack?!”"),
    ],
  },

  "sa-sangeet-song": {
    roles: [
      r(
        t("急得啪啪拍手数拍子，逢人就重复「我们整整练了一个月」", "Clap the eight-count frantically, repeating “We practised for a whole month!”"),
        s(t("五六七八停！桑吉特斗舞之夜，怎么放成新娘家的歌了，我们整整练了一个月！", "Five, six, seven, eight, cut the track! It's sangeet night and we practised for a whole month!"), t("婚礼 DJ，全套伴奏昨天就发你邮箱了，你怎么把对手家的舞曲推出来了？", "DJ, I sent you our final track yesterday! How did the bride's side's song come on?!")),
        s(t("开场前我在侧幕帮伴郎团顺动作！音轨总长多出一分钟……纯属队形走位需要，绝不是给自己加独舞！", "Right before showtime I was lining up cousins! That extra minute in the mix is... spacing, not a longer solo for me!"), t("新娘的表哥，你攥着话筒手心全是汗，主持词反面怎么密密麻麻写着新娘五岁尿床的糗事？", "Bride's cousin, you promised zero embarrassing stories, so what are those three childhood tales on your cue card?")),
        s(t("奶奶五十年前结婚跳的老歌？！那还争什么，我们练了一个月的舞步正好融进去两家一块跳！", "Grandma's wedding song from fifty years ago?! Forget the rivalry, everybody on the floor together!"), t("新郎的叔叔，两家握手言和共舞了，你刚才跟对门偷偷击掌打的什么赌？", "Uncle, now that both sides are dancing together, what happens to that secret bet you made?")),
        s(t("（双手高举转圈抖肩）祝新人百年好合甜如蜜糖，今晚舞台C位永远属于你们！", "(spinning with Bhangra shoulders) May your marriage sparkle brighter than tonight's dance floor!"), t("跳完谢幕了，刚才谁在台下嘴硬说「我整晚都在跳舞哪有空碰电脑」的？", "Big finish! Now who claimed they never stopped dancing long enough to touch the laptop?")),
      ),
      r(
        t("手握话筒干什么都像晚会报幕，一紧张就硬讲冷笑话救场", "Narrate everything into your mic like a game-show host, cracking corny jokes when nervous."),
        s(t("女士们先生们，欢迎来到桑吉特惊喜盲盒环节！新郎团站在台上全傻眼啦！", "Ladies and gentlemen, welcome to tonight's sangeet plot twist! Look at those frozen faces!"), t("新郎的叔叔，刚才音乐响前三分钟我看你在DJ台旁边蹦跶，碰着键盘没？", "Groom's uncle, you were warming up two feet from the booth. Did your elbow hit spacebar?")),
        s(t("上台前我在背串词呢！（把稿纸折一半）这三段童年往事……是备用煽情稿，绝没打算爆新娘黑料！", "I was rehearsing intros! (folding notes fast) Those childhood anecdotes are... heartwarming tributes, I kept my promise!"), t("婚礼 DJ，宴会六点开席你七点才狂奔进门，播放列表是不是在红绿灯路口瞎排的？", "DJ, you sprinted in an hour late carrying cables. Did you build tonight's playlist in traffic?")),
        s(t("（对着话筒深情播报）半个世纪的金婚金曲！请新郎新娘两大家族手拉手共舞一曲！", "(warm MC voice) Fifty years of family love in one track! Bride's side, groom's side, centre floor!"), t("新郎的姐姐，合跳归合跳，你怎么还抢在最前排把独舞动作全跳完了？", "Groom's sister, even in a group number, how'd you still squeeze in a sixty-second solo?!")),
        s(t("（边耍宝扭胯边举麦）祝新郎新娘笑口常开，五十年后桑吉特还请我当金牌司仪！", "(two-step shimmy with the mic) To fifty years of laughter, love, and zero technical glitches!"), t("话筒递出去，刚才谁拿自己手机插过DJ电脑放歌、拔线时点错列表的？", "Mic check: who plugged their phone into the DJ's laptop earlier and clicked the wrong list?")),
      ),
      r(
        t("单边挂着大耳机装酷，手指在空气电脑上乱点，回话惜字如金", "Keep one headphone on your ear looking cool, clicking an invisible laptop with clipped answers."),
        s(t("看我干嘛。设备正常，声卡稳定。刚才有人动过我电脑鼠标。", "Don't look at the booth. Gear's fine. Somebody clicked my trackpad while I checked speakers."), t("新郎的姐姐，开场前你来催了三次音轨，是不是你自己点串文件夹了？", "Groom's sister, you leaned over my booth three times checking volume. Tap the wrong file?")),
        s(t("开场前我在调低音炮！（扶正耳机）四号高速堵车那不叫迟到，歌单顺序……绝对不是在停车场用手机排的！", "I was balancing subwoofers! (adjusting headphones) Highway 99 traffic happens, my playlist was... totally prepped before the parking lot!"), t("新郎的叔叔，你刚才塞给新娘舅舅一张字条写「输的洗一个月车」，所以你盼着谁赢？", "Groom's uncle, what's this bet about washing the bride's family's cars for a whole month?")),
        s(t("（酷酷点头推混音杆）老歌采样音质不错，鼓点我给奶奶现场加点宝莱坞混响，走起！", "(nodding on beat) Classic fifty-year groove. Dropping a warm dhol beat underneath for Grandma, let's go!"), t("新娘的表哥，全屋都感动鼓掌呢，你偷偷把写满糗事的第三页稿子撕了干嘛？", "MC cousin, while everyone's misty-eyed, did you just rip your speech notes in half?")),
        s(t("（双手比个打碟手势再滑步）祝二位新人生活永远踩在完美节拍上，永不切错歌！", "(turntable spin into a two-step) Wishing the newlyweds non-stop bangers for the next fifty years!"), t("后台日志清清楚楚，十分钟前谁借我电脑播手机音频来着？", "Browser history doesn't lie: who borrowed my laptop ten minutes ago to test a phone track?")),
      ),
      r(
        t("两条腿一刻不停在原地蹦迪，边跳边大喘气说话", "Keep bouncing in a nonstop dance groove, talking enthusiastically between breaths."),
        s(t("（边跳边喘）嗨起来别停呀……不对，这旋律怎么是对面新娘表亲练的那首！", "(bouncing, breathless) Hey, great beat, keep moving... wait a minute, why are the bride's cousins doing their routine?!"), t("新娘的表哥，话筒和节目单都在你手上，是不是你们新娘家故意抢先声夺人？", "Bride's cousin, you're running the stage order! Did your side hijack our opening slot?")),
        s(t("音乐响前我在饮水机旁拉筋！（喘气摆手）跟亲家打赌输了洗一个月车……纯属玩笑话，我稳赢怕啥！", "I was stretching by the samosas! (catching breath) Betting a month of car washes on our dance... friendly banter, we can't lose!"), t("新郎的姐姐，说好全家齐舞三分钟，你给我的伴奏怎么偷偷多剪进一分钟你的个人秀？", "Groom's sister, why did our three-minute family track magically grow a whole extra minute for your solo?")),
        s(t("（大喊叫好拉人入场）老太太当年的定情神曲！两家算平手不用洗车了，全员上台跳！", "(cheering, waving arms) Grandma's wedding classic! Call all bets a tie and pack this dance floor!"), t("婚礼 DJ，别光顾着耍酷戴耳机，快把灯光调成金黄色配这首老歌！", "DJ, turn up the warm gold lights, Grandma's out-dancing every twenty-year-old here!")),
        s(t("（双臂高举大跨步连跳两下）祝侄儿和侄媳妇日子红红火火，天天像今晚一样热闹跳舞！", "(two big Punjabi hops) May your home be loud, joyful, and full of music every single weekend!"), t("喘口气问一句，刚才是谁心虚得连奶茶杯都放歪在音响箱上的？", "Catching my breath here: whose half-empty cup was left sitting right beside the DJ's laptop?")),
      ),
      r(
        t("端着印度奶茶优雅微笑，语速柔缓，眼神却悄悄往旁边飘", "Sip imaginary chai with graceful poise, speaking slowly while your eyes dart away."),
        s(t("哎呀放哪首不是跳呢，两家本来就是一家人，这首曲子听着多喜庆呀。", "Oh my, music is music! Both families look wonderful up there, why stop the party?"), t("婚礼 DJ，我下午发给你的音频文件收到了吧……咳，我是说设备还好用吧？", "DJ, everything arrived smoothly in your messages earlier... I mean, sound system working well?")),
        s(t("刚才我一直在门口迎客！（抿口奶茶）发给DJ的只是试音文件，绝没嫌你们歌长偷偷剪短！", "I was welcoming aunties at the door! (sipping chai) That file I sent the DJ was... a soundcheck test, didn't trim your song!"), t("新娘的表哥，我女儿千叮咛万嘱咐不许提她小时候掉门牙的事，你手卡第一行写的啥？", "Nephew, my daughter made you swear off childhood stories, so what's underlined in red on your card?")),
        s(t("（眼眶微湿优雅鼓掌）原来是妈五十年前出嫁的曲子，真是天意撮合两家人同台！", "(clapping gracefully) Mom's wedding song from fifty years ago! Even fate wanted one big family dance!"), t("新郎的姐姐，快来领着前排一块跳，两家合跳一个动作都不能少！", "Groom's sister, lead the front row with us! Show everyone those month-long moves!")),
        s(t("（双手优雅旋腕行礼）祝两个孩子相敬如宾白首同心，妈妈看着你们就欢喜！", "(graceful wrist turns) Blessings on you both, may every year feel like tonight's celebration!"), t("好了说句实话，刚才开场前到底是谁凑在DJ台偷放自己手机歌的？", "Now tell Mom honestly: who snuck up to the laptop before the set to play their own phone?")),
      ),
      r(
        t("双手死死端着空气相机对准别人猛拍，绝不让任何人凑过来看取景屏", "Keep your camera aimed squarely at everyone else, guarding the blank screen with your life."),
        s(t("别停别停，表情抓拍绝了！新郎家满脸问号、新娘家原地起舞，全在我镜头里！", "Hold those expressions, pure cinema! Groom's side stunned, bride's side cheering, got every angle!"), t("新娘的妈妈，刚才开演前两分钟我镜头扫过DJ台，您在旁边嘱咐什么呢？", "Bride's mother, two minutes ago through my viewfinder, weren't you whispering by the DJ booth?")),
        s(t("音乐响前我在换长焦镜头！（侧身挡住相机背屏）红灯根本没闪，电量……满格得很，这半小时全录上了！", "I was swapping lenses! (shielding camera screen) Battery died thirty minutes ago?! Nonsense, I got... practically everything!"), t("婚礼 DJ，我七点在停车场还见你坐在车里狂点手机排歌单呢，怪谁动你电脑？", "DJ, didn't I pass you in the lot twenty minutes ago frantically dragging tracks on your phone?")),
        s(t("（半蹲仰拍转身）奶奶这段回忆杀太感人了！大家动作慢半拍定格，当成视频也拍了哈！", "(crouching for dramatic angles) Grandma taking the mic is golden! Everybody hold a slow pose... great for stills!"), t("新郎的叔叔，快站到奶奶左手边跳，别光顾着喘气把脸挡住了！", "Groom's uncle, step into the light beside Grandma and give me your biggest smile!")),
        s(t("（单手举相机跟着音乐晃两步）祝新人每一帧都甜美发光……底片明天我用心修！", "(two lively side-steps with camera) May every memory of your marriage stay crystal clear forever!"), t("趁大家谢幕定格，谁把DJ播放列表点串行促成这段佳话的，出来领功吧！", "Group photo time! Who clicked the wrong playlist and accidentally made wedding magic?")),
      ),
    ],
    culprit: [
      t("一边比划舞步一边矢口否认：「开玩笑，我一晚上都在舞池里蹦跶，哪有空碰什么电脑！」", "Keep grooving and deny everything: “Please, I've been tearing up the floor all night, never went near a laptop!”"),
      t("一听奶奶说这首歌有五十年纪念意义，赶紧顺坡下驴：「看吧，换得好，这叫天意安排！」", "After Grandma's reveal, beam way too proudly: “See? Best mix-up ever, clearly meant to be!”"),
    ],
  },

  "sa-cricket-final-password": {
    roles: [
      r(
        t("激动得拿着遥控器像挥球板，每句话都像体育解说员喊决赛", "Wave the TV remote like a cricket bat, narrating every line like a Cup commentator."),
        s(t("世界杯决赛最后三个球！谁把共享账号密码改了，全屋直接黑屏出局！", "Three balls left in the Cricket World Cup final and somebody changed the password?!"), t("女儿，全屋就你坐沙发角抱着手机戳个不停，是不是你踢掉了电视登录？", "Daughter, you've been tapping behind that chip bowl all match. Did you reset my login?")),
        s(t("过去十分钟我两手攥着遥控器喊加油！至于异地登录提醒……我大学室友绝没借我密码看球！", "Both hands were on this remote! And any outside login alerts... definitely aren't three old college pals using my account!"), t("叔叔，你从萨里开一路车过来，刚才接了个同事电话怎么吓得直摸头顶？", "Uncle, right after your coworker texted from Surrey, why did you grab your hair like a doomed man?")),
        s(t("楼上都在砸地板欢呼了，比赛打完了！到底是咱们赢了还是输了，急死我了！", "Upstairs is stomping and roaring! Match is over and we don't even know who lifted the Cup!"), t("女儿，你手机网速最快，快刷新闻比分……先别管密码了！", "Daughter, check live scores on your phone before my heart gives out!")),
        s(t("新密码我盲猜是「印度队必胜八个八」，谁改成别的谁付下个月会员费！", "My wild guess for the new password: “SixerKing9999”! Whoever changed it pays next month's bill!"), t("刚才谁一边说手机在充电，一边怪外人偷登账号转移视线的？", "Hold up: who claimed their phone was charging while blaming outside freeloaders?")),
      ),
      r(
        t("淡定地怀抱大包薯片咔嚓嚼，谁一问手机就立刻藏到背后", "Munch snacks with total calm, whipping your phone behind your back whenever asked."),
        s(t("别冲我吼呀，我连板球打几局都搞不懂，纯粹是来客厅蹭咖喱角吃的！", "Don't yell at me, I don't even know what a wicket is! I'm strictly here for samosas!"), t("叔叔，刚才最紧张那球就你手忙脚乱点手机通知，点错设置了吧？", "Uncle, two minutes ago your thumb was mashing pop-ups in a panic. Hit reset?")),
        s(t("前十分钟我手机黑屏搁垫子底下呢！（往身后藏）继续观看列表里那部五季爱情剧……肯定是系统乱推的！", "My screen was off! (hiding phone) And if Continue Watching shows season five of a cheesy romance... algorithm glitch!"), t("爸爸，账号管理后台怎么挂着温哥华、多伦多、卡尔加里三台陌生电视同时在线？", "Dad, if this account is family-only, why are three random TVs across Canada logged in right now?")),
        s(t("楼上嗓门震天响！看把大家急的，万一输球屋里有人今晚连洗发水都省了吧！", "Listen to upstairs cheering! Careful, if our side lost, somebody here won't need shampoo tomorrow!"), t("叔叔，听见终场欢呼你怎么脸都绿了，跟公司同事到底赌了什么狠的？", "Uncle, you look ready to faint. What exactly did you bet your office buddy?")),
        s(t("我猜新密码是「再也不借老同学白嫖123」，保证黑客猜一百年都破不了！", "My password guess: “NoMoreFreebieFriends123”! Bet that locks out half of Dad's contacts!"), t("你们看清楚，刚才谁输新密码试了三次全错、自己把新密码也忘干净的？", "Look closely: who panicked at a login alert and immediately forgot their own new password?")),
      ),
      r(
        t("紧张得双手不停往头顶摸头发，嗓门大得像要把屋顶掀翻", "Keep clutching your hair in sheer panic, shouting every sentence at top volume."),
        s(t("快快快把密码找回来！最后三个球看不到结局，我今晚觉都睡不着了！", "Hurry, hurry, type the password! Three balls left, my entire dignity rides on this over!"), t("爸爸，账号绑定的是你的邮箱，验证码短信肯定发你手机上了吧？", "Dad, it's your email on the account! Check your texts for the reset code!")),
        s(t("十分钟前我手机揣裤兜里动都没动！（猛摸头发）我这浓密发型好得很……绝对没跟同事打赌输球剃光头！", "My phone stayed in my pocket! (patting hair) Just admiring my thick hair... zero bets about shaving my head if we lose!"), t("女儿，你说不碰这个流媒体号，为什么推荐首页全是第五季霸总剧？", "Niece, for someone who never uses this app, how come every thumbnail is season-five teen drama?")),
        s(t("楼上喊成那样到底是赢了还是输了？！（抱住脑袋）快告诉我我的头发保住了没有！", "Did we win or lose?! (clutching head) Somebody knock on the ceiling and ask before I buy a hat!"), t("爸爸，快打电话问问你那帮蹭账号的老同学，他们屏幕能看回放不？", "Dad, ring one of those college buddies mooching your login and ask the final score!")),
        s(t("我猜新密码是「保住叔叔一头秀发2026」！谁改的密码罚他替我上班！", "My guess for the password: “SaveUnclesHairline2026”! Type it in, quick!"), t("老实招了吧，刚才是谁看见「账号异常提醒」手抖点了修改密码的？", "Confess right now: who panicked at a suspicious-login pop-up and tapped change password?")),
      ),
      r(
        t("双手放膝盖坐得倍儿乖巧，只要有人提「扣费买片」脸就刷地红透", "Sit angelically straight on the rug, blushing bright red whenever paid movies come up."),
        s(t("各位大人别看我，我连遥控器都没摸过，就坐在地毯边乖乖看球呢！", "Don't look at me, Mr. Kapoor, I didn't touch a thing! Just sitting quietly on the rug!"), t("女儿姐姐，刚才广告时间我看你背着大家飞快输了一串字母，干嘛呢？", "Big sister, during the commercial break weren't you typing super fast with the brightness turned down?")),
        s(t("刚才十分钟我手机早就没电关机啦！（脸颊通红）账单要是多出十九块九……绝对不是昨天谁点错了付费大片！", "My phone battery died an hour ago! (blushing crimson) And if the bill's up twenty bucks... nobody rented an action movie yesterday!"), t("叔叔，你刚才趁大家找密码偷偷搜「萨里哪家假发店便宜」干嘛呀？", "Uncle, why did I just see “Surrey wig shops near me” open on your browser?")),
        s(t("楼上叔叔阿姨全跳起来了！要不我跑上楼敲门问问比分，顺便借他们电视看颁奖？", "Upstairs is celebrating like crazy! Want me to sprint up and ask who won the trophy?"), t("卡普尔叔叔，要是你那三位老同学同时挤进直播间，系统会不会自动锁号呀？", "Mr. Kapoor, if four houses stream one final at once, doesn't the app kick everybody out?")),
        s(t("我猜新密码是「千万别查本月信用卡账单888」，听着就特别安全！", "My wild password guess: “DontCheckTheCreditCardBill88”! Super secure!"), t("快看插座那边，嘴上说手机一直在充电的人，充电线插头怎么都没插进墙里？", "Wait a second: whoever said their phone was charging, that cord isn't even plugged into the wall!")),
      ),
    ],
    culprit: [
      t("指着墙角插座一口咬定：「我手机从开赛起就插在那边充电，肯定是外人盗号！」", "Point at the wall outlet right away: “My phone's been charging all match! Blame whoever's mooching outside!”"),
      t("让大家试密码时眼神心虚乱飘：「新密码……谁改得那么复杂，估计他自己都忘光了！」", "Look shifty during password attempts: “Whoever typed a panicked new password probably forgot it themselves!”"),
    ],
  },

  "ph-noche-buena-flan": {
    roles: [
      r(
        t("又气又心疼地摩挲着空托盘，说话一顿一顿像审案子", "Stroke the empty tray in heartbreak and fury, speaking in dramatic little bursts."),
        s(t("离平安夜大餐只剩十分钟！我做了四十年的焦糖布丁，怎么剩个空盘子了！", "Ten minutes till Noche Buena! Forty years making leche flan and somebody licked the tray clean!"), t("表弟，你一晚上钻在厨房说帮外婆打下手，盘子怎么在你眼皮底下空的？", "Cousin JR, you've been “helping” in my kitchen since nine. Where did my flan go?!")),
        s(t("这一小时我在餐厅摆银叉！（护住盘子）这盘百分百祖传手艺……绝没用超市布丁粉！", "I was setting the good forks! (hugging tray) Pure forty-year family recipe... definitely zero store-bought flan mix in the bin!"), t("姨妈，你从马尼拉带回来的大牌手提包，拉链牌怎么把英文字母拼反了？", "Tita Baby, on that fancy designer purse from Manila, why is the logo spelled with two Qs?")),
        s(t("（端出第二盘冷笑）第一盘我特意放了朝天椒抓小偷！都别动，看谁现在辣得脑门冒汗！", "(holding out tray two) Surprise: tray one was loaded with bird's-eye chili! Let's see who's sweating!"), t("表弟，你平时吃微辣都吐舌头，这会儿怎么端着冰水猛灌？", "Cousin JR, why are you gripping a pitcher of ice water like your life depends on it?")),
        s(t("五、四、三、二、一，圣诞快乐！外婆祝全家平平安安，明年布丁我锁保险箱！", "Three, two, one, Maligayang Pasko! Health, love, and a padlock on the fridge next year!"), t("吃真布丁前老实招，刚才谁嘴角沾着焦糖还硬说自己在看火腿的？", "Before I slice the real flan: who swore they were guarding the ham with caramel on their chin?")),
      ),
      r(
        t("大晚上在屋里也架着大墨镜，嗓门洪亮，三句话不离马尼拉", "Keep sunglasses perched on your nose indoors, booming loudly about Manila every turn."),
        s(t("天哪，在马尼拉谁敢在十二点前偷吃平安夜布丁，是要被罚洗全族盘子的！", "Susmaryosep, in Manila if you touch the Noche Buena flan before midnight, exile!"), t("外婆，您进进出出厨房十趟了，确定第一盘真放进冰箱了吗？", "Lola, you've marched in and out of that kitchen ten times. Sure you actually chilled it?")),
        s(t("这一个钟头我在客厅分伴手礼！（按住礼品袋）这包可是正宗专柜货……马尼拉机场免税店绝不卖高仿！", "I was handing out presents! (clutching gift bag) Genuine luxury leather... definitely not a twenty-dollar airport bargain!"), t("表弟，圣诞烤火腿怎么矮了一大截，你拿菠萝片摆得跟空心桥似的哄谁呢？", "Cousin JR, why is the Christmas ham hollowed out underneath like a pineapple cave?")),
        s(t("放了辣椒？！（推推墨镜扇风）屋里暖气开得跟马尼拉夏天一样足，谁冒汗都很正常嘛！", "Spiked with chili?! (fanning face in sunglasses) Well, Canadian heaters blast like Manila in May, anyone'd sweat!"), t("外婆，橱柜缝里怎么塞着个印满速溶配料表的黄色纸盒？", "Lola, what's that yellow box of instant custard powder tucked behind the toaster?")),
        s(t("圣诞快乐亲爱的家人们！从马尼拉飞十几个小时回来，团圆比什么布丁都甜！", "Merry Christmas, family! Ten thousand miles from Manila and nothing beats this table!"), t("倒数完了快看，刚才是谁辣得嘶哈吸气还死撑着不敢喝水的？", "Midnight's here: whose lips are bright red while pretending they don't need milk?")),
      ),
      r(
        t("腮帮子一直鼓鼓囊囊像在嚼东西，双手背在身后说话含糊", "Chew guiltily with your hands behind your back, mumbling every excuse."),
        s(t("（含糊吞咽）看我干嘛呀！我在厨房辛辛苦苦守夜，连布丁长圆的扁的都没顾上看！", "(swallowing fast) Why look at me?! I've been slaving away on kitchen patrol all evening!"), t("姨妈，刚才十一点半就你拎着大包去冰箱拿冰块，没顺手挖两勺？", "Tita Baby, at eleven-thirty you opened the fridge for ice. Didn't grab a spoon?")),
        s(t("这一小时我在案板前专心雕火腿花！（手背身后）那只大火腿圆满得很……绝对没被我偷啃掉半边！", "I was glazing the Christmas ham! (hands behind back) Looks totally whole from the front... nobody turn the platter around!"), t("外婆，往年做布丁要敲十二个鸡蛋壳，今晚垃圾袋里怎么一片蛋壳都没有？", "Lola, forty-year leche flan takes twelve egg yolks, so why are there zero eggshells in the compost?")),
        s(t("辣椒布丁？！（使劲咽口水）难怪……难怪厨房切洋葱呛得我嗓子冒烟，绝不是辣的！", "Chili in the flan?! (gulping hard) Must be... onions in the air making my eyes water like crazy!"), t("姨妈，您墨镜镜片上全都起白雾了，真不是辣出热汗来的？", "Tita Baby, your sunglasses literally just fogged up indoors. Feeling spicy over there?")),
        s(t("平安夜快乐！祝外婆身体倍儿棒，祝今晚所有空盘子都变成明年的好福气！", "Merry Christmas, everybody! Bring on Noche Buena and pass the rice!"), t("说实话吧，到底是谁本来只想尝一小勺结果没刹住车刮光的？", "Fess up: who went in for “one tiny taste” and scraped the tin clean?")),
      ),
      r(
        t("撑得腰都直不起来直揉肚皮，谁递吃的都摆手说「尝一小口就行」", "Slouch patting an overstuffed belly, waving off food with “Oh, tiny sliver for me!”"),
        s(t("（摸着圆肚子打饱嗝）各位平安夜吉祥！我刚进门送祝福，可一勺布丁都塞不下了！", "(patting belly) Merry Christmas Eve, folks! Just popped over to say hello, couldn't eat a crumb!"), t("表弟，我刚敲厨房纱窗打招呼时，你手里攥着把银勺子往哪儿藏呢？", "JR, when I waved through the kitchen window earlier, why'd you hide a dessert spoon?")),
        s(t("过去一小时我在自家……喝清汤垫肚子，坐不直纯属穿多了毛衣，绝不是吃撑了硬来串门！", "Last hour I was home having... light tea! Sitting stiffly is just thick sweaters, definitely didn't eat a massive roast already!"), t("姨妈，您送那只名牌皮包怎么一股温哥华机场纪念品店的塑料膜味儿？", "Tita Baby, isn't that price tag stuck under your designer bag in duty-free pesos?")),
        s(t("哈哈辣椒捉贼妙计！你看我呼吸平稳面色红润，撑……咳，清白的人半滴汗都不流！", "Ha, chili trap genius! Look at me, cool as a cucumber and way too full to touch sweets!"), t("表弟，那只圣诞火腿背面怎么塌下去一大块，用菠萝牙签硬撑着呢？", "JR, if I step two inches left, why is the entire back half of that ham missing?")),
        s(t("十二点啦圣诞快乐！有你们这屋热热闹闹的笑声，不吃夜宵心里也暖洋洋！", "Merry Christmas at midnight! Best block in town, save me a tiny bite for tomorrow!"), t("你们瞧，刚才是谁趁大家倒数偷偷拿餐巾纸猛擦嘴角糖浆的？", "Look fast: who just wiped sticky caramel off the corner of their mouth during the countdown?")),
      ),
    ],
    culprit: [
      t("一边偷偷拿手背蹭嘴角，一边赌咒发誓：「我整晚都在旁边盯着烤火腿，没碰甜点！」", "Subtly wipe the corner of your mouth and insist: “I was watching the ham the whole time, never touched it!”"),
      t("一听说第一盘放了辣椒，你立刻憋红了脸拼命拿手扇风，嘴硬说屋里暖气太足。", "Once the chili trap comes out, fan your flushed face furiously and blame the living-room heat."),
    ],
  },

  "ph-balikbayan-box": {
    roles: [
      r(
        t("捏着长长的装箱清单逐行打勾，越念越心虚地拿眼角瞟箱底", "Read items off a long packing list, getting shiftier whenever anyone eyes the bottom."),
        s(t("超重整整十公斤？！我列清单算过克数的，每样都轻飘飘，怎么可能超重！", "Ten kilos over the limit?! I wrote the master packing list myself, everything on it was feather-light!"), t("儿子，刚才封底前最后五分钟就你在往角落使劲按，你塞哑铃进去了？", "Son, you were leaning both knees on the flaps earlier. Did you pack dumbbells in there?!")),
        s(t("我只放了三盒维生素和两块香皂！（用脚挡住箱底）最底下垫的只是……防潮旧报纸，谁也别把箱子倒过来翻！", "Just vitamins and bath soap from me! (guarding bottom seam) Down at the very bottom is... bubble wrap, nobody unpack the base!"), t("儿子，你说送老家表弟全新潮牌卫衣，怎么领口洗得起球还印着你高中的校徽？", "Son, if those hoodies are “gifts for the cousins,” why do they say Grade Ten Track Team?")),
        s(t("一公斤加收二十块加币，十公斤就是两百块！这钱都够再寄半个箱子了！", "Twenty bucks a kilo means two hundred dollars?! That costs more than the gifts inside!"), t("儿子，要不把你塞进去那三大捆旧衣服掏出来减轻五公斤？", "Son, pull out your bundle of hand-me-downs and save us a hundred bucks right now!")),
        s(t("老家的妹妹打开箱子看见最底下……看见巧克力一定开心，替我问候马尼拉的阳光！", "When Auntie opens this back home... tell her I miss the warm breeze every single day!"), t("老实说，刚才是谁嘴硬说自己只塞了几包巧克力、把锅全甩给罐头的？", "Wait a minute: who swore they only packed light chocolates and blamed heavy cans?")),
      ),
      r(
        t("摊着双手一脸无辜讲物理常识，反复强调「布料哪有重量」", "Spread your hands in pure innocence, lecturing everyone that “fabric weighs zero.”"),
        s(t("十公斤？！一袋大米那么沉！我就放了几件薄T恤，布料能有几克重啊！", "Ten whole kilos?! That's a sack of rice! I put in soft cotton shirts, shirts weigh nothing!"), t("妈妈，箱子打底第一层是您关着房门一个人铺的，底下藏了什么金砖？", "Mom, you packed the bottom layer with the bedroom door shut. Hide gold bars down there?")),
        s(t("真的就三两件九成新外套……送表弟们穿多帅气，绝对不是趁机清空我衣柜里的旧衣服！", "Barely three gently-loved jackets... practically vintage fashion for my cousins, not closet cleaning!"), t("妈妈，刚才箱角裂开一道小缝，里头露出一只厚信封写着「妹妹亲启勿告姐夫」，写的啥？", "Mom, why is a thick envelope marked “For Sister's Eyes Only” taped to the bottom flap?")),
        s(t("两百块超重费？！别看我零花钱啊，要掏东西也该先掏里面硬邦邦的铁疙瘩！", "Two hundred bucks extra?! Don't look at my allowance, pull out whatever's clunking at the bottom!"), t("妈妈，快递员说重心全沉在箱子最底下正中央，咱们要不要开箱验货？", "Mom, the courier says all ten extra kilos sit dead-centre at the bottom. Open it up?")),
        s(t("祝老家表弟们穿上加拿大卫衣帅翻全场，记得上网给我点赞就行！", "Tell the cousins in Cebu those hoodies are peak Vancouver streetwear!"), t("趁胶带还没割开，谁往箱底偷塞了厨房大家电自己赶紧认账！", "Before we slice the tape: who snuck a whole kitchen appliance into this box?")),
      ),
      r(
        t("手里紧紧攥着大卷封箱胶带，谁想开箱就扑过去缠两圈", "Brandish a giant roll of packing tape, desperate to keep the box sealed shut."),
        s(t("哎呀别拆别拆，我缠了整整三卷强力胶带才封严实，打开可就合不上了！", "Whoa, nobody cut the tape! That took three full rolls and twenty minutes of muscle!"), t("妈妈，清单上写着每人限重五公斤，你的化妆品瓶瓶罐罐加起来不止吧？", "Mom, your lotion bottles alone felt like bowling pins when I lifted the corner!")),
        s(t("我就塞了两双棉袜子垫边角！（拿胶带挡住侧面）哐当响那是纸板回音……绝不是六大罐牛肉罐头！", "I barely tucked two pairs of socks in! (taping corner) Any metallic clinking is... acoustics, definitely not six cans of corned beef!"), t("儿子，我封口时摸见上面鼓起十几个袖子，你把五年不穿的旧球衣全塞进去了吧？", "Son, how come I counted fourteen sleeves stuffed on top when you said “a few shirts”?")),
        s(t("每公斤二十块是吧？行行行别开箱翻腾了，我掏私房钱刷卡还不行吗！", "Twenty bucks a kilo? Fine, keep the knife away from my tape job, hand me the terminal!"), t("妈妈，一听说我不让开箱检查，你怎么比我还痛快地点头赞成？", "Mom, why did you look so relieved the second I offered to keep the box sealed?")),
        s(t("告诉老家亲友们，箱子里每寸缝隙塞的都是咱们满满当当的实在心意！", "Tell everyone back home every single kilo in that box is packed with love!"), t("快递车开走了说真话，除了那几听罐头，到底是谁往最底下塞了个旧电饭煲的？", "Courier's gone, level with me: cans don't weigh ten kilos, so who hid an old rice cooker?!")),
      ),
    ],
    culprit: [
      t("竖起三根手指赌咒发誓：「我对天发誓我就塞了几包轻飘飘的巧克力，肯定是罐头压秤！」", "Hold up three fingers earnestly: “Swear to heaven I only put in light bags of chocolate, blame the cans!”"),
      t("一商量开箱拿东西出来减重，立刻护住箱子：「包得这么整齐，拆乱了路上全磕坏了！」", "The moment anyone suggests unpacking, guard the box: “Unpack it now and everything breaks in transit!”"),
    ],
  },

  "ph-debut-eighteen-roses": {
    roles: [
      r(
        t("提着华丽长裙拼命保持淑女微笑，语气却随着名单越问越慌", "Hold your debut gown gracefully with a princess smile while getting more and more flustered."),
        s(t("今天是我十八岁成人礼，第十八朵压轴玫瑰怎么念出个全家族都不认识的陌生名字！", "It's my eighteenth birthday debut, and nobody in this hall knows who Rose Number Eighteen is!"), t("主持的表哥，话筒和名单都在你手里，你是不是把名字拼错念成别人了？", "Emcee cousin, you're holding the card! Did you misread somebody's uncle's name?!")),
        s(t("十八朵玫瑰名单我昨晚交出去就没碰过！至于旁边那份「十八根蜡烛」名单……少了个表姐纯属打印漏行！", "I never touched the Roses sheet after Tuesday! And if my 18 Candles list is missing one annoying cousin... printer margin cut-off!"), t("姨妈，派对总预算少了一半连鲜花拱门都缩水了，您身上这件满钻高定礼服多少钱买的？", "Tita Gina, why did my flower arch shrink in half while your sequined gown blinds the front row?")),
        s(t("（提裙优雅行礼）这位陌生的先生竟然真捧着玫瑰进门了！那我边跳最后一支舞边套他话！", "(graceful curtsy) He actually showed up with a rose! Smile everyone, let's interview him mid-waltz!"), t("爸爸，您不是说第一支和最后一支舞都归您压阵吗，认识这位先生吗？", "Dad, you're supposed to know every man on my list. Ever seen this guy before?")),
        s(t("谢谢大家陪我满十八岁，不管多出哪朵玫瑰，今晚都是我最完美的成人礼！", "Eighteen at last! Mystery rose and all, thank you for making tonight unforgettable!"), t("音乐停了说实话，刚才是谁装得比我还好奇、一个劲把锅推给主持人的？", "Waltz is over: who acted way too curious while blaming the emcee for the final list?")),
      ),
      r(
        t("手里攥着对讲机满场指挥若定，天塌下来先喊「一切尽在掌控」", "Bark orders into a walkie-talkie, insisting “Everything is part of my master plan!”"),
        s(t("灯光别停，一切尽在掌控！这叫神秘嘉宾悬念……慢着，谁乱改我审过的终版流程单！", "Spotlights steady, all part of the programme! ...Quietly though, who edited my master rose list?!"), t("过生日的女孩，昨晚就你进我书房改过座位卡，是不是你偷偷塞了个暗恋对象？", "Birthday girl, you were at my laptop last night editing tables. Sneak a secret crush onto line eighteen?")),
        s(t("名单印出来我就锁文件夹了！（抚平华丽裙摆）这身亮片礼服是……旧衣改造，派对经费每一分都花在刀刃上！", "My clipboard was locked! (smoothing sparkly gown) This couture dress was... deep clearance, every party dollar went to catering!"), t("主持的表哥，彩排三次你一次没来，刚才前面五个叔叔的名字你全靠瞎蒙硬念的吧？", "Emcee cousin, you skipped rehearsal and butchered four aunties' names tonight. Did you even read the sheet?!")),
        s(t("（举对讲机小声急喊）摄影跟上追光！这位先生西装挺精神，请他边跳边自报家门！", "(into walkie-talkie) Spotlight on door two! Look natural everybody, ask the gentleman which department he's from!"), t("爸爸，你站在舞池边脚底下偷偷踩华尔兹方步踩一晚上了，跟谁学的？", "Brother-in-law, your feet have been rehearsing box-steps under the table all night. Taking secret lessons?")),
        s(t("祝我们家小公主十八岁光芒万丈，姨妈这场世纪派对办得值回票价！", "Happy eighteenth to our shining star! Nobody throws a debut like Tita Gina!"), t("趁宾客鼓掌，谁发现名单只有十七个人就临时把新同事填上去凑数的？", "Confess behind the cake: who panicked at seventeen names and pencilled in a coworker?")),
      ),
      r(
        t("双手握麦嬉皮笑脸打哈哈，每次念卡壳就爽朗大笑混过去", "Hold the mic with a breezy grin, laughing loudly whenever you mangle a pronunciation."),
        s(t("哈哈哈现场气氛太热烈了！第十八位这位……先生，是我念劈叉了还是真有其人啊？", "Hahaha, give it up folks! Now seriously, did I mispronounce that or who on earth is number eighteen?!"), t("姨妈，整场派对连餐巾纸颜色都是您拍板，名单最后一格不是您填的？", "Tita Gina, nothing touches a clipboard without your signature. Didn't you type line eighteen?")),
        s(t("我上台前五分钟才接过打印纸！（干笑两声）绝不是没提前备稿现场硬念，是字体印得太艺术了！", "I got handed this sheet five minutes before doors! (laughing it off) Totally read it beforehand, the cursive font's just wild!"), t("过生日的女孩，怎么「十八根蜡烛」名单上表姐的名字被涂黑了一大块？", "Cousin, on my other sheet for 18 Candles, why is Auntie's daughter crossed out in thick black marker?")),
        s(t("（举麦圆场）掌声有请神秘第十八朵玫瑰入场！先生贵姓，在温哥华哪家高就呀？", "(smooth MC voice) Warm welcome to Rose Eighteen! Step right in sir, how do you know our family?"), t("姨妈，您看这位先生跟您点头的姿势，怎么像极了写字楼开早会的同事？", "Tita Gina, notice how politely he just nodded toward the head table?")),
        s(t("祝小表妹十八岁成年快乐，以后人生每一场盛典哥都免费给你当主持！", "Happy eighteenth, little cuz! Free MC services for life, typos included!"), t("话筒交出来前问一句，刚才谁甩锅说「名单最后归主持人定」的？我连笔都没带！", "Wait: who claimed the emcee finalized the list when I didn't even bring a pen?!")),
      ),
      r(
        t("又骄傲又紧张地不停拽领带，站在原地两只脚偷偷踩着舞步", "Adjust your tie proudly and nervously while your shoes secretly practise waltz steps."),
        s(t("慢着！我女儿成人礼的十八朵玫瑰，每一个名字我都得查清底细！这位是谁！", "Hold the music! Every rose handed to my daughter goes through Dad first. Who is number eighteen?!"), t("主持的表哥，最后一支舞明明写着老爸的名字，谁把我的压轴位挤掉了？", "Emcee nephew, the eighteenth dance belongs to her father! Who bumped me up a line?!")),
        s(t("我整晚都在门口迎宾没碰过纸笔！（低头收脚）脚尖点地纯属皮鞋磨脚……绝对没找女儿的舞蹈老师偷练一个月！", "I was greeting guests at the door! (freezing feet) Just breaking in stiff dress shoes... definitely didn't take lessons from her dance teacher!"), t("姨妈，账单上「舞台布置费」那三千块，刷卡商户名字怎么是一家高级晚礼服定制店？", "Tita Gina, why does the three-thousand-dollar “floral arch” receipt say Bridal & Couture Boutique?")),
        s(t("（挺起胸膛清嗓子）既然客人捧着花来了，先礼后兵！小伙子刚搬来加拿大在哪个单位上班啊？", "(puffing chest out) Well, a guest with a rose gets three minutes of waltzing, while Dad asks twenty questions!"), t("过生日的女孩，他递玫瑰时挺紧张有礼貌的，确定不是你们学校同学？", "Sweetheart, he looks terrified and super polite. Sure he's not from your campus?")),
        s(t("爸爸祝宝贝女儿十八岁平安顺遂，不管跳第几支舞，老爸永远做你的护花使者！", "Happy eighteenth, sweetheart! First rose or last rose, Dad's always in your corner!"), t("大家回想一下，刚才是谁心软怕新同事一个人过周末才偷偷加名字的？", "Think about it: who here just welcomed a brand-new coworker to Canada this week?")),
      ),
      r(
        t("围着寿星不停帮忙整理蓬蓬裙摆，眼神却每隔三秒往寿星哥哥那边飘", "Fuss constantly over the birthday girl's skirt while sneaking dreamy glances toward her brother."),
        s(t("深呼吸别慌，你今晚美得像童话公主！至于第十八朵玫瑰是谁，我真的一点风声没听见！", "Deep breath, bestie, you look stunning! And I swear I have zero clue who number eighteen is!"), t("桑托斯叔叔，您刚才看名单时嘴里念叨一二三、二二三，是在核对舞伴顺序吗？", "Mr. Santos, weren't you peeking at the podium earlier counting one-two-three, two-two-three?")),
        s(t("我一直在化妆间帮你别头纱！（脸红收回眼神）往伴郎桌那边看只是……找发卡，跟寿星哥哥半点关系没有！", "I stayed in the bridal suite pinning your tiara! (looking away fast) Glancing at the head table was... checking candles, not your brother!"), t("过生日的女孩，你昨晚让我替你保密别提表姐没进蜡烛名单的事，玫瑰单你也改了？", "Bestie, since you already cut one cousin off the Candles list, sure you didn't edit Roses too?")),
        s(t("哇这位先生还挺绅士的！快让他跳完这一曲，顺便问问是谁发给他的宴会地址！", "Aw, look how nervously he's holding that rose! Ask him right now who texted him the hall address!"), t("主持的表哥，人家自我介绍说刚搬来温哥华头一个礼拜，你们谁办公室最近招新人了？", "Emcee cousin, he just said he moved to Canada on Monday. Whose office hired a newcomer?")),
        s(t("祝我从小一起长大的好姐妹十八岁快乐，以后咱们说不定亲上加亲永远不分家！", "Happy eighteenth to my lifelong best friend! May we practically be real family someday!"), t("刚才这位先生一进门，是谁在旁边偷偷松了口气替他指舞台台阶的？", "Did anyone see who quietly pointed him toward the stage steps when he walked in?")),
      ),
      r(
        t("双手拄着拐杖慢吞吞开口，逮着任何空当都想掏稿子开始长篇致辞", "Lean on your cane speaking slowly, trying to launch into a grand speech every chance."),
        s(t("（笃笃敲两下拐杖）安静，听外公说两句……想当年一九七二年马尼拉的成人礼……慢着，十八号是谁？", "(tapping cane) Quiet down, let Lolo say a few words... back in seventy-two... wait, who's number eighteen?"), t("姨妈，整场庆典都是你一手操办的，这第十八个名字怎么连外公都没听说过？", "Tita Gina, you planned every detail tonight. How is number eighteen a total stranger to Lolo?")),
        s(t("外公一直端坐第一排主位！（把厚厚一沓纸往怀里塞）答应只讲两分钟就两分钟……西装里绝没揣二十页演讲稿！", "Lolo hasn't left the front row! (tucking thick sheaf of paper away) I promised a short toast... definitely not twenty pages in my jacket!"), t("最好的朋友，小丫头，我坐第一排可瞧见你跟外孙子在柱子后头偷偷拉手了！", "Best friend, Lolo's eyes still work fine: wasn't that you holding my grandson's hand by the curtain?")),
        s(t("远来即是客，小伙子舞步虽然生疏倒也规矩！跳完正好坐下听外公讲讲家族奋斗史！", "Any polite young man bearing a rose is welcome! Right after this dance, time for Lolo's remarks!"), t("爸爸，你脚底下这套华尔兹转身，怎么跟外孙女上周在客厅练的一模一样？", "Son-in-law, isn't that exact spin the signature move of your daughter's dance instructor?")),
        s(t("外公只说简短一句：祝我的掌上明珠十八岁前程似锦……第一篇章先讲到这儿！", "One brief wish for my granddaughter's eighteenth: shine bright forever... end of chapter one!"), t("说实话吧，你们哪个好心肠的见名单少一人，把刚来加拿大的孤单同事写上去了？", "Own up warmly: who saw seventeen lines and invited a lonely new colleague to the party?")),
      ),
    ],
    culprit: [
      t("摊开双手把责任推得一干二净：「名单最后定稿一直在主持人手里，问我哪知道！」", "Shrug innocently right away: “The emcee finalized the printed list, how would the rest of us know?!”"),
      t("陌生先生一进门，你跟着大伙一块儿伸脖子装好奇：「咦，这位先生看着好面生呀！」", "When the mystery man arrives, crane your neck acting just as baffled: “Huh, never seen him in my life!”"),
    ],
  },

  "kr-chuseok-jeon": {
    roles: [
      r(
        t("嘴里小声默数着数字，语速威严缓慢，眼神像尺子一样扫过供桌", "Count softly under your breath, speaking in a slow, commanding matriarch voice."),
        s(t("五十二、五十一……怎么只剩三十八个了！中秋祭祖的煎饼，谁在供桌前偷嘴了！", "Fifty, forty-nine... down to thirty-eight! Who's been sneaking Chuseok jeon before the ancestral bow?!"), t("刚退伍的孙子，你一早上像哨兵似的在厨房门口晃了八趟，进嘴几个了？", "Grandson, you've orbited that kitchen doorway eight times since dawn. How many did you eat?")),
        s(t("这半小时我在祠堂擦香炉！（挡购物袋）盘底圆得像机器压的……纯属刀工稳，绝非超市货！", "I was polishing brass bowls! (hiding bag) If the bottom layer looks machine-round... steady hands, zero store-bought jeon!"), t("大儿媳，油锅滋啦响了半天，厨房垃圾桶最底下怎么埋着一整盘黑炭似的糊煎饼？", "Daughter-in-law, why is an entire batch of pitch-black charred pancakes buried under paper towels in the bin?")),
        s(t("从现在起按个数清点，少一块偷吃的人今晚包洗全家三十只油碗！（凑近闻手）伸手出来闻闻！", "New rule: one piece missing and the culprit washes every greasy dish tonight! Hands out, let me sniff!"), t("刚退伍的孙子，你敬礼那只右手食指怎么油光锃亮的？", "Grandson, why are your saluting fingers glistening with sesame oil right now?")),
        s(t("老祖宗保佑全家秋夕安康五谷丰登，明年煎饼我亲自守着锅数！", "Ancestors bless this house with health and full plates, and zero missing pancakes next Chuseok!"), t("拜完供桌说实话，刚才谁嘴边还亮着蛋液油花就喊自己在看守供桌的？", "Bows are done: who swore they were guarding the ancestral table with egg batter on their lip?")),
      ),
      r(
        t("手里时刻举着空气锅铲，一脸疲惫委屈，逢人就诉苦五点起床", "Hold an imaginary spatula wearily, reminding everyone you've been up since five."),
        s(t("冤枉啊妈！我天没亮五点就坐小板凳煎鱼饼西葫芦，油星子熏饱了连半口都没尝过！", "Have mercy, Halmeoni! I've been crouched by the skillet since five a.m. without tasting a single bite!"), t("奶奶，刚才我转身切豆腐那两分钟，就您一个人在大盘子旁边摆造型吧？", "Halmeoni, when I turned around to slice zucchini, weren't you rearranging the platter alone?")),
        s(t("这半小时我全神贯注盯火候！（踢开垃圾桶）架着手机只是看计时，绝没追剧煎糊锅！", "Eyes glued to the pan all half-hour! (nudging bin back) My phone was up for timers, definitely didn't burn a batch watching dramas!"), t("刚退伍的孙子，奶奶早上明明给你塞过一封秋夕红包了，你怎么又绕着奶奶搓手讨零花钱？", "Nephew, Grandma already slipped you holiday cash after breakfast, so why are you lining up with two hands again?")),
        s(t("洗全家的碗？！我煎了三小时腰都快断了！（举起双手）你们闻，我满手都是生面粉味，可没偷吃！", "Wash thirty pans too?! My back is broken! (holding hands out) Smell my sleeves, raw flour, not mouth grease!"), t("奶奶，盘子最底下那排煎饼连脆边花纹都一模一样，怎么闻着像超市冷冻柜味儿？", "Halmeoni, how come the bottom row of jeon has factory barcode ridges on the zucchini?")),
        s(t("祝列祖列宗保佑全家和睦，明年中秋谁再偷吃供品谁替我五点起来摊煎饼！", "May our ancestors grant us peace, health, and helpers who fry instead of snacking!"), t("大家仔细瞧，刚才是谁每次路过厨房门口顺手拈一块、连吃十几个不眨眼的？", "Look around the kitchen: who casually grazed a dozen pancakes one trip at a time?")),
      ),
      r(
        t("双脚并拢站得笔直像军姿报告，腮帮子却还在一鼓一鼓偷偷咽东西", "Snap to military attention shouting “Reporting!” while suspiciously finishing a chew."),
        s(t("报告奶奶！孙儿一直在厨房门岗执行警戒任务，煎饼失踪案与本哨兵无关！", "Reporting, Halmeoni! Guarding the kitchen perimeter since 0600, saw zero pancake infiltrators!"), t("大儿媳，锅铲一直在伯母手里，会不会是你自己边煎边试咸淡吃掉十几个？", "Auntie, you're right next to the frying pan! Didn't you “quality-test” twelve pieces yourself?")),
        s(t("报告！过去半小时我在客厅帮奶奶捶背表孝心……绝对不是铺垫气氛想再讨第二份过节零花钱！", "Reporting! Last half hour I was fluffing Halmeoni's cushions... pure devotion, definitely not fishing for a second holiday envelope!"), t("大儿媳，刚才油烟机警报器滴滴响了两声，你手忙脚乱往黑色垃圾袋里倒了什么黑乎乎的？", "Auntie, why did the smoke detector chirp right before you shoved paper towels deep in the bin?")),
        s(t("（立正伸出双手）报告！手背清清爽爽……至于虎口那点香油味，是刚帮大家擦桌角蹭的！", "(hands out stiffly) Reporting! Any sesame-oil scent on my thumb came strictly from wiping the counter!"), t("奶奶，要说油味，您袖口里怎么掉出一张高贵林韩国超市熟食部的小票？", "Halmeoni, didn't a Coquitlam H-Mart hot-deli receipt just flutter out of your apron?")),
        s(t("向祖宗保证：明年秋夕孙儿自带口粮站岗，绝不让盘子里少半块西葫芦饼！", "On my honour, ancestors: next Chuseok not a single pancake vanishes on my watch!"), t("解散前抓现行，刚才谁一听见缺一个洗全家的碗就慌忙拿袖子擦嘴唇的？", "At ease, everyone: who wiped shiny pancake grease off their lips the second dish duty came up?")),
      ),
      r(
        t("脖子扭着死盯手机棒球直播比分，被叫名字要慢三秒才懒洋洋回头", "Stay glued to live baseball scores on your phone, turning around three seconds late."),
        s(t("（盯屏幕三秒才回头）啊？煎饼少了吗？九局下半满垒呢……咳，我是来厨房帮忙端盘子的！", "(eyes on baseball, turning slowly) Huh? Missing jeon? Bottom of the ninth, bases loaded... I mean, tragic!"), t("刚退伍的孙子，刚才打出全垒打那会儿我看你嘴里塞得鼓鼓的，嚼啥呢？", "Army kid, top of the eighth I saw your cheeks puffed out like a chipmunk. Chewing what?!")),
        s(t("这半小时我在阳台上……核对棒球队赛程表，退机票退款短信什么的我媳妇可千万别瞄见！", "Last half hour I was on the balcony... checking sports stats, definitely not hiding flight-cancellation emails from my wife!"), t("奶奶，供桌讲究诚心亲手煎，回收桶里那个印着「中秋名家什锦煎饼盒」的塑料盖是谁扔的？", "Mom, since nothing hits the table without your approval, whose plastic supermarket jeon tray is in recycling?")),
        s(t("洗碗我可干不了！（慢吞吞亮出手掌）你们闻，我两手只有手机壳味儿，清清白白！", "Count me out of dishwashing! (holding up clean hands) Sniff away, nothing on these thumbs but glass screen!"), t("大儿媳，大嫂你左手拿锅铲右手刷电视剧，刚才糊掉那一锅少说也有十来块吧？", "Sister-in-law, didn't twelve pancakes go up in smoke during episode four's cliffhanger?")),
        s(t("祝祖宗保佑今年我支持的球队拿总冠军，明年中秋我一定真挽袖子下厨！", "Ancestors bless our family, and next holiday I promise to put my phone down and flip pancakes!"), t("说真的，一早上借口路过厨房顺走十几个热煎饼的大胃王到底是谁？", "Seriously, who casually snagged one hot pancake every lap past the stove up to a dozen?")),
      ),
    ],
    culprit: [
      t("偷偷抿一下嘴唇上的油光，一本正经说：「我一早上都守在供桌边摆果盘，哪动过煎饼！」", "Lick the grease off your lip fast and insist: “I was guarding the ancestral table the whole time!”"),
      t("一有人要闻大家手上的油味，你赶紧把手指在围裙或裤兜边使劲蹭两下。", "When anyone wants to sniff hands for grease, rub your fingers furiously against your apron or pants."),
    ],
  },

  "kr-hoesik-card": {
    roles: [
      r(
        t("急得不停弯腰鞠躬赔笑脸，翻遍全身口袋，语速越说越像机关枪", "Bow and smile anxiously at everyone, patting pockets while talking faster and faster."),
        s(t("（鞠躬赔笑）各位先停筷子别动！放在桌角的黑色公司法人卡怎么眨眼没影了！", "(bowing anxiously) Nobody move a chopstick! The black company card was right by the grill and now it's gone!"), t("科长，第一轮五花肉结账单刚才就搁在您手边，您看见卡递给谁了吗？", "Section chief, the receipt tray landed right beside your elbow after round one. Where'd the card go?")),
        s(t("结完第一轮我就去门口接电话了！上个月财务单那笔周日家庭烤肉……纯属客户团建，账目绝没问题！", "After round one I stepped out to take a call! And last month's Sunday barbecue charge was... client relations, totally valid!"), t("科长，全首尔……全温哥华八百家烤肉店，您怎么偏偏非订这家偏僻新店不可？", "Section chief, out of twenty Korean grill spots on North Road, why did you insist we book this exact place?")),
        s(t("（冷汗直流九十度鞠躬）部长大人欢迎光临！卡……卡正让财务远程升级额度呢，大家快装作正常吃肉！", "(sweating, deep bow) Welcome, Department Head! Everything's totally normal, nobody mention missing plastic!"), t("新来的职员，你还愣着干嘛，快给部长满上麦茶挡住空账单夹！", "New hire, pour the boss a tall barley tea right over that empty bill folder, quick!")),
        s(t("（双手举杯）敬咱们营业三组业绩长虹，丢卡不丢团队精神，干杯！", "(two-handed toast) To Team Three! May our targets soar and our expense reports balance!"), t("趁部长去洗手间，刚才谁说自己满手烤肉油没碰卡、还赖服务员收桌子的？", "Quick while the boss steps away: who blamed greasy tongs and the server clearing plates?")),
      ),
      r(
        t("拘谨得像新兵蛋子，双手捧壶不停给大家添水，谁一问话刷地弹起来立正", "Refill water glasses nervously with both hands, shooting bolt upright whenever addressed."),
        s(t("（刷地站直）组长！我、我第一次参加部门聚餐，整晚光顾着双手倒水，半步没敢碰卡！", "(springing upright) Team Leader! It's my first hoesik, I've only touched the water pitcher all night!"), t("组长，刚才第一轮买单回来，是不是您自己顺手塞进西装内袋忘拿出来了？", "Sir, after round one got settled, are you sure nobody tucked the card into their own wallet?")),
        s(t("（立正倒水）第一轮结完我去前台拿薄荷糖了！包里那份下个月入职别家的合同……呃，那是租房协议！", "(pouring water fast) After round one I grabbed toothpicks! Any offer letter in my bag is... a gym membership, I'm staying forever!"), t("组长，财务姐姐昨天还找您核对上个月一笔儿童乐园旁边的公司卡消费呢，谁家客户带娃吃烤肉？", "Team Leader, why was Accounting asking you yesterday about a Sunday family-set charge on that card?")),
        s(t("（吓得连鞠三躬）部长晚上好！五花肉刚翻面滋滋冒油，您请坐最里面主位！", "(three rapid bows) Good evening, Department Head! Fresh pork belly sizzling right on cue, have the head seat!"), t("科长，部长一说今晚公司买单要加点韩牛拼盘，您怎么急着拿菜单挡价格？", "Section chief, why are you subtly steering the boss toward the pricey beef platter?!")),
        s(t("（双手捧杯侧身一饮而尽）敬各位前辈多多关照，新人祝部门顺风顺水不丢卡！", "(polite two-handed toast, turning sideways) To the best mentors a rookie could ask for, cheers!"), t("说实话，刚才结完第一轮账顺手把公司卡揣进自己钱包忘拿出来的是哪位前辈？", "Whisper honestly: who paid round one, slipped the card in their own wallet, and froze up?")),
      ),
      r(
        t("稳如泰山慢悠悠拿夹子翻烤肉，开口就像传授二十年职场人生哲学", "Flip pork belly calmly like a Zen master, turning every answer into a twenty-year life lesson."),
        s(t("年轻人，职场风浪大得很，丢张塑料卡片慌什么，先把这块焦香五花肉包生菜吃了。", "Deep breaths, everyone. Twenty years in corporate life teaches you: eat the pork belly before panicking."), t("新来的职员，刚才服务员端走空盘子时就你站桌边，真没看见卡夹在哪儿？", "New hire, you stood right at the corner when plates cleared. Did the black card slide under a side dish?")),
        s(t("结完第一轮老夫一直在剪泡菜！挑这家店纯属炭火正宗……绝非照顾我小舅子生意！", "I've been snipping kimchi nonstop! Picked this spot purely for... charcoal quality, not my brother-in-law's shop!"), t("新来的职员，你手机刚亮屏弹出一封「欢迎下月入职新东家」，怎么吓得拿生菜叶盖住了？", "New hire, why did an email saying “Welcome aboard next month” just pop up next to your dipping sauce?")),
        s(t("（从容起身握手）部长来得正好，添双筷子的事！先吃肉，结账那是散场才操心的哲学问题！", "(rising smoothly) Perfect timing, Chief! Sit, eat, round two's on the grill and the night is young!"), t("组长，你在桌子底下拿脚狂踢大家鞋子干嘛，翻着自己钱包夹层没？", "Team Leader, stop kicking everyone's shins under the table and check your jacket lining!")),
        s(t("（稳稳举起烧酒杯）二十年老科长敬大家：烤肉要吃透，账单要平顺，干杯！", "(raising glass calmly) Twenty years at this firm, and Team Three still grills the best meat in town!"), t("都摸摸自己皮夹第二格，谁刚才替大家刷完第一轮不好意思往外掏的？", "Everyone pat your own wallet right now: whose leather billfold feels one corporate card thicker?")),
      ),
      r(
        t("挂着职业假笑四处竖耳朵打听八卦，逮着谁都想套人事变动口风", "Wear a nosy, overly friendly smile, fishing shamelessly for promotion gossip."),
        s(t("哎呀我就路过进来打个招呼，赶上丢公司卡这么大事，不会耽误年底评优升职吧？", "Oh dear, I only popped by to say hi, and already a missing company card! Bad timing before promotions, huh?"), t("组长，我听说人事部这周正考察下任副部长人选呢，卡丢了怎么交差呀？", "Team Leader, with management reviews next week, isn't losing the corporate card a tiny crisis?")),
        s(t("第一轮买单后我在过道打电话问候老同事……绝对不是专程坐这儿刺探你们组长升不升职！", "After round one I was just chatting by the coat rack... definitely not scouting whether your boss gets promoted!"), t("科长，我刚去洗手间瞅见墙上营业执照，法人名字怎么跟您小舅子一字不差？", "Section chief, funny thing by the washroom: why does the business licence have your brother-in-law's name on it?")),
        s(t("哟，连大部长都亲自驾到了！（满脸堆笑鼓掌）看来今晚这顿谁买单可有好戏看喽！", "Whoa, the Department Head himself! (clapping gleefully) Hope somebody finds that card before dessert!"), t("新来的职员，别光给部长鞠躬倒水，你看谁刚才偷偷往裤兜里摸钱包了？", "New hire, you've got eagle eyes at the end of the table. Who just patted their back pocket?")),
        s(t("（举杯笑眯眯）外部门友人祝贵组化险为夷，升职加薪好消息记得第一时间透给我！", "(raising glass brightly) Cheers from the team next door! Keep me posted on how the bill turns out!"), t("别瞒着啦，刚才谁双手举着油乎乎的烤肉夹死不承认自己去前台刷过第一轮的？", "Come on, spill: who held up greasy tongs swearing they never walked to the register?")),
      ),
      r(
        t("端着空气肉盘满面春风不停加菜，谁一提核对账单就立刻热情打岔", "Bustle around piling imaginary side dishes on the table, dodging any talk of the bill."),
        s(t("来来来泡菜萝卜免费续！公司金卡肯定就掉在哪个椅子缝里，先把生菜包肉趁热吃了！", "Free pickled radish on the house, folks! Cards turn up, eat while the brisket's sizzling!"), t("科长，姐夫……咳，老熟客您带队来捧场，刚才是谁拿卡来收银台刷第一轮的？", "Section chief, valued regular, remind me which one of your staff tapped the card for round one?")),
        s(t("刚才我在后厨切牛舌呢！（按住打印小票）账单明细清清楚楚……绝没趁乱多记两盘五花肉！", "I was slicing beef tongue in the kitchen! (covering printout) This tab is crystal clear... zero extra meat plates padded on!"), t("隔壁部门的人，你坐下四十分钟一口肉没夹光拿手机记笔记，打听谁的小道消息呢？", "Guest at the end, forty minutes here and zero bites of pork. Taking gossip notes on your phone?")),
        s(t("大领导驾到蓬荜生辉！再上两盘特级雪花牛小排，反正今晚贵公司大卡买单嘛！", "Big boss in the house! Two prime short-rib platters coming right up on the company tab!"), t("组长，我收银机底单印着第一轮刷卡成功，签字笔迹您认认是谁划的？", "Team Leader, round one cleared fine on my terminal. Recognize the scribble on the merchant slip?")),
        s(t("（豪爽举杯）祝贵部门天天爆单常来聚餐，小店烤炉永远为各位留着！", "(hearty toast) To our favourite corporate regulars, may your budgets never run dry!"), t("说句公道话，刚才刷完第一轮顺手把黑卡塞进自己卡包那位客人，趁早拿出来吧！", "Between us, whoever tucked the card into their own wallet at my counter: pull it out under a napkin!")),
      ),
    ],
    culprit: [
      t("举起两只手展示油光：「我从开火到现在一直握着夹子烤肉，满手是油哪碰过卡！」", "Hold up both hands defensively: “I've been working the grill tongs with greasy hands all night!”"),
      t("往桌布边努努嘴甩锅：「刚才换烤盘收空碟子那么乱，八成是被收桌时顺手带走了！」", "Nod toward the empty dishes: “Plates were stacked everywhere when they cleared round one!”"),
    ],
  },

  "kr-drama-finale-spoiler": {
    roles: [
      r(
        t("板着包公脸啪啪敲桌面审案，句句重申「追剧铁律不许偷跑」", "Tap the table sternly like a courtroom judge, enforcing the sacred no-peeking pact."),
        s(t("（重重敲桌）周五集体看大结局是铁律！刚才谁在群里发暴哭表情包写「我就知道是他」！", "(tapping table hard) We swore a sacred Friday pact! Who posted a sobbing emoji and “I KNEW it was him”?!"), t("嘴最快的朋友，全群就你平时一天发八百条消息，是不是你没忍住剧透了？", "Loudest chatter, you spoil movie trailers in thirty seconds flat. Did you cave last night?!")),
        s(t("昨晚十一点我就敷面膜睡了！平板停在第一分钟只是胳膊压到了，绝没偷看开头！", "I was asleep in a sheet mask by eleven! If my iPad paused at minute one... my elbow bumped play, zero peeking!"), t("嘴最快的朋友，既然你追了十五集，那你说说女主角家的狗叫什么名字？", "Big fan, if you watched every single episode with us, what's the name of the heroine's dog?")),
        s(t("电视台拍了悲喜双结局让观众投票？！我不管，全团必须统一投财阀男主圆满结婚版！", "Two different endings up for a viewer vote?! Everybody vote happy wedding ending right now!"), t("嘴最快的朋友，一听说有两个结局你怎么松了口气，刚才发「是他」到底指哪个他？", "Chatterbox, which “him” were you crying over if Friday's ending isn't even picked yet?!")),
        s(t("我预言周五最终回男主肯定在初雪天撑着黄雨伞表白，纯靠第六感盲猜！", "My pure unspoiled prediction: first snowfall, yellow umbrella, dramatic airport hug!"), t("摘下眼镜互相看清楚，今天早上谁顶着一对核桃大的哭肿眼泡出来的？", "Everybody lean into the light: whose eyelids are puffed up from ugly-crying till three a.m.?")),
      ),
      r(
        t("嘴巴像开了倍速停不下来，每说半句就惊恐地双手死死捂住自己嘴", "Talk a mile a minute, clapping both hands over your own mouth mid-sentence."),
        s(t("不是我真不是我！要是知道凶手还是真爱是他我早就……（死死捂嘴）我什么都不知道！", "Not me, I swear! If I knew what happened to him in the rain I'd... (clapping hands over mouth) I know nothing!"), t("追剧团团长，「不许偷看」是你立的规矩，往往立规矩的人自己半夜最心痒吧？", "Organizer, people who invent strict no-peeking rules are always the first ones peeking at midnight!")),
        s(t("昨晚我在刷猫咪视频呢！（捂嘴）前十五集我都全看完了……绝没靠三分钟解说混过来！", "Last night I watched cat videos! (covering mouth) I watched every full episode... definitely didn't survive on recap clips!"), t("追剧团团长，我刚瞄见你平板页面停在第十六集一分零二秒，片头曲有男主特写吗？", "Organizer, why is episode sixteen paused at one minute and two seconds on your iPad?!")),
        s(t("投票选结局？！投反转刺激的那个！要按短视频套路……（猛捂嘴）我是说艺术感最重要！", "Viewers vote on the ending?! Vote maximum plot twist! Recap channels love... (muffling mouth) pure cinema!"), t("追剧团团长，你看谁刚才听说有第二版结局时惊讶得下巴都掉地上了？", "Organizer, notice who looked genuinely shocked that another ending exists?!")),
        s(t("我大胆预测大结局最后一秒肯定停在男女主对视微笑，所有韩剧都这么拍！", "My finale prediction: slow-motion eye contact under cherry blossoms, roll credits!"), t("别扯别的剧打掩护了，刚才是谁嘴硬说群里那句大哭是在聊国产老剧的？", "Cut the act: who claimed that sobbing text was about a totally different show?!")),
      ),
      r(
        t("双臂抱胸摆出高冷不屑脸，可一听见男主角三个字眼睛瞬间放光", "Keep your arms crossed acting way too cool for K-dramas, lighting up if the lead actor's named."),
        s(t("（高冷抱臂）你们为了部言情韩剧大惊小怪至于吗……等一下，「是他」指男一还是男二？！", "(arms crossed, aloof) Imagine losing sleep over cheesy K-dramas... wait, “him” meaning our gorgeous lead actor?!"), t("追剧团团长，昨晚半夜两点客厅无线网流量飙升，谁在偷拉高清进度条？", "Organizer, router lights were blinking like crazy at two in the morning. Streaming 4K in bed?")),
        s(t("昨晚我在书房看纪录片，我对韩剧零兴趣！（把应援扇往垫子下塞）手机壳后面绝没夹男主角官方后援会金卡！", "Last night I read history articles, K-dramas bore me! (hiding photo card) Definitely not a VIP member of the lead actor's fan club!"), t("嘴最快的朋友，第十集根本没有下雨戏，你刚张口说淋雨是不是解说号看串剧了？", "Loud friend, episode ten took place in a desert, where'd you get a rain scene? Watching TikTok recaps?!")),
        s(t("（瞬间放下胳膊激动拍桌）必须投男主角幸福活下来的结局！哥哥流一滴眼泪我都不同意……咳，随便投投！", "(slamming table passionately) Vote happy ending where our prince smiles forever! ...Uh, objectively speaking, whatever!"), t("你们两个看看茶几纸巾盒，昨晚还满满一盒抽纸，今早怎么空见底了？", "Both of you look at the coffee table: how did a brand-new tissue box vanish overnight?")),
        s(t("我随便猜一句：男主角穿黑色高领毛衣帅气出场三分钟，别的剧情我才不关心。", "Random guess from a non-viewer: he wears a black turtleneck and saves the day effortlessly."), t("老实招了吧，昨晚失眠一口气刷完大结局哭到天亮的人，墨镜摘下来瞧瞧？", "Confess already: who binged the leaked finale at midnight and blamed allergies for swollen eyes?")),
      ),
    ],
    culprit: [
      t("揉着发红的眼眶强行狡辩：「那条消息我是发错群了，说的是另一部悬疑剧！」", "Rub your puffy eyes and bluff fast: “Wrong chat! That message was about a totally different crime show!”"),
      t("有人盯你的肿眼泡看，赶紧打喷嚏掩饰：「温哥华换季花粉过敏，才不是哭肿的！」", "When anyone points at your swollen eyes, fake a sneeze: “Spring pollen allergies, definitely not crying!”"),
    ],
  },

  "jp-hanami-bento": {
    roles: [
      r(
        t("满脸倦容不停九十度鞠躬道歉，声音越说越小声", "Exhausted, bowing ninety degrees every sentence while your voice gets quieter and quieter."),
        s(t("（深深鞠躬）万分抱歉！我早上五点就来铺蓝色野餐垫了，真不知道部长便当怎么空了！", "(deep bow) So sorry, everyone! I spread this blue tarp at five a.m., I swear I didn't touch the boss's bento!"), t("前辈，您十一点半第一个拎着包走到樱花树下，来的时候盒子盖着吗？", "Senior coworker, you arrived twenty minutes before noon. Was the lid still tied when you sat down?")),
        s(t("一上午我都死守阵地……绝对没裹着外套打瞌睡两小时差点让别的公司把树底抢走！", "I guarded our sakura spot nonstop... definitely didn't doze off for two hours while another team eyed our tree!"), t("课长，部长这份特上怀石便当盒子底下，怎么贴着街角便利店五百日元的打折标？", "Section manager, why does our “luxury kaiseki bento” have a corner-store barcode sticker underneath?")),
        s(t("（吓得连连鞠躬）里面还有部长夫人亲笔情书？！完了完了，该不会被人连酸梅核一块吞了吧！", "(frantic bowing) A love letter from the boss's wife was inside?! Please tell me nobody ate the paper too!"), t("派遣员工，刚才风吹过来一张粉红信纸落在你皮包边，是不是夫人那封信？", "Temp coworker, a folded pink note blew toward your briefcase earlier. Did you scoop it up?")),
        s(t("（对着樱花树合十）樱花树神作证，待会儿部长到了我就负荆请罪说是春风刮跑了！", "(facing cherry blossoms) Oh sakura blossoms, tell the department head I guarded his tarp with my life!"), t("部长还有五分钟进公园，刚才谁一口咬定是公园大乌鸦把便当吃得一粒米不剩的？", "Five minutes till the boss gets here: since when do crows untie chopsticks and stack the lid neatly?!")),
      ),
      r(
        t("慌得隔五秒看一次手表，每一句话都像在向高层做危机简报", "Check your watch in a sweat every five seconds, phrasing everything like a crisis briefing."),
        s(t("各位同仁严阵以待！部长三十分钟后抵达，写着他大名的特等便当盒竟然被舔得干干净净！", "Team, status critical! The department head arrives in thirty minutes and his named bento is licked clean!"), t("新员工，整张垫子上午只有你一个人留守，你眼睛往哪儿看了？", "New hire, you had sole custody of this tarp since dawn! How did a whole lunch vanish?!")),
        s(t("我上午在公司跟总务核对预算！（挡住塑料袋）这绝对是百年老铺订制便当……便利店购物袋只是拿来装垃圾的！", "I was at the office confirming budgets! (hiding plastic bag) One hundred percent gourmet catering... ignore the 7-Eleven bag!"), t("前辈，公司明明管全员赏樱大餐，你怎么自己偷偷揣了一大盒紫菜饭团来？", "Senior coworker, if the company provided lunch, why did you pack homemade rice balls from home?")),
        s(t("（擦汗看表）夫人的信必须在二十分钟内找到，否则全课今年考评集体完蛋！", "(wiping brow, checking watch) Locate Mrs. Tanaka's letter in twenty minutes or our quarterly review is toast!"), t("新员工，快翻翻垫子折角底下，刚才有没有谁吃完顺手把信纸压底下了？", "New hire, lift every corner of the tarp right now! Anything pink tucked underneath?")),
        s(t("（对着樱花鞠躬演练）报告部长，春光太美令人食欲大振……不行，这词儿得重编！", "(rehearsing bow to tree) Sir, the cherry blossoms inspired unexpected minimalist dining... no, we're doomed!"), t("老实交代，是谁以为这是公用分食盒、吃光最后一口才看见盖子上写着部长大名的？", "Confess to the team: who mistook it for a sharing platter and only read the lid after burping?")),
      ),
      r(
        t("慢条斯理啃着自带饭团稳坐钓鱼台，一副看破红尘职场老油条样", "Munch a homemade rice ball with unbothered calm, sounding quietly all-knowing."),
        s(t("（淡定嚼一口饭团）赏樱会惨案我见得多了。先声明，我吃的是自家捏的鲑鱼饭团。", "(calm bite of rice ball) Classic hanami crisis. For the record, I brought my own salted-salmon onigiri."), t("课长，便当是你亲自提过来的，路上真没饿急眼先替部长试毒了？", "Section manager, you carried the bags from the station. Sure you didn't sample the boss's box?")),
        s(t("我十一点四十分慢悠悠散步到的！带自家饭团纯属……怀念手艺，绝不是早猜到课长会拿便利店便当糊弄！", "I strolled in at eleven-forty! Packing rice balls is just... tradition, definitely not guessing we'd get convenience-store boxes!"), t("派遣员工，我坐下时见你给樱花树下每拨西装客人都双手递名片，夹带简历呢？", "Temp, I watched you hand business cards to three rival managers by the pond. Job-hunting mid-picnic?")),
        s(t("（慢悠悠喝茶）按经验，不识字的乌鸦可不会把筷子套叠好，那封爱妻信八成还在偷吃鬼兜里。", "(sipping green tea) Take it from a veteran: crows shred wrappers, humans fold napkins. Check pockets for that letter!"), t("课长，要是实在找不着，敢不敢给部长夫人打电话求她重发一条电子版？", "Section manager, brave enough to call the boss's wife and ask what the note said?")),
        s(t("（朝樱花举举茶杯）花开花落年年有，部长问起来我就说在专心品鉴这颗梅干饭团。", "(lifting tea cup to blossoms) Blossoms fall, bosses forgive. My rice-ball alibi is airtight!"), t("你们瞧，刚才是谁嘴边粘着一粒炸鸡脆衣还赖给树上乌鸦的？", "Look closely, team: who has karaage crumbs on their lapel while blaming park crows?")),
      ),
      r(
        t("逢人就双手恭敬递上空气名片，客气周到，眼神却四处闪躲找下家", "Offer imaginary business cards with two hands to everyone, polite yet shifty-eyed."),
        s(t("（双手递名片）各位前辈幸会，请多指教！部长的便当空了？我一上午忙着跟人换名片，真没留意！", "(offering card with both hands) Lovely weather, here's my card! The boss's bento is empty? I've been swapping cards all morning, never noticed!"), t("新员工，我十点路过公园喷泉时，怎么看见你躺在垫子正中间呼呼大睡？", "New hire, when I walked past the pond at ten, weren't you snoring flat on your back on this tarp?")),
        s(t("上午我去打印店印赏樱歌单了！（捂紧西装内袋）信封里鼓鼓的是……歌词纸，绝不是二十份求职简历！", "This morning I printed picnic song sheets! (clutching inner pocket) Those crisp white pages in my jacket are... lyrics, not résumés!"), t("前辈，课长刚夸今年订了豪华怀石料理，你在后头偷偷冷笑掏饭团是怎么回事？", "Senior coworker, why did you smirk at the “gourmet” announcement like you already knew the menu?")),
        s(t("部长夫人的亲笔信？！（急忙翻自己公文包）可千万别混进我刚发出去的那沓资料夹里啊！", "A handwritten note from his wife?! (checking folder fast) Pray nobody mistook it for a cover letter!"), t("课长，要是便当本来就是便利店买的，会不会结账时店员往袋子里塞错小票了？", "Section manager, sure that “letter” wasn't just a convenience-store coupon slip?")),
        s(t("（对着樱花九十度鞠躬）就算下个月合同到期，今天我也是守护部门名誉的一员！", "(polite bow to the tree) Even if my contract wraps next month, I'd never eat the boss's lunch!"), t("大家回想一下，刚才是谁脱口而出「我来的时候盒子就是空的」背得比台词还熟？", "Think back: who blurted out “it was already empty when I got here” half a second too fast?")),
      ),
      r(
        t("脸上挂着极其礼貌的商业微笑，脚底下却一寸一寸把自家垫子往这边挪", "Smile with impeccable corporate politeness while inching your tarp onto their space."),
        s(t("（礼貌微笑蹭一步）贵公司赏樱真热闹呀！打扰问一句，我们垫子往樱花树根借两寸不介意吧？", "(polite bow, nudging foot over) Happy hanami, neighbours! Terrible news about your boss's lunch... mind if we scoot two inches over?"), t("新员工，上午十点半我们部门差点以为这块垫子没人要呢，你睡得挺香啊？", "New hire, around ten-thirty you slept so hard a pigeon stood on your shoe. Notice anyone eating?")),
        s(t("一上午我们都在本分团建！（脚尖悄悄再挪半尺）边界线本来就弯……我们团队绝没趁乱往这边多占一米！", "We stayed strictly on our side all morning! (nudging edge again) Park lines curve naturally... zero one-metre turf grabs here!"), t("派遣员工，刚才你趁你们课长转身，塞给我们人事部长那份厚牛皮纸袋是简历吧？", "Temp neighbour, wasn't that your full résumé packet you just slipped our HR director?")),
        s(t("哎呀连爱妻便当信都弄丢了？要是你们组今天原地解散，这块绝佳树荫位让给我们坐呗！", "Lost the wife's love note too?! Well, if your department forfeits the picnic, dibs on your shade spot!"), t("前辈，你在旁边稳坐如山看半天戏了，看见是谁趁午休前掀开那个盒盖的吗？", "Senior neighbour, you've watched every move over that rice ball. Who untied the bento cloth?")),
        s(t("（朝樱花礼貌颔首）祝贵司部长大人大量，也祝两家公司边界分明和平共赏樱花！", "(polite nod to blossoms) Wishing your boss a forgiving mood, and spacious seating for us all!"), t("树顶连半只鸟毛都没见着，刚才在你们垫子上硬赖乌鸦偷吃的人是谁呀？", "Funny how somebody blamed crows when there isn't a single crow in this whole park!")),
      ),
      r(
        t("端着木托盘热情高喊卖三色团子，一被问便当内情就立刻塞团子打岔", "Push sweet dango skewers enthusiastically, changing the subject with snacks whenever pressed."),
        s(t("热乎软糯的花见三色团子来一串吗！空便当盒哪家垫子没有，先买盒甜团子压压惊！", "Sweet three-colour hanami dango, freshly skewered! Empty bento? Buy two boxes of dango to replace it!"), t("课长，与其对着空盒子发愁，不如买我五盒招牌团子摆满孝敬你们部长？", "Manager sir, five boxes of premium dango will make your department head forget all about lunch!")),
        s(t("我一上午都在樱花树下支摊！（踢开纸盒）垫子边那盒团子是风吹去的，绝非卖剩硬塞！", "I've been vending under these branches! (nudging box) That extra dango box on your tarp... blew over, not unsold stock!"), t("隔壁公司的人，我在这儿瞧得真真的，你们五个壮汉刚喊着一二三把垫子往这边拽了一大截！", "Company next door, from my cart I watched your crew yank your tarp a full metre onto their spot!")),
        s(t("便当里藏着太太写的信？来串红豆团子开开脑筋，说不定信纸被当成垫盒油纸扔袋子里了！", "A wife's letter inside the lid?! Try a red-bean skewer for brainpower and check the wrapper bag!"), t("新员工，你早上揉着眼睛醒来那会儿，嘴角旁边是不是粘着半片腌黄萝卜？", "Sleepy kid, when you woke up at eleven, who was sitting cross-legged right by the cooler bag?")),
        s(t("（对着樱花吆喝一声）樱花配团子天经地义，部长怪罪下来就拿本店甜团子堵他的嘴！", "(cheerful vendor bow to blossoms) Blossoms fade, sweet dango saves careers! Two skewers for five dollars!"), t("收摊前给你们透个底，刚才是谁把整盒饭菜当公用点心风卷残云吃光的？", "Vendor's tip before your boss arrives: who polished off that box thinking it was snacks for the group?")),
      ),
    ],
    culprit: [
      t("双手连摆装得比谁都无辜：「我到树底下的时候那个盒子就已经是空的了！」", "Wave both hands innocently: “That box was already sitting there empty when I arrived!”"),
      t("抬头指着樱花树梢甩锅：「公园里的乌鸦精得很，每年春天专门飞下来偷拆便当吃！」", "Point straight up into the branches: “Park crows are notorious here, they swoop down and steal bentos!”"),
    ],
  },

  "jp-omiyage-box": {
    roles: [
      r(
        t("客客气气不停介绍点心来历，越解释嘴越快越容易说漏嘴", "Over-explain the regional sweets with extreme politeness, nearly slipping up every line."),
        s(t("各位辛苦了，伴手礼按人头算好一人一个的，怎么三点钟就见底空盒了！", "Everyone, I counted one omiyage sweet per desk, how is the box empty at three o'clock?!"), t("爱吃甜食的经理，茶水间离您办公室最近，上午您进去泡过三次茶吧？", "Manager, your desk faces the break room and you walked in three times before lunch!")),
        s(t("我十点拿了自己那块抹茶味！老字号买的……袋子印着车站名纯属袋子通用，绝没多玩一天！", "I took my matcha piece at ten! Bought at the historic shop... that station logo on the bag is generic, zero extra day off!"), t("爱吃甜食的经理，您嘴上说戒糖半年，拉开抽屉怎么全是巧克力包装纸？", "Manager, for someone who quit sugar, why does your top drawer rattle with candy wrappers?")),
        s(t("（从公文包掏出第二盒呆住）这盒是专门留给部长的……谁把封条撕开先抠走一块了！", "(pulling box two from bag, freezing) Wait, this box was sealed for the department head... who opened it already?!"), t("实习生，我公文包一直搁在复印机旁边，刚才就你在那儿鼓捣半天吧？", "Intern, my bag sat right beside the copier while you printed reports! Explain!")),
        s(t("下次出差回来我改发独立包装写上全名，亲手递到各位办公桌上！", "Next business trip I'm labelling every single cookie with permanent marker!"), t("大家摸着良心说，刚才是谁怀疑厂家少装了一个、替自己多吃找借口的？", "Hands on hearts: who tried blaming factory packaging for being one sweet short?")),
      ),
      r(
        t("嘴上反复发誓自己彻底戒糖了，眼珠子却像磁铁一样粘在点心盒上", "Insist loudly that you quit sugar months ago while staring longingly at the sweet box."),
        s(t("你们都清楚我早戒糖控碳水了！不过少了一个……那点心外皮酥不酥呀？", "Everyone knows I quit sugar cold turkey! Still, tragic... were they the flaky custard ones?"), t("实习生，新人头一回见办公室伴手礼，该不会当成免费下午茶抓了一把吧？", "Intern, rookies miss office omiyage rules all the time. Did you grab a handful?")),
        s(t("我中午十二点路过只闻了闻香气，一块都没拿！（死死抵住抽屉）抽屉里锁的是……订书钉，绝不是私藏甜食！", "At noon I merely admired the wrapper! (blocking desk drawer) My locked drawer is full of... staples, zero emergency snacks!"), t("出差回来的同事，你说去京都出差三天，盒子背面生产厂址怎么印着东京车站？", "Traveller, if you were in meetings all week, why does the receipt say Friday afternoon station kiosk?")),
        s(t("连孝敬部长的专供礼盒都被人撬开了？！（咽口水）里面红豆栗子馅看着确实诱人啊！", "Somebody raided the boss's private box too?! (swallowing hard) Look at that glossy chestnut glaze though!"), t("出差回来的同事，包一直在你脚边放着，不会是你自己在车上没忍住先拆了吧？", "Traveller, that bag rode home on your lap. Sure you didn't sneak one on the train?")),
        s(t("下次分伴手礼建议锁进经理室保险柜，我替大家严格执行控糖监督！", "Next time lock the sweets in my office so I can... supervise distribution strictly!"), t("老实招来，刚才是谁一口吞太快没尝出味儿、顺手又摸了第二个的？", "Own up right now: who inhaled piece one so fast they went back for an instant replay?")),
      ),
      r(
        t("瞪大无辜双眼语速飞快，不管谁说话先鞠躬连喊三声对不起", "Wide-eyed and fast-talking, bowing and blurting “So sorry!” before every sentence."),
        s(t("对不起对不起对不起！我真不知道伴手礼只能拿一个……但我今天发誓没多拿！", "So sorry, terribly sorry! Nobody told me omiyage is strictly one each... though I swear I only took one!"), t("出差回来的同事，一盒整整齐齐十二格，会不会你记错部门人数少算了一位？", "Coworker, are you positive you counted every desk right before setting the box out?")),
        s(t("我下午一点半拿了块草莓味的！（心虚缩手）就像上周洗全组咖啡杯……杯子花纹我绝对没给大家配混！", "I took one strawberry piece at one-thirty! (fidgeting) Just like washing everyone's mugs last week... nobody's mug got swapped!"), t("爱吃甜食的经理，既然您一口没碰，您键盘空格键缝里那点金黄色酥皮渣是哪来的？", "Manager, if you didn't take even one, why are golden pastry crumbs wedged in your keyboard?")),
        s(t("对不起！部长那盒真不是我拆的，我连部长长什么样都只见过照片！", "So sorry! I didn't touch the boss's box, I'm terrified of even walking past his door!"), t("爱吃甜食的经理，刚才一拿出第二盒，您怎么连里面是栗子馅都一眼叫出来了？", "Manager, how'd you know the boss's box was chestnut-filled before the lid even came all the way off?!")),
        s(t("下次伴手礼放张签到打勾表，拿一个签一个名，新人绝对守规矩！", "Next time tape a sign-out sheet beside the box so nobody gets blamed twice!"), t("你们看清楚，刚才谁嘴硬说「我只拿了一个」的时候眼神直往垃圾桶瞟？", "Check the bin: who crumpled two foil wrappers into one ball so nobody would count?")),
      ),
      r(
        t("双手扶着扫把笑眯眯慢声细语，工作服两边大口袋鼓得圆滚滚", "Lean warmly on your broom speaking slowly, both apron pockets suspiciously bulging."),
        s(t("哎呀大家下午好，我三点整才推清洁车进来，桌上的纸盒我可没留神。", "Good afternoon, dears. I only wheeled my broom in at three sharp, never noticed the box."), t("爱吃甜食的经理，两点五十我倒走廊废纸篓时，怎么见您从茶水间擦着嘴出来？", "Manager sir, at ten to three didn't you breeze out of the break room brushing your tie?")),
        s(t("两点半我还在楼下擦电梯！（捂鼓口袋）兜里全是抹布，茶水间仙贝可没顺手给孙子带！", "At two-thirty I was mopping reception! (patting pockets) Just spare dusters in my apron, not break-room crackers for my grandson!"), t("实习生，茶水间架子上王前辈的柴犬杯怎么盖着李科长的杯盖，上周你洗串了吧？", "Intern dear, how come three people in this office have been drinking from each other's mugs all week?")),
        s(t("哟，包里这盒也少了一角？看来咱们楼里藏着个专挑好点心下手的小馋猫呀。", "Oh my, a corner missing from the boss's box too? Somebody here really knows good pastry!"), t("出差回来的同事，你多歇那天去车站临时买礼盒时，封口胶带贴紧了没？", "Traveller dear, when you grabbed those boxes at the station counter, were both seals tight?")),
        s(t("依阿姨看，下次买大袋散装米果最省心，抓多抓少大家和和气气！", "Next trip bring a giant tub of rice crackers, plenty for everyone and zero counting!"), t("打扫卫生最看细节，刚才谁怀疑盒子本来只装了十一个来糊弄大家的？", "A cleaner notices everything: who tried claiming a twelve-pack came with eleven from the factory?")),
      ),
    ],
    culprit: [
      t("竖起一根手指赌咒：「天地良心，我就规规矩矩拿了一个，连渣都没掉！」", "Hold up one finger earnestly: “Cross my heart, I took strictly one piece and not a crumb more!”"),
      t("捧起空纸盒装模作样研究：「你们说会不会外包装印着十二个，厂家机器少装了一个？」", "Peer closely at the empty box: “Wait, what if the box says twelve, and the factory only packed eleven?”"),
    ],
  },

  "jp-otoshidama-envelopes": {
    roles: [
      r(
        t("一提钱字就肉疼地直拍口袋，说话精打细算透着股小气劲儿", "Wince and pat your wallet pocket whenever money comes up, counting every single bill."),
        s(t("怎么可能有个压岁钱信封是空的！我今年头一回发红包，装进去前数了足足三遍！", "An empty otoshidama envelope?! Impossible, it's my first year giving them and I counted three times!"), t("姐姐，昨晚茶几上那一排花纹一模一样的信封，最后可是你拢在一块封口的！", "Big sis, every identical crane envelope went into one pile right in front of you!")),
        s(t("装信封时我在旁边认认真真折崭新钞票！（捂紧钱包）今年公司年终奖……丰厚得很，我绝不心疼这点小钱！", "While stuffing envelopes I was smoothing crisp bills! (clutching wallet) My year-end bonus was... huge, zero stinginess here!"), t("姐姐，大家都统一装五千日元标准档，你怎么偷偷往自家娃那个信封里多塞了一张？", "Sister, we agreed on the exact same amount per kid, so why did your kid's envelope look twice as thick?")),
        s(t("坏了坏了，小孩拍照发上网标题写《我家大人送的新年礼物》！全亲戚群都要看见了！", "He posted the empty envelope online captioned “What my family gave me”?! Delete it before relatives see!"), t("姐姐，快拿好吃的年糕哄孩子删帖，不然大伙以为咱们家破产了！", "Sis, bribe him with mochi right now so he takes that post down!")),
        s(t("新年快乐大吉大利！舅舅再给你单补一个大红包……找零就不必了！", "Happy New Year, kiddo! Here's a crisp extra bill from Uncle... spend it wisely!"), t("删帖前先破案，刚才是谁推脱说「我只负责写名字、信封长一样谁分得清」的？", "Wait a second: who claimed they “only wrote names” when none of these envelopes even have names?!")),
      ),
      r(
        t("干练麻利语速极快，不管说到哪儿都要护着自家孩子", "Brisk and fast-talking, jumping to defend your own kid at every turn."),
        s(t("别胡思乱想，我干活向来滴水不漏！一个双倍一个空袋，肯定是有人边看红白歌会边装串了！", "Nobody panic, I run holiday prep like clockwork! One double and one empty means someone got distracted!"), t("舅舅，你昨晚往信封里塞钱时手抖得跟筛糠似的，不会最后一刻又抽回去了吧？", "Little brother, your hand trembled parting with every twenty. Sure your fingers let go of the bill?!")),
        s(t("装信封那会儿我在核对孩子们排队的顺序！我们家宝贝那个信封我只是……多捏了一下封口，绝没开小灶多塞钱！", "I was organizing the kids by age! Double-checking my own kid's envelope was just... checking the glue, zero extra cash slipped in!"), t("舅舅，你说奖金没缩水，怎么连买新年橘子都要跟超市店员讲价十分钟？", "Brother, if your bonus wasn't cut this year, why did you use coupons on New Year tangerines?")),
        s(t("发到网上去了？！哎呀这孩子太有幽默感了，快删掉快删掉，姨妈给你买新游戏卡！", "Already viral online?! Ha, what a creative kid, take that photo down this instant, sweetie!"), t("舅舅，你是家里的年轻长辈最懂社交软件，快教孩子点哪个键撤回动态！", "Brother, help him find the delete button before twenty cousins comment on it!")),
        s(t("祝宝贝新年学业进步个子猛蹿，这点压岁钱拿去买文具，别再发朋友圈啦！", "Happy New Year, sweetheart! Extra pocket money for books, and keep family business offline!"), t("你们两个老实说，昨晚到底是谁盯着电视笑得前仰后合把两份钱塞进一个袋里的？", "Confess between us: who was glued to New Year's Eve TV while stuffing two shares into one envelope?")),
      ),
      r(
        t("笑眯眯一脸慈祥老寿星样，只要一提钱数立刻捂耳朵装耳背", "Beam sweetly like an angel, cupping your ear and going conveniently deaf whenever cash comes up."),
        s(t("哎呀过新年真喜庆呀！空信封？什么风？奶奶今年耳朵可背啦，听不清！", "Oh, Happy New Year, everyone! Empty what? Drafty window? Grandma's hearing isn't what it used to be!"), t("舅舅，你头一回当发红包的大人，昨晚数钞票数得眉头皱成疙瘩了吧？", "Son, first New Year handing out otoshidama and you looked ready to cry counting bills!")),
        s(t("装信封时奶奶在厨房煮年糕汤呢！（捂住手提包）压岁钱预算一分没少……里头绝没夹演歌偶像巡演的前排门票！", "I was simmering New Year soup! (hugging handbag) Every cent went to the grandkids... definitely zero front-row idol concert tickets in my purse!"), t("姐姐，我老眼昏花可都瞧见了，你往自家孩子信封里偷偷多塞了一张粉票子吧？", "Daughter, my ears may fade, yet these eyes saw you slip extra bills into your own boy's envelope!")),
        s(t("拍照片发上网啦？哎呀我们乖孙拍得真精神……等等，拍空信封丢大人的脸？快删了奶奶给你包双份！", "Posted a photo?! How clever... wait, showing the whole internet an empty envelope?! Delete it for Grandma!"), t("姐姐，还不快把多装双倍的那个信封匀一半出来，让孩子重拍一张鼓鼓的？", "Daughter, split that double-stuffed envelope in half so we all look generous!")),
        s(t("奶奶祝乖孙新年平平安安健康长大，来，奶奶私房钱再给你添一张！", "Happy New Year, my darling! Here's a little extra treat straight from Grandma's sleeve!"), t("帖子删干净了，昨晚边看跨年晚会边把一个信封装两次的糊涂虫是谁呀？", "Post deleted! Now which scatterbrain stuffed one envelope twice in front of the TV?")),
      ),
    ],
    culprit: [
      t("急忙撇清自己的分工：「昨晚装钱我可没插手，我顶多在旁边负责递信封写名字！」", "Dodge envelope duty right away: “Don't look at me, I only helped pass the stack and sort names!”"),
      t("指着一桌同款红包袋抱怨：「谁让今年买的信封花纹一模一样，装重了谁分得清！」", "Gesture at the pile defensively: “Every single envelope has the exact same print, anyone could mix them up!”"),
    ],
  },

  "ir-nowruz-haft-sin": {
    roles: [
      r(
        t("急得团团转不停调整桌布摆件，越摆弄整张桌子越乱套", "Fuss frantically with every bowl on the table, making the arrangement messier and messier."),
        s(t("一、二、三……只剩六样！诺鲁孜节七喜桌最重要的绿麦苗去哪儿了！", "One, two, three... only six! It's Nowruz morning and the sabzeh sprouts vanished off my haft-sin table!"), t("爸爸，昨晚十一点就你一个人在客厅绕着桌子转悠，你把麦苗端哪儿去了？", "Baba, you were the last one pacing the living room at eleven last night. Where is my sabzeh?!")),
        s(t("睡前我给麦苗喷了点清水！（挡花店标）这盘我亲手种了两周……绝不是烂了去花店买的！", "Before bed I misted the sprouts! (hiding tag) Grew every blade myself for two weeks... didn't buy a backup pot at the florist!"), t("爸爸，给亲戚准备新年礼金的信封怎么瘪了，电视柜底下那套崭新低音炮音响哪来的？", "Baba, where did the relatives' New Year gift budget go, and why is there a giant new soundbar under the TV?")),
        s(t("门铃响了，舅舅一家提前来拜年了！七喜桌少一样会被念叨一整年的，快拿盆绿植顶上！", "Doorbell! My brother's family is here early and they'll inspect the haft-sin first thing! Grab anything green!"), t("女儿，快让你男朋友帮着把厨房那把新鲜香菜扎成一束摆上去救急！", "Daughter, tell your Farsi-speaking boyfriend to grab parsley from the kitchen before I open the door!")),
        s(t("诺鲁孜节快乐！愿全家人新的一年像桌上的红苹果一样甜美圆满！", "Nowruz Mobarak! May our year ahead be as sweet and bright as the red apples on this table!"), t("亲戚进屋前小声说，咱家连猫毛都没养过一根，刚才是谁瞎编说被猫叼走的？", "Quick whisper before they walk in: who blamed the cat when we don't even own a cat?!")),
      ),
      r(
        t("满口答应「我现在就去买新的」，脚底下却磨磨蹭蹭一步不出门", "Volunteer eagerly to run out and buy another dish while never actually reaching the door."),
        s(t("Maman别慌，不就是少盘绿麦苗嘛，我现在就拿车钥匙去波斯超市再买一盘！", "Don't panic, Maman, I'll drive to North Van and grab fresh sabzeh right now... keys, where are my keys?"), t("女儿，昨晚你和你男朋友在客厅聊到半夜，没看见桌上少了个白瓷盘？", "Sweetheart, you and your boyfriend sat on that sofa till midnight. Was the dish still there?")),
        s(t("昨晚睡前我在客厅调……调电视新闻音量，新音响是商场白送的赠品，亲戚礼物的钱一分没动！", "Before bed I was testing... TV volume! That new surround-sound system was practically free, the gift fund's fine!"), t("妈妈，你说麦苗是自己泡豆子种了半个月，花盆底下怎么粘着朗斯代尔花店的条形码？", "Maman, if you grew those sprouts from scratch for two weeks, why was a Lonsdale florist tag on the pot?")),
        s(t("舅舅一家到门口了？！现在出门撞个正着，来不及买了，快把桌上的蒜头和醋瓶摆大点占地方！", "Uncle's on the porch already?! Scratch the store run, spread the sumac and garlic wider to fill the gap!"), t("女儿，待会儿舅舅用波斯语考你男朋友，你确定他接得住话别露馅吗？", "Daughter, your uncle loves long Farsi chats. Ready for your boyfriend to dazzle him?")),
        s(t("新年快乐！愿咱们家今年的日子像七喜桌上的银币一样财源滚滚！", "Eid-eh Shoma Mobarak! May good fortune multiply like the coins on our haft-sin!"), t("说实话，昨晚半夜听见客厅啪啦一声脆响、睡过头没补上的到底是谁？", "Level with Baba: who knocked that dish over at two a.m. and overslept the replacement run?")),
      ),
      r(
        t("站在空气男友旁边疯狂抢话当翻译，翻出来的意思越编越离谱", "Jump in to “translate” wildly elaborate answers for your imaginary boyfriend."),
        s(t("他刚用波斯语说「诺鲁孜节万岁，天地作证昨晚我一根麦苗都没碰过」！", "He says... uh, he says in fluent Farsi, “Happy Nowruz, and neither of us touched the sabzeh!”"), t("妈妈，七喜桌每半小时您都要去扶正一次，昨晚真不是您端回厨房浇水忘拿出来了？", "Maman, you rearranged that table six times last night. Sure you didn't leave the sprouts by the sink?")),
        s(t("睡前我在教他背波斯古诗呢！他只会说你好和谢谢？怎么可能，他刚那句明明是高深谚语！", "Before bed we were discussing Persian poetry! Who says he only knows salaam and mersi?! He's just shy!"), t("爸爸，刚才新低音炮一开机震得七喜桌都在晃，买亲戚礼物的五百块全变喇叭了吧？", "Baba, when that giant new speaker boomed last night, didn't the whole haft-sin table rattle?")),
        s(t("舅舅按门铃了！他说……他说伊朗古礼流行极简主义六喜桌，快把镜子歪一歪挡住空位！", "Doorbell! Okay, he says... modern minimalist haft-sin is super trendy, tilt the mirror over the gap!"), t("妈妈，厨房窗台上那盆薄荷叶绿油油的，剪一圈系上红丝带能不能蒙混过关？", "Maman, tie a red ribbon around your kitchen mint pot, nobody will look twice!")),
        s(t("祝全家人春分焕新，像七喜桌上的风信子一样香飘满屋！", "Happy Nowruz! May spring bloom as sweet and fresh as the hyacinths on our table!"), t("趁还没开门，刚才谁一慌张脱口赖给野猫、忘了咱家住十楼根本没猫的？", "Hold the doorknob: who panicked and blamed a cat on the tenth floor of a pet-free condo?!")),
      ),
      r(
        t("神色淡定慢悠悠讲六十年前过年老故事，眼神时不时往金鱼缸瞟", "Tell calm childhood Nowruz stories from decades ago while sneaking looks at the goldfish bowl."),
        s(t("我十岁那年在设拉子过年，麦苗也不见了，你们猜怎么着……先别急着掀桌布呀。", "When I was a girl in Shiraz, the sabzeh vanished one spring too... calm down before you tip the table!"), t("女婿，你刚才往玄关走三步又退回来，车里藏着什么大包装盒不敢开门？", "Son-in-law, why do you keep offering to go to the shops without opening the front hall closet?")),
        s(t("昨晚九点外婆就回房歇着了！（侧身挡住玻璃缸）今年这条小红金鱼游得多欢……跟前天那条绝对是同一条！", "Grandma was tucked in bed by nine! (blocking fishbowl) Look how lively our little goldfish is... definitely the exact same fish from Monday!"), t("女儿，外婆刚用波斯语问你男朋友要不要喝茶，他怎么微笑着回了一句「谢谢再见」？", "Granddaughter, I just asked your young man in Farsi if he'd like tea, and he answered “Hello thank you”!")),
        s(t("舅舅一家最守老礼数，快抓一把开心果撒在空盘子上，就说麦苗已经带着晦气送去河边了！", "Your uncle's a stickler for tradition! Fill a dish with green pistachios and stand tall!"), t("闺女，别乱挪金鱼缸了，把蜡烛往中间聚一聚看着就满当了！", "Daughter, hands off the goldfish bowl, just centre the mirror and light the candles!")),
        s(t("外婆祝孩子们岁岁平安，像桌上的金鱼一样活蹦乱跳年年有余！", "Nowruz blessings, my darlings, lively and bright as the goldfish swimming on our table!"), t("开门迎客前自己招了吧，昨晚半夜谁把麦苗盘碰翻在地板上扫进簸箕的？", "Before we unlatch the door: whose bedroom slippers have damp potting soil on the soles?")),
      ),
    ],
    culprit: [
      t("睁着眼睛乱指窗外甩锅：「半夜我听见喵呜一声，百分之百是家里的猫跳上桌碰翻的！」", "Blurt out the worst excuse imaginable: “The cat jumped on the table last night and knocked it off!”"),
      t("门铃一响赶紧拿别的盘子往空位推：「六样七样心诚则灵，谁进门还挨个数啊！」", "Once the doorbell rings, shove bowls over the empty spot: “Nobody counts all seven at the door!”"),
    ],
  },

  "ir-yalda-watermelon": {
    roles: [
      r(
        t("满脸慈祥却眯着眼什么都看不清，两只手一直在沙发缝里摸眼镜", "Squint kindly at blurs across the room, patting cushions nonstop for your missing glasses."),
        s(t("（眯眼凑近摸瓜皮）这大西瓜我挑了足足一个钟头，怎么底下破了个圆洞轻了一半！", "(squinting hard, patting melon) I spent an hour picking this Yalda watermelon, and somebody scooped out the bottom!"), t("小儿子，今晚就你一个劲催我早点睡别熬到半夜，是不是怕切开露馅？", "Youngest son, you've urged everyone to go to bed early three times tonight. Hiding a hollow melon?")),
        s(t("八点后我在客厅备果盘！（摸茶几）哈菲兹诗集我随时能读……老花镜绝没弄丢！", "Since eight I've arranged nuts! (patting pockets) Ready to read Hafez anytime... my glasses are right here, not lost!"), t("小儿子，你说戒甜食减肥，推开阳台门怎么藏着满满一整盒红宝石石榴籽？", "Son, for a man on a strict diet, why is a giant tub of ruby pomegranates hidden on the balcony?")),
        s(t("（捧起诗集眯眼胡乱念）翻到这首诗写着……「月黑风高夜，看不清小字心慌慌，甜瓜早进贪吃肚」！", "(holding book upside down, squinting) My poem says... “Though the print blurs like fog, sweet crimson secrets never hide till dawn”!"), t("小儿子，轮到你翻诗集念心事了，手抖什么呀？", "Youngest son, open the book and read your verse out loud without blushing!")),
        s(t("三、二、一，雅尔达长夜平安！外婆许愿明年眼神倍儿亮，谁偷挖瓜一眼抓着！", "Midnight at last, Shab-e Yalda blessings! May light conquer the longest night of winter!"), t("许完愿说实话，刚才谁睁眼说瞎话讲「这瓜从超市买回来底下就有洞」的？", "Wishes made: who seriously tried claiming supermarkets sell pre-hollowed watermelons?!")),
      ),
      r(
        t("拍着肚皮反复发誓自己在严格减肥，浑身上下却飘着浓郁石榴甜香", "Pat your stomach insisting you're on a strict diet while smelling strongly of pomegranate."),
        s(t("先别看我啊，我这礼拜严格断糖减肥，连西瓜皮我都多看一眼算输！", "Don't look at me, I'm on zero-sugar keto this week! Watermelon isn't even in my vocabulary!"), t("外婆，大西瓜一直搁在厨房矮凳上，八点半我还见您拿大勺子往厨房走呢？", "Maman-bozorg, that melon sat in your kitchen all evening and you walked in holding a big spoon!")),
        s(t("八点后我在阳台练深蹲！（捂兜）身上甜味是沐浴露，阳台绝没藏一盒石榴吃独食！", "Since eight I did lunges on the balcony! (hiding cuffs) That fruity smell is cologne, zero secret pomegranate stash outside!"), t("外婆，您说挑瓜挑得仔细，刚才我把茶叶罐递给您，您怎么当成糖罐往盘子里倒？", "Grandma, how come you're squinting at the fruit bowl from two inches away? Did you lose your reading glasses?!")),
        s(t("（翻诗集念）诗上写……「世人笑我控热量，寒夜窗外宝石凉」……咳，古人写冬景呢！", "(clearing throat over book) Hafez writes... “A man counts calories indoors while rubies chill in night air”... classic winter verse!"), t("外婆，刚才您念诗的时候诗集都拿倒了，您真是看着字念的吗？", "Grandma, beautiful poem just now, except why was the book upside down in your hands?!")),
        s(t("雅尔达快乐！我许愿明天体重秤掉五斤，最长的一夜过去全是好日子！", "Happy Yalda night! Wishing everyone health, warmth, and willpower around midnight snacks!"), t("你们仔细瞧，刚才是谁把瓜肚朝下翻过来摆、以为熬到十二点前没人翻面的？", "Look closely: who carefully balanced that melon hole-side down on a doily?")),
      ),
      r(
        t("不停拽着两只黏糊糊的毛衣袖口，三句话就要提一次多伦多", "Tug constantly at your sticky sweater cuffs, bringing up Toronto in every answer."),
        s(t("（扯扯黏袖子）在多伦多过雅尔达夜大家都是切好了端盘子，从瓜底掏地道太有创意了！", "(pulling sticky cuff) Back in Toronto we slice watermelon on platters! Digging a tunnel underneath is wild!"), t("表弟，全屋就你嘴上喊减肥肚子咕咕叫得比水壶还响吧？", "Little cousin, your stomach has been growling louder than the kettle since nine o'clock!")),
        s(t("八点后我在客房收箱子！（扯袖口）袖子黏是护手霜，带的枫糖浆绝没洒满行李箱！", "Since eight I was unpacking! (tugging cuff) Sticky sleeves are hand cream, the Toronto maple syrup didn't spill in my bag!"), t("小儿子，我刚去阳台透风踢到一个满当当的保鲜盒，谁把甜石榴藏花盆后头吃独食？", "Cousin, when I stepped onto the balcony for air, whose secret tub of pomegranates did I nearly trip over?")),
        s(t("（捧诗集念）这页写……「远客衣袖甜如蜜，金浆暗洒无人知」……哈菲兹真懂写冬景！", "(reading dramatically) Listen... “A traveller's cuffs smell sweet as amber, golden drops unseen”... pure winter poetry!"), t("你们听刚才谁念心事诗的时候，句句都在心虚撇清厨房那把长柄勺？", "Did everyone hear whose “ancient poem” mysteriously rhymed with kitchen spoon?!")),
        s(t("倒数零点啦！祝全家新的一年像枫糖和石榴一样甜甜蜜蜜！", "Midnight, Shab-e Yalda Mobarak! Wishing this family the sweetest winter from Vancouver to Toronto!"), t("快去厨房水槽看看，谁挖完西瓜心虚，把沾着红瓤的汤勺藏碗底下了？", "Check the sink before tea: who rinsed pink watermelon juice off a soup spoon at nine-thirty?")),
      ),
    ],
    culprit: [
      t("指着瓜皮上的纹路一脸严肃：「这瓜绝对是超市买回来就这样，现在水果店套路深着呢！」", "Tap the rind with a straight face: “That's 100% how it came from the store, hollow melons happen!”"),
      t("一翻开诗集念心事，眼神乱飘赶紧编两句打油诗：「瓜甜不甜不知道，反正今夜月光好！」", "When reading your poem aloud, dodge eye contact and improvise fast: “Innocent hearts fear no melon rind!”"),
    ],
  },

  "ir-khastegari-tea": {
    roles: [
      r(
        t("双手稳稳端着雕花茶盘笑得温婉得体，眼睛却不动声色打量全场", "Hold the ornate tea tray with a poised smile while quietly sizing up every guest."),
        s(t("阿姨，这杯红茶味道不对吗？您脸色都变了，我……我这就去厨房重泡一壶！", "Mrs. Rahimi, is the tea not to your liking? You look pale... let me brew a fresh pot right away!"), t("男方，刚才我端果盘出来时见你站在厨房门边擦汗，你进去找水喝了？", "Groom-to-be, five minutes ago you were standing right outside the kitchen mopping your brow. Go inside?")),
        s(t("茶是我泡的，可糖罐我没掀盖！至于亲事嘛……我是认真考虑，绝非先挑你们家毛病！", "I brewed the tea, never opened the sugar lid! And tonight I'm... sincerely honoured, not secretly sizing up your family!"), t("男方的妈妈，您头一回登门，怎么连我家三楼阁楼漏过水这种邻居才知道的旧事都顺嘴提出来了？", "Ma'am, for your first visit to our street, how did you know about our roof repair from three summers ago?")),
        s(t("（惊讶捂嘴又保持微笑）阿姨居然把这杯咸茶递给您儿子尝？！快看他敢不敢一口闷下去！", "(graceful gasp) She just handed the salty cup straight to her son! Let's see how brave he really is!"), t("男方，你要是真有诚意，这杯咸茶喝下去眉头都不许皱一下哦？", "Well, suitor, if your intentions are sweet, surely one sip of salty tea won't scare you?")),
        s(t("看在大家这么热闹坦诚的份上，我觉得两家人还挺投缘，可以先处处看！", "Honestly, any family that survives salty khastegari tea with a laugh gets a yes from me!"), t("说实话，刚才是谁一口咬定自己整天没离开过客厅沙发半步的？", "Before dessert comes out: who swore they never left the sofa while knowing our kitchen jars by heart?")),
      ),
      r(
        t("紧张得手帕擦汗停不下来，腰杆绷得像标枪，问啥都连喊三个「是的」", "Dab sweat off your forehead nonstop, sitting bolt upright and answering “Yes, absolutely!”"),
        s(t("是的叔叔，是的阿姨，是的非常好！妈，茶太烫了吗，我替您吹吹！", "Yes sir, yes ma'am, absolutely wonderful! Mom, is the tea too hot? Want me to fan it?!"), t("女方的爸爸，叔叔您看我这诚心，糖罐里怎么会混进盐粒呢？", "Sir, on such an auspicious afternoon, how on earth did salt sneak into the sugar bowl?")),
        s(t("是的！我一直坐地毯边没动！升职主管绝对稳了……下个月那不叫面试叫走流程！", "Yes, sir! Haven't budged off this cushion! My promotion is... practically official, next month's panel is a formality!"), t("女方的爸爸，叔叔您从我进门就叹了三口气提您老战友的儿子，是不是看我不顺眼？", "Sir, you've mentioned your old friend's doctor son four times in twenty minutes. Testing my nerves?")),
        s(t("（双手颤抖接过咸茶一饮而尽）好茶！咸中回甘，提神醒脑，是的好喝极了！", "(gulping the salty tea without blinking) Delicious! Bold mineral notes, invigorating, best cup of my life!"), t("男方的妈妈，妈您看我都喝干见底了，您就别板着脸吓唬人家姑娘了吧？", "Mom, I drank every drop with a smile, can we please go back to normal small talk now?!")),
        s(t("我百分百支持这门亲事，哪怕天天喝盐水泡红茶我也心甘情愿！", "One thousand percent in favour of this match, salty tea and all!"), t("咳出一口咸气问一句，刚才谁顺嘴说「厨房那两个玻璃罐长得一模一样」露馅的？", "Quick glass of water please: how did someone sitting here know the two kitchen jars match?!")),
      ),
      r(
        t("威严端坐客厅主位慢条斯理开口，专门挑让人冒汗的刁钻问题发问", "Sit grandly in the head armchair speaking slowly, lobbing impossible dad questions."),
        s(t("（慢悠悠放下茶碟）年轻人，先别急着谈工作，咱们先聊聊这罐糖怎么变成海盐了。", "(setting saucer down slowly) Before we discuss career five-year plans, let's discuss why our guest is drinking brine."), t("男方的妈妈，亲家母刚才借口看庭院玫瑰路过厨房门口，进去参观过了？", "Madam, when you admired our hallway paintings earlier, did your tour include the pantry?")),
        s(t("老夫今天一直在主位泡藏红花，半步没进后厨！提我老朋友家那个医学博士儿子……纯属闲聊，绝无内定偏心！", "I've sat right here guarding the saffron! Mentioning my old friend's surgeon son was... casual chat, zero secret preference!"), t("男方，你说上礼拜已经升任经理，怎么刚才手机日历弹出一条「下月十号晋升初试」？", "Young man, if you were promoted last Friday, why did your lock screen flash “First-Round Interview Prep”?")),
        s(t("（捋胡子微微点头）明知是盐水还面不改色一口闷，这小伙子倒有几分担当定力！", "(nodding slowly) Drinking pure salt tea without flinching to save face. Not bad, kid, not bad at all!"), t("女儿呀，看他咸得嘴角直抽还硬夸好茶，你心里给打几分？", "Sweetheart, watching him smile through two tablespoons of salt: what's your verdict?")),
        s(t("茶虽咸了点，礼数没乱，老夫松个口：准你们年轻人再约着喝几回甜茶！", "Salt happens, character counts: this father approves a second cup of tea next week!"), t("亲事归亲事，刚才进厨房端甜点顺手把盐罐糖罐摆反的糊涂虫是谁？", "Now then, who popped into the kitchen to grab pastries and swapped our matching jars?")),
      ),
      r(
        t("全程保持无懈可击的优雅贵妇微笑，一双眼睛像扫描仪把屋里角落看透", "Maintain an impeccably polite smile while your eyes inspect every moulding and rug."),
        s(t("（优雅放下茶杯微笑）真是令人难忘的待客之道……请问贵府平时喝红茶都配精盐吗？", "(setting teacup down with a frozen smile) Truly memorable hospitality... does your family always salt the Earl Grey?"), t("女方，好孩子，茶盘是你亲手端出来的，莫非是对我们家有什么委婉暗示？", "My dear bride-to-be, custom says salty tea sends a suitor packing. Trying to tell us something?")),
        s(t("我进门手就没离过手袋！来前找街坊聊两句只是问车位，绝没打听你们全家老底！", "My gloves haven't left my lap! Chatting with your neighbour outside was... parking directions, not a background check!"), t("女方，姑娘眼神从刚才起就像面试考官似的给我们全家打分，你还没拿定主意吧？", "My dear, you've been studying our manners like an exam board all hour. Still undecided?")),
        s(t("（微笑递茶杯给儿子）既然亲家说是失误，来儿子，把妈妈这杯福气茶喝完表个诚意。", "(handing cup sweetly to her son) Let's test true devotion then: drink up, darling, every drop!"), t("女方的爸爸，亲家公您瞧见了吧，我家儿子为了令爱连海水都当蜜糖喝！", "Sir, name one doctor's son who'd gulp salted tea that politely without blinking!")),
        s(t("两家知根知底连咸茶关都过了，我这当妈的双手赞成早点定下好日子！", "Any household with rugs this clean and nerves this strong has a mother's blessing!"), t("大家仔细品品，刚才是谁心虚不敢承认今天进过厨房一步的？", "Between families now: who turned pale the moment we asked who brought out the sweets tray?")),
      ),
      r(
        t("屁股像长钉子一样坐不住到处插嘴，手在裤兜里把钞票搓得哗啦响", "Fidget nonstop butting into grown-up talk, itching to count the twenty in your pocket."),
        s(t("哇塞咸奶茶！我就知道今天提亲肯定比看喜剧片还刺激！", "Whoa, salty tea prank! Best khastegari afternoon ever, way better than cartoons!"), t("男方，未来姐夫你别光顾着擦汗呀，咱俩门口说好的事你还算数吧？", "Future brother-in-law, wipe your forehead! Our deal from the porch still stands, right?!")),
        s(t("我下午都在院里踢球没进厨房！（捂裤兜）兜里响的是糖纸，绝没收二十块替他吹好话！", "I was kicking a soccer ball outside! (clutching pocket) Just candy wrappers... definitely not twenty bucks to hype up the groom!"), t("女方，老姐你昨晚还在房间列优缺点对比表说今天先考察考察，怎么装得这么温柔？", "Big sis, last night you made a pro-and-con chart about his family. Did salty tea make the list?")),
        s(t("哈哈哈哈他真的全喝下去了！冲这一口咸茶，二十块……不，一百分我直接给满分！", "Hahaha, he chugged the whole cup! Worth way more than twenty... uh, ten out of ten courage!"), t("男方的妈妈，阿姨您看哥哥眼泪都咸出来了还在冲我姐傻笑呢！", "Ma'am, look at his face right now, he's smiling like he just drank mango juice!")),
        s(t("我举双手双脚赞成这门亲事，以后姐夫每次上门我都亲自端真糖罐！", "Two thumbs way up for this wedding, I call dibs on ring-bearer!"), t("大人们别装深沉了，刚才谁去厨房帮忙拿巴克拉瓦果仁蜜饼时把两个罐子换位置的？", "Grown-ups, confess: who carried out the baklava platter and put the jars back backwards?")),
      ),
      r(
        t("全程半眯着眼像算命大师一样相面，开口神神叨叨故弄玄虚", "Squint mysteriously like a fortune-teller, delivering ominous little prophecies."),
        s(t("（神神叨叨摇头）我今早跨进门槛看茶叶浮沫就知道，这桩姻缘今日必起波澜。", "(nodding sagely) The moment I stepped over the threshold, the tea leaves whispered trouble was brewing!"), t("女方的爸爸，我看您印堂紧锁心有所属，心里是不是另藏着别人家的女婿人选？", "Her father, my intuition reads every face: aren't you secretly wishing another suitor rang the bell?")),
        s(t("本姑姑一直坐角落参悟气场，厨房门朝哪开都没看！（摸手镯）跟老姐妹打赌亲事黄不黄……纯属命理学术探讨！", "I haven't left this velvet chair! (twisting bracelet) Any little wager I placed on whether this match implodes is... pure astrology research!"), t("女方的弟弟，小家伙你每夸我侄子一句就摸一下口袋里的二十块加币，收买路钱啦？", "Little brother, why do you pat a crisp green twenty in your pocket every time you praise my nephew?")),
        s(t("（倒吸一口气）哎呀这傻小子居然真把整杯盐水灌下去了……我的赌注悬了呀！", "(sharp intake of breath) Heavens, the boy actually drank the whole salty cup... there goes my prediction!"), t("男方的妈妈，嫂子你这一招试探连自己亲儿子都坑，不心疼啊？", "Sister-in-law, testing the bride by pickling your own son, ruthless move!")),
        s(t("咸去甜来乃是天意，就算输顿饭钱本姑姑也认了，这门亲事能成！", "Fate has spoken through the salt shaker: I bless this union, bet or no bet!"), t("天机不可泄露，但刚才发现放反罐子却吓得一直憋着不敢吭声的是哪位？", "My third eye sees all: who noticed they swapped the jars ten minutes ago and stayed quiet?")),
      ),
    ],
    culprit: [
      t("端端正正拍着沙发扶手发誓：「我从进屋起就一直坐在客厅聊天，厨房门都没迈进去过！」", "Pat the sofa arm innocently: “I've been sitting right here in the living room all day, never entered the kitchen!”"),
      t("顺嘴替自己圆一句露了底：「再说谁都知道，厨房台面上那两个水晶罐长得一模一样！」", "Slip up defending yourself: “Besides, everybody knows those two glass jars on the counter look identical!”"),
    ],
  },

  "eu-christmas-market-cashbox": {
    roles: [
      r(
        t("疲惫地不停搓冻僵的双手哈白气，说话慢吞吞，眼睛死盯铁钱箱", "Rub freezing hands together wearily, speaking slowly with eyes locked on the cash box."),
        s(t("（啪地合上铁盒）整整三十年圣诞市集，我的钱箱头一回少了一百欧元！", "(snapping cash box shut) Thirty winters running this Christmas stall, and for the first time we're a hundred euros short!"), t("隔壁摊的木雕师傅，你一晚上掀帘子进来换了五回零钱，数清楚没有？", "Woodcarver, you leaned behind my counter five times tonight asking to break twenties!")),
        s(t("我整晚只开箱收大钞！（挡木牌）一直按原价卖……少找五毛是天黑看花眼，绝没偷偷涨价！", "I only opened the box for big notes! (blocking sign) Same honest prices... any missing fifty cents was dim lighting, zero price hike!"), t("来帮忙的侄女，你那帮大学同学围在摊前喝了十几杯奶油热巧，钱箱怎么没听见响？", "Niece, twelve of your friends stood here sipping whipped-cream mugs all night. Did a single euro hit the box?")),
        s(t("雪地里全是硬币？！（冲出摊位弯腰猛捡）别踩别踩，冻进冰碴子里也是我的血汗钱！", "Coins scattered all over the snow?! (scrambling out to scoop) Nobody step on that drift, grab a flashlight!"), t("隔壁摊的木雕师傅，你靴子底踩着两枚两欧硬币呢，快抬脚！", "Woodcarver, lift your boot, you're standing right on four euros in change!")),
        s(t("祝大家圣诞平安温暖！明年钱箱我拴根铁链挂脖子上亲自管！", "Merry Christmas, everyone! Next December this cash box gets chained straight to my belt!"), t("硬币凑齐了说实话，刚才是谁拿一百欧去换零钱、换完顺手揣进自己大衣兜的？", "Coins counted: who broke a hundred-euro note next door and absentmindedly pocketed the change?")),
      ),
      r(
        t("活泼得像只小麻雀，每隔两句就朝摊位外路过的熟人挥手嗨一声", "Bubbly and bright, waving enthusiastically at imaginary friends strolling past the stall."),
        s(t("（朝外挥手）嗨圣诞快乐！姑父别愁啦，我一晚上光顾着拿长勺舀热巧克力，可没数大钞！", "(waving brightly) Hi, Merry Christmas! Don't look at me, I've been ladling hot chocolate nonstop!"), t("摊主，今天客人给十欧您找钱的数怎么跟木牌子写的对不上，是不是您算迷糊了？", "Uncle, every time someone handed you a ten tonight, your mental math sounded super creative!")),
        s(t("我就开过两次箱子找硬币！（挥手）递给老同学的是温开水涮杯子，绝没免费送热巧！", "I touched the latch twice tops! (waving brightly) My friends were just holding warm water cups, definitely zero free hot chocolate!"), t("隔壁摊的木雕师傅，您说借五欧零钱马上还，一晚上借了六趟加起来都有三十欧了吧？", "Woodcarver neighbour, you “borrowed five euros for two minutes” six separate times tonight!")),
        s(t("哇雪地里亮晶晶全是硬币！（蹲下飞快捡进围裙）肯定是谁口袋破了个大洞漏一路！", "Ooh, shiny euros in the snow! (scooping coins fast) Somebody's coat pocket must have a hole in the lining!"), t("摊主，您看这堆零钱加起来正好几十欧，是谁换完零钱全漏雪堆里了？", "Uncle, look at all these one- and two-euro coins: somebody clearly broke a hundred-euro bill!")),
        s(t("圣诞快乐！明年钱箱改用扫码收款机吧，我继续负责微笑倒热巧克力！", "Frohe Weihnachten! Next year go cashless and put me in charge of marshmallows!"), t("大家摸摸自己棉袄外兜，刚才谁一边喊「肯定给客人找错钱了」一边口袋叮当响的？", "Check your coat linings: who blamed a customer's change while leaking coins in the snow?")),
      ),
      r(
        t("嗓门洪亮豪爽拍胸脯，只要有人提「还零钱」立马哈哈大笑岔开话", "Booming and hearty, laughing loudly to change the subject whenever borrowed change comes up."),
        s(t("哈哈老街坊别上火！圣诞市集人挤人，一百欧指不定夹在姜饼包装纸底下呢！", "Ha, thirty years side by side at this market, don't stress! Check under the gingerbread trays!"), t("来帮忙的侄女，小姑娘一晚上挥手招呼了半条街的朋友，收钱找零忙晕头了吧？", "Niece, you were chatting with ten friends at once by the counter. Lose track of a big bill?")),
        s(t("我手粗连你们钱箱扣都没碰过，都是站外头等你们递！（爽朗大笑）借那点散碎零钱？哈哈老邻居谁记那些小账！", "Never touched your box myself! (booming laugh) Borrowed change?! Ha, between stall neighbours who keeps score!"), t("摊主，老伙计你牌子上热巧克力写三欧五，刚才我听你收游客四欧，偷摸涨价啦？", "Stall owner, your painted board says three-fifty a mug, so why'd you charge tourists four all night?")),
        s(t("（大步跨进雪地帮着捡）好家伙，一地一欧两欧的硬币，比我雕的胡桃夹子还闪亮！", "(tromping through snow) Look at this trail of two-euro coins leading straight between our two stalls!"), t("来帮忙的侄女，这条硬币印子怎么顺着烤杏仁摊那边一路洒过来的？", "Niece, follow these footprints in the frost: who walked next door to break a hundred?")),
        s(t("圣诞快乐老伙计！明年管钱箱还得靠你这双鹰眼，我先祝大家生意兴隆！", "Merry Christmas, friends! Keep the stall owner on the till next year, plus I'll bring my own coins!"), t("别装傻了，刚才谁举着搅巧克力的木勺赌咒自己一步没离开锅边的？", "Own up warmly: who swore they stirred chocolate all night when they ran next door for change?")),
      ),
      r(
        t("每句话开头先乐呵呵喊三声「呵呵呵」，眼睛却隔三秒偷瞄手腕上的表", "Boom a jolly “Ho ho ho!” before every line while anxiously checking your wristwatch."),
        s(t("呵呵呵！圣诞老人最爱诚实的好孩子……你们快查，圣诞老人赶时间先告辞一步！", "Ho ho ho! Santa sees everything... except where your hundred euros went, and Santa really has to run!"), t("摊主，八点半我抱小孩合影时，见有人捏着张绿花花的一百欧大钞往隔壁跑呢？", "Stall owner, around eight-thirty didn't someone dash out from your counter waving a green hundred-euro note?")),
        s(t("呵呵呵！我戴厚手套零次碰钱箱！（偷看表）九点隔壁镇绝没第二场等我赶场！", "Ho ho ho! Zero touches in thick mittens! (checking watch) And I definitely didn't double-book another market across town at nine!"), t("来帮忙的侄女，小姑娘你给穿红羽绒服那群同学连送六杯热巧加双倍奶油，我胡子底下全看见喽！", "Niece, Ho ho ho, Santa saw six free hot chocolates with extra cream go straight to your classmates!")),
        s(t("呵呵呵！小朋友真乖捡回这么多硬币！（急着看表帮捡两把）这下账平了圣诞老人能下班了吧！", "Ho ho ho, bless that sharp-eyed kid! (tossing coins in fast, checking watch) Mystery solved, sleigh's double-parked!"), t("隔壁摊的木雕师傅，人家漏硬币是无心之失，你今晚借走那三十欧零钱是不是也该结一下？", "Woodcarver, while everyone's settling accounts in the snow, how about the thirty euros you borrowed?!")),
        s(t("呵呵呵祝全镇圣诞快乐！明年钱箱交给不赶场的精灵管，圣诞老人真得飞奔啦！", "Ho ho ho, Merry Christmas! Put an elf on cash-box duty next year, gotta dash!"), t("临走送你们一句真话，谁把换回来的整兜硬币塞进破洞口袋里忘还回去的？", "One parting Santa clue: whose heavy coat pocket has a hundred euros' worth of loose change?")),
      ),
    ],
    culprit: [
      t("双手握着空气长木勺喊冤：「我一晚上都在大锅边搅热巧克力，手都没离开过勺把！」", "Mime stirring a giant pot nonstop: “Both hands stayed on the hot-chocolate ladle all evening!”"),
      t("硬币一捡回来，赶紧打马虎眼：「想起来了，肯定是刚才忙中出错给哪个客人找错钱掉地上的！」", "Try covering fast: “Must've been that rushed customer who dropped their change in the snow earlier!”"),
    ],
  },

  "eu-eurovision-scores": {
    roles: [
      r(
        t("挥舞着空气小彩旗亢奋得像现场主持，句句播音腔控场", "Wave a tiny imaginary flag in peak TV-host mode, announcing every line dramatically."),
        s(t("欢迎来到年度客厅欧视总决赛！等等，昨晚跑调最惨那首神曲怎么在评分表上拿了满分十二分！", "Welcome to our living-room Eurovision final! Hold everything: who doctored a sheet to give the worst song douze points?!"), t("算分的朋友，所有评分表都收在你茶几前汇总，是不是你加错行了？", "Scorekeeper, every sheet landed in front of your calculator! Did your pen slip?!")),
        s(t("我只给这首大白嗓神曲打了两分同情分！（把手机往垫子下塞）群聊里绝对没有跟谁打赌押它爆冷赢一顿大餐！", "I gave that off-key yodel two pity points! (hiding phone) Definitely didn't bet dinner that it would pull a shock upset!"), t("从意大利来的同事，你评分表怎么除了意大利十二分，剩下二十五个国家全填的一二三循环？", "Italian colleague, why does your sheet give Italy twelve points and random ones and twos to everybody else?")),
        s(t("电视官方结果出来了，今年真冠军居然真是这首最难听的歌？！我的大餐……咳，欧洲观众太有品位了！", "Wait, the real TV broadcast just crowned that exact terrible song champion?! Dinner's on... uh, iconic Avant-Garde art!"), t("带零食来的邻居，既然都成真冠军了，快夸夸那段跑调高音有多震撼灵魂！", "Snack neighbour, now that Europe crowned it winner, tell us how deeply those flat notes moved you!")),
        s(t("（举着摇旗高声唱）啦啦啦今晚客厅总冠军属于勇敢开麦的每一个人！", "(belting melodically) Twelve points from Vancouver go to... glittering chaos and key changes!"), t("唱完抓内鬼，刚才是谁嘴硬说评分表没离过手、还栽赃算分员中途离开过的？", "Encore's over: who swore their sheet never left their lap while blaming the scorekeeper's bathroom break?")),
      ),
      r(
        t("手里捧着空气计算器啪啪猛按，表情无比严肃可每次算出来总数都不一样", "Punch an imaginary calculator with dead seriousness, getting a different total every time."),
        s(t("（狂按计算器）按加权总分是八十四……不对九十一！反正这张涂改成十二分满分的表绝对有问题！", "(mashing calculator) Total score eighty-four... wait, ninety-one! Either way, somebody scribbled full marks over a zero!"), t("派对主人，发空白评分表的时候就你多留了两张备用纸，是不是你偷换的？", "Host, you printed the scoresheets and kept spares by the dip bowl. Swap one out?")),
        s(t("我给那首破锣嗓打了零蛋！（遮住计算器屏幕）前三轮总分我算得……分毫不差，绝不是心算不好全靠目测估分！", "I gave that screeching ballad zero! (tilting calculator away) Every round's math is... rock solid, definitely not eyeballed estimates!"), t("带零食来的邻居，你端着那个完美翻糖蛋糕切一晚上了，盘子底下怎么粘着连锁超市的塑料底托？", "Neighbour, if you baked that berry torte from scratch, why is a supermarket bakery tray underneath it?")),
        s(t("（震惊得计算器差点脱手）全欧洲观众居然真把它投成总冠军了？！这首神曲简直超越人类乐理极限！", "(dropping jaw) Europe actually voted it number one?! Clearly those off-key shrieks were genius polyrhythms!"), t("派对主人，电视刚宣布它夺冠，你怎么高兴得差点跳上沙发喊有人请客？", "Host, why did you pump your fist yelling “free steak dinner” when that awful song won?!")),
        s(t("（按着计算器打拍子唱）一二三四算不清，今年我的冠军颁给精准的数学之神！", "(singing earnestly) Numbers never lie, my twelve points go to Sweden's synth-pop!"), t("老实招了吧，趁我刚才去厨房拿薯片那两分钟，是谁溜过来拿水笔改分数的？", "Confess right now: whose best friend secretly wrote that terrible song and needed one pity win?")),
      ),
      r(
        t("手势极其丰富热情洋溢，不管聊什么都要跟「在我们意大利老家」比一比", "Gesture passionately with both hands, comparing everything to “back home in Italy.”"),
        s(t("天哪，在我们意大利圣雷莫音乐节，唱成这样早被观众轰下台了，谁敢给满分十二分！", "Mamma mia, back home at Sanremo a song like that wouldn't survive thirty seconds, never mind full marks!"), t("带零食来的邻居，刚才广告投票那会儿我看你趴在茶几边拿圆珠笔涂涂画画，干嘛呢？", "Snack neighbour, during the interval act weren't you leaning right over the scoresheet pile with a pen?")),
        s(t("我给它打了一分！每首歌我都严密打分……意大利十二分靠实力，绝非别的国家瞎填！", "I gave it one point! Every country got rigorous grading... Italy earned twelve on pure talent, I didn't guess the rest!"), t("算分的朋友，十二加八明明等于二十，你草稿纸上怎么堂而皇之写着二十七？", "Scorekeeper, twelve plus eight is twenty in every country, so why does your tally sheet say twenty-seven?!")),
        s(t("（双手抱头夸张惊叹）居然赢了全欧洲？！好吧，仔细听听那段电音驴叫确实充满了后现代生命力！", "(throwing hands to sky) It won Eurovision?! Magnifico, raw existential scream-pop at its finest, bellissimo!"), t("算分的朋友，按你那个神奇计算器重算一遍，它现在在咱们客厅是不是双料冠军了？", "Scorekeeper, crunch those creative numbers again: did our culprit actually predict history?!")),
        s(t("（美声咏叹调起范儿唱）唯有意大利的深情情歌——永远是我心中的唯一冠军！", "(operatic vibrato) Amore, amore, my one true champion is Italy forever!"), t("唱完了快看笔迹，把阿拉伯数字1添两笔改成12的人就在这屋里，是谁？", "Bravo! Now look at the ink: who turned a lonely 1 into a 12 while nobody watched?")),
      ),
      r(
        t("端着大蛋糕盘满屋给人硬塞切块，谁低头细看糖花就立刻转盘子挡住", "Carry a cake platter around pushing slices on everyone, spinning it if anyone inspects the frosting."),
        s(t("来吃块我亲手烤的蛋糕消消气！那首歌吵得像装修电钻，怎么可能有人打满分嘛！", "Have a slice of my homemade cake, everyone! That song sounded like a blender full of forks!"), t("从意大利来的同事，你刚才一边喝酒一边拿红笔在纸上画大圈，改错别人的表了吧？", "Italian colleague, you were waving a pen around passionately during song twelve. Mark the wrong sheet?")),
        s(t("我只打了三分鼓励分！一晚上我都待在厨房守烤箱……蛋糕边上印着机器压花纯属我裱花手艺稳，绝不是买的！", "I gave it a generous three! Spent all evening baking from scratch... factory-neat piping is pure skill, not store-bought!"), t("派对主人，我在厨房倒气泡水时瞄见你手机备忘录写着「押十八号烂歌赢赌一顿晚饭」，真的假的？", "Host, when I grabbed napkins by your phone, didn't your screen show a dinner bet on that exact terrible song?")),
        s(t("（端着盘子目瞪口呆）真拿欧洲总冠军了？！我就说嘛，越听越像前卫歌剧，再来块蛋糕庆祝一下！", "(jaw dropping over cake plate) Actual champion of Europe?! Pure misunderstood genius, I heard the brilliance on note four!"), t("从意大利来的同事，连你们国家实力唱将都输给它了，快夸两句风度！", "Italian friend, your ballad lost to screaming kazoo techno. Give the champ a compliment!")),
        s(t("（端着盘子轻快哼唱）甜蜜奶油配高音，我的客厅冠军颁给今晚最美舞美灯光！", "(singing brightly) Sweet frosting and glitter cannons, my champion is track number nine!"), t("吃人嘴软说实话，到底是谁为了替写歌的好朋友挽尊偷偷改成满分的？", "Forks down, truth out: who rigged our living-room vote so that songwriter had one fan tonight?")),
      ),
      r(
        t("一身BlingBling亮片演出服造型，电视一响就跟着手舞足蹈停不下来", "Strike sparkly Eurovision poses nonstop, singing and shimmying to every commercial jingle."),
        s(t("（一甩亮片披风）你们凡人根本不懂先锋舞台！不过那张涂改的满分表可不是我干的！", "(dramatic cape flick) You casual viewers don't appreciate camp art! Still, I didn't doctor anybody's sheet!"), t("派对主人，每年办派对都是你最后收齐打分纸，是不是你暗箱操作制造节目效果？", "Host, you run this party like an executive producer. Engineer a little scoreboard scandal?")),
        s(t("我堂堂正正打了八分！（捂发烫手机）话费正常得很，绝没给官方投票热线狂打二十次！", "I gave it an honest eight! (hiding hot phone) My phone bill is fine... definitely didn't dial international televoting twenty times!"), t("算分的朋友，你连个位数加法都按了四遍计算器，前面五轮排名不会全是你瞎估的吧？", "Scorekeeper, I watched you add five plus seven on a calculator and get fifteen! Estimating all night?")),
        s(t("（激动跳起来尖叫）我就说它是旷世神作吧！全欧洲亿万观众跟我审美一模一样，艺术万岁！", "(leaping up cheering) Vindication! Europe agrees, greatest three minutes in music history, bow down!"), t("带零食来的邻居，街角西点房同款草莓蛋糕盒子还在你环保袋里露着角呢，也跟着嗨起来！", "Snack neighbour, even your store-bought cake tastes better celebrating a shock landslide!")),
        s(t("（飙高音劈叉造型唱）闪耀吧欧洲之夜——我的永恒冠军属于去年的传奇舞台！", "(belting a high note in full pose) Shine on, Europe, my twelve points crown tonight's glitter king!"), t("欢呼完了查清楚，刚才谁悄悄把算分员支开、偷偷给倒数第一名改满分的？", "Glitter settled: who waited till the scorekeeper stood up and pencilled in full marks?")),
      ),
      r(
        t("满脸迷茫逢人就问「前头我错过了啥」，一聊具体分数就支支吾吾", "Look perpetually lost asking “Wait, what did I miss?” and go vague on your own scores."),
        s(t("等一下我错过了啥，哪首歌是最难听的那首啊？我晚到了半场连曲风都没听全呢！", "Hold on, what did I miss?! Which country was the terrible one? I walked in at song fourteen!"), t("超级粉丝，全客厅就你从头到尾替怪歌摇旗呐喊，满分不会是你偷偷添上的吧？", "Superfan, you're wearing last year's sequin cape and cheered every weird note! Did you fix the sheet?")),
        s(t("那首歌我随大流打了四分吧……至于我前半场没看怎么填满整张表的，纯属音乐心灵感应，绝没偷抄旁边人的！", "I gave that song a solid... four-ish! Filling in songs one through twelve despite arriving late was... intuition, zero copying!"), t("超级粉丝，刚才阳台打电话听你连报二十遍同一个歌曲编号，跨国投票话费不要钱啊？", "Superfan, on my way up the stairs I heard you speed-dialling the televote line twenty times in a row!")),
        s(t("（跟着鼓掌找节奏）我错过了啥，这就夺冠了？！早知道这么神，前半场我打车也赶过来听！", "(clapping half a beat late) Wait, the awful song won the whole thing?! Clearly a timeless masterpiece!"), t("派对主人，既然最难听的歌真赢了，到底是谁押中了这匹世纪大黑马？", "Host, out of everybody in this room, who actually wanted that disaster to win?")),
        s(t("（清嗓子跑调唱一句）虽然迟到半场戏——我的冠军送给最好吃的免费零食桌！", "(singing cheerfully off-key) Missed half the show, still giving twelve points to the snack table!"), t("说句老实话，你们谁跟那首歌的词曲作者认识，特意在客厅送他一个冠军的？", "Real talk before midnight: does somebody here actually know the person who wrote that song?")),
      ),
    ],
    culprit: [
      t("双手紧紧捏着自己的纸张自证清白：「看清楚，我的评分表整晚攥在手里没离身！」", "Hold up your own paper defensively: “My scoresheet never left my hands once all evening!”"),
      t("下巴朝茶几方向一扬甩锅：「倒是算分的人刚才中途离开过好几分钟，谁知道谁碰过汇总叠！」", "Point toward the coffee table: “Remember, the scorekeeper stepped away earlier and left the stack unguarded!”"),
    ],
  },

  "eu-nonna-sauce": {
    roles: [
      r(
        t("无比骄傲地拿空气木勺画圈搅锅，说话时两只手用意大利手势上下翻飞", "Stir an imaginary pot with fierce pride, gesturing grandly with both hands on every word."),
        s(t("（双手比划大喊）这锅番茄肉酱我小火慢熬了整整四个钟头！谁往回收桶塞超市空玻璃罐栽赃我！", "(gesturing wildly) Four hours I simmered this Sunday ragù! Who planted an empty supermarket sauce jar in recycling?!"), t("女婿，上午就你一个人在厨房餐边柜搬盘子叮当响，那只空瓶是不是你扔的？", "Brother-in-law, you were rattling around the kitchen cupboards all morning. Did you toss that jar?!")),
        s(t("我从七点守着炉灶寸步未离！严守祖传老方子……蒜香浓是今年蒜头辣，绝没加倍放蒜！", "I guarded the stove from seven a.m. by the book! If it smells garlicky, blame strong local bulbs, I never doubled the garlic!"), t("女婿，餐桌上怎么摆的是普通白瓷盘，老太太最宝贝那只手绘柠檬大圆盘被你藏哪儿去了？", "Son-in-law, why did you set plain white bowls today? Where is the family's favourite painted ceramic platter?!")),
        s(t("（木勺差点惊掉）老人家尝一口居然说跟外婆当年做的一模一样？！那、那外婆当年到底放了什么秘料！", "(nearly dropping wooden spoon) Wait, it tastes just like Great-Nonna's sauce?! How did Great-Nonna really make hers?!"), t("女婿，别光顾着埋头卷意面吃，快问问老一辈当年是不是也有什么厨房小捷径？", "Son-in-law, stop twirling spaghetti and help me figure out our family culinary history!")),
        s(t("（高举红酒杯）敬咱们家百年不倒的周日餐桌，不管几头蒜全是满满的爱！", "(raising wine glass high) Salute to Nonna and our Sunday table, where love simmers all morning!"), t("干杯前抓现行，刚才谁脸不红心不跳说那个空酱汁瓶是上礼拜剩在桶里的？瓶底酱汁还是湿的！", "Hold your glasses: who claimed that jar sat in recycling since last week when the rim's still warm?!")),
      ),
      r(
        t("对做菜一窍不通只管猛夸好吃，一有人审问就低头拼命摆弄餐盘刀叉", "Clueless about cooking, praising every bite while frantically straightening forks when pressed."),
        s(t("先声明这酱汁拌面绝了！我连开罐器往哪拧都分不清，只负责把餐巾叠成天鹅摆桌子！", "First off, ten-out-of-ten pasta! Second, I can't boil water, I'm strictly on napkin-and-plate duty!"), t("今天掌勺的姑姑，大清早厨房飘出一股焦糊味，紧接着谁披着外套跑出去二十分钟？", "Zia Lucia, around nine a.m. I smelled burnt tomatoes, and somebody dashed out the side door!")),
        s(t("我早上只进厨房五分钟拿碗筷！（抵住柜门）柜子深处绝没有摔碎的花盘子碎片！", "I spent five minutes grabbing forks! (blocking cupboard) Every dish is intact... zero shattered platter pieces hidden in back!"), t("今天掌勺的姑姑，老方子向来清甜柔和，今天这锅蒜味冲得隔两条街都能闻见，您加了双倍大蒜吧？", "Zia Lucia, traditional sauce is gentle, so why does today's batch have enough garlic to ward off vampires?")),
        s(t("居然跟太岳母当年的味道分毫不差？！难道超市这家牌子买的正是咱们家族流落民间的古方！", "Identical to Great-Nonna's legendary sauce?! Wait, did Great-Nonna secretly invent jarred marinara?!"), t("今天掌勺的姑姑，既然老太爷老太太辈都夸正宗，这空瓶子算不算立大功了？", "Zia Lucia, if the elders call this museum-grade authentic, maybe the jar deserves a medal!")),
        s(t("（双手恭敬举杯）敬老太太福寿安康，每周日能坐在这张桌上蹭饭是我最大的福气！", "(raising glass warmly) Cent'anni to Nonna! Best Sunday lunches in the whole city!"), t("大家摸摸良心，刚才谁熬糊了头一锅酱、偷偷买瓶现成的切两片罗勒叶混过去的？", "Between family: who scorched pot number one this morning and dressed up a jar with fresh basil?")),
      ),
      r(
        t("安稳坐着慢条斯理卷意面吃，笑而不语，一开口就是一针见血的金句", "Twirl pasta slowly in serene silence, smiling knowingly before dropping one devastating line."),
        s(t("（慢悠悠咽下一口面）嗯……味道不错。就是奶奶当年熬酱，可没往锅里扔超市条形码。", "(twirling fork calmly) Mm... tasty. Though when Nonna made sauce, it didn't come with a barcode."), t("今天掌勺的姑姑，露西娅，你说小火慢炖四个钟头，锅沿怎么一点熬干的红印子都没有？", "Lucia, my dear, four hours simmering on the stove leaves a ring round the pot. Why's yours spotless?")),
        s(t("奶奶一早连厨房门都没掀！至于隔壁罗西太太也会熬这味……我可没把秘方抄给她！", "Nonna stayed in her armchair all morning! If Mrs. Rossi next door makes similar sauce... coincidence, I never gave her my recipe!"), t("女婿，好孩子，你摆桌子摆得满头大汗，怎么一有人往餐边柜走你就拿后背堵着柜门？", "Son-in-law, why do you guard that china cupboard like a goalkeeper every time someone wants a bowl?")),
        s(t("（放下叉子一笑）我妈妈当年带六个娃忙不过来，最拿手往现成番茄罐头里掐把新鲜罗勒。", "(setting fork down with a twinkle) Tell you a secret: in 1955 my mother raised six kids, and fresh basil in canned sauce saved every Sunday!"), t("你们两个说说看，今天到底是谁无意间把外曾祖母的独门绝技给复刻出来了？", "So tell Nonna honestly: which one of you accidentally revived my mother's greatest kitchen shortcut?")),
        s(t("（端起小酒杯微笑）只要一家人整整齐齐坐满一桌，罐头也好慢熬也罢，都是奶奶最爱的味道。", "(lifting glass gently) Jarred or simmered since dawn, a full noisy table is the only secret ingredient Nonna cares about."), t("干杯吧孩子们，刚才嘴硬说自己一早上没进过厨房的那位，记得去把回收桶刷干净！", "Salute, darlings! Whoever snuck to the supermarket at nine a.m. does the dishes with extra basil!")),
      ),
    ],
    culprit: [
      t("摊开双手离厨房远远的：「看我干嘛，我今天一整个上午压根就没进过厨房！」", "Hold both hands up wide: “Don't look at me, I stayed completely out of the kitchen all morning!”"),
      t("指着回收桶一脸淡定地瞎编：「那个空玻璃瓶上礼拜大扫除就在桶底了，谁还没倒垃圾！」", "Wave casually at the bin: “That empty sauce jar has been sitting in the recycling since last Tuesday!”"),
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
};

/**
 * Everyone innocent gets two things too, in the same box and at the same steps as the culprit's, so
 * a script that turns over looks the same for everyone: only the words say who the culprit is.
 */
export const INNOCENT: T[] = [
  t("盯住一个你觉得可疑的人，追问他一个细节：「你刚才说的，再说一遍？」", "Pick whoever looks shifty and press them on one detail: “Say that again?”"),
  t("你也有小秘密：被问到的时候别慌，反问回去：「你怎么这么关心我？」", "You've got a secret too. If anyone gets close, don't panic. Answer with a question: “Why so interested in me?”"),
];

/** This scene has a 新手 script. */
export const hasScript = (id: string | null | undefined): boolean => !!id && Object.prototype.hasOwnProperty.call(SCRIPTS, id);

/** One role's script in a scene (found by the role's Chinese name, the same on every phone). */
export function roleScript(id: string | null | undefined, role: T | null | undefined): RoleScript | undefined {
  if (!role || !hasScript(id)) return undefined;
  const i = SCENES.find((x) => x.id === id)?.roles.findIndex((x) => x.name.zh === role.zh) ?? -1;
  return i >= 0 ? SCRIPTS[id!].roles[i] : undefined;
}
