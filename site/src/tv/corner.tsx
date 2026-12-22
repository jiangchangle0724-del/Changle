import { QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import { inviteLink } from "../online/config";
import { useStore } from "../store";
import { siteHost, useQr } from "./parts";

/** How long the big code stays up once someone has asked for it. */
const CODE_MS = 20000;

/**
 * During a game: where to sit down, in a corner, for anyone arriving late. In words that can be read from the
 * sofa: a QR code this small could only be scanned with a phone held up to the screen. A click on it (whoever is
 * at the computer, or a remote's OK) puts the code up big enough to scan from where they stand.
 */
export function TvCorner({ code }: { code: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const qr = useQr(inviteLink(code, "qr"));
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => setOpen(false), CODE_MS);
    return () => window.clearTimeout(id);
  }, [open]);
  return (
    <button type="button" className={`tv-corner ${open ? "is-open" : ""}`} aria-expanded={open} aria-label={zh ? `桌号 ${code}，${open ? "收起二维码" : "点开二维码"}` : `Table ${code}: ${open ? "put the QR code away" : "show the QR code"}`} onClick={() => setOpen(!open)}>
      {open ? (
        <span className="tv-corner-qr" dangerouslySetInnerHTML={{ __html: qr }} />
      ) : (
        <span className="tv-corner-more" aria-hidden="true">
          <QrCode size={26} strokeWidth={2.4} />
        </span>
      )}
      <span className="tv-corner-label">{open ? (zh ? "扫码入座，下一局一起玩" : "Scan to sit down for the next game") : siteHost()}</span>
      <span className="tv-corner-code tabular">{code}</span>
    </button>
  );
}
