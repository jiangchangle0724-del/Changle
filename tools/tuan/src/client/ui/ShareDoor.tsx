// 分享 (T166, T167): a round button at the top of a good's, a group buy's and a shop's page. A tap opens what's there as a
// picture to send on, and its link (ShareSheet.tsx; flyers.ts and flyer.ts say and draw it): three scripts, fetched once
// the page has nothing else to do.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { fetched } from "../again";
import { t } from "../i18n";
import { IconShare, Toast } from "./common";
import type { FlyerParts } from "./flyer";
import { onBody } from "./onbody";
import type { SheetProps } from "./ShareSheet";
import { useSoon } from "./soon";

const fetchParts = (quietly: boolean) => Promise.all([fetched(() => import("./ShareSheet"), quietly), fetched(() => import("./flyers"), quietly), fetched(() => import("./flyer"), quietly)]);
type Parts = Awaited<ReturnType<typeof fetchParts>>;

/** `class` and `children`: another button than the round one at a page's top (an order's invitation, Order.tsx). */
export function ShareDoor({ parts, class: look, children, open: atOnce = false, ...of }: Omit<SheetProps, "draw" | "onClose"> & { /** opened with the page (一起点, just started) */ open?: boolean; /** what's on the picture */ parts: (words: Parts[1]) => FlyerParts | Promise<FlyerParts>; class?: string; children?: ComponentChildren }) {
  const { coming, get } = useSoon(fetchParts, true);
  const [open, setOpen] = useState<Parts | null>(null);
  const [sheet, words, drawing] = open ?? [];
  const [down, setDown] = useState(false);
  useEffect(() => {
    if (atOnce) get(setOpen, () => {});
  }, []);
  useEffect(() => {
    if (!down) return;
    const timer = setTimeout(() => setDown(false), 3_000);
    return () => clearTimeout(timer);
  }, [down]);
  return (
    <>
      <button type="button" class={look ?? "bar-share"} aria-label={children ? undefined : t("goodShare")} aria-busy={coming} onClick={() => get(setOpen, () => setDown(true))}>
        {children ?? <IconShare size={20} />}
      </button>
      {sheet && words && drawing && onBody(<sheet.ShareSheet {...of} draw={async () => drawing.drawFlyer(await parts(words))} onClose={() => setOpen(null)} />)}
      {down && onBody(<Toast text={t("netDown")} />)}
    </>
  );
}
