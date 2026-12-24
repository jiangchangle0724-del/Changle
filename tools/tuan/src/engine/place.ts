// 怎么去 (T110): where something is picked up or somebody's to come, on the phone's map. And 门牌 (T111): where exactly,
// which a home kitchen or a home studio tells only whoever's order or booking it said yes to.

const POSTAL = /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/i;
// a number, then a street: another number first in "1203 123 Example St", which way in "123 E 8th Ave", and never how far or how long
const STREET = /(?:^|[^\d$])\d{1,5}[\s-]+(?:\d{1,5}\s+)?(?:[NSEW]\.?\s+)?(?:\d{1,3}(?:st|nd|rd|th)\b|(?!(?:am|pm|min(?:ute)?s?|h(?:ou)?rs?|blocks?|steps?|stops?|doors?|days?|weeks?|km|met(?:er|re)s?|people|persons?)\b)[A-Za-z][A-Za-z'.]+)/i;
/** Whether a line a shop wrote is a street address, which a map can find ("8 Example Rd, Richmond"), and not a word about it ("定了发你地址", "5 minutes from the SkyTrain"). */
export const isAddress = (text: string): boolean => STREET.test(text) || POSTAL.test(text);

/** The cities around here, as people write them after a street. */
const CITY = /vancouver|burnaby|richmond|surrey|coquitlam|port moody|new west|langley|delta|maple ridge|pitt meadows|white rock|abbotsford|chilliwack|mission|squamish|victoria|\bB\.?C\b|[温溫]哥[华華]|本[拿那]比|列治文|素里|高[贵貴]林|[满滿]地[宝寶]|新西敏|[兰蘭]里|三角洲|北[温溫]|西[温溫]|白石/i;
/**
 * What of an address a map is asked for: its street, with the city and the postal code after it, and not how to get in
 * ("8 Example Rd, Richmond, back door"; "123 Example St 5 号\nBurnaby\n到了按 0505"): a map that's asked for that too may find nothing.
 */
export function streetOf(address: string): string {
  const parts = address.split(/[\n,，;；。·]/).map((part) => part.trim()).filter(Boolean);
  const street = parts.findIndex(isAddress);
  if (street < 0) return address.replace(/\s*\n\s*/g, ", ").trim();
  const last = parts.reduce((end, part, at) => (at > street && (CITY.test(part) || POSTAL.test(part)) ? at : end), street);
  return [parts[street].replace(/\s+#?\d+\s*(?:室|号|號|楼|樓|单元|單元)$/, ""), ...parts.slice(street + 1, last + 1)].join(", ");
}
/** Of what's said of where, the most exact first, what to ask a map for; "" where none is an address. */
export function whereTo(...places: readonly (string | undefined)[]): string {
  const place = places.find((one) => one && isAddress(one));
  return place ? streetOf(place) : "";
}
/** …and the map with it on: the phone's map app opens it, or the browser does. */
export const mapUrl = (place: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.replace(/\s*\n\s*/g, ", "))}`;

/** …and the way there by car, from wherever the phone is. */
export const wayUrl = (address: string): string => `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(streetOf(address))}`;

/** 门牌: a street address, how to get in, which bell. */
export const DOOR_MAX = 200;
/**
 * How many days past its time a ticket nobody ticked off goes on saying where: a home's address isn't somebody's for good.
 * (A group buy's time is when it closed, and what was ordered may be weeks on its way: long enough for that.)
 */
export const DOOR_DAYS = 60;
