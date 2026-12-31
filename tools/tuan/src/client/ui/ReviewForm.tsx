// How somebody says how it was (Steve, 2026-11-30: "做评价"; the rules: src/engine/review.ts), on the page of what
// they had: an order in their hands (ui/Order.tsx); and since T100 a time booked, once they've left (ui/Book.tsx),
// something made to order (ui/Custom.tsx), and the table they've just paid for (ui/TableTop.tsx). Five stars, and
// nothing else until some are picked; then a few words if they like, and up to three pictures (评价带照片), sent as
// they're picked. What's said shows in ui/Reviews.tsx.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { PublicReview } from "../../api";
import { REVIEW_PHOTOS_MAX, REVIEW_WORDS_MAX } from "../../engine/review";
import { fetched } from "../again";
import { ApiFail, photoUrl } from "../api";
import { keepReviewed } from "../api-order";
import { useHalfway } from "../halfway";
import { t, type Key } from "../i18n";
import { IconClose, IconPlus, IconStar, Lines, Stars } from "./common";

/**
 * Pictures to go with a review (or with a problem, 订单有问题): up to `max`, each made ready (the
 * helper comes only then) and sent as it's picked (`send` answers with its name), then shown among
 * them; one can be taken off again.
 */
export function PhotoPicks({
  previews,
  photos,
  max,
  sending,
  send,
  onPhotos,
  onSending,
  onProblem,
}: {
  previews?: Record<string, string>;
  photos: readonly string[];
  max: number;
  sending: boolean;
  send: (large: Blob, small: Blob, medium: Blob) => Promise<{ id: string }>;
  onPhotos: (change: (had: string[]) => string[]) => void;
  onSending: (on: boolean) => void;
  onProblem: (text: string | null) => void;
}) {
  async function add(file: File | undefined) {
    if (!file) return;
    onSending(true);
    onProblem(null);
    try {
      const { readyPhoto } = await fetched(() => import("./photos"));
      const { large, medium, small } = await readyPhoto(file);
      const { id } = await send(large, small, medium);
      onPhotos((had) => [...had.filter((one) => one !== id), id].slice(0, max));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      onProblem(t(why === "limit" ? "reviewPhotoLimit" : why === "network" ? "netDown" : "reviewPhotoFailed"));
    }
    onSending(false);
  }
  return (
    <div class="field">
      <span class="field-label">{t("reviewPhotos")}</span>
      <ul class="album">
        {photos.map((id, at) => (
          <li key={id} class="album-pic">
            <img src={previews ? previews[id] : photoUrl(id, true)} alt="" />
            <button type="button" class="icon-btn album-out" aria-label={t("reviewPhotoDrop", { n: at + 1 })} onClick={() => onPhotos((had) => had.filter((one) => one !== id))}>
              <IconClose size={18} />
            </button>
          </li>
        ))}
        {photos.length < max && (
          <li>
            <label class="album-add" aria-busy={sending ? "true" : undefined}>
              <input
                type="file"
                accept="image/*"
                name="photo"
                disabled={sending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void add(file);
                }}
              />
              <IconPlus />
              {t(sending ? "reviewPhotoSending" : "reviewPhotoAdd")}
            </label>
          </li>
        )}
      </ul>
    </div>
  );
}

/** What's said of it with so many stars. */
const STAR_WORDS: readonly Key[] = ["reviewStar1", "reviewStar2", "reviewStar3", "reviewStar4", "reviewStar5"];

export interface Reviewing {
  /** what it's of: what's written is kept under it till it's sent (halfway.ts) */
  of: string;
  /** its review, or null while it has none; whether one may be written now */
  mine: (Pick<PublicReview, "stars" | "words" | "reply" | "photos"> & { ref?: string }) | null;
  may: boolean;
  /** what's asked: 这一单怎么样？ */
  ask: Key;
  /** opened from 评价提醒: it comes into sight by itself */
  asked?: boolean;
  send: (review: { stars: number; words: string; photos: string[] }) => Promise<unknown>;
  /** sends a picture for it; without it, there are none to add */
  photo?: (large: Blob, small: Blob, medium: Blob) => Promise<{ id: string }>;
  /** its review as that page shows one (ui/Reviews.tsx ReviewItem); without it, in its own plain way */
  children?: ComponentChildren;
}

/** On the page of an order, a booking, something made to order or a table: their review, or, once it's over, the way to write one. */
export function ReviewForm({ of, mine, may, ask, asked = false, send, photo, children }: Reviewing) {
  const [{ stars, words }, setSaid, sent] = useHalfway(`review.${of}`, { stars: 0, words: "" });
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // 评价提醒: opened from it, the form comes into sight with its stars ready to pick, once
  const form = useRef<HTMLFormElement>(null);
  const shown = useRef(false);
  const open = !mine && may;
  useEffect(() => {
    if (!asked || !open || shown.current || !form.current) return;
    shown.current = true;
    form.current.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    form.current.querySelector<HTMLInputElement>('input[name="stars"]')?.focus({ preventScroll: true });
  }, [asked, open]);
  // (有用: a review written on this phone is its own, everywhere it's shown: no 有用 to say to it)
  useEffect(() => {
    if (mine?.ref) keepReviewed(mine.ref);
  }, [mine?.ref]);
  if (mine) {
    return (
      <section class="panel review-saved">
        <h2 class="panel-title" aria-live="polite">{t("reviewThanks")}</h2>
        {children ?? (
          <div class="review">
            <Stars n={mine.stars} size={18} />
            {mine.words && <Lines class="review-words" text={mine.words} />}
            {mine.photos.length > 0 && (
              <ul class="review-photos">
                {mine.photos.map((id) => (
                  <li key={id}>
                    <img src={photoUrl(id, true)} alt="" width={72} height={72} decoding="async" />
                  </li>
                ))}
              </ul>
            )}
            {mine.reply && (
              <div class="review-reply">
                <span class="field-label">{t("reviewReply")}</span>
                <Lines text={mine.reply} />
              </div>
            )}
          </div>
        )}
      </section>
    );
  }
  if (!may) return null;
  async function post(event: Event) {
    event.preventDefault();
    if (!stars || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await send({ stars, words, photos });
      sent();
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "reviewed" ? "reviewDone" : why === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  return (
    <form ref={form} class={asked ? "panel review-asked" : "panel"} onSubmit={(event) => void post(event)}>
      <h2 class="panel-title">{t(ask)}</h2>
      <fieldset class="star-picks">
        <legend class="hidden-words">{t("reviewStars")}</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} class="star-pick" data-lit={n <= stars ? "" : undefined} style={{ "--n": n }}>
            <input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setSaid({ stars: n, words })} />
            <IconStar size={36} filled={n <= stars} />
            <span class="hidden-words">{t("starsLabel", { n })}</span>
          </label>
        ))}
        <span class="star-said" aria-live="polite" key={stars}>
          {stars > 0 && t(STAR_WORDS[stars - 1])}
        </span>
      </fieldset>
      {/* (the rest, once they've begun) */}
      {stars > 0 && (
        <div class="stack review-more">
          <label class="field">
            <span class="field-label">{t("reviewWords")}</span>
            <textarea name="words" rows={3} maxLength={REVIEW_WORDS_MAX} value={words} onInput={(event) => setSaid({ stars, words: event.currentTarget.value })} />
          </label>
          {/* up to three pictures, sent as each is picked */}
          {photo && <PhotoPicks photos={photos} max={REVIEW_PHOTOS_MAX} sending={sending} send={photo} onPhotos={setPhotos} onSending={setSending} onProblem={setProblem} />}
          {problem && (
            <p class="problem" role="alert">
              {problem}
            </p>
          )}
          <button type="submit" class="btn btn-primary btn-block" disabled={busy || sending} aria-busy={busy}>
            {t("reviewSend")}
          </button>
        </div>
      )}
    </form>
  );
}
