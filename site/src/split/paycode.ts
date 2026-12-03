/**
 * 收款码 (2026-12-02, Steve's seventh of eight): someone's payment QR code, kept as the text inside
 * it (read off a picture of it on their own phone), and drawn again for whoever pays them, to scan
 * or save. Only the kinds below are kept, here and on the server (ops.ts, changes.ts, shape.ts): the
 * text is something another person's phone opens to pay, so a code that goes anywhere else isn't
 * taken, and a code too long to be one of these isn't either (cut short it would go nowhere).
 */

export type CodeKind = "wechat" | "alipay" | "unionpay" | "paypal";

/** The longest 收款码 kept (theirs are under a hundred). */
export const CODE_MAX = 300;

const KINDS: [CodeKind, RegExp][] = [
  // 微信收款码: wxp://f2f0…
  ["wechat", /^wxp:\/\/[\w-]{8,}$/],
  // 支付宝收款码: https://qr.alipay.com/fkx… (often all capitals: a QR code holds capitals in less room)
  ["alipay", /^https:\/\/qr\.alipay\.com\/[\w-]{6,}$/i],
  // 云闪付: https://qr.95516.com/…
  ["unionpay", /^https:\/\/qr\.95516\.com\/[\w/-]{6,}$/i],
  // PayPal: paypal.me/name (and an amount), or its own pages for being paid on paypal.com (no other page there)
  ["paypal", /^https:\/\/(?:www\.)?paypal\.me\/[\w.-]+(?:\/[\d.]+[a-z]{0,3})?\/?(?:\?[\w.=&%-]*)?$/i],
  ["paypal", /^https:\/\/www\.paypal\.com\/(?:paypalme|qrcodes)\/[\w./-]+(?:\?[\w.=&%-]*)?$/i],
];

/** Which kind of 收款码 this text is, or null for anything else (or anything longer than CODE_MAX). */
export function codeKind(text: string): CodeKind | null {
  if (text.length > CODE_MAX) return null;
  return KINDS.find(([, kind]) => kind.test(text))?.[0] ?? null;
}
