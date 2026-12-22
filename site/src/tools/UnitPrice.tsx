import { ChevronLeft } from "lucide-react";
import { useInsertionEffect, useRef, useState, type ComponentType } from "react";
import { LangSwitch } from "../ui/LangSwitch";
import type { FxState } from "./fx";
import { isCode, type Code } from "./money";
import { PackCompare, type PastProps, type Scan, type ShareProps } from "./PackCompare";
import { Convert } from "./price/Convert";
import { css, mix, tokenColor, type Face, type RGB } from "./price/jars";
import { buzz } from "./price/Keypad";
import { say, type Lang } from "./price/words";
import type { Pack } from "./units";
import "./price/price.css";

const MODE = "changle.price.mode";
type Mode = "compare" | "convert";

const kept = (): { mode: Mode; cur: Code } => {
  let mode: Mode = "compare";
  let cur: Code = "CAD";
  try {
    if (localStorage.getItem(MODE) === "convert") mode = "convert";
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
 * 哪个更划算 · Better Buy: two things on a shelf and which one to take (比一比, PackCompare.tsx), and one
 * price in every unit (换单位, price/Convert.tsx). It opens where it was last time. Nothing here asks the
 * network for anything: rates, reading a photo and sharing come in from the page (price/PricePage.tsx), so the
 * 小红书 build (src/xhs/price.tsx) goes without.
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
}) {
  useDaylight();
  const [from] = useState(kept);
  const [mode, setMode] = useState(from.mode);
  // a price brought over from 换单位 goes on the shelf as the first thing
  const brought = useRef<Pack | null>(null);
  const pick = (to: Mode) => {
    if (to !== mode) buzz(6);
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
        {onBack ? (
          <button type="button" className="shop-back" aria-label={say(lang, "back")} onClick={onBack}>
            <ChevronLeft aria-hidden="true" />
          </button>
        ) : (
          <span className="shop-brand">changle.ca</span>
        )}
        <h1 className="ui-visually-hidden">{say(lang, "name")}</h1>
        <div className="shop-modes" role="group" aria-label={say(lang, "name")} data-at={mode}>
          {(["compare", "convert"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={m === mode} onClick={() => pick(m)}>
              {say(lang, m)}
            </button>
          ))}
        </div>
        <LangSwitch lang={lang} onSwitch={onLang} />
      </header>
      {mode === "compare" ? (
        <PackCompare lang={lang} cur={cur ?? from.cur} rates={fx?.rates ?? null} faces={faces} scan={scan} Past={Past} Share={Share} onDone={onDone} brought={brought} />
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
