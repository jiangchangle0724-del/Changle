// A year's or a month's flower as a picture to keep or to send (Keep.tsx): drawn on this device, three wide to four high.
// It says when, and what the flower means; the amounts only when the person asks for them, and never a merchant's name.
export type Poster = {
  /** "我的", or "我的 2026" over a month; and the year or the month, which is set large. */
  whose: string;
  large: string;
  /** What the flower says, under its small heading. */
  saying: string;
  meaning: string;
  /** A line of figures, when they are to be on it. */
  figures: string | null;
  brand: string;
  place: string;
};
export const POSTER = { w: 1080, h: 1440 } as const;

/** `flower`: its picture, square. `ink`: a token's colour, asked of the page. */
export function drawPoster(canvas: HTMLCanvasElement, flower: ImageData, p: Poster, ink: (token: string) => string, faces: string): void {
  const { w, h } = POSTER, pen = canvas.getContext("2d")!;
  canvas.width = w;
  canvas.height = h;
  const paper = ink("--color-paper"), night = ink("--color-text"), soft = ink("--color-text-2");
  pen.fillStyle = paper;
  pen.fillRect(0, 0, w, h);
  // the light the app's first card stands in: periwinkle from above, a warm one from below
  const light = (x: number, y: number, r: number, token: string, strength: number): void => {
    const glow = pen.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pen.globalAlpha = 1;
      glow.addColorStop(t, faded(ink(token), strength * (1 - t) ** 2));
    }
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
  };
  light(w * 0.96, -40, 1150, "--gel-periwinkle", 0.62);
  light(-60, h * 0.98, 980, "--gel-tangerine", 0.3);
  light(w * 1.02, h * 0.86, 760, "--gel-orchid", 0.2);

  /** As large as `size`, or as fits in `most`; `y` may go by how large it turned out. */
  const write = (text: string, x: number, y: number | ((size: number) => number), size: number, weight: number, colour: string, most = w - 2 * x, align: CanvasTextAlign = "left"): number => {
    let now = size;
    pen.textAlign = align;
    pen.textBaseline = "alphabetic";
    do pen.font = `${weight} ${now}px ${faces}`; while (pen.measureText(text).width > most && (now *= 0.98) > 12);
    pen.fillStyle = colour;
    pen.fillText(text, x, typeof y === "number" ? y : y(now));
    return now;
  };
  // (when it is stands behind the flower's upper petals, as large as the picture is wide, and whose it is, over that)
  const large = write(p.large, 70, (size) => 380 + 0.2 * size, 420, 800, night, w - 130);
  write(p.whose, 84, 352 - 0.52 * large, 54, 700, soft);

  // the flower, and the soft shadow it throws on the paper
  const cut = document.createElement("canvas");
  cut.width = flower.width;
  cut.height = flower.height;
  cut.getContext("2d")!.putImageData(flower, 0, 0);
  const size = 920, x = (w - size) / 2 + 6, y = 288;
  pen.save();
  pen.shadowColor = faded(ink("--night"), 0.34);
  pen.shadowBlur = 90;
  pen.shadowOffsetX = 34;
  pen.shadowOffsetY = 60;
  pen.drawImage(cut, x, y, size, size);
  pen.restore();

  write(p.saying, 84, 1200, 34, 600, soft);
  write(p.meaning, 82, 1290, 86, 800, night, w - 170);
  if (p.figures) write(p.figures, 84, 1352, 34, 600, soft);
  write(p.brand, 84, 1404, 28, 700, night, 500);
  write(p.place, w - 84, 1404, 28, 500, soft, 460, "right");
}

/** A colour as the page says it ("rgb(…)", "#…"), seen through. */
function faded(colour: string, alpha: number): string {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
