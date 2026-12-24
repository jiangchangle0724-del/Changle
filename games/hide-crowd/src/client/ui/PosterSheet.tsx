// 分享战报: the result's poster (poster.ts), drawn when it's asked for, shown, and handed to the phone's own
// share sheet; where there is none it's saved (a computer), or pressed and held (WeChat, which does neither
// of the others: a button there did nothing at all). Its parts serve 今日一关's picture too (TodaySheet.tsx).
import { useEffect, useRef, useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { inWeChat } from "../device";
import { t } from "../i18n";
import { part } from "../parts";
import { track } from "../track";
import { Icon, Sheet } from "./chrome";

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (file: File) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(file);
  });
/** a press this long on the picture is one that sends or saves it */
const HELD_MS = 500;

export interface Made {
  file: File;
  url: string;
  picture: string;
}

/** Draws a picture each time the sheet opens, and lets go of it as it closes. */
export function usePicture(open: boolean, draw: () => Promise<File>): { made: Made | null; failed: boolean; fail: () => void } {
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let gone = false;
    let url = "";
    setFailed(false);
    draw()
      .then(async (file) => {
        const picture = await dataUrlOf(file);
        if (gone) return;
        url = URL.createObjectURL(file);
        setMade({ file, url, picture });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      setMade(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [open]);
  return { made, failed, fail: () => setFailed(true) };
}

/** Can this phone hand the picture on by itself? (WeChat's pages say they can, and don't.) */
export const canSendPicture = (made: Made | null): boolean => !!made && !inWeChat() && !!navigator.share && !!navigator.canShare?.({ files: [made.file] });

/** The picture, large, or that it's being drawn. `onKept`: in WeChat, pressed long enough to have been sent or saved. */
export function PosterFrame(props: { made: Made | null; failed: boolean; alt: string; onKept: () => void }) {
  const { made, failed } = props;
  const holding = useRef(0);
  const letGo = () => window.clearTimeout(holding.current);
  const press = inWeChat() ? { onTouchStart: () => (holding.current = window.setTimeout(props.onKept, HELD_MS)), onTouchEnd: letGo, onTouchMove: letGo } : {};
  return (
    <div class={`poster-frame${made ? "" : " is-drawing"}`}>
      {made ? <img class="poster-picture" src={made.picture} width={1080} height={1350} alt={props.alt} {...press} /> : !failed && <span class="spinner" role="status" aria-label={t("posterDrawing")} />}
    </div>
  );
}

/** Hands the picture to the phone's share sheet, or, where that takes none, saves it. */
export function PictureButton(props: { made: Made; label: string; class: string; onKept: () => void; onFail: () => void }) {
  const { made } = props;
  if (!canSendPicture(made))
    return (
      <a class={props.class} href={made.url} download={made.file.name} onClick={props.onKept}>
        {t("posterSave")}
      </a>
    );
  const share = async () => {
    try {
      await navigator.share({ files: [made.file], title: t("title") });
      props.onKept();
    } catch (error) {
      // (closing the share sheet isn't an error, and nothing was shared)
      if (!(error instanceof DOMException && error.name === "AbortError")) props.onFail();
    }
  };
  return (
    <button type="button" class={props.class} onClick={share}>
      <Icon name="share" size={20} />
      {props.label}
    </button>
  );
}

export function PosterSheet(props: { open: boolean; onClose: () => void; view: RoomView; practice?: boolean }) {
  const { made, failed, fail } = usePicture(props.open, () => part(() => import("../poster")).then(({ makePoster }) => makePoster(props.view)));
  const weChat = inWeChat();
  const count = () => track("share", props.practice ? "one" : "net");
  return (
    <Sheet open={props.open} title={t("share")} onClose={props.onClose} wide>
      <div class="poster">
        <PosterFrame made={made} failed={failed} alt={t("posterAlt")} onKept={count} />
        <div class="poster-side">
          <p class="sheet-text">{t(failed ? "posterFailed" : canSendPicture(made) ? "posterHint" : weChat ? "posterWeChat" : "posterHold")}</p>
          {made && !weChat && <PictureButton made={made} label={t("posterShare")} class="btn btn-primary btn-lg btn-block" onKept={count} onFail={fail} />}
        </div>
      </div>
    </Sheet>
  );
}
