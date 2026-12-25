// 先试试 (T121), on the 开店 page: whoever sells in a group chat already pastes the list, and sees the shop it would make,
// before any sign-up: its goods as buyers would see them, when it closes, where it's picked up. The same rules as in the
// merchant's own pages (src/engine/paste.ts, terms.ts), on this phone; nothing is sent. Comes when the box is touched
// (Sell.tsx), so the page itself stays as light as it was.
import { useMemo } from "preact/hooks";
import { areas } from "../../engine/areas";
import { asItem, listName, readList, type PastedGood } from "../../engine/paste";
import { termsOf } from "../../engine/terms";
import { getLang, packPrice, t, whenText } from "../i18n";
import { IconPlus, money, priceText } from "./common";

/** So many are shown; the rest are counted. */
const SHOWN = 6;
const short = (cents: number): string => money(cents).replace(/\.00$/, "");
/** What stands for a good until its photo is there: the phone's own little picture of it, the first that fits. */
const PICTURES: [string, RegExp][] = [
  ["🥟", /[饺餃]|云吞|雲吞|馄饨|锅贴|鍋貼|dumpling|wonton|gyoza|potsticker/i],
  ["🥮", /月饼|月餅|mooncake/i],
  ["🍮", /蛋挞|蛋撻|布丁|双皮奶|egg tart|pudding/i],
  ["🍰", /蛋糕|芝士|提拉米苏|巴斯克|慕斯|cake|tiramisu/i],
  ["🍪", /曲奇|饼干|餅乾|雪花酥|cookie|biscuit/i],
  ["🥐", /可颂|酥|croissant|pastry/i],
  ["🍞", /吐司|面包|麵包|toast|bread|sourdough|loaf/i],
  ["🥯", /贝果|bagel|包子|馒头|\bbuns?\b|小贝|麻薯/i],
  ["🥞", /饼|餅|pancake/i],
  ["🥚", /蛋|\beggs?\b/i],
  ["🧋", /奶茶|boba|milk tea/i],
  ["🥛", /豆浆|牛奶|酸奶|milk|yogurt/i],
  ["🍵", /茶|\btea\b/i],
  ["☕", /咖啡|coffee|latte/i],
  ["🧆", /丸|狮子头|meatball/i],
  ["🍲", /汤|湯|煲|炖|燉|火锅|soup|stew|hot ?pot/i],
  ["🍜", /[面麵]|粉|noodle|ramen|\bpho\b/i],
  ["🍚", /饭|飯|粥|米|\brice\b|congee/i],
  ["🦞", /龙虾|龍蝦|lobster/i],
  ["🦀", /蟹|crab/i],
  ["🦐", /虾|蝦|shrimp|prawn/i],
  ["🦪", /蚝|蠔|贝|鲍|oyster|clam|scallop|abalone/i],
  ["🐟", /鱼|魚|三文|fish|salmon|\bcod\b/i],
  ["🦆", /鸭|鴨|duck/i],
  ["🍗", /鸡|雞|chicken|wing/i],
  ["🥩", /牛|羊|beef|lamb|steak|brisket/i],
  ["🍖", /肉|排骨|猪|豬|叉烧|pork|\bribs?\b/i],
  ["🍓", /草莓|strawberr/i],
  ["🍒", /车厘子|樱桃|cherr/i],
  ["🥭", /芒果|mango/i],
  ["🍎", /苹果|果|apple|fruit/i],
  ["🌽", /玉米|corn/i],
  ["🎃", /南瓜|pumpkin|squash/i],
  ["🥬", /菜|瓜|豆|veg|cabbage|bok choy|salad/i],
  ["🌶️", /辣|酱|醬|spicy|chil[il]|sauce/i],
  ["🍯", /蜂蜜|honey/i],
  ["💐", /花|flower|bouquet/i],
  ["🕯️", /蜡烛|蠟燭|香薰|candle/i],
  ["🧶", /钩针|针织|毛线|毛毡|crochet|knit|wool/i],
  ["💍", /首饰|耳环|戒指|项链|jewel|earring|necklace/i],
  ["🧼", /皂|soap/i],
];
const firstOf = (name: string): string => (name.match(/[\p{L}\d]/u)?.[0] ?? "·").toUpperCase();
/** Its picture, or its first character where none fits. */
const signOf = (name: string): string => PICTURES.find(([, is]) => is.test(name))?.[0] ?? firstOf(name);

/** How many goods there are in it. */
export function tried(text: string): number {
  return new Set(readList(text).goods.map((good) => good.name)).size;
}

export function TryList({ text }: { text: string }) {
  const { goods, name, notes } = useMemo(() => {
    const read = readList(text);
    const byName = new Map<string, PastedGood[]>();
    for (const good of read.goods) byName.set(good.name, [...(byName.get(good.name) ?? []), good]);
    const { closesAt, points, delivery } = termsOf(text, Date.now());
    const free = delivery.find((one) => one.freeFrom);
    const notes = [
      closesAt === null ? "" : t("sellTryCloses", { when: whenText(closesAt) }),
      ...points.map((point) => t("sellTryPick", { where: areas.find((area) => area.id === point.area)?.[getLang()] ?? point.name })),
      free ? t("sellTryFree", { m: short(free.freeFrom!) }) : "",
    ].filter(Boolean);
    return { goods: [...byName.values()], name: listName(text) || t("sellTryName"), notes: [...new Set(notes)] };
  }, [text]);
  const rest = goods.length - SHOWN;
  return (
    <div class="try-shop" role="img" aria-label={t("sellTryAlt", { name, n: goods.length })}>
      <div class="try-top" aria-hidden="true">
        <span class="try-logo">{firstOf(name)}</span>
      </div>
      <div class="try-body" aria-hidden="true">
        <strong class="try-name">{name}</strong>
        {notes.length > 0 && (
          <span class="try-notes">
            {notes.map((note) => (
              <span key={note}>{note}</span>
            ))}
          </span>
        )}
        <div class="try-goods">
          {goods.slice(0, SHOWN).map((options, at) => {
            const least = options.reduce((a, b) => (b.price < a.price ? b : a));
            const { unit, pack } = asItem(least, "kitchen");
            return (
              <div key={options[0].name} class="try-good" data-tint={at % 6} style={{ "--at": at }}>
                <span class="try-pic">
                  {signOf(options[0].name)}
                  <span class="try-plus">
                    <IconPlus size={16} />
                  </span>
                </span>
                <strong>{options[0].name}</strong>
                <span class="try-price">
                  {options.some((one) => one.price !== least.price) ? t("customFrom", { m: short(least.price) })
                    : pack ? short(least.price) + packPrice(unit, pack)
                    : priceText(least.price, unit).replace(/\.00(?!\d)/, "")}
                  {options.length === 1 && least.compareAt !== null && <s>{short(least.compareAt)}</s>}
                </span>
              </div>
            );
          })}
        </div>
        {rest > 0 && <span class="try-more">{t("sellTryMore", { n: rest })}</span>}
      </div>
    </div>
  );
}
