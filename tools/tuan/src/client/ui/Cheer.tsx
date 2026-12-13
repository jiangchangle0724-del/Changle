// 卖出第一单: a new shop's first order, cheered once on its merchant's home. The tick of a placed
// order drawn big, a burst of paper from it, and the one thing worth doing next: telling the group
// chats, with the shop's poster (ShopPoster.tsx). On a phone that saw the shop waiting for it (its
// home, before any order: the phone it was set up on), once, while it's new (a week); the first
// order's notification opens the home, so it's seen there. Those who run the shop see it; its
// helpers don't (their home has no first order, src/server/store.ts), nor the site's owner.
import { useEffect, useRef } from "preact/hooks";
import type { MyShop } from "../../api";
import { t } from "../i18n";
import { confetti } from "./confetti";
import { IconShare, Sheet } from "./common";

const NEW_FOR = 7 * 24 * 3_600_000;
const seenKey = (slug: string) => `tuan.cheered.${slug}`;

/**
 * Whether this shop's first order is to be cheered on this phone now. Seen with no order yet, the
 * shop is noted as waiting for one: only a phone that waited cheers (not every phone, or a page
 * opened long after, or a shop that sold before this was kept).
 */
export function cheerDue(shop: MyShop, now: number): boolean {
  // (a script's browser, ours among them, has nothing to cheer: AGENTS.md, "Checking the live site")
  if (navigator.webdriver || shop.role !== "full" || shop.status !== "live") return false;
  try {
    const was = localStorage.getItem(seenKey(shop.slug));
    if (shop.firstAt === null) {
      if (!was) localStorage.setItem(seenKey(shop.slug), "waiting");
      return false;
    }
    return was === "waiting" && now - shop.firstAt <= NEW_FOR;
  } catch {
    // (no storage here: nothing waited)
    return false;
  }
}

export function Cheer({ shop, onShare, onClose }: { shop: MyShop; onShare: () => void; onClose: () => void }) {
  const tick = useRef<SVGSVGElement>(null);
  useEffect(() => {
    // (seen once it's shown, whatever is tapped after)
    try {
      localStorage.setItem(seenKey(shop.slug), "cheered");
    } catch {
      // (no storage: nothing to keep)
    }
    // once its tick is drawn, the paper, from it (confetti.ts: none where motion isn't welcome)
    const timer = setTimeout(() => confetti(tick.current), 420);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Sheet
      title={t("cheerTitle")}
      onClose={onClose}
      footer={
        <div class="row">
          <button type="button" class="btn btn-quiet" onClick={onClose}>
            {t("cheerLater")}
          </button>
          <button type="button" class="btn btn-primary grow" onClick={onShare}>
            <IconShare />
            {t("cheerShare")}
          </button>
        </div>
      }
    >
      <div class="cheer">
        <svg class="cheer-tick" ref={tick} viewBox="0 0 48 48" aria-hidden="true">
          <circle class="placed-ring" cx="24" cy="24" r="22" />
          <path class="placed-mark" d="M14 24.5l7 7 13-14" pathLength={1} />
        </svg>
        <p class="cheer-big">{t("cheerBig")}</p>
        <p class="cheer-line">{t("cheerLine", { shop: shop.name })}</p>
      </div>
    </Sheet>
  );
}
