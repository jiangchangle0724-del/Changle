// 顾客手机上的样子 (T97): beside 装修店铺 on a computer, the shop's own page as a buyer's phone shows it, wearing what's
// picked and typed before it's saved. It's the real page (/tuan/s/<shop>?mirror, which only this site may frame), told
// of every change as it's made and where on it that shows; it can be scrolled, and nothing in it can be tapped. A phone
// never fetches this: there the top of the page stands over what's being changed (ShopEdit.tsx).
import { useEffect, useRef, useState } from "preact/hooks";
import type { ShopCard } from "../../api";
import type { Part } from "../../engine/look";
import { t } from "../i18n";

/** What the page is told: what it wears (any part of what a shop says of itself), and where on it the last change shows, for it to go there. */
export interface Worn {
  worn: Partial<ShopCard>;
  at: Part | "top" | null;
}

export function Mirror({ slug, page, worn, at }: { slug: string; /** its address */ page: string } & Worn) {
  const frame = useRef<HTMLIFrameElement>(null);
  // (it says so once it's drawn, and again after it's loaded anew)
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const hear = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data?.mirror === slug) setAsked((n) => n + 1);
    };
    addEventListener("message", hear);
    return () => removeEventListener("message", hear);
  }, [slug]);
  useEffect(() => {
    if (asked) frame.current?.contentWindow?.postMessage({ worn, at } satisfies Worn, location.origin);
  }, [asked, worn]);
  return (
    <aside class="mirror" aria-label={t("mirrorTitle")}>
      <p class="field-label">{t("mirrorTitle")}</p>
      <div class="mirror-phone">
        <iframe ref={frame} src={`${page}${page.includes("?") ? "&" : "?"}mirror`} title={t("mirrorTitle")} />
      </div>
      <p class="hint">{t("mirrorLine")}</p>
    </aside>
  );
}
