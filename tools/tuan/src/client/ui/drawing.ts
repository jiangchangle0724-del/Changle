// A picture drawn on this phone when it's asked for (a receipt, BillSheet.tsx): as an address a page may show and WeChat
// saves on a long press, and as a file to send on.
import { useEffect, useState } from "preact/hooks";

export interface Drawn {
  /** a data: address, which the page's rules let a picture come from */
  url: string;
  name: string;
  width: number;
  height: number;
  file: File;
}

/** `share`: sends the file on, where the browser can; else null. */
export function useDrawing(name: string, draw: () => Promise<Blob>): { made: Drawn | null; failed: boolean; share: (() => void) | null } {
  const [made, setMade] = useState<Drawn | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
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
        const called = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim()}.png`;
        if (!gone) setMade({ url, name: called, width: image.naturalWidth, height: image.naturalHeight, file: new File([blob], called, { type: "image/png" }) });
      } catch (e) {
        console.error("tuan drawing", e);
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const sendable = made !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [made.file] });
  return { made, failed, share: sendable ? () => void navigator.share({ files: [made.file], title: made.name.replace(/\.png$/, "") }).catch(() => undefined) : null };
}
