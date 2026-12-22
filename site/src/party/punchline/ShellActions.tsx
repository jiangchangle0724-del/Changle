import type { ReactNode } from "react";

/**
 * The show's own button, by the thumb: dark on whatever color the answers have made the screen, light
 * on the dark room (show.css). `quiet` for the one that only hurries things along.
 */
export function Go({ children, onClick, quiet = false, host }: { children: ReactNode; onClick: () => void; quiet?: boolean; host?: ReactNode }) {
  return (
    <button type="button" className={`pn-go ${quiet ? "is-quiet" : ""}`} onClick={onClick}>
      {host}
      <span>{children}</span>
    </button>
  );
}
