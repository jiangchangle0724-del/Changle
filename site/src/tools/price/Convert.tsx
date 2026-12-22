import { ChevronDown, Package } from "lucide-react";
import { useEffect, useLayoutEffect, useReducer, useRef, type CSSProperties } from "react";
import { convert, CURRENCIES, CURRENCY_BY_CODE, isCode, type Code, type Rates } from "../money";
import { amountOf, isKind, PACK_UNITS, perBaseOf, plainFigure, sizeOf, UNITS, type Kind, type Pack, type Unit } from "../units";
import { buzz, Chips, Keypad } from "./Keypad";
import { keyOf, press, PRICE_ROOM, settled, SIZE_ROOM, type Key } from "./keys";
import { figure, money, perWord, say, sizeFigure, unitName, type Lang } from "./words";

const KEY = "changle.price";

/**
 * What the phone keeps, under the key it always had: weight, volume or count; the price typed and the row it
 * was typed in (`src`: a unit, or "pack" for a whole pack's price); the pack's size; the currency and the
 * second one under each price.
 */
type Kept = { kind: Kind; text: string; src: string; unit: string; qty: string; cur: Code; alt: Code };
type State = Kept & { f: "price" | "qty"; fresh: boolean; nudge: number };
type Act = { t: "key"; key: Key } | { t: "row"; id: string } | { t: "size" } | { t: "unit"; id: string } | { t: "kind"; kind: Kind } | { t: "cur"; code: Code } | { t: "alt"; code: Code } | { t: "go" };

const PACK = "pack";
/** The rows, the biggest unit first: the prices and the little jars both go down the page. */
const ROWS = Object.fromEntries((["mass", "volume", "count"] as const).map((k) => [k, UNITS[k].filter((u) => !u.tiny).sort((a, b) => b.size - a.size)])) as Record<Kind, Unit[]>;
const USUAL: Record<Kind, string> = { mass: "lb", volume: "l", count: "each" };

function load(cur?: Code): State {
  const base = { f: "price" as const, fresh: true, nudge: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (s && typeof s.unit === "string" && typeof s.text === "string" && isCode(s.cur) && isCode(s.alt)) {
      const kind = isKind(s.kind) ? s.kind : "mass";
      const qty = typeof s.qty === "string" ? s.qty : "";
      let src = typeof s.src === "string" ? s.src : s.unit;
      // before 2026-12-22 the top field was "per [750] [mL]": with an amount in it, that is a whole pack now
      if (src === s.unit && (qty || !ROWS[kind].some((u) => u.id === src))) src = PACK;
      if (src !== PACK && !ROWS[kind].some((u) => u.id === src)) src = USUAL[kind];
      return { ...base, kind, text: s.text, src, unit: PACK_UNITS[kind].some((u) => u.id === s.unit) ? s.unit : PACK_UNITS[kind][0].id, qty, cur: s.cur, alt: s.alt };
    }
  } catch {
    /* fine */
  }
  // a first visit: a pound in dollars, or, in yuan, a jin
  const yuan = cur === "CNY";
  return { ...base, kind: "mass", text: "12.99", src: yuan ? "jin" : "lb", unit: "g", qty: "", cur: cur ?? "CAD", alt: yuan ? "CAD" : "CNY" };
}

const packUnit = (s: Kept) => PACK_UNITS[s.kind].find((u) => u.id === s.unit) ?? PACK_UNITS[s.kind][0];
/** Kilograms, litres or items a row's price is for. */
const amount = (s: Kept, id: string) => (id === PACK ? (sizeOf(s.qty) || amountOf("")) * packUnit(s).size : (ROWS[s.kind].find((u) => u.id === id) ?? ROWS[s.kind][0]).size);
const priceOf = (s: Kept) => perBaseOf(settled(s.text), { id: "", zh: "", en: "", size: amount(s, s.src) });

function step(s: State, a: Act): State {
  const decimals = CURRENCY_BY_CODE[s.cur].decimals;
  /** The row that is typed in from now on takes its own price as it stands, so nothing on the page moves. */
  const to = (id: string): State => (id === s.src ? { ...s, f: "price", fresh: true } : { ...s, src: id, text: plainFigure(priceOf(s) * amount(s, id), decimals), f: "price", fresh: true });
  switch (a.t) {
    case "key": {
      const was = s.f === "qty" ? s.qty : s.text;
      const now = press(was, a.key, s.f === "qty" ? SIZE_ROOM : PRICE_ROOM, s.fresh);
      if (now === was && !(s.fresh && was)) return a.key === "back" || a.key === "clear" ? s : { ...s, nudge: s.nudge + 1 };
      return { ...s, [s.f === "qty" ? "qty" : "text"]: now, fresh: false };
    }
    case "row":
      // a whole pack needs its size first
      return a.id === PACK && !sizeOf(s.qty) ? { ...s, f: "qty", fresh: true } : to(a.id);
    case "size":
      return { ...s, f: "qty", fresh: true };
    case "unit": {
      const next = { ...s, unit: a.id };
      return sizeOf(s.qty) ? { ...to(PACK), unit: a.id, text: s.src === PACK ? s.text : plainFigure(priceOf(s) * amount(next, PACK), decimals) } : next;
    }
    case "go":
      return s.f === "qty" ? (sizeOf(s.qty) ? to(PACK) : { ...s, nudge: s.nudge + 1 }) : s;
    case "kind":
      // the same figure, for the new kind's usual unit
      return a.kind === s.kind ? s : { ...s, kind: a.kind, src: USUAL[a.kind], unit: PACK_UNITS[a.kind][0].id, qty: "", f: "price", fresh: true };
    case "cur":
      return { ...s, cur: a.code };
    case "alt":
      return { ...s, alt: a.code };
  }
}

/** The price that was typed, as a thing on the shelf: "per 100 g" is 100 g of it. */
function asPack(s: Kept): Pack {
  const price = settled(s.text);
  if (s.src === PACK) return { price, qty: settled(s.qty) || "1", unit: s.unit, cur: s.cur };
  const many = /^(\d+)(g|ml)?$/.exec(s.src);
  return many ? { price, qty: many[1], unit: many[2] ?? "each", cur: s.cur } : { price, qty: "1", unit: s.src, cur: s.cur };
}

/**
 * 换单位: one price, in every unit it could be told in. Any row can be typed in and the others follow, a
 * whole pack's price for its size among them ($5.99 for 750 mL). The little jars show how much each unit
 * is, next to the biggest.
 */
export function Convert({ lang, cur, rates, error, onRetry, onCompare }: { lang: Lang; /** the currency a first visit starts in */ cur?: Code; rates: Rates | null; error: boolean; onRetry?: () => void; onCompare: (p: Pack) => void }) {
  const zh = lang === "zh";
  const [s, act] = useReducer(step, undefined, () => load(cur));
  useEffect(() => {
    try {
      const { kind, text, src, unit, qty, cur, alt } = s;
      localStorage.setItem(KEY, JSON.stringify({ kind, text, src, unit, qty, cur, alt }));
    } catch {
      /* fine */
    }
  }, [s]);
  const rows = ROWS[s.kind];
  const per = priceOf(s);
  const rate = rates ? convert(rates, 1, s.cur, s.alt) : NaN;
  const both = s.alt !== s.cur && Number.isFinite(rate);
  const sized = sizeOf(s.qty) > 0;
  const symbol = CURRENCY_BY_CODE[s.cur].symbol;

  const list = useRef<HTMLDivElement>(null);
  const shaken = useRef(0);
  useLayoutEffect(() => {
    const on = list.current?.querySelector<HTMLElement>('[data-at="true"]');
    const box = list.current;
    if (!on || !box) return;
    const a = on.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (a.top < b.top + 4) box.scrollTop -= b.top + 4 - a.top;
    else if (a.bottom > b.bottom - 4) box.scrollTop += a.bottom - b.bottom + 4;
    if (s.nudge !== shaken.current) {
      shaken.current = s.nudge;
      buzz([8, 30, 8]);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) on.animate([{ transform: "none" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" });
    }
  }, [s.src, s.f, s.kind, s.nudge]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement;
      if (el.closest?.("input, select, textarea")) return;
      const key = keyOf(e);
      if (key) {
        act({ t: "key", key });
        e.preventDefault();
      } else if (e.key === "Enter" && !el.closest?.("button, a")) act({ t: "go" });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const row = (id: string, label: string, art: React.ReactNode, note?: string | null, extra?: React.ReactNode) => {
    const on = s.src === id && s.f === "price";
    const v = per * amount(s, id);
    const shown = s.src === id ? s.text : figure(lang, v, s.cur);
    const known = id !== PACK || sized;
    return (
      <li key={id} className="unit-row" data-on={s.src === id || undefined}>
        {extra}
        <button type="button" className="unit-price tabular" data-at={on} data-fresh={(on && s.fresh) || undefined} aria-pressed={on} onClick={() => act({ t: "row", id })}>
          <span className="unit-name">
            {art}
            <span>
              {label}
              {note && <small>{note}</small>}
            </span>
          </span>
          {known && (
            <span className="unit-figure" data-copy-off>
              <span className="unit-money" style={{ "--len": symbol.length + shown.length } as CSSProperties}>
                <i>{symbol}</i>
                <span className="tag-typed">{shown}</span>
              </span>
              {both && <small>≈ {money(lang, v * rate, s.alt)}</small>}
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <div className="shop-body shop-convert">
      <div className="unit-top">
        <div className="shop-kinds" role="group" aria-label={say(lang, "unit")}>
          {(["mass", "volume", "count"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === s.kind} onClick={() => (buzz(6), act({ t: "kind", kind: k }))}>
              {say(lang, k === "mass" ? "weight" : k === "volume" ? "volume" : "count")}
            </button>
          ))}
        </div>
        {/* another currency beside this one needs a rate: without one, a way to ask again, or nothing (小红书 has no network) */}
        {error && !rates && onRetry ? (
          <button type="button" className="shop-undo unit-retry" onClick={onRetry}>
            {say(lang, "noRates")}
          </button>
        ) : (
          (rates || onRetry) && (
            <label className="unit-also">
              <span className="ui-visually-hidden">{say(lang, "also")}</span>
              <span aria-hidden="true">≈</span>
              <select value={s.alt} onChange={(e) => act({ t: "alt", code: e.target.value as Code })}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {zh ? c.zh : c.code}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
          )
        )}
      </div>
      <div className="unit-list" ref={list}>
        <ul>
          {rows.map((u) => row(u.id, perWord(lang, unitName(lang, u, 1)), <Mini share={u.size / rows[0].size} />, inside(lang, s.kind, u)))}
          {row(
            PACK,
            say(lang, "pack"),
            <Package aria-hidden="true" />,
            null,
            <button type="button" className="unit-size tabular" data-at={s.f === "qty"} data-fresh={(s.f === "qty" && s.fresh && sized) || undefined} aria-pressed={s.f === "qty"} onClick={() => act({ t: "size" })}>
              <span className="ui-visually-hidden">{say(lang, "pack")}, </span>
              {s.qty || s.f === "qty" ? (
                <>
                  <span className="tag-typed">{sizeFigure(s.qty)}</span>
                  <span>{unitName(lang, packUnit(s), sizeOf(s.qty))}</span>
                </>
              ) : (
                say(lang, "packHint")
              )}
            </button>,
          )}
        </ul>
      </div>
      <div className="shop-pad is-still">
        <Keypad
          lang={lang}
          last={s.f === "qty" ? "×" : ".99"}
          go={s.f === "qty" ? say(lang, "next") : zh ? "拿去\n比" : "Compare\nit"}
          onKey={(key) => act({ t: "key", key })}
          onGo={() => (s.f === "qty" ? act({ t: "go" }) : onCompare(asPack(s)))}
          side={
            <button type="button" className="pad-key is-small" style={{ gridArea: "side" }} aria-label={zh ? "清掉重打" : "Clear"} onClick={() => act({ t: "key", key: "clear" })}>
              C
            </button>
          }
          strip={
            s.f === "qty" ? (
              <Chips key={`u${s.kind}`} label={say(lang, "unit")} value={s.unit} options={PACK_UNITS[s.kind].map((u) => ({ id: u.id, label: unitName(lang, u) }))} onPick={(id) => act({ t: "unit", id })} />
            ) : (
              <Chips key="cur" label={say(lang, "currency")} value={s.cur} options={CURRENCIES.map((c) => ({ id: c.code, label: zh ? `${c.symbol} ${c.zh}` : `${c.symbol} ${c.code}`, ...(zh ? {} : { more: c.en }) }))} onPick={(code) => act({ t: "cur", code: code as Code })} />
            )
          }
        />
      </div>
    </div>
  );
}

/** What a unit comes to in grams, litres or items, said under its name ("454 克" under 每磅): an ounce or a 斤 means little by itself. */
function inside(lang: Lang, kind: Kind, u: Unit): string | null {
  if (/^\d/.test(u.id) || u.id === "each") return null;
  const v = kind === "count" ? u.size : u.size * 1000;
  const [n, name] = kind === "count" ? [v, unitName(lang, PACK_UNITS.count[0])] : kind === "volume" && v > 1000 ? [v / 1000, unitName(lang, PACK_UNITS.volume[1])] : [v, unitName(lang, PACK_UNITS[kind][0])];
  return `${n >= 10 ? Math.round(n) : n.toFixed(2)} ${name}`;
}

/** A jar the size of a letter, filled by how much of the biggest unit this one is. */
function Mini({ share }: { share: number }) {
  return (
    <span className="unit-jar" aria-hidden="true">
      <i style={{ transform: `scaleY(${Math.max(0.05, share)})` }} />
    </span>
  );
}
