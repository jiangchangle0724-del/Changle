// A new room is the nearest of a dozen (Steve, 2026-12-22: "多人联机玩起来还是会有延迟"). A Durable Object
// stays for good where its code was first asked for, and where that is can't be chosen, only hinted at:
// ten codes asked for in western North America answered Vancouver in 10 to 83 ms, ten asked for from there
// in 28 to 43 (2026-12-23). So the Worker, which runs right beside whoever opens the room, offers itself a
// dozen codes, sees how far each free one is, and takes the nearest.

export interface Offer<T> {
  code: string;
  room: T;
}
export interface Found<T> extends Offer<T> {
  /** its answer took this long, there and back (ms) */
  away: number;
}

/** an answer this quick is as near as it gets: nobody else is waited for */
const CLOSE_MS = 12;
/**
 * once one has answered, the others get this much longer: a nearer one may only have been slower to be made
 * (with 60 ms, seven rooms of ten opened from Vancouver were 27 to 43 ms away, and three 10)
 */
const GRACE_MS = 220;
/** and none is waited for longer than this */
const LONGEST_MS = 3_000;

/**
 * The free ones, nearest first. Each is asked twice: the first answer may have waited for the room to be
 * made, the second says how far away it is. (One that fails, or takes too long, isn't in it.)
 */
export async function nearest<T extends { here(): Promise<boolean> }>(offers: readonly Offer<T>[]): Promise<Found<T>[]> {
  const found: Found<T>[] = [];
  await new Promise<void>((done) => {
    let left = offers.length;
    if (!left) return done();
    setTimeout(done, LONGEST_MS);
    for (const offer of offers) {
      const ask = async () => {
        if (await offer.room.here()) return;
        const from = Date.now();
        if (await offer.room.here()) return;
        const away = Date.now() - from;
        found.push({ ...offer, away });
        if (away <= CLOSE_MS) done();
        else if (found.length === 1) setTimeout(done, GRACE_MS);
      };
      void ask()
        .catch(() => undefined)
        .then(() => --left === 0 && done());
    }
  });
  return [...found].sort((a, b) => a.away - b.away);
}
