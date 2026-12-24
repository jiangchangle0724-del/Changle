import { Download, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import type { PosterInput, TableInput } from "./poster";
import { trouble } from "./trouble";
import "./poster.css";

type Made = { file: File; url: string; width: number; height: number };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * 战报: a finished round as one picture, handed over as the 颁奖海报 is (party/superlatives/PosterSheet):
 * the phone's own share sheet, a download on a computer, a long press in WeChat's own browser.
 */
export function PosterSheet({ open, onClose, input, net = false }: { open: boolean; onClose: () => void; input: () => PosterInput | TableInput; net?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  useEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      try {
        const { paintPoster, paintTable, pngOf, posterName } = await import("./poster");
        const of = input();
        const canvas = await ("table" in of ? paintTable(of) : paintPoster(of));
        const png = await pngOf(canvas);
        const url = await dataUrlOf(png);
        if (!gone) setMade({ file: new File([png], posterName(Date.now()), { type: "image/png" }), url, width: canvas.width, height: canvas.height });
      } catch (e) {
        if (gone) return;
        setMade(null);
        trouble("no picture of the round", e);
      }
    })();
    return () => {
      gone = true;
    };
    // (the poster is of the round as it stood when the sheet opened)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") track("share", "postit", net ? "net" : "one");
    if (how === "refused") setUnshared(true);
  };
  const hold = zh ? "长按图片保存，或者发给朋友" : "Press and hold the picture to save it or send it";
  const holdToo = zh ? "也可以长按图片保存" : "You can also press and hold the picture to save it";
  const hint = !made ? null : weChat || unshared ? hold : shareable || byFinger() ? holdToo : null;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="brain"
      gel={GAME_BY_ID.postit.gel}
      title={zh ? "这轮的战报" : "Share the round"}
      footer={
        made ? (
          <div className="pi-poster-actions">
            {shareable && (
              <Button size="lg" block icon={Share} onClick={() => void share()}>
                {zh ? "发给朋友" : "Send it"}
                <Tick />
              </Button>
            )}
            {!shareable && !weChat && (
              <Button
                size="lg"
                block
                icon={Download}
                onClick={() => {
                  saveFile(made.file);
                  track("share", "postit", net ? "net" : "one");
                }}
              >
                {zh ? "保存图片" : "Save the picture"}
                <Tick />
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {made === undefined ? (
        <Skeleton lang={lang} lines={6} />
      ) : made === null ? (
        <p className="hint">{zh ? "这台手机画不出来。截个屏也行。" : "This phone couldn't draw it. A screenshot works too."}</p>
      ) : (
        <div className="pi-poster">
          {hint && <p className={weChat || unshared ? "is-loud" : ""}>{hint}</p>}
          <img src={made.url} alt={zh ? "这轮的战报：谁猜对几个" : "This round as a picture: who got how many"} width={made.width} height={made.height} />
        </div>
      )}
    </Sheet>
  );
}
