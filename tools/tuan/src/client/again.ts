// A script fetched later that didn't come: a tunnel, a lift. Most browsers remember that it failed and never ask for it a
// second time while the page is open, however good the network is by then (T189: 再试一次 asked for nothing). So it's asked
// for once more by an address of its own, which is the same file to the server.

/** Which script it was: Chrome and Firefox say its address. Safari doesn't, and asks again by itself. */
const which = (error: unknown): string | undefined => /https?:\/\/[^\s?]+\.js/.exec(error instanceof Error ? error.message : "")?.[0];

/** One script (`load` is one import(): of several together, each goes through this by itself). */
export const fetched = <T>(load: () => Promise<T>): Promise<T> =>
  load().catch((error: unknown) => {
    const address = which(error);
    if (!address) throw error;
    // (what's thrown the second time names no script, so nothing around this asks once more)
    return (import(`${address}?${Date.now()}`) as Promise<T>).catch(() => {
      throw new Error("no script");
    });
  });
