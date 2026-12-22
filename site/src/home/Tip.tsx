import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Sheet } from "../components/Sheet";
import { TIP_EMAIL } from "../config";
import { homeSfx as sfx } from "../lib/homeAudio";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import "./tip.css";

/** The tip jar: how to send one, from 我的 (account/MeLinks.tsx). */
export function TipSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ui } = useStore();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(TIP_EMAIL);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = TIP_EMAIL;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* the address is on screen */
      }
      ta.remove();
    }
    setCopied(true);
    sfx.pop();
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Sheet open={open} onClose={onClose} title={ui("tipTitle")} gel="#ffb82e" art={<div className="tip-art" aria-hidden="true"><Art name="tip" set="hero" eager /></div>}>
      <div className="tip">
        <p className="tip-body">{ui("tipBody")}</p>
        {TIP_EMAIL ? (
          <>
            <div className="tip-card">
              <span className="field-label">{ui("tipTo")}</span>
              <p className="tip-email">{TIP_EMAIL}</p>
              <button type="button" className="btn btn-primary btn-block" onClick={copy}>
                {copied ? <Check size={18} /> : <Copy size={18} />}
                {copied ? ui("tipCopied") : ui("tipCopy")}
              </button>
            </div>
            <p className="hint">{ui("tipSteps")}</p>
          </>
        ) : (
          <p className="tip-card hint">{ui("tipPending")}</p>
        )}
        <p className="tip-thanks">{ui("tipThanks")}</p>
      </div>
    </Sheet>
  );
}
