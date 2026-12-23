// A merchant asking to open a shop, and the site's owner answering (docs/tuan.md: 申请入驻, 站长审核).
// The shop is made at once and stays `pending` until the owner lets it in: no page of its own, its
// group buys hidden, no orders; its merchant can get a first group buy ready meanwhile. Pure rules
// and the two mails; the server keeps it all (src/server/store.ts) and sends the mails through the
// rooms server's door (src/server/mail.ts).
import { SLUG_RE } from "./ids";
import { clip, SUBJECT_MAX, TEXT_MAX } from "./notice";
import { readLook, type ShopLook } from "./look";
import { booksFirst, readShopWords, type ShopWords, type WordsError } from "./shop";
import { cleanLines } from "./text";
import type { Shop, ShopKind } from "./types";

/**
 * The wording of the declaration a merchant ticks to apply (`applyDeclare` and `applyDeclareMore` in
 * src/client/i18n-my.ts, read together: set as a line and its small print since 2026-12-02, the same
 * words), named by the day it was written. Its record is this name: when the wording changes, so does
 * this, and an application sent with the old one is asked to tick the new one.
 */
export const DECLARATION = "2026-11-18";
/** …and of a place people come to (booksFirst, src/engine/shop.ts), whose words are about its service too (`applyDeclarePlace` and `applyDeclarePlaceMore`). */
export const PLACE_DECLARATION = "2026-12-22";
/** The one an application for this kind of shop has under it. */
export const declarationOf = (kind: unknown): string => (booksFirst(kind) ? PLACE_DECLARATION : DECLARATION);
/** What a merchant may tell the site's owner, and what the owner may answer. */
export const NOTE_MAX = 600;
export const REPLY_MAX = 300;

export interface NewApplication {
  /** the shop's address: /tuan/s/<slug> */
  slug: string;
  words: ShopWords;
  look?: ShopLook;
  /** for the site's owner alone */
  note: string;
  /** which declaration was ticked */
  declared: string;
}

export type ApplyError = WordsError | "slug" | "declare";
export type ReadApplication = { ok: true; application: NewApplication } | { ok: false; error: ApplyError };

/** Check an application as a merchant sent it: the shop's words by the same rules as ever, an address, and the declaration ticked. */
export function readApplication(input: unknown, previous?: Shop, now = 0): ReadApplication {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "bad" };
  const raw = input as Record<string, unknown>;
  const read = readShopWords(raw, previous, now);
  if (!read.ok) return read;
  if (typeof raw.slug !== "string" || !SLUG_RE.test(raw.slug)) return { ok: false, error: "slug" };
  // (a page opened before a place had words of its own sends the others: they were on it)
  const { declared } = raw;
  if (declared !== declarationOf(raw.kind) && declared !== DECLARATION) return { ok: false, error: "declare" };
  const application: NewApplication = { slug: raw.slug, words: read.words, note: cleanLines(raw.note, NOTE_MAX), declared };
  if (raw.reach !== undefined) {
    if (!raw.reach || typeof raw.reach !== "object" || Array.isArray(raw.reach)) return { ok: false, error: "bad" };
    // Accept only the three contact fields. Resending must not replace the shop's photos or layout.
    const { wechat, phone, email } = raw.reach as Record<string, unknown>;
    const look = readLook({ ...previous?.look, wechat, phone, email });
    if (!look.ok) return { ok: false, error: "bad" };
    application.look = look.look;
  }
  return { ok: true, application };
}

/** The owner's answer: let the shop in, send the application back to be changed (saying what), or say no. */
export type Decision = { do: "accept" } | { do: "return"; reply: string } | { do: "decline"; reply: string };
export type ReadDecision = { ok: true; decision: Decision } | { ok: false; error: "bad" | "reply" };

export function readDecision(input: unknown): ReadDecision {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "bad" };
  const raw = input as Record<string, unknown>;
  if (raw.do === "accept") return { ok: true, decision: { do: "accept" } };
  if (raw.do !== "return" && raw.do !== "decline") return { ok: false, error: "bad" };
  const reply = cleanLines(raw.reply, REPLY_MAX);
  // sending it back says what to change; saying no may say why
  if (raw.do === "return" && !reply) return { ok: false, error: "reply" };
  return { ok: true, decision: raw.do === "return" ? { do: "return", reply } : { do: "decline", reply } };
}

const KIND: Record<ShopKind, [zh: string, en: string]> = {
  kitchen: ["私厨", "home kitchen"],
  bakery: ["烘焙甜点", "bakes and sweets"],
  handmade: ["手作饰品", "handmade"],
  care: ["手工皂和护肤", "soap and care"],
  farm: ["农场", "farm"],
  leader: ["团长", "group-buy leader"],
  play: ["玩乐场地", "a place to play"],
  salon: ["美容美发", "beauty and hair"],
  other: ["其他好物", "other finds"],
};

type Mail = { subject: string; text: string };
const mail = (subject: string, zh: string[], en: string[]): Mail => ({ subject: clip(subject, SUBJECT_MAX), text: clip([...zh, "", ...en].join("\n"), TEXT_MAX) });

/**
 * The mail to the site's owner: a shop is asking to be let in (`again`: sent again after being sent
 * back). Only its name and kind and who asked: what it says, its permit and the note to the owner
 * stay on the merchant's home, behind the owner's sign-in.
 */
export function appliedNotice(name: string, kind: ShopKind, email: string, again: boolean): Mail {
  const [zh, en] = KIND[kind];
  return mail(
    `温村好物 开店申请 · Shop application · ${name}`,
    [`${again ? "改过以后又交来的开店申请" : "新的开店申请"}：「${name}」（${zh}），申请人 ${email}。`, "打开审核：通过、退回或不通过。"],
    [`${again ? "Sent again after changes" : "A new shop application"}: "${name}" (${en}), from ${email}.`, "Open it to approve it, send it back or decline it."],
  );
}

/** The mail to the merchant who asked: the owner's answer, with what to do first (a hall's or a salon's is its bookings, T106). */
export function decidedNotice(decision: Decision, name: string, kind?: ShopKind): Mail {
  if (decision.do === "accept") {
    const [zh, en] = booksFirst(kind)
      ? ["把在线预约设好，客人就能自己看空位、约时间；已经设好的，现在就能约了。门口的预约码也可以打印出来贴上。", "Set up its bookings, and people can see what's free and pick a time themselves. If you've set them up already, they can book right away. Print the booking code for your door, too."]
      : ["现在可以上商品、开团、接定制，等的时候准备好的都还在；把店铺链接发进群里，买家就能下单。", "List your goods, start a group buy or take custom orders (what you got ready while you waited is still there), and share your shop's link: buyers can order right away."];
    return mail(`温村好物 「${name}」开通了 · Your shop is open`, [`你的店「${name}」通过了审核，开通了。${zh}`], [`"${name}" has been approved and is open. ${en}`]);
  }
  if (decision.do === "return") {
    return mail(
      `温村好物 开店申请请改一下 · Please update your application`,
      [`站长看了「${name}」的开店申请，请照下面说的改一下，再打开商家后台重新提交：`, "", decision.reply],
      [`The site's owner has looked at the application for "${name}". Please change what's asked above, then send it again from My shop.`],
    );
  }
  return mail(
    `温村好物 开店申请没有通过 · Application not approved`,
    [`「${name}」的开店申请没有通过。`, ...(decision.reply ? ["", decision.reply] : [])],
    [`The application for "${name}" was not approved.`],
  );
}
