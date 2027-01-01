/**
 * What is on a canvas as a picture of its own, in this page's memory and nowhere else: a scan's page, or a photograph that
 * was turned the right way up. It is read, and shown beside the lines that were read from it, as a chosen picture is. The
 * canvas is let go of (an iPhone counts one against the page until it is).
 */
export async function pictureOf(canvas: HTMLCanvasElement, name: string, lastModified: number): Promise<File> {
  const dots = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.94));
  canvas.width = canvas.height = 0;
  if (!dots) throw new Error("no-picture");
  return new File([dots], name, { type: "image/jpeg", lastModified });
}
