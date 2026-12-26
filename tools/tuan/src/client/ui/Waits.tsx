// What waits for a shop's word, all in one place on 今天 (T159, Today.tsx): whoever wrote about an order (订单留言, T144), whoever
// says they've paid (T150), what it's asked to make (定制, T83), an order gone wrong, a question, a review; and a group buy that
// put itself up (每周都开, T154), to be sent to its group chat. One line each, a tap from where it's answered.
import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import type { MyShop } from "../../api";
import { BASE } from "../../base";
import { can } from "../../engine/helpers";
import { t } from "../i18n";
import { IconNext, IconStar } from "./common";
import { IconMade } from "./CustomCard";
import { makesNow } from "./Desk";
import { IconChat, IconCoins } from "./icons-my";
import { offerState } from "./My";

const SENT = "tuan.rolled";
function sentOf(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SENT) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one): one is string => typeof one === "string") : [];
  } catch {
    return [];
  }
}

/** How many wait for a word, of each kind this account may answer. */
function counts(shop: MyShop) {
  const talk = can(shop.rights, "talk");
  const { talks = 0, claims = 0 } = shop;
  return {
    said: talks - claims,
    claims,
    made: makesNow(shop) ? shop.custom!.fresh : 0,
    issues: can(shop.rights, "handle") ? shop.offers.reduce((n, offer) => n + offer.issues, 0) : 0,
    asked: talk ? shop.questions.waiting : 0,
    reviewed: talk ? shop.reviews.waiting : 0,
  };
}
/** Somebody waits for the shop's word. */
export const anyWaits = (shop: MyShop): boolean => Object.values(counts(shop)).some((n) => n > 0);

const Row = ({ href, icon, hot = false, onClick, children }: { href: string; icon: ComponentChildren; /** somebody waits */ hot?: boolean; onClick?: () => void; children: ComponentChildren }) => (
  <a class="wb-row" data-hot={hot ? "" : undefined} href={href} onClick={onClick}>
    {icon}
    <span>{children}</span>
    <IconNext size={16} />
  </a>
);

export function Waits({ shop, now }: { shop: MyShop; now: number }) {
  const { said, claims, made, issues, asked, reviewed } = counts(shop);
  const orders = `${BASE}/my/orders`;
  const [sent, setSent] = useState(sentOf);
  // (till this phone has been there)
  const rolled = can(shop.rights, "goods") ? shop.offers.find((one) => one.rolled && !one.orders && !sent.includes(one.id) && ["open", "soon"].includes(offerState(one, now))) : undefined;
  const going = () => {
    const kept = [rolled!.id, ...sent].slice(0, 20);
    setSent(kept);
    try {
      localStorage.setItem(SENT, JSON.stringify(kept));
    } catch {
      // (a phone that keeps nothing: it's said again)
    }
  };
  const { custom } = shop;
  // 定制's list is reached from here whatever stands in it
  const making = custom && makesNow(shop) && (
    <Row href={`${orders}?of=made`} icon={<IconMade size={20} />} hot={made > 0}>
      {t("madeDoor")} · {made > 0 ? t("madeDoorFresh", { n: made }) : custom.due > 0 ? t("madeDoorDue", { n: custom.due }) : custom.open > 0 ? t("madeDoorOpen", { n: custom.open }) : t("madeDoorNone")}
    </Row>
  );
  if (!making && !rolled && !anyWaits(shop)) return null;
  return (
    <nav class="wb-rows" aria-label={t("wbWaits")}>
      {said > 0 && (
        <Row href={orders} icon={<IconChat />} hot>
          {t("saidDoorLine", { n: said })}
        </Row>
      )}
      {claims > 0 && (
        <Row href={orders} icon={<IconCoins />} hot>
          {t("claimDoorLine", { n: claims })}
        </Row>
      )}
      {made > 0 && making}
      {issues > 0 && (
        <Row href={orders} icon={<IconCoins />} hot>
          {t("offerIssues", { n: issues })}
        </Row>
      )}
      {asked > 0 && (
        <Row href={`${BASE}/my/shop?open=questions`} icon={<IconChat />} hot>
          {t("askTileWaiting", { n: asked })}
        </Row>
      )}
      {reviewed > 0 && (
        <Row href={`${BASE}/my/shop?open=reviews`} icon={<IconStar filled={false} />} hot>
          {t("deskTileWaiting", { n: reviewed })}
        </Row>
      )}
      {rolled && (
        <Row href={`${BASE}/my/t/${rolled.id}?new`} icon={<IconChat />} onClick={going}>
          {t("rolledDoor")}
          <small>{rolled.title}</small>
        </Row>
      )}
      {!made && making}
    </nav>
  );
}
