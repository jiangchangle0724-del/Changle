import type { T } from "../i18n";

/**
 * 你画我猜's kinds of word: halfway through a round the guessers are told which kind it is
 * (提示：动物), as the game has always been played. Each word of DRAW_WORDS is in exactly one kind,
 * by its Chinese (a test keeps it so: a word added to the list needs a kind here too).
 */
export const KIND_NAMES = {
  animal: { zh: "动物", en: "An animal" },
  food: { zh: "吃的喝的", en: "Food or drink" },
  thing: { zh: "东西", en: "A thing" },
  vehicle: { zh: "交通工具", en: "A vehicle" },
  nature: { zh: "大自然", en: "Nature or the sky" },
  place: { zh: "地方", en: "A place" },
  person: { zh: "人物", en: "A person or character" },
  action: { zh: "做的事", en: "Something people do" },
  occasion: { zh: "节日和场合", en: "An occasion" },
  mishap: { zh: "倒霉事", en: "A mishap" },
  feeling: { zh: "心情", en: "A feeling" },
  love: { zh: "恋爱", en: "Love and dating" },
  work: { zh: "上班", en: "Work life" },
  slang: { zh: "网络热词", en: "Internet slang" },
  saying: { zh: "成语俗语", en: "A saying" },
  idea: { zh: "抽象概念", en: "An idea" },
  body: { zh: "身上的", en: "Part of a body" },
} satisfies Record<string, T>;

export type Kind = keyof typeof KIND_NAMES;

/** The words of each kind, by their Chinese, a space between. (Those only 画给团子猜 asks for too, data/drawEye.ts: a drawing of one can be sent to a friend.) */
export const KIND_WORDS: Record<Kind, string> = {
  animal:
    "猫 鱼 蝴蝶 蜗牛 蛇 骆驼 企鹅 龙 熊猫 狗 兔子 老虎 大象 长颈鹿 猴子 狮子 青蛙 乌龟 螃蟹 章鱼 鲨鱼 鲸鱼 蜜蜂 蜘蛛 老鼠 猪 奶牛 鸭子 公鸡 猫头鹰 恐龙 刺猬 三文鱼 独角兽 加拿大鹅 蚂蚁 蝙蝠 鳄鱼 海豚 火烈鸟 马 袋鼠 犀牛 蝎子 绵羊 松鼠 天鹅 斑马",
  food: "苹果 蛋糕 香蕉 鸡蛋 冰淇淋 披萨 饺子 火锅 面条 西瓜 烧烤 奶茶 外卖 草莓 葡萄 菠萝 樱桃 胡萝卜 玉米 蘑菇 辣椒 汉堡 薯条 热狗 甜甜圈 棒棒糖 寿司 包子 月饼 咖啡 面包 奶酪 爆米花 枫糖浆 西兰花 饼干 洋葱 花生 梨 冰棍 三明治",
  thing:
    "雨伞 书 眼镜 杯子 手机 帽子 钥匙 椅子 钟表 爱心 皮球 鞋子 蜡烛 气球 牙刷 吉他 门 筷子 电视 钱包 耳机 灯泡 麻将 快递 红包 摩天轮 过山车 护照 叉子 勺子 碗 床 沙发 台灯 窗户 楼梯 马桶 镜子 枕头 剪刀 铅笔 书包 信封 礼物 相机 电脑 遥控器 电池 闹钟 手表 戒指 领带 袜子 手套 围巾 口罩 牙膏 梳子 篮球 足球 滑板 帐篷 红绿灯 风车 王冠 宝箱 钢琴 鼓 麦克风 锤子 梯子 垃圾桶 骰子 灯笼 图腾柱 斧头 创可贴 棒球 篮子 浴缸 望远镜 回旋镖 领结 扫把 水桶 计算器 日历 指南针 钻石 哑铃 电风扇 羽毛 栅栏 壁炉 手电筒 人字拖 落地灯 平底锅 竖琴 头盔 冰球棍 沙漏 盆栽 外套 刀 口红 邮箱 地图 大喇叭 微波炉 项链 画笔 裤子 回形针 降落伞 插座 手提包 溜冰鞋 锯子 萨克斯 螺丝刀 跷跷板 短裤 铲子 听诊器 停车标志 路灯 毛衣 秋千 宝剑 桌子 茶壶 泰迪熊 网球拍 烤面包机 小号 T恤 内裤 花瓶 洗衣机 滑梯 轮子 红酒杯",
  vehicle: "汽车 自行车 飞机 船 地铁 火车 公交车 卡车 直升机 火箭 潜水艇 摩托车 雪橇 救护车 独木舟 邮轮 消防车 飞碟 热气球 帆船 拖拉机",
  nature: "太阳 花 月亮 树 星星 云 火山 下雨 彩虹 地震 枫叶 山 雪花 闪电 火 树叶 仙人掌 向日葵 玫瑰 贝壳 地球 雪崩 龙卷风 日落 流星 日食 黑洞 篝火 椰子树",
  place:
    "房子 桥 健身房 灯塔 机场 温哥华 城堡 医院 动物园 游乐园 图书馆 超市 海滩 沙漠 森林 瀑布 小岛 金字塔 长城 埃菲尔铁塔 自由女神像 鬼屋 狮门大桥 斯坦利公园 教堂 监狱",
  person:
    "雪人 牙医 海盗 宇航员 网红 消防员 打工人 柠檬精 月光族 机器人 外星人 鬼 医生 警察 厨师 老师 魔术师 小丑 美人鱼 吸血鬼 超级英雄 忍者 农民 画家 侦探 国王 公主 新娘 婴儿 双胞胎 圣诞老人 木乃伊 僵尸 吃货 学霸 宅男 气氛组 社牛 熊孩子 夜猫子 路痴 天使 蒙娜丽莎",
  action:
    "减肥 熬夜 滑雪 直播 瑜伽 自拍 放鞭炮 包饺子 刷牙 洗澡 打喷嚏 打哈欠 钓鱼 露营 爬山 理发 搬家 堆雪人 放风筝 追公交 睡懒觉 冰球 跳舞 唱歌 游泳 跑步 跳绳 拔河 捉迷藏 冲浪 潜水 骑马 跳伞 蹦极 下棋 打保龄球 拍照 做饭 洗碗 扫地 遛狗 购物 排队 打电话 刷手机 打游戏 看电影 发呆 打呼噜 做梦 打太极 舞狮 干杯 喝醉 吹牛 放鸽子 拼酒",
  occasion: "婚礼 春节 考试 生日派对 圣诞节 万圣节 中秋节 情人节 毕业 双十一",
  mishap: "感冒 失眠 堵车 迷路 塞车 鬼压床 时差 宿醉 社死 迟到 停电 爆胎 晕车 抽筋 打针 拔牙 断片 鬼打墙",
  feeling: "尴尬 嫉妒 社恐 深夜emo 上头 破防 怀旧 后悔 孤独 幸福 紧张 愤怒 害羞 无聊 希望 自我怀疑 心累 起床气 微醺",
  love: "相亲 求婚 暧昧 吃醋 冷暴力 网恋 初恋 失恋 暗恋 一见钟情 异地恋 分手 恋爱脑",
  work: "加班 内卷 画饼 摸鱼 面试 开会 下班 背锅 甩锅 裸辞 跳槽 加薪 炒鱿鱼 拍马屁 走后门 年终奖 周一综合症 头脑风暴",
  slang:
    "躺平 塑料友情 凡尔赛 剧透 摆烂 佛系 秒回 已读不回 开盲盒 间歇性努力 吃瓜 种草 拔草 割韭菜 薅羊毛 剁手 打卡 颜值 吃土 精致穷 报复性熬夜 尬聊 冷场 金鱼记忆",
  saying: "对牛弹琴 画蛇添足 守株待兔 井底之蛙 亡羊补牢 一石二鸟 杞人忧天 掩耳盗铃 鸡飞狗跳 七上八下 雪中送炭 锦上添花 望梅止渴 喜极而泣 酒后吐真言",
  idea: "中年危机 拖延症 选择困难 断舍离 养生 空巢 灵感 自由 第六感 秘密 谎言 时间 回忆 运气 完美主义 灵魂出窍 时间旅行 平行宇宙 似曾相识 蝴蝶效应 多米诺骨牌 墨菲定律",
  body: "大脑 耳朵 眼睛 脚 手 八字胡 嘴巴 鼻子 骷髅 笑脸 牙齿",
};

const BY_WORD = new Map<string, Kind>();
for (const kind of Object.keys(KIND_WORDS) as Kind[]) for (const zh of KIND_WORDS[kind].split(" ")) BY_WORD.set(zh, kind);

/** The kind of a word, by its Chinese ("thing" for one that has none yet). */
export function kindOf(zh: string): Kind {
  return BY_WORD.get(zh) ?? "thing";
}
