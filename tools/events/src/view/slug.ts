/**
 * An event's short name for its own page: FNV-1a of its id (32 bits) in base 36, at most 7 letters
 * and digits, the same every day the event is listed. The phone works it out the same way for what it has saved.
 */
export function slugOf(id: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
