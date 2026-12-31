import { useEffect, useState } from "react";
import { dataUrl } from "../../../online/config";
import type { PassPage } from "../../../shared/drawPass";

export type Told = { owner: string; pages: PassPage[] };

/** Every book of this round from cover to cover, once they have all been told: the table keeps them, and a phone asks for them once. */
export function useBooks(code: string, round: number): Told[] | null {
  const [books, setBooks] = useState<Told[] | null>(null);
  useEffect(() => {
    let gone = false;
    let timer = 0;
    const ask = (again: number) => {
      fetch(dataUrl(code), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`books ${r.status}`))))
        .then((d: { round?: number; books?: Told[] } | null) => {
          if (gone) return;
          if (d?.round === round && Array.isArray(d.books)) setBooks(d.books);
          else if (again) timer = window.setTimeout(() => ask(again - 1), 900);
        })
        .catch(() => {
          if (!gone && again) timer = window.setTimeout(() => ask(again - 1), 1800);
        });
    };
    setBooks(null);
    ask(4);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [code, round]);
  return books;
}
