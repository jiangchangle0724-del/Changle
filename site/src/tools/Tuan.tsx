import { Store } from "lucide-react";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";

/**
 * 温村好物 · Van Finds (跟一单 · Count Me In until 2026-11-29) lives at changle.ca/tuan, from its own
 * code (tools/tuan): Greater Vancouver's small shops (home kitchens, bakers, makers, farms), each on
 * a page it dresses itself, with group buys one of the things a shop may run. A buyer orders without
 * signing in and pays the merchant directly; its home page also leads merchants to their shops. This
 * card is the way in. Same site, so it shares this phone's storage: the language goes along.
 */
export const TUAN = "/tuan/";
/** its card says 新 / New until this day: 30 days after it came back as 温村好物 (2026-11-29) */
const NEW_UNTIL = "2026-12-29";

function handOff(lang: "zh" | "en") {
  try {
    localStorage.setItem("tuan.lang", lang);
  } catch {
    // private mode: 温村好物 goes by the phone
  }
}

/** The card in the Tools tab: a tool's tile, amber like every tool; the whole card opens 温村好物. */
export function Tuan() {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <section className="tool-tuan" id="tool-tuan" aria-label={zh ? "温村好物" : "Van Finds"}>
      <Tile
        name={{ zh: "温村好物", en: "Van Finds" }}
        lang={lang}
        icon={Store}
        category="tool"
        isNew={new Date().toISOString().slice(0, 10) < NEW_UNTIL}
        line={zh ? "大温小店的好东西：私厨、烘焙、手作，点开就能下单" : "Small shops nearby: home kitchens, bakers and makers. Order without signing up."}
        href={TUAN}
        onOpen={() => handOff(lang)}
      />
    </section>
  );
}
