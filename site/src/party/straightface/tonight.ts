import { nyeNow } from "../../router";
import { seasonOf } from "../../shared/season";

/** Is tonight one of the nights a party keeps, by this phone's clock? (While developing: ?now=2027-02-05T20:00) */
export const tonight = () => seasonOf(nyeNow().getTime());
