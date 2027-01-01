/**
 * Traditional characters read as simplified ones, for the words a question or a search is asked in: 「這個月花了多少錢」 is
 * 「这个月花了多少钱」. Only the characters those words use (ask.ts, when.ts, query.ts), each for one, so that every place
 * in the text stays where it was. A merchant's or an account's own name is never changed by it.
 */
const PAIRS = "這这個个為为麼么買买賣卖錢钱還还訂订閱阅帳账賬账戶户餘余額额預预標标幾几筆笔間间過过內内週周禮礼發发賺赚掙挣貴贵類类費费車车飯饭館馆廳厅醫医" +
  "療疗險险稅税學学電电話话網网娛娱樂乐遊游藥药補补貼贴資资產产債债負负儲储總总結结淨净進进轉转單单雙双項项點点時时號号從从開开後后來来現现無无邊边裡里裏里應应" +
  "該该繳缴償偿貸贷銀银較较與与對对減减糧粮誰谁變变佔占構构細细歲岁會会樣样請请問问訴诉幫帮麵面經经達达輛辆陣阵夠够趨趋勢势統统計计獲获歸归屬属誌志聽听見见讓让" +
  "長长頓顿場场東东兒儿當当後后種种買买錶表衛卫燈灯媽妈爺爷親亲" + "塊块圓圆幣币鎊镑歐欧韓韩張张條条樓楼鐘钟萬万報报銷销贏赢獎奖壓压給给掃扫碼码寶宝鍋锅飲饮";
const MAP = new Map<string, string>();
for (let i = 0; i < PAIRS.length; i += 2) MAP.set(PAIRS[i]!, PAIRS[i + 1]!);

export const simplified = (text: string): string => text.replace(/[\u4e00-\u9fff]/g, (c) => MAP.get(c) ?? c);
/** A question as its words are looked for: small letters, simplified characters, every character in its place. */
export const plainly = (text: string): string => simplified(text.replace(/[A-Z]/g, (c) => c.toLowerCase()));
