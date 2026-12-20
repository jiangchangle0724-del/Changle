/**
 * 哪个更划算 · Which is the better buy?, the 小红书 mini-tool build of the unit price tool's pack
 * comparison (Steve said yes on 2026-12-20; docs/briefs/muse.md). Built by xhs.vite.config.ts into one
 * classic script and one stylesheet: nothing is fetched and nothing is kept. No web fonts: library
 * builds inline them as base64, which the container asks us not to do, so the phone's own fonts show.
 */
import "../styles/tokens.css";
import "../styles/global.css";
import "../styles/components.css";
import "../styles/tools.css";
import "./price.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { keepInMemory } from "./memory";
import { CURRENCIES, type Code } from "../tools/money";
import { PackCompare } from "../tools/PackCompare";
import type { Kind } from "../tools/units";

// the comparison starts open, with two empty packs (PackCompare's own key)
keepInMemory({ "changle.price.compare": JSON.stringify({ open: true, packs: [] }) });

type Lang = "zh" | "en";
const phone = (navigator.language || "zh-CN").toLowerCase();
const START_LANG: Lang = phone.startsWith("en") ? "en" : "zh";
const START_CUR: Code = phone.startsWith("zh-tw")
  ? "TWD"
  : phone.startsWith("zh-hk")
    ? "HKD"
    : phone === "en-ca"
      ? "CAD"
      : phone.startsWith("en")
        ? "USD"
        : "CNY";

const KINDS: { id: Kind; zh: string; en: string }[] = [
  { id: "mass", zh: "重量", en: "Weight" },
  { id: "volume", zh: "容量", en: "Volume" },
  { id: "count", zh: "个数", en: "Count" },
];

function App() {
  const [lang, setLang] = useState<Lang>(START_LANG);
  const [kind, setKind] = useState<Kind>("mass");
  const [cur, setCur] = useState<Code>(START_CUR);
  const zh = lang === "zh";
  return (
    <div className="screen ui-category-tool xhs-price" lang={zh ? "zh-CN" : "en"}>
      <section className="tool" aria-labelledby="xhs-title">
        <header className="tool-head">
          <h1 id="xhs-title" className="tool-title">
            <span>{zh ? "哪个更划算" : "Which is the better buy?"}</span>
            <small>{zh ? "Which is the better buy?" : "哪个更划算"}</small>
          </h1>
          <button type="button" className="chip chip-sm xhs-lang" onClick={() => setLang(zh ? "en" : "zh")} aria-label={zh ? "Switch to English" : "切换到中文"}>
            {zh ? "EN" : "中文"}
          </button>
        </header>
        <p className="xhs-lead">
          {zh
            ? "货架上几种包装，填上价格和分量，马上知道哪个便宜、便宜多少。多件装也能算。"
            : "A few packs on the shelf: type each price and size to see which is cheaper and by how much. Multipacks too."}
        </p>
        <div className="xhs-row">
          <div className="seg seg-sm" role="group" aria-label={zh ? "按什么比" : "Compare by"}>
            {KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={k.id === kind} onClick={() => setKind(k.id)}>
                {zh ? k.zh : k.en}
              </button>
            ))}
          </div>
          <select className="price-cur" value={cur} onChange={(e) => setCur(e.target.value as Code)} aria-label={zh ? "货币" : "Currency"}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {zh ? c.zh : c.code}
              </option>
            ))}
          </select>
        </div>
        <PackCompare
          kind={kind}
          cur={cur}
          lang={lang}
          onRestore={(k, c) => {
            setKind(k);
            setCur(c);
          }}
        />
      </section>
      <p className="xhs-foot">{zh ? "changle.ca 出品 · 温哥华朋友局的小帮手" : "From changle.ca, little helpers for friends in Vancouver"}</p>
    </div>
  );
}

// iPhone Safari checks touch-action only near a click listener (AGENTS.md, Design)
document.documentElement.addEventListener("click", () => {});
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
