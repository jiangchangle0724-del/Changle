// The sheet with a picture to pass around: the invitation, or the result once the time is set.
// The picture is drawn when the sheet opens (../picture.ts). In WeChat a page can neither share
// nor download, so pressing and holding the picture is how it's saved or sent on: the page allows
// that on the picture and nowhere else. Other browsers get buttons for both as well.
import { useEffect, useRef, useState } from "preact/hooks";
import { callDeadline, counted, dateLabel, dayLabel, daysRange, deadlineLabel, partLabel, reason, turnout, weatherSaid, weekdayLabel } from "../../engine";
import type { EventState, Lang, Tally, Weather } from "../../engine";
import { t } from "../i18n";
import { drawPicture, type Picture, type Seated } from "../picture";
import { passed, track } from "../track";
import { Sheet, inWeChat, useLang } from "./common";
import type { View } from "./view";

/** The tool's name on a picture: both of its names, whoever reads it. */
const BRAND = "约时间 When Works";
/** The address as people say it: without the https. */
const bare = (link: string) => link.replace(/^https?:\/\//, "");

/** The first day asked about to the last, or the one there is. */
export const daysLine = (state: EventState, lang: Lang): string => (state.days.length === 1 ? dayLabel(state.days[0], lang) : daysRange(state.days[0], state.days[state.days.length - 1], lang));

/** Which days, and when to answer by while that is still ahead: the invitation's line under its question. */
export function inviteLine(state: EventState, lang: Lang): string {
  const days = daysLine(state, lang);
  if (state.deadline === null || state.deadline <= Date.now()) return days;
  return `${days}${lang === "zh" ? "，" : ". "}${t("deadlineMeta", { when: state.places ? callDeadline(state.places, state.deadline, lang) : deadlineLabel(state.deadline, lang) })}`;
}

/** Where it is, once that's known. */
const placeOf = ({ where }: View): Picture["place"] => (where?.kind === "known" ? { name: where.name, ...(where.google ? { credit: "Google Maps" } : {}) } : undefined);

/** The invitation: what it is, which days (and by when), who is at the table already, and a code in the middle of it. */
export function invitePicture(state: EventState, view: View, link: string, lang: Lang): Picture {
  const guests = state.people.map((p, i): Seated => ({ name: p.name, tone: i, at: Object.keys(p.answers).length > 0 ? "yes" : "no" })).filter((guest) => guest.at === "yes");
  return { kind: "invite", brand: BRAND, title: state.title, activity: view.activity, ask: t("picAsk"), days: inviteLine(state, lang), place: placeOf(view), guests, scan: t("picScanInvite"), url: passed(link, "qr"), site: bare(link) };
}

/** The result: the ticket, with who can make it in the words the page uses, and its forecast where there is one; a call's is the time in its other places. One that is every week says so, over the date of the next. */
export function resultPicture(state: EventState, tally: Tally, view: View, link: string, lang: Lang, weather: Weather | null = null): Picture {
  const { day, part, from, to } = view.set!;
  const { yes, maybe } = counted(tally);
  const { say } = view;
  const hours = say.call && from !== undefined && to === undefined ? say.clock(day, from) : say.hoursOf(day, part, from, to);
  const here = say.dayOf(day, part, from);
  const elsewhere = say.call ? say.elsewhere(day, part, from, to) : [];
  return {
    kind: "result",
    brand: BRAND,
    title: state.title,
    activity: view.activity,
    tag: state.weekly ? say.every(day, part, from) : undefined,
    num: String(Number(here.slice(8, 10))),
    side: [
      { text: lang === "zh" ? `${Number(here.slice(5, 7))}月` : dateLabel(here, "en").slice(0, 3), small: true },
      { text: weekdayLabel(here, lang), small: false },
      ...(part === "day" || say.call ? [] : [{ text: partLabel(part, lang), small: false }]),
      // (a call has no part of the day that everyone shares: its hours stand as large)
      ...(hours ? [{ text: hours, small: !say.call || hours.length > 9 }] : []),
      ...(say.call ? [{ text: say.whose, small: true }] : []),
    ],
    place: placeOf(view),
    who: (state.weekly ? turnout : reason)(tally, view.people, lang),
    coming: state.people.flatMap((p, i): Seated[] => (yes.includes(p.id) || maybe.includes(p.id) ? [{ name: p.name, tone: i, at: yes.includes(p.id) ? "yes" : "maybe" }] : [])),
    weather: weather ? weatherSaid(weather, lang) : elsewhere.length > 0 ? elsewhere.map(({ name, when }) => `${name} ${when}`).join(" · ") : undefined,
    scan: t("picScanResult"),
    url: passed(link, "qr"),
    site: bare(link),
  };
}

type Made = "drawing" | "failed" | { src: string; file: File | null };

/** `file` is the name the picture is saved under. */
export function PictureSheet({ picture, title, alt, file, onClose }: { picture: Picture; title: string; alt: string; file: string; onClose: () => void }) {
  useLang();
  const [made, setMade] = useState<Made>("drawing");
  const open = useRef(true);

  const draw = async () => {
    setMade("drawing");
    try {
      const canvas = await drawPicture(picture);
      // a JPEG: about a quarter of the PNG's size, which matters when it's sent on in a chat
      const src = canvas.toDataURL("image/jpeg", 0.92);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
      let asFile: File | null = null;
      try {
        if (blob) asFile = new File([blob], file, { type: "image/jpeg" });
      } catch {
        /* a browser too old to make a file: nothing to share, the picture still shows */
      }
      if (open.current) setMade({ src, file: asFile });
    } catch {
      if (open.current) setMade("failed");
    }
  };
  useEffect(() => {
    void draw();
    return () => {
      open.current = false;
    };
  }, []);

  const ready = typeof made === "object" ? made : null;
  const toShare = ready?.file;
  const canShare = !!toShare && typeof navigator.canShare === "function" && navigator.canShare({ files: [toShare] });
  const share = async () => {
    if (!toShare) return;
    try {
      await navigator.share({ files: [toShare], title: picture.title });
      track("share");
    } catch {
      /* they closed the phone's share sheet */
    }
  };

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        ready && !inWeChat() ? (
          <div class="pair">
            {canShare && (
              <button type="button" class="btn btn-ink btn-lg" onClick={() => void share()}>
                {t("picShare")}
              </button>
            )}
            <a class={`btn btn-lg ${canShare ? "btn-quiet" : "btn-ink"}`} href={ready.src} download={file} onClick={() => track("share")}>
              {t("picSave")}
            </a>
          </div>
        ) : undefined
      }
    >
      {made === "drawing" && (
        <p class="share-wait" role="status">
          {t("picDrawing")}
        </p>
      )}
      {made === "failed" && (
        <>
          <p class="problem" role="alert">
            {t("picFailed")}
          </p>
          <button type="button" class="btn btn-ink btn-block" onClick={() => void draw()}>
            {t("picRetry")}
          </button>
        </>
      )}
      {ready && (
        <>
          <p class="hint">{t("picHint")}</p>
          <img class="share-img" src={ready.src} alt={alt} width={1080} height={1440} />
        </>
      )}
    </Sheet>
  );
}
