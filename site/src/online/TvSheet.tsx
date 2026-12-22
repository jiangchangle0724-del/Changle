import { ExternalLink, MonitorSmartphone, Tv } from "lucide-react";
import { seatColor } from "../account/Avatar";
import { Sheet } from "../components/Sheet";
import { haptic, sfx } from "../lib/sfx";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { useRoom } from "./RoomContext";
import { Guest } from "./table/Guest";

/** iPhone or iPad (an iPad says it's a Mac, with a touch screen). */
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * 投到电视: the table's own big screen in a TV's or a computer's browser, or a phone that shows the big
 * screen's view to be mirrored. The host picks whose phone (Steve 2026-11-18); anyone can pick their own.
 */
export function TvSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { room, me, isHost, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  if (!room) return null;
  const mine = room.seats.find((s) => s.id === me);
  const phones = isHost ? room.seats : mine ? [mine] : [];
  const host = window.location.host.replace(/^www\./, "");
  const pick = (s: SeatView) => {
    sfx.tap();
    haptic(10);
    act(s.id === me ? { a: "watch", on: !s.watch } : { a: "watch", pid: s.id, on: !s.watch });
  };
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "投到电视" : "On the TV"}>
      <div className="cast">
        <section className={`cast-way ${room.screens ? "is-on" : ""}`}>
          <Tv aria-hidden="true" />
          <div>
            <h3>{room.screens ? (zh ? "电视正在显示这桌" : "A TV is showing this table") : zh ? "电视或电脑能上网" : "The TV or a computer has a browser"}</h3>
            <p>{zh ? "在它的浏览器里打开" : "Open this in it"}</p>
            <strong>
              {host}/tv/<wbr />
              {room.code}
            </strong>
            {window.matchMedia("(min-width: 900px) and (hover: hover)").matches && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.open(`${window.location.origin}/tv/${room.code}`, "_blank")}>
                <ExternalLink size={16} aria-hidden="true" />
                {zh ? "就在这台电脑打开" : "Open it on this computer"}
              </button>
            )}
          </div>
        </section>

        <section className={`cast-way ${room.seats.some((s) => s.watch) ? "is-on" : ""}`}>
          <MonitorSmartphone aria-hidden="true" />
          <div>
            <h3>{zh ? "用一台手机投屏" : "Mirror a phone"}</h3>
            <p>{zh ? "这台手机改成大屏画面，不参加游戏" : "That phone shows the big screen's view and sits the games out"}</p>
            <ul className="cast-phones">
              {phones.map((s) => (
                <li key={s.id}>
                  <button type="button" className="ts-person cast-phone" aria-pressed={!!s.watch} onClick={() => pick(s)}>
                    <Guest c={seatColor(s)} hat={s.h} crown={s.id === room.host} mood={s.on ? "idle" : "sleep"} />
                    <b>{s.id === me ? (zh ? "我的手机" : "My phone") : s.name}</b>
                    <small>{s.watch ? (zh ? "投屏中" : "On the TV") : s.id === room.host ? (zh ? "主人，不建议" : "Host, better not") : ""}</small>
                  </button>
                </li>
              ))}
            </ul>
            {mine?.watch && (
              <p className="cast-how">
                {apple()
                  ? zh
                    ? "从屏幕右上角往下滑，点「屏幕镜像」，选你的电视"
                    : "Swipe down from the top right corner, tap Screen Mirroring, pick your TV"
                  : zh
                    ? "从屏幕顶上往下滑，点「投屏」，选你的电视"
                    : "Swipe down from the top, tap Cast or Smart View, pick your TV"}
              </p>
            )}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
