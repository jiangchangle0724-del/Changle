// The words of 价目表文件 (T190): why the file somebody chose can't be read, and what to do instead (src/client/ui/table-text.ts),
// in Chinese and in English. They come with what reads it, once one's been chosen.
import { addStrings } from "./i18n";

export const FILE_STRINGS = {
  tfOld: { zh: "这是旧版 Excel 或 Word 存的（.xls、.doc）。在电脑上打开它，另存为 .xlsx 或 .docx，再来选。", en: "This is from an old Excel or Word (.xls, .doc). Open it on a computer, save it as .xlsx or .docx, and choose that." },
  tfLocked: { zh: "这个文件有密码，打不开。去掉密码存一份，再来选。", en: "This file has a password. Save a copy without one, and choose that." },
  tfNumbers: { zh: "这是 Numbers 表格。在 Numbers 里导出成 Excel，再来选。", en: "This is a Numbers file. Export it to Excel from Numbers, and choose that." },
  tfPdf: { zh: "PDF 读不了。打开它，把字选上，复制，再回来粘贴。", en: "A PDF can't be read here. Open it, select the words, copy them, and paste them here." },
  tfPicture: { zh: "这是一张图片。先把上面的字提取出来，再回来粘贴。", en: "That's a picture. Take the words off it first, then paste them here." },
  tfKind: { zh: "这种文件读不了。Excel（.xlsx）、Word（.docx）和 CSV 都行。", en: "This kind of file can't be read. Excel (.xlsx), Word (.docx) and CSV can." },
  tfLarge: { zh: "文件太大了。把里面的图片删掉，存一份，再来选。", en: "The file's too large. Save a copy without its pictures, and choose that." },
  tfEmpty: { zh: "这个文件里没有字。", en: "There's nothing written in this file." },
  tfBrowser: { zh: "这个浏览器太旧，打不开 Excel 和 Word。在表格里选上那几行，复制，再回来粘贴。", en: "This browser is too old for Excel and Word files. Copy the rows and paste them here." },
  tfAgain: { zh: "没读成，再选一次试试。", en: "That didn't work. Try choosing it again." },
} as const;
addStrings(FILE_STRINGS);
