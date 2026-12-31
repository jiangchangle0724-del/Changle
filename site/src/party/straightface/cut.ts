import { glued, soft, wordsOf } from "../punchline/show/words";

/**
 * Where a line of a card's Chinese may end: after a word, as 神回复 finds them (punchline/show/words.ts), and never inside
 * one of these: names and words on the cards that no browser's dictionary has, so that it cuts them in two (威尔｜士人).
 */
export const NAMES = (
  "蒙特利尔 魁北克省 安大略省 曼尼托巴省 阿尔伯塔省 新斯科舍省 新不伦瑞克省 卡尔加里 欧肯纳根 奥肯那根 大温哥华 西温哥华 温哥华岛 史丹利公园 英吉利湾 菲沙河 汤普森河 渥太华河 哈德逊湾 哈德逊 福戈岛 丘吉尔镇 麦吉尔大学 维多利亚日 " +
  "诺森伯兰 威尔士 康沃尔 格拉斯哥 拉纳克郡 林肯郡 斯通黑文 尼斯湖 密歇根 麦基诺 印第安纳 比佛利山 卡拉布里亚 撒丁 阿玛尼亚克 德尔斐 斯洛文尼亚 哈萨克斯坦 马达加斯加 苏拉威西 马鲁古群岛 东南亚 东北部 东南部 昌南镇 伊斯特波特 " +
  "阿兹特克人 米克马克语 奇努克 萨利希语 克里族 契丹语 蒙古语 波斯语 冰岛语 苏格兰语 古法语 闽南语 因纽维阿卢特 俄罗斯人 奥斯曼 罗马帝国 中世纪 " +
  "路易十四 伊丽莎白 塞西尔 麦克劳德堡 罗西尼 阿瑞斯 老普林尼 阿佩利斯 阿勒克特律翁 黑兹利特 斯潘顿 蔡格尼克 德罗斯特 法迪曼 科里亚特 帕利泽 库克船长 尼姆佐维奇 奥尔科克 切斯伯勒 内克尔 杜克 布鲁姆 范成大 纪渻子 彭斯 东海帝皇 " +
  "柯林斯词典 歇后语 中英文 摩斯密码 茶马古道 斗牛士 果农 龙舌兰 君子兰 丁子香 玉子寿司 多加冰 哈布风暴 包子皮 雨林 湖冰 河湾"
).split(" ");
const ACROSS = new RegExp(NAMES.map((n) => [...n].join("[\u200b\u2060]?")).join("|"), "g");
const WHOLE = new RegExp(NAMES.join("|"), "g");

/** The text with those places marked in it, for a page (`soft`: no width, nothing to see). */
export function marks(text: string): string {
  const marked = soft(text);
  return marked === text ? text : marked.replace(ACROSS, (name) => name.replace(/\u200b/g, glued(marked) ? "\u2060" : ""));
}

/** Where one of the names goes on: no line ends there (in characters from the start). */
export function inside(text: string): Set<number> {
  const all = new Set<number>();
  for (const m of text.matchAll(WHOLE)) for (let i = 1; i < m[0].length; i++) all.add(m.index + i);
  return all;
}

/** The text in its pieces, for a picture and for whoever counts: a line may end after any of them. */
export function piecesOf(text: string): string[] {
  const no = inside(text);
  let at = 0;
  return wordsOf(text).reduce<string[]>((all, w) => {
    if (no.has(at)) all[all.length - 1] += w;
    else all.push(w);
    at += w.length;
    return all;
  }, []);
}
