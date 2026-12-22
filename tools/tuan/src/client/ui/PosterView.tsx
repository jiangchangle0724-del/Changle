// A poster in a sheet (a group buy's, MyOffer.tsx; a shop's, ShopPoster.tsx): drawn on the phone by `draw`,
// shown, and kept with a long press, saved or sent on. Only the merchant's pages load this.
import { useEffect, useState } from "preact/hooks";
import { inWeChat, t } from "../i18n";
import { Sheet, useLang } from "./common";

export function PosterView({ name, draw, onClose, title = t("posterTitle") }: { name: string; draw: () => Promise<Blob>; onClose: () => void; title?: string }) {
  useLang();
  return (
    <Sheet title={title} onClose={onClose}>
      <PosterPicture name={name} draw={draw} />
    </Sheet>
  );
}

/** `quiet`: there's a better way to keep it beside it. */
export function PosterPicture({ name, draw, size: [width, height] = [1080, 1440], quiet = false }: { name: string; draw: () => Promise<Blob>; size?: readonly [number, number]; quiet?: boolean }) {
  useLang();
  const [made, setMade] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const blob = await draw();
        // (a data: address, which the page's rules let a picture come from, and which WeChat saves on a long press)
        const url = await new Promise<string>((done, fail) => {
          const reader = new FileReader();
          reader.onload = () => done(String(reader.result));
          reader.onerror = () => fail(reader.error);
          reader.readAsDataURL(blob);
        });
        if (!gone) setMade({ url, file: new File([blob], `${name} ${t("posterFile")}.png`, { type: "image/png" }) });
      } catch (e) {
        console.error("tuan poster", e);
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const sendable = made !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [made.file] });
  if (failed) return <p class="problem">{t("posterFailed")}</p>;
  if (!made) return <p class="loading">{t("posterBusy")}</p>;
  return (
    <>
      <img class="poster-img" src={made.url} alt={name} width={width} height={height} />
      <p class="hint">{t("posterHold")}</p>
      {!inWeChat() && (
        <div class="row">
          <a class={quiet ? "btn btn-quiet btn-sm" : "btn btn-primary btn-sm"} href={made.url} download={made.file.name}>
            {t("posterSave")}
          </a>
          {sendable && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => void navigator.share({ files: [made.file], title: name }).catch(() => undefined)}>
              {t("posterShare")}
            </button>
          )}
        </div>
      )}
    </>
  );
}
