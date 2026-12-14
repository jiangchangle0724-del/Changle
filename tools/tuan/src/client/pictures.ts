import { h } from "preact";
import { photoUrl } from "./api";

// The same picture can arrive as a relative photoUrl or an absolute img.src.
const ready = new Set<string>();
const address = (url: string) => new URL(url, document.baseURI).href;
export const seen = (url: string) => ready.has(address(url));
export const remember = (url: string) => ready.add(address(url));

const requested = new Set<string>();
const waiting: string[] = [];
let active = 0;

/** Warm a buyer's pictures once per document, including time spent decoding. */
export function preload(url: string) {
  const src = address(url);
  if (requested.has(src)) return;
  requested.add(src);
  waiting.push(src);
  void next();
}

async function next() {
  if (active >= 6 || !waiting.length) return;
  const src = waiting.shift()!;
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
    void next();
  }
}

/** A sharp copy behind the large picture, without a second accessible name. */
export function smallPicture(id: string) {
  const src = photoUrl(id, true);
  return seen(src) ? h("img", { class: "picture-small", src, alt: "", decoding: "sync" }) : null;
}
