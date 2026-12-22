import { Pencil, Plus, Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { afterTap, Tick } from "../../lib/tick";
import { useBackCloses } from "../../router";
import { nameKey, onShelf, type Item } from "../../shared/priceBook";
import { isCode, type Rates } from "../money";
import { PackCompare } from "../PackCompare";
import type { BookProps } from "../UnitPrice";
import { byName, called, gelOf, lowest, perOf, putBack, takeOut, unmet, usualUnit } from "./book";
import { basisOf, tagUnit } from "./compare";
import { ItemSheet } from "./ItemSheet";
import { buzz } from "./Keypad";
import { morph } from "./morph";
import { NameSheet } from "./NameSheet";
import { JAR, jarPicture } from "./still";
import { dayText, money, perWord, say, unitName, type Lang } from "./words";

/** The lowest price seen for a thing, as its tag says it: $0.42, per item. */
function lowText(lang: Lang, item: Item, rates: Rates | null) {
  const low = lowest(item, rates)!;
  const u = tagUnit(low.unit);
  // in the unit it was printed in, or a shelf's 100 g and 100 mL
  const unit = basisOf(u.kind, undefined, [{ price: low.price, qty: low.qty, unit: low.unit }]);
  const cur = isCode(low.cur) ? low.cur : "CAD";
  return { low, kind: u.kind, price: money(lang, perOf(low)! * unit.size, cur), unit: perWord(lang, unitName(lang, unit, 1)) };
}

/**
 * 记价本 · the price book: what someone buys, each a jar on a shelf of its own with the lowest price they have
 * seen for it on its tag. A tap on one asks what it costs today and says whether that is a good price
 * (PackCompare.tsx, `about`), and writes it down. The book is kept by useBook.ts, its rules are in book.ts.
 */
export function BookPage({ lang, cur, rates, faces, scan, Share, book, onWithin, onDone }: BookProps) {
  const things = useMemo(() => onShelf(book.items), [book.items]);
  const [about, setAbout] = useState<{ id?: string; name: string } | null>(null);
  const [naming, setNaming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [gone, setGone] = useState<Item | null>(null);
  // (记一样 is where 回记价本 was: somebody who taps twice means that one)
  const back = useRef(-1e4);
  const home = () => {
    back.current = performance.now();
    morph("out", () => setAbout(null));
  };
  // the phone's back button, ‹ and the tab all lead from one thing back to the shelf
  useBackCloses(!!about, home);
  useEffect(() => {
    onWithin(about ? home : null);
    return () => onWithin(null);
  }, [!!about, onWithin]); // eslint-disable-line react-hooks/exhaustive-deps

  /** the one just looked at, and how far down the shelves someone was: they come back to where they were */
  const last = useRef<{ id?: string; name: string; top: number } | null>(null);
  const isLast = (i: { id?: string; name: string }) => (last.current && (last.current.id && i.id ? last.current.id === i.id : nameKey(last.current.name) === nameKey(i.name)) ? "" : undefined);
  const wall = useRef<HTMLDivElement>(null);
  const look = (name: string, from?: HTMLElement) => {
    const was = byName(book.items, name);
    last.current = { id: was?.id, name: was?.name ?? name, top: wall.current?.scrollTop ?? 0 };
    buzz(8);
    const go = () => {
      setNaming(false);
      setGone(null);
      setAbout({ id: was?.id, name: was?.name ?? name });
    };
    if (!from) return go();
    // (the jar under the finger is the one that grows)
    for (const el of wall.current?.querySelectorAll("[data-here]") ?? []) el.removeAttribute("data-here");
    from.closest("li")!.setAttribute("data-here", "");
    afterTap(() => morph("in", go));
  };
  useLayoutEffect(() => {
    if (about || !last.current || !wall.current) return;
    wall.current.scrollTop = last.current.top;
    // (one new to the shelves stands at the end of them)
    wall.current.querySelector("[data-here]")?.scrollIntoView({ block: "nearest" });
  }, [about]);

  const sheet = (
    <ItemSheet
      lang={lang}
      rates={rates}
      item={book.items.find((i) => i.id === open && !i.gone) ?? null}
      book={book}
      onClose={() => setOpen(null)}
      onTakeOut={(i) => {
        book.change((b) => takeOut(b, i.id, Date.now()));
        setOpen(null);
        setGone(i);
        setAbout(null);
        if (things.length < 2) setEditing(false);
      }}
    />
  );
  if (about)
    return (
      <>
        <PackCompare
          key={about.id ?? about.name}
          lang={lang}
          cur={cur}
          rates={rates}
          faces={faces}
          scan={scan}
          Share={Share}
          onDone={onDone}
          book={book}
          Namer={NameSheet}
          about={{ ...about, name: things.find((i) => i.id === about.id)?.name ?? called(about.name, lang), onHome: home, onSeen: about.id ? () => setOpen(about.id!) : undefined }}
        />
        {sheet}
      </>
    );

  // the row someone is on is filled up with things most people buy, until there are a few of their own
  const ghosts = editing || things.length > 5 ? [] : unmet(book.items).slice(0, things.length ? (3 - (things.length % 3)) % 3 : 6);
  return (
    <div className="shop-body shop-book">
      <div className="book-wall" ref={wall}>
        <div className="book-head">
          <h2>{say(lang, "bookName")}</h2>
          <p>
            {gone ? (
              <>
                {say(lang, "tookOut", { name: called(gone.name, lang) })}
                <button
                  type="button"
                  className="shop-undo"
                  onClick={() =>
                    afterTap(() => {
                      book.change((b) => putBack(b, gone, Date.now()));
                      setGone(null);
                    })
                  }
                >
                  <Undo2 aria-hidden="true" />
                  {say(lang, "putBack")}
                  <Tick />
                </button>
              </>
            ) : (
              say(lang, editing ? "editLine" : things.length ? "bookLine" : "bookEmpty")
            )}
          </p>
          {things.length > 0 && (
            <button type="button" className="shop-corner" aria-pressed={editing} onClick={() => (setGone(null), setEditing(!editing))}>
              {say(lang, editing ? "done" : "edit")}
              <Tick />
            </button>
          )}
        </div>
        <ul className="book-shelves" data-copy-off>
          {things.map((i) => {
            const t = lowText(lang, i, rates);
            return (
              <li key={i.id} data-here={isLast(i)}>
                <button type="button" className="book-item" onClick={(e) => (editing ? setOpen(i.id) : look(i.name, e.currentTarget))}>
                  <img src={jarPicture(t.kind, gelOf(i.name))} alt="" width={JAR.w} height={JAR.h} />
                  <span className="book-tag">
                    <span className="book-name">{i.name}</span>
                    <span className="book-price tabular" style={{ "--len": t.price.length } as CSSProperties}>
                      {t.price}
                    </span>
                    <span className="book-per">{t.unit}</span>
                    <span className="book-when">
                      {dayText(lang, t.low.at, true)} {t.low.where}
                    </span>
                    {editing && <Pencil aria-hidden="true" />}
                  </span>
                  <Tick />
                </button>
              </li>
            );
          })}
          {ghosts.map((g) => (
            <li key={g.zh} data-here={isLast({ name: g[lang] })}>
              <button type="button" className="book-item is-ghost" onClick={(e) => look(g[lang], e.currentTarget)}>
                <img src={jarPicture(tagUnit(usualUnit(g.zh)!).kind, g.gel, false)} alt="" width={JAR.w} height={JAR.h} />
                <span className="book-tag">
                  <span className="book-name">{g[lang]}</span>
                  <span className="book-per">{say(lang, "ghost")}</span>
                </span>
                <Tick />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="book-counter">
        {!things.length && faces.wave && <img className="book-buddy" src={faces.wave} alt="" draggable={false} />}
        {things.length > 0 && (book.kept === "phone" || book.kept === "failed") && (
          <p className="book-kept">
            {say(lang, book.kept === "phone" ? "onPhone" : "unsaved")}
            {book.kept === "phone" && (
              <button type="button" className="shop-undo" onClick={book.signIn}>
                {say(lang, "signIn")}
                <Tick />
              </button>
            )}
          </p>
        )}
        <button type="button" className="shop-main" onClick={() => performance.now() - back.current > 400 && setNaming(true)}>
          <Plus aria-hidden="true" />
          {say(lang, "note")}
          <Tick />
        </button>
      </div>
      <NameSheet lang={lang} open={naming} what="new" items={book.items} onClose={() => setNaming(false)} onPick={look} />
      {sheet}
    </div>
  );
}
