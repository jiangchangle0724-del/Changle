/**
 * What people call the things they pay for when they write them down themselves: "lunch", "phone bill", 「喝酒」. A bank's
 * line has a shop's name instead, so none of these are in the merchants' dictionary or its hints (hints.ts, core/han.ts),
 * and some would be wrong there ("BUS" and "GIFT" are in the names of many shops). Only offered, for a line entered by
 * hand: the person sees it before it is kept. Words people file apart (a haircut, a pet, a tip) are left to them.
 */
const SPENT: Record<string, string> = {
  dining: "lunch dinner brunch supper breakfast snack drink beer wine cocktail boba takeout pizza burger sushi ramen noodle bagel cake dessert latte tea meal hotpot dumpling|bubble tea|take out|hot pot|dim sum|ice cream|喝酒|喝一杯|下午茶|请客|蛋糕|甜品|点心|冰淇淋|饭钱|请吃",
  groceries: "fruit vegetable veggie meat fish milk egg bread rice grocery|牛奶|鸡蛋|大米|鸡肉|牛肉|猪肉|买肉|买鱼",
  transport: "bus skytrain train subway cab ride toll parking gas fuel tire|car wash|oil change|天铁|轻轨|优步|大巴|路费|换机油|轮胎|油费|油钱|车费",
  travel: "flight airfare hostel airbnb hotel motel|plane ticket|住宿",
  entertainment: "movie concert karaoke ktv museum bowling golf lottery casino game|ski pass|lift ticket|唱k|唱歌|演唱会|赌场",
  shopping: "clothes clothing shirt pants jeans dress jacket coat shoe sock hat bag charger cable furniture desk chair lamp book toy shampoo toothpaste|t-shirt|phone case|T恤|外套|毛衣|口罩|文具|本子|杯子|充电器|洗发水|牙膏|纸巾|玩具",
  utilities: "internet wifi hydro electricity|phone bill|water bill|gas bill|power bill",
  housing: "rent mortgage plumber mover|维修",
  health: "medicine doctor dentist pharmacy glasses physio gym yoga vitamin prescription|eye exam|感冒药|维生素|配眼镜|理疗",
  education: "tuition textbook course class lesson|教材|课本",
  gifts: "gift present donation flower wedding|red packet|red envelope|买花|鲜花|生日|送礼",
  family: "daycare babysitter nanny|给妈妈|给爸爸|给家里",
  fees: "fine|parking ticket|late fee|bank fee",
  insurance: "insurance",
  taxes: "tax",
};
const CAME: Record<string, string> = { pay: "salary paycheck paycheque wage bonus payday tip|got paid|发工资", interest: "interest", "other-income": "sold refund gift|压岁钱|退款|退货|卖" };
/** Said by themselves and nothing else beside them: one character is part of too many words. */
const ALONE: Record<string, string> = { 花: "gifts", 菜: "groceries", 肉: "groceries", 鱼: "groceries", 米: "groceries", 书: "shopping", 药: "health", 油: "transport", 饭: "dining", 面: "dining", 酒: "dining", 车: "transport" };

const listed = (of: Record<string, string>): [string, string][] => Object.entries(of).flatMap(([category, said]) => said.split("|").flatMap((part, i) => (i ? [part] : part.split(" "))).map((word): [string, string] => [word.toLowerCase(), category])).sort((a, b) => b[0].length - a[0].length);
const OUT = listed(SPENT), IN = listed(CAME);

/** What something is, by the word for it; the longest word there is, and of an English one its plural too. */
export function everyday(said: string, out: boolean): string | undefined {
  const text = said.toLowerCase().replace(/\s+/g, " ").trim();
  if (out && ALONE[text]) return ALONE[text];
  return (out ? OUT : IN).find(([word]) => (/[a-z]$/.test(word) && !/[\u4e00-\u9fff]/.test(word) ? new RegExp(`(?:^|[^a-z])${word}(?:s|es)?(?![a-z])`).test(text) : text.includes(word)))?.[1];
}
