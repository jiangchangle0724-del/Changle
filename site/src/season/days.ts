/** Days from today to the day itself, the New Year's or the Lunar New Year's: 1 means tonight, 0 or less that it has come. */
export const daysTo = (season: "nye" | "cny", now: Date) => Math.round(((season === "cny" ? Date.UTC(2027, 1, 6) : Date.UTC(now.getFullYear() + (now.getMonth() ? 1 : 0), 0, 1)) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
