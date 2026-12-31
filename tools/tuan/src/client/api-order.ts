// What only an order's own page asks: its messages, a problem with it, 我到了, its review.
import type { NewIssue } from "../engine/issue";
import type { TalkPage, Made, OrderPage } from "../api";
import { BASE } from "../base";
import { type TalkSent, VOTES_KEPT, ask, myRefs, reviewedHere, sendCopies, tailWords, write } from "./api";

/** 商品问答: the buyer answers, from their order (its last four), a question about one of its goods: their order's page again. */
export const answerQuestion = (code: string, tail: string, question: string, words: string): Promise<OrderPage> => ask(`/orders/${code}/answers`, { method: "POST", body: { question, words }, tail });
/** 订单有问题: say what went wrong with an order in their hands (its pictures sent first, as a review's); the order's page again. */
export const raiseIssue = (code: string, tail: string, issue: NewIssue): Promise<OrderPage> => ask(`/orders/${code}/issue`, { method: "POST", body: issue, tail });
export const getTalk = (code: string, tail: string): Promise<TalkPage> => ask(`/orders/${code}/talk`, { tail });
export const sendTalk = (code: string, tail: string, note: TalkSent): Promise<TalkPage> => ask(`/orders/${code}/talk`, { method: "POST", body: note, tail });
/** 我到了: its buyer is at the pickup point, with a line on how to find them ("" for none). */
export const sayHere = (code: string, tail: string, note: string): Promise<OrderPage> => ask(`/orders/${code}/here`, { method: "POST", body: { note }, tail });
/** 收到了: a parcel is in its buyer's hands. */
export const gotOrder = (code: string, tail: string): Promise<OrderPage> => ask(`/orders/${code}/received`, { method: "POST", body: {}, tail });
export const cancelOrder = (code: string, tail: string): Promise<OrderPage> => ask(`/orders/${code}/cancel`, { method: "POST", body: {}, tail });
/** The buyer reviews their order, once it's in their hands (src/engine/review.ts): their order's page, with the review. */
export const reviewOrder = (code: string, tail: string, review: { stars: number; words: string; photos: string[] }): Promise<OrderPage> => ask(`/orders/${code}/review`, { method: "POST", body: review, tail });
export const keepReviewed = (ref: string): void => {
  if (!reviewedHere().includes(ref)) write("tuan.reviewed", JSON.stringify([ref, ...reviewedHere()].slice(0, VOTES_KEPT)));
};
const MY_REFS_KEPT = 100;
export const keepMyRef = (ref: string): void => {
  if (!myRefs().includes(ref)) write("tuan.myrefs", JSON.stringify([ref, ...myRefs()].slice(0, MY_REFS_KEPT)));
};
/** Send a picture for an order's review (评价带照片), with its four digits, before the review goes in. */
export const uploadReviewPhoto = (code: string, tail: string, large: Blob, small: Blob, medium?: Blob): Promise<Made> => sendCopies(`${BASE}/api/orders/${code}/photos`, tailWords(tail), large, small, medium);
/** Send a picture of what went wrong with an order (订单有问题), with its four digits, before the problem goes in. */
export const uploadIssuePhoto = (code: string, tail: string, large: Blob, small: Blob): Promise<Made> => sendCopies(`${BASE}/api/orders/${code}/issue/photos`, tailWords(tail), large, small);
