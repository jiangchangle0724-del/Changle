import { Download, Share } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Lang } from "../../i18n";
import { track } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Button } from "../../ui/Button";

/** a picture drawn on this phone, ready to hand over */
export type Made = { file: File; url: string; w: number; h: number };

const pngOf = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("png"))), "image/png"));
/** (a data: address: what WeChat's long press saves and sends; it doesn't take a blob: one) */
const dataUrlOf = (b: Blob): Promise<string> =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });

/** Drawn when `open`, and again when `key` changes. undefined: on its way; null: this phone couldn't. */
export function useDrawn(open: boolean, key: string, name: string, draw: () => Promise<HTMLCanvasElement>): Made | null | undefined {
  const [made, setMade] = useState<{ key: string; is: Made | null } | null>(null);
  useEffect(() => {
    if (!open || made?.key === key) return;
    let gone = false;
    void (async () => {
      try {
        const c = await draw();
        const png = await pngOf(c);
        const url = await dataUrlOf(png);
        if (!gone) setMade({ key, is: { file: new File([png], name, { type: "image/png" }), url, w: c.width, h: c.height } });
      } catch (e) {
        console.error("picture", e);
        if (!gone) setMade({ key, is: null });
      }
    })();
    return () => {
      gone = true;
    };
    // (what it's drawn from is in the key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);
  return made?.key === key ? made.is : undefined;
}

/**
 * The picture, and how to hand it over: the phone's own share sheet where it takes pictures, a download
 * on a computer, and in WeChat, which does neither, a long press.
 */
export function Handover({ made, alt, what, lang, say, wait, children }: { made: Made | null | undefined; alt: string; /** for the daily count */ what: string; lang: Lang; /** what it's for, on a phone and on a computer */ say?: string; /** while it's being drawn */ wait?: string; /** a second button beside it */ children?: ReactNode }) {
  const zh = lang === "zh";
  const [unshared, setUnshared] = useState(false);
  useEffect(() => setUnshared(false), [made]);
  const weChat = inWeChat();
  const hold = !!made && (weChat || unshared);
  const shareable = !!made && !unshared && canShareFile(made.file);
  const send = async () => {
    if (!made) return;
    const r = await shareFile(made.file);
    if (r === "sent") track("share", what, "one");
    if (r === "refused") setUnshared(true);
  };
  const hint = hold ? (zh ? "长按图片保存，或者发给朋友" : "Press and hold the picture to save or send it") : (say ?? (byFinger() ? (zh ? "也可以长按图片保存" : "You can also press and hold the picture to save it") : ""));
  return (
    <>
      <div className="card-spot">{made ? <img className="card-pic" src={made.url} width={made.w} height={made.h} alt={alt} /> : <span className="card-pic is-waiting" role="status">{wait}</span>}</div>
      {made && hint && <p className={`card-hint${hold ? " is-loud" : ""}`}>{hint}</p>}
      <div className="card-acts">
        {!weChat &&
          (shareable || !made ? (
            <Button icon={Share} block disabled={!made} onClick={() => void send()}>
              {zh ? "发给朋友" : "Send it"}
            </Button>
          ) : (
            <Button icon={Download} block onClick={() => (saveFile(made.file), track("share", what, "one"))}>
              {zh ? "保存图片" : "Save it"}
            </Button>
          ))}
        {children}
      </div>
    </>
  );
}
