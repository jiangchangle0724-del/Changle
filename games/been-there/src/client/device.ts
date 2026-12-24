// What a phone or a screen says of itself: short of memory, or set to save data.

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** The phone is set to save data. */
export const savingData = () => typeof navigator !== "undefined" && !!(navigator as Nav).connection?.saveData;

/** Short of memory, or saving data: it gets the drawn board, and the smaller of what comes in two sizes. */
export function lightDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Nav;
  return savingData() || (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2);
}
