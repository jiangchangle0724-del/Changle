import { ART } from "../../lib/art";
import type { ESuit } from "../../shared/protocol";

/*
 * 尤克牌's pictures (scripts/art/euchre.py): the table, the four computer players in eight moods from the
 * front and from the side, the court cards, the aces' suits, the coins. A redrawn one goes in a new folder
 * (phones keep a picture for a year), and this line says which.
 */
export const EUCHRE_ART = `${ART}/euchre`;

export type BotId = "mochi" | "sesame" | "mango" | "taro";
export type Mood = "idle" | "blink" | "think" | "call" | "happy" | "sad" | "wow" | "smug";
export type Facing = "front" | "side";
export const MOODS: Mood[] = ["idle", "blink", "think", "call", "happy", "sad", "wow", "smug"];

export const tablePic = `${EUCHRE_ART}/table.webp`;
export const botPic = (id: BotId, facing: Facing, mood: Mood) => `${EUCHRE_ART}/bot/${id}-${facing}-${mood}.webp`;
export const courtPic = (rank: string, suit: ESuit) => `${EUCHRE_ART}/court/${rank}${suit}.webp`;
export const suitPic = (suit: ESuit) => `${EUCHRE_ART}/suit/${suit}.webp`;
/** A trump coin; "P" is the blank one, the dealer's button. */
export const coinPic = (suit: ESuit | "P") => `${EUCHRE_ART}/coin/${suit}.webp`;

const asked = new Set<string>();
/** Ask for pictures ahead of time, each once, so nobody's face or card comes up empty. */
export function warm(paths: string[]) {
  if (typeof Image === "undefined") return;
  for (const p of paths) {
    if (asked.has(p)) continue;
    asked.add(p);
    const img = new Image();
    img.decoding = "async";
    img.src = p;
  }
}

const SUITS: ESuit[] = ["S", "H", "D", "C"];
/** Everything a hand can show: the courts, the aces, the coins. */
export const cardPics = () => [...SUITS.flatMap((s) => ["J", "Q", "K"].map((r) => courtPic(r, s))), ...SUITS.map(suitPic), ...SUITS.map(coinPic), coinPic("P")];
