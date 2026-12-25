import { IOS } from "../ui/screenAnchor";
import { copyText } from "./clipboard";

/**
 * What a phone's share sheet is given of a link with a few words about it: `navigator.share(withLink(words, url))`.
 * An iPhone gets the link alone, the words as what it is called. With words beside it, Copy in its share sheet takes
 * the words and leaves the link behind (adactio.com/journal/15972; seen in Apple's simulator, iOS 26.5, 2026-12-25), and
 * WeChat's place there takes a link and nothing else.
 */
export const withLink = (words: string, url: string, ios = IOS): ShareData => {
  // (words that lead up to the link, "…该你了：", are a name without their colon)
  const title = words.replace(/\s*[:：]\s*$/, "");
  return ios ? { title, url } : { title, text: words, url };
};

/**
 * A link handed to a friend: through the phone's own share sheet, or copied, to be pasted (a computer; WeChat's own
 * browser, where the chat is one step back and a share sheet leads out of it).
 */
export async function passOn(words: string, url: string, ios = IOS): Promise<"shared" | "copied" | "no"> {
  if (navigator.share && matchMedia("(pointer: coarse)").matches && !/MicroMessenger/i.test(navigator.userAgent)) {
    try {
      await navigator.share(withLink(words, url, ios));
      return "shared";
    } catch (e) {
      // (closing the share sheet isn't a failure)
      if ((e as Error).name === "AbortError") return "no";
    }
  }
  return (await copyText(`${words}\n${url}`)) ? "copied" : "no";
}
