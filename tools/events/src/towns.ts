// A place that only says which town, or which part of one: "Burnaby", "New Westminster", "West End".
// What's on there has a place its organizer's page tells; nobody can be sent there by the name.

/** The region's towns, by the names the sources give. */
export const TOWN =
  /^(vancouver|north vancouver|west vancouver|burnaby|richmond|surrey|white rock|delta|ladner|tsawwassen|langley|langley city|township of langley|fort langley|coquitlam|port coquitlam|port moody|new westminster|maple ridge|pitt meadows|abbotsford|mission|chilliwack|bowen island|lions bay|anmore|belcarra|university endowment lands|ubc)$/i;
/** Parts of a town that the sources give for a place: a business district's own days, Surrey's town centres. */
const PART_OF_TOWN = /^(downtown( vancouver| surrey)?|west end|gastown|yaletown|chinatown|kitsilano|mount pleasant|commercial drive|whalley( and city centre)?|(surrey )?city centre|guildford|fleetwood|newton|cloverdale|south surrey( and semiahmoo)?)$/i;

/** No place to go to by its name: a town, or a part of one. */
export const onlyTown = (name: string | null | undefined): boolean => !!name && (TOWN.test(name.trim()) || PART_OF_TOWN.test(name.trim()));

/**
 * An address's number and street, as far as its first word ("999 canada", "254 e hastings", "7888 200"):
 * the same for "999 Canada Place" and "999 Canada Pl"; null for a building's name or a unit alone.
 */
const DOOR = /^\s*(?:(?:unit|suite)?\s*#?\s*\w{1,5}\s*[-–]\s*)?(\d+)\s+(?:([ew])(?:\.|ast|est)?\s+)?([a-z\d]+)/i;
export function doorOf(address: string | null): string | null {
  const m = address ? DOOR.exec(address) : null;
  return m ? `${m[1]} ${m[2] ? `${m[2].toLowerCase()} ` : ""}${m[3].toLowerCase()}` : null;
}
