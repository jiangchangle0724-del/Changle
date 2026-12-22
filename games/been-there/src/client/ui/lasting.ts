// The cities' rules that stay on until somebody's next turn (engine/state.ts Effects): Mexico City's
// banned dice, Hong Kong's typhoon signal, the sales in Paris. Here in a few words each, for as long as
// they last, so nobody has to remember them from when they were called, or wonder why 5 + 2 went two.
import { CITIES, type City, type GameState } from "../../engine";
import { t } from "../i18n";

export interface RuleOn {
  city: City;
  /** Whose next turn ends it. */
  by: number;
  /** What it does just now, for everyone. */
  does: string;
}

export function rulesOn(s: GameState): RuleOn[] {
  const { ban, typhoon, sales } = s.fx;
  const on: [id: string, by: number, does: string][] = [];
  if (ban) on.push(["mexicocity", ban.by, t("onBan", { lo: ban.lo, hi: ban.hi })]);
  if (typhoon != null) on.push(["hongkong", typhoon, t("onTyphoon")]);
  if (sales != null) on.push(["paris", sales, t("onSales")]);
  return on.map(([id, by, does]) => ({ city: CITIES.find((c) => c.id === id)!, by, does }));
}
