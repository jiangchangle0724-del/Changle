/**
 * Chinese names and words, and what each is usually spent on: the shops people in China pay at, the kinds a payment app
 * files its lines under, and what a person writes down themselves ("菜场", "打车"). Chinese runs on without spaces, so a
 * word is looked for anywhere in a line. Words people file apart (理发, 宠物, 转账) are left out on purpose, as they are
 * in English (app/hints.ts). Static data shipped with the app: nothing is looked up.
 */
const SPENT: Record<string, string> = {
  dining: "餐饮 美食 餐厅 餐馆 饭店 饭馆 酒楼 酒家 酒吧 菜馆 食堂 食府 小吃 快餐 套餐 早餐 早点 早饭 午饭 午餐 晚饭 晚餐 夜宵 宵夜 聚餐 吃饭 外卖 火锅 烧烤 烤肉 烤鱼 烤鸭 串串 麻辣烫 麻辣香锅 冒菜 小龙虾 海鲜 大排档 面馆 拉面 牛肉面 米线 米粉 粉面 螺蛳粉 饺子 包子 馄饨 煎饼 盖饭 黄焖鸡 沙县 湘菜 川菜 粤菜 料理 寿司 披萨 比萨 汉堡 炸鸡 牛排 自助餐 咖啡 奶茶 茶饮 饮品 甜品 冰淇淋 蛋糕 面包 烘焙 茶楼 早茶 肯德基 麦当劳 必胜客 星巴克 瑞幸 库迪 蜜雪冰城 喜茶 奈雪 茶百道 古茗 沪上阿姨 霸王茶姬 一点点 海底捞 呷哺 西贝 老乡鸡 德克士 华莱士 塔斯汀 赛百味 达美乐 美团 饿了么 大众点评",
  groceries: "超市 菜市场 菜场 买菜 生鲜 水果 蔬菜 果蔬 便利 粮油 肉铺 杂货 农贸 副食 零食 食品 盒马 永辉 沃尔玛 家乐福 大润发 物美 华润万家 山姆 开市客 麦德龙 叮咚 山姆会员 朴朴 每日优鲜 钱大妈 百果园 罗森 美宜佳 京东到家 大统华",
  transport: "交通 出行 打车 出租车 网约车 滴滴 曹操 花小猪 哈啰 单车 青桔 电动车 地铁 公交 巴士 加油 中石化 中石油 中国石化 中国石油 停车 高速 过路费 过桥费 充电 特来电 修车 洗车 汽车 代驾 养车 轮渡",
  travel: "酒店 宾馆 民宿 旅馆 旅行 旅游 机票 航空 航班 火车 车票 船票 铁路 高铁 携程 去哪儿 飞猪 同程 途牛 华住 如家 汉庭 全季 亚朵 签证",
  shopping: "购物 淘宝 天猫 京东 拼多多 唯品会 得物 闲鱼 小红书 抖音电商 当当 苏宁 名创优品 优衣库 无印良品 宜家 屈臣氏 丝芙兰 商场 商城 百货 日用 服饰 服装 衣服 裤子 鞋子 化妆品 护肤 美妆 数码 电脑 手机 电器 家电 家居 家具 五金 文具 书店 买书 运动户外",
  utilities: "充值缴费 生活缴费 水费 电费 水电 燃气 煤气 天然气 暖气 话费 手机费 手机充值 宽带 网费 流量 中国移动 中国联通 中国电信 国家电网 南方电网 自来水",
  housing: "房租 租金 租房 物业 住房 房贷 装修 搬家 自如 链家",
  health: "医疗 医院 诊所 药房 药店 买药 看病 挂号 体检 牙医 口腔 牙科 看牙 中医 中药 针灸 健身 瑜伽 游泳 眼镜",
  entertainment: "娱乐 休闲 电影 影院 影城 演出 演唱会 唱歌 网吧 游戏 剧本杀 密室 桌游 台球 棋牌 猫眼 淘票票 大麦 门票 景区 乐园 动物园 博物馆 滑雪 彩票",
  subscriptions: "会员 腾讯视频 爱奇艺 优酷 芒果TV 哔哩哔哩 网易云音乐 喜马拉雅 百度网盘 订阅 自动续费",
  education: "教育 培训 学费 学校 大学 课程 考试 补习 辅导 驾校",
  family: "亲子 母婴 奶粉 尿布 幼儿园 托儿 保姆 亲友代付 亲属卡 爸妈 孩子",
  gifts: "礼物 礼品 红包 鲜花 花店 捐款 捐赠 公益 份子钱 随礼",
  insurance: "保险 车险",
  fees: "手续费 罚款 罚单 滞纳金",
  taxes: "税费 税款 税务 个税 报税",
  // (a payment app's own kinds for money that only moves: to and from the person's bank, what they borrowed there, what they put by)
  transfer: "账户存取",
  "card-payment": "信用借还 花呗还款 白条还款",
  investing: "投资理财",
};
/** The same for money that comes in; anything else that comes in is what it is when spent, a refund of it. */
const CAME: Record<string, string> = { pay: "工资 薪水 薪资 奖金 工钱 小费 兼职", interest: "利息 收益", benefits: "退税 补助 牛奶金", "other-income": "红包 卖出 卖掉 卖了 二手" };

const byWord = (words: Record<string, string>): ReadonlyMap<string, string> => new Map(Object.entries(words).flatMap(([category, all]) => all.split(" ").map((word): [string, string] => [word, category])));
const OUT = byWord(SPENT), IN = byWord(CAME);
/** The longest there is. */
const MOST = 5;

type Found = { category: string; by: string } | null;
/** The longest of them in one run of characters, and of two as long the later: a Chinese name says at its end what it is. */
function longestIn(run: string, words: ReadonlyMap<string, string>): Found {
  let best: Found = null;
  for (let i = 0; i < run.length - 1; i++) {
    for (let n = MOST; n >= (best?.by.length ?? 2); n--) {
      const by = run.slice(i, i + n), category = by.length === n ? words.get(by) : undefined;
      if (!category) continue;
      best = { category, by };
      break;
    }
  }
  return best;
}

/** What a line's folded words say it is; the first run of them that says anything decides (after it comes which branch, or where). */
export function hanOf(text: string, amount = -1): Found {
  if (!/[\u4e00-\u9fff]/.test(text)) return null;
  const runs = text.split(" "), find = (words: ReadonlyMap<string, string>): Found => {
    for (const run of runs) {
      const found = longestIn(run, words);
      if (found) return found;
    }
    return null;
  };
  return (amount > 0 ? find(IN) : null) ?? find(OUT);
}
