import { ImageDown, Share2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { trackShare } from "../../lib/track";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";

/*
 * A picture the phone draws for people to keep: the night's poster (ceremony.tsx), 客厅日报's front page
 * (Paper.tsx). Drawn when it's asked for, shared or saved from here; on WeChat, a long press saves it.
 */

/** A picture's address to show, and the file to share or save. */
export type Made = { src: string; file: File };

export async function madeOf(canvas: HTMLCanvasElement, name: string): Promise<Made> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no picture");
  return { src: URL.createObjectURL(blob), file: new File([blob], name, { type: "image/png" }) };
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
  const [state, setState] = useState<"drawing" | "ready" | "failed">("drawing");
  const made = useRef<({ lang: string } & Made) | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (made.current) URL.revokeObjectURL(made.current.src);
      made.current = null;
    };
  }, []);
  const draw = async () => {
    if (made.current?.lang === lang) return;
    setState("drawing");
    try {
      const m = await make();
      if (!live.current) return URL.revokeObjectURL(m.src);
      if (made.current) URL.revokeObjectURL(made.current.src);
      made.current = { lang, ...m };
      setState("ready");
    } catch {
      made.current = null;
      if (live.current) setState("failed");
    }
  };
  useEffect(() => {
    if (open) void draw();
  }, [open, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const file = made.current?.file ?? null;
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
        state === "ready" && file ? (
          <div className="row dm-poster-actions">
            {canShare && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                <Share2 size={18} aria-hidden="true" /> {zh ? "发给朋友" : "Send it"}
              </button>
            )}
            <a className={`btn btn-lg ${canShare ? "btn-ghost" : "btn-primary"}`} href={made.current!.src} download={file.name} onClick={() => trackShare("drama")}>
              <ImageDown size={18} aria-hidden="true" /> {zh ? "存到手机" : "Save it"}
            </a>
          </div>
        ) : undefined
      }
    >
      <div className="stack dm-poster">
        {state === "drawing" && <Skeleton lang={lang} lines={4} height="var(--tap)" />}
        {state === "failed" && (
          <>
            <p className="hint" role="alert">
              {failed}
            </p>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void draw()}>
              {zh ? "再画一次" : "Draw it again"}
            </button>
          </>
        )}
        {state === "ready" && made.current && (
          <>
            <p className="hint">{zh ? "在微信里，长按图片就能保存。" : "In WeChat, press and hold the picture to save it."}</p>
            <img className="dm-poster-img" src={made.current.src} alt={alt} />
          </>
        )}
      </div>
    </Sheet>
  );
}
