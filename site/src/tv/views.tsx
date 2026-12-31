import { lazy, Suspense, useMemo, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import { warmScene } from "../online/games/ahead";
import type { GameId, GameView } from "../shared/protocol";

/** What a game's big-screen view is given: the game as the room sees it, and whether this screen plays the show's sounds. */
export type TvViewProps<V extends GameView = GameView> = { v: V; sound: boolean };

/** (`ahead`: what its first scene needs besides its own files and the pictures in online/games/ahead.ts, as on the phones: screens.ts) */
type View<K extends GameId = GameId> = ComponentType<TvViewProps<Extract<GameView, { id: K }>>> & { ahead?: () => void };

/**
 * Every game's big-screen view: one component per game, in its own file next to the game. The TV
 * (changle.ca/tv) shows it, and so does a phone that only watches (full screen, to mirror to a
 * TV). A game that isn't here yet shows its phone screen on the TV instead (TvGame in TvApp).
 */
const FILES: { [K in GameId]?: () => Promise<{ default: View<K> }> } = {
  punchline: () => import("../party/punchline/TvPunch"),
  superlatives: () => import("../party/superlatives/TvSuper"),
  undercover: () => import("../online/games/TvUndercover"),
  passphrase: () => import("../online/games/TvPassphrase"),
  spill: () => import("../online/games/TvSpill"),
  shot: () => import("../online/games/TvShot"),
  saynext: () => import("../online/games/TvSayNext"),
  topoff: () => import("../online/games/TvTopOff"),
  crack: () => import("../online/games/TvCrack"),
  strike: () => import("../online/games/TvStrike"),
  tune: () => import("../party/tune/TvTune"),
  drama: () => import("../party/drama/TvDrama"),
  truth: () => import("../online/games/TvTruth"),
  wheel: () => import("../online/games/TvWheel"),
  dice: () => import("../online/games/TvDice"),
  rogue: () => import("../online/games/TvRogue"),
  king: () => import("../online/games/TvKing"),
  prompts: () => import("../online/games/TvPrompts"),
  postit: () => import("../party/postit/TvPostit"),
  freeze: () => import("../party/freeze/TvFreeze"),
  euchre: () => import("../party/euchre/TvEuchre"),
  draw: () => import("../online/games/TvDraw"),
  limbo: () => import("../party/limbo/TvLimbo"),
  lastcard: () => import("../party/lastcard/TvLastCard"),
  straightface: () => import("../party/straightface/TvStraightFace"),
};
const VIEWS = Object.fromEntries(Object.entries(FILES).map(([id, file]) => [id, lazy(file as () => Promise<{ default: View }>)])) as { [K in GameId]?: LazyExoticComponent<View> };

/** The file of the game at the front of the table, while the lobby is still up. */
export async function loadTvView(id: GameId) {
  const file = await FILES[id]?.();
  if (!file) return;
  warmScene(id);
  file.default.ahead?.();
}

export const hasTvView = (id: GameId | null | undefined): boolean => !!id && !!VIEWS[id];

/**
 * The games a phone that only watches shows as the big screen does: their own view, or, for the
 * three with big screens of their own (到此一游's, 藏在人群里's, the DJ booth's speaker), the way there.
 */
export const watchable = (id: GameId | null | undefined): boolean => hasTvView(id) || id === "trip" || id === "hide" || id === "dance" || id === "hangon" || id === "dj";

/** The game on the big screen: its own view (loaded when the game starts), never anyone's secrets. */
export function TvView({ v, sound, fallback = null }: { v: GameView; sound: boolean; fallback?: ReactNode }) {
  const shown = useMemo(() => publicView(v), [v]);
  const View = VIEWS[v.id] as LazyExoticComponent<ComponentType<TvViewProps>> | undefined;
  if (!View) return null;
  return (
    <Suspense fallback={fallback}>
      <View v={shown} sound={sound} />
    </Suspense>
  );
}

/**
 * What only one phone may know (its own word, card, pick or vote) is taken out before a view sees
 * it. A big screen's view never has any (its id has no seat), but a phone that only watches gets
 * the view drawn for its own seat, and someone who switched to watching halfway through a game
 * may still have a word or a card there. Nothing of it may reach the screen everyone looks at.
 */
export function publicView(v: GameView): GameView {
  switch (v.id) {
    case "undercover":
      return { ...v, myWord: null, isBlank: false, myVote: null };
    case "superlatives":
      return { ...v, myVote: null };
    case "drama":
      return { ...v, me: null, myVote: null };
    case "tune":
      return { ...v, mine: null };
    case "king":
      // who holds which number stays on each phone until its holder steps up for an order
      // (and nobody's secrets of the game he has borrowed for a turn)
      return { ...v, myToken: null, pulled: false, offer: null, ...(v.play?.v ? { play: { ...v.play, v: publicView(v.play.v) as NonNullable<typeof v.play.v> } } : {}) };
    case "prompts":
      return { ...v, mine: null };
    case "postit": {
      // a word still on a forehead never reaches the room's screen (its owner reads the TV too)
      const notes: Record<string, (typeof v.notes)[string]> = {};
      for (const pid of Object.keys(v.notes)) notes[pid] = v.phase === "end" || v.solved.includes(pid) ? v.notes[pid] : null;
      return { ...v, myTarget: null, notes };
    }
    case "euchre":
      // nobody's hand: only what's on the table
      return { ...v, hand: [], legal: [], mySeat: null };
    case "draw":
      // the word only at the round's end (the drawer's own phone has it before)
      return { ...v, word: v.phase === "result" ? v.word : null, pass: v.pass ? { ...v.pass, task: null } : v.pass };
    case "truth":
      // the card is everybody's (Steve, 2026-12-25); a whisper only once the coin has opened it
      return { ...v, prompt: v.kind === "secret" && v.coin !== "open" ? null : v.prompt };
    case "punchline":
      return { ...v, mine: [], match: v.match ? { ...v.match, mine: null, myVotes: [], canVote: false, maxVotes: 0 } : null };
    case "lastcard":
      // nobody's hand, not even the card just drawn: only how many each holds and what's face up
      return { ...v, hand: [], legal: [], drawn: null };
    case "passphrase":
      // who is behind the words stays with the two captains
      return { ...v, key: null };
    case "straightface":
      // nobody's part: not the judge's tag, not the honest one's meaning, not a bluffer's seeds
      return { ...v, me: null };
    default:
      return v;
  }
}
