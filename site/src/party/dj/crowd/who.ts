/** 打碟 · someone at the table as a 团子: the colour of their face everywhere else on the site. */
import { AV_COLORS, seatColor } from "../../../account/Avatar";
import type { SeatView } from "../../../shared/protocol";

export const colorOf = (s: SeatView) => AV_COLORS[seatColor(s)];
