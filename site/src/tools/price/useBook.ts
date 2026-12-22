import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../../account/AccountContext";
import { api } from "../../lib/api";
import { mergeBooks, readBook, type Item } from "../../shared/priceBook";
import { inWords } from "./book";
import type { PriceBook } from "./noted";
import type { Lang } from "./words";

const KEY = "changle.price.book";
/** Where the book is: on this phone and nowhere else (signed out), or on the account too. */
export type Kept = "phone" | "loading" | "account" | "saving" | "failed";
/** The book as its page has it: and where it is kept, and how to have it kept. */
export type KeptBook = PriceBook & { kept: Kept; signIn: () => void };

/** The phone's copy, and whose account it belongs to, once it has been on one. */
type Copy = { of: string | null; items: Item[] };
function readCopy(): Copy {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as { of?: unknown; items?: unknown } | null;
    return { of: typeof x?.of === "string" ? x.of : null, items: readBook(x?.items) };
  } catch {
    return { of: null, items: [] };
  }
}
function writeCopy(c: Copy) {
  try {
    if (c.items.length || c.of) localStorage.setItem(KEY, JSON.stringify(c));
    else localStorage.removeItem(KEY);
  } catch {
    /* fine */
  }
}
/** A request that outlives its page can't be longer than this (the browser's own limit is 64 KB). */
const LAST_WORD = 60_000;

/**
 * The price book: on the phone, and for whoever is signed in on the account as well, where every phone's copy
 * comes together (shared/priceBook.ts mergeBooks, on both ends). Opening the tool fetches the account's; a change
 * goes up a moment after the last one, one still waiting as the page closes goes with it, and one that failed
 * goes with the next change or when the phone is online again. `items` has its names in the page's language.
 */
export function useBook(lang: Lang): KeptBook {
  const { status, me, openSignIn } = useAccount();
  const [first] = useState(readCopy);
  const [items, setItems] = useState(first.items);
  const now = useRef(items);
  const of = useRef(first.of);
  /** the account's book as text, once it is known; and the last text it was sent */
  const [theirs, setTheirs] = useState<string | null>(null);
  const sent = useRef("");
  const [state, setState] = useState<"ok" | "saving" | "failed">("ok");
  const who = status === "in" && me ? me.id : null;

  const put = useCallback((next: Item[]) => {
    now.current = next;
    writeCopy({ of: of.current, items: next });
    setItems(next);
  }, []);
  const change = useCallback(
    (how: (b: Item[]) => Item[]) => {
      const next = how(now.current);
      if (next !== now.current) put(next);
    },
    [put],
  );

  // the tool open twice on one phone: what one writes down is in the other too
  useEffect(() => {
    const other = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const copy = readCopy();
      const both = copy.of === of.current ? mergeBooks(now.current, copy.items) : now.current;
      if (JSON.stringify(both) !== JSON.stringify(now.current)) put(both);
    };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, [put]);

  useEffect(() => {
    setTheirs(null);
    sent.current = "";
    if (!who) return;
    let gone = false;
    // what another account left on this phone is on that account, and stays there
    if (of.current && of.current !== who) now.current = [];
    of.current = who;
    put(now.current);
    const ask = () =>
      api<{ book: unknown }>("/me/prices").then(
        (r) => {
          if (gone) return;
          window.removeEventListener("online", ask);
          const book = readBook(r.book);
          put(mergeBooks(now.current, book));
          setTheirs(JSON.stringify(book));
          setState("ok");
        },
        () => !gone && setState("failed"),
      );
    void ask();
    window.addEventListener("online", ask);
    return () => {
      gone = true;
      window.removeEventListener("online", ask);
    };
  }, [who, put]);

  const save = useCallback(
    async (last = false) => {
      const text = JSON.stringify(now.current);
      if (last && text.length > LAST_WORD) return;
      try {
        const r = await api<{ book: unknown }>("/me/prices", { method: "PUT", body: { book: now.current }, keepalive: last });
        const book = readBook(r.book);
        sent.current = text;
        // (another phone's prices came back with it)
        const both = mergeBooks(now.current, book);
        if (JSON.stringify(both) !== JSON.stringify(now.current)) put(both);
        setTheirs(JSON.stringify(book));
        setState("ok");
      } catch {
        setState("failed");
      }
    },
    [put],
  );
  const text = JSON.stringify(items);
  const waiting = who !== null && theirs !== null && text !== theirs && text !== sent.current;
  useEffect(() => {
    if (!waiting) return;
    const again = () => void save();
    const t = window.setTimeout(again, 1200);
    window.addEventListener("online", again);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("online", again);
    };
  }, [waiting, text, save]);
  // one still waiting as the page closes, or as the phone goes back in a pocket
  const late = useRef(waiting);
  late.current = waiting;
  useEffect(() => {
    const go = () => {
      if (late.current) void save(true);
    };
    const hide = () => document.visibilityState === "hidden" && go();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", go);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", go);
      go();
    };
  }, [save]);

  const kept: Kept = !who ? (status === "loading" ? "loading" : "phone") : state === "failed" ? "failed" : theirs === null ? "loading" : waiting ? "saving" : "account";
  return { items: useMemo(() => inWords(items, lang), [items, lang]), change, kept, signIn: () => openSignIn() };
}
