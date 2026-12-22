import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "../../i18n";
import { paintSlip, PX, PY } from "./slipArt";
import type { Mark } from "./stage/deal";

/** My own slip over the screen for as long as I hold the button: later in the round, when it isn't on the stage any more. */
export function Peek({ mark, open, lang }: { mark: Mark | null; open: boolean; lang: Lang }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = open && mark !== null ? ref.current?.getContext("2d") : null;
    if (g) paintSlip(g, mark!);
  }, [open, mark]);
  if (!open || mark === null) return null;
  return createPortal(
    <div className="kg-peek" role="status">
      <canvas ref={ref} width={PX} height={PY} aria-hidden="true" />
      <span className="visually-hidden">{mark === "king" ? (lang === "zh" ? "你是国王" : "You're the king") : lang === "zh" ? `${mark} 号` : `No. ${mark}`}</span>
    </div>,
    document.body,
  );
}
