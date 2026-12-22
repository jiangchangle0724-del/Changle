import { X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Tick } from "../../lib/tick";
import { clean, NAME_LENGTH, type Item } from "../../shared/priceBook";
import { Sheet } from "../../ui/Sheet";
import { CURRENCY_BY_CODE, isCode, type Rates } from "../money";
import { byName, gelOf, lowest, perOf, rename, unsee } from "./book";
import { basisOf, tagUnit } from "./compare";
import type { PriceBook } from "./noted";
import { dayText, money, perWord, say, sizeText, unitName, type Lang } from "./words";

/** One thing in the book: its name, to change, every price seen for it, to cross out, and the way out of the book. */
export function ItemSheet({ lang, rates, item, book, onClose, onTakeOut }: { lang: Lang; rates: Rates | null; item: Item | null; book: PriceBook; onClose: () => void; onTakeOut: (i: Item) => void }) {
  // (still there while the sheet goes down)
  const kept = useRef(item);
  if (item) kept.current = item;
  const it = kept.current;
  const [name, setName] = useState("");
  const id = item?.id;
  useEffect(() => {
    if (id) setName(kept.current!.name);
  }, [id]);
  const to = clean(name);
  const other = it && to ? byName(book.items, to) : undefined;
  const taken = !!other && other.id !== it?.id;
  const save = () => {
    if (!it || !to || to === it.name || taken) return;
    book.change((b) => rename(b, it.id, to, Date.now()));
  };
  const close = () => {
    save();
    onClose();
  };
  const low = it && lowest(it, rates);
  return (
    <Sheet open={!!item} onClose={close} title={it?.name ?? ""} lang={lang}>
      {it && low && (
        <div className="item-body" style={{ "--gel": `var(${gelOf(it.name)})` } as CSSProperties}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
              (document.activeElement as HTMLElement | null)?.blur();
            }}
          >
            <label className="item-name">
              <span>{say(lang, "ownNameLabel")}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} onBlur={save} maxLength={NAME_LENGTH * 2} aria-invalid={taken || undefined} autoComplete="off" enterKeyHint="done" />
            </label>
          </form>
          {taken && (
            <p className="item-taken" role="alert">
              {say(lang, "taken")}
            </p>
          )}
          <ul className="item-seen">
            {[...it.seen].reverse().map((s) => {
              const u = tagUnit(s.unit);
              const unit = basisOf(u.kind, undefined, [{ price: s.price, qty: s.qty, unit: s.unit }]);
              const cur = isCode(s.cur) ? s.cur : "CAD";
              const against = tagUnit(low.unit).kind === u.kind ? perOf(s, low.cur, rates) : null;
              return (
                <li key={s.at} data-low={s === low || undefined}>
                  <p className="tabular">
                    <b>
                      {CURRENCY_BY_CODE[cur].symbol}
                      {s.price}
                    </b>
                    <span>{sizeText(lang, s)}</span>
                    {s === low && <em>{say(lang, "lowest")}</em>}
                  </p>
                  <p>
                    <span className="tabular">
                      {perWord(lang, unitName(lang, unit, 1))} {money(lang, perOf(s)! * unit.size, cur)}
                    </span>
                    <span>
                      {dayText(lang, s.at)} {s.where}
                    </span>
                  </p>
                  {/* as long as what the same money bought that day, next to the best day's */}
                  {against !== null && <i aria-hidden="true" style={{ "--part": Math.max(0.04, Math.min(1, against > 0 ? perOf(low)! / against : 1)) } as CSSProperties} />}
                  <button type="button" aria-label={`${say(lang, "crossOut")}: ${CURRENCY_BY_CODE[cur].symbol}${s.price}, ${dayText(lang, s.at)}`} onClick={() => (it.seen.length > 1 ? book.change((b) => unsee(b, it.id, s.at, Date.now())) : onTakeOut(it))}>
                    <X aria-hidden="true" />
                    <Tick />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="shop-undo item-out" onClick={() => onTakeOut(it)}>
            {say(lang, "takeOut")}
            <Tick />
          </button>
        </div>
      )}
    </Sheet>
  );
}
