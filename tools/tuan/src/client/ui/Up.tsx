// 回到顶部 (T244): two screens or more down a long page, and on the way back up, the rest of it is one tap. On the way down
// there's nothing of it over the goods.
import { useEffect, useState } from "preact/hooks";
import { t } from "../i18n";
import { svg } from "./common";

/** So far back up (px), it's up that somebody's going. */
const TURNED = 80;

export function Up() {
  const [shown, show] = useState(false);
  useEffect(() => {
    /** as far down as it went, last */
    let low = scrollY;
    let was = low;
    const heard = () => {
      const y = scrollY;
      if (y > was) low = y;
      was = y;
      show(y > innerHeight * 2 && low - y > TURNED);
    };
    addEventListener("scroll", heard, { passive: true });
    return () => removeEventListener("scroll", heard);
  }, []);
  return (
    <button type="button" class="up" data-on={shown ? "" : undefined} onClick={() => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}>
      <IconUp />
      {t("toTop")}
    </button>
  );
}
const IconUp = () => svg(16, <path d="M12 19V5.500M6 11.500l6-6 6 6" />, 2.4);
