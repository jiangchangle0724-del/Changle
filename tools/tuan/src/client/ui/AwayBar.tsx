// 休息几天 (T112), on 今天: while the shop is away or about to be, that it is, and the way to change it; and when a holiday
// most small shops here close for is near, whether this one does, once a holiday on a phone. The sheet (AwaySheet.tsx) comes
// when it's wanted; 店铺 has the way to it any day.
import { useState } from "preact/hooks";
import type { MyShop } from "../../api";
import { backOn, holidaysNear, type Away, type Holiday } from "../../engine/away";
import { can } from "../../engine/helpers";
import { dayWords } from "../../engine/slots";
import { getLang, t, type Key } from "../i18n";
import { awayWords, backWords, IconMoon, Phrases } from "./common";
import { offerState } from "./My";
import { useSoon } from "./soon";

/** A holiday is asked about from so many days before. */
const ASK_WITHIN = 10;
const HOLIDAYS: Record<Holiday, Key> = { christmas: "awayChristmas", newyear: "awayNewYear", lunar: "awayLunar" };
const ASKED = "tuan.away.asked";
function askedOf(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(ASKED) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one): one is string => typeof one === "string") : [];
  } catch {
    return [];
  }
}
/** The holiday that's near, and how it's kept as asked about; the first of them alone, so one answer isn't followed by the next question. */
const nearOf = (shop: MyShop, now: number) => {
  const near = holidaysNear(now, ASK_WITHIN)[0];
  return near && { ...near, key: `${shop.slug} ${near.from}` };
};
/** Answered, whichever way: not asked again on this phone. */
function answered(key: string | undefined): void {
  if (!key) return;
  try {
    localStorage.setItem(ASKED, JSON.stringify([...askedOf().filter((one) => one !== key), key].slice(-40)));
  } catch {
    // (a phone that keeps nothing asks again)
  }
}

/** What of a shop keeps to its days off, in words: 取货、预约、定制. None: it only has group buys, which go by their own times. */
export function daysOf(shop: MyShop): string[] {
  const goods = shop.offers.some((offer) => offer.kind === "store" && offer.status === "open");
  return [goods && t("awayOfGoods"), shop.booking?.on && t("awayOfBooks"), shop.custom?.on && t("awayOfMade")].filter((one): one is string => !!one);
}

/** The sheet, fetched when it's asked for. */
export function useAwaySheet({ shop, now, say, load }: { shop: MyShop; now: number; say: (text: string | null) => void; load: () => unknown }) {
  const [open, setOpen] = useState<{ mod: typeof import("./AwaySheet"); start?: Pick<Away, "from" | "until"> } | null>(null);
  const { coming, get } = useSoon(() => import("./AwaySheet"), can(shop.rights, "page") && (!!shop.away || !!nearOf(shop, now)));
  const show = (start?: Pick<Away, "from" | "until">) => get((mod) => setOpen({ mod, start }), () => say(t("netDown")));
  const sheet = open && (
    <open.mod.AwaySheet
      slug={shop.slug}
      daily={daysOf(shop)}
      groups={shop.offers.some((offer) => offer.kind === "group" && ["open", "soon"].includes(offerState(offer, now)))}
      start={open.start}
      onClose={() => setOpen(null)}
      onSaved={(away) => {
        answered(nearOf(shop, now)?.key);
        setOpen(null);
        say(away ? t("awaySaved", { day: dayWords(backOn(away), getLang()) }) : t("awaySavedOff"));
        void load();
      }}
    />
  );
  return { show, sheet, coming };
}

export function AwayBar({ shop, now, say, load }: { shop: MyShop; now: number; say: (text: string | null) => void; load: () => unknown }) {
  const { show, sheet, coming } = useAwaySheet({ shop, now, say, load });
  const busy = coming ? "true" : undefined;
  const [asked, setAsked] = useState(askedOf);
  const mayChange = can(shop.rights, "page");
  if (shop.status !== "live") return null;
  if (shop.away) {
    const back = backWords(shop.away, now);
    return (
      <section class="rests rests-mine" aria-label={t("awayTitle")}>
        <IconMoon />
        <div class="rests-words">
          <strong>
            <Phrases text={awayWords(shop.away, now)} />
          </strong>
          {back && <span>{back}</span>}
        </div>
        {mayChange && (
          <button type="button" class="btn btn-quiet btn-sm" aria-busy={busy} onClick={() => show()}>
            {t("awayChange")}
          </button>
        )}
        {sheet}
      </section>
    );
  }
  const near = mayChange && daysOf(shop).length > 0 && nearOf(shop, now);
  if (!near || asked.includes(near.key)) return null;
  return (
    <section class="rests" aria-label={t("awayTitle")}>
      <IconMoon />
      <div class="rests-words">
        <strong>{t("awayAsk", { name: t(HOLIDAYS[near.name]) })}</strong>
        <span>{t("awayAskLine")}</span>
        <div class="rests-acts">
          <button type="button" class="btn btn-primary btn-sm" aria-busy={busy} onClick={() => show(near)}>
            {t("awayAskGo")}
          </button>
          <button
            type="button"
            class="btn btn-quiet btn-sm"
            onClick={() => {
              answered(near.key);
              setAsked((kept) => [...kept, near.key]);
            }}
          >
            {t("awayAskNo")}
          </button>
        </div>
      </div>
      {sheet}
    </section>
  );
}
