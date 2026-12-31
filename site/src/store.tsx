import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { penaltyIn } from "./games/penalties";
import { UI, bare, fill, langIn, t, type Lang, type T, type UIKey } from "./i18n";
import { dressed, numbered, toCount, type Person } from "./lib/crowd";
import { keepHues } from "./lib/people";

export type Player = Person;

type Settings = {
  lang: Lang;
  sound: boolean;
  music: boolean;
  family: boolean;
  customPenalty: string;
  players: Player[];
};

const KEY = "lazysusan.settings.v1";

/**
 * A first visit opens in the phone's own language, the first one in its list (Steve's call,
 * 2026-11-02): Chinese if that is Chinese, English otherwise. 到此一游, 随便 and 一起跳 decide
 * the same way. After that, the reader's own choice (中 / EN) is kept.
 */
function phoneLang(): Lang {
  try {
    const first = navigator.languages?.[0] ?? navigator.language;
    return first ? (/^zh\b/i.test(first) ? "zh" : "en") : "zh";
  } catch {
    return "zh";
  }
}

/** The language of an address that has one in front (/en/g/undercover). It wins over the reader's own for as long as this page is open. */
const asked = () => (typeof location === "undefined" ? undefined : langIn(location.pathname));
/** Somebody who has been here before: what they read then stays theirs for the next visit, until they choose. */
let theirs: Lang | undefined;

function load(): Settings {
  const fallback: Settings = { lang: asked() ?? phoneLang(), sound: true, music: false, family: false, customPenalty: "", players: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const own = parsed.lang === "en" || parsed.lang === "zh" ? parsed.lang : undefined;
    if (asked()) theirs = own;
    return {
      lang: asked() ?? own ?? fallback.lang,
      sound: parsed.sound !== false,
      music: parsed.music === true,
      family: parsed.family === true,
      customPenalty: typeof parsed.customPenalty === "string" ? parsed.customPenalty : "",
      players: Array.isArray(parsed.players) ? dressed(parsed.players.filter((p) => p && typeof p.name === "string")) : [],
    };
  } catch {
    return fallback;
  }
}

function save(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(theirs ? { ...s, lang: theirs } : s));
  } catch {
    /* storage can be unavailable in private windows; the night goes on */
  }
}

type Store = Settings & {
  /** at a table whose big screen has the sound (online/SoundElsewhere.tsx): then `sound` is off, and this is the phone's own switch, as ever */
  ownSound: boolean;
  tvSound: boolean;
  setLang: (l: Lang) => void;
  setSound: (on: boolean) => void;
  setMusic: (on: boolean) => void;
  setFamily: (on: boolean) => void;
  setCustomPenalty: (s: string) => void;
  /** this many people: numbered seats come and go at the end, named ones stay as long as they can (lib/crowd.ts); `guess`: who was shown before anyone was counted */
  setCount: (n: number, guess?: Person[]) => void;
  /** the list after a change (lib/roster.ts) */
  setPlayers: (change: (people: Player[], lang: Lang) => Player[]) => void;
  /** Keep the names already there and add numbered seats until there are `n` (马上开始). */
  fillSeats: (n: number) => void;
  clearPlayers: () => void;
  /** Numbered seats are called by their place, in the language on now. For the home page: a game under way keeps people by name. */
  nameSeats: () => void;
  /** two people change places (games that go round the table: 流氓十三张) */
  swapPlayers: (a: string, b: string) => void;
  /** Translate a UI key with optional variables. */
  ui: (key: UIKey, vars?: Record<string, string | number>) => string;
  /** Translate a bilingual string. */
  tr: (s: T) => string;
};

export const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Settings>(load);

  useEffect(() => {
    save(state);
    const zh = state.lang === "zh";
    document.documentElement.lang = zh ? "zh-CN" : "en";
    // (switched on a page whose address names the other language: that comes off)
    if (asked() && asked() !== state.lang) history.replaceState(history.state, "", bare(location.pathname) + location.search);
    // (what it is called on a home screen: public/manifest*.webmanifest, and an iPhone reads the meta)
    document.querySelector('link[rel="manifest"]')?.setAttribute("href", `/manifest${zh ? "" : "-en"}.webmanifest`);
    document.querySelector('meta[name$="app-title"]')?.setAttribute("content", zh ? "开席" : "Lazy Susan");
  }, [state]);

  // everyone's color goes with them, in every game that asks for it by their place (lib/people.ts)
  keepHues(state.players.map((p) => p.c ?? 0));

  const ui = useCallback(
    (key: UIKey, vars?: Record<string, string | number>) => {
      const s = t(state.lang, UI[key]);
      return vars ? fill(s, vars) : s;
    },
    [state.lang],
  );
  const tr = useCallback((s: T) => t(state.lang, s), [state.lang]);

  const value = useMemo<Store>(
    () => ({
      ...state,
      ownSound: state.sound,
      tvSound: false,
      setLang: (lang) => {
        theirs = undefined;
        setState((s) => ({ ...s, lang, customPenalty: penaltyIn(lang, s.customPenalty) }));
      },
      setSound: (sound) => setState((s) => ({ ...s, sound })),
      setMusic: (music) => setState((s) => ({ ...s, music })),
      setFamily: (family) => setState((s) => ({ ...s, family })),
      setCustomPenalty: (customPenalty) => setState((s) => ({ ...s, customPenalty })),
      setCount: (n, guess = []) => setState((s) => ({ ...s, players: toCount(s.players.length ? s.players : guess, n, s.lang) })),
      setPlayers: (change) => setState((s) => ({ ...s, players: change(s.players, s.lang) })),
      // (numbers after the people already at the table: two names, then 3号 and 4号)
      fillSeats: (n) => setState((s) => (s.players.length >= Math.min(15, n) ? s : { ...s, players: toCount(s.players, n, s.lang) })),
      clearPlayers: () => setState((s) => ({ ...s, players: [] })),
      nameSeats: () =>
        setState((s) => {
          const players = dressed(numbered(s.players, s.lang));
          return players === s.players ? s : { ...s, players };
        }),
      swapPlayers: (a, b) =>
        setState((s) => {
          const [i, j] = [s.players.findIndex((p) => p.id === a), s.players.findIndex((p) => p.id === b)];
          if (i < 0 || j < 0 || i === j) return s;
          const players = [...s.players];
          [players[i], players[j]] = [players[j], players[i]];
          return { ...s, players };
        }),
      ui,
      tr,
    }),
    [state, ui, tr],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  return ctx;
}

/** Everything inside goes by these names instead of the table's (国王游戏: numbers are for its slips, so nobody can be called 3号 there). */
export function PlayersAs({ players, children }: { players: Player[]; children: ReactNode }) {
  const store = useStore();
  const value = useMemo(() => ({ ...store, players }), [store, players]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Online: the table's penalty, which the host sets for every phone at the table ("" is drinking). */
const TablePenaltyContext = createContext<string | null>(null);

export function TablePenalty({ value, children }: { value: string; children: ReactNode }) {
  return <TablePenaltyContext.Provider value={value}>{children}</TablePenaltyContext.Provider>;
}

/**
 * The penalty every game ends on: this phone's own setting, or online the table's. With a custom
 * penalty no line may tell anyone to drink, so `line` picks the words that fit: the drinking line
 * by default, the other one when the host has set their own penalty.
 */
export function usePenaltyText() {
  const { customPenalty, family, ui, lang } = useStore();
  const table = useContext(TablePenaltyContext);
  // Derive the family default in the current language. Only the player's own words are saved.
  const text = (table ?? customPenalty).trim() || (family ? ui("familyPenalty") : "");
  const isCustom = !!text;
  return useMemo(
    () => ({
      sip: isCustom ? text : ui("sip"),
      full: isCustom ? text : ui("finish"),
      isCustom,
      /** the custom penalty itself, "" when it's drinking */
      text,
      line: (drink: T, custom: T) => t(lang, isCustom ? custom : drink),
    }),
    [isCustom, text, ui, lang],
  );
}
