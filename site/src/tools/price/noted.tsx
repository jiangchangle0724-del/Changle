import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Tick } from "../../lib/tick";
import type { Item } from "../../shared/priceBook";
import type { Rates } from "../money";
import type { Pack } from "../units";
import { asSeen, byName, called, lowest, newId, perOf, see, seenIn, shopCalled, shopNow, shops, unsee } from "./book";
import { filledIn, tagUnit, type Look } from "./compare";
import { buzz, Chips } from "./Keypad";
import { notedLine, say, type Lang } from "./words";

/** The price book (记价本): what is in it, and how it is changed (useBook.ts keeps it). */
export type PriceBook = { items: Item[]; change: (how: (b: Item[]) => Item[]) => void };
/** Asks for a name: of something new to the price book, of what a price is of (those in it already first), or of a shop. */
export type NamerProps = { lang: Lang; open: boolean; what: "new" | "price" | "shop"; items: Item[]; onClose: () => void; onPick: (name: string) => void };
/** The one thing a shelf is about: its name, and its place in the book once it has one. */
export type About = { id?: string; name: string };

/** The chip that asks for a shop's name. */
const OTHER = "\u0000";

/**
 * Writing what is on the shelf in the price book. While the shelf is about one thing, today's price goes in by
 * itself as soon as it is all there, unless it can't be held against the last one (sold by weight today, by the
 * piece before); out of a comparison the better buy goes in by a press, once it has a name. Either can be taken
 * back, and be of a shop: the one said last, for as long as somebody is likely still in it.
 */
export function useNoted({ lang, book, about, packs, look, rates, still, each }: { lang: Lang; book?: PriceBook; about?: About; packs: Pack[]; look: Look; rates: Rates | null; /** everything is filled in, and nothing is being typed */ still: boolean; /** a price per unit in words, as thing `i`'s is shown */ each: (v: number, i: number) => string }) {
  const one = !!about;
  const [want, setWant] = useState<boolean | null>(null);
  const [saved, setSaved] = useState<{ id: string; at: number; name: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [naming, setNaming] = useState<NamerProps["what"] | null>(null);
  const [where, setShop] = useState(() => shopNow(book?.items ?? [], Date.now()));
  const shop = where && shopCalled(where, lang);
  // (in the order they had when this opened: a chip doesn't move from under a finger)
  const offered = useMemo(() => shops(lang, book?.items ?? []), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const self = useRef({ id: about?.id ?? newId(), at: Date.now() });
  const inShop = (p: Pack, at: number) => {
    const seen = asSeen(p, at, look.cur);
    return seen && (shop ? { ...seen, where: shop } : seen);
  };

  /** today's price: the lowest of what is in front of someone */
  const today = useMemo(() => {
    if (!one || !still) return null;
    const mine = packs.flatMap((p, i) => (p.memo || !filledIn(p) ? [] : [{ p, v: look.per[i] ?? Infinity }]));
    return mine.length ? mine.reduce((a, b) => (b.v < a.v ? b : a)).p : null;
  }, [one, still, packs, look]);
  const noting = !!today && (want ?? look.verdict !== "kinds");
  useEffect(() => {
    const seen = noting && today && inShop(today, self.current.at);
    if (!seen || !book || !about) return;
    book.change((b) => {
      const r = see(b, { id: self.current.id, name: about.name }, seen, Date.now(), rates);
      self.current.id = r.id;
      return r.book;
    });
  }, [noting, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // another number, another comparison
  useEffect(() => setSaved(null), [packs]);

  const slip = about ? (today ? { ...self.current, name: about.name } : null) : asking && saved ? { ...saved, name: called(saved.name, lang) } : null;
  return {
    /** what was just written down, or could be: there is something to say about it (`Slip`) */
    slip,
    /** today's price is in the book */
    noting,
    /** the better buy is, by a press, in this shop */
    saved: !!saved,
    shop,
    offered,
    naming,
    name: setNaming,
    askShop: () => setAsking(true),
    note: () => setWant(true),
    drop() {
      const it = about ? slip : saved;
      if (it) book?.change((b) => unsee(b, it.id, it.at, Date.now()));
      if (about) setWant(false);
      else setSaved(null);
    },
    /** (`typed`: its name was written; a tap on the one that is picked unpicks it) */
    pickShop(name: string, typed = false) {
      const to = name === shop && !typed ? undefined : name;
      const it = about ? slip : saved;
      setNaming(null);
      setAsking(false);
      setShop(to);
      if (it) book?.change((b) => seenIn(b, it.id, it.at, to ?? "", Date.now()));
    },
    /** The better buy goes in the book under this name; what comes back says how it stands next to the lowest before. */
    noteAs(name: string): string | null {
      setNaming(null);
      const best = look.best[0] ?? packs.findIndex(filledIn);
      const seen = inShop(packs[best], Date.now());
      if (!book || !seen) return null;
      const known = byName(book.items, name);
      const low = known && lowest(known, rates);
      const who = { id: known?.id ?? newId(), name: known?.name ?? name };
      book.change((b) => see(b, who, seen, Date.now(), rates).book);
      setSaved({ id: who.id, at: seen.at, name: who.name });
      setAsking(!shop);
      buzz([10, 40, 10]);
      const now = perOf(seen)!;
      const was = low && tagUnit(low.unit).kind === look.kinds[best] ? perOf(low, seen.cur, rates) : null;
      const off = was === null ? 0 : now < was * 0.995 ? Math.max(1, Math.floor((1 - now / was) * 100 + 1e-9)) : now > was * 1.005 ? -1 : 0;
      return notedLine(lang, each(now, best), was === null ? null : each(was, best), off);
    },
  };
}
export type Noted = ReturnType<typeof useNoted>;

/** It is written down (or isn't, and could be), in which shop it was, and never mind. */
export function Slip({ lang, noted, about, onDrop }: { lang: Lang; noted: Noted; about: boolean; onDrop: () => void }) {
  const { slip, shop, offered } = noted;
  if (!slip) return null;
  const isIn = !about || noted.noting;
  const names = [...(shop && !offered.includes(shop) ? [shop] : []), ...offered];
  return (
    <div className="shop-slip">
      <p>
        {isIn && <Check aria-hidden="true" />}
        <span role="status">{isIn ? `${say(lang, about ? "noted" : "notedAs", { name: slip.name })}${lang === "zh" ? "。" : ". "}${say(lang, "whichShop")}` : say(lang, "notNoted")}</span>
        <button type="button" className="shop-undo" onClick={isIn ? () => (noted.drop(), onDrop()) : noted.note}>
          {say(lang, isIn ? "unnote" : "noteIt")}
          <Tick />
        </button>
      </p>
      {isIn && <Chips label={say(lang, "whichShop")} value={shop ?? ""} options={[...names.map((x) => ({ id: x, label: x })), { id: OTHER, label: say(lang, "otherShop") }]} onPick={(id) => (id === OTHER ? noted.name("shop") : noted.pickShop(id))} />}
    </div>
  );
}
