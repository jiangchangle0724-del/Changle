/**
 * A picture to send, in a sheet (邀请图, 结清图, 两清图, 回顾图): made each time it opens and again only when what
 * is on it changes (`content`), and sent whichever way the phone can (share.ts).
 *
 * Where the phone can share a picture (iPhone's Safari, Android's Chrome), 发给朋友 opens the phone's
 * own share sheet, and the group's chat app is in it. WeChat's own browser can't: there a long press
 * on the picture is how it is sent or saved, so the picture is the one thing in 两清 that a long press
 * opens a menu on (split.css). A computer saves it as a file.
 */
import { Download, Share } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { track } from "../lib/track";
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
  onMade,
  onSent,
  children,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  title: string;
  /** what it says when the phone can't draw it */
  failed: Word;
  /** what is on the picture, as text: a new picture is made only when this changes */
  content: string;
  /** draws it as of now, and says what it says (read out in its place) */
  make: (at: number) => Promise<{ canvas: HTMLCanvasElement; text: string }>;
  /** one is made, and there to be sent */
  onMade?: (at: number) => void;
  /** it went out: shared, or saved to be sent */
  onSent?: () => void;
  /** what is under the main button; without it, 好了 */
  children?: ReactNode;
}) {
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't (not just closed by its owner) */
  const [unshared, setUnshared] = useState(false);
  const latest = useRef({ make, onMade });
  latest.current = { make, onMade };
  // (before the sheet is seen: the picture it had the last time never shows for a moment as if it were this one)
  useLayoutEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      const at = Date.now();
      try {
        const { canvas, text } = await latest.current.make(at);
        const png = await pngOf(canvas);
        const url = await dataUrlOf(png);
        if (gone) return;
        setMade({ file: new File([png], datedName(at, "png"), { type: "image/png" }), url, width: canvas.width, height: canvas.height, text });
        latest.current.onMade?.(at);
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
  // closed without sending: nothing to say; refused, and the picture is to be held (or saved) instead
  const share = async () => {
    if (!made) return;
    const result = await shareFile(made.file);
    if (result === "sent") {
      track("share", "split");
      onSent?.();
    }
    if (result === "refused") setUnshared(true);
  };
  const save = () => {
    if (!made) return;
    saveFile(made.file);
    track("share", "split");
    onSent?.();
  };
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
            <Button size="lg" block icon={Download} onClick={save}>
              {say(lang, "pictureSave")}
            </Button>
          )}
          {children ?? (
            <Button tone="quiet" block onClick={onClose}>
              {say(lang, "ok")}
            </Button>
          )}
        </div>
      }
    >
      {made === undefined ? (
        <Skeleton lang={lang} lines={6} slowText={say(lang, "slow")} />
      ) : made === null ? (
        <p className="split-note">{say(lang, failed)}</p>
      ) : (
        <div className={made.height <= made.width * 1.4 ? "split-picture is-short" : "split-picture"}>
          {/* (above the picture: a long one runs past the bottom of the sheet) */}
          {hint && <p className={hint === "pictureHold" ? "split-picture-hint is-loud" : "split-picture-hint"}>{say(lang, hint)}</p>}
          <img src={made.url} alt={made.text} width={made.width} height={made.height} />
        </div>
      )}
    </Sheet>
  );
}
