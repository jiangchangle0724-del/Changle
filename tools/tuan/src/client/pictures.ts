// The same picture can arrive as a relative photoUrl or an absolute img.src.
const ready = new Set<string>();
const address = (url: string) => new URL(url, document.baseURI).href;
export const seen = (url: string) => ready.has(address(url));
export const remember = (url: string) => ready.add(address(url));

/**
 * A picture fades in as it comes, but one this tab has shown before (`again`) is there with the page: no fade starts for an
 * address that was ready before its picture went in. (The merchants' pages too, since 2026-12-31: their shop's own blinked
 * at every tap on the bar along the bottom.) `other`: a picture whose address changes comes in anew. A load doesn't bubble, so it's caught on its way down.
 */
export function picturesCome(again: boolean, other: boolean): void {
  document.addEventListener("load", (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (again) remember(img.src);
    img.dataset.in ??= "";
  }, true);
  const inserted = (img: HTMLImageElement) => {
    const complete = img.complete && img.naturalWidth > 0;
    if (again && (complete || seen(img.src))) {
      if (complete) remember(img.src);
      img.dataset.in = "instant";
    } else if (complete) img.dataset.in = "";
    else if (other) delete img.dataset.in;
  };
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "attributes" && change.target instanceof HTMLImageElement) inserted(change.target);
      for (const node of change.addedNodes) {
        if (node instanceof HTMLImageElement) inserted(node);
        else if (node instanceof Element) node.querySelectorAll("img").forEach(inserted);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, ...(other && { attributeFilter: ["src"] }) });
}

const requested = new Map<string, Promise<void>>();
const waiting: { src: string; settle: () => void }[] = [];
let active = 0;

/** Warm a buyer's pictures once per document, including time spent decoding: settles when it's ready (or failed). */
export function preload(url: string): Promise<void> {
  const src = address(url);
  const known = requested.get(src);
  if (known) return known;
  let settle!: () => void;
  const done = new Promise<void>((resolve) => (settle = resolve));
  requested.set(src, done);
  waiting.push({ src, settle });
  void next();
  return done;
}

async function next() {
  if (active >= 6 || !waiting.length) return;
  const { src, settle } = waiting.shift()!;
  active++;
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    await image.decode();
    remember(src);
  } catch {
    // A failed warm-up mustn't stop the page trying the real image.
  } finally {
    active--;
    settle();
    void next();
  }
}

// (T61, 09) A card's picture below the first screen is asked for only once it comes near the screen (within NEAR of
// it, any side: rows scroll sideways too), not when the browser's own lazy loading would (up to 2,500 px away on a
// slow phone). One watcher for them all; a browser without one asks at once.
const NEAR = "100px";
let watcher: IntersectionObserver | null = null;
const near = new Map<Element, () => void>();

/** Call `come` once `el` is near the screen; returns a way to stop waiting. */
export function whenNear(el: Element, come: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    come();
    return () => undefined;
  }
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const go = near.get(entry.target);
        near.delete(entry.target);
        watcher?.unobserve(entry.target);
        go?.();
      }
    },
    { rootMargin: NEAR },
  );
  near.set(el, come);
  watcher.observe(el);
  return () => {
    near.delete(el);
    watcher?.unobserve(el);
  };
}
