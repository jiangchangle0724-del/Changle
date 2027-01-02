/**
 * Robots and the list's filters. The page in every mix of day, kind, area, price and words is a few hundred
 * thousand addresses of the same two weeks. robots.txt (site/public/robots.txt) asks robots for the whole list,
 * this weekend's and each event's own page only; one that walks through the mixes anyway is told there's nothing
 * there, before the list is read or a page is drawn. (One asked for twenty thousand of them on 1 January 2027,
 * and now and then the page took too long to draw.)
 *
 * What fetches a link's picture for a chat isn't one of these: people do pass a filtered list on.
 */
const ROBOT = /bot\b|crawler|spider|indexer|externalagent|\bcompatible;/i;
const PREVIEW = /externalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|discordbot|linkedinbot|pinterestbot|skypeuripreview|micromessenger|iframely|embedly/i;

/** A program that says it is one and reads page after page; not a browser, nor what draws a link's preview. */
export const isCrawler = (agent: string | null): boolean => !!agent && ROBOT.test(agent) && !PREVIEW.test(agent);

/** Whether an address of the page asks for a part of the list, not the whole two weeks or this weekend's. */
export const isPart = (p: URLSearchParams): boolean => ["cat", "area", "price", "q", "view"].some((k) => p.has(k)) || !["", "weekend"].includes(p.get("day") ?? "");

/** What a robot gets for a part of it: nothing there, and for a day no need to ask again. */
export const noPart = (): Response =>
  new Response("The whole list is at https://changle.ca/go/\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400", "x-robots-tag": "noindex, nofollow" } });
