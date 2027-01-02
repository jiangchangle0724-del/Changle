import { useEffect, useRef } from "react";
import type { Lang } from "../i18n";
import { otherHalves } from "../lib/tongues";
import { ownLang, type OwnCard } from "./truthRules";

/**
 * The table's own cards on one phone: one written in the other language than the phone's is put into this one too
 * (lib/tongues.ts), for whoever reads it here. It is asked for once, and kept with the card (`keep`).
 */
export function useOtherHalves(cards: OwnCard[], lang: Lang, names: readonly string[], keep: (cards: OwnCard[]) => void) {
  const now = useRef({ cards, names, keep });
  now.current = { cards, names, keep };
  const asking = useRef(new Set<string>());
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  useEffect(() => {
    const want = cards.flatMap((c) => {
      const wrote = ownLang(c, now.current.names);
      return c.too === undefined && wrote && wrote !== lang && !asking.current.has(c.id) ? [{ ...c, lang: wrote }] : [];
    });
    if (!want.length) return;
    for (const c of want) asking.current.add(c.id);
    void otherHalves(
      want.map((c) => ({ kind: c.k, text: c.text })),
      now.current.names,
    ).then((got) => {
      const has = new Map(want.flatMap((c, i) => (got[i] === null ? [] : [[c.id, { lang: c.lang, too: got[i]! }] as const])));
      // (what couldn't be had is asked for another time)
      for (const c of want) asking.current.delete(c.id);
      if (has.size && here.current) now.current.keep(now.current.cards.map((c) => ({ ...c, ...has.get(c.id) })));
    });
  }, [cards, lang]);
}
