// The TV's 3D stage as a file of its own (/party/stage.js, three.js and all): the TV shows its code
// and its QR right away and loads this behind them. Whether this device can draw it is asked first:
// in software (no graphics chip, or one the browser won't use) it would take the processor from the
// music and the timing, so then the page keeps its flat look.
import { anyGl, canCoach } from "../coach/index";
import { Show } from "./show";
import { unpackEnv } from "./light";
import { TRACKSUIT } from "./outfits";
import { unpack } from "./pack";
import { Wardrobe } from "./wardrobe";

async function open(reduced: boolean): Promise<Show | null> {
  if (!canCoach()) return null;
  const file = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  };
  // (without its light, the stage works it out for itself)
  const wardrobe = new Wardrobe();
  const [dancer, env] = await Promise.all([file("/party/dancer.gz?v=__DANCER__"), file("/party/env.gz?v=__ENV__").then(unpackEnv).catch(() => null), wardrobe.suit(TRACKSUIT.suit)]);
  const show = new Show(unpack(dancer), wardrobe, reduced, env);
  // (three asks for each shader's errors on first use, which waits for the graphics chip: not on people's phones)
  show.world.renderer.debug.checkShaderErrors = !/(^|\.)changle\.ca$/.test(location.hostname);
  show.patient = show.stickers.atOnce = anyGl();
  if (/[?&]gl=any(&|$)/.test(location.search)) show.world.level = 3;
  await show.warm();
  return show;
}

declare global {
  interface Window {
    partyStage?: { open: typeof open };
  }
}
window.partyStage = { open };
