/**
 * 照片墙 (Steve on Dec 2): photos from this phone onto the big screen's wall. Taken there and then or
 * picked (a few at once), made smaller here (1280 px at most, a JPEG), and sent in pieces through the
 * table like a song file (songwire.ts: the rooms server keeps nothing). The TV shows each one big,
 * keeps them on its page for the night's poster, and the room counts them for this player. Not while
 * no big screen is on.
 */
import { useState } from "react";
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

const SAID = {
  sent: { zh: "上墙了，看电视", en: "On the wall: look at the TV" },
  some: { zh: "有几张不是照片，没发", en: "Some weren't photos, so they weren't sent" },
  bad: { zh: "不是照片，或者这台手机读不了", en: "Not a photo, or this phone can't read it" },
  line: { zh: "断线了，没发出去，再试一次", en: "The connection dropped. Try again" },
};

/** Photos from this phone onto the wall: the camera button beside the line one says (DanmuPad.tsx). */
export function useSendPhotos(v: DjView, zh: boolean, tell: (said: string) => void) {
  const { room, sendBytes } = useRoom();
  const [busy, setBusy] = useState(false);
  const can = (room?.screens ?? 0) > 0 && v.phase !== "end";
  const send = async (files: File[]) => {
    setBusy(true);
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
    const said = SAID[line ? "line" : sent && bad ? "some" : sent ? "sent" : "bad"];
    tell(zh ? said.zh : said.en);
  };
  return { busy, can, send };
}
