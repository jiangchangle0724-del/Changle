import { useEffect, useState } from "react";
import { Tick } from "../../lib/tick";
import { clean, NAME_LENGTH, onShelf } from "../../shared/priceBook";
import { Sheet } from "../../ui/Sheet";
import { unmet } from "./book";
import type { NamerProps } from "./noted";
import { say } from "./words";

/** What is being written down, or in which shop: a tap on a name, or one of one's own. */
export function NameSheet({ lang, open, what, items, onClose, onPick }: NamerProps) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (open) setName("");
  }, [open]);
  const thing = what !== "shop";
  // one more price of something is likelier than the first of something new
  const mine = what === "price" ? onShelf(items).sort((a, b) => b.t - a.t).slice(0, 12).map((i) => i.name) : [];
  const names = thing ? [...mine, ...unmet(items).map((c) => c[lang])].slice(0, 24) : [];
  const own = clean(name);
  return (
    <Sheet open={open} onClose={onClose} title={say(lang, thing ? "whatIsIt" : "whichShop")} lang={lang}>
      <div className="name-body">
        {thing && (
          <div className="name-chips" role="group" aria-label={say(lang, "whatIsIt")}>
            {names.map((n) => (
              <button key={n} type="button" onClick={() => onPick(n)}>
                {n}
                <Tick />
              </button>
            ))}
          </div>
        )}
        <form
          className="name-own"
          onSubmit={(e) => {
            e.preventDefault();
            if (own) onPick(own);
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_LENGTH * 2} placeholder={say(lang, thing ? "ownName" : "shopName")} aria-label={say(lang, thing ? "ownNameLabel" : "shopName")} autoComplete="off" enterKeyHint="done" />
          <button type="submit" disabled={!own}>
            {say(lang, "go")}
            <Tick />
          </button>
        </form>
      </div>
    </Sheet>
  );
}
