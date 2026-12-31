import { canShare, copyText } from "../../../online/share";
import { byFinger, inWeChat } from "../../../split/share";
import type { T } from "../../../i18n";
import { withLink } from "../../../lib/passOn";
import { track } from "../../../lib/track";
import { linkOf, type Answer } from "./link";
import { wentWords, zhLetters, type Went } from "./rules";

/** What 画给朋友猜's steps are counted under (docs/codex-tasks/design/grow-C1-events.md). */
export const COUNTED = "draw-friend";

/** What goes with a drawing into a chat: by itself, as an answer to one, or somebody else's passed on. */
export function wordsFor(word: T, zh: boolean, how: { answer?: Answer; passed?: Went }): string {
  if (how.passed) {
    if (!how.passed.at) return zh ? "这幅画我没猜出来，你看看是什么？" : "I couldn't tell what this is. Can you?";
    return zh ? `这幅画我${wentWords(how.passed, true)}，你呢？` : `I ${wentWords(how.passed, false)}. How about you?`;
  }
  if (how.answer) {
    return zh ? `你那幅我${wentWords(how.answer, true)}！该你猜我的了` : `Yours: I ${wentWords(how.answer, false)}! Now guess mine`;
  }
  return zh ? `猜猜我画的是什么？${zhLetters(word)} 个字` : "Guess what I drew!";
}

export type Sending = "sent" | "copied" | "closed" | "failed";

/**
 * The link on its way: the phone's own share sheet, or copied to be pasted (a computer; WeChat's own browser
 * has no share sheet either, and its menu at the top right does it better: Friend.tsx says so there).
 * (An iPhone gets the link alone: lib/passOn.ts.)
 */
export async function send(code: string, words: string): Promise<Sending> {
  const url = `${linkOf(code)}&from=friend`;
  if (byFinger() && canShare() && !inWeChat()) {
    try {
      await navigator.share(withLink(words, url));
      track("share", COUNTED, "one");
      return "sent";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "closed";
    }
  }
  if (!(await copyText(`${words}\n${url}`))) return "failed";
  track("share", COUNTED, "one");
  return "copied";
}
