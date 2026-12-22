import { ImageDown } from "lucide-react";
import { useState } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
// It comes with the game, not when it's asked for: a night outlasts an update of the site, and by the
// end of it a file from the old version is gone (asking for it would reload the page, case and all).
import { shareCase, type Case } from "./poster";

/** 结案报告: the picture is drawn when it's asked for. */
export function ShareCase({ make }: { make: () => Case | null }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const c = make();
  if (!c) return null;
  const zh = c.lang === "zh";
  return (
    <button
      type="button"
      className="uc-quiet uc-share"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        setFailed(false);
        sfx.shutter();
        haptic(10);
        shareCase(c)
          .then((out) => out && trackShare("undercover"))
          .catch(() => setFailed(true))
          .finally(() => setBusy(false));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {failed ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : busy ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下结案报告" : "Save the case file"}
    </button>
  );
}
