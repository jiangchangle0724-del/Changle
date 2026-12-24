// An event's picture, lighter: the sources' own pictures are whatever was uploaded, and the page
// showed them as they came. On 10 December 2026 one day's page, scrolled through, loaded 23 MB of
// them: Showpass's banners are 1200 x 600 PNGs of 1.4 MB each (16 MB of the 23), shown 270 wide.
// Where a picture's host makes smaller ones itself, the page asks for one of those; the picture as
// it came stays the event's `imageUrl` (the API's, a shared link's preview) and what the page falls
// back on if the smaller one doesn't come (SCRIPT in src/page.ts).
//
// Showpass: its own API names a thumbnail of each picture on dcm1eeuyachdi.cloudfront.net
// (`/fit-in/300x300/filters:format(jpeg)/<the picture's path>`); the same picture fit in 800 x 800
// is 30 to 120 KB. Squarespace (Fortune Sound Club, Celebrities): `?format=750w`, its own sizes.
// The Events Calendar sites give their sizes in their answer: chosen when read (src/parsers/tribe.ts).
//
// The rest (12 December 2026: 201 of the list's 311 pictures, 52 MB as uploaded; the libraries'
// posters run to 2 MB, the PNE's to 4.8 MB) have no smaller one to ask for. Cloudflare makes one:
// /go/pic/<name> answers a listed event's picture 800 wide as a WebP (`cf.image` on this Worker's
// own request for it; Images' free plan, 5,000 different pictures a month, and past that it answers
// an error, never a bill). Only a picture on the published list, only at that one size, so the
// address can't be used to resize anything else or to run the month's count up.

import { USER_AGENT } from "./sources";
import type { PublicEvent } from "./types";

const SHOWPASS = /^https:\/\/doavub8d2uzrx\.cloudfront\.net\/(media\/[^?#]+)$/;
const SQUARESPACE = /^https:\/\/images\.squarespace-cdn\.com\/[^?#]+$/;

/** The picture at a size for a phone's card (about 800 wide), where its host makes one; else as it is. */
export function lighter(url: string): string {
  const showpass = SHOWPASS.exec(url);
  if (showpass) return `https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/${showpass[1]}`;
  if (SQUARESPACE.test(url)) return `${url}?format=750w`;
  return url;
}

/**
 * An <img>'s `src` (and, when a lighter one is asked for, `data-full`: the picture as it came, to
 * fall back on), escaped by `esc`: its host's own smaller one, else ours (/go/pic), else, for one
 * light already or not another site's, the picture itself.
 */
export function imgSrc(url: string, esc: (s: string) => string): string {
  const light = throughUs(url) ? `/go/pic/${picKey(url)}` : lighter(url);
  return light === url ? `src="${esc(url)}"` : `src="${esc(light)}" data-full="${esc(url)}"`;
}

/** Pictures light enough as they come (12 December 2026: Ticketmaster's 40 KB each, VIFF's 34 KB). */
const LIGHT_ALREADY = /^https:\/\/(s1\.ticketm\.net|images\.viff\.org)\//;

/**
 * Whether a picture is one /go/pic makes smaller: another site's, over https, with no smaller one
 * of its host's own, not light already, not an SVG (it isn't a picture of dots to resize).
 */
export function throughUs(url: string): boolean {
  return /^https:\/\/[^/]+\//.test(url) && !/^https:\/\/changle\.ca\//i.test(url) && !LIGHT_ALREADY.test(url) && !/\.svg(?:[?#]|$)/i.test(url) && lighter(url) === url;
}

/**
 * A picture's name in /go/pic/<name>: two hashes of its address (FNV-1a, and one mixed otherwise)
 * in base 36, so the same picture has the same name every day and on every event that shows it.
 */
export function picKey(url: string): string {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (let i = 0; i < url.length; i++) {
    const c = url.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
    b ^= b >>> 13;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export const PIC_PATH = /^\/go\/pic\/([0-9a-z]{2,14})$/;

/** A list's pictures that go through /go/pic, by name: kept beside it when it's published (src/edition.ts). */
export const picturesOf = (events: Pick<PublicEvent, "imageUrl">[]): Record<string, string> =>
  Object.fromEntries(events.flatMap((e) => (e.imageUrl && throughUs(e.imageUrl) ? [[picKey(e.imageUrl), e.imageUrl]] : [])));

/**
 * /go/pic/<name>: a listed event's picture, 800 wide at most, as a WebP, kept a week (its name is
 * its address's). Cloudflare resizes it on the way (`cf.image`) and says so in `cf-resized`; an
 * answer without that header is the picture as it came (resizing isn't on, or it's past the
 * month's count), and it isn't passed on: 404, and the page asks the picture's own site instead.
 * `pictures`: the list's, by name (src/edition.ts). `via` is the asking request's: a request from the resizer itself is never resized again.
 */
export async function smallerPicture(pictures: Record<string, string> | null, name: string, via: string | null, fetcher: typeof fetch = fetch): Promise<Response> {
  const none = (why: string) =>
    new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300", "x-go-pic": why } });
  if (/image-resizing/i.test(via ?? "")) return none("loop");
  const src = pictures && Object.hasOwn(pictures, name) ? pictures[name] : undefined;
  if (!src) return none("unlisted");
  const res = await fetcher(src, {
    headers: { "user-agent": USER_AGENT, accept: "image/avif,image/webp,image/*;q=0.8" },
    cf: { image: { width: 800, fit: "scale-down", format: "webp", quality: 80, anim: false, metadata: "none" } },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res?.ok) return none(`source ${res?.status ?? "unreached"}`);
  const resized = res.headers.get("cf-resized");
  if (!resized || /\berr=/.test(resized)) return none(resized ? "not resized" : "resizing off");
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(type)) return none("not a picture");
  return new Response(res.body, { headers: { "content-type": type, "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" } });
}
