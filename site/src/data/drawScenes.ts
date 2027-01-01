import type { T } from "../i18n";

/**
 * 传画's third card (你画我猜, everyone drawing at once): something silly to draw, which has further to go wrong on its way
 * round the table than a word has. Fit for every table: nobody hurt, nobody mocked, nothing a grandmother wouldn't draw.
 */
const LIST = [
  // animals up to something
  "恐龙打麻将|A dinosaur playing mahjong", "海鸥抢薯条|A seagull stealing fries", "浣熊翻垃圾桶|A raccoon in the trash", "熊猫练功夫|A panda doing kung fu",
  "猫在开会|A cat in a meeting", "鲨鱼刷牙|A shark brushing its teeth", "企鹅晒太阳|A penguin sunbathing", "长颈鹿打领带|A giraffe in a tie",
  "奶牛跳伞|A cow skydiving", "大象走钢丝|An elephant on a tightrope", "狗在遛人|A dog walking its human", "章鱼弹钢琴|An octopus playing the piano",
  "老鼠追猫|A mouse chasing a cat", "鱼在钓人|A fish catching a man", "乌龟超速被罚|A turtle with a speeding ticket", "蜗牛搬家|A snail moving house",
  "鸭子排队上车|Ducks lining up for the bus", "大雁追着人跑|A goose chasing a man", "熊在露营|A bear camping", "老虎拔牙|A tiger at the dentist",
  "猪在天上飞|A flying pig", "狮子烫头发|A lion getting a perm", "蚊子开派对|A mosquito party", "鳄鱼穿高跟鞋|A crocodile in high heels",
  "仓鼠举重|A hamster lifting weights", "绵羊数人|A sheep counting people", "猴子照镜子|A monkey at the mirror", "骑鲨鱼冲浪|Surfing on a shark",
  "冰箱里住着企鹅|A penguin in the fridge", "猫推倒圣诞树|A cat knocking over the tree", "狗吃了作业|The dog ate my homework", "医生给熊打针|A bear getting a shot",
  "鸽子送快递|A pigeon delivering parcels", "树懒参加赛跑|A sloth in a race", "鸵鸟打高尔夫|An ostrich playing golf",
  // made-up people
  "圣诞老人卡在烟囱里|Santa stuck in a chimney", "外星人点外卖|An alien ordering takeout", "雪人泡温泉|A snowman in a hot spring", "吸血鬼看牙医|A vampire at the dentist",
  "木乃伊上厕所|A mummy on the toilet", "美人鱼学骑车|A mermaid learning to bike", "机器人谈恋爱|A robot in love", "鬼被吓哭了|A ghost scared to tears",
  "龙感冒了|A dragon with a cold", "独角兽堵车|A unicorn in traffic", "皇帝挤公交|An emperor on a packed bus", "皇帝的新衣|The emperor's new clothes",
  "海盗晕船|A seasick pirate", "忍者摔了一跤|A ninja falling over", "宇航员放风筝|An astronaut flying a kite", "超级英雄晾衣服|A superhero doing laundry",
  "月亮上吃火锅|Hot pot on the moon", "在云上睡午觉|Napping on a cloud", "从彩虹上滑下来|Sliding down a rainbow", "仙人掌抱气球|A cactus hugging a balloon",
  "雪怪吹空调|A yeti with the air con on", "土豆躺在沙发上|A potato on the couch",
  // people we know
  "奶奶骑摩托车|Grandma on a motorcycle", "爷爷打游戏|Grandpa playing video games", "婴儿开车|A baby driving a car", "广场舞大妈|Aunties dancing in the square",
  "老板在台上跳舞|The boss dancing on stage", "相亲遇到前任|A blind date with your ex", "加班到天亮|Working until sunrise", "减肥又去吃火锅|Hot pot on a diet",
  "手机掉进马桶|A phone in the toilet", "自拍掉进水里|A selfie, then a splash", "堵车堵到睡着|Asleep in a traffic jam", "在健身房睡觉|Sleeping at the gym",
  "煮面煮糊了|Burnt noodles", "鸟屎掉在头上|A bird pooped on my head", "被狗拖着跑|Dragged along by a dog", "偷吃被妈妈抓到|Caught sneaking a snack",
  "头发剪坏了|A terrible haircut", "裤子穿反了|Pants on backwards", "电梯里放屁|A fart in the elevator", "坐过山车吐了|Sick on a roller coaster",
  "满屋找遥控器|Where's the remote?", "抱着鸡坐飞机|On a plane with a chicken", "用筷子喝汤|Soup with chopsticks", "挤进小裤子|Squeezing into tiny pants",
  "三个人打一把伞|Three under one umbrella", "下雨没带伞|Caught in the rain", "露营被熊追|Chased by a bear", "被海鸥围住|Surrounded by seagulls",
  "抱着枕头哭|Crying into a pillow", "在火锅里游泳|Swimming in a hot pot", "电视里伸出一只手|A hand out of the TV", "鸡吃炸鸡|A chicken eating fried chicken",
  // sayings, as they are
  "猴子捞月|Monkeys fishing for the moon", "狐假虎威|A fox with a tiger behind it", "骑虎难下|Stuck riding a tiger",
  // the season's, any time
  "抢红包|Grabbing red envelopes", "吃年夜饭|New Year's Eve dinner", "烟花吓到狗|Fireworks scaring the dog", "倒数的时候睡着了|Asleep at the countdown",
  "香槟喷了一脸|Champagne in the face", "舞狮子|A lion dance", "打雪仗|A snowball fight", "很丑的雪人|A very ugly snowman",
] as const;

export const DRAW_SCENES: readonly T[] = LIST.map((x) => {
  const [zh, en] = x.split("|");
  return { zh, en };
});
