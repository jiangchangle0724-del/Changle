import { ImageDown } from "lucide-react";
import { useState } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import type { Best, Outcome } from "../../shared/strike/rules";
import { useStore } from "../../store";
import type { Poster } from "./poster";
import { BEST } from "./say";

export type Ended = Outcome & { best: { k: Best; i: number; v: number }[] };

/** One person's three numbers (`mine`), or who did best at what. */
export function Facts({ zh, result, name, jade, mine }: { zh: boolean; result: Ended; name: (i: number) => string; jade: (i: number) => boolean; mine?: number }) {
  if (mine !== undefined) {
    const d = result.deeds[mine];
    const rows: [string, string][] = [
      [zh ? "打出" : "Fired", String(d.shots)],
      [zh ? "烧白的" : "White-hot", `${Math.round((d.hot / Math.max(1, d.shots)) * 100)}%`],
      [zh ? "用时" : "Time", zh ? `${result.secs} 秒` : `${result.secs}s`],
    ];
    return (
      <dl className="sk-facts">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className="tabular">{v}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (!result.best.length) return null;
  return (
    <ul className="sk-best">
      {result.best.map((b) => (
        <li key={b.k}>
          <span>{BEST[b.k].name[zh ? "zh" : "en"]}</span>
          <b data-side={jade(b.i) ? "jade" : "gold"}>{name(b.i)}</b>
          <em className="tabular">{BEST[b.k].say(b.v, zh)}</em>
        </li>
      ))}
    </ul>
  );
}

/** The picture of how it ended, to send round. `make` runs in the tap: the table is photographed as it stands. */
export function SharePicture({ make }: { make: () => Poster }) {
  const zh = useStore().lang === "zh";
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        const p = make();
        void import("./poster")
          .then((m) => m.sharePoster(p))
          .then((out) => {
            if (out) trackShare("strike");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这一局" : "Save the picture"}
    </button>
  );
}
