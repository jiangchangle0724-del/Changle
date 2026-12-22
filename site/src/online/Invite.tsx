import { Check, Link2, Share2 } from "lucide-react";
import { Sheet } from "../components/Sheet";
import { useStore } from "../store";
import { canShare, useInvite } from "./share";
import { useRoom } from "./RoomContext";
import { CallCard } from "./table/CallCard";
import { CallFriends } from "./table/CallFriends";

/** 叫人: the table's QR code at the size of a hand to hold out, and the link to send. */
export function InviteSheet({ open, onClose, code }: { open: boolean; onClose: () => void; code: string }) {
  const { ui, lang } = useStore();
  const { copied, copy, share } = useInvite(code, lang);
  const zh = lang === "zh";
  const { room } = useRoom();
  return (
    <Sheet open={open} onClose={onClose} title={ui("invite")}>
      <div className="call">
        <CallCard code={code} />
        <p className="hint">{zh ? "用手机相机或微信扫一下就能坐下，不用注册，不用下载" : "Scan it with a phone's camera to sit down. No account, no download"}</p>
        <div className="call-go">
          <button type="button" className={`btn btn-lg ${canShare() ? "btn-ghost" : "btn-primary btn-block"}`} onClick={() => void copy()}>
            {copied ? <Check size={19} aria-hidden="true" /> : <Link2 size={19} aria-hidden="true" />}
            {copied ? ui("copied") : ui("copyLink")}
          </button>
          {canShare() && (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
              <Share2 size={19} aria-hidden="true" />
              {zh ? "发给朋友" : "Send it"}
            </button>
          )}
        </div>
        {open && <CallFriends code={code} seats={room?.seats ?? []} />}
      </div>
    </Sheet>
  );
}
