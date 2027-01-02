// A page with nothing on it yet, for somebody who has only just begun: a flower that has not opened, what will be here, and the
// way to it. In the colour of a category, as every flower is; which one is the page's own choice.
import type { ComponentChildren } from "preact";
import { useContext } from "preact/hooks";
import { t } from "../i18n";
import { categoryClass } from "./category";
import { WaysTo } from "./common";
import { PETAL } from "./petals";

/** [how far it leans, how large, what it is]: from the back to the front, all from the one point where the stem ends. */
const PETALS = [[-17, 3.1, "is-back"], [17, 3.1, "is-back"], [0, 3.25, ""], [-31, 2.35, ""], [31, 2.35, ""], [0, 2.3, ""], [0, 2.3, "is-light"]] as const;

export function Empty({ like, title, why, lead = true, children }: {
  /** The category whose colour it has. */
  like: string; title: string; why: string;
  /** Whether what is missing is a statement. */
  lead?: boolean; children?: ComponentChildren;
}) {
  const to = useContext(WaysTo);
  return <section class="wallet-front empty">
    <span class="wallet-light" aria-hidden="true" />
    <svg class={`bud ${categoryClass(like)}`} viewBox="0 0 120 132" aria-hidden="true" focusable="false">
      <ellipse class="bud-ground" cx="60" cy="127" rx="25" ry="3.4" />
      <path class="bud-stem" d="M60 126C57 108 62 86 60 62" />
      <path class="bud-leaf is-back" d="M59.5 104C45 103 35 94 31 80c15-1 26 9 28.5 24Z" />
      <path class="bud-leaf" d="M60.2 93C62 79 72 70 86 69c-1 14-12 24-25.8 24Z" />
      <g class="bud-head">
        {PETALS.map(([turn, size, as], i) => <path key={i} class={as} d={PETAL} transform={`rotate(${turn} 60 64) translate(${60 - 6 * size} ${64 - 16 * size}) scale(${size})`} />)}
        <path class="bud-leaf" d="M60 68C52 66 48.5 60 48.5 53.5 54 55 58.5 59.5 60 64 61.5 59.5 66 55 71.5 53.5 71.5 60 68 66 60 68Z" />
      </g>
    </svg>
    <h2 class="sub">{title}</h2>
    <p>{why}</p>
    {lead && <button type="button" class="btn btn-primary" onClick={() => to("import")}>{t("importTitle")}</button>}
    {children}
  </section>;
}
