// 分享战报: the result's poster (poster.ts), drawn when it's asked for, shown, and handed to the phone's own
// share sheet; where there is none (WeChat, a computer), it's saved, or pressed and held.
import { useEffect, useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { t } from "../i18n";
import { track } from "../track";
import { Icon, Sheet } from "./chrome";

export function PosterSheet(props: { open: boolean; onClose: () => void; view: RoomView; practice?: boolean }) {
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!props.open) return;
    let gone = false;
    let url = "";
    setFailed(false);
    import("../poster")
      .then(({ makePoster }) => makePoster(props.view))
      .then((file) => {
        if (gone) return;
        url = URL.createObjectURL(file);
        setMade({ file, url });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      setMade(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [props.open]);
  const canShare = !!made && !!navigator.share && !!navigator.canShare?.({ files: [made.file] });
  const count = () => track("share", props.practice ? "one" : "net");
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
          {made ? <img class="poster-picture" src={made.url} width={1080} height={1350} alt={t("posterAlt")} /> : !failed && <span class="spinner" role="status" aria-label={t("posterDrawing")} />}
        </div>
        <div class="poster-side">
          <p class="sheet-text">{failed ? t("posterFailed") : t(canShare ? "posterHint" : "posterHold")}</p>
          {made &&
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
