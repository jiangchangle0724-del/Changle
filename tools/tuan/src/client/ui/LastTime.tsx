// 照上次的来一份 (T187): whoever has ordered at a shop before finds that order over its goods, one tap from the cart: what was
// in it, for what it comes to now, and what of it isn't to be had. It's known from the page's first drawing (this phone
// keeps it: api.ts), so nothing moves; it's gone once there's something in the cart as the page is opened, and while the
// last order is still on its way.
import { useEffect, useRef, useState } from "preact/hooks";
import { againOf, type Again, mayRepeat } from "../../engine/again";
import type { SpendDeal } from "../../engine/deals";
import { MILLI } from "../../engine/money";
import type { Multi } from "../../engine/multi";
import { priceCart } from "../../engine/order";
import { fullName, type Unit, weighed } from "../../engine/types";
import { lastAt, photoUrl, recallLast } from "../api";
import { getLang, said, t } from "../i18n";
import { IconCheck, IconPlus, money, qtyText } from "./common";
import { flyToCart } from "./fly";

interface Tile {
  id: string;
  name: string;
  variant: string;
  unit: Unit;
  step: number;
  least: number;
  price: number;
  multi: Multi | null;
  photo: string | null;
}

/** The last order here as these goods have it, looked up once: when they're first known. `free`: nothing's in the cart, and nothing else is going on. */
export function useLastTime<G extends Tile>(at: { slug: string; offerId: string; store: boolean; now: number } | null, goods: readonly G[] | undefined, most: (good: G) => number, free: boolean): Again<G> | null {
  const found = useRef<Again<G> | null | undefined>(undefined);
  if (found.current === undefined && at && goods) {
    const last = free ? lastAt(at.slug) : null;
    found.current = last && mayRepeat(last, at.offerId, at.store, at.now) ? againOf(last.lines, goods, most) : null;
  }
  const slug = at?.slug;
  useEffect(() => {
    if (slug) void recallLast(slug);
  }, [slug]);
  return found.current ?? null;
}

const PICS = 3;
/** `deals`: its 满减, so the sum is the one the cart will say. `more`: some of its shop's goods aren't on this page yet, so what isn't found isn't said to be gone. */
export function LastTime<G extends Tile>({ again, deals, more = false, onPut }: { again: Again<G>; deals: readonly SpendDeal[]; more?: boolean; onPut: () => void }) {
  const [done, setDone] = useState(false);
  const pics = useRef<HTMLSpanElement>(null);
  const { lines, gone } = again;
  const join = getLang() === "zh" ? "、" : ", ";
  const names = lines.map(({ good, qty }) => `${said(fullName(good))}${qty === MILLI && !weighed(good.unit) ? "" : ` ×${qtyText(good.unit, qty)}`}`).join(join);
  const { total, estimate } = priceCart(lines.map(({ good }) => good), Object.fromEntries(lines.map(({ good, qty }) => [good.id, qty])), deals);
  const pictured = lines.filter(({ good }) => good.photo).slice(0, PICS);
  return (
    <button
      type="button"
      class="last-time"
      data-done={done ? "" : undefined}
      disabled={done}
      onClick={() => {
        setDone(true);
        onPut();
        [...(pics.current?.children ?? [])].forEach((pic, n) => setTimeout(() => flyToCart(pic, photoUrl(pictured[n].good.photo!, true)), n * 90));
      }}
    >
      <span class="last-head">
        {pictured.length > 0 && (
          <span class="last-pics" ref={pics}>
            {pictured.map(({ good }) => (
              <img key={good.id} src={photoUrl(good.photo!, true)} alt="" width={44} height={44} decoding="async" />
            ))}
          </span>
        )}
        <span class="last-what">
          <strong>{t(done ? "againAdded" : "lastTime")}</strong>
          <span class="last-sum">{`${estimate ? `${t("estimate")} ` : ""}${money(total)}`}</span>
        </span>
        <span class="last-put" aria-hidden="true">
          {done ? <IconCheck /> : <IconPlus />}
        </span>
      </span>
      <span class="last-names">{names}</span>
      {gone.length > 0 && !more && <span class="hint">{t("lastGone", { names: gone.map((name) => said(name)).join(join) })}</span>}
    </button>
  );
}
