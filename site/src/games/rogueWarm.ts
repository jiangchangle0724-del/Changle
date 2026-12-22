/** Fetching 流氓十三张's pictures a little ahead: the thirteen this table can turn up, one after another, never all at once. */
import { RANKS, ruleFor, type House } from "../data/rogue13";
import { sceneOf, warm } from "./rogueArt";

let queue: string[] = [];
let on = 0;

/** Queue every card this table plays by its house rules; they come in quietly, two at a time. */
export function warmCards(house: House) {
  if (typeof window === "undefined") return;
  queue = RANKS.flatMap((rank) => {
    const s = sceneOf(ruleFor(rank, house));
    return [s.actor, s.shade];
  });
  window.clearInterval(on);
  on = window.setInterval(() => {
    queue.splice(0, 2).forEach(warm);
    if (!queue.length) window.clearInterval(on);
  }, 160);
}
