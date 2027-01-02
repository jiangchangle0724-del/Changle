// Straight in. Nobody is signed in to MoneyLens in this browser, and the sign-in starts by itself where the press for it was
// made on changle.ca: at a link there that leads here. (Steve, 1 January 2027: "如果我已经在主站登陆后，点进这个程序就可以直接进入，没有登录的话需要
// 提醒登录". The one who is signed in there goes on by themselves; anybody else meets its own sign-in on the way, and goes on
// after it: site/src/tools/Finance.tsx. Its card has a shorter way still: site/src/tools/financeWay.ts.)
//
// Come to from anywhere else, by its address, by its icon, loaded again or gone back to, the page waits for a press, as it
// always did: a device that was signed out from another one does not come back by itself.
// docs/moneylens/security-assessment.md, 1.43.

/** When a sign-in last started by itself in this tab: one that does not hold (cookies refused, say) is not started over and over. */
const WENT = "moneylens.went";
const AGAIN = 120_000;

/** The site an address is part of: changle.ca for money.changle.ca. */
const siteOf = ({ hostname }: { hostname: string }): string => hostname.split(".").slice(-2).join(".");

/** Whether the page, opened with nobody signed in, goes for it by itself. Said yes to once: what is said after that is no, for two minutes. */
export function straight(): boolean {
  try {
    const [how] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (how?.type !== "navigate" || !document.referrer) return false;
    const from = new URL(document.referrer);
    if (siteOf(from) !== siteOf(location) || from.origin === location.origin) return false;
    if (Date.now() - Number(sessionStorage.getItem(WENT)) < AGAIN) return false;
    sessionStorage.setItem(WENT, String(Date.now()));
    return true;
  } catch {
    return false; // (storage is refused: then it takes a press here)
  }
}
