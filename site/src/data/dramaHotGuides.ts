import type { T } from "../i18n";
import type { RoleGuide, SceneGuide } from "./dramaGuide";

/**
 * 戏精大赏 · how to act the 辣 scenes of Dec 2 (`dramaHot.ts`), written the same way as the rest
 * (`dramaGuide.ts`): four steps everyone reads, and for each role in order, how to come across and a
 * line to open with.
 */

const t = (zh: string, en: string): T => ({ zh, en });
const r = (play: T, first: T): RoleGuide => ({ play, first });

export const HOT_GUIDES: Record<string, SceneGuide> = {
  /* ---------------------------------------------------------------- two actors */
  "love-hotel-welcome-back": {
    beats: [
      t("前台一句「欢迎回来」，两个人同时愣住，互相看了一眼。", "“Welcome back” lands, and the two of you freeze and look at each other."),
      t("轮流解释上周在哪里，对方追问一个细节。", "Take turns saying where you were last week; the other one presses for a detail."),
      t("反转以后，抢着解释那只拖鞋。", "After the twist, race to explain the slipper."),
      t("最后各说一句，让观众相信你是清白的。", "To finish, one line each to convince the audience you're innocent."),
    ],
    roles: [
      r(t("笑得很僵，一直说「这酒店装修都差不多」。", "Stiff smile; keeps saying “all hotels look the same”."), t("「上周？我上周在公司加班啊。」", "“Last week? I was working late last week.”")),
      r(t("手机举着拍个不停，一听到「上周」，手停了。", "Filming everything on your phone, until “last week” stops your hand."), t("「老公，她说的是你吧？」", "“Honey... she means you, right?”")),
    ],
  },
  "family-paternity-at-the-party": {
    beats: [
      t("快递员送来信封，两个人同时伸手去接。", "The courier holds out the envelope, and you both reach for it."),
      t("轮流说自己最近在忙什么，对方追问一个细节。", "Take turns saying what you've been up to lately; the other presses for a detail."),
      t("反转以后，一起解释狗是怎么回事。", "After the twist, explain the dog together."),
      t("最后举杯，各说一句祝福宝宝的话。", "To finish, raise a glass and each say a line for the baby."),
    ],
    roles: [
      r(t("抱着宝宝不撒手，说话越来越快，笑得很用力。", "Won't put the baby down, talks faster and faster, laughs too hard."), t("「哈哈，奶奶真会开玩笑，这有什么好鉴定的！」", "“Ha! Grandma's such a joker. What's there to test?”")),
      r(t("一直摸口袋里的红包，眼睛总往宝宝妈妈那边看。", "Keeps touching the red envelope in your pocket; your eyes drift to the baby's mum."), t("「兄弟，信封给我，我帮你收着。」", "“Here, mate, give me that. I'll hold on to it for you.”")),
    ],
  },
  "office-shared-screen-babe": {
    beats: [
      t("消息弹出来，两个人同时去抢鼠标。", "The message pops up, and you both lunge for the mouse."),
      t("当着全公司，轮流说这台电脑登的是谁的账号。", "In front of the whole company, take turns explaining whose account is logged in."),
      t("反转以后，看着门口，赶紧统一口径。", "After the twist, watch the door and get your story straight, fast."),
      t("最后各对全公司说一句话，证明不是你。", "To finish, one line each to the whole company to prove it isn't you."),
    ],
    roles: [
      r(t("强装镇定，越讲越快，一直说「我们继续看下一页」。", "Forced calm, talking faster and faster, repeating “let's move to the next slide”."), t("「这个……是系统通知，我们继续。」", "“That's... a system notification. Moving on.”")),
      r(t("死死按着电脑，脸一阵红一阵白。", "Pressing down on the laptop, going red, then white."), t("「电脑是我的，可账号不是我的！」", "“It's my laptop, but that's not my account!”")),
    ],
  },

  /* ---------------------------------------------------------------- three actors */
  "love-knock-on-the-brides-door": {
    beats: [
      t("一大早，三个人在新娘门口碰头，伴娘转述昨晚的敲门声。", "First thing in the morning, the three of you meet outside the bride's door, and the maid of honour tells everyone about the knock."),
      t("每人说自己半夜在哪里，别人追问一个细节。", "Each says where they were at midnight; the others press for a detail."),
      t("反转以后，大家开始互相推谁去唱歌。", "After the twist, everyone tries to push someone else into singing."),
      t("最后每人隔着门对新娘说一句话。", "To finish, each of you says one line to the bride through the door."),
    ],
    roles: [
      r(t("宿醉，戴着墨镜，说话有气无力。", "Hungover, sunglasses on, barely able to talk."), t("「我十一点就睡了，真的，睡得特别死。」", "“I was asleep by eleven. Out cold. I swear.”")),
      r(t("一直摸口袋，说话前先清嗓子。", "Keeps patting your pockets; clears your throat before every sentence."), t("「戒指？戒指在啊，在……在一个安全的地方。」", "“The rings? The rings are fine. They're in... a safe place.”")),
      r(t("顶着面膜，眼睛哭肿了，什么都要插一句。", "Face mask still on, eyes puffy from crying, butting into everything."), t("「我整晚都在敷面膜，你们看我的脸就知道！」", "“I was doing face masks all night! Just look at my skin!”")),
    ],
  },
  "show-villa-two-kisses": {
    beats: [
      t("导演放出模糊的监控截图，三个人都凑上去看。", "The director shows a blurry still from the camera, and all three of you lean in."),
      t("每人说自己昨晚十点和十一点在哪里，别人追问一个细节。", "Each says where they were at ten and at eleven; the others press for a detail."),
      t("反转以后，三个人发现自己可能都被甩了。", "After the twist, all three realise you may have just been dumped."),
      t("最后每人对着镜头说一段心动独白。", "To finish, each gives the camera one last confessional."),
    ],
    roles: [
      r(t("对着镜头笑得很标准，一被问就看导演。", "Perfect camera smile; glance at the director whenever you're asked something."), t("「我整晚都在房间里，我的心意大家都知道。」", "“I was in my room all night. Everyone knows how I feel.”")),
      r(t("一直撩头发，说话慢悠悠，带点挑衅。", "Keeps flicking your hair; slow, a little provocative."), t("「我进来得晚，可是我从来不输。」", "“I got here late. But I never lose.”")),
      r(t("给每个人递纸巾，眼睛却一直盯着导演的耳麦。", "Hands everyone tissues, but keeps watching the director's earpiece."), t("「大家别吵，先抱一下好不好？」", "“Hey, no fighting. Group hug first?”")),
    ],
  },
  "palace-left-handed-consort": {
    beats: [
      t("皇上（观众）问话，三个人跪成一排。", "His Majesty (the audience) questions you, and the three of you kneel in a row."),
      t("每人说昨晚自己在做什么，再用左手和右手各倒一次茶给皇上看。", "Each says what they were doing last night, then pours tea once left-handed and once right-handed for His Majesty."),
      t("反转以后，三个人都想把孩子的事往自己这边揽，或者往外推。", "After the twist, everyone either claims the baby news or pushes it away."),
      t("最后每人磕个头，说一句保命的话。", "To finish, each kowtows and says one line to save their neck."),
    ],
    roles: [
      r(t("端着架子，右手举得特别高，左手藏在袖子里。", "Haughty, right hand held high, left hand hidden in your sleeve."), t("「本宫用右手，用了二十年了。」", "“I have used my right hand for twenty years.”")),
      r(t("低着头，学贵妃的声音学得太像，自己吓一跳。", "Head down; your impression of the consort is so good it startles you."), t("「奴婢……奴婢一直守在门外。」", "“This servant... was outside the door all night.”")),
      r(t("捧着册子，翻得飞快，一问就说「奴才记性不好」。", "Clutching the record book, flipping pages fast; whenever asked, “my memory is poor”."), t("「回皇上，册子上写得清清楚楚。」", "“Your Majesty, it's all written down here.”")),
    ],
  },

  /* ---------------------------------------------------------------- four actors */
  "family-will-last-page": {
    beats: [
      t("律师念完最后一页，全家同时站了起来。", "The lawyer reads the last page, and the whole family stands up at once."),
      t("每人说昨晚自己在不在老爷子的书房，别人追问一个细节。", "Each says whether they went near the old man's study last night; the others press for a detail."),
      t("反转以后，大家重新算一遍谁能分到钱。", "After the twist, everyone recalculates who might still get a cut."),
      t("最后每人对保姆说一句话，争取她的好感。", "To finish, each says one line to the nanny to win her over."),
    ],
    roles: [
      r(t("拍桌子，嗓门最大，一直说「公司是我做起来的」。", "Pounding the table, loudest in the room: “I built that company!”"), t("「不可能！爸绝对不会这么写！」", "“Impossible! Dad would never write that!”")),
      r(t("戴着墨镜，说话夹着英文，一直看手机。", "Sunglasses on, sprinkling in foreign words, glued to your phone."), t("「我刚下飞机，你们别看我。」", "“I just got off the plane. Don't look at me.”")),
      r(t("哭得很好看，一边哭一边把桌上的小摆件往包里塞。", "Crying beautifully, while slipping little ornaments off the table into your bag."), t("「他走得那么突然，我什么都没想过要……」", "“He left us so suddenly. I never thought about money...”")),
      r(t("站得笔直，什么都知道，就是什么都不说。", "Standing ramrod straight; knows everything, says nothing."), t("「老爷子的书房，这个家只有我有钥匙。」", "“Only I have a key to the master's study.”")),
    ],
  },
  "love-two-boyfriends-one-birthday": {
    beats: [
      t("两个男人捧着花进门，所有人看向寿星。", "Two men walk in with flowers, and everyone turns to the birthday girl."),
      t("每人说自己和这两个男人什么关系，别人追问一个细节。", "Each explains how they know these two men; the others press for a detail."),
      t("反转以后，大家一起研究那张网图到底是谁传的。", "After the twist, everyone works out who's been using that stock photo."),
      t("最后切蛋糕，每人许一个愿，说出来。", "To finish, cut the cake: each makes a wish, out loud."),
    ],
    roles: [
      r(t("笑着打圆场，两只手各拿一束花，谁的都不放。", "Laughing it off, a bouquet in each hand; you won't let go of either."), t("「我们只是聊得来！聊得来懂吗！」", "“We just talk! We're just people who TALK!”")),
      r(t("手里攥着请柬名单，越问越心虚。", "Clutching the guest list, sweating more with every question."), t("「请柬我是发了，可我没写他俩的名字啊！」", "“I sent the invites, but I didn't put their names on them!”")),
      r(t("抱着胳膊在一边看戏，一提到手机就转移话题。", "Arms folded, enjoying the show, until anyone mentions phones."), t("「我就是个合租的，别算上我。」", "“I just rent the spare room. Leave me out of it.”")),
      r(t("端着蛋糕不放，一直想找机会切。", "Won't put the cake down; keeps looking for a chance to cut it."), t("「蛋糕是我买的，先吃蛋糕好不好？」", "“I brought cake. Can we just have cake first?”")),
    ],
  },
  "office-raffle-hotel-receipt": {
    beats: [
      t("老板举起发票念出「市场部」，四个人同时低头。", "The boss holds up the receipt and reads “Marketing”. All four of you look at the floor."),
      t("每人说上周五晚上在哪里，别人追问一个细节。", "Each says where they were last Friday night; the others press for a detail."),
      t("反转以后，大家看着老板，不知道该同情谁。", "After the twist, everyone looks at the boss, unsure who to feel sorry for."),
      t("最后每人举杯，对老板说一句年会祝词。", "To finish, each raises a glass and gives the boss a holiday toast."),
    ],
    roles: [
      r(t("一直松领带，眼睛往老婆那桌瞟。", "Keeps loosening your tie; your eyes drift to your wife's table."), t("「上周五？上周五我在开会啊，很重要的会。」", "“Last Friday? I was in a meeting. A very important meeting.”")),
      r(t("笑得最甜，谁说话都点头，说到学校就卡壳。", "Sweetest smile in the room, nodding at everyone, stumbling when school comes up."), t("「我才来三个月，我连酒店在哪都不知道！」", "“I've been here three months! I don't even know where that hotel is!”")),
      r(t("推推眼镜，什么发票都记得，就是不记得自己的。", "Pushing up your glasses; you remember every receipt except your own."), t("「这张发票，我没见过。真的没见过。」", "“I have never seen that receipt. Never.”")),
      r(t("黑眼圈很重，一提到酒吧就咳嗽。", "Dark circles under your eyes; you cough whenever someone says “bar”."), t("「我周五在家改稿，改到天亮！」", "“I was home Friday, redoing designs till sunrise!”")),
    ],
  },

  /* ---------------------------------------------------------------- five or six actors */
  "family-two-lost-heiresses": {
    beats: [
      t("两个女孩同时站起来，全场的人看向富豪一家。", "Two women stand at once, and the room turns to the tycoon's family."),
      t("每人说二十年前那天下午自己在哪里，别人追问一个细节。", "Each says where they were that afternoon twenty years ago; the others press for a detail."),
      t("反转以后，大家开始猜：真的那个，到底在哪儿？", "After the twist, everyone starts guessing: so where's the real one?"),
      t("最后每人对着镜头说一句「给女儿的话」。", "To finish, each says a line to the camera “for the daughter”."),
    ],
    roles: [
      r(t("哭得很投入，两个女孩都想抱一下。", "Weeping freely; you want to hug both of them."), t("「女儿！不管你是哪个，爸爸都爱你！」", "“My girl! Whichever one you are, Daddy loves you!”")),
      r(t("攥着一串佛珠，越听越紧张，捻得越快。", "Clutching prayer beads, twisting them faster the more nervous you get."), t("「我求了二十年的签，签上没说会来两个啊。」", "“Twenty years of prayers, and none of them said there'd be two.”")),
      r(t("背挺得很直，一提到「商场」就擦汗。", "Back straight as a rod; you mop your brow whenever someone says “the mall”."), t("「那天，我只离开了五分钟。」", "“That day, I only stepped away for five minutes.”")),
      r(t("嘴上祝贺，手里一直在算账。", "Congratulating everyone while doing sums on your phone."), t("「恭喜大哥！那个……股份怎么分？」", "“Congratulations, brother! So... about the shares?”")),
      r(t("翻着小本子，时不时偷看富豪夫人。", "Flipping through your notebook, stealing glances at the tycoon's wife."), t("「二十年前那天的事，我本子上都记着。」", "“I wrote down everything about that day. It's all in here.”")),
      r(t("拿着流程单，一直想把话筒抢回来。", "Clutching the run sheet, trying to get the mic back."), t("「我们先按流程走，下一项是……合影！」", "“Let's stick to the schedule. Next up is... photos!”")),
    ],
  },
  "love-who-objected": {
    beats: [
      t("「我反对」喊完，所有人回头，又转回来看新郎新娘。", "“I object!” rings out. Everyone turns round, then back to the couple."),
      t("每人说刚才那一刻自己在做什么，别人追问一个细节。", "Each says what they were doing at that moment; the others press for a detail."),
      t("反转以后，大家开始检查每个人的手。", "After the twist, everybody starts checking everybody's hands."),
      t("最后每人说一句：这婚到底还结不结。", "To finish, each says one line: is this wedding still happening?"),
    ],
    roles: [
      r(t("手一直抖，额头冒汗，说话卡壳。", "Hands shaking, sweating, tripping over your words."), t("「刚、刚才是谁？我们继续，继续！」", "“Wh-who was that? Let's carry on. Carry on!”")),
      r(t("捧花攥得很紧，笑得很灿烂，眼睛往门口看。", "Gripping the bouquet, smiling radiantly, eyes on the exit."), t("「今天是我这辈子最幸福的一天！真的！」", "“This is the happiest day of my life! It really is!”")),
      r(t("哭个不停，每句话都带着哭腔。", "Crying non-stop; every line comes out as a sob."), t("「我就是太感动了，不是我喊的！」", "“I'm just so emotional! It wasn't me!”")),
      r(t("坐得笔直，冷笑，一句话能噎死人。", "Bolt upright, cold smile; one sentence from you can end a conversation."), t("「反对？我早就反对了，只是没出声。」", "“Object? I've objected all along. Just quietly.”")),
      r(t("坐在后排，手插口袋，一提钱就来劲。", "Back row, hands in your pockets, perking up whenever money comes up."), t("「我就是陪朋友来的，朋友上厕所去了。」", "“I came with a friend. My friend's in the washroom.”")),
      r(t("扛着摄像机到处拍，谁说话就怼到谁脸上。", "Camera on your shoulder, shoving it in the face of whoever's talking."), t("「别动！这个表情太好了！」", "“Hold it! That face is perfect!”")),
    ],
  },
  "show-the-top-tipper": {
    beats: [
      t("一百万的礼物刷屏，所有人盯着主播的手机。", "A million coins flood the screen, and everyone stares at the streamer's phone."),
      t("每人说刚才那几分钟自己在干什么、手机在哪，别人追问一个细节。", "Each says what they were doing and where their phone was; the others press for a detail."),
      t("反转以后，大家看自己左边的人。", "After the twist, everyone looks at the person on their left."),
      t("最后一起对着直播间，每人说一句话澄清。", "To finish, everyone faces the stream and says one line to clear their name."),
    ],
    roles: [
      r(t("对着镜头一直保持甜笑，镜头一偏就翻白眼。", "Sweet smile for the camera, eye-roll the moment it looks away."), t("「谢谢大哥！但我真的不认识你哦！」", "“Thank you so much! But I really don't know you, okay?”")),
      r(t("端着水杯缩在镜头外，被点名就躲。", "Lurking off camera with a glass of water; you duck when anyone says your name."), t("「我、我就是递水的，别拍我。」", "“I-I just bring the water. Don't film me.”")),
      r(t("拿着计算器，看到一百万眼睛都亮了。", "Calculator in hand; your eyes light up at a million."), t("「先别慌，一百万是好事，我们先分一下。」", "“Don't panic. A million is good news. Let's divide it up first.”")),
      r(t("抱着三部手机，手指飞快，一问就说「在调设备」。", "Holding three phones, thumbs flying; when asked, “just adjusting the gear”."), t("「数据是正常的，绝对正常。」", "“The numbers are normal. Totally normal.”")),
      r(t("拎着保温盒，对谁都热情，夸女儿夸个不停。", "Carrying a lunch box, warm to everyone, never stops praising your daughter."), t("「我女儿这么漂亮，有人喜欢正常嘛！」", "“My daughter's gorgeous. Of course someone likes her!”")),
    ],
  },

  /* ---------------------------------------------------------------- one actor */
  "solo-paternity-results": {
    beats: [
      t("拆开信封，先说自己从来没怀疑过。", "Open the envelope and start by saying you never had a doubt."),
      t("一句一句念报告，中间做牌上的小动作。", "Read the report line by line, slipping in the moves on your card."),
      t("反转以后，接住奶奶的话。", "After the twist, answer Grandma."),
      t("最后举杯，说一句「我们永远是一家人」。", "To finish, raise a glass: “We'll always be a family.”"),
    ],
    roles: [r(t("故作轻松，念得很慢，眼镜推了一次又一次。", "Breezy on the surface, reading slowly, pushing your glasses up again and again."), t("「好，我念了啊，大家别紧张。」", "“Okay, I'm reading it now. Nobody panic.”"))],
  },
  "solo-bachelorette-speech": {
    beats: [
      t("举杯站起来，说你和新娘认识二十年了。", "Raise your glass and say you've known the bride for twenty years."),
      t("讲一件你们的往事，再讲讲新郎，中间做牌上的小动作。", "Tell one story about the two of you, then talk about the groom, slipping in the moves on your card."),
      t("反转以后，接住新郎的这通电话。", "After the twist, deal with the groom's message."),
      t("最后带大家干杯，说一句给新娘的祝福。", "To finish, lead the toast with one wish for the bride."),
    ],
    roles: [r(t("笑得很大声，说到新郎时会突然停住半秒。", "Laughing loudly, but stopping for half a second every time you mention the groom."), t("「来来来，为我们的新娘干杯！」", "“Okay, everyone! To our gorgeous bride!”"))],
  },
  "solo-splitting-the-assets": {
    beats: [
      t("站起来，说自己已经彻底放下了。", "Stand up and say you're completely over it."),
      t("一件一件分东西，中间做牌上的小动作。", "Go through the things one by one, slipping in the moves on your card."),
      t("反转以后，接住律师的话。", "After the twist, answer the lawyer."),
      t("最后说一句给前任的话，体面地说。", "To finish, one line to your ex. Make it dignified."),
    ],
    roles: [r(t("故作潇洒，说话很快，说到小东西就慢下来。", "Breezy and fast, slowing down whenever a little thing comes up."), t("「好，我们速战速决，分清楚就走。」", "“Right. Let's be quick about it. Split it and go.”"))],
  },
  "solo-ceo-surprise-wedding": {
    beats: [
      t("走上台，冷着脸宣布你昨天结婚了。", "Walk to the front, stone-faced, and announce you got married yesterday."),
      t("讲讲你们是怎么认识的，中间做牌上的小动作。", "Tell everyone how you met, slipping in the moves on your card."),
      t("反转以后，接住秘书的话。", "After the twist, answer your assistant."),
      t("最后对全公司说一句「今天加班取消」，或者别的什么。", "To finish, tell the whole company “no overtime tonight”, or something else."),
    ],
    roles: [r(t("面无表情，双手插兜，说到「夫人」两个字会不自觉地笑。", "Expressionless, hands in your pockets, until the word “wife” makes you smile despite yourself."), t("「我只说一次：我结婚了。」", "“I'll say this once. I'm married.”"))],
  },
};
