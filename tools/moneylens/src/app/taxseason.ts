import type { Day } from "../core/dates";

/** The year whose return is being got ready on a day (taxtime.ts): last year's, from February, when its slips come, to the end of April. */
export const taxSeason = (today: Day): string | null => (today.slice(5) >= "02-01" && today.slice(5) <= "04-30" ? String(Number(today.slice(0, 4)) - 1) : null);
