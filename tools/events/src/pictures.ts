// An event's picture, lighter: the sources' own pictures are whatever was uploaded, and the page
// showed them as they came. On 10 December 2026 one day's page, scrolled through, loaded 23 MB of
// them: Showpass's banners are 1200 x 600 PNGs of 1.4 MB each (16 MB of the 23), shown 270 wide.
// Where a picture's host makes smaller ones itself, the page asks for one of those; the picture as
// it came stays the event's `imageUrl` (the API's, a shared link's preview) and what the page falls
// back on if the smaller one doesn't come (SCRIPT in src/page.ts). No picture goes through us.
//
// Showpass: its own API names a thumbnail of each picture on dcm1eeuyachdi.cloudfront.net
// (`/fit-in/300x300/filters:format(jpeg)/<the picture's path>`); the same picture fit in 800 x 800
// is 30 to 120 KB. Squarespace (Fortune Sound Club, Celebrities): `?format=750w`, its own sizes.
// The Events Calendar sites give their sizes in their answer: chosen when read (src/parsers/tribe.ts).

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
 * fall back on), escaped by `esc`.
 */
export function imgSrc(url: string, esc: (s: string) => string): string {
  const light = lighter(url);
  return light === url ? `src="${esc(url)}"` : `src="${esc(light)}" data-full="${esc(url)}"`;
}
