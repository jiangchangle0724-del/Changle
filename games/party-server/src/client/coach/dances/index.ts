// Every song's own dance that's written from its video, by its moves' ids.
import type { MoveAnim } from "../kit";
import { AINI_ANIMS } from "./aini";
import { APT_ANIMS } from "./apt";
import { GANGNAM_ANIMS } from "./gangnam";
import { GEE_ANIMS } from "./gee";

export const DANCE_ANIMS: Readonly<Record<string, MoveAnim>> = { ...GANGNAM_ANIMS, ...APT_ANIMS, ...GEE_ANIMS, ...AINI_ANIMS };
