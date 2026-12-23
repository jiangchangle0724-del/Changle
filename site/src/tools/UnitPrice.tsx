import { ChevronLeft } from "lucide-react";
import { useCallback, useInsertionEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { Tick } from "../lib/tick";
import { HallButton } from "../ui/HallButton";
import { LangSwitch } from "../ui/LangSwitch";
import type { FxState } from "./fx";
import { isCode, type Code, type Rates } from "./money";
import { PackCompare, type PastProps, type Scan, type ShareProps } from "./PackCompare";
import { Convert } from "./price/Convert";
import { css, mix, tokenColor, type Face, type RGB } from "./price/jars";
import { buzz } from "./price/Keypad";
import type { NamerProps } from "./price/noted";
import type { KeptBook } from "./price/useBook";
import { say, type Lang } from "./price/words";
import type { Pack } from "./units";
import "./price/price.css";

const MODE = "changle.price.mode";
type Mode = "compare" | "book" | "convert";
/** 记价本 (price/BookPage.tsx). `onWithin`: it is showing one thing, and this is the way back to all of them; null once it is there. */
export type BookProps = { lang: Lang; cur: Code; rates: Rates | null; faces: Partial<Record<Face, string>>; scan?: Scan; Share?: ComponentType<ShareProps>; book: KeptBook; onWithin: (home: (() => void) | null) => void; onDone?: () => void };

const kept = (): { mode: Mode; cur: Code } => {
  let mode: Mode = "compare";
  let cur: Code = "CAD";
  try {
    const was = localStorage.getItem(MODE);
    if (was === "convert" || was === "book") mode = was;
    const saved = JSON.parse(localStorage.getItem("changle.price") ?? "null") as { cur?: unknown } | null;
    if (isCode(saved?.cur)) cur = saved.cur;
  } catch {
    /* fine */
  }
  return { mode, cur };
};

/**
 * The page is bright (the site's tools are the day kitchen, its games the night: docs/DESIGN.md): the
 * colors are the page's own while it is open (price/price.css, `data-page`), the status bar's too.
 */
function useDaylight() {
  // (an insertion effect: the page has its size before the shelf measures itself, in a layout effect further in)
  useInsertionEffect(() => {
    const root = document.documentElement;
    const paint = (c: RGB) => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", css(c));
    root.dataset.page = "price";
    paint(mix([255, 255, 255], tokenColor("--gel-amber"), 0.08));
    return () => {
      delete root.dataset.page;
      paint(tokenColor("--night"));
    };
  }, []);
}

/**
 * 哪个更划算 · Better Buy: two things on a shelf and which one to take (比一比, PackCompare.tsx), what the
 * things one buys have cost (记价本, price/BookPage.tsx), and one price in every unit (换单位,
 * price/Convert.tsx). It opens where it was last time. Nothing here asks the network for anything: rates,
 * reading a photo, sharing and the price book come in from the page (price/PricePage.tsx), so the 小红书 build
 * (src/xhs/price.tsx) goes without.
 */
export function UnitPrice({
  lang,
  onLang,
  onBack,
  fx,
  cur,
  faces,
  scan,
  Past,
  Share,
  onDone,
  book,
  Book,
  Namer,
  onPriced,
}: {
  lang: Lang;
  onLang: () => void;
  onBack?: () => void;
  fx?: FxState & { refresh: () => void };
  /** the currency a first visit starts in */
  cur?: Code;
  faces: Partial<Record<Face, string>>;
  scan?: Scan;
  Past?: ComponentType<PastProps>;
  Share?: ComponentType<ShareProps>;
  onDone?: () => void;
  book?: KeptBook;
  Book?: ComponentType<BookProps>;
  Namer?: ComponentType<NamerProps>;
  /** a price of something in the price book was looked at */
  onPriced?: () => void;
}) {
  useDaylight();
  const [from] = useState(kept);
  const [mode, setMode] = useState<Mode>(from.mode === "book" && !Book ? "compare" : from.mode);
  const modes: Mode[] = Book ? ["compare", "book", "convert"] : ["compare", "convert"];
  // one thing out of the price book is open: ‹ and the tab lead back to all of them
  const [within, setWithin] = useState<{ home: () => void } | null>(null);
  const onWithin = useCallback((home: (() => void) | null) => setWithin(home && { home }), []);
  // a price brought over from 换单位 goes on the shelf as the first thing
  const brought = useRef<Pack | null>(null);
  const pick = (to: Mode) => {
    if (to === mode) return within?.home();
    buzz(6);
    setMode(to);
    try {
      localStorage.setItem(MODE, to);
    } catch {
      /* fine */
    }
  };
  return (
    <div className="screen tool-page ui-category-tool shop" data-mode={mode} lang={lang === "zh" ? "zh-CN" : "en"}>
      <header className="shop-bar">
        {within && onBack ? (
          <button type="button" className="shop-back" aria-label={say(lang, "back")} onClick={within.home}>
            <ChevronLeft aria-hidden="true" />
            <Tick />
          </button>
        ) : onBack ? (
          <HallButton lang={lang} onClick={onBack} />
        ) : (
          <span className="shop-brand">changle.ca</span>
        )}
        <h1 className="ui-visually-hidden">{say(lang, "name")}</h1>
        <div className="shop-modes" role="group" aria-label={say(lang, "name")} style={{ "--n": modes.length, "--at": modes.indexOf(mode) } as CSSProperties}>
          {modes.map((m) => (
            <button key={m} type="button" aria-pressed={m === mode} onClick={() => pick(m)}>
              {say(lang, m)}
              <Tick />
            </button>
          ))}
        </div>
        <LangSwitch lang={lang} onSwitch={onLang} />
      </header>
      {mode === "compare" ? (
        <PackCompare lang={lang} cur={cur ?? from.cur} rates={fx?.rates ?? null} faces={faces} scan={scan} Past={Past} Share={Share} onDone={onDone} brought={brought} book={book} Namer={Namer} />
      ) : mode === "book" && Book && book ? (
        <Book lang={lang} cur={cur ?? from.cur} rates={fx?.rates ?? null} faces={faces} scan={scan} Share={Share} book={book} onWithin={onWithin} onDone={onPriced} />
      ) : (
        <Convert
          lang={lang}
          cur={cur}
          rates={fx?.rates ?? null}
          error={!!fx?.error}
          onRetry={fx?.refresh}
          onCompare={(p) => {
            brought.current = p;
            pick("compare");
          }}
        />
      )}
    </div>
  );
}
