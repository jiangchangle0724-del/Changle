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
