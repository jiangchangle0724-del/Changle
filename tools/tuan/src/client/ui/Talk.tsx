// What buyers say about a shop, answered (商家后台's 店铺, MyShopTab.tsx): its reviews, and the
// questions asked about its goods (商品问答), each in a sheet of its own.
import { useEffect, useState } from "preact/hooks";
import type { MyQuestion, MyReview } from "../../api";
import { ANSWER_MAX } from "../../engine/questions";
import { REPLY_MAX } from "../../engine/review";
import { answerReview, failWord, getMyQuestions, getMyReviews, hideAnswer, moveQuestion } from "../api";
import { useHalfway } from "../halfway";
import { t, whenText, type Key } from "../i18n";
import { Sheet, Skeleton } from "./common";
import { ReviewItem } from "./Reviews";

/** The list didn't come: why, and the way to ask for it again. */
const Lost = ({ why, onAgain }: { why: Key; onAgain: () => void }) => (
  <div class="row center" role="alert">
    <p class="problem">{t(why)}</p>
    <button type="button" class="btn btn-quiet" onClick={onAgain}>
      {t("retry")}
    </button>
  </div>
);

/** A shop's reviews for its people, the newest first: each with the way to answer it; the site's owner also takes one down. */
export function ReviewsDesk({ slug, name, owner, onClose, onChange }: { slug: string; name: string; owner: boolean; onClose: () => void; onChange: () => void }) {
  const [reviews, setReviews] = useState<MyReview[] | null>(null);
  const [failed, setFailed] = useState<Key | null>(null);
  const load = () => {
    setFailed(null);
    void getMyReviews(slug).then(
      (got) => setReviews(got.reviews),
      (e) => setFailed(failWord(e)),
    );
  };
  useEffect(load, []);
  return (
    <Sheet title={t("deskReviews", { shop: name })} onClose={onClose}>
      {failed ? (
        <Lost why={failed} onAgain={load} />
      ) : reviews === null ? (
        <Skeleton />
      ) : reviews.length === 0 ? (
        <p class="hint">{t("reviewsNone")}</p>
      ) : (
        <ul class="reviews">
          {reviews.map((review) => (
            <DeskReview
              key={review.code}
              review={review}
              owner={owner}
              onDone={(one) => {
                setReviews((all) => all?.map((each) => (each.code === one.code ? one : each)) ?? null);
                onChange();
              }}
            />
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** 商品问答: a shop's questions, the latest first, each to answer (or change its answer), hide, or show again; buyers' answers each to hide. */
export function QuestionsDesk({ slug, name, onClose, onChange }: { slug: string; name: string; onClose: () => void; onChange: () => void }) {
  const [questions, setQuestions] = useState<MyQuestion[] | null>(null);
  const [failed, setFailed] = useState<Key | null>(null);
  const load = () => {
    setFailed(null);
    void getMyQuestions(slug).then(
      (got) => setQuestions(got.questions),
      (e) => setFailed(failWord(e)),
    );
  };
  useEffect(load, []);
  const done = (got: { questions: MyQuestion[] }) => {
    setQuestions(got.questions);
    onChange();
  };
  return (
    <Sheet title={t("askDesk", { shop: name })} onClose={onClose}>
      {failed ? (
        <Lost why={failed} onAgain={load} />
      ) : questions === null ? (
        <Skeleton />
      ) : questions.length === 0 ? (
        <p class="hint">{t("askDeskNone")}</p>
      ) : (
        <ul class="questions">
          {/* (those waiting for the shop's answer first, then the rest, each the latest first) */}
          {[...questions]
            .sort((a, b) => Number(waits(b)) - Number(waits(a)))
            .map((one) => (
              <DeskQuestion key={one.id} question={one} onDone={done} />
            ))}
        </ul>
      )}
    </Sheet>
  );
}

/** A question still waiting for its shop's answer (one hidden doesn't wait). */
const waits = (one: MyQuestion): boolean => !one.hidden && !one.answers.some((answer) => answer.shop);

/** One question on its shop's desk: the shop's answer to write or change; it or a buyer's answer hidden or shown. */
function DeskQuestion({ question: one, onDone }: { question: MyQuestion; onDone: (got: { questions: MyQuestion[] }) => void }) {
  const ours = one.answers.find((answer) => answer.shop);
  const [answer, setAnswer, sent] = useHalfway(`said.${one.id}`, ours?.words ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Key | null>(null);
  async function send(move: () => Promise<{ questions: MyQuestion[] }>, what?: "answer") {
    setBusy(true);
    setFailed(null);
    try {
      const got = await move();
      if (what === "answer") sent();
      onDone(got);
    } catch (e) {
      setFailed(failWord(e));
    }
    setBusy(false);
  }
  return (
    <li class="question">
      <p class="hint">
        {one.good} · {whenText(one.at)}
      </p>
      <p class="question-words">
        <span class="qa-mark qa-ask" aria-hidden="true">
          {t("askMarkQ")}
        </span>
        <span>{one.words}</span>
      </p>
      {one.hidden && <span class="chip chip-bad review-hidden">{t("askHidden")}</span>}
      {one.answers
        .filter((each) => !each.shop)
        .map((each) => (
          <div key={each.id} class="answer">
            <span class="qa-mark" aria-hidden="true">
              {t("askMarkA")}
            </span>
            <span class="grow">
              <span class="answer-words">{each.words}</span>
              <span class="hint"> · {t("askByBuyer", { name: each.name })}</span>
              {each.hidden && <span class="hint"> · {t("askHidden")}</span>}
            </span>
            <button type="button" class="link-btn" disabled={busy} onClick={() => void send(() => hideAnswer(each.id, !each.hidden))}>
              {t(each.hidden ? "askShow" : "askHide")}
            </button>
          </div>
        ))}
      <label class="field">
        <span class="field-label">{t("askShopAnswer")}</span>
        <textarea name="answer" rows={2} maxLength={ANSWER_MAX} value={answer} onInput={(event) => setAnswer(event.currentTarget.value)} />
      </label>
      <div class="row">
        <button type="button" class="btn btn-primary btn-sm" disabled={busy || answer.trim() === (ours?.words ?? "")} onClick={() => void send(() => moveQuestion(one.id, { answer }), "answer")}>
          {t(ours ? "askChange" : "askAnswer")}
        </button>
        <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => void send(() => moveQuestion(one.id, { hidden: !one.hidden }))}>
          {t(one.hidden ? "askShow" : "askHideQuestion")}
        </button>
      </div>
      {failed && (
        <p class="problem" role="alert">
          {t(failed)}
        </p>
      )}
    </li>
  );
}

/** One review on its shop's desk: its answer to write or change; taken down or put back by the site's owner. */
function DeskReview({ review, owner, onDone }: { review: MyReview; owner: boolean; onDone: (review: MyReview) => void }) {
  const [reply, setReply, sent] = useHalfway(`reply.${review.code}`, review.reply);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Key | null>(null);
  async function send(move: { reply?: string; hidden?: boolean }) {
    setBusy(true);
    setFailed(null);
    try {
      const got = await answerReview(review.code, move);
      if (move.reply !== undefined) sent();
      onDone(got);
    } catch (e) {
      setFailed(failWord(e));
    }
    setBusy(false);
  }
  return (
    <ReviewItem review={review} helpful="count">
      {review.hidden && <span class="chip chip-bad review-hidden">{t("reviewHidden")}</span>}
      <label class="field">
        <span class="field-label">{t("replyField")}</span>
        <textarea name="reply" rows={2} maxLength={REPLY_MAX} value={reply} onInput={(event) => setReply(event.currentTarget.value)} />
      </label>
      <div class="row">
        <button type="button" class="btn btn-quiet btn-sm" disabled={busy || reply.trim() === review.reply} onClick={() => void send({ reply })}>
          {t(review.reply ? "replyChange" : "replySend")}
        </button>
        {owner && (
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => void send({ hidden: !review.hidden })}>
            {t(review.hidden ? "reviewShow" : "reviewHide")}
          </button>
        )}
      </div>
      {failed && (
        <p class="problem" role="alert">
          {t(failed)}
        </p>
      )}
    </ReviewItem>
  );
}
