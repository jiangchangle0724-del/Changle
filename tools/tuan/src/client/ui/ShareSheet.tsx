// 分享 (T166): what's on the page as a picture to send on, and its link. In a chat a picture is looked at where a line of
// link isn't: what there is, what it costs, whose it is and a code that opens its page (flyers.ts). In WeChat it goes out
// with a long press; elsewhere by a button. A script of its own, fetched once the page with its button (ShareDoor.tsx) has
// nothing else to do.
import { BASE } from "../../base";
import type { Color } from "../../engine/look";
import { track, watchLink } from "../track";
import { inWeChat, t } from "../i18n";
import { brandStyle, CopyButton, Sheet, useLang } from "./common";
import { sendsPictures, useDrawing } from "./drawing";
import { onIPhone } from "./install";
import { ToFriends } from "./ToFriends";

export interface SheetProps {
  /** what it's of, on the picture's file */
  name: string;
  /** whose, beside it where the phone sends the link (a shop's own: "") */
  by: string;
  link: string;
  /** what goes with the link, where it's more than that */
  words?: string;
  /** what it costs, and its photo, where it's one thing: for a friend's chat (ToFriends.tsx) */
  price?: string;
  photo?: string | null;
  /** the shop's, where the page knows it: where the picture comes waits in it */
  color?: Color;
  page: "good" | "buy" | "shop" | "order" | "sell";
  /** 一起点 (T169): the group buy (or the shop's own goods) friends may fill one order of */
  offerId?: string;
  draw: () => Promise<Blob>;
  onClose: () => void;
}

export function ShareSheet({ name, by, link, words, price, photo, color, page, offerId, draw, onClose }: SheetProps) {
  useLang();
  const { made, failed, share } = useDrawing(name, draw);
  const chat = inWeChat();
  const told = (what: "poster" | "link") => track({ kind: "share", page, what });
  // (an iPhone gets the link alone: with words beside it, Copy in its share sheet takes the words and leaves the link behind)
  const beside = words && !onIPhone() && { text: words };
  return (
    <Sheet
      title={t("shareTitle")}
      onClose={onClose}
      footer={
        <div class="row">
          {!chat && !failed && (sendsPictures() ? (
            <button type="button" class="btn btn-primary grow" disabled={!share} onClick={() => void share?.().then((gone) => gone && told("poster"))}>
              {t("picSend")}
            </button>
          ) : (
            <a class="btn btn-primary grow" href={made?.url} download={made?.name} aria-disabled={!made} onClick={() => made && told("poster")}>
              {t("picKeep")}
            </a>
          ))}
          {!chat && typeof navigator.share === "function" ? (
            <button type="button" class="btn btn-quiet grow" onClick={() => void navigator.share({ title: [name, by].filter(Boolean).join(" · "), ...beside, url: link }).then(() => told("link"), () => undefined)}>
              {t("picLink")}
            </button>
          ) : (
            <div class="grow" onClickCapture={(event) => watchLink(event.currentTarget, page)}>
              <CopyButton class="btn btn-quiet btn-block" text={link} label={t("goodCopyLink")} />
            </div>
          )}
        </div>
      }
    >
      <div class="stack">
        {(page === "good" || page === "buy" || page === "shop") && <ToFriends words={[name, price, by].filter(Boolean).join(" · ")} link={link} photo={photo} onSent={() => told("link")} />}
        {failed ? (
          <p class="problem" role="alert">
            {t("picFailed")}
          </p>
        ) : (
          <div class="drawn" style={color && brandStyle(color)}>
            {/* (it takes the focus: on a short screen the sheet is scrolled with the arrows too) */}
            {made ? <img class="poster-img" tabIndex={0} src={made.url} alt={t("picOf", { name })} width={made.width} height={made.height} /> : <p role="status">{t("picBusy")}</p>}
          </div>
        )}
        {!failed && chat && <p class="hint center">{t("picHold")}</p>}
        {offerId && (
          <a class="link-btn center" href={`${BASE}/p/new/${offerId}`}>
            {t("togShare")}
          </a>
        )}
      </div>
    </Sheet>
  );
}
