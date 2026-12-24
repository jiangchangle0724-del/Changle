import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { setLight } from "../lib/motion";
import { back, go, mark } from "../router";
import { useStore } from "../store";
import { GameHeader } from "../ui/GameHeader";
import { Guide } from "../ui/Guide";
import "../ui/base.css";
import { TOOLS, type ToolId } from "./ids";
// the tools' styles come with the page, not with the home page
import "../styles/tools.css";
import "../styles/tools-day.css";

// each tool is a file of its own, fetched when the Tools tab has settled (lib/launch.ts, warmTools) or its page opens
export const loadTool = {
  clock: () => import("./WorldClock"),
  currency: () => import("./Currency"),
};
const Clock = lazy(() => loadTool.clock().then((m) => ({ default: m.WorldClock })));
const Money = lazy(() => loadTool.currency().then((m) => ({ default: m.Currency })));

// 哪个更划算 is a page of its own looks and a picture that moves: it comes by itself, when it is opened
export const loadPrice = () => import("./price/PricePage");
const PricePage = lazy(loadPrice);

/** ‹ goes back where you came from, or to the Tools tab when the page was opened from a link */
const leave = () => (mark()?.inSite ? back() : go({ kind: "home", tab: "tools" }, true));

/** The phone's own bar round the page: cream while 汇率 or 世界时间 is open (styles/day.css), night again after. */
const CREAM = "#fffaf1";

/** The page turns bright: everything on it, sheets included, reads its colors from styles/day.css. */
function useDay() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    root.dataset.page = "day";
    if (bar) bar.content = CREAM;
    return () => {
      delete root.dataset.page;
      if (bar) bar.content = getComputedStyle(root).getPropertyValue("--night").trim() || CREAM;
    };
  }, []);
}

/**
 * A tool on its page, opened from its card on the Tools tab (/tools/currency, /tools/clock,
 * /tools/price). `q` is what a link sent round carries.
 */
export function ToolPage({ id, q = "" }: { id: ToolId; q?: string }) {
  useEffect(() => {
    const amber = getComputedStyle(document.documentElement).getPropertyValue("--type-tool").trim();
    if (amber) setLight(amber);
  }, []);
  if (id === "price")
    return (
      <Suspense fallback={null}>
        <PricePage onBack={leave} />
        <Guide of={id} />
      </Suspense>
    );
  return <DayPage id={id} q={q} />;
}

/** 汇率 and 世界时间: the header names it, ‹ goes back. */
function DayPage({ id, q }: { id: "currency" | "clock"; q: string }) {
  const { lang, setLang } = useStore();
  useDay();
  return (
    <div className="screen tool-page day ui-category-tool">
      <GameHeader title={TOOLS[id]} lang={lang} onBack={leave} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      <Suspense fallback={<div className="day-wait" aria-busy="true" />}>
        {id === "currency" ? <Money q={q} /> : <Clock q={q} />}
        {/* (what people ask comes with the tool: there before it, it stood on the first screen and then jumped away from under a finger) */}
        <Guide of={id} />
      </Suspense>
    </div>
  );
}
