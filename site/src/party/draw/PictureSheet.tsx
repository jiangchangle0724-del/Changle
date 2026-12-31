import { Check, Download, Send, Share } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { isStaleBuild } from "../../lib/freshness";
import { oops } from "../../lib/oops";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { Sending } from "./friend/send";
import { forget, keep, thereIs, type Made, type Picture } from "./keep";
import { chainShape } from "./pass/chainShape";

export type { Picture };

/** One drawing as a link for a friend to guess, without its word (画给朋友猜, party/draw/friend): made with the sheet, so that it is there when it's asked for. */
function useGuessLink(picture: Picture | null) {
  const [link, setLink] = useState<{ send: () => Promise<Sending> } | null>(null);
  const [sent, setSent] = useState<Sending | null>(null);
  // (a page of a book of 传画 is no riddle: it goes with the rest of its book)
  const one = picture && picture.what !== "street" && !picture.pieces[0]?.chain ? picture.pieces[0] : undefined;
  const zh = picture?.zh ?? true;
  const open = !!picture;
  useEffect(() => {
    // (on its way out the sheet keeps what it shows)
    if (!open) return;
    setLink(null);
    setSent(null);
    if (!one?.ink?.length) return;
    let gone = false;
    const { ink, word } = one;
    void Promise.all([import("./friend/link"), import("./friend/send"), import("./friend/kept")]).then(
      ([{ findWord, write }, { send, wordsFor }, { rememberSent }]) => {
        const at = findWord(word);
        const code = at && write({ word: at, lines: ink });
        if (gone || !code) return;
        setLink({ send: () => (rememberSent(code, at), send(code, wordsFor(word, zh, {}))) });
      },
      () => {},
    );
    return () => {
      gone = true;
    };
    // (the same picture is put together anew each time the screen is)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, one?.key, zh]);
  return { link, sent, setSent };
}

/**
 * The street, or one sign on it, as a picture to keep. Handed over as the site's other pictures are: the
 * phone's own share sheet where it takes one, a download on a computer, a long press in WeChat's own
 * browser, which does neither. One sign can go without its word too, for a friend to guess.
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
  useLayoutEffect(() => {
    if (!picture) return;
    const there = thereIs(picture);
    setMade(there);
    setUnshared(false);
    const lights = () => {
      sfx.pluck(9, 0.6);
      haptic(12);
    };
    if (there) {
      const t = window.setTimeout(lights, 160);
      return () => window.clearTimeout(t);
    }
    let gone = false;
    void (async () => {
      try {
        const m = await keep(picture);
        if (gone) return;
        setMade(m);
        lights();
      } catch (e) {
        oops(isStaleBuild(e) ? "file" : "error", e);
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [picture]);
  useEffect(() => forget, []);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("draw");
    if (how === "refused") setUnshared(true);
  };
  const guess = useGuessLink(picture);
  const ask = async () => {
    const how = await guess.link!.send();
    if (how !== "closed") guess.setSent(how);
    haptic(12);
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
      title={whole ? (zh ? "你们的这条街" : "Your street") : last.current?.pieces[0]?.chain ? (zh ? "从头到尾" : "From start to finish") : zh ? "这块招牌" : "This sign"}
      footer={
        (made && !weChat) || guess.link ? (
          <div className="st-ways">
            {guess.link && (
              <Button size="lg" tone={weChat ? "primary" : "quiet"} block icon={guess.sent === "copied" ? Check : Send} onClick={() => void ask()}>
                {guess.sent === "copied" ? (zh ? "链接复制好了" : "Link copied") : zh ? "让朋友猜" : "Ask a friend"}
              </Button>
            )}
            {made && !weChat && (
              <Button size="lg" block icon={shareable ? Share : Download} onClick={() => (shareable ? void share() : (saveFile(made.file), trackShare("draw")))}>
                {shareable ? (zh ? "发图片" : "Send picture") : zh ? "存图片" : "Save picture"}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="st-picture">
        {made === null ? (
          <p className="hint">{zh ? "这台手机画不出来，截个屏也行。" : "This phone couldn't draw it. A screenshot works too."}</p>
        ) : (
          <>
            {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
            <div className="st-picture-frame" data-whole={whole ? "" : undefined} data-long={last.current?.pieces[0]?.chain && !whole ? chainShape(last.current.pieces[0].chain) : undefined}>
              {made ? <img src={made.url} alt={whole ? (zh ? "这一圈所有的画，挂在一条街上" : "All of the lap's drawings on one street") : zh ? "这幅画做成的霓虹招牌" : "The drawing as a neon sign"} width={1080} height={made.h} /> : <span role="status">{zh ? "正在通电…" : "Turning it on…"}</span>}
            </div>
            {hint && <p className={`hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
