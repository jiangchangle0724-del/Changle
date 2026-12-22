import { Download, Share } from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import type { Lang } from "../i18n";
import { dataUrlOf } from "../lib/handOut";
import { canShareFile, inWeChat, saveFile, shareFile } from "../split/share";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import "./picture-out.css";

type Out = { file: File; url: string; lang: Lang; title?: string; alt?: string };

/**
 * A picture on a sheet of its own, over whatever is up (a dialog too): pressed and held it is saved or sent.
 * Whole on the screen, so that a screenshot does as well: some WeChats on Android won't save a picture made on
 * the phone. Called, not placed: whoever has a picture to hand out (lib/handOut) needs nothing else for it.
 */
export async function showPicture(file: File, o: { lang: Lang; title?: string; alt?: string }) {
  const url = await dataUrlOf(file);
  const root = createRoot(document.createElement("div"));
  root.render(<Picture file={file} url={url} {...o} onGone={() => root.unmount()} />);
}

function Picture({ file, url, lang, title, alt, onGone }: Out & { onGone: () => void }) {
  const zh = lang === "zh";
  const [open, setOpen] = useState(true);
  const [refused, setRefused] = useState(false);
  const weChat = inWeChat();
  const shares = !refused && canShareFile(file);
  const close = () => {
    setOpen(false);
    // (once it has gone down)
    window.setTimeout(onGone, 700);
  };
  const go = async () => {
    if (!shares) return saveFile(file);
    if ((await shareFile(file)) === "refused") setRefused(true);
  };
  return (
    <Sheet
      open={open}
      onClose={close}
      lang={lang}
      title={title ?? (zh ? "图做好了" : "Here it is")}
      footer={
        weChat ? undefined : (
          <Button size="lg" block icon={shares ? Share : Download} onClick={() => void go()}>
            {shares ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save the picture"}
          </Button>
        )
      }
    >
      <div className="picture-out">
        <img src={url} alt={alt ?? title ?? (zh ? "做好的图" : "The picture")} />
        <p className="hint">
          <i aria-hidden="true" />
          {zh ? "长按图片，发给朋友或者存下来" : "Press and hold the picture to send it or save it"}
        </p>
        {weChat && <p className="hint">{zh ? "存不了的话，截个屏也行" : "If it won't save, a screenshot does it too"}</p>}
      </div>
    </Sheet>
  );
}
