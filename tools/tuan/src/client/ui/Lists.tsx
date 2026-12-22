// A shop's lists of goods (its own shelf, its group buys) as 商家后台 shows them, on 今天 (Today.tsx)
// and 商品 (MyGoods.tsx): one in a line, and the ways to start one.
import { useState } from "preact/hooks";
import type { MyOffer, MyShop } from "../../api";
import { BASE } from "../../base";
import { ApiFail, photoUrl, savedDraft, startStore } from "../api";
import { t, type Key } from "../i18n";
import { IconNext, IconPlus, money } from "./common";
import { IconBox, IconEdit } from "./icons-my";
import { offerState, stateLine, stateWord } from "./My";

/** A group buy (or the shop's own goods) in a line: what it is, how it stands, what's come in, what waits; the way to its orders. `edit`: and to its goods. */
export function OfferRow({ offer, now, came, edit = false }: { offer: MyOffer; now: number; came: ReadonlySet<string>; edit?: boolean }) {
  const state = offerState(offer, now);
  const amount = offer.unweighed ? (offer.orders === 1 ? "offerEstimateOne" : "offerEstimate") : offer.orders === 1 ? "offerRowOne" : "offerRow";
  const name = offer.kind === "store" ? t("shopGoods") : offer.title;
  return (
    <li data-came={came.has(offer.id) && offer.fresh > 0 ? "" : undefined}>
      <a class="wb-list" href={state === "draft" ? `${BASE}/my/t/${offer.id}/edit` : `${BASE}/my/t/${offer.id}`}>
        <span class="wb-list-pic" aria-hidden="true">
          {offer.photo ? <img src={photoUrl(offer.photo, true)} alt="" loading="lazy" decoding="async" /> : <IconBox />}
        </span>
        <span class="wb-list-words">
          <strong>{name}</strong>
          <span class="hint">
            <span class={state === "open" ? "mine-dot mine-on" : "mine-dot"} />
            {offer.kind === "store" ? (state === "open" ? t("storeOpen") : stateWord(state)) : stateLine(offer, state)}
          </span>
          <span class="hint">
            {state === "draft" || (!offer.orders && state !== "closed") ? t("wbGoodsN", { n: offer.goods }) : t(amount, { n: offer.orders, m: money(offer.total) })}
            {offer.fresh > 0 && <strong class="fresh"> · {t("offerFresh", { n: offer.fresh })}</strong>}
            {offer.issues > 0 && <strong class="fresh"> · {t("offerIssues", { n: offer.issues })}</strong>}
          </span>
        </span>
        {!(edit && state !== "draft") && <IconNext />}
      </a>
      {edit && state !== "draft" && (
        <a class="wb-edit" href={`${BASE}/my/t/${offer.id}/edit`}>
          <IconEdit />
          <span class="hidden-words">{t("wbEditOf", { name })}</span>
        </a>
      )}
    </li>
  );
}

/** A local draft opens in the new-offer editor. A saved one has its own edit address. */
export function GroupStart({ shop, pending = false }: { shop: MyShop; pending?: boolean }) {
  const local = savedDraft(shop.slug);
  const draft = !local && shop.offers.find((offer) => offer.kind === "group" && offer.status === "draft");
  return (
    <a class="btn btn-primary" href={draft ? `${BASE}/my/t/${draft.id}/edit` : `${BASE}/my/new/${shop.slug}`}>
      {t(local || draft ? "resumeGroup" : pending ? "applyDoneFirst" : "firstGroup")}
    </a>
  );
}

/** Listing a shop's own goods, to order any day: made empty on the server, then filled in the editor. */
function useShelf(slug: string) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await startStore(slug);
      location.assign(`${BASE}/my/t/${made.id}/edit`);
    } catch (e) {
      setProblem(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed");
      setBusy(false);
    }
  }
  return { busy, problem, start };
}
export function StoreWay({ slug }: { slug: string }) {
  const { busy, problem, start } = useShelf(slug);
  return (
    <button type="button" class="wb-way" data-way="shelf" disabled={busy} onClick={() => void start()}>
      <span class="wb-way-icon" aria-hidden="true">
        <IconPlus size={22} />
      </span>
      <strong>{t("storeStart")}</strong>
      <span class="hint">{t("wbShelfLine")}</span>
      {problem && (
        <span class="problem" role="alert">
          {t(problem)}
        </span>
      )}
    </button>
  );
}
export function StoreStart({ slug }: { slug: string }) {
  const { busy, problem, start } = useShelf(slug);
  return (
    <>
      <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void start()}>
        {t("firstShelf")}
      </button>
      {problem && (
        <p class="problem" role="alert">
          {t(problem)}
        </p>
      )}
    </>
  );
}
