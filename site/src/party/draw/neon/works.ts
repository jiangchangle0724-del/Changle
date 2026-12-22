import { Card, type Program } from "./card";
import { DOWN_F, FULL_V, INK_F, SPARK_F, SPARK_V, UP_F } from "./glsl";
import { BOX_V, GLIMMER_F, LOT_F, SKY_F, TILE, TILE_F, TILE_PX, TUBE_V, VIEW_F, WORD_F, WORD_V } from "./streetGlsl";

type Name = "tile" | "sky" | "lot" | "tube" | "word" | "glimmer" | "down" | "up" | "view" | "spark";

/**
 * What a street (street.ts) is drawn with: a canvas, its graphics, the street's programs and the
 * brickwork. A street comes and goes with each lap's end, and the pictures to keep are streets of their
 * own; this stays, because the programs are long and a phone needs a second or more to make them
 * (ahead.ts makes them while the lap is still being played).
 */
export class Works {
  readonly canvas = document.createElement("canvas");
  readonly gl: WebGL2RenderingContext;
  card!: Card;
  prog!: Record<Name, Program>;
  brick: WebGLTexture | null = null;
  /** the phone took the graphics away: it was asleep, or short of memory */
  gone = false;
  /** how often they were begun: what was half made before belongs to the graphics that are gone */
  turn = 0;
  /** the street that is up: told when they are gone, and when they are back and everything is made again */
  up: { lost: () => void; back: () => void } | null = null;

  constructor() {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.begin();
    this.canvas.addEventListener("webglcontextlost", this.onLost);
    this.canvas.addEventListener("webglcontextrestored", this.onBack);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.gone = true;
    this.up?.lost();
  };
  private onBack = () => {
    this.gone = false;
    this.begin();
    if (!this.up) return;
    this.finish();
    this.up.back();
  };

  /** All the programs, started and not waited for. */
  private begin() {
    this.turn++;
    const card = (this.card = new Card(this.gl));
    const piece = ["aLine", "aMore", "aColor"];
    this.brick = null;
    this.prog = {
      tile: card.program(FULL_V, TILE_F),
      sky: card.program(BOX_V, SKY_F),
      lot: card.program(BOX_V, LOT_F),
      tube: card.program(TUBE_V, INK_F, piece),
      word: card.program(WORD_V, WORD_F),
      glimmer: card.program(FULL_V, GLIMMER_F),
      down: card.program(FULL_V, DOWN_F),
      up: card.program(FULL_V, UP_F),
      view: card.program(FULL_V, VIEW_F),
      spark: card.program(SPARK_V, SPARK_F, piece),
    };
  }

  /** What is still missing, made now. */
  finish() {
    if (this.brick || this.gone) return;
    this.card.check(...Object.values(this.prog));
    this.lay();
  }

  /** The brickwork, drawn once. */
  lay() {
    if (this.brick || this.gone) return;
    const { gl, card, prog } = this;
    const t = card.target(TILE[0] * TILE_PX, TILE[1] * TILE_PX, false);
    gl.useProgram(prog.tile.p);
    gl.uniform1f(prog.tile.u("uFlip"), 1);
    card.pass(t);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.deleteFramebuffer(t.fb);
    this.brick = t.tex;
  }

  /** Finished with them: the graphics card forgets everything. */
  destroy() {
    this.gone = true;
    this.up = null;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onBack);
    this.canvas.remove();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
