// Reading a body (a source's answer, a page handed over) without taking more than a limit into
// memory. The run's steps use it, the hand-over endpoint and the GitHub job too (src/handoff.ts).

/** The body is larger than the limit. */
export class TooLarge extends Error {}

/**
 * A body's text, refusing one larger than `max` bytes: by its declared length, or as it streams in.
 * With `enough`, only as far as that says, of what came last: the rest isn't read.
 */
export async function readCapped(from: { headers: Headers; body: ReadableStream | null }, max: number, enough?: (newest: string) => boolean): Promise<string> {
  const declared = Number(from.headers.get("content-length") ?? 0);
  if (declared > max) throw new TooLarge(`too large: ${declared} bytes`);
  const reader = from.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  const pieces: string[] = [];
  let size = 0;
  let newest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new TooLarge(`too large: over ${max} bytes`);
    }
    const piece = decoder.decode(value, { stream: true });
    pieces.push(piece);
    if (!enough) continue;
    // (with the end of the piece before it, for what the cut between them split)
    newest = newest.slice(-200) + piece;
    if (enough(newest)) {
      await reader.cancel();
      return pieces.join("");
    }
  }
  return pieces.join("") + decoder.decode();
}
