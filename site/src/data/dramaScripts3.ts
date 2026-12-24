import type { T } from "../i18n";
import type { RoleScript, SceneScript, ScriptStep } from "./dramaScripts";

/**
 * 戏精大赏 · 新手台词本, the third book (Dec 22): the spicy scenes that had none, so every scene in the game
 * comes with its lines. Soap opera, not smut: affairs, exes, wills and expense reports, and everyone lying
 * badly. The rules are the first book's (dramaScripts.ts).
 */
const t = (zh: string, en: string): T => ({ zh, en });
const s = (say: T, ask: T, to?: number): ScriptStep => (to === undefined ? { say, ask } : { say, ask, to });
const r = (trait: T, ...steps: ScriptStep[]): RoleScript => ({ trait, steps });

export const SPICY_SCRIPTS: Record<string, SceneScript> = {
  /* ---------------------------------------------------------------- four on stage */

  "palace-poisoned-soup": {
    roles: [
      r(
        t("娇滴滴的，一被怀疑就拿袖子擦眼角：「皇上最疼臣妾了！」", "Be sweet and wounded. When you're doubted, dab your eyes: “But His Majesty loves me best!”"),
        s(t("皇上！这汤臣妾守着炖了三个时辰，怎么会伤您的肚子！", "Your Majesty! I watched over that soup for six hours! How could it hurt you?"), t("总管，汤是你端上来的，半路上停过没有？", "Chief eunuch, you carried it in. Did you stop anywhere on the way?")),
        s(t("臣妾就让他们多放了一点……爱！对，多放了一点爱！", "I only had them add a little extra... love! Yes, an extra spoonful of love!"), t("才人妹妹，你进宫三天，怎么对御膳房那么熟？", "New concubine, you've been here three days. How do you know the kitchens so well?"), 1),
        s(t("胭脂味？宫里谁不擦胭脂！臣妾的头发，一根都不掉！", "Rouge? Everyone here wears rouge! And I never lose a single hair!"), t("宫女，把头抬起来，你的头发怎么少了一绺？", "Maid, chin up. Why's there a strand missing from your hair?")),
        s(t("（跪下）臣妾要是下了药，这辈子再也不撒娇了！", "(kneeling) If I drugged that soup, may I never pout again!"), t("谁敢把这碗汤再喝一口？敢喝的，臣妾就信！", "Who'll take a sip of it right now? Whoever dares, I'll believe them!")),
      ),
      r(
        t("低着头说话，一直捂着胸口，有人靠近就缩一下", "Keep your head down and a hand over your chest. Flinch when anyone comes close."),
        s(t("臣妾刚进宫三天，连汤勺放在哪儿都不知道……", "I've only been here three days. I don't even know where they keep the spoons..."), t("贵妃娘娘，您炖的汤，自己怎么一口都没喝？", "My lady, it was your soup. Why didn't you have a single sip?")),
        s(t("我就是路过，闻了一下！胸口这个？是……护身符！", "I was only passing. I had one sniff! This, on my chest? It's a... lucky charm!"), t("总管，您答应替我说好话，怎么越说越远了？", "Chief eunuch, you promised to put in a good word for me. Where did it go?")),
        s(t("那不是我的头发！我的又细又软……你们看，别、别靠太近！", "That's not my hair! Mine's much finer... look! N-not that close!"), t("宫女，你怎么一直往那只碗上看？", "Maid, why do you keep looking at that bowl?")),
        s(t("（跪下）臣妾想家都来不及，哪有心思害人！", "(kneeling) I'm far too homesick to plot against anybody!"), t("要是搜一搜每个人身上藏了什么，谁最害怕？", "If we were all searched right now, who'd be the most afraid?")),
      ),
      r(
        t("弯着腰谁都不得罪，一听见「银子」就「咳咳咳」", "Stay bowed, offend nobody, and have a coughing fit whenever silver comes up."),
        s(t("奴才该死！奴才端得稳稳当当，一滴都没洒，也……一滴都没尝！", "Forgive me, Your Majesty! I carried it without spilling a drop... or tasting one!"), t("宫女，汤出锅的时候是你看着的，谁来过？", "Maid, you were there when it left the stove. Who came by?")),
        s(t("路上就跟几位娘娘问了个安！手里拿的？是……手帕！", "I only stopped to greet a few ladies! What was in my hand? A... handkerchief!"), t("贵妃娘娘，您昨晚派人去御膳房，吩咐了什么？", "My lady, you sent someone to the kitchens last night. With what orders?")),
        s(t("奴才头上都没剩几根了，哪舍得往汤里掉！", "I've hardly any hair left! I couldn't spare one for the soup!"), t("才人，您这胭脂，怎么跟碗上的一个味儿？", "New concubine, why does your rouge smell just like that bowl?")),
        s(t("（跪下）皇上明察！奴才这张嘴只说好话，不下坏药！", "(kneeling) This mouth has flattered everyone, Your Majesty, and poisoned no one!"), t("谁还剩了药，就悄悄扔了吧，奴才闭着眼睛，好不好？", "Whoever's got the rest of the powder, just drop it. My eyes are closed. All right?")),
      ),
      r(
        t("抖个不停，一有人说「碗」就结巴：「碗、碗、碗没事！」", "Tremble the whole time. Whenever someone says “bowl”, stammer: “The b-b-bowl's fine!”"),
        s(t("奴、奴婢就烧了个火！汤是清清白白的！碗、碗、碗也没事！", "I-I only kept the fire going! The soup was perfectly innocent! And the b-b-bowl's fine!"), t("总管，您端走的时候，往汤里吹了一口气，对不对？", "Chief eunuch, you blew on it as you carried it off, didn't you?")),
        s(t("好几个人进过厨房！碗怎么这么新？洗、洗得干净！", "Lots of people came through the kitchen! Why's the bowl so new? It's j-just very clean!"), t("才人，您那天来厨房，是找吃的，还是找人？", "New concubine, when you came to the kitchens, was it for food, or for somebody?")),
        s(t("奴婢干活都包着头！胭脂更买不起，一个月才二两银子！", "I wear a scarf when I work! And I can't afford rouge on two coins a month!"), t("贵妃娘娘，您今天的发髻，怎么换了一边梳？", "My lady, why's your hair pinned on the other side today?")),
        s(t("（跪下）要是奴婢干的，就罚奴婢天天洗碗、碗、碗！", "(kneeling) If I did it, I'll wash b-b-bowls for the rest of my life!"), t("皇上肚子疼的时候，有人笑了一下，是谁？", "When His Majesty doubled over, somebody smiled. Who was it?")),
      ),
    ],
    culprit: [
      t("哭得最惨，哭着哭着从指缝里看一眼：皇上信了没有？", "Cry the hardest of all, and peek through your fingers to see whether the emperor's buying it."),
      t("有人说要验汤，你就捂住肚子：「哎哟！我也喝了一口！」", "If anyone wants the soup tested, clutch your stomach: “Ow! I had a sip too!”"),
    ],
  },

  "family-downpayment-envelope": {
    roles: [
      r(
        t("三句话不离新家，边说边比画窗帘有多宽", "Bring up your new home in every other sentence, measuring imaginary curtains as you talk."),
        s(t("这名字怎么不是我？！我窗帘都挑好了，奶白色，带一点点亮片！", "That's not my name! I've already picked the curtains! Cream, with just a hint of sparkle!"), t("管账的，信一直在你文件夹里，谁拿出来过？", "Bookkeeper, that letter lives in your folder. Who took it out?")),
        s(t("我就看了一眼金额！贷款？银行说……再等等好消息！", "I only looked at the amount! The mortgage? The bank says... to wait for good news!"), t("刚回国的，你上次说「人人有份」，是什么意思？", "Visiting relative, what did you mean the other day by “a share for everyone”?")),
        s(t("收款人付今晚的饭钱？！那……那这个名字，其实改得挺好！", "The recipient pays for dinner?! Well... maybe that new name isn't so bad!"), t("见证人，你每一页都拍了，快翻翻，原来写的是谁？", "Witness, you photographed every page. Whose name was there before?")),
        s(t("钱应该给最需要的人！就是那个，连窗帘都买好了的人！", "It should go to whoever needs it most! The one who's already bought the curtains!"), t("改名字的人现在站出来，我请 TA 来我家暖房！谁？", "Whoever changed it, own up now and you're invited to the housewarming! Who was it?")),
      ),
      r(
        t("抱着文件夹，谁伸手你就往后一躲：「按流程来！」", "Hug your folder. If anyone reaches for it, step back: “We have a process!”"),
        s(t("这封信我归了档，编了号！收款人这一栏，笔迹都变了！", "I filed this letter! I numbered it! And the recipient's name is in different handwriting!"), t("准备买房的，你上礼拜借我的笔，还了没有？", "Hopeful buyer, you borrowed my pen last week. Did you ever give it back?")),
        s(t("文件夹我寸步不离！里面那张纸？是……目录！别抽出来！", "This folder never leaves my side! That slip of paper? It's the... index! Don't pull it out!"), t("见证人，你拍照的时候，是不是把信抽出来过？", "Witness, did you take the letter out for your photos?")),
        s(t("先声明：我只管账，不当收款人！账单多少？……按流程来！", "For the record: I keep the books. I don't receive anything! How much is the bill? ...We have a process!"), t("刚回国的，你不是说人人有份吗？这一份你要不要？", "Visiting relative, you wanted a share for everyone. How about this one?")),
        s(t("钱该给谁，看账本！账本说……先把今晚的饭钱付了！", "Who should get it? Let's ask the books! The books say... pay for dinner first!"), t("在座的，谁还欠家里的钱？我就随便问问！", "Does anyone here still owe the family money? Just asking!")),
      ),
      r(
        t("特别热情，挨个拍肩膀：「都是一家人！」", "Be overwhelmingly warm. Pat everyone on the shoulder: “We're all family here!”"),
        s(t("哎呀，写谁不一样？都是一家人！……咦，写的是谁？", "Oh, what's in a name? We're all family here! ...Whose name is it, though?"), t("准备买房的，你是房子看好了，还是光看好了窗帘？", "Hopeful buyer, have you found a house, or just the curtains?")),
        s(t("我就看看字写得好不好看！我还有件小事要说，晚点说！", "I only admired the handwriting! There is one little thing I need to bring up. Later!"), t("管账的，你怎么老摸文件夹的最后一页？", "Bookkeeper, why do you keep touching the last page of that folder?")),
        s(t("收款人请客？！都是一家人，这么大的荣誉……应该让给小辈！", "The recipient's treating us?! We're all family! An honour like that should go to... the young ones!"), t("见证人，你拍得最起劲，是不是想当主角？", "Witness, you've been filming the most. Did you want the leading role?")),
        s(t("我看分成几份，人人都有！正好我有个朋友，也算一家人……", "I say we split it! A share for everyone! And I've got this friend, who's practically family..."), t("最近谁手头特别宽？我就是关心一下！", "Is anybody feeling especially generous lately? I'm only asking because I care!")),
      ),
      r(
        t("举着手机拍每个人，像在做节目：「看这里，看这里！」", "Film everybody as if you were hosting a show: “Over here! Look over here!”"),
        s(t("看这里，看这里！历史性的一刻！收款人是……怎么换人了？！", "Over here! Look over here! A historic moment! And the recipient is... wait, who?!"), t("刚回国的，再念一遍好不好？你刚才的表情没拍到！", "Visiting relative, could you read it out again? I missed your face!")),
        s(t("我每一页都拍了！给你看看？不行不行，里面有人……翻白眼！", "I photographed every page! Can you see? No, no! Somebody in there is... rolling their eyes!"), t("管账的，第三页上有个手指印，是谁的？", "Bookkeeper, there's a thumbprint on page three. Whose is it?")),
        s(t("反转了，反转了！谁拿钱，谁买单！谁来？镜头给你！", "Plot twist! Whoever gets the money gets the bill! Who wants it? The camera's on you!"), t("准备买房的，你刚才还抢着要，手怎么放下了？", "Hopeful buyer, a minute ago you were fighting for it. Where did your hand go?")),
        s(t("我的意见：钱给谁都行，别给翻白眼的那位！", "My vote: give it to anyone but the one who rolled their eyes!"), t("最后一个镜头：改名字的人，对着镜头眨眨眼！谁眨了？", "Final shot: whoever changed the name, wink at the camera! Who was that?")),
      ),
    ],
    culprit: [
      t("抢着解释：「长辈嘛，临时改主意很正常！」其实还没人问。", "Explain it before anyone asks: “Elders change their minds all the time!”"),
      t("一说收款人要付饭钱，你马上改口：「我就说嘛，这名字肯定写错了！」", "The moment the recipient has to pay, announce: “I knew it! That name must be a mistake!”"),
    ],
  },

  "family-will-parking": {
    roles: [
      r(
        t("坚持按辈分发言，谁插嘴就敲三下桌子", "Insist that everyone speaks in order of seniority. Knock three times whenever someone interrupts."),
        s(t("肃静！现在宣读：本人名下的……地下二层，四十七号停车位？！", "Order! I shall now read: “I hereby leave you my... parking space. Level two, number forty-seven”?!"), t("住楼上的，信是你从信箱里拿出来的吧？", "Upstairs relative, you took this out of the mailbox, didn't you?")),
        s(t("我拿到的时候是封好的！手机扣着，是因为……屏幕太亮！", "It was sealed when I got it! My phone's face down because... the screen's too bright!"), t("远程参会的，你手里那份打印件，是谁发给你的？", "Relative on video, who sent you that printout?")),
        s(t("遗产是假的，停车位是真的？按辈分，应该……先归主持人！", "The inheritance is fake, but the parking's real? By seniority, it should go to... the chair!"), t("常年开车接送的人，会开车，不等于有停车位，对吧？", "Family chauffeur, having a licence doesn't mean having a parking space, does it?")),
        s(t("我提议：老人家散步回来，我们就说在……排练！鼓掌通过！", "I move that when our elder gets back, we were just... rehearsing! All in favour?"), t("谁把真信藏起来了？按辈分，从小的开始说！", "Who's hiding the real letter? In order of seniority, youngest first!")),
      ),
      r(
        t("怀里抱着一叠信，谁问你都说：「都是广告！」", "Clutch a pile of letters. Whatever anyone asks: “It's all junk mail!”"),
        s(t("我天天上下楼替他收信，就给我念这个？一个停车位？！", "I go up and down those stairs for the mail every single day, and this is what I get? A parking space?!"), t("主持人，你念之前先皱了一下眉，是不是早看过了？", "Chair, you frowned before you started reading. Had you seen it already?")),
        s(t("信我直接放桌上了！怀里这些？都是广告！红戳的那封也是！", "I left it straight on the table! These? It's all junk mail! Even the one with the red stamp!"), t("常年开车接送的人，那天你上来喝水，喝了半个小时？", "Family chauffeur, you came up for a glass of water that day. For half an hour?")),
        s(t("停车位是真的！我不开车，可我能……停自行车！", "The parking's real! I don't drive, but I could... keep my bicycle there!"), t("远程参会的，你人都不在这儿，要停车位停什么？", "Relative on video, you don't even live here. What would you park?")),
        s(t("他一回来，我就说信被风吹乱了！今天……屋里风真大！", "When he's back, I'll say the wind mixed up the letters! It's very... windy in here!"), t("谁的文件套比开会前鼓了？都放到桌上来！", "Whose folder's got fatter since we sat down? Everything on the table!")),
      ),
      r(
        t("委屈巴巴地数：「买菜一百二十趟，看牙三十趟……」", "Sulk, and count up your trips: “Groceries, a hundred and twenty. The dentist, thirty...”"),
        s(t("买菜一百二十趟，看牙三十趟……停车位？早就该是我的了！", "Groceries, a hundred and twenty trips. The dentist, thirty... A parking space? It should've been mine years ago!"), t("主持人，你一趟都没开过，怎么坐得离信最近？", "Chair, you've never driven him once. So why are you sitting closest to that letter?")),
        s(t("信我碰都没碰！停车位我最熟！谁停过？没人停过！", "I never touched the letter! I know that parking space best! Who's been using it? Nobody!"), t("住楼上的，你拆过一封信又粘回去，是哪一封？", "Upstairs relative, I saw you open a letter and glue it shut again. Which one was it?")),
        s(t("四十七号必须归我！它哪儿漏水，我都知道！", "Forty-seven has to be mine! I even know where it leaks!"), t("远程参会的，网都卡住了，你还举手抢？", "Relative on video, you're completely frozen, and your hand's still up?")),
        s(t("他回来我去门口接！第一百五十一趟！你们都别乱说话！", "I'll meet him at the door! Trip number one fifty-one! And not a word from any of you!"), t("说句良心话，这些年，谁请他吃饭最多？", "Be honest, all of you. Who's taken him out for dinner the most?")),
      ),
      r(
        t("说两句就「卡住」两秒不动，再说：「喂？我听得到！」", "Freeze for two seconds every so often, then: “Hello? I can hear you!”"),
        s(t("喂？我听得到！我这份第一行写的是……（卡住）……停车位？", "Hello? I can hear you! The first line on my copy says... (freezes) ...parking?"), t("住楼上的，你怀里那叠信，举高一点，我看不清！", "Upstairs relative, hold those letters up higher. I can't see them!")),
        s(t("我人都不在现场，怎么换？角上的红点？那是……信号！", "I'm not even there! How could I swap it? That red dot in the corner? It's the... signal!"), t("主持人，你的手机怎么一直扣着？翻过来我看看！", "Chair, why's your phone face down? Turn it over and show me!")),
        s(t("停车位我也要！我明年就买车！（卡住）……可能是后年！", "I want it too! I'm buying a car next year! (freezes) ...Or the year after!"), t("常年开车接送的人，上个月停在那儿的白车，是谁的？", "Family chauffeur, there was a white car in that spot last month. Whose was it?")),
        s(t("我提议先道歉，再……（卡住）……再一起吃饭！我点外卖过去！", "I say we apologize first, then... (freezes) ...have dinner! I'll order it from here!"), t("刚才谁小声说了句「幸好没发现」？我这边很清楚！", "Somebody just whispered “Thank goodness, they haven't noticed.” I heard it perfectly. Who?")),
      ),
    ],
    culprit: [
      t("一直催大家签字：「先签，签了再慢慢说！」", "Keep pushing everyone to sign: “Sign first! We'll talk after!”"),
      t("真信在你的文件套里：有人说「文件」，你就坐到文件套上。", "The real letter's in your folder. If anyone mentions documents, sit on it."),
    ],
  },

  "love-wedding-plus-one": {
    roles: [
      r(
        t("强撑着笑，每说一句就小声念：「零意外，零意外。」", "Keep a frozen smile and chant under your breath: “No surprises. No surprises.”"),
        s(t("零意外，零意外……我的伴侣那一栏，怎么是我前任？！", "No surprises, no surprises... why does my plus-one say my ex?!"), t("伴郎，名单归你管，你给我管出一个前任？", "List keeper, you were in charge of this. And you've given me an ex?")),
        s(t("我没改过表格！我就……问了一句来不来！纯属礼貌！", "I never touched that spreadsheet! I only... asked whether they'd come! To be polite!"), t("前任的朋友，我今天穿什么，你跟 TA 说了没有？", "Friend of the ex, did you tell them what I'd be wearing?")),
        s(t("带新对象来？！比我好看吗？……我随便问问！零意外！", "Bringing someone new?! Better looking than me? ...Just curious! No surprises!"), t("主持人，明天你要是念错一个名字，后果你知道吧？", "Host, if you say one wrong name tomorrow, you know what happens?")),
        s(t("明天的方案：笑。不管谁进来，都笑。笑完……锁门！", "Tomorrow's plan: smile. Whoever walks in, smile. And then... lock the doors!"), t("谁最希望明天出乱子？现在说，还能退份子钱！", "Who here actually wants a disaster tomorrow? Say so now and you'll get your gift back!")),
      ),
      r(
        t("抱着平板，谁想往右滑就按住：「表格不会撒谎！」", "Hug your tablet. If anyone tries to scroll right, stop them: “The spreadsheet doesn't lie!”"),
        s(t("表格不会撒谎！四个人，同一个伴侣……这位还真忙！", "The spreadsheet doesn't lie! Four guests, one plus-one... somebody's popular!"), t("主持人，四段介绍你都练好了，你早就知道？", "Host, you'd already rehearsed all four introductions. Did you know?")),
        s(t("我只改过桌号！右边那一列？是……花的品种！别滑！", "I only changed the table numbers! The column on the right? That's... the flowers! Don't scroll!"), t("新人，昨晚十一点打开过表格的，是你吧？", "Newlywed, it was you who opened the spreadsheet at eleven last night, wasn't it?")),
        s(t("真要来？得加两把椅子，份子钱也得重算……桌数！重算桌数！", "They're really coming? That's two more chairs, and I'll have to redo the gift mon... the seating! The seating!"), t("前任的朋友，他们开车来吗？停车位我还没排！", "Friend of the ex, are they driving? I haven't done the parking!")),
        s(t("明天我守门口！前任一律坐十八号桌，洗手间旁边！", "Tomorrow I'm on the door! All exes sit at table eighteen. By the washroom!"), t("最后改表格的人，光标还停在那儿呢，是谁？", "Whoever edited it last, your cursor's still blinking in there. Who is it?")),
      ),
      r(
        t("一直练介绍词，念错一个名字，就大声咳嗽", "Keep rehearsing your introductions. Each time you get a name wrong, cough loudly."),
        s(t("「让我们欢迎她的伴侣，他的伴侣，和……」怎么是同一个人！", "“Please welcome her partner, his partner, and...” Why is it the same person?!"), t("前任的朋友，这位名人到底是谁？给我讲讲！", "Friend of the ex, who is this celebrity? Tell me everything!")),
        s(t("我只管念，不管改！稿子上的旧名字？咳咳！那是……艺名！", "I only read it out, I don't edit it! The old names in my script? Cough, cough! They're... stage names!"), t("伴郎，你说「名单包在我身上」，包到哪儿去了？", "List keeper, you said “leave the list to me”. So where did you leave it?")),
        s(t("前任加新对象？那就是五段介绍！我得……再找一份旧稿子！", "The ex, plus one? That's five introductions! I'll need... another old script!"), t("新人，明天要是撞见了，你是握手还是拥抱？我好写词！", "Newlywed, if you run into them tomorrow, is it a handshake or a hug? I need to write it in!")),
        s(t("交给我！更尴尬的婚礼我都主持过，新娘最后……还是来了的！", "Leave it to me! I've hosted worse. The bride did... turn up in the end!"), t("我现场练一段：「欢迎前任——」谁脸红了？", "Let me rehearse one now: “Please welcome... the ex!” Who's blushing?")),
      ),
      r(
        t("手机一震你就按掉，边按边说：「我就是个传话的！」", "Silence your phone every time it buzzes: “I'm only the messenger!”"),
        s(t("我就是个传话的！TA 要是知道自己有四个对象，得笑疯！", "I'm only the messenger! If they knew they had four partners, they'd die laughing!"), t("新人，你邀请 TA 的时候，用的是公事的语气吗？", "Newlywed, when you invited them, was it strictly business?")),
        s(t("我没碰表格！我就发了张合影……发了个表情！就一个表情！", "I didn't touch the spreadsheet! I only sent a group pho... an emoji! One emoji!"), t("主持人，你问过我 TA 单不单身，帮谁问的？", "Host, you asked me whether they were single. Who was that for?")),
        s(t("TA 真要来？那……那我想介绍给 TA 的那位，也得来！", "They're really coming? Then... so is the person I wanted them to meet!"), t("伴郎，十八号桌还能再加一个人吗？", "List keeper, can table eighteen take one more?")),
        s(t("我来挡！TA 一进门，我就带 TA 去参观……停车场！", "I'll head them off! The minute they walk in, I'll show them round... the parking lot!"), t("我们四个里，谁手机里还留着 TA 的照片？", "Out of the four of us, who's still got a picture of them?")),
      ),
    ],
    culprit: [
      t("有人说要查修改记录，你就喊：「先练走位！时间不够了！」", "If anyone mentions the edit history, shout: “Let's rehearse the entrance! We're running late!”"),
      t("戒枕被你弄丢了：一有人提「戒指」，你就把包抱紧。", "You've lost the ring pillow. Whenever anyone says “ring”, hug your bag."),
    ],
  },

  "love-honeymoon-refund": {
    roles: [
      r(
        t("反复说「我只要拿回本金」，一提旅行多少钱，就猛喝水", "Keep saying “I just want my money back.” Whenever the price comes up, take a long drink of water."),
        s(t("我只要拿回本金！谁点的鹅肝？蜜月退了，怎么退出一顿饭？", "I just want my money back! Who ordered the foie gras? We cancelled a honeymoon. Why is there dinner?"), t("帮忙退款的，我让你退钱，你给我退成一条餐巾？", "Refund helper, I asked for my money, and you got me a napkin?")),
        s(t("我就付了钱！付了多少？……（喝水）很多！反正很多！", "All I did was pay! How much? ...(drinks) A lot! Let's just say a lot!"), t("订行程的，酒店是你选的，非得带海景浴缸吗？", "Ex who booked, you chose the hotel. Did it really need an ocean-view bathtub?")),
        s(t("主菜另算？！我要本金，不要牛排！……是几分熟的？", "Mains are extra?! I want my money, not a steak! ...How's it cooked?"), t("共同朋友，你穿得这么隆重，今晚你请？", "Mutual friend, you're very dressed up. Are you treating us?")),
        s(t("跟你说句实话：旅行没那么贵，是我……说得有点贵。", "The truth is, the trip wasn't that expensive. I just... made it sound that way."), t("谁收到过兑换确认的邮件？打开邮箱，谁先来？", "Who got a confirmation email? Open your inboxes. Who's first?")),
      ),
      r(
        t("手机一响就手忙脚乱地按掉，再装没事：「我最讨厌浪费。」", "Keep fumbling to silence your phone, then act natural: “I just hate waste.”"),
        s(t("我最讨厌浪费。可是蜡烛都点上了……不吃，更浪费。", "I just hate waste. But they've lit the candles... it'd be a waste not to eat."), t("共同朋友，你跟服务员怎么那么熟？", "Mutual friend, how come you know the waiter so well?")),
        s(t("行程是我订的，取消也是我点的！什么音乐？没有啊！（按手机）", "I booked it and I cancelled it, that's all! What music? There's no music! (jabs at phone)"), t("出钱的，你说的价钱，怎么比订单上多一个零？", "Ex who paid, why has your price got one more zero than the booking?")),
        s(t("最低消费？我最讨厌浪费……那就再点一瓶，凑个整！", "A minimum spend? I just hate waste... so let's get another bottle and round it up!"), t("帮忙退款的，手续费到底多少？你上次说的不是这个数！", "Refund helper, how much was the fee, really? That's not what you said last time!")),
        s(t("我交代：旅行的歌单我没删。不是舍不得你，是……舍不得歌。", "I confess: I kept our playlist. It isn't you I'd miss. It's... the songs."), t("这四道开胃菜全是我爱吃的，是谁选的？", "These four starters are all my favourites. Who picked them?")),
      ),
      r(
        t("说话飞快，举着看不见的截图：「有图有真相！」", "Talk fast and wave invisible screenshots: “I've got receipts!”"),
        s(t("有图有真相！我提交的是退款，回来的是……烛光晚餐？", "I've got receipts! I sent in a refund request, and what came back was... dinner by candlelight?"), t("订行程的，你取消的时候，是不是勾了什么「惊喜方案」？", "Ex who booked, when you cancelled, did you tick a box called “surprise me”?")),
        s(t("我就点了个「提交」！手续费？手续费那张……截图糊了！", "All I did was click Submit! The fee? That screenshot's... a bit blurry!"), t("共同朋友，那天你问我要过订单号，干什么用？", "Mutual friend, you asked me for the booking number that day. What for?")),
        s(t("主菜我算过了：除以四，每人……算了，我数学不好！", "I've worked out the mains: divide by four, that's... never mind, I'm bad at maths!"), t("出钱的，你最会算账，要不你来结？", "Ex who paid, you're so good with money. Why don't you get this one?")),
        s(t("我坦白：中间有一点点钱，在我这儿……散了个步！", "I'll be honest with you both: a tiny bit of the money... stopped off at my place!"), t("换得这么熟练，肯定不是第一次，对吧？是谁？", "Whoever did this knew exactly how. It wasn't your first time, was it? Who?")),
      ),
      r(
        t("穿得最隆重，一直整理领口，逢人就说：「我就是来劝和的。」", "You're overdressed. Keep adjusting your collar: “I'm only here to keep the peace.”"),
        s(t("我就是来劝和的！不过今晚的灯光……挺适合聊天的，对吧？", "I'm only here to keep the peace! Although the lighting's... perfect for a chat, don't you think?"), t("出钱的，都分手了，你怎么还帮 TA 拉椅子？", "Ex who paid, you've broken up. Why did you just pull out their chair?")),
        s(t("退款没经过我！我只经过了……理发店！怎么样，好看吗？", "The refund never went through me! The only thing I went through was... a haircut! Do you like it?"), t("帮忙退款的，你两边传话，有没有漏传什么？", "Refund helper, you carried messages both ways. Did you leave anything out?")),
        s(t("最低消费不怕！吃得久一点，感情就……我是说，劝得久一点！", "Don't worry about the minimum! The longer we eat, the closer... the longer I can keep the peace!"), t("订行程的，你现在还单……还点甜品吗？", "Ex who booked, are you still sing... still having dessert?")),
        s(t("我就一句话：过去的就过去吧，看看旁边，也有人挺好的！", "Just one thing: let the past go. Look around. There might be somebody nice right beside you!"), t("今晚谁最希望大家多坐一会儿？举手！", "Who'd like us all to stay a little longer tonight? Hands up!")),
      ),
    ],
    culprit: [
      t("一直推荐菜，顺嘴提一句：「其实办张会籍，今晚就能打折。」", "Keep recommending dishes, and slip in: “You know, with a membership, tonight would be cheaper.”"),
      t("有人说要查邮箱，你就举杯：「来来来，先干一杯！」", "If anyone wants to check their email, raise your glass: “A toast first!”"),
    ],
  },

  "office-promotion-toast": {
    roles: [
      r(
        t("满口「团队」，笑得特别灿烂，一提「猎头」就看手机", "Talk nonstop about “the team” with a dazzling smile. Check your phone whenever recruiters come up."),
        s(t("两个名字？没关系！我们是团队！团队的胜利，就是……怎么是 TA？！", "Two names? No problem! We're a team! The team's win is... wait, why them?!"), t("候选人乙，你怎么穿得像来领奖的？", "Candidate B, why are you dressed to collect a prize?")),
        s(t("投影我没碰！感言是……给团队准备的！每个人都有一句！", "I never touched the slide! The speech is... for the team! There's a line for everyone!"), t("主管，您跟我说「稳了」，是不是跟每个人都说了？", "Supervisor, you told me it was in the bag. Did you tell everybody that?")),
        s(t("收拾两个部门的烂摊子？！这种机会，我愿意……让给队友！", "Two departments' worth of mess?! An opportunity like that, I'd gladly... give to a teammate!"), t("人事同事，涨薪写进合同了没有？", "HR, is the raise in the contract?")),
        s(t("感谢团队，感谢公司，感谢……收错我邮件、还没说出去的那位！", "I'd like to thank the team, the company, and... whoever got my email by mistake and said nothing!"), t("看着我的眼睛：谁最想让这场选拔重来一次？", "Look me in the eye, everyone. Who'd love this whole thing to start over?")),
      ),
      r(
        t("嘴上说「功劳是大家的」，手里的报告死活不让人看封面", "Say “The credit's everyone's” while making sure nobody sees the cover of your report."),
        s(t("功劳是大家的！……不过，我的名字怎么比 TA 的小一号？", "The credit's everyone's! ...But why's my name in a smaller font?"), t("人事同事，正式公告上，到底写的是谁？", "HR, whose name is on the official notice?")),
        s(t("我今天没碰过电脑！报告的封面？封面……还在设计！", "I haven't touched a computer all day! The cover of my report? It's... still being designed!"), t("候选人甲，你这段话练得真熟，对着镜子练了几天？", "Candidate A, that was very smooth. How many days in front of the mirror?")),
        s(t("功劳是大家的，烂摊子……也是大家的！我就不争了！", "The credit's everyone's. And the mess is... everyone's too! I won't fight for it!"), t("主管，您经验最丰富，要不您亲自来？", "Supervisor, you've got the most experience. Why not do it yourself?")),
        s(t("得不得奖没关系，奖杯放在……大家看得见我的地方就行！", "I don't mind who wins, as long as the trophy goes... somewhere everyone can see me! It! See it!"), t("今天早上，谁是第一个进会议室的？", "Who was first into this meeting room this morning?")),
      ),
      r(
        t("一直说「绝对公平」，越说越快，说完擦一把汗", "Keep saying “absolutely fair”, faster and faster, then wipe your forehead."),
        s(t("绝对公平！绝对公平！出来两个人，就是……公平的两倍！", "It was absolutely fair! Absolutely fair! Two winners is just... twice as fair!"), t("人事同事，这页投影，是从你电脑里放出来的吧？", "HR, that slide came off your computer, didn't it?")),
        s(t("我只看过草稿！投票绝对公平，一人一票！……差不多一人一票！", "I only saw a draft! The vote was absolutely fair! One person, one vote! ...More or less!"), t("候选人乙，你说不争功，怎么准备了三页感言？", "Candidate B, you don't want the credit. So why three pages of speech?")),
        s(t("位子只有一个，烂摊子有两个！谁上？别都看我！", "There's one job and two disasters! Who wants it? Don't all look at me!"), t("候选人甲，你的团队精神呢？快拿出来！", "Candidate A, where's that team spirit of yours? Now's the time!")),
        s(t("我宣布，今天没有输家！只有……还没通知到的人！", "I declare that nobody lost today! There are only... people we haven't told yet!"), t("谁改的投影？现在承认，我绝对公平地处理！", "Who changed the slide? Own up now and I'll be... absolutely fair about it!")),
      ),
      r(
        t("说话像念公文，一被追问就说：「以正式公告为准。」", "Talk like a memo. When you're pressed: “Please refer to the official notice.”"),
        s(t("以正式公告为准！公告上只有一个名字，投影……是自由发挥！", "Please refer to the official notice! It has one name on it. The slide was... improvising!"), t("主管，投影昨晚存了一版新的，是您存的吗？", "Supervisor, somebody saved a new version last night. Was it you?")),
        s(t("公告一直锁在我抽屉里！涨薪多少？……以正式公告为准！", "The notice has been locked in my drawer! How big is the raise? ...Please refer to the official notice!"), t("候选人甲，上个月你问过我离职流程，忘了？", "Candidate A, last month you asked me how to resign. Have you forgotten?")),
        s(t("提醒各位：涨薪目前是……口头的！非常有诚意的口头！", "A reminder to all: the raise is currently... verbal! Very sincerely verbal!"), t("候选人乙，现在还要不要？我这儿可以登记！", "Candidate B, do you still want it? I can put your name down right now!")),
        s(t("人事部感谢各位参与！本人没有准备感言……（掏出稿子）真的！", "HR thanks everyone for taking part! I have prepared no remarks... (takes out notes) Truly!"), t("请如实回答：谁的电脑里，有两份贺词？", "For the record: whose computer has two copies of that slide?")),
      ),
    ],
    culprit: [
      t("每次有人说「出错」，你就补一句：「那是不是该重新选一次？」", "Whenever someone says “mistake”, add: “So shouldn't we do it all over again?”"),
      t("有人说要看修改时间，你就带头鼓掌，鼓到没人说话。", "If anyone wants to see when the slide was changed, start a round of applause, and don't stop."),
    ],
  },

  "office-expense-yacht": {
    roles: [
      r(
        t("开口就是「艰苦朴素」，一提「日程」就转移话题", "Preach about keeping things modest. Change the subject whenever the schedule comes up."),
        s(t("艰苦朴素！我批的是盒饭！三十份盒饭，怎么漂到海上去了？！", "Keep it modest, I said! I approved boxed lunches! Thirty of them! How did they get out to sea?!"), t("财务审核员，每张小票你都看，这么大一艘船没看见？", "Expense reviewer, you check every receipt. You missed a whole yacht?")),
        s(t("我签字的时候，写的是「团队活动」！日程？来，看看今天的天气！", "When I signed it, it said “team activity”! The schedule? Let's talk about the weather!"), t("行政同事，供应商怎么管你叫「亲爱的」？", "Office administrator, why does the supplier call you “darling”?")),
        s(t("停车场边上的船？艰苦朴素！正好……切个蛋糕！", "A boat by a parking lot? How modest! Just the place to... cut a cake!"), t("新晋主管，你要的是排面，停车场够不够大？", "New supervisor, you wanted to make an impression. Is a parking lot big enough?")),
        s(t("我提议：在办公室吃盒饭，一起唱……唱一首大家都会的歌！", "I propose boxed lunches in the office, and we all sing... a song everybody knows!"), t("下礼拜三是什么日子？真的没人想起来？", "What's special about next Wednesday? Nobody? Really?")),
      ),
      r(
        t("拿看不见的放大镜看每个人，嘴里一直小声算数", "Peer at everyone through an invisible magnifying glass, muttering sums under your breath."),
        s(t("盒饭十二块，三十份，三百六……加上订金，八千三百六？！", "Lunch, twelve dollars, times thirty, three hundred and sixty... plus the deposit, eight thousand three hundred and sixty?!"), t("部门负责人，这个龙飞凤舞的签名，是您的吧？", "Department lead, that magnificent signature is yours, isn't it?")),
        s(t("我审的时候没有船！我算了三遍！……咖啡那张也是三遍！", "There was no yacht when I checked it! I added it up three times! ...The coffee too!"), t("新晋主管，纪念品订了两百份，我们部门几个人？", "New supervisor, you ordered two hundred souvenirs. How many of us are there?")),
        s(t("船形会议室，按小时收费，一加一等于……等一下，我再算一遍！", "A boat-shaped meeting room, charged by the hour, one plus one is... hold on, let me do that again!"), t("行政同事，这个「友情价」，是谁跟谁的友情？", "Office administrator, it says “friends' rate”. Whose friend, exactly?")),
        s(t("我建议一人带一个菜！成本是零，这个我不用算三遍！", "I say everyone brings a dish! The cost is zero. I don't need to check that one!"), t("谁敢把昨天的小票都掏出来？我自己最后掏！", "Who'll show me every receipt from yesterday? I'll go last!")),
      ),
      r(
        t("电话一响就捂着话筒小声说：「等一下再聊，宝贝。」", "Keep answering your phone in a whisper: “Talk later, sweetie.”"),
        s(t("（捂着电话）等一下再聊，宝贝……各位，船上要不要配香槟？", "(covers phone) Talk later, sweetie... Everyone, would we like champagne with the yacht?"), t("新晋主管，上礼拜问我「哪种船最气派」的，是你吧？", "New supervisor, it was you who asked me which boats look the most impressive, wasn't it?")),
        s(t("我就转发了一张表！合影？什么合影？供应商……喜欢我们的笑容！", "I only forwarded a form! Photos? What photos? The supplier just... likes our smiles!"), t("部门负责人，您日程里那个「重要庆典」，是什么？", "Department lead, your schedule says “important celebration”. What is it?")),
        s(t("停车场那边光线可好了！拍照特别……我是说，开会特别好！", "The light's gorgeous by that parking lot! Perfect for phot... for meetings!"), t("财务审核员，往左站一点，笑一笑！你怎么不笑？", "Expense reviewer, a little to the left. Now smile! Why aren't you smiling?")),
        s(t("供应商那边我去说！请他吃顿饭就行……公司报销吗？", "I'll talk to the supplier! One nice dinner should do it... can I expense that?"), t("还有谁给供应商留过私人电话？不会就我一个吧？", "Who else gave the supplier their private number? It can't just be me!")),
      ),
      r(
        t("特别兴奋，什么都要「有排面」，一提纪念品就脸红", "Get wildly excited, and want everything to be “impressive”. Blush when the souvenirs come up."),
        s(t("游艇？！有排面！……我是说，太不像话了！几层的？", "A yacht?! Impressive! ...I mean, outrageous! How many decks?"), t("行政同事，还有没有比船更有排面的？我就问问！", "Office administrator, do they do anything more impressive than a yacht? Just asking!")),
        s(t("我签的是纪念品！几个杯子而已！印了什么？印了……公司名！", "What I signed was for souvenirs! Just a few mugs! What's on them? The... company name!"), t("部门负责人，您天天讲朴素，昨天怎么试了三套西装？", "Department lead, you're always so modest. So why were you trying on suits yesterday?")),
        s(t("船在岸上怎么了？照片裁一裁，谁看得出来！有排面！", "So what if it's on dry land? Crop the photo and who'd know? Impressive!"), t("财务审核员，船停在岸上，是不是该打对折？", "Expense reviewer, if it's on dry land, shouldn't it be half price?")),
        s(t("我提议上船合影，人手一个杯子！还有……一百七十个备用！", "I say we take a group photo on board, everyone with a mug! And there are... a hundred and seventy spares!"), t("说实话，谁真正想庆祝的，是自己的事？", "Be honest: who was really planning a party of their own?")),
      ),
    ],
    culprit: [
      t("一直说「钱还没付，不算事儿」，还抢着要去接供应商的电话。", "Keep saying “Nobody's paid yet, so it's fine,” and insist on being the one who calls the supplier."),
      t("有人说「取消」，你就马上说：「取消多可惜！来都来了！」", "If anyone says “cancel”, jump in: “What a waste! We've come this far!”"),
    ],
  },

  "crime-auction-empty-frame": {
    roles: [
      r(
        t("嗓门洪亮，什么都当场报价，报完敲一下看不见的锤子", "Boom like an auctioneer, put a price on everything, and bang an invisible gavel."),
        s(t("下一件拍品，起拍价五万！请看……画呢？！空画框，起拍价……多少？", "Our next lot, opening at fifty thousand! Behold... where's the painting?! One empty frame, opening at... what?"), t("收藏家，你在画前站了二十分钟，画那时候还在吗？", "Collector, you stood in front of it for twenty minutes. Was it still there?")),
        s(t("我进来就试了试麦克风！一个人，两分钟，成交！那个账号？不认识！", "I only came in to test the microphone! Alone, two minutes, sold! That bidding account? Never heard of it!"), t("装裱师，画框背后那四颗钉子，谁拔的？", "Framer, there were four nails in the back. Who pulled them out?")),
        s(t("贵的是画框？！那我刚才喊的五万，喊的就是画框！一直都是画框！", "The frame's the valuable part?! Then my fifty thousand was for the frame! It was always the frame!"), t("艺术顾问，你说这幅画「价值连城」，是哪座城？", "Art adviser, you told me that painting was worth a fortune. Whose fortune?")),
        s(t("我的眼光，起拍价一百万！有没有人加？没有？那我自己加！", "My eye for art! Opening at a million! Any bids? No? Then I'll bid myself!"), t("藏画的人现在交出来，我给你打八折！谁要？", "Whoever's hiding it, hand it over and I'll give you twenty percent off! Any takers?")),
      ),
      r(
        t("对着空画框一脸深情，说两句就望一眼门口", "Gaze at the empty frame with deep emotion, and keep glancing at the door."),
        s(t("它不见了……就像那年夏天，也有一个人，只留下一张便条。", "It's gone... Someone left me like that, one summer. There was a note then, too."), t("艺术顾问，便条上这个字，怎么跟你的签名一样斜？", "Art adviser, why does the writing on this note lean just like your signature?")),
        s(t("我一个人待在这儿，是在……跟画说话！看门口？我在等外卖！", "I was alone with it, yes. We were... talking! Why the door? I'm expecting a delivery!"), t("拍卖主持，灯黑了一下，开关是你碰的吧？", "Auctioneer, the lights went off for a second. Was that you at the switch?")),
        s(t("旧日历？！难怪我觉得亲切！上面那天，正好是……我们分手那天！", "An old calendar?! No wonder it felt so familiar! The date on it was... the day we broke up!"), t("装裱师，你天天碰这个画框，你早知道它值钱吧？", "Framer, you handle that frame every day. You knew what it was worth, didn't you?")),
        s(t("我买画不看价钱，只看心动！虽然心动……也看走过眼。", "I never look at the price, only at how it makes me feel! Though my feelings... have been wrong before."), t("谁身上的纸筒，比来的时候多了一个？", "Who's carrying one more cardboard tube than they came in with?")),
      ),
      r(
        t("谁要检查画框，你就张开手挡住：「小心！有机关！」", "Whenever anyone wants to look at the frame, throw your arms out: “Careful! It's delicate!”"),
        s(t("小心！别碰画框！画没了不要紧，这画框……可是我修的！", "Careful! Don't touch the frame! Never mind the painting. That frame... I restored that!"), t("拍卖主持，你锤子敲那么响，是不是把画震掉了？", "Auctioneer, you bang that gavel so hard. Did you shake it loose?")),
        s(t("我一个人待了一会儿，上点油！什么掉了？螺丝？……不重要！", "I was alone for a bit, polishing! What fell off? A screw? ...It doesn't matter!"), t("收藏家，你手上是颜料味，还是香水味？", "Collector, is that paint I smell on your hands, or perfume?")),
        s(t("画框最贵？！……四个角都算吗？能不能只算三个角？", "The frame's the valuable part?! ...All four corners? Could we count just three?"), t("艺术顾问，鉴定报告一到，你怎么一点都不吃惊？", "Art adviser, when that report came in, why didn't you look surprised?")),
        s(t("我的眼光就一条：画会旧，画框不会，但是……最好别拆开看！", "My rule is simple: paintings fade and frames don't. But... best not to look inside!"), t("刚才有人小声说「干脆取消吧」，是谁？", "Somebody muttered “Let's just call it off.” Who was that?")),
      ),
      r(
        t("动不动捂着嘴小声打电话：「好的好的，您先吃饭……先出价！」", "Keep taking whispered calls: “Yes, yes, finish your dinn... place your bid!”"),
        s(t("我的神秘买家听到这个消息，非常……（接电话）好的，您先吃饭！", "My mystery buyer will be very... (answers phone) Yes, finish your dinner first!"), t("装裱师，不弄坏框就能把画取下来的，这儿有几个人？", "Framer, how many people here could get it out without a scratch?")),
        s(t("我是进去跟买家视频！买家说我瘦了……说画瘦了！画！", "I was in there on a video call with my buyer! Who said I looked thin... that it looked thin! The painting!"), t("收藏家，你出价的时候，怎么一直看手机里的旧照片？", "Collector, why were you looking at old photos while you were bidding?")),
        s(t("旧日历？！那……我的买家正好缺一本日历！她最爱这种大字的！", "An old calendar?! Well... my buyer happens to need one! She loves the kind with big numbers!"), t("拍卖主持，跟你抬价的那个账号，头像怎么是你？", "Auctioneer, that account kept raising the bids. Why's your face on it?")),
        s(t("我的眼光，买家百分之百信任！她从小就夸我画得好！", "My buyer trusts my eye completely! She's been praising my drawings since I was three!"), t("现在报警的话，谁会第一个说「不用麻烦」？", "If we called the police right now, who'd be the first to say “Don't bother”?")),
      ),
    ],
    culprit: [
      t("动不动就劝：「今天先取消吧，画我来保管……我来找！我来找！」", "Keep suggesting: “Let's cancel for today. I'll look after it... look FOR it! I'll look for it!”"),
      t("画就卷在你的纸筒里：有人看纸筒，你就举起来当望远镜。", "The painting's rolled up in your cardboard tube. If anyone looks at it, use it as a telescope."),
    ],
  },

  "crime-manor-recording": {
    roles: [
      r(
        t("热情得过头，逢人就问「他老人家身体好吗」，边问边折那张关系图", "Be far too affectionate: “And how's his health?” Keep folding up your family tree as you ask."),
        s(t("录音说要改遗嘱？！他老人家身体……还好吧？我好担心！", "The recording says he's changing his will?! Is he... in good health? I'm so worried!"), t("私人助理，录音该几点放，你的日程上没写？", "Personal assistant, when was that supposed to play? Isn't it in your schedule?")),
        s(t("我当时在走廊看祖先的画像！找我自己……找我长得像谁！", "I was in the hall, looking at the portraits! Looking for mysel... for a family resemblance!"), t("老朋友，保险柜前的脚印，怎么跟你的鞋一样大？", "Old friend, those footprints by the safe. Aren't they exactly your size?")),
        s(t("借条是真的？！那……我突然想起来，我跟他也没那么亲！", "The IOUs are real?! Then... now that I think of it, we're not that closely related!"), t("法律顾问，远房亲戚，不用帮着还钱吧？", "Legal adviser, a distant relative doesn't have to help pay, right?")),
        s(t("我对他的心，比血还浓！血缘嘛……还可以再画近一点！", "My love for him is thicker than blood! And as for the blood... I can always redraw it!"), t("擦提示的人，手指上一定有粉笔灰！谁不敢伸手？", "Whoever wiped that hint has chalk on their fingers! Who won't show me their hands?")),
      ),
      r(
        t("什么事都要翻日程本，一提「邀约」，就赶紧翻过去一页", "Look everything up in your schedule. When invitations come up, quickly turn the page."),
        s(t("日程上写的是十二点整！现在才九点！谁按的播放？！", "The schedule says midnight! It's nine o'clock! Who pressed Play?!"), t("远房亲属，八点五十分，您在播放机旁边做什么？", "Distant relative, what were you doing by the player at eight fifty?")),
        s(t("八点五十到九点，我在倒茶！这一页？这一页……粘住了！", "Eight fifty to nine: I was pouring tea! It's all in here! This page? It's... stuck!"), t("法律顾问，您的文件，怎么是今天才打印的？", "Legal adviser, why were your documents only printed today?")),
        s(t("晚宴是假的，借条是真的……我这就给各位，一位一位约时间！", "The dinner's a game, but the IOUs are real... I'll book you all in, one at a time!"), t("老朋友，还款日，我给您写礼拜几？", "Old friend, for your repayment date, which day shall I put?")),
        s(t("他交代的每件事我都记着！……有一件，等他回来再说！", "Everything he's ever asked for is in this book! ...Except one. I'll tell him when he's back!"), t("临时门码用了五次，我们只有四个人，谁进来过两次？", "The door codes were used five times, and there are four of us. Who came in twice?")),
      ),
      r(
        t("说话像在法庭：「请出示书面证据！」手里的笔一直在改文件", "Talk as if you were in court: “Written evidence, please!” Never stop correcting the papers in your hand."),
        s(t("录音不能当遗嘱！要书面的！……我这份，日期稍等一下！", "A recording is not a will! It has to be in writing! ...Like this one. Just let me fix the date!"), t("老朋友，录音一响，你第一个跑去看保险柜，为什么？", "Old friend, the moment it played, you ran to the safe. Why?")),
        s(t("我当时在改……在审文件！有书面证据！日期是今天，不，昨天！", "I was changing... reviewing documents! I have it in writing! Dated today. No, yesterday!"), t("远房亲属，您关系图上这条线，是后来添的吧？", "Distant relative, this line on your family tree. Wasn't it added later?")),
        s(t("借条是书面的，那就有效！一张、两张……请各位坐好！", "The IOUs are in writing, so they count! One, two... everybody, please stay seated!"), t("私人助理，他几点回来？请精确到分钟！", "Personal assistant, when's he back? To the minute, please!")),
        s(t("我用书面形式表示忠心！签好了，日期……先空着！", "I hereby pledge my loyalty in writing! It's signed, and the date is... blank for now!"), t("谁最怕保险柜被打开？请举手，不做记录！", "Who's most afraid of that safe being opened? Hands up. It's off the record!")),
      ),
      r(
        t("反复说「钱嘛，身外之物」，说完就按一下鼓鼓的口袋", "Keep saying “It's only money,” then press down on your bulging pocket."),
        s(t("改遗嘱就改嘛，钱是身外之物！……他有没有说，改给谁？", "So he's changing his will. It's only money! ...Did he say who gets it?"), t("法律顾问，密码提示就写在那儿，你没抄下来？", "Legal adviser, the password hint was right there. You didn't copy it down?")),
        s(t("我在花园散步！口袋里是……纸巾！揉过的！别打开！", "I was out for a walk in the garden! In my pocket? A... tissue! A used one! Don't open it!"), t("私人助理，你的茶壶怎么是凉的？真去倒茶了？", "Personal assistant, your teapot's cold. Were you really pouring tea?")),
        s(t("借条？！钱是身外之物，借条……也算身外之物吧？", "IOUs?! It's only money. And an IOU is... only paper, right?"), t("远房亲属，你脸怎么白了？你也写过一张？", "Distant relative, you've gone pale. Did you write one too?")),
        s(t("我跟他这份交情，是无价的！……所以，能不能先别谈价？", "What he and I have is priceless! ...So could we please not talk about prices?"), t("说句实话，在座的，谁没跟他借过钱？", "Be honest, everyone: who here has never borrowed from him?")),
      ),
    ],
    culprit: [
      t("抢着指挥：「谁都别碰保险柜！万一……万一有机关呢？」", "Take charge: “Nobody touch that safe! What if it's... booby-trapped?”"),
      t("一听到「借条」，你的腿就软一下，扶住旁边的人。", "Whenever someone says “IOU”, go weak at the knees and grab whoever's next to you."),
    ],
  },

  "palace-jade-betrothal": {
    roles: [
      r(
        t("护着印盒，谁靠近就说：「印在人在！」", "Guard your seal box. If anyone comes near: “This seal goes nowhere without me!”"),
        s(t("三份婚书，三个大印，同一块玉佩？！本官的印……没这么忙！", "Three marriage agreements, three seals, one jade pendant?! My seal... hasn't been that busy!"), t("王府管事，你手里那一份，是谁交给你的？", "Household steward, who gave you that copy?")),
        s(t("印在人在！印泥的颜色？本官最近写诗……没写诗！本官不写诗！", "This seal goes nowhere without me! The colour of the ink? I've been writing poe... I do not write poetry!"), t("礼部侍郎，你这份上面，刮掉了谁的名字？", "Deputy minister, a name's been scraped off yours. Whose was it?")),
        s(t("本官来调解：三家各退一步！……怎么都退到门口去了？回来！", "I'll mediate: every family takes one step back! ...Not out of the door! Come back!"), t("宫廷信使，去劝西边那家，跑快一点，别绕路！", "Palace messenger, go and calm down the family in the west. Quickly. No detours!")),
        s(t("玉佩该归最可靠的人！印在人在，玉佩……我也可以帮着看！", "The pendant should go to someone dependable! I guard the seal. I could... guard that too!"), t("最近谁收过谢礼？都把袖子抖一抖！", "Who's been accepting gifts lately? Shake out your sleeves, all of you!")),
      ),
      r(
        t("急得团团转，一提「谢礼」就打哈哈：「小事，小事！」", "Fret and pace. Whenever the gifts come up, laugh it off: “A trifle! A mere trifle!”"),
        s(t("快定下来吧！轿子都到门口了！……怎么门口有三顶轿子？！", "Let's get this settled! The bridal chair's at the gate! ...Why are there three of them?!"), t("信使，三家的婚书都是你送的，你没觉得眼熟？", "Messenger, you delivered all three. Didn't they look familiar?")),
        s(t("我这份是……有人塞给我的！谢礼？小事，小事！两盒点心！", "Mine was... handed to me! The gifts? A trifle! Two boxes of pastries!"), t("女官，没有您的印，谁做得出三份？", "Seal keeper, who could make three of these without your seal?")),
        s(t("我来调解！一家一个新郎，新娘……轮流？不行吗？", "Let me mediate! Each family gets a groom, and the bride... takes turns? No?"), t("侍郎，你说都有备案，三份都备了？", "Deputy minister, you said it's all on file. All three of them?")),
        s(t("玉佩归谁都行，快一点就行！我们家王爷都等睡着了！", "Give it to anyone, just be quick! My prince has fallen asleep waiting!"), t("三家人要是见了面，谁最害怕？你们脸怎么都白了？", "If those three families met, who'd be the most afraid? Why have you all gone pale?")),
      ),
      r(
        t("说话文绉绉，什么都说「有备案」，拿稿子的手抖个不停", "Speak like a scroll and answer everything with “It is on file,” while your papers shake in your hand."),
        s(t("此事有备案！一份、两份、三份……备得，是多了一点！", "This matter is on file! One copy, two, three... perhaps a little too much on file!"), t("女官，印是您盖的，您盖之前看内容吗？", "Seal keeper, you stamped them. Do you ever read them first?")),
        s(t("下官只写过一份！这个刮痕？是……虫子咬的！很痴情的虫子！", "I only ever wrote one! That scratch? It was... a moth! A very heartbroken moth!"), t("管事，你催得这么急，是怕谁变卦？", "Steward, you're in such a hurry. Who are you afraid will change their mind?")),
        s(t("下官来调解！愿天下有情人，终成……三份文书？不对，重来！", "Allow me to mediate! May all who love be joined in... triplicate? No. Let me start again!"), t("信使，你念一下婚书第二行，大声一点！", "Messenger, read out the second line. Louder!")),
        s(t("玉佩应当归有情人。下官当年也……咳！有备案，有备案！", "The pendant should go to true love. I once... ahem! It's on file. It's all on file!"), t("这份婚书墨还没干，昨晚谁没睡觉？", "The ink on this one's still wet. Who was up all night?")),
      ),
      r(
        t("原地小跑着说话，路线越说越乱，一提「茶楼」就傻笑", "Jog on the spot while you talk. Your route gets more tangled every time, and teahouses make you giggle."),
        s(t("报！三家都送到了！三家都很高兴！三家都……都在往这儿赶！", "Reporting! All three delivered! All three families are thrilled! And all three are... on their way here!"), t("侍郎，您说「送一份」，怎么越送越多？", "Deputy minister, you told me to deliver one. How did it turn into three?")),
        s(t("我出了宫门往东，往西，再往东……口渴？没喝茶！嘿嘿，没有！", "Out of the gate, I went east, west, then east again... Thirsty? I didn't stop for tea! Hee hee! No!"), t("女官，您的印盒那天忘在外面，忘了多久？", "Seal keeper, you left your seal box outside that day. For how long?")),
        s(t("我去调解过了！第一家说行，第二家说不行，第三家……请我喝茶！", "I've mediated! The first family said yes, the second said no, and the third... gave me tea!"), t("管事，他们要你退礼，退的是哪一份？", "Steward, they want their gift back. Which one is that?")),
        s(t("玉佩给我吧！我跑得最多！三家加起来，四十里路！", "Give it to me! I did all the running! Forty miles, all three put together!"), t("昨天有人塞给我一个信封，叫我别说出去，是谁来着？", "Somebody slipped me an envelope yesterday and told me to keep quiet. Which of you was it?")),
      ),
    ],
    culprit: [
      t("一直说：「不急！三家的谢礼先收着，日子慢慢挑！」", "Keep saying: “No hurry! Accept all three gifts first, and we'll pick a date later!”"),
      t("有人说要去库房看真玉佩，你就说：「库房今天……盘点！」", "If anyone wants to see the real pendant in the storeroom: “It's closed today for... stocktaking!”"),
    ],
  },

  "palace-vault-echo": {
    roles: [
      r(
        t("一直扒拉看不见的算盘，越算越慌：「数字不会骗人……」", "Flick an invisible abacus, more and more worried: “Numbers don't lie...”"),
        s(t("数字不会骗人！账上有一万两，箱子里有……掌声？！", "Numbers don't lie! Ten thousand in the ledger, and in the chest there's... applause?!"), t("库房总管，箱子多重你都背得出，这只轻了，没觉得？", "Vault keeper, you know what every chest weighs. This one was lighter. You didn't notice?")),
        s(t("上个月我开过一次，是来核对……重算！对，还要再算一个月！", "I opened it once, last month, to check the... to recount! Yes! And it'll take another month!"), t("侍卫，你巡逻的时候，听见过掌声没有？", "Guard, on your rounds, did you ever hear applause?")),
        s(t("十息以后喷彩纸？一、二、三、五……不对，重数！", "Confetti after ten beats? One, two, three, five... no, wait. Start again!"), t("皇族代表，您站近一点，万一彩纸是金的呢？", "Royal delegate, step a little closer. What if the confetti's made of gold?")),
        s(t("（跪下）皇上！金子没少，是……小数点自己往前走了一步！", "(kneeling) Your Majesty! The gold isn't missing! The decimal point just... took a stroll!"), t("谁身上还有旧账没还？数字会说话的！", "Who here still has old debts? The numbers will tell!")),
      ),
      r(
        t("拍一拍什么就报什么的重量，再掸掸自己身上的木屑", "Pat things and announce what they weigh, then brush the sawdust off yourself."),
        s(t("这只箱子该有六百斤！我一抬……飞起来了！它还给我鼓掌！", "That chest should weigh six hundred pounds! I lifted it and it... flew! And then it clapped!"), t("户部官员，您上次来盘点，怎么背着个大布袋？", "Treasury minister, last time you came to count, why did you bring a big sack?")),
        s(t("我天天开，天天锁！木屑？抱箱子蹭的！搬家？谁搬家了？", "I open it every day and lock it every day! The sawdust? From hugging chests! Moving house? Who's moving?"), t("皇族代表，您那把钥匙，怎么是新配的？", "Royal delegate, why's your key brand new?")),
        s(t("都退后！箱子八十斤，弹簧三十斤，彩纸……起码两斤！", "Stand back! The chest's eighty pounds, the spring's thirty, and the confetti's... two at least!"), t("侍卫，你站前面，你穿着盔甲，不怕！", "Guard, you stand in front. You've got armour on!")),
        s(t("（跪下）皇上！真箱子有个豁口，奴才闭着眼睛都认得！", "(kneeling) Your Majesty! The real chest has a chip in it. I'd know it blindfolded!"), t("昨晚谁借过我的手推车？轮子上全是泥！", "Who borrowed my cart last night? The wheels are covered in mud!")),
      ),
      r(
        t("站得笔直，一直摸自己的新腰带，一听见「宫门」就缩脖子", "Stand ramrod straight and keep touching your new belt. Duck whenever someone mentions the gate."),
        s(t("报！无人进出！箱子……自己鼓的掌！腰带？新的，好看吧？", "Reporting! Nobody in or out! The chest... applauded by itself! The belt? It's new. Like it?"), t("皇族代表，昨晚您说来「散步」，散进国库里来了？", "Royal delegate, last night you were “out for a stroll”. Into the treasury?")),
        s(t("钥匙我只用过一次，是进来躲人……躲雨！躲雨！", "I only used my key once, to hide from someb... from the rain! From the rain!"), t("总管，你每天下班都扛着块木板，干什么用？", "Vault keeper, you carry a plank home every night. What for?")),
        s(t("末将不怕彩纸！末将只怕……别让我去宫门口就行！", "I'm not afraid of confetti! I'm only afraid of... just don't send me to the gate!"), t("户部官员，您离箱子最近，您数到几了？", "Treasury minister, you're the closest. What number are you on?")),
        s(t("（跪下）末将要是偷了金子，还用得着赊……还用得着站岗吗？", "(kneeling) If I'd stolen the gold, would I need credit... would I still be standing guard?"), t("昨晚有两个人影抬着箱子，高的那个是谁？", "Last night I saw two shadows carrying a chest. Who was the tall one?")),
      ),
      r(
        t("架子特别大：「本王一句话的事！」说完看看有没有人信", "Be terribly grand: “One word from me is all it takes!” Then check whether anybody believed you."),
        s(t("国库嘛，本王一句话的事！……这箱子怎么不给本王鼓掌？", "The treasury? One word from me is all it takes! ...Why isn't it applauding me?"), t("户部官员，账本拿来我看……这是哪一年的？", "Treasury minister, hand me the ledger... what year is this from?")),
        s(t("本王的钥匙从来没用过！本王在外面吹的……说的话，不算！", "I've never used my key! And whatever I boast... whatever I said outside doesn't count!"), t("侍卫，你的腰带比本王的还贵，哪来的钱？", "Guard, your belt costs more than mine. Where did the money come from?")),
        s(t("喷吧！本王什么场面没见过！……（躲到别人身后）你们先看！", "Let it blow! I've seen everything! ...(hides behind someone) You look first!"), t("总管，这东西会不会弄脏本王的衣服？", "Vault keeper, is this going to ruin my clothes?")),
        s(t("皇兄！金子的事，本王一句话……一句话都没说过！是别人传的！", "Brother! About the gold, one word from me... I never said a word! It's all rumours!"), t("谁认识戏班的人？箱子总不会自己走来吧？", "Who knows somebody in that theatre troupe? The chest didn't walk in by itself!")),
      ),
    ],
    culprit: [
      t("抢着说：「肯定是外面的贼！封了宫门慢慢查，查一年！」", "Say it first: “It was burglars! Lock the gates and investigate. Take a year!”"),
      t("有人说要去隔壁搜，你就大声打喷嚏：「阿嚏！那边灰大！」", "If anyone wants to search next door, sneeze loudly: “Achoo! It's so dusty in there!”"),
    ],
  },

  "show-reunion-cue": {
    roles: [
      r(
        t("一直整理衣服找镜头：「我是来做个了结的。」", "Keep fixing your outfit and finding your best angle: “I'm just here for closure.”"),
        s(t("我是来做个了结的……让我道歉？！该道歉的是 TA！", "I'm just here for closure... and you want me to apologize?! They should be apologizing to me!"), t("嘉宾主持，你手里那份台本，也是这么写的？", "Guest host, does your script say that too?")),
        s(t("就是普通前任！今天这身？随便穿的！也就熨了三遍！", "We're perfectly ordinary exes! This outfit? I just threw it on! I only ironed it three times!"), t("新季嘉宾，你怎么知道我们在哪儿分的手？", "New contestant, how do you know where we broke up?")),
        s(t("同名？！我刚才的眼泪还给我！那是给我自己那位准备的！", "The same name?! I want my tears back! Those were for MINE!"), t("观察员，你说我「放下了」，我放下的是谁？", "Commentator, you said I'd moved on. From whom?")),
        s(t("（对镜头）不管你是哪一位：我过得很好！衣服也很好！", "(to camera) Whichever one you are: I'm doing great! And so is this outfit!"), t("刚才一直在底下发消息的，是谁？发给谁的？", "Somebody's been texting this whole time. Who? And to whom?")),
      ),
      r(
        t("坚持说「我没看过往季」，却总能接上别人的台词", "Insist you've never watched the show, but keep finishing everybody's lines."),
        s(t("我没看过往季！道什么歉？第三季海边那次，还是第五季雨里那次？", "I've never watched the show! Apologize for what? The beach in season three, or the rain in season five?"), t("前季嘉宾，那句「我等你到天亮」，能不能再说一遍？", "Returning contestant, could you say “I'll wait until sunrise” one more time?")),
        s(t("我跟 TA 没有过去！都是……朋友告诉我的！每一集，每一句！", "We have no past! A... friend told me about it! Every episode! Word for word!"), t("主持，正式台本是什么颜色的？我看见你换过一本！", "Host, what colour was the real script? I saw you swap one!")),
        s(t("认错人了？那……我替没来的那位，原谅大家，行吗？", "The wrong person? Then... shall I forgive you all on their behalf?"), t("观察员，这个反转，够不够上热搜？", "Commentator, is that twist good enough to trend?")),
        s(t("（对镜头）我要感谢节目！我从第一季……从今天开始喜欢的！", "(to camera) I'd like to thank the show! I've loved it since season on... since today!"), t("你们谁有八卦账号？我就问问，我想关注！", "Which of you runs a gossip account? Just asking. I'd love to follow it!")),
      ),
      r(
        t("职业微笑，动不动就说「我不偏袒任何人」，一提吃饭就咳嗽", "Keep a professional smile: “I'm not taking sides.” Cough whenever dinner comes up."),
        s(t("欢迎回来！我不偏袒任何人！请四位道歉……怎么我也要？！", "Welcome back! I'm not taking sides! Would all four of you please apologize... why me too?!"), t("观察员，这么肉麻的句子，是你写的吧？", "Commentator, lines this soppy. You wrote them, didn't you?")),
        s(t("我和 TA 只谈过工作！吃饭？咳咳……谁说吃饭了！没点甜品！", "We only ever talked about work! Dinner? Cough, cough... who said dinner? We skipped dessert!"), t("前季嘉宾，你来之前，联系过 TA 没有？", "Returning contestant, did you contact them before you came?")),
        s(t("认错人了！我宣布：刚才的道歉全部作废！……我那句除外！", "Wrong person! I declare all those apologies void! ...Except mine!"), t("新季嘉宾，你又不认识 TA，你哭什么？", "New contestant, you've never even met them. Why are you crying?")),
        s(t("（对镜头）我不偏袒任何人。但是那顿饭……应该 AA！", "(to camera) I'm not taking sides. But that dinner... we should have split it!"), t("台本还是热的，刚打印出来，谁去过打印室？", "The pages were still warm from the printer. Who's been to the print room?")),
      ),
      r(
        t("什么都能总结成一句金句，说完停两秒，等掌声", "Turn everything into a profound one-liner, then pause two seconds for applause."),
        s(t("爱就像提词板：你以为是真心话，其实是别人写的。……（等掌声）", "Love is a cue board: you think it's from the heart, but someone else wrote it. ...(waits for applause)"), t("新季嘉宾，你说没看过，怎么一来就坐冠军的位子？", "New contestant, you've never watched it. So why did you go straight to the winner's chair?")),
        s(t("我没谈过 TA！这些道理……来自一本日记！带锁的那种！", "I never dated them! My wisdom comes from... a diary! The kind with a lock!"), t("主持，你这个表情，叫「一起吃过饭的心虚」，对不对？", "Host, I know that look. It's called “we had dinner once”, isn't it?")),
        s(t("同名不同人！所以说：我们爱的，往往只是一个名字。……（等掌声）", "Same name, different person! You see? Often, all we ever loved was a name. ...(waits for applause)"), t("前季嘉宾，那你的心碎，现在算谁的？", "Returning contestant, so who does your broken heart belong to now?")),
        s(t("（对镜头）了结，就是再也不看 TA 的动态！……大概！", "(to camera) Closure means never checking their posts again! ...Probably!"), t("谁最希望那位前任今天真的来？眼睛别躲！", "Who here was really hoping the ex would turn up? Don't look away!")),
      ),
    ],
    culprit: [
      t("一直追问细节：「展开说说？」边问边在手机上打字。", "Keep asking for details: “Tell us more?” Type on your phone while they answer."),
      t("有人说「匿名稿」，你就按灭手机，抬头看天花板。", "If anyone mentions the anonymous script, switch off your screen and look at the ceiling."),
    ],
  },

  "show-awards-envelope": {
    roles: [
      r(
        t("介绍自己又长又慢，念到别人就飞快带过", "Introduce yourself slowly and at great length. Rush through everything about anyone else."),
        s(t("我，著名主持人、朗诵家、业余潜水员……宣布得奖的是……没写？", "I, celebrated host, reciter, and amateur diver... present the award to... it's blank?"), t("活动制片，信封是你封的，你封了个寂寞？", "Event producer, you sealed these. With nothing in them?")),
        s(t("信封到我手里才一分钟！鞠躬是基本功！获奖理由……略！", "I had them for one minute! Bowing is basic training! And the reasons for the award... skip!"), t("评审代表，分是你打的，打给谁了，你总记得吧？", "Jury representative, you did the scoring. Surely you remember who won?")),
        s(t("我不想得奖！我，著名的，不想得奖的，主持人！", "I don't want an award! I, the celebrated, award-refusing host!"), t("入围嘉宾，你不在乎？那你往后站一步！", "Nominee, you don't care? Then take one step back!")),
        s(t("这个奖我不能要！非要给我的话……请念全名，加上头衔！", "I couldn't possibly accept! But if you insist... my full name, please, with all my titles!"), t("谁的节目单特别厚？翻开给大家看看！", "Somebody's programme is awfully thick. Whose? Open it up!")),
      ),
      r(
        t("嘴上说「我不在乎」，眼睛却死死盯着奖杯", "Say “I don't care about winning” while your eyes never leave the trophy."),
        s(t("没写名字？我不在乎！……那奖杯先放我这儿，行吗？", "No name? I don't care! ...So, shall I look after the trophy for now?"), t("颁奖主持，你拆信封之前，怎么先笑了一下？", "Awards host, why did you smile before you opened it?")),
        s(t("信封我没碰过！鞠躬是……腰椎操！车里？车里没有背景墙！", "I never touched the envelopes! The bowing is... for my back! My car? There's no backdrop in my car!"), t("评审代表，评分册里有一页画了圈，圈的是谁？", "Jury representative, there's a circle on one page of that score book. Round whom?")),
        s(t("我最不想得奖！看我的眼神，多不想！（盯着奖杯）", "Nobody wants it less than me! Look into my eyes! (stares at the trophy)"), t("活动制片，镜头怎么老对着你自己？", "Event producer, why does the camera keep finding you?")),
        s(t("感谢大家没有选我！没有你们，就没有……我那面墙！", "Thank you all for not choosing me! Without you, I'd never have... that backdrop!"), t("谁把自己的名字写在手心里了？摊开看看！", "Who's got their own name written on their palm? Let's see!")),
      ),
      r(
        t("抱着信封打电话，一直说：「镜头够，绝对够！」", "Hug your envelopes and keep telling your phone: “Plenty of camera time! Plenty!”"),
        s(t("（打电话）镜头够，绝对够！……什么？四个信封都没写名字？！", "(on the phone) Plenty of camera time! Plenty! ...What? No names in any of the four?!"), t("入围嘉宾，彩排的时候你来过后台，找什么？", "Nominee, you came backstage during rehearsal. What were you after?")),
        s(t("信封一直在我包里！我就离开了一下，去……问候赞助人！", "The envelopes never left my bag! I only stepped away for a second to... say hello to our sponsor!"), t("颁奖主持，上台前你先拆过一个，对吧？", "Awards host, you opened one before you went on, didn't you?")),
        s(t("我不想得奖，我只想让赞助人……让观众多看两眼！", "I don't want an award! I only want our sponsor... our audience to get a good look!"), t("评审代表，你的本子挡住镜头了，里面到底是什么？", "Jury representative, your book's blocking the shot. What's in there, anyway?")),
        s(t("我把这个奖，献给本次活动的饮用水！镜头再近一点！", "I dedicate this award to our official bottled water! Closer with that camera!"), t("最后一个离开化妆间的是谁？灯都没关！", "Who was last out of the dressing room? You left the light on!")),
      ),
      r(
        t("抱着评分册，镜头一靠近，就「啪」地合上", "Hug your score book, and snap it shut whenever a camera comes near."),
        s(t("不可能！我们评了三轮！得奖的明明是……（啪）不能说！", "Impossible! We judged three rounds! The winner is clearly... (snap) I can't say!"), t("活动制片，名单我亲手交给你的，你给谁看过？", "Event producer, I handed you that list myself. Who did you show it to?")),
        s(t("我只管打分！这个圈？是咖啡印！友情……有情怀的咖啡！", "I only do the scoring! That circle? A coffee stain! From a frien... a friendly café!"), t("入围嘉宾，你差几分我没公布过，你怎么知道的？", "Nominee, I never said how many points you missed by. So how do you know?")),
        s(t("我给自己的「不想得奖」打满分！……不行，要避嫌！", "I give my own not-wanting-it full marks! ...No. Conflict of interest!"), t("颁奖主持，你这个「不想」，演得太想了吧？", "Awards host, wasn't there rather a lot of wanting in your not wanting?")),
        s(t("我拒绝领奖！除非……评审一致通过。我这就问问我自己！", "I must decline! Unless... the jury is unanimous. Let me just ask myself!"), t("真正的名单，谁不想看？举手！", "Who doesn't want to see the real list? Hands up!")),
      ),
    ],
    culprit: [
      t("原名单夹在你的节目单里：拿它扇风，就是不肯借给别人看。", "The real list is hidden in your programme. Fan yourself with it, but never lend it to anyone."),
      t("一有人念「名字现场填」，你就清清嗓子，往前站半步。", "Whenever someone says “fill in name live”, clear your throat and take half a step forward."),
    ],
  },

  "love-wedding-eve-photo": {
    roles: [
      r(
        t("边哭边说，一提「新郎」就脸红，赶紧拿纸巾捂住脸", "Talk through your tears. Whenever someone says “the groom”, blush and hide behind a tissue."),
        s(t("呜呜呜……这个背影，这件外套……我要晕过去了！", "Waaah... that back, that coat... I'm going to faint!"), t("前同事，你身上这件外套，是什么颜色？", "Former colleague, what colour is that coat you're wearing?")),
        s(t("我昨晚喝了两杯就睡了！我提新郎了？我说了什么？！", "I had two glasses and went to bed! I talked about the groom? What did I say?!"), t("伴郎，昨晚十一点，你怎么不接电话？", "Best man, why didn't you pick up at eleven last night?")),
        s(t("绣着字母的围巾？！什、什么字母？……不是我！我不会绣花！", "A scarf with an initial?! W-which letter? ...It's not mine! I can't even sew!"), t("策划，你的流程本上，怎么画满了爱心？", "Planner, why's your notebook covered in hearts?")),
        s(t("亲爱的，你一定要幸福！要是你不嫁……我是说，你快嫁！", "Darling, you have to be happy! And if you won't marry him... I mean, marry him! Quickly!"), t("谁敢说，自己从来没有羡慕过新娘？", "Which of us can say we've never envied the bride?")),
      ),
      r(
        t("拍着胸脯说「包在我身上」，拍完就摸摸口袋，看东西还在不在", "Thump your chest: “You can count on me!” Then quickly check that something's still in your pocket."),
        s(t("我兄弟不是这种人！包在我身上！……这个大堂，怎么有点眼熟？", "He'd never do that! You can count on me! ...Why does that lobby look familiar?"), t("策划，这个礼拜天天跟他待到半夜的，是你吧？", "Planner, you've been with him till midnight every day this week, haven't you?")),
        s(t("我昨晚在……地上！不是，在床上！找东西……找枕头！", "Last night I was on... the floor! No, in bed! Looking for my... pillow!"), t("伴娘，你昨晚发了句「祝他幸福」又删了，什么意思？", "Maid of honour, you posted “I hope he'll be happy” and then deleted it. What was that?")),
        s(t("前台有没有捡到别的？比如戒……戒烟糖！我就问问！", "Did the front desk find anything else? Like a ri... a receipt! Just asking!"), t("前同事，你名字的第一个字母，是什么？", "Former colleague, what does your name start with?")),
        s(t("嫁！他要是敢对不起你，我第一个揍他！戒指……肯定在！", "Marry him! If he ever hurts you, I'll be first in line to punch him! And the ring... is definitely here!"), t("现在都把包打开！谁最慢，谁心里有鬼！", "Everyone, open your bags! Whoever's slowest has something to hide!")),
      ),
      r(
        t("翻着流程本，说到一半就捂住嘴：「这个……明天就知道了！」", "Flip through your running order, then clap a hand over your mouth: “You'll... find out tomorrow!”"),
        s(t("冷静！流程本上没有这一项！你们看，这个姿势像不像……在跳舞？", "Stay calm! This isn't on the schedule! Look at how they're standing. Couldn't it be... dancing?"), t("伴郎，你说大堂眼熟，你什么时候去过？", "Best man, you said that lobby looked familiar. When were you there?")),
        s(t("我昨晚是跟新郎在一起！我们在……（捂嘴）明天就知道了！", "I was with the groom last night, yes! We were... (covers mouth) You'll find out tomorrow!"), t("伴娘，你说早睡了，怎么眼睛肿成这样？", "Maid of honour, you went to bed early. So why are your eyes so puffy?")),
        s(t("我的围巾在这儿！绣的是……公司的标志！不算字母！", "My scarf's right here! It says... that's the company logo! It doesn't count as an initial!"), t("前同事，你昨晚住的是哪家酒店？", "Former colleague, which hotel did you stay at last night?")),
        s(t("婚礼照常，求你了！第三个环节一定要看！他练了一个月！", "The wedding's on. Please! You have to see part three! He's been practising for a month!"), t("这张照片是谁拍的？拍的人也在大堂吧？", "Who took this picture? They must have been in that lobby too, mustn't they?")),
      ),
      r(
        t("特别拘谨，谁看你的米色外套，你就小声说：「打折买的……」", "Be painfully awkward. Whenever anyone looks at your beige coat, mumble: “It was on sale...”"),
        s(t("我、我就是来吃饭的……这外套？打折买的！满大街都是！", "I-I'm only here for the dinner... This coat? It was on sale! Everyone's got one!"), t("伴娘，你从我进门就盯着我的外套，为什么？", "Maid of honour, you've been staring at my coat since I walked in. Why?")),
        s(t("昨晚我加班！我老板可以作证！……我以前的老板，就是新郎。", "I was working late! My boss can vouch for me! ...My old boss, that is. The groom."), t("策划，你昨天穿的是什么？拿出来看看！", "Planner, what were you wearing yesterday? Show us!")),
        s(t("我没有围巾！我只有外套！……这么说，是不是更糟了？", "I don't own a scarf! I've only got the coat! ...That made it worse, didn't it?"), t("伴郎，前台说有人趴在大堂地上，是不是你？", "Best man, the hotel says somebody was crawling around the lobby. Was it you?")),
        s(t("祝新娘新婚快乐……要是不办了，份子钱能退一半吗？", "Congratulations to the bride... and if it's off, could I get half my gift back?"), t("这张照片是谁发的？谁最想让新娘看见？", "Who sent her that picture? Who wanted her to see it?")),
      ),
    ],
    culprit: [
      t("哭得比谁都伤心，一口咬定：「这照片一看就是 P 的！」", "Cry harder than anyone, and insist: “That photo's obviously been edited!”"),
      t("米色外套塞在你包里：有人说「外套」，你就把包往椅子底下踢。", "The beige coat's stuffed in your bag. When someone says “coat”, nudge the bag under your chair."),
    ],
  },

  "palace-garden-love-letter": {
    roles: [
      r(
        t("站得笔直，句子特别短，一提「诗」就耳朵红，立正站好", "Stand straight and keep it short. Whenever poetry comes up, go red and snap to attention."),
        s(t("报！园中四人！没有刺客！情书……（脸红）末将不识字！", "Reporting! Four people in the garden! No assassins! Love letters... (blushes) I can't read!"), t("画师，你画贵妃画了三个月，画出感情来了？", "Painter, three months painting her. Did you paint yourself into love?")),
        s(t("末将离贵妃三步远！不多不少！怀里？是腰牌！不是诗！", "I was three paces from her! Exactly three! In my jacket? A badge! Not a poem!"), t("小太监，信都是你送的，这封你也送过？", "Young eunuch, you deliver all her letters. Did you deliver this one?")),
        s(t("她回过了？！……这个人，真好命！不，真该死！该死！", "She replied?! ...What a lucky man! I mean, a dead man! Dead!"), t("太医，你的药箱里，怎么掉出一张花笺？", "Physician, why did a sheet of scented paper fall out of your medicine box?")),
        s(t("皇上！末将心里有人！可那个人……会做包子！不是贵妃！", "Your Majesty! There is someone in my heart! But she... makes steamed buns! It's not your consort!"), t("谁的袖口有墨？伸出来，末将一个一个看！", "Who's got ink on their cuffs? Hold them out. One at a time!")),
      ),
      r(
        t("温温柔柔的，动不动就给人把脉，把完叹一口气", "Be gentle, keep taking people's pulses, and sigh after each one."),
        s(t("皇上息怒，先让臣把把脉……跳得太快了！这封信，要慢慢查！", "Calm yourself, Your Majesty, and give me your wrist... far too fast! We must look into this slowly!"), t("侍卫，你脸这么红，是发烧，还是心虚？", "Guard, your face is red. Is it a fever, or a guilty conscience?")),
        s(t("臣给贵妃把脉，都隔着帕子！她的恩情……她的脉象，很好！", "I only ever took her pulse through a handkerchief! Her kindn... her health is excellent!"), t("画师，你说在画花，怎么画上只有贵妃？", "Painter, you said you were painting flowers. So why is she the only thing in it?")),
        s(t("早就回过了？臣也想知道，她回的是「滚」，还是「等」！", "She replied? I'd rather like to know whether she wrote “Go away” or “Wait for me”!"), t("小太监，回信是你送的？送到谁手里了？", "Young eunuch, did you deliver the reply? Into whose hands?")),
        s(t("臣对贵妃，只有医者之心！顶多，再加一点……感激！", "What I feel for her is a doctor's care! With perhaps a drop of... gratitude!"), t("现在谁的心跳最快？不用把脉，臣都听得见！", "Whose heart's beating the fastest? I don't need to check. I can hear it!")),
      ),
      r(
        t("竖着画笔量人，夸什么都说「可以入画」，一提画像就躲眼神", "Measure people with your brush and call everything “worthy of a painting”. Look away when the portrait comes up."),
        s(t("好字！好纸！「等你的人」，可以入画！……臣是说，太大胆了！", "What handwriting! What paper! “The one who waits”! Worthy of a painting! ...I mean, how outrageous!"), t("太医，字写得这么潦草，像不像你开的方子？", "Physician, it's a terrible scrawl. Doesn't it look like one of your prescriptions?")),
        s(t("臣离贵妃十步！画像？像，非常像！……皇上先别对着看！", "I was ten paces away! The portrait? It's a perfect likeness! ...Just don't hold it up next to her!"), t("侍卫，你站岗的时候念念有词，念的什么？", "Guard, you were muttering to yourself on duty. What was it?")),
        s(t("她回了信？！那她回信的样子，一定很美！臣……可以画下来吗？", "She wrote back?! She must have looked so beautiful doing it! May I... paint that?"), t("小太监，这信上的折痕，怎么跟你的口袋一样大？", "Young eunuch, why do the folds in this letter fit your pocket exactly?")),
        s(t("臣爱的是美！美人、美景、美……美食！臣就是个画画的！", "What I love is beauty! Beautiful people, beautiful views, beautiful... noodles! I'm only a painter!"), t("我们都写一个「等」字，谁的手在抖？", "Let's all write the word “wait”. Whose hand's shaking?")),
      ),
      r(
        t("边说边左右看，一提「送信」就结巴：「没、没、没拆过！」", "Keep looking over your shoulder. Whenever letters come up, stammer: “I n-n-never open them!”"),
        s(t("奴才冤枉！奴才天天送信，可是没、没、没拆过！", "I'm innocent! I deliver letters every day, but I n-n-never open them!"), t("侍卫，你昨天给我一封信，说送去厨房，写的什么？", "Guard, you gave me a letter for the kitchens yesterday. What was in it?")),
        s(t("奴才就在假山后面！什么都没听见！谁家欠钱，更没听见！", "I was behind the rocks! I didn't hear a thing! Especially not about anyone owing money!"), t("太医，您把个脉，怎么把了半个时辰？", "Physician, why did it take you an hour to take her pulse?")),
        s(t("回信？！不是奴才送的！要是奴才送的，奴才还能活到今天？", "A reply?! I didn't deliver it! If I had, would I still be alive?"), t("画师，您让我带过纸，就是这种带花的吧？", "Painter, you once sent me out for paper. Wasn't it this kind, with the flowers?")),
        s(t("皇上！奴才的心全在差事上！别的事，奴才不懂……不敢懂！", "Your Majesty! My heart's in my work! As for love, I don't understand... I wouldn't dare!"), t("贵妃娘娘刚才看了一个人一眼，看的是谁？", "She glanced at one of us just now. Did you see who?")),
      ),
    ],
    culprit: [
      t("你的袖口沾了墨：一直把手背在身后，有人看，你就换个姿势。", "There's ink on your cuff. Keep your hands behind your back, and shift whenever anyone looks."),
      t("贵妃一说「回过了」，你先抬头看她一眼，再赶紧跪下。", "When she says she replied, look up at her before you can stop yourself. Then drop to your knees."),
    ],
  },

  "family-surprise-heir": {
    roles: [
      r(
        t("气势汹汹，一说到「年轻时候」就卡住，开始掰手指算年份", "Come on strong, but stall whenever your younger days come up, and count years on your fingers."),
        s(t("胡闹！我爸哪来的孙子！你今年多大？……（掰手指）不可能！", "Nonsense! What grandson! How old are you? ...(counts on fingers) Impossible!"), t("二儿媳，请柬是你发的，他怎么进来的？", "Second daughter-in-law, you sent the invitations. How did he get in?")),
        s(t("公章都是歪的！假的！……他鼻子像谁？像我？谁说的？！", "The stamp's crooked! It's a fake! ...Whose nose is that? Mine? Who said that?!"), t("老管家，你不拦着他，还冲他点头，为什么？", "Butler, you didn't stop him. You nodded at him. Why?")),
        s(t("全部给猫？！……来，咪咪，过来！从小我就最疼你！", "Everything goes to the cat?! ...Here, kitty, kitty! You've always been my favourite!"), t("护工，遗嘱改了，你怎么一点都不惊讶？", "Carer, the will's been changed. Why aren't you surprised?")),
        s(t("爸，祝您长命百岁！我年轻时候的事……您就别问了！", "Dad, may you live to a hundred! And about my younger days... please don't ask!"), t("刚才谁跟那个年轻人对了一下眼神？我看见了！", "Somebody just exchanged a look with that young man. I saw it. Who was it?")),
      ),
      r(
        t("手里的计算器按个不停，一提「古董」，就按「归零」", "Never stop tapping your calculator. Whenever the antiques come up, hit clear."),
        s(t("多一个孙子，每人就少……（按计算器）十二点五个点！我反对！", "One more grandson means each of us loses... (taps calculator) twelve and a half percent! I object!"), t("大儿子，你年轻时候老出差，没落下什么吧？", "Eldest son, you travelled so much when you were young. Leave anything behind?")),
        s(t("这鉴定书做一份多少钱？古董？什么古董！都在……很安全的地方！", "What does one of these reports cost? Antiques? What antiques! They're all... somewhere very safe!"), t("护工，这份鉴定书，最先是谁拿到的？", "Carer, who got hold of this report first?")),
        s(t("给猫？！猫会记账吗？猫需要一个会算账的好朋友！喵？", "To the cat?! Can a cat keep accounts? A cat needs a friend who's good with numbers! Meow?"), t("老管家，猫平时归谁喂？从今天起，我喂！", "Butler, who feeds that cat? From today, I do!")),
        s(t("爸，祝您福如东海！这杯酒多少钱……不是，这杯我敬您！", "Father, may your blessings be as wide as the sea! What did this wine cost... I mean, here's to you!"), t("请个演员，一天多少钱？谁知道？我就随便问问！", "What does an actor cost for a day? Does anybody know? Just asking!")),
      ),
      r(
        t("看那年轻人一眼就叹气：「都长这么大了……」说完赶紧改口", "Glance at the young man and sigh: “How he's grown...” Then quickly correct yourself."),
        s(t("都长这么大了……我是说，这蛋糕，都堆这么高了。", "How he's grown... How it's grown, I mean. The cake. Three tiers this year."), t("护工，老爷子今天的药吃了没有？", "Carer, has he taken his pills today?")),
        s(t("这孩子我没见过，从来没见过。……他怎么还是不吃香菜？", "I've never seen this boy in my life. Never. ...Does he still pick out the coriander?"), t("二儿媳，你算得这么快，是不是早就算过？", "Second daughter-in-law, that was very quick. Had you worked it out before?")),
        s(t("四十年了，我早就知道，这个家到最后……还是猫说了算。", "Forty years in this house. I always knew that in the end... the cat would be in charge."), t("大儿子，猫一直怕你，你小时候干过什么？", "Eldest son, that cat's family has always been afraid of you. What did you do?")),
        s(t("老爷，祝您寿比南山。有些事，等您想说了，我再说。", "Sir, may you live as long as the hills. As for certain matters, I'll speak when you do."), t("请人演戏的那位，尾款付了吗？他一直在看表。", "Whoever hired him, have you paid the rest? He keeps checking his watch.")),
      ),
      r(
        t("很温柔，一提「遗嘱」就捂住自己的嘴，猛摇头", "Be gentle and kind. Whenever the will comes up, cover your mouth and shake your head hard."),
        s(t("大家小点声，老爷子血压高！这位先生，您先坐，喝口水！", "Keep it down, everyone, think of his blood pressure! Sir, have a seat. Have some water!"), t("老管家，您的手怎么在抖？您认识他？", "Butler, your hands are shaking. Do you know him?")),
        s(t("鉴定的事我不懂！遗嘱？（捂嘴，摇头）我什么都不知道！", "I don't know about DNA tests! The will? (covers mouth, shakes head) I don't know anything!"), t("大儿子，他说起他妈妈，您怎么不说话了？", "Eldest son, when he mentioned his mother, you went quiet. Why?")),
        s(t("（松一口气）终于说出来了！憋死我了！……猫粮我去买！", "(sighs with relief) It's out at last! I nearly burst! ...I'll get the cat food!"), t("二儿媳，您抱猫的姿势不对，您真的喜欢猫吗？", "Second daughter-in-law, that's not how you hold a cat. Do you even like cats?")),
        s(t("老爷子，生日快乐！您放心，您的秘密，我一个都没说漏！", "Happy birthday, sir! And don't worry. I haven't let slip a single one of your secrets!"), t("现在就给那家医院打电话，谁最紧张？", "If we called that hospital right now, who'd be the most nervous?")),
      ),
    ],
    culprit: [
      t("比谁都热心地帮年轻人说话：「我看挺像！」可就是不敢看他。", "Speak up for the young man more than anyone: “I see the resemblance!” Just never look at him."),
      t("一听家产全归猫，你小声说：「那怎么五五分？」再赶紧改口。", "When it all goes to the cat, mutter “So what's half of a cat?” Then quickly take it back."),
    ],
  },

  "family-will-last-page": {
    roles: [
      r(
        t("嗓门最大，动不动就拍桌子：「公司是我做起来的！」", "Out-shout everyone and bang the table: “I built that company!”"),
        s(t("公司是我做起来的！凭什么给保姆！……公司的账，先别查！", "I built that company! Why should the nanny get it?! ...And nobody look at the accounts yet!"), t("老管家，我爸写遗嘱那天，你在不在？", "Butler, were you there the day he wrote it?")),
        s(t("我昨晚在公司加班！看那个……曲线！很刺激，一直往下走！", "I was working late! Watching a... chart! Very exciting! Down, down, down all night!"), t("小女儿，你倒时差，怎么倒到书房去了？", "Youngest daughter, you were jet-lagged. All the way to the study?")),
        s(t("她是我妹妹？！那……公司的亏损，也分她一半！", "She's my sister?! Then... then she gets half the losses too!"), t("后妈，你刚才还使唤她倒茶，现在怎么称呼？", "Stepmother, a minute ago you had her pouring your tea. What do you call her now?")),
        s(t("妹妹！哥从小就想要个妹妹！……另一个妹妹，你别瞪我！", "Sister! I've always wanted a sister! ...Another one, I mean! Stop glaring at me!"), t("昨晚谁拿过书房的钥匙？今早怎么在花盆里？", "Who had the key to the study last night? And why was it in a plant pot this morning?")),
      ),
      r(
        t("戴着看不见的墨镜，手机一亮就翻过去：「没事，广告。」", "Wear invisible sunglasses, and flip your phone over whenever it lights up: “It's nothing. Spam.”"),
        s(t("等一下，全部给保姆？我坐了十四个小时飞机，就听这个？！", "Hold on. All of it? To the nanny? I flew fourteen hours for this?!"), t("大儿子，你喊那么响，是伤心，还是心虚？", "Eldest son, you're very loud. Is that grief, or guilt?")),
        s(t("我昨晚在院子里打电话！跟……客服！特别温柔的客服！", "I was on the phone in the yard last night! With... customer service! Very tender customer service!"), t("后妈，你半夜往车上搬什么？箱子还挺沉！", "Stepmother, what were you loading into the car at midnight? It looked heavy!")),
        s(t("她也是女儿？！那我不是最小的了……我的房间还在吗？", "She's his daughter too?! So I'm not the youngest any more... do I still have a room?"), t("老管家，你早就知道，对不对？你刚才笑了！", "Butler, you knew all along, didn't you? You just smiled!")),
        s(t("姐！以后常联系！我先生……我先说清楚，我一个人来的！", "Sis! Let's keep in touch! My husb... my point is, I came alone!"), t("昨晚书房的台灯，是谁关的？我看见它灭了！", "Who switched off the lamp in the study last night? I saw it go dark!")),
      ),
      r(
        t("哭得很好看，一边哭，一边把桌上的小东西塞进包里", "Cry beautifully while slipping small things off the table into your bag."),
        s(t("老爷，您好狠的心！一分钱都不留给我！（收起一个烟灰缸）", "Oh, my love, how could you! Not one cent for me! (pockets an ashtray)"), t("小女儿，你三年没回来，一回来遗嘱就变了？", "Youngest daughter, you've been away three years. You come home, and the will changes?")),
        s(t("我昨晚在房里哭！哭累了，就……收拾收拾东西！散散心！", "I was crying in my room! And when I got tired of crying, I... tidied up a little! It helps!"), t("大儿子，你昨晚进书房，怎么不开灯？", "Eldest son, when you went into the study last night, why didn't you turn on the light?")),
        s(t("亲生女儿？那我不就是……她妈？！孩子，来，妈给你擦眼泪！", "His daughter? So I'm... her mother?! Come here, child! Let Mommy dry your tears!"), t("老管家，青花瓶呢？不是我拿的！我就问问！", "Butler, where's the blue and white vase? I didn't take it! I'm only asking!")),
        s(t("好孩子，你爸留下的这些小玩意儿，妈先帮你……保管！", "Sweet child, all these little things your father left... let Mommy look after them for you!"), t("昨晚走廊里有人撞到我，还掉了东西，是谁？", "Somebody bumped into me in the hall last night, and dropped something. Who?")),
      ),
      r(
        t("站得笔直，问什么都说「不方便说」，一提保姆就理一理头发", "Stand very straight and answer everything with “I couldn't possibly say.” Smooth your hair whenever the nanny comes up."),
        s(t("老爷的决定，我不方便说。……不过这个决定，挺好的。", "I couldn't possibly comment on the master's decision. ...Though it's a rather good one."), t("后妈，您的包里，什么东西在响？", "Stepmother, something in your bag is ticking. What is it?")),
        s(t("昨晚我在后院小屋。一个人。……两个人。不方便说。", "Last night I was in the cottage out back. Alone. ...Not alone. I couldn't possibly say."), t("大儿子，您昨晚问我要书桌的钥匙，做什么用？", "Eldest son, you asked me for the key to the desk last night. What for?")),
        s(t("亲生女儿？！她怎么没告诉我！……我是说，没告诉大家！", "His daughter?! She never told me! ...Told us! I mean, she never told us!"), t("小女儿，您的戒指掉了，怎么像是婚戒？", "Youngest daughter, you've dropped your ring. Isn't that a wedding ring?")),
        s(t("小姐，从今天起，我都听您的。……其实，一直都听您的。", "From today, miss, I'm at your service. ...Although, really, I always have been."), t("最后一页上，有护手霜的味道，谁今天擦了？", "That last page smells of hand cream. Who's wearing some today?")),
      ),
    ],
    culprit: [
      t("谁先提到「纸」，你就指着谁：「你怎么知道是纸的问题？」", "Point at whoever mentions the paper first: “How do you know it's the paper?”"),
      t("本来该写你的名字：隔一会儿就心疼地嘀咕：「就差一张……」", "It should have been your name on it. Every so often, mutter: “One page... just one page...”"),
    ],
  },

  "office-raffle-hotel-receipt": {
    roles: [
      r(
        t("一直松领带，往老婆那桌瞟一眼，再挤出笑容挥挥手", "Keep loosening your tie. Glance at your wife's table, force a smile, and wave."),
        s(t("市场部？！我们部门那么多人！……老婆，没事！吃菜，吃菜！", "Marketing?! There are lots of us in Marketing! ...Nothing, honey! Eat! Eat!"), t("财务派来的，发票都经过你的手，这张没见过？", "Accounts, every receipt goes through you. You've never seen this one?")),
        s(t("上周五我在……见客户！很重要！问我五年规划的那种客户！", "Last Friday I was... seeing a client! The important kind, who asks where you see yourself in five years!"), t("设计师，你说在家改稿，怎么改出一身香水味？", "Designer, you were home working. So why did you come in smelling of cologne?")),
        s(t("（拍拍老板）老板，想开点！我们市场部……永远支持您！", "(pats the boss) Chin up, boss! Marketing is... right behind you!"), t("实习生，你看着老板笑什么？快收回去！", "Intern, why are you smiling at the boss? Stop that!")),
        s(t("我敬老板！祝公司留得住人才！……留得住福气！福气！", "To the boss! May this company hold on to its talent! ...Its luck! I mean its luck!"), t("上礼拜六，谁补交过一沓发票？自己说！", "Who handed in a whole stack of receipts last Saturday? Own up!")),
      ),
      r(
        t("笑得最甜，谁说话都点头，一提「学校」就卡住不动", "Smile sweetly and nod at everything. Freeze whenever someone mentions your university."),
        s(t("哇，大床房！……我是说，哇，好大一张发票！恭喜市场部！", "Wow, a king room! ...I mean, wow, what a big receipt! Congratulations, Marketing!"), t("经理，您的领带怎么越拉越松？很热吗？", "Manager, your tie keeps getting looser. Is it warm in here?")),
        s(t("上周五我去……同学聚会！哪个学校？就、就那个！很有名的！", "Last Friday I went to... a class reunion! Which school? You know, th-that one! The famous one!"), t("财务派来的，你看发票的时候，怎么把手藏起来了？", "Accounts, why did you hide your hands when you looked at that receipt?")),
        s(t("老板别难过！我教授说过……哪个教授？反正有一个说过！", "Don't be sad, boss! My professor always said... which professor? Well, one of them!"), t("设计师，你怎么不敢看老板？", "Designer, why won't you look at the boss?")),
        s(t("我敬老板！祝您学业进步！……对不起，那是我自己的愿望！", "To the boss! I wish you every success in your studies! ...Sorry, that's my own wish!"), t("上周五群里就一个人没回消息，是谁？", "Only one person didn't answer the group chat last Friday. Who was it?")),
      ),
      r(
        t("推推眼镜，背发票像背诗；有人看你的手，就藏到背后", "Push up your glasses and recite receipts like poetry. Hide your hands if anyone looks at them."),
        s(t("尾号零七，大床房，含双早！……这张，我没批过！", "Invoice ending zero seven. One king room. Breakfast for two! ...I never approved this!"), t("实习生，抽奖箱是你搬上来的，谁往里塞过东西？", "Intern, you carried the raffle box in. Who put something in it?")),
        s(t("上周五我在做……护理！手部……账目护理！账目！", "Last Friday I was having my nai... my numbers done! Polished! The numbers!"), t("经理，上周五你请半天假看牙，牙呢？", "Manager, you took Friday afternoon off for the dentist. So how are your teeth?")),
        s(t("签的是老板娘？！那这张……能不能算「家庭活动」？", "The boss's wife signed it?! So could we... file it under “family event”?"), t("设计师，这个签名像是描的，你最会描，对吧？", "Designer, that signature looks traced. You're good at tracing, aren't you?")),
        s(t("我敬老板！祝公司收支平衡，夫妻……也平衡！", "To the boss! May the books always balance. And the marriage... too!"), t("交发票要签名，背面被人擦掉了一个，是谁的？", "Everyone signs the back of a receipt. Somebody's name has been rubbed out. Whose?")),
      ),
      r(
        t("顶着黑眼圈打哈欠，一听到「酒吧」就大声咳嗽", "Yawn through your dark circles. Have a coughing fit whenever someone says “bar”."),
        s(t("（打哈欠）不是我！我上周五改稿改到天亮！第十七版！", "(yawns) Not me! I was up till dawn on revisions last Friday! Version seventeen!"), t("实习生，你上周五发的夕阳，怎么是从高楼上拍的？", "Intern, that sunset you posted last Friday. Wasn't it taken from a very tall building?")),
        s(t("我在家！一个人！有音乐？那是……冰箱！会爵士乐的冰箱！", "I was at home! Alone! You heard music? That was... the fridge! It's a very jazzy fridge!"), t("经理，有人看见你穿着西装进了那家酒店，去干什么？", "Manager, somebody saw you walk into that hotel in a suit. What were you doing there?")),
        s(t("老板娘？！那我岳母……我是说，那老板可怎么办！", "The boss's wife?! So my mother-in-l... I mean, the poor boss!"), t("财务派来的，这张能不能当没看见？我请你喝咖啡！", "Accounts, could we just not have seen this one? I'll buy you a coffee!")),
        s(t("我敬老板！祝您有个好女婿！……好年景！好年景！", "To the boss! May you have a wonderful son-in-law! ...Year! A wonderful year!"), t("上周五到底是谁？数三下，自己站起来！一、二……", "So who was it last Friday? Stand up on three! One, two...")),
      ),
    ],
    culprit: [
      t("一口咬定：「肯定是有人塞进来，陷害我们市场部！」", "Insist: “Somebody planted that to make Marketing look bad!”"),
      t("老板每翻一次发票，你就举杯喝一大口，喝完忘了放下。", "Every time the boss turns the receipt over, take a huge gulp of your drink, and forget to put it down."),
    ],
  },

  /* ---------------------------------------------------------------- two on stage */

  "love-whistler-toothbrush": {
    roles: [
      r(
        t("吹自己滑得多好，一提教练就看窗外：「今天的雪，真白啊。」", "Boast about your skiing. Whenever the instructor comes up, gaze out of the window: “Such... white snow today.”"),
        s(t("第三支牙刷？！我滑黑道都没这么慌过！还贴了颗爱心？！", "A third toothbrush?! Black runs scare me less than this! And it's got a heart on it?!"), t("房是你订的，你跟房东说的是两个人，还是三个人？", "You booked this place. Did you tell them two guests, or three?")),
        s(t("我一整天都在雪道上！站着！……大部分时间，是站着的！", "I was on the slopes all day! On my feet! ...Mostly on my feet!"), t("钥匙一共两把，你那把，借给过谁？", "There are only two keys. Who's borrowed yours?")),
        s(t("快关灯！就说他是来收学……来借盐的！借完就走了！", "Lights off! We'll say he only came for his fee... for some salt! And then he left!"), t("他未婚妻要是来敲门，你开，还是我开？", "If his fiancée knocks, who's opening that door? You or me?")),
        s(t("滑！明天照样滑！黑道！……旁边那条，儿童道！", "Of course we're still skiing! Tomorrow! The black run! ...Or the one beside it. With the kids!"), t("你包里露出来的那张，是不是爱心贴纸？", "What's that sticking out of your bag? Is it a sheet of heart stickers?")),
      ),
      r(
        t("拿着钥匙转圈，一看到爱心贴纸就脸红：「好冷，好冷。」", "Twirl the key on your finger. Blush whenever you see that heart sticker: “Brr. Isn't it cold in here?”"),
        s(t("房是我订的！两个人，两张床，两条毛巾！牙刷也该是两支！", "I booked this place! Two people, two beds, two towels! It should be two toothbrushes!"), t("你天天夸你那个教练，他刷牙勤不勤？", "You never stop talking about that instructor. Does he brush his teeth a lot?")),
        s(t("我的钥匙没离过手！贴纸？这种贴纸一包一百张，谁都有！", "My key never left my hand! The sticker? They come in packs of a hundred! Anyone could have one!"), t("你滑得那么好，还请私教，请来干什么？", "If you ski so well, what do you need private lessons for?")),
        s(t("手机在这儿，人不一定在！也许手机……是自己滑进来的！", "His phone's here. That doesn't mean HE is! Maybe it just... slid in by itself!"), t("他是你的教练，你快想想，我们怎么跟她说？", "He's your instructor. Think! What do we tell her?")),
        s(t("滑！房钱又不退！明早我先去寄个小包裹……寄到国内的那种！", "We're skiing! It's non-refundable! I'll just post a little parcel in the morning... overseas!"), t("现在给他打个电话，看哪间屋子会响，你敢不敢？", "Let's call him right now and see which room rings. Do you dare?")),
      ),
    ],
    culprit: [
      t("比谁都惊讶：「一定是上一拨客人留下的！」说着就要把牙刷扔了。", "Be more shocked than anyone: “The last guests must have left it!” Then try to throw it away."),
      t("他的手机还在你外套里：有人说要打电话，你就大声唱歌。", "His phone's still in your jacket. If anyone wants to call it, start singing. Loudly."),
    ],
  },

  "family-red-envelope-double": {
    roles: [
      r(
        t("三句话不离你的新车，一提红包就拍拍口袋，笑得很体面", "Bring your new car into everything. Pat your pocket and smile politely whenever the envelopes come up."),
        s(t("奶奶，我开新车来给您拜年的，我还缺这一个红包吗？", "Grandma, I drove here in my new car! Do I look like I need a second envelope?"), t("你一进门就喊穷，喊完是不是多摸了一个？", "You walked in saying you were broke. Did you help yourself to an extra one?")),
        s(t("我磕完头，拿了一个，放车里了！折痕？红包……都有折痕的！", "I bowed, I took one, I put it in the car! The crease? Every envelope's got... a crease!"), t("你给奶奶拜年，怎么拜了两次？", "Why did you wish Grandma a happy New Year twice?")),
        s(t("一万块？！那张是我的！我一坐进新车，就闻到中奖的味道了！", "Ten thousand?! That one's mine! I could smell it the moment I got into my new car!"), t("你说彩票是你的，那号码你背一个，我听听？", "If it's yours, what are the numbers? Go on. Just one!")),
        s(t("奶奶，祝您长命百岁！我孝敬您的那个红包……千万别细看！", "Grandma, may you live to a hundred! And the envelope I gave you... please don't look too closely!"), t("敢不敢把今天花的钱，一笔一笔报给奶奶听？", "Would you dare tell Grandma everything you've spent today?")),
      ),
      r(
        t("特别乖，特别穷，一提「博士」就低头剥花生", "Be very sweet and very poor. Look down and shell peanuts whenever your PhD comes up."),
        s(t("奶奶，我就领了一个！还舍不得拆，压在枕头底下……闻着呢！", "Grandma, I only got one! I can't bear to open it! It's under my pillow so I can... smell it!"), t("账本上你那一行，墨水怎么不一样？", "Why's your line in the notebook in different ink?")),
        s(t("我拜完年就去包饺子了！博士？博士……也得包饺子啊！", "I said happy New Year and went to make dumplings! My PhD? Even a... doctor makes dumplings!"), t("你那辆新车里，怎么放着一个名牌袋子？", "What's that designer shopping bag doing in your new car?")),
        s(t("一万块？！是我的！我学费……奶奶的饺子钱，有着落了！", "Ten thousand?! It's mine! That's my tuition... Grandma's dumpling money! Sorted!"), t("你都开新车了，还跟我抢一张纸？", "You've got a new car, and you're fighting me for a piece of paper?")),
        s(t("奶奶，祝您身体健康！我明年一定考上……一定早点来看您！", "Grandma, I wish you good health! Next year I'll definitely get in... get here earlier!"), t("奶奶的眼镜好好的，没看错。你敢看着她说吗？", "There's nothing wrong with Grandma's glasses. Can you say that to her face?")),
      ),
    ],
    culprit: [
      t("一口咬定奶奶眼花：「您是不是把去年的记成今年的了？」", "Insist it's Grandma's eyesight: “Could that be last year's page?”"),
      t("先为中奖狂喜，再想起来那个红包你已经扔了，脸一下白了。", "Celebrate the winning ticket. Then remember you've thrown that envelope away, and go pale."),
    ],
  },

  "love-valentine-lunch": {
    roles: [
      r(
        t("一直嫌那家餐厅贵，一提「做菜」就笑得神神秘秘", "Keep complaining that the bistro's overpriced. Smile mysteriously whenever cooking comes up."),
        s(t("四百八？！一盘意面卖四百八？我在家做，八块钱！", "Four hundred and eighty?! For pasta? I could make that at home for eight dollars!"), t("账归你管，怎么今天才让我看见？", "You keep the books. Why am I only seeing this today?")),
        s(t("那天中午我在加班！在厨房……在公司！公司也有厨房！", "I worked straight through lunch! In the kitchen... at the office! The office has a kitchen!"), t("你的表格里，十四号那一格怎么是空的？", "Why's the box for the fourteenth empty in your spreadsheet?")),
        s(t("围巾是我的！我落在后厨……落在门口的！我就是路过！", "The scarf's mine! I left it in their kitch... by their door! I was just walking past!"), t("那句备注，是你的口气吧？", "That note on the booking. Doesn't it sound just like you?")),
        s(t("说句真心话：等我学会了那道面，我天天做给你吃！", "Want the truth? Once I've learned to make that pasta, you're getting it every day!"), t("看着我的眼睛：那天中午，你吃饱了吗？", "Look me in the eyes: did you have a nice lunch that day?")),
      ),
      r(
        t("拿着表格一笔一笔念，一只手始终按着口袋", "Read your spreadsheet out loud, line by line, with one hand always pressed on your pocket."),
        s(t("二月十四，中午，两人位。我的表格里，没有这一笔！", "February fourteenth. Lunchtime. Table for two. This is NOT in my spreadsheet!"), t("你天天说那家贵，你怎么知道它贵？", "You're always saying that place is overpriced. How do you know?")),
        s(t("我中午在对账！一口点心都没吃！……谁说点心了？", "I was doing the accounts! I didn't have a single dumpling! ...Who said anything about dumplings?"), t("你那天回家，身上怎么有股黄油味？", "Why did you come home that day smelling of butter?")),
        s(t("围巾是我的！表格里有，第四十二行！……我还没来得及填！", "It's my scarf! It's in the spreadsheet, row forty-two! ...I just haven't typed it in yet!"), t("备注是你写的吧？你买个菜都要写「别忘了」！", "You wrote that note, didn't you? You even leave notes on the shopping list!")),
        s(t("说句真心话：我每一笔都记，就是怕哪天，账上没有你了。", "The truth? I write everything down because I'm afraid that one day, you won't be in it."), t("情人节那天，你最想跟谁吃饭？别看手机，看我！", "Who did you really want to have lunch with that day? Not your phone. Look at me!")),
      ),
    ],
    culprit: [
      t("坚持说是餐厅刷错了卡：「这种事很常见！新闻都播过！」", "Insist the bistro charged the wrong card: “It happens all the time! It was on the news!”"),
      t("一听到「围巾」，你就摸摸自己的脖子，再假装挠痒痒。", "Whenever someone says “scarf”, touch your neck. Then pretend it itches."),
    ],
  },

  "palace-hairpin-guardroom": {
    roles: [
      r(
        t("低着头，句句不离「娘娘」，一提侍卫房就搓手", "Keep your head down and say “Your Majesty” constantly. Wring your hands whenever the guardroom comes up."),
        s(t("娘娘！奴婢天天给您梳头，凤钗少一颗珠子，奴婢都睡不着！", "Your Majesty! I do your hair every day! If that pin lost a single pearl, I couldn't sleep!"), t("贵妃娘娘，您说就坐一会儿，怎么坐到梳妆台前去了？", "My lady, you said you'd only sit for a moment. Why at the dressing table?")),
        s(t("最后一次见它，它还在盒子里！侍卫房？没去过！门会响的那间？", "I last saw it in its box! The guardroom? I've never been! Is that the one with the squeaky door?"), t("贵妃娘娘，您上个月借过凤钗，借去做什么了？", "My lady, you borrowed that pin last month. What for?")),
        s(t("奴婢只抹桂花头油！……还有一点辣椒味，是老乡做的菜！", "All I wear is osmanthus hair oil! ...And a little chili. A friend from back home does the cooking!"), t("贵妃娘娘，您今天的香，怎么比平时重？", "My lady, why are you wearing so much perfume today?")),
        s(t("（跪下）娘娘！奴婢只会梳头，不会栽赃！栽花都栽不活！", "(kneeling) Your Majesty! I can plait hair, but I can't plot! I can't even keep a plant alive!"), t("贵妃娘娘，您敢不敢让侍卫当面闻一闻？", "My lady, would you dare let that guard come and smell your sleeve?")),
      ),
      r(
        t("笑着说话，句句带刺，说完轻轻叹一口气", "Smile, hide a thorn in every sentence, and finish with a soft little sigh."),
        s(t("姐姐，凤钗怎么跑到侍卫房里去了？……妹妹什么都没说呀。", "Sister dear, how did your hairpin end up in a guard's room? ...Not that I'm saying anything."), t("小宫女，凤钗是你收着的，丢了三天，你怎么不报？", "Little maid, that pin is in your care. It's been gone for three days. Why didn't you say so?")),
        s(t("本宫就坐了一会儿，喝了半杯茶。凤钗上九颗珠子……没数过！", "I sat down and had half a cup of tea. As for the nine pearls on that pin... I've never counted them!"), t("听说那侍卫，跟你一个口音，是不是？", "I hear that guard has the very same accent as you. Is that so?")),
        s(t("本宫的香，宫里独一份！……姐姐也用？哎呀，那可真巧。", "My perfume's one of a kind! ...You wear it too, sister? Well. What a coincidence."), t("把袖子抬起来，本宫闻闻。这是谁的皂角味？", "Lift your sleeve and let me smell. Now, whose soap is that?")),
        s(t("姐姐，妹妹对您一片真心！您戴什么，妹妹就学……就夸什么！", "Sister, I adore you! Whatever you wear, I cop... I compliment!"), t("跟娘娘说句实话，侍卫房你去过几回？", "Tell Her Majesty the truth: how many times have you been to that guardroom?")),
      ),
    ],
    culprit: [
      t("每隔一会儿就叹一句：「唉，无风不起浪啊……」", "Every so often, sigh: “Well. There's no smoke without fire...”"),
      t("一提香味就往后退一步，再怪窗户：「今天这风，什么味都有！」", "When the perfume comes up, take a step back and blame the window: “You can smell everything in this wind!”"),
    ],
  },

  "family-designer-bag": {
    roles: [
      r(
        t("嘴特别甜：「妈真有眼光！」谁要打开包，就把手按上去", "Lay on the sweetness: “Mom, you have such good taste!” If anyone tries to open the bag, put your hand on it."),
        s(t("假的？！不可能！妈这么有眼光！……妈，别打开，里面有灰！", "A fake?! Impossible! Mom has such good taste! ...Don't open it, Mom! It's dusty in there!"), t("你拍几张照片要借三天？拍的是照片，还是电影？", "You needed it for three days, for photos? What were you shooting, a film?")),
        s(t("年会一完我就还了！干干净净！比原来……还干净！", "I brought it back right after the gala! Spotless! Cleaner than... than before!"), t("你还包的时候，怎么是半夜放回去的？", "Why did you put it back in the middle of the night?")),
        s(t("买回来！我出钱！里面的衬布要是换了颜色……别问我！", "Buy it back! I'll pay! And if the lining's a different colour... don't ask me!"), t("你抢着要买，你哪来的钱？", "You're very keen to pay for it. Where did you get the money?")),
        s(t("妈，我交代：是红酒……红包！今年给您包个大红包！", "Mom, I confess! It was the red wi... the red envelope! You're getting a very big one this year!"), t("敢不敢把你手机里的收款记录，给妈看看？", "Would you dare show Mom the payments on your phone?")),
      ),
      r(
        t("歪在沙发上刷手机，一提网上卖东西，就「啪」地锁屏", "Lounge about scrolling. Lock your phone with a snap whenever selling things online comes up."),
        s(t("妈，假就假呗，照片上又看不出来！……我是说，朋友圈的照片！", "So it's a fake, Mom. Nobody can tell from the photos! ...The ones for my friends, I mean!"), t("嫂子，年会那天你回来，怎么抱着包不撒手？", "The night of your gala, you came home hugging that bag. Why?")),
        s(t("我就拍了几张！正面、侧面、底部、编号……就是随便拍拍！", "I only took a few! Front, side, base, serial number... just for fun!"), t("你还包的时候，它怎么一股干洗店的味道？", "When you gave it back, why did it smell like a dry cleaner's?")),
        s(t("买回来！多少钱？我有个买家……有个朋友，特别会砍价！", "Buy it back! How much? I've got a buyer... a buddy, who's brilliant at haggling!"), t("你比妈还着急，你急什么？", "You're more upset than Mom is. Why's that?")),
        s(t("妈，我坦白：您那件旧大衣……特别抢手！不是，抢眼！", "Mom, I confess: that old coat of yours... sold in a minu... is solid gold! Solid gold, Mom!"), t("咱俩把信用卡账单都拿给妈看，行不行？", "Let's both show Mom our credit card bills. Right now. Deal?")),
      ),
    ],
    culprit: [
      t("坚持包一开始就是假的：「妈，您当年是不是被专卖店骗了？」", "Insist it was always a fake: “Mom, do you think the boutique cheated you back then?”"),
      t("专卖店的话还没说完，你就抢着喊：「打错了，打错了！」", "Before the boutique can finish, call out: “Wrong number! Wrong number!”"),
    ],
  },

  "show-charity-stream": {
    roles: [
      r(
        t("对着镜头甜笑，一转身就慌，一提礼物就喊「谢谢家人们」", "Beam at the camera, and panic the moment you turn away. When the gifts come up: “Thank you, everybody! Love you!”"),
        s(t("谢谢家人们！今晚一共筹到……怎么少了三千？！镜头关了没有？！", "Thank you, everybody! Tonight we raised... three thousand less?! Is the camera off?!"), t("后台是你管的，数字掉下去的时候，你在看什么？", "You run the backend. What were you looking at when that number dropped?")),
        s(t("我全程都在镜头前！礼物？礼物是……一位神秘粉丝送的！", "I was on camera the whole time! The gifts? They came from... a mystery fan!"), t("密码就我们俩知道，你告诉过谁？", "Only the two of us know that password. Who did you tell?")),
        s(t("手？我手冷！藏起来暖一暖！你先把手伸出来！", "My hands? They're cold! I'm warming them up! You show yours first!"), t("你今天怎么一直看时间？看的是什么？", "You've been checking the time all night. On what?")),
        s(t("家人们，对不起！少的钱我补上！那位神秘粉丝……长得很像我！", "I'm so sorry, everyone! I'll make up the money! And that mystery fan... looks a lot like me!"), t("当着粉丝的面，一起拉袖子！一、二、三，敢吗？", "In front of all our fans, sleeves up on three! One, two... are you ready?")),
      ),
      r(
        t("盯着屏幕，语速飞快，一提补光灯就看天花板", "Stare at the screen and talk very fast. Look up at the ceiling whenever the new light comes up."),
        s(t("不对不对！刚才还是两万三，我就眨了一下眼，剩两万！", "No, no, no! It was twenty-three thousand! I blinked, and now it's twenty!"), t("你中途说去补妆，补了十分钟，补到哪儿去了？", "You went off to fix your makeup for ten minutes. Where did you really go?")),
        s(t("转账记录没了！我就动过五百……五次鼠标！灯？灯一直这么亮！", "The transfer record's gone! All I touched was five hun... five keys! The light? It's always been that bright!"), t("开场那一千块的礼物，是谁刷的？没有一个粉丝认识！", "Who sent a thousand dollars in gifts at the start? None of the fans know them!")),
        s(t("手环谁都有！两千个粉丝都买了！不一定是这间屋子里的手！", "Everybody's got that wristband! Two thousand fans bought one! It could be anyone's wrist!"), t("你手腕上那道印子，是怎么来的？", "That mark on your wrist. Where did it come from?")),
        s(t("我澄清一下：钱一定补齐！下个月……这个月！今晚！", "To be clear, everyone: every cent goes back! Next month... this month! Tonight!"), t("要不我们现在登录银行，投屏给大家看？", "Shall we both log in to our bank accounts, right now, on the big screen?")),
      ),
    ],
    culprit: [
      t("一口咬定平台出了故障，掏出手机：「我这就给客服打电话！」", "Insist it's a glitch and take out your phone: “I'm calling support right now!”"),
      t("有人问几点了，你差点抬手看表，又赶紧放下。", "If anyone asks the time, start to look at your wrist. Then quickly don't."),
    ],
  },

  "love-hotel-welcome-back": {
    roles: [
      r(
        t("笑得很僵，动不动就说「酒店嘛，装修都差不多」", "Wear a stiff smile and keep saying “These hotels all look the same.”"),
        s(t("欢迎……回来？哈哈，酒店嘛，对谁都这么说！对吧？对吧！", "Welcome... back? Ha ha! Hotels say that to everyone! Don't they? Don't they?!"), t("老婆，你怎么知道电梯在左边？", "Honey, how did you know the elevator was on the left?")),
        s(t("上周我在出差！跟人聊了聊……未来！聊未来不犯法吧？", "I was away on business last week! I had a chat with someone about... the future! Is that a crime?"), t("你呢？上周说去做头发，头发怎么没变？", "What about you? You said you were getting your hair done. Why does it look the same?")),
        s(t("拖鞋？酒店送的！哪家酒店不送……一只？", "A slipper? It's a gift from the hotel! Doesn't every hotel give you... one?"), t("这颜色是你最喜欢的，你敢不敢试一下？", "That's your favourite colour. Do you dare try it on?")),
        s(t("各位评评理！我要是来过，我能不知道早餐几点吗？七点！", "Be fair, everyone! If I'd been here before, wouldn't I know what time breakfast is? It's at seven!"), t("我们一起去问前台，她认出的到底是谁，敢不敢？", "Let's go and ask her who she recognized. Both of us. Are you coming?")),
      ),
      r(
        t("举着手机拍个不停，一听到「上周」，手就停在半空", "Film everything for your followers. Freeze with your phone in the air whenever someone says “last week”."),
        s(t("家人们，结婚纪念日打卡……「欢迎回来」？！这段掐掉！", "Hi, everyone! It's our anniversary, and... “Welcome back”?! Cut that bit!"), t("老公，哪个朋友推荐的酒店？叫什么名字？", "Honey, which friend recommended this place? What's their name?")),
        s(t("上周我天天在家！就是……皮肤变好了一点！自然好的！", "I was at home all last week! My skin's just... glowing! Naturally!"), t("你上周穿着西装出门，回来怎么领带没了？", "You left in a suit last week. What happened to your tie?")),
        s(t("情侣拖鞋？我才不穿！这儿水疗的那种软多了……我猜的！", "His-and-hers slippers? Never! The ones at the spa are much softer... I'm guessing!"), t("另一只在哪儿？是不是在你后备厢里？", "Where's the other one? Is it in the trunk of your car?")),
        s(t("我发誓！这家酒店里，碰过我的只有……热石头！", "I swear! The only thing in this hotel that's ever touched me is... a hot stone!"), t("老公，今晚你睡床，还是睡大堂？", "Honey, are you sleeping in our room tonight, or in the lobby?")),
      ),
    ],
    culprit: [
      t("咬死说她认错人了：「她一天见几百个人！再说，她看的是你吧？」", "Insist she's mistaken: “She sees hundreds of people a day! Besides, wasn't she looking at you?”"),
      t("另一只拖鞋就在你行李箱里：谁要帮你提箱子，你就抢过来。", "The other slipper's in your suitcase. If anyone offers to carry it, grab it back."),
    ],
  },

  "office-shared-screen-babe": {
    roles: [
      r(
        t("强装镇定，越讲越快：「我们继续，看下一页！」", "Pretend to be calm, and speed up every time: “Moving on! Next slide!”"),
        s(t("各位看，今年的增长……宝贝？！宝……宝贵的机会！下一页！", "As you can see, our growth this year is... babe?! Bab... baby steps! Next slide!"), t("电脑是你的，你怎么不关通知？", "It's your laptop! Why didn't you turn off the notifications?")),
        s(t("我登的是公用账号！就开过一个文件！对手的……对外的那个！", "I'm on the shared account! I've only opened one file! The compet... the completed one!"), t("你一直按着键盘，底下还开着什么？", "You've got both hands on that keyboard. What else have you got open?")),
        s(t("大家看门口！……不对，别看门口！看第十二页！", "Everybody, look at the door! ...No, don't look at the door! Look at slide twelve!"), t("快，统一口径：「宝贝」是……项目代号？", "Quick, what's our story? “Babe” is... the name of the project?")),
        s(t("我保证：昨晚我在家改方案，改得跟别人的都不一样了！", "I swear: I was at home last night changing this plan, so it wouldn't look like anybody else's!"), t("当着大家，回他一句「发错人了」，你敢不敢？", "Would you dare reply “Wrong person”, right now, in front of everyone?")),
      ),
      r(
        t("两只手死死按着电脑，脸一阵红一阵白：「别动，我来！」", "Clamp both hands on the laptop, going red, then pale: “Don't touch it! I'll do it!”"),
        s(t("别动鼠标！我来关！……怎么越关越大了？！", "Don't touch the mouse! I'll close it! ...Why's it getting bigger?!"), t("你一上台，他的消息就来了，他在等谁？", "That popped up the moment you stood up there. Who's he thinking about?")),
        s(t("电脑是我的，账号不是！我的账号在……别的网站！就三个！", "It's my laptop, but that's not my account! Mine are on... other websites! Only three!"), t("昨晚十点你回我消息，说你在外面，在哪个外面？", "When you texted me at ten last night, you said you were out. Out where?")),
        s(t("她进来了！快笑！鼓掌！假装我们在……给王副总庆功！", "She's here! Smile! Clap! Pretend we're... giving Greg an award!"), t("你怎么往讲台后面躲？", "Why are you hiding behind the podium?")),
        s(t("我清清白白！我连这家公司都快……都特别热爱！真的！", "I'm innocent! I've got one foot out the... both feet right here! I love this company!"), t("把那条消息大声念一遍，我看你脸红不红，敢吗？", "Read that message out loud. Let's see if you blush. Do you dare?")),
      ),
    ],
    culprit: [
      t("说他叫谁都叫「宝贝」：「他管他家的猫，也叫宝贝！」", "Say he calls everybody that: “He calls his cat Babe!”"),
      t("门一开，你第一个蹲下去「捡笔」，半天没起来。", "When the door opens, be the first to duck down for your pen. Take your time."),
    ],
  },

  /* ---------------------------------------------------------------- three on stage */

  "crime-poker-night-ring": {
    roles: [
      r(
        t("边数筹码边得意地哼歌，有人问怎么老赢，你就说「运气！」", "Count your chips and hum. Whenever anyone asks how you keep winning: “Pure luck!”"),
        s(t("别看我！我赢的都在这儿：筹码、零钱、半包瓜子，没有戒指！", "Don't look at me! Everything I've won is right here: chips, coins, half a bag of peanuts. No ring!"), t("输光了的人，最后那一把，你的手怎么伸那么长？", "You lost everything. So on that last hand, why did you reach so far into the pot?")),
        s(t("我眼睛只看牌！黑桃出了九张，红心……我是说，我什么都没记！", "I was only watching the cards! Nine spades had gone, and the hearts... I mean, who's counting?!"), t("老朋友，主人刚出门，你怎么第一个站起来？", "Old friend, the host had barely left. Why were you the first to get up?")),
        s(t("不求婚了？！我算过，这种事的概率只有百分之三！", "The proposal's off?! I'd worked out the odds of that! Three percent!"), t("老朋友，今晚发生了什么？你脸怎么都红了？", "Old friend, what did happen tonight? And why have you gone so red?")),
        s(t("（对主人）我赢的都还你！就当份子……就当安慰奖！", "(to the host) Take all my winnings! Call it a wedding pres... a consolation prize!"), t("谁敢把手机壳摘下来，放在桌上？", "Who'll take the case off their phone and put it on the table?")),
      ),
      r(
        t("垂头丧气地转车钥匙，一提车就长长地叹一口气", "Slump in your chair, spinning your car keys. Sigh deeply whenever the car comes up."),
        s(t("我输得只剩裤子了！我要是拿了戒指，还用得着押车吗？", "I've lost everything but my trousers! If I'd taken that ring, would I have bet my car?"), t("一直在赢的人，你那堆筹码底下，压着什么？", "Big winner, what's under that mountain of chips?")),
        s(t("我两只手都抱着头！车？车是我的！大部分……是我的！", "I had my head in both hands! The car? It's mine! Most of it... is mine!"), t("老朋友，戒指放进奖池的时候，你怎么闭上了眼睛？", "Old friend, when that ring went into the pot, why did you close your eyes?")),
        s(t("取消了？！那戒指能不能借我……看看，值几个月的车贷？", "It's off?! Then could I borrow that ring... to see how many car payments it's worth?"), t("一直在赢的人，你刚才跟主人小声说什么了？", "Big winner, what were you whispering to the host just now?")),
        s(t("（对主人）婚可以不求，戒指别卖！二手的不值钱……我问过！", "(to the host) Marry or don't, but never sell a ring! Second-hand, they're worth nothing... I've asked!"), t("说真的，谁最不想看到明天的求婚？", "Honestly: who here wanted that proposal the least?")),
      ),
      r(
        t("挨个安慰大家「没事没事」，一提家人就猛喝水", "Comfort everybody: “It's all right, it's all right.” Gulp your drink whenever family comes up."),
        s(t("没事没事！我认识 TA 二十年，TA 连袜子都丢，戒指算什么！", "It's all right! I've known them for twenty years. They lose socks every week! What's a ring?"), t("输光了的人，你刚才钻到桌子底下，捡什么呢？", "You lost everything, and then you went under the table. What were you picking up?")),
        s(t("我在厨房切水果！顺便回了条消息！不是谁的弟弟！真不是！", "I was in the kitchen cutting fruit! And answering a text! Not from anybody's brother! Really!"), t("一直在赢的人，你的手怎么比发牌的还快？", "Big winner, how come your hands are faster than the dealer's?")),
        s(t("不求婚了？！那就不用见家长了！太……太可惜了！", "It's off?! So nobody has to meet the family! That's... that's terrible! Just terrible!"), t("输光了的人，都输成这样了，你怎么还笑？", "You've lost everything, and you're smiling. Why are you smiling?")),
        s(t("（对主人）二十年了，你要是有话想说，我……我们都听着。", "(to the host) Twenty years. If there's something you want to say, I'm... we're all listening."), t("谁的手机一直在震？接啊，开免提，敢不敢？", "Whose phone keeps buzzing? Will you answer it? On speaker?")),
      ),
    ],
    culprit: [
      t("第一个拍桌子：「谁找到，我出五百！」另一只手一直按着手机。", "Be the first to slap the table: “Five hundred to whoever finds it!” Keep your other hand on your phone."),
      t("一听求婚取消，你差点笑出来，赶紧改成咳嗽。", "When you hear the proposal's off, nearly laugh. Turn it into a cough."),
    ],
  },

  "love-time-capsule-letter": {
    roles: [
      r(
        t("推推眼镜，什么都按规矩；一提「有人挖过」就低头看地图", "Push up your glasses and insist on the rules. If anyone says the capsule's been opened before, study your map."),
        s(t("按规矩，信得由班长亲自拆！……再说了，第三句写得真不错。", "By the rules, only the president may open it! ...Also, the third line's rather good."), t("文艺委员，你念得这么有感情，练过？", "Arts rep, you read that with so much feeling. Have you been practising?")),
        s(t("我跟班长只讨论学习！心？要是我画的，两边肯定对称！", "The president and I only ever discussed homework! The heart? If I'd drawn it, both sides would match!"), t("体育委员，你天天送班长回家，真的顺路吗？", "Sports captain, you walked the president home every day. Was it really on your way?")),
        s(t("班长来了！都坐好！信上的胶水还没干……我是说，别激动！", "The president's here! Sit up straight! The glue's still wet... I mean, stay calm!"), t("文艺委员，你怎么把信藏到背后去了？", "Arts rep, why are you hiding the letter behind your back?")),
        s(t("（对班长）你抄我作业那会儿，我每道题都……多检查了三遍。", "(to the president) When you used to copy my homework... I checked every answer three times."), t("谁当年的笔盒里，全是这种红笔？", "Who used to have a pencil case full of red pens just like this one?")),
      ),
      r(
        t("大大咧咧，句句「我们是哥们儿」，一提高二就傻笑", "Be loud and easygoing: “We were just buddies!” Grin like a fool whenever Grade 11 comes up."),
        s(t("哈哈哈！谁写得这么肉麻！「你一笑，操场就亮了」……挺好啊！", "Ha ha ha! Who writes this stuff?! “When you smile, the whole field lights up”... that's pretty good!"), t("学习委员，地图就在你手里，你没先挖开看看？", "Study rep, you had the map all along. Did you never take a peek?")),
        s(t("我跟班长是哥们儿！高二那年……嘿嘿嘿，没有，就是哥们儿！", "The president and I were buddies! In Grade 11, we... heh heh heh. No! Just buddies!"), t("文艺委员，画心这种事，全班谁最拿手？", "Arts rep, who was the best in our class at drawing hearts?")),
        s(t("班长！你也有一份？！那……那我当年那七天，算什么！", "Hey! You got one too?! Then... then what were my seven days?!"), t("学习委员，班长又不收作业，你抖什么？", "Study rep, nobody's collecting homework. Why are you shaking?")),
        s(t("（对班长）那场球，我不是没看见队友，我是在看你！", "(to the president) That game we lost? I did see my teammates. I was looking at you!"), t("写信的那位，要不要当面念一遍？", "Whoever wrote it, do you want to read it out, face to face?")),
      ),
      r(
        t("声情并茂地主持，念到「喜欢」两个字，手就开始抖", "Host with great feeling. Your hands shake every time you get to the word “love”."),
        s(t("（念信）「从第一节晚自习开始，我就喜欢你」……天哪，没有署名！", "(reads) “I've loved you since our very first study hall...” Oh my. It isn't signed!"), t("体育委员，你笑得最大声，是不是想起什么了？", "Sports captain, you laughed the loudest. Did it bring something back?")),
        s(t("我和班长只是朋友！别翻了，胶囊里没有别的信！应该没有！", "The president and I were just friends! Stop digging! There aren't any other letters! I hope!"), t("学习委员，这封口上的胶水，怎么是新的？", "Study rep, why's the glue on this envelope fresh?")),
        s(t("让我们欢迎……班长！灯光！音乐！你们都别往我这儿看！", "Please welcome... the president! Lights! Music! And everyone, stop looking at me!"), t("体育委员，你们不是哥们儿吗？你躲什么？", "Sports captain, I thought you were buddies. Why are you hiding?")),
        s(t("（对班长）毕业晚会我唱的那首歌……前半首，是唱给你的。", "(to the president) That song I sang at graduation... the first half was for you."), t("每人画一颗心，谁敢第一个画？", "Everybody draw a heart. Who dares go first?")),
      ),
    ],
    culprit: [
      t("使劲拿这封信开别人的玩笑：「哟，这不就是你的字吗？」", "Tease everyone else about it, hard: “Ooh, isn't that your handwriting?”"),
      t("班长一进门，你先整理头发，再装作什么都没发生。", "When the president walks in, fix your hair first. Then act as if nothing's happened."),
    ],
  },

  "office-salary-sheet-leak": {
    roles: [
      r(
        t("端着架子：「这张表只有我能看！」一提 offer 就清嗓子", "Be very grand: “Only I have access to that sheet!” Clear your throat whenever job offers come up."),
        s(t("工资表只有我能看，密码只有我知道！……所以肯定不是我！", "Only I can open that sheet! Only I know the password! ...So it obviously isn't me!"), t("新人，上礼拜你借我电脑，借了多久？", "Junior, last week you borrowed my laptop. For how long?")),
        s(t("猎头？没见过！我手上那几个 offer……咳咳，老板在不在？", "A recruiter? Never met one! Those offers of mine... ahem! Is the boss around?"), t("老员工，这个月你看了五次牙，你有几颗牙？", "Senior engineer, five dentist appointments this month. How many teeth have you got?")),
        s(t("我怎么也在群里？！我是……来监督的！谁都不许退群！", "Why am I in this group?! I'm... here to supervise! Nobody leave the chat!"), t("老员工，你怎么第一个发了笑脸？", "Senior engineer, why were you the first to send a smiley?")),
        s(t("我表个态：我不走！除非……咳咳，老板，我们单独谈谈？", "For the record, I'm staying! Unless... ahem. Boss, could I have a word in private?"), t("谁想走？现在举手，我帮你写推荐信！", "Who wants to leave? Hands up now, and I'll write you a reference!")),
      ),
      r(
        t("慢吞吞的，眼睛一直看手机，一提请假就说「家里水管坏了」", "Speak slowly, eyes on your phone. Whenever your days off come up: “My pipes burst.”"),
        s(t("一分不差？那边……我是说，那家公司，还挺认真的。", "To the dollar? We... I mean, that other company really does its homework."), t("组长，表就你一个人有，怎么出去的？", "Team lead, you're the only one who has it. How did it get out?")),
        s(t("我请假，是因为水管坏了！西装？修水管……也得正式一点！", "I took those days off because my pipes burst! The suit? You should dress up... for plumbing!"), t("新人，你怎么知道自己工资最低？", "Junior, how do you know you're the lowest paid?")),
        s(t("「欢迎加入」？这个头像我见过……没见过！长得像我牙医！", "“Welcome aboard”? I know that profile picture... no, I don't! It just looks like my dentist!"), t("新人，群里那句「谢谢」，是你发的吧？", "Junior, that “Thank you!” in the chat. Was that you?")),
        s(t("我不走！我在这儿十年了！……十年，一次签约奖金都没有！", "I'm not going! I've been here ten years! ...Ten years, and not one signing bonus!"), t("组长，要是我们都走了，你走不走？", "Team lead, if all of us left, would you?")),
      ),
      r(
        t("气鼓鼓的，阴阳怪气：「哇，好厉害哦。」一提工资就翻白眼", "Sulk and be sarcastic: “Wow. Good for you.” Roll your eyes whenever pay comes up."),
        s(t("哇，好准哦！我那点可怜的工资，人家连零头都知道！", "Wow, so accurate! They've even got the cents on my sad little salary!"), t("老员工，你怎么一点都不生气？", "Senior engineer, why aren't you angry?")),
        s(t("表我没看过！我就知道组长比我多三倍，别的都不知道！", "I never saw that sheet! All I know is our team lead makes three times what I do! That's all!"), t("组长，你半年涨了两次薪，凭什么？", "Team lead, you've had two raises in six months. How come?")),
        s(t("欢迎我？！终于有人欢迎我了！……不是，太过分了！", "Somebody's welcoming me?! At last! ...I mean, how dare they!"), t("组长，你在群里的名字，怎么是「新经理」？", "Team lead, why does your name in that chat say “New manager”?")),
        s(t("我当然留下！我最爱你们了……哇，我说得好真诚哦！", "Of course I'm staying! I love you all so much... wow, I almost believed that!"), t("谁提议签「都不准走」的？要不你先签？", "Who suggested we all sign a promise to stay? Would you like to go first?")),
      ),
    ],
    culprit: [
      t("比谁都忠诚：「我们签个保证书，谁都不准走！」签的时候写错自己名字。", "Be the most loyal of all: “Let's sign a promise that nobody leaves!” Then misspell your own name on it."),
      t("群里有人 @ 你，你马上说：「这肯定是同名同姓！」", "When somebody tags you in the chat, say at once: “That must be another me! Same name!”"),
    ],
  },

  "palace-lantern-masked-dancer": {
    roles: [
      r(
        t("看见面具就报来历，一提银面具，手就往背后藏", "Tell the history of every mask you see. Hide your hands behind you whenever the silver one comes up."),
        s(t("这张是银的，南街老李家的，三钱银子……奴婢是猜的！", "Silver. From Old Li's stall on South Street. Three coins... just a guess!"), t("王爷身边的宫女，王爷跟谁跳的舞，你能不知道？", "Prince's maid, how could you not know who he was dancing with?")),
        s(t("奴婢整晚在补面具！银面具一共就两张……一张！就一张！", "I was mending masks all night! There were only two silver ones... one! Only one!"), t("御花园宫女，你看了一夜花灯，哪一盏最好看？", "Garden maid, you watched the lanterns all night. Which one was the best?")),
        s(t("奴婢不会跳舞！（跳得很好）……哎呀，抽筋，这是抽筋！", "I can't dance! (dances beautifully) ...Oh dear. It's a cramp! That was a cramp!"), t("御花园宫女，你转圈怎么转得这么熟？", "Garden maid, that was a very good twirl. Where did you learn it?")),
        s(t("奴婢跟王爷，就隔着一张面具……一道宫墙！清清白白！", "There was only ever a mask between me and the prince... a wall! A palace wall!"), t("昨晚那位是踩着雪跑的，谁的鞋还没干？", "She ran off through the snow last night. Whose shoes are still wet?")),
      ),
      r(
        t("一直夸花灯好看，夸着夸着就「砰！啪！」地比划起烟花来", "Go on about the lovely lanterns until you're acting out fireworks: “Boom! Whoosh!”"),
        s(t("奴婢看了一晚上花灯！又大又亮，「砰」的一声……是安静的那种！", "I watched the lanterns all night! So big, so bright, and then BOOM... quietly! They were very quiet!"), t("尚衣局宫女，面具都归你管，少了哪一张？", "Wardrobe maid, you look after the masks. Which one's missing?")),
        s(t("谁能作证？城门口的大爷……园子门口的！他能作证！", "Who saw me? The old man at the city ga... at the garden gate! He'll tell you!"), t("王爷身边的宫女，你昨晚跑来跑去，送什么呢？", "Prince's maid, you were running about all night. What were you carrying?")),
        s(t("这曲子我听过！……（赶紧绊一跤）你们看，我路都走不稳！", "I know this tune! ...(trips on purpose) See? I can hardly walk!"), t("王爷身边的宫女，你打拍子怎么一下都不错？", "Prince's maid, you haven't missed a single beat. Why's that?")),
        s(t("奴婢心里只有花，只有草，还有城西那家糖葫芦！没有王爷！", "There's only room in my heart for flowers and trees! And the candied fruit at the west market! No princes!"), t("跳了一整夜，那位肯定很困，谁一直在打哈欠？", "She danced all night. So who's been yawning all morning?")),
      ),
      r(
        t("替王爷说话特别快：「王爷的意思是……」一提纸条就捂袖子", "Speak for the prince at top speed: “What His Highness means is...” Cover your sleeve whenever notes come up."),
        s(t("王爷的意思是，他没看清！……奴婢的意思是，奴婢也没看清！", "What His Highness means is, he didn't see her face! ...What I mean is, neither did I!"), t("尚衣局宫女，这张面具，你认不认得？", "Wardrobe maid, do you recognize this mask?")),
        s(t("奴婢一直守在门口传话！不收钱！……没人问钱？那就好！", "I was at the door all night, passing on messages! For free! ...Nobody asked about money? Good!"), t("御花园宫女，我找了你一晚上，你在哪盏灯底下？", "Garden maid, I looked for you all evening. Which lantern were you under?")),
        s(t("王爷的意思是，像就行！（跳两步）不像吧？不像就好！", "What His Highness means is, close enough will do! (two steps) Not like that, is it? Thank goodness!"), t("尚衣局宫女，你怎么连手都摆对了？", "Wardrobe maid, how did you get the hands right as well?")),
        s(t("奴婢替王爷传过九十九张纸条，没有一张……是写给奴婢的！", "I've carried ninety-nine notes for the prince. Not one of them was ever... for me!"), t("她的轿子到宫门口了！谁头上的簪子是新的？", "His fiancée's at the gate! Whose hairpin is brand new?")),
      ),
    ],
    culprit: [
      t("银簪藏在袖子里：每说完一句话，就摸一下袖口。", "The silver hairpin's up your sleeve. Touch your cuff every time you finish a sentence."),
      t("故意踩错拍子，可曲子一到最后一句，你的脚自己动了。", "Get the steps wrong on purpose. But when the tune reaches its last line, your feet move by themselves."),
    ],
  },

  "show-villa-two-kisses": {
    roles: [
      r(
        t("对着镜头露出八颗牙，一被问就先看导演，再回答", "Give the camera your best smile. Whenever you're asked anything, look at the director before you answer."),
        s(t("这背影太糊了！……不过发型不错，观众应该会喜欢。", "That's far too blurry! ...Nice hair, though. The fans will love it."), t("新来的，你说泳池的水太凉，你什么时候试过？", "Late arrival, you said the pool's freezing. When were you in it?"), 1),
        s(t("十点我在房间背台词……写日记！十一点还在写！", "At ten I was in my room learning my lin... writing my diary! At eleven too!"), t("老好人，你每天晚上十点都不见人，去哪儿了？", "Nice one, you disappear at ten every night. Where do you go?")),
        s(t("他们俩走了？！合同里不是这么写的！……我是说，故事里！", "They've left together?! That's not in the contract! ...In the story, I mean! Our love story!"), t("新来的，你手机一直亮，是谁在等你？", "Late arrival, your phone keeps lighting up. Who's waiting for you?"), 1),
        s(t("（对镜头）我爱谁，只有观众能决定！……还有导演！", "(to camera) Only the viewers can decide who I love! ...And the director!"), t("最后问一句：昨晚谁的口红花了？", "One last question: whose lipstick was smudged last night?")),
      ),
      r(
        t("慢悠悠地撩头发，每句话说完都挑一下眉", "Flip your hair, take your time, and raise one eyebrow after every line."),
        s(t("哟，这么热闹？可惜不是我。要是我，我会看镜头的。", "Ooh, what a party. Pity it isn't me. If it were, I'd have looked at the camera."), t("人气第一，你一晚上没出房间，头发怎么是湿的？", "Fan favourite, you never left your room. So why was your hair wet?")),
        s(t("十点？我在花园打电话……打蚊子！十一点，蚊子又来了！", "At ten? I was in the garden on the pho... fighting mosquitoes! At eleven they came back!"), t("老好人，我们说的话，导演怎么每次都知道？", "Nice one, how does the director always know what we've said?")),
        s(t("两个都走了？那我还涨什么粉……我还等什么真爱！", "They've both gone? Then who's going to follow m... who's going to love me?!"), t("人气第一，你怎么比我还着急？", "Fan favourite, why are you more upset than I am?")),
        s(t("（对镜头）我来这里，是为了爱！也请大家……点个关注！", "(to camera) I came here for love! So please... like and follow!"), t("谁敢给我看看，自己昨晚十点在跟谁聊天？", "Who'll show me what they were texting at ten last night?")),
      ),
      r(
        t("见谁都递纸巾：「别难过。」眼睛却一直瞟导演的耳麦", "Offer everyone a tissue: “Don't be sad.” But keep glancing at the director's headset."),
        s(t("别难过，来，纸巾。……导演，这个角度，是不是没选好？", "Don't be sad. Have a tissue. ...Director, couldn't we have had a better angle?"), t("人气第一，你说你心里有人，是一个，还是两个？", "Fan favourite, you say there's someone in your heart. Is it one, or two?")),
        s(t("十点我在跟导演汇……跟大家说晚安！十一点，又说了一遍！", "At ten I was reporting t... saying good night to everyone! At eleven I said it again!"), t("新来的，你的香水，怎么泳池边上也有？", "Late arrival, why does the whole poolside smell of your perfume?"), 1),
        s(t("他们走了？！那我今晚的报告怎么写……我怎么睡得着啊！", "They've left?! How am I supposed to report th... to rest tonight?!"), t("新来的，来，纸巾。你哭的是哪一个？", "Late arrival, have a tissue. Which of the two are you crying about?"), 1),
        s(t("（对镜头）我谁都没选，是因为……没人安排我选！", "(to camera) I never chose anybody, because... nobody told me to!"), t("昨晚那位，纸巾给你，要不要擦擦嘴？", "To last night's mystery kisser, here's a tissue. Want to wipe your mouth?")),
      ),
    ],
    culprit: [
      t("咬定是监控的错：「灯那么暗，拍只猫都像我！」", "Blame the camera: “In that light, even a cat would look like me!”"),
      t("听说他们俩走了，你小声问：「两个都走了？一个都没留？」", "When you hear they've left, whisper: “Both of them? Not even one stayed?”"),
    ],
  },

  /* ---------------------------------------------------------------- more on stage */

  // the bride's ex and the videographer aren't always on: the first four never call on them
  "love-who-objected": {
    roles: [
      r(
        t("手抖，冒汗，说话卡壳；一出事就小声数：「一劫了……」", "Shake, sweat, and stumble over your words. Whenever something goes wrong, mutter: “That's one...”"),
        s(t("反、反对？！谁反对？！……（掰手指）一劫了。", "O-objects?! Who objects?! ...(counts on a finger) That's one."), t("伴娘，声音是从你那边传来的吧？", "Maid of honour, that came from your side, didn't it?")),
        s(t("我当时在看新娘！在出汗！在想……剩下两劫是什么！", "I was looking at my bride! I was sweating! I was wondering... what the other two disasters were!"), t("妈，您昨晚说「现在反悔还来得及」，是什么意思？", "Mom, last night you said it wasn't too late to back out. What did you mean?"), 3),
        s(t("跟我的戒指一样？！我的在……在手上！二、二劫了！", "Just like mine?! Mine's... on my finger! Th-that's two!"), t("新娘，我们的戒指，是不是买一送一的？", "Darling, those rings. Were they buy one, get one free?")),
        s(t("结！今天必须结！算命的说，过了三劫，就白头到老！", "We're getting married! Today! The fortune-teller said that after the third one, it's happily ever after!"), t("还有谁反对？一次说完，我数着呢！", "Does anyone else object? Say it now! I'm counting!")),
      ),
      r(
        t("笑得特别灿烂，捧花攥得死紧，眼睛一直往门口飘", "Smile radiantly, strangle your bouquet, and keep glancing at the exit."),
        s(t("没事没事！今天是我最幸福的一天！……门没锁吧？", "It's fine! It's the happiest day of my life! ...That door isn't locked, is it?"), t("新郎，有人反对，你怎么先看你妈？", "Darling, someone objected, and you looked at your mother first. Why?")),
        s(t("我当时在笑！一直在笑！婚纱里有纸响？那是……蕾丝！", "I was smiling! I never stopped! In my dress? Just something old, something new, something... booked!"), t("伴娘，你哭成这样，是替我高兴吗？", "Maid of honour, you're sobbing. Are those happy tears?")),
        s(t("一样的戒指？我只见过一枚！……（看门口）现在几点了？", "An identical ring? I've only ever seen one! ...(looks at the exit) What time is it?"), t("婆婆，您手上怎么戴着手套？", "Mother, why are you wearing gloves?"), 3),
        s(t("结，当然结！晚上七点以前……能办完吧？", "Of course we're getting married! It'll all be over by... seven, won't it?"), t("喊的那位，你反对的是他，还是我？", "Whoever shouted, were you objecting to him, or to me?")),
      ),
      r(
        t("哭个不停，每句话都带着哭腔，越劝哭得越凶", "Cry through every single line. The more they comfort you, the louder it gets."),
        s(t("呜呜呜……太感动了！谁会反对啊！我、我可没有！", "Waaah... it's so beautiful! Who would object?! N-not me!"), t("新娘，你刚才怎么松了一口气？", "Bride, why did you just breathe a sigh of relief?")),
        s(t("我在擦眼泪！他第一次给我……给她发消息，我就知道有戏！", "I was wiping my eyes! The first time he messaged m... messaged her, I just knew!"), t("新郎，你跟新娘是怎么认识的？再讲一遍好吗？", "Groom, remind me: how did you two meet?")),
        s(t("呜呜呜……我手上只有纸巾！你们看，都湿透了！", "Waaah... all I've got in my hand is tissues! Look! They're soaking!"), t("新郎，你的戒指，有没有多买一只？", "Groom, did you happen to buy a spare ring?")),
        s(t("结吧……呜呜……你们要幸福！他晚上脚凉，你记住啊！", "Get married... waaah... be happy! And he gets cold feet at night! Don't forget!"), t("谁不想让他们结？别看我，我在哭！", "Who doesn't want this wedding? Don't look at me! I'm crying!")),
      ),
      r(
        t("坐得笔直，冷笑，一句话噎死人，说完抿一口茶", "Sit very straight, smile coldly, flatten people with one sentence, then sip your tea."),
        s(t("有人反对？……（抿茶）总算有个明白人。", "Someone objects? ...(sips tea) At last. Somebody with sense."), t("新娘，你怎么不问是谁，先问门锁没锁？", "Dear, you didn't ask who it was. You asked about the door. Why?")),
        s(t("我坐在第一排，喝茶。六千块的……六块钱的茶。", "I was in the front row, drinking my tea. My six-thousand-dollar... my six-dollar tea."), t("伴娘，你跟我儿子，怎么好像很熟？", "Maid of honour, you seem to know my son rather well. Why's that?")),
        s(t("我的手？戴手套是因为……空调太冷。跟戒指没关系。", "My hands? The gloves are for... the air conditioning. Nothing to do with rings."), t("伴娘，把纸巾放下，手张开，里面是什么？", "Maid of honour, put down the tissues and open your hand. What's in there?")),
        s(t("酒席的钱都付了，结。不合适，七天之内能退。", "The banquet's paid for. Go ahead. If it doesn't fit, you've got seven days to return it."), t("喊的那位，坐到我旁边来，我请你喝茶。是谁？", "Whoever it was, come and sit by me. I'd like to buy you a cup of tea. Who was it?")),
      ),
      r(
        t("手插口袋坐最后一排，一提钱马上坐直", "Slouch at the back with your hands in your pockets. Sit up straight the moment anyone mentions money."),
        s(t("看我干什么？我是陪朋友来的！朋友呢？……去洗手间了！", "Why's everyone looking at me? I came with a friend! Where? ...In the washroom!"), t("新郎，你紧张什么？又不是你欠……又不是你喊的？", "Groom, what are you so nervous about? You don't owe any... you didn't shout it, did you?")),
        s(t("我在数天花板上的灯！四千盏……四十盏！", "I was counting the lights on the ceiling! Four thousand... forty! About forty!"), t("新娘，我给你发的短信，你怎么一条都没回？", "Bride, you never answered a single one of my texts. Why not?")),
        s(t("戒指？我要是买得起戒指，还用得着来要……来喝喜酒？", "A ring? If I could afford a ring, would I be here for my mon... for the free bar?"), t("新郎，你这只戒指多少钱？我就随便问问！", "Groom, how much was that ring? Just curious!")),
        s(t("结！赶紧结！收完份子钱，新娘，我们聊两句！", "Get married! Hurry up! And once the gift money's in, bride, let's have a quick word!"), t("今天要是散了，谁最高兴？", "If this all falls apart, who'll be the happiest?")),
      ),
      r(
        t("扛着机器怼到每个人脸上：「别停，情绪很好！」", "Push your camera into everyone's face: “Don't stop! The emotion's perfect!”"),
        s(t("都别动！这几个表情太值钱了！刚才那声，能再喊一遍吗？", "Nobody move! Those faces are worth a fortune! Could whoever it was shout that again?"), t("前任，你怎么一直躲镜头？", "Ex, why do you keep ducking out of the shot?")),
        s(t("我在拍全景！给别人家……给你们家拍的！绝对没拍两份！", "I was getting the wide shot! For another cli... for you! I'm definitely not filming this twice!"), t("新娘，我拍到你看了九次大门，你在等谁？", "Bride, I've got nine shots of you looking at that door. Who are you waiting for?")),
        s(t("手我拍到了！脸嘛……我当时在拍蛋糕！", "I got the hand! As for the face... I was filming the cake!"), t("伴娘，手举高一点，再哭一下，好吗？", "Maid of honour, hand up a little higher. Lovely. Could you cry again?")),
        s(t("结不结都行！结了是爱情片，不结是大片！", "Married or not, I'm happy! If you do, it's a romance! If you don't, it's a blockbuster!"), t("喊「我反对」的那位，对着镜头再来一句，好不好？", "Whoever objected, how about one more line, straight to camera?")),
      ),
    ],
    culprit: [
      t("第一个说：「是不是音响串音了？隔壁也在办婚礼！」", "Say it first: “Maybe it was the speakers! There's another wedding next door!”"),
      t("大家查手的时候，你把手插进口袋，再换另一只手伸出来。", "When they check everyone's hands, put yours in your pocket, then hold out the other one."),
    ],
  },

  // five to eight on stage: nobody calls on someone who comes after them and may not be there
  "show-wrap-party-leak": {
    roles: [
      r(
        t("激动得像还在片场：「卡！」一着急就抓头发", "Behave as if you're still on set: “Cut!” Tear at your hair whenever you're upset."),
        s(t("卡！音乐停！我拍了三年的结局，现在全网都看过了！", "Cut! Stop the music! Three years I spent on that ending, and now the whole internet's seen it!"), t("编剧，结局锁在你抽屉里，谁开过？", "Screenwriter, the ending was locked in your drawer. Who opened it?")),
        s(t("我当然看过结局！我还改……改天再说！编剧，别瞪我！", "Of course I've read the ending! I even chang... never mind! Stop glaring at me, screenwriter!"), t("女主角，截图里你说「他太敬业了」，他是谁？", "Leading lady, in those messages you wrote “He's so dedicated.” Who's he?")),
        s(t("最贵的衣服？！我这件……标签还在呢！明天要退的！", "The most expensive outfit?! Mine... still has the tag on! It's going back tomorrow!"), t("制片人，你这块表，够我再拍三场戏吧？", "Producer, that watch would pay for three more scenes, wouldn't it?")),
        s(t("这部戏要是砸了，我就回去拍婚礼！……其实我拍得挺好的！", "If this film flops, I'm back to shooting weddings! ...I was quite good at weddings!"), t("我给泄密的那位一个特写！看镜头，谁眨眼了？", "Here's a close-up for our leaker! Look at the camera! Who blinked?")),
      ),
      r(
        t("优雅地擦眼泪，一提绯闻就看一眼男主角", "Weep elegantly. Glance at your leading man whenever the rumours come up."),
        s(t("（眼泪马上下来）那是我的私信！我的隐私！……多少人点赞了？", "(instant tears) My private messages! How could they! ...How many likes has it got?"), t("男主角，我们的聊天记录，你给谁看过？", "Leading man, who have you shown our messages to?")),
        s(t("结局我昨天才看的！绯闻？我经纪人说……我是说，别人瞎说的！", "I only read the ending yesterday! The rumours? My agent said... I mean, people say all sorts!"), t("编剧，你把我写死了，是不是早就想好了？", "Screenwriter, you killed me off. Had you planned that all along?")),
        s(t("我的裙子是借的！……他们说，哭湿了要赔！", "My dress is borrowed! ...And if I cry on it, I have to pay for it!"), t("导演，三年没见你打过领带，今天怎么打了？", "Director, three years and I've never once seen you in a tie. Why tonight?")),
        s(t("我的前途……（擦泪）全靠这部戏了！拍我的左边脸！", "My whole career... (dabs eyes) depends on this film! My left side, please! Film my left side!"), t("你们看着我的眼泪说：谁最想上热搜？", "Look at these tears and tell me: which of you wanted to go viral?")),
      ),
      r(
        t("冷静地看手机，一提合同，就笑得特别标准", "Stay cool and keep checking your phone. Flash a perfect smile whenever contracts come up."),
        s(t("冷静。先看看评论。……哦，他们说我演得不错。", "Stay calm. Let's read the comments. ...Oh. They say I'm rather good."), t("制片人，电影还没上映，你怎么先笑了？", "Producer, it isn't even out yet. Why are you smiling?")),
        s(t("结局？我翻到自己活着，就没再看了。合同？什么合同？", "The ending? I stopped once I knew I survived. A contract? What contract?"), t("导演，最后一页的字，怎么跟前面的不一样？", "Director, why's the last page in a different font?")),
        s(t("我这身是赞助的。谁赞助的？……对面那家。对面商场！", "My suit's sponsored. By whom? ...The studio across the street. The store! The store!"), t("女主角，你这条项链，是戏里的，还是自己的？", "Leading lady, that necklace. Is it a prop, or is it yours?")),
        s(t("我的前途很清楚：下部戏三月开机。……哦，我没说过吗？", "My future's perfectly clear. The next film starts in March. ...Oh. Have I not mentioned that?"), t("谁手机里还有没发出去的草稿？打开看看？", "Who's still got a draft they haven't posted? Shall we have a look?")),
      ),
      r(
        t("抱着剧本谁都不信，说话像刀子，说完冷笑一声", "Hug your script and trust nobody. Say something cutting, then give a cold little laugh."),
        s(t("我的结局！我一个字一个字抄……写出来，锁起来的！", "My ending! I copied out... I wrote every word by hand and locked it away!"), t("导演，你说「借去看看」，看了三个礼拜？", "Director, you said you'd “just have a look”. For three weeks?")),
        s(t("看过结局的就你们几个。那本书里……我这心里，有数！", "Only you lot have ever seen the ending. It's in the boo... it's in my head who did it!"), t("男主角，最后那句台词你背得真熟，背给谁听的？", "Leading man, you know that last line by heart. Who have you been practising it on?")),
        s(t("看我干什么？我全身上下，就这支笔值钱！酒店拿的！", "Don't look at me! The only thing I own that's worth anything is this pen! And it's from a hotel!"), t("女主角，你说裙子是借的，跟谁借的？", "Leading lady, you say that dress is borrowed. From whom?")),
        s(t("改结局可以！只要网上没人说「这个结局好眼熟」！", "I can write a new ending! As long as nobody says “Haven't I read this somewhere?”"), t("爆料的人满篇错别字，谁平时「的」「得」不分？", "The leaker can't even spell! Which of you mixes up “your” and “you're”?")),
      ),
      r(
        t("一直在算票房，逮谁骂谁，一提预算就「哈哈哈」", "Keep working out the box office and shout at everyone. When the budget comes up: “Ha ha ha!”"),
        s(t("热搜第一？！这得省多少宣传费……我是说，太气人了！", "Number one trending?! Do you know how much that would cost in adverti... I mean, how awful!"), t("女主角，上热搜的是你，你花了多少钱？", "Leading lady, you're the one who's trending. How much did you pay?")),
        s(t("我看过结局，也看过账单！预算？哈哈哈！喝酒，喝酒！", "I've read the ending, and I've read the bills! The budget? Ha ha ha! Drink up, everyone!"), t("男主角，你下个月的档期，怎么突然满了？", "Leading man, why's your calendar suddenly full next month?")),
        s(t("我这西装三万块！……股票涨的时候买的！现在就值三百！", "My suit cost thirty thousand! ...Back when my shares were up! Now I'd get three hundred for it!"), t("编剧，你冷笑什么？你这双鞋多少钱？", "Screenwriter, what's so funny? How much were those shoes?")),
        s(t("票房只要到五个亿，我就没事了！……大家就没事了！", "If it makes five hundred million, I'm saved! ...We're saved! All of us!"), t("泄密的我不追究，下部戏的宣传归你管！是谁？", "Whoever leaked it, I'm not even angry! You can run my next campaign! Who is it?")),
      ),
      r(
        t("边给人补妆边套话：「闭眼，然后呢？」手机一直扣着", "Powder everyone's face while you fish for gossip: “Close your eyes. And then?” Keep your phone face down."),
        s(t("别皱眉，粉要裂了！……这截图，比我听说的还少两张呢！", "Don't frown, you'll crack! ...There should be two more messages than that, from what I've heard!"), t("女主角，你今晚哭了三回，哪一回是真的？", "Leading lady, that's three times you've cried tonight. Which one was real?")),
        s(t("结局？我没看过！我都是听十万……听十个人说的！", "The ending? I've never read it! I heard it from a hundred thou... from a few people!"), t("男主角，凌晨四点化着妆，你在跟谁谈价钱？", "Leading man, who were you haggling with at four in the morning, in my chair?")),
        s(t("最贵的衣服？我翻翻领子……这件是假的，那件也是假的！", "The most expensive outfit? Let me check the labels... fake. That one's fake too!"), t("制片人，你领子上这个粉，怎么不是我的色号？", "Producer, the powder on your collar isn't one of my shades. Whose is it?")),
        s(t("我就是个化妆的！你们的秘密，我一个字都没……没写全！", "I only do makeup! Your secrets? I never wrote a single... complete one!"), t("谁想上明天的头条？我替朋友问问！", "Who'd like to be tomorrow's headline? Asking for a friend!")),
      ),
      r(
        t("抱着胳膊话很少，一提女主角就脸红，低头看鞋", "Fold your arms and say little. Blush and look at your shoes whenever the leading lady comes up."),
        s(t("跳楼是我，落水是我。泄密，不是我。", "The jump was me. The river was me. The leak wasn't me."), t("导演，海报上为什么没有我的名字？", "Director, why isn't my name on the poster?")),
        s(t("结局？吃饭的时候，有人告诉我的。……两个人吃的饭。", "The ending? Somebody told me over dinner. ...It was dinner for two."), t("男主角，疼的都是我，领奖的怎么是你？", "Leading man, I do the falling. Why do you get the awards?")),
        s(t("我就这一件衣服。防火的。", "I only own this one jacket. It's fireproof."), t("女主角……你冷不冷？", "Leading lady... are you cold?")),
        s(t("以后我想站在镜头前面。正面。不着火的那种。", "One day I'd like to be in front of the camera. My face. Not on fire."), t("谁泄的密？我数三下。一。", "Who leaked it? I'll count to three. One.")),
      ),
      r(
        t("抱着一摞剧本数来数去，越数越慌：「怎么又少一本？」", "Count and recount your stack of scripts, more frightened every time: “Why's there one missing?”"),
        s(t("二十八、二十九、三十……三十一呢？没有！一直就三十本！", "Twenty-eight, twenty-nine, thirty... where's thirty-one? No! It was always thirty!"), t("化妆师，你借过一本，还了没有？", "Makeup artist, you borrowed one. Did you bring it back?")),
        s(t("都是我打印的！有一本去坐车……去装订了！对，去装订了！", "I printed every one! And one of them went for a ride... for repairs! It went for repairs!"), t("替身演员，你天天最早来，看见谁开过我的柜子？", "Stunt double, you're always here first. Who's been in my cupboard?")),
        s(t("我这身最便宜！四十块！口袋里还有……一张打车的小票？！", "Mine's the cheapest! Forty dollars! And in the pocket there's... a taxi receipt?!"), t("制片人，全场最贵的，是不是您？", "Producer, is it you? Are you the most expensive one here?")),
        s(t("别开除我！以后每本剧本，我都拴一根绳子！", "Please don't fire me! From now on, every script goes on a leash!"), t("有没有人在出租车上……捡到过什么？我就问问！", "Has anybody ever... found something in a taxi? Just wondering!")),
      ),
    ],
    culprit: [
      t("装成最受伤的那个：「我们得一起把内鬼揪出来！」再偷看一眼点赞数。", "Be the most wounded: “We have to find this traitor, together!” Then sneak a look at the number of likes."),
      t("有人看你的衣服，你就赶紧说：「打折的！打三折！」", "If anyone looks at your clothes: “It was on sale! Seventy percent off!”"),
    ],
  },

  /* ---------------------------------------------------------------- alone on stage */

  "solo-ceo-press": {
    roles: [
      r(
        t("表情沉重，官话连篇，一被问急就掏手帕擦汗", "Look grave and speak in official phrases. When they press you, take out a handkerchief and mop your brow."),
        s(t("（深深鞠躬）各位，对最近的事情，本人深表……深表遗憾！", "(bows deeply) Ladies and gentlemen, regarding recent events, I am deeply... deeply regretful!"), t("各位记者，一个一个来，谁先问？", "One at a time, please! Who'd like to begin?")),
        s(t("经查，都是一个临时工干的！他负责签字、转账，和重大决定！", "We've looked into it, and it was all a temp! He was in charge of signatures, transfers and major decisions!"), t("你问我知不知情？那我问问你，你知情吗？", "You're asking whether I knew? Then let me ask you: did you?")),
        s(t("那条消息？！「把文件都烧了」……那是天冷，我关心员工！", "That message?! “Burn the files”... it was a cold night! I was looking after my staff!"), t("这位记者，截图能不能先借我看看？", "You with the phone, may I borrow that screenshot for a moment?")),
        s(t("我保证，一定严肃处理！从我做起……从我身边的人做起！", "I promise we'll be very strict! Starting with me... with the people around me!"), t("没有问题了吧？太好了！……谁又举手了？", "No more questions? Wonderful! ...Whose hand is that?")),
      ),
    ],
    culprit: [
      t("把锅甩给「临时工」；说两次「我也是刚刚才知道」；有人提问就反问。", "Blame “a temp”. Say “I only just found out myself” twice, and answer every question with a question."),
      t("看两次手表，好像急着赶飞机，让人以为你要跑路。", "Check your watch twice, as if you've got a plane to catch, so they think you're about to run."),
    ],
  },

  "solo-eulogy": {
    roles: [
      r(
        t("一脸悲伤，说两句就擦眼泪，眼睛总往律师那边瞟", "Look grief-stricken and dab your eyes every few words, while your gaze keeps drifting to the lawyer."),
        s(t("（深深鞠躬）舅舅走得太突然了……突然得，我连夜买了票！", "(bows deeply) Uncle Frank went so suddenly... so suddenly, I took the very next flight!"), t("各位亲戚，你们……都是舅舅这边的吧？", "Everyone, you're all... from Uncle's side, are you?")),
        s(t("舅舅这辈子就爱钓鱼！……不是？对对对，下棋！钓着鱼下棋！", "Uncle's one great love was fishing! ...No? Right, right, chess! He used to fish while he played chess!"), t("哪位还记得舅舅的工作？我就是想听你们说！", "Who remembers what he did for a living? I'd just love to hear it from you!")),
        s(t("小名？！当然知道！叫小……小什么来着？我一哭就忘！", "His nickname?! Of course I know it! It was Little... Little what? I always forget when I'm crying!"), t("律师，能不能提示一下，几个字的？", "Could the lawyer give me a hint? How many letters?")),
        s(t("请大家为舅舅默哀一分钟。……（小声）遗嘱几点念？", "A minute's silence for Uncle Frank, please. ...(whispers) What time do we read the will?"), t("各位，舅舅最疼的是我，没人反对吧？", "Everyone, I was his favourite. Nobody's going to argue with that, are they?")),
      ),
    ],
    culprit: [
      t("说错两次舅舅的事（工作、爱好都行），被纠正就说「对对对，我记混了」。", "Get two facts about him wrong, like his job or his hobby. When they correct you: “Right, right, I mixed it up.”"),
      t("时不时朝棺材看一眼，好像在等谁坐起来，让人往别处猜。", "Keep glancing at the coffin as if you're waiting for someone to sit up, so they guess wrong."),
    ],
  },

  "solo-bachelorette-speech": {
    roles: [
      r(
        t("笑得特别大声，一提新郎就停半秒，再接着笑", "Laugh a little too loudly. Pause for half a second whenever the groom comes up, then laugh again."),
        s(t("（举杯）我跟新娘认识二十年了！我们什么都分享！……什么都分享！", "(raises glass) I've known the bride for twenty years! We've always shared everything! ...Everything!"), t("各位先告诉我，酒都倒满了没有？", "First things first: is everyone's glass full?")),
        s(t("新郎人特别好！睡觉只睡右边……我猜的！看面相猜的！", "The groom's lovely! He only ever sleeps on the right side... I'm guessing! He's got that kind of face!"), t("新娘，你当初怎么不问问我，他这人怎么样？", "Bride, why did you never ask me what he was like?")),
        s(t("单独？！跟我？！他肯定是想问气球！对，气球的事！", "Alone?! With me?! It must be about the balloons! Yes! The balloons!"), t("你们别这么看我！谁……谁还要蛋糕？", "Stop looking at me like that! Who... who wants more cake?")),
        s(t("干杯！白头到老！他要是闹脾气，你问我……我猜得可准了！", "Cheers! Grow old together! And if he ever sulks, ask me what works... I'm a very good guesser!"), t("各位，喝完这杯，刚才的话能不能都忘了？", "Everyone, once we've drunk this, could we forget everything I just said?")),
      ),
    ],
    culprit: [
      t("不小心叫他一声「兔兔」，马上改口；再说漏一件枕边人才知道的事。", "Call him “Bunny” by accident and correct yourself at once. Then let slip something only a girlfriend would know."),
      t("一直为派对的装饰道歉，让大家以为你是把预算花超了。", "Keep apologizing for the decorations, so they think you blew the budget."),
    ],
  },

  "solo-splitting-the-assets": {
    roles: [
      r(
        t("装得很潇洒，语速飞快，一说到小东西就慢下来", "Act carefree and talk fast. Slow right down whenever you get to the little things."),
        s(t("好，我放下了！彻底放下了！今天就走个流程，很快的！", "Right! I'm over it! Completely over it! This is just paperwork. It won't take long!"), t("TA……今天不来吗？我就随便问问！", "So, is my ex... coming today? Just wondering!")),
        s(t("房子，给 TA！车，给 TA！那对杯子……归我们！归我！归我！", "The house? Theirs! The car? Theirs! The matching mugs... we keep those! I! I keep those!"), t("那件破了洞的卫衣，有人要跟我抢吗？", "That old hoodie with the hole in it. Does anybody want to fight me for it?")),
        s(t("狗归我了？那……那周末谁来看它？总得有人来看它啊！", "I can keep the dog? Then... who's going to visit on weekends? Somebody has to visit the dog!"), t("TA 打电话的时候，声音听起来怎么样？", "How did they sound on the phone? Honestly?")),
        s(t("祝 TA 幸福！祝 TA……胃不好，少喝冰的！好了，说完了！", "I wish them every happiness! And tell them to... wear a scarf, it's getting cold! There. Done!"), t("各位，签了字，还能不能……再签回来？", "Everyone, once these are signed, is there any way to... un-sign them?")),
      ),
    ],
    culprit: [
      t("为不值钱的小东西拼命争；有一次把「我」说成「我们」，再赶紧改。", "Fight hardest over things worth nothing. Say “we” instead of “I” once, then correct yourself."),
      t("一提到存款就含糊其辞，让大家以为你把钱藏起来了。", "Go vague every time the savings come up, so they think you've hidden money."),
    ],
  },
};
