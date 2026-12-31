// The pictures of a PDF, out of it (T192): a photo is kept in one as the JPEG it was, or as bare colors, which become a file a
// browser can draw. For src/engine/pdf-rows.ts, which puts each with its good.
import { PdfFile, Stream, type Obj } from "./pdf-file";

const PIXELS_MOST = 40_000_000;
/** As large as a shop's photos are kept: a larger one is made smaller on its way out, or a file of forty would fill a phone. */
const SIDE = 1_600;

/** How many bytes a dot has, and which color they stand for, put into `to`: red, green, blue. */
function colorsIn(file: PdfFile, space: Obj | undefined): { each: number; put: (bytes: Uint8Array, at: number, to: number[]) => void } | null {
  const said = file.get(space);
  const name = Array.isArray(said) ? file.get(said[0]) : said;
  const many = Array.isArray(said) && name === "/ICCBased" ? file.number(file.dict(said[1]).get("N")) : name === "/DeviceRGB" || name === "/CalRGB" || name === "/RGB" ? 3 : name === "/DeviceGray" || name === "/CalGray" || name === "/G" ? 1 : name === "/DeviceCMYK" || name === "/CMYK" ? 4 : 0;
  if (many === 1) return { each: 1, put: (bytes, at, to) => void (to[0] = to[1] = to[2] = bytes[at]) };
  if (many !== 3 && many !== 4) return null;
  return {
    each: many,
    put: (bytes, at, to) => {
      for (let n = 0; n < 3; n++) to[n] = many === 3 ? bytes[at + n] : ((255 - bytes[at + n]) * (255 - bytes[at + 3])) / 255;
    },
  };
}

/** One of them as a file; null where it's kept in a way no browser draws. */
export async function pictureOf(file: PdfFile, picture: Stream): Promise<Blob | null> {
  const { bytes, as } = await file.unpacked(picture);
  if (as === "/DCTDecode" || as === "/DCT") return new Blob([bytes], { type: "image/jpeg" });
  const [wide, high] = [file.number(picture.dict.get("Width")), file.number(picture.dict.get("Height"))];
  if (as || !wide || !high || wide * high > PIXELS_MOST || file.number(picture.dict.get("BitsPerComponent"), 8) !== 8) return null;
  let space = file.get(picture.dict.get("ColorSpace"));
  // (a list of its colors, and which of them each dot is)
  let list: Uint8Array | null = null;
  if (Array.isArray(space) && file.get(space[0]) === "/Indexed") {
    const kept = file.get(space[3]);
    list = kept instanceof Stream ? await file.data(kept) : kept instanceof Uint8Array ? kept : null;
    space = file.get(space[1]);
    if (!list) return null;
  }
  const colors = colorsIn(file, space);
  const each = list ? 1 : (colors?.each ?? 0);
  if (!colors || bytes.length < wide * high * each) return null;
  // (how much of each dot is there at all: on white)
  const mask = file.get(picture.dict.get("SMask"));
  const [maskWide, maskHigh] = mask instanceof Stream ? [file.number(mask.dict.get("Width")), file.number(mask.dict.get("Height"))] : [0, 0];
  const got = mask instanceof Stream && file.number(mask.dict.get("BitsPerComponent"), 8) === 8 ? await file.data(mask) : null;
  const clear = got && got.length >= maskWide * maskHigh ? got : null;
  // (so many dots as one)
  const by = Math.max(1, Math.ceil(Math.max(wide, high) / SIDE));
  const [across, down] = [Math.floor(wide / by), Math.floor(high / by)];
  // a .bmp: 54 bytes of what it is, then its rows from the foot up, blue first, each to a whole four bytes
  const row = (across * 3 + 3) & ~3;
  const out = new Uint8Array(54 + row * down);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0x424d);
  for (const [at, n] of [[2, out.length], [10, 54], [14, 40], [18, across], [22, down], [34, row * down]]) view.setUint32(at, n, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  const color = [0, 0, 0];
  const sum = [0, 0, 0];
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      sum.fill(0);
      for (let dy = 0; dy < by; dy++) {
        for (let dx = 0; dx < by; dx++) {
          const px = x * by + dx;
          const py = y * by + dy;
          const at = (py * wide + px) * each;
          if (list) colors.put(list, bytes[at] * colors.each, color);
          else colors.put(bytes, at, color);
          const there = clear ? clear[Math.floor((py * maskHigh) / high) * maskWide + Math.floor((px * maskWide) / wide)] / 255 : 1;
          for (let n = 0; n < 3; n++) sum[n] += color[n] * there + 255 * (1 - there);
        }
      }
      const to = 54 + (down - 1 - y) * row + x * 3;
      for (let n = 0; n < 3; n++) out[to + 2 - n] = Math.round(sum[n] / (by * by));
    }
  }
  return new Blob([out], { type: "image/bmp" });
}
