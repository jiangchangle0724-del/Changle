import { roleScript, type RoleScript } from "../../data/dramaScripts";
import type { T } from "../../i18n";
import type { DramaView } from "../../shared/protocol";

/*
 * 新手台词本 (Steve on Nov 26: "看完之后根本不知道怎么去演"): on a 新手 table, a scene with a script
 * gives every actor their lines, the way a 剧本杀 character book or a murder-mystery party kit does:
 * one thing to keep doing, and for each of the four steps a line to say and one to throw at someone.
 * On stage they come up one at a time, as karaoke does (CueCard.tsx).
 */

/** The script this phone shows: a 新手 table, a scene with one, and the role's own lines. */
export function scriptFor(v: Pick<DramaView, "diff" | "mode" | "scene">, role: T | null | undefined): RoleScript | undefined {
  if (v.diff !== "starter" || v.mode !== "show") return undefined;
  return roleScript(v.scene?.id, role);
}
