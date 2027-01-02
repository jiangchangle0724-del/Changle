// 成本 (T151, src/engine/cost.ts): what each good on a list costs its shop, written in one place, and what that leaves of each
// and of the whole group buy as it's typed. On a shop's own shelf a cost that changed counts from today, or for the orders
// before too, if the old one was wrong. From a group buy's 备货单, 商品 and 销售报表 (Earned.tsx). In an example shop's back
// office it can be tried: what's written there is only written on the page. A script of its own, with its words (i18n-cost.ts).
import "../i18n-cost";
import { useEffect, useRef, useState } from "preact/hooks";
import type { CostPage } from "../../api";
import { earnedOf, listEarned, marginOf, type CostGood } from "../../engine/cost";
import { lineAmount } from "../../engine/money";
import { fullName } from "../../engine/types";
import { failWord, getCosts, photoUrl, saveCosts } from "../api";
import { cents, centsText } from "../cents";
import { amountOf, t, type Key } from "../i18n";
import { lookingAt } from "../look";
import { CopyButton, IconCheck, money, priceSuffix, priceText, Sheet, Skeleton } from "./common";
import { IconBox } from "./icons-my";
import { TroublePanel, troubleOf, type Trouble } from "./My";
import { Grows } from "./Grows";

/** What a row says: what it costs (null: nothing written), or that it isn't an amount. */
function read(typed: string): { cost: number | null; bad: boolean } {
  const cost = typed.trim() ? cents(typed.normalize("NFKC")) : null;
  return { cost, bad: typed.trim() !== "" && cost === null };
}

/** What stays of each one sold at that cost. */
function EachLine({ good, cost }: { good: CostGood; cost: number }) {
  const left = good.price - cost;
  return (
    <span class="cost-each" data-lost={left < 0 ? "" : undefined}>
      {left > 0 ? t("coEach", { m: money(left) + priceSuffix(good.unit), p: marginOf({ sold: good.price, less: 0, cost })! }) : left < 0 ? t("coEachLost", { m: money(-left) + priceSuffix(good.unit) }) : t("coEven")}
    </span>
  );
}

/** The goods a group buy's orders hold, as they're bought: how much of each, and what that comes to where its cost is written. */
function buyingList(title: string, goods: readonly CostGood[]): string {
  const known = goods.filter((good) => good.cost !== null);
  return [
    t("coBuyHead", { title }),
    ...goods.map((good) => (good.cost === null ? `${fullName(good)} ${amountOf(good.unit, good.qty)}` : t("coBuyLine", { name: fullName(good), q: amountOf(good.unit, good.qty), cost: priceText(good.cost, good.unit), m: money(lineAmount(good.cost, good.qty)) }))),
    ...(known.length ? [t("coBuySum", { m: money(known.reduce((sum, good) => sum + lineAmount(good.cost!, good.qty), 0)) })] : []),
  ].join("\n");
}

export function CostSheet({ offerId, onClose, onSaved }: { offerId: string; onClose: () => void; onSaved: (page: CostPage) => void }) {
  const [page, setPage] = useState<CostPage>();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [past, setPast] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const load = () => {
    setTrouble(null);
    getCosts(offerId).then(
      (got) => {
        setPage(got);
        setTyped(Object.fromEntries(got.goods.map((good) => [good.id, good.cost === null ? "" : centsText(good.cost)])));
      },
      (e) => setTrouble(troubleOf(e)),
    );
  };
  useEffect(load, []);
  const rows = page?.goods.map((good) => ({ good, ...read(typed[good.id]) })) ?? [];
  const now = rows.map(({ good, cost }) => ({ ...good, cost }));
  const changes = rows.flatMap(({ good, cost, bad }) => (bad || cost === good.cost ? [] : [{ id: good.id, cost }]));
  const bad = rows.some((row) => row.bad);
  const shelf = page?.offer.kind === "store";
  // (a shelf's cost that was there before: from when does the new one count?)
  const moved = shelf && rows.some(({ good, cost, bad: not }) => !not && good.cost !== null && cost !== null && cost !== good.cost);
  const earned = page && !shelf ? listEarned(now, page.less) : null;
  const held = now.filter((good) => good.qty > 0);
  async function save() {
    if (bad) return setLeft(new Set(rows.map(({ good }) => good.id)));
    if (!page || !changes.length) return onClose();
    if (lookingAt()) return onSaved({ ...page, goods: now });
    setBusy(true);
    setWrong(null);
    try {
      onSaved(await saveCosts(offerId, changes, moved && past));
    } catch (e) {
      setWrong(failWord(e));
      setBusy(false);
    }
  }
  /** Enter goes to the next one, as the phone's own key says. */
  const next = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    const fields = [...(list.current?.querySelectorAll("input") ?? [])];
    const to = fields[fields.indexOf(event.currentTarget as HTMLInputElement) + 1];
    if (to) to.focus();
    else (event.currentTarget as HTMLInputElement).blur();
  };
  return (
    <Sheet
      title={t("coTitle")}
      onClose={onClose}
      footer={
        page && page.goods.length > 0 && (
          <>
            {earned && earned.sold > 0 && (
              <p class="cost-sum" aria-live="polite">
                <span>
                  {t(earnedOf(earned) < 0 ? "coGroupLost" : "coGroup")} <strong>{money(Math.abs(earnedOf(earned)))}</strong>
                </span>
                <span class="hint">{earned.lacks > 0 ? t("coLeft", { n: earned.lacks }) : earned.less > 0 ? t("coLess", { m: money(earned.less) }) : marginOf(earned) !== null && t("earnMargin", { p: marginOf(earned)! })}</span>
              </p>
            )}
            <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={() => void save()}>
              {t(changes.length || bad ? "coSave" : "coSame")}
            </button>
          </>
        )
      }
    >
      <Grows />
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !page.goods.length ? (
        <p class="hint">{t("coNone")}</p>
      ) : (
        <div class="stack">
          <p class="hint">{t("coLead")}</p>
          {wrong && (
            <p class="problem" role="alert">
              {t(wrong)}
            </p>
          )}
          <ul ref={list}>
            {rows.map(({ good, cost, bad: not }, at) => {
              const name = fullName(good);
              const shown = not && left.has(good.id);
              return (
                <li key={good.id} class="stock-row">
                  <div class="stock-line">
                    <span class="stock-pic" aria-hidden="true">
                      {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : <IconBox />}
                    </span>
                    <div class="stock-what">
                      <strong>{name}</strong>
                      <span class="hint">{t("coSells", { price: priceText(good.price, good.unit) })}</span>
                      {cost !== null && <EachLine good={good} cost={cost} />}
                    </div>
                    <label class="cost-field">
                      <span aria-hidden="true">$</span>
                      <input
                        type="text"
                        name={`cost-${good.id}`}
                        inputMode="decimal"
                        enterkeyhint={at < rows.length - 1 ? "next" : "done"}
                        maxLength={9}
                        autocomplete="off"
                        placeholder="0"
                        aria-label={t("coField", { name })}
                        aria-invalid={shown ? "true" : undefined}
                        value={typed[good.id]}
                        onFocus={(event) => event.currentTarget.select()}
                        onInput={(event) => {
                          const { value } = event.currentTarget;
                          setTyped((was) => ({ ...was, [good.id]: value }));
                        }}
                        onBlur={() => setLeft((was) => (was.has(good.id) ? was : new Set(was).add(good.id)))}
                        onKeyDown={next}
                      />
                    </label>
                  </div>
                  {shown && <p class="problem">{t("coNot")}</p>}
                </li>
              );
            })}
          </ul>
          {moved && (
            <label class="choice choice-tick">
              <input type="checkbox" name="cost-past" checked={past} onChange={(event) => setPast(event.currentTarget.checked)} />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span class="choice-what">
                {t("coPast")}
                <span class="hint">{t("coPastLine")}</span>
              </span>
            </label>
          )}
          {!shelf && held.length > 0 && <CopyButton text={buyingList(page.offer.title, held)} label={t("coCopy")} />}
        </div>
      )}
    </Sheet>
  );
}
