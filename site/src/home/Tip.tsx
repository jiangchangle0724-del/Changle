import { Check, Copy, Landmark, Send, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Confetti } from "../components/Figure";
import { Sheet } from "../components/Sheet";
import { TIP_EMAIL } from "../config";
import { copyText } from "../lib/clipboard";
import { haptic, homeSfx as sfx } from "../lib/homeAudio";
import { Tick } from "../lib/tick";
import { track } from "../lib/track";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import "./tip.css";

/**
 * The tip jar: how to send one, from 我的 (account/MeLinks.tsx) and from under the wishes. Three small
 * pictures say what to do; the first is done by the button, and then the next one lights up.
 */
export function TipSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  /** the phone wouldn't copy it: a box to copy it from by hand */
  const [stuck, setStuck] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    if (!(await copyText(TIP_EMAIL))) return setStuck(true);
    setCopied(true);
    sfx.clink();
    haptic([8, 50, 14]);
  };
  // (a way to help that costs nothing)
  const share = async () => {
    sfx.tap();
    const url = `${location.origin}/?from=friend`;
    const text = zh ? "聚会玩什么，打开就能玩，不用下载。" : "Party games that just open. Nothing to install.";
    try {
      if (navigator.share) await navigator.share({ title: "changle.ca", text, url });
      else if (!(await copyText(`${text}\n${url}`))) return;
      track("share", "invite", "-");
      setSent(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setSent(false), 2400);
    } catch {
      /* they closed the share sheet */
    }
  };
  const steps = [
    { icon: copied ? Check : Copy, text: zh ? "复制邮箱" : "Copy the email" },
    { icon: Landmark, text: <>{zh ? "打开银行 App，选" : "Open your bank app, choose"} <span>e-Transfer</span></> },
    { icon: Send, text: zh ? "粘贴，填个金额" : "Paste it, pick any amount" },
  ];
  const [name, host] = TIP_EMAIL.split("@");
  return (
    <Sheet open={open} onClose={onClose} title={ui("tipTitle")} gel="#ffb82e" art={<div className="tip-art" aria-hidden="true"><Art name="tip" set="hero" eager /></div>}>
      <div className="tip">
        <p className="tip-body">{zh ? "网站免费，没有广告。玩得开心的话，请我喝一杯，多少都行。" : "No ads, no fees. If tonight was fun, buy me a drink. Any amount is lovely."}</p>
        {TIP_EMAIL ? (
          <>
            <ol className="tip-steps">
              {steps.map(({ icon: Icon, text }, i) => (
                <li key={i} data-now={i === (copied ? 1 : 0) || undefined} data-done={(copied && i === 0) || undefined}>
                  <i aria-hidden="true">
                    <Icon />
                  </i>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
            <button type="button" className="tip-copy" onClick={() => void copy()}>
              <span>
                <small>{ui("tipTo")}</small>
                <strong>
                  {name}
                  <wbr />@{host}
                </strong>
              </span>
              <b>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? ui("tipCopied") : ui("tipCopy")}
              </b>
              {copied && <Confetti className="tip-confetti" n={18} />}
              <Tick />
            </button>
            {stuck && <input className="tip-by-hand" readOnly value={TIP_EMAIL} aria-label={ui("tipTo")} onFocus={(e) => e.target.select()} />}
            <p className="tip-next" role="status">
              {copied ? (zh ? "现在打开银行 App，粘贴就行。谢谢你！" : "Now open your bank app and paste. Thank you!") : stuck ? (zh ? "没复制成，从这里长按复制。" : "That didn't copy. Hold the address above to copy it.") : ""}
            </p>
          </>
        ) : (
          <p className="hint">{ui("tipPending")}</p>
        )}
        <button type="button" className="tip-share" onClick={() => void share()}>
          <Share2 aria-hidden="true" />
          <span>{sent ? (zh ? "谢谢你帮我们传出去" : "Thank you for passing it on") : zh ? "不花钱也能帮忙：把网站发给朋友" : "Or help for free: send the site to a friend"}</span>
        </button>
      </div>
    </Sheet>
  );
}
