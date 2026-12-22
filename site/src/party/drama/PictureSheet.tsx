import { ImageDown, Share2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { dataUrlOf } from "../../lib/handOut";
import { trackShare } from "../../lib/track";
import { inWeChat } from "../../split/share";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";

/*
 * A picture the phone draws for people to keep: the night's poster (ceremony.tsx), 客厅日报's front page
 * (Paper.tsx). Drawn when it's asked for, shared or saved from here; in WeChat, whose browser has no share
 * sheet and downloads nothing, it is pressed and held instead.
 */

/** A picture's address to show, and the file to share or save. */
export type Made = { src: string; file: File };

export async function madeOf(canvas: HTMLCanvasElement, name: string): Promise<Made> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no picture");
  // (WeChat's long press doesn't take a blob: address)
  return { src: inWeChat() ? await dataUrlOf(blob) : URL.createObjectURL(blob), file: new File([blob], name, { type: "image/png" }) };
}

/** `failed`: what to say when it couldn't be drawn. */
export type Picture = { title: string; alt: string; failed: string; make: () => Promise<Made> };

/**
 * For a picture opened from something that may be gone before the sheet is closed (the paper goes with its
 * act, and the host has moved on): what opens it, and the sheet, for whoever stays.
 */
export function usePicture(): [open: (id: string, p: Picture) => void, sheet: ReactNode] {
  const [now, setNow] = useState<{ id: string; p: Picture; open: boolean } | null>(null);
  return [(id, p) => setNow({ id, p, open: true }), now && <PictureSheet key={now.id} {...now.p} open={now.open} onClose={() => setNow({ ...now, open: false })} />];
}

export function PictureSheet({ open, onClose, title, alt, failed, make }: Picture & { open: boolean; onClose: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [made, setMade] = useState<({ lang: string } & Made) | "failed" | null>(null);
  const run = useRef(0);
  const draw = () => {
    const mine = ++run.current;
    setMade(null);
    make().then(
      (m) => (run.current === mine ? setMade({ lang, ...m }) : URL.revokeObjectURL(m.src)),
      () => run.current === mine && setMade("failed"),
    );
  };
  const done = made === "failed" ? null : made;
  useEffect(() => {
    if (open && done?.lang !== lang) draw();
  }, [open, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  // (its address is good for as long as the picture is up; one still being drawn when this goes is thrown away)
  useEffect(() => () => void (done && URL.revokeObjectURL(done.src)), [done]);
  useEffect(() => () => void run.current++, []);
  const file = done?.file ?? null;
  const canShare = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: GAME_BY_ID.drama.name[lang] });
      trackShare("drama");
    } catch {
      /* the share sheet was closed */
    }
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      gel={GAME_BY_ID.drama.gel}
      title={title}
      footer={
        done && file && !inWeChat() ? (
          <div className="row dm-poster-actions">
            {canShare && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                <Share2 size={18} aria-hidden="true" /> {zh ? "发给朋友" : "Send it"}
              </button>
            )}
            <a className={`btn btn-lg ${canShare ? "btn-ghost" : "btn-primary"}`} href={done.src} download={file.name} onClick={() => trackShare("drama")}>
              <ImageDown size={18} aria-hidden="true" /> {zh ? "存到手机" : "Save it"}
            </a>
          </div>
        ) : undefined
      }
    >
      <div className="stack dm-poster">
        {!made && <Skeleton lang={lang} lines={4} height="var(--tap)" />}
        {made === "failed" && (
          <>
            <p className="hint" role="alert">
              {failed}
            </p>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={draw}>
              {zh ? "再画一次" : "Draw it again"}
            </button>
          </>
        )}
        {done && (
          <>
            <p className="hint">{inWeChat() ? (zh ? "长按图片，发给朋友或者存下来。存不了的话，截个屏也行。" : "Press and hold the picture to send it or save it. If it won't save, take a screenshot.") : zh ? "长按图片也能保存。" : "You can also press and hold it to save."}</p>
            <img className="dm-poster-img" src={done.src} alt={alt} />
          </>
        )}
      </div>
    </Sheet>
  );
}
