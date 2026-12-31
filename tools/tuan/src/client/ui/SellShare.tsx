// 发给开店的朋友 (T180): the pages for merchants (Sell.tsx, Hall.tsx) as a picture to send on, from the round button at their
// top and from a line at their end: what opening a shop costs and what it does, as a price list, and a code that opens the
// page. What brings merchants here is somebody they know sending them something.
import { BASE } from "../../base";
import { t, type Key } from "../i18n";
import "../i18n-refer";
import { ShareDoor } from "./ShareDoor";

const ROWS: Record<"sell" | "hall", readonly (readonly [string, Key, Key])[]> = {
  sell: [["🛍️", "flyOpen", "flyNothing"], ["🧾", "flyCut", "flyNothing"], ["💵", "flyPaid", "flyPaidTo"], ["📱", "flyBuy", "flyBuyHow"], ["📋", "flyList", "flyListHow"], ["🌏", "flyLangs", "flyLangsHow"]],
  hall: [["📅", "flyBook", "flyBookHow"], ["🔢", "flyLine", "flyLineHow"], ["⏱️", "flyTable", "flyTableHow"], ["🥤", "flyDrinks", "flyDrinksHow"], ["🧾", "flyBill", "flyBillHow"], ["🛍️", "flyOpen", "flyNothing"]],
};

/** Its button: the round one at the page's top; `line`: one that says what it does. */
export function SellShare({ of, line = false }: { of: "sell" | "hall"; line?: boolean }) {
  const link = `${location.origin}${BASE}/${of}`;
  const name = t(of === "sell" ? "flySellName" : "flyHallName");
  return (
    <ShareDoor
      name={name}
      by=""
      link={link}
      words={name}
      color="amber"
      page="sell"
      class={line ? "btn btn-quiet" : undefined}
      parts={({ openFlyer }) =>
        openFlyer({
          rows: ROWS[of].map(([sign, what, how]) => [sign, t(what), t(how)] as const),
          name,
          detail: t(of === "sell" ? "flySellFor" : "flyHallFor"),
          seal: { over: "", main: t("flyFree"), under: t("flyFreeFor") },
          about: t("flyAbout"),
          facts: [t(of === "sell" ? "flySellTry" : "flyHallTry")],
          scan: t("flyScan"),
          link,
        })
      }
    >
      {line ? t("sellShareGo") : undefined}
    </ShareDoor>
  );
}

/** At the page's end: who it's for, and the picture. */
export function SellFriend({ of }: { of: "sell" | "hall" }) {
  return (
    <section class="sell-friend" aria-labelledby="sell-friend">
      <div>
        <h2 id="sell-friend">{t("sellShare")}</h2>
        <p>{t("sellShareLine")}</p>
      </div>
      <SellShare of={of} line />
    </section>
  );
}
