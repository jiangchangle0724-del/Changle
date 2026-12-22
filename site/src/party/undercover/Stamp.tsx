import { useEffect, useRef, type CSSProperties } from "react";
import { reduced } from "../../lib/motion";
import { wordEms } from "./SecretCard";

/** Who they were, stamped on. */
export function Stamp({ side, children }: { side: "uc" | "civ" | "blank"; children: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reduced()) return;
    el.current?.animate([{ transform: "scale(2.4) rotate(9deg)", opacity: 0 }, { opacity: 1, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "backwards" });
  }, []);
  return (
    <span ref={el} className={`uc-stamp is-${side}`} style={{ "--ems": wordEms(children).toFixed(2) } as CSSProperties}>
      {children}
    </span>
  );
}
