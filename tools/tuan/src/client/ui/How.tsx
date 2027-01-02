// 怎么拿: every way to have what's ordered, as its merchant wrote them (a sheet over a shop's page and a group buy's), and a
// delivery's terms in a line, which checkout says too. Apart from the days and places of home (Ways.tsx), so that a group
// buy's page and checkout do without those.
import type { DeliveryRule, PickupPoint } from "../../engine/types";
import { t } from "../i18n";
import { Lines, money, Sheet } from "./common";

/** A delivery rule's terms in a line (by post in its own words: 邮费, 包邮). */
export const ruleText = (rule: DeliveryRule): string => {
  const post = rule.kind === "post";
  return [
    rule.min > 0 ? t("minLine", { m: money(rule.min) }) : "",
    rule.fee > 0 ? t(post ? "postFeeLine" : "feeLine", { m: money(rule.fee) }) : t(post ? "postFreeLine" : "freeLine"),
    rule.fee > 0 && rule.freeFrom !== null ? t(post ? "postFreeFromLine" : "freeFromLine", { m: money(rule.freeFrom) }) : "",
    rule.hours,
  ]
    .filter(Boolean)
    .join(" · ");
};

/** Every pickup point (where, when), then delivery to the door, then by post, each with its terms. */
export function HowSheet({ points, rules, onClose }: { points: PickupPoint[]; rules: DeliveryRule[]; onClose: () => void }) {
  const areas = rules.filter((rule) => rule.kind !== "post");
  const posts = rules.filter((rule) => rule.kind === "post");
  return (
    <Sheet title={t("howToGet")} onClose={onClose}>
      {points.length > 0 && (
        <div class="fact">
          <h3>{t("pickup")}</h3>
          <ul class="places">
            {points.map((point) => (
              <li key={point.id}>
                <strong>{point.name}</strong>
                {point.address && <Lines text={point.address} class="hint" />}
                {point.hours && <span class="hint">{point.hours}</span>}
                {point.exact && <span class="hint">{t("doorLater")}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {[areas, posts].map(
        (some, at) =>
          some.length > 0 && (
            <div class="fact" key={at}>
              <h3>{t(at ? "post" : "delivery")}</h3>
              <ul class="places">
                {some.map((rule) => (
                  <li key={rule.id}>
                    <strong>{rule.label}</strong>
                    <span class="hint">{ruleText(rule)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
    </Sheet>
  );
}
