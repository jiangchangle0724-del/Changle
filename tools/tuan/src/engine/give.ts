// 帮人开店 (T122): somebody would like a shop and doesn't know where to start. The site's owner gets it ready for them (its
// name and kind, then its goods and pictures as in any shop's back office) and sends them a link. It opens the shop's
// page as buyers will see it, which nobody else can; one tap, a sign-in, a look at how it's paid and the declaration,
// and it's theirs and open. The shop waits `pending` till then: no page of its own, no orders. Pure rules and the mail;
// the server keeps it all (src/server/give.ts).
import { BASE } from "../base";
import { clip, SUBJECT_MAX, TEXT_MAX } from "./notice";
import { cleanLine } from "./text";
import { SHOP_KINDS, type ShopKind } from "./types";

/** How long a link is good for. */
export const GIVE_DAYS = 14;
export const GIVE_MS = GIVE_DAYS * 86_400_000;
/** Shops waiting to be taken at once: enough for a busy week, and an end to it if something goes on by itself. */
export const GIVES_MAX = 40;
const NAME_MAX = 40;

export interface NewGive {
  name: string;
  kind: ShopKind;
}
export function readGive(input: unknown): NewGive | "bad" | "name" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const { name, kind } = input as Record<string, unknown>;
  if (!SHOP_KINDS.includes(kind as ShopKind)) return "bad";
  const said = cleanLine(name, NAME_MAX);
  return said ? { name: said, kind: kind as ShopKind } : "name";
}

/** A shop waiting to be taken, as the site's owner sees it. */
export interface Give {
  key: string;
  until: number;
  /** when a phone last opened its link */
  seenAt: number | null;
}

/** Its link: the shop's page, with the key. */
export const giveLink = (slug: string, key: string): string => `${BASE}/s/${slug}?take=${key}`;

type Mail = { subject: string; text: string };
const mail = (subject: string, zh: string, en: string): Mail => ({ subject: clip(subject, SUBJECT_MAX), text: clip([zh, "", en].join("\n"), TEXT_MAX) });
/** To the site's owner: the shop has been taken. */
export const takenNotice = (name: string, email: string): Mail =>
  mail(`温村好物 「${name}」收下了 · Shop handed over`, `「${name}」交出去了：${email} 收下了，已经开门。`, `"${name}" has been handed over: ${email} took it, and it's open.`);
/** To whoever took it: where to find it again, once the page they took it on is gone. */
export const yoursNotice = (name: string): Mail =>
  mail(`温村好物 「${name}」是你的了 · Your shop is open`, `你的店「${name}」开门了。看订单、改价钱、上新，都从下面这里进；把它放到手机桌面，来订单会响。`, `Your shop "${name}" is open. This is where you see its orders, change prices and add goods. Put it on your phone's home screen, and it rings when an order comes.`);
