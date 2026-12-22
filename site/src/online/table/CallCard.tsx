import { useStore } from "../../store";
import { inviteLink } from "../config";
import { useQr } from "../qr";
import "./call-card.css";

/** The card with the table's QR code and number: in the middle of the table while the host is alone, and in 叫人. */
export function CallCard({ code }: { code: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const qr = useQr(inviteLink(code, "qr"));
  return (
    <div className="call-card" data-tap="">
      {qr ? <div className="call-qr" role="img" aria-label={zh ? "这桌的二维码" : "This table's QR code"} dangerouslySetInnerHTML={{ __html: qr }} /> : <p className="call-qr">{zh ? `扫不了就输入桌号 ${code}` : `Can't scan? Enter table ${code}`}</p>}
      <p className="call-code">
        <small>{zh ? "桌号" : "Table"}</small>
        <span className="call-number">{code}</span>
      </p>
    </div>
  );
}
