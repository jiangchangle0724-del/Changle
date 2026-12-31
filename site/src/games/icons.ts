/** Each game's line icon, for small places (a history row, the TV's cards). Big places show its picture instead (lib/art.ts). */
import type { LucideIcon } from "lucide-react";
import { ArrowDownToLine, Club, Crown, Dices, Disc3, Drama, Droplets, Flame, Bomb, Camera, Footprints, GlassWater, GalleryHorizontalEnd, Grab, Hand, Laugh, Luggage, MessageSquareQuote, Music, PenLine, KeyRound, LoaderPinwheel, Snowflake, Spade, Speech, StickyNote, Trophy, UsersRound, VenetianMask, Wine } from "lucide-react";
import type { GameId } from "./registry";

export const GAME_ICONS: Record<GameId, LucideIcon> = {
  truth: Wine,
  rogue: Club,
  trip: Luggage,
  superlatives: Trophy,
  king: Crown,
  drama: Drama,
  postit: StickyNote,
  limbo: ArrowDownToLine,
  prompts: Hand,
  euchre: Spade,
  dice: Dices,
  freeze: Snowflake,
  wheel: LoaderPinwheel,
  undercover: VenetianMask,
  straightface: Speech,
  passphrase: KeyRound,
  spill: Droplets,
  crack: Laugh,
  topoff: GlassWater,
  strike: Flame,
  shot: Camera,
  saynext: Bomb,
  tune: Music,
  punchline: MessageSquareQuote,
  draw: PenLine,
  dj: Disc3,
  hide: UsersRound,
  lastcard: GalleryHorizontalEnd,
  dance: Footprints,
  hangon: Grab,
};
