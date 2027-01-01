// A year's or a month's flower as a picture to keep or to send (Keep.tsx), and a trip's, under the map of where it was:
// drawn on this device, three wide to four high. It says when, and what the flower means; the amounts only when the
// person asks for them, and never a merchant's name.
import { SIZES, type Point, type TripsMap } from "../../../src/app/map";

export type Poster = {
  /** "我的", or "我的 2026" over a month; and the year or the month, which is set large. Of a trip: when it was, and the place; `beside`: its English name, where that one is Chinese. */
  whose: string;
  large: string;
  beside?: string;
  /** What the flower says, under its small heading. */
  saying: string;
  meaning: string;
  /** A line of figures, when they are to be on it. */
  figures: string | null;
  brand: string;
  place: string;
  /** Of a trip: its map, as so many pixels wide as `wide` says, where it was longest, and the colours of the flower's petals that stands there. */
  trip?: { map: TripsMap; wide: number; main: Point | undefined; petals: readonly string[] };
};
export const POSTER = { w: 1080, h: 1440 } as const;

/** `flower`: its picture, square. `ink`: a token's colour, asked of the page. */
export function drawPoster(canvas: HTMLCanvasElement, flower: ImageData, p: Poster, ink: (token: string) => string, faces: string): void {
  const { w, h } = POSTER, pen = canvas.getContext("2d")!, { trip } = p;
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
  if (trip) {
    // (the map from edge to edge, its land fading out under the name above it and the flower below)
    drawMap(pen, trip, 250, w / trip.wide, ink);
    write(p.whose, 84, 128, 36, 600, soft);
    const size = write(p.large, 80, (size) => 150 + 0.9 * size, 132, 800, night, w - (p.beside ? 340 : 160)), from = 80 + pen.measureText(p.large).width + 28;
    if (p.beside) write(p.beside, from, 150 + 0.9 * size, 60, 600, soft, w - from - 80);
  } else {
    // (when it is stands behind the flower's upper petals, as large as the picture is wide, and whose it is, over that)
    const large = write(p.large, 70, (size) => 380 + 0.2 * size, 420, 800, night, w - 130);
    write(p.whose, 84, 352 - 0.52 * large, 54, 700, soft);
  }

  // the flower, and the soft shadow it throws on the paper
  const cut = document.createElement("canvas");
  cut.width = flower.width;
  cut.height = flower.height;
  cut.getContext("2d")!.putImageData(flower, 0, 0);
  const size = trip ? 700 : 920, x = trip ? w - size - 40 : (w - size) / 2 + 6, y = trip ? 640 : 288;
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

/** One of the five petals of the flower that stands on the map, from its heart up (TripMap.tsx has the same one). */
const PETAL = "M0-1.4C-3.9-3.9-4.3-8.6 0-10.8 4.3-8.6 3.9-3.9 0-1.4Z";

/** A trip's map (TripMap.tsx draws the same on its page), from so far down, so many times as large. */
function drawMap(pen: CanvasRenderingContext2D, { map, main, petals }: NonNullable<Poster["trip"]>, top: number, scale: number, ink: (token: string) => string): void {
  const cobalt = ink("--cobalt"), paper = ink("--color-paper"), dot = (x: number, y: number, r: number, fill: string, edge = 0): void => {
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * Math.PI);
    pen.fillStyle = fill;
    pen.fill();
    if (edge) { pen.lineWidth = edge; pen.strokeStyle = paper; pen.stroke(); }
  };
  pen.save();
  pen.translate(0, top);
  pen.scale(scale, scale);
  // (a canvas draws no line that goes nowhere: each dot of land is a circle here)
  const land = faded(cobalt, 0.34);
  map.dots.forEach((d, i) => { for (const [, x, y] of d.matchAll(/M(-?[\d.]+)[ ,](-?[\d.]+)/g)) dot(Number(x), Number(y), SIZES[i]! / 2, land); });
  const [gone] = map.trips;
  pen.lineCap = "round";
  pen.lineWidth = 2.2;
  pen.strokeStyle = cobalt;
  pen.stroke(new Path2D(gone!.way));
  for (const at of gone!.at) if (at !== main) dot(at.x, at.y, 4, cobalt, 2);
  if (main) {
    pen.save();
    pen.translate(main.x, main.y);
    pen.scale(1.5, 1.5);
    pen.lineWidth = 0.8;
    pen.strokeStyle = paper;
    for (const petal of petals) { const shape = new Path2D(PETAL); pen.fillStyle = petal; pen.fill(shape); pen.stroke(shape); pen.rotate((2 * Math.PI) / petals.length); }
    dot(0, 0, 2.4, ink("--gel-amber"), 0.8);
    pen.restore();
  }
  if (map.home) {
    pen.translate(map.home.x, map.home.y);
    dot(0, 0, 8, ink("--color-text"));
    pen.lineWidth = 1.4;
    pen.lineJoin = "round";
    pen.strokeStyle = paper;
    pen.stroke(new Path2D("M-4 .4 0-3.2 4 .4M-2.8-.4V3.4H2.8V-.4"));
  }
  pen.restore();
}

/** A colour as the page says it ("rgb(…)", "#…"), seen through. */
function faded(colour: string, alpha: number): string {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
