import { IOS } from "../ui/screenAnchor";
import { copyText } from "./clipboard";

/**
 * A link handed to a friend, with a few words about it: through the phone's own share sheet, or copied, to be pasted
 * (a computer; WeChat's own browser, where the chat is one step back and a share sheet leads out of it).
 *
 * An iPhone gets the link alone, the words as what it is called. With words beside it, Copy in its share sheet takes
 * the words and leaves the link behind (adactio.com/journal/15972), and WeChat's place there takes a link and nothing
 * else.
 */
export async function passOn(words: string, url: string, ios = IOS): Promise<"shared" | "copied" | "no"> {
  if (navigator.share && matchMedia("(pointer: coarse)").matches && !/MicroMessenger/i.test(navigator.userAgent)) {
    try {
      await navigator.share(ios ? { title: words, url } : { title: words, text: words, url });
      return "shared";
    } catch (e) {
      // (closing the share sheet isn't a failure)
      if ((e as Error).name === "AbortError") return "no";
    }
  }
  return (await copyText(`${words}\n${url}`)) ? "copied" : "no";
}
