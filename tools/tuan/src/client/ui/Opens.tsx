// 定时开团 on a buyer's pages (src/engine/opens.ts): a group buy put up ahead says when it opens and
// counts down to it, and the buyer asks to be told then (开团提醒我: push.tsx) or puts the time in
// their calendar. Nothing can be ordered until its time: the page reads itself again then (Offer.tsx).
import { useEffect, useState } from "preact/hooks";
import type { OfferPage } from "../../api";
import { BASE } from "../../base";
import { opensIcsUrl } from "../api";
import { getLang, inWeChat, leftText, t, whenText } from "../i18n";
import { IconCalendar, IconClock, IconNext } from "./common";
import { PushToggle } from "./push";

/** From here on the time left is counted by the second. */
const NEAR_MS = 10 * 60_000;
/** Minutes and seconds left: "4:07". */
const clockLeft = (ms: number): string => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** How long until it opens, counting down by itself. `skew`: the server's clock less this phone's. */
export function OpensIn({ at, skew }: { at: number; skew: number }) {
  const [, setTick] = useState(0);
  const left = at - (Date.now() + skew);
  const near = left < NEAR_MS;
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), near ? 1000 : 30_000);
    return () => clearInterval(timer);
  }, [near]);
  return <>{left <= 0 ? t("opensAny") : t("opensIn", { left: near ? clockLeft(left) : leftText(left) })}</>;
}

/** Under a group buy's name while it's still to open: when, how long, the two ways to be reminded, and that nothing can be ordered yet. */
export function Opening({ offerId, opensAt, skew, say }: { offerId: string; opensAt: number; skew: number; say: (text: string) => void }) {
  const wechat = inWeChat();
  return (
    <div class="opening">
      <p class="opening-when">
        <IconClock />
        {t("opensAt", { when: whenText(opensAt) })}
      </p>
      <p class="opening-left">
        <OpensIn at={opensAt} skew={skew} />
      </p>
      {!wechat && (
        <div class="opening-acts">
          <PushToggle where={{ kind: "opens", offerId }} label={t("opensRemind")} say={say} />
          <a class="tab ding" href={opensIcsUrl(offerId, getLang())}>
            <IconCalendar />
            {t("opensCalendar")}
          </a>
        </div>
      )}
      <p class="opening-line">{t(wechat ? "opensWechat" : "opensLine")}</p>
    </div>
  );
}

/**
 * 下一团 (T154), on the page of a group buy that has closed: the way to the one that's on now, or is up and still to open; or,
 * where it comes by itself and isn't up yet, about when, and the bell that rings as it opens (this phone goes over to it).
 */
export function NextOne({ offerId, next, say }: { offerId: string; next: NonNullable<OfferPage["next"]>; say: (text: string) => void }) {
  if (next.id)
    return (
      <a class="next-one" href={`${BASE}/t/${next.id}`}>
        <span>
          <strong>{next.opensAt === null ? t("nextOn") : t("nextSoon", { when: whenText(next.opensAt) })}</strong>
          <span class="hint">{t("closesAt", { when: whenText(next.closesAt) })}</span>
        </span>
        <IconNext />
      </a>
    );
  return (
    <div class="opening">
      <p class="opening-when">
        <IconClock />
        {next.opensAt === null ? t("nextAny") : t("nextSoon", { when: whenText(next.opensAt) })}
      </p>
      {!inWeChat() && (
        <div class="opening-acts">
          <PushToggle where={{ kind: "opens", offerId }} label={t("opensRemind")} say={say} />
        </div>
      )}
    </div>
  );
}
