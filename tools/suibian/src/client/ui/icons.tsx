// The occasions' icons (docs/DESIGN.md: line icons, not emoji, which differ from phone to phone),
// each on its own soft color, as an iPhone's settings rows are.
import { Beer, BriefcaseBusiness, Cake, Handshake, Heart, House, Moon, User, UtensilsCrossed, type LucideIcon } from "lucide-preact";
import type { OccasionId } from "../../engine";

export const OCCASION_ICON: Record<OccasionId, [LucideIcon, string]> = {
  casual: [UtensilsCrossed, "var(--gel-amber)"],
  friends: [Beer, "var(--gel-tangerine)"],
  date: [Heart, "var(--gel-pink)"],
  colleagues: [BriefcaseBusiness, "var(--gel-blue)"],
  family: [House, "var(--gel-mint)"],
  birthday: [Cake, "var(--gel-orchid)"],
  business: [Handshake, "var(--gel-jade)"],
  solo: [User, "var(--gel-cyan)"],
  latenight: [Moon, "var(--gel-periwinkle)"],
};
