/**
 * 接头暗号 · Passphrase's words: what is written on the cards. Two lists, one for each language, each written for its
 * own (nothing here is a translation of anything). What makes a good one: more than one meaning, or a lot of things
 * it brings to mind, so that one clue can string together cards that have nothing to do with each other. Things,
 * places, trades, animals, people and a few ideas. Short enough to read on a card on a small phone, and clean enough
 * for a family's table.
 */
import type { Lang } from "../i18n";

const words = (s: string) => s.trim().split(/\s+/).map((w) => w.replaceAll("_", " "));

const ZH = words(`
包袱 苹果 东风 后台 黄牛 鸽子 备胎 小米 杜鹃 长城 火车 泡沫 天线 充电 账号 窗口 菜鸟 老虎 蚂蚁 天猫
海带 白菜 土豆 豆腐 辣椒 花生 柠檬 西瓜 香蕉 咸鱼 螃蟹 泡面 馒头 汤圆 月饼 粽子 油条 火锅 烧饼 麻花
面包 蛋糕 鸡蛋 牛奶 蜂蜜 咖啡 白酒 酱油 味精 米饭 冰棍 奶茶 瓜子 口香糖 罐头 番茄 核桃 葡萄 芝麻 生姜
公鸡 猴子 孔雀 乌龟 蜗牛 骆驼 熊猫 狐狸 刺猬 斑马 企鹅 海豚 鲨鱼 蝙蝠 蝴蝶 青蛙 鳄鱼 山羊 大象 狮子
恐龙 凤凰 鹦鹉 蜘蛛 蚊子 啄木鸟 猫头鹰 水母 章鱼 蜜蜂 喜鹊 乌鸦 绵羊 蚯蚓 变色龙 寄居蟹 金鱼 天鹅 蟑螂 松鼠
医生 司机 警察 厨师 老师 裁判 导演 主播 木匠 渔夫 猎人 海盗 侦探 皇帝 公主 和尚 魔术师 宇航员 小丑
保安 快递员 新郎 双胞胎 稻草人 雪人 机器人 外星人 木乃伊 吸血鬼 僵尸 财神 月老 观众 冠军 替身 房东 邻居 实习生 媒婆
秘书 律师 护士 农民 诗人 将军 士兵 骗子 明星 粉丝 新娘 乞丐 裁缝 模特 翻译 记者 船长 巫婆 圣诞老人
银行 医院 学校 监狱 法院 图书馆 电影院 菜市场 网吧 当铺 澡堂 理发店 加油站 动物园 游乐场 博物馆 教堂 城堡 灯塔 金字塔
车站 机场 码头 隧道 天桥 电梯 阳台 地下室 厕所 厨房 操场 工地 寺庙 迷宫 沙漠 火山 瀑布 冰川 岛屿 悬崖
森林 草原 温泉 山洞 海滩 江湖 舞台 战场 赛道 幼儿园 仓库 总部 前线 终点 十字路口 故宫 北极 月球 农村 屋顶
彩虹 闪电 流星 太阳 台风 地震 雾 霜 影子 银河 黑洞 极光 潮水 冰雹 雷 露水 沙尘暴 漩涡 泥石流 春天
飞机 地铁 自行车 潜水艇 火箭 热气球 救护车 拖拉机 三轮车 帆船 缆车 轮椅 方向盘 刹车 红绿灯 斑马线 车票 护照 驾照 行李
手机 电脑 键盘 鼠标 耳机 麦克风 相机 遥控器 闹钟 手表 灯泡 蜡烛 手电筒 打火机 电池 插座 二维码 密码 病毒 防火墙
雨伞 眼镜 口罩 手套 围巾 帽子 袜子 拖鞋 高跟鞋 皮带 领带 西装 旗袍 校服 睡衣 纽扣 拉链 口袋 钱包 绿帽子
戒指 项链 口红 镜子 梳子 牙刷 毛巾 肥皂 浴缸 马桶 枕头 被子 沙发 板凳 摇篮 抽屉 窗帘 地毯 屏风 保险箱
钥匙 锤子 钉子 剪刀 绳子 梯子 斧头 弹簧 齿轮 磁铁 胶水 气球 风筝 陀螺 积木 秋千 滑梯 娃娃机 筷子 菜刀
钢琴 吉他 二胡 鼓 唢呐 喇叭 口哨 唱片 面具 皮影 剧本 弹幕 广告 漫画 邮票 明信片 报纸 头条 封面 片尾
足球 乒乓球 台球 保龄球 拳击 射箭 跳绳 滑雪 太极 围棋 象棋 麻将 扑克 骰子 奖杯 金牌 点球 守门员 替补 哨子
铅笔 橡皮 尺子 粉笔 黑板 书包 字典 地图 地球仪 放大镜 望远镜 算盘 信封 印章 日历 作业 试卷 答案 标点 草稿
红包 鞭炮 灯笼 对联 烟花 压岁钱 生肖 舞狮 龙舟 花轿 喜糖 请帖 蜡像 圣诞树 礼物 彩票 股票 发票 欠条 遗嘱
骨头 舌头 眉毛 胡子 酒窝 肚脐 膝盖 拳头 指纹 心脏 脑袋 牙齿 汗水 眼泪 秘密 梦 命运 运气 时间 记忆
金子 钻石 石油 玻璃 橡胶 丝绸 棉花 竹子 仙人掌 向日葵 玫瑰 荷花 枫叶 种子 树根 蒲公英 含羞草 灵芝 人参 毒药
面子 后门 靠山 台阶 门槛 底牌 王牌 马甲 水军 段子 冷板凳 鸡汤 门路 老铁 干货 黑马 炮灰 绊脚石 导火索 紧箍咒
`);

const EN = words(`
Anchor Apron Arch Arrow Atlas Badge Bail Ball Balloon Bamboo Band Bank Bar Bark Barrel Bat Battery Beam Bear Bed
Beetle Bell Belt Bench Bill Bishop Blade Blanket Block Board Bolt Bond Boom Boot Bow Bowl Box Brain Branch Bridge
Brush Bubble Bucket Bug Bulb Button Cabin Cable Cactus Camel Canvas Cape Card Case Cast Castle Cave Cell Chain
Chair Chalk Change Charge Charm Check Chest Chip Circus Clam Class Clock Cloud Clove Club Coach Coat Code Comet Compass
Cone Copper Coral Corn Counter Court Crab Craft Crane Cricket Crown Cube Current Curtain Dart Date Deck Deed Desert Diamond
Dice Dish Dock Doctor Dough Draft Dragon Drain Draw Dress Drill Drive Drum Duck Dust Eagle Echo Egg Elbow Engine
Exchange Fair Falcon Fan Fare Farm Fence Ferry Fiddle Field Figure File Film Fire Flag Flash Flight Float Foil Fool
Foot Fork Foundation Fountain Fox Frame Freezer Frog Fuse Game Garden Gear Ghost Giant Ginger Glass Glove Glue Gold Grain
Grave Grill Ground Guard Gum Hammer Hand Harp Hatch Hawk Heart Helmet Hide Hive Hood Hook Horn Horse Host Hour
Ice Iron Island Ivory Jam Jar Jersey Jet Joint Joker Judge Jungle Key Kid King Kite Knight Knot Lace Ladder
Lamb Lamp Land Lap Laser Launch Lead League Leaf Lemon Lens Letter Library Lift Light Line Lion Litter Lobster Lock
Log Lot Luck Magnet Mail Mammoth Mango Map Marble March Mark Mask Match Maze Medal Memory Mercury Mill Mine Mint
Mirror Model Mole Monkey Mood Moon Mosquito Moth Mouse Mouth Mud Mug Mummy Museum Nail Needle Nest Net Ninja Note
Novel Nurse Nut Oil Opera Orange Orbit Order Organ Oven Owl Pack Paddle Page Paint Palm Pan Panel Park Party
Pass Patch Patient Pearl Pen Permit Piano Pickle Pie Pilot Pinch Pipe Pirate Pitch Plane Plant Plate Play Plot Plug
Poet Point Poker Pole Pool Port Post Pound Present Press Prince Prompt Prune Pumpkin Punch Pupil Puppet Queen Quilt Race
Racket Radio Rail Ranger Rap Record Reef Ring River Robot Rock Rocket Roll Root Rose Row Ruler Rumor Saddle Safe
Sail Salt Saw Scale School Screen Seal Season Secret Sentence Shadow Shark Shed Shell Shift Ship Shower Skate Sketch Skull
Slide Slip Smoke Snail Snake Soap Sole Speaker Spell Spider Spoke Sponge Spring Squash Stable Staff Stage Stamp Star
State Steam Stick Stock Storm Story Strike String Suit Swallow Swing Sword Table Tail Tank Tap Tape Temple Tent Tie
Tiger Tip Toast Torch Tower Track Trap Treasure Trial Trick Triangle Trip Trunk Tune Turkey Twin Umpire Vacuum Vault Violet
Volume Wake Watch Wave Web Well Whale Wheel Whip Widow Wing Witch Yard Yarn Zebra Zero
`);

/** 温哥华: mixed in only when somebody asks for it. */
const ZH_VAN = words(`
海狸 天车 点心 雨衣 枫糖 冰球 三文鱼 缆桥 海鸥 浣熊 黑熊 灰熊 虎鲸 海豹 白头鹰 加拿大鹅 露营 皮划艇 单板 瑜伽裤
雨靴 冲锋衣 蒸汽钟 图腾柱 狮门桥 海堤 水上飞机 渡轮 夜市 早茶 烧腊 珍珠奶茶 寿司 拉面 云吞面 菠萝包 蓝莓 樱花 雪松 苔藓
野火 帐篷 豪宅 半地下室 房租 小费 二手店 图书证 枫叶卡 滑雪场 步道 篝火 观鲸 灯塔公园 直升机 电影片场 龙舟赛 唐人街 甜甜圈 热狗车
`);
const EN_VAN = words(`
Beaver Skytrain Dim_sum Umbrella Maple Hockey Salmon Seawall Seagull Raccoon Orca Loonie Toonie Toque Poutine Sushi Kayak Gastown Totem Cedar
Raincoat Puddle Drizzle Whistler Gondola Seaplane Mountie Moose Goose Grizzly Inukshuk Bannock Blueberry Donut Condo Rent Barista Yoga_mat Longboard Snowshoe
Campfire Marmot Heron Lumber Harbour Sandbar Hoodie Tide_pool Blossom Moss Bubble_tea Night_bus Film_set Food_cart Thrift Zipline Canuck Driftwood Wildfire Granville
`);

export type Pack = "all" | "van";
export const PASS_WORDS: Record<Lang, Record<Pack, readonly string[]>> = { zh: { all: ZH, van: ZH_VAN }, en: { all: EN, van: EN_VAN } };

/**
 * The same thing in both languages, for a table that mixes them: the two are never on it together, and one is no
 * clue for the other. Only words that are on a card in one language at least.
 */
export const SAME = new Map(
  `苹果 apple|银行 bank|钥匙 key|国王 king|女王 queen|皇后 queen|王后 queen|心脏 heart|心 heart|手机 phone|月亮 moon|月球 moon|星星 star|明星 star|太阳 sun|乌龟 turtle|老虎 tiger|狮子 lion|大象 elephant|斑马 zebra|蜘蛛 spider|章鱼 octopus|鲨鱼 shark|海豚 dolphin|熊猫 panda|狐狸 fox|蝙蝠 bat|蝴蝶 butterfly|青蛙 frog|骆驼 camel|猴子 monkey|孔雀 peacock|企鹅 penguin|鳄鱼 crocodile|山羊 goat|猫头鹰 owl|恐龙 dinosaur|凤凰 phoenix|鹦鹉 parrot|蚊子 mosquito|水母 jellyfish|蜜蜂 bee|乌鸦 crow|天鹅 swan|松鼠 squirrel|螃蟹 crab|蜗牛 snail|绵羊 sheep|蟑螂 cockroach|熊 bear|鸭子 duck|老鹰 eagle|鹰 hawk|猎鹰 falcon|马 horse|鲸鱼 whale|蛇 snake|龙 dragon|老鼠 mouse|鼠标 mouse|飞蛾 moth|甲虫 beetle|羊羔 lamb|火鸡 turkey|燕子 swallow|蟋蟀 cricket|龙虾 lobster|医生 doctor|护士 nurse|警察 police|老师 teacher|厨师 chef|律师 lawyer|侦探 detective|海盗 pirate|间谍 spy|特工 spy|皇帝 emperor|公主 princess|王子 prince|魔术师 magician|宇航员 astronaut|小丑 clown|机器人 robot|吸血鬼 vampire|僵尸 zombie|木乃伊 mummy|稻草人 scarecrow|雪人 snowman|外星人 alien|巫婆 witch|女巫 witch|船长 captain|队长 captain|士兵 soldier|将军 general|骑士 knight|法官 judge|教练 coach|飞行员 pilot|诗人 poet|忍者 ninja|鬼 ghost|巨人 giant|裁判 umpire|双胞胎 twin|病人 patient|医院 hospital|学校 school|监狱 prison|图书馆 library|教堂 church|城堡 castle|灯塔 lighthouse|金字塔 pyramid|机场 airport|车站 station|隧道 tunnel|桥 bridge|电梯 elevator|厨房 kitchen|迷宫 maze|沙漠 desert|火山 volcano|瀑布 waterfall|岛屿 island|岛 island|森林 forest|海滩 beach|舞台 stage|故宫 palace|农场 farm|花园 garden|公园 park|博物馆 museum|寺庙 temple|塔 tower|河 river|山洞 cave|丛林 jungle|港口 port|码头 dock|彩虹 rainbow|闪电 lightning|雷 thunder|春天 spring|弹簧 spring|影子 shadow|云 cloud|浪 wave|波浪 wave|冰 ice|火 fire|烟 smoke|风暴 storm|彗星 comet|飞机 plane|火车 train|自行车 bicycle|自行车 bike|火箭 rocket|潜水艇 submarine|船 ship|渡轮 ferry|轮子 wheel|发动机 engine|电脑 computer|键盘 keyboard|相机 camera|电池 battery|蜡烛 candle|灯泡 bulb|灯 lamp|密码 password|密码 code|病毒 virus|闹钟 clock|钟 clock|手表 watch|收音机 radio|激光 laser|磁铁 magnet|锤子 hammer|钉子 nail|指甲 nail|剪刀 scissors|绳子 rope|梯子 ladder|斧头 axe|锯子 saw|锁 lock|胶水 glue|气球 balloon|风筝 kite|雨伞 umbrella|眼镜 glasses|手套 glove|围巾 scarf|帽子 hat|皇冠 crown|皮带 belt|领带 tie|西装 suit|纽扣 button|按钮 button|口袋 pocket|戒指 ring|镜子 mirror|梳子 comb|肥皂 soap|枕头 pillow|沙发 sofa|窗帘 curtain|地毯 carpet|椅子 chair|桌子 table|床 bed|被子 quilt|毯子 blanket|盒子 box|钢琴 piano|吉他 guitar|鼓 drum|竖琴 harp|歌剧 opera|唱片 record|面具 mask|木偶 puppet|邮票 stamp|报纸 newspaper|漫画 comic|足球 football|足球 soccer|拳击 boxing|射箭 archery|滑雪 ski|国际象棋 chess|扑克 poker|骰子 dice|奖杯 trophy|金牌 medal|奖牌 medal|铅笔 pencil|橡皮 eraser|尺子 ruler|粉笔 chalk|字典 dictionary|地图 map|信封 envelope|信 letter|日历 calendar|作业 homework|礼物 gift|礼物 present|彩票 lottery|骨头 bone|舌头 tongue|眉毛 eyebrow|胡子 beard|膝盖 knee|拳头 fist|牙齿 tooth|牙齿 teeth|大脑 brain|脑袋 head|手 hand|嘴 mouth|肘 elbow|脚 foot|秘密 secret|梦 dream|运气 luck|时间 time|记忆 memory|命运 fate|命运 destiny|金子 gold|黄金 gold|钻石 diamond|石油 oil|玻璃 glass|丝绸 silk|棉花 cotton|竹子 bamboo|仙人掌 cactus|玫瑰 rose|种子 seed|树根 root|叶子 leaf|毒药 poison|柠檬 lemon|西瓜 watermelon|香蕉 banana|葡萄 grape|芒果 mango|橙子 orange|南瓜 pumpkin|番茄 tomato|土豆 potato|辣椒 pepper|辣椒 chili|生姜 ginger|花生 peanut|坚果 nut|核桃 walnut|玉米 corn|面包 bread|蛋糕 cake|鸡蛋 egg|牛奶 milk|蜂蜜 honey|咖啡 coffee|盐 salt|吐司 toast|泡沫 bubble|泡泡 bubble|广告 advertisement|太极 taichi|陷阱 trap|宝藏 treasure|剑 sword|锚 anchor|箭 arrow|徽章 badge|蝴蝶结 bow|帐篷 tent|旗子 flag|喷泉 fountain|蜂巢 hive|珊瑚 coral|珍珠 pearl|贝壳 shell|指南针 compass|放大镜 magnifier|望远镜 telescope|海狸 beaver|冰球 hockey|三文鱼 salmon|海鸥 seagull|浣熊 raccoon|虎鲸 orca|寿司 sushi|蓝莓 blueberry|雪松 cedar|苔藓 moss|樱花 blossom|野火 wildfire|篝火 campfire|房租 rent|甜甜圈 donut|皮划艇 kayak|珍珠奶茶 bubble tea|奶茶 bubble tea|天车 skytrain|点心 dim sum|枫叶 maple|海堤 seawall|图腾柱 totem|水上飞机 seaplane|加拿大鹅 goose`
    .split("|")
    .map((p): [string, string] => [p, p.slice(p.indexOf(" ") + 1)])
    .map(([p, en]) => [`${p.slice(0, p.indexOf(" "))}|${en}`, true]),
);
