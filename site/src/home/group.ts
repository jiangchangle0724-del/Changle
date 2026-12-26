/** How many people there were last time (four to begin with): who stands on the start sheet, and what the table serves first, until anyone has been counted tonight. */
const GROUP = "changle.group";
export function readGroup() {
  try {
    const n = Number(localStorage.getItem(GROUP));
    return n >= 1 && n <= 15 ? n : 4;
  } catch {
    return 4;
  }
}
export function keepGroup(n: number) {
  try {
    localStorage.setItem(GROUP, String(n));
  } catch {
    /* private window: 4 again next time */
  }
}
