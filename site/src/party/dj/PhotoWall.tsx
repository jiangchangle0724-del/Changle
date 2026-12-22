/**
 * 照片墙 on the big screen (Steve on Dec 2): the photos the phones send (phone/SendPhotos.tsx), put
 * back together from their pieces, kept on this page for the night (never anywhere else) and shown:
 * each new one big as a polaroid with a flash and its sender's name, for a few seconds, then into a
 * little fanned stack of the latest ones on the right. Over a song's video filling the TV, smaller in
 * the corner, and no stack. With reduced motion, no flash, no flight: it fades in.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { SongPiece } from "../../shared/dj/songwire";
import { Toy } from "./toys";

export type Photo = { id: string; by: string; url: string; at: number };

/** photos kept on the page at most (the oldest let go) */
const KEEP = 40;
/** a photo's pieces, and the most a photo is (a phone sends one well under this) */
const PHOTO_MAX = 4 * 1024 * 1024;
/** how long a new one is shown big */
const BIG_MS = 7000;

/** The photos the phones sent, and the taker for their pieces: a whole photo comes back once its last piece is in. */
export function usePhotos(): { photos: Photo[]; take: (p: { h: SongPiece; bytes: Uint8Array }) => Photo | null } {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const parts = useRef(new Map<string, { n: number; got: (Uint8Array | undefined)[]; have: number; size: number }>());
  const kept = useRef<Photo[]>([]);
  kept.current = photos;
  useEffect(() => () => kept.current.forEach((p) => URL.revokeObjectURL(p.url)), []);
  const take = useCallback((p: { h: SongPiece; bytes: Uint8Array }): Photo | null => {
    const { h, bytes } = p;
    if (!h.by || !h.type.startsWith("image/") || h.size > PHOTO_MAX || h.n < 1 || h.n > 32 || h.i < 0 || h.i >= h.n) return null;
    const key = `${h.by}:${h.id}`;
    const f = parts.current.get(key) ?? { n: h.n, got: [], have: 0, size: h.size };
    if (f.n !== h.n || f.got[h.i]) return null;
    f.got[h.i] = bytes;
    f.have++;
    parts.current.set(key, f);
    if (f.have < f.n) return null;
    parts.current.delete(key);
    const photo: Photo = { id: key, by: h.by, url: URL.createObjectURL(new Blob(f.got as BlobPart[], { type: "image/jpeg" })), at: Date.now() };
    setPhotos((list) => {
      const next = [...list, photo];
      for (const old of next.splice(0, Math.max(0, next.length - KEEP))) URL.revokeObjectURL(old.url);
      return next;
    });
    return photo;
  }, []);
  return { photos, take };
}

export function PhotoWall({ photos, nameOf, covered, zh }: { photos: Photo[]; nameOf: (pid: string) => string; covered: boolean; zh: boolean }) {
  const newest = photos.at(-1) ?? null;
  const [big, setBig] = useState<string | null>(null);
  useEffect(() => {
    if (!newest) return;
    setBig(newest.id);
    const t = window.setTimeout(() => setBig((x) => (x === newest.id ? null : x)), BIG_MS);
    return () => window.clearTimeout(t);
  }, [newest]);
  const shown = newest && big === newest.id ? newest : null;
  // (the stack: the latest three, the one shown big not among them while it is)
  const stack = photos.filter((p) => p !== shown).slice(-3);
  return (
    <>
      {!covered && stack.length > 0 && (
        <div className="dj-photo-stack" aria-hidden="true">
          {stack.map((p, i) => (
            <figure key={p.id} className="dj-polaroid" style={{ ["--i" as string]: i - (stack.length - 1) }}>
              <img src={p.url} alt="" />
            </figure>
          ))}
        </div>
      )}
      {shown && (
        <figure key={shown.id} className={`dj-photo-pop${covered ? " is-small" : ""}`} style={{ ["--big-ms" as string]: `${BIG_MS}ms` }} role="img" aria-label={zh ? `${nameOf(shown.by)} 发来的照片` : `A photo from ${nameOf(shown.by)}`}>
          <span className="dj-polaroid">
            <img src={shown.url} alt="" />
            <figcaption>
              <Toy name="camera" /> {nameOf(shown.by)}
            </figcaption>
          </span>
          <span className="dj-photo-flash" aria-hidden="true" />
        </figure>
      )}
    </>
  );
}
