// 在原地选 (T133): a tile's + on a good that needs choosing first, which of its options or how much of it by the pound, asks
// here instead of leaving the list for its page. Chosen, it's in the cart, and the list is where it was. A script of its
// own, fetched a little before it's wanted (choose.tsx).
import { useState } from "preact/hooks";
import type { ShopGood } from "../../api";
import type { Color } from "../../engine/look";
import { priceCart } from "../../engine/order";
import { fullName, weighed } from "../../engine/types";
import { photoUrl } from "../api";
import { t } from "../i18n";
import { brandStyle, initial, money, Price, priceSuffix, qtyText, Sheet, Stepper, Was } from "./common";
import { multiText } from "./Deals";
import { tick } from "./haptic";
import { Options } from "./Options";
import { SaleTag } from "./Sale";

/** Amounts to tap for what's sold by weight, in thousandths of its unit. */
const AMOUNTS = [1000, 1500, 2000, 3000, 5000];
const isGone = (good: ShopGood): boolean => !good.left || good.most < good.least;

export function ChooseSheet({ good, options, shop, color, pageOf, qtyOf, onSet, onClose }: {
  good: ShopGood;
  options: ShopGood[] | null;
  /** whose it is, where the list has several shops', and its color, for one with no picture */
  shop?: string;
  color?: Color;
  /** the page of the one on show: more pictures, all that's said of it */
  pageOf: (good: ShopGood) => string;
  qtyOf: (good: ShopGood) => number;
  onSet: (good: ShopGood, qty: number) => void;
  onClose: () => void;
}) {
  const all = options ?? [good];
  // (the one in the cart already, else the first to be had)
  const [id, setId] = useState(() => (all.find((one) => qtyOf(one) > 0) ?? all.find((one) => !isGone(one)) ?? all[0]).id);
  const item = all.find((one) => one.id === id) ?? all[0];
  const had = qtyOf(item);
  const [amount, setAmount] = useState(had || item.least);
  const gone = isGone(item);
  const byWeight = weighed(item.unit);
  const to = (value: number) => {
    setAmount(Math.max(item.least, Math.min(item.most, Math.round(value / item.step) * item.step)));
    tick();
  };
  const amounts = byWeight && !gone ? AMOUNTS.filter((value) => value >= item.least && value <= item.most && value % item.step === 0) : [];
  // (after its 多件优惠, as the cart will have it)
  const comes = `${byWeight ? `${t("estimate")} ` : ""}${money(priceCart([item], { [item.id]: amount }, []).left)}`;
  const photo = item.photo ?? all.find((one) => one.photo)?.photo ?? null;
  const put = (qty: number, shut: () => void) => {
    onSet(item, qty);
    tick();
    shut();
  };
  return (
    <Sheet
      title={options ? good.name : fullName(good)}
      onClose={onClose}
      footer={(shut) => (
        <div class="row">
          {had > 0 && (
            <button type="button" class="btn btn-quiet" onClick={() => put(0, shut)}>
              {t("remove")}
            </button>
          )}
          <button type="button" class="btn btn-primary grow" disabled={gone} onClick={() => put(amount, shut)}>
            {gone ? t("goodSoldOut") : t(had ? "update" : "addToCart", { m: comes })}
          </button>
        </div>
      )}
    >
      <div class="choose-head" style={color && brandStyle(color)}>
        <span class="good-pic choose-pic">{photo ? <img src={photoUrl(photo, true)} alt="" decoding="async" /> : <span class="good-initial">{initial(good.name)}</span>}</span>
        <div class="choose-what">
          <p class="item-price">
            <strong>
              <Price cents={item.price} />
            </strong>
            <span>{priceSuffix(item.unit)}</span>
            <Was price={item.price} compareAt={item.compareAt} tag />
            {!gone && <SaleTag sale={item.sale} />}
            {!gone && item.multi && <span class="item-tag item-tag-deal">{multiText(item.multi)}</span>}
            {item.least > item.step && <span class="item-tag">{t("leastLine", { n: qtyText(item.unit, item.least) })}</span>}
          </p>
          {shop && <span class="hint">{shop}</span>}
          <a class="link-btn choose-more" href={pageOf(item)}>
            {t("chooseMore")}
          </a>
        </div>
      </div>
      {options && (
        <Options
          item={item}
          options={all}
          priced
          gone={isGone}
          qtyOf={qtyOf}
          onChoose={(one) => {
            setId(one.id);
            setAmount(qtyOf(one) || one.least);
            tick();
          }}
        />
      )}
      {!gone && (
        <div class="picker">
          <Stepper large text={qtyText(item.unit, amount)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={() => to(amount - item.step)} onMore={() => to(amount + item.step)} canLess={amount > item.least} canMore={amount + item.step <= item.most} />
        </div>
      )}
      {amounts.length > 1 && (
        <div class="picks">
          {amounts.map((value) => (
            <button type="button" key={value} class="btn btn-quiet btn-sm" aria-pressed={amount === value} onClick={() => to(value)}>
              {qtyText(item.unit, value)}
            </button>
          ))}
        </div>
      )}
      {byWeight && <p class="hint">{t("byWeight")}</p>}
    </Sheet>
  );
}
