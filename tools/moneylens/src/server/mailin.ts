/**
 * A message mailed to the inbox (assessment 1.33), read: who it says it is from, and the statements attached to it, at
 * most `most` of them. postal-mime reads the MIME; what is a statement is decided by the file's own first bytes, and for
 * text and packed files by its name too (`isStatement`), never by the type the message gives it. Nothing here is logged.
 */
import PostalMime from "postal-mime";
import { isStatement } from "./inbox";

export async function statementsIn(raw: ArrayBuffer, most: number): Promise<{ from: string; files: { name: string; bytes: Uint8Array }[] }> {
  const parsed = await PostalMime.parse(raw, { attachmentEncoding: "arraybuffer" });
  const files = parsed.attachments
    .map((a) => ({ name: a.filename ?? "", bytes: a.content instanceof ArrayBuffer ? new Uint8Array(a.content) : new Uint8Array(0) }))
    .filter((a) => isStatement(a.bytes, a.name))
    .slice(0, most);
  return { from: parsed.from?.address ?? "", files };
}
