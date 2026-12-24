// Where the turntable stands on the home page otherwise, for a call whose cities came along: from the world
// clock (约视频), or from the last one (再约一次). People that far apart aren't off to eat or to play, so there is
// nothing to choose: the phone stands on the table alone, with day on one side of it and night on the other.
import type { Activity } from "../../engine";
import { MOON, SUN } from "../art/dishes";
import { Plate } from "./Plate";

const sky = (art: string, name: string) => <svg class={name} viewBox="0 0 48 48" focusable="false" dangerouslySetInnerHTML={{ __html: art }} />;

/** `activity`: its title may say more than that (a birthday over video); `lift`: it's being picked up, as on the turntable. */
export function CallTable({ activity, lift = false }: { activity: Activity; lift?: boolean }) {
  return (
    <div class="wheel wheel-call" data-lift={lift ? "" : undefined} aria-hidden="true">
      {sky(SUN, "wheel-sun")}
      {sky(MOON, "wheel-moon")}
      <div class="wheel-top" />
      <div class="wheel-dish" data-front="">
        <Plate activity={activity} covered={false} />
      </div>
    </div>
  );
}
