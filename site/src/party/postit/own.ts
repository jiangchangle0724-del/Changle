import { useCallback, useState } from "react";
import type { HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import type { PaperColor } from "./art";

/*
 * 自己写一本: decks people write themselves, one to a word, kept on this phone. One can be sent to a
 * friend as a link: the words travel after the link's #, which browsers never send to a server.
 */

export type OwnDeck = {
  id: string;
  name: string;
  /** a word is what was written, or both languages as 中文=English */
  words: string[];
  /** the ones nobody here has read yet: a friend sent them. They lie face down until somebody turns them */
  shut?: string[];
};

/** `least`: fewer than that is no game (the pad shows three sheets at a time) */
export const OWN = { decks: 12, words: 120, chars: 24, name: 12, least: 6 };
const KEY = "changle.postit.own";
const COLORS: PaperColor[] = ["lime", "pink", "aqua", "lilac", "peach", "lemon"];

const cut = (s: string, n: number) => [...s].slice(0, n).join("").trim();
/** a list's own numbers and dashes: "1. ", "2、", "- " (but not the 3. of 3.14) */
const MARK = /^\s*(?:[(（]?\d{1,3}[.、)）]\s*(?=\D)|[-*•·●]\s+)/;
/** Nothing that can't be seen, and one space at a time. */
const tidy = (s: string) =>
  s
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const HAN = /[㐀-鿿]/;
/** What a pad is called: as much as its cover takes, and no word of English cut in two if it can be helped. */
export const nameOf = (s: string) => {
  const t = tidy(s);
  if (HAN.test(t)) return cut(t, OWN.name);
  const most = OWN.name + 8;
  const at = [...t].length > most ? t.slice(0, most + 1).lastIndexOf(" ") : -1;
  return at > 3 ? t.slice(0, at) : cut(t, most);
};
/** 中文=English, either way round: one word in both languages. (1+1=2 is just a word.) */
const two = (w: string): T | null => {
  const m = /^([^=＝]+)[=＝]([^=＝]+)$/.exec(w);
  if (!m || HAN.test(m[1]) === HAN.test(m[2])) return null;
  const [a, b] = [m[1].trim(), m[2].trim()];
  return HAN.test(a) ? { zh: a, en: b } : { zh: b, en: a };
};
/** A word as a note says it. */
export const said = (w: string): T => two(w) ?? { zh: w, en: w };
/** what makes two the same word: neither spaces nor capitals */
export const same = (w: string) => said(w).zh.toLowerCase().replace(/\s/g, "");
/** one word, tidied, and no longer than a note takes */
const word = (p: string) => {
  const t = two(tidy(p));
  return t ? `${cut(t.zh, OWN.chars)}=${cut(t.en, OWN.chars + 12)}` : cut(tidy(p), OWN.chars);
};

/**
 * What somebody typed or pasted, as words: one a line, or with commas between. Chinese names in a row
 * with only spaces between them (three or more) are a list too; "New York" is not.
 */
export function wordsIn(text: string, have: readonly string[] = []): string[] {
  const seen = new Set(have.map(same));
  const out: string[] = [];
  for (const line of text.split(/[\n\r\v\f\u2028\u2029]+/)) {
    // (a list's own numbers first: in "2、奶茶店" the comma belongs to the number)
    for (const bit of line.replace(MARK, "").split(/[\t,，、;；|｜]+/)) {
      const row = bit.trim().split(/[ \u3000]+/);
      for (const p of row.length > 2 && row.every((x) => HAN.test(x)) ? row : [bit]) {
        const w = word(p);
        if (!w || seen.has(same(w))) continue;
        seen.add(same(w));
        out.push(w);
      }
    }
  }
  return out;
}

const good = (d: unknown): OwnDeck | null => {
  const o = d as Partial<OwnDeck> | null;
  if (!o || typeof o.id !== "string" || !/^own-[a-z]+-[a-z0-9]{4,12}$/.test(o.id) || !Array.isArray(o.words)) return null;
  const words = wordsIn(o.words.filter((w) => typeof w === "string").join("\n")).slice(0, OWN.words);
  const shut = Array.isArray(o.shut) ? words.filter((w) => o.shut!.includes(w)) : [];
  return { id: o.id, name: typeof o.name === "string" ? nameOf(o.name) : "", words, ...(shut.length ? { shut } : {}) };
};

export function readOwn(): OwnDeck[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return (Array.isArray(all) ? all : []).map(good).filter((d): d is OwnDeck => !!d && (d.words.length > 0 || !!d.name)).slice(0, OWN.decks);
  } catch {
    return [];
  }
}
function writeOwn(all: OwnDeck[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    // private browsing, or full: they last as long as the page
    return false;
  }
}

/** A pad with nothing on it yet, in a colour the others aren't. */
export function blank(all: readonly OwnDeck[]): OwnDeck {
  const used = all.map((d) => d.id.split("-")[1]);
  const color = [...COLORS].sort((a, b) => used.filter((c) => c === a).length - used.filter((c) => c === b).length)[0];
  return { id: `own-${color}-${Math.random().toString(36).slice(2, 10).padEnd(6, "0")}`, name: "", words: [] };
}

/** As the shelf and the pad know a deck. */
export const asDeck = (d: OwnDeck): HeadsDeck => ({
  id: d.id,
  group: "own",
  name: d.name ? { zh: d.name, en: d.name } : { zh: "我们的词", en: "Our words" },
  words: d.words.map(said),
});
/** A deck with these words on it and no others; what is no longer there can't lie face down. */
export const withWords = (d: OwnDeck, words: string[], shut: readonly string[] = d.shut ?? []): OwnDeck => {
  const left = words.filter((w) => shut.includes(w));
  return { id: d.id, name: d.name, words, ...(left.length ? { shut: left } : {}) };
};
/** What the table has read, whoever wrote it, is face up from now on. */
export const read = (d: OwnDeck, seen: readonly string[]): OwnDeck => {
  const known = new Set(seen.map(same));
  return withWords(d, d.words, (d.shut ?? []).filter((w) => !known.has(same(w))));
};

/** The blank pad at the end of the shelf: a tap on it starts a new one. */
export const NEW: HeadsDeck = { id: "own-new", group: "own", name: { zh: "自己写一本", en: "Write your own" }, words: [] };

/** The decks written on this phone. */
export function useOwn() {
  const [decks, setDecks] = useState(readOwn);
  /** a deck as it is now: new ones go at the end, one with nothing left in it goes */
  const put = useCallback((d: OwnDeck) => {
    setDecks((all) => {
      const at = all.findIndex((x) => x.id === d.id);
      const empty = !d.words.length && !d.name;
      const next = empty ? all.filter((x) => x.id !== d.id) : at >= 0 ? all.map((x) => (x.id === d.id ? d : x)) : all.length < OWN.decks ? [...all, d] : all;
      writeOwn(next);
      return next;
    });
  }, []);
  return { decks, put };
}

/* ---- to a friend ---- */

const b64 = (bytes: Uint8Array) => {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/**
 * A deck as letters for a link: two bytes to a character (w) or as many as it takes (u), the shorter; how
 * many words, so a link cut short on its way is found out; and the words.
 */
export function packDeck(d: Pick<OwnDeck, "name" | "words">): string {
  const text = [d.name, ...d.words].join("\n");
  const many = d.words.length.toString(36).padStart(2, "0");
  const u = new TextEncoder().encode(text);
  if (u.length <= text.length * 2) return "u" + many + b64(u);
  const w = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    w[i * 2] = text.charCodeAt(i) & 255;
    w[i * 2 + 1] = text.charCodeAt(i) >> 8;
  }
  return "w" + many + b64(w);
}

/** What came in a link, or null if it is no deck. Nothing in it is trusted: it is read as if it had been typed. */
export function unpackDeck(code: string): { name: string; words: string[] } | null {
  if (code.length > 24000 || !/^[uw][0-9a-z]{2}[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const bytes = unb64(code.slice(3));
    const text = new TextDecoder(code[0] === "w" ? "utf-16le" : "utf-8").decode(bytes);
    const at = text.indexOf("\n");
    if (at < 0) return null;
    const words = wordsIn(text.slice(at + 1));
    if (!words.length || words.length !== parseInt(code.slice(1, 3), 36)) return null;
    return { name: nameOf(text.slice(0, at)), words: words.slice(0, OWN.words) };
  } catch {
    return null;
  }
}

export const linkTo = (d: OwnDeck) => `${location.origin}/g/post-it/play#pad=${packDeck(d)}`;
export type Gift = { name: string; words: string[] } | "broken";
/** The deck a link brought, if this page was opened by one ("broken": some of the link got lost on the way). */
export const giftIn = (hash: string): Gift | null => {
  const m = /^#pad=(.*)$/.exec(hash);
  return m ? (unpackDeck(m[1]) ?? "broken") : null;
};
/** One of ours already? (the same words, whatever they are called) */
export const hasIt = (all: readonly OwnDeck[], gift: { words: string[] }) => all.find((d) => d.words.length === gift.words.length && d.words.every((w) => gift.words.includes(w)));
