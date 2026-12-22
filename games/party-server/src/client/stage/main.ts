// The TV's 3D stage as a file of its own (/party/stage.js, three.js and all): the TV shows its code
// and its QR right away and loads this behind them. Whether this device can draw it is asked first:
// in software (no graphics chip, or one the browser won't use) it would take the processor from the
// music and the timing, so then the page keeps its flat look.
import { anyGl, canCoach } from "../coach/index";
import { Show } from "./show";
import { unpack } from "./pack";

async function open(reduced: boolean): Promise<Show | null> {
  if (!canCoach()) return null;
  const res = await fetch("/party/dancer.gz?v=__DANCER__");
  if (!res.ok) throw new Error(`dancer ${res.status}`);
  const show = new Show(unpack(new Uint8Array(await res.arrayBuffer())), reduced);
  show.patient = show.stickers.atOnce = anyGl();
  if (/[?&]gl=any(&|$)/.test(location.search)) show.world.level = 3;
  return show;
}

declare global {
  interface Window {
    partyStage?: { open: typeof open };
  }
}
window.partyStage = { open };
