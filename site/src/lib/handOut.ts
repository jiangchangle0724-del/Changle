import type { Lang } from "../i18n";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../split/share";

/**
 * A picture made here goes to people, the same way from every button that hands one out. First it is shown, large
 * (components/PictureOut): it is the end of a night, and everyone round the phone wants to see it. From there:
 *
 *   an iPhone's Safari, Android's Chrome   the phone's own share sheet
 *   a computer, another phone's browser    a download
 *   WeChat                                 the picture is pressed and held: an app's own browser has no share sheet
 *                                          and saves nothing, so a tap on 存图 did nothing at all there
 *
 * `seen`: it is on the screen already, so it goes straight out where it can. True once it is out of our hands, as
 * far as a page can tell; false if it was only looked at.
 */
export async function handOut(file: File, o: { lang: Lang; title?: string; alt?: string; seen?: boolean; /** it has just come up (a sound for it) */ onShown?: () => void }): Promise<boolean> {
  if (o.seen && canShareFile(file)) {
    const how = await shareFile(file);
    if (how !== "refused") return how === "sent";
    // (drawing took so long that the tap no longer counts: the sheet has a button to tap)
  }
  if (!o.seen || inWeChat() || byFinger()) {
    let show: typeof import("../components/PictureOut").showPicture | undefined;
    try {
      show = (await import("../components/PictureOut")).showPicture;
    } catch {
      // (no sheet to be had: a download is worth a try)
    }
    if (show) return show(file, o);
  }
  saveFile(file);
  return true;
}

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
export const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
