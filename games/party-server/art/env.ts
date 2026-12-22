// The room the dancers shine with (src/client/stage/light.ts), worked out ahead of time: three's
// PMREM of it, read back as half floats. Run by scripts/env.cjs, which packs it for the stage to load.
import { HalfFloatType, PMREMGenerator, WebGLRenderer } from "three";
import { envScene } from "../src/client/stage/light";

const r = new WebGLRenderer();
Object.assign(window, {
  bake: (size: number) => {
    const t = new PMREMGenerator(r).fromScene(envScene(), 0.03, 0.1, 100, { size });
    if (t.texture.type !== HalfFloatType) throw new Error("not half floats");
    const px = new Uint16Array(t.width * t.height * 4);
    r.readRenderTargetPixels(t, 0, 0, t.width, t.height, px);
    let s = "";
    const b = new Uint8Array(px.buffer);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return { w: t.width, h: t.height, px: btoa(s) };
  },
});
