import { Check, Link2, Share2, Tv } from "lucide-react";
import { useEffect } from "react";
import { Sheet } from "../components/Sheet";
import { useStore } from "../store";
import { useRoom } from "./RoomContext";
import { canShare, useInvite } from "./share";
import { CallCard } from "./table/CallCard";
import { CallFriends } from "./table/CallFriends";

/**
 * 叫人: the table's QR code at the size of a hand to hold out, and the link to send. While it is open, a big screen
 * that shows this table holds the code up as well, for whoever is standing further away (tv/corner.tsx).
 */
export function InviteSheet({ open, onClose, code }: { open: boolean; onClose: () => void; code: string }) {
  const { ui, lang } = useStore();
  const { copied, copy, share } = useInvite(code, lang);
  const zh = lang === "zh";
  const { room, act } = useRoom();
  const tv = !!room && (room.screens > 0 || room.seats.some((s) => s.watch && s.on));
  const call = open && tv;
  useEffect(() => {
    if (!call) return;
    act({ a: "call", on: true });
    return () => act({ a: "call", on: false });
  }, [call, act]);
  return (
    <Sheet open={open} onClose={onClose} title={ui("invite")}>
      <div className="call">
        <CallCard code={code} />
        {tv && (
          <p className="call-tv">
            <Tv size={19} aria-hidden="true" />
            {zh ? "大屏上也亮出来了，隔着桌子也能扫" : "Up on the big screen too. Easy to scan from afar"}
          </p>
        )}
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
