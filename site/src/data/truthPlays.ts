/**
 * 真心话大冒险, 串场: the words of 戏精大赏's short pieces for a dare (data/truthGuests.ts, `PLAYS`: their titles and sets). Loaded by whoever
 * plays one, and nobody else (games/guest/ActBit.tsx).
 *
 * How they are written:
 *  - eight or nine lines, half a minute, and the last ones turn it over: at `turn` the music does too;
 *  - whoever the bottle picked is 0; the one the card names is 1, and has lines only where the title says `two`;
 *  - what to do comes in brackets before the words, never said aloud; some of it is heard (party/drama/directions.ts), and a line can bring a
 *    sound of its own (data/dramaFoley.ts has them all);
 *  - nobody is a he or a she: anyone may play anyone. The English is as easy as the cards' (truthDare.ts), and says what the Chinese says;
 *  - mild pieces have nobody touch anybody, and nothing here laughs at how somebody looks.
 */
import type { T } from "../i18n";
import type { Dress } from "./dramaSets";
import { PK_STYLES } from "./dramaKit";
import type { Heat } from "./truthDare";

export type PlayRole = { name: T; dress?: Dress };
export type PlayLine = { by: 0 | 1; say: T; /** one of the site's recorded sounds, as the words begin */ fx?: string; /** how to say it, where that is the whole game (演技 PK) */ how?: { name: T; tip: T } };
export type PlayScript = { roles: PlayRole[]; /** the music, and what it turns into at line `turn` */ tune: [string, string]; turn: number; lines: PlayLine[] };

type Line = readonly [by: 0 | 1, zh: string, en: string, fx?: string];
const role = (zh: string, en: string, dress?: Dress): PlayRole => ({ name: { zh, en }, ...(dress ? { dress } : {}) });
const script = (roles: PlayRole[], tune: [string, string], turn: number, lines: readonly Line[]): PlayScript => ({ roles, tune, turn, lines: lines.map(([by, zh, en, fx]) => ({ by, say: { zh, en }, ...(fx ? { fx } : {}) })) });

const SCRIPTS: Record<string, PlayScript> = {
  /* ---------- 温和 ---------- */
  dumpling: script([role("追出来的人", "The one who ran after", "office worker"), role("要走的人", "The one leaving", "ex")], ["melodrama", "mischief"], 5, [
    [0, "（在雨里大喊）你别走！今天必须把话说清楚！", "(shouting in the rain) Don't go! You have to tell me the truth!", "thunder"],
    [1, "（背对着 TA）还有什么好说的？你都看见了。", "(with your back to them) What is there to say? You saw everything."],
    [0, "（捂住胸口）我看见你的筷子，夹走了最后一个饺子……", "(hand on your heart) I saw you do it. I saw you take the last dumpling...", "heartbeat"],
    [1, "（猛地转身）没错！是我吃的！可我每嚼一口，心里想的都是你！", "(turning around fast) Yes! I ate it! But with every bite, I was thinking of you!", "dundun"],
    [0, "（后退三步）想着我？那你为什么不给我留一半！", "(three steps back) Thinking of me? Then why didn't you leave me half?", "steps"],
    [1, "（低下头）因为是韭菜馅的。我怕你吃了，就没人敢靠近你了。", "(looking down) Because it was full of garlic. I was afraid nobody would ever stand next to you again.", "badum"],
    [0, "（眼泪要掉下来了）所以你现在离我这么远，是因为……", "(almost crying) So that's why you're standing so far away from me..."],
    [1, "（捂住嘴，点点头）对不起。我还蘸了蒜。", "(covering your mouth, nodding) I'm sorry. I ate it with extra garlic.", "sadtrombone"],
  ]),
  mom: script([role("妈妈", "Mom", "mom"), role("晚归的孩子", "The one coming home late", "young man")], ["suspense", "mischief"], 5, [
    [0, "（坐在黑暗里，突然开灯）回来啦？现在几点了？", "(sitting in the dark, then turning on the light) You're home. What time is it?", "switch"],
    [1, "（踮着脚，僵住）呃……还早，才九点。", "(on your toes, not moving) Um... it's early. It's only nine."],
    [0, "（慢慢站起来）九点。哪一天的九点？", "(standing up slowly) Nine. Nine on which day?", "clockchime"],
    [1, "（往后退）我手机没电了！真的！", "(stepping back) My phone died! Really!"],
    [0, "（举起手机）没电了？那十分钟前，是谁给我点的赞？", "(holding up your phone) It died? Then who liked my photo ten minutes ago?", "ding"],
    [1, "（擦汗）那是……它临死前最后的心意。", "(wiping your forehead) That was... its last wish.", "badum"],
    [0, "（凑近闻一闻）你身上怎么有火锅味？", "(smelling the air) Why do you smell like hot pot?", "sniff"],
    [1, "（双手递上一个袋子）给您打包了一份，还热着呢。", "(holding out a bag with both hands) I brought you some. It's still warm.", "rustle"],
    [0, "（接过来，脸色一变）……蘸料呢？", "(taking it, then your face changes) ...Where is the sauce?", "dundun"],
  ]),
  wild: script([role("解说员", "The narrator", "host"), role("野生动物", "The wild animal")], ["camping", "action"], 3, [
    [0, "（压低声音）天黑了。在客厅深处，我们发现了一只罕见的动物。", "(very quietly) Night has come. Deep in the living room, we have found a very rare animal.", "owl"],
    [0, "（指着 TA）它还没有发现我们。它正在做它最擅长的事：发呆。", "(pointing at them) It hasn't seen us yet. It is doing what it does best: nothing.", "cricket"],
    [0, "这种动物一天要睡十个小时。醒着的时候，它只会说一句话：「我好累」。", "This animal sleeps ten hours a day. When it is awake, it only says one thing: “I'm so tired.”", "yawn"],
    [0, "（突然紧张）等等！它闻到了吃的！", "(suddenly excited) Wait! It smells food!", "sniff"],
    [0, "（越说越快）它站起来了！它向冰箱走去！五米！三米！一米！", "(faster and faster) It's standing up! It's walking to the fridge! Five metres! Three! One!", "run"],
    [0, "（叹气）冰箱是空的。大自然，就是这么残酷。", "(sighing) The fridge is empty. Nature can be so cruel.", "fridge"],
    [0, "（温柔地）它慢慢走回沙发，假装什么都没有发生。", "(softly) Slowly, it walks back to the sofa, as if nothing happened."],
    [0, "（看向大家）它今天也努力活下来了。请给它一点掌声。", "(to everyone) It has survived another day. Please clap for it.", "applause"],
  ]),
  sell: script([role("主播", "The seller", "host"), role("商品", "The product")], ["showtime", "mischief"], 3, [
    [0, "（拍手）家人们！今晚最后一件！全世界就这一个，卖完就没了！", "(clapping your hands) Hello, everybody! This is the last one tonight! There is only one in the whole world!", "clap"],
    [0, "（围着 TA 走一圈）看看这个品质！纯天然！出厂到现在，一次都没修过！", "(walking around them) Look at this! One hundred percent natural! It has never been repaired!", "shimmer"],
    [0, "会吃饭，会睡觉，会说「随便」，功能特别齐全！", "It eats! It sleeps! It says “I don't mind, you choose!” It can do everything!", "dings"],
    [0, "（严肃）有人问了：主播，它有没有缺点？", "(serious) Now, somebody is asking: is there anything wrong with it?", "awkward"],
    [0, "（小声）有。早上十一点以前，千万别跟它说话。", "(quietly) Yes. Never talk to it before eleven in the morning.", "cough"],
    [0, "（大声）原价九百九十九！今天不要九百，也不要九十九！", "(loudly) The normal price is nine hundred and ninety-nine! Tonight it's not nine hundred! It's not even ninety-nine!", "drumroll"],
    [0, "（喊出来）九块九！再送一双袜子！", "(shouting) Nine ninety-nine! And you get free socks!", "airhorn"],
    [0, "（贴近镜头）售出以后，不退不换。家人们想清楚。谁要？", "(close to the camera) You can't return it. So think carefully, everybody. Who wants it?", "register"],
  ]),
  statue: script([role("讲解员", "The guide", "host"), role("展品", "The statue", "mummy")], ["quirky", "suspense"], 4, [
    [0, "（压低声音）各位请跟我来，前面就是我们的镇馆之宝。", "(quietly) This way, please. Here it is: the greatest treasure in our museum.", "steps"],
    [0, "（指着 TA）这件作品叫《等下班的人》，出土的时候就是这个姿势。", "(pointing) It is called “Person Waiting to Go Home From Work.” They found it just like this.", "shimmer"],
    [0, "专家研究了三年，还是不知道它在想什么。", "Experts have studied it for three years. They still don't know what it is thinking."],
    [0, "（突然转头）那位客人！请不要喂它！", "(turning around suddenly) Excuse me! Please don't feed it!", "glasstap"],
    [0, "（神秘地）传说，只要对它说一句话，它的眼睛就会动。", "(like it's a secret) They say that if you tell it the right words, its eyes will move.", "chimes"],
    [0, "（凑近，小声）……发工资了。", "(leaning in, very quietly) ...It's payday.", "coins"],
    [0, "（盯着它看三秒）动了！刚才动了！大家都看见了吧？", "(look at it for three seconds) It moved! It just moved! Did you all see that?", "gasps"],
    [0, "（整理衣服）好了，今天的参观到此结束，请从礼品店离开。", "(fixing your clothes) Thank you. The way out is through the gift shop.", "register"],
  ]),
  /* ---------- 辣 ---------- */
  boss: script([role("霸总", "The boss", "boss"), role("秘书", "The secretary")], ["romance", "mischief"], 8, [
    [0, "（看着窗外，背对着 TA）你的辞职信，我看了。", "(looking out of the window, not at them) I read your letter. You want to quit."],
    [1, "（站得笔直）那请您签字吧，老板。", "(standing very straight) Yes, boss. Please sign it.", "pencil"],
    [0, "（转身，撕掉一张纸）我不同意。", "(turning around, tearing up a piece of paper) My answer is no.", "paperrip"],
    [1, "（叹气）那是您的午餐菜单。", "(sighing) That was your lunch menu."],
    [0, "（一步一步走近）公司三千个人，只有你敢这么跟我说话。", "(coming closer, step by step) Three thousand people work here. Only you talk to me like that.", "steps"],
    [1, "（一步不退）因为只有我知道，您怕打雷。", "(not moving back) Because only I know that you're afraid of thunder.", "thunderfar"],
    [0, "（低声，靠得很近）说吧。我要怎么做，你才肯留下？", "(in a low voice, very close) Tell me. What do I have to do to make you stay?", "heartbeat"],
    [1, "（帮 TA 理一理领子）涨工资，不加班，还有，今晚陪我吃饭。", "(fixing their collar) More money. No more late nights. And have dinner with me tonight."],
    [0, "（愣住，声音发抖）……前两条，我得回去问我妈。", "(frozen, voice shaking) ...I have to ask my mom about the first two.", "badum"],
  ]),
  train: script([role("一直偷看的人", "The one who keeps looking", "young man"), role("被看的人", "The one being looked at", "young woman")], ["tender", "romance"], 5, [
    [1, "（头也不抬）你已经看了我五站了。", "(not looking up) You've been looking at me for five stops.", "trainchime"],
    [0, "（慌张）没有！我在看你后面的广告。", "(nervous) No, I haven't! I was reading the ad behind you."],
    [1, "（回头看一眼）后面是窗户。", "(looking back) That's a window.", "awkward"],
    [0, "（深呼吸）好吧。其实我三站以前就该下车了。", "(taking a deep breath) OK. My stop was three stops ago."],
    [1, "（终于抬头，看着 TA 的眼睛）那你为什么不下？", "(finally looking up, into their eyes) Then why didn't you get off?", "heartbeat"],
    [0, "（往前一步）我怕一下车，就再也见不到你了。", "(one step closer) I was afraid I would never see you again."],
    [1, "（忍住笑）这句话，你练了几站？", "(trying not to smile) How many stops did you practise that for?"],
    [0, "（伸出五根手指）五站。", "(holding up five fingers) Five."],
    [1, "（伸出手）走吧，下一站陪我下车。", "(holding out your hand) Come on. Get off with me at the next one.", "trainchime"],
  ]),
  wedding: script([role("前任", "The ex", "ex"), role("今天结婚的人", "The one getting married", "bride")], ["melodrama", "mischief"], 6, [
    [0, "（慢慢走过来）恭喜你啊。你今天……真好看。", "(walking over slowly) Congratulations. You look... beautiful today."],
    [1, "（笑容僵住）你怎么来了？我没请你。", "(your smile freezes) What are you doing here? I didn't invite you.", "gasp"],
    [0, "（低下头）我来拿回我的充电器。", "(looking down) I came to get my phone charger back."],
    [1, "（压低声音）三年了，你就为了一根充电器？", "(quietly) It's been three years. You came for a charger?"],
    [0, "（看着 TA 的眼睛）不止。有一句话，我一直想问你。", "(looking into their eyes) Not only that. There's something I've always wanted to ask you.", "heartbeat"],
    [1, "（眼眶红了）……你问吧。", "(eyes getting red) ...Ask me."],
    [0, "（凑到 TA 耳边）Wi-Fi 密码，改了吗？", "(close to their ear) Did you ever change the Wi-Fi password?", "badum"],
    [1, "（眼泪掉下来）没有。还是你的生日。", "(a tear falls) No. It's still your birthday."],
  ]),
  hairpin: script([role("贵妃", "The Emperor's wife", "queen"), role("侍卫", "The guard", "imperial guard")], ["palacenight", "mischief"], 5, [
    [0, "（用扇子挡着脸）本宫的簪子丢了，你帮本宫找找。", "(hiding behind your fan) I have lost my hairpin. Help me find it."],
    [1, "（跪下，低着头）娘娘，簪子……就在您头上。", "(on one knee, head down) Your Highness, the hairpin... is in your hair."],
    [0, "（慢慢走近）是吗？那你抬起头，好好看看。", "(coming closer) Is it? Then look up. Take a good look.", "jewel"],
    [1, "（不敢抬头）臣不敢。看一眼，要掉脑袋的。", "(not looking up) I can't. One look, and I lose my head.", "sword"],
    [0, "（用扇子抬起 TA 的下巴）皇上在忙。这里只有月亮看得见。", "(lifting their chin with your fan) The Emperor is busy. Only the moon can see us.", "heartbeat"],
    [1, "（看向远处）娘娘……月亮旁边站着的那位，就是皇上。", "(looking far away) Your Highness... the person standing next to the moon... is the Emperor.", "gong"],
    [0, "（立刻站直，大声）大胆！本宫让你找簪子，你在看哪里！", "(standing up straight, very loud) How dare you! I told you to find my hairpin! Where are you looking?", "gasps"],
    [1, "（更大声）找到了！娘娘！在您头上！", "(even louder) I found it, Your Highness! It's in your hair!", "chimes"],
  ]),
  weather: script([role("气象主播", "The weather host", "host"), role("今晚的高温区", "Tonight's hot spot")], ["news", "jazz"], 2, [
    [0, "（微笑，看镜头）观众朋友们晚上好，现在播送今晚的体温预报。", "(smiling at the camera) Good evening, everyone. Here is tonight's temperature forecast.", "newsjingle"],
    [0, "（指着 TA）受暧昧气流影响，对面的人脸上正在升温。", "(pointing at them) A warm, flirty wind is blowing. The face across from me is getting hotter.", "gust"],
    [0, "（走近，仔细看）耳朵附近有点发红，预计很快就会扩散到脖子。", "(coming closer to look) The ears are a little red. Soon, it will reach the neck."],
    [0, "（看着 TA 的眼睛）湿度百分之九十。请大家不要和 TA 对视太久。", "(looking into their eyes) Humidity is at ninety percent. Please don't look into these eyes for too long.", "heartbeat"],
    [0, "（压低声音）今晚十二点以后，局部地区可能有人靠近。", "(in a low voice) After midnight, somebody may move closer in some areas.", "thunderfar"],
    [0, "建议大家随身带一颗薄荷糖，以备不时之需。", "We suggest that you carry a mint with you. Just in case.", "ding"],
    [0, "（对 TA 眨一下眼）这条预报准不准，就看你了。", "(winking at them) Will this forecast be right? That's up to you.", "shimmer"],
  ]),
  hotel: script([role("员工", "The employee", "office worker"), role("上司", "The manager", "boss")], ["jazz", "corporate"], 7, [
    [0, "（放下行李）前台说，只剩一间房了。", "(putting down the bags) The front desk says there's only one room left.", "deskbell"],
    [1, "（很平静）没事，一间就一间。", "(calm) That's OK. One room is fine."],
    [0, "（咽口水）……也只有一张床。", "(swallowing) ...With only one bed."],
    [1, "（停了一下）床有多大？", "(after a moment) How big is the bed?", "awkward"],
    [0, "（用手比，越比越小）大概……这么大。", "(showing with your hands, smaller and smaller) About... this big.", "deflate"],
    [1, "（慢慢走近）你睡觉打呼噜吗？", "(coming closer) Do you snore?", "snore"],
    [0, "（站得笔直）我可以一晚上睁着眼睛，一动不动。", "(standing very straight) I can lie there all night with my eyes open and not move.", "heartbeat"],
    [1, "（拿过房卡，凑到 TA 耳边）谁说要让你睡了？明天的 PPT 还没做。", "(taking the key card, close to their ear) Who said you're going to sleep? We haven't finished the slides for tomorrow.", "typing"],
    [0, "（眼神空了）……行李，我自己拿。", "(your eyes go empty) ...I'll get the bags.", "sadtrombone"],
  ]),
  /* ---------- 特辣 ---------- */
  blackout: script([role("怕黑的人", "The one who's scared", "young woman"), role("邻居", "The neighbour", "young man")], ["spooky", "mischief"], 7, [
    [0, "（小声）有人吗……？好像停电了。", "(very quietly) Hello...? Is anybody there? The lights went out.", "powerdown"],
    [1, "（站到 TA 身后）别怕，我就在你后面。", "(standing right behind them) Don't be scared. I'm right behind you.", "creak"],
    [0, "（不敢动）你什么时候靠这么近的？", "(not moving) When did you get so close?", "heartbeat"],
    [1, "（贴着 TA 的耳朵）从你问「有人吗」的时候。", "(right at their ear) When you said “hello.”"],
    [0, "（声音发抖）你的手……在我腰上。", "(voice shaking) Your hand... is on my waist."],
    [1, "（把两只手举到 TA 面前）我的手，都在这里。", "(holding both hands up in front of them) Both my hands are right here.", "dundun"],
    [0, "（尖叫，一把抱住 TA）那我腰上的是谁！", "(screaming, holding on to them) Then who is on my waist?!"],
    [1, "（看了一眼，叹气）……是你自己的包。", "(having a look, sighing) ...It's your own bag.", "badum"],
    [0, "（没松手）哦。那再抱一会儿，压压惊。", "(not letting go) Oh. Then let's stay like this for a while.", "powerup"],
  ]),
  vampire: script([role("吸血鬼", "The vampire", "vampire"), role("迷路的人", "The lost traveller", "photographer")], ["spooky", "mischief"], 6, [
    [0, "（从背后慢慢靠近）这么晚了，怎么一个人来我的城堡？", "(coming closer from behind) It's so late. Why did you come to my castle all alone?", "owl"],
    [1, "（不敢回头）我的车坏了，手机也没信号。", "(not turning around) My car broke down. And my phone doesn't work.", "thunder"],
    [0, "（撩开 TA 脖子边的头发）真可怜。你的脖子……真好看。", "(moving the hair away from their neck) Poor thing. What a... beautiful neck.", "creak"],
    [1, "（歪过头，露出脖子）谢谢。你的牙也挺白的。", "(tilting your head to show your neck) Thank you. Your teeth are very white.", "jewel"],
    [0, "（凑到 TA 脖子上，停住）三百年了，没有人闻起来这么香。", "(leaning in to their neck, then stopping) In three hundred years, nobody has smelled this good.", "heartbeat"],
    [1, "（闭上眼睛）那你还在等什么？", "(closing your eyes) Then what are you waiting for?"],
    [0, "（深吸一口气，打了个喷嚏）……你晚饭吃的什么？", "(a deep breath, then a big sneeze) ...What did you have for dinner?", "sneeze"],
    [1, "（睁开一只眼睛）蒜蓉生蚝。", "(opening one eye) Garlic oysters.", "badum"],
    [0, "（退得远远的）……你走吧。车，我帮你修。", "(moving far away) ...Please leave. I'll fix your car.", "bat"],
  ]),
  kissing: script([role("主演", "The star", "singer"), role("搭档", "The co-star", "singer")], ["romance", "suspense"], 5, [
    [0, "（清嗓子）导演说，这场吻戏要一次拍好。", "(clearing your throat) The director wants this kissing scene in one take."],
    [1, "（往前一步）那先练练。你的脸往哪边歪？", "(one step closer) Then let's practise. Which way does your face go?"],
    [0, "（慢慢歪头）这边。不对，你也往这边，就撞上了。", "(tilting your head slowly) This way. No, wait. If you go that way too, we'll crash.", "boing"],
    [1, "（扶住 TA 的下巴）别动。我来找角度。", "(holding their chin) Don't move. Let me find the angle.", "heartbeat"],
    [0, "（脸靠到最近，停住）……然后呢？", "(as close as you can get, then stop) ...And then?"],
    [1, "（看着 TA 的嘴唇）然后就这样，等导演喊「卡」。", "(looking at their lips) Then we stay like this until the director says “cut.”", "heartbeat"],
    [0, "（一动不动）导演人呢？", "(not moving at all) Where is the director?"],
    [1, "（也不动）买奶茶去了。", "(not moving either) Getting bubble tea.", "straw"],
    [0, "（看着 TA，慢慢数到十）……谁先躲开，谁就是真的心动了。", "(look at them and slowly count to ten) ...Whoever moves away first is really in love.", "camera"],
  ]),
  coach: script([role("教练", "The coach", "coach"), role("新会员", "The new member", "young woman")], ["jazz", "gym"], 8, [
    [0, "（绕着 TA 走一圈）第一次来？别紧张，放松，都交给我。", "(walking around them) First time here? Relax. Leave it all to me.", "steps"],
    [1, "（站直）教练，我主要该练哪里？", "(standing up straight) Coach, what do I need to work on?"],
    [0, "（双手扶住 TA 的腰）这里，太紧了。来，深呼吸。", "(both hands on their waist) Right here. It's too tight. Take a deep breath.", "blow"],
    [1, "（吸气）……教练，你的手好热。", "(breathing in) ...Coach, your hands are so warm.", "heartbeat"],
    [0, "（站到 TA 背后，带着 TA 往下蹲）跟着我，慢一点，一……二……", "(standing right behind them and going down together) Follow me. Slowly. One... two..."],
    [1, "（腿发抖）我的腿……没力气了。", "(legs shaking) My legs... can't take any more."],
    [0, "（在 TA 耳边）坚持住。这才刚热身。", "(at their ear) Stay with me. This is only the warm-up.", "heartbeat"],
    [1, "（回头看着 TA）那正式的……怎么收费？", "(looking back at them) So... how much is the real lesson?"],
    [0, "（马上松手，掏出手机）年卡八折！今天办，还送一条毛巾！", "(letting go at once and taking out your phone) Twenty percent off for one year! Join today and get a free towel!", "register"],
  ]),
  pool: script([role("三号嘉宾", "Contestant Three", "young man"), role("六号嘉宾", "Contestant Six", "young woman")], ["romance", "mischief"], 6, [
    [0, "（坐到 TA 旁边，肩膀贴着肩膀）镜头都关了，可以说真话了。", "(sitting down next to them, shoulders touching) The cameras are off. Now we can tell the truth.", "powerdown"],
    [1, "（看着水面）那你先说。这七天，你最想亲谁？", "(looking at the water) You first. In these seven days, who did you most want to kiss?", "waterdrop"],
    [0, "（转过头，看着 TA 的嘴唇）那个人现在离我……十厘米。", "(turning, looking at their lips) That person is now... ten centimetres away from me.", "heartbeat"],
    [1, "（又靠近一点）现在呢？", "(moving a little closer) And now?"],
    [0, "（声音发抖）……五厘米。", "(voice shaking) ...Five centimetres."],
    [1, "（在 TA 耳边）那你还在等什么？等广告吗？", "(at their ear) So what are you waiting for? A commercial break?"],
    [0, "（捧住 TA 的脸，停三秒）……你的麦克风，还开着。", "(hold their face, for three seconds) ...Your microphone is still on.", "feedback"],
    [1, "（对着领口，大声）大家晚安！明天见！", "(loudly, into your collar) Good night, everyone! See you tomorrow!", "laughs"],
  ]),
  library: script([role("写信的人", "The one who wrote it", "teacher"), role("看书的人", "The reader", "young woman")], ["tender", "mischief"], 6, [
    [0, "（凑到 TA 耳边）嘘，图书馆里不能大声说话。", "(close to their ear) Shh. We have to be quiet in the library."],
    [0, "我在你的书里夹了一张纸条，你一直没发现。", "I put a note in your book. You never found it.", "page"],
    [0, "上面写着：你看了一下午的书，我看了一下午的你。", "It says: you looked at your book all afternoon, and I looked at you.", "paper"],
    [0, "（声音更轻）我喜欢你翻页之前，先舔一下手指。", "(even softer) I like how you lick your finger before you turn a page.", "heartbeat"],
    [0, "（停一下，在 TA 耳边吹一口气）你的耳朵红了。", "(wait, then blow softly on their ear) Your ears are getting red.", "blow"],
    [0, "今晚关门以后，我在最后一排书架后面等你。", "Tonight, after we close, I'll wait for you behind the last shelf.", "clockchime"],
    [0, "（用最轻的声音）还有，你的书过期了，一天两毛五。", "(as softly as you can) One more thing. Your book is late. That's twenty-five cents a day.", "stamp"],
  ]),
};

/** What is said three ways, or by two people each in their own: plain at a mild table, flirty at the others. */
const PLAIN: T[] = [
  { zh: "外面下雨了。", en: "It's raining outside." },
  { zh: "谁拿了我的手机？", en: "Who took my phone?" },
  { zh: "我们回家吧。", en: "Let's go home." },
  { zh: "这是我的座位。", en: "This is my seat." },
  { zh: "你吃饭了吗？", en: "Have you eaten yet?" },
  { zh: "最后一块蛋糕是我的。", en: "The last piece of cake is mine." },
  { zh: "我找到钥匙了。", en: "I found the keys." },
  { zh: "明天要早起。", en: "We have to get up early tomorrow." },
];
const FLIRTY: T[] = [
  { zh: "你今晚有空吗？", en: "Are you free tonight?" },
  { zh: "过来，坐这儿。", en: "Come here. Sit next to me." },
  { zh: "我想你了。", en: "I missed you." },
  { zh: "你身上好香。", en: "You smell so good." },
  { zh: "门没锁。", en: "The door isn't locked." },
  { zh: "别让他们知道。", en: "Don't tell the others." },
  { zh: "你再靠近一点。", en: "Come a little closer." },
  { zh: "外面好冷，抱一下。", en: "It's cold outside. Hold me." },
];

/** A piece's words. `seed`: the same on every screen that shows it; two of the pieces are dealt from it (同一句台词, each time another line and other ways to say it). */
export function scriptOf(id: string, heat: Heat, seed: number): PlayScript | undefined {
  if (id !== "faces" && id !== "duel") return SCRIPTS[id];
  let n = seed >>> 0 || 1;
  const pick = (k: number) => {
    n = (Math.imul(n, 48271) >>> 0) % 2147483647 || 1;
    return n % k;
  };
  const lines = heat === 1 ? PLAIN : FLIRTY;
  const say = lines[pick(lines.length)];
  const ways = PK_STYLES.filter((x) => (heat === 1 ? x.level === "all" : true));
  const how = Array.from({ length: id === "duel" ? 2 : 3 }, () => ways.splice(pick(ways.length), 1)[0]);
  return {
    roles: id === "duel" ? [role("一号选手", "Actor 1", "singer"), role("二号选手", "Actor 2", "singer")] : [role("大明星", "The star", "singer")],
    tune: ["game", "showtime"],
    turn: how.length,
    lines: how.map((x, i) => ({ by: id === "duel" ? (i as 0 | 1) : 0, say, how: { name: x.s, tip: x.how }, fx: i ? "applause" : "drumroll" })),
  };
}
export const SCRIPT_IDS = [...Object.keys(SCRIPTS), "faces", "duel"];
