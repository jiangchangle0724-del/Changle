import type { T } from "../i18n";
import type { RoleScript, SceneScript, ScriptStep } from "./dramaScripts";

/**
 * 戏精大赏 · 新手台词本, the second book (Dec 22): the scenes everyone can play that had none. With lines there
 * were seven for two on stage and four for four, which is what a table of four and one of six get: they went
 * through them in two nights. The rules are the first book's (dramaScripts.ts).
 */
const t = (zh: string, en: string): T => ({ zh, en });
const s = (say: T, ask: T): ScriptStep => ({ say, ask });
const r = (trait: T, ...steps: ScriptStep[]): RoleScript => ({ trait, steps });

export const MORE_SCRIPTS: Record<string, SceneScript> = {
  /* ---------------------------------------------------------------- four on stage */

  "office-missing-bonus": {
    roles: [
      r(
        t("背着手来回踱步，一有人问具体多少钱，就「哈哈哈」打岔", "Pace with your hands behind your back. Whenever anyone asks how much, laugh it off: “Ha ha, let's not talk numbers.”"),
        s(t("都别走！今年的红包可是我自掏腰包，最厚的那一个，没了！", "Nobody leaves! Those bonuses came out of my own pocket, and the fattest one is gone!"), t("财务，箱子锁在你的柜子里，它自己长腿跑了？", "Accountant, that box was locked in your cabinet. Did it grow legs?")),
        s(t("我今天就去柜子那儿看过一眼，数了数……哈哈哈，数目的事，先不谈！", "I only went to the cabinet once today, to count... ha ha, let's not talk numbers!"), t("实习生，你昨天最后一个走，柜子那边有没有动静？", "Intern, you were the last to leave yesterday. Did you hear anything from that cabinet?")),
        s(t("蹲了三分钟？我这老腰，蹲三十秒就得叫救护车！", "Crouched for three minutes? With my back? Thirty seconds and you'd be calling an ambulance!"), t("销售冠军，你天天说自己深蹲最稳，那个人像不像你？", "Top salesperson, you're always bragging about your squats. Does that sound like anyone you know?")),
        s(t("我口袋里只有半张彩票！我偷我自己的钱，图什么？", "All I've got in my pockets is half a lottery ticket! Why would I steal from myself?"), t("最后问一句，谁的包今天特别鼓？都给我拍一拍！", "Last question: whose bag looks extra full today? Give them a pat, all of you!")),
      ),
      r(
        t("抱着账本一字一顿，一听到「钥匙」两个字，就把账本抱得更紧", "Hug your ledger and speak very precisely. Every time someone says “key”, hug it tighter."),
        s(t("我数了三遍，少的就是最厚的那一个，账上差得清清楚楚。", "I counted three times. It's the fattest one that's missing. The books don't lie."), t("老板，您早上说要「再看一眼」箱子，您看完锁了吗？", "Boss, you wanted “one more look” at that box this morning. Did you lock it afterwards?")),
        s(t("柜子一直锁着，钥匙一直在我身上……基本上，一直在。", "The cabinet was locked. The key was on me the whole time... basically the whole time."), t("销售冠军，你上午在我柜子旁边转了三圈，找什么呢？", "Top salesperson, you circled my cabinet three times this morning. Looking for something?")),
        s(t("三分钟？我开那把锁只要两秒！蹲那么久的，肯定不是管钥匙的人！", "Three minutes? I open that lock in two seconds! Whoever it was, it wasn't the one with the key!"), t("实习生，你的鞋带今天散了几次？都是在哪儿系的？", "Intern, how many times did your laces come undone today? And where exactly did you tie them?")),
        s(t("我的包在这儿，里面只有计算器和降压药，随便查！", "Here's my bag. One calculator, one bottle of blood pressure pills. Go ahead, audit me."), t("账总要平的。谁现在还回来，我就记成「借支」，行不行？", "The books have to balance. Give it back now and I'll file it as a loan. Anyone?")),
      ),
      r(
        t("缩着脖子抱着一摞纸，每句话都用「我不是那个意思」收尾", "Hunch over your stack of paper and end your sentences with “...not that I'm saying anything.”"),
        s(t("我、我是最后一个走的，可我真的什么都没拿！我不是那个意思……", "I-I was the last to leave, but I didn't take anything! Not that I'm saying anything..."), t("财务，那把钥匙借出去过，您后来登记了吗？我不是那个意思……", "Accountant, that key got borrowed once. Did you ever write it down? Not that I'm saying anything...")),
        s(t("我就去那边打印了一百……不是，就几张！我不是那个意思……", "I only went over there to print a hundred... a few! A few pages! Not that I'm saying anything."), t("老板，今年的红包，是不是比去年……薄了一点点？我瞎猜的！", "Boss, are the envelopes a little... thinner than last year? Just a wild guess!")),
        s(t("我是蹲过！我蹲下来捡纸！可捡纸只要十秒，真的只要十秒！", "Okay, I did crouch! I was picking up paper! But that takes ten seconds. I swear, ten!"), t("销售冠军，你昨天是不是蹲在那儿打了个好长的电话？", "Top salesperson, weren't you crouched over there on a really long phone call yesterday?")),
        s(t("你们看，我包里全是简……简单的打印纸！红包真不在我这儿！", "Look, my bag's full of résu... regular paper! The envelope isn't in here!"), t("要不我们一起把包打开？我数三二一，谁都别耍赖？", "How about we all open our bags together? On three. No cheating?")),
      ),
      r(
        t("嗓门特别大，三句话不离「业绩」，说完给自己鼓个掌", "Talk at full volume, bring up your sales numbers every time, and give yourself a little round of applause."),
        s(t("最厚的那个本来就是我的！业绩第一，我用得着偷自己的东西？", "The fattest one was mine anyway! Number one in sales! Why would I steal my own envelope?"), t("老板，您该不会是舍不得给，自己先收回去了吧？", "Boss, you didn't get cold feet and take it back, did you?")),
        s(t("我路过柜子三次，是去拜一拜我的红包，祝它业绩长红！", "I walked past that cabinet three times to pay my respects to my bonus. It's called manifesting!"), t("财务，我那几张单子你查得那么细，是不是早就盯上我的红包了？", "Accountant, why were you digging through my orders? Had your eye on my envelope already?")),
        s(t("三分钟？三分钟我能签两个大单！我哪有空蹲在那儿！", "Three minutes? I could close two deals in three minutes! I don't have time to crouch!"), t("实习生，抱着那么厚一摞纸蹲下去，要不要三分钟？", "Intern, with a stack of paper that size, how long does it take you to get back up?")),
        s(t("搜我！我身上只有业绩！红包要是在我这儿，我现场倒立！", "Search me! All I'm carrying is results! If it's on me, I'll do a handstand right here!"), t("打个赌：找到红包，拿的人请全公司吃火锅，谁敢？", "Let's bet: when we find it, whoever took it buys the whole company hot pot. Who's in?")),
      ),
    ],
    culprit: [
      t("抢先着急：「别吵了，先报警！」说完马上又说：「算了，家丑不可外扬。」", "Panic first: “Stop arguing, let's call the police!” Then, right away: “No, no, let's keep this in the family.”"),
      t("红包就在你包里：每次有人说「包」，你就把包往身后挪一点。", "The envelope's in your bag. Every time someone says “bag”, slide yours a little further behind you."),
    ],
  },

  "family-heirloom-receipt": {
    roles: [
      r(
        t("一直拿袖子擦花瓶，谁靠近一步，就抱着它往后退一步", "Keep polishing the vase with your sleeve. If anyone comes a step closer, pick it up and take a step back."),
        s(t("这花瓶我锁了二十年，谁都没碰过！这张小票……怎么是昨天的？！", "I've kept this locked up for twenty years! Nobody's touched it! So why is this receipt from... yesterday?!"), t("晚辈，上周搬家是你搬的，你是不是把箱子放错了一个？", "Mover, you carried every box last week. Did one of them end up where it shouldn't?")),
        s(t("我就是每天给它擦擦灰！这个泥点子？古董嘛，有点土很正常！", "I just dust it every day! This mud? It's an antique. Antiques come with a bit of earth!"), t("表亲，你昨天围着它转了半个小时，找什么呢？", "Cousin, you circled this vase for half an hour yesterday. What were you looking for?")),
        s(t("裂纹像一朵云！不对，像一条龙！反正下雨天看得最清楚！", "The crack looks like a cloud! No, a dragon! Anyway, you see it best when it's raining!"), t("摄影师，你的照片里，怎么一条裂纹都没有？", "Photographer, why is there no crack at all in your pictures?")),
        s(t("等长辈来了，就说我天天守着，是花瓶自己……变年轻了！", "When our elder gets here: I guarded it day and night, and the vase simply... got younger!"), t("谁敢跟我一起摸着花瓶发个誓？一个都别跑！", "Who'll put a hand on this vase and swear with me? Nobody leaves!")),
      ),
      r(
        t("举着手机跟花瓶比来比去，每比一次，就皱一次眉", "Hold your phone up next to the vase, compare, and frown. Do it again and again."),
        s(t("我昨天刚拍的特写，你们看！这花瓶……怎么比照片还新？", "I took close-ups yesterday. Look! Why is the vase... newer than the photo?"), t("保管人，柜子的钥匙，除了你还有谁有？", "Keeper, who has a key to that cabinet besides you?")),
        s(t("我就拍了拍照，顺手修了修图。就一点点！谁拍照不修图！", "I only took pictures. And retouched them. A little! Everybody retouches!"), t("晚辈，搬家那天我听见「哐当」一声，那是什么？", "Mover, on moving day I heard a crash. What was that?")),
        s(t("裂纹是直的！照片里怎么没有？那是因为……光线太好了！", "The crack was a straight line! Why isn't it in the photos? Because the lighting was... too good!"), t("表亲，你不是行家吗？裂纹在左边还是右边，你先说！", "Cousin, you're the expert. Left side or right side? You go first!")),
        s(t("我提议统一口径：灯光问题。所有的问题，都是灯光问题！", "Let's all agree on one story: it's the lighting. Everything is always the lighting!"), t("我现在给大家拍张合影，谁笑得最心虚，就是谁，来！", "Group photo, right now. Whoever has the guiltiest smile did it. Ready?")),
      ),
      r(
        t("说话像电视鉴宝，看见什么都报个价，报完竖起一根手指", "Talk like the host of an antiques show. Put a price on everything you see, with one finger raised."),
        s(t("都让一让！这釉色，这包浆，这……这小票上写着三十九块九？", "Step aside! That glaze! That patina! That... receipt for thirty-nine ninety?"), t("保管人，传了三代的宝贝，底下怎么贴着打折标？", "Keeper, three generations in the family, and there's a clearance sticker on the bottom?")),
        s(t("我就远远看了一眼，一眼就看出它是……很久以前的那个朝代！", "I only glanced at it from a distance, and I knew at once it was... one of the older dynasties!"), t("摄影师，昨天那张照片能不能放大，让我「鉴定」一下？", "Photographer, could you zoom in on that photo so I can, uh, authenticate it?")),
        s(t("裂纹嘛，行话叫「开片」！什么形状？就是……开了一片的形状！", "The crack? The technical term is “crazing”! What shape? Well... a crazy one!"), t("保管人，你天天擦它，裂纹几厘米，总该背得出来吧？", "Keeper, you polish it every day. Surely you know how long that crack is?")),
        s(t("我来估个价：我的眼光，无价！这个花瓶，三十九块九！", "My final valuation: my eye, priceless! This vase, thirty-nine ninety!"), t("晚辈，原装盒子呢？有盒子，价钱能翻一倍！", "Mover, where's the original box? With the box it's worth double!")),
      ),
      r(
        t("手脚停不下来，一直在收拾东西，一听到「盒子」就咳嗽", "Never stop tidying up. Every time someone says “box”, cough."),
        s(t("上周搬家我可小心了！每个箱子，我都像抱小孩一样抱着走的！", "I was so careful last week! I carried every single box like a baby!"), t("表亲，一样东西摔没摔过，你听声音听得出来吗？", "Cousin, can you tell by the sound whether something's been dropped?")),
        s(t("「哐当」一声？那是……锅！花瓶我装在礼品袋里，稳得很！", "That crash? That was... a wok! The vase was in a gift bag, perfectly safe!"), t("保管人，花瓶里怎么倒出来一个雨伞的塑料头？", "Keeper, why did a little umbrella tip fall out of the vase?")),
        s(t("裂纹是个「之」字！我抱了它一路，脸贴着脸，我最清楚！", "It's a zigzag! I held it the whole way, cheek to cheek. Nobody knows it better than me!"), t("摄影师，老照片里明明有裂纹，新的怎么就没了？", "Photographer, there was a crack in the old photos. Where did it go in the new ones?")),
        s(t("等长辈来了，我搬椅子、倒茶、拿行李，就是别让我搬花瓶！", "When our elder arrives I'll carry chairs, tea, luggage, anything. Just not the vase!"), t("要不大家凑钱买个真的？谁掏钱最快，谁就最可疑！", "Should we chip in for a real one? Whoever reaches for their wallet first looks guiltiest!")),
      ),
    ],
    culprit: [
      t("把话题往「眼光」上带：「现在的问题不是谁换的，是你们谁看得出来？」", "Turn it into a test of taste: “The question isn't who switched it. It's which of you could even tell.”"),
      t("说裂纹的时候，说得特别细，然后马上补一句：「我、我猜的。」", "Describe the crack in far too much detail, then quickly add: “I mean... I'm guessing.”"),
    ],
  },

  "love-rainy-umbrella": {
    roles: [
      r(
        t("满嘴浪漫，可是一有人要看票，就把票捂在胸口", "Be as romantic as you can. The moment anyone wants to see the tickets, clutch them to your chest."),
        s(t("今晚就我们两个人，我保证！……这四张票，是雨下出来的！", "Tonight it's just the two of us, I promise! These four tickets? They fell with the rain!"), t("顺路的，温哥华这么大，你怎么偏偏顺路到这把伞底下？", "Passing friend, it's a big city. How did you happen to pass right under this umbrella?")),
        s(t("我买的是两张！票面你们别看，上面的……座位号，它害羞！", "I bought two! Don't look at the front of them. The seat numbers are... shy!"), t("另一位，你昨天还说最讨厌看演出，今天怎么穿得这么隆重？", "Other friend, yesterday you said you hated shows. So why are you all dressed up?")),
        s(t("八个座位？我请全场喝热可可！……有没有学生价？", "Eight seats? Hot chocolate for everyone, on me! ...Is there a student price?"), t("赴约的，人多也可以很浪漫，对不对？你怎么一直看手？", "My date, a crowd can be romantic too, right? Why do you keep looking at your hand?")),
        s(t("我原本的打算，是散场以后，跟你两个人慢慢走回家。", "My real plan was to walk you home after the show. Slowly. Just us."), t("你们三个，谁现在说实话，今晚最好的位子给谁！", "You three: whoever tells the truth right now gets the best seat in the house!")),
      ),
      r(
        t("一要说心里话，就低头看手心，看完更慌", "Whenever you try to say something heartfelt, glance at your palm. Then look even more panicked."),
        s(t("我有些话，想在今晚对你说……（看手心）……「咕噜」？什么咕噜？", "There's something I want to tell you tonight... (checks palm) ...“blorp”? What's “blorp”?"), t("发起人，说好了两个人，后面怎么还排着队？", "Planner, you said just us two. So why is there a queue?")),
        s(t("我提前半小时就到了，在雨里背……在雨里站着，看雨！", "I was here half an hour early, practising my... my standing in the rain. I like the rain!"), t("顺路的，你袖子里是什么？怎么还露出一个角？", "Passing friend, what's that sticking out of your sleeve?")),
        s(t("八个人？那我这段话，是不是得借个麦克风？", "Eight people? Should I be asking for a microphone, then?"), t("另一位，你包里那一沓是节目单吗？能不能借我抄两句？", "Other friend, is that a stack of programmes in your bag? Any good lines I could borrow?")),
        s(t("字全糊了，我就直说吧：今晚人再多，我也只看你一个。", "The ink's gone, so I'll just say it: however many people come, I'm only looking at you."), t("发起人，伞是你的，票怎么会从伞里掉出来？", "Planner, it's your umbrella. How did the tickets get in it?")),
      ),
      r(
        t("装作刚路过，手老往袖子里缩，一紧张就喊「看，那边！」", "Act like you're just passing. Keep your hands up your sleeves. When you're nervous, shout “Look, over there!”"),
        s(t("好巧啊！我就是进来躲个雨。票？什么票？看，那边！", "What a coincidence! I'm just sheltering from the rain. Tickets? What tickets? Look, over there!"), t("另一位，你不是说今晚在家睡觉吗？你也来躲雨？", "Other friend, weren't you having an early night? Sheltering from the rain too?")),
        s(t("我在练一个手……手部保暖！冬天嘛，票……手最怕冷！", "I was practising a tri... trying to warm my hands! It's winter! My tickets... my fingers get cold!"), t("发起人，你的票为什么一直捂着？上面写了我的名字？", "Planner, why do you keep hiding your tickets? Is my name on one?")),
        s(t("八个座位！我能从帽子里再变出两个观众，要不要看？", "Eight seats! I could pull two more people out of a hat. Want to see?"), t("赴约的，你手心里写的什么？念出来听听！", "Date, what's that on your palm? Read it out!")),
        s(t("我原本的打算，是给你们变一朵玫瑰，变不出来，才躲进伞底下的！", "My real plan was to make a rose appear for you two. It didn't. So I hid under the umbrella!"), t("我数三下，谁心里有鬼，票就从谁身上掉出来！一、二……", "On three, a ticket will fall out of whoever's guilty! One, two...")),
      ),
      r(
        t("嘴上说「我最讨厌凑热闹」，手却一直往别人手里塞纸", "Keep saying “I hate tagging along” while pressing bits of paper into everyone's hands."),
        s(t("我最讨厌凑热闹了，真的。我来……是来劝你们早点回家的！", "I hate tagging along, honestly. I only came to... tell you two not to stay out late!"), t("发起人，两个人买四张票，你数学是谁教的？", "Planner, four tickets for two people. Who taught you to count?")),
        s(t("我包里？全是传……传统点心！不能打开，打开就凉了！", "My bag? It's full of fly... fried snacks! Don't open it, they'll get cold!"), t("顺路的，你刚才那张票，是从哪儿变出来的？", "Passing friend, where did you just pull that ticket from?")),
        s(t("八个座位？太好了！我认识一个乐……一群乐呵呵的人，都能来坐！", "Eight seats? Wonderful! I know a ban... a bunch of people who'd love to come!"), t("赴约的，你喜欢听吉他吗？下周六你有没有空？", "Date, do you like guitar music? Are you free next Saturday, by any chance?")),
        s(t("我原本的打算，是散场以后问一句：你们愿不愿意当我的头号粉丝？", "My real plan was to ask you after the show: will you two be my very first fans?"), t("最后举个手：今晚谁是真的只想来看演出的？", "Last thing, hands up: who actually came for the show?")),
      ),
    ],
    culprit: [
      t("一直夸四个人比两个人好：「人多热闹，聊天也不尴尬，对吧？」", "Keep praising crowds: “Four is so much cosier than two. No awkward silences, right?”"),
      t("每次有人说「单独」或者「两个人」，你就马上说：「要不再叫几个朋友？」", "Every time someone says “alone” or “just us”, jump in: “Should we invite a few more people?”"),
    ],
  },

  "office-remote-beach": {
    roles: [
      r(
        t("上半身坐得笔直，谁叫你站起来，你就说「我坐着更专业」", "Sit bolt upright. If anyone asks you to stand, say “I'm more professional sitting down.”"),
        s(t("所有人打开摄像头！怎么每个人背后都是海？谁去度假了没请假？", "Cameras on! Why is everyone at the beach? Who went on vacation without telling me?"), t("设计师，背景模板是你做的，这海景房也是你盖的？", "Designer, you made the template. Did you build the beach house too?")),
        s(t("我的设备没问题！站起来？不行，我坐着更专业！", "My setup is fine! Stand up? No. I'm more professional sitting down!"), t("客服，你那边嗡嗡嗡的，是海浪，还是洗衣机？", "Support, that humming on your end. Is that waves, or a washing machine?")),
        s(t("（马上微笑）您好您好！这个背景，是我们特意为您准备的！", "(instant smile) Welcome, welcome! This background? We prepared it especially for you!"), t("技术，你快告诉客户，我们今天按时交付，对吧？", "Tech, tell the client we're delivering on time today. We are, right?")),
        s(t("今天的进度：像海浪一样，一波一波，稳步推进！", "Today's update: like the tide, we keep coming in. Slowly. But surely."), t("会后谁都别走，我要看看，谁的电脑里还存着旧模板！", "Nobody leaves after this call. I want to see who still has the old template!")),
      ),
      r(
        t("嘴上说「马上就好」，手一直假装点鼠标，越点越快", "Keep saying “Almost there!” while clicking an imaginary mouse, faster and faster."),
        s(t("模板我昨天检查过，是蓝天白云办公楼！这片海，绝对不是我画的！", "I checked that template yesterday. It was an office with blue skies! I did not paint that ocean!"), t("技术，共享文件夹谁都能改，你不管管？", "Tech, anyone can edit the shared folder. Isn't that your job?")),
        s(t("别动背景！后面……后面什么都没有！真的，别往后面看！", "Don't move the background! There's nothing behind it! Really! Don't look behind it!"), t("经理，您能站起来，让我调一下光线吗？就三秒！", "Manager, could you stand up so I can fix your lighting? Three seconds!")),
        s(t("这房子的配色太高级了！我今晚就可以去……采风！", "The colours in this house are stunning! I could go there tonight. For... inspiration!"), t("客服，你快介绍一下我们的设计，帮我拖两分钟！", "Support, tell the client all about our design! Buy me two minutes!")),
        s(t("设计进度百分之九十九！剩下那百分之一，在海平面下面！", "The design is ninety-nine percent done! The last one percent is just below sea level!"), t("谁的背景现在还会动？会动的那个，肯定有鬼！", "Whose background is still moving? That's our culprit!")),
      ),
      r(
        t("说话一卡一卡的，一紧张就说「信号……不好……」，然后定住", "Talk in broken bits. When you're cornered, say “You're... breaking... up...” and freeze mid-gesture."),
        s(t("喂？喂？我这边……信号不好……海浪声？我还以为是你们那边！", "Hello? Hello? You're... breaking up... Waves? I thought that was you!"), t("经理，会是您开的，背景音乐也是您放的吗？", "Manager, you started the call. Did you start the soundtrack too?")),
        s(t("我在家里呀！这个圆圆的玻璃门？是鱼缸！我养了几只……袜子！", "I'm at home! That round glass door? It's a fish tank! I keep... socks!"), t("设计师，你一直挡着屏幕，后面到底藏了什么？", "Designer, you keep covering your screen. What are you hiding back there?")),
        s(t("尊敬的客户您好！海景房？请问带不带洗衣房？……我随便问问！", "Dear valued client! A beach house? Does it come with a laundry room? Just... asking!"), t("技术，你快把海浪声关了，客户在听呢！", "Tech, turn off the waves! The client can hear them!")),
        s(t("客户反馈全部处理完毕，洗得干干净净，也……烘干了！", "All client feedback has been handled, washed clean, and... tumble dried!"), t("刚才「嘀」的那一声是谁的？不是我的！绝对不是我的！", "That beep just now, whose was it? Not mine! Definitely not mine!")),
      ),
      r(
        t("满嘴专业名词，什么问题都说「十秒就好」，然后开始倒数", "Use jargon for everything. Promise “Ten seconds!” for any problem, and start counting down."),
        s(t("小问题！缓存里进了点海水，我重启一下，十秒就好！", "Easy fix! There's a bit of seawater in the cache. I'll reboot. Ten seconds!"), t("客服，你的麦克风一开就有海浪，你把头伸进贝壳里了？", "Support, your mic sounds like the ocean. Is your head in a seashell?")),
        s(t("我的系统没问题！共享文件的密码？当然在我脑子里……的某个地方！", "My system's fine! The shared-file password? It's in my head... somewhere!"), t("设计师，旧模板你电脑里有备份吧？快发出来呀！", "Designer, you've got the old template on your computer, right? Send it over!")),
        s(t("报告客户：海浪声，是我们最新的三维立体沉浸式……欢迎音乐！", "To our client: the waves are our new three-dimensional immersive... welcome music!"), t("经理，您的摄像头歪了，下面那些小熊是什么？", "Manager, your camera slipped. Are those teddy bears on your legs?")),
        s(t("所有系统运行正常！十、九、八……算了，明天一定正常！", "All systems normal! Ten, nine, eight... they'll be normal by tomorrow!"), t("我现在打开修改记录，谁的心跳最快，自己举手？", "I'm opening the edit history now. Whose heart is beating fastest? Hands up!")),
      ),
    ],
    culprit: [
      t("抢着关心别的事：「背景不重要，大家今天开不开心，才最重要！」", "Change the subject: “Who cares about the background? Is everyone happy today? That's what matters.”"),
      t("每次有人说「交付」或者「提醒」，你就马上夸这片海真蓝。", "Every time someone says “deliver” or “deadline”, start admiring how blue the ocean is."),
    ],
  },

  "crime-library-last-page": {
    roles: [
      r(
        t("一本正经地主持，被问到书里的细节，就偷偷看一眼封底", "Host with great dignity. When you're asked about any detail of the book, sneak a look at the back cover."),
        s(t("现在翻到最后一页，请看结局……结局呢？最后一页被人撕了！", "And now, let's turn to the final page... where's the final page? Someone tore it out!"), t("收藏者，书是你的宝贝，你昨晚抱着它睡的吧？", "Collector, that book's your treasure. Didn't you sleep with it last night?")),
        s(t("我读得非常仔细！这本书讲的是爱、恨，和「一个惊人的秘密」！", "I read it very closely! It's about love, hate, and “one shocking secret”!"), t("新成员，书最后是你借走的，还回来怎么是潮的？", "New member, you had it last. Why did it come back damp?")),
        s(t("我来编一个结局：凶手就是……封底上没写的那个人！", "Let me offer an ending: the killer is... whoever the back cover doesn't mention!"), t("爱好者，你不是早猜到了吗？凶手姓什么？", "Mystery fan, you solved it ages ago. So what's the killer's name?")),
        s(t("我宣布，真正的凶手就在这间屋子里，而且 TA 心里很清楚！", "I declare that the real culprit is in this room, and they know exactly who they are!"), t("大家把书签都举起来，我一张一张看，谁先来？", "Bookmarks in the air, everyone. I'm checking them one by one. Who's first?")),
      ),
      r(
        t("抱着书不撒手，谁碰一下，就喊「书脊！小心书脊！」", "Hug the book. If anyone touches it, cry “The spine! Mind the spine!”"),
        s(t("绝版！全城就这一本！谁撕的？别碰！书脊！小心书脊！", "It's out of print! The only copy in town! Who did this? Don't touch! The spine! Mind the spine!"), t("爱好者，你昨天翻书翻得哗哗响，是不是翻过头了？", "Mystery fan, you were tearing through it yesterday. Tearing is the word, isn't it?")),
        s(t("我读到倒数第二章就停了，舍不得读完！扉页？别看扉页，反光！", "I stopped one chapter early. I couldn't bear to finish! The title page? Don't look! It's... shiny!"), t("主持，你的第一个问题，怎么跟封底上写的一模一样？", "Host, why is your first question word for word what's on the back cover?")),
        s(t("下册从没出版？那这本更值钱了！我的结局：书脊，完好无损！", "Volume two never came out? Then this is worth even more! My ending: the spine survives!"), t("新成员，你也编一个，但是不许把书弄湿！", "New member, you make one up too. Just don't get the book wet!")),
        s(t("凶手就是不洗手就翻书的人！罚 TA 把整本书抄一百遍！", "The culprit is whoever reads without washing their hands! They can copy it out a hundred times!"), t("谁敢发誓自己从来不折书角？手举高，让我看看手！", "Who swears they've never folded a page corner? Hands up. Higher. Let me see those fingers!")),
      ),
      r(
        t("什么都说「我早猜到了」，手里攥着橡皮，说完就擦两下桌子", "Say “I saw that coming” about everything. Hold an eraser and give the table a little rub each time."),
        s(t("少了一页？我早猜到了！看到第三章，我就知道这书要出事！", "A missing page? I saw that coming! By chapter three I knew something would happen to this book!"), t("新成员，一进门就发书签，你是想转移注意力吧？", "New member, handing out bookmarks at the door. Trying to distract us?")),
        s(t("我看到一半就合上了，反正早猜到了！这些橡皮屑？是……雪！", "I closed it halfway. I'd already solved it! These eraser crumbs? That's... snow!"), t("收藏者，扉页上作者的签名，墨水怎么还没干？", "Collector, the author's signature on the title page. Why isn't the ink dry?")),
        s(t("没有下册？我早猜……等等，这个我真没猜到！", "There's no volume two? I saw that com... wait. No. I did not see that coming!"), t("主持，你说句实话，你知道主角叫什么吗？", "Host, be honest. Do you know the main character's name?")),
        s(t("我宣布，凶手是管家！什么，书里没有管家？那就是你们中间的一个！", "I've got it: the butler did it! There's no butler? Then it's one of you!"), t("我数到三，撕书的人会眨眼。一、二……谁眨了？", "On three, the guilty one will blink. One, two... who blinked?")),
      ),
      r(
        t("特别热情，一直给大家倒水，有人看封面，你就用杯子挡住", "Be super friendly and keep offering drinks. If anyone looks at the cover, block it with a cup."),
        s(t("啊？最后一页没了？大家先喝口水！我带了书签，一人一个！", "The last page is gone? Oh no! Drinks, everyone! And I brought bookmarks, one each!"), t("主持，结局都没了，今天是不是可以早点散会？", "Host, if there's no ending, do we get to go home early?")),
        s(t("我才看到第二章！封面上那一圈印子？是设计！是……月亮！", "I'm only on chapter two! That ring on the cover? That's the design! It's... the moon!"), t("收藏者，这么贵的书，你怎么放心借给我这个新来的？", "Collector, it's worth a fortune. Why would you lend it to the new person?")),
        s(t("那我来写结局：凶手是一盆花，因为它渴了！", "I'll write one, then: the killer was a potted plant. It was thirsty!"), t("爱好者，书边上那行「凶手一定是姨妈」，是谁写的？", "Mystery fan, who wrote “It's definitely the aunt” in the margin?")),
        s(t("我宣布，凶手是谁都没关系，下次我带点心，大家别打架！", "I say it doesn't matter who did it. I'll bring snacks next time. Let's not fight!"), t("对了，刚才是谁最先说要出去吃晚饭的？", "Come to think of it, who was the first to bring up going out for dinner?")),
      ),
    ],
    culprit: [
      t("提一句晚饭：「要是有人请客，说不定结局自己就回来了。」", "Mention dinner: “You know, if somebody paid for a nice meal, that ending might just turn up.”"),
      t("最后一页折在你的书签里：每次有人说「书签」，你就把手合上。", "The page is folded inside your bookmark. Every time someone says “bookmark”, snap your hand shut."),
    ],
  },

  "show-cooking-score": {
    roles: [
      r(
        t("先吸吸鼻子，再偷看别人的表情，然后很权威地下结论", "Sniff, sneak a look at everybody else's face, then deliver your verdict with total authority."),
        s(t("我的舌头从来不会错！这杯……白开水，满分，它有层次！", "My palate is never wrong! This glass of... tap water. Ten out of ten. It has layers!"), t("计分员，分是我打的，菜名怎么全对到水上去了？", "Scorekeeper, I gave the marks. How did they all end up on the water?")),
        s(t("评分表在我手里才一分钟！我光顾着闻……闻不出来的那种高级！", "I had that sheet for one minute! I was busy smelling... the kind of class you can't smell!"), t("厨师，你那个盖碗什么时候掀？里面到底有没有菜？", "Chef, when does that lid come off? Is there actually food in there?")),
        s(t("水，不能少煮一分钟！少一分钟，它就……它就还是水！", "You can't boil it one minute less! One minute less and it's... well, it's still water!"), t("道具，这只杯子怎么比奖杯还亮？", "Props, why is this glass shinier than our trophy?")),
        s(t("我为这杯水辩护：它什么都没放，所以什么都没放错！", "In defence of the water: nothing went in, so nothing went wrong!"), t("谁觉得自己做的菜比白开水好吃？敢的举手！", "Who thinks their own cooking beats tap water? Hands up, if you dare!")),
      ),
      r(
        t("两手护着盖碗，一边说话一边找机会往里面「加点东西」", "Guard your covered dish with both hands, and keep looking for a chance to sprinkle a little something in."),
        s(t("我六个小时的大菜，输给了一杯水？！谁也不准掀我的盖子！", "Six hours of cooking, and I lost to a glass of water?! Nobody touches my lid!"), t("评委，你尝我那道菜的时候，怎么一直看别人的脸？", "Judge, when you tasted my dish, why were you staring at everybody else's face?")),
        s(t("评分表我碰都没碰！我就问了一句后台有没有……盐！随便问问！", "I never touched that sheet! I only asked if there was any... salt backstage. Just curious!"), t("道具，我的盘子贴的是七号，怎么也变成一号了？", "Props, my plate was number seven. Why does it say one now?")),
        s(t("重做一杯水？行！第一步，深情地看着它；第二步，加点盐……算了！", "Remake the water? Fine! Step one, look at it with love. Step two, add salt... never mind!"), t("计分员，你来计时！少一秒，我可不认账！", "Scorekeeper, you're on the timer! One second less and I walk!")),
        s(t("我那道菜，离满分只差一点点！就差一小撮，白白的东西！", "My dish was this close to a perfect ten! One tiny pinch of something white away!"), t("原来那张菜单，谁找到谁就是功臣！有人见过吗？", "Whoever finds the original menu is a hero! Has anybody seen it?")),
      ),
      r(
        t("手里三支笔换来换去，一说到数字，就掰着手指头重新算", "Keep swapping between three pens. Whenever a number comes up, recount it on your fingers."),
        s(t("分数我算了三遍，绝对没错！……怎么每道菜都是一号？", "I added it up three times! It's right! ...Why is every dish number one?"), t("道具，盘子上的号码是你贴的，贴的时候睁着眼睛吗？", "Props, you put the numbers on those plates. Were your eyes open?")),
        s(t("表在我手里还好好的！我就多加了一点……多检查了一点！", "It was fine when I had it! I only added a few extra... checks! Extra checks!"), t("评委，白开水你都打十分，那空气你打几分？", "Judge, you gave water a ten. What would you give air?")),
        s(t("计时开始！九十九度，再加上彩排的……不对，彩排的不能加！", "Timer's on! Ninety-nine degrees, plus the rehearsal... no! You can't add the rehearsal!"), t("厨师，你刚才往碗里倒什么？我都记下来了！", "Chef, what did you just tip into that bowl? I'm writing this down!")),
        s(t("我用三种颜色的笔保证：总分明天……后天，一定是对的！", "I swear, in three colours of ink: the total will be right by tomorrow. Or the day after!"), t("大家都在手心写个「一」，我来对笔迹，谁先？", "Everyone draw me a number one on your palm. I'm comparing handwriting. Who's first?")),
      ),
      r(
        t("每个盘子在哪你都背得出来，一有人说「奖杯」，就指向别处", "You know where every plate goes by heart. Whenever someone says “trophy”, point at something else."),
        s(t("每个盘子我都对过，没放错！号码？早上还是一号到八号！", "I checked every plate. Nothing's out of place! The numbers? This morning they went from one to eight!"), t("厨师，你是不是趁我搬桌子，偷偷挪过盘子？", "Chef, did you move my plates while I was carrying the table?")),
        s(t("表放在我桌上的时候，我在外面找一个新的奖……新的凳子！", "When the sheet was on my desk, I was out looking for a new tro... a new stool!"), t("计分员，你为什么有三支笔？哪一支是用来改的？", "Scorekeeper, why three pens? Which one is for changing things?")),
        s(t("水杯来了！观众朋友，就是这只高脚杯！它平时……还有别的用处！", "Here's the glass! Yes, this fancy one! It also has... another job!"), t("评委，你快说说口感，全国观众都等着呢！", "Judge, describe the texture! The whole country's waiting!")),
        s(t("我替这杯水说句话：它摔不碎！不像有些……我是说，不像人心！", "Let me speak for the water: you can't smash it! Unlike some things... hearts! I mean hearts!"), t("那谁来领奖？领奖的时候，千万别问我奖杯在哪！", "So who's accepting the award? Just please don't ask me where the trophy is!")),
      ),
    ],
    culprit: [
      t("大声感叹一句：「你们不觉得吗？越简单，才越高级。」", "Sigh loudly: “Don't you see? The simpler it is, the more sophisticated.”"),
      t("原来的菜单在你口袋里：有人提「菜单」，你就把两只手插进兜里。", "The original menu is in your pocket. When anyone mentions the menu, put both hands in your pockets."),
    ],
  },

  "office-hot-pot-both-spicy": {
    roles: [
      r(
        t("每说一句就看一眼表，一有人说「生日」，就大声咳嗽", "Check your watch after every sentence. If anyone says “birthday”, cough loudly."),
        s(t("（喝一口）咳咳咳！清汤怎么是辣的？！客户十分钟就到！", "(takes a sip) Cough, cough! Why is the mild side on fire?! The client's here in ten minutes!"), t("实习生，锅是你点的，你点的是鸳鸯，还是「冤枉」？", "Intern, you ordered the pot. Did you ask for half and half, or double trouble?")),
        s(t("我刚才在跟服务员说悄悄话，说的是……茶！要一壶茶！不是蛋糕！", "I was having a quiet word with the waiter about... tea! A pot of tea! Not a cake!"), t("销售，客户到底能不能吃辣？你跟人家吃过几顿饭？", "Sales, can the client handle spice or not? How many meals have you actually had together?")),
        s(t("练了三个月？！太好了！这一锅辣汤，就是我特意安排的！", "Three months of training?! Perfect! This fiery broth was my idea all along!"), t("设计师，快给客户拍一张！把我和锅都拍进去！", "Designer, get a photo of the client! With me and the pot in it!")),
        s(t("我敬您一杯！祝我们的合作，红红火火，越来越……有味道！", "A toast! To a partnership that's red hot and only getting tastier!"), t("趁客户去洗手，谁倒的辣，快说！奖金我还能保你一半！", "Quick, while the client's washing up: who did it? Tell me now and I'll save half your bonus!")),
      ),
      r(
        t("特别乖，一直给大家倒水，倒一次就偷偷摸一下肚子", "Be very polite and keep pouring everyone water. Each time, sneak a pat on your full stomach."),
        s(t("我点的真的是鸳鸯锅！菜单上还画了两只小鸭子呢！", "I really did order the split pot! It said “one side mild” right there on the menu!"), t("设计师，你一直在拍锅，看见谁往里面倒东西了吗？", "Designer, you've been filming the pot. Did you see anyone pour something in?")),
        s(t("我第一个到的，就坐着……喝水！桌上那四个空盘子，是装饰！", "I got here first and just sat and... drank water! Those four empty plates? Decoration!"), t("经理，您问服务员「要插几根蜡烛」，是什么意思？", "Boss, what did you mean when you asked the waiter “how many candles”?")),
        s(t("您太厉害了！要不要再来四盘肥牛？我……先帮您尝尝！", "That's amazing! Shall we order four more plates of beef? I'll... test them for you!"), t("销售，你不是常来吗？再辣一级的，叫什么名字？", "Sales, you come here all the time. What's the next level up called?")),
        s(t("我以水代酒敬您！我吃得特别饱……我是说，学得特别饱！", "I'd like to raise my water to you! I'm so full... of admiration!"), t("那包锅底的空袋子，会不会还在谁的口袋里？", "Do you think the empty spice packet is still in somebody's pocket?")),
      ),
      r(
        t("一直举着手机拍锅，每次都说「这个红，绝了」", "Keep photographing the pot and say “That red, though” every time."),
        s(t("都别动，让我拍一张！左边红，右边也红，这个红，绝了！", "Nobody move! Let me get this! Red on the left, red on the right. That red, though!"), t("销售，你说这家店正宗，正宗的清汤是红的？", "Sales, you said this place was authentic. Is authentic mild broth supposed to be red?")),
        s(t("我就尝了一口！我的筷子？两边都……都很干净！", "I only had a taste! My chopsticks? They've been in both... they're both very clean!"), t("实习生，还没开吃呢，你嘴边怎么油汪汪的？", "Intern, we haven't started eating. Why are your lips so shiny?")),
        s(t("来，看我这边！您吃一口，我拍一张，这个红，太配您了！", "Over here! You take a bite, I take a shot. That red is so you!"), t("经理，要不要给客户P一顶皇冠？就叫「辣王驾到」！", "Boss, shall I edit a crown on the client? Caption: “All hail the spice champion”!")),
        s(t("我敬您！菜单上这些红油点子，是我专门为您设计的图案！", "To you! And these chili oil spots on the menu? A pattern I designed in your honour!"), t("我相册里有十分钟前的照片，谁不想让我翻？", "I've got photos from ten minutes ago. Who'd rather I didn't look?")),
      ),
      r(
        t("嘴特别甜，什么都说「正宗」，一被问细节，就喊服务员", "Sweet-talk everyone and call everything “authentic”. When you're asked for details, call the waiter."),
        s(t("怎么会！这家店我常来，绝对正宗！……服务员，洗手间在哪？", "Impossible! I come here all the time, it's totally authentic! ...Waiter, where's the restroom?"), t("实习生，你第一个到的，锅端上来的时候是什么颜色？", "Intern, you were here first. What colour was it when they brought it out?")),
        s(t("我刚才在门口等客户！锅？哪边是清汤我都……我当然知道！", "I was outside waiting for the client! The pot? I don't even know which side... of course I know!"), t("设计师，你说只是拍照，怎么手里一直攥着筷子？", "Designer, you said you were only taking photos. So why the chopsticks?")),
        s(t("我早就说了吧！我们这位客户，一看就是能吃辣的！正宗！", "What did I say! One look and you know: this is someone who can handle heat! Authentic!"), t("经理，您刚才不是急着换锅吗？现在还换不换？", "Boss, weren't you in a rush to swap the pot? Still want to?")),
        s(t("我敬您！下次带您去一家更正宗的，那家……我真的去过！", "To you! Next time I'll take you somewhere even more authentic. That one... I've actually been to!"), t("打个赌：找出来是谁，TA 就把这碗汤喝了，谁敢？", "Let's bet: whoever did it drinks a bowl of this. Who's in?")),
      ),
    ],
    culprit: [
      t("比谁都慌，抢着喊「换锅！快换锅！」，可就是不去叫服务员。", "Panic the loudest: “New pot! Get a new pot!” Just don't be the one who calls the waiter."),
      t("你打的就是这个赌：客户一说爱吃辣，你就偷偷握一下拳头。", "This is what your bet was about. When the client says they love spice, do a tiny fist pump."),
    ],
  },

  "crime-night-market-recipe": {
    roles: [
      r(
        t("嘴上说「也就那样吧」，说完就舔一下嘴角", "Keep saying “Meh, nothing special,” and lick the corner of your mouth right after."),
        s(t("秘方丢了？他家鱼蛋也就那样吧，丢了就丢了！（舔嘴角）", "The recipe's gone? Their fishballs? Meh, nothing special. No great loss! (licks lips)"), t("帮工，抽屉是你管的，你刚才手往哪儿伸了？", "Helper, that drawer's your job. Where was your hand just now?")),
        s(t("最忙那会儿我在自己摊上！我过来，就是买几串，帮他们……把把关！", "I was at my own stall! I only came over to buy a few skewers. Quality control!"), t("老顾客，你天天来送礼，今天的袋子怎么是空的？", "Regular, you bring a gift every night. Why is today's bag empty?")),
        s(t("比就比！我做的鱼蛋，味道跟他家一模……完全不一样！", "Bring it on! My fishballs taste exactly li... nothing like theirs!"), t("博主，你不是有独家秘方吗？来，现场做一个！", "Vlogger, you've got the “secret recipe”, right? Go on, make one!")),
        s(t("我就说一句：这家鱼蛋，也就那样吧……再给我来三十串！", "One last thing: these fishballs? Meh. ...Thirty more skewers, please!"), t("谁敢说自己从来没偷偷记过那张卡？举手我看看！", "Who here has never once tried to memorise that card? Hands up!")),
      ),
      r(
        t("对着手机说话，每句都用「家人们」开头，一被问就说「下期揭晓」", "Talk to your phone. Start every line with “Hey guys!” When you're questioned, say “Find out next time!”"),
        s(t("家人们！惊天大案！列治文夜市最红的鱼蛋秘方，失踪了！", "Hey guys! Breaking news! The most famous fishball recipe in Richmond is missing!"), t("隔壁摊主，有人拍到你今天来了五次，你怎么解释？", "Next-door stall, you've been over here five times today. Care to explain?")),
        s(t("家人们，我拍了一整晚！抽屉那段？那段没对上焦……下期揭晓！", "Hey guys, I filmed all night! The bit with the drawer? It's out of focus. Find out next time!"), t("帮工，你一边炸一边嚼，你嚼的是什么？", "Helper, you've been chewing all night. What is that?")),
        s(t("家人们，我的独家做法是……先放鱼，再放蛋！对吧？", "Hey guys, here's my exclusive method: first the fish, then the... ball! Right?"), t("老顾客，你跟奶奶最熟，奶奶喜欢什么样的？给点提示！", "Regular, you know Grandma best. What does she like? Give me a hint!")),
        s(t("家人们，这家鱼蛋我给满分！上次那条秘方视频……大家就当没看过！", "Hey guys, ten out of ten! And that other recipe video? Let's all forget it ever happened!"), t("最后一个镜头：请偷秘方的人对着镜头笑一下，谁来？", "Final shot: would the thief please smile for the camera? Anyone?")),
      ),
      r(
        t("一边喊「鱼蛋要不要」一边往嘴里塞，被看见就说「试味道」", "Keep calling “Fishballs!” while sneaking one into your mouth. If you're caught: “Quality test!”"),
        s(t("鱼蛋要不要……什么？秘方没了？（咽下去）我刚才在试味道！", "Fishballs, get your fish... what? The recipe's gone? (gulp) That was a quality test!"), t("博主，你举着手机绕到柜台后面，拍什么呢？", "Vlogger, you went behind the counter with your phone. What were you filming?")),
        s(t("那一个小时我卖了两百串！账上是一百九十……那十串，是风吹走的！", "I sold two hundred skewers that hour! The till says one-ninety. The other ten... blew away!"), t("隔壁摊主，你一次买三十串，真的是自己吃吗？", "Next door, thirty skewers at a time. Are those really all for you?")),
        s(t("我会做！我吃……我看了三个月，闭着眼睛都会做！", "I can make them! I've eaten... watched! I've watched for three months! I could do it blindfolded!"), t("老顾客，你帮我看着火，我先去跟奶奶打个招呼？", "Regular, watch the stove for me while I go and say hi to Grandma?")),
        s(t("这家鱼蛋好不好吃，我最有资格说话，我用肚子保证！", "Nobody is more qualified to judge these than me. I swear on my stomach!"), t("那张卡被人塞进了错的抽屉，谁塞的？自己说！", "That card got put back in the wrong drawer. Who did that? Own up!")),
      ),
      r(
        t("跟这家摊子像自家人一样，一直往外掏礼物，掏出来又收回去", "Treat this stall like your own family. Keep taking out gifts, then put them away: they're for the owner only."),
        s(t("我们家的秘方没了？！……我是说，他们家的！我太着急了！", "Our recipe is gone?! I mean... their recipe! I'm just so upset!"), t("帮工，我天天来，你怎么从来没说过秘方放在哪？", "Helper, I'm here every night. Why did you never mention where it's kept?")),
        s(t("那会儿我在后面帮忙擦桌子，擦了整整一个小时，特别干净！", "I was round the back wiping tables for them. For a whole hour. They're spotless!"), t("博主，你上次的视频，不是说你早就有秘方了吗？", "Vlogger, didn't your last video say you already had the recipe?")),
        s(t("奶奶要来？！师父……不，奶奶！快，谁帮我把椅子擦一擦！", "Grandma's coming?! Master... I mean, Grandma! Quick, somebody help me polish that chair!"), t("隔壁摊主，你不是说这鱼蛋一般吗？那你抢着做什么？", "Next door, you said they're nothing special. So why are you rushing to make them?")),
        s(t("这家的鱼蛋，是我这辈子的梦想！请问，还缺徒弟吗？", "These fishballs are my life's dream! Excuse me, are you by any chance looking for an apprentice?"), t("谁的手机里有那张卡的照片？敢不敢打开相册？", "Whose phone has a photo of that card? Who dares open their camera roll?")),
      ),
    ],
    culprit: [
      t("见人就说「这鱼蛋真的很一般」，说完自己又吃一颗。", "Tell everyone these fishballs are really nothing special. Then eat another one."),
      t("秘方的照片在你手机里：有人提「相册」，你就把手机扣过来。", "The photo of the card is on your phone. If anyone mentions photos, turn yours face down."),
    ],
  },

  "palace-silent-firecrackers": {
    roles: [
      r(
        t("说话文绉绉，每句都拱一拱手，一提「采买单」就擦汗", "Speak like a scroll and bow with every line. When anyone mentions the order form, mop your brow."),
        s(t("吉时已到，点……怎么又不响？这是第八串了，臣的脸都丢尽了！", "The hour has come! Light the... why won't it bang? That's the eighth string! Oh, the shame!"), t("统领，库房是你守的，昨夜可有人进去过？", "Captain, you guard the storeroom. Did anyone get in last night?")),
        s(t("采买单是臣签的字，签得龙飞凤舞！内容嘛……也很龙飞凤舞！", "I signed the order form. A magnificent signature! And the contents were also... very magnificent!"), t("总管，买火药的银子少了三成，你的面粉怎么多了三成？", "Kitchen master, the gunpowder money shrank by a third. Why did your flour grow by a third?")),
        s(t("陛下圣明！这无声之礼，正是臣……臣也没想到的妙计！", "Your Majesty is wise! This silent ceremony is exactly what I... also never expected!"), t("钦天监，你说这是天意，那明年的差事，天意派给谁？", "Astronomer, you say it's fate. So who does fate want in charge next year?")),
        s(t("臣恭祝陛下，新年安安静静，国泰民安，谁都别打喷嚏！", "I wish Your Majesty a hushed and happy New Year. Nobody sneeze!"), t("诸位，谁的袖子里还藏着真鞭炮？都抖一抖！", "Everyone, who still has the real firecrackers up their sleeve? Give them a shake!")),
      ),
      r(
        t("手上一直在包看不见的饺子，一提火药，就问「您吃几个？」", "Keep folding invisible dumplings. When gunpowder comes up, ask “How many would you like?”"),
        s(t("奴才一晚上都在包饺子！鞭炮拆开是纸卷？奴才还以为是春卷！", "I've been folding dumplings all night! The firecrackers are rolled-up paper? I thought they were spring rolls!"), t("侍郎，鞭炮是您点头买的，您验过货没有？", "Minister, you approved the order. Did you check what was in it?")),
        s(t("火药？奴才只认得胡椒！银子都……都包进馅儿里了，您吃几个？", "Gunpowder? I only know pepper! The silver all went into... the filling. How many would you like?"), t("统领，昨晚我给你送夜宵，你怎么闭着眼睛站岗？", "Captain, when I brought you a snack last night, why were you standing guard with your eyes shut?")),
        s(t("明年还这么办？太好了！不放鞭炮，放饺子，一锅一锅地放！", "Same again next year? Wonderful! No bangs, just dumplings, pot after pot!"), t("钦天监，您掐指算算，明年要多少斤面粉？", "Astronomer, what do the stars say about next year's flour order?")),
        s(t("祝陛下新年好！饺子下锅，咕嘟咕嘟，这才是最好听的鞭炮！", "Happy New Year, Your Majesty! Dumplings in the pot going blub, blub. Now that's a firecracker!"), t("谁身上沾着猫毛？别躲，奴才端盘子的，眼睛最尖！", "Who's got cat hair on them? Don't hide. I carry trays for a living. I notice everything!")),
      ),
      r(
        t("站得笔直，说话特别短，每说完一句，就忍住一个哈欠", "Stand ramrod straight, speak in short bursts, and swallow a yawn after each one."),
        s(t("报！库房完好！门锁完好！鞭炮……（忍住哈欠）不好！", "Reporting! Storeroom secure! Lock secure! Firecrackers... (stifles a yawn) not secure!"), t("总管，昨晚你端着大盆从库房门口过，盆里是什么？", "Kitchen master, you walked past my post with a big basin last night. What was in it?")),
        s(t("末将一夜没合眼！……合了一下！就一下！眨眼，不算！", "I didn't close my eyes all night! ...Once! Just once! Blinking doesn't count!"), t("钦天监，你半夜不看星星，在库房外面转什么？", "Astronomer, why were you wandering around my storeroom instead of watching the stars?")),
        s(t("无声好！没有声音，末将睡得更……守得更牢！", "Silence is good! In silence I sleep... I guard! I guard even better!"), t("侍郎，到底是谁换的？你直说，末将去「保护」TA！", "Minister, who did it? Just tell me, so I can go and “protect” them!")),
        s(t("末将祝陛下，夜夜安静，一觉睡到天亮！末将替您试过了！", "May Your Majesty have quiet nights and sleep till dawn! I've tested it for you!"), t("库房里有一串猫爪印，谁喂的猫？自己站出来！", "There are paw prints in the storeroom. Who's been feeding a cat? Step forward!")),
      ),
      r(
        t("掐着手指算来算去，什么都说「臣早就算到了」，说完偷偷笑", "Count on your fingers and say “I foresaw it” about everything. Then hide a smile."),
        s(t("臣早就算到了！今年星象安静，鞭炮自然也不好意思响！", "I foresaw it! The stars are quiet this year, so naturally the firecrackers felt shy!"), t("侍郎，臣三个月前就递过折子，你是不是也没看？", "Minister, I sent you a warning three months ago. Did you not read that either?")),
        s(t("臣昨夜一直在观星！有一颗星，长得特别像……库房的窗户！", "I was stargazing all night! One star looked remarkably like... the storeroom window!"), t("统领，你说没人进去过，那你梦里谁进去了？", "Captain, you say nobody got in. And in your dream, who did?")),
        s(t("（忍住笑）大吉之兆！臣的预言，一个字都没错！臣是说……恭喜陛下！", "(trying not to grin) A wonderful omen! I was right about every word! I mean... congratulations, sire!"), t("总管，鞭炮该不会是被你包进饺子里了吧？", "Kitchen master, you didn't wrap the real ones up in your dumplings, did you?")),
        s(t("臣祝陛下，年年如今日！臣已经算好了，明年也是……嘘……", "May every year be like this one! I've already checked. Next year will also be... shhh..."), t("天上有颗星，正看着换鞭炮的人，谁不敢抬头？", "There's a star looking straight at whoever did it. Who's afraid to look up?")),
      ),
    ],
    culprit: [
      t("一口咬定是天气：「今年太潮了，火药全受了潮，你们摸摸这柱子！」", "Blame the weather: “It's been so damp! The powder's soaked through. Feel this pillar!”"),
      t("外面有一点响声，你就小声说「别怕别怕」，再假装是在咳嗽。", "Whenever there's a loud noise, murmur “Shh, it's all right”, then pretend you were coughing."),
    ],
  },

  /* ---------------------------------------------------------------- two on stage: every question is for the other one */

  "crime-costco-massage-chair": {
    roles: [
      r(
        t("两手一直握着看不见的方向盘，有人说「后备箱」，你就按喇叭：嘀——！", "Keep both hands on an imaginary steering wheel. Whenever someone says “trunk”, honk: “Beep!”"),
        s(t("899？！我推了一路的车，推的是鸡蛋、纸巾和一个大披萨，没有椅子！", "$899?! I pushed that cart all day. Eggs, paper towels, one giant pizza. No chair!"), t("共用卡一直在你钱包里，它自己跑出去买的？", "The card lives in your wallet. Did it go shopping by itself?")),
        s(t("我试吃了七样！香肠、芝士、芒果干，又回去吃了一遍香肠！电器区？看都没看！", "I had seven samples! Sausage, cheese, dried mango, then the sausage again! Electronics? I never even looked!"), t("你说去上洗手间，怎么去了二十分钟？", "You said you were going to the restroom. For twenty minutes?")),
        s(t("今晚就到？！今晚我不在家！我要去……洗车！连后备箱里面一起洗！", "It's coming tonight?! I won't be home! I'm off to... wash the car! Including inside the trunk!"), t("要不你来签？你的签名多好看啊！", "Why don't you sign for it? You've got such lovely handwriting!")),
        s(t("我拍着后备箱发誓：要是我买的，我这辈子只吃泡面！……我是说，只吃白饭！", "I swear on this trunk: if I bought it, I'll live on instant noodles forever! ...I mean rice! Plain rice!"), t("该你了！手放在后备箱上，看着我的眼睛说！", "Your turn! Hand on the trunk, look me in the eye, and swear!")),
      ),
      r(
        t("拿着看不见的小票，像查账一样一行一行念，念完「啧」一声", "Read an invisible receipt like an auditor, line by line, and go “Tsk” after each one."),
        s(t("牛奶五块九，烤鸡八块，按摩椅……八百九十九？！啧，这可不是试吃！", "Milk, five ninety-nine. Rotisserie chicken, eight. Massage chair... eight ninety-nine?! Tsk. That's no free sample!"), t("你今天结账的时候，怎么一头汗？", "Why were you sweating at the checkout?")),
        s(t("我排了三次试吃的队，哪有空买椅子？会员卡？就是……普通的会员卡！", "I lined up for samples three times. When would I buy a chair? The membership? It's just a... normal, basic membership!"), t("你一路不让我开后备箱，里面到底装了什么？", "You wouldn't let me open the trunk the whole way home. What's in there?")),
        s(t("今晚我也不在家！我要去上……瑜伽课！从来没上过，今晚第一节！", "I'm out tonight too! I've got... yoga! I've never been. Tonight's my very first class!"), t("送货的说备注写着「放客厅，靠窗」，咱家谁最爱坐窗边？", "The delivery note says “Living room, by the window”. So who's always hogging the window seat?")),
        s(t("我发誓：要是我买的，以后试吃的全归你！啧，这够狠了吧？", "I swear: if I bought it, you get all my free samples, forever. Tsk. Is that harsh enough?"), t("椅子要是真到了，谁先坐？……你怎么笑了？", "So when it gets here, who sits in it first? ...Why are you smiling?")),
      ),
    ],
    culprit: [
      t("一口咬定是盗刷，掏出手机要给银行打电话，按了两下又放回去。", "Insist it's fraud. Pull out your phone to call the bank, dial two digits, then put it away."),
      t("一有人说「签收」，你就揉着肩膀叹气：「最近这腰啊……」", "Whenever someone says “sign for it”, rub your shoulders and sigh: “My back's been killing me lately...”"),
    ],
  },

  "palace-mooncake-crescent": {
    roles: [
      r(
        t("说话特别快，每说一句，就拍一拍身上的面粉", "Talk very fast and dust the flour off yourself after every line."),
        s(t("这月饼从出炉起，就没离开过我的眼睛！怎么……怎么缺了一块？！", "That mooncake hasn't left my sight since the oven! So why... why is there a piece missing?!"), t("从厨房到大殿才一百步，您怎么走了半个时辰？", "It's a hundred steps from my kitchen to this hall. Why did it take you an hour?")),
        s(t("我就尝过馅儿！是五仁！绝对是五仁，不是别的什么……蓉！", "I only tasted the filling! It's five-nut! Definitely five-nut, and not any kind of... paste!"), t("来，张嘴，哈一口气！您嘴里怎么甜甜的？", "Come here and breathe out. Why does your breath smell sweet?")),
        s(t("我最不爱吃月饼了！做了二十年，看见圆的东西就饱！", "I can't stand mooncakes! Twenty years of making them. I feel full just looking at anything round!"), t("天亮之前要咬三百个，您的牙还好吗？", "Three hundred mooncakes before dawn. How are your teeth holding up?")),
        s(t("（对着月亮）月儿圆，饼儿香，谁咬一口谁来尝！", "(to the moon) Moon so round and cake so sweet, whoever bit it has more to eat!"), t("该您接下一句了，不许带「弯」字！", "Your line next. And you can't say “crescent”!")),
      ),
      r(
        t("说话拖长音，像在主持大典，说完抬头望一眼月亮", "Draw out every word as if you were leading a grand ceremony, then gaze up at the moon."),
        s(t("皇——上——请赏月饼！……这、这月亮，怎么是弯的？", "Your Ma-jes-ty! Behold, the mooncake! ...W-why is it a crescent?"), t("月饼是您亲手做的，端出来的时候，它是圆的吗？", "You made it with your own hands. Was it round when it left your kitchen?")),
        s(t("我一路捧得稳稳当当，连影子都没晃！念诗？谁念诗了？我在清嗓子！", "I carried it so steadily its shadow didn't wobble! Reciting? Who was reciting? I was clearing my throat!"), t("您袖口那点黄黄的，是面粉，还是莲蓉？", "That yellow smudge on your sleeve. Is it flour, or lotus paste?")),
        s(t("我从小就不爱吃甜的！一看见月饼，我就想……作诗！不是，想睡觉！", "I've never had a sweet tooth! One look at a mooncake and I want to... write poetry! I mean, sleep!"), t("厨房是您的，这三百个，是不是您咬着最顺手？", "It's your kitchen. Wouldn't you be the natural choice to bite all three hundred?")),
        s(t("（对着月亮）一弯新月挂天边……我、我是现想的！绝对是现想的！", "(to the moon) “O slender moon, so finely sliced...” I just made that up! On the spot! I swear!"), t("最后一句我们一起念，念完对着皇上笑，别抖！", "Last line together, then we smile at the emperor. Stop shaking!")),
      ),
    ],
    culprit: [
      t("抢着解释：「这不是缺口，这是设计！一弯新月，大吉大利！」", "Explain it away: “That's not a bite, that's design! A crescent moon. Very lucky!”"),
      t("一有人说「缺口」，你就偷偷用舌头舔一下牙。", "Whenever someone mentions the missing piece, run your tongue over your teeth."),
    ],
  },

  "office-money-tree": {
    roles: [
      r(
        t("说话特别温柔，一直摸看不见的树叶，管它叫「宝贝」", "Speak very gently, keep stroking an invisible leaf, and call the tree “sweetie”."),
        s(t("宝贝！你怎么黄成这样了？我走的时候，你还绿油油的！", "Sweetie! What happened to you? You were so green when I left!"), t("周末只有你一个人在公司，你是不是对它说了什么重话？", "You were alone with it all weekend. Did you say something mean?")),
        s(t("我每天都照着单子浇水，一滴都不多！剪刀？那是……给它理发的！", "I water it exactly by the sheet, not a drop more! The scissors? Those are for... its haircut!"), t("你闻闻，这土里是拿铁还是美式？你手里那杯又是什么？", "Smell that soil. Latte or americano? And what's that in your hand?")),
        s(t("不是我订的！八百八十八，我得卖三十盆……三十个盆，才买得起！", "I didn't order it! $888? I'd have to sell thirty little pots... of tea! To afford that!"), t("你昨天问了我三遍「老板几点回来」，为什么？", "You asked me three times yesterday when the boss gets back. Why?")),
        s(t("宝贝，对不起！我以后再也不剪你……不减你的水了！", "I'm sorry, sweetie! I'll never take another cutting... another day off from you!"), t("该你了，跟它说对不起，要看着它的叶子说！", "Your turn. Say sorry, and look it in the leaves when you say it!")),
      ),
      r(
        t("满嘴术语，把发财树当电脑修，说完喝一口看不见的冰美式", "Talk about the tree as if it were a broken computer, then take a sip of your imaginary iced coffee."),
        s(t("初步诊断：这棵树死机了。要不要试试……拔出来，再插回去？", "Initial diagnosis: the tree has crashed. Have we tried pulling it out and plugging it back in?"), t("浇花是你的工作，你上一次给它更新，是什么时候？", "Watering is your department. When did you last run an update on it?")),
        s(t("我这个周末都在机房修服务器！树怎么挪过位置？它……它自己在找信号！", "I was in the server room all weekend! Why has the tree moved? It was... looking for better signal!"), t("它怎么比上个月少了好几根枝？我可是有备份照片的！", "Why does it have fewer branches than last month? I've got a backup photo!")),
        s(t("不是我订的！我只会订网线！肯定是送错地址了，让他们重发！", "I didn't order it! I only ever order cables! It's a wrong address. Tell them to resend!"), t("花店说，订树的人声音特别温柔，你说句话我听听？", "The shop said the caller had a very gentle voice. Say something?")),
        s(t("发财树，对不起，我不该拿你挡……当成一盆普通的植物！你是我们的同事！", "Money tree, I'm sorry. I should never have used you as a... treated you like just a plant. You're a colleague!"), t("我们一起鞠个躬，谁先抬头，谁就没诚意！", "Let's bow together. Whoever looks up first isn't really sorry!")),
      ),
    ],
    culprit: [
      t("一口咬定是暖气：「你摸摸，这边多热！」边说边把咖啡藏到身后。", "Blame the heating: “Feel how hot it is over here!” Slip your coffee behind your back as you say it."),
      t("一有人说「土」，你就抢着说：「土没换过啊！」其实没人问你。", "If anyone mentions the soil, blurt out: “Nobody changed the soil!” Nobody asked."),
    ],
  },

  "office-skytrain-laptop": {
    roles: [
      r(
        t("累得有气无力，一提到「提案」，声音就突然高八度", "Talk like you haven't slept in three days. Whenever the pitch comes up, jump up an octave."),
        s(t("电脑给我……电脑呢？提案在里面！我熬了三个通宵的提案！！", "Hand me the laptop... where's the laptop? The pitch is on it! Three all-nighters!!"), t("上车的时候，不是你说「我来拿」的吗？", "When we got on, weren't you the one who said “I'll take it”?")),
        s(t("我靠着窗，眯了三站！电脑里有什么？提案！只有提案！没有别的图标！", "I was by the window. I dozed off for three stops! What's on it? The pitch! Just the pitch! No other icons!"), t("你怎么把包抱得这么紧？打开，我就看一眼！", "Why are you hugging your bag like that? Open it. One look!")),
        s(t("黑糖珍珠？我只喝黑咖啡！三天没睡的人，喝什么奶茶！", "Brown sugar pearls? I run on black coffee! I haven't slept in three days!"), t("三分糖，加珍珠，这句话全公司谁天天念叨？", "Thirty percent sweet, extra pearls. Who in this office says that every single day?")),
        s(t("（打电话）喂，老板！提案很顺利，就是……它想在外面多待一晚！", "(on the phone) Hi, boss! The pitch went great. It just... wanted to stay out one more night!"), t("该你打了！先说好消息，千万别提「丢」字！", "Your turn to call. Good news first, and don't say “lost”!")),
      ),
      r(
        t("低头飞快地发消息，被问到才抬头：「啊？我在听！」", "Keep texting at top speed. When someone speaks to you, look up: “Huh? I'm listening!”"),
        s(t("啊？我在听！电脑？不在我这儿啊，上车的时候是你拿着的！", "Huh? I'm listening! The laptop? I don't have it! You were holding it when we got on!"), t("你一上车就睡着了，你确定没放在座位上？", "You fell asleep the second we sat down. Are you sure you didn't leave it on the seat?")),
        s(t("我一路都站着，看……看风景！包里就一张纸！一张普通的、白色的纸！", "I stood the whole way, enjoying the... view! There's one piece of paper in my bag! A plain, ordinary piece of paper!"), t("你昨晚把电脑带回家了吧？开机怎么跳出来「勇士，欢迎回来」？", "You took it home last night, didn't you? Why does it say “Welcome back, hero” when you turn it on?")),
        s(t("啊？我在听！我点的是乌龙茶！……不对，我根本没进过那家店！", "Huh? I'm listening! Mine was the oolong! ...No, wait. I've never even been in there!"), t("你上车前说去「买个东西」，手上怎么黏黏的？", "You went off to “grab something” before the train. Why were your fingers sticky?")),
        s(t("（打电话）老板好！我先说一声：这份工作我真的很喜欢！特别喜欢！", "(on the phone) Hi, boss! First of all, I love this job! I really, really love it here!"), t("老板问电脑的开机密码，你敢大声说出来吗？", "The boss is asking for the password. Dare you say it out loud?")),
      ),
    ],
    culprit: [
      t("喊着要报警、要调监控：「一定是在车上被偷的！」喊完又说：「先别急。」", "Call for the police and the security footage: “It was stolen on the train!” Then: “Actually, let's not rush.”"),
      t("一有人说「奶茶」，你就不自觉地嚼两下。", "Whenever anyone mentions bubble tea, start chewing without noticing."),
    ],
  },

  "family-mom-phone-locked": {
    roles: [
      r(
        t("懒洋洋地瘫着，一有人提到吃的或者外卖，立刻坐直", "Slouch as if you're glued to the sofa. Whenever food or delivery comes up, sit bolt upright."),
        s(t("妈，不是我！我一直在看电视，遥控器都没离过手！", "Mom, it wasn't me! I've been watching TV! The remote never left my hand!"), t("你不是在房间写作业吗？作业本怎么在茶几上？", "Weren't you doing homework in your room? So why's your workbook on the coffee table?")),
        s(t("我离茶几三米远！密码？我怎么会知道是外婆的生日……我猜的！", "I was three metres away! The passcode? How would I know it's Grandma's birthday... lucky guess!"), t("你手指头怎么红红的？按了多少下？", "Why's your fingertip all red? How many times did you press it?")),
        s(t("「妈，那张千万别发」？我从来不叫妈，我都叫……母亲大人！", "“Mom, do NOT post that one”? That's not me! I always call her... Mother dearest!"), t("到底是哪张照片啊？你的脸怎么先红了？", "Which photo is it, anyway? And why did your face go red first?")),
        s(t("妈，今晚的碗我洗！晚饭我来点……我来做！我来做！", "Mom, I'll do the dishes tonight! And I'll order dinner... make! I'll make dinner!"), t("快，一起抱住妈妈，数到三！一、二……", "Come on, group hug with Mom on three! One, two...")),
      ),
      r(
        t("抱着作业本装乖，动不动就说「我们老师说」", "Hug your homework like an angel and keep saying “My teacher says...”"),
        s(t("我们老师说，做人要诚实。所以我诚实地说：不是我！", "My teacher says honesty is everything. So, honestly: it wasn't me!"), t("整个下午，客厅里就你一个人，你说还能是谁？", "You've been alone in this room all afternoon. So who else could it be?")),
        s(t("我就出来倒了杯水！那手机自己会亮，还自己会点！我是……听说的！", "I only came out for some water! That phone lights up by itself! It even taps things by itself! ...Or so I've heard!"), t("上礼拜那三份烤串，是谁用妈妈的手机点的？", "Who ordered three lots of kebabs on Mom's phone last week?")),
        s(t("我们老师说我从来不打标点！那句话有逗号，有感叹号，肯定不是我！", "My teacher says I never use punctuation! That message has a comma and an exclamation mark. Can't be me!"), t("你小时候是不是有什么照片，特别怕别人看见？", "Is there some photo of you as a kid that you'd hate anyone to see?")),
        s(t("妈，您今天真好看！手机坏了……锁了，没关系，您看我的作业！", "Mom, you look so pretty today! Who cares if the phone's broken... locked! Look at my homework!"), t("你先说一句「妈，我爱你」，谁不敢说，就是谁！", "You say “Love you, Mom” first. Whoever won't say it did it!")),
      ),
    ],
    culprit: [
      t("抢着说：「那手机自己一直亮，八成是坏了！」说的时候别看手机。", "Say it before anyone asks: “It kept lighting up by itself. It must be broken!” Don't look at the phone while you say it."),
      t("一有人说「照片」，你的两只胳膊就慢慢举起来，像一棵树。", "Whenever someone says “photo”, let your arms drift up like the branches of a tree."),
    ],
  },

  "family-new-car-scratch": {
    roles: [
      r(
        t("两手插兜装成熟，一紧张就哼两句歌，哼到一半赶紧停", "Hands in your pockets, terribly grown-up. When you're nervous, start humming a song, then stop dead."),
        s(t("爸，先冷静。这道划痕嘛……颜色还挺好看的，像一道晚霞。", "Dad, stay calm. As scratches go, it's quite a pretty colour. Like a sunset."), t("你刚拿驾照，停车的时候，听见「吱」的一声没有？", "You only just got your licence. When you parked, did you hear a sort of... screech?")),
        s(t("我就去了趟机场！一路听着歌……听着路况广播！哪有什么歌！", "I only went to the airport! I was listening to the band... the traffic report! What band?"), t("手伸出来我闻闻！你大拇指上这是什么颜色？", "Give me your hands, let me smell them! What colour is that on your thumb?")),
        s(t("存储卡不见了？别翻我口袋！里面只有一张……纸巾！用过的！", "The memory card's gone? Don't go through my pockets! There's only a... tissue! A used one!"), t("这个周末，还有谁坐过副驾驶？你说！", "Who else was in the passenger seat this weekend? Come on, tell me!")),
        s(t("爸，我保证，以后去哪儿都跟您说实话！从……从下个周末开始！", "Dad, I promise I'll always tell you where I'm really going! Starting... next weekend!"), t("我们一起说「对不起」，谁的声音小，谁心虚！", "Let's say sorry together. Whoever says it quieter is guilty!")),
      ),
      r(
        t("一被怀疑就跺脚，喊：「我一次线都没压过！」", "Whenever you're accused, stamp your foot: “I never even touched the line!”"),
        s(t("不是我！我一次线都没压过！教练都夸我是「马路上的蜗牛」！", "It wasn't me! I never even touched the line! My instructor calls me “the snail of the road”!"), t("机场来回一个小时，你怎么半夜才回来？", "The airport's an hour there and back. Why did you get home at midnight?")),
        s(t("我就在停车场练倒车，全程一个人！座椅？座椅是它自己往后挪的！", "I was practising in the parking lot, all by myself! The seat? It... slid back on its own!"), t("你头发上怎么有亮片？机场发的？", "Why's there glitter in your hair? Do they hand that out at the airport?")),
        s(t("（趴下找）卡呢？万一里面录到了别人的声音，那一定是……收音机！", "(searching the floor) Where is it? If you hear someone else's voice on it, that's... the radio!"), t("你最后一个开的，你下车的时候，卡还在不在？", "You drove it last. Was the card still in there when you got out?")),
        s(t("爸，我保证，谁都不许碰您的车！包括我！包括……所有人！", "Dad, I promise: nobody touches your car! Not me, and not... anybody else!"), t("妈妈那瓶指甲油少了一半，我们怎么跟她说？", "Half of Mom's nail polish is gone. What are we going to tell her?")),
      ),
    ],
    culprit: [
      t("讲那个骑滑板车的小孩：每讲一遍，他衣服的颜色就换一次。", "Tell everyone about the kid on the scooter. Each time you tell it, the jacket's a different colour."),
      t("存储卡就在你鞋里：从现在起，走路都轻轻踮着一只脚。", "The memory card's in your shoe. From now on, walk very carefully on that foot."),
    ],
  },

  "show-rehearsal-leak": {
    roles: [
      r(
        t("每句话最后都拖成唱的，一激动就捂住胸口", "Half-sing the end of every line. When you get emotional, clutch your chest."),
        s(t("我的歌～！我写了三个月的歌～！一夜之间，一万个人都听过了～！", "My song! I spent three months on that so-o-ong! And ten thousand people heard it overnight!"), t("每次彩排都举着手机录的人，是谁？是你吧！", "Who's always filming at rehearsal? You are!")),
        s(t("我的手机随便看！私密动态……那个不用看！那是猫！十秒钟的猫！", "Go on, check my phone! My close-friends story... not that! It's a cat! Ten seconds of a cat!"), t("你相册里怎么全是我唱的部分？你录这个干什么？", "Why's your camera roll full of my part? What do you need that for?")),
        s(t("宣传大使～？我不在乎名气～！……有没有自己的化妆间？", "Ambassador? I don't care about fa-a-ame! ...Does it come with a dressing room?"), t("要当你去当！你敢不敢把原视频打开？", "You do it, then! Dare you show us the original file?")),
        s(t("最后一句我们一起唱：「决赛见～」！高音归我，你不许抢！", "Let's sing the last line together: “See you at the fi-i-nal!” The high note's mine. Don't you dare!"), t("你怎么连我的和声都会？什么时候学的？", "How do you know my harmony? When did you learn that?")),
      ),
      r(
        t("一边说一边比划动作，每句话说完都摆一个定格的姿势", "Dance while you talk, and end every line in a freeze pose."),
        s(t("一万次？！我那个转身拍得还挺……我是说，谁发的？！（定格）", "Ten thousand views?! My turn looks pretty good in that... I mean, who posted it?! (freeze)"), t("这首歌除了我们没人听过，你是不是发给谁「抢先听」了？", "Nobody's heard that song but us. Did you give somebody a “sneak peek”?")),
        s(t("我录像只是为了复习动作！别往下翻！下面……下面还是动作！（定格）", "I only film to review the moves! Don't scroll down! Down there it's... more moves! (freeze)"), t("你说那条动态只有三个人能看，那三个人嘴严吗？", "You say only three people can see that story. How good are those three with secrets?")),
        s(t("宣传大使？（摆姿势）我就随便站一站！海报用这个角度，行吗？", "Ambassador? (strikes a pose) Oh, I'm just standing here! Would this angle work for the poster?"), t("十万播放，你刚才偷偷笑了，你高兴什么？", "A hundred thousand views, and I saw you smile. What are you so happy about?")),
        s(t("唱就唱！你唱跑调了，我替你唱……我是说，我替你跳！只跳！", "Fine, let's sing! If you go off key, I'll sing for you... dance! I'll dance for you! Only dance!"), t("最后一个音谁先停，谁心虚，准备好了没有？", "Whoever lets go of the last note first is guilty. Ready?")),
      ),
    ],
    culprit: [
      t("比谁都生气，指着窗户喊：「一定是有人从外面偷拍的！」", "Be the angriest one here. Point at the window: “Somebody must have filmed us from outside!”"),
      t("一有人说「播放量」，你就掏出手机刷新一下，再赶紧收起来。", "When anyone mentions the views, take out your phone, refresh it, and quickly put it away."),
    ],
  },

  "love-library-letter": {
    roles: [
      r(
        t("全程用气声说话，对方声音一大，你就「嘘——」", "Whisper everything. Whenever the other one gets loud, go “Shhh!”"),
        s(t("嘘——！书里掉出来一封信：「致每周三坐在窗边的那个人」……", "Shhh! A letter just fell out of this book. “To the person who sits by the window every Wednesday...”"), t("这本书上礼拜是你放回架子上的，你没发现？", "You shelved this book last week. You didn't notice?")),
        s(t("我从来不翻开别人还的书！往里面夹东西？没有！从来……很少！", "I never open the books people return! Put things inside them? Never! Well... hardly ever!"), t("你写几个字我看看，这个「你」字，怎么跟你写的这么像？", "Write something for me. Why does this “you” look just like yours?")),
        s(t("周三下午三点？我那时候要……擦门！对，就站在门口，慢慢擦！", "Wednesday at three? I'll be busy... polishing the door! Yes, standing right by it! Polishing slowly!"), t("你脸红什么？你是不是也想去？", "Why are you blushing? You want to go too, don't you?")),
        s(t("我的回信是：「你翻书的时候，整个图书馆都安静了。」……押韵吗？", "My reply: “When you turn a page, the whole library goes quiet.” ...Should it rhyme?"), t("该你念了，大声一点……算了，还是小声一点！", "Your turn. Louder... no, actually, quieter!")),
      ),
      r(
        t("抱着一摞看不见的书，老往窗边瞟，一被发现就把脸藏到书后面", "Carry an invisible stack of books and keep glancing at the window. When you're caught, hide behind the books."),
        s(t("窗、窗边？哪个窗边？我从来没注意过那儿有人！穿蓝毛衣的那个？", "Th-the window? What window? I've never noticed anyone there! You mean the one in the blue sweater?"), t("每本书都先过你的手，这封信，你早就看见了吧？", "Every book goes through you first. You'd already seen this letter, hadn't you?")),
        s(t("我用的是黑笔！这支紫的是捡的！我周三来，是因为周三人少，真的！", "I use a black pen! I found this purple one! And I come on Wednesdays because it's quiet! Really!"), t("上个月我在书里看到一首小诗，那也是你写的吧？", "Last month I found a little poem in a book. That was yours too, wasn't it?")),
        s(t("我才不去呢！……TA 说的三点，是下午三点吧？要不要早点到？", "I'm not going! ...They did mean three in the afternoon? Should a person get there early?"), t("你说你不在乎，那你为什么在整理头发？", "If you don't care, why are you fixing your hair?")),
        s(t("我的回信是：「我每周三都来，不是因为书。」……会不会太明显了？", "My reply: “I come every Wednesday, and it isn't for the books.” ...Is that too obvious?"), t("要是 TA 问信是谁写的，我们数三下一起指，好不好？", "If they ask who wrote it, we both point on three. Deal?")),
      ),
    ],
    culprit: [
      t("你想把信拿回来：隔一会儿就问一次「要不……先放我这儿？」", "You want that letter back. Every so often, ask: “Maybe I should hold on to it?”"),
      t("抢着说「这字一看就不是我写的」，再把手里的笔塞进口袋。", "Say it before anyone asks: “That's obviously not my handwriting.” Then slip your pen into your pocket."),
    ],
  },

  "crime-porch-package": {
    roles: [
      r(
        t("戴着看不见的耳机开会，隔一会儿就说：「稍等，我静音一下」", "Wear an invisible headset. Every so often tell your meeting: “One sec, I'm going on mute.”"),
        s(t("稍等，我静音一下……快递没了？！两点钟还在，箱子上写着「易碎」呢！", "One sec, I'm going on mute... the package is gone?! It was right there at two! It said “fragile”!"), t("你的房门离它最近，你什么都没听见？", "Your door's the closest. You didn't hear a thing?")),
        s(t("我一直在开视频会议！网好得很！房东家的……我是说，我自己的网！", "I was on a video call the whole time! The Wi-Fi's great! The landlord's... mine! My very own Wi-Fi!"), t("你说洗了二十分钟的澡，头发怎么是干的？", "You showered for twenty minutes. So why's your hair dry?")),
        s(t("那只袖子是灰的，我这件是……浅灰的！浅一点点，就完全不一样！", "The sleeve in the clip is grey. Mine's... light grey! That's completely different!"), t("你袖子上沾的是什么？怎么像一根羽毛？", "What's that on your sleeve? Is that... a feather?")),
        s(t("（打字）「房东您好，您的快递很安全，只是暂时不在……这个地址。」", "(typing) “Hi! Your package is perfectly safe. It's just not currently at... this address.”"), t("你来加一句！千万别提后院，也千万别提网！", "You add a line! Just don't mention the backyard. Or the Wi-Fi!")),
      ),
      r(
        t("一直拿毛巾擦头发，隔一会儿就大声咳嗽，像要盖住什么声音", "Keep towelling your hair. Every now and then, cough loudly, as if you're covering up a noise."),
        s(t("不见了？我在洗澡，什么都没听见！（大声咳嗽）刚才那声不是鸡叫！", "It's gone? I was in the shower, I didn't hear a thing! (loud cough) That was not a chicken!"), t("你的窗户正对着门口，你一直在往外看吧？", "Your window looks right onto the porch. You must have been watching?")),
        s(t("整整二十分钟都在洗头！水管一直「咕咕咕」地响，老房子就是这样！", "I washed my hair for twenty whole minutes! The pipes go “cluck, cluck, cluck”! It's an old house!"), t("房东几点有快递，你怎么比他自己还清楚？", "How do you know the landlord's delivery times better than he does?")),
        s(t("那只袖子肯定不是我的！我袖子上都是米粒……都是泡泡！", "That's not my sleeve! Mine's covered in corn... in bubbles! Soap bubbles!"), t("你把胳膊伸直，跟录像里比一比，躲什么？", "Stretch your arm out so we can compare it with the clip. Why are you hiding it?")),
        s(t("（念）「亲爱的房东，一切都好！明天早上，还能请您吃新鲜的……惊喜！」", "(reading) “Dear landlord, all is well! And tomorrow morning there'll be fresh eg... a fresh surprise!”"), t("最后写谁的名字？你先签，还是我先签？", "Whose name goes at the bottom? You first, or me?")),
      ),
    ],
    culprit: [
      t("说看见一辆陌生的车停在门口，问你车牌，你就说：「八……八八八？」", "Say you saw a strange car out front. If anyone asks for the plate: “It was... eight... eight, eight, eight?”"),
      t("一有人说「易碎」，你就心疼地闭一下眼睛。", "Whenever someone says “fragile”, close your eyes for a second, as if it hurts."),
    ],
  },

  "palace-decree-extra-stroke": {
    roles: [
      r(
        t("说话文绉绉，每说一句，就用手指在空中写一个字", "Speak in grand, scholarly sentences, and write a word in the air with your finger after each one."),
        s(t("臣写的明明是……臣写的是……（揉眼睛）银、千、两？！", "What I wrote was... what I distinctly wrote was... (rubs eyes) a... thousand?!"), t("圣旨一路都在您手里，您的手怎么一直抖？", "You carried it all the way here. Why are your hands shaking?")),
        s(t("臣一笔一画写的，只写了一遍！袖子里沙沙响？那是风！是风！", "I wrote every stroke myself, in a single go! That rustling in my sleeve? It's the wind! The wind!"), t("这封口怎么有股米饭香？您路上吃过饭了？", "Why does this seal smell of rice? Did you stop for lunch?")),
        s(t("皇上要亲自念？快给臣！臣再看看……有没有错字！就看一眼！", "His Majesty wants to read it himself? Give it here! I just need to... check the spelling! One look!"), t("皇上要看那支笔，您见过它在哪儿吗？", "The emperor's asking for the brush. Have you seen it anywhere?")),
        s(t("（跪下）皇上！臣的字，是照着您的字学的！学得……有一点太像了！", "(kneeling) Your Majesty! I modelled my handwriting on yours! Perhaps a little... too well!"), t("该您说了，别光磕头，说话呀！", "Your turn. Don't just bow. Say something!")),
      ),
      r(
        t("声音尖尖的，走小碎步，开口先来一句「哎哟喂」", "High voice, tiny quick steps, and start everything with “Oh dear, oh dear!”"),
        s(t("圣旨到——！赏银……哎哟喂，千、千两？！我没念错吧？", "Imperial decree! A reward of... oh dear, oh dear, a thousand?! Am I reading that right?"), t("皇上说的是十两，您是听错了，还是手滑了？", "The emperor said ten. Did you mishear, or did your hand slip?")),
        s(t("哎哟喂，我一眼都没敢看！封口？封口粘得可香……可牢了！", "Oh dear, oh dear, I never peeked! The seal? It's stuck down with the tastiest... the tightest glue!"), t("您袖子里露出一个纸角，那是什么？", "There's a corner of paper poking out of your sleeve. What's that?")),
        s(t("哎哟喂，给我给我！我捧了一路，捧习惯了，放不下！", "Oh dear, oh dear, give it to me! I've carried it so far I can't bear to let go!"), t("那支笔上的墨怎么还没干？您刚才又写什么了？", "Why is the ink on that brush still wet? What have you been writing?")),
        s(t("（跪下）皇上！多出来的那一笔，是……是老天爷赏给您的好名声！", "(kneeling) Your Majesty! That extra stroke is... heaven's gift to your good name!"), t("差了九百九十两，咱们俩……一人一半？", "That's nine hundred and ninety too many. Shall we... split it?")),
      ),
    ],
    culprit: [
      t("一口咬定：「皇上说的就是一千两！是你们那天都没听清！」", "Insist on it: “The emperor said a thousand! You all misheard!”"),
      t("工匠们一欢呼，你就小声说：「舅舅，别喊了……我是说，师傅们！」", "When the builders cheer, hiss: “Uncle, keep it down!” Then correct yourself: “I mean... gentlemen!”"),
    ],
  },

  /* ---------------------------------------------------------------- four or more: the last ones only come on with a big enough table */

  "crime-escape-room-key": {
    roles: [
      r(
        t("像教官一样发号施令，说两句就拍一下桌子：「抓紧时间！」", "Bark orders like a drill sergeant, slap the table, and shout “Time is ticking!”"),
        s(t("都别动！最后一把钥匙呢？刚才还挂在墙上！我们是来破纪录的！", "Nobody move! Where's the last key? It was right there on the wall! We're here to break a record!"), t("胆小鬼，你刚才一直贴着那面墙，是不是你碰掉的？", "Scaredy-cat, you were hugging that wall. Did you knock it off?")),
        s(t("我站在正中间，指挥！我怎么知道下一步该开哪个箱子？我……我凭直觉！", "I was right in the middle, giving orders! How did I always know which box was next? I just... have great instincts!"), t("解谜高手，你离墙最近，你在那边比画什么？", "Puzzle whiz, you were the closest to the wall. What were you doing over there?")),
        s(t("只剩两分钟了！全体掏口袋！我先掏：秒表、哨子、一张……购物清单！别看！", "Two minutes left! Everybody, empty your pockets! Me first: stopwatch, whistle, one... shopping list! Don't read it!"), t("一直在拍视频的人，把录像倒回去，看看是谁拿的！", "You with the camera, rewind it! Show us who took it!")),
        s(t("我要是藏了钥匙，我们的纪录怎么办？我比谁都想出去！", "If I'd hidden it, what about our record? Nobody wants out of here more than I do!"), t("最后点一次名：我们要是出去了，谁会不高兴？", "Final roll call: who here would be sorry if we got out?")),
      ),
      r(
        t("抓着旁边人的胳膊不放，有一点动静就「啊——！」", "Cling to the nearest arm and shriek at every little sound."),
        s(t("啊——！墙上的钥匙自己不见了！我就说这个房间不干净！", "Aaah! The key just vanished off the wall! I told you this room was haunted!"), t("解谜高手，你说这里没有鬼的，那是谁拿走的？", "Puzzle whiz, you said there were no ghosts. So who took it?")),
        s(t("我一直闭着眼睛！我就摸到一个圆圆的、红红的……没有！什么都没摸到！", "I had my eyes shut the whole time! I just felt something round and red and... nothing! It was nothing!"), t("队长，灯闪的那一下，你怎么跑到墙边去了？", "Captain, when the lights flickered, why did you run over to the wall?")),
        s(t("搜、搜身？搜吧，别挠我痒痒……啊——！谁的手这么凉！", "S-search me? Fine, but don't tickle... aaah! Whose hand is that cold?!"), t("一直在拍视频的人，你的袖子里怎么叮当响？", "You with the camera, why is your sleeve jingling?")),
        s(t("相信我！我连灯都不敢关，怎么敢偷东西！我就想回家！", "Please believe me! I'm too scared to turn off a light! How would I dare steal anything? I just want to go home!"), t("谁藏的，求求你拿出来吧，我请你喝奶茶，好不好？", "Whoever hid it, please give it back! I'll buy you a bubble tea. Please?")),
      ),
      r(
        t("推一推看不见的眼镜，开口先说「冷静，我们来推理」", "Push up your invisible glasses and begin: “Calm down. Let's think this through.”"),
        s(t("冷静，我们来推理。一分钟前它还在墙上，门没开过，所以它就在我们中间。", "Calm down. Let's think this through. It was on the wall a minute ago, and the door never opened. So one of us has it."), t("队长，你一直喊快，刚才怎么突然慢下来了？", "Captain, you kept telling us to hurry. Why did you suddenly slow down?")),
        s(t("我在解最后那道题。怎么解出来的？这个……推理过程太长，不方便说！", "I was solving the last puzzle. How did I do it? Well... the reasoning is very long. You wouldn't enjoy it!"), t("胆小鬼，我刚才听见「嘀」的一声，你按了什么？", "Scaredy-cat, I heard a beep just now. What did you press?")),
        s(t("冷静，我的口袋里只有眼镜布和一枚硬币。硬币？……别问硬币！", "Calm down. All I've got is a lens cloth and a coin. What's the coin for? ...Don't ask about the coin!"), t("一直在拍视频的人，你拍了所有人，怎么就是不拍自己？", "You with the camera, you've filmed everybody. Why never yourself?")),
        s(t("从逻辑上讲，我没有动机：解不开最后一关，我会失眠一个月。", "Logically, I have no motive. If we don't finish this room, I won't sleep for a month."), t("最后一道推理题：刚才是谁老说「去那边找找」？", "One last puzzle: who kept saying “Try over there”?")),
      ),
      r(
        t("举着看不见的手机拍每个人的脸，小声解说：「现在气氛很紧张……」", "Film everyone's faces on an invisible phone and whisper the commentary: “The tension is unbearable...”"),
        s(t("家人们，反转来了！最后一把钥匙失踪了！现在气氛很紧张……", "Okay, chat, plot twist! The last key is missing! The tension is unbearable..."), t("解谜高手，对着镜头解释一下，你的手怎么在抖？", "Puzzle whiz, tell the camera: why are your hands shaking?")),
        s(t("我全程都在拍！最关键那一秒？那一秒……正好拍到我的鞋！鞋也很重要！", "I filmed everything! The key moment? At that exact second I was filming... my shoes! Shoes matter too!"), t("队长，你中间低头看了三次手机，看的是什么？", "Captain, you checked your phone three times in the middle of the game. What were you looking at?")),
        s(t("搜身环节来了！我先来：充电线、充电宝、没电的充电宝……没有钥匙！", "Time for the body search! Me first: charging cable, power bank, dead power bank... no key!"), t("胆小鬼，你把拳头攥得那么紧，手里是什么？", "Scaredy-cat, your fist is clenched. What's in it?")),
        s(t("请大家相信我，顺便点个赞！我要是藏了钥匙，这期视频我就不发了！", "Please believe me, and please like and subscribe! If I hid it, I'll never post this video!"), t("最后一个镜头给各位：藏钥匙的人，请眨两下眼睛！", "The final shot goes to all of you. Whoever hid the key, blink twice!")),
      ),
      r(
        t("捏着鼻子像广播一样说话，说完加一句「叮咚——」", "Pinch your nose, talk like an announcement, and end with “Ding-dong!”"),
        s(t("各位玩家请注意，本店检测到……检测到什么来着？叮咚——！", "Attention, players. We have detected... what was it we detected? Ding-dong!"), t("队长，你们刚才在里面干什么？我……我考考你！", "Captain, what exactly just happened in there? I'm... testing you!")),
        s(t("我一直在监控室，看得一清二楚！最后十分钟？那十分钟……特别精彩！", "I was in the control room and saw everything! The last ten minutes? Those were... so exciting!"), t("解谜高手，那道题的答案连我都不知道，你怎么知道的？", "Puzzle whiz, even I don't know the answer to that one. How did you?")),
        s(t("叮咚——！搜身请温柔一点。本店提示：钥匙是……会反光的！", "Ding-dong! Please search each other gently. Helpful hint: our key is... shiny!"), t("胆小鬼，我这边亮了一盏红灯，求救按钮是你按的？", "Scaredy-cat, there's a red light on over here. Did you press the help button?")),
        s(t("叮咚——！本店员工绝不藏钥匙，配一把十五块，要从我工资里扣！", "Ding-dong! Staff would never hide a key. A new one costs fifteen dollars, straight out of my pay!"), t("现在主动归还，还能领一张八折券，有人要吗？", "Return it now and you'll get twenty percent off your next visit. Any takers?")),
      ),
      r(
        t("看什么都神奇，到处摸：「哇！这个是干什么的？」", "Be amazed by everything and touch it all: “Wow! What does this do?”"),
        s(t("哇！钥匙会自己消失！这也是游戏的一部分吗？太厉害了！", "Wow! The key disappears by itself! Is that part of the game? Amazing!"), t("工作人员，墙上那个钩子，是不是不能拔的？", "Game master, was I not supposed to pull that hook off the wall?")),
        s(t("我就按了几个按钮！红的，绿的，还有一个……按下去就没弹回来的！", "I only pressed a few buttons! A red one, a green one, and one that... never popped back up!"), t("解谜高手，那个箱子在冒烟，是正常的吗？", "Puzzle whiz, there's smoke coming out of that box. Is that normal?")),
        s(t("哇，还有搜身！我口袋里有门票、有糖，还有……咦，这个齿轮是谁的？", "Wow, we get searched too! I've got my ticket, some candy, and... huh, whose gear is this?"), t("队长，你那张纸上怎么写着「第一关答案」？", "Captain, why does that piece of paper say “Answers, Room One”?")),
        s(t("相信我！我连门往哪边开都不知道，怎么会知道哪把是最后一把！", "Trust me! I don't even know which way the door opens. How would I know which key was the last one?"), t("出去以后我们再玩一次吧？谁不想玩，谁就是！", "When we get out, can we go again? Whoever says no did it!")),
      ),
    ],
    culprit: [
      t("谁说要找钥匙，你就喊「去那边看看！」，把大家带到最远的角落。", "Whenever someone wants to search, shout “Try over there!” and lead everyone to the farthest corner."),
      t("钥匙在你袖子里：一说搜身，你就抢着去搜别人。", "The key's up your sleeve. When the searching starts, rush to search somebody else."),
    ],
  },

  "family-parents-chat": {
    roles: [
      r(
        t("像开家长会一样敲桌子，动不动就说「请家长配合」", "Rap on the table as if it were parents' evening, and keep saying “I'd appreciate your cooperation.”"),
        s(t("各位家长，「老师的围巾像抹布」，这句是谁说的？请家长配合！", "Parents, “The teacher's scarf looks like a dishcloth.” Who wrote that? I'd appreciate your cooperation!"), t("家委会会长，群是您建的，这些话您天天都看得见吧？", "PTA president, it's your chat. You see these messages every day, don't you?")),
        s(t("我教了二十年书，从来不在背后说人！我们老师群里……没有！没有群！", "In twenty years I've never talked behind anyone's back! In our teachers' chat we... what chat? There is no chat!"), t("全职爸爸，您儿子手工拿了一等奖，上课怎么连剪刀都不会拿？", "Stay-at-home dad, your son won first prize for crafts. So why can't he hold scissors in class?")),
        s(t("手机都拿出来！我也拿！聊天记录别看，只看电量，请家长配合！", "Phones out, everyone! Mine too! Don't read my messages. Battery only! I'd appreciate your cooperation!"), t("很少说话的妈妈，您怎么一直捂着手机？还剩多少电？", "Quiet mom, why are you covering your phone? How much battery have you got left?")),
        s(t("那条围巾，是我妈妈织的……算了，你们的孩子，我还是一样喜欢。", "My mother knitted me that scarf... never mind. I'm still just as fond of your children."), t("谁先来道歉，谁家孩子下周当班长！谁先？", "Whoever apologizes first, their child is class leader next week! Who's first?")),
      ),
      r(
        t("说话像开大会，什么都要「统一一下思想」，说完自己带头鼓掌", "Speak as if you were chairing a summit. Say “Let's all get on the same page,” then start the applause yourself."),
        s(t("这个群是我建的，出了这种事，我第一个不答应！先统一一下思想！", "I started that chat, and I will not stand for this! First, let's all get on the same page!"), t("很少说话的妈妈，您每条都看，从来不说，今天说两句？", "Quiet mom, you read everything and never say a word. How about a few words today?")),
        s(t("我在群里只发通知！踢人？那是系统！系统有时候……有自己的想法！", "I only post announcements! Kicking people out? That was the system! Sometimes the system has... opinions!"), t("全职爸爸，上次说「作业太多」的，是不是您？", "Stay-at-home dad, wasn't it you who said there was too much homework?")),
        s(t("查电量好！我带头！百分之八十八，多吉利！……充电宝？什么充电宝？", "A battery check! I'll go first! Eighty-eight percent. How lucky! ...Power bank? What power bank?"), t("班主任，您的手机怎么黑屏了？刚才不是还在看消息吗？", "Teacher, why's your screen black? Weren't you reading messages a second ago?")),
        s(t("我代表全体家长：老师，您辛苦了！鼓掌！……怎么就我一个人鼓？", "On behalf of all the parents: thank you, teacher! Applause! ...Why am I the only one clapping?"), t("从今天起，群里只许回「收到」！谁有意见？", "From now on, the only reply allowed in the chat is “Noted”! Any objections?")),
      ),
      r(
        t("三句话不离孩子，随时把手机举到别人面前：「你看你看！」", "Bring up your kid in every other sentence, and keep shoving your phone at people: “Look, look!”"),
        s(t("我天天在群里发的都是正能量！你看你看，我儿子画的，一等奖！", "I only ever post positive things! Look, look, my son made this! First prize!"), t("家委会会长，您每条都看，到底是谁带头吐槽的？", "PTA president, you read everything. So who started the complaining?")),
        s(t("吐槽？我就说过一句胶水干得太慢！不是我粘的！是我儿子粘的！", "Complain? I only said the glue takes forever to dry! I didn't do the gluing! My son did!"), t("班主任，校长是怎么跟您说的？有没有说是谁发的？", "Teacher, what exactly did the principal say? Any hint about who sent it?")),
        s(t("我的手机永远有电！一天拍三百张呢！你看你看，百分之九十九！", "My phone's always charged! I take three hundred photos a day! Look, look, ninety-nine percent!"), t("很少说话的妈妈，您刚才是不是偷偷插上充电线了？", "Quiet mom, did you just plug your phone in under the table?")),
        s(t("我儿子最喜欢老师了！昨晚我们……他给您做贺卡，做到半夜！", "My son adores you! We stayed up... he stayed up till midnight making you a card!"), t("来，跟老师拍张合影！谁不敢看镜头？", "Let's take a photo with the teacher! Who's afraid to look at the camera?")),
      ),
      r(
        t("声音特别轻，说话前先举一下手，眼睛一直盯着别人的手机", "Speak very softly, raise your hand before you talk, and keep your eyes on everyone else's phone."),
        s(t("（举手）我……我在群里从来不说话的。一个字都没有。你们可以查。", "(raises hand) I... never say anything in the chat. Not one word. You can check."), t("全职爸爸，有一天半夜两点，您撤回了一条，写的什么？", "Stay-at-home dad, you deleted a message at two in the morning once. What did it say?")),
        s(t("（举手）我平时就看看。「快乐小鱼」是谁？不认识，真的不认识。", "(raises hand) I just read. “Happy Little Fish”? Who's that? Never met them. Truly."), t("班主任，您说没有老师群，那您的手机怎么一直在震？", "Teacher, you say there's no teachers' chat. So why does your phone keep buzzing?")),
        s(t("（举手）我的还有电……两个手机都有。我是说，一个。一个手机。", "(raises hand) Mine's charged... both of them are. I mean one. I have one phone."), t("家委会会长，您的手机壳后面，怎么夹着一根充电线？", "PTA president, why is there a charging cable tucked into your phone case?")),
        s(t("（举手）老师，其实……您的围巾挺好看的。我说完了。", "(raises hand) Teacher, actually... your scarf is lovely. That's all."), t("截图的那个人，会不会其实是想帮老师？有人这么想吗？", "Whoever sent it... maybe they were trying to help? Does anybody else think so?")),
      ),
      r(
        t("手机拿得远远的，眯着眼看，说什么都特别大声", "Hold your phone at arm's length, squint at it, and shout everything."),
        s(t("截图是什么图？！是我孙子画的吗？！字太小了，我看不清！", "A screen-what?! Is that something my grandson drew?! I can't read it! It's too small!"), t("家委会会长，我刚才按了一下，屏幕「咔嚓」一声，那是什么？", "PTA president, I pressed something and it went “click”! What was that?")),
        s(t("我不会打字！我只会按着说话！说了什么？我也不知道，反正发出去了！", "I can't type! I just hold it down and talk! What did I say? No idea! But it went!"), t("全职爸爸，你帮我看看，我是不是又发错群了？", "Stay-at-home dad, have a look for me! Did I send it to the wrong group again?")),
        s(t("电？我充了一晚上！你们看，都变红了，是不是充满了？", "Battery? I charged it all night! Look, it's gone red! That means it's full, doesn't it?"), t("很少说话的妈妈，你眼神好，帮我念念，这上面写的是几？", "Quiet mom, you've got good eyes! What number does this say?")),
        s(t("老师好！我孙子说，您炒的……您教的算术，特别香！", "Bravo, teacher! My grandson says your fried... your fractions are delicious!"), t("散会了没有？谁帮我把这个「录音中」关掉？", "Is the meeting over? Can somebody turn off this “Recording” thing for me?")),
      ),
      r(
        t("对谁都点头微笑，一听到「截图」两个字，就打一个嗝", "Nod and smile at everyone, and hiccup whenever someone says “screenshot”."),
        s(t("大家好，大家好！我才来一个星期！截……（打嗝）那个图，我没见过！", "Hello, hello! I've only been here a week! That screen... (hic!) that picture, I've never seen it!"), t("爷爷，您刚才那条语音，说的是「发给校长」吗？", "Grandpa, in that voice message, did you say “send it to the principal”?")),
        s(t("我在群里只发过一个笑脸！以前的学校？我们搬家，是因为……天气！", "I've only ever posted one smiley! My last school? We moved because of... the weather!"), t("家委会会长，我刚进群，您就问我以前在哪个学校，为什么？", "PTA president, the minute I joined, you asked about my last school. Why?")),
        s(t("看我的！还有一半的电！（打嗝）对不起，我一紧张就……我没紧张！", "Look, half full! (hic!) Sorry, I do that when I'm nervous! Not that I'm nervous!"), t("班主任，那张图的右上角，能不能再放大一点？", "Teacher, could you zoom in on the top corner of that picture?")),
        s(t("老师特别好！学校特别好！请千万别把我踢……请大家多多关照！", "What a wonderful teacher! What a wonderful school! Please don't kick me ou... please be kind to me!"), t("这次大家不会又……不会怀疑新来的吧？", "You're not going to blame the new person ag... at all, are you?")),
      ),
    ],
    culprit: [
      t("装得比谁都生气，抢着说：「我们一起把这个人找出来！」", "Be the angriest person in the room, and say it first: “Let's find out who did this, together!”"),
      t("一说查电量，你就慢慢把手机放进包里：「我的……正在充电。」", "When the battery check starts, slide your phone into your bag: “Mine's... charging.”"),
    ],
  },

  "crime-cruise-necklace": {
    roles: [
      r(
        t("腰板笔直，很有威严；隔一会儿船就一晃，你捂一下嘴", "Stand tall and speak with authority. Every so often the ship rolls: sway, and cover your mouth."),
        s(t("我是船长！找到项链之前，谁都不许离开餐厅！……船怎么又晃了？", "This is your captain! Nobody leaves until that necklace is found! ...Ugh, why are we rolling again?"), t("项链的主人，灯灭之前，它确实戴在您脖子上？", "Necklace owner, you're sure it was round your neck before the lights went out?")),
        s(t("那十秒我紧紧抓着桌子！我出海四十年，怎么会晕……会晕头转向！", "For those ten seconds I was gripping the table! Forty years at sea! I don't get sea... scared!"), t("主厨，黑成那样，你端着蛋糕怎么走得那么准？", "Chef, it was pitch dark, and you still walked that cake straight to the table. How?")),
        s(t("没有人离开过？那小偷就坐在这张桌子边上！都不许动！", "Nobody left? Then the thief is sitting at this very table! Nobody move!"), t("船上的歌手，灯灭了你还在唱，歌声怎么离桌子越来越近？", "Singer, you kept singing in the dark. Why was your voice getting closer to the table?")),
        s(t("这是我退休前最后一趟船，我只想平平安安……呕……平平安安地靠岸！", "This is my last voyage before I retire! All I want is a calm... urp... a calm trip home!"), t("谁敢站起来，趁船晃的时候走一条直线？", "Who'll stand up and walk a straight line while the ship's rolling?")),
      ),
      r(
        t("又哭又喊，一直摸空空的脖子；一说到「保险」，马上特别冷静", "Wail and clutch your bare neck. The moment insurance comes up, turn perfectly calm and businesslike."),
        s(t("我的项链！那是我奶奶留给我的！一百二十颗钻……投保八十万整！", "My necklace! It was my grandmother's! A hundred and twenty diamonds... insured for exactly eight hundred thousand."), t("侦探小说迷，你盯着我看了一晚上，你在看什么？", "Mystery buff, you've been staring at me all evening. What were you looking at?")),
        s(t("灯一灭，我脖子一凉，心都碎了！……保单？我正好随身带着。", "It went dark, I felt something cold on my neck, and my heart broke! ...The policy? I happen to have it with me."), t("船长，船上怎么会突然停电？这个责任算谁的？", "Captain, how does a ship just lose its lights? Who's liable for that?")),
        s(t("小偷就在桌上？！我们这种有钱人，从来不怀疑朋友！……都给我搜！", "The thief's at this table?! We wealthy people never suspect our friends! ...Search them all!"), t("主厨，你蛋糕上那颗亮晶晶的，是糖，还是我的钻石？", "Chef, that sparkly thing on your cake. Is it sugar, or one of my diamonds?")),
        s(t("我怎么会偷自己的项链？就算船票是借……是借机散散心，也不会！", "Why would I steal my own necklace? Even if I'd had to borrow for the tick... I mean, no! Never!"), t("还给我，我就不追究！谁敢看着我的眼睛说「不是我」？", "Give it back and I won't press charges! Who'll look me in the eye and say “It wasn't me”?")),
      ),
      r(
        t("说话像唱歌，最后一个字拖得老长，一紧张就哼起来", "Half-sing everything and hold the last word. When you're nervous, start humming."),
        s(t("灯灭的时候，我正唱到最高音——！那可是全船最贵的一个音——！", "When the lights went out, I was right on my high no-o-ote! The finest note on this whole shi-i-ip!"), t("项链的主人，灯一灭你就叫了，你怎么知道项链没了？", "Necklace owner, you screamed the second it went dark. How did you know it was gone?")),
        s(t("那十秒，我一个音都没断——！手机？那是歌词！不是面试通知——！", "I didn't drop a single no-o-ote! My phone? Those are lyrics! Not an audition ti-i-ime!"), t("侦探小说迷，你说有人动了，那么黑，你怎么看见的？", "Mystery buff, you say somebody moved. How could you see that in the dark?")),
        s(t("小偷就在我们中间——！这句好，我下一艘船……下一首歌就唱它——！", "The thief is here amo-o-ong us! Great line! I'll sing it on my next ship... my next song!"), t("船长，灯一灭，你怎么第一个蹲下去了？", "Captain, why were you the first to duck when it went dark?")),
        s(t("我两只手都抱着话筒——！偷东西？我哪来的第三只手——！", "Both my hands were on the microphone! To steal it, I'd need a thi-i-ird!"), t("我清唱一句，大家跟着拍手，谁的拍子乱了，谁心里有鬼！", "I'll sing, you clap. Whoever loses the beat has something to hide!")),
      ),
      r(
        t("双手端着看不见的蛋糕，死活不肯放下；谁说菜不好，就瞪谁", "Hold an invisible cake in both hands and refuse to put it down. Glare at anyone who questions the food."),
        s(t("我端着三层蛋糕刚走到门口，灯就灭了！蛋糕没事！……哦，项链没了？", "I was at the door with a three-tier cake when it went dark! The cake's fine! ...Oh. The necklace is gone?"), t("船长，你今晚一口龙虾都没动，是不是有心事？", "Captain, you haven't touched your lobster tonight. Something on your mind?")),
        s(t("那十秒我一步没动！一动奶油就歪！龙虾？今早捞的！自己跳进冰……锅里的！", "I didn't move! One step and the cream slides! The lobster? Caught this morning! It jumped straight into the free... the pot!"), t("船上的歌手，你不是在唱歌吗？我怎么听见椅子响？", "Singer, you say you were singing. So why did I hear a chair scrape?")),
        s(t("谁都不许切开我的蛋糕找！那颗亮的是糖！你敢咬一口试试？", "Nobody cuts my cake open to look! The shiny one is sugar! Go on, bite it!"), t("侦探小说迷，别写了！你本子上是不是早就写好谁是小偷了？", "Mystery buff, stop scribbling! Had you already decided who the thief was?")),
        s(t("我拿锅铲发誓：我这双手只偷过懒，没偷过别的！", "I swear on my spatula: these hands have stolen a nap or two, and nothing else!"), t("现在谁还吃得下蛋糕？吃不下的，心里一定有事！", "Who can still eat cake right now? Whoever can't is hiding something!")),
      ),
      r(
        t("拿着小本子记个不停，说话像小说旁白：「这时候，有人手抖了一下……」", "Keep scribbling in a notebook, and narrate like a novel: “At that moment, a hand trembled...”"),
        s(t("有意思……灯灭之前，大家都在笑。只有一个人，在看表。", "Fascinating... just before the lights went out, everyone was laughing. Except for one person, who was checking the time."), t("项链的主人，您的眼泪，怎么是从左眼先掉下来的？", "Necklace owner, why did your tears start with the left eye?")),
        s(t("那十秒我在记笔记，摸黑写的，字都叠在一起了！……别翻前面几页！", "I was taking notes in the dark! See, the words are all on top of each other! ...Don't turn back to chapter one!"), t("船长，您口袋里那一小瓶白药片，是什么？", "Captain, what's in that little bottle of white pills in your pocket?")),
        s(t("凶手……我是说小偷，就坐在我们中间。这时候，有人咽了一下口水。", "The killer... I mean the thief, is sitting among us. At that moment, somebody swallowed hard."), t("主厨，我写的是「主厨的蛋糕抖了一下」，您没意见吧？", "Chef, I've written: “The cake trembled in the chef's hands.” Is that fair?")),
        s(t("为什么不是我？因为要是我，这本书就没有续集了！", "Why can't it be me? Because if it were, there'd be no sequel!"), t("最后一章了，各位还有什么遗言……不，感言？谁先？", "This is the final chapter. Any last words, everyone? ...Closing remarks, I mean. Who's first?")),
      ),
      r(
        t("笑得特别甜，左手一直藏在背后，逢人就说「我们才结婚三天！」", "Smile sweetly, keep your left hand behind your back, and tell everyone: “We've been married three days!”"),
        s(t("我们才结婚三天！灯一灭，我还以为是给我们的惊喜呢！……项链没了？", "We've been married three days! When the lights went out I thought it was a surprise for us! ...The necklace is gone?"), t("船长，蜜月套餐里，也包括「被当成小偷」这一项吗？", "Captain, does the honeymoon package include being treated like a thief?")),
        s(t("那十秒我一直拉着我爱人的手！左手？左手……晒伤了！不能给你们看！", "I was holding my sweetheart's hand the whole time! My left hand? It's... sunburnt! You can't see it!"), t("船上的歌手，你唱的情歌，怎么越听越像分手歌？", "Singer, why did your love song start to sound like a breakup song?")),
        s(t("小偷就在桌上？！我坐得最近，可我什么都没拿！我自己还丢了……丢了魂呢！", "At this table?! I'm sitting the closest, but I didn't take anything! I'm the one who's lost a ri... really good mood!"), t("项链的主人，丢了这么贵重的东西，要怎么跟家里人开口？我就问问！", "Necklace owner, how do you tell your family you've lost something that precious? Just... asking!")),
        s(t("我们才结婚三天，我要是小偷，蜜月就得在牢里过了！放过我吧！", "We've been married three days! If I were the thief, I'd be honeymooning in jail! Have mercy!"), t("谁要是捡到一枚戒……一条项链，先告诉我，好不好？", "If anybody finds a ri... a necklace, tell me first. Okay?")),
      ),
      r(
        t("一直殷勤地给人倒水，倒完就盯着人家的手心：「哎呀，您这条线……」", "Keep pouring everyone water, then study their palm: “Ooh, now this line here...”"),
        s(t("各位先喝口水压压惊！我早上就觉得，今晚桌上会少一样东西……", "Water, everyone, to calm the nerves! I had a feeling this morning that something would go missing..."), t("度蜜月的人，您感情线真好，就是无名指上……少了点什么？", "Honeymooner, your love line's beautiful. But isn't there something missing from that finger?")),
        s(t("那十秒我正在倒饮料，一滴都没洒！口袋里叮当响？那是小费！", "I was pouring drinks in the dark and didn't spill a drop! The jingling in my pocket? Tips! Just tips!"), t("侦探小说迷，手相说您在偷偷写一个人，写的是谁？", "Mystery buff, your palm says you're secretly writing about someone. Who?")),
        s(t("小偷就在桌边？好办！手都伸出来，我一看就……我是说，我擦擦桌子！", "The thief's right here? Easy! Hold out your hands and I'll read... I'll wipe the table!"), t("船上的歌手，您这条线说，您很快要换个地方，是不是？", "Singer, this line says you'll be moving on soon. Am I right?")),
        s(t("我就是个倒水的！我要是能算出项链在哪儿，早就收钱……早就说了！", "I just pour the water! If I could see where that necklace was, I'd have charged... told you already!"), t("最后给大家算一次：今晚说谎的人会打翻杯子，谁？", "One last prediction: tonight's liar will knock over a glass. Who's it going to be?")),
      ),
      r(
        t("隔一会儿就抓住一个人的手腕量脉搏，点点头说：「嗯，还活着。」", "Every so often, grab somebody's wrist, check their pulse, nod, and say “Good. Still alive.”"),
        s(t("大家别激动！我先给每个人量一下心跳……嗯，还活着，都活着！", "Everyone stay calm! Let me check your pulses... good. Still alive. All of you!"), t("项链的主人，您叫得那么大声，心跳怎么一点都不快？", "Necklace owner, you screamed so loudly, but your pulse is perfectly steady. Why?")),
        s(t("那十秒我离得最近，可我在找手电筒！执照？执照在续……在船舱里！", "I was the closest, but I was feeling for my flashlight! My licence? It's being ren... it's in my cabin!"), t("船长，您脸色不太好，要不要来一片您天天吃的那种药？", "Captain, you look a bit green. Would you like one of your usual pills?")),
        s(t("小偷在我们中间？那这个人现在心跳一定过百！都把手给我！", "The thief's among us? Then somebody's heart is racing right now! Give me your wrists!"), t("度蜜月的人，您的手怎么这么凉？您在怕什么？", "Honeymooner, your hand's freezing. What are you so afraid of?")),
        s(t("医生只救人，不偷东西！不信你们看我的执照……算了，还是信我吧！", "Doctors save people. We don't steal! Just look at my licence... actually, don't. Just trust me!"), t("我数三下，大家一起深呼吸，谁吸不进去，谁就是！", "Deep breath on three, everybody. Whoever can't manage it did it!")),
      ),
    ],
    culprit: [
      t("一口咬定：「小偷肯定已经跑到甲板上去了！」还要拉着大家去追。", "Insist: “The thief must have run out onto the deck!” Try to get everyone to give chase."),
      t("项链在桌上的花瓶里：有人看那瓶花，你就说：「这花，假的吧？」", "The necklace is in the vase on the table. If anyone looks at the flowers: “Those are plastic, right?”"),
    ],
  },

  "palace-banquet-seal": {
    roles: [
      r(
        t("说话拖长音，动不动就拍桌子：「大——胆！」", "Drag out your words, and slap the table at the slightest thing: “How da-a-are you!”"),
        s(t("大——胆！朕的玉玺呢？！刚才还在这儿压着餐巾！", "How da-a-are you! Where's my seal?! It was right here, holding down the napkins!"), t("大太监，玉玺归你管，它自己长腿走了？", "Chamberlain, the seal is your job. Did it get up and walk?")),
        s(t("朕一直坐在这儿！玉玺朕今晚就用过一……没用过！谁要放三天假？没有的事！", "I've been sitting right here! I only used that seal once... never! Three days off? Who said anything about three days off?"), t("贵妃，朕今晚的酒，怎么越喝越清醒？", "My favourite, why is it that the more I drink tonight, the more sober I get?")),
        s(t("没人翻墙？那偷玉玺的人，现在正在吃朕的菜！大——胆！", "Nobody came over the wall? Then the thief is sitting here eating my dinner! How da-a-are you!"), t("大将军，你一直按着剑，剑鞘里装的真是剑吗？", "General, you keep clutching that sword. Is there really a sword in there?")),
        s(t("都对朕说句真心话！说得好，有赏！说得不好……朕记在本子上！", "Now tell me how loyal you are! Say it well and there's a reward. Say it badly and... I'm writing it down!"), t("皇后，你先来。别笑，你一笑朕就害怕。", "My queen, you first. And don't smile. It frightens me.")),
      ),
      r(
        t("端庄地微笑，每句话都带一根小刺，说完抿一口看不见的茶", "Smile graciously, tuck a small barb into every sentence, then take a sip of invisible tea."),
        s(t("皇上息怒。玉玺不见了不要紧，要紧的是，有人坐得离它特别近。", "Calm yourself, Your Majesty. The missing seal isn't what worries me. It's how close to it some people were sitting."), t("贵妃妹妹今晚换了三次座位，是椅子太硬吗？", "Dear favourite, you've changed seats three times tonight. Was the chair too hard?")),
        s(t("本宫一步都没离开。凤钗？今天没戴，太……太重了，压得头疼。", "I never left my seat. The brooch the king gave me? I'm not wearing it tonight. It's so... heavy."), t("大太监，听说宫外新起了一座大宅子，你知道是谁家的吗？", "Chamberlain, I hear there's a grand new mansion in town. Would you happen to know whose it is?")),
        s(t("雪没有动过，那就是自己人了。真好，本宫最喜欢自己人。", "The snow wasn't touched, so it's one of us. How lovely. I do so enjoy family gatherings."), t("大将军，打了那么大的胜仗，怎么身上一点伤都没有？", "General, such a great victory, and not a scratch on you. How?")),
        s(t("臣妾对皇上的心，比那块玉玺还重。皇上放心，这颗心没丢。", "My heart weighs more than any seal, Your Majesty. And don't worry. That hasn't gone missing."), t("今晚谁的袖子特别沉？自己说，还是本宫来说？", "Somebody's sleeve looks heavy tonight. Will you say it, or shall I?")),
      ),
      r(
        t("撒着娇说话，一被怀疑就拿袖子捂脸「呜呜呜」，再从指缝里偷看", "Pout and sweet-talk. When you're suspected, sob into your sleeve, then peek out through your fingers."),
        s(t("皇上～臣妾一直靠着您呢，菜都是您喂的，臣妾哪有手偷东西呀！", "Your Majesty, I've been at your side all evening! You even fed me. When would I have had a free hand?"), t("皇后姐姐，您盯了我一晚上，就没顺便看见玉玺？", "My queen, you never took your eyes off me. Didn't you happen to notice the seal?")),
        s(t("臣妾就起来倒过酒！酒里？什么都没加！水……水灵灵的好酒！", "I only got up to pour the wine! Did I put something in it? No! It's pure wat... wonderful wine!"), t("大太监，你守着玉玺，怎么还打了个盹儿？", "Chamberlain, you were guarding it. So why did I see you nodding off?")),
        s(t("呜呜呜，又怀疑人家！（从指缝偷看）……现在大家在看谁？", "Boo hoo, you always suspect me! (peeks through fingers) ...Who are they looking at now?"), t("大将军，你要搜身？那你先搜你自己呀！", "General, you want to search people? Then search yourself first!")),
        s(t("臣妾什么都不要，只要皇上少喝两杯，长命百岁，呜呜呜！", "I want nothing for myself. Just drink a little less, Your Majesty, and live to a hundred! Boo hoo!"), t("没有玉玺，明天是不是就不用上朝啦？还有谁也高兴？", "So... no seal means no court tomorrow? Who else is happy about that?")),
      ),
      r(
        t("弯着腰小声说话，一直擦汗，隔一会儿就喊「奴才该死！」", "Stay bent double, keep mopping your brow, and every so often cry “Forgive me, Your Majesty!”"),
        s(t("奴才该死！玉玺一直在奴才眼前，奴才就眨了一下眼……眨得久了一点！", "Forgive me, Your Majesty! The seal was right in front of me! I only blinked... for a little while!"), t("大将军，您过来敬酒的时候，碰没碰过这张桌子？", "General, when you came up to make a toast, did you touch this table?")),
        s(t("奴才就去催了一道菜！什么宅子？奴才住的是……一间特别大的小屋！", "I only stepped out to hurry up a dish! What mansion? I live in a... very large little hut!"), t("皇后娘娘，您的凤钗怎么没戴？要不要奴才去找？", "My queen, where's your brooch tonight? Shall I go and look for it?")),
        s(t("雪没动过？！奴才该死！那偷玉玺的人，还坐在这儿喝茶呢！", "The snow's untouched?! Forgive me, Your Majesty! Then the thief's still sitting here, drinking our tea!"), t("贵妃娘娘，您的袖子，怎么比刚才鼓了一点？", "My lady, why does your sleeve look fuller than it did before?")),
        s(t("找不回来，奴才就从宅……从小屋搬出来，去睡柴房！", "If it isn't found, I'll move out of my man... my hut, and sleep in the woodshed!"), t("谁拿了就悄悄放回来，奴才闭上眼睛数到十，好不好？", "Whoever has it, just slip it back. I'll close my eyes and count to ten. All right?")),
      ),
      r(
        t("嗓门震天，手一直按着看不见的剑，动不动就喊：「搜！」", "Bellow everything, keep one hand on an invisible sword, and shout “Search them!” at the slightest excuse."),
        s(t("护驾！护驾！所有人不许动！末将愿意亲自搜身！搜！", "Guards! Guards! Nobody move! I'll search every one of you myself! Search them!"), t("大太监，你抖什么？心里没鬼，你抖什么？", "Chamberlain, why are you shaking? If you've done nothing, why are you shaking?")),
        s(t("末将就出去看了会儿月亮！打仗的时候？末将在最后面……压阵！", "I only stepped out to look at the moon! During the battle? I was right at the back... holding the rear!"), t("皇上，您刚才往袖子里塞了一张纸，那是什么？", "Your Majesty, what was that paper you just tucked up your sleeve?")),
        s(t("没有刺客？可惜……末将是说，太好了！那就搜自己人！搜！", "No assassin? What a pity... I mean, thank goodness! Then we search our own! Search them!"), t("贵妃娘娘，酒壶借末将看看，怎么晃起来像水？", "My lady, hand me that wine jug. Why does it slosh like water?")),
        s(t("为了皇上，末将上刀山，下油锅！……要是能先睡一觉，就更好了！", "For you, Your Majesty, I'd climb a mountain of knives! Swim through boiling oil! ...After a short nap!"), t("谁还没被搜过？站出来！怎么，都看着我干什么？", "Who hasn't been searched yet? Step forward! ...Why's everyone looking at me?")),
      ),
      r(
        t("一直在围裙上擦手，谁说菜咸，你就瞪谁一眼", "Keep wiping your hands on your apron, and glare at anyone who says the food is salty."),
        s(t("奴才一直在厨房颠勺！玉玺？奴才还以为谁把一块豆腐落在桌上了！", "I was in the kitchen all night! The seal? I thought somebody had left a block of tofu on the table!"), t("大太监，那盘点心是您端走的吧？玉玺就在旁边！", "Chamberlain, you took the dessert plate away. Wasn't the seal right next to it?")),
        s(t("奴才就出去买……出去摘了把葱！每道菜都是奴才亲手做的！每一道！", "I only popped out to buy... to pick some scallions! I cooked every dish with my own hands! Every single one!"), t("皇上，这么多菜，您怎么就那一道吃了三碗？", "Your Majesty, of all my dishes, why did you have three helpings of that one?")),
        s(t("自己人干的？！别看奴才的锅！锅里是汤！真的是汤！", "One of us?! Don't look in my pot! It's soup! It's really just soup!"), t("大将军，边关那么苦，您怎么还胖了一圈？", "General, the front is so hard on everyone. So how did you come back rounder?")),
        s(t("皇上想吃什么，奴才就做什么！绝对不会再咸……绝对不咸！", "Whatever Your Majesty craves, I'll cook! And it won't be too salty ag... at all!"), t("谁来尝一口新出锅的？不敢张嘴的，嘴里一定藏着东西！", "Who wants a taste, fresh from the pot? If you won't open your mouth, you're hiding something in it!")),
      ),
      r(
        t("竖着大拇指量每个人，说话文绉绉；有人要看画，你就赶紧卷起来", "Measure everyone with your thumb like an artist. If anyone asks to see the painting, roll it up fast."),
        s(t("回皇上，臣正画到精彩处，再一抬头，案上就空了一块！", "Your Majesty, I was just getting to the best part. I looked up, and there was a gap on the table!"), t("贵妃娘娘，臣画到您的时候，您的手怎么伸在案上？", "My lady, when I was painting you, why was your hand on that table?")),
        s(t("臣一笔都没停！看画？不、不行，还没干！皇上的肚……肚量还没画完！", "My brush never stopped! See the painting? N-no, it's wet! I haven't finished His Majesty's bel... beautiful robe!"), t("皇后娘娘，您今晚笑了九次，有一次是对着玉玺笑的，为什么？", "My queen, you smiled nine times tonight. Once was at the seal. Why?")),
        s(t("雪地无痕，好画面！……臣是说，好可怕！那个人就在臣的画里！", "Untouched snow. What a picture! I mean... how dreadful! The thief is somewhere in my painting!"), t("御厨，画里的你，怎么是从后门进来的？", "Royal cook, in my painting you're coming in by the back gate. Why?")),
        s(t("臣愿为皇上画一百幅像！一幅比一幅……苗条！", "I'll paint Your Majesty a hundred portraits! Each one slimmer... finer than the last!"), t("谁心虚，臣就把谁画丑一点！现在还来得及，谁要自首？", "Whoever's guilty gets painted ugly! There's still time. Who'd like to confess?")),
      ),
      r(
        t("断断续续地装听不懂，可别人一说秘密，你就飞快地写下来", "Pretend you barely understand. The moment anyone lets something slip, scribble it down at top speed."),
        s(t("玉……玺？是……吃的吗？我……不懂！（飞快地写字）", "Royal... seal? It... swim? I... not understand! (scribbles furiously)"), t("大将军，「打仗的时候睡觉」……是……什么意思？", "General, “sleep through battle”... what this mean?")),
        s(t("我……坐。我……吃。我……看月亮。真的是……光明正大，问心无愧！", "I... sit. I... eat. I... look at moon. All very... above board and beyond reproach!"), t("皇上，放假……三天……我……也可以吗？", "Your Majesty, holiday... three days... me also?")),
        s(t("雪……没有脚印。由此可以推断，此人……啊！我……不懂！不懂！", "Snow... no footprint. From which one may deduce that the culprit... ah! I... not understand!"), t("大太监，「大宅子」……怎么写？我……学习。", "Chamberlain, how you spell... “mansion”? I... am learning.")),
        s(t("皇上……好！菜……好！月亮……好！我……什么都没有记下来！", "King... good! Food... good! Moon... good! I... write down nothing at all!"), t("那个……「自首」，是……礼物吗？谁……送给皇上？", "This word, “confess”... is a gift? Who... give it to king?")),
      ),
    ],
    culprit: [
      t("比谁都着急，一口咬定：「肯定是有刺客翻墙进来了！」", "Panic more than anyone, and insist: “An assassin must have come over the wall!”"),
      t("玉玺在你袖子里，很沉：行礼、指人的时候，都只抬另一只手。", "The seal's up your sleeve, and it's heavy. When you bow or point at someone, only ever use the other arm."),
    ],
  },

  /* ---------------------------------------------------------------- three on stage */

  "crime-mansion-wine": {
    roles: [
      r(
        t("站得笔直，说话慢条斯理，一有人说「酒窖」，就清一清嗓子", "Stand ramrod straight and speak slowly. Whenever someone says “cellar”, clear your throat."),
        s(t("老爷最爱的那瓶酒，喂了花。我干了三十年，头一回见花喝醉。", "The master's favourite bottle, poured into a plant. In thirty years of service I have never seen a fern get drunk."), t("大少爷，灯一亮，您怎么站得离花盆最近？", "Young master, when the lights came back, why were you the closest to that plant pot?")),
        s(t("灯灭那十秒我在擦杯子，一只都没碎。酒窖？咳，酒窖里一瓶都没少！", "For those ten seconds I was polishing glasses. Not one broke. The cellar? Ahem. Not a bottle missing!"), t("医生，您的药箱今晚怎么一直叮叮当当地响？", "Doctor, your medical bag has been clinking all evening. Why is that?")),
        s(t("袖扣？我的袖扣每晚睡前都要数一遍！一颗，两颗……都在！", "A cufflink? I count mine every night before bed! One, two... all present!"), t("大少爷，请把手抬起来。您右边的袖子，怎么是卷着的？", "Young master, raise your hands, please. Why is your right sleeve rolled up?")),
        s(t("我的不在场证明很简单：这屋里不管洒了什么，地都是我拖的！", "My alibi is simple: whatever gets spilled in this house, I'm the one who has to mop it up!"), t("两位，请对着酒窖的门发个誓。咳，我就不用了。", "If you'd both swear on the cellar door, please. Ahem. No need for me to.")),
      ),
      r(
        t("吊儿郎当，手机不离手；手机一震，你就跳一下", "Act bored with everything and never let go of your phone. Every time it buzzes, jump."),
        s(t("就一瓶酒，至于吗？灯一亮全看我干吗？我就是……长得显眼！", "It's one bottle of wine. Why's everyone staring at me? I can't help being... eye-catching!"), t("管家，酒窖钥匙三十年都在你身上，偏偏今天没了？", "Butler, you've had that key for thirty years. And today, of all days, it's gone?")),
        s(t("那十秒我在看手机！没人催我还……没人找我！我看时间！", "I was looking at my phone! Nobody wants their mon... nobody messaged me! I was checking the time!"), t("医生，我爸吃的药，怎么闻着像水果糖？", "Doctor, why do Dad's pills smell like fruit candy?")),
        s(t("我今天根本没戴袖扣！那对袖扣我早就卖……早就戴腻了！", "I'm not even wearing cufflinks! I sold... I got sick of them ages ago!"), t("管家，你的袖扣怎么左边是银的，右边是金的？", "Butler, why is your left cufflink silver and your right one gold?")),
        s(t("我的不在场证明：你们知道那瓶酒能卖……能有多好喝吗？我哪舍得倒！", "My alibi: do you know what that bottle would sell f... taste like? I'd never pour it away!"), t("现在谁敢把口袋翻出来？数到三，我最后一个翻！", "Who'll turn out their pockets right now? On three. I'll go last!")),
      ),
      r(
        t("一直劝别人「别激动」，自己却不停地给自己量脉搏", "Keep telling everyone to stay calm while you nervously take your own pulse."),
        s(t("都别激动！老先生的心脏受不了！……我的也不太行，让我坐一下。", "Everybody stay calm! His heart can't take it! ...Mine's not great either. Let me sit down."), t("管家，灯一灭我就听见咕嘟咕嘟的倒酒声，是不是从你那边来的？", "Butler, the moment it went dark I heard pouring. Glug, glug. Wasn't that coming from your side?")),
        s(t("那十秒我在摸黑数药片！什么药？很厉害的药！橘子味……特效药！", "I was counting pills in the dark! What pills? Very powerful ones! Orange flavour... I mean, orange label!"), t("大少爷，屋里那么黑，你的脸怎么是亮的？", "Young master, the room was pitch black. So why was your face glowing?")),
        s(t("我的袖扣是塑料的，不值钱！你们闻，我袖子上只有消毒水味！", "My cufflinks are plastic. They're worthless! Smell my sleeve: nothing but disinfectant!"), t("管家，你的白手套呢？刚才倒酒的时候，明明还戴着！", "Butler, where are your white gloves? You had them on when you served the wine!")),
        s(t("我的不在场证明：我一出手，收费都很贵！免费倒酒的事，我不干！", "My alibi: I charge a fortune for everything I do. I'd never pour wine for free!"), t("现在给两位量脉搏，谁跳得最快，谁就是凶手，手伸出来！", "I'm taking your pulses now. Whoever's is racing did it. Wrists out, please!")),
      ),
    ],
    culprit: [
      t("把自己那十秒说得特别细，连先迈哪只脚都说，再把话题引到别人身上。", "Describe your ten seconds in suspiciously perfect detail, down to which foot moved first. Then point at someone else."),
      t("钥匙在你身上：你每走一步就咳一声，别让人听见它响。", "The cellar key is on you. Cough with every step so nobody hears it jingle."),
    ],
  },

  "palace-exam-blank-scroll": {
    roles: [
      r(
        t("捋着看不见的长胡子，看见什么都先夸一句「好文章！」", "Stroke a long invisible beard, and greet everything you see with “Superb!”"),
        s(t("好文章！……咦，字呢？臣阅卷三十年，头一回见这么干净的卷面！", "Superb! ...Wait, where are the words? In thirty years of marking, I've never seen such tidy work!"), t("誊卷官，字是你一个一个抄的，抄完都留在你那儿了？", "Copyist, you copied out every word. Did you forget to give them back?")),
        s(t("封条完好！每一份臣都细细读过！评语？都一样……都一样用心！", "The seals were intact! I read every paper closely! My comments? They're all the same... the same high standard!"), t("护卷侍卫，你这一路，可曾停下来歇过脚？", "Guard, did you stop to rest anywhere along the way?")),
        s(t("好文章！这一片白，说的是「清清白白做官」！臣看得热泪盈眶！", "Superb! All this white says: “Keep your hands clean.” I'm moved to tears!"), t("誊卷官，这第二份归你讲了，请，大声一点！", "Copyist, the second one's yours to explain. Nice and loud!")),
        s(t("皇上，臣这双眼睛看过的文章，比宫里的瓦还多！……就是偶尔闭一闭。", "Your Majesty, these eyes have read more essays than your palace has tiles! ...They do close now and then."), t("两位把手伸出来！动过卷子的人，手指上一定有墨！", "Hands out, both of you! Whoever touched those papers has ink on their fingers!")),
      ),
      r(
        t("说话小心翼翼，拿手指当毛笔，边说边在空中描字", "Speak very carefully, and trace your words in the air with one finger, like a brush."),
        s(t("臣记得清清楚楚，第一卷用的是浓墨，第二卷用的是……这、这是没墨？！", "I remember it perfectly. Paper one was in rich black ink, paper two was in... n-no ink at all?!"), t("主考官大人，您昨天还夸「字字珠玑」，珠子都滚到哪儿去了？", "Chief examiner, yesterday you said every word was a pearl. So where did the pearls roll off to?")),
        s(t("臣抄完就封好了，一张不少，一张也不……多！绝对没夹带什么诗！", "I copied them, I sealed them, not one page too few and not one too... many! There was no poetry in there! None!"), t("护卷侍卫，封条上怎么粘着一粒米？那是你的午饭吧？", "Guard, why is there a grain of rice on this seal? Is that your lunch?")),
        s(t("这一卷说的是「少说话，多干活」！皇上您看，它自己就做到了！", "This one says: “Talk less, work more.” And look, Your Majesty: it leads by example!"), t("护卷侍卫，第三卷归你讲了，你看这左下角，多深刻！", "Guard, the third one's yours. Just look at that bottom left corner. Profound!")),
        s(t("臣以这支笔发誓，绝没动过卷子！……皇上，要不要顺便听臣念首诗？", "I swear on my brush, I never touched them! ...Your Majesty, would you care for a poem while we're here?"), t("主考官大人，那三份评语，您敢不敢当场念一遍？", "Chief examiner, would you dare read your three reports out loud?")),
      ),
      r(
        t("站得笔直，话特别短，一听见「封条」就咽一下口水", "Stand to attention and keep it short. Swallow hard whenever someone says “seal”."),
        s(t("报！卷子，三份！封条，三条！字……零个！", "Reporting! Papers: three! Seals: three! Words... zero!"), t("誊卷官，你屋里的灯昨晚亮到天明，在写什么？", "Copyist, your lamp was on till dawn. What were you writing?")),
        s(t("卑职寸步不离！吃饭抱着，睡觉抱着！封条……（咽口水）好好的！", "I never left them! I ate with them! I slept with them! The seals... (gulp) were fine!"), t("主考官大人，卷子送到您屋里那晚，是谁在打呼噜？", "Chief examiner, the night I brought them to your room, who was snoring?")),
        s(t("（盯着白纸）这一卷说……国家要像这张纸一样，平！平安的平！", "(staring at the page) This one says... the empire should be like this paper. Flat! I mean... smooth! Smooth sailing!"), t("誊卷官，你读书多，快帮卑职接一句！", "Copyist, you've read a lot of books. Help me finish this!")),
        s(t("卑职只会拿刀，不会拿笔！换卷子这么细的活儿，卑职干不来！", "I know swords, not brushes! Swapping papers takes delicate fingers. Look at these!"), t("谁身上有墨香？卑职一个一个闻，谁先来？", "Somebody here smells of fresh ink. I'm going to sniff you one at a time. Who's first?")),
      ),
    ],
    culprit: [
      t("真卷就在屏风后面：谁往那边看，你就站过去挡住。", "The real papers are behind the screen. If anyone looks that way, drift over and stand in front of it."),
      t("把白纸夸得最狠；谁说要找真卷，你就说：「不急，不急。」", "Praise the blank pages more than anyone. If somebody wants to look for the real ones: “No rush, no rush.”"),
    ],
  },

  "office-recalled-message": {
    roles: [
      r(
        t("很有权威地说「我这里都有记录」，自己的手机却一直扣在桌上", "Say “It's all in my records” with great authority, while your own phone stays face down."),
        s(t("「老板今天的发型像拖把。」谁发的？自己站出来，我这里都有记录！", "“The boss's hair looks like a mop today.” Who sent it? Own up. It's all in my records!"), t("销售，你一上午打了几千个字，里面有没有「拖把」？", "Sales, you've typed thousands of words this morning. Was one of them “mop”?")),
        s(t("那两分钟我在订会议室！截图？谁截图了？我……我听说有人截图！", "For those two minutes I was booking a meeting room! A screenshot? Who took one? I... heard that someone did!"), t("设计师，你的文件夹下面压着什么？怎么露出一撮毛？", "Designer, what's under your folder? Is that... hair sticking out?")),
        s(t("周五？周五我要……订下周五的会议室！这个机会，让给年轻人！", "Friday? On Friday I'm... booking the room for next Friday! Let somebody younger have this one!"), t("设计师，你的手最稳，剪刀我借你，你上不上？", "Designer, you've got the steadiest hands. I'll lend you the scissors. Are you in?")),
        s(t("老板的发型，我建议写进公司文化：蓬松、有型、敢担当！", "The boss's hair belongs in our company values: bold, bouncy, and responsible!"), t("全体起立，鼓掌！谁拍得最慢，谁就是发消息的人！", "Everyone up, and applaud! Whoever claps last sent it!")),
      ),
      r(
        t("特别随和，一只手却死死按着桌上的文件夹", "Be as easygoing as can be, with one hand pinned firmly on the folder on your desk."),
        s(t("哈哈哈，像拖把……我是说，太过分了！一点都不像！（按住文件夹）", "Ha ha, a mop... I mean, how rude! It looks nothing like one! (presses down on the folder)"), t("行政主管，撤回的消息你也能看见？那你早就知道是谁了吧？", "Office manager, you can see deleted messages? So you already know who it was?")),
        s(t("那两分钟我在画图！画什么？画……清洁用品！正经的商业插画！", "I was drawing! Drawing what? A... cleaning product! It's a serious commercial illustration!"), t("销售，开会的时候，你的手机是不是一直放在桌上？", "Sales, wasn't your phone lying on the table all through the meeting?")),
        s(t("让我剪头发？上次我给同事剪刘海，TA 到现在还天天戴帽子！", "Me, cut hair? The last coworker I gave bangs to has worn a hat ever since!"), t("销售，你口才好，你一边聊一边剪，老板肯定不疼！", "Sales, you're a smooth talker. You do it. The boss won't feel a thing!")),
        s(t("这个线条，这个层次，这个……吸水性！太高级了！", "Those lines! Those layers! That... absorbency! Stunning!"), t("要不我现场画一张？谁最怕我画出来，谁就是！", "Shall I draw it, right here? Whoever looks most scared did it!")),
      ),
      r(
        t("说话飞快，手指头一直在打看不见的字，隔一会儿喊一声「秒回！」", "Talk fast, keep typing on thin air, and call out “Replying!” every so often."),
        s(t("秒回！秒回！什么拖把？我同时聊着八个客户，没一个叫拖把的！", "Replying! Replying! What mop? I'm chatting with eight clients, and none of them is called Mop!"), t("设计师，这么有画面感的话，是不是你说的？", "Designer, that's a very visual way to put it. Was it you?")),
        s(t("那两分钟我的手机在会议桌上！谁都能碰！我有证……没有证人。", "My phone was on the meeting table! Anyone could've touched it! I've got witness... no. No witnesses."), t("行政主管，既然都有记录，你敢不敢把手机翻过来？", "Office manager, if it's all in your records, why not turn your phone over?")),
        s(t("周五我要见客户！见八个！剪刀我拿不了，我只会拿单子！", "I'm with clients on Friday! All eight! I don't do scissors. I only close deals!"), t("行政主管，上台要报名吧？第一个先写你？", "Office manager, we'll need a sign-up sheet. Shall I put you down first?")),
        s(t("老板这发型，我要推荐给所有客户！买一送一，再送一把梳子！", "I'm recommending that hair to every client! Buy one, get one free, and we'll throw in a comb!"), t("最后一问：谁到现在还不敢看老板的头？", "Last question: who still hasn't dared look at the boss's hair?")),
      ),
    ],
    culprit: [
      t("先怪手机：「我这手机最近老自己乱跳。」再小声说：「也可能有人动过……」", "Blame technology: “My phone keeps doing things by itself.” Then, quietly: “Or maybe somebody else used it...”"),
      t("隔一会儿就看一眼手机，确认没有新消息，再偷偷松一口气。", "Keep checking your phone. Each time there's nothing new, let out a tiny sigh of relief."),
    ],
  },

  "crime-halloween-ballot-box": {
    roles: [
      r(
        t("说话阴森森的，开口前先甩一下披风，说完「嘶——」一声", "Swish your cape before you speak, talk in a spooky voice, and finish with a hiss."),
        s(t("（甩披风）一半的票都投给一只狗？！本伯爵三百年没受过这种气！", "(swish) Half the votes went to a dog?! I haven't been this insulted in three hundred years!"), t("女巫，票箱就在糖果碗旁边，你守了一晚上，看见谁了？", "Witch, the ballot box is right by your candy bowl. You've been there all night. Who did you see?")),
        s(t("我一直在照镜子！吸血鬼照不出来，所以照了很久！披风？当然是我自己的！", "I was at the mirror! I don't have a reflection, so it took a while! The cape? It's mine, of course!"), t("木乃伊，你的绷带里鼓鼓的，塞了什么？", "Mummy, what's that bulge in your bandages?")),
        s(t("闹鬼的小木屋？本伯爵怕……怕冷！这个大奖，还是给木乃伊吧！", "A haunted cabin? I'm afraid of... the cold! Give the prize to the mummy!"), t("女巫，你跟鬼比较熟，你去最合适，对不对？", "Witch, you're good with ghosts. You should be the one to go, right?")),
        s(t("我提名那只狗！它的披……它的南瓜是自己的！这一点，我很敬佩！", "I nominate the dog! At least its cape... its pumpkin is its own! I respect that!"), t("大家都摸摸口袋，谁身上还有没写的选票？", "Everyone check your pockets. Who's still got blank ballots?")),
      ),
      r(
        t("说话含含糊糊，像嘴里塞了棉花；绷带一松就喊「别看！」", "Mumble as if your mouth's full of cotton. When a bandage slips, yell “Don't look!”"),
        s(t("（含糊）唔唔……我说，票比人还多！我数了三遍！", "(muffled) Mmf... I said, there are more votes than people! I counted three times!"), t("吸血鬼，你跟每个人都合了影，是不是顺便拉票了？", "Vampire, you took photos with everybody. Were you campaigning?")),
        s(t("我一直站在角落里！这身绷带是我自己一圈一圈缠的！别看标签！别看！", "I've been standing in the corner! I wrapped this myself, every last inch! Don't look at the label! Don't look!"), t("女巫，糖果碗怎么越吃越满？你变出来的？", "Witch, how come that candy bowl keeps getting fuller? Is that magic?")),
        s(t("唔！我不去！我在黑屋子里躺了三千年，早就躺够了！让女巫去！", "Mmf! Not me! I spent three thousand years in a dark room! I've had enough! Send the witch!"), t("吸血鬼，你不是最喜欢天黑吗？怎么一直往门口退？", "Vampire, I thought you loved the dark. Why are you backing towards the door?")),
        s(t("我提名女巫！因为全场就一个女巫！不像有的人……跟别人撞衫了。", "I nominate the witch! There's only one witch here tonight! Some of us aren't... so lucky."), t("都把手举起来！写了那么多票，谁的手酸了？", "Hands up, everybody! After writing all those votes, whose hand is tired?")),
      ),
      r(
        t("尖声「嘿嘿嘿」地笑；谁一伸手拿糖，就拦住：「这颗还没熟！」", "Cackle at everything. If anyone reaches for the candy, stop them: “That one's not ripe yet!”"),
        s(t("嘿嘿嘿！我的水晶球说，有人往票箱里塞了东西！它还说……糖先别吃！", "Heh heh heh! My crystal ball says somebody stuffed that box! It also says... don't eat the candy!"), t("木乃伊，你全身都缠得好好的，怎么就右手的绷带松了？", "Mummy, you're wrapped head to toe. So why's the bandage loose on your writing hand?")),
        s(t("我一晚上没离开过糖果碗！……嗝！什么味道？薄荷味，怎么了？", "I haven't left this candy bowl all night! ...Burp! That smell? It's menthol. So what?"), t("吸血鬼，你这披风上，怎么挂着一个干洗店的牌子？", "Vampire, why is there a dry-cleaning tag on that cape?")),
        s(t("嘿嘿……闹、闹鬼？我是讲科学的女巫！这个奖，给吸血鬼！", "Heh heh... h-haunted? I'm a scientific witch! Give the prize to the vampire!"), t("木乃伊，三千年都睡过来了，睡一个周末，怕什么？", "Mummy, you've slept for three thousand years. What's one more weekend?")),
        s(t("我提名木乃伊！嘿嘿，又环保，又自带纸巾！", "I nominate the mummy! Heh heh, eco-friendly, and comes with its own tissues!"), t("我念个咒，塞票的人马上打喷嚏！三、二、一……是谁？", "One spell, and whoever stuffed the box will sneeze! Three, two, one... who was that?")),
      ),
    ],
    culprit: [
      t("一直夸那只狗：「你们不觉得吗？它是真的很努力。」", "Keep praising the dog: “Don't you think? It really put the work in.”"),
      t("空白选票在你的暗袋里：有人提「口袋」，你就夸别人的衣服。", "The blank ballots are in your hidden pocket. If anyone mentions pockets, compliment their costume."),
    ],
  },

  "family-mahjong-red-dragon": {
    roles: [
      r(
        t("开口先长叹一口气：「唉，今晚这手气！」", "Start with a huge sigh: “Ohh, my luck tonight!”"),
        s(t("唉，今晚这手气！输了一晚上，好不容易有人要和牌，牌还没了！", "Ohh, my luck tonight! I've lost all evening, and just when someone's about to win, a tile goes missing!"), t("表妹，洗牌的时候，你的袖子怎么老往牌上蹭？", "Cousin, when we were shuffling, why did your sleeve keep dragging across the tiles?")),
        s(t("我摸过三条、八万，还有东风！姨妈缺什么？她缺……我怎么会知道！", "I've had a three of bamboo, an eight, and an east wind! What does Auntie need? She needs... how would I know!"), t("邻居阿姨，你打的那张牌自己明明能用，为什么要打？", "Neighbour, you could have used that last tile yourself. Why did you throw it out?")),
        s(t("备用的？！唉，今晚这手气，连找到的那张都不算数！", "The spare?! Ohh, my luck tonight! Even the one we found doesn't count!"), t("表妹，你刚才怎么偷偷松了一口气？", "Cousin, was that a sigh of relief I just heard?")),
        s(t("她姨妈，我发誓！我要是藏了红中，下个月、下下个月，把把都输！", "Auntie, I swear! If I've got that tile, may I lose every single game till summer!"), t("都把袖子撸起来，撸到胳膊肘！谁慢，谁心虚！", "Sleeves up, everyone! All the way to the elbow! Whoever's slowest is guilty!")),
      ),
      r(
        t("装得什么都不懂，看见什么都拿起来问：「这个是什么呀？」", "Play completely clueless. Keep picking things up and asking: “What's this one for?”"),
        s(t("红中？红中长什么样呀？是那只小鸟，还是绿绿的那个？", "The red dragon? Which one's that? The little bird, or the green squiggly one?"), t("二叔，你老往姨妈那边看，你在看什么呀？", "Uncle, you keep looking over at Auntie's side. What are you looking at?")),
        s(t("我就摸了几张圆圆的！我又不会打！……这把我本来要碰碰和的。", "I only touched some of the round ones! I barely know how to play! ...I was one tile off all triplets, actually."), t("邻居阿姨，你怎么老喂牌给姨妈呀？她答应你什么了？", "Neighbour, why do you keep feeding Auntie tiles? What did she promise you?")),
        s(t("真的那张还没找到呀？姨妈一生气，会不会想起来……以前的事呀？", "So the real one's still missing? When Auntie gets mad, does she start remembering... other things?"), t("二叔，你手里捏着什么呀？打开给我看看，好不好？", "Uncle, what's that in your hand? Can I see?")),
        s(t("姨妈，真的不是我！我连两百……连两块钱的牌都不敢打！", "Auntie, it wasn't me, honest! I'd never bet two hund... two cents, even!"), t("我们都把手放到桌上，好不好？一、二……谁没放？", "Let's all put our hands on the table, okay? One, two... who didn't?")),
      ),
      r(
        t("客客气气，动不动就说「我就是来凑数的」；一提饺子，两眼放光", "Be terribly polite and keep saying “I'm only here to make up the table.” Light up at any mention of dumplings."),
        s(t("哎呀，我就是来凑数的！别急，慢慢找，饺子都还没下锅呢！", "Oh, I'm only here to make up the table! Take your time looking. The dumplings aren't even in the pot yet!"), t("二叔，你输了一晚上，是不是最不想让人家和牌？", "Uncle, you've been losing all night. Aren't you the one who'd least like to see somebody win?")),
        s(t("我摸什么打什么，全看缘分！我朝姨妈眨眼？那是面粉进了眼睛！", "I just play whatever comes! Winking at Auntie? I had flour in my eye!"), t("表妹，你说不会打，怎么洗牌比我还快？", "Cousin, you say you can't play. So why do you shuffle faster than I do?")),
        s(t("用备用的不行吗？让她和了吧！她一高兴，就肯教……就肯开饭了！", "Can't she just win with the spare? When she's happy, she'll teach... she'll feed us!"), t("二叔，你的茶杯怎么一直盖着？里面是茶吗？", "Uncle, why do you keep the lid on that teacup? Is it really tea in there?")),
        s(t("我就是来凑数的，我拿红中干什么？我又不能拿它包饺子！", "I'm only here to make up the table! What would I want with a red dragon? You can't fold a dumpling around it!"), t("说到底，今晚谁最怕姨妈赢？大家心里都有数吧？", "When you think about it, who's most afraid of Auntie winning tonight?")),
      ),
    ],
    culprit: [
      t("特别热心地帮大家找，就是不肯把右边的袖子撸起来。", "Help everyone search with great enthusiasm. Just never roll up your right sleeve."),
      t("有人提「旅行」或者「度假」，你的脸就马上垮下来。", "If anyone mentions a trip or a holiday, let your face fall for a second."),
    ],
  },

  "show-ktv-perfect-score": {
    roles: [
      r(
        t("抱着话筒不放，说一句就对着空气挥手：「谢谢，谢谢大家！」", "Never let go of the mic, and keep waving at an imaginary crowd: “Thank you! Thank you so much!”"),
        s(t("跑成那样也有一百分？！我唱了二十首，最高才九十八！", "A hundred, for that?! I've sung twenty songs tonight and never got past ninety-eight!"), t("包厢主人，你跟店员那么熟，跟这台机器也很熟吧？", "Host, you're friends with the staff. Are you friends with this machine too?")),
        s(t("我没碰过机器，我只碰话筒！清唱两句？今天……今天嗓子要留给下一首！", "I never touched the machine, only the mic! Sing without the music? I'm... saving my voice for the next one!"), t("安静的那位，你刚才蹲在机器旁边，干什么呢？", "Quiet one, you were crouching by that machine just now. What were you up to?")),
        s(t("现场唱？还直播？！这个机会……还是让给新人吧！谢谢，谢谢大家！", "Live? On camera? That's a job for... a newcomer! Thank you! Thank you so much!"), t("包厢主人，包厢是你订的，你去最合适！", "Host, you booked the room. You should do it!")),
        s(t("我唱一句：「今晚的灯，照着今晚的人——」……谁按的暂停？！", "Here's a line: “Tonight the lights are shining on to...” Hey, who hit pause?!"), t("我们一起唱一个音，谁的声音跟原唱一模一样，谁就有鬼！", "Let's all hold one note. Whoever sounds exactly like the record is up to something!")),
      ),
      r(
        t("跟谁都像老朋友，一直往别人手里塞水果：「来来来，吃水果！」", "Act like everyone's best friend and keep pushing fruit on people: “Come on, have some fruit!”"),
        s(t("来来来，吃水果！一百分多好啊，说明我订的这个包厢风水好！", "Come on, have some fruit! A hundred points! That just shows what a lucky room I booked!"), t("麦霸，你唱歌的时候，嘴巴怎么比声音慢半拍？", "Mic hog, why's your mouth always half a beat behind your voice?")),
        s(t("我一晚上都在招呼大家，哪有空碰机器！我唱两句：「祝你生……」不唱了！", "I've been looking after everyone! When would I touch it? Here, I'll sing: “Happy birth...” never mind!"), t("安静的那位，你说五音不全，脚怎么一直在打拍子？", "Quiet one, if you're tone-deaf, why's your foot always right on the beat?")),
        s(t("直播？不行不行！店员一看，就会认出我不是寿……不是歌手！", "On camera? No, no! The staff would see I'm not the birthday... not a real singer!"), t("麦霸，你天天说想当歌星，机会来了，你躲什么？", "Mic hog, you're always saying you want to be a star. Here's your chance. Why are you hiding?")),
        s(t("我唱一句：「西瓜甜，蜜瓜香，朋友来了坐中央——」献丑了！", "Here's mine: “Melon's sweet and friends are near, pull a chair up over here!” Thank you, thank you!"), t("打分机的遥控器不见了，谁坐着呢？都站起来看看！", "The remote's gone missing. Who's sitting on it? Everyone up!")),
      ),
      r(
        t("声音很轻，一直摆手说「我不会唱」，却忍不住跟着哼", "Speak softly and keep waving people off: “I can't sing.” But you can't stop humming along."),
        s(t("我五音不全，我就是来听的……不过那首歌，降一个调会更好。", "I'm tone-deaf. I only came to listen... although that song would sit better a key lower."), t("麦霸，你唱完二十首，嗓子怎么一点都没哑？", "Mic hog, twenty songs and your voice isn't even hoarse. How come?")),
        s(t("我没碰过！让我唱？（很小声）「啦——」……对不起，不小心唱准了。", "I haven't touched it! You want me to sing? (tiny voice) “Laaa...” Sorry. I hit it by accident."), t("包厢主人，今天真的是你生日吗？蛋糕呢？", "Host, is it really your birthday today? So where's the cake?")),
        s(t("明天就唱？那我得先开嗓四十分……我是说，先睡四十分钟！", "Sing tomorrow? I'd need forty minutes to warm up... to wake up! I mean wake up!"), t("包厢主人，你跟店里熟，去跟经理说，这个分不算！", "Host, you know everyone here. Go and tell the manager this score doesn't count!")),
        s(t("那我只唱一句：「其实我练了半年，就等今天——」……完了，说漏了。", "Fine, one line: “Six whole months I've practised for this...” Oh no. I said that out loud."), t("要不大家都闭上眼睛，动过机器的人，悄悄举个手？", "How about we all close our eyes, and whoever touched the machine quietly puts a hand up?")),
      ),
    ],
    culprit: [
      t("一直拍打分机：「这破机器，坏了吧！」就是不让别人碰它。", "Keep slapping the machine: “Stupid thing must be broken!” Just don't let anyone else touch it."),
      t("一有人说「关掉」或者「重来」，你就抢着开口唱歌。", "Whenever someone says “turn it off” or “start over”, burst into song."),
    ],
  },

  "love-secret-santa-letter": {
    roles: [
      r(
        t("热情得过头；一有人提「抽签」，就很僵地笑：「哈、哈、哈！」", "Be an over-the-top host. When anyone mentions the draw, laugh stiffly: “Ha... ha... ha!”"),
        s(t("哇，礼物里掉出一封信！「给这个房间里我最喜欢的人」……谁写的？！", "Ooh, a letter fell out! “To my favourite person in this room”... who wrote this?!"), t("迟到的朋友，你一进门脸就红红的，外面真有那么冷？", "Latecomer, your face was bright red when you walked in. Is it really that cold out?")),
        s(t("我送的是小台灯！抽签？哈、哈、哈！绝对公平，我闭着眼睛抽了……六次！", "I gave a little lamp! The draw? Ha... ha... ha! Totally fair! I closed my eyes and drew... six times!"), t("最会挑礼物的人，你包得这么漂亮，里面还夹了别的吗？", "Thoughtful one, your wrapping's gorgeous. Did you tuck anything else in there?")),
        s(t("「如果你正在大声念这封信，那真的很对不起。」……我为什么要大声念！", "“If someone is reading this out loud right now, I am so sorry.” ...Why did I read it out loud?!"), t("迟到的朋友，你怎么一直盯着地板看？", "Latecomer, why are you staring at the floor?")),
        s(t("我最喜欢的人就在这个屋子里，而且今年抽签的结果，我特别满意！", "My favourite person is in this room. And let's just say I'm very happy with how the draw turned out!"), t("写信的那位，明年还来不来？来的话，我给你留最好的座位！", "Whoever wrote it, will you come again next year? I'll save you the best seat!")),
      ),
      r(
        t("一直喘着气道歉；一有人看你的礼物，就说「我挑了很久的！」", "Keep panting and apologizing. If anyone looks at your gift: “I spent ages choosing it!”"),
        s(t("对不起对不起，我来晚了！情、情书？不是我的！我那份里只有蜡烛！", "Sorry, sorry, I'm late! A l-love letter? Not mine! There's only a candle in my gift!"), t("派对主人，怎么刚好是你捡起来的？你早知道里面有信？", "Host, funny how you were the one to pick it up. Did you know it was in there?")),
        s(t("我挑了很久的！卡片上写着去年？那是因为……我去年就开始挑了！", "I spent ages choosing it! The card says last year? That's because... I've been choosing since last year!"), t("最会挑礼物的人，你今年对谁特别用心？", "Thoughtful one, whose gift did you put the most heart into this year?")),
        s(t("太尴尬了……我现在出去，重新迟到一次，行不行？", "This is so awkward... can I go out and be late all over again?"), t("派对主人，你念得那么有感情，是不是提前背过？", "Host, you read that with a lot of feeling. Had you rehearsed it?")),
        s(t("我最喜欢的人，是每次都愿意等我的人。谢谢你没有先切蛋糕。", "My favourite person is the one who always waits for me. Thank you for not cutting the cake."), t("数三下，大家一起看向自己最喜欢的人？一、二……", "On three, let's all look at our favourite person. One, two...")),
      ),
      r(
        t("说话轻轻的，动不动就说「心意最重要」，一看到围巾就脸红", "Speak gently and keep saying “It's the thought that counts.” Get flustered at the sight of a scarf."),
        s(t("写得真好……我是说，字写得真好。情书嘛，心意最重要。", "It's beautifully written... the handwriting, I mean. With letters, it's the thought that counts."), t("派对主人，签都是你写的，谁抽到谁，你早就知道吧？", "Host, you wrote all the slips. You already knew who had who, didn't you?")),
        s(t("我送的是围巾，手工的，全世界只有一……两条。心意最重要。", "I gave a handmade scarf. There's only one in the wor... only two. It's the thought that counts."), t("迟到的朋友，你的卡片上，怎么写着别人的名字？", "Latecomer, why does your card have somebody else's name on it?")),
        s(t("别笑，写信的人很勇敢，现在一定……特别想钻到桌子底下。", "Don't laugh. Whoever wrote it was very brave. And right now they probably... want to crawl under the table."), t("迟到的朋友，这种信纸，便利店里是不是也有卖？", "Latecomer, don't they sell this kind of paper at the convenience store?")),
        s(t("我最喜欢的人，冬天老忘记戴围巾。以后不怕了，我多买了一条。", "My favourite person always forgets to wear a scarf in winter. Not anymore. I bought a spare."), t("写信的人不用承认，等一下来厨房帮我洗个杯子，好不好？", "You don't have to own up. Just come and help me wash a cup later. Okay?")),
      ),
    ],
    culprit: [
      t("特别认真地帮大家分析笔迹，可谁让你写几个字，你都不肯写。", "Analyse the handwriting for everyone, very seriously. Just never agree to write anything yourself."),
      t("想好信是写给谁的：每说一句话，就偷看 TA 一眼，再马上看别处。", "Decide who it's for. After every line, steal a look at them, then quickly look away."),
    ],
  },

  /* ---------------------------------------------------------------- alone on stage: the questions are for the audience, who may answer */

  "solo-birthday-call": {
    roles: [
      r(
        t("举着「手机」来回踱步，说两句就停下来，假装在听妈妈说话", "Pace with your phone to your ear. After every sentence or two, stop and “listen” to Mom."),
        s(t("妈！生日快乐！你猜我在哪儿？……在公司呀，还能在哪儿！", "Mom! Happy birthday! Guess where I am? ...At the office, where else!"), t("（捂住话筒，问大家）快，帮我想一个「很忙」的理由，谁有？", "(covers the phone, to everyone) Quick, I need a good excuse for being busy! Anyone?")),
        s(t("今年又回不去了……工作太忙。什么声音？没有啊，是……是同事的狗！", "I can't make it home again this year... work's crazy. What noise? Nothing! It's... a coworker's dog!"), t("（捂住话筒）你们上一次给妈妈打电话，是什么时候？", "(covers the phone) When did you lot last call your mom?")),
        s(t("爸出去倒垃圾了？！现在？！……没事没事！让他慢慢倒，慢慢走！", "Dad's taking the garbage out?! Now?! ...Nothing! Tell him to take his time! Walk slowly!"), t("（捂住话筒）快，谁帮我学一声电话铃？越像越好！", "(covers the phone) Quick, somebody do an office phone! Ring, ring! Make it a good one!")),
        s(t("妈，其实我特别想你。每年今天，我最想吃的，就是你煮的那碗面。", "Mom, I really do miss you. Every year on this day, all I want is a bowl of your birthday noodles."), t("我要挂了。大家跟我一起说一声「阿姨生日快乐」，好不好？", "I've got to go. Will you all say “Happy birthday!” to my mom with me? One, two, three!")),
      ),
    ],
    culprit: [
      t("压低声音说两次话，像怕被谁听见；再被「门铃声」吓一跳。", "Drop to a whisper twice, as if someone might hear you, and jump once at a “doorbell”."),
      t("为了打掩护，一说到工作就长长地叹气，让人以为你工作出了事。", "To throw everyone off, sigh whenever work comes up, so they think something's gone wrong at your job."),
    ],
  },

  "solo-museum-guide": {
    roles: [
      r(
        t("说话慢悠悠的，很有学问的样子，整个人一直挡在展柜前面", "Speak slowly and learnedly, and always keep yourself between the crowd and the glass case."),
        s(t("各位请跟我来，慢一点，不着急。这就是我们的镇馆之宝！", "This way, everyone. No rush. And here it is: the pride of our collection!"), t("第一次看见这只瓶子的，请举手！……太好了，都没见过。", "Hands up if you've never seen this vase before! ...Wonderful. Nobody has.")),
        s(t("它有一千……年的历史。打仗、地震、搬家，它一次都没碎过！一次都没有。", "It's a thousand... years old. Wars, earthquakes, house moves, and it has never been broken! Not once."), t("那位朋友，请往后退一步。再退一步。……您觉得它看着新吗？", "You there, one step back, please. And another. ...Would you say it looks new?")),
        s(t("专家？今天就来？！太好了……真是太好了。可是它今天有点感冒！", "An expert? Today?! Wonderful... how wonderful. But the vase has a bit of a cold today!"), t("还有谁想提问？什么都可以问，问我，别问瓶子！", "Any more questions? Ask anything you like! Ask me. Not the vase!")),
        s(t("今天的讲解到此结束。出口在左边，礼品店在右边，瓶子……哪儿也不去！", "That concludes our tour. Exit on the left, gift shop on the right, and the vase... isn't going anywhere!"), t("礼品店里也有这只瓶子，十九块九，一模一样！谁想带一个回家？", "Our gift shop sells this very vase. $19.90, and you can't tell them apart! Who'd like one?")),
      ),
    ],
    culprit: [
      t("一说到「一千年」就停一下；谁往前一步，你就张开手拦住。", "Pause every time you say “a thousand years”. If anyone leans in, throw your arms out."),
      t("为了打掩护，多看几眼门口和摄像头，让人以为你在踩点。", "To throw everyone off, keep glancing at the exits and the cameras, as if you're planning a robbery."),
    ],
  },

  "solo-palace-audition": {
    roles: [
      r(
        t("迈小碎步，低着头说话，一被问急了，就扯自己的袖子", "Take tiny steps, keep your eyes down, and tug at your sleeve when the questions get hard."),
        s(t("民女叩见太后，叩见皇上。民女名叫……（看一眼手心）婉清。对，婉清。", "Greetings, Your Majesties. My name is... (checks palm)... Rosalind. Yes. Rosalind."), t("太后，您刚才是在叫民女吗？您再叫一声，民女这回一定答应！", "Your Majesty, were you calling me? Call me again. I'll answer this time, I promise!")),
        s(t("民女献唱一句：「小河流水弯又弯——」（破音）……民女还是画画吧！", "I shall sing: “Little river, round the be...” (voice cracks) Perhaps a painting instead!"), t("（在空中画两笔）各位猜，民女画的是什么？猜什么，就是什么！", "(paints in the air) Can you guess what I've painted? Whatever you say, that's what it is!")),
        s(t("姐、姐姐？民女没有……民女有一个很远很远的，远房姐姐！", "M-my sister? I don't have a... I have a distant sister! Extremely distant!"), t("能不能先让她在外面喝口茶？各位嬷嬷还想问民女什么？", "Could she wait outside with a cup of tea? Ladies, what else would you like to ask me?")),
        s(t("请太后一定留下民女！……不，还是放民女回家吧，民女睡觉打呼噜！", "Please choose me, Your Majesty! ...No, actually, send me home. I snore!"), t("留，还是不留？请各位一起说，民女数三下！", "Keep me, or send me home? Everybody together, on three!")),
      ),
    ],
    culprit: [
      t("有人叫你的名字，你愣一下才答应；两次说漏嘴：「我姐……我是说我」。", "When someone says your name, wait a beat before you answer. Twice, let slip: “My sister... I mean, I”."),
      t("为了打掩护，故意表演砸一次，让大家以为你不想被选上。", "To throw everyone off, fluff something on purpose, so they think you're hoping to be sent home."),
    ],
  },

  "solo-livestream-shampoo": {
    roles: [
      r(
        t("语速飞快，句句都喊「家人们」；一说到头发，就很慢很慢地甩一下头", "Talk at lightning speed and call everyone “family”. Whenever you mention hair, toss yours very, very slowly."),
        s(t("家人们晚上好！看看我这头发，又黑又亮又……稳！全靠这一瓶！", "Good evening, family! Look at this hair! Thick, glossy, and very... secure! All thanks to this one bottle!"), t("最近掉头发的家人，在弹幕里打个「一」！别不好意思！", "Anyone out there losing hair? Type a one in the chat! Don't be shy!")),
        s(t("只要三天！第一天冒头，第二天发芽，第三天……就可以浇水了！", "Just three days! Day one, it peeks out. Day two, it sprouts. Day three, you can water it!"), t("这位家人问「主播怎么一直不低头」……下一个问题！还有谁？", "Somebody asks, “Why do you never look down?” ...Next question! Who's next?")),
        s(t("电、电风扇？家人们，今天太冷了！我要是感冒了，谁给你们送福利？", "A f-fan? Family, it's freezing today! If I catch a cold, who's going to bring you these deals?"), t("想看飘逸的，我自己来：呼——！大家觉得，够不够飘？", "You want flowing hair? I'll do the wind myself: whoosh! How's that?")),
        s(t("不要三百九，也不要一百九！家人们，三、二、一，上链接！", "Not three ninety! Not even one ninety! Family, three, two, one, the link is live!"), t("抢到的喊「抢到了」！没抢到的，摸摸自己的头顶！", "If you got one, shout “Got it!” If you didn't, give the top of your head a pat!")),
      ),
    ],
    culprit: [
      t("偷偷摸两次头顶，看头发还在不在原位；有人提帽子，赶紧换话题。", "Twice, sneak a hand up to check your hair's still in place. If anyone mentions a hat, change the subject."),
      t("为了打掩护，一直说「这是我舅舅亲手调的配方」，让人以为是作坊货。", "To throw everyone off, keep saying “My uncle mixed this himself”, so they think it's made in somebody's garage."),
    ],
  },

  "solo-restaurant-proposal": {
    roles: [
      r(
        t("紧张得有点结巴，说两句就在裤子上擦擦手心", "Stammer a little, and keep wiping your palms on your trousers."),
        s(t("（敲杯子）不、不好意思，打扰大家一分钟！先把嘴里的咽下去！", "(taps glass) S-sorry, everyone! One minute! Please finish your mouthful first!"), t("后面那桌的朋友，能不能帮我把灯调浪漫一点？", "Table at the back, could you make the lights a bit more romantic for me?")),
        s(t("我们是在洗衣店认识的。你拿错了我的袜子，我、我就跟了你三条街！", "We met at a laundromat. You walked off with one of my socks, and I f-followed you for three blocks!"), t("在座的各位，还有谁是因为一只袜子，找到真爱的？", "Has anyone else here found true love because of a sock?")),
        s(t("（单膝跪下）这枚戒指……珠宝店？他们是打来祝、祝福我们的！", "(down on one knee) This ring... the jewellery shop? They're just calling to c-congratulate us!"), t("大家说，好不好看？看看就行，千万别碰！", "Everyone, isn't it beautiful? Just look. Please don't touch!")),
        s(t("我不会说漂亮话。我只想以后每一天，都帮你找另一只袜子。", "I'm no good at speeches. I just want to spend every day helping you find the other sock."), t("你愿意吗？……大家帮帮我，一起问：「你愿意吗？」", "Will you marry me? ...Everybody, help me out here: “Will you?”")),
      ),
    ],
    culprit: [
      t("紧张地看两次戒指有没有磕坏，再说一句：「我们先戴一晚试试。」", "Twice, check nervously that the ring isn't scratched. Then say: “Let's just... try it on for tonight.”"),
      t("为了打掩护，说到「我们的未来」停很久，让人以为你是来分手的。", "To throw everyone off, pause for ages at “our future”, so they think you've come to break up."),
    ],
  },
};
