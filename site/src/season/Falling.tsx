import type { ReactNode } from "react";
import { skin } from "../lib/skin";
import Confetti from "./Confetti";
import Snow from "./Snow";
import "./tune";

/** What falls over the table while the site wears a skin. `home`: on the front page, where a year also begins with a bang. */
export default function Falling({ home }: { home?: boolean }): ReactNode {
  return skin() === "newyear" ? <Confetti home={home} /> : <Snow />;
}
