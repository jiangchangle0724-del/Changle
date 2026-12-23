import { fill } from "../i18n";
import { useStore } from "../store";
import { cny, type cnyClock } from "./cnyText";
import { Clock } from "./NyeClock";

/** How long until the Lunar New Year; once it is here, the wish in gold, and on its fifteenth day the lanterns'. */
export function CnyClock({ left, happy, lantern, animal }: ReturnType<typeof cnyClock>) {
  const { tr } = useStore();
  const words = { animal: tr(animal) };
  return <Clock left={left} until={fill(tr(cny.until), words)} done={happy ? { big: tr(lantern ? cny.lanternBig : cny.greeting), line: fill(tr(lantern ? cny.lantern : cny.happy), words) } : undefined} />;
}
