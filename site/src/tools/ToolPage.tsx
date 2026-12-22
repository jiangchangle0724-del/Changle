import { lazy, Suspense, useEffect } from "react";
import { setLight } from "../lib/motion";
import { back, go, mark } from "../router";
import { useStore } from "../store";
import { GameHeader } from "../ui/GameHeader";
import "../ui/base.css";
import { Currency } from "./Currency";
import { useRates } from "./fx";
import { TOOLS, type ToolId } from "./ids";
import { WorldClock } from "./WorldClock";
// the tools' styles come with the page, not with the home page
import "../styles/tools.css";

// 哪个更划算 is a page of its own looks and a picture that moves: it comes by itself, when it is opened
export const loadPrice = () => import("./price/PricePage");
const PricePage = lazy(loadPrice);

/** ‹ goes back where you came from, or to the Tools tab when the page was opened from a link */
const leave = () => (mark()?.inSite ? back() : go({ kind: "home", tab: "tools" }, true));

/**
 * A tool on its page, opened from its card on the Tools tab (/tools/currency, /tools/clock,
 * /tools/price): the header names it, ‹ goes back, and the room takes a tool's amber light.
 */
export function ToolPage({ id }: { id: ToolId }) {
  const { lang, setLang } = useStore();
  useEffect(() => {
    const amber = getComputedStyle(document.documentElement).getPropertyValue("--type-tool").trim();
    if (amber) setLight(amber);
  }, []);
  if (id === "price")
    return (
      <Suspense fallback={null}>
        <PricePage onBack={leave} />
      </Suspense>
    );
  return (
    <div className="screen tool-page ui-category-tool">
      <GameHeader title={TOOLS[id]} lang={lang} onBack={leave} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      {id === "currency" ? <CurrencyTool /> : <WorldClock />}
    </div>
  );
}

// (the rates load only on the pages that use them)
function CurrencyTool() {
  return <Currency fx={useRates()} />;
}
