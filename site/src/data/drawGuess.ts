import type { T } from "../i18n";

export type Difficulty = 1 | 2 | 3;
export type DrawWord = T & { d: Difficulty };

const w = (d: Difficulty) => (zh: string, en: string): DrawWord => ({ zh, en, d });
const easy = w(1);
const mid = w(2);
const hard = w(3);

export const DRAW_WORDS: DrawWord[] = [
  easy("苹果", "Apple"), easy("房子", "House"), easy("太阳", "Sun"), easy("猫", "Cat"), easy("鱼", "Fish"),
  easy("雨伞", "Umbrella"), easy("汽车", "Car"), easy("书", "Book"), easy("花", "Flower"), easy("蛋糕", "Cake"),
  easy("眼镜", "Glasses"), easy("月亮", "Moon"), easy("树", "Tree"), easy("杯子", "Cup"), easy("手机", "Phone"),
  easy("帽子", "Hat"), easy("钥匙", "Key"), easy("星星", "Star"), easy("香蕉", "Banana"), easy("鸡蛋", "Egg"),
  easy("椅子", "Chair"), easy("钟表", "Clock"), easy("爱心", "Heart"), easy("皮球", "Ball"), easy("鞋子", "Shoe"),
  easy("冰淇淋", "Ice cream"), easy("蜡烛", "Candle"), easy("桥", "Bridge"), easy("气球", "Balloon"), easy("雪人", "Snowman"),
  easy("蝴蝶", "Butterfly"), easy("云", "Cloud"), easy("牙刷", "Toothbrush"), easy("披萨", "Pizza"), easy("吉他", "Guitar"),
  easy("门", "Door"), easy("自行车", "Bicycle"), easy("饺子", "Dumpling"), easy("筷子", "Chopsticks"), easy("火锅", "Hot pot"),
  easy("电视", "TV"), easy("面条", "Noodles"), easy("西瓜", "Watermelon"), easy("飞机", "Airplane"), easy("船", "Boat"),
  easy("蜗牛", "Snail"), easy("蛇", "Snake"), easy("钱包", "Wallet"), easy("耳机", "Headphones"), easy("灯泡", "Light bulb"),

  mid("牙医", "Dentist"), mid("地铁", "Subway"), mid("婚礼", "Wedding"), mid("感冒", "A cold"), mid("加班", "Overtime"),
  mid("失眠", "Insomnia"), mid("堵车", "Traffic jam"), mid("相亲", "Blind date"), mid("减肥", "Dieting"), mid("熬夜", "All-nighter"),
  mid("麻将", "Mahjong"), mid("火山", "Volcano"), mid("海盗", "Pirate"), mid("宇航员", "Astronaut"), mid("骆驼", "Camel"),
  mid("企鹅", "Penguin"), mid("龙", "Dragon"), mid("熊猫", "Panda"), mid("滑雪", "Skiing"), mid("烧烤", "Barbecue"),
  mid("奶茶", "Bubble tea"), mid("网红", "Influencer"), mid("直播", "Livestream"), mid("快递", "Delivery"), mid("外卖", "Takeout"),
  mid("健身房", "Gym"), mid("瑜伽", "Yoga"), mid("自拍", "Selfie"), mid("春节", "Lunar New Year"), mid("红包", "Red envelope"),
  mid("放鞭炮", "Firecrackers"), mid("包饺子", "Making dumplings"), mid("刷牙", "Brushing teeth"), mid("洗澡", "Taking a shower"), mid("打喷嚏", "Sneeze"),
  mid("打哈欠", "Yawn"), mid("钓鱼", "Fishing"), mid("露营", "Camping"), mid("爬山", "Hiking"), mid("迷路", "Getting lost"),
  mid("下雨", "Rain"), mid("彩虹", "Rainbow"), mid("地震", "Earthquake"), mid("灯塔", "Lighthouse"), mid("摩天轮", "Ferris wheel"),
  mid("过山车", "Roller coaster"), mid("机场", "Airport"), mid("护照", "Passport"), mid("温哥华", "Vancouver"), mid("枫叶", "Maple leaf"),
  mid("考试", "Exam"), mid("理发", "Haircut"), mid("求婚", "Proposal"), mid("搬家", "Moving house"), mid("堆雪人", "Building a snowman"),
  mid("放风筝", "Flying a kite"), mid("追公交", "Chasing the bus"), mid("睡懒觉", "Sleeping in"), mid("塞车", "Gridlock"), mid("消防员", "Firefighter"),

  hard("中年危机", "Midlife crisis"), hard("社恐", "Social anxiety"), hard("内卷", "Rat race"), hard("躺平", "Lying flat"), hard("尴尬", "Awkward"),
  hard("嫉妒", "Jealousy"), hard("拖延症", "Procrastination"), hard("选择困难", "Indecision"), hard("暧昧", "Flirting"), hard("吃醋", "Jealous in love"),
  hard("鬼压床", "Sleep paralysis"), hard("时差", "Jet lag"), hard("宿醉", "Hangover"), hard("断舍离", "Decluttering"), hard("养生", "Wellness"),
  hard("冷暴力", "Silent treatment"), hard("打工人", "Wage slave"), hard("画饼", "Empty promises"), hard("社死", "Public humiliation"), hard("深夜emo", "Late-night blues"),
  hard("塑料友情", "Fake friendship"), hard("柠檬精", "Sour grapes"), hard("凡尔赛", "Humblebrag"), hard("网恋", "Online romance"), hard("摸鱼", "Slacking off"),
  hard("剧透", "Spoiler"), hard("上头", "Getting hooked"), hard("摆烂", "Giving up"), hard("破防", "Emotional meltdown"), hard("佛系", "Zen chill"),
  hard("秒回", "Instant reply"), hard("已读不回", "Left on read"), hard("空巢", "Empty nest"), hard("开盲盒", "Blind box"), hard("灵感", "Inspiration"),
  hard("自由", "Freedom"), hard("怀旧", "Nostalgia"), hard("第六感", "Sixth sense"), hard("月光族", "Living paycheck to paycheck"), hard("间歇性努力", "On-and-off hustle"),

  // 2026-12-02: more words, added at the end (a game in progress holds its words as places in this list)
  // easy: animals
  easy("狗", "Dog"), easy("兔子", "Rabbit"), easy("老虎", "Tiger"), easy("大象", "Elephant"), easy("长颈鹿", "Giraffe"),
  easy("猴子", "Monkey"), easy("狮子", "Lion"), easy("青蛙", "Frog"), easy("乌龟", "Turtle"), easy("螃蟹", "Crab"),
  easy("章鱼", "Octopus"), easy("鲨鱼", "Shark"), easy("鲸鱼", "Whale"), easy("蜜蜂", "Bee"), easy("蜘蛛", "Spider"),
  easy("老鼠", "Mouse"), easy("猪", "Pig"), easy("奶牛", "Cow"), easy("鸭子", "Duck"), easy("公鸡", "Rooster"),
  easy("猫头鹰", "Owl"), easy("恐龙", "Dinosaur"), easy("刺猬", "Hedgehog"), easy("三文鱼", "Salmon"),
  // easy: food
  easy("草莓", "Strawberry"), easy("葡萄", "Grapes"), easy("菠萝", "Pineapple"), easy("樱桃", "Cherry"), easy("胡萝卜", "Carrot"),
  easy("玉米", "Corn"), easy("蘑菇", "Mushroom"), easy("辣椒", "Chili pepper"), easy("汉堡", "Hamburger"), easy("薯条", "French fries"),
  easy("热狗", "Hot dog"), easy("甜甜圈", "Donut"), easy("棒棒糖", "Lollipop"), easy("寿司", "Sushi"), easy("包子", "Steamed bun"),
  easy("月饼", "Mooncake"), easy("咖啡", "Coffee"), easy("面包", "Bread"), easy("奶酪", "Cheese"), easy("爆米花", "Popcorn"),
  // easy: at home
  easy("叉子", "Fork"), easy("勺子", "Spoon"), easy("碗", "Bowl"), easy("床", "Bed"), easy("沙发", "Sofa"),
  easy("台灯", "Lamp"), easy("窗户", "Window"), easy("楼梯", "Stairs"), easy("马桶", "Toilet"), easy("镜子", "Mirror"),
  easy("枕头", "Pillow"), easy("剪刀", "Scissors"), easy("铅笔", "Pencil"), easy("书包", "Backpack"), easy("信封", "Envelope"),
  easy("礼物", "Gift"), easy("相机", "Camera"), easy("电脑", "Computer"), easy("遥控器", "Remote control"), easy("电池", "Battery"),
  easy("闹钟", "Alarm clock"), easy("手表", "Watch"), easy("戒指", "Ring"), easy("领带", "Tie"), easy("袜子", "Socks"),
  easy("手套", "Gloves"), easy("围巾", "Scarf"), easy("口罩", "Face mask"), easy("牙膏", "Toothpaste"), easy("梳子", "Comb"),
  // easy: out and about
  easy("篮球", "Basketball"), easy("足球", "Soccer ball"), easy("滑板", "Skateboard"), easy("帐篷", "Tent"), easy("火车", "Train"),
  easy("公交车", "Bus"), easy("卡车", "Truck"), easy("直升机", "Helicopter"), easy("火箭", "Rocket"), easy("潜水艇", "Submarine"),
  easy("摩托车", "Motorcycle"), easy("红绿灯", "Traffic light"),
  // easy: nature and other things
  easy("山", "Mountain"), easy("雪花", "Snowflake"), easy("闪电", "Lightning"), easy("火", "Fire"), easy("树叶", "Leaf"),
  easy("仙人掌", "Cactus"), easy("向日葵", "Sunflower"), easy("玫瑰", "Rose"), easy("贝壳", "Seashell"), easy("城堡", "Castle"),
  easy("风车", "Windmill"), easy("王冠", "Crown"), easy("机器人", "Robot"), easy("外星人", "Alien"), easy("鬼", "Ghost"),
  easy("宝箱", "Treasure chest"), easy("地球", "Earth"), easy("钢琴", "Piano"), easy("鼓", "Drum"), easy("麦克风", "Microphone"),
  easy("锤子", "Hammer"), easy("梯子", "Ladder"), easy("垃圾桶", "Trash can"), easy("骰子", "Dice"), easy("灯笼", "Lantern"),

  // medium: people and creatures
  mid("医生", "Doctor"), mid("警察", "Police officer"), mid("厨师", "Chef"), mid("老师", "Teacher"), mid("魔术师", "Magician"),
  mid("小丑", "Clown"), mid("美人鱼", "Mermaid"), mid("吸血鬼", "Vampire"), mid("超级英雄", "Superhero"), mid("忍者", "Ninja"),
  mid("农民", "Farmer"), mid("画家", "Painter"), mid("侦探", "Detective"), mid("国王", "King"), mid("公主", "Princess"),
  mid("新娘", "Bride"), mid("婴儿", "Baby"), mid("双胞胎", "Twins"), mid("圣诞老人", "Santa Claus"), mid("木乃伊", "Mummy"),
  mid("僵尸", "Zombie"), mid("独角兽", "Unicorn"),
  // medium: doing things
  mid("跳舞", "Dancing"), mid("唱歌", "Singing"), mid("游泳", "Swimming"), mid("跑步", "Running"), mid("跳绳", "Jump rope"),
  mid("拔河", "Tug of war"), mid("捉迷藏", "Hide and seek"), mid("冲浪", "Surfing"), mid("潜水", "Scuba diving"), mid("骑马", "Horse riding"),
  mid("跳伞", "Skydiving"), mid("蹦极", "Bungee jumping"), mid("下棋", "Playing chess"), mid("打保龄球", "Bowling"), mid("拍照", "Taking a photo"),
  mid("做饭", "Cooking"), mid("洗碗", "Washing dishes"), mid("扫地", "Sweeping the floor"), mid("遛狗", "Walking the dog"), mid("购物", "Shopping"),
  mid("排队", "Waiting in line"), mid("打电话", "Phone call"), mid("刷手机", "Scrolling"), mid("打游戏", "Gaming"), mid("看电影", "Watching a movie"),
  mid("发呆", "Zoning out"), mid("打呼噜", "Snoring"), mid("做梦", "Dreaming"), mid("打太极", "Tai chi"), mid("舞狮", "Lion dance"),
  mid("干杯", "Cheers"), mid("喝醉", "Getting drunk"), mid("下班", "Clocking out"),
  // medium: days and mishaps
  mid("生日派对", "Birthday party"), mid("圣诞节", "Christmas"), mid("万圣节", "Halloween"), mid("中秋节", "Mid-Autumn Festival"), mid("情人节", "Valentine's Day"),
  mid("毕业", "Graduation"), mid("面试", "Job interview"), mid("开会", "Meeting"), mid("迟到", "Running late"), mid("停电", "Power outage"),
  mid("爆胎", "Flat tire"), mid("晕车", "Carsickness"), mid("抽筋", "Cramp"), mid("打针", "Getting a shot"), mid("拔牙", "Pulling a tooth"),
  // medium: places
  mid("医院", "Hospital"), mid("动物园", "Zoo"), mid("游乐园", "Amusement park"), mid("图书馆", "Library"), mid("超市", "Supermarket"),
  mid("海滩", "Beach"), mid("沙漠", "Desert"), mid("森林", "Forest"), mid("瀑布", "Waterfall"), mid("小岛", "Island"),
  mid("金字塔", "Pyramid"), mid("长城", "Great Wall"), mid("埃菲尔铁塔", "Eiffel Tower"), mid("自由女神像", "Statue of Liberty"), mid("鬼屋", "Haunted house"),
  // medium: Vancouver and Canada
  mid("狮门大桥", "Lions Gate Bridge"), mid("斯坦利公园", "Stanley Park"), mid("冰球", "Hockey"), mid("枫糖浆", "Maple syrup"), mid("图腾柱", "Totem pole"),
  mid("加拿大鹅", "Canada goose"),
  // medium: up in the sky, out in the weather
  mid("雪崩", "Avalanche"), mid("龙卷风", "Tornado"), mid("日落", "Sunset"), mid("流星", "Shooting star"), mid("日食", "Solar eclipse"),
  mid("黑洞", "Black hole"), mid("雪橇", "Sled"),

  // hard: feelings and ideas
  hard("后悔", "Regret"), hard("孤独", "Loneliness"), hard("幸福", "Happiness"), hard("紧张", "Nervous"), hard("愤怒", "Anger"),
  hard("害羞", "Shy"), hard("无聊", "Boredom"), hard("希望", "Hope"), hard("秘密", "Secret"), hard("谎言", "Lie"),
  hard("时间", "Time"), hard("回忆", "Memory"), hard("运气", "Luck"), hard("自我怀疑", "Self-doubt"), hard("完美主义", "Perfectionism"),
  hard("心累", "Emotionally drained"),
  // hard: love
  hard("初恋", "First love"), hard("失恋", "Heartbreak"), hard("暗恋", "Secret crush"), hard("一见钟情", "Love at first sight"), hard("异地恋", "Long-distance relationship"),
  hard("分手", "Breakup"), hard("恋爱脑", "Head over heels"),
  // hard: work
  hard("背锅", "Taking the blame"), hard("甩锅", "Passing the buck"), hard("裸辞", "Quitting on a whim"), hard("跳槽", "Job hopping"), hard("加薪", "Pay raise"),
  hard("炒鱿鱼", "Getting fired"), hard("拍马屁", "Sucking up"), hard("走后门", "Pulling strings"), hard("年终奖", "Year-end bonus"), hard("周一综合症", "Monday blues"),
  hard("头脑风暴", "Brainstorm"),
  // hard: online and everyday life
  hard("吃瓜", "Watching the drama"), hard("种草", "Tempted to buy"), hard("拔草", "Not worth the hype"), hard("割韭菜", "Fleecing newbies"), hard("薅羊毛", "Freebie hunting"),
  hard("剁手", "Shopping spree"), hard("双十一", "Singles' Day"), hard("打卡", "Check-in"), hard("吃货", "Foodie"), hard("学霸", "Top student"),
  hard("宅男", "Homebody"), hard("颜值", "Good looks"), hard("吃土", "Broke"), hard("精致穷", "Broke but fancy"), hard("报复性熬夜", "Revenge bedtime procrastination"),
  hard("尬聊", "Awkward small talk"), hard("冷场", "Awkward silence"), hard("气氛组", "Hype squad"), hard("社牛", "Social butterfly"), hard("熊孩子", "Naughty kid"),
  hard("夜猫子", "Night owl"), hard("起床气", "Morning grumpiness"), hard("路痴", "No sense of direction"), hard("吹牛", "Bragging"), hard("放鸽子", "Standing someone up"),
  hard("金鱼记忆", "Goldfish memory"),
  // hard: a drink too many
  hard("断片", "Blacking out"), hard("微醺", "Tipsy"), hard("拼酒", "Drinking contest"), hard("酒后吐真言", "Drunk honesty"),
  // hard: sayings
  hard("对牛弹琴", "Talking to a wall"), hard("画蛇添足", "Overdoing it"), hard("守株待兔", "Waiting for luck"), hard("井底之蛙", "Frog in a well"), hard("亡羊补牢", "Better late than never"),
  hard("一石二鸟", "Two birds with one stone"), hard("杞人忧天", "Worrying for nothing"), hard("掩耳盗铃", "Fooling yourself"), hard("鸡飞狗跳", "Total chaos"), hard("七上八下", "On pins and needles"),
  hard("雪中送炭", "Help in hard times"), hard("锦上添花", "Icing on the cake"), hard("望梅止渴", "Wishful thinking"), hard("喜极而泣", "Tears of joy"),
  // hard: strange things
  hard("灵魂出窍", "Out-of-body experience"), hard("时间旅行", "Time travel"), hard("平行宇宙", "Parallel universe"), hard("似曾相识", "Deja vu"), hard("鬼打墙", "Going in circles"),
  hard("蝴蝶效应", "Butterfly effect"), hard("多米诺骨牌", "Domino effect"), hard("墨菲定律", "Murphy's law"),
];
