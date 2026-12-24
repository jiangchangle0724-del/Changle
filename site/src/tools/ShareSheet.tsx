import { Check, Copy, Download, Share } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import { copyText } from "../games/wheel/copyText";
import type { Lang } from "../i18n";
import { track } from "../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../split/share";
import type { ToolId } from "./ids";

/** A picture as a data: address: WeChat's long press doesn't take a blob: one. */
const addressOf = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });

const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));

/**
 * What a tool shows, to send: its picture, and the same in words with the link. A phone that can
 * share a picture opens its own share sheet; in WeChat the picture is held; a computer saves it.
 * `more`: another way, under those.
 */
export function ShareSheet({ open, onClose, lang, tool, title, make, text, more }: { open: boolean; onClose: () => void; lang: Lang; tool: ToolId; title: string; make: () => Promise<HTMLCanvasElement>; text: string; more?: ReactNode }) {
  const zh = lang === "zh";
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<{ file: File; url: string; width: number; height: number } | null | undefined>(undefined);
  const [refused, setRefused] = useState(false);
  const [copied, setCopied] = useState(false);
  const draw = useRef(make);
  draw.current = make;
  useLayoutEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setRefused(false);
    setCopied(false);
    void (async () => {
      try {
        const canvas = await draw.current();
        const png = await pngOf(canvas);
        const url = await addressOf(png);
        if (!gone) setMade({ file: new File([png], `changle-${tool}.png`, { type: "image/png" }), url, width: canvas.width, height: canvas.height });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [open, tool]);

  const sendable = !!made && !refused && canShareFile(made.file);
  const weChat = inWeChat();
  const send = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") track("share", tool);
    if (how === "refused") setRefused(true);
  };
  const copy = async () => {
    if (!(await copyText(text))) return;
    track("share", tool);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="share">
        {made ? (
          <img className="share-pic" src={made.url} width={made.width} height={made.height} alt={text} />
        ) : made === undefined ? (
          <div className="share-pic share-wait" aria-busy="true" />
        ) : (
          <p className="share-none">{zh ? "这台手机画不出图，可以复制文字发出去。" : "This phone couldn't draw the picture. Copy the words instead."}</p>
        )}
        {made && (weChat || refused || byFinger()) && <p className="share-hint">{zh ? "长按图片，也能保存或转发" : "Press and hold the picture to save or forward it"}</p>}
        <div className="share-ways">
          {sendable ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => void send()}>
              <Share size={20} aria-hidden="true" />
              {zh ? "发给朋友" : "Send it"}
            </button>
          ) : (
            made &&
            !weChat && (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  saveFile(made.file);
                  track("share", tool);
                }}
              >
                <Download size={20} aria-hidden="true" />
                {zh ? "存下图片" : "Save the picture"}
              </button>
            )
          )}
          <button type="button" className="btn btn-quiet btn-lg" onClick={() => void copy()}>
            {copied ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
            <span role="status">{copied ? (zh ? "复制好了" : "Copied") : zh ? "复制文字和链接" : "Copy words and link"}</span>
          </button>
        </div>
        {more}
      </div>
    </Sheet>
  );
}
