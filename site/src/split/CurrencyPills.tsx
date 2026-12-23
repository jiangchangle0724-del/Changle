/**
 * The currencies to pick from, as pills: the ones at hand first (what the ledger settles in, what it was paid in
 * before), then the site's eleven, and those of the places people go behind 更多 (currencies.ts).
 */
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { CURRENCIES } from "../tools/money";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { TRIP_CURRENCIES } from "./currencies";
import { currencyName } from "./format";
import { say } from "./words";

export function CurrencyPills({ first = [], value, onPick, lang, label }: { first?: string[]; value: string; onPick: (currency: string) => void; lang: Lang; label: string }) {
  const [all, setAll] = useState(false);
  const near = [...new Set([...first, ...CURRENCIES.map((c) => c.code as string)])];
  const others = Object.keys(TRIP_CURRENCIES).filter((c) => !near.includes(c));
  const pills = useRef<HTMLDivElement>(null);
  // (更多 has gone from under whoever pressed it with a keyboard: the first of what it brought is next)
  useEffect(() => {
    if (all) pills.current?.querySelectorAll<HTMLButtonElement>(".ui-pill")[near.length]?.focus({ preventScroll: true });
  }, [all]);
  return (
    <div ref={pills} className="split-pills" role="group" aria-label={label}>
      {[...near, ...(all ? others : [])].map((code) => (
        // the light is on the one that is chosen, and only there
        <Pill key={code} kind="toggle" tone={value === code ? "tool" : "neutral"} selected={value === code} onToggle={() => onPick(code)}>
          {lang === "zh" ? currencyName(code, lang) : code}
        </Pill>
      ))}
      {!all && (
        <Button tone="quiet" size="sm" onClick={() => setAll(true)}>
          {say(lang, "moreCurrencies")}
        </Button>
      )}
    </div>
  );
}
