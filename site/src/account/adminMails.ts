/**
 * 后台 · 数据: the mails that went out today, in one line: how many of those the site may send in a day, and what they
 * went on. An app that is past its own borrowed the rest (worker/notice.ts, BORROWS). The day is the mail service's,
 * which is UTC's: it turns at five in the afternoon in B.C.
 */
const NAMES: Record<string, { zh: string; en: string }> = { tuan: { zh: "跟一单", en: "Count Me In" }, split: { zh: "两清", en: "All Square" } };

export function mailToday(apps: { app: string; n: number; own?: number }[], { sent, most }: { sent: number; most: number }, zh: boolean): string {
  const parts = apps
    .filter((x) => x.n > 0)
    .map(({ app, n, own = n }) => {
      const name = NAMES[app]?.[zh ? "zh" : "en"] ?? app;
      const over = n - own;
      return `${name} ${n}${over > 0 ? (zh ? `（借了 ${over}）` : ` (${over} borrowed)`) : ""}`;
    });
  const rest = sent - apps.reduce((n, x) => n + x.n, 0);
  if (rest > 0) parts.push(zh ? `验证码和别的 ${rest}` : `sign-in codes and the rest ${rest}`);
  return zh
    ? `今天发了 ${sent} 封邮件，一天最多 ${most} 封（下午 5 点重新算）：${parts.join("，")}。`
    : `${sent} of the day's ${most} emails sent (the count starts over at 5 pm): ${parts.join(", ")}.`;
}
