// A place that only says which town, or which part of one: "Burnaby", "New Westminster", "West End".
// What's on there has a place its organizer's page tells; nobody can be sent there by the name.

/** The region's towns, by the names the sources give. */
export const TOWN =
  /^(vancouver|north vancouver|west vancouver|burnaby|richmond|surrey|white rock|delta|ladner|tsawwassen|langley|langley city|township of langley|fort langley|coquitlam|port coquitlam|port moody|new westminster|maple ridge|pitt meadows|abbotsford|mission|chilliwack|bowen island|lions bay|anmore|belcarra|university endowment lands|ubc)$/i;
/** Parts of a town that the sources give for a place: a business district's own days, Surrey's town centres. */
const PART_OF_TOWN = /^(downtown( vancouver| surrey)?|west end|gastown|yaletown|chinatown|kitsilano|mount pleasant|commercial drive|whalley( and city centre)?|(surrey )?city centre|guildford|fleetwood|newton|cloverdale|south surrey( and semiahmoo)?)$/i;

/** No place to go to by its name: a town, or a part of one. */
export const onlyTown = (name: string | null | undefined): boolean => !!name && (TOWN.test(name.trim()) || PART_OF_TOWN.test(name.trim()));
