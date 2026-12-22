import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { penaltyIn } from "./games/penalties";
import { UI, fill, t, type Lang, type T, type UIKey } from "./i18n";
import { seatNumber } from "./lib/people";

export type Player = { id: string; name: string };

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

function load(): Settings {
  const fallback: Settings = { lang: phoneLang(), sound: true, music: false, family: false, customPenalty: "", players: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      lang: parsed.lang === "en" || parsed.lang === "zh" ? parsed.lang : fallback.lang,
      sound: parsed.sound !== false,
      music: parsed.music === true,
      family: parsed.family === true,
      customPenalty: typeof parsed.customPenalty === "string" ? parsed.customPenalty : "",
      players: Array.isArray(parsed.players) ? parsed.players.filter((p) => p && typeof p.name === "string") : [],
    };
  } catch {
    return fallback;
  }
}

function save(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage can be unavailable in private windows; the night goes on */
  }
}

/** The same people, with the numbered seats (3号, Seat 3) called what this language calls them. The same list when nothing changes. */
export function seatsIn(lang: Lang, players: Player[]): Player[] {
  const said = players.map((p) => {
    const n = seatNumber(p.name);
    const name = n && fill(t(lang, UI.seatN), { n });
    return name && name !== p.name ? { ...p, name } : p;
  });
  return said.some((p, i) => p !== players[i]) ? said : players;
}

type Store = Settings & {
  setLang: (l: Lang) => void;
  setSound: (on: boolean) => void;
  setMusic: (on: boolean) => void;
  setFamily: (on: boolean) => void;
  setCustomPenalty: (s: string) => void;
  addPlayer: (name: string) => void;
  removePlayer: (id: string) => void;
  renamePlayer: (id: string, name: string) => void;
  setQuickSeats: (n: number) => void;
  /** Keep the names already there and add numbered seats until there are `n` (马上开始). */
  fillSeats: (n: number) => void;
  clearPlayers: () => void;
  /** Numbered seats take the names they have in the language on now. For the home page: a game under way keeps people by name. */
  nameSeats: () => void;
  /** two people change places (games that go round the table: 流氓十三张) */
  swapPlayers: (a: string, b: string) => void;
  /** Translate a UI key with optional variables. */
  ui: (key: UIKey, vars?: Record<string, string | number>) => string;
  /** Translate a bilingual string. */
  tr: (s: T) => string;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Settings>(load);

  useEffect(() => {
    save(state);
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  }, [state]);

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
      setLang: (lang) => setState((s) => ({ ...s, lang, customPenalty: penaltyIn(lang, s.customPenalty) })),
      setSound: (sound) => setState((s) => ({ ...s, sound })),
      setMusic: (music) => setState((s) => ({ ...s, music })),
      setFamily: (family) => setState((s) => ({ ...s, family })),
      setCustomPenalty: (customPenalty) => setState((s) => ({ ...s, customPenalty })),
      addPlayer: (name) =>
        setState((s) => {
          const trimmed = name.trim();
          if (!trimmed || s.players.length >= 15) return s;
          return { ...s, players: [...s.players, { id: Math.random().toString(36).slice(2, 9), name: trimmed }] };
        }),
      removePlayer: (id) => setState((s) => ({ ...s, players: s.players.filter((p) => p.id !== id) })),
      renamePlayer: (id, name) =>
        setState((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, name } : p)) })),
      setQuickSeats: (n) =>
        setState((s) => ({
          ...s,
          players: Array.from({ length: Math.min(15, Math.max(2, n)) }, (_, i) => ({
            id: `seat-${i + 1}`,
            name: fill(t(s.lang, UI.seatN), { n: i + 1 }),
          })),
        })),
      fillSeats: (n) =>
        setState((s) => {
          const want = Math.min(15, n);
          if (s.players.length >= want) return s;
          // numbers after the people already at the table: two names, then 3号 and 4号
          const added = Array.from({ length: want - s.players.length }, (_, i) => ({
            id: Math.random().toString(36).slice(2, 9),
            name: fill(t(s.lang, UI.seatN), { n: s.players.length + i + 1 }),
          }));
          return { ...s, players: [...s.players, ...added] };
        }),
      clearPlayers: () => setState((s) => ({ ...s, players: [] })),
      nameSeats: () =>
        setState((s) => {
          const players = seatsIn(s.lang, s.players);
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
