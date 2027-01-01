import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { JIAN } from "./jianDoor";

/** its card says 新 / New until this day: 30 days after it went on the tab (2026-12-23) */
const NEW_UNTIL = "2027-01-22";

/**
 * 见山 · Worth the Climb's card in the Tools tab. It lives at jian.changle.ca, in a project of its own, and the card
 * leads straight there: there's nothing of it to read on this site first. (Its page here, /tools/jian, is only the way
 * in for a member who has Claude write: Jian.tsx.) An address of its own is the browser's to open, so there's no
 * opening picture (lib/launch.ts) as for the cards that stay on this site.
 */
export function JianCard() {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <section className="tool-jian" id="tool-jian" aria-label={zh ? "见山" : "Worth the Climb"}>
      <Tile
        name={{ zh: "见山", en: "Worth the Climb" }}
        art="jian"
        lang={lang}
        category="tool"
        size="wide"
        isNew={new Date().toISOString().slice(0, 10) < NEW_UNTIL}
        line={zh ? "照你的命盘，画出你的那个人；也能看命盘、问卦、抽塔罗、测性格" : "What your person looks like, painted from your birth chart. Or coins, tarot and personality tests."}
        // in this tab's language, which it keeps from then on
        href={`${JIAN}/?lang=${lang}`}
        // a link to another address: the browser does it
        onOpen={() => {}}
      />
    </section>
  );
}
