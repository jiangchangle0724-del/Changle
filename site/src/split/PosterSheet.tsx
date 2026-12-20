/**
 * A picture to send, in a sheet (两清时刻's, 账本回顾's): made each time it opens and again only when
 * what is on it changes (`content`), shown whole, and sent the way 结清图 is (share.ts): the phone's
 * share sheet where it takes a file, saved where it doesn't, and in WeChat held down to send or save.
 */
import { Download, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { pngOf } from "./paint";
import { byFinger, canShareFile, datedName, inWeChat, saveFile, shareFile } from "./share";
import { say, type Word } from "./words";

type Made = { file: File; url: string; width: number; height: number; text: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

export function PosterSheet({
  open,
  onClose,
  lang,
  title,
  failed,
  content,
  make,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  title: string;
  /** what it says when the phone can't draw it */
  failed: Word;
  /** what is on the picture, as text: a new picture is made only when this changes */
  content: string;
  /** draws it, and says what it says (read out in its place) */
  make: () => Promise<{ canvas: HTMLCanvasElement; text: string }>;
}) {
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  const [unshared, setUnshared] = useState(false);
  const latest = useRef(make);
  latest.current = make;
  useEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      try {
        const { canvas, text } = await latest.current();
        const png = await pngOf(canvas);
        const url = await dataUrlOf(png);
        if (!gone) setMade({ file: new File([png], datedName(Date.now(), "png"), { type: "image/png" }), url, width: canvas.width, height: canvas.height, text });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [open, content]);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => made && (await shareFile(made.file)) === "refused" && setUnshared(true);
  const hint = !made ? null : shareable ? "pictureHoldToo" : weChat || unshared ? "pictureHold" : byFinger() ? "pictureHoldToo" : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={title}
      footer={
        <div className="split-picture-actions">
          {made && shareable && (
            <Button size="lg" block icon={Share} onClick={() => void share()}>
              {say(lang, "pictureShare")}
            </Button>
          )}
          {made && !shareable && !weChat && (
            <Button size="lg" block icon={Download} onClick={() => saveFile(made.file)}>
              {say(lang, "pictureSave")}
            </Button>
          )}
          <Button tone="quiet" block onClick={onClose}>
            {say(lang, "ok")}
          </Button>
        </div>
      }
    >
      {made === undefined ? (
        <Skeleton lang={lang} lines={6} slowText={say(lang, "slow")} />
      ) : made === null ? (
        <p className="split-note">{say(lang, failed)}</p>
      ) : (
        <div className={made.height <= made.width * 1.3 ? "split-picture is-short" : "split-picture"}>
          {hint && <p className={hint === "pictureHold" ? "split-picture-hint is-loud" : "split-picture-hint"}>{say(lang, hint)}</p>}
          <img src={made.url} alt={made.text} width={made.width} height={made.height} />
        </div>
      )}
    </Sheet>
  );
}
