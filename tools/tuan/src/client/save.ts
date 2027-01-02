// A file the phone or the computer keeps: a spreadsheet of orders, a report, the codes to print, a picture.

/**
 * Whether a download is one here. The app on an iPhone's home screen has none: a press leaves the page for another that shows
 * the file's name and little else. There the phone's own sheet takes the file, over the page: into 照片, 文件, a chat.
 */
export const downloads = (): boolean => (navigator as Navigator & { standalone?: boolean }).standalone !== true;

/** Save a file under a name any computer takes (Windows won't have \ / : * ? " < > | in one). False: it's still to be saved, by a press of its own (that sheet comes up in a press, and not once the file took its time). */
export async function saveFile(name: string, file: Blob): Promise<boolean> {
  const called = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim();
  const files = downloads() ? [] : [new File([file], called, { type: file.type })];
  if (files.length && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return true;
    } catch (error) {
      // (put away by whoever it was for, or already up)
      if ((error as Error).name === "NotAllowedError") return false;
      if (["AbortError", "InvalidStateError"].includes((error as Error).name)) return true;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = called;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}
/** …a spreadsheet's text (CSV, which Excel, Numbers and Google Sheets open). */
export const saveCsv = (name: string, text: string): void => void saveFile(name, new Blob([text], { type: "text/csv;charset=utf-8" }));
