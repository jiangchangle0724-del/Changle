// 分享战报: the result's poster (poster.ts), drawn when it's asked for, shown, and handed to the phone's own
// share sheet; where there is none it's saved (a computer), or pressed and held (WeChat, which does neither
// of the others: a button there did nothing at all).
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

export function PosterSheet(props: { open: boolean; onClose: () => void; view: RoomView; practice?: boolean }) {
  const [made, setMade] = useState<{ file: File; url: string; picture: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!props.open) return;
    let gone = false;
    let url = "";
    setFailed(false);
    part(() => import("../poster"))
      .then(({ makePoster }) => makePoster(props.view))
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
  }, [props.open]);
  const weChat = inWeChat();
  const canShare = !!made && !weChat && !!navigator.share && !!navigator.canShare?.({ files: [made.file] });
  const count = () => track("share", props.practice ? "one" : "net");
  const holding = useRef(0);
  const letGo = () => window.clearTimeout(holding.current);
  const press = weChat ? { onTouchStart: () => (holding.current = window.setTimeout(count, HELD_MS)), onTouchEnd: letGo, onTouchMove: letGo } : {};
  const share = async () => {
    if (!made) return;
    try {
      await navigator.share({ files: [made.file], title: t("title") });
      count();
    } catch (error) {
      // (closing the share sheet isn't an error, and nothing was shared)
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    }
  };
  return (
    <Sheet open={props.open} title={t("share")} onClose={props.onClose} wide>
      <div class="poster">
        <div class={`poster-frame${made ? "" : " is-drawing"}`}>
          {made ? <img class="poster-picture" src={made.picture} width={1080} height={1350} alt={t("posterAlt")} {...press} /> : !failed && <span class="spinner" role="status" aria-label={t("posterDrawing")} />}
        </div>
        <div class="poster-side">
          <p class="sheet-text">{t(failed ? "posterFailed" : canShare ? "posterHint" : weChat ? "posterWeChat" : "posterHold")}</p>
          {made &&
            !weChat &&
            (canShare ? (
              <button type="button" class="btn btn-primary btn-lg btn-block" onClick={share}>
                <Icon name="share" size={20} />
                {t("posterShare")}
              </button>
            ) : (
              <a class="btn btn-primary btn-lg btn-block" href={made.url} download={made.file.name} onClick={count}>
                {t("posterSave")}
              </a>
            ))}
        </div>
      </div>
    </Sheet>
  );
}
