/**
 * What the Tools tab's cards say right now, from what this phone keeps: a hundred of your first currency
 * in your second, and the time (how cold it is, and who's asleep) in a city that isn't yours. A card whose
 * answer isn't in yet says what the tool does instead.
 */
import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { LOCAL_TZ, readCities, readNames } from "./clock/list";
import { tempKept } from "./clock/weather";
import { clockLine, doingText, wallAt } from "./clock/words";
import { cached, convert, CURRENCY_BY_CODE, DEFAULT_CODES, isCode, latest, type Code, type Rates } from "./fx";
import type { ToolId } from "./ids";
import { money } from "./notes/words";
import { CITY_BY_ID, offsetMin } from "./tz";

/** rates older than this are asked for again as the tab opens */
const OLD = 10 * 60_000;

function codes(): Code[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("changle.fx.codes") ?? "null");
    const list = Array.isArray(raw) ? raw.filter(isCode) : [];
    if (list.length > 1) return list;
  } catch {
    /* fine */
  }
  return DEFAULT_CODES;
}

export function useGlance(lang: Lang): Partial<Record<ToolId, string>> {
  const [now, setNow] = useState(() => Date.now());
  const [rates, setRates] = useState<Rates | null>(() => cached()?.rates ?? null);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 20_000);
    const ctl = new AbortController();
    const had = cached();
    if (!had || Date.now() - had.at > OLD) latest(ctl.signal).then((d) => !ctl.signal.aborted && setRates(d.rates), () => {});
    return () => {
      window.clearInterval(id);
      ctl.abort();
    };
  }, []);
  const zh = lang === "zh";
  const out: Partial<Record<ToolId, string>> = {};
  const [a, b] = codes();
  const v = rates ? convert(rates, 100, a, b) : NaN;
  if (Number.isFinite(v)) out.currency = zh ? `100 ${CURRENCY_BY_CODE[a].zh} = ${money(v, b)} ${CURRENCY_BY_CODE[b].zh}` : `100 ${a} = ${money(v, b)} ${b}`;
  // the one with a name of its own (爸妈家) first, then a city in China, then whichever comes first
  const names = readNames();
  const far = readCities().filter((id) => offsetMin(CITY_BY_ID[id].tz, now) !== offsetMin(LOCAL_TZ, now));
  const away = far.find((id) => names[id]) ?? far.find((id) => CITY_BY_ID[id].tz === "Asia/Shanghai") ?? far[0];
  if (away) {
    const w = wallAt(CITY_BY_ID[away].tz, now);
    const name = names[away] ?? CITY_BY_ID[away][lang];
    const doing = doingText(w.hour + w.minute / 60, lang);
    const said = [clockLine(w, lang), tempKept(away, now), doing].filter(Boolean);
    out.clock = zh ? `${name}现在 ${said.join("，")}` : `${name}: ${said.join(", ")}`;
  }
  return out;
}
