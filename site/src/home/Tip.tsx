import { Check, Copy, Landmark, Send, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Confetti } from "../components/Figure";
import { Sheet } from "../components/Sheet";
import { TIP_EMAIL } from "../config";
import { copyText } from "../lib/clipboard";
import { haptic, homeSfx as sfx } from "../lib/homeAudio";
import { passOn } from "../lib/passOn";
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
  const { lang } = useStore();
  const zh = lang === "zh";
  const [copied, setCopied] = useState(false);
  /** the site passed on: how that went, for a moment */
  const [sent, setSent] = useState<"shared" | "copied">();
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
    const how = await passOn(zh ? "聚会玩什么，打开就能玩，不用下载。" : "Party games that just open. Nothing to install.", `${location.origin}/?from=friend`);
    if (how === "no") return;
    track("share", "invite", "-");
    setSent(how);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSent(undefined), 2400);
  };
  const steps = [
    { icon: copied ? Check : Copy, text: zh ? "复制邮箱" : "Copy the email" },
    { icon: Landmark, text: <>{zh ? "打开银行 App，选" : "Open your bank app, choose"} <span>e-Transfer</span></> },
    { icon: Send, text: zh ? "粘贴，填个金额" : "Paste it, pick any amount" },
  ];
  const [name, host] = TIP_EMAIL.split("@");
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "请 Steve 喝一杯" : "Buy Steve a drink"} gel="#ffb82e" art={<div className="tip-art" aria-hidden="true"><Art name="tip" set="hero" eager /></div>}>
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
                <small>{zh ? "转到这个邮箱" : "Send to"}</small>
                <strong>
                  {name}
                  <wbr />@{host}
                </strong>
              </span>
              <b>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? (zh ? "复制好了" : "Copied") : zh ? "复制邮箱" : "Copy email"}
              </b>
              {copied && <Confetti className="tip-confetti" n={18} />}
              <Tick />
            </button>
            {stuck && <input className="tip-by-hand" readOnly value={TIP_EMAIL} aria-label={zh ? "转到这个邮箱" : "Send to"} onFocus={(e) => e.target.select()} />}
            <p className="tip-next" role="status">
              {copied ? (zh ? "现在打开银行 App，粘贴就行。谢谢你！" : "Now open your bank app and paste. Thank you!") : stuck ? (zh ? "没复制成，从这里长按复制。" : "That didn't copy. Hold the address above to copy it.") : ""}
            </p>
          </>
        ) : (
          <p className="hint">{zh ? "收款邮箱还在设置，过几天再来。" : "The e-Transfer address is being set up. Check back soon."}</p>
        )}
        <button type="button" className="tip-share" onClick={() => void share()}>
          <Share2 aria-hidden="true" />
          <span>{sent === "copied" ? (zh ? "链接复制好了，发给朋友吧" : "Link copied. Send it to a friend") : sent ? (zh ? "谢谢你帮我们传出去" : "Thank you for passing it on") : zh ? "不花钱也能帮忙：把网站发给朋友" : "Or help for free: send the site to a friend"}</span>
        </button>
      </div>
    </Sheet>
  );
}
