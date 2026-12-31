/**
 * What somebody put down before anyone else had come in is theirs alone, and once others are here the page offers to share
 * it with everyone (smart.ts, soloExpenses; LedgerPage.tsx, SoloNudge). Left as it is once, it isn't offered again: this
 * phone remembers that, for each ledger.
 */
const keyOf = (ledger: string) => `changle.split.solo.${ledger}`;

export function soloLeft(ledger: string): boolean {
  try {
    return !!localStorage.getItem(keyOf(ledger));
  } catch {
    return false;
  }
}

export function leaveSolo(ledger: string) {
  try {
    localStorage.setItem(keyOf(ledger), "1");
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}
