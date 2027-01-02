// What Paper.tsx prints, drawn as the pages of a PDF (T239). The app on an iPhone's home screen prints empty sheets, whatever
// its page has on it, where Safari on the same phone prints the page (iOS 26.5; scripts/ios/plays/ways.mjs tries both). So there
// the list goes by the phone's own sheet (save.ts), which prints a PDF, keeps it or sends it on. Black on white.
import { pdfOf } from "../pdf";
import { lines, look } from "./brush";
import type { OnPaper } from "./Paper";

/** US Letter at 150 dots to an inch, the room at its edges, and how much finer it's drawn. */
const [WIDE, HIGH, EDGE, FINE] = [1275, 1650, 96, 2];
const RIGHT = WIDE - EDGE;
/** The box for the pen, and how far in the words begin after it. */
const [BOX, PAST_BOX] = [28, 48];

/** `made`: when, at the right of the line under the title. */
export async function pagedOf({ title, line, parts }: OnPaper, made: string): Promise<Blob> {
  const c = look();
  const head = `800 46px ${c.display}`;
  const [bold, plain] = [700, 500].map((weight) => (size: number) => `${weight} ${size}px ${c.body}`);
  // (the letters these pages need, of a font that comes in parts)
  const all = JSON.stringify([title, line, made, parts]);
  await Promise.allSettled([document.fonts.load(head, title), document.fonts.load(bold(30), all), document.fonts.load(plain(23), all)]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDE * FINE;
  canvas.height = HIGH * FINE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  // what's on each page, drawn once it's known how many there are (one canvas for all: a phone hasn't room for ten)
  const pages: (() => void)[][] = [[]];
  let y = EDGE;
  const put = (draw: () => void) => pages[pages.length - 1].push(draw);
  /** Words one line under another from `from` down, each in a row `step` high. */
  const say = (said: readonly string[], font: string, x: number, from: number, step: number, align: CanvasTextAlign = "left") =>
    put(() => {
      ctx.font = font;
      ctx.textAlign = align;
      said.forEach((one, n) => ctx.fillText(one, x, from + step * (n + 0.5)));
    });
  const rule = (at: number, thick: number) => put(() => ctx.fillRect(EDGE, at, RIGHT - EDGE, thick));
  const fitted = (text: string, font: string, width: number, most: number) => {
    ctx.font = font;
    return lines(ctx, text, width, most);
  };

  const called = fitted(title, head, RIGHT - EDGE, 3);
  say(called, head, EDGE, y, 58);
  y += called.length * 58 + 10;
  ctx.font = plain(22);
  const whose = fitted(line, plain(22), RIGHT - EDGE - ctx.measureText(made).width - 40, 3);
  say(whose, plain(22), EDGE, y, 32);
  say([made], plain(22), RIGHT, y, 32, "right");
  y += whose.length * 32 + 14;
  rule(y, 3);
  y += 14;

  for (const part of parts)
    for (const [n, row] of part.rows.entries()) {
      const from = EDGE + (part.ticks ? PAST_BOX : 0);
      ctx.font = bold(30);
      const room = RIGHT - from - (row.much ? ctx.measureText(row.much).width + 28 : 0);
      const what = fitted(row.what, bold(30), room, 4);
      const more = saidOf(row.more).flatMap((one) => fitted(one, plain(23), room, 12));
      const over = n === 0 && part.title ? 92 : 0;
      const high = what.length * 40 + more.length * 32 + 24;
      // (a row isn't cut in two, and what's over the first goes with it)
      if (y + over + high > HIGH - EDGE) {
        pages.push([]);
        y = EDGE;
      }
      if (over) {
        say([part.title!], bold(32), EDGE, y + 32, 48);
        y += over;
      }
      const top = y + 11;
      if (part.ticks)
        put(() => {
          ctx.lineWidth = 3;
          ctx.strokeRect(EDGE + 2, top + 6, BOX, BOX);
        });
      say(what, bold(30), from, top, 40);
      if (row.much) say([row.much], bold(30), RIGHT, top, 40, "right");
      say(more, plain(23), from, top + what.length * 40, 32);
      y += high;
      rule(y - 1, 1);
    }

  const drawn: Uint8Array<ArrayBuffer>[] = [];
  for (const [n, page] of pages.entries()) {
    ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, WIDE, HIGH);
    ctx.fillStyle = ctx.strokeStyle = c.night;
    ctx.textBaseline = "middle";
    for (const draw of page) draw();
    if (pages.length > 1) {
      ctx.font = plain(20);
      ctx.textAlign = "right";
      ctx.fillText(`${n + 1} / ${pages.length}`, RIGHT, HIGH - EDGE / 2);
    }
    const jpeg = await new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/jpeg", 0.9));
    drawn.push(new Uint8Array(await jpeg.arrayBuffer()));
  }
  return pdfOf(drawn, canvas.width, canvas.height);
}

/** What's under a row, a line each. */
export const saidOf = (more: string | readonly string[] = []): string[] => [more].flat().flatMap((one) => one.split("\n")).filter((one) => one.trim());
