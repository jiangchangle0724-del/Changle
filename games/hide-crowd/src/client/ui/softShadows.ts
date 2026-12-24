// The soft edge of a shadow is the graphics chip's own work: it looks a depth up in a picture and compares it
// (sampler2DShadow, which three.js's PCF shadows are made of). Nearly every chip does. One that can't doesn't say so:
// every comparison fails, and the whole place lies in shade, a third darker and nobody with a shadow of their own (seen
// in Apple's iPhone simulator, 2026-12-24). So it's tried once, on a picture of a single dot that is half deep: is
// something nearer in the light, and something further not? If not, the shadows have hard edges, which any chip can do.
import { oops } from "../oops";

let can: boolean | null = null;

/** Tried the first time it's asked (a few milliseconds: while the lobby is up, preloadPeople), and known from then on. */
export function comparesDepth(): boolean {
  if (can === null) {
    can = tried();
    if (!can) oops("webgl", "the graphics chip can't compare depths: hard-edged shadows");
  }
  return can;
}

const POINT = `#version 300 es
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 4.0;
}`;
const COMPARE = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow depths;
out vec4 color;
void main() {
  color = vec4(texture(depths, vec3(0.5, 0.5, 0.25)), texture(depths, vec3(0.5, 0.5, 0.75)), 0.0, 1.0);
}`;

function tried(): boolean {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  // (no canvas to try it on: then there's none for the arena either)
  if (!gl) return true;
  try {
    // the picture of depths, as three.js makes a shadow's: drawn to, then looked up in
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.clearDepth(0.5);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const program = gl.createProgram()!;
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, POINT],
      [gl.FRAGMENT_SHADER, COMPARE]
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.drawArrays(gl.POINTS, 0, 1);
    const seen = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, seen);
    // (nothing drawn at all, a context lost meanwhile: that says nothing about shadows)
    if (gl.isContextLost() || !seen[3]) return true;
    return seen[0] > 127 && seen[1] < 128;
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
