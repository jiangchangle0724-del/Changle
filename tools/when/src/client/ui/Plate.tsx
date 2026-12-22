// A dish on its plate, seen from above (../art/dishes.ts).
import type { Activity } from "../../engine";
import { dishArt, PLATE } from "../art/dishes";

/** `covered`: a gathering of no known kind keeps its cover on; the turntable shows a pencil there instead. */
export function Plate({ activity, size, covered = true, class: name = "" }: { activity: Activity; size?: number; covered?: boolean; class?: string }) {
  return <svg class={`plate ${name}`} viewBox="0 0 96 96" width={size} height={size} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PLATE + dishArt(activity, covered) }} />;
}
