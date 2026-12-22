import type { RoleScript } from "../../data/dramaScripts";
import type { DramaView } from "../../shared/protocol";
import { scriptAt } from "./cues";

/*
 * 新手台词本 (Steve on Nov 26: "看完之后根本不知道怎么去演"): on a 新手 table, a scene with a script
 * gives every actor their lines, the way a 剧本杀 character book or a murder-mystery party kit does:
 * one thing to keep doing, and for each of the four steps a line to say and one to throw at someone.
 * On stage they come up one at a time, as karaoke does (CueCard.tsx). A scene the AI wrote for the
 * table (现编一出) always has them, whatever the table's level.
 */

/** Someone's script in the scene on now: a 新手 table and a scene with one, or a scene written with its lines. */
export function scriptFor(v: Pick<DramaView, "diff" | "mode" | "scene" | "cast">, pid: string | null | undefined): RoleScript | undefined {
  const j = v.cast.findIndex((c) => c.pid === pid);
  if (j < 0 || v.mode !== "show" || (v.diff !== "starter" && !v.scene?.lines)) return undefined;
  return scriptAt(v, j);
}
