import type { T } from "../i18n";

/**
 * Everything 团子 can tell a drawing is of (你画我猜 for one; party/draw/eye.ts), in the order its net says
 * them: the word in both languages, and how well it knows it. 1 it nearly always gets, 2 mostly, 3 when
 * it's drawn clearly, 0 it only ever blurts out and is never asked for. The levels are how often it was
 * right about drawings it hadn't seen; the kinds of thing are those of the Quick, Draw! dataset (Google,
 * CC BY 4.0). Changing the order needs a new net.
 */
const LIST = [
  "飞机|Airplane|1", "闹钟|Alarm clock|3", "救护车|Ambulance|3", "天使|Angel|1", "蚂蚁|Ant|2", "苹果|Apple|1",
  "斧头|Axe|3", "书包|Backpack|3", "香蕉|Banana|3", "创可贴|Band-aid|2", "棒球|Baseball|3", "篮子|Basket|2",
  "篮球|Basketball|3", "蝙蝠|Bat|2", "浴缸|Bathtub|2", "熊|Bear|0", "床|Bed|2", "蜜蜂|Bee|2",
  "长椅|Bench|0", "自行车|Bicycle|3", "望远镜|Binoculars|3", "小鸟|Bird|0", "书|Book|1", "回旋镖|Boomerang|2",
  "领结|Bow tie|1", "大脑|Brain|3", "面包|Bread|0", "桥|Bridge|0", "西兰花|Broccoli|3", "扫把|Broom|1",
  "水桶|Bucket|3", "公交车|Bus|1", "蝴蝶|Butterfly|1", "仙人掌|Cactus|2", "蛋糕|Cake|2", "计算器|Calculator|1",
  "日历|Calendar|3", "骆驼|Camel|1", "相机|Camera|2", "篝火|Campfire|2", "蜡烛|Candle|1", "独木舟|Canoe|3",
  "汽车|Car|2", "胡萝卜|Carrot|1", "城堡|Castle|1", "猫|Cat|3", "手机|Phone|2", "椅子|Chair|1",
  "教堂|Church|2", "圆圈|A circle|0", "钟表|Clock|3", "云|Cloud|2", "指南针|Compass|3", "电脑|Computer|2",
  "饼干|Cookie|1", "沙发|Sofa|2", "奶牛|Cow|3", "螃蟹|Crab|2", "鳄鱼|Crocodile|3", "王冠|Crown|1",
  "邮轮|Cruise ship|2", "杯子|Cup|2", "钻石|Diamond|1", "狗|Dog|0", "海豚|Dolphin|3", "甜甜圈|Donut|2",
  "门|Door|3", "龙|Dragon|0", "鼓|Drum|2", "鸭子|Duck|3", "哑铃|Dumbbell|2", "耳朵|Ear|3",
  "大象|Elephant|1", "信封|Envelope|1", "眼睛|Eye|2", "眼镜|Glasses|1", "电风扇|Fan|3", "羽毛|Feather|3",
  "栅栏|Fence|2", "消防栓|Fire hydrant|0", "壁炉|Fireplace|2", "消防车|Fire truck|3", "鱼|Fish|1", "火烈鸟|Flamingo|2",
  "手电筒|Flashlight|1", "人字拖|Flip-flops|2", "落地灯|Floor lamp|1", "花|Flower|2", "飞碟|UFO|3", "脚|Foot|2",
  "叉子|Fork|2", "青蛙|Frog|0", "平底锅|Frying pan|2", "长颈鹿|Giraffe|1", "葡萄|Grapes|1", "吉他|Guitar|3",
  "汉堡|Hamburger|1", "锤子|Hammer|2", "手|Hand|1", "竖琴|Harp|1", "帽子|Hat|3", "耳机|Headphones|1",
  "刺猬|Hedgehog|2", "直升机|Helicopter|1", "头盔|Helmet|3", "冰球棍|Hockey stick|1", "马|Horse|3", "医院|Hospital|2",
  "热气球|Hot air balloon|3", "热狗|Hot dog|3", "沙漏|Hourglass|1", "房子|House|1", "盆栽|Potted plant|2", "冰淇淋|Ice cream|1",
  "外套|Jacket|3", "监狱|Jail|2", "袋鼠|Kangaroo|2", "钥匙|Key|2", "键盘|Keyboard|0", "刀|Knife|3",
  "梯子|Ladder|1", "灯笼|Lantern|2", "树叶|Leaf|2", "灯泡|Light bulb|3", "灯塔|Lighthouse|2", "闪电|Lightning|0",
  "一条线|A line|0", "狮子|Lion|2", "口红|Lipstick|2", "龙虾|Lobster|0", "棒棒糖|Lollipop|1", "邮箱|Mailbox|3",
  "地图|Map|2", "大喇叭|Megaphone|2", "美人鱼|Mermaid|2", "麦克风|Microphone|0", "微波炉|Microwave|1", "猴子|Monkey|3",
  "月亮|Moon|3", "蚊子|Mosquito|0", "摩托车|Motorcycle|0", "山|Mountain|2", "老鼠|Mouse|0", "八字胡|Mustache|3",
  "嘴巴|Mouth|2", "蘑菇|Mushroom|2", "项链|Necklace|2", "鼻子|Nose|3", "章鱼|Octopus|2", "洋葱|Onion|2",
  "猫头鹰|Owl|3", "画笔|Paintbrush|3", "椰子树|Palm tree|3", "熊猫|Panda|3", "裤子|Pants|2", "回形针|Paper clip|2",
  "降落伞|Parachute|2", "鹦鹉|Parrot|0", "护照|Passport|0", "花生|Peanut|2", "梨|Pear|2", "铅笔|Pencil|2",
  "企鹅|Penguin|2", "钢琴|Piano|3", "猪|Pig|3", "枕头|Pillow|3", "菠萝|Pineapple|2", "披萨|Pizza|3",
  "冰棍|Popsicle|2", "插座|Power outlet|3", "手提包|Handbag|2", "兔子|Rabbit|2", "浣熊|Raccoon|0", "下雨|Rain|1",
  "彩虹|Rainbow|1", "遥控器|Remote control|2", "犀牛|Rhino|2", "过山车|Roller coaster|0", "溜冰鞋|Roller skates|1", "帆船|Sailboat|1",
  "三明治|Sandwich|3", "锯子|Saw|1", "萨克斯|Saxophone|2", "剪刀|Scissors|1", "蝎子|Scorpion|1", "螺丝刀|Screwdriver|2",
  "乌龟|Turtle|1", "跷跷板|Seesaw|1", "鲨鱼|Shark|2", "绵羊|Sheep|1", "鞋子|Shoe|2", "短裤|Shorts|1",
  "铲子|Shovel|3", "滑板|Skateboard|1", "骷髅|Skull|2", "高楼|Skyscraper|0", "笑脸|Smiley face|1", "蜗牛|Snail|1",
  "蛇|Snake|0", "雪花|Snowflake|1", "雪人|Snowman|1", "足球|Soccer ball|3", "袜子|Socks|2", "蜘蛛|Spider|2",
  "勺子|Spoon|2", "方块|A square|0", "松鼠|Squirrel|2", "楼梯|Stairs|1", "星星|Star|1", "牛排|Steak|0",
  "听诊器|Stethoscope|2", "停车标志|Stop sign|2", "草莓|Strawberry|1", "路灯|Streetlight|2", "潜水艇|Submarine|2", "行李箱|Suitcase|0",
  "太阳|Sun|1", "天鹅|Swan|3", "毛衣|Sweater|2", "秋千|Swing|1", "宝剑|Sword|1", "针筒|Syringe|0",
  "桌子|Table|2", "茶壶|Teapot|2", "泰迪熊|Teddy bear|3", "电话|Telephone|0", "电视|TV|1", "网球拍|Tennis racket|2",
  "帐篷|Tent|2", "埃菲尔铁塔|Eiffel Tower|1", "长城|Great Wall|0", "蒙娜丽莎|Mona Lisa|1", "老虎|Tiger|0", "烤面包机|Toaster|2",
  "马桶|Toilet|2", "牙齿|Tooth|2", "牙刷|Toothbrush|1", "牙膏|Toothpaste|0", "龙卷风|Tornado|2", "拖拉机|Tractor|2",
  "红绿灯|Traffic light|2", "火车|Train|3", "树|Tree|2", "三角形|A triangle|0", "卡车|Truck|3", "小号|Trumpet|3",
  "T恤|T-shirt|1", "雨伞|Umbrella|1", "内裤|Underwear|3", "花瓶|Vase|2", "小提琴|Violin|0", "洗衣机|Washing machine|2",
  "西瓜|Watermelon|3", "滑梯|Slide|2", "鲸鱼|Whale|3", "轮子|Wheel|2", "风车|Windmill|2", "酒瓶|Wine bottle|0",
  "红酒杯|Wine glass|1", "手表|Watch|3", "瑜伽|Yoga|0", "斑马|Zebra|2", "弯弯的线|A squiggle|0",
];

export type EyeWord = T & { level: 0 | 1 | 2 | 3 };

export const EYE_WORDS: readonly EyeWord[] = LIST.map((row) => {
  const [zh, en, level] = row.split("|");
  return { zh, en, level: Number(level) as EyeWord["level"] };
});
