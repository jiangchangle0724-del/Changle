/** Fetching what 流氓十三张 needs later a little ahead: the pictures this table can turn up, one after another, never all at once, then the code that draws the 战报 and the sheet its pictures go out by. */
import { CUP_ALL, hasCup, RANKS, ruleFor, type House } from "../data/rogue13";
import { sceneOf, warm } from "./rogueArt";

let queue: string[] = [];
let on = 0;
let artist: Promise<typeof import("./rogueReport")> | null = null;

/**
 * The code that draws the 战报, kept once it's here. The site is updated many times a day and a deck takes
 * twenty minutes: asked for only when the deck has run out, the file may be gone, and the page then loads
 * afresh with the recap still on it.
 */
export const loadReport = () =>
  (artist ??= import("./rogueReport").catch((e) => {
    artist = null;
    throw e;
  }));

/** Queue every card this table plays by its house rules; they come in quietly, two at a time. */
export function warmCards(house: House) {
  if (typeof window === "undefined") return;
  queue = [...RANKS.map((rank) => ruleFor(rank, house)), ...(hasCup(house) ? [{ id: CUP_ALL }] : [])].flatMap((way) => {
    const s = sceneOf(way);
    return [s.actor, s.shade];
  });
  window.clearInterval(on);
  on = window.setInterval(() => {
    queue.splice(0, 2).forEach(warm);
    if (queue.length) return;
    window.clearInterval(on);
    // (the sheet is lib/handOut's, which asks for it only when a picture is kept: the camera's photo is nowhere but on this page)
    void Promise.all([loadReport(), import("../components/PictureOut")]).catch(() => {});
  }, 160);
}
