// A good's details over a group buy's page (its pictures, large, and all that's said of it, with the same way into the cart as
// its row), and how much of something sold by weight. A script of its own (T242), fetched once the page is there.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { PublicItem } from "../../api";
import { lineAmount } from "../../engine/money";
import { fullName, weighed } from "../../engine/types";
import { photoUrl } from "../api";
import { amountOf, t } from "../i18n";
import { Allergens, Lines, money, Price, priceSuffix, priceText, qtyText, Sheet, SmallPicture, Stepper, useDrawn, Was } from "./common";
import { daysOf } from "./Days";
import { growInto } from "./fly";
import { CaseBar, isGone, Photo, type Wait } from "./Offer";
import { Options } from "./Options";
import { SaleBand } from "./Sale";
import { WaitButton } from "./Wait";

/** An item's picture, large, with what it is and the same way into the cart as its row. */
export function Look({ from, item, options, qtyOf, onChoose, qty, before, open, gone, canMore, onLess, onMore, onPick, onClose, wait }: { from: DOMRect | null; item: PublicItem; options: PublicItem[] | null; qtyOf: (item: PublicItem) => number; onChoose: (item: PublicItem) => void; qty: number; before: number; open: boolean; gone: boolean; canMore: boolean; onLess: () => void; onMore: () => void; onPick: () => void; onClose: () => void; wait: Wait | null }) {
  const drawn = useDrawn();
  const byWeight = weighed(item.unit);
  // (opened from its picture: the picture grows into its place, once the sheet is on the page)
  const frame = useRef<HTMLDivElement>(null);
  const grown = from !== null && Boolean(item.photo);
  useLayoutEffect(() => {
    if (grown && from && item.photo && frame.current) growInto(frame.current, from, photoUrl(item.photo, true));
  }, []);
  // its pictures, the first first: more than one, a row to swipe through, as a shop's goods open on
  // Taobao, which one of how many on its corner
  const pictures = item.photo ? [item.photo, ...item.photos] : [];
  const [seen, setSeen] = useState(0);
  return (
    <Sheet
      grown={grown}
      title={item.name}
      onClose={onClose}
      footer={
        open && !gone ? (
          byWeight ? (
            <button type="button" class="btn btn-primary btn-block" onClick={onPick}>
              {qty ? t("changeWeight", { qty: qtyText(item.unit, qty) }) : t("pickWeight")}
            </button>
          ) : qty ? (
            <div class="look-step">
              <Stepper large text={qtyText(item.unit, qty)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={onLess} onMore={onMore} canMore={canMore} arrives={drawn.current} />
            </div>
          ) : (
            <button type="button" class="btn btn-primary btn-block" onClick={onMore}>
              {t("addToCart", { m: money(lineAmount(item.price, item.least)) })}
            </button>
          )
        ) : open && gone && !qty && wait ? (
          <WaitButton key={item.id} item={item} {...wait} />
        ) : undefined
      }
    >
      {/* all of the picture, edge to edge, on a blur of itself */}
      {pictures.length > 1 ? (
        <div class="gallery">
          <div class="gallery-track" role="group" aria-label={fullName(item)} tabIndex={0} onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
            {pictures.map((id, at) => (
              <div key={id} class="look-frame gallery-slide" ref={at === 0 ? frame : undefined} style={{ "--look-bg": `url("${photoUrl(id, true)}")` }}>
                <SmallPicture id={id} />
                <Photo id={id} small={false} name={t("pictureOf", { name: fullName(item), n: at + 1, of: pictures.length })} />
              </div>
            ))}
          </div>
          <span class="gallery-count" aria-hidden="true">
            {Math.min(seen, pictures.length - 1) + 1}/{pictures.length}
          </span>
        </div>
      ) : (
        item.photo && (
          <div class="look-frame" ref={frame} style={{ "--look-bg": `url("${photoUrl(item.photo, true)}")` }}>
            <SmallPicture id={item.photo} />
            <Photo id={item.photo} small={false} name={fullName(item)} />
          </div>
        )
      )}
      {item.detail && <Lines class="look-detail" text={item.detail} />}
      {item.allergens && <Allergens text={item.allergens} />}
      <SaleBand sale={item.sale} />
      <p class="item-price">
        <strong>
            <Price cents={item.price} />
          </strong>
        <span>{priceSuffix(item.unit)}</span>
        <Was price={item.price} compareAt={item.compareAt} tag={!gone} />
        {item.days && <span class="item-tag">{daysOf(item)}</span>}
        {gone && <span class="item-tag item-tag-warn">{t(item.daily ? "soldOutToday" : "soldOut")}</span>}
        {!gone && item.daily && <span class="item-tag">{t("dailyEach", { n: amountOf(item.unit, item.daily) })}</span>}
      </p>
      {gone && open && item.daily && <p class="hint">{t("dailyAgain", { n: amountOf(item.unit, item.daily) })}</p>}
      {options && <Options item={item} options={options} gone={isGone} qtyOf={qtyOf} onChoose={onChoose} />}
      {item.case !== null && !gone && (
        <>
          <CaseBar item={item} qty={qty} before={before} />
          <p class="hint">{t("caseAbout", { size: amountOf(item.unit, item.case) })}</p>
        </>
      )}
    </Sheet>
  );
}

/** How much of something sold by weight: half a pound at a time, a few amounts to tap, and what it comes to. */
export function Picker({ item, qty, max, onSet, onClose }: { item: PublicItem; qty: number; max: number; onSet: (qty: number) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(qty || item.least);
  const fit = (value: number) => Math.max(item.least, Math.min(max, Math.round(value / item.step) * item.step));
  const picks = [1000, 1500, 2000, 3000, 5000].filter((value) => value >= item.least && value <= max && value % item.step === 0);
  return (
    <Sheet
      title={fullName(item)}
      onClose={onClose}
      footer={
        <div class="row">
          {qty > 0 && (
            <button
              type="button"
              class="btn btn-quiet"
              onClick={() => {
                onSet(0);
                onClose();
              }}
            >
              {t("remove")}
            </button>
          )}
          <button
            type="button"
            class="btn btn-primary grow"
            onClick={() => {
              onSet(amount);
              onClose();
            }}
          >
            {t(qty > 0 ? "update" : "addToCart", { m: `${t("estimate")} ${money(lineAmount(item.price, amount))}` })}
          </button>
        </div>
      }
    >
      {item.photo && <Photo id={item.photo} small={false} name={fullName(item)} low />}
      <p class="hint">
        {priceText(item.price, item.unit)} · {t("byWeight")}
      </p>
      <div class="picker">
        <Stepper large text={qtyText(item.unit, amount)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={() => setAmount(fit(amount - item.step))} onMore={() => setAmount(fit(amount + item.step))} canMore={amount + item.step <= max} />
      </div>
      {picks.length > 1 && (
        <div class="picks">
          {picks.map((value) => (
            <button type="button" key={value} class="btn btn-quiet btn-sm" aria-pressed={amount === value} onClick={() => setAmount(value)}>
              {qtyText(item.unit, value)}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
