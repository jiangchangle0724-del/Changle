// 发给朋友, from 今日一关: the time as a picture to post or send (dayPoster.ts) and as a link, both of which open the
// same level with it to beat (room/challenge.ts). In WeChat, whose pages have no share sheet and save no files, the
// picture is pressed and held and the link copied; the page itself becomes the link too, for the ··· menu.
import { useEffect, useRef, useState } from "preact/hooks";
import { seconds } from "../../room/challenge";
import { copyText } from "../copy";
import { appleTouch, inWeChat } from "../device";
import { t } from "../i18n";
import { dayDate, starCount } from "../levels";
import { part } from "../parts";
import { savedName } from "../prefs";
import { challengeLink, type DayRecord } from "../today";
import { trackToday } from "../track";
import { Icon, Sheet } from "./chrome";
import { PictureButton, PosterFrame, usePicture } from "./PosterSheet";

/** how long the button says it's copied */
const COPIED_MS = 1_800;

export function TodaySheet(props: { open: boolean; onClose: () => void; day: number; record: DayRecord; seat: number }) {
  const { day, record, seat } = props;
  const time = { day, ms: record.ms, stars: record.stars, name: savedName() };
  const { made, failed, fail } = usePicture(props.open, () => part(() => import("../dayPoster")).then(({ makeDayPoster }) => makeDayPoster({ ...time, seat })));
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const weChat = inWeChat();
  const sheet = !weChat && typeof navigator.share === "function";
  const kept = () => trackToday("share");
  const sendLink = async () => {
    const link = challengeLink(time);
    const url = `${location.origin}${link}`;
    // (plain spaces: it's going into someone else's app)
    const text = t("todayText", { date: dayDate(day), stars: "⭐".repeat(starCount({ stars: record.stars, lost: 0 })), s: seconds(record.ms) }).replace(/\u00a0/g, " ");
    if (sheet) {
      try {
        // (an iPhone gets the link alone: InviteSheet.tsx)
        await navigator.share(appleTouch() ? { title: text, url } : { text, url });
        kept();
      } catch {
        // (closed the share sheet)
      }
      return;
    }
    if (weChat) {
      history.replaceState(history.state, "", link);
      document.title = text;
    }
    await copyText(`${text} ${url}`);
    kept();
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };
  return (
    <Sheet open={props.open} title={t("todaySend")} onClose={props.onClose} wide>
      <div class="poster">
        <PosterFrame made={made} failed={failed} alt={t("dayPosterAlt")} onKept={kept} />
        <div class="poster-side">
          <p class="sheet-text" role="status">
            {t(copied ? (weChat ? "todayWeChat" : "todayCopied") : weChat ? "dayPosterWeChat" : "dayPosterHint")}
          </p>
          <div class="poster-ways">
            <button type="button" class="btn btn-primary btn-lg" onClick={sendLink}>
              <Icon name={copied ? "check" : "share"} size={20} />
              {t(copied ? "copied" : sheet ? "daySendLink" : "copyLink")}
            </button>
            {made && !weChat && <PictureButton made={made} label={t("daySendPicture")} class="btn btn-quiet btn-lg" onKept={kept} onFail={fail} />}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
