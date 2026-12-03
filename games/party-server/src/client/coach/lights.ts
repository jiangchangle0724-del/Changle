// The TV as a stage while a dance plays: beams of light from the top of the screen, swaying with the
// music and kicking on every beat, and a glow on the floor that grows as the floor's streak does
// (everyone hitting the beats together lights the room up). Gold on a gold move. Behind everything
// else on the page, drawn in 2D (no graphics chip needed); with reduced motion the beams stand
// still and don't pulse.

export interface LightCue {
  /** the beat now (its index in the run, how far into it 0 to 1, its length in ms) */
  beat: number;
  frac: number;
  /** a gold move's beat */
  gold: boolean;
  /** dancing (the warm-up and the count-in are dimmer) */
  dancing: boolean;
  /** how lit the floor is, 0 to 1: its streak against a full bar */
  hype: number;
}

/** The beams' colours: the party's neon */
const BEAMS = ["#7ad7ff", "#ff7aa8", "#b49bff", "#5ef0d8"];
const GOLD = "#ffd84a";

export class StageLights {
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private on = false;
  private fade = 0;
  private last = 0;
  private flashAt = -1e9;

  constructor(private readonly reduced: boolean) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "stage-lights";
    this.canvas.setAttribute("aria-hidden", "true");
    this.g = this.canvas.getContext("2d")!;
  }

  /** A moment of light all over (the whole floor PERFECT together): brighter a third of a second, no strobing. */
  flash(local: number) {
    this.flashAt = local;
  }

  /** Each frame: the cue while a dance plays, null otherwise (the lights fade out). */
  frame(cue: LightCue | null, local: number) {
    // (half the frames are plenty for light)
    if (local - this.last < 30) return;
    const dt = Math.min(200, local - this.last);
    this.last = local;
    this.fade = Math.max(0, Math.min(1, this.fade + (cue ? dt / 800 : -dt / 600)));
    if (!this.fade) {
      if (this.on) {
        this.canvas.remove();
        this.on = false;
      }
      return;
    }
    if (!this.on) {
      document.body.prepend(this.canvas);
      this.on = true;
    }
    this.resize();
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = "lighter";
    const c = cue ?? { beat: 0, frac: 0.5, gold: false, dancing: false, hype: 0 };
    const kick = this.reduced ? 0.4 : Math.exp(-c.frac * 4);
    const flash = Math.exp(-Math.max(0, local - this.flashAt) / 300);
    const level = this.fade * (c.dancing ? 1 : 0.55);
    // the beams: from above the top edge, each swaying on its own over eight beats
    const t = (c.beat + c.frac) / 8;
    BEAMS.forEach((color, k) => {
      const x = this.w * (0.14 + 0.24 * k);
      const sway = this.reduced ? 0 : Math.sin(2 * Math.PI * (t + k * 0.27)) * 0.38;
      const ink = c.gold ? GOLD : color;
      const a = level * (0.1 + 0.16 * kick + 0.1 * c.hype + 0.25 * flash);
      this.beam(x, sway + (k - 1.5) * 0.08, ink, a);
    });
    // the floor's glow: bigger and brighter as the streak goes on, a kick on the beat
    const glow = level * ((0.08 + 0.3 * c.hype) * (0.75 + 0.25 * kick) + 0.3 * flash);
    const fg = g.createRadialGradient(this.w / 2, this.h * 1.05, 0, this.w / 2, this.h * 1.05, this.w * (0.35 + 0.25 * c.hype));
    fg.addColorStop(0, alpha(c.gold ? GOLD : "#7ad7ff", glow));
    fg.addColorStop(1, alpha("#7ad7ff", 0));
    g.fillStyle = fg;
    g.fillRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = "source-over";
  }

  /** One beam: from (x, a little above the top), `tilt` radians off straight down, its light fading as it goes. */
  private beam(x: number, tilt: number, color: string, a: number) {
    const g = this.g;
    const len = this.h * 1.25;
    const spread = 0.13;
    const top = -this.h * 0.04;
    const ex = (d: number) => x + Math.sin(tilt + d) * len;
    const ey = (d: number) => top + Math.cos(tilt + d) * len;
    const grad = g.createLinearGradient(x, top, x + Math.sin(tilt) * len, top + Math.cos(tilt) * len);
    grad.addColorStop(0, alpha(color, a));
    grad.addColorStop(0.55, alpha(color, a * 0.35));
    grad.addColorStop(1, alpha(color, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - 6, top);
    g.lineTo(ex(-spread), ey(-spread));
    g.lineTo(ex(spread), ey(spread));
    g.lineTo(x + 6, top);
    g.closePath();
    g.fill();
  }

  private resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }
}

/** "#rrggbb" at an opacity. */
function alpha(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
