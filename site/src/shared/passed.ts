/**
 * Something of the site's passed on to a friend in the site's own chat (Steve, 2026-12-25: 「在温村好物那边分享好物给好友」).
 * It is words and a link, as anybody would send it: a page from before shows just that, and the chat makes a card of it
 * (account/PassedOn.tsx). A find's picture goes along behind the link, by its number alone.
 */
const SITE = "https://changle.ca";
export type Passed = { words: string; path: string; /** of a find at 温村好物: its photo's number */ pic?: string };

/** The message: what it is, then where. (A chat keeps no line breaks, and a thousand characters.) */
export const passed = ({ words, path, pic }: Passed) => `${words.replace(/\s+/g, " ").trim().slice(0, 300)} ${SITE}${path}${pic ? `#pic=${pic}` : ""}`;

/** Is a message that? Its words, then a page of this site's, and nothing after. */
export function passedIn(body: string): Passed | null {
  const m = /^([\s\S]*\S)\s+https:\/\/changle\.ca(\/[\w\-./?=&%~+]+)(?:#pic=([\w-]{4,64}))?$/.exec(body.trim());
  return m ? { words: m[1], path: m[2], ...(m[3] ? { pic: m[3] } : {}) } : null;
}

/** Words with this site's own addresses told apart, for a chat to make links of (nobody else's: those stay words). */
export function linksIn(body: string): (string | { path: string; said: string })[] {
  const parts: (string | { path: string; said: string })[] = [];
  let from = 0;
  for (const m of body.matchAll(/(?:https:\/\/)?(?<![\w.-])changle\.ca(\/[\w\-./?=&%~+]*[\w\-/=~+])?(?![\w-]|\.\w)/g)) {
    if (m.index > from) parts.push(body.slice(from, m.index));
    parts.push({ path: m[1] ?? "/", said: m[0].replace("https://", "") });
    from = m.index + m[0].length;
  }
  if (from < body.length) parts.push(body.slice(from));
  return parts;
}
