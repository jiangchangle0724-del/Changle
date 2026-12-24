// A new order rings the merchant's phone (T116): asked for once, at the top of 今天, on every phone that doesn't yet, as
// an order nobody sees is the worst there is. Where a phone can be told, it's one tap; where it can't be yet (an iPhone
// whose shop isn't on its home screen, a page inside WeChat), the taps are taught (InstallSheet.tsx); and opened from
// the home screen the first time, it's the one step left. Gone once it's on, or turned down (kept on this phone): the
// bell itself stays over the orders (ding.tsx).
import { useState } from "preact/hooks";
import { bellDeclined, declineBell, pushedHere } from "../api";
import { t } from "../i18n";
import { IconBell, IconClose } from "./common";
import { onIPhone } from "./install";
import { usePush } from "./push";

export function BellCard({ say, books }: { say: (text: string) => void; /** a place that takes bookings, not orders */ books: boolean }) {
  const { can, on, busy, coming, press, guide } = usePush({ kind: "merchant" }, say);
  const [no, setNo] = useState(bellDeclined);
  const [asked] = useState(() => pushedHere().merchant);
  // (turned off for good in the phone's settings: nothing a tap here could do)
  if (no || asked || on || can === "no" || (can === "yes" && Notification.permission === "denied")) return null;
  const last = can === "yes" && onIPhone();
  const desk = matchMedia("(hover: hover) and (pointer: fine)").matches;
  return (
    <section class="bell-card" aria-labelledby="bell-title">
      <IconBell />
      <div class="bell-words">
        <h2 class="install-title" id="bell-title">
          {t(last ? "bellLast" : books ? "bellBook" : "bellOrder")}
        </h2>
        <p class="hint">{t(can === "install" ? "bellTaught" : desk ? "bellDesk" : "bellLine")}</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" aria-busy={coming ? "true" : undefined} disabled={busy} onClick={() => void press()}>
        {t(can === "yes" ? "bellOn" : "bellHow")}
      </button>
      <button
        type="button"
        class="install-close"
        aria-label={t("bellNo")}
        onClick={() => {
          declineBell();
          setNo(true);
        }}
      >
        <IconClose size={16} />
      </button>
      {guide}
    </section>
  );
}
