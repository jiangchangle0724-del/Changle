// 示例店的商家后台 (T72): above every back office page while a tab only looks (src/client/look.ts).
import { BASE } from "../../base";
import { t } from "../i18n";
import { stopLooking } from "../look";
import { useLang } from "./common";

/** What this is, and the way back to the shop. `play`: a page that can be tried (预约和开台, Board.tsx): nothing of it is sent. */
export function LookBar({ slug, play }: { slug: string; play: boolean }) {
  useLang();
  return (
    <div class="look-bar" role="note">
      <p>{t(play ? "lookBarPlay" : "lookBar")}</p>
      <div class="look-bar-links">
        <a class="link-btn" href={`${BASE}/s/${slug}`} onClick={stopLooking}>
          {t("lookExit")}
        </a>
        <a class="link-btn" href={`${BASE}/sell`} onClick={stopLooking}>
          {t("demoOpenYours")}
        </a>
      </div>
    </div>
  );
}
