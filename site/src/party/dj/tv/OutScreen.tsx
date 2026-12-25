/**
 * 打碟 on the TV, in the video's place: a song YouTube plays only on its own site or in its app (out.ts). One tap on this
 * screen opens it there; back on this page, the next song goes on. Till the tap the DJ plays on.
 */
import { ExternalLink, SkipForward } from "lucide-react";
import type { DjView } from "../../../shared/protocol";
import { Record } from "../art";
import { appleTouch } from "../device";
import { watchUrl, type Out } from "../out";
import { RowName } from "./fit";
import { headOf } from "./Stage";

export function OutScreen({ v, out, zh, tap }: { v: DjView; out: Out; zh: boolean; /** opened there: the phones hear it before this page is out of sight */ tap: () => void }) {
  const h = headOf(v, zh);
  const go = () => {
    out.open();
    tap();
  };
  return (
    <section className={`tvx-out${out.gone ? " is-gone" : ""}`} aria-label={zh ? "去 YouTube 放这首" : "Play this one on YouTube"}>
      <Record yt={out.yt} name={h.title} spin={out.gone} large />
      <div className="tvx-out-say">
        <small>{out.gone ? (zh ? "在 YouTube 里放着" : "Playing on YouTube") : zh ? "这首只能在 YouTube 里放" : "This one only plays on YouTube"}</small>
        <h2>
          <RowName text={h.title} room={500} wrap />
        </h2>
        {/* (an iPhone in the YouTube app has the way back at its top left) */}
        <p>
          {appleTouch()
            ? zh
              ? "放完点左上角的「Safari」回来，自动接着下一首"
              : "After it, tap Safari at the top left to come back. The next song starts by itself"
            : zh
              ? "放完回到这个页面，自动接着下一首"
              : "Come back to this page after it, and the next song starts by itself"}
        </p>
        <div className="tvx-out-ways">
          {out.gone ? (
            <>
              <button type="button" className="tvx-start" onClick={out.next}>
                <SkipForward size={40} fill="currentColor" aria-hidden="true" />
                {zh ? "放下一首" : "Next song"}
              </button>
              <a className="tvx-out-more" href={watchUrl(out.yt)} target="_blank" rel="noopener" onClick={go}>
                {zh ? "再打开一次" : "Open it again"}
              </a>
            </>
          ) : (
            <>
              <a className="tvx-start" href={watchUrl(out.yt)} target="_blank" rel="noopener" onClick={go}>
                <ExternalLink size={40} strokeWidth={2.6} aria-hidden="true" />
                {zh ? "去 YouTube 放" : "Play on YouTube"}
              </a>
              <button type="button" className="tvx-out-more tabular" onClick={out.next}>
                {zh ? `跳过 (${out.left})` : `Skip (${out.left})`}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
