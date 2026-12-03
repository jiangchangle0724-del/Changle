/**
 * 照片墙 (Steve on Dec 2): photos from this phone onto the big screen's wall. Taken there and then or
 * picked (a few at once), made smaller here (1280 px at most, a JPEG), and sent in pieces through the
 * table like a song file (songwire.ts: the rooms server keeps nothing). The TV shows each one big,
 * keeps them on its page for the night's poster, and the room counts them for this player. Not while
 * no big screen is on.
 */
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { encodePiece, PIECE_BYTES } from "../../../shared/dj/songwire";
import type { DjView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";

/** photos sent at once, at most */
const AT_ONCE = 6;
/** the longest side of a photo sent, in pixels */
const SIDE = 1280;

/** this phone's own photos sent tonight (their small JPEGs, kept on this page only), for its copy of the night's poster */
export const myPhotos: Blob[] = [];

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);

/** A photo made smaller, as a JPEG, the right way up; null for a file that isn't a picture the browser can read. */
async function shrink(f: File): Promise<Uint8Array | null> {
  if (!f.type.startsWith("image/")) return null;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.82));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

type Said = "sent" | "some" | "bad" | "line";
const SAID: Record<Said, { zh: string; en: string }> = {
  sent: { zh: "上墙了，看电视", en: "On the wall: look at the TV" },
  some: { zh: "有几张不是照片，没发", en: "Some weren't photos, so they weren't sent" },
  bad: { zh: "不是照片，或者这台手机读不了", en: "Not a photo, or this phone can't read it" },
  line: { zh: "断线了，没发出去，再试一次", en: "The connection dropped. Try again" },
};

export function SendPhotos({ v, zh }: { v: DjView; zh: boolean }) {
  const { me, room, sendBytes } = useRoom();
  const pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const tv = (room?.screens ?? 0) > 0;
  const mine = v.deck.photos?.[me] ?? 0;
  const ended = v.phase === "end";
  const go = async (files: File[]) => {
    setBusy(true);
    setSaid(null);
    let sent = 0;
    let bad = 0;
    let line = false;
    for (const f of files.slice(0, AT_ONCE)) {
      const jpg = await shrink(f);
      if (!jpg) {
        bad++;
        continue;
      }
      const id = newId();
      const n = Math.max(1, Math.ceil(jpg.length / PIECE_BYTES));
      let ok = true;
      for (let i = 0; i < n && ok; i++) ok = sendBytes(encodePiece({ id, i, n, size: jpg.length, name: "photo.jpg", type: "image/jpeg" }, jpg.subarray(i * PIECE_BYTES, (i + 1) * PIECE_BYTES)));
      if (!ok) {
        line = true;
        break;
      }
      sent++;
      myPhotos.push(new Blob([jpg as BlobPart], { type: "image/jpeg" }));
      myPhotos.splice(0, Math.max(0, myPhotos.length - 12));
    }
    setBusy(false);
    if (sent) haptic(15);
    setSaid(line ? "line" : sent && bad ? "some" : sent ? "sent" : "bad");
  };
  return (
    <section className="djk-photos" aria-label={zh ? "照片墙" : "Photo wall"}>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => pick.current?.click()} disabled={busy || ended || !tv}>
        <Camera size={18} aria-hidden="true" />
        {busy ? (zh ? "正在发…" : "Sending…") : zh ? "照片上墙" : "Put photos on the TV"}
      </button>
      <input
        ref={pick}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void go(files);
        }}
      />
      <p className="djk-photos-note" aria-live="polite">
        {said ? (zh ? SAID[said].zh : SAID[said].en) : !tv ? (zh ? "电视开着的时候才能上墙" : "The TV has to be on for the wall") : zh ? "拍一张或者选几张，马上出现在电视上，散场时放进今晚的海报。只在电视那一页，不存到网上。" : "Take one or pick a few: they show on the TV at once, and go into tonight's poster at the end. Only on the TV's page, never kept online."}
        {mine > 0 && (zh ? ` 你今晚上墙了 ${mine} 张。` : ` ${mine} of yours on the wall tonight.`)}
      </p>
    </section>
  );
}
