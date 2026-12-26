import type { UcRole } from "../../shared/protocol";

/**
 * 快局, under the stamp of whoever is under the lamp: how many of the arrested are still to come, or
 * with the last of them, how the game went. `side`: how many there were to catch.
 */
export function tellQuick(zh: boolean, { role, held, caught, side, civWon }: { role: UcRole; held: number; caught: number; side: number; civWon: boolean }): string {
  if (held) {
    if (role === "civ") return zh ? `抓错人了。还有 ${held} 个没揭晓` : `The wrong one. ${held} more to go`;
    return zh ? `抓到一个！还有 ${held} 个没揭晓` : `Got one! ${held} more to go`;
  }
  if (civWon) {
    if (caught >= side) return side === 1 ? (zh ? "抓到了，平民赢" : "Got them. Civilians win") : zh ? "一个不剩，全抓到了，平民赢" : "That's all of them. Civilians win";
    return zh ? `${side} 个里抓到 ${caught} 个，平民赢` : `${caught} of ${side} caught. Civilians win`;
  }
  if (caught) return zh ? `${side} 个里只抓到 ${caught} 个，卧底赢` : `Only ${caught} of ${side} caught. The undercovers win`;
  if (side === 1) return zh ? "抓错人了，卧底赢" : "The wrong one. The undercover wins";
  return zh ? "一个都没抓到，卧底赢" : "None of them caught. The undercover side wins";
}
