import type { Lang } from "../i18n";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../split/share";

/**
 * A picture made here goes to people, the same way from every button that hands one out:
 *
 *   an iPhone's Safari, Android's Chrome   the phone's own share sheet
 *   a computer                             a download
 *   any other phone, WeChat above all      the picture on a sheet, to press and hold (components/PictureOut):
 *                                          an app's own browser has no share sheet and saves nothing, so a tap on
 *                                          存图 did nothing at all there
 *
 * True once it is out of our hands; a share sheet closed without a pick isn't.
 */
export async function handOut(file: File, o: { lang: Lang; title?: string; alt?: string }): Promise<boolean> {
  if (canShareFile(file)) {
    const how = await shareFile(file);
    if (how !== "refused") return how === "sent";
    // (drawing took so long that the tap no longer counts: the sheet has a button to tap)
  }
  if (inWeChat() || byFinger()) {
    try {
      const { showPicture } = await import("../components/PictureOut");
      await showPicture(file, o);
      return true;
    } catch {
      // (no sheet to be had: a download is worth a try)
    }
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
