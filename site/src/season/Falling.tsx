import type { ReactNode } from "react";
import { skin } from "../lib/skin";
import Confetti from "./Confetti";
import Petals from "./Petals";
import Snow from "./Snow";
import "./tune";

/** What falls over the table while the site wears a skin. `home`: on the front page, where the day's first visit has something more. */
export default function Falling({ home }: { home?: boolean }): ReactNode {
  const worn = skin();
  return worn === "newyear" ? <Confetti home={home} /> : worn === "cny" ? <Petals home={home} /> : <Snow />;
}
