import type { RoomInfo } from "./config";

/** The longest of the games with a page of their own, a whole 到此一游, is over well before this. */
const OUT_MS = 3 * 3600_000;

/** They are all in a game with a page of its own: nobody shows as here, and the table goes on. */
export const allOut = (info: RoomInfo) => info.out !== undefined && info.out < OUT_MS && info.seated > 0 && !info.online;

/** Somebody is still at this table, or its big screen is: there is something to come back to. */
export const goesOn = (info: RoomInfo) => info.exists && (info.online + (info.screens ?? 0) > 0 || allOut(info));
