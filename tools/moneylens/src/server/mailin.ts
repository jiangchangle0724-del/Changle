/**
 * A message mailed to the inbox (assessment 1.33), read: who it says it is from, and the PDFs attached to it, at most
 * `most` of them. postal-mime reads the MIME; what is a PDF is decided by the file's own first bytes, not by its name
 * or the type the message gives it. Nothing here is logged.
 */
import PostalMime from "postal-mime";
import { isPdf } from "../core/inbox-seal";

export async function pdfsIn(raw: ArrayBuffer, most: number): Promise<{ from: string; pdfs: { name: string; bytes: Uint8Array }[] }> {
  const parsed = await PostalMime.parse(raw, { attachmentEncoding: "arraybuffer" });
  const pdfs = parsed.attachments
    .map((a) => ({ name: a.filename ?? "", bytes: a.content instanceof ArrayBuffer ? new Uint8Array(a.content) : new Uint8Array(0) }))
    .filter((a) => isPdf(a.bytes))
    .slice(0, most);
  return { from: parsed.from?.address ?? "", pdfs };
}
