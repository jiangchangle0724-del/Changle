// How the goods get to the buyer: a line that sums it up (2 个自提点 · 送 3 个区 · 可邮寄) and the
// sheet it opens with every pickup point, delivery area and way by post, with their terms. A group
// buy's page shows it under its title (Offer.tsx); a shop's page under its name, for its own goods
// (Shop.tsx), the way a delivery app's store says its fee and where it delivers before its menu.
import type { DeliveryRule, PickupPoint } from "../../engine/types";
import { t } from "../i18n";
import { IconNext, IconPin, Lines, money, Sheet } from "./common";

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

/** The ways in a line; tapped, all of them (HowSheet). */
export function HowChip({ points, rules, onOpen }: { points: PickupPoint[]; rules: DeliveryRule[]; onOpen: () => void }) {
  const areas = rules.filter((rule) => rule.kind !== "post").length;
  const post = rules.some((rule) => rule.kind === "post");
  return (
    <button type="button" class="how-chip" onClick={onOpen}>
      <IconPin />
      <span>{[points.length ? t("pickupCount", { n: points.length }) : "", areas ? t("deliveryCount", { n: areas }) : "", post ? t("postCount") : ""].filter(Boolean).join(" · ")}</span>
      <IconNext size={16} />
    </button>
  );
}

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
