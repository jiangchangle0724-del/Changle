import { useEffect, useState } from "react";
import { sfx } from "../../lib/sfx";

/** The seconds left, in words; the last ten turn red, and the last five tick on the phone that has to act. */
export function Left({ endsAt, offset, lang, mine = false }: { endsAt: number; offset: number; lang: "zh" | "en"; mine?: boolean }) {
  const read = () => Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000));
  const [s, setS] = useState(read);
  useEffect(() => {
    const show = () => setS(read());
    show();
    const t = window.setInterval(show, 250);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, offset]);
  useEffect(() => {
    if (mine && s > 0 && s <= 5) sfx.countdown(s);
  }, [mine, s]);
  return (
    <span className="uc-left" data-late={s <= 10 || undefined} role="timer">
      {lang === "zh" ? `${s} 秒` : `${s}s`}
    </span>
  );
}
