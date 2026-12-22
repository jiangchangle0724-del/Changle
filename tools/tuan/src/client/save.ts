// A file the phone or the computer keeps: a spreadsheet of orders, a report, the codes to print.

/** Save a file under a name any computer takes (Windows won't have \ / : * ? " < > | in one). */
export function saveFile(name: string, file: Blob): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim();
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
/** …a spreadsheet's text (CSV, which Excel, Numbers and Google Sheets open). */
export const saveCsv = (name: string, text: string): void => saveFile(name, new Blob([text], { type: "text/csv;charset=utf-8" }));
