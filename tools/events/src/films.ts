// Films by the names Chinese moviegoers know them by. The AI knew "The Shining" (《闪灵》) and made up the
// rest: 《睡魔圣诞颂歌》 for The Muppet Christmas Carol, 《父亲》 for Fatherland, 《生命的味道》 for Monty
// Python's The Meaning of Life (24 December 2026, the first day of three more cinemas). So a film here
// has the name it was released or is known under in mainland China, written down below, or its own;
// none is guessed.
import type { Category } from "./types";

/**
 * What the repertory cinemas show again and again (the Rio, The Cinematheque, VIFF Centre): "English | 中文",
 * a line each. Not a name two films share under two Chinese ones ("The Killer").
 */
const NAMES = `
2001: A Space Odyssey | 2001太空漫游
5 Centimeters Per Second | 秒速5厘米
A Better Tomorrow | 英雄本色
A Brighter Summer Day | 牯岭街少年杀人事件
A Christmas Story | 圣诞故事
A City of Sadness | 悲情城市
A Clockwork Orange | 发条橙
A Confucian Confusion | 独立时代
A Nightmare on Elm Street | 猛鬼街
A Short Film About Killing | 杀人短片
A Short Film About Love | 爱情短片
A Touch of Zen | 侠女
Akira | 阿基拉
Alien | 异形
Aliens | 异形2
Amélie | 天使爱美丽
Apocalypse Now | 现代启示录
Ashes of Time | 东邪西毒
Ashes of Time Redux | 东邪西毒：终极版
Back to the Future | 回到未来
Barbie | 芭比
Barry Lyndon | 巴里·林登
Before Midnight | 爱在午夜降临前
Before Sunrise | 爱在黎明破晓前
Before Sunset | 爱在日落黄昏时
Bicycle Thieves | 偷自行车的人
Blade Runner | 银翼杀手
Blade Runner 2049 | 银翼杀手2049
Blind Chance | 机遇之歌
Blue Velvet | 蓝丝绒
Boogie Nights | 不羁夜
Breakfast at Tiffany's | 蒂凡尼的早餐
Breathless | 筋疲力尽
Call Me by Your Name | 请以你的名字呼唤我
Carol | 卡罗尔
Casablanca | 卡萨布兰卡
Casino | 赌城风云
Castle in the Sky | 天空之城
Chinatown | 唐人街
Chungking Express | 重庆森林
Cinema Paradiso | 天堂电影院
Citizen Kane | 公民凯恩
Close Encounters of the Third Kind | 第三类接触
Clueless | 独领风骚
Crouching Tiger, Hidden Dragon | 卧虎藏龙
David Lynch's Dune | 沙丘
Days of Being Wild | 阿飞正传
Dead Poets Society | 死亡诗社
Decision to Leave | 分手的决心
Dekalog | 十诫
Die Hard | 虎胆龙威
Dirty Dancing | 辣身舞
Donnie Darko | 死亡幻觉
Dr. Strangelove | 奇爱博士
Dragon Inn | 龙门客栈
Drive My Car | 驾驶我的车
Dune | 沙丘
Dune: Part One | 沙丘
Dune: Part Two | 沙丘2
Dune: Part Three | 沙丘3
E.T. the Extra-Terrestrial | E.T.外星人
Eat Drink Man Woman | 饮食男女
Edward Scissorhands | 剪刀手爱德华
Elf | 圣诞精灵
Eraserhead | 橡皮头
Eternal Sunshine of the Spotless Mind | 暖暖内含光
Everything Everywhere All at Once | 瞬息全宇宙
Eyes Wide Shut | 大开眼戒
Fallen Angels | 堕落天使
Fantastic Mr. Fox | 了不起的狐狸爸爸
Farewell My Concubine | 霸王别姬
Fargo | 冰血暴
Fight Club | 搏击俱乐部
Flow | 猫猫的奇幻漂流
Flowers of Shanghai | 海上花
Forrest Gump | 阿甘正传
Full Metal Jacket | 全金属外壳
Get Out | 逃出绝命镇
Ghost in the Shell | 攻壳机动队
Ghostbusters | 捉鬼敢死队
Gone with the Wind | 乱世佳人
Good Will Hunting | 心灵捕手
Goodbye, Dragon Inn | 不散
Goodfellas | 好家伙
Grave of the Fireflies | 萤火虫之墓
Grease | 油脂
Gremlins | 小精灵
Groundhog Day | 土拨鼠之日
Happy Together | 春光乍泄
Harakiri | 切腹
Hard Boiled | 辣手神探
Hereditary | 遗传厄运
High and Low | 天国与地狱
Home Alone | 小鬼当家
House of Flying Daggers | 十面埋伏
Howl's Moving Castle | 哈尔的移动城堡
Ikiru | 生之欲
In the Mood for Love | 花样年华
Inception | 盗梦空间
Infernal Affairs | 无间道
Inglourious Basterds | 无耻混蛋
Interstellar | 星际穿越
It's a Wonderful Life | 生活多美好
Jaws | 大白鲨
Jurassic Park | 侏罗纪公园
Katyn | 卡廷惨案
Kiki's Delivery Service | 魔女宅急便
Kill Bill: Vol. 1 | 杀死比尔
Kill Bill: Vol. 2 | 杀死比尔2
Kung Fu Hustle | 功夫
L'innocente | 无辜者
La Dolce Vita | 甜蜜的生活
La Haine | 怒火青春
La La Land | 爱乐之城
Labyrinth | 魔幻迷宫
Late Spring | 晚春
Lawrence of Arabia | 阿拉伯的劳伦斯
Lost Highway | 妖夜慌踪
Lost in Translation | 迷失东京
Love Actually | 真爱至上
Mad Max: Fury Road | 疯狂的麦克斯4：狂暴之路
Magnolia | 木兰花
Mean Girls | 贱女孩
Memento | 记忆碎片
Memories of Murder | 杀人回忆
Metropolis | 大都会
Midsommar | 仲夏夜惊魂
Millennium Mambo | 千禧曼波
Mirror | 镜子
Monty Python and the Holy Grail | 巨蟒与圣杯
Monty Python's Life of Brian | 万世魔星
Monty Python's The Meaning of Life | 人生七部曲
Moonlight | 月光男孩
Moonrise Kingdom | 月升王国
Moulin Rouge! | 红磨坊
Mulholland Drive | 穆赫兰道
My Neighbor Totoro | 龙猫
My Night at Maud's | 慕德家一夜
Nausicaä of the Valley of the Wind | 风之谷
No Country for Old Men | 老无所依
North by Northwest | 西北偏北
Nosferatu | 诺斯费拉图
Notting Hill | 诺丁山
Oldboy | 老男孩
One Flew Over the Cuckoo's Nest | 飞越疯人院
Oppenheimer | 奥本海默
Paddington 2 | 帕丁顿熊2
Paprika | 红辣椒
Parasite | 寄生虫
Paris, Texas | 德州巴黎
Perfect Blue | 未麻的部屋
Perfect Days | 完美的日子
Persona | 假面
Phantom Thread | 魅影缝匠
Police Story | 警察故事
Ponyo | 悬崖上的金鱼姬
Porco Rosso | 红猪
Portrait of a Lady on Fire | 燃烧女子的肖像
Pretty Woman | 风月俏佳人
Princess Mononoke | 幽灵公主
Psycho | 惊魂记
Pulp Fiction | 低俗小说
Raging Bull | 愤怒的公牛
Raiders of the Lost Ark | 夺宝奇兵
Raise the Red Lantern | 大红灯笼高高挂
Ran | 乱
Rashomon | 罗生门
Rear Window | 后窗
Reservoir Dogs | 落水狗
Roman Holiday | 罗马假日
Rosemary's Baby | 罗斯玛丽的婴儿
Schindler's List | 辛德勒的名单
Se7en | 七宗罪
Seven Samurai | 七武士
Shaolin Soccer | 少林足球
Shoplifters | 小偷家族
Shrek | 怪物史莱克
Singin' in the Rain | 雨中曲
Solaris | 飞向太空
Some Like It Hot | 热情似火
Spirited Away | 千与千寻
Stalker | 潜行者
Star Wars | 星球大战
Still Life | 三峡好人
Sunset Boulevard | 日落大道
Suspiria | 阴风阵阵
Suzhou River | 苏州河
Taipei Story | 青梅竹马
Tampopo | 蒲公英
Taxi Driver | 出租车司机
Terminator 2: Judgment Day | 终结者2
That Day, on the Beach | 海滩的一天
The 400 Blows | 四百击
The Apartment | 桃色公寓
The Big Lebowski | 谋杀绿脚趾
The Birds | 群鸟
The Boy and the Heron | 你想活出怎样的人生
The Breakfast Club | 早餐俱乐部
The Dark Knight | 蝙蝠侠：黑暗骑士
The Double Life of Véronique | 两生花
The Elephant Man | 象人
The Exorcist | 驱魔人
The Fly | 变蝇人
The Godfather | 教父
The Godfather Part II | 教父2
The Goonies | 七宝奇谋
The Graduate | 毕业生
The Grand Budapest Hotel | 布达佩斯大饭店
The Grandmaster | 一代宗师
The Handmaiden | 小姐
The Lion King | 狮子王
The Lord of the Rings: The Fellowship of the Ring | 指环王：护戒使者
The Lord of the Rings: The Two Towers | 指环王：双塔奇兵
The Lord of the Rings: The Return of the King | 指环王：王者无敌
The Matrix | 黑客帝国
The Misfits | 乱点鸳鸯谱
The Muppet Christmas Carol | 布偶圣诞颂歌
The Nightmare Before Christmas | 圣诞夜惊魂
The Piano | 钢琴课
The Prestige | 致命魔术
The Princess Bride | 公主新娘
The Rocky Horror Picture Show | 洛基恐怖秀
The Royal Tenenbaums | 天才一族
The Seventh Seal | 第七封印
The Shawshank Redemption | 肖申克的救赎
The Shining | 闪灵
The Silence of the Lambs | 沉默的羔羊
The Social Network | 社交网络
The Sound of Music | 音乐之声
The Tales of Hoffmann | 霍夫曼的故事
The Terrorizers | 恐怖分子
The Thing | 怪形
The Truman Show | 楚门的世界
The Wedding Banquet | 喜宴
The Wizard of Oz | 绿野仙踪
There Will Be Blood | 血色将至
Three Colours: Blue | 蓝白红三部曲之蓝
Three Colours: White | 蓝白红三部曲之白
Three Colours: Red | 蓝白红三部曲之红
Throne of Blood | 蜘蛛巢城
Titanic | 泰坦尼克号
Tokyo Godfathers | 东京教父
Tokyo Story | 东京物语
Toy Story | 玩具总动员
Train to Busan | 釜山行
Trainspotting | 猜火车
Vertigo | 迷魂记
When Harry Met Sally... | 当哈利遇到莎莉
Whiplash | 爆裂鼓手
Whisper of the Heart | 侧耳倾听
White Christmas | 白色圣诞
Wings of Desire | 柏林苍穹下
Yi Yi | 一一
Yojimbo | 用心棒
Your Name. | 你的名字。
Zodiac | 十二宫
`;

/** A title as its own words: no accents, no case, no marks, nothing in brackets after it ("(1992)", "(Presented in 70mm)"). */
const keyOf = (title: string) =>
  title
    .replace(/\s*[([][^)\]]*[)\]]\s*$/, "")
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\bcolor(s?)\b/g, "colour$1")
    .trim();

let known: Map<string, string> | null = null;
/** The name a film is known by in Chinese, when it's one of those written down. */
export function filmInChinese(title: string): string | null {
  known ??= new Map(NAMES.trim().split("\n").map((l) => l.split(" | ") as [string, string]).map(([en, zh]) => [keyOf(en), zh]));
  return known.get(keyOf(title)) ?? null;
}

/** The cinemas: what they file under 文化展览 is a film (their concerts and comedy are filed as such). */
const CINEMAS: ReadonlySet<string> = new Set(["rio-theatre", "cinematheque", "park-theatre", "viff"]);
/** Another's film night: "Special Film Screening: The Muppet Christmas Carol (1992)". */
const FILM_NIGHT = /\b(?:film|movie)(?: screening| night)?s?\s*[:–—-]\s*(.+)$/i;
const QUOTED = /《[^《》]*》/g;

/**
 * A film's Chinese, with the name it's known by, or its own where that isn't written down: 《布偶圣诞颂歌》电影放映,
 * 《Fatherland》电影放映. What isn't a film, or has no Chinese yet, stays as it is.
 */
export function withFilmName<T extends { title: string; titleZh: string | null; summaryZh: string | null }>(source: string, category: Category | null, e: T): T {
  if (!e.titleZh) return e;
  const film = CINEMAS.has(source) && category === "arts" ? e.title : (FILM_NIGHT.exec(e.title)?.[1] ?? null);
  if (!film) return e;
  const own = film.replace(/\s*[([][^)\]]*[)\]]\s*$/, "").trim();
  const name = `《${filmInChinese(film) ?? own}》`;
  const quoted = e.titleZh.match(QUOTED)?.length ?? 0;
  // (one it quotes is the film; one it only names, "The Big Lebowski 电影放映", gets its marks)
  const titleZh = quoted === 1 ? e.titleZh.replace(QUOTED, name) : quoted === 0 && CINEMAS.has(source) ? `${name}电影放映` : e.titleZh;
  const summaryZh = e.summaryZh && (e.summaryZh.match(QUOTED)?.length ?? 0) === 1 ? e.summaryZh.replace(QUOTED, name) : e.summaryZh;
  return { ...e, titleZh, summaryZh };
}

/**
 * Three words the AI takes for others: a panto is a Christmas fairy tale played for laughs, not a mime's
 * (哑剧); sketch comedy isn't drawn (素描); burlesque isn't a strip show (脱衣舞).
 */
export function stageWords(text: string, said: string): string {
  let out = text;
  if (out.includes("哑剧") && !/\bmimes?\b/i.test(said)) out = out.replaceAll("哑剧", "童话喜剧");
  if (out.includes("素描喜剧")) out = out.replaceAll("素描喜剧", "短喜剧");
  // (「角色素描实验室」, Character Sketch Lab: Sketch Comedy)
  if (out.includes("素描") && /\bsketch comedy\b/i.test(said)) out = out.replaceAll("素描", "短剧");
  if (out.includes("脱衣舞") && /\bburlesque\b/i.test(said)) out = out.replaceAll("脱衣舞", "艳舞");
  return out;
}
