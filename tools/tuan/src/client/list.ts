// The list someone pasted on the 开店 page before they had a shop (T121): kept on this phone while they apply and wait, for
// the shop's own editor to put in (ui/PasteSheet.tsx), and gone once it has, or after a month. The editor opens with it
// once by itself; closed without adding, it's there again only when it's asked for.
const KEY = "tuan.list";
const FOR_MS = 30 * 86_400_000;

interface Kept {
  text: string;
  at: number;
  seen?: boolean;
}
function read(): Kept | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (kept && typeof kept.text === "string" && typeof kept.at === "number" && Date.now() - kept.at < FOR_MS) return kept as Kept;
    if (kept) dropList();
  } catch {
    // (not there, or not one)
  }
  return null;
}
function write(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // (no room, or none allowed: it can be pasted again)
  }
}

export const keepList = (text: string): void => write({ text: text.slice(0, 20_000), at: Date.now() });
/** The list kept here, or "". */
export const keptList = (): string => read()?.text ?? "";
/** One's here that no editor has opened with yet. */
export const listWaits = (): boolean => {
  const kept = read();
  return kept !== null && !kept.seen;
};
export function sawList(): void {
  const kept = read();
  if (kept && !kept.seen) write({ ...kept, seen: true });
}
export function dropList(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // (then it isn't there)
  }
}
