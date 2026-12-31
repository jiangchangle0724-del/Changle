// 价目表文件 (T190): the price list somebody chose, as the text its rows would be if they had been copied (src/engine/table-file.ts),
// with the pictures in it (T191), or in words why it can't be read. It's read on their own phone and sent nowhere. Comes once a
// file's been chosen, on the 开店 page (Sell.tsx) and in the merchant's own (PasteSheet.tsx).
import { TableError, tableOf, type TableTrouble } from "../../engine/table-file";
import { fetched } from "../again";
import { t, type Key } from "../i18n";
import "../i18n-file";

const WHY: Record<TableTrouble, Key> = { old: "tfOld", locked: "tfLocked", numbers: "tfNumbers", pdf: "tfPdf", picture: "tfPicture", kind: "tfKind", large: "tfLarge", empty: "tfEmpty", browser: "tfBrowser" };

export async function textOf(file: File): Promise<{ text: string; pictures: Blob[] } | { wrong: string }> {
  try {
    return await tableOf(await file.arrayBuffer(), () => fetched(() => import("../../engine/pdf-rows")));
  } catch (e) {
    return { wrong: t(e instanceof TableError ? WHY[e.why] : "tfAgain") };
  }
}
