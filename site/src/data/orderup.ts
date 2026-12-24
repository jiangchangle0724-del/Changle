/**
 * 暗号上菜 · Order Up's words: what is written on the lids. Two lists, one for each language, each written for its
 * own (nothing here is a translation of anything): things you can picture, most of them with a second meaning to
 * hang a clue on. No word has more than four characters (eight letters): it has to be read on a lid on a small phone.
 * Clean enough for a family's table.
 */
import type { Lang } from "../i18n";

const words = (s: string) => s.trim().split(/\s+/).map((w) => w.replaceAll("_", " "));

const ZH = words(`
火锅 饺子 汤圆 油条 豆腐 月饼 粽子 冰棍 西瓜 苹果 香蕉 柠檬 辣椒 大蒜 生姜 土豆 白菜 蘑菇 花生 芝麻
鸡蛋 牛奶 蜂蜜 面包 蛋糕 糖葫芦 奶茶 咖啡 可乐 酱油 筷子 勺子 菜刀 砧板 蒸笼 高压锅 冰箱 烤箱 围裙 保温杯
菠萝 榴莲 石榴 葡萄 樱桃 核桃 玉米 南瓜 茄子 黄瓜 莲藕 竹笋 海带 螃蟹 龙虾 章鱼 带鱼 生蚝 泡面 锅巴
老虎 兔子 孔雀 乌龟 蜗牛 骆驼 熊猫 狐狸 刺猬 长颈鹿 斑马 企鹅 海豚 鲸鱼 鲨鱼 猫头鹰 啄木鸟 蝙蝠 蝴蝶 蜻蜓
蚊子 蚂蚁 蜘蛛 青蛙 鳄鱼 壁虎 公鸡 山羊 黄牛 猴子 大象 狮子 松鼠 海星 水母 蚕 恐龙 凤凰 麒麟 鹦鹉
医生 护士 司机 警察 厨师 老师 裁判 导演 演员 木匠 渔夫 猎人 间谍 海盗 侦探 皇帝 公主 和尚 魔术师 宇航员
小丑 保安 快递员 新郎 双胞胎 稻草人 雪人 机器人 外星人 木乃伊 吸血鬼 僵尸 财神 月老 观众 冠军 替身 房东 邻居 实习生
长城 金字塔 灯塔 教堂 城堡 监狱 医院 银行 学校 图书馆 电影院 菜市场 网吧 当铺 澡堂 理发店 加油站 动物园 游乐场 博物馆
车站 机场 码头 隧道 天桥 电梯 阳台 地下室 厕所 厨房 操场 工地 寺庙 树屋 迷宫 沙漠 火山 瀑布 冰川 岛屿
森林 草原 温泉 悬崖 山洞 河 海滩 彩虹 闪电 流星 月亮 太阳 台风 地震 雾 霜 影子 银河 黑洞 极光
飞机 火车 地铁 自行车 潜水艇 火箭 热气球 救护车 拖拉机 三轮车 帆船 缆车 滑板 轮椅 方向盘 刹车 红绿灯 斑马线 车票 护照
手机 电脑 键盘 鼠标 耳机 麦克风 相机 充电器 遥控器 闹钟 手表 灯泡 蜡烛 手电筒 打火机 电池 插座 天线 二维码 密码
雨伞 眼镜 口罩 手套 围巾 帽子 袜子 拖鞋 高跟鞋 皮带 领带 西装 旗袍 校服 睡衣 纽扣 拉链 口袋 钱包 行李箱
戒指 项链 耳环 口红 镜子 梳子 牙刷 毛巾 肥皂 浴缸 马桶 枕头 被子 蚊帐 沙发 板凳 摇椅 抽屉 窗帘 地毯
钥匙 锁 锤子 钉子 剪刀 针 绳子 梯子 斧头 弹簧 齿轮 磁铁 胶水 气球 风筝 陀螺 积木 秋千 滑梯 娃娃机
钢琴 吉他 二胡 笛子 鼓 唢呐 喇叭 口哨 唱片 话筒架 舞台 面具 皮影 剧本 弹幕 广告 漫画 邮票 明信片 报纸
篮球 足球 乒乓球 羽毛球 台球 保龄球 网 拳击 射箭 跳绳 游泳 滑雪 举重 太极 围棋 象棋 麻将 扑克 骰子 奖杯
铅笔 毛笔 橡皮 尺子 粉笔 黑板 书包 字典 地图 地球仪 放大镜 望远镜 显微镜 算盘 信封 印章 日历 作业 试卷 毕业证
红包 鞭炮 灯笼 春联 对联 窗花 烟花 香炉 压岁钱 生肖 舞狮 龙舟 花轿 喜糖 请帖 蜡像 圣诞树 礼物 彩票 股票
金子 钻石 煤 石油 玻璃 橡胶 丝绸 棉花 竹子 仙人掌 向日葵 玫瑰 荷花 柳树 枫叶 种子 树根 蒲公英 含羞草 灵芝
雀斑 骨头 牙齿 舌头 眉毛 胡子 酒窝 肚脐 膝盖 拳头 指纹 心脏 影帝 鬼脸 疫苗 石膏 绷带 听诊器 体温计 创可贴
`);

const EN = words(`
Anchor Apple Apron Arch Arrow Atlas Badge Bagel Ball Balloon Bamboo Banana Band Bank Bark Barn Basket Bat Beach Beacon
Bean Bear Beetle Bell Belt Bench Bishop Blanket Block Board Bolt Bone Boot Bottle Bow Bowl Box Brain Bread Bridge
Brush Bucket Bug Bulb Bun Butter Button Cabin Cable Cactus Cage Cake Camel Camera Candle Cannon Canvas Cap Cape Captain
Card Carpet Carrot Case Cast Castle Cat Cave Chain Chair Chalk Check Cheese Cherry Chest Chip Circus Clam Clock Cloud
Clover Club Coach Coat Coconut Coffee Coin Comet Compass Cone Cook Copper Coral Corn Cotton Counter Court Crab Crane Cricket
Crow Crown Cube Cup Curtain Dance Dart Deck Deer Desert Desk Diamond Diary Dice Dish Doctor Dolphin Donut Door Dough
Dragon Drain Draft Dress Drill Drum Duck Dust Eagle Ear Echo Egg Elbow Elevator Engine Eraser Eye Fair Falcon Fan
Farm Feather Fence Ferry Fiddle File Film Finger Fire Fish Flag Flash Flea Float Flute Fly Foil Foot Fork Fountain
Fox Frame Freezer Frog Garden Garlic Gate Gear Ghost Giant Ginger Glass Glove Glue Goat Gold Goose Grape Grass Grill
Guitar Gum Hammer Hammock Harp Hat Hawk Heart Helmet Hive Honey Hood Hook Horn Horse Hose Hotel Ice Iron Island
Ivory Jacket Jam Jar Jelly Jet Joker Judge Jungle Kettle Key King Kite Knight Knot Ladder Lamp Lantern Laser Leaf
Lemon Lens Letter Library Light Line Lion Lobster Lock Log Lunch Magnet Mail Mango Map Marble March Mask Match Maze
Medal Melon Mercury Mill Mine Mirror Mole Monkey Moon Mop Mosquito Moth Mouse Mouth Mud Mug Mule Museum Mushroom Nail
Napkin Needle Nest Net Ninja Noodle Nose Note Nurse Nut Oar Octopus Oil Olive Onion Opera Orange Orbit Organ Oven
Owl Oyster Paint Palm Pan Panda Paper Parade Park Parrot Party Pasta Patch Peach Pearl Pen Pepper Piano Pickle Pie
Pilot Pin Pipe Pirate Pitch Pizza Planet Plate Plug Pocket Pool Popcorn Port Post Potato Press Prince Pumpkin Punch Puppet
Purse Puzzle Pyramid Queen Quilt Rabbit Racket Radio Rail Rainbow Ramp Ranger Razor Record Ribbon Rice Ring River Robot Rocket
Roll Roof Root Rope Rose Ruler Saddle Safe Sail Salt Sand Sauce Saw Scale Scarf School Screen Seal Seed
Shadow Shark Shell Ship Shoe Shower Skate Skull Slide Snail Snake Soap Sock Soup Spider Sponge Spoon Spring Spy Squash
Stamp Star Steam Straw String Suit Swan Swing Sword Table Tail Tango Tap Tape Taxi Tea Temple Tent Ticket Tiger Toaster Tower Trap
`);

/** 温哥华: a pack of its own in each language. */
const ZH_VAN = words(`
海狸 天车 点心 雨伞 枫糖 冰球 三文鱼 缆桥 海鸥 浣熊 黑熊 灰熊 虎鲸 海豹 白头鹰 加拿大鹅 露营 皮划艇 单板 瑜伽裤
雨靴 冲锋衣 蒸汽钟 图腾柱 狮门桥 海堤 水上飞机 渡轮 夜市 早茶 烧腊 珍珠奶茶 寿司 拉面 云吞面 菠萝包 蓝莓 樱花 雪松 苔藓
野火 帐篷 豪宅 半地下室 房租 小费 二手店 图书证 枫叶卡 滑雪场 步道 篝火 观鲸 灯塔公园 直升机 电影片场 龙舟赛 唐人街 甜甜圈 热狗车
`);
const EN_VAN = words(`
Beaver Skytrain Dim_sum Umbrella Maple Hockey Salmon Seawall Seagull Raccoon Orca Loonie Toonie Toque Poutine Sushi Kayak Ferry Totem Cedar
Raincoat Puddle Drizzle Whistler Gondola Seaplane Mountie Moose Goose Grizzly Inukshuk Bannock Blueberry Donut Condo Rent Barista Yoga_mat Longboard Snowshoe
Campfire Marmot Heron Lumber Harbour Sandbar Hoodie Tide_pool Blossom Moss Bubble_tea Night_bus Film_set Food_cart Thrift Zipline Canuck Driftwood Wildfire Paddle
`);

export type Pack = "all" | "van";
export const ORDER_WORDS: Record<Lang, Record<Pack, readonly string[]>> = { zh: { all: ZH, van: ZH_VAN }, en: { all: EN, van: EN_VAN } };
