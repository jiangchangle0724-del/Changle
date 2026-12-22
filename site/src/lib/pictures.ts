/**
 * A picture that didn't come (a weak signal) leaves its place empty, not a frame with a torn corner, and is asked
 * for again: three times by itself, and whenever there is a signal again. The same for every picture on the page.
 */
const WAITS = [2000, 7000, 25_000];
const asked = new WeakMap<HTMLImageElement, number>();

/** (the same address once more: a browser keeps nothing of a failure) */
const again = (img: HTMLImageElement) => {
  if (img.isConnected && "lost" in img.dataset) img.src = img.src;
};

export function watchPictures() {
  const on = (type: "error" | "load", then: (img: HTMLImageElement) => void) =>
    document.addEventListener(type, (e) => void (e.target instanceof HTMLImageElement && then(e.target)), true);
  on("error", (img) => {
    img.dataset.lost = "";
    const n = asked.get(img) ?? 0;
    asked.set(img, n + 1);
    if (n < WAITS.length) setTimeout(again, WAITS[n], img);
  });
  on("load", (img) => {
    if ("lost" in img.dataset) delete img.dataset.lost;
    asked.delete(img);
  });
  window.addEventListener("online", () => document.querySelectorAll<HTMLImageElement>("img[data-lost]").forEach(again));
}
