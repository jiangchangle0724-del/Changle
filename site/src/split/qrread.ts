/**
 * The text inside a QR code in a picture (收款码, paycode.ts): read on the phone, never sent
 * anywhere. The phone's own reader when it has one (Chrome on Android), or else jsQR, downloaded
 * only now, the first time a picture is chosen. Null when no code is found in it.
 */

/** The longest side a picture is read at: a screenshot's code reads as well, and much faster. */
const READ_AT = 1200;

type Detector = { detect: (image: ImageBitmapSource) => Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

export async function readQr(file: Blob): Promise<string | null> {
  const picture = await pictureOf(file);
  if (!picture) return null;
  const native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (native) {
    try {
      const found = await new native({ formats: ["qr_code"] }).detect(picture);
      if (found[0]?.rawValue) return found[0].rawValue;
    } catch {
      // (a phone that has the reader but not for QR codes: jsQR reads it)
    }
  }
  const scale = Math.min(1, READ_AT / Math.max(picture.width, picture.height));
  const width = Math.max(1, Math.round(picture.width * scale));
  const height = Math.max(1, Math.round(picture.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  pen.drawImage(picture, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height);
  const { default: jsQR } = await import("jsqr");
  return jsQR(data, width, height, { inversionAttempts: "attemptBoth" })?.data || null;
}

/** The picture, ready to draw (a phone that can't open it: null). */
async function pictureOf(file: Blob): Promise<ImageBitmap | HTMLImageElement | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
