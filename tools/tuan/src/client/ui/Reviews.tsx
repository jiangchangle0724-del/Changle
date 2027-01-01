// What buyers say about a shop (Steve, 2026-11-30: "做评价"; the rules: src/engine/review.ts), as on
// a delivery app or Taobao. A shop's stars added up (★ 4.8 (12)) on its card and its page; its page
// lists the latest reviews, each with its stars, its buyer's name kept short, what they bought and the
// shop's answer, and all of them in a sheet a page at a time. A review's pictures (评价带照片) open large, sideways.
// A good's page has a row of the pictures in its reviews (大家晒的图), each opening large with its
// review; the shop's reviews can be only those with pictures. Each review shown to the public has a
// 有用 a phone can say once (and take back), and the shop's reviews sort by the most helpful too.
// (It's written in ui/ReviewForm.tsx.)
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { PublicReview } from "../../api";
import { failWord, getShopReviews, keepVote, photoUrl, reviewedHere, votedHelpful, voteHelpful } from "../api";
import { dayText, type Key, listSaid, t } from "../i18n";
import { nowish } from "../now";
import { IconStar, Lines, Sheet, Stars, svg } from "./common";
import { onBody } from "./onbody";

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
    <button type="button" class="helpful" aria-pressed={on} onClick={() => void toggle()}>
      <IconThumb filled={on} />
      <span>{n > 0 ? t("helpfulN", { n }) : t("helpful")}</span>
    </button>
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

/** Whose a review is: their name, kept short, or whoever was at the table. */
const byWhom = (review: PublicReview): string => review.name || t("reviewGuest");
/** What it's of: what they bought, came for, or had made. */
const ofWhat = (review: PublicReview): string => {
  const goods = listSaid(review.goods);
  return review.of === "booking" ? t("reviewCame", { goods }) : review.of === "custom" ? t("reviewMade", { goods }) : t("reviewBought", { goods });
};

/** One review: who (kept short), its stars, when; its words; its pictures, small, each opening them large; what they bought; the shop's answer. */
export function ReviewItem({ review, helpful = "vote", children }: { review: PublicReview; helpful?: "vote" | "count"; children?: ComponentChildren }) {
  const [looking, setLooking] = useState<number | null>(null);
  // (an order's page kept on the phone from before reviews had pictures has none)
  const photos = review.photos ?? [];
  return (
    <li class="review">
      <div class="review-head">
        <strong class="review-name">{byWhom(review)}</strong>
        <Stars n={review.stars} />
        <span class="hint review-at">{dayText(review.at)}</span>
      </div>
      {review.words && <Lines class="review-words" text={review.words} />}
      {photos.length > 0 && (
        <ul class="review-photos">
          {photos.map((id, at) => (
            <li key={id}>
              <button type="button" class="review-photo" aria-label={t("reviewPhotoOf", { name: byWhom(review), n: at + 1 })} onClick={() => setLooking(at)}>
                <img src={photoUrl(id, true)} alt="" width={72} height={72} loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {looking !== null && <PhotoSheet title={t("reviewPhotosOf", { name: byWhom(review) })} shots={photos.map((photo) => ({ photo, review }))} first={looking} onClose={() => setLooking(null)} />}
      {review.goods && <p class="hint">{ofWhat(review)}</p>}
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
  // (over the whole page, wherever it's opened from: a message in another sheet, T162)
  return onBody(
    <Sheet title={title} onClose={onClose}>
      <div class="gallery">
        <div class="gallery-track" role="group" aria-label={title} tabIndex={shots.length > 1 ? 0 : undefined} ref={track} onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
          {shots.map((shot) => (
            <div key={`${shot.review.at}:${shot.photo}`} class="look-frame gallery-slide" style={shot.image ? undefined : { "--look-bg": `url("${photoUrl(shot.photo, true)}")` }}>
              {shot.image ? shot.image(shot.photo, false, t("reviewPhotoOf", { name: byWhom(shot.review), n: nth(shot) })) : <img class="look-photo" src={photoUrl(shot.photo, false)} alt={t("reviewPhotoOf", { name: byWhom(shot.review), n: nth(shot) })} decoding="async" />}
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
            <strong class="review-name">{byWhom(shown.review)}</strong>
            <Stars n={shown.review.stars} />
            <span class="hint review-at">{dayText(shown.review.at)}</span>
          </div>
          {shown.review.words && <Lines class="review-words shot-words" text={shown.review.words} />}
          {shown.review.goods && <p class="hint">{ofWhat(shown.review)}</p>}
        </div>
      )}
    </Sheet>
  );
}

/** Pictures in a row, small, each opening them all large (订单有问题: the pictures of what went wrong; `name`: whose they are; `title`: what the large ones are headed, else that). */
export function PhotoRow({ photos, name, title, image }: { image: IssueImage; photos: readonly string[]; name: string; title?: string }) {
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
      {looking !== null && <PhotoSheet title={title ?? t("reviewPhotosOf", { name })} shots={photos.map((photo) => ({ photo, review, image }))} first={looking} onClose={() => setLooking(null)} />}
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
            <button type="button" class="shot" aria-label={t("reviewPhotoOf", { name: byWhom(shot.review), n: (shot.review.photos ?? []).indexOf(shot.photo) + 1 })} onClick={() => setLooking(at)}>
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
  const [failed, setFailed] = useState<Key | null>(null);
  // (another way of looking tapped before this one's answer came: only the last one's counts)
  const turn = useRef(0);
  async function next(had: PublicReview[], pictures: boolean, by: "new" | "helpful") {
    const mine = ++turn.current;
    setBusy(true);
    setFailed(null);
    try {
      const page = await getShopReviews(slug, by === "helpful" ? { skip: had.length } : { before: had[had.length - 1]?.at ?? nowish() + 1 }, pictures);
      if (mine !== turn.current) return;
      setReviews([...had, ...page.reviews]);
      setMore(page.more);
    } catch (e) {
      if (mine !== turn.current) return;
      setFailed(failWord(e));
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
      turn.current++;
      setBusy(false);
      setFailed(null);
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
          {t(failed)}
        </p>
      )}
      {(more || failed || (busy && !reviews.length)) && (
        <button type="button" class="btn btn-quiet btn-block" disabled={busy} onClick={() => void next(reviews, only, sort)}>
          {t(busy ? "loading" : failed ? "retry" : "reviewsMore")}
        </button>
      )}
    </Sheet>
  );
}
