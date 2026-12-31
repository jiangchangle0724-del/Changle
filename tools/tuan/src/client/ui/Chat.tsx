// Two people writing to each other, as a chat shows it: mine at one end, theirs at the other, and the field to write one.
// On something made to order (定制, CustomTalk.tsx), with pictures; and on an order (订单留言, OrderTalk.tsx), with lines
// ready to send. Only the two of them see any of it, so its pictures come through PrivatePicture.tsx.
import "../i18n-talk";
import type { ComponentChildren, VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { fetched } from "../again";
import { ApiFail } from "../api";
import { useHalfway } from "../halfway";
import { saidAt, t } from "../i18n";
import { IconClose, IconPhoto, svg } from "./common";
import { PhotoRow } from "./Reviews";

const IconSend = () => svg(20, <path d="M12 19V5M5.5 11.500L12 5l6.500 6.500" />, 2.8);

/** A picture picked and made ready, not sent yet. */
export interface Ready {
  key: number;
  large: Blob;
  small: Blob;
  /** its small copy, to look at (the page permits data: pictures) */
  url: string;
}
let picked = 0;
/** Pictures off the phone made ready, one after another (a phone hasn't the memory for six at once); the ones that won't open are left out, and counted. */
export async function readyAll(files: readonly File[], each: (one: Ready) => void): Promise<number> {
  const { readyPhoto } = await fetched(() => import("./photos"));
  let bad = 0;
  for (const file of files) {
    try {
      const { large, small } = await readyPhoto(file);
      const url = await new Promise<string>((done, fail) => {
        const reader = new FileReader();
        reader.onerror = fail;
        reader.onload = () => done(String(reader.result));
        reader.readAsDataURL(small);
      });
      each({ key: ++picked, large, small, url });
    } catch {
      bad++;
    }
  }
  return bad;
}

/** The way to pick pictures off the phone: the whole of `children` is its button. */
export function PickPictures({ name, label, disabled, onFiles, children, class: more }: { name: string; label: string; disabled: boolean; onFiles: (files: File[]) => void; children: ComponentChildren; class: string }) {
  return (
    <label class={more} aria-busy={disabled ? "true" : undefined}>
      <input
        type="file"
        accept="image/*"
        name={name}
        aria-label={label}
        multiple
        disabled={disabled}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          if (files.length) onFiles(files);
        }}
      />
      {children}
    </label>
  );
}

/** One of the messages, as whoever reads it sees it. */
export interface ChatNote {
  id: string;
  byShop: boolean;
  words: string;
  photos?: readonly string[];
  at: number;
  /** on its way */
  going?: boolean;
  /** said about it, not in it */
  aside?: boolean;
}

/** The messages, the newest last. `mine`: which of the two is reading; `theirs`: what to call the other; `seen`: they've read the last of mine; `had`: how many were there as it opened (the ones since rise into place). */
export function ChatList({ notes, mine, theirs, empty, image, seen = false, had = Infinity }: { notes: readonly ChatNote[]; mine: "shop" | "buyer"; theirs: string; empty: string; image?: (id: string, small: boolean, alt: string) => VNode; seen?: boolean; had?: number }) {
  if (!notes.length) return <p class="hint">{empty}</p>;
  const last = notes.length - 1;
  return (
    <ol class="talk" aria-live="polite">
      {notes.map((note, at) => {
        const own = note.byShop === (mine === "shop");
        const next = notes[at + 1];
        // (a time under the last of a few written together)
        const ends = !next || next.byShop !== note.byShop || next.at - note.at > 5 * 60_000;
        return (
          // (by its place: one on its way and the same one there are one)
          <li key={at} class={own ? "talk-note talk-mine" : "talk-note"} data-going={note.going ? "" : undefined} data-new={at >= had ? "" : undefined}>
            {image && note.photos && <PhotoRow photos={note.photos} name={own ? t("talkMine") : theirs} title={t("talkPics")} image={image} />}
            {note.words && (
              <p class={note.aside ? "talk-words hint" : "talk-words"} translate={false}>
                {note.words}
              </p>
            )}
            {ends && (
              <span class="talk-at">
                {note.going ? t("otGoing") : `${own ? t("talkMine") : theirs} · ${saidAt(note.at)}${own && seen && at === last ? ` · ${t("otSeen")}` : ""}`}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** The field to write one, and its button. `photos`: pictures may go with it, so many at a time (`first`: picked already, on the page it's opened from); `lines`: what's said most, each a tap to send. */
export function ChatBox({ of, most, send, photos, lines = [], onLine }: {
  /** whose words these are, kept under it till they're sent (halfway.ts) */
  of: string;
  most: number;
  send: (note: { words: string; photos: string[] }) => Promise<void>;
  photos?: { most: number; first?: readonly File[]; send: (large: Blob, small: Blob, look: string) => Promise<{ id: string }> };
  lines?: readonly { key: string; words: string }[];
  onLine?: (key: string) => Promise<void>;
}) {
  const [words, setWords] = useHalfway(`talk.${of}`, "");
  const [pics, setPics] = useState<Ready[]>([]);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // (as tall as what's written, to six lines)
  useEffect(() => {
    if (!field.current) return;
    field.current.style.height = "auto";
    field.current.style.height = `${Math.min(field.current.scrollHeight + 2, 168)}px`;
  }, [words]);
  async function add(files: File[]) {
    if (!photos) return;
    setReading(true);
    setProblem(null);
    const room = photos.most - pics.length;
    const bad = await readyAll(files.slice(0, room), (one) => setPics((had) => [...had, one])).catch(() => files.length);
    setReading(false);
    if (bad) setProblem(t("talkPhotoBad"));
    else if (files.length > room) setProblem(t("talkPhotoMost", { n: photos.most }));
  }
  useEffect(() => {
    if (photos?.first?.length) void add([...photos.first]);
  }, []);
  async function going(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "limit" ? "talkMany" : why === "network" ? "netDown" : why === "photo" ? "talkPhotoBad" : why === "closed" ? "otOver" : "failed"));
    }
    setBusy(false);
  }
  async function submit(event: Event) {
    event.preventDefault();
    if (busy || reading || (!words.trim() && !pics.length)) return;
    await going(async () => {
      const ids: string[] = [];
      if (photos) for (const pic of pics) ids.push((await photos.send(pic.large, pic.small, pic.url)).id);
      await send({ words: words.trim(), photos: ids });
      setWords("");
      setPics([]);
    });
  }
  return (
    <form class="talk-box" onSubmit={submit}>
      {lines.length > 0 && onLine && (
        <div class="talk-lines" role="group" aria-label={t("otReady")}>
          {lines.map((line) => (
            <button key={line.key} type="button" class="talk-ready" disabled={busy} onClick={() => void going(() => onLine(line.key))}>
              {line.words}
            </button>
          ))}
        </div>
      )}
      {pics.length > 0 && (
        <ul class="talk-pics">
          {pics.map((pic, at) => (
            <li key={pic.key} class="album-pic">
              <img src={pic.url} alt="" />
              <button type="button" class="icon-btn album-out" aria-label={t("talkDrop", { n: at + 1 })} disabled={busy} onClick={() => setPics((had) => had.filter((one) => one.key !== pic.key))}>
                <IconClose size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div class="talk-line">
        {photos && (
          <PickPictures class="icon-btn talk-pick" name="talk-photo" label={t(reading ? "talkReading" : "talkPhoto")} disabled={busy || reading || pics.length >= photos.most} onFiles={(files) => void add(files)}>
            <IconPhoto />
          </PickPictures>
        )}
        <textarea ref={field} name="talk" rows={1} maxLength={most} aria-label={t("talkHint")} placeholder={t("talkHint")} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        <button type="submit" class="talk-send" aria-label={t("talkSend")} aria-busy={busy} disabled={busy || reading || (!words.trim() && !pics.length)}>
          <IconSend />
        </button>
      </div>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
