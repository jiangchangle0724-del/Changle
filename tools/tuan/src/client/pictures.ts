// The same picture can arrive as a relative photoUrl or an absolute img.src.
const ready = new Set<string>();
const address = (url: string) => new URL(url, document.baseURI).href;
export const seen = (url: string) => ready.has(address(url));
export const remember = (url: string) => ready.add(address(url));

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
