import { CalendarCheck } from "lucide-react";
import type { launchTile } from "../lib/launch";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { handOff, WHEN } from "./whenDoor";

/**
 * 约时间 · When Works lives at changle.ca/when, from its own code (tools/when): friends tap the
 * times they are free, each on their own phone, and the page shows when everyone can make it. This
 * card is the way in.
 */
/**
 * On the tab since 2026-11-13, once Steve had tried the tool and said it passed
 * (docs/briefs/when.md): its card comes first, ahead of 随便. Setting this back to false takes it
 * off again.
 */
export const WHEN_ON_TAB: boolean = true;
/** its card says 新 / New until this day: 30 days after it went on the tab */
const NEW_UNTIL = "2026-12-13";

/** The card in the Tools tab: a tool's tile, amber like every tool; the whole card opens 约时间. */
export function When({ launch }: { launch: typeof launchTile }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <section className="tool-when" id="tool-when" aria-label={zh ? "约时间" : "When Works"}>
      <Tile
        {...launch("when", { zh: "约时间", en: "When Works" }, CalendarCheck, () => handOff(lang))}
        lang={lang}
        category="tool"
        isNew={new Date().toISOString().slice(0, 10) < NEW_UNTIL}
        line={zh ? "哪天大家都有空？各点各的，一眼看出来" : "When is everyone free? Each taps their own times, and it shows."}
        href={WHEN}
      />
    </section>
  );
}
