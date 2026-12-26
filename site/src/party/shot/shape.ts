import { SHOT_POSES } from "../../shared/shot/poses";
import type { Shape } from "../freeze/poses";

const LEGS = { ll: [-8, -3], rl: [8, 3] } as const;
/** One of the sixty as the freeze poses' stick figure draws it (null: no such pose). */
export function shapeOf(pose: number): Shape | null {
  const p = SHOT_POSES[pose];
  if (!p) return null;
  const { la, ra, ll = LEGS.ll, rl = LEGS.rl, drop, lean, reach } = p;
  return { la: [...la], ra: [...ra], ll: [...ll], rl: [...rl], drop, lean, reach };
}
