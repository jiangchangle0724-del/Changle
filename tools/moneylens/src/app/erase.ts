/**
 * Erase an open vault immediately.
 */
import { troubleOf, type Trouble } from "./devices";
import type { Ask } from "./door";

/**
 * Erases, at once, the vault this device has open. "gone": the account holds no vault any more, which is what was
 * asked. "locked": on the server this session no longer has it open. "another": the account holds another vault now,
 * and nothing was erased.
 */
export async function eraseNow(ask: Ask, vault: string): Promise<"ok" | "gone" | "locked" | "another" | Trouble> {
  const answer = await ask("vault/erase", { vault });
  if (answer?.status === 200 && answer.json.ok === true) return "ok";
  if (answer?.status === 404 && answer.json.why === "no-vault") return "gone";
  if (answer?.status === 423) return "locked";
  if (answer?.status === 409) return "another";
  return troubleOf(answer);
}
