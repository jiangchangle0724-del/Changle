// What buyers say about a shop (Steve, 2026-11-30: "做评价"; the rules: src/engine/review.ts), as on
// a delivery app or Taobao. A shop's stars added up (★ 4.8 (12)) on its card and its page; its page
// lists the latest reviews, each with its stars, its buyer's name kept short, what they bought and the
// shop's answer, and all of them in a sheet a page at a time. A buyer writes theirs on their order's
// page once the order is in their hands (handed over or sent): stars, a few words if they like, and
// up to three pictures (评价带照片), sent as they're picked; a review's pictures open large, sideways.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { OrderPage, PublicReview } from "../../api";
import { REVIEW_PHOTOS_MAX, REVIEW_WORDS_MAX } from "../../engine/review";
import { ApiFail, getShopReviews, photoUrl, reviewOrder, uploadReviewPhoto } from "../api";
import { dayText, t } from "../i18n";
import { IconClose, IconPlus, Lines, Sheet } from "./common";

/** A star: filled, or an outline. */
export const IconStar = ({ size = 16, filled = true }: { size?: number; filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" stroke-width={2} stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />
  </svg>
);

/** A review's stars: as many filled as it gives, of five; said as "4 星". */
export function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span class="stars" role="img" aria-label={t("starsLabel", { n })}>
      {[1, 2, 3, 4, 5].map((at) => (
        <IconStar key={at} size={size} filled={at <= n} />
      ))}
    </span>
  );
}

/** A shop's stars added up, as a delivery app's card says them: ★ 4.8 (12); before there are enough to add up, how many reviews. */
export function Rating({ stars, count }: { stars: number | null; count: number }) {
  if (!count) return null;
  if (stars === null) return <span class="rating">{t("reviewsCount", { n: count })}</span>;
  return (
    <span class="rating" role="img" aria-label={t("ratingLabel", { stars: stars.toFixed(1), n: count })}>
      <IconStar size={14} />
      <strong>{stars.toFixed(1)}</strong>
      <span class="rating-n">({count})</span>
    </span>
  );
}

/** One review: who (kept short), its stars, when; its words; its pictures, small, each opening them large; what they bought; the shop's answer. */
export function ReviewItem({ review, children }: { review: PublicReview; children?: ComponentChildren }) {
  const [looking, setLooking] = useState<number | null>(null);
  // (an order's page kept on the phone from before reviews had pictures has none)
  const photos = review.photos ?? [];
  return (
    <li class="review">
      <div class="review-head">
        <strong class="review-name">{review.name}</strong>
        <Stars n={review.stars} />
        <span class="hint review-at">{dayText(review.at)}</span>
      </div>
      {review.words && <Lines class="review-words" text={review.words} />}
      {photos.length > 0 && (
        <ul class="review-photos">
          {photos.map((id, at) => (
            <li key={id}>
              <button type="button" class="review-photo" aria-label={t("reviewPhotoOf", { name: review.name, n: at + 1 })} onClick={() => setLooking(at)}>
                <img src={photoUrl(id, true)} alt="" width={72} height={72} loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {looking !== null && <ReviewPhotos name={review.name} photos={photos} first={looking} onClose={() => setLooking(null)} />}
      {review.goods && <p class="hint">{t("reviewBought", { goods: review.goods })}</p>}
      {review.reply && (
        <div class="review-reply">
          <span class="field-label">{t("reviewReply")}</span>
          <Lines text={review.reply} />
        </div>
      )}
      {children}
    </li>
  );
}

/** A review's pictures, large, one after another sideways: the one tapped first. */
function ReviewPhotos({ name, photos, first, onClose }: { name: string; photos: readonly string[]; first: number; onClose: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(first);
  useEffect(() => {
    const strip = track.current;
    if (strip) strip.scrollLeft = first * strip.clientWidth;
  }, []);
  return (
    <Sheet title={t("reviewPhotosOf", { name })} onClose={onClose}>
      <div class="gallery">
        <div class="gallery-track" ref={track} onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
          {photos.map((id, at) => (
            <div key={id} class="look-frame gallery-slide" style={{ "--look-bg": `url("${photoUrl(id, true)}")` }}>
              <img class="look-photo" src={photoUrl(id, false)} alt={t("reviewPhotoOf", { name, n: at + 1 })} decoding="async" />
            </div>
          ))}
        </div>
        {photos.length > 1 && (
          <span class="gallery-count" aria-hidden="true">
            {Math.min(seen, photos.length - 1) + 1}/{photos.length}
          </span>
        )}
      </div>
    </Sheet>
  );
}

/** All of a shop's reviews, the newest first, a page at a time. */
export function ReviewsSheet({ slug, shop, first, count, onClose }: { slug: string; shop: string; first: PublicReview[]; count: number; onClose: () => void }) {
  const [reviews, setReviews] = useState(first);
  const [more, setMore] = useState(count > first.length);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function next() {
    setBusy(true);
    setFailed(false);
    try {
      const page = await getShopReviews(slug, reviews[reviews.length - 1]?.at ?? Date.now() + 1);
      setReviews([...reviews, ...page.reviews]);
      setMore(page.more);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  return (
    <Sheet title={t("reviewsOf", { shop, n: count })} onClose={onClose}>
      <ul class="reviews">
        {reviews.map((review) => (
          <ReviewItem key={`${review.at}:${review.name}`} review={review} />
        ))}
      </ul>
      {failed && (
        <p class="problem" role="alert">
          {t("failed")}
        </p>
      )}
      {more && (
        <button type="button" class="btn btn-quiet btn-block" disabled={busy} onClick={() => void next()}>
          {t(busy ? "loading" : "reviewsMore")}
        </button>
      )}
    </Sheet>
  );
}

/** On a buyer's order page: their review, or, once the order is in their hands, the way to write one. */
export function ReviewPanel({ page, code, tail, onPage }: { page: OrderPage; code: string; tail: string; onPage: (page: OrderPage) => void }) {
  const [stars, setStars] = useState(0);
  const [words, setWords] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const mine = page.review ?? null;
  if (mine) {
    return (
      <section class="panel">
        <h2 class="panel-title">{t("reviewMine")}</h2>
        <ul class="reviews">
          <ReviewItem review={{ ...mine, name: page.order.name, goods: "" }} />
        </ul>
      </section>
    );
  }
  if (!page.mayReview) return null;
  /** A picture picked: made ready (the helper comes only now), sent, and shown among the review's. */
  async function add(file: File | undefined) {
    if (!file) return;
    setSending(true);
    setProblem(null);
    try {
      const { readyPhoto } = await import("./photos");
      const { large, small } = await readyPhoto(file);
      const { id } = await uploadReviewPhoto(code, tail, large, small);
      setPhotos((had) => [...had.filter((one) => one !== id), id].slice(0, REVIEW_PHOTOS_MAX));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "limit" ? "reviewPhotoLimit" : why === "network" ? "netDown" : "reviewPhotoFailed"));
    }
    setSending(false);
  }
  async function send(event: Event) {
    event.preventDefault();
    if (!stars) return setProblem(t("reviewNeedStars"));
    setBusy(true);
    setProblem(null);
    try {
      onPage(await reviewOrder(code, tail, { stars, words, photos }));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "reviewed" ? "reviewDone" : why === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  return (
    <form class="panel" onSubmit={(event) => void send(event)}>
      <h2 class="panel-title">{t("reviewAsk")}</h2>
      <fieldset class="star-picks">
        <legend class="field-label">{t("reviewStars")}</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} class="star-pick">
            <input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} />
            <IconStar size={32} filled={n <= stars} />
            <span class="hidden-words">{t("starsLabel", { n })}</span>
          </label>
        ))}
      </fieldset>
      <label class="field">
        <span class="field-label">{t("reviewWords")}</span>
        <textarea name="words" rows={3} maxLength={REVIEW_WORDS_MAX} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
      </label>
      {/* up to three pictures, sent as each is picked */}
      <div class="field">
        <span class="field-label">{t("reviewPhotos")}</span>
        <ul class="album">
          {photos.map((id, at) => (
            <li key={id} class="album-pic">
              <img src={photoUrl(id, true)} alt="" />
              <button type="button" class="icon-btn album-out" aria-label={t("reviewPhotoDrop", { n: at + 1 })} onClick={() => setPhotos(photos.filter((one) => one !== id))}>
                <IconClose size={18} />
              </button>
            </li>
          ))}
          {photos.length < REVIEW_PHOTOS_MAX && (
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
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" class="btn btn-primary btn-block" disabled={busy || sending}>
        {t("reviewSend")}
      </button>
    </form>
  );
}
