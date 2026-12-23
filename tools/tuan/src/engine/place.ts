// 怎么去 (T110): where something is picked up or somebody's to come, on the phone's map.

/** Whether a line a shop wrote is a street address, which a map can find ("8 Example Rd, Richmond"), and not a word about it ("定了发你地址"). */
export const isAddress = (text: string): boolean => /(?:^|[^\d$])\d{1,5}[\s-]+(?:\d{1,5}\s+)?(?:[NSEW]\.?\s+)?(?!(?:am|pm)\b)[A-Za-z][A-Za-z'.]+/i.test(text) || /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/i.test(text);
/** …and the map with it on: the phone's map app opens it, or the browser does. */
export const mapUrl = (address: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.replace(/\s*\n\s*/g, ", "))}`;
