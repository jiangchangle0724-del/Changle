// What buyers say about a shop (Steve, 2026-11-30: "做评价"; the rules: src/engine/review.ts), as on
// a delivery app or Taobao. A shop's stars added up (★ 4.8 (12)) on its card and its page; its page
// lists the latest reviews, each with its stars, its buyer's name kept short, what they bought and the
// shop's answer, and all of them in a sheet a page at a time. A buyer writes theirs on their order's
// page once the order is in their hands (handed over or sent): stars, a few words if they like, and
// up to three pictures (评价带照片), sent as they're picked; a review's pictures open large, sideways.
// A good's page has a row of the pictures in its reviews (大家晒的图), each opening large with its
// review; the shop's reviews can be only those with pictures. Each review shown to the public has a
// 有用 a phone can say once (and take back), and the shop's reviews sort by the most helpful too.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { OrderPage, PublicReview } from "../../api";
import { REVIEW_PHOTOS_MAX, REVIEW_WORDS_MAX } from "../../engine/review";
import { ApiFail, getShopReviews, keepReviewed, keepVote, photoUrl, reviewedHere, reviewOrder, uploadReviewPhoto, votedHelpful, voteHelpful } from "../api";
import { dayText, listSaid, t } from "../i18n";
import { IconClose, IconPlus, Lines, Sheet, svg } from "./common";

/** A thumb up: 有用, filled once said. */
const IconThumb = ({ filled }: { filled: boolean }) =>
  svg(16, <path d="M7.5 10.5V20H5a1.5 1.5 0 0 1-1.5-1.5V12A1.5 1.5 0 0 1 5 10.5zM7.5 10.5l3.6-6.3a1.6 1.6 0 0 1 2.9 1.1L13.4 9h5a2 2 0 0 1 2 2.3l-1.1 6.8A2.2 2.2 0 0 1 17.1 20H7.5" fill={filled ? "currentColor" : "none"} />, 2);

/**
 * 有用 on a review: tapped, it's said (once a phone) or taken back, the count moving at once and
 * set right by the answer. A review written on this phone, or `count`, only says how many found it
 * helpful, where some did.
 */
function Helpful({ review, count }: { review: PublicReview; count: boolean }) {
  const [on, setOn] = useState(() => votedHelpful().includes(review.ref));
  const [n, setN] = useState(review.helpful ?? 0);
  const [busy, setBusy] = useState(false);
  if (!review.ref) return null;
  if (count || reviewedHere().includes(review.ref)) return n > 0 ? <p class="hint helpful-count">{t("helpfulCount", { n })}</p> : null;
  async function toggle() {
    if (busy) return;
    const next = !on;
    setBusy(true);
    // (said at once, and remembered at once: a page left before the answer still knows what it said)
    setOn(next);
    setN((was) => Math.max(0, was + (next ? 1 : -1)));
    keepVote(review.ref, next);
    try {
      const got = await voteHelpful(review.ref, next);
      setOn(got.on);
      setN(got.helpful);
      keepVote(review.ref, got.on);
    } catch {
      setOn(!next);
      setN((was) => Math.max(0, was + (next ? -1 : 1)));
      keepVote(review.ref, !next);
    }
    setBusy(false);
  }
  return (
    <button type="button" class="helpful" aria-pressed={on} aria-label={t("helpfulLabel", { n })} onClick={() => void toggle()}>
      <IconThumb filled={on} />
      <span>{n > 0 ? t("helpfulN", { n }) : t("helpful")}</span>
    </button>
  );
}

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
export function ReviewItem({ review, helpful = "vote", children }: { review: PublicReview; helpful?: "vote" | "count"; children?: ComponentChildren }) {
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
      {looking !== null && <PhotoSheet title={t("reviewPhotosOf", { name: review.name })} shots={photos.map((photo) => ({ photo, review }))} first={looking} onClose={() => setLooking(null)} />}
      {review.goods && <p class="hint">{t("reviewBought", { goods: listSaid(review.goods) })}</p>}
      {review.reply && (
        <div class="review-reply">
          <span class="field-label">{t("reviewReply")}</span>
          <Lines text={review.reply} />
        </div>
      )}
      <Helpful review={review} count={helpful === "count"} />
      {children}
    </li>
  );
}

/** A picture in a review, and the review. */
type IssueImage = (id: string, small: boolean, alt: string) => ComponentChildren;
interface Shot {
  image?: IssueImage;
  photo: string;
  review: PublicReview;
}

/** Pictures in reviews, large, one after another sideways (the one tapped first); with `caption`, the review of the one shown under it. */
function PhotoSheet({ title, shots, first, caption = false, onClose }: { title: string; shots: readonly Shot[]; first: number; caption?: boolean; onClose: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(first);
  useEffect(() => {
    const strip = track.current;
    if (strip) strip.scrollLeft = first * strip.clientWidth;
  }, []);
  const shown = shots[Math.min(seen, shots.length - 1)];
  // (the n-th of its own review's pictures, as its small one says)
  const nth = (shot: Shot) => (shot.review.photos ?? []).indexOf(shot.photo) + 1;
  return (
    <Sheet title={title} onClose={onClose}>
      <div class="gallery">
        <div class="gallery-track" ref={track} onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
          {shots.map((shot) => (
            <div key={`${shot.review.at}:${shot.photo}`} class="look-frame gallery-slide" style={shot.image ? undefined : { "--look-bg": `url("${photoUrl(shot.photo, true)}")` }}>
              {shot.image ? shot.image(shot.photo, false, t("reviewPhotoOf", { name: shot.review.name, n: nth(shot) })) : <img class="look-photo" src={photoUrl(shot.photo, false)} alt={t("reviewPhotoOf", { name: shot.review.name, n: nth(shot) })} decoding="async" />}
            </div>
          ))}
        </div>
        {shots.length > 1 && (
          <span class="gallery-count" aria-hidden="true">
            {Math.min(seen, shots.length - 1) + 1}/{shots.length}
          </span>
        )}
      </div>
      {caption && shown && (
        <div class="shot-said" aria-live="polite">
          <div class="review-head">
            <strong class="review-name">{shown.review.name}</strong>
            <Stars n={shown.review.stars} />
            <span class="hint review-at">{dayText(shown.review.at)}</span>
          </div>
          {shown.review.words && <Lines class="review-words shot-words" text={shown.review.words} />}
          {shown.review.goods && <p class="hint">{t("reviewBought", { goods: listSaid(shown.review.goods) })}</p>}
        </div>
      )}
    </Sheet>
  );
}

/** Pictures in a row, small, each opening them all large (订单有问题: the pictures of what went wrong; `name`: whose they are). */
export function PhotoRow({ photos, name, image }: { image: IssueImage; photos: readonly string[]; name: string }) {
  const [looking, setLooking] = useState<number | null>(null);
  if (!photos.length) return null;
  // (the large view reads a review: these are shown as one's, with nothing else of it)
  const review: PublicReview = { name, stars: 0, words: "", goods: "", reply: "", photos: [...photos], at: 0, ref: "", helpful: 0 };
  return (
    <>
      <ul class="review-photos">
        {photos.map((id, at) => (
          <li key={id}>
            <button type="button" class="review-photo" aria-label={t("reviewPhotoOf", { name, n: at + 1 })} onClick={() => setLooking(at)}>
              {image(id, true, "")}
            </button>
          </li>
        ))}
      </ul>
      {looking !== null && <PhotoSheet title={t("reviewPhotosOf", { name })} shots={photos.map((photo) => ({ photo, review, image }))} first={looking} onClose={() => setLooking(null)} />}
    </>
  );
}

/** 大家晒的图, on a good's page: the pictures in its reviews in a row, newest first, each opening them all large with its review. */
export function BuyerShots({ reviews, count }: { reviews: readonly PublicReview[]; count: number }) {
  const [looking, setLooking] = useState<number | null>(null);
  const shots = reviews.flatMap((review) => (review.photos ?? []).map((photo) => ({ photo, review })));
  if (!shots.length) return null;
  return (
    <section class="panel" aria-labelledby="good-shots">
      <div class="row-between">
        <h2 class="panel-title" id="good-shots">
          {t("goodShots")}
        </h2>
        <span class="hint">{t("goodShotsCount", { n: count })}</span>
      </div>
      <ul class="shots">
        {shots.map((shot, at) => (
          <li key={`${shot.review.at}:${shot.photo}`}>
            <button type="button" class="shot" aria-label={t("reviewPhotoOf", { name: shot.review.name, n: (shot.review.photos ?? []).indexOf(shot.photo) + 1 })} onClick={() => setLooking(at)}>
              <img src={photoUrl(shot.photo, true)} alt="" width={96} height={96} loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>
      {looking !== null && <PhotoSheet title={t("goodShots")} shots={shots} first={looking} caption onClose={() => setLooking(null)} />}
    </section>
  );
}

/** All of a shop's reviews, the newest first, a page at a time; with some that have pictures, those only at a tap (有图). */
export function ReviewsSheet({ slug, shop, first, count, shots = 0, onClose }: { slug: string; shop: string; first: PublicReview[]; count: number; shots?: number; onClose: () => void }) {
  const [only, setOnly] = useState(false);
  // 有用: the newest first, or the most helpful
  const [sort, setSort] = useState<"new" | "helpful">("new");
  const [reviews, setReviews] = useState(first);
  const [more, setMore] = useState(count > first.length);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function next(had: PublicReview[], pictures: boolean, by: "new" | "helpful") {
    setBusy(true);
    setFailed(false);
    try {
      const page = await getShopReviews(slug, by === "helpful" ? { skip: had.length } : { before: had[had.length - 1]?.at ?? Date.now() + 1 }, pictures);
      setReviews([...had, ...page.reviews]);
      setMore(page.more);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  /** All or those with pictures, the newest or the most helpful first: the first page again (the shop's page's, where it's that). */
  function pick(pictures: boolean, by: "new" | "helpful") {
    if (pictures === only && by === sort) return;
    setOnly(pictures);
    setSort(by);
    if (pictures || by === "helpful") {
      setReviews([]);
      void next([], pictures, by);
    } else {
      setReviews(first);
      setMore(count > first.length);
    }
  }
  return (
    <Sheet title={t("reviewsOf", { shop, n: count })} onClose={onClose}>
      <div class="review-tools">
        {shots > 0 && (
          <div class="tabs review-filter" role="group" aria-label={t("reviewsOf", { shop, n: count })}>
            <button type="button" class="tab" aria-pressed={!only} onClick={() => pick(false, sort)}>
              {t("reviewsEvery", { n: count })}
            </button>
            <button type="button" class="tab" aria-pressed={only} onClick={() => pick(true, sort)}>
              {t("reviewsShots", { n: shots })}
            </button>
          </div>
        )}
        {count > 1 && (
          <div class="tabs review-sort" role="group" aria-label={t("reviewsSort")}>
            <button type="button" class="tab" aria-pressed={sort === "new"} onClick={() => pick(only, "new")}>
              {t("reviewsNewest")}
            </button>
            <button type="button" class="tab" aria-pressed={sort === "helpful"} onClick={() => pick(only, "helpful")}>
              {t("reviewsHelpful")}
            </button>
          </div>
        )}
      </div>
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
        <button type="button" class="btn btn-quiet btn-block" disabled={busy} onClick={() => void next(reviews, only, sort)}>
          {t(busy ? "loading" : "reviewsMore")}
        </button>
      )}
    </Sheet>
  );
}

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
      const { readyPhoto } = await import("./photos");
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

/** On a buyer's order page: their review, or, once the order is in their hands, the way to write one. */
export function ReviewPanel({ page, code, tail, asked = false, onPage }: { page: OrderPage; code: string; tail: string; asked?: boolean; onPage: (page: OrderPage) => void }) {
  const [stars, setStars] = useState(0);
  const [words, setWords] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const mine = page.review ?? null;
  // 评价提醒: opened from it, the form comes into sight with its stars ready to pick, once
  const form = useRef<HTMLFormElement>(null);
  const shown = useRef(false);
  const open = !mine && page.mayReview === true;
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
        <ul class="reviews">
          <ReviewItem review={{ ...mine, name: page.order.name, goods: "", ref: mine.ref ?? "", helpful: mine.helpful ?? 0 }} helpful="count" />
        </ul>
      </section>
    );
  }
  if (!page.mayReview) return null;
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
    <form ref={form} class={asked ? "panel review-asked" : "panel"} onSubmit={(event) => void send(event)}>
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
      <PhotoPicks photos={photos} max={REVIEW_PHOTOS_MAX} sending={sending} send={(large, small, medium) => uploadReviewPhoto(code, tail, large, small, medium)} onPhotos={setPhotos} onSending={setSending} onProblem={setProblem} />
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
