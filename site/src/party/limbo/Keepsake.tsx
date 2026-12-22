/**
 * 存海报: the button under the standings, and the sheet it opens. The picture is made when it's asked
 * for (poster.ts, loaded then), out of the stage as it stands. Handing it over works as the site's
 * other posters do: the phone's own share sheet where it takes a picture (iPhone's Safari, Android's
 * Chrome), a download on a computer, and in WeChat's own browser, which does neither, a long press.
 */
import { Download, ImageDown, Share } from "lucide-react";
import { useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { Poster } from "./poster";

type Made = { file: File; url: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

const two = (n: number) => String(n).padStart(2, "0");

/** `poster`: what goes on it. `onOpen`: the sheet is up (the stage behind goes back to the champion, who the picture is of), or away again. */
export function Keepsake({ poster, onOpen }: { poster: () => Poster; onOpen?: (open: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);

  const latest = useRef(poster);
  latest.current = poster;
  const make = async () => {
    setOpen(true);
    onOpen?.(true);
    setMade(undefined);
    setUnshared(false);
    try {
      // (the champion back on the stage, with some paper in the air again)
      const [{ paintPoster, pictureOf }] = await Promise.all([import("./poster"), new Promise((r) => setTimeout(r, 480))]);
      const blob = await pictureOf(await paintPoster(latest.current()));
      const url = await dataUrlOf(blob);
      const d = new Date();
      setMade({ file: new File([blob], `changle-limbo-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.jpg`, { type: "image/jpeg" }), url });
      sfx.pluck(9, 0.6);
      haptic(12);
    } catch {
      setMade(null);
    }
  };

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("limbo");
    if (how === "refused") setUnshared(true);
  };
  const hold = zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it";
  const hint = !made ? null : weChat || unshared ? hold : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;

  return (
    <>
      <button type="button" className="btn btn-lg lb-quiet lb-keep" onClick={() => void make()}>
        <ImageDown size={20} aria-hidden="true" />
        {zh ? "存海报" : "Poster"}
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          onOpen?.(false);
        }}
        lang={lang}
        gel={GAME_BY_ID.limbo.gel}
        title={zh ? "今晚的海报" : "Tonight's poster"}
        footer={
          made && !weChat ? (
            <Button size="lg" block icon={shareable ? Share : Download} onClick={() => (shareable ? void share() : (saveFile(made.file), trackShare("limbo")))}>
              {shareable ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save the picture"}
            </Button>
          ) : undefined
        }
      >
        <div className={`lb-poster ${made ? "is-made" : ""}`}>
          {made === null ? (
            <p className="hint">{zh ? "这台手机画不出海报，截个屏也行。" : "This phone couldn't draw the poster. A screenshot works too."}</p>
          ) : (
            <>
              {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
              <div className="lb-poster-frame">{made ? <img src={made.url} alt={zh ? "今晚的海报" : "Tonight's poster"} width={1080} height={1440} /> : <span role="status">{zh ? "正在画…" : "Drawing it…"}</span>}</div>
              {hint && <p className={`hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
