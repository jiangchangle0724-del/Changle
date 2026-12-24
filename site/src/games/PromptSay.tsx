import type { ReactNode } from "react";
import { Clauses } from "../home/wish/Clauses";
import type { Lang } from "../i18n";

/**
 * What stands under the card, and on a cover: Chinese goes on to a second line between two clauses and nowhere else, so
 * 谁也别笑谁 keeps its last 谁 and a name stays with what they did. (An iPhone finds no such place by itself: Clauses.tsx.
 * What it does break at is a space, and there is one on each side of every name.)
 */
export function PromptSay({ lang, children }: { lang: Lang; children: ReactNode }) {
  return lang === "zh" && typeof children === "string" ? <Clauses>{children.replaceAll(" ", "\u00a0")}</Clauses> : children;
}
