import type { T } from "../i18n";

/**
 * Where a longer Chinese word falls into parts, for writing it big on two lines: "珍珠奶茶" is kept here
 * as "珍珠｜奶茶". The words themselves never carry the mark.
 */
export const MARKED = new Map<string, string>();
const s = (zh: string, en: string): T => {
  const plain = zh.replaceAll("｜", "");
  if (plain !== zh) MARKED.set(plain, zh);
  return { zh: plain, en };
};

/** A forehead note: what it says, plus other ways people might name it when they guess. */
export type Note = { t: T; alias?: string[] };
const n = (zh: string, en: string, ...alias: string[]): Note => ({ t: s(zh, en), alias });

/** Notes for the online forehead game when a player lets the deck choose. */
export const NOTES: Note[] = [
  n("孙悟空", "Sun Wukong", "悟空", "美猴王", "齐天大圣", "monkey king", "wukong"),
  n("猪八戒", "Zhu Bajie", "八戒", "pigsy"),
  n("哪吒", "Nezha", "nezha", "ne zha"),
  n("嫦娥", "Chang'e", "change", "chang e", "moon goddess"),
  n("哈利·｜波特", "Harry Potter", "哈利波特", "harry"),
  n("皮卡丘", "Pikachu"),
  n("米老鼠", "Mickey Mouse", "米奇", "mickey"),
  n("蜘蛛侠", "Spider-Man", "spiderman", "spider man"),
  n("超人", "Superman"),
  n("蝙蝠侠", "Batman"),
  n("钢铁侠", "Iron Man", "ironman"),
  n("白雪｜公主", "Snow White"),
  n("灰姑娘", "Cinderella", "辛德瑞拉"),
  n("美人鱼", "Mermaid", "小美人鱼", "little mermaid", "ariel"),
  n("圣诞｜老人", "Santa Claus", "santa", "father christmas"),
  n("福尔｜摩斯", "Sherlock Holmes", "sherlock"),
  n("匹诺曹", "Pinocchio", "木偶奇遇记"),
  n("小猪｜佩奇", "Peppa Pig", "佩奇", "peppa"),
  n("海绵｜宝宝", "SpongeBob", "spongebob squarepants", "sponge bob"),
  n("哆啦A梦", "Doraemon", "机器猫", "叮当猫", "多啦a梦"),
  n("蜡笔｜小新", "Crayon Shin-chan", "小新", "shinchan", "shin chan"),
  n("加菲猫", "Garfield"),
  n("史努比", "Snoopy"),
  n("马里奥", "Mario", "马力欧", "super mario", "超级马里奥"),
  n("艾莎", "Elsa", "爱莎", "冰雪女王"),
  n("小熊｜维尼", "Winnie the Pooh", "维尼", "pooh", "winnie"),
  n("唐老鸭", "Donald Duck", "donald"),
  n("美国｜队长", "Captain America"),
  n("绿巨人", "The Hulk", "hulk", "浩克"),
  n("柯南", "Detective Conan", "名侦探柯南", "conan", "江户川柯南"),
  n("奥特曼", "Ultraman"),
  n("葫芦娃", "Calabash Brothers", "calabash brother", "calabash kid"),
  n("关羽", "Guan Yu", "关公", "关二爷"),
  n("诸葛亮", "Zhuge Liang", "孔明", "zhuge"),
  n("秦始皇", "Qin Shi Huang", "嬴政", "first emperor"),
  n("武则天", "Wu Zetian", "empress wu"),
  n("李白", "Li Bai", "li po"),
  n("孔子", "Confucius", "孔夫子"),
  n("爱因｜斯坦", "Albert Einstein", "einstein"),
  n("拿破仑", "Napoleon", "napoleon bonaparte"),
  n("莎士｜比亚", "Shakespeare", "william shakespeare"),
  n("蒙娜｜丽莎", "Mona Lisa"),
  n("达·芬奇", "Leonardo da Vinci", "达芬奇", "da vinci", "leonardo"),
  n("牛顿", "Isaac Newton", "newton"),
  n("贝多芬", "Beethoven"),
  n("梵高", "Van Gogh", "vincent van gogh"),
  n("埃及｜艳后", "Cleopatra", "克娄巴特拉"),
  n("成吉｜思汗", "Genghis Khan"),
  n("熊猫", "Panda", "大熊猫", "giant panda"),
  n("长颈鹿", "Giraffe"),
  n("企鹅", "Penguin"),
  n("袋鼠", "Kangaroo"),
  n("恐龙", "Dinosaur", "霸王龙", "t rex"),
  n("章鱼", "Octopus"),
  n("考拉", "Koala", "树袋熊"),
  n("树懒", "Sloth"),
  n("独角兽", "Unicorn"),
  n("龙", "Dragon", "中国龙"),
  n("吸血鬼", "Vampire", "德古拉", "dracula"),
  n("机器人", "Robot"),
  n("外星人", "Alien"),
  n("僵尸", "Zombie", "丧尸"),
  n("忍者", "Ninja"),
  n("海盗", "Pirate"),
  n("宇航员", "Astronaut", "航天员"),
  n("魔术师", "Magician"),
  n("厨师", "Chef", "cook"),
  n("医生", "Doctor"),
  n("消防员", "Firefighter", "fireman"),
  n("榴莲", "Durian"),
  n("珍珠｜奶茶", "Bubble Tea", "奶茶", "boba", "bubble milk tea"),
  n("火锅", "Hot Pot", "hotpot"),
  n("饺子", "Dumplings", "dumpling"),
  n("披萨", "Pizza", "比萨"),
  n("寿司", "Sushi"),
  n("自由｜女神像", "Statue of Liberty", "自由女神"),
  n("埃菲尔｜铁塔", "Eiffel Tower", "巴黎铁塔"),
  n("长城", "The Great Wall", "万里长城", "great wall"),
  n("金字塔", "Pyramids", "pyramid"),
  n("泰坦｜尼克号", "Titanic"),
  n("月亮", "The Moon", "moon", "月球"),
];

/** Which shelf of the deck picker a deck is on. */
export type DeckGroup = "classic" | "party" | "world" | /** written on this phone (party/postit/own.ts) */ "own";
export type HeadsDeck = {
  id: string;
  name: T;
  group: DeckGroup;
  words: T[];
  /** not for family mode (store.tsx `family`) */
  adult?: boolean;
  /** a holiday's deck: the days it stands at the front of the shelf ("12-01" to "12-31", Vancouver's date) */
  season?: [string, string];
};

/** Words family mode leaves out of the decks it does show: drinks, and shows children don't watch. */
const GROWN_UP = new Set([
  "啤酒", "红酒", "喝醉了", "清酒", "居酒屋", "烧酒", "炸鸡配啤酒", "鱿鱼游戏", "寄生虫", "香槟", "干邑", "红磨坊",
  "龙舌兰", "玛格丽特", "莫吉托", "冰酒", "干杯", "教父", "权力的游戏", "被裁员", "开香槟", "宿醉",
]);
/** A deck's words for this table. */
export const wordsOf = (deck: HeadsDeck, family: boolean) => (family && deck.group !== "own" ? deck.words.filter((w) => !GROWN_UP.has(w.zh)) : deck.words);

/** Is a holiday's deck in season? `day` is "MM-DD" (New Year's Eve goes on into January). */
export function inSeason(deck: HeadsDeck, day: string) {
  if (!deck.season) return false;
  const [from, to] = deck.season;
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

/** The decks this table can play, the holiday's own first while it lasts. */
export function decksFor(family: boolean, day: string): HeadsDeck[] {
  const open = HEADS_DECKS.filter((d) => !(family && d.adult));
  return [...open.filter((d) => inSeason(d, day)), ...open.filter((d) => !inSeason(d, day))];
}

/**
 * The one-phone forehead game: hold it up, the others give clues. The first three words of each
 * deck are its sample on the picker. Every word works as a clue in either language: a mixed table
 * reads the word in theirs, the other one under it.
 */
export const HEADS_DECKS: HeadsDeck[] = [
  {
    id: "animals",
    group: "classic",
    name: s("动物", "Animals"),
    words: [
      s("猫", "Cat"), s("狗", "Dog"), s("大象", "Elephant"), s("长颈鹿", "Giraffe"), s("企鹅", "Penguin"), s("袋鼠", "Kangaroo"),
      s("猴子", "Monkey"), s("熊猫", "Panda"), s("狮子", "Lion"), s("老虎", "Tiger"), s("蛇", "Snake"), s("青蛙", "Frog"),
      s("鸭子", "Duck"), s("兔子", "Rabbit"), s("猪", "Pig"), s("鸡", "Chicken"), s("马", "Horse"), s("奶牛", "Cow"),
      s("绵羊", "Sheep"), s("鲨鱼", "Shark"), s("海豚", "Dolphin"), s("章鱼", "Octopus"), s("螃蟹", "Crab"), s("乌龟", "Turtle"),
      s("蝴蝶", "Butterfly"), s("蜜蜂", "Bee"), s("蚊子", "Mosquito"), s("蜘蛛", "Spider"), s("猫头鹰", "Owl"), s("鹦鹉", "Parrot"),
      s("孔雀", "Peacock"), s("火烈鸟", "Flamingo"), s("骆驼", "Camel"), s("斑马", "Zebra"), s("河马", "Hippo"), s("犀牛", "Rhino"),
      s("松鼠", "Squirrel"), s("刺猬", "Hedgehog"), s("树懒", "Sloth"), s("考拉", "Koala"), s("狐狸", "Fox"), s("狼", "Wolf"),
      s("恐龙", "Dinosaur"), s("海狸", "Beaver"), s("驼鹿", "Moose"),
    ],
  },
  {
    id: "food",
    group: "classic",
    name: s("吃的喝的", "Food & Drink"),
    words: [
      s("火锅", "Hot pot"), s("饺子", "Dumplings"), s("包子", "Steamed bun"), s("面条", "Noodles"), s("寿司", "Sushi"), s("披萨", "Pizza"),
      s("汉堡", "Burger"), s("薯条", "Fries"), s("炸鸡", "Fried chicken"), s("北京｜烤鸭", "Peking duck"), s("小笼包", "Soup dumplings"), s("煎饼｜果子", "Jianbing"),
      s("臭豆腐", "Stinky tofu"), s("榴莲", "Durian"), s("西瓜", "Watermelon"), s("香蕉", "Banana"), s("菠萝", "Pineapple"), s("柠檬", "Lemon"),
      s("珍珠｜奶茶", "Bubble tea"), s("咖啡", "Coffee"), s("啤酒", "Beer"), s("红酒", "Red wine"), s("可乐", "Cola"), s("冰淇淋", "Ice cream"),
      s("巧克力", "Chocolate"), s("生日｜蛋糕", "Birthday cake"), s("爆米花", "Popcorn"), s("月饼", "Mooncake"), s("粽子", "Zongzi"), s("汤圆", "Tangyuan"),
      s("方便面", "Instant noodles"), s("烤串", "Skewers"), s("牛排", "Steak"), s("三明治", "Sandwich"), s("热狗", "Hot dog"), s("甜甜圈", "Donut"),
      s("煎蛋", "Fried egg"), s("辣椒", "Chili pepper"), s("大蒜", "Garlic"), s("枫糖浆", "Maple syrup"), s("肉汁｜奶酪｜薯条", "Poutine"),
    ],
  },
  {
    id: "act",
    group: "classic",
    name: s("动作表演", "Act It Out"),
    words: [
      s("刷牙", "Brushing teeth"), s("开车", "Driving"), s("游泳", "Swimming"), s("打篮球", "Playing basketball"), s("骑｜自行车", "Riding a bike"), s("弹钢琴", "Playing piano"),
      s("打电话", "On the phone"), s("自拍", "Taking a selfie"), s("跳绳", "Jumping rope"), s("钓鱼", "Fishing"), s("化妆", "Putting on makeup"), s("洗澡", "Taking a shower"),
      s("睡觉", "Sleeping"), s("打喷嚏", "Sneezing"), s("求婚", "Proposing"), s("踢足球", "Playing soccer"), s("打拳击", "Boxing"), s("冲浪", "Surfing"),
      s("滑雪", "Skiing"), s("跳舞", "Dancing"), s("唱 K", "Karaoke"), s("吃面条", "Eating noodles"), s("遛狗", "Walking a dog"), s("做｜俯卧撑", "Doing push-ups"),
      s("做瑜伽", "Doing yoga"), s("打字", "Typing"), s("切菜", "Chopping vegetables"), s("剥香蕉", "Peeling a banana"), s("放风筝", "Flying a kite"), s("指挥｜交通", "Directing traffic"),
      s("弹吉他", "Playing guitar"), s("打太极", "Tai chi"), s("划船", "Rowing a boat"), s("攀岩", "Rock climbing"), s("当僵尸", "Being a zombie"), s("走 T 台", "Walking the runway"),
      s("变魔术", "Doing a magic trick"), s("包饺子", "Making dumplings"), s("喝醉了", "Being drunk"), s("打｜保龄球", "Bowling"),
    ],
  },
  {
    id: "people",
    group: "classic",
    name: s("人物角色", "Characters"),
    words: NOTES.slice(0, 48).map((x) => x.t),
  },
  {
    id: "places",
    group: "classic",
    name: s("地方", "Places"),
    words: [
      s("长城", "Great Wall"), s("故宫", "Forbidden City"), s("埃菲尔｜铁塔", "Eiffel Tower"), s("自由｜女神像", "Statue of Liberty"), s("金字塔", "Pyramids"), s("迪士尼｜乐园", "Disneyland"),
      s("机场", "Airport"), s("医院", "Hospital"), s("学校", "School"), s("超市", "Supermarket"), s("健身房", "Gym"), s("电影院", "Movie theater"),
      s("KTV", "Karaoke bar"), s("海滩", "Beach"), s("沙漠", "Desert"), s("雪山", "Snowy mountain"), s("动物园", "Zoo"), s("游乐园", "Amusement park"),
      s("图书馆", "Library"), s("厨房", "Kitchen"), s("温哥华", "Vancouver"), s("多伦多", "Toronto"), s("巴黎", "Paris"), s("东京", "Tokyo"),
      s("纽约", "New York"), s("伦敦", "London"), s("北京", "Beijing"), s("上海", "Shanghai"), s("香港", "Hong Kong"), s("拉斯｜维加斯", "Las Vegas"),
      s("悉尼｜歌剧院", "Sydney Opera House"), s("威尼斯", "Venice"), s("月球", "The Moon"), s("南极", "Antarctica"), s("尼亚加拉｜大瀑布", "Niagara Falls"), s("班夫", "Banff"),
    ],
  },
  {
    id: "things",
    group: "classic",
    name: s("日常用品", "Everyday Things"),
    words: [
      s("牙刷", "Toothbrush"), s("雨伞", "Umbrella"), s("手机", "Phone"), s("钥匙", "Keys"), s("眼镜", "Glasses"), s("拖鞋", "Slippers"),
      s("枕头", "Pillow"), s("吹风机", "Hair dryer"), s("冰箱", "Fridge"), s("微波炉", "Microwave"), s("洗衣机", "Washing machine"), s("遥控器", "Remote control"),
      s("充电器", "Charger"), s("耳机", "Headphones"), s("口红", "Lipstick"), s("镜子", "Mirror"), s("钱包", "Wallet"), s("背包", "Backpack"),
      s("筷子", "Chopsticks"), s("剪刀", "Scissors"), s("蜡烛", "Candle"), s("气球", "Balloon"), s("闹钟", "Alarm clock"), s("卫生纸", "Toilet paper"),
      s("行李箱", "Suitcase"), s("红绿灯", "Traffic light"), s("吉他", "Guitar"), s("相机", "Camera"), s("电视", "TV"), s("沙发", "Sofa"),
      s("电风扇", "Electric fan"), s("帽子", "Hat"), s("围巾", "Scarf"), s("袜子", "Socks"), s("口罩", "Face mask"), s("锅", "Wok"),
    ],
  },
  {
    id: "movies",
    group: "classic",
    name: s("电影电视", "Movies & TV"),
    words: [
      s("泰坦｜尼克号", "Titanic"), s("狮子王", "The Lion King"), s("冰雪｜奇缘", "Frozen"), s("小黄人", "Minions"),
      s("玩具｜总动员", "Toy Story"), s("海底｜总动员", "Finding Nemo"), s("侏罗纪｜公园", "Jurassic Park"), s("星球｜大战", "Star Wars"),
      s("指环王", "The Lord of the Rings"), s("复仇者｜联盟", "The Avengers"), s("阿凡达", "Avatar"), s("盗梦｜空间", "Inception"),
      s("黑客｜帝国", "The Matrix"), s("小鬼｜当家", "Home Alone"), s("阿甘｜正传", "Forrest Gump"), s("教父", "The Godfather"),
      s("霸王｜别姬", "Farewell My Concubine"), s("流浪｜地球", "The Wandering Earth"), s("让子弹飞", "Let the Bullets Fly"),
      s("唐人街｜探案", "Detective Chinatown"), s("三体", "3 Body Problem"), s("甄嬛传", "Empresses in the Palace"),
      s("还珠｜格格", "My Fair Princess"), s("老友记", "Friends"), s("生活｜大爆炸", "The Big Bang Theory"), s("权力的｜游戏", "Game of Thrones"),
      s("怪奇｜物语", "Stranger Things"), s("猫和老鼠", "Tom and Jerry"), s("灌篮｜高手", "Slam Dunk"), s("芭比", "Barbie"),
      s("奥本｜海默", "Oppenheimer"), s("速度与｜激情", "Fast & Furious"), s("碟中谍", "Mission: Impossible"),
      s("加勒比｜海盗", "Pirates of the Caribbean"), s("头脑｜特工队", "Inside Out"), s("疯狂｜动物城", "Zootopia"), s("怪物史｜莱克", "Shrek"),
      s("金刚", "King Kong"), s("神奇｜女侠", "Wonder Woman"), s("喜羊羊", "Pleasant Goat"),
    ],
  },
  {
    id: "childhood",
    group: "classic",
    name: s("小时候", "When We Were Kids"),
    words: [
      s("过家家", "Playing house"), s("荡秋千", "Swinging"), s("吹｜泡泡糖", "Blowing bubble gum"), s("跳房子", "Hopscotch"),
      s("滑滑梯", "Going down the slide"), s("纸飞机", "Paper airplane"), s("弹珠", "Marbles"), s("悠悠球", "Yo-yo"), s("俄罗斯｜方块", "Tetris"),
      s("打地鼠", "Whac-A-Mole"), s("四驱车", "Mini 4WD car"), s("乐高", "Lego"), s("橡皮泥", "Play-Doh"), s("蜡笔", "Crayons"), s("贴纸", "Stickers"),
      s("跷跷板", "Seesaw"), s("套圈", "Ring toss"), s("棉花糖", "Cotton candy"), s("掉牙", "Losing a tooth"),
      s("牙仙子", "Tooth fairy"), s("尿床", "Wetting the bed"), s("怕黑", "Afraid of the dark"), s("床底下的｜怪物", "Monster under the bed"),
      s("罚站", "Standing in the corner"), s("校车", "School bus"), s("小红花", "Gold star"), s("偷吃｜零食", "Sneaking snacks"),
      s("装病｜不上学", "Faking sick"), s("家长会", "Parent-teacher night"), s("抄作业", "Copying homework"), s("传纸条", "Passing notes"),
      s("老鹰｜捉小鸡", "Eagle and chicks"), s("丢手绢", "Duck duck goose"), s("踩水坑", "Jumping in puddles"), s("动画片", "Cartoons"),
      s("睡前｜故事", "Bedtime story"), s("学骑车", "Learning to ride a bike"), s("剪坏｜刘海", "Cutting your own bangs"),
      s("玩泥巴", "Playing in the mud"), s("打针", "Getting a shot"),
    ],
  },

  // ---- party: a bit spicy (dating and nights out, nothing explicit), good times, funny moments to act out
  {
    id: "spicy",
    adult: true,
    group: "party",
    name: s("有点辣", "Spicy"),
    words: [
      s("前任", "Ex"), s("暗恋", "Secret crush"), s("初吻", "First kiss"), s("一见｜钟情", "Love at first sight"), s("表白", "Confessing your feelings"), s("第一次｜约会", "First date"),
      s("约会｜软件", "Dating app"), s("左滑｜右滑", "Swiping left and right"), s("相亲", "Blind date"), s("土味｜情话", "Cheesy pickup line"), s("抛媚眼", "Flirty wink"), s("吃醋", "Getting jealous"),
      s("查手机", "Checking their phone"), s("已读｜不回", "Left on read"), s("冷战", "Silent treatment"), s("分手", "Breakup"), s("复合", "Getting back together"), s("劈腿", "Cheating"),
      s("异地恋", "Long-distance relationship"), s("电灯泡", "Third wheel"), s("被发｜好人卡", "Friend-zoned"), s("舔狗", "Simp"), s("偷看｜前任｜朋友圈", "Stalking your ex online"), s("喝醉给｜前任｜打电话", "Drunk-dialing your ex"),
      s("见家长", "Meeting the parents"), s("丈母娘", "Mother-in-law"), s("情侣装", "Matching couple outfits"), s("秀恩爱", "PDA"), s("情人节", "Valentine's Day"), s("烛光｜晚餐", "Candlelit dinner"),
      s("订婚｜戒指", "Engagement ring"), s("婚前｜协议", "Prenup"), s("蜜月", "Honeymoon"), s("单身｜派对", "Bachelor party"), s("夜店", "Nightclub"), s("宿醉", "Hangover"),
      s("断片", "Blackout"), s("法式｜接吻", "French kiss"), s("槲寄生下｜接吻", "Kissing under the mistletoe"), s("撒娇", "Acting cute"),
    ],
  },
  {
    id: "good-times",
    group: "party",
    name: s("欢乐时光", "Good Times"),
    words: [
      s("生日｜派对", "Birthday party"), s("吹蜡烛", "Blowing out candles"), s("惊喜｜派对", "Surprise party"), s("烟花", "Fireworks"), s("跨年｜倒数", "New Year's countdown"), s("圣诞树", "Christmas tree"),
      s("拆礼物", "Opening presents"), s("万圣节", "Halloween"), s("不给糖｜就捣蛋", "Trick or treat"), s("南瓜灯", "Jack-o'-lantern"), s("找｜复活节｜彩蛋", "Easter egg hunt"), s("感恩节｜火鸡", "Thanksgiving turkey"),
      s("婚礼", "Wedding"), s("抛捧花", "Bouquet toss"), s("毕业｜典礼", "Graduation"), s("抛｜学士帽", "Throwing graduation caps"), s("中彩票", "Winning the lottery"), s("发工资", "Payday"),
      s("小长假", "Long weekend"), s("演唱会", "Concert"), s("音乐节", "Music festival"), s("过山车", "Roller coaster"), s("摩天轮", "Ferris wheel"), s("旋转｜木马", "Carousel"),
      s("蹦床", "Trampoline"), s("吹泡泡", "Blowing bubbles"), s("彩虹", "Rainbow"), s("野餐", "Picnic"), s("露营", "Camping"), s("篝火", "Campfire"),
      s("烤｜棉花糖", "Roasting marshmallows"), s("打雪仗", "Snowball fight"), s("堆雪人", "Building a snowman"), s("水枪｜大战", "Water gun fight"), s("枕头｜大战", "Pillow fight"), s("捉迷藏", "Hide and seek"),
      s("抓｜娃娃机", "Claw machine"), s("拍立得", "Polaroid camera"), s("大合照", "Group photo"), s("击掌", "High five"), s("熊抱", "Bear hug"), s("干杯", "Cheers"),
      s("后院｜烧烤", "Backyard barbecue"), s("泳池｜派对", "Pool party"),
    ],
  },
  {
    id: "funny",
    group: "party",
    name: s("爆笑瞬间", "Funny Moments"),
    words: [
      s("踩到｜乐高", "Stepping on a Lego"), s("打嗝｜停不｜下来", "Hiccups that won't stop"), s("被蜜蜂｜追", "Chased by a bee"), s("冰淇淋｜掉了", "Dropping your ice cream"), s("撞上｜玻璃门", "Walking into a glass door"), s("开会｜忘了｜关麦", "Forgetting to mute on a call"),
      s("发错群", "Texting the wrong group chat"), s("输入法｜翻车", "Autocorrect fail"), s("憋喷嚏", "Holding in a sneeze"), s("吃冰｜头疼", "Brain freeze"), s("吃到｜超辣的", "Eating something way too spicy"), s("鸟屎｜掉头上", "Bird poop on your head"),
      s("平地摔", "Tripping over nothing"), s("一屁股｜坐空", "Missing the chair"), s("认错人｜挥手", "Waving back at a stranger"), s("手机｜砸脸", "Dropping your phone on your face"), s("腿麻了", "Your leg fell asleep"), s("上课｜打瞌睡", "Nodding off in class"),
      s("梦游", "Sleepwalking"), s("晕车", "Carsick"), s("被狗追", "Chased by a dog"), s("抢最后｜一块｜披萨", "Fighting over the last slice"), s("自拍｜找角度", "Finding your selfie angle"), s("拉链｜没拉", "Your fly is down"),
      s("牙缝里｜有菜", "Spinach in your teeth"), s("头发｜炸毛", "Bad hair day"), s("衣服｜穿反", "Shirt on inside out"), s("找头上｜的眼镜", "Looking for the glasses on your head"), s("踩到｜口香糖", "Stepping in gum"), s("喝水｜呛到", "Water down the wrong pipe"),
      s("憋笑", "Trying not to laugh"), s("笑到｜停不｜下来", "Giggle fit"), s("打呼噜", "Snoring"), s("打哈欠｜传染", "Contagious yawn"), s("放屁｜坐垫", "Whoopee cushion"), s("踩到｜香蕉皮", "Slipping on a banana peel"),
      s("冷笑话", "Dad joke"), s("恶作剧", "Prank"), s("装忙", "Pretending to be busy"), s("上班｜摸鱼", "Slacking off at work"), s("小鸡舞", "Chicken dance"), s("做鬼脸", "Pulling a funny face"),
      s("模仿｜老板", "Impersonating your boss"), s("尬舞", "Awkward dancing"),
    ],
  },
  {
    id: "office",
    group: "party",
    name: s("打工人", "Office Life"),
    words: [
      s("周一｜早上", "Monday morning"), s("老板｜画饼", "Boss's big promises"), s("挤天车", "Packed SkyTrain"), s("午休", "Lunch break"),
      s("加班", "Overtime"), s("打卡", "Clocking in"), s("报销", "Expense report"), s("请病假", "Calling in sick"), s("团建", "Team building"),
      s("面试", "Job interview"), s("辞职信", "Resignation letter"), s("茶水间｜八卦", "Break room gossip"), s("打印机｜卡纸", "Printer jam"),
      s("回复｜全部", "Reply all"), s("咖啡｜续命", "Living on coffee"), s("在家｜办公", "Working from home"), s("共享｜屏幕", "Sharing your screen"),
      s("你静音了", "You're on mute"), s("截止｜日期", "Deadline"), s("做PPT", "Making slides"), s("升职", "Promotion"), s("涨工资", "Pay raise"),
      s("被裁员", "Getting laid off"), s("实习生", "Intern"), s("空调｜大战", "Thermostat war"), s("偷喝同事｜的牛奶", "Stealing a coworker's milk"),
      s("堵车", "Traffic jam"), s("星期五｜下午", "Friday afternoon"), s("电脑｜死机", "Frozen computer"), s("忘记｜密码", "Forgotten password"),
      s("开不完｜的会", "Back-to-back meetings"), s("老板｜点赞", "Boss likes your post"), s("带薪｜上厕所", "Paid bathroom break"),
      s("工牌", "ID badge"), s("迟到", "Being late"), s("微波炉｜热鱼", "Microwaving fish at work"), s("难搞的｜客户", "Difficult client"),
      s("年终奖", "Year-end bonus"), s("自我｜介绍", "Introducing yourself"), s("小睡｜一会", "Power nap"),
    ],
  },
  {
    id: "xmas",
    season: ["12-01", "12-26"],
    group: "party",
    name: s("圣诞", "Christmas"),
    words: [
      s("圣诞｜老人", "Santa Claus"), s("圣诞树", "Christmas tree"), s("拆礼物", "Opening presents"), s("驯鹿", "Reindeer"), s("雪人", "Snowman"),
      s("姜饼人", "Gingerbread man"), s("圣诞袜", "Stocking"), s("雪橇", "Sleigh"), s("铃儿｜响叮当", "Jingle Bells"), s("拐杖糖", "Candy cane"),
      s("交换｜礼物", "Secret Santa"), s("丑毛衣", "Ugly sweater"), s("圣诞｜大餐", "Christmas dinner"), s("烤火鸡", "Roast turkey"),
      s("热可可", "Hot chocolate"), s("壁炉", "Fireplace"), s("钻烟囱", "Going down the chimney"), s("小精灵", "Elf"), s("红鼻子｜驯鹿", "Rudolph"),
      s("圣诞｜市集", "Christmas market"), s("唱圣诞歌", "Caroling"), s("胡桃｜夹子", "The Nutcracker"), s("小鬼｜当家", "Home Alone"),
      s("圣诞怪杰", "The Grinch"), s("圣诞｜花环", "Wreath"), s("圣诞｜彩灯", "Christmas lights"), s("包礼物", "Wrapping a gift"),
      s("节礼日｜打折", "Boxing Day sale"), s("打雪仗", "Snowball fight"), s("溜冰", "Ice skating"), s("平安夜", "Christmas Eve"),
      s("北极", "North Pole"), s("圣诞｜贺卡", "Christmas card"), s("圣诞帽", "Santa hat"), s("天使", "Angel"), s("倒数｜日历", "Advent calendar"),
      s("水果｜蛋糕", "Fruitcake"), s("雪花", "Snowflake"), s("玛丽亚·｜凯莉", "Mariah Carey"), s("收到｜袜子", "Getting socks"),
      s("给圣诞老人｜留饼干", "Cookies for Santa"), s("彩灯｜缠成一团", "Tangled lights"),
    ],
  },
  {
    id: "nye",
    season: ["12-27", "01-02"],
    group: "party",
    name: s("跨年", "New Year's Eve"),
    words: [
      s("倒数｜十秒", "Ten-second countdown"), s("放烟花", "Setting off fireworks"), s("新年｜愿望", "New Year's wish"), s("零点｜的吻", "Midnight kiss"),
      s("水晶球｜落下", "The ball drop"), s("时代｜广场", "Times Square"), s("友谊｜地久天长", "Auld Lang Syne"), s("大本钟", "Big Ben"),
      s("开香槟", "Popping champagne"), s("礼花筒", "Party popper"), s("仙女棒", "Sparkler"), s("派对帽", "Party hat"), s("亮片裙", "Sequin dress"),
      s("迪斯科｜球", "Disco ball"), s("楼顶｜派对", "Rooftop party"), s("跨年｜演唱会", "New Year's concert"), s("跨年｜火锅", "New Year's hot pot"),
      s("跳舞到｜天亮", "Dancing till dawn"), s("通宵", "Pulling an all-nighter"), s("看日出", "Watching the sunrise"), s("北极熊｜冬泳", "Polar Bear Swim"),
      s("元旦", "New Year's Day"), s("新年｜计划", "New Year's resolution"), s("办健身卡", "Joining a gym"), s("早睡｜早起", "Going to bed early"),
      s("戒奶茶", "Quitting bubble tea"), s("存钱", "Saving money"), s("明年｜脱单", "Not single next year"), s("明年见", "See you next year"),
      s("写错｜年份", "Writing the wrong year"), s("换日历", "New calendar"), s("年度｜总结", "Year in review"), s("群发｜祝福", "Copy-paste wishes"),
      s("打不到车", "No cab to be found"), s("末班｜天车", "Last SkyTrain home"), s("拎着｜高跟鞋", "Carrying your heels"), s("冷到｜发抖", "Shivering outside"),
      s("手机｜没电", "Dead phone battery"), s("邻居｜投诉", "Noise complaint"), s("睡过｜零点", "Sleeping through midnight"), s("时差", "Time zones"),
      s("扫彩纸", "Sweeping up confetti"), s("睡到｜中午", "Sleeping till noon"), s("宿醉", "Hangover"),
    ],
  },
  {
    id: "cny",
    season: ["01-20", "02-21"],
    group: "party",
    name: s("过年", "Lunar New Year"),
    words: [
      s("红包", "Red envelope"), s("年夜饭", "Reunion dinner"), s("舞狮", "Lion dance"), s("放鞭炮", "Firecrackers"),
      s("包饺子", "Making dumplings"), s("抢红包", "Grabbing red envelopes"), s("拜年", "New Year visits"), s("贴春联", "Putting up couplets"),
      s("福字｜倒贴", "Upside-down Fu"), s("守岁", "Staying up late"), s("看春晚", "Watching the Gala"), s("逛庙会", "Temple fair"),
      s("春运", "The trip home"), s("亲戚｜催婚", "\"When will you marry?\""), s("亲戚｜问工资", "\"How much do you make?\""),
      s("熊孩子", "Naughty cousins"), s("打麻将", "Playing mahjong"), s("年糕", "New Year cake"), s("汤圆", "Tangyuan"),
      s("元宵节", "Lantern Festival"), s("灯笼", "Lantern"), s("蒸鱼", "Steamed fish"), s("嗑瓜子", "Cracking melon seeds"),
      s("砂糖橘", "Mandarins"), s("大扫除", "Spring cleaning"), s("穿红袜子", "Lucky red socks"), s("本命年", "Your zodiac year"),
      s("财神", "God of Wealth"), s("年兽", "The Nian beast"), s("舞龙", "Dragon dance"), s("剪纸", "Paper cutting"),
      s("羊年", "Year of the Goat"), s("春卷", "Spring roll"), s("穿新衣", "New clothes"), s("全家福", "Family photo"),
      s("恭喜｜发财", "Gong xi fa cai"), s("敲锣｜打鼓", "Drums and gongs"), s("猜灯谜", "Lantern riddles"), s("买年货", "New Year shopping"),
      s("发压岁钱", "Lucky money"),
    ],
  },

  // ---- around the world: what a culture is known and loved for (food, places, festivals, films, stars), never jokes about its people
  {
    id: "vancouver",
    group: "world",
    name: s("温哥华", "Vancouver"),
    words: [
      s("海鸥｜抢薯条", "Seagull stealing fries"), s("天车", "SkyTrain"), s("没带伞", "Forgot the umbrella"),
      s("列治文｜夜市", "Richmond Night Market"), s("蒸汽钟", "Gastown Steam Clock"), s("科学｜世界", "Science World"),
      s("加拿大｜广场", "Canada Place"), s("松鸡山", "Grouse Mountain"), s("大统华", "T&T Supermarket"), s("铁道镇", "Metrotown"),
      s("英吉｜利湾", "English Bay"), s("北极熊｜冬泳", "Polar Bear Swim"), s("樱花树下｜拍照", "Posing under the cherry trees"), s("看烟花", "Celebration of Light"),
      s("海天｜公路", "Sea-to-Sky Highway"), s("坐渡轮", "BC Ferries"), s("维多｜利亚", "Victoria"), s("深湾｜甜甜圈", "Deep Cove doughnuts"),
      s("日式｜热狗", "Japadog"), s("加州卷", "California roll"), s("始祖鸟", "Arc'teryx"), s("温哥华｜白浪", "Vancouver Whitecaps"),
      s("卑诗｜体育馆", "BC Place"), s("耶鲁镇", "Yaletown"), s("基斯｜海滩", "Kits Beach"), s("卑诗｜大学", "UBC"), s("西门菲莎｜大学", "SFU"),
      s("本拿｜比山", "Burnaby Mountain"), s("浣熊｜翻垃圾", "Raccoon in the trash"), s("大雁｜过马路", "Geese crossing the road"),
      s("房价", "House prices"), s("地下室｜出租", "Basement suite"), s("海豹", "Harbour seal"), s("虎鲸", "Orca"),
      s("伊丽莎白｜女王公园", "Queen Elizabeth Park"), s("赛普｜里斯山", "Cypress Mountain"), s("固兰湖｜街", "Granville Street"),
      s("桥上｜堵车", "Stuck on the bridge"), s("秋天的｜枫叶", "Fall leaves"), s("下雨｜跑步", "Running in the rain"),
    ],
  },
  {
    id: "china",
    group: "world",
    name: s("中国风", "China"),
    words: [
      s("春节", "Chinese New Year"), s("舞狮", "Lion dance"), s("早茶", "Dim sum"), s("红包", "Red envelope"), s("舞龙", "Dragon dance"), s("放鞭炮", "Firecrackers"),
      s("灯笼", "Lantern"), s("孔明灯", "Sky lantern"), s("中秋节", "Mid-Autumn Festival"), s("赛龙舟", "Dragon boat race"), s("麻将", "Mahjong"), s("京剧", "Peking opera"),
      s("变脸", "Face-changing opera"), s("功夫", "Kung fu"), s("少林寺", "Shaolin Temple"), s("兵马俑", "Terracotta Army"), s("旗袍", "Qipao"), s("书法", "Calligraphy"),
      s("剪纸", "Paper cutting"), s("算盘", "Abacus"), s("十二｜生肖", "Chinese zodiac"), s("西游记", "Journey to the West"), s("花木兰", "Mulan"), s("功夫｜熊猫", "Kung Fu Panda"),
      s("李小龙", "Bruce Lee"), s("成龙", "Jackie Chan"), s("姚明", "Yao Ming"), s("微信", "WeChat"), s("抖音", "TikTok"), s("蛋挞", "Egg tart"),
      s("菠萝包", "Pineapple bun"), s("叉烧", "Char siu"), s("麻婆｜豆腐", "Mapo tofu"), s("宫保｜鸡丁", "Kung Pao chicken"), s("糖葫芦", "Tanghulu"),
    ],
  },
  {
    id: "japan",
    group: "world",
    name: s("日本", "Japan"),
    words: [
      s("拉面", "Ramen"), s("富士山", "Mount Fuji"), s("宝可梦", "Pokémon"), s("回转｜寿司", "Conveyor belt sushi"), s("天妇罗", "Tempura"), s("章鱼烧", "Takoyaki"),
      s("抹茶", "Matcha"), s("味噌汤", "Miso soup"), s("芥末", "Wasabi"), s("便当", "Bento box"), s("清酒", "Sake"), s("居酒屋", "Izakaya"),
      s("和牛", "Wagyu beef"), s("和服", "Kimono"), s("武士", "Samurai"), s("忍者", "Ninja"), s("相扑", "Sumo wrestling"), s("樱花", "Cherry blossoms"),
      s("新干线", "Bullet train"), s("东京塔", "Tokyo Tower"), s("温泉", "Hot spring"), s("鸟居", "Torii gate"), s("招财猫", "Lucky cat"), s("折纸", "Origami"),
      s("盆栽", "Bonsai"), s("空手道", "Karate"), s("动漫", "Anime"), s("任天堂", "Nintendo"), s("哥斯拉", "Godzilla"), s("龙猫", "Totoro"),
      s("千与｜千寻", "Spirited Away"), s("海贼王", "One Piece"), s("鬼灭｜之刃", "Demon Slayer"), s("凯蒂猫", "Hello Kitty"), s("胶囊｜旅馆", "Capsule hotel"),
    ],
  },
  {
    id: "korea",
    group: "world",
    name: s("韩国", "Korea"),
    words: [
      s("泡菜", "Kimchi"), s("韩国｜烤肉", "Korean BBQ"), s("鱿鱼｜游戏", "Squid Game"), s("石锅｜拌饭", "Bibimbap"), s("炸鸡｜配啤酒", "Fried chicken and beer"), s("辣炒｜年糕", "Tteokbokki"),
      s("紫菜｜包饭", "Kimbap"), s("部队锅", "Army stew"), s("冷面", "Cold noodles"), s("参鸡汤", "Ginseng chicken soup"), s("辛拉面", "Shin Ramyun"), s("烧酒", "Soju"),
      s("香蕉｜牛奶", "Banana milk"), s("韩剧", "K-drama"), s("韩流", "K-pop"), s("防弹｜少年团", "BTS"), s("BLACKPINK", "BLACKPINK"), s("江南Style", "Gangnam Style"),
      s("寄生虫", "Parasite"), s("釜山行", "Train to Busan"), s("爱的｜迫降", "Crash Landing on You"), s("孙兴慜", "Son Heung-min"), s("三星", "Samsung"), s("现代｜汽车", "Hyundai"),
      s("首尔", "Seoul"), s("南山塔", "N Seoul Tower"), s("济州岛", "Jeju Island"), s("韩服", "Hanbok"), s("跆拳道", "Taekwondo"), s("比心", "Finger heart"),
      s("欧巴", "Oppa"), s("汗蒸房", "Korean spa"), s("面膜", "Sheet mask"),
    ],
  },
  {
    id: "southeast-asia",
    group: "world",
    name: s("东南亚", "Southeast Asia"),
    words: [
      s("越南｜河粉", "Pho"), s("泰式｜炒河粉", "Pad Thai"), s("快乐蜂", "Jollibee"), s("越南｜法棍", "Banh mi"), s("越南｜春卷", "Vietnamese spring rolls"), s("越南｜滴漏｜咖啡", "Vietnamese iced coffee"),
      s("冬阴｜功汤", "Tom yum soup"), s("芒果｜糯米饭", "Mango sticky rice"), s("泰式｜奶茶", "Thai iced tea"), s("青木瓜｜沙拉", "Papaya salad"), s("沙爹", "Satay"), s("海南｜鸡饭", "Hainanese chicken rice"),
      s("叻沙", "Laksa"), s("椰浆饭", "Nasi lemak"), s("菲律宾｜刨冰", "Halo-halo"), s("椰子", "Coconut"), s("山竹", "Mangosteen"), s("红毛丹", "Rambutan"),
      s("泰拳", "Muay Thai"), s("夜市", "Night market"), s("嘟嘟车", "Tuk-tuk"), s("水上｜市场", "Floating market"), s("泼水节", "Songkran water festival"), s("曼谷", "Bangkok"),
      s("吴哥窟", "Angkor Wat"), s("下龙湾", "Ha Long Bay"), s("巴厘岛", "Bali"), s("鱼尾狮", "Merlion"), s("滨海湾｜金沙", "Marina Bay Sands"), s("双子塔", "Petronas Towers"),
      s("蜡染", "Batik"),
    ],
  },
  {
    id: "india",
    group: "world",
    name: s("印度", "India"),
    words: [
      s("咖喱", "Curry"), s("泰姬陵", "Taj Mahal"), s("宝莱坞", "Bollywood"), s("黄油鸡", "Butter chicken"), s("印度｜烤饼", "Naan"), s("咖喱角", "Samosa"),
      s("唐杜里｜烤鸡", "Tandoori chicken"), s("印度｜奶茶", "Chai"), s("芒果｜拉西", "Mango lassi"), s("印度｜香米", "Basmati rice"), s("印度｜豆汤", "Dal"), s("姜黄", "Turmeric"),
      s("排灯节", "Diwali"), s("洒红节", "Holi"), s("纱丽", "Sari"), s("海娜｜手绘", "Henna"), s("板球", "Cricket"), s("邦格拉｜舞", "Bhangra"),
      s("西塔琴", "Sitar"), s("曼陀罗", "Mandala"), s("恒河", "The Ganges"), s("孟买", "Mumbai"), s("印度门", "India Gate"), s("金庙", "Golden Temple"),
      s("甘地", "Gandhi"), s("三傻｜大闹｜宝莱坞", "3 Idiots"), s("摔跤吧！｜爸爸", "Dangal"), s("阿米尔·｜汗", "Aamir Khan"), s("沙鲁克·｜汗", "Shah Rukh Khan"), s("大吉岭｜红茶", "Darjeeling tea"),
      s("印度｜婚礼", "Indian wedding"),
    ],
  },
  {
    id: "middle-east",
    group: "world",
    name: s("中东", "Middle East"),
    words: [
      s("沙威玛", "Shawarma"), s("阿拉丁", "Aladdin"), s("迪拜", "Dubai"), s("土耳其｜烤肉", "Kebab"), s("鹰嘴｜豆泥", "Hummus"), s("炸豆｜丸子", "Falafel"),
      s("皮塔饼", "Pita"), s("果仁｜蜜饼", "Baklava"), s("土耳其｜软糖", "Turkish delight"), s("土耳其｜冰淇淋", "Turkish ice cream"), s("土耳其｜咖啡", "Turkish coffee"), s("椰枣", "Dates"),
      s("石榴", "Pomegranate"), s("藏红花", "Saffron"), s("波斯｜地毯", "Persian rug"), s("波斯猫", "Persian cat"), s("波斯｜新年", "Nowruz"), s("肚皮舞", "Belly dancing"),
      s("神灯", "Magic lamp"), s("芝麻｜开门", "Open sesame"), s("塔布勒｜沙拉", "Tabbouleh"), s("沙漠｜冲沙", "Dune bashing"), s("卡塔尔｜世界杯", "Qatar World Cup"), s("哈利法｜塔", "Burj Khalifa"),
      s("伊斯坦｜布尔", "Istanbul"), s("热气球", "Hot air balloons"), s("佩特拉｜古城", "Petra"), s("死海｜漂浮", "Floating in the Dead Sea"), s("土耳其｜浴", "Turkish bath"),
      s("阿布｜扎比", "Abu Dhabi"), s("蓝眼睛｜护身符", "Evil eye charm"),
    ],
  },
  {
    id: "italy",
    group: "world",
    name: s("意大利", "Italy"),
    words: [
      s("意大利｜面", "Spaghetti"), s("比萨｜斜塔", "Leaning Tower of Pisa"), s("提拉｜米苏", "Tiramisu"), s("千层面", "Lasagna"), s("意式｜饺子", "Ravioli"), s("意式｜烩饭", "Risotto"),
      s("意式｜冰淇淋", "Gelato"), s("意式｜浓缩", "Espresso"), s("卡布｜奇诺", "Cappuccino"), s("马苏｜里拉", "Mozzarella"), s("帕玛森｜奶酪", "Parmesan"), s("帕尔马｜火腿", "Prosciutto"),
      s("橄榄油", "Olive oil"), s("罗马｜斗兽场", "The Colosseum"), s("贡多拉", "Gondola"), s("许愿池", "Trevi Fountain"), s("庞贝｜古城", "Pompeii"), s("法拉利", "Ferrari"),
      s("兰博｜基尼", "Lamborghini"), s("古驰", "Gucci"), s("普拉达", "Prada"), s("米兰｜时装周", "Milan Fashion Week"), s("歌剧", "Opera"), s("文艺｜复兴", "The Renaissance"),
      s("角斗士", "Gladiator"), s("凯撒｜大帝", "Julius Caesar"), s("大卫像", "Michelangelo's David"), s("罗密欧与｜朱丽叶", "Romeo and Juliet"), s("罗马｜假日", "Roman Holiday"),
      s("范思哲", "Versace"), s("托斯｜卡纳", "Tuscany"),
    ],
  },
  {
    id: "france",
    group: "world",
    name: s("法国", "France"),
    words: [
      s("法棍", "Baguette"), s("卢浮宫", "The Louvre"), s("马卡龙", "Macaron"), s("可颂", "Croissant"), s("可丽饼", "Crêpe"), s("舒芙蕾", "Soufflé"),
      s("焗蜗牛", "Escargot"), s("鹅肝", "Foie gras"), s("香槟", "Champagne"), s("干邑", "Cognac"), s("法式｜吐司", "French toast"), s("凯旋门", "Arc de Triomphe"),
      s("凡尔赛｜宫", "Palace of Versailles"), s("巴黎｜圣母院", "Notre-Dame"), s("红磨坊", "Moulin Rouge"), s("薰衣草｜花田", "Lavender fields"), s("戛纳｜电影节", "Cannes Film Festival"), s("环法｜自行车赛", "Tour de France"),
      s("香奈儿", "Chanel"), s("路易｜威登", "Louis Vuitton"), s("香水", "Perfume"), s("贝雷帽", "Beret"), s("小王子", "The Little Prince"), s("悲惨｜世界", "Les Misérables"),
      s("料理｜鼠王", "Ratatouille"), s("米其林｜轮胎人", "Michelin Man"), s("法国｜大革命", "French Revolution"), s("莫奈", "Monet"), s("法国｜斗牛犬", "French bulldog"),
      s("迪奥", "Dior"), s("卡门｜贝尔｜奶酪", "Camembert"),
    ],
  },
  {
    id: "latin",
    group: "world",
    name: s("拉丁美洲", "Latin America"),
    words: [
      s("塔可", "Tacos"), s("马丘｜比丘", "Machu Picchu"), s("桑巴", "Samba"), s("墨西哥｜卷饼", "Burrito"), s("牛油果｜酱", "Guacamole"), s("玉米片", "Nachos"),
      s("墨西哥｜芝士饼", "Quesadilla"), s("龙舌兰", "Tequila"), s("玛格｜丽特", "Margarita"), s("莫吉托", "Mojito"), s("巴西｜烤肉", "Brazilian BBQ"), s("墨西哥｜摔角", "Lucha libre"),
      s("亡灵节", "Day of the Dead"), s("寻梦｜环游记", "Coco"), s("皮纳塔", "Piñata"), s("马里｜亚奇｜乐队", "Mariachi band"), s("仙人掌", "Cactus"), s("玛雅｜金字塔", "Mayan pyramid"),
      s("坎昆", "Cancún"), s("弗里达", "Frida Kahlo"), s("吉娃娃", "Chihuahua"), s("羊驼", "Llama"), s("亚马逊｜雨林", "Amazon rainforest"), s("里约｜热内卢", "Rio de Janeiro"),
      s("里约｜基督像", "Christ the Redeemer"), s("狂欢节", "Carnival"), s("探戈", "Tango"), s("萨尔萨｜舞", "Salsa dancing"), s("梅西", "Messi"), s("复活节岛｜石像", "Easter Island heads"),
      s("Despacito", "Despacito"),
    ],
  },
  {
    id: "canada",
    group: "world",
    name: s("加拿大", "Canada"),
    words: [
      s("冰球", "Hockey"), s("Tim Hortons", "Tim Hortons"), s("北极光", "Northern lights"), s("枫叶", "Maple leaf"), s("加拿大｜鹅", "Canada goose"), s("落基｜山脉", "Rocky Mountains"),
      s("路易斯｜湖", "Lake Louise"), s("CN塔", "CN Tower"), s("斯坦利｜公园", "Stanley Park"), s("狮门｜大桥", "Lions Gate Bridge"), s("卡皮｜拉诺｜吊桥", "Capilano Suspension Bridge"), s("惠斯勒", "Whistler"),
      s("格兰｜维尔岛", "Granville Island"), s("双奶｜双糖", "Double-double"), s("露露｜乐蒙", "Lululemon"), s("冰酒", "Ice wine"), s("野生｜三文鱼", "Wild salmon"), s("纳奈莫｜条", "Nanaimo bar"),
      s("加元｜硬币", "Loonie"), s("加拿大｜骑警", "Mountie"), s("加拿大｜日", "Canada Day"), s("多伦多｜猛龙", "Toronto Raptors"), s("温哥华｜加人", "Vancouver Canucks"), s("独木舟", "Canoe"),
      s("冰上｜钓鱼", "Ice fishing"), s("狗拉｜雪橇", "Dog sledding"), s("德雷克", "Drake"), s("贾斯汀·｜比伯", "Justin Bieber"), s("席琳·｜迪翁", "Celine Dion"), s("瑞安·｜雷诺兹", "Ryan Reynolds"),
    ],
  },
];

/** The online game's own deck (NOTES): the mixed bag of people, animals and things. */
export const MIX_NAME: T = s("大杂烩", "Mixed bag");
/** A deck's name by its id; anything else is the mixed bag. */
export const deckName = (id: string | undefined): T => HEADS_DECKS.find((d) => d.id === id)?.name ?? MIX_NAME;

/** The deck picker's shelves, in order. */
export const DECK_GROUPS: { id: DeckGroup; name: T }[] = [
  { id: "classic", name: s("经典", "Classics") },
  { id: "party", name: s("派对", "Party") },
  { id: "world", name: s("世界", "World") },
];

const strip = (x: string) =>
  x
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\s·・.,，。!！?？'’"“”\-_()（）]/g, "");

/** Edit distance with swaps (optimal string alignment): "einstien" is one slip from "einstein". */
function slips(a: string, b: string) {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

function close(a: string, b: string) {
  if (a === b) return true;
  // typos are forgiven in longer latin names only; a different hanzi is a different answer
  if (/[\u3400-\u9fff]/.test(a + b) || Math.min(a.length, b.length) < 5) return false;
  return slips(a, b) <= (b.length >= 9 ? 2 : 1);
}

const HANZI = /[㐀-鿿]/;
/** What people say round a guess: "我猜我是一只…吗", "I think I'm a… right?" */
const LEAD_ZH = /^(?:那|嗯|哦|啊|所以|我猜|我觉得|我想|我认为|应该|可能|大概|也许|难道|肯定|一定|会不会|该不会|是不是|就|我|是|叫)*(?:一个|一只|一位|一条|一头|一种|一名|一台|一部|一座|一颗|个|只)?/;
const TAIL_ZH = /(?:吗|吧|呢|啊|呀|嘛|么|对吧|对不对|对吗|是吧|是吗|没错吧)+$/;
const LEAD_EN = new Set("i im am are is it its this that a an the think guess bet say maybe probably perhaps must might could be so oh um uh well ok okay hmm definitely some kind sort of like just my answer".split(" "));
const TAIL_EN = new Set("right maybe probably please lol haha i think guess am is it".split(" "));
const ARTICLES = new Set(["a", "an", "the"]);

const spoken = (x: string) =>
  x
    .toLowerCase()
    .normalize("NFKC")
    .replace(/['’]/g, "")
    .split(/[\s·・.,，。!！?？"“”\-_()（）]+/)
    .filter(Boolean);

/**
 * A guess with the words round it taken off: "我是不是猫？" and "I think I'm a cat, right?" both
 * say cat. Something is always left: a guess that is nothing but such words stays as it is.
 */
function bareGuess(guess: string) {
  if (HANZI.test(guess)) {
    const all = strip(guess);
    return all.replace(TAIL_ZH, "").replace(LEAD_ZH, "") || all;
  }
  const words = spoken(guess);
  let a = 0;
  let b = words.length;
  while (b - a > 1 && LEAD_EN.has(words[a])) a++;
  while (b - a > 1 && TAIL_EN.has(words[b - 1])) b--;
  return words.slice(a, b).join("");
}

/** A note's name without its article ("The Beatles", "A cat"). A Chinese name stays whole: 只狼 is not 狼. */
function bareName(name: string) {
  if (HANZI.test(name)) return strip(name);
  const words = spoken(name);
  return words.slice(words.length > 1 && ARTICLES.has(words[0]) ? 1 : 0).join("");
}

/** The same word, give or take a slip in a long name or an s on the end ("cats" for "cat"). */
function same(a: string, b: string) {
  if (close(a, b)) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 3 && !HANZI.test(long) && long === `${short}s`;
}

/** Does a guess name this note, in either language or a common nickname? */
export function guessMatches(guess: string, note: { zh: string; en: string }, alias: string[] = []) {
  const g = strip(guess);
  if (!g) return false;
  const bare = bareGuess(guess);
  return [note.zh, note.en, ...alias].some((name) => {
    const n2 = strip(name);
    if (!n2) return false;
    if (close(g, n2)) return true;
    // "我是猫", "I'm a cat", "cats?": the name itself once the words round it are gone, so a note
    // of one character or three letters can be guessed in a sentence too
    const core = bareName(name);
    if (bare && core && same(bare, core)) return true;
    // "is it harry potter" / "是不是孙悟空": the name inside a short question, not a list of names
    const cjk = /[\u3400-\u9fff]/.test(n2);
    const extra = g.length - n2.length;
    return g.includes(n2) && (n2.length >= 4 || (cjk && n2.length >= 2)) && extra <= (cjk ? 4 : 8);
  });
}
