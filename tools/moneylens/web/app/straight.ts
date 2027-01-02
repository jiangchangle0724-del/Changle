// Straight in. Nobody is signed in to MoneyLens in this browser, and the sign-in starts by itself where somebody has already
// asked for one: they come by a link on changle.ca itself, or were let in on this browser before and did not sign out. (Steve,
// 1 January 2027: "如果我已经在主站登陆后，点进这个程序就可以直接进入，没有登录的话需要提醒登录". On changle.ca the one who is signed in
// goes on by themselves; anybody else meets its own sign-in there, and goes on after it: site/src/tools/Finance.tsx.)
//
// Whoever else leads a browser here gets no further than before: for somebody this browser does not know, the page waits for
// a press. And what is begun can only end in the vault of whoever is signed in on changle.ca in this same browser.
// docs/moneylens/security-assessment.md, "Where a sign-in starts".

/** That this browser was let in. One letter, of no account: that somebody was, not who. Signing out takes it away. */
const IN = "moneylens.in";
/** When a sign-in last started by itself in this tab: one that does not hold (cookies refused, say) is not started over and over. */
const WENT = "moneylens.went";
const AGAIN = 120_000;

export function letIn(yes: boolean): void {
  try {
    if (yes) localStorage.setItem(IN, "1");
    else localStorage.removeItem(IN);
  } catch { /* (storage is refused: then it takes a press, as it always did) */ }
}

/** By a link on changle.ca, just now: not by "back", and not because the page was loaded again (after signing out, for one). */
function fromHome(): boolean {
  const [how] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (how?.type !== "navigate" || !document.referrer) return false;
  // (the site this is part of: changle.ca for money.changle.ca)
  const [there, here] = [new URL(document.referrer), location].map(({ hostname }) => hostname.split(".").slice(-2).join("."));
  return there === here && new URL(document.referrer).origin !== location.origin;
}

/** Whether the page, opened with nobody signed in, goes for it by itself. Said yes to once: what is said after that is no, for two minutes. */
export function straight(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(WENT)) < AGAIN || !(localStorage.getItem(IN) || fromHome())) return false;
    sessionStorage.setItem(WENT, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}
