// 库存 (T126, src/engine/stock.ts): what's there now of everything a list sells, counted in one place without the editor:
// what's sold out and waited for first. A number a good, as it's on the shelf (what's ordered is off it already); nothing
// written is no limit. Once it's saved, the ones who wait for what's back hear. From 今天 and 商品 (StockBar.tsx).
import { useEffect, useState } from "preact/hooks";
import type { StockPage } from "../../api";
import { isOut, leftText, readLeft, type StockChange, type StockGood } from "../../engine/stock";
import { fullName, quantity, weighed } from "../../engine/types";
import { ApiFail, getStock, photoUrl, saveStock } from "../api";
import { amountOf, t, unitName, type Key } from "../i18n";
import { DailyTick } from "./Daily";
import { IconMinus, IconPlus, Sheet, Skeleton } from "./common";
import { IconBox } from "./icons-my";
import { tick as felt } from "./haptic";
import { TroublePanel, troubleOf, type Trouble } from "./My";

interface Typed {
  left: string;
  dailyOn: boolean;
  daily: string;
}
/** `times`: buyers book a time, so what's there every day is one number, for each day (每天最多做几份, T156). */
const typedOf = (good: StockGood, times: boolean): Typed => ({ left: leftText(good.unit, times && good.daily !== null ? good.daily : good.left), dailyOn: good.daily !== null, daily: leftText(good.unit, good.daily) });

/** What a row says, read: its change, none, or what's wrong with it. */
function rowOf(good: StockGood, typed: Typed, shelf: boolean, times: boolean): { change: StockChange | null; wrongLeft: boolean; wrongDaily: boolean } {
  const left = readLeft(typed.left, good.unit, good.step);
  if (times && typed.dailyOn && left)
    return { change: good.left === null && good.daily === left ? null : { id: good.id, sold: good.sold, left: null, daily: left }, wrongLeft: false, wrongDaily: false };
  // (none a day is none there is)
  if (times && typed.dailyOn && left !== undefined) return { change: { id: good.id, sold: good.sold, left, daily: null }, wrongLeft: false, wrongDaily: false };
  const asked = shelf && typed.dailyOn && left !== null ? readLeft(typed.daily, good.unit, good.step) : null;
  const wrongDaily = asked === undefined || (shelf && typed.dailyOn && left !== null && !asked);
  if (left === undefined || wrongDaily) return { change: null, wrongLeft: left === undefined, wrongDaily };
  const daily = asked ?? null;
  return { change: left === good.left && daily === good.daily ? null : { id: good.id, sold: good.sold, left, daily }, wrongLeft: false, wrongDaily: false };
}

export function StockSheet({ offerId, focus, onClose, onSaved }: { offerId: string; /** the good it was opened for */ focus?: string; onClose: () => void; onSaved: (page: StockPage, changed: number) => void }) {
  const [page, setPage] = useState<StockPage>();
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const load = () => {
    setTrouble(null);
    getStock(offerId).then(
      (got) => {
        // (the one it was opened for first, whatever stands before it)
        const goods = focus ? [...got.goods].sort((a, b) => Number(b.id === focus) - Number(a.id === focus)) : got.goods;
        setPage({ ...got, goods });
        setTyped(Object.fromEntries(goods.map((good) => [good.id, typedOf(good, !!got.offer.times)])));
      },
      (e) => setTrouble(troubleOf(e)),
    );
  };
  useEffect(load, []);
  const shelf = page?.offer.kind === "store";
  const times = !!page?.offer.times;
  const rows = page?.goods.map((good) => ({ good, typed: typed[good.id], ...rowOf(good, typed[good.id], shelf, times) })) ?? [];
  const changes = rows.flatMap((row) => (row.change && touched.has(row.good.id) ? row.change : []));
  const bad = rows.some((row) => row.wrongLeft || row.wrongDaily);
  const set = (id: string, more: Partial<Typed>) => {
    setTyped((was) => ({ ...was, [id]: { ...was[id], ...more } }));
    setTouched((was) => (was.has(id) ? was : new Set(was).add(id)));
  };
  const step = (good: StockGood, by: 1 | -1) => {
    const now = readLeft(typed[good.id].left, good.unit, good.step);
    felt();
    set(good.id, { left: leftText(good.unit, Math.max(0, (now ?? 0) + by * good.step)) });
  };
  async function save() {
    if (bad) return setTried(true);
    if (!changes.length) return onClose();
    setBusy(true);
    setWrong(null);
    try {
      onSaved(await saveStock(offerId, changes), changes.length);
    } catch (e) {
      setWrong(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("stockTitle")}
      onClose={onClose}
      footer={
        page && (
          <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={() => void save()}>
            {changes.length ? t("stockSave", { n: changes.length }) : t("stockSame")}
          </button>
        )
      }
    >
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : (
        <div class="stack">
          <p class="hint">{t("stockLead")}</p>
          {wrong && (
            <p class="problem" role="alert">
              {t(wrong)}
            </p>
          )}
          <ul>
            {rows.map(({ good, typed: one, wrongLeft, wrongDaily }) => {
              const name = fullName(good);
              const left = readLeft(one.left, good.unit, good.step);
              const inSteps = t(weighed(good.unit) ? "editErrSteps" : "editErrWhole", { step: quantity(good.unit, good.step) });
              const aDay = times && one.dailyOn;
              return (
                <li key={good.id} class="stock-row">
                  <div class="stock-line">
                    <span class="stock-pic" aria-hidden="true">
                      {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : <IconBox />}
                    </span>
                    <div class="stock-what">
                      <strong>{name}</strong>
                      <span class="hint">
                        {[aDay && t("perDayNote"), !aDay && good.sold > 0 && t("stockSold", { n: amountOf(good.unit, good.sold) }), isOut(good) && !good.waiting && t("soldOut")].filter(Boolean).join(" · ")}
                      </span>
                      {isOut(good) && good.waiting > 0 && <span class="stock-wait">{t("stockWaiting", { n: good.waiting })}</span>}
                    </div>
                    <div class="stepper stock-count">
                      <button type="button" class="step" aria-label={t("less", { name })} disabled={!left} onClick={() => step(good, -1)}>
                        <IconMinus />
                      </button>
                      <input
                        type="text"
                        name={`stock-${good.id}`}
                        inputMode="decimal"
                        maxLength={9}
                        autocomplete="off"
                        aria-label={t(aDay ? "perDayOf" : "stockLeftOf", { name, unit: unitName(good.unit) })}
                        placeholder={t("bulkNoLimit")}
                        value={one.left}
                        aria-invalid={(tried || touched.has(good.id)) && wrongLeft ? "true" : undefined}
                        data-autofocus={good.id === focus ? "" : undefined}
                        onFocus={(event) => event.currentTarget.select()}
                        onInput={(event) => set(good.id, { left: event.currentTarget.value })}
                      />
                      <button type="button" class="step step-more" aria-label={t("more", { name })} onClick={() => step(good, 1)}>
                        <IconPlus />
                      </button>
                    </div>
                  </div>
                  {wrongLeft && (tried || touched.has(good.id)) && <p class="problem">{inSteps}</p>}
                  {/* (offered once its number has been touched, and where it's on: twenty ticks nobody asked for are twenty too many) */}
                  {shelf && left !== null && (one.dailyOn || touched.has(good.id)) && (
                    <DailyTick
                      unit={good.unit}
                      times={times}
                      on={one.dailyOn}
                      typed={one.daily}
                      problem={wrongDaily && (tried || touched.has(good.id)) ? inSteps : null}
                      onTick={(on) => set(good.id, { dailyOn: on, ...(on && !one.daily ? { daily: left ? one.left.trim() : "" } : {}) })}
                      onType={(text) => set(good.id, { daily: text })}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
