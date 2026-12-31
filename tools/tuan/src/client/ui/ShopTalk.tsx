// 订单留言 (T144) on the shop's side, over its lists of orders (MyOrders.tsx, MyOffer.tsx): the sheet they answer on, a script
// of its own that's fetched once there's somebody to answer. In an example shop's back office it can be tried: what's
// written there is only written down on the page.
import { useRef, useState } from "preact/hooks";
import type { TalkPage } from "../../api";
import type { Said } from "../../engine/talk";
import type { Order } from "../../engine/types";
import { getShopTalk, sendShopTalk } from "../api";
import { t } from "../i18n";
import { lookingAt } from "../look";
import { IconPhone } from "./icons-my";
import { phoneLink } from "./sheets";
import { useSoon } from "./soon";

/** Whose order it is, as the list it's opened from knows it. `phone`: only where whoever answers may see it. */
export interface TalkWith extends Pick<Order, "code" | "status" | "how" | "pickedAt" | "paidAt"> {
  name: string;
  phone?: string;
  last: Said | null;
}

/** `likely`: somebody waits for an answer; `onRead`: what's written on that order now, all of it read. */
export function useShopTalk({ likely, say, onRead }: { likely: boolean; say: (text: string) => void; onRead: (code: string, page: TalkPage) => void }) {
  const [on, setOn] = useState<{ part: typeof import("./OrderTalk"); one: TalkWith } | null>(null);
  const { coming, get } = useSoon(() => import("./OrderTalk"), likely);
  const read = useRef<TalkPage | null>(null);
  const looking = !!lookingAt();
  const open = (one: TalkWith) =>
    get(
      (part) => {
        read.current = null;
        setOn({ part, one });
      },
      () => say(t("netDown")),
    );
  const sheet = on && (
    <on.part.OrderTalk
      side="shop"
      name={on.one.name}
      order={on.one}
      open
      was={on.one.last}
      // (looking around: read once, and what's tried stays till it's closed)
      get={async () => (looking && read.current) || getShopTalk(on.one.code)}
      put={async (note) => (looking ? on.part.pretended(read.current, note) : sendShopTalk(on.one.code, note))}
      onPage={(page) => {
        read.current = page;
        onRead(on.one.code, page);
      }}
      onClose={() => setOn(null)}
      pictures={looking ? undefined : {}}
      foot={(page) =>
        !looking && (
          <p class="talk-tell">
            <span class="hint">{t(page.hears ? "saidHears" : "saidDeaf")}</span>
            {!page.hears && on.one.phone && (
              <a class="icon-btn" href={phoneLink(on.one.phone)} aria-label={t("saidCall", { name: on.one.name })}>
                <IconPhone size={20} />
              </a>
            )}
          </p>
        )
      }
    />
  );
  return { coming, open, sheet };
}
