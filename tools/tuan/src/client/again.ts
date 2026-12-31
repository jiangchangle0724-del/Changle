// A script fetched later that didn't come: a tunnel, a lift. Most browsers remember that it failed and never ask for it a
// second time while the page is open, however good the network is by then (T189: 再试一次 asked for nothing). So it's asked
// for once more by an address of its own, which is the same file to the server.
// And where the site has been renewed since the page was opened (a page left open in WeChat for days, T196), the script it
// asks for went with the old one: nothing brings it but the page opened again, as it is now. What was in the cart and what
// was typed are kept on the phone.

/** Which script it was: Chrome and Firefox say its address. Safari doesn't, and asks again by itself. */
const which = (error: unknown): string | undefined => /https?:\/\/[^\s?]+\.js/.exec(error instanceof Error ? error.message : "")?.[0];

/** Whether the site is another than the one this page came from: the page's own script isn't there any more. (With no network, nobody knows: not that.) */
async function renewed(): Promise<boolean> {
  const own = document.querySelector<HTMLScriptElement>('script[src*="/assets/app-"]')?.src;
  return !!own && fetch(own, { method: "HEAD", cache: "no-store" }).then(({ status }) => status === 404, () => false);
}
const KEY = "tuan.renewed";
/** Opens the page again (at `to`, or where it is) if the site's been renewed, and says so. Once a minute: after that it's something else, and whoever asked says there's no getting it. */
export async function reopened(to?: string): Promise<boolean> {
  if (!(await renewed())) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // (nothing's kept here, so it could go on for ever)
    return false;
  }
  if (to) location.replace(to);
  else location.reload();
  return true;
}

/**
 * One script (`load` is one import(): of several together, each goes through this by itself). `quietly`: nobody has asked
 * for it yet, or whoever asked sees to it that the page is opened again.
 */
export const fetched = <T>(load: () => Promise<T>, quietly = false): Promise<T> =>
  load()
    .catch((error: unknown) => {
      const address = which(error);
      if (!address) throw error;
      return import(`${address}?${Date.now()}`) as Promise<T>;
    })
    .catch(async () => {
      // (the page is on its way out: whoever waits for this goes with it)
      if (!quietly && (await reopened())) await new Promise(() => {});
      // (it names no script, so nothing around this asks once more)
      throw new Error("no script");
    });
