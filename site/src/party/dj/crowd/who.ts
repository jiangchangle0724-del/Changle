/** 打碟 · someone at the table as a 团子: the colour of their face everywhere else on the site. */
import { AV_COLORS, colorFor } from "../../../account/Avatar";
import type { SeatView } from "../../../shared/protocol";

export const colorOf = (s: SeatView) => AV_COLORS[(s.uid ? (s.ac ?? 0) : colorFor(s.id)) % AV_COLORS.length];
