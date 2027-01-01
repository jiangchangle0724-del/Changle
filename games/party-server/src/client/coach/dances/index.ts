// Every song's own dance that's written from its video, by its moves' ids.
import type { MoveAnim } from "../kit";
import { APT_ANIMS } from "./apt";
import { GANGNAM_ANIMS } from "./gangnam";

export const DANCE_ANIMS: Readonly<Record<string, MoveAnim>> = { ...GANGNAM_ANIMS, ...APT_ANIMS };
