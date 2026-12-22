/** dots to a pixel of the page: as sharp as anybody can see, and on a phone that can't keep up */
export const FULL = 2.5;
export const LEAST = 1.2;

/**
 * How many dots the stars are drawn with while they move. A phone that can't keep up gives up a quarter of them
 * at a time. When giving them all up made nothing faster, it gets them back and that's that: an iPhone saving its
 * battery draws thirty times a second however little there is to draw, and would only have a blurred jar for it.
 */
export class Pace {
  dots = FULL;
  private slow = 0;
  private last: number[] = [];
  /** how long a frame took (seconds) before the first dots were given up */
  private took = 0;
  private settled = false;

  /** a frame came `past` seconds after the one before */
  frame(past: number) {
    // (a longer wait says nothing about the drawing: the page was away, or busy opening)
    if (this.settled || past >= 0.2) return;
    this.last.push(past);
    if (this.last.length > 21) this.last.shift();
    this.slow = past > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow <= 14) return;
    const takes = [...this.last].sort((a, b) => a - b)[this.last.length >> 1];
    this.slow = 0;
    this.last = [];
    if (this.dots > LEAST) {
      this.took ||= takes;
      this.dots = Math.max(LEAST, this.dots * 0.75);
      return;
    }
    this.settled = true;
    if (takes > this.took * 0.85) this.dots = FULL;
  }
}
