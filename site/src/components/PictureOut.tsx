import { Download, Share } from "lucide-react";
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Lang } from "../i18n";
import { dataUrlOf } from "../lib/handOut";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../split/share";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import "./picture-out.css";

type Words = { lang: Lang; title?: string; alt?: string; onShown?: () => void };

/**
 * A picture on a sheet of its own, over whatever is up (a dialog too): to see, to send, to save; pressed and held it
 * can be sent or saved as well. Whole on the screen, so that a screenshot does too: some WeChats on Android won't
 * save a picture made on the phone. Called, not placed: whoever has a picture to hand out (lib/handOut) needs
 * nothing else for it. True once it was sent, saved or held; false when it is closed before that.
 */
export async function showPicture(file: File, o: Words): Promise<boolean> {
  const url = await dataUrlOf(file);
  // (there from the first frame: the sheet comes up with it, at its full height)
  const picture = new Image();
  picture.src = url;
  await picture.decode().catch(() => {});
  return new Promise((out) => {
    const root = createRoot(document.createElement("div"));
    root.render(<Picture file={file} url={url} {...o} onOut={() => out(true)} onClosed={() => out(false)} onGone={() => root.unmount()} />);
    o.onShown?.();
  });
}

function Picture({ file, url, lang, title, alt, onOut, onClosed, onGone }: Words & { file: File; url: string; onOut: () => void; onClosed: () => void; onGone: () => void }) {
  const zh = lang === "zh";
  const [open, setOpen] = useState(true);
  const [refused, setRefused] = useState(false);
  const [saved, setSaved] = useState(false);
  const holding = useRef(0);
  const weChat = inWeChat();
  const shares = !refused && canShareFile(file);
  const close = () => {
    setOpen(false);
    onClosed();
    // (once it has gone down)
    window.setTimeout(onGone, 700);
  };
  const go = async () => {
    if (shares) {
      const how = await shareFile(file);
      if (how === "sent") onOut();
      if (how === "refused") setRefused(true);
      return;
    }
    saveFile(file);
    onOut();
    setSaved(true);
  };
  const release = () => window.clearTimeout(holding.current);
  return (
    <Sheet
      open={open}
      onClose={close}
      lang={lang}
      title={title ?? (zh ? "图做好了" : "Here it is")}
      footer={
        weChat ? undefined : (
          <Button size="lg" block icon={shares ? Share : Download} onClick={() => void go()}>
            {shares ? (zh ? "发给朋友" : "Send it") : saved ? (zh ? "再存一次" : "Save it again") : zh ? "保存图片" : "Save the picture"}
          </Button>
        )
      }
    >
      <div className="picture-out">
        <img
          src={url}
          alt={alt ?? title ?? (zh ? "做好的图" : "The picture")}
          onPointerDown={() => (holding.current = window.setTimeout(onOut, 500))}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        />
        {(weChat || byFinger()) && (
          <p className="hint" data-loud={weChat || !shares || undefined}>
            <i aria-hidden="true" />
            {weChat || !shares ? (zh ? "长按图片，发给朋友或者存下来" : "Press and hold the picture to send it or save it") : zh ? "长按图片也能存" : "Press and hold it to save it"}
          </p>
        )}
        {weChat && <p className="hint">{zh ? "存不了的话，截个屏也行" : "If it won't save, a screenshot does it too"}</p>}
      </div>
    </Sheet>
  );
}
