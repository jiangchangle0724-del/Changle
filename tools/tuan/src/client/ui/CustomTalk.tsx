// What both sides of something made to order see (定制, T83): how far it's got, what was asked for, its pictures,
// and what they write to each other on it, pictures too, as a chat does: mine at one end, theirs at the other.
// Only the two of them see any of it, so its pictures come through PrivatePicture.tsx.
import "../i18n-custom";
import type { ComponentChildren, VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Made } from "../../api";
import { CUSTOM_NOTE_PHOTOS, CUSTOM_NOTE_WORDS, type CustomNote, type CustomRequest, type CustomStatus } from "../../engine/custom";
import { LISTED } from "../../engine/words";
import { ApiFail, photoUrl } from "../api";
import { listSaid, t, whenText, type Key } from "../i18n";
import { IconCheck, IconClose, IconPhoto, Lines, svg } from "./common";
import { PhotoRow } from "./Reviews";

const STEPS: Key[] = ["ctStep1", "ctStep2", "ctStep3", "ctStep4", "ctStep5"];
const DONE: Record<CustomStatus, number> = { new: 0, quoted: 1, agreed: 2, making: 2, ready: 4, done: 5, declined: 0, cancelled: 0 };
/** 报价 → 说定 → 制作 → 做好 → 拿到: what's done, and what's next, as an order's steps are drawn. */
export function MadeTrack({ status }: { status: CustomStatus }) {
  if (status === "declined" || status === "cancelled") return null;
  const done = DONE[status];
  return (
    <ol class="track" aria-hidden="true">
      {STEPS.map((word, at) => (
        <li key={word} class={at < done ? "track-step track-done" : at === done ? "track-step track-next" : "track-step"}>
          <span class="track-dot">{at < done && <IconCheck />}</span>
          {t(word)}
        </li>
      ))}
    </ol>
  );
}

/** What they asked for: each question with what they said, their own words, the shop's pictures they liked, and the ones they sent. */
export function Wanted({ one, image, name }: { one: Pick<CustomRequest, "answers" | "words" | "photos" | "like">; image: (id: string, small: boolean, alt: string) => VNode; name: string }) {
  return (
    <>
      <PhotoRow photos={one.photos} name={name} image={image} />
      {one.words && <Lines class="made-words" text={one.words} />}
      {one.answers.length > 0 && (
        <dl class="made-answers">
          {one.answers.map((answer) => (
            <div key={answer.name}>
              <dt>{answer.name}</dt>
              {/* (the shop's own choices are read in the reader's language; what they wrote stays as it is) */}
              <dd translate={answer.own ? false : undefined}>{answer.own || !answer.value.includes(LISTED) ? answer.value : listSaid(answer.value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {one.like.length > 0 && (
        <div class="made-likes">
          <span class="field-label">{t("ctLikes")}</span>
          <PhotoRow photos={one.like} name={t("ctLikes")} image={(id, small, alt) => <img class={small ? undefined : "look-photo"} src={photoUrl(id, small ? true : "m")} alt={alt} />} />
        </div>
      )}
    </>
  );
}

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
  const { readyPhoto } = await import("./photos");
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

/** The messages on it, the newest last, and the field to write one. `mine`: which of the two is reading; `theirs`: what to call the other. */
export function Talk({ notes, mine, theirs, empty, image, send, sendPhoto }: {
  notes: readonly CustomNote[];
  mine: "shop" | "buyer";
  theirs: string;
  empty: string;
  image: (id: string, small: boolean, alt: string) => VNode;
  send: (note: { words: string; photos: string[] }) => Promise<void>;
  sendPhoto: (large: Blob, small: Blob) => Promise<Made>;
}) {
  const [words, setWords] = useState("");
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
    setReading(true);
    setProblem(null);
    const room = CUSTOM_NOTE_PHOTOS - pics.length;
    const bad = await readyAll(files.slice(0, room), (one) => setPics((had) => [...had, one])).catch(() => files.length);
    setReading(false);
    if (bad) setProblem(t("cfPhotoBad"));
    else if (files.length > room) setProblem(t("cfPhotoMost", { n: CUSTOM_NOTE_PHOTOS }));
  }
  async function submit(event: Event) {
    event.preventDefault();
    if (busy || reading || (!words.trim() && !pics.length)) return;
    setBusy(true);
    setProblem(null);
    try {
      const photos: string[] = [];
      for (const pic of pics) photos.push((await sendPhoto(pic.large, pic.small)).id);
      await send({ words: words.trim(), photos });
      setWords("");
      setPics([]);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "limit" ? "talkMany" : why === "network" ? "netDown" : why === "photo" ? "cfPhotoBad" : "failed"));
    }
    setBusy(false);
  }
  return (
    <>
      {notes.length ? (
        <ol class="talk" aria-live="polite">
          {notes.map((note, at) => {
            const own = note.byShop === (mine === "shop");
            const next = notes[at + 1];
            // (a time under the last of a few written together)
            const last = !next || next.byShop !== note.byShop || next.at - note.at > 5 * 60_000;
            return (
              <li key={note.id} class={own ? "talk-note talk-mine" : "talk-note"}>
                <PhotoRow photos={note.photos} name={t("talkPics")} image={image} />
                {note.words && (
                  <p class="talk-words" translate={false}>
                    {note.words}
                  </p>
                )}
                {last && (
                  <span class="talk-at">
                    {own ? t("talkMine") : theirs} · {whenText(note.at)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p class="hint">{empty}</p>
      )}
      <form class="talk-box" onSubmit={submit}>
        {pics.length > 0 && (
          <ul class="talk-pics">
            {pics.map((pic, at) => (
              <li key={pic.key} class="album-pic">
                <img src={pic.url} alt="" />
                <button type="button" class="icon-btn album-out" aria-label={t("cfDrop", { n: at + 1 })} disabled={busy} onClick={() => setPics((had) => had.filter((one) => one.key !== pic.key))}>
                  <IconClose size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div class="talk-line">
          <PickPictures class="icon-btn talk-pick" name="talk-photo" label={t(reading ? "cfReading" : "talkPhoto")} disabled={busy || reading || pics.length >= CUSTOM_NOTE_PHOTOS} onFiles={(files) => void add(files)}>
            <IconPhoto />
          </PickPictures>
          <textarea ref={field} name="talk" rows={1} maxLength={CUSTOM_NOTE_WORDS} aria-label={t("talkHint")} placeholder={t("talkHint")} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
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
    </>
  );
}
