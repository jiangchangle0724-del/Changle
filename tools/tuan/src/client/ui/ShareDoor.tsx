// 分享 (T166, T167): a round button at the top of a good's, a group buy's and a shop's page. A tap opens what's there as a
// picture to send on, and its link (ShareSheet.tsx; flyers.ts and flyer.ts say and draw it): three scripts, fetched once
// the page has nothing else to do.
import { useEffect, useState } from "preact/hooks";
import type { Color } from "../../engine/look";
import { t } from "../i18n";
import { IconShare, Toast } from "./common";
import type { FlyerParts } from "./flyer";
import { onBody } from "./onbody";
import { useSoon } from "./soon";

const fetchParts = () => Promise.all([import("./ShareSheet"), import("./flyers"), import("./flyer")]);
type Parts = Awaited<ReturnType<typeof fetchParts>>;

export function ShareDoor({ parts, ...of }: { name: string; by: string; link: string; color: Color; page: "good" | "buy" | "shop"; /** what's on the picture */ parts: (words: Parts[1]) => FlyerParts }) {
  const { coming, get } = useSoon(fetchParts, true);
  const [open, setOpen] = useState<Parts | null>(null);
  const [sheet, words, drawing] = open ?? [];
  const [down, setDown] = useState(false);
  useEffect(() => {
    if (!down) return;
    const timer = setTimeout(() => setDown(false), 3_000);
    return () => clearTimeout(timer);
  }, [down]);
  return (
    <>
      <button type="button" class="bar-lang bar-share" aria-label={t("goodShare")} aria-busy={coming} onClick={() => get(setOpen, () => setDown(true))}>
        <IconShare size={20} />
      </button>
      {sheet && words && drawing && onBody(<sheet.ShareSheet {...of} draw={() => drawing.drawFlyer(parts(words))} onClose={() => setOpen(null)} />)}
      {down && onBody(<Toast text={t("netDown")} />)}
    </>
  );
}
