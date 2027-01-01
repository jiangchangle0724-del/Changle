/**
 * 接头暗号 · Passphrase's words: what is written on the blinds. Two languages, each written for its own (nothing here is
 * a translation of anything), and in packs: the everyday ones are always there, the rest are mixed in when somebody asks for
 * them. What makes a good one: more than one meaning, or a lot of things it brings to mind, so that one clue can string
 * together words that have nothing to do with each other. Short enough to read on a small phone.
 *
 * All but one are clean enough for a family's table. `night` is for grown-ups: it is played by itself, with nothing of the
 * others in it (so no school and no nursery beside its words), after somebody has said that everybody here is an adult, and never in family mode.
 *
 * New words go at the end of a list (keycode.ts writes a word down by its place).
 */
import type { Lang } from "../i18n";

const words = (s: string) => s.trim().split(/\s+/).map((w) => w.replaceAll("_", " "));

const ZH = words(`
包袱 苹果 东风 后台 黄牛 鸽子 备胎 小米 杜鹃 长城 火车 泡沫 天线 充电 账号 窗口 菜鸟 老虎 蚂蚁 天猫
海带 白菜 土豆 豆腐 辣椒 花生 柠檬 西瓜 香蕉 咸鱼 螃蟹 泡面 馒头 汤圆 月饼 粽子 油条 火锅 烧饼 麻花
面包 蛋糕 鸡蛋 牛奶 蜂蜜 咖啡 白酒 酱油 味精 米饭 冰棍 奶茶 瓜子 口香糖 罐头 番茄 核桃 葡萄 芝麻 生姜
公鸡 猴子 孔雀 乌龟 蜗牛 骆驼 熊猫 狐狸 刺猬 斑马 企鹅 海豚 鲨鱼 蝙蝠 蝴蝶 青蛙 鳄鱼 山羊 大象 狮子
恐龙 凤凰 鹦鹉 蜘蛛 蚊子 啄木鸟 猫头鹰 水母 章鱼 蜜蜂 喜鹊 乌鸦 绵羊 蚯蚓 变色龙 寄居蟹 金鱼 天鹅 蟑螂 松鼠
医生 司机 警察 厨师 老师 裁判 导演 主播 木匠 渔夫 猎人 海盗 侦探 皇帝 公主 和尚 魔术师 宇航员 小丑 保安
快递员 新郎 双胞胎 稻草人 雪人 机器人 外星人 木乃伊 吸血鬼 僵尸 财神 月老 观众 冠军 替身 房东 邻居 实习生 媒婆 秘书
律师 护士 农民 诗人 将军 士兵 骗子 明星 粉丝 新娘 乞丐 裁缝 模特 翻译 记者 船长 巫婆 圣诞老人 银行 医院
学校 监狱 法院 图书馆 电影院 菜市场 网吧 当铺 澡堂 理发店 加油站 动物园 游乐场 博物馆 教堂 城堡 灯塔 金字塔 车站 机场
码头 隧道 天桥 电梯 阳台 地下室 厕所 厨房 操场 工地 寺庙 迷宫 沙漠 火山 瀑布 冰川 岛屿 悬崖 森林 草原
温泉 山洞 海滩 江湖 舞台 战场 赛道 幼儿园 仓库 总部 前线 终点 十字路口 故宫 北极 月球 农村 屋顶 彩虹 闪电
流星 太阳 台风 地震 雾 霜 影子 银河 黑洞 极光 潮水 冰雹 雷 露水 沙尘暴 漩涡 泥石流 春天 飞机 地铁
自行车 潜水艇 火箭 热气球 救护车 拖拉机 三轮车 帆船 缆车 轮椅 方向盘 刹车 红绿灯 斑马线 车票 护照 驾照 行李 手机 电脑
键盘 鼠标 耳机 麦克风 相机 遥控器 闹钟 手表 灯泡 蜡烛 手电筒 打火机 电池 插座 二维码 密码 病毒 防火墙 雨伞 眼镜
口罩 手套 围巾 帽子 袜子 拖鞋 高跟鞋 皮带 领带 西装 旗袍 校服 睡衣 纽扣 拉链 口袋 钱包 绿帽子 戒指 项链
口红 镜子 梳子 牙刷 毛巾 肥皂 浴缸 马桶 枕头 被子 沙发 板凳 摇篮 抽屉 窗帘 地毯 屏风 保险箱 钥匙 锤子
钉子 剪刀 绳子 梯子 斧头 弹簧 齿轮 磁铁 胶水 气球 风筝 陀螺 积木 秋千 滑梯 娃娃机 筷子 菜刀 钢琴 吉他
二胡 鼓 唢呐 喇叭 口哨 唱片 面具 皮影 剧本 弹幕 广告 漫画 邮票 明信片 报纸 头条 封面 片尾 足球 乒乓球
台球 保龄球 拳击 射箭 跳绳 滑雪 太极 围棋 象棋 麻将 扑克 骰子 奖杯 金牌 点球 守门员 替补 哨子 铅笔 橡皮
尺子 粉笔 黑板 书包 字典 地图 地球仪 放大镜 望远镜 算盘 信封 印章 日历 作业 试卷 答案 标点 草稿 红包 鞭炮
灯笼 对联 烟花 压岁钱 生肖 舞狮 龙舟 花轿 喜糖 请帖 蜡像 圣诞树 礼物 彩票 股票 发票 欠条 遗嘱 骨头 舌头
眉毛 胡子 酒窝 肚脐 膝盖 拳头 指纹 心脏 脑袋 牙齿 汗水 眼泪 秘密 梦 命运 运气 时间 记忆 金子 钻石
石油 玻璃 橡胶 丝绸 棉花 竹子 仙人掌 向日葵 玫瑰 荷花 枫叶 种子 树根 蒲公英 含羞草 灵芝 人参 毒药 面子 后门
靠山 台阶 门槛 底牌 王牌 马甲 水军 段子 冷板凳 鸡汤 门路 老铁 干货 黑马 炮灰 绊脚石 导火索 紧箍咒 灯笼椒 冰箱
微波炉 电饭煲 烤箱 吹风机 熨斗 洗衣机 吸尘器 空调 风扇 暖气 壁炉 烟囱 水管 水龙头 插头 开关 门铃 猫眼 锁链 铁门
篱笆 围墙 水井 井盖 路灯 长椅 喷泉 雕像 广场 胡同 巷子 码字 路障 桥墩 收费站 站台 月票 安检 行李箱 登机牌
降落伞 跑道 塔台 滑翔机 直升飞机 坦克 装甲车 轮船 舵 锚 甲板 救生圈 潜水镜 鱼竿 渔网 鱼钩 船桨 木筏 马车 雪橇
轿子 摩托车 头盔 安全带 后备箱 雨刷 喇叭裤 牛仔裤 短裤 裙子 婚纱 礼服 斗篷 盔甲 盾牌 长矛 弓箭 匕首 子弹 地雷
炸弹 引线 火把 篮子 麻袋 竹篓 水桶 扫帚 拖把 抹布 簸箕 垃圾桶 纸箱 胶带 图钉 回形针 订书机 计算器 毛笔 墨水
砚台 宣纸 画框 画家 雕塑 陶瓷 花瓶 茶壶 茶杯 酒杯 酒瓶 开瓶器 勺子 叉子 砧板 蒸笼 高压锅 煤气 火柴 灰尘
烟灰缸 雪茄 烟斗 打气筒 轮胎 链条 螺丝 扳手 电钻 锯子 铲子 锄头 镰刀 稻田 麦子 玉米 高粱 果园 葡萄架 蜂窝
鸟巢 蛛网 陷阱 笼子 马厩 羊圈 猪 牛 驴 狼 熊 猎狗 藏獒 哈士奇 仓鼠 兔子 鹿 长颈鹿 犀牛 河马
袋鼠 考拉 树懒 穿山甲 黄鼠狼 狐狸精 蝎子 蜈蚣 毛毛虫 蚕 萤火虫 蜻蜓 螳螂 知了 跳蚤 苍蝇 飞蛾 瓢虫 鲸鱼 海马
海星 珊瑚 贝壳 珍珠 龙虾 泥鳅 鲤鱼 乌贼 鹰 麻雀 燕子 鹌鹑 鸵鸟 火烈鸟 丹顶鹤 鸭子 鹅 松树 柳树 银杏
桃花 梅花 牡丹 菊花 兰花 蘑菇 藤蔓 荆棘 杂草 落叶 果实 花粉 花瓣 树荫 年轮 木头 柴火 泥巴 沙子 石头
鹅卵石 岩浆 矿井 煤炭 铁轨 铜钱 银子 水晶 琥珀 翡翠 玉佩 手镯 耳环 皇冠 王座 权杖 圣旨 太监 丞相 刺客
保镖 狱警 囚犯 通缉令 手铐 警笛 警犬 指纹锁 监控 卧底 线人 暗号 接头 黑市 走私 赃款 逃犯 法官 证人 证据
原告 冤案 合同 印泥 签名 支票 存折 零钱 硬币 金库 会计 老板 工人 矿工 清洁工 园丁 牧羊人 屠夫 面包师 理发师
牙医 兽医 病人 救生员 消防员 飞行员 潜水员 登山者 驯兽师 指挥家 鼓手 歌手 舞者 小提琴 大提琴 手风琴 口琴 笛子 古筝 琵琶
锣 铃铛 音符 和弦 节拍 合唱 独唱 观众席 幕布 聚光灯 道具 特技 台词 彩排 海报 门票 魔术 扑克脸 水晶球 塔罗牌
咒语 魔法棒 扫把星 天使 恶魔 地狱 天堂 灵魂 时光机 平行世界 飞碟 卫星 陨石 日食 海啸 洪水 干旱 旋风 暴雨 乌云
晚霞 日出 黄昏 午夜 清晨 冬天 夏天 秋天 冰山 雪崩 峡谷 高原 盆地 沼泽 海浪 沙滩排球 潮汐 海岸线 孤岛 荒野
绿洲 仙境 田野 村庄 小镇 摩天楼 电视塔 钟楼 阁楼 地窖 走廊 楼梯 屋檐 窗台 烟雾 蒸汽 火花 火焰 灰烬 回声
噪音 沉默 尖叫 耳语 哈欠 喷嚏 打嗝 鼾声 心跳 呼吸 脉搏 血液 疫苗 针筒 药丸 绷带 拐杖 石膏 担架 体温计
听诊器 近视 色盲 失眠 感冒 过敏 疤痕 胎记 皱纹 白发 假牙 假发 睫毛 指甲 肩膀 手肘 脚趾 脚印 屁股 肚子
骨架 大脑 神经 胃口 口水 汗毛 拇指 掌心 后背 腰带 领结 袖子 补丁 裤兜 起跑线 接力棒 红牌 黄牌 越位 加时赛
冠军杯 领奖台 啦啦队 教练 马拉松 跳水 举重 摔跤 剑道 高尔夫 羽毛球 橄榄球 滑板 飞镖 弹弓 木马 跷跷板 迷彩 拼图 魔方
存钱罐 布娃娃 泡泡糖 棉花糖 巧克力 饼干 冰淇淋 果冻 薯片 爆米花 汽水 啤酒 绿茶 镜头 底片 快门 投影仪 电视机 收音机 天文台
显微镜 指南针 沙漏 钟摆 秒表 倒计时 年历 时差 生日 婚礼 葬礼 遗产 传家宝 日记 情书 贺卡 包裹 快递柜 邮差 信鸽
摩斯码 密室 暗门 地道 面试 考试 及格 补考 逃课 讲台 课桌 毕业照 图章 排队 插队 堵车 迷路 捷径 岔路 终点站
起点 边界 国旗 国王 骑士 女巫 小偷 强盗 牛仔 忍者 武士 角斗士 探险家 藏宝图 骷髅 棺材 墓碑 鬼屋 南瓜灯 独角兽
美人鱼 巨人 小矮人 龙 麒麟 哨兵 卫兵 间谍 特工 替身演员 双面人 陌生人
`);

const EN = words(`
Anchor Apron Arch Arrow Atlas Badge Bail Ball Balloon Bamboo Band Bank Bar Bark Barrel Bat Battery Beam Bear Bed
Beetle Bell Belt Bench Bill Bishop Blade Blanket Block Board Bolt Bond Boom Boot Bow Bowl Box Brain Branch Bridge
Brush Bubble Bucket Bug Bulb Button Cabin Cable Cactus Camel Canvas Cape Card Case Cast Castle Cave Cell Chain Chair
Chalk Change Charge Charm Check Chest Chip Circus Clam Class Clock Cloud Clove Club Coach Coat Code Comet Compass Cone
Copper Coral Corn Counter Court Crab Craft Crane Cricket Crown Cube Current Curtain Dart Date Deck Deed Desert Diamond Dice
Dish Dock Doctor Dough Draft Dragon Drain Draw Dress Drill Drive Drum Duck Dust Eagle Echo Egg Elbow Engine Exchange
Fair Falcon Fan Fare Farm Fence Ferry Fiddle Field Figure File Film Fire Flag Flash Flight Float Foil Fool Foot
Fork Foundation Fountain Fox Frame Freezer Frog Fuse Game Garden Gear Ghost Giant Ginger Glass Glove Glue Gold Grain Grave
Grill Ground Guard Gum Hammer Hand Harp Hatch Hawk Heart Helmet Hide Hive Hood Hook Horn Horse Host Hour Ice
Iron Island Ivory Jam Jar Jersey Jet Joint Joker Judge Jungle Key Kid King Kite Knight Knot Lace Ladder Lamb
Lamp Land Lap Laser Launch Lead League Leaf Lemon Lens Letter Library Lift Light Line Lion Litter Lobster Lock Log
Lot Luck Magnet Mail Mammoth Mango Map Marble March Mark Mask Match Maze Medal Memory Mercury Mill Mine Mint Mirror
Model Mole Monkey Mood Moon Mosquito Moth Mouse Mouth Mud Mug Mummy Museum Nail Needle Nest Net Ninja Note Novel
Nurse Nut Oil Opera Orange Orbit Order Organ Oven Owl Pack Paddle Page Paint Palm Pan Panel Park Party Pass
Patch Patient Pearl Pen Permit Piano Pickle Pie Pilot Pinch Pipe Pirate Pitch Plane Plant Plate Play Plot Plug Poet
Point Poker Pole Pool Port Post Pound Present Press Prince Prompt Prune Pumpkin Punch Pupil Puppet Queen Quilt Race Racket
Radio Rail Ranger Rap Record Reef Ring River Robot Rock Rocket Roll Root Rose Row Ruler Rumor Saddle Safe Sail
Salt Saw Scale School Screen Seal Season Secret Sentence Shadow Shark Shed Shell Shift Ship Shower Skate Sketch Skull Slide
Slip Smoke Snail Snake Soap Sole Speaker Spell Spider Spoke Sponge Spring Squash Stable Staff Stage Stamp Star State Steam
Stick Stock Storm Story Strike String Suit Swallow Swing Sword Table Tail Tank Tap Tape Temple Tent Tie Tiger Tip
Toast Torch Tower Track Trap Treasure Trial Trick Triangle Trip Trunk Tune Turkey Twin Umpire Vacuum Vault Violet Volume Wake
Watch Wave Web Well Whale Wheel Whip Widow Wing Witch Yard Yarn Zebra Zero Acorn Actor Agent Alarm Album Alley
Alligator Almond Alphabet Amber Ambulance Angel Ankle Ant Antenna Antique Ape Aquarium Archer Armor Army Artist Ash Ashtray Astronaut Attic
Auction Autumn Avalanche Axe Backpack Badger Bagel Bagpipe Bait Balance Balcony Ballet Bandage Bandit Banjo Banner Barber Barn Basement Basket
Bath Bay Bead Beak Beard Beast Bee Berry Bicycle Birthday Biscuit Blizzard Blood Bluff Boat Bomb Bone Bonfire Book Booth
Border Bottle Boulder Bouquet Boxer Bracelet Braid Brake Brass Bread Breeze Brick Bride Briefcase Broom Bruise Bull Bullet Bumper Bun
Bunker Burglar Bus Butcher Butter Butterfly Cage Cake Calendar Calf Camera Camp Campus Canal Canary Candle Candy Cannon Canoe Canyon
Captain Caramel Caravan Cargo Carnival Carousel Carpet Carrot Cartoon Casino Cat Catapult Cattle Cauldron Ceiling Cement Cemetery Centaur Champion Chapel
Chariot Chart Cheek Cheese Cheetah Chef Cherry Chess Chicken Chimney Chin Chisel Chocolate Choir Chord Church Cigar Cinema Clan Claw
Clay Cliff Clinic Cloak Clover Clown Clue Cobra Cobweb Cockpit Coconut Coffee Coffin Coil Coin Cold Collar College Column Comb
Comic Concert Confetti Conductor Cookie Cooler Cork Corridor Costume Cottage Cotton Couch Cough Cow Cowboy Coyote Cradle Crash Crater Crayon
Cream Creek Crew Crib Crocodile Crop Cross Crossbow Crow Cruise Crumb Crush Crust Crutch Crystal Cuckoo Cup Cupboard Curse Curve
Cushion Dagger Dam Dance Dandelion Dashboard Dawn Deer Dentist Desk Detective Devil Diary Dinosaur Diver Dog Doll Dolphin Domino Donkey
Door Doorbell Double Dove Dragonfly Drawer Dream Drone Dryer Dune Dungeon Dusk Dwarf Dynamite Ear Earring Earth Easel Eclipse Eel
Elevator Elf Elephant Embassy Emerald Emperor Envelope Escalator Eye Eyebrow Fabric Factory Fairy Family Fang Farmer Fashion Faucet Feast Feather
Fever Finger Fireman Firefly Fireplace Fish Fist Flame Flamingo Flea Flood Floor Flour Flower Flute Fly Fog Football Forest Fort
Fortune Fossil Freckle Fridge Friday Fur Furnace Galaxy Gallery Gallop Gap Garage Garbage Garlic Gas Gate Gem Genie Gift Giraffe
Glacier Glasses Glitter Globe Goal Goat Goblin Goggles Goldfish Golf Gorilla Gossip Gown Grandma Grape Grass Gravity Greenhouse Grocery Groom
Guest Guitar Gun Gym Hair Hairdryer Hall Halo Ham Hammock Hamster Handbag Handshake Harbor Harvest Hat Haystack Headache Headline Heater
Heaven Hedgehog Heel Heist Helicopter Hell Hero Hiccup Highway Hill Hinge Hippo Hole Holiday Honey Honeymoon Horizon Hospital Hostage Hotel
House Hug Hunter Hurdle Hurricane Hut Hyena Hydrant Icing Igloo Ink Insect Iris Itch Jackpot Jacket Jail Janitor Jaw Jaguar
Jeans Jelly Jewel Jigsaw Jockey Juggler Juice Jury Kangaroo Karate Kennel Kettle Keyboard Kidney Kiss Kitchen Kitten Koala Label Labyrinth
Lake Lantern Laundry Lava Lawn Lawyer Leash Leather Ledge Leg Legend Leopard Lettuce Lever Lighthouse Lightning Limousine Lip Lizard Llama
Loaf Lobby Locker Locket Locomotive Lollipop Loop Lottery Lung Machine Magic Maid Mailbox Mall Manhole Mansion Marathon Market Marsh Mast
Mattress Mayor Meadow Meat Mechanic Megaphone Melon Mermaid Meteor Microscope Microwave Midnight Milk Mime Miner Mitten Moat Money Monk Monster
Morning Mosaic Motor Mountain Muffin Mule Muscle Mushroom Music Mustache Mustard Napkin Neck Necklace Neighbor Neon Nerve Newspaper Night Noodle
Noise Nose Notebook Nun Oak Oasis Oboe Ocean Octopus Office Onion Orchard Orchestra Orchid Ostrich Otter Outlaw Oyster Pacifier Package
Padlock Pajamas Palace Pancake Panda Pants Paper Parachute Parade Paradise Parasol Parking Parrot Passenger Passport Password Pasta Pastry Path Pawn
Peach Peacock Peanut Pear Pebble Pedal Pelican Penguin Pepper Perfume Petal Phantom Phone Photo Picnic Pig Pigeon Pillar Pillow Pin
Pineapple Pinball Pistol Pizza Plague Planet Plaster Plastic Playground Plum Pocket Poison Police Pond Pony Popcorn Porch Porcupine Portrait Potato
Potion Powder Prayer Priest Princess Printer Prison Prize Propeller Pulley Pulse Puma Pump Puppy Purse Puzzle Pyramid Python Quicksand Quiver
Rabbit Rainbow Raft Rat Raven Razor Receipt Recipe Referee Reindeer Remote Restaurant Rhino Ribbon Rice Rifle Riddle Robe Rooster Rope
Ruby Rug Runway Rust Sailor Salad Sand Sandal Sandwich Satellite Sauce Sausage Saxophone Scar Scarecrow Scarf Scissors Scooter Scorpion Scout
Sculpture Sea Seat Seed Shampoo Sheep Shield Shoe Shop Shore Shoulder Shovel Sidewalk Signal Silk Silver Singer Siren Skeleton Ski
Skirt Sky Skyline Sled Sleep Sleeve Sloth Smile Sneeze Snow Snowball Snowman Soccer Sock Sofa Soldier Soup Spaceship Spaghetti Spark
Sparrow Spear Spoon Spy Squid Squirrel Stairs Statue Stomach Stone Stool Stove Straw Strawberry Stream Street Subway Sugar Suitcase Summer
Sun Sunflower Sunglasses Sunset Surgeon Swamp Swan Sweat Sweater Swim Switch Syringe Tailor Tango Target Tattoo Taxi Tea Teacher Tear
Telescope Television Temper Tennis Termite Thief Thorn Throat Throne Thumb Thunder Ticket Tiara Tide Timer Tire Toad Toaster Toe Toilet
Tomato Tongue Tool Tooth Tornado Tortoise Toy Tractor Traffic Trailer Train Tram Tree Trench Tribe Tricycle Trophy Truck Trumpet Tuba
Tulip Tunnel Turtle Tuxedo Twig Typewriter Unicorn Uniform University Uranium Vacation Valley Vampire Vase Veil Velvet Vest Village Villain Vine
Vineyard Violin Virus Volcano Vulture Waffle Wagon Waist Waiter Wall Wallet Walnut Walrus War Warrior Wasp Water Waterfall Watermelon Wax
Weather Wedding Weed Whisper Whistle Wig Willow Wind Windmill Window Wine Winter Wire Wizard Wolf Wood Wool Worm Wreath Wrench
Wrestler Wrist Yacht Yogurt Zipper Zombie Zoo
`);

/* 吃喝 */
const ZH_FOOD = words(`
臭豆腐 小笼包 生煎 煎饼果子 肉夹馍 凉皮 热干面 刀削面 炸酱面 担担面 酸辣粉 螺蛳粉 肠粉 河粉 米线 过桥米线 羊肉串 烤鸭 叫花鸡 白切鸡
口水鸡 宫保鸡丁 鱼香肉丝 回锅肉 红烧肉 东坡肉 狮子头 糖醋排骨 梅菜扣肉 夫妻肺片 蚂蚁上树 地三鲜 麻婆豆腐 皮蛋 咸鸭蛋 茶叶蛋 荷包蛋 蛋炒饭 扬州炒饭 八宝粥
皮蛋瘦肉粥 豆浆 豆腐脑 糍粑 青团 驴打滚 冰糖葫芦 糖人 绿豆汤 酸梅汤 凉茶 龟苓膏 双皮奶 杨枝甘露 西米露 椰子 榴莲 芒果 荔枝 龙眼
火龙果 山竹 石榴 柚子 樱桃 草莓 菠萝 哈密瓜 桃子 杏仁 板栗 松子 腰果 开心果 葡萄干 话梅 辣条 锅巴 果丹皮 豆瓣酱
花椒 八角 孜然 蚝油 香菜 大蒜 洋葱 韭菜 冬瓜 苦瓜 丝瓜 黄瓜 茄子 莲藕 竹笋 木耳 金针菇 毛肚 鸭血 午餐肉
虾滑 腐竹 鱼丸 牛肉丸 羊蝎子 猪蹄 鸡爪 鸭脖 小龙虾 大闸蟹 生蚝 扇贝 鲍鱼 海参 燕窝 佛跳墙 意大利面 披萨 汉堡 薯条
热狗 牛排 沙拉 三明治 芝士 培根 香肠 吐司 可颂 布丁 蛋挞 马卡龙 提拉米苏 华夫饼 冷萃 拿铁 白开水 冰块 吸管 打包盒
外卖 小票 服务员 自助餐 加菜 忌口 夜宵 拼桌 买单 小费罐 秘方 围裙 灶台 油锅 开胃菜
`);
const EN_FOOD = words(`
Avocado Bacon Barbecue Batter Beet Blender Brownie Brunch Buffet Burger Burrito Cabbage Cashew Caviar Celery Cereal Champagne Chili Chopstick Chowder
Cider Cinnamon Cocktail Corkscrew Crab_cake Cracker Croissant Cucumber Cupcake Curry Custard Cutlet Dessert Dumpling Eggplant Espresso Fig Fondue Fortune_cookie French_fry
Fruitcake Fudge Gelato Granola Gravy Grapefruit Guacamole Hash_brown Hazelnut Hot_dog Hummus Ice_cube Ketchup Kebab Kimchi Kiwi Lasagna Latte Leek Leftover
Lemonade Lentil Licorice Lime Lunchbox Macaroni Maple_syrup Margarita Martini Mayonnaise Meatball Menu Meringue Milkshake Mocha Mousse Nacho Nutmeg Oatmeal Olive
Omelette Oregano Papaya Parsley Pesto Pistachio Pita Porridge Pot_roast Pretzel Pudding Radish Raisin Ramen Raspberry Ravioli Relish Rhubarb Risotto Rolling_pin
Rosemary Saffron Salsa Sardine Sauerkraut Scallop Scone Seaweed Sesame Sherbet Skewer Slurp Smoothie Snack Souffle Sourdough Spatula Spinach Sprinkle Steak
Stew Sundae Taco Takeout Tamale Tapas Teapot Tequila Thermos Toffee Tofu Tortilla Truffle Tuna Turnip Vanilla Vinegar Vodka Wasabi Whisk
Whiskey Wok Yolk Zucchini Doggy_bag Food_fight Happy_hour Spice_rack Wishbone Candy_cane Bento Broth
`);

/* 玩乐：电影、音乐、运动、游戏 */
const ZH_FUN = words(`
票房 彩蛋 烂片 续集 预告片 片场 导演椅 红毯 影帝 影后 龙套 主角 反派 配角 武打 特效 绿幕 字幕 配音 杀青
综艺 选秀 导师 淘汰 晋级 冷场 相声 小品 脱口秀 捧哏 包场 弹琴 摇滚 说唱 民谣 京剧 花旦 变脸 杂技 走钢丝
广场舞 街舞 芭蕾 探戈 迪斯科 蹦迪 打碟 荧光棒 演唱会 安可 单曲 专辑 耳返 麦霸 跑调 假唱 合影 签名会 经纪人 狗仔
足球场 乌龙球 帽子戏法 三分球 灌篮 盖帽 篮板 乒乓 发球 扣杀 双打 网球 桌游 狼人杀 剧本杀 密室逃脱 卡牌 飞行棋 跳棋 五子棋
斗地主 王炸 同花顺 梭哈 庄家 筹码 骰盅 老虎机 抓娃娃 碰碰车 过山车 摩天轮 旋转木马 鬼屋票 海盗船 跳楼机 蹦极 攀岩 漂流 冲浪
潜水 露营车 钓鱼 赛马 赛车 卡丁车 漂移 滑翔伞 风帆 滑冰 雪仗 雪橇犬 跑酷 瑜伽 健身房 哑铃 引体向上 俯卧撑 漫展 手办
盲盒 扭蛋 手柄 存档 通关 外挂 新手村 装备 副本 血条 复活 隐藏关卡 打怪 升级 段位 队友 坑货 躺赢 包厢 猜拳
真心话 大冒险 干杯 酒局 惩罚 起哄 接龙 拆弹 扮鬼脸 自拍杆 滤镜 合拍 生日帽 气球炮 彩带 蛋糕刀 许愿
`);
const EN_FUN = words(`
Acrobat Anthem Arcade Archery Audience Autograph Backstage Ballad Ballpark Bandstand Baseball Bass_line Baton Beatbox Bingo Biopic Blooper Bobsled Bongo Boo
Bowling Boxing Bullseye Bungee Cameo Cannonball Cartwheel Cast_party Checkers Checkmate Climax Comedy Contest Cosplay Croquet Crossword Cue Curling Curveball Darts
Dealer Deejay Discus Dodgeball Doodle Dress_up Drummer Dumbbell Duel Emcee Encore Face_paint Fencing Figurine Finale Fireworks Flashlight Frisbee Front_row Genre
Goalie Gong Graffiti Guitar_solo Gymnast Hangman Hat_trick Headphone Heckler High_five High_score Hide_seek Hula_hoop Improv Instinct Jackknife Jazz Joystick Jukebox Karaoke
Kazoo Kickoff Knockout Lacrosse Laser_tag Level_up Limbo Lip_sync Lullaby Maestro Magician Makeup Marionette Mascot Megahit Microphone Mini_golf Monologue Mosh_pit Movie_star
Musical Mystery Narrator Origami Overtime Paintball Pantomime Paparazzi Party_hat Pep_rally Photobomb Pinata Ping_pong Plot_twist Popstar Premiere Prop Punchline Puppet_show Quiz
Raffle Red_carpet Reel Rehearsal Remix Reboot Rodeo Roller_rink Rookie Roulette Rowboat Rugby Scoreboard Script Sequel Showdown Skateboard Skydive Slapstick Slot_machine
Snorkel Soundtrack Spoiler Spotlight Standup Stuntman Sudoku Surfboard Synth Tambourine Tap_dance Tarot Theater Tightrope Toboggan Touchdown Tournament Trampoline Treadmill Trilogy
Trivia Ukulele Understudy Unicycle Vinyl Volleyball Waltz Water_slide Whodunit Wrestling Yo_yo
`);

/* 网上 */
const ZH_NET = words(`
内卷 躺平 摸鱼 社死 破防 上头 下头 真香 打卡 种草 拔草 剁手 吃瓜 杠精 键盘侠 潜水党 楼主 置顶 热搜 翻车
塌房 出圈 破圈 人设 黑粉 路人粉 铁粉 脱粉 控评 刷屏 拉黑 秒回 已读不回 小号 马甲线 截图 表情包 斗图 段子手 流量
网红 带货 直播间 榜一 打赏 连麦 凡尔赛 秀恩爱 狗粮 单身狗 舔狗 海王 白莲花 锦鲤 欧皇 玄学 佛系 社恐 社牛 话痨
戏精 学霸 学渣 摆烂 开摆 内耗 焦虑 拖延症 强迫症 选择困难 熬夜 脱发 养生 枸杞 保温杯 爆款 平替 智商税 割韭菜 薅羊毛
拼单 砍一刀 秒杀 尾款 退货 好评 差评 客服 亲 包邮 直邮 代购 假货 尾单 清仓 人工智能 聊天机器人 算法 大数据 云盘
服务器 断网 卡顿 闪退 重启 蓝屏 乱码 密码锁 验证码 人脸识别 扫码 电量 快充 充电宝 飞行模式 吃土 吃鸡 吃醋 背锅 甩锅
画饼 打脸 打酱油 划水 冲鸭 躺枪 补刀 神操作 硬核 吐槽 脑补 脑洞 梗
`);
const EN_NET = words(`
Algorithm Analog App Archive Attachment Avatar Backup Bandwidth Battery_low Binge Bio Bitcoin Blog Blue_tick Bluetooth Bot Bookmark Browser Buffering Cache
Captcha Caps_lock Cat_video Chatbot Clickbait Clipboard Cloud_drive Comment Cookie_jar Copycat Cringe Cursor Dark_mode Data Delete Desktop Discount Dislike Download Drama
Duckface Emoji Error Export Facepalm Fan_club Feed Filter Firewall Flash_sale Flex Folder Follower Forum Freebie Freeze_up Glitch Group_chat Hacker Handle
Hashtag Headset Hologram Hotspot Hype Icon Inbox Influencer Internet Invoice Keyword Laptop Lag Like Link Livestream Loading Login Lurker Mainframe
Malware Meme Merch Metaverse Microchip Mod Modem Mute Network Newsfeed Night_owl Offline Outage Overload Paste Patch_note Paywall Phishing Pixel Playlist
Podcast Pop_up Portal Power_bank Preorder Profile Promo_code Prototype Queue Read_receipt Refresh Refund Reply_all Router Scammer Scroll Search Self_care Selfie Server
Share Sidekick Sim_card Skin Slang Smartwatch Snooze Software Spam Splash Sticker Streamer Subscribe Swipe Tablet Terminal Text Thread Thumbnail Time_zone
Trackpad Trending Troll Tutorial Typo Unboxing Unfollow Update Upload Username Viral Virtual Vlog Voicemail Wallpaper Webcam Wifi Window_shop Wishlist Side_hustle
Burnout Couch_potato Fomo Gluten Kale Mindful Vegan Hot_take Red_flag
`);

/* 出门 */
const ZH_AWAY = words(`
签证 面签 学签 工签 绿卡 移民局 海关 入境 转机 红眼航班 晕机 登机口 免税店 行李额 超重 丢行李 换汇 汇率 民宿 青旅
房卡 前台 退房 背包客 攻略 跟团 导游 自由行 打卡点 纪念品 冰箱贴 特产 当地人 语言不通 手势 翻译官 问路 公路旅行 加油 租车
右舵 限速 罚单 停车费 拖车 高速 服务区 露天电影 房车 睡袋 防晒霜 墨镜 沙滩裤 人字拖 泳衣 椰子树 雪山 极地 热带 雨林
赤道 火车票 卧铺 硬座 站票 春运 回家 故乡 乡愁 视频通话 长途电话 越洋 远房亲戚 接机 送机 华人超市 老乡 留学生 室友 合租
押金 搬家 二手家具 地暖 下水道 房东太太 门禁 信箱 水电费 驾校 路考 打工 中餐馆 服务生 感恩节 万圣节 圣诞 黑色星期五 冰雪 铲雪
枫树 海鲜市场 农场 摘草莓 看极光 北极熊 金门 铁塔 斜塔 富士山 樱花季 埃及 狮身人面 尼罗河 撒哈拉 骆驼队 草裙舞 珊瑚礁 威尼斯 贡多拉
斗牛士 弗拉明戈 郁金香 风车 木鞋 奶酪轮
`);
const EN_AWAY = words(`
Abroad Airbag Airport Aisle Alps Altitude Amazon Antarctica Arctic Atlantic Autobahn Baggage Bazaar Beach Bed_bug Bellhop Bikini Boarding Boardwalk Bungalow
Cabana Camper Carry_on Castaway Cathedral Check_in Chopper Colosseum Concierge Coral_reef Country Cruise_ship Customs Daypack Delay Detour Duty_free Easter_egg Equator Everest
Exit Expat Explorer Field_trip First_class Flagpole Flip_flop Fjord Foreigner Gangplank Getaway Geyser Gondolier Guidebook Hiker Hitchhike Homesick Hostel Iceberg Immigrant
Jet_lag Lagoon Landmark Landslide Layover Legroom Lifeboat Lifeguard Lost_found Luau Luggage Mangrove Meridian Mileage Mirage Monsoon Monument Motel Nomad Overpass
Pacific Pagoda Paper_map Passcode Peak Peninsula Pharaoh Pilgrim Pitstop Plateau Postcard Puffin Pushpin Pyrenees Rainforest Ramp Red_eye Resort Rest_stop Road_trip
Room_service Safari Sahara Sandcastle Savanna Scuba Seashell Seasick Shortcut Shuttle Skyscraper Sleeping_bag Snow_globe Souvenir Sphinx Sunblock Sunburn Suntan Tarmac Tailwind
Tollbooth Tour_guide Tourist Toll_road Traveler Trek Tropics Tundra Turbulence Turnstile Vaccine Valet Venice Viewpoint Visa Voyage Waterproof Waterway Wetsuit Wild_west
Windsock World_map Yurt Zeppelin Zip_code Zen
`);

/* 神话和江湖 */
const ZH_TALE = words(`
孙悟空 猪八戒 金箍棒 筋斗云 火焰山 芭蕉扇 白骨精 蟠桃 天庭 玉帝 龙王 龙宫 哪吒 风火轮 照妖镜 托塔 雷公 灶王爷 门神 土地公
牛郎 织女 鹊桥 嫦娥 玉兔 吴刚 月宫 后羿 女娲 盘古 精卫 愚公 夸父 仙女 神仙 妖怪 鬼火 阎王 黑白无常 孟婆汤
白蛇 青蛇 法海 雷峰塔 断桥 梁祝 化蝶 花木兰 穆桂英 关公 青龙刀 空城计 草船借箭 赤壁 桃园 三顾茅庐 诸葛亮 羽扇 貂蝉 赤兔马
武松 打虎 景阳冈 好汉 梁山 林黛玉 葬花 大观园 刘姥姥 贾宝玉 状元 探花 秀才 书生 赶考 驸马 皇后 妃子 冷宫 贵妃
宫斗 太后 奏折 龙袍 尚方宝剑 钦差 县太爷 惊堂木 衙门 捕快 镖局 镖师 客栈 掌柜 店小二 说书人 侠客 剑客 大侠 少林寺
武当山 丐帮 打狗棒 秘籍 轻功 点穴 内力 走火入魔 易容术 蒙汗药 暗器 飞刀 比武 盟主 掌门 闭关 渡劫 飞升 炼丹 仙丹
长生不老 兵马俑 秦始皇 丝绸之路 烽火台 编钟 青铜器 甲骨文 司南 火药 诏书 玉玺 科举 八股文 红娘 抛绣球 花灯 元宵 重阳 端午
宙斯 雅典娜 丘比特 潘多拉 特洛伊 阿喀琉斯 美杜莎 亚瑟王 圣剑 圆桌 圣杯 龙骑士 精灵 矮人 巫师 炼金术 水晶鞋 毒苹果 魔镜 睡美人
小红帽 大灰狼 青蛙王子 灰姑娘 白马王子 长发公主 糖果屋 魔豆 阿拉丁 神灯 飞毯 芝麻开门 四十大盗 诺亚方舟 伊甸园 禁果 所罗门 北欧 雷神锤
`);
const EN_TALE = words(`
Achilles Alchemist Amulet Anubis Apollo Atlantis Avalon Baba_yaga Banshee Basilisk Beanstalk Beowulf Bigfoot Blacksmith Bloodhound Bogeyman Broomstick Buccaneer Camelot Catacomb
Cerberus Changeling Chimera Chivalry Cinderella Coven Crusade Crypt Crystal_ball Cupid Cursed Cyclops Damsel Demon Drawbridge Dracula Druid Dryad Duchess Elixir
Enchanted Eternity Evil_eye Excalibur Exile Fable Fairy_dust Familiar Fire_breath Folklore Fortress Gargoyle Genie_lamp Gladiator Glass_shoe Gnome Golden_goose Golem Gorgon Grail
Gremlin Griffin Grim_reaper Guillotine Hades Haunted Heir Hercules Heretic Hexed Holy_water Hourglass Hydra Icarus Immortal Incense Jester Jousting Kraken Lancelot
Leprechaun Loch_ness Longbow Love_potion Lute Mace Magic_carpet Manticore Medusa Merlin Midas Minotaur Minstrel Moonstone Mythical Narwhal Neptune Nessie Nymph Oath
Odin Ogre Olympus Oracle Outcast Pandora Peasant Pegasus Phoenix Pitchfork Plague_mask Poison_apple Prophecy Quest Ragnarok Rapunzel Red_hood Relic Robin_hood Rune
Sacrifice Samurai Satyr Scepter Seance Serpent Shaman Shapeshift Silver_bullet Sorcerer Spellbook Spinning_wheel Squire Stonehenge Talisman Tavern Thor Tombstone Trident Trojan_horse
Troll_bridge Underworld Valhalla Valkyrie Viking Voodoo Wand Warlock Watchtower Wendigo Werewolf Wishing_well Witchcraft Wooden_stake Wyvern Yeti Zeus Pumpkin_coach Seven_seas Sea_monster
Time_travel Ivory_tower Beast_mode
`);

/* 上班上学 */
const ZH_WORK = words(`
工位 打卡机 加班 调休 年假 病假 请假条 辞职信 离职 跳槽 猎头 简历 面试官 试用期 转正 升职 加薪 年终奖 工资条 社保
老板椅 会议室 白板 幻灯片 投屏 汇报 周报 日报 复盘 对齐 拉通 闭环 赋能 抓手 甲方 乙方 改稿 终稿 截止日期 甘特图
邮件 抄送 群发 已读 在吗 收到 茶水间 下午茶 咖啡机 复印机 碎纸机 工牌 门禁卡 电梯间 格子间 总监 主管 秘书长 保洁 团建
拓展训练 年会 抽奖 敬酒 商务舱 出差 报销单 合同章 公章 董事会 股东 融资 上市 破产 裁员 创业 合伙人 天使投资 开学 军训
班主任 班长 课代表 同桌 纪律 点名 迟到 早退 罚站 检讨书 家长会 成绩单 奖状 三好学生 红领巾 升旗 眼保健操 广播操 食堂 饭卡
宿舍 熄灯 上铺 晚自习 论文 答辩 查重 学分 挂科 绩点 保研 考研 奖学金 助教 实验室 烧杯 酒精灯 圆规 三角尺 涂改液
荧光笔 便利贴 错题本 笔记本 橡皮擦 黑板擦 投篮 接力赛 运动会 冬令营 春游 毕业 学士帽 校长 校友 录取通知书
`);
const EN_WORK = words(`
Agenda Alibi Alumni Apprentice Assembly Assignment Attendance Backspace Ballpoint Bankrupt Bell_curve Binder Blackboard Blueprint Boardroom Bonus Boss Brainstorm Break_room Bully
Business_card Cafeteria Calculator Cheat_sheet Classroom Client Clock_out Coffee_break Commute Conference Contract Copier Corner_office Cubicle Curriculum Day_off Deadline Dean Debate Detention
Diploma Dorm Dress_code Dropout Dunce Elbow_room Eraser Essay Exam Experiment Extension Fax Field_day Final_exam Flash_card Flowchart Focus_group Freelancer Freshman Geometry
Glue_stick Graduation Grammar Graph_paper Hall_pass Headhunter Headmaster Homework Homeroom Honor_roll Icebreaker Internship Interview Jargon Job_offer Knowledge Laboratory Layoff Lecture Lesson
Letterhead Liability Librarian Locker_room Lunch_break Manager Math Mentor Merger Minutes Monday Multitask Naptime Night_shift Notepad Overwork Paper_clip Paper_jam Paperwork Parent
Payday Pencil Pension Permission Physics Pie_chart Pink_slip Plagiarism Playtime Pop_quiz Principal Professor Promotion Protractor Raise Recess Recorder Red_tape Report_card Resume
Retirement Roll_call Salary Science_fair Semester Shredder Sick_day Small_talk Smoke_break Snow_day Spelling_bee Sponsor Startup Stapler Sticky_note Strategy Student Study Substitute Suggestion
Supervisor Tardy Teamwork Tenure Test_tube Textbook Thesis Timecard Timeline Trademark Truant Tuition Tutor Union Verdict Warehouse Water_cooler Wedgie Whiteboard Workshop
Yearbook Golden_ticket Name_tag Spare_key Trust_fall Group_work
`);

/** 温哥华 */
const ZH_VAN = words(`
海狸 天车 点心 雨衣 枫糖 冰球 三文鱼 缆桥 海鸥 浣熊 黑熊 灰熊 虎鲸 海豹 白头鹰 加拿大鹅 露营 皮划艇 单板 瑜伽裤
雨靴 冲锋衣 蒸汽钟 图腾柱 狮门桥 海堤 水上飞机 渡轮 夜市 早茶 烧腊 珍珠奶茶 寿司 拉面 云吞面 菠萝包 蓝莓 樱花 雪松 苔藓
野火 帐篷 豪宅 半地下室 房租 小费 二手店 图书证 枫叶卡 滑雪场 步道 篝火 观鲸 灯塔公园 直升机 电影片场 龙舟赛 唐人街 甜甜圈 热狗车
吊桥 缆车票 科学馆 水族馆 奶酪薯条 冷泡茶 雪胎 除雪车 雨林步道 海边烧烤 皮筏 高架铁路 轻轨 海港 赏花 南瓜田 薰衣草田 苹果园 葡萄酒庄 野生动物
鲑鱼洄游 蓝鹭 土拨鼠 驼鹿 树屋 温泉小镇 国庆烟花 长周末 夏令时 垃圾分类 环保袋 啤酒厂 早午餐 面包店 农夫市集 中文学校 移民律师 地产经纪 学车 换轮胎
停车场 自行车道 遛狗 狗公园 沙滩木头 日落沙滩 冲浪小镇 滑雪板 雪场缆车 护目镜 雨刮器 连帽衫 徒步鞋 冷水澡 冰球棍 守门 糖浆 热巧克力
`);
const EN_VAN = words(`
Beaver Skytrain Dim_sum Umbrella Maple Hockey Salmon Seawall Seagull Raccoon Orca Loonie Toonie Toque Poutine Sushi Kayak Gastown Totem Cedar
Raincoat Puddle Drizzle Whistler Gondola Seaplane Mountie Moose Goose Grizzly Inukshuk Bannock Blueberry Donut Condo Rent Barista Yoga_mat Longboard Snowshoe
Campfire Marmot Heron Lumber Harbour Sandbar Hoodie Tide_pool Blossom Moss Bubble_tea Night_bus Film_set Food_cart Thrift Zipline Canuck Driftwood Wildfire Granville
Aquabus Totem_pole Ferry_line Hollow_tree Ice_rink Fir_cone Bald_eagle Black_bear Bear_spray Bike_lane Dog_park Farm_stand Glass_tower Ski_lift Puck Zamboni Slapshot Caribou Chinook Coho
Double_double Nanaimo_bar Steam_clock Sea_otter Log_boom Rain_boots Trailhead Tugboat Crosswalk Wet_socks Work_visa Hot_yoga Craft_beer False_creek Crab_trap Night_market Oat_milk Patio Tofino Squamish
Kelp Fleece
`);

/** 午夜场: adults only (above). Suggestive, never explicit, and nobody in it is young. */
const ZH_NIGHT = words(`
前任 现任 暧昧 约会 相亲 闪婚 离婚 暗恋 一见钟情 一夜情 夜店 酒吧 情侣酒店 大床房 钟点房 房卡 避孕套 验孕棒 内衣
内裤 丁字裤 蕾丝 吊带 丝袜 黑丝 渔网袜 皮鞭 手铐 眼罩 女仆 兔女郎 钢管舞 脱衣舞 舞男 男模 按摩 精油 搓澡 桑拿
裸泳 裸睡 裸奔 天体海滩 春梦 鸳鸯浴 床单 床垫 后座 车震 野战 飞机杯 按摩棒 情趣用品 润滑油 安全词 角色扮演 胸肌 腹肌 人鱼线
翘臀 锁骨 耳垂 喉结 事业线 大长腿 舌吻 草莓印 吻痕 壁咚 公主抱 摸头杀 枕边风 海王 渣男 渣女 养鱼 小三 劈腿 出轨
偷情 捉奸 绿帽子 私奔 同居 试婚 彩礼 婚前协议 前戏 高潮 姿势 荷尔蒙 伟哥 壮阳药 枸杞酒 生蚝 牛鞭 狐狸精 妖精 猫女
断片 宿醉 酒鬼 干杯 深水炸弹 龙舌兰 伏特加 威士忌 长岛冰茶 莫吉托 香槟 吐真言 解酒药 代驾 酒托 调酒师 保镖 卡座 包间 老板娘
真心话 脱衣扑克 化装舞会 单身派对 放屁 便秘 痔疮 走光 拉链 脚臭 狐臭 秃头 假发 整容 赌场 老虎机 债主 私房钱 包养
金主 富婆 小白脸 软饭 马赛克 小电影 打码 老司机 开车 硬盘 深夜 午夜场 禁果 十八禁 床头柜 枕头大战 口红印 香水 高跟鞋 皮裤
豹纹 比基尼 泳池派对 浴缸 泡泡浴 浴袍 蜡烛 玫瑰花瓣 巧克力酱 奶油 草莓 樱桃 香蕉 蜜桃 黄瓜 茄子 蜂蜜 海鲜 湿身 热舞
贴身 心跳 脸红 电眼 媚眼 飞吻 撒娇 吃醋 撩骚 套路 情话 土味情话 情书 复合 修罗场 三角恋 姐弟恋 办公室恋情 网恋 奔现
见光死 照骗 交友软件 左滑 右滑 已读不回 深夜食堂 外卖小哥 健身教练 水管工 消防员 空姐 机长 医生 律师 霸道总裁 女王 国王 面具 羽毛
绳子 皮带 领带 纽扣 吊带裤 睡裙 真丝 性感 诱惑 勾引 欲望 秘密 望远镜 隔壁老王 薄墙 敲门 查房 蜜月 洞房
交杯酒 闹洞房 新婚夜 喜字 百年好合 七年之痒 中年危机 更年期 充气娃娃 仙人跳 按摩椅 足浴 采耳 泰式
`);
const EN_NIGHT = words(`
Ex Fling Crush Hookup Affair Breakup Divorce Honeymoon Bachelor Stripper Pole Lap_dance Thong Lingerie Corset Garter Fishnets Stockings Stiletto Leather
Latex Handcuffs Blindfold Whip Feather Candle Massage Oil Lube Condom Vibrator Safe_word Roleplay Nurse Maid Fireman Plumber Pizza_guy Bunny
Cougar Sugar_daddy Gold_digger Player Wingman Third_wheel Threesome Nudist Skinny_dip Commando Boxers Briefs Bikini Hot_tub Sauna Shower Waterbed Mattress Headboard Sheets
Pillow_talk One_night Walk_home Abs Buns Cleavage Curves Six_pack Dimple Tongue Lips Neck Nipple Butt Booty Tattoo Piercing Wax Razor Bush
Balls Wood Sausage Banana Melons Peach Eggplant Cherry Whipped_cream Honey Oyster Taco Meatball Jugs Nuts Beaver Rooster Kitty Snake Hangover
Blackout Tequila Vodka Whiskey Martini Shots Keg Bartender Bouncer Happy_hour Body_shot Beer_pong Champagne Corkscrew Flask Moonshine Last_call Jello_shot Bar_crawl Burp
Fart Bedhead Itch Hickey Booger Toilet Plunger Gas Sweat Drool Snore Morning_wood Dad_bod Man_bun Mullet Spray_tan Back_hair Armpit Casino Jackpot
Slot Strip_poker Blackjack Bookie Bail Mugshot Parole Vegas Motel Penthouse Limo Valet Room_key Bellhop Minibar Robe Slippers Nudes Sext Swipe
Match Dating_app Ghosting Catfish Selfie Filter Webcam Incognito Emoji Virgin Stag Hen_party Bouquet Chapel Vows Prenup In_laws Mistress Secret Lipstick
Perfume Cologne Heels Zipper Buckle Suspender Bow_tie Tuxedo Silk Lace Velvet Satin Leopard Masquerade Costume Mask Cape Kiss Wink Flirt
Tease Blush Whisper Spank Tickle Nibble Grind Bump Mount Climax Finish Quickie Foreplay Nightcap Elevator Back_seat Balcony Closet Couch Desk
Hammock Haystack Beach Alley Truck Taxi Red_light Night_club Dance_floor Disco Velvet_rope Vip_room Smoke Lounge Jealousy Cheater Rebound Booty_call Love_letter Soulmate
First_date Blind_date Speed_date Double_date Proposal Pregnancy Midlife Viagra Hormone Sweet_talk Pickup Alibi Neighbor Thin_wall Peephole Binoculars Paparazzi Censored Pixel Password
Hard_drive Movie_night Popcorn Remote Handyman Mechanic Cowboy Pirate Biker Lifeguard Trainer
`);

/** what can be mixed in with the everyday words, in the order the settings show them */
export const EXTRAS = ["van", "food", "fun", "net", "away", "tale", "work"] as const;
export type Extra = (typeof EXTRAS)[number];
export type Pack = "all" | Extra | "night";
export const PASS_WORDS: Record<Lang, Record<Pack, readonly string[]>> = {
  zh: { all: ZH, van: ZH_VAN, food: ZH_FOOD, fun: ZH_FUN, net: ZH_NET, away: ZH_AWAY, tale: ZH_TALE, work: ZH_WORK, night: ZH_NIGHT },
  en: { all: EN, van: EN_VAN, food: EN_FOOD, fun: EN_FUN, net: EN_NET, away: EN_AWAY, tale: EN_TALE, work: EN_WORK, night: EN_NIGHT },
};
/** how many there are, night's not among them */
export const countWords = (lang: Lang) => (["all", ...EXTRAS] as const).reduce((n, p) => n + PASS_WORDS[lang][p].length, 0);

/**
 * How the characters are read that data/pinyin.ts hasn't got (it was made from the names of songs): a syllable, then its
 * characters. Made with pypinyin.
 */
export const MORE_SOUNDS =
  "ai矮an厂鹌ao熬獒ba叭拔疤笆粑芭ban办扮扳瓣bang帮榜螃bao瀑炮煲胞袍雹鲍bei拔beng榜绷bi佛匕币毕虑bian编蝙辩鞭biao镖bie拔bin槟bing屏柄槟bo佛拔拨瀑簸脖菠蒲bu捕ca拆cai材裁can参cang仓cao槽ce厕cen参cha察岔捷斜chai拆搓柴chan产兔铲chang厂嫦肠chao炒che尺拆cheng惩撑chi匙尺拆蛇齿chong充盅chou扭筹绸臭chu厨锄chuang囱疮chui垂锤chun鹑ci柴磁蚝cong囱cou趣cu戚趣醋cui察萃cuo搓da塌dan旦檐dang档dao导di勺堤蹄递dian垫甸diao吊貂钓雕die碟谍ding订钉diu丢dong咚筒du堵肚duan端dun墩盾豚duo剁杂舵e娥蛾fa拔筏fan蟠fei翡fen扮feng捧缝fo佛fu佛俯副弗斧腹蝠袱驸ga伽gai核gan奸杆汗竿gang杠缸gao稿膏ge嗝戈葛鸽gen哏geng梗颈gong弓杠蚣贡gou勾枸篝钩gu箍股菇贾骰gua刮guai拐guan官罐gui柜鲑guo锅ha虾han厂旱汗鼾hao耗薅蚝he核蝎鹤hen哏hong哄hu壶核芦葫huan浣hui洄hun昏huo扮货ji寄洁箕籍绩缉肌蜡辑jia伽押贾jian咸奸检槛监jiang僵匠奖浆jiao窖蕉跤jie捷洁籍jin巾烬筋jing阱颈jiu厩韭ju枸柜聚锯jue穴kai核kan槛砍kang坑kao烤考铐keng坑kong控ku骷kuang框矿kui盔窥kun卵la喇腊蜡lan篮lang廊lao撩痨酪li历栗篱荔lian苓镰liang粮粱量liao撩lie栗lin邻ling苓liu琉遛lou篓髅lu炉芦酪luan卵luo萝酪锣lv滤虑驴lve略ma抹蚂man馒mao矛耗锚mei墨媒媚煤莓miao庙苗mo墨抹摸蘑馍mu拇牡穆n哏na呐ne呐niao尿niu扭nuo呐ou藕pa叭琶芭pai迫pan判扳攀蟠pang乓榜螃pao炮胞袍pei培pen喷盆peng捧榜pi副啤培屁扑琵pian蝙piao瓢pin匕ping乒屏po珀迫pou培pu扑瀑蒲铺qi戚杞枝缉脐麒qian筋签铅qiang控枪qiao削敲橇翘蕉跤跷qie伽捷qin钦qiu囚蚯鳅qu枸蜡趣quan权犬qun裙ren忍run润sao哨扫se瑟sha鲨shai晒shan扇shao削勺哨搜she射碟蛇设shen参sheng甸绳shi匙堤寺尸试shu薯鼠shua刷shuai摔shui税shun盾shuo勺si厕寺蛳sou搜su塑速suan蒜sui尿sun笋suo唢梭ta塌挞tai胎苔tan毯炭舔tang螳躺ti嚏堤屉蹄tian吞甸舔tong筒铜tou骰tu兔吐徒秃tuan税tui税腿tun吞臀豚tuo税蛇鸵wa娲wei堤熨胃wen蚊wo卧蜗wu巫蜈鹉xi熄犀玺腊膝xia峡押斜虾xian县咸显藓陷xiang厢橡箱xiao削哨啸搜销xie斜蝎鲑xin薪xiu休绣臭xu休xue削穴靴xun梭薰训驯ya压押衙鸭yan厂檐焰砚铅阎yang养扬痒yao幼钥ye射斜椰yi射疫羿蚁蛇蛾译yin币荫蚓ying甸营蝇鹦yong俑you幼柚yu熨衙yue钥yun孕晕熨盾za杂zang脏赃zao噪槽灶皂窖蚤zei贼zeng综zha吒蜡闸zhai摘柴zhang仗帐杖账zhao爪蚤诏zhe堵zhen砧诊zhi旨枝痔织置蜘趾zhong盅蚣zhou啄帚扭柚皱肘zhu嘱猪蛛诸zhua抓爪zhui垂zhuo勺啄捉镯zi孜柴zong粽综zou趣zuo醋";

/**
 * The same thing in both languages, for a table that mixes them: the two are never on it together, and one is no
 * clue for the other. Only words that are on a card in one language at least.
 */
export const SAME = new Map(
  `苹果 apple|银行 bank|钥匙 key|国王 king|女王 queen|皇后 queen|王后 queen|心脏 heart|心 heart|手机 phone|月亮 moon|月球 moon|星星 star|明星 star|太阳 sun|乌龟 turtle|老虎 tiger|狮子 lion|大象 elephant|斑马 zebra|蜘蛛 spider|章鱼 octopus|鲨鱼 shark|海豚 dolphin|熊猫 panda|狐狸 fox|蝙蝠 bat|蝴蝶 butterfly|青蛙 frog|骆驼 camel|猴子 monkey|孔雀 peacock|企鹅 penguin|鳄鱼 crocodile|山羊 goat|猫头鹰 owl|恐龙 dinosaur|凤凰 phoenix|鹦鹉 parrot|蚊子 mosquito|水母 jellyfish|蜜蜂 bee|乌鸦 crow|天鹅 swan|松鼠 squirrel|螃蟹 crab|蜗牛 snail|绵羊 sheep|蟑螂 cockroach|熊 bear|鸭子 duck|老鹰 eagle|鹰 hawk|猎鹰 falcon|马 horse|鲸鱼 whale|蛇 snake|龙 dragon|老鼠 mouse|鼠标 mouse|飞蛾 moth|甲虫 beetle|羊羔 lamb|火鸡 turkey|燕子 swallow|蟋蟀 cricket|龙虾 lobster|医生 doctor|护士 nurse|警察 police|老师 teacher|厨师 chef|律师 lawyer|侦探 detective|海盗 pirate|间谍 spy|特工 spy|皇帝 emperor|公主 princess|王子 prince|魔术师 magician|宇航员 astronaut|小丑 clown|机器人 robot|吸血鬼 vampire|僵尸 zombie|木乃伊 mummy|稻草人 scarecrow|雪人 snowman|外星人 alien|巫婆 witch|女巫 witch|船长 captain|队长 captain|士兵 soldier|将军 general|骑士 knight|法官 judge|教练 coach|飞行员 pilot|诗人 poet|忍者 ninja|鬼 ghost|巨人 giant|裁判 umpire|双胞胎 twin|病人 patient|医院 hospital|学校 school|监狱 prison|图书馆 library|教堂 church|城堡 castle|灯塔 lighthouse|金字塔 pyramid|机场 airport|车站 station|隧道 tunnel|桥 bridge|电梯 elevator|厨房 kitchen|迷宫 maze|沙漠 desert|火山 volcano|瀑布 waterfall|岛屿 island|岛 island|森林 forest|海滩 beach|舞台 stage|故宫 palace|农场 farm|花园 garden|公园 park|博物馆 museum|寺庙 temple|塔 tower|河 river|山洞 cave|丛林 jungle|港口 port|码头 dock|彩虹 rainbow|闪电 lightning|雷 thunder|春天 spring|弹簧 spring|影子 shadow|云 cloud|浪 wave|波浪 wave|冰 ice|火 fire|烟 smoke|风暴 storm|彗星 comet|飞机 plane|火车 train|自行车 bicycle|自行车 bike|火箭 rocket|潜水艇 submarine|船 ship|渡轮 ferry|轮子 wheel|发动机 engine|电脑 computer|键盘 keyboard|相机 camera|电池 battery|蜡烛 candle|灯泡 bulb|灯 lamp|密码 password|密码 code|病毒 virus|闹钟 clock|钟 clock|手表 watch|收音机 radio|激光 laser|磁铁 magnet|锤子 hammer|钉子 nail|指甲 nail|剪刀 scissors|绳子 rope|梯子 ladder|斧头 axe|锯子 saw|锁 lock|胶水 glue|气球 balloon|风筝 kite|雨伞 umbrella|眼镜 glasses|手套 glove|围巾 scarf|帽子 hat|皇冠 crown|皮带 belt|领带 tie|西装 suit|纽扣 button|按钮 button|口袋 pocket|戒指 ring|镜子 mirror|梳子 comb|肥皂 soap|枕头 pillow|沙发 sofa|窗帘 curtain|地毯 carpet|椅子 chair|桌子 table|床 bed|被子 quilt|毯子 blanket|盒子 box|钢琴 piano|吉他 guitar|鼓 drum|竖琴 harp|歌剧 opera|唱片 record|面具 mask|木偶 puppet|邮票 stamp|报纸 newspaper|漫画 comic|足球 football|足球 soccer|拳击 boxing|射箭 archery|滑雪 ski|国际象棋 chess|扑克 poker|骰子 dice|奖杯 trophy|金牌 medal|奖牌 medal|铅笔 pencil|橡皮 eraser|尺子 ruler|粉笔 chalk|字典 dictionary|地图 map|信封 envelope|信 letter|日历 calendar|作业 homework|礼物 gift|礼物 present|彩票 lottery|骨头 bone|舌头 tongue|眉毛 eyebrow|胡子 beard|膝盖 knee|拳头 fist|牙齿 tooth|牙齿 teeth|大脑 brain|脑袋 head|手 hand|嘴 mouth|肘 elbow|脚 foot|秘密 secret|梦 dream|运气 luck|时间 time|记忆 memory|命运 fate|命运 destiny|金子 gold|黄金 gold|钻石 diamond|石油 oil|玻璃 glass|丝绸 silk|棉花 cotton|竹子 bamboo|仙人掌 cactus|玫瑰 rose|种子 seed|树根 root|叶子 leaf|毒药 poison|柠檬 lemon|西瓜 watermelon|香蕉 banana|葡萄 grape|芒果 mango|橙子 orange|南瓜 pumpkin|番茄 tomato|土豆 potato|辣椒 pepper|辣椒 chili|生姜 ginger|花生 peanut|坚果 nut|核桃 walnut|玉米 corn|面包 bread|蛋糕 cake|鸡蛋 egg|牛奶 milk|蜂蜜 honey|咖啡 coffee|盐 salt|吐司 toast|泡沫 bubble|泡泡 bubble|广告 advertisement|太极 taichi|陷阱 trap|宝藏 treasure|剑 sword|锚 anchor|箭 arrow|徽章 badge|蝴蝶结 bow|帐篷 tent|旗子 flag|喷泉 fountain|蜂巢 hive|珊瑚 coral|珍珠 pearl|贝壳 shell|指南针 compass|放大镜 magnifier|望远镜 telescope|海狸 beaver|冰球 hockey|三文鱼 salmon|海鸥 seagull|浣熊 raccoon|虎鲸 orca|寿司 sushi|蓝莓 blueberry|雪松 cedar|苔藓 moss|樱花 blossom|野火 wildfire|篝火 campfire|房租 rent|甜甜圈 donut|皮划艇 kayak|珍珠奶茶 bubble tea|奶茶 bubble tea|天车 skytrain|点心 dim sum|枫叶 maple|海堤 seawall|图腾柱 totem|水上飞机 seaplane|加拿大鹅 goose|冰箱 fridge|微波炉 microwave|吹风机 hairdryer|壁炉 fireplace|烟囱 chimney|水龙头 faucet|开关 switch|门铃 doorbell|围墙 wall|井盖 manhole|雕像 statue|胡同 alley|巷子 alley|插头 plug|空调 cooler|行李箱 suitcase|行李 luggage|行李 baggage|降落伞 parachute|跑道 runway|直升飞机 helicopter|坦克 tank|舵 wheel|甲板 deck|船桨 paddle|木筏 raft|马车 wagon|雪橇 sled|摩托车 motor|头盔 helmet|安全带 belt|后备箱 trunk|牛仔裤 jeans|裙子 skirt|婚纱 gown|礼服 tuxedo|斗篷 cape|斗篷 cloak|盔甲 armor|盾牌 shield|长矛 spear|弓箭 bow|匕首 dagger|子弹 bullet|炸弹 bomb|火把 torch|篮子 basket|水桶 bucket|扫帚 broom|垃圾桶 garbage|胶带 tape|墨水 ink|画框 frame|雕塑 sculpture|花瓶 vase|茶壶 teapot|茶杯 cup|酒瓶 bottle|开瓶器 corkscrew|勺子 spoon|叉子 fork|灰尘 dust|烟灰缸 ashtray|雪茄 cigar|烟斗 pipe|轮胎 tire|链条 chain|螺丝 bolt|扳手 wrench|电钻 drill|铲子 shovel|鸟巢 nest|蛛网 cobweb|笼子 cage|马厩 stable|猪 pig|牛 cow|驴 donkey|狼 wolf|仓鼠 hamster|兔子 rabbit|鹿 deer|长颈鹿 giraffe|犀牛 rhino|河马 hippo|袋鼠 kangaroo|考拉 koala|树懒 sloth|蝎子 scorpion|萤火虫 firefly|蜻蜓 dragonfly|跳蚤 flea|苍蝇 fly|乌贼 squid|麻雀 sparrow|鸵鸟 ostrich|火烈鸟 flamingo|鹅 goose|柳树 willow|桃花 peach|兰花 orchid|蘑菇 mushroom|藤蔓 vine|荆棘 thorn|杂草 weed|花瓣 petal|木头 wood|泥巴 mud|沙子 sand|石头 stone|石头 rock|鹅卵石 pebble|岩浆 lava|矿井 mine|银子 silver|水晶 crystal|琥珀 amber|翡翠 emerald|手镯 bracelet|耳环 earring|王座 throne|权杖 scepter|警笛 siren|特工 agent|密室 vault|合同 contract|支票 check|硬币 coin|老板 boss|矿工 miner|屠夫 butcher|理发师 barber|牙医 dentist|救生员 lifeguard|消防员 fireman|潜水员 diver|鼓手 drummer|歌手 singer|小提琴 violin|笛子 flute|锣 gong|铃铛 bell|音符 note|合唱 choir|幕布 curtain|聚光灯 spotlight|台词 script|彩排 rehearsal|门票 ticket|魔术 magic|咒语 spell|魔法棒 wand|天使 angel|恶魔 devil|恶魔 demon|地狱 hell|天堂 heaven|天堂 paradise|卫星 satellite|陨石 meteor|日食 eclipse|洪水 flood|旋风 tornado|暴雨 storm|乌云 cloud|日出 dawn|黄昏 dusk|午夜 midnight|清晨 morning|冬天 winter|夏天 summer|秋天 autumn|冰山 iceberg|雪崩 avalanche|峡谷 canyon|高原 plateau|沼泽 swamp|海浪 wave|潮汐 tide|孤岛 castaway|绿洲 oasis|村庄 village|摩天楼 skyscraper|阁楼 attic|走廊 corridor|楼梯 stairs|窗台 ledge|烟雾 smoke|蒸汽 steam|火花 spark|火焰 flame|灰烬 ash|回声 echo|噪音 noise|耳语 whisper|喷嚏 sneeze|打嗝 hiccup|脉搏 pulse|血液 blood|疫苗 vaccine|针筒 syringe|绷带 bandage|拐杖 crutch|疤痕 scar|假发 wig|肩膀 shoulder|手肘 elbow|脚趾 toe|肚子 stomach|骨架 skeleton|神经 nerve|拇指 thumb|腰带 belt|袖子 sleeve|补丁 patch|裤兜 pocket|接力棒 baton|冠军杯 trophy|马拉松 marathon|摔跤 wrestling|高尔夫 golf|橄榄球 rugby|滑板 skateboard|飞镖 darts|木马 trojan horse|拼图 puzzle|拼图 jigsaw|巧克力 chocolate|饼干 cookie|饼干 biscuit|果冻 jelly|薯片 chip|爆米花 popcorn|绿茶 tea|镜头 lens|底片 film|电视机 television|显微镜 microscope|沙漏 hourglass|秒表 timer|时差 jet lag|生日 birthday|婚礼 wedding|日记 diary|包裹 package|信鸽 pigeon|地道 tunnel|考试 exam|面试 interview|逃课 truant|课桌 desk|插队 queue|堵车 traffic|捷径 shortcut|边界 border|国旗 flag|小偷 thief|强盗 bandit|牛仔 cowboy|武士 samurai|角斗士 gladiator|探险家 explorer|骷髅 skull|骷髅 skeleton|棺材 coffin|墓碑 tombstone|鬼屋 haunted|独角兽 unicorn|美人鱼 mermaid|小矮人 dwarf|哨兵 guard|椰子 coconut|柚子 grapefruit|樱桃 cherry|草莓 strawberry|菠萝 pineapple|桃子 peach|杏仁 almond|腰果 cashew|开心果 pistachio|葡萄干 raisin|大蒜 garlic|洋葱 onion|黄瓜 cucumber|茄子 eggplant|披萨 pizza|汉堡 burger|热狗 hot dog|牛排 steak|沙拉 salad|三明治 sandwich|芝士 cheese|培根 bacon|香肠 sausage|可颂 croissant|布丁 pudding|华夫饼 waffle|拿铁 latte|冰块 ice cube|吸管 straw|外卖 takeout|小票 receipt|服务员 waiter|自助餐 buffet|秘方 recipe|围裙 apron|意大利面 spaghetti|生蚝 oyster|扇贝 scallop|凉茶 tea|彩蛋 easter egg|续集 sequel|预告片 trailer|红毯 red carpet|主角 hero|反派 villain|配角 sidekick|杂技 acrobat|芭蕾 ballet|探戈 tango|演唱会 concert|安可 encore|专辑 album|签名会 autograph|狗仔 paparazzi|乒乓 ping pong|网球 tennis|筹码 chip|老虎机 slot machine|旋转木马 carousel|蹦极 bungee|冲浪 surfboard|潜水 scuba|露营车 camper|赛马 jockey|哑铃 dumbbell|手办 figurine|手柄 joystick|外挂 hacker|副本 dungeon|复活 zombie|自拍杆 selfie|滤镜 filter|许愿 wishlist|打卡 check in|热搜 trending|拉黑 block|表情包 meme|网红 influencer|直播间 livestream|算法 algorithm|大数据 data|云盘 cloud|服务器 server|断网 offline|卡顿 lag|乱码 glitch|验证码 captcha|充电宝 power bank|退货 refund|聊天机器人 chatbot|密码锁 padlock|秒杀 flash sale|小号 username|签证 visa|海关 customs|转机 layover|红眼航班 red eye|免税店 duty free|护照 passport|青旅 hostel|导游 tour guide|纪念品 souvenir|特产 souvenir|公路旅行 road trip|睡袋 sleeping bag|防晒霜 sunblock|墨镜 sunglasses|人字拖 flip flop|泳衣 bikini|雪山 alps|极地 arctic|雨林 rainforest|赤道 equator|乡愁 homesick|留学生 student|小费 tip|威尼斯 venice|撒哈拉 sahara|风车 windmill|埃及 pyramid|狮身人面 sphinx|郁金香 tulip|珊瑚礁 coral reef|滑雪场 ski|宙斯 zeus|丘比特 cupid|潘多拉 pandora|美杜莎 medusa|圣剑 excalibur|圣杯 grail|精灵 elf|矮人 dwarf|巫师 wizard|炼金术 alchemist|水晶鞋 glass shoe|毒苹果 poison apple|灰姑娘 cinderella|长发公主 rapunzel|魔豆 beanstalk|神灯 genie lamp|飞毯 magic carpet|雷神锤 thor|客栈 tavern|暗器 dagger|仙丹 elixir|妖怪 monster|龙王 neptune|鬼火 ghost|加班 overwork|猎头 headhunter|简历 resume|面试官 interview|升职 promotion|加薪 raise|年终奖 bonus|会议室 boardroom|白板 whiteboard|截止日期 deadline|邮件 mail|复印机 copier|碎纸机 shredder|格子间 cubicle|出差 commute|破产 bankrupt|裁员 layoff|创业 startup|点名 roll call|迟到 tardy|奖状 diploma|成绩单 report card|宿舍 dorm|食堂 cafeteria|论文 thesis|论文 essay|实验室 laboratory|便利贴 sticky note|笔记本 notebook|黑板擦 eraser|毕业 graduation|校长 principal|股票 stock|被子 blanket|窗口 window|沙发 couch|厕所 toilet|阳台 balcony|电影院 cinema|浴缸 bath|马桶 toilet|项链 necklace|袜子 sock|睡衣 pajamas|拉链 zipper|钱包 wallet|流星 meteor|台风 hurricane|银河 galaxy|冰川 glacier|悬崖 cliff|草原 meadow|三轮车 tricycle|拖拉机 tractor|帆船 sail|救护车 ambulance|红绿灯 traffic|手电筒 flashlight|口罩 mask|方向盘 wheel|耳机 headphone|耳机 headset|麦克风 microphone|遥控器 remote|闹钟 alarm|二维码 pixel|防火墙 firewall|蚂蚁 ant|刺猬 hedgehog|乌鸦 raven|蚯蚓 worm|金鱼 goldfish|新娘 bride|新郎 groom|裁缝 tailor|模特 model|和尚 monk|猎人 hunter|向日葵 sunflower|蒲公英 dandelion|动物园 zoo|理发店 barber|保龄球 bowling|台球 pool|象棋 chess|拳击 boxer|跳绳 rope|金牌 gold|胡子 mustache|眼泪 tear|汗水 sweat|命运 fortune|烟花 fireworks|皮影 shadow|唱片 vinyl|喇叭 trumpet|口哨 whistle|头条 headline|明信片 postcard|地球仪 globe|算盘 calculator|黑板 blackboard|书包 backpack|试卷 exam`
    .split("|")
    .map((p): [string, string] => [p, p.slice(p.indexOf(" ") + 1)])
    .map(([p, en]) => [`${p.slice(0, p.indexOf(" "))}|${en}`, true]),
);
