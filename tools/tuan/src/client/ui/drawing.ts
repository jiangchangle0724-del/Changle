// A picture drawn on this phone when it's asked for (a receipt, BillSheet.tsx; a good to send on, ShareSheet.tsx; a poster,
// PosterView.tsx): as an address a page may show and WeChat saves on a long press, and as a file to send on.
import { useEffect, useState } from "preact/hooks";

export interface Drawn {
  /** a data: address, which the page's rules let a picture come from */
  url: string;
  name: string;
  width: number;
  height: number;
  file: File;
}

/** Whether this browser sends a picture on by itself (iPhone and Android do; WeChat's and most computers' don't). */
export const sendsPictures = (): boolean =>
  typeof navigator.canShare === "function" && navigator.canShare({ files: [new File(["\u0000"], "a.jpg", { type: "image/jpeg" })] });

export interface Drawing {
  made: Drawn | null;
  failed: boolean;
  /** sends the file on, where the browser can (true once it's gone); else null */
  share: (() => Promise<boolean>) | null;
}
/** `of`: what it's a picture of, where one can be chosen: another, and it's drawn again. */
export function useDrawing(name: string, draw: () => Promise<Blob>, of = ""): Drawing {
  const [made, setMade] = useState<Drawn | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    setMade(null);
    setFailed(false);
    void (async () => {
      try {
        const blob = await draw();
        const url = await new Promise<string>((done, fail) => {
          const reader = new FileReader();
          reader.onload = () => done(String(reader.result));
          reader.onerror = () => fail(reader.error);
          reader.readAsDataURL(blob);
        });
        const image = new Image();
        await new Promise((done, fail) => {
          [image.onload, image.onerror] = [done, fail];
          image.src = url;
        });
        const called = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim()}.${blob.type === "image/jpeg" ? "jpg" : "png"}`;
        if (!gone) setMade({ url, name: called, width: image.naturalWidth, height: image.naturalHeight, file: new File([blob], called, { type: blob.type }) });
      } catch (e) {
        console.error("tuan drawing", e);
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, [of]);
  const sendable = made !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [made.file] });
  return { made, failed, share: sendable ? () => navigator.share({ files: [made.file], title: name }).then(() => true, () => false) : null };
}
