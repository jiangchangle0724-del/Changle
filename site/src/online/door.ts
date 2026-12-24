import { loadScreens } from "../elsewhere";
import { navigate } from "../router";

type Room = typeof import("./OnlineRoom").OnlineRoom;
let room: Room | undefined;

/** The online table's own file. Whatever leads to a table asks for it as soon as someone looks like sitting down. (By way of screens.tsx, so that the front door doesn't list its files.) */
export const loadRoom = (): Promise<Room> => loadScreens().then((m) => m.loadTable()).then((m) => (room = m.OnlineRoom));

/** … if it's here already: then the table goes up in the same frame. */
export const roomHere = () => room;

/**
 * When the table can take the place of the page someone is on: that page stays until then, so there is no
 * empty one in between. On a very slow line it's enough after a few seconds, and the wait goes on over there.
 */
export async function tableReady() {
  if (!room) await Promise.race([loadRoom(), new Promise((go) => window.setTimeout(go, 6000))]).catch(() => {});
}
export const goToTable = (code: string) => tableReady().then(() => navigate(`/t/${code}`));
