import type { UIKey } from "../i18n";
import type { Reaction } from "../shared/protocol";
import { usePenaltyText, useStore } from "../store";

export const REACTION_KEY: Record<Reaction, UIKey> = {
  cheers: "reactCheers",
  nice: "reactNice",
  haha: "reactHaha",
  drink: "reactDrink",
};

/** A reaction's word; "drink" becomes the penalty call when the table has its own penalty. */
export function useReactionLabel() {
  const { ui } = useStore();
  const custom = usePenaltyText().isCustom;
  return (r: Reaction) => (r === "drink" && custom ? ui("reactPenalty") : ui(REACTION_KEY[r]));
}
