/**
 * 传画 was picked on 你画我猜's card, before there was a table at all: the phone that opens one remembers it, and says so once the
 * game has begun and there are enough of them (online/games/NetDraw.tsx).
 */
const KEY = "changle.draw.pass";
/** for this evening's table, not for another one later on */
const FOR_MS = 40 * 60_000;

export function wantPass(yes: boolean) {
  try {
    if (yes) sessionStorage.setItem(KEY, String(Date.now()));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* no storage: the button is there on the first page of the game as well */
  }
}

export function wantsPass() {
  try {
    return Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < FOR_MS;
  } catch {
    return false;
  }
}
