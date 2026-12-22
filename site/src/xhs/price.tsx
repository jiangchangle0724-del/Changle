/**
 * 哪个更划算 · Better Buy, the 小红书 mini-tool build of the tool at /tools/price (Steve said yes on
 * 2026-12-20; docs/briefs/muse.md). Built by xhs.vite.config.ts into one classic script, one stylesheet and
 * the dumpling's pictures: nothing is fetched and nothing is kept, so there are no exchange rates, no photos
 * read and no list of what was compared before. No web fonts: library builds inline them as base64, which the
 * container asks us not to do, so the phone's own fonts show.
 */
import "../styles/tokens.css";
import "../styles/global.css";
import "../styles/components.css";
import "../ui/base.css";
import "./price.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { keepInMemory } from "./memory";
import type { Code } from "../tools/money";
import type { Face } from "../tools/price/jars";
import type { Lang } from "../tools/price/words";
import { UnitPrice } from "../tools/UnitPrice";
import blink from "../../public/art/v1/mascot/blink.webp?no-inline";
import cheer from "../../public/art/v1/mascot/cheer.webp?no-inline";
import dizzy from "../../public/art/v1/mascot/dizzy.webp?no-inline";
import idle from "../../public/art/v1/mascot/idle.webp?no-inline";
import left from "../../public/art/v1/mascot/left.webp?no-inline";
import right from "../../public/art/v1/mascot/right.webp?no-inline";
import wave from "../../public/art/v1/mascot/wave.webp?no-inline";
import wow from "../../public/art/v1/mascot/wow.webp?no-inline";

keepInMemory();

const phone = (navigator.language || "zh-CN").toLowerCase();
const START_LANG: Lang = phone.startsWith("en") ? "en" : "zh";
const START_CUR: Code = phone.startsWith("zh-tw") ? "TWD" : phone.startsWith("zh-hk") ? "HKD" : phone === "en-ca" ? "CAD" : phone.startsWith("en") ? "USD" : "CNY";
const FACES: Partial<Record<Face, string>> = { blink, cheer, dizzy, idle, left, right, wave, wow };

function App() {
  const [lang, setLang] = useState<Lang>(START_LANG);
  return (
    <main className="app">
      <UnitPrice lang={lang} onLang={() => setLang(lang === "zh" ? "en" : "zh")} cur={START_CUR} faces={FACES} />
    </main>
  );
}

// iPhone Safari checks touch-action only near a click listener (AGENTS.md, Design)
document.documentElement.addEventListener("click", () => {});
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
