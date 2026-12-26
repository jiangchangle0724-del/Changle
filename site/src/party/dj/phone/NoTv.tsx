/**
 * 打碟 on a phone with no TV at the table (Steve on Dec 24: "把这台手机变成电视的按钮太hidden了有点找不到"): the two ways to
 * one, at the top of the page. This phone becomes it (its page is the big screen and the speaker, to mirror to a TV,
 * and songs can still be picked on it), or a TV's or a computer's browser opens it.
 */
import { MonitorSpeaker, MonitorSmartphone, ScanLine } from "lucide-react";
import { useFrame } from "../../../online/NetFrame";
import { useBeTv } from "../../../online/beTv";
import { howToMirror } from "../../../online/mirror";
import { haptic } from "../../../lib/sfx";

export function NoTv({ code, live, zh }: { code: string; live: boolean; zh: boolean }) {
  const { openTv } = useFrame();
  const beTv = useBeTv();
  return (
    <section className="djr-tv" role="status">
      <p>
        <MonitorSpeaker size={22} aria-hidden="true" />
        {live ? (zh ? "连不上电视了，歌单给你们留着" : "Can't reach the TV. Your playlist is safe") : zh ? "还没有电视，歌要在大屏上放" : "No TV yet, and the songs play on one"}
      </p>
      <div className="djr-tv-ways">
        <button
          type="button"
          className="is-main"
          onClick={() => {
            haptic(12);
            beTv();
          }}
        >
          <MonitorSmartphone size={20} aria-hidden="true" />
          {zh ? "这台手机当电视" : "Use this phone"}
        </button>
        <button type="button" onClick={openTv}>
          <ScanLine size={20} aria-hidden="true" />
          {zh ? "用别的屏幕" : "Another screen"}
        </button>
      </div>
      <small>
        {live ? (
          <>
            {zh ? "原来的电视打开 " : "On the TV it was on, open "}
            <b>changle.ca/tv/{code}</b>
            {zh ? " 就接着放" : " to carry on"}
          </>
        ) : zh ? (
          `这台手机变成大屏和音箱，横过来投到电视上：${howToMirror(true)}。大家扫码点歌，这台手机上也能点`
        ) : (
          `This phone becomes the big screen and the speaker. Turn it sideways and mirror it: ${howToMirror(false).replace(/^S/, "s")}. Everyone scans in to pick songs, and you can pick on it too`
        )}
      </small>
    </section>
  );
}
