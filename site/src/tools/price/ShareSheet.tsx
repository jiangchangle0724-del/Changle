import { Download, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { trackShare } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Sheet } from "../../ui/Sheet";
import type { ShareProps } from "../PackCompare";
import type { Face } from "./jars";
import { say } from "./words";

type Made = { file: File; url: string };

const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("png"))), "image/png"));
/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/** The comparison as a picture (price/poster.ts), and the ways to hand it on: the phone's own share sheet, a download, or, in WeChat, a long press. */
export function ShareSheet({ lang, open, picture, onClose, faces }: ShareProps & { faces: Partial<Record<Face, string>> }) {
  /** being drawn (undefined), couldn't be (null), or drawn */
  const [made, setMade] = useState<Made | null | undefined>();
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setRefused(false);
    void (async () => {
      try {
        const { paintPoster } = await import("./poster");
        const png = await pngOf(await paintPoster(picture, faces));
        const url = await dataUrlOf(png);
        if (!gone) setMade({ file: new File([png], `better-buy-${new Date().toISOString().slice(0, 10)}.png`, { type: "image/png" }), url });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
    // (the picture is of what is on the shelf when the sheet opens; it can't change under it)
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const canShare = !!made && !refused && canShareFile(made.file);
  const hold = inWeChat() || refused;
  const send = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("price");
    if (how === "refused") setRefused(true);
  };
  return (
    <Sheet open={open} onClose={onClose} title={say(lang, "shareTitle")} lang={lang}>
      <div className="share-body">
        {made ? (
          <>
            {(hold || byFinger()) && <p>{say(lang, hold ? "shareHold" : "shareHoldToo")}</p>}
            <img src={made.url} alt={say(lang, "shareTitle")} width={1080} height={1440} />
          </>
        ) : (
          <div className="share-tag-wait" role="status">
            {say(lang, made === null ? "shareFailed" : "shareWait")}
          </div>
        )}
        {made && !hold && (
          <button
            type="button"
            className="shop-main"
            onClick={() => {
              if (canShare) return void send();
              saveFile(made.file);
              trackShare("price");
            }}
          >
            {canShare ? <Share aria-hidden="true" /> : <Download aria-hidden="true" />}
            {say(lang, canShare ? "shareSend" : "shareSave")}
          </button>
        )}
      </div>
    </Sheet>
  );
}
