import { Download, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { LapProps } from "./LapEnd";

/** Which picture: the whole street, or one drawing (its place in `pieces` on the street). */
export type Picture = { what: "street" | number; zh: boolean; lap: number; alone?: LapProps["alone"]; top: { name: string; pts: number }[]; pieces: LapProps["pieces"] };

type Made = { file: File; url: string; h: number };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * The street, or one sign on it, as a picture to keep. Handed over as the site's other pictures are: the
 * phone's own share sheet where it takes one, a download on a computer, a long press in WeChat's own
 * browser, which does neither.
 */
export function PictureSheet({ picture, onClose }: { picture: Picture | null; onClose: () => void }) {
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  // (what it says stays while it is on its way out)
  const last = useRef(picture);
  if (picture) last.current = picture;
  const zh = last.current?.zh ?? true;
  useEffect(() => {
    if (!picture) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      try {
        const whole = picture.what === "street";
        // (the sheet first: the picture takes the graphics card a moment)
        const [{ paintPoster, pictureOf }] = await Promise.all([import("./card"), new Promise((r) => setTimeout(r, 260))]);
        const canvas = await paintPoster({ zh: picture.zh, whole, lap: picture.lap, alone: picture.alone, top: picture.top, pieces: picture.pieces });
        const blob = await pictureOf(canvas);
        const url = await dataUrlOf(blob);
        if (gone) return;
        const d = new Date();
        const two = (n: number) => String(n).padStart(2, "0");
        const word = whole ? "street" : (picture.pieces[0]?.word.en ?? "drawing").replace(/\W+/g, "-").toLowerCase();
        setMade({ file: new File([blob], `changle-draw-${word}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.jpg`, { type: "image/jpeg" }), url, h: canvas.height });
        sfx.pluck(9, 0.6);
        haptic(12);
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [picture]);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("draw");
    if (how === "refused") setUnshared(true);
  };
  const hold = zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it";
  const hint = !made ? null : weChat || unshared ? hold : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;
  const whole = last.current?.what === "street";
  return (
    <Sheet
      open={!!picture}
      onClose={onClose}
      lang={zh ? "zh" : "en"}
      gel={GAME_BY_ID.draw.gel}
      title={whole ? (zh ? "你们的这条街" : "Your street") : zh ? "这块招牌" : "This sign"}
      footer={
        made && !weChat ? (
          <Button size="lg" block icon={shareable ? Share : Download} onClick={() => (shareable ? void share() : (saveFile(made.file), trackShare("draw")))}>
            {shareable ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save the picture"}
          </Button>
        ) : undefined
      }
    >
      <div className="st-picture">
        {made === null ? (
          <p className="hint">{zh ? "这台手机画不出来，截个屏也行。" : "This phone couldn't draw it. A screenshot works too."}</p>
        ) : (
          <>
            {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
            <div className="st-picture-frame" data-whole={whole ? "" : undefined}>
              {made ? <img src={made.url} alt={whole ? (zh ? "这一圈所有的画，挂在一条街上" : "All of the lap's drawings on one street") : zh ? "这幅画做成的霓虹招牌" : "The drawing as a neon sign"} width={1080} height={made.h} /> : <span role="status">{zh ? "正在通电…" : "Turning it on…"}</span>}
            </div>
            {hint && <p className={`hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
