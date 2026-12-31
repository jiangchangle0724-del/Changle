/**
 * 禁词接歌's cards (打碟, shared/dj/relay.ts): what every line sung has to have in it, and words people sing in the
 * same breath. Each team gets one of those it mustn't sing, and only the other team is told.
 *
 * `say` is a word to sing, as big as the TV's sign. With `about` it's a kind of thing instead (颜色, 地名…), and `like`
 * finds it in a song's name. Its songs to sing from are in relayHints.ts (made by scripts/dj_songs/relay_hints.py: run it
 * for a new card, or one whose bans change). The bans go from words that slip out now and then to ones that slip out all the
 * time (the last two come up half as often: a round on them is over in two lines). Words only, never a line of a song.
 */
import type { T } from "../i18n";

export type RelayDeck = "zh" | "en";
export type RelayCard = {
  id: string;
  say: string;
  about?: T;
  like?: string;
  bans: string[];
  /** only from one day of the year to another ([month, day], both in it) */
  from?: [number, number];
  to?: [number, number];
};

const w = (say: string, bans: string): RelayCard => ({ id: say, say, bans: bans.split(" ") });
const k = (id: string, say: string, zh: string, en: string, like: string, bans: string, rest: Partial<RelayCard> = {}): RelayCard => ({ id, say, about: { zh, en }, like, bans: bans.split(" "), ...rest });

const ZH: RelayCard[] = [
  w("花", "香 春天 玫瑰 落 红 雨 开 你"),
  w("雨", "伞 淋 窗 泪 夜 天空 风 下"),
  w("风", "沙 云 自由 起 海 雨 花 吹"),
  w("雪", "北 圣诞 冷 冬天 落 花 白 下"),
  w("月", "代表 弯 故乡 圆 夜 光 心 亮"),
  w("星", "许愿 数 闪 眼睛 月亮 天空 夜 亮"),
  w("天空", "鸟 翅膀 云 大海 雨 蓝 飞 你"),
  w("海", "船 鱼 浪 蓝 深 天空 风 心"),
  w("太阳", "升 照 晒 月亮 笑 天空 光 明天"),
  w("夜", "灯 城市 深 梦 星星 孤单 黑 你"),
  w("梦", "追 青春 飞 真 夜 想 醒 你"),
  w("爱", "恨 永远 痛 心 不 一 你 我"),
  w("心", "碎 跳 伤 动 痛 爱 你 我"),
  w("泪", "擦 雨 笑 心 爱 掉 流 你"),
  w("眼睛", "闭 星星 泪 笑 里 心 看 你"),
  w("手", "握 松 左 紧 爱 放 牵 你"),
  w("笑", "傻 哭 开心 泪 眼 脸 我 你"),
  w("哭", "痛 雨 夜 笑 泪 想 不 你"),
  w("吻", "嘴 唇 雨 轻 最后 夜 爱 你"),
  w("抱", "温暖 冷 最后 紧 放 爱 我 你"),
  w("想", "念 每天 见 夜 爱 不 我 你"),
  w("回忆", "过去 美 时间 痛 忘 里 爱 你"),
  w("时间", "倒 慢 带走 忘 过 走 爱 你"),
  w("朋友", "普通 酒 一生 永远 好 一起 爱 你"),
  w("家", "灯 妈妈 远 路 爱 想 我 回"),
  w("路", "前方 长 回家 远 一起 人 风 走"),
  w("城市", "街 灯 孤单 雨 夜 人 爱 你"),
  w("酒", "故事 杯 朋友 夜 泪 爱 醉 喝"),
  w("歌", "耳边 情 一首 夜 爱 听 唱 你"),
  w("唱", "大声 跳 情 一起 听 爱 歌 你"),
  w("跳", "音乐 摇 身体 夜 一起 舞 心 来"),
  w("飞", "翅膀 鸟 自由 高 梦 天空 心 你"),
  w("冬天", "夏天 暖 春天 冷 风 雪 来 你"),
  w("春天", "冬天 故事 雨 风 里 花 来 你"),
  w("夏天", "蝉 秋天 海 过去 热 风 爱 你"),
  w("红", "豆 尘 玫瑰 灯 脸 白 心 花"),
  w("白", "衬衫 头 月光 云 雪 黑 红 天"),
  w("黑", "暗 眼睛 灯 白 色 你 天 夜"),
  w("蓝", "忧郁 深 白 眼睛 云 海 天空 色"),
  w("寂寞", "城市 冷 一个人 夜 心 不 爱 你"),
  w("孤单", "城市 冷 一个人 夜 心 不 爱 你"),
  w("自由", "海 飞 风 天空 心 爱 不 我"),
  w("幸福", "简单 笑 给 永远 一起 爱 我 你"),
  w("永远", "记得 变 朋友 心 一起 不 爱 你"),
  w("再见", "挥手 朋友 泪 明天 说 不 爱 你"),
  w("对不起", "没关系 错 没 心 说 爱 我 你"),
  w("世界", "美 变 全 里 一个 爱 我 你"),
  w("明天", "太阳 昨天 更 今天 会 爱 我 你"),
  w("冷", "冬天 雪 泪 手 夜 风 心 你"),
  w("远", "海 近 家 天 路 风 走 你"),
  w("老", "头发 岁月 爱情 年 慢慢 变 我 你"),
  w("走", "回头 远 风 路 一起 不 我 你"),
  w("听", "风 雨 说 海 歌 心 我 你"),
  w("忘", "时间 记 永远 爱 不 了 我 你"),
  w("青春", "岁月 梦 痛 年 歌 爱 我 你"),
  k("color", "颜色", "唱出来的要有一种颜色", "The line needs a colour", "红|白|黑|蓝|绿|黄|灰|紫|粉|青|彩虹|金", "绿 灰 黄 蓝 黑 白 红"),
  k("number", "数字", "唱出来的要有一个数字", "The line needs a number", "一|二|两|三|四|五|六|七|八|九|十|百|千|万|\\d", "九 万 七 千 三 两 一"),
  k("question", "问句", "要唱一句问句", "The line has to be a question", "吗|什么|谁|怎么|哪|几|为何", "哪里 怎么 为什么 谁 什么 吗"),
  k("place", "地名", "唱出来的要有一个地名", "The line needs the name of a place", "北京|上海|台北|成都|香港|东京|巴黎|伦敦|广东|南京|西藏|新疆|兰州|宁夏|东北|故宫|布拉格|米兰|鼓浪屿|长城|黄河|长江", "巴黎 香港 东京 上海 北京 成都 中国"),
  k("animal", "动物", "唱出来的要有一种动物", "The line needs an animal", "鱼|鸟|狼|蝶|猫|狗|马|龙|蜗牛|虫|羊|虎|燕|蜻蜓|兔|鼠|熊|牛|鹿|雁|鹰", "猫 马 蝴蝶 狼 龙 鸟 鱼"),
  k("english", "英文", "要唱一句英文", "The line has to be in English", "[A-Za-z]{2,}", "forever tonight baby me love I you"),
  k("body", "身体", "唱出来的要有身体的一个部位", "The line needs a part of the body", "手|眼|心|脸|头|嘴|唇|肩|背|脚|耳|腰|胸|发|指", "肩膀 嘴 头发 脸 眼睛 手 心"),
  k("weather", "天气", "唱出来的要有一种天气", "The line needs some weather", "雨|风|雪|晴|云|雷|雾|霜|阳光|彩虹", "雷 雾 晴 云 雪 风 雨"),
  k("season", "季节", "唱出来的要有一个季节", "The line needs a season", "春|夏|秋|冬", "秋 夏 冬 春"),
  k("taste", "吃的喝的", "唱出来的要有一样吃的或者喝的", "The line needs something to eat or drink", "酒|糖|茶|咖啡|苹果|巧克力|可乐|豆|饭|面|米|蛋糕|葡萄|柠檬|辣|奶|汤|稻香", "巧克力 苹果 茶 咖啡 糖 酒"),
  k("twice", "叠字", "唱出来的要有叠字，比如慢慢、轻轻", "The line needs a doubled word, like 慢慢 or 轻轻", "([\\u4e00-\\u9fff])\\1", "偷偷 静静 深深 天天 轻轻 慢慢"),
  k("ride", "车船飞机", "唱出来的要有能坐的：车、船、飞机", "The line needs something to ride: a car, a boat, a plane", "车|船|舟|飞机|地铁|单车|航|列车", "地铁 单车 飞机 火车 船 车"),
  k("call", "称呼", "唱出来的要有一个称呼，比如姑娘、先生", "The line has to call someone something, like 姑娘 or 先生", "姑娘|妈妈|爸|宝贝|女孩|男孩|兄弟|先生|小姐|哥|妹|姐|老师|亲爱的|女郎|少年", "先生 兄弟 女孩 姑娘 妈妈 宝贝"),
  k("time", "钟点日子", "唱出来的要有时候：今天、午夜、七点", "The line has to say when: today, midnight, seven o'clock", "今天|昨天|明天|今夜|今晚|午夜|凌晨|清晨|早晨|黄昏|周末|星期|点钟|月|年", "清晨 黄昏 昨天 今夜 明天 今天"),
  k("xmas", "圣诞新年", "唱一句圣诞歌或者新年歌", "A line from a Christmas or New Year song", "圣诞|新年|恭喜|铃儿|过年|雪人|Christmas|New Year", "铃 雪 祝 恭喜 圣诞 新年 快乐", { from: [12, 10], to: [1, 3] }),
  k("cny", "过年", "唱一句过年的歌", "A line from a Lunar New Year song", "恭喜|新年|过年|财神|大吉|春节|好运|迎春", "财 春 祝 福 新年 恭喜", { from: [1, 15], to: [2, 25] }),
];

const EN: RelayCard[] = [
  w("love", "hurt true forever heart never baby me you"),
  w("night", "moon stars dream long dance day light you"),
  w("heart", "soul beat mind broken break love my you"),
  w("baby", "please girl come one more love me you"),
  w("time", "waste back last first again life love you"),
  w("dance", "floor body music night tonight baby me you"),
  w("fire", "rain desire heart light girl burn love you"),
  w("rain", "umbrella sun pain tears cry fall me you"),
  w("sun", "summer moon rise rain sky day shine you"),
  w("star", "moon shoot bright sky shine light night you"),
  w("moon", "river blue dance stars fly night me you"),
  w("dream", "sweet big sleep true night love me you"),
  w("eyes", "blue open tears close look see my you"),
  w("world", "heal top change end whole love we you"),
  w("home", "road country far mama long take way me"),
  w("girl", "pretty boy hey fun world just my you"),
  w("boy", "girl bad city lonely pretty love my you"),
  w("money", "rich bills cash honey make need love me"),
  w("light", "blind city shine dark day night eyes you"),
  w("goodbye", "hello kiss cry never last say love you"),
  w("friend", "best lonely forever need love me my you"),
  w("sky", "diamonds stars blue high fall fly love you"),
  w("road", "country highway old long take home down me"),
  w("sorry", "late tears never now love say too you"),
  w("crazy", "call little drive right love go me you"),
  w("sweet", "sugar honey child dreams home baby love you"),
  w("tonight", "party feel right gonna dance love we you"),
  w("alone", "together walk home think night never love you"),
  w("kiss", "lips goodbye sweet girl rain love me you"),
  w("drive", "radio fast road car home night crazy you"),
  w("summer", "cruel days sun sweet nights love time you"),
  w("life", "live easy long time good love my you"),
  w("smile", "sun face eyes happy cry see your you"),
  w("wind", "blow sail candle free fly down me you"),
  w("angel", "wings heaven fly sky eyes love my you"),
  w("young", "forever wild free old dream love we you"),
  w("wait", "long time moment late never love for you"),
  k("color", "a colour", "唱出来的要有一种颜色", "The line needs a colour", "blue|red|black|white|yellow|green|purple|pink|gold|silver|grey|gray", "purple green gold white black red blue"),
  k("number", "a number", "唱出来的要有一个数字", "The line needs a number", "one|two|three|four|five|six|seven|ten|hundred|thousand|million|\\d", "seven thousand million hundred three two one"),
  k("question", "a question", "要唱一句问句", "The line has to be a question", "\\?|what|why|who|how|where|when", "where who why how what do you"),
  k("place", "a place", "唱出来的要有一个地名", "The line needs the name of a place", "york|california|london|hollywood|america|paris|vegas|havana|africa|alabama|georgia|tokyo|chicago|texas|memphis", "London Paris Hollywood California America city New"),
  k("animal", "an animal", "唱出来的要有一种动物", "The line needs an animal", "bird|dog|cat|lion|tiger|wolf|butterfly|horse|shark|snake|fox|bear|bee|dove", "lion wolf tiger butterfly cat dog bird"),
  k("body", "the body", "唱出来的要有身体的一个部位", "The line needs a part of the body", "heart|eye|hand|lip|face|head|hips|shoulder|arm|feet|hair|knee|skin", "lips hair face hands head eyes heart"),
  k("taste", "food or drink", "唱出来的要有一样吃的或者喝的", "The line needs something to eat or drink", "wine|sugar|candy|coffee|whiskey|honey|cherry|lemon|apple|pie|butter|tea|champagne|strawberry|watermelon", "coffee cherry whiskey candy wine honey sugar"),
  k("name", "a name", "唱出来的要有一个人名", "The line needs someone's name", "billie|jude|jolene|caroline|cecilia|johnny|maria|michelle|layla|roxanne|angie|eileen|delilah|stan|juliet|romeo|lucy|bobby", "Billie Jolene Caroline Johnny oh hey"),
  k("family", "family", "唱出来的要有一个家人", "The line needs someone in the family", "mama|mother|papa|daddy|father|brother|sister|son|daughter|mamma|mom", "sister son brother daddy baby mama"),
  k("week", "a day or an hour", "唱出来的要有时候：星期几、几点、今晚", "The line has to say when: a day, an hour, tonight", "monday|tuesday|friday|saturday|sunday|midnight|morning|tonight|today|yesterday|tomorrow|o'clock", "Monday midnight Friday morning today night"),
  k("lala", "la la la", "唱一句不是词的：la la la、oh oh、na na", "A line with no words: la la la, oh oh, na na", "la la|na na|oh|doo|hey|ooh|uh", "doo ooh yeah hey na oh la"),
  k("xmas", "Christmas", "唱一句圣诞歌", "A line from a Christmas song", "christmas|santa|jingle|snow|rudolph|sleigh|bells|merry", "Santa bells snow white want merry you", { from: [12, 1], to: [1, 1] }),
];

export const RELAY_CARDS: Record<RelayDeck, RelayCard[]> = { zh: ZH, en: EN };
