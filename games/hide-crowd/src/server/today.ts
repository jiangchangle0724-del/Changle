// What a chat shows with a link to 今日一关 (changle.ca/hide/today): what it is, or, sent on by a friend (?c=,
// room/challenge.ts), their time to beat. Everything else about the page is the game's own (src/client/index.html).
import { readChallenge, seconds } from "../room/challenge";

/** The link's title and the line under it, in both languages: nobody has said which they read yet. */
export function todayCard(code: string | null, now: number): { title: string; line: string } {
  const dare = readChallenge(code, now);
  if (!dare) return { title: "今日一关 · 藏在人群里 Hide in the Crowd", line: "每天一关，所有人都一样，看谁更快。One level a day, the same for everyone. How fast are you?" };
  const time = seconds(dare.ms);
  return {
    title: `${dare.name ? `${dare.name} ` : "朋友"}用了 ${time} 秒，你能更快吗？`,
    line: `藏在人群里 · 今日一关。${dare.name || "A friend"} did today's level of Hide in the Crowd in ${time} s. Can you beat that?`
  };
}

export function withCard(page: Response, code: string | null, now: number): Response {
  const { title, line } = todayCard(code, now);
  const say = (content: string) => ({ element: (element: Element) => void element.setAttribute("content", content) });
  return new HTMLRewriter()
    .on("title", { element: (element) => void element.setInnerContent(title) })
    .on('meta[property="og:title"]', say(title))
    .on('meta[name="description"]', say(line))
    .on('meta[property="og:description"]', say(line))
    .transform(page);
}
