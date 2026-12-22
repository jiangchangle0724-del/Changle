// The poster (Steve, 2026-12-02): one picture of where the table eats, made on this phone, to send
// (where the phone can share pictures), save, or press and hold in WeChat. The words alone still go too.
import { Download, MessageSquareText, Send } from "lucide-preact";
import { useEffect, useState } from "preact/hooks";
import { BASE } from "../../base";
import { CUISINES } from "../../engine";
import type { CardView, RoomView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { copyText } from "../copy";
import { t, tx } from "../i18n";
import { drawPoster, posterBlob, type PosterInput } from "../poster";
import { toast } from "../store";
import { track } from "../track";
import { whenLabel } from "../when";
import { Btn, atTable, memberName } from "./common";
import { price } from "./PlaceCard";
import { Sheet } from "./Sheet";

/** What the poster says, from the table and its winner. */
function posterInput(v: RoomView, win: CardView): PosterInput {
  const c = win.cuisines[0] ?? win.place.cuisine;
  const names = atTable(v).map((m) => memberName(v, m));
  const shown = names.slice(0, 6);
  return {
    title: win.door === "closed" ? t("winnerShut") : v.at ? t("winnerAt", { when: whenLabel(v.at, undefined, true) }) : t("winner"),
    ask: t("tagline"),
    brand: t("posterBrand"),
    name: win.place.name,
    dish: c,
    info: [tx(CUISINES[c]), price(win.place), win.place.rating ? `★ ${win.place.rating.toFixed(1)}` : "", win.area ? "" : win.drive ? t("driveMin", { n: win.driveMin }) : t("walkMin", { n: win.walkMin })].filter(Boolean).join(" · "),
    address: win.place.address,
    members: names,
    together: names.length > 1 ? t("posterTogether", { names: shown.join(t("listSep")) + (names.length > shown.length ? "…" : "") }) : "",
    photo: win.place.photo ? `${BASE}/api/photo?u=${encodeURIComponent(win.place.photo)}` : undefined,
    photoBy: win.place.photo && win.place.photoBy?.name ? t("posterPhotoBy", { name: win.place.photoBy.name }) : undefined,
    credit: v.demo ? t("posterDemo") : t("google"),
    // The code opens 随便 itself, so whoever sees the poster can start a table of their own.
    qr: `https://changle.ca${BASE}/?from=poster`,
    qrLabel: t("posterScan"),
    stamp: t("stamp"),
  };
}

export function PosterSheet({ v, win, close }: { v: RoomView; win: CardView; close: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const canvas = await drawPoster(posterInput(v, win));
        const blob = await posterBlob(canvas);
        if (gone) return;
        if (!blob) return setFailed(true);
        setFile(new File([blob], `suibian-${v.code}.png`, { type: "image/png" }));
        // A data address, not a blob one: WeChat's press-and-hold saves only pictures it can read.
        setUrl(canvas.toDataURL("image/png"));
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const canSend = !!file && !!navigator.canShare?.({ files: [file] });
  const words = async () => {
    const vars = { name: win.place.name, map: win.place.mapsUrl ?? "", rate: `${location.origin}${BASE}/r/${v.code}/rate` };
    // Read by friends some other day, maybe: with its date.
    const text = win.door === "closed" && win.opensAt ? t("shareTextShut", { ...vars, when: whenLabel(win.opensAt, undefined, true) }) : v.at ? t("shareTextAt", { ...vars, when: whenLabel(v.at, undefined, true) }) : t("shareText", vars);
    track("share");
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        // Closed without sharing: that's all. Anything else (sharing not allowed here): copy instead.
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    toast(t((await copyText(text)) ? "copied" : "copyFailed"));
  };
  return (
    <Sheet title={t("share")} class="poster" close={close}>
      {url ? <img class="poster-img" src={url} alt={t("posterAlt", { name: win.place.name })} /> : (
        <div class="poster-img poster-wait" role="status"><Mascot face={failed ? "oops" : "think"} /><p>{t(failed ? "posterFailed" : "posterMaking")}</p></div>
      )}
      {url && <p class="muted small center">{t("posterHold")}</p>}
      <div class="poster-actions">
        {canSend && (
          <Btn kind="primary" wide class="poster-send" onClick={() => { track("share"); void navigator.share({ files: [file!], text: win.place.name }).catch(() => {}); }}>
            <Send aria-hidden="true" />{t("posterSend")}
          </Btn>
        )}
        <div class="two">
          {url && (
            <a class={`btn press wide poster-save${canSend ? "" : " primary"}`} href={url} download={`suibian-${v.code}.png`} onClick={() => track("share")}>
              <Download aria-hidden="true" />{t("posterSave")}
            </a>
          )}
          <Btn wide class="poster-words" onClick={() => void words()}><MessageSquareText aria-hidden="true" />{t("posterWords")}</Btn>
        </div>
      </div>
    </Sheet>
  );
}
