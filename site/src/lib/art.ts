/**
 * The site's own 3D pictures (docs/ART.md): every game and tool as a glossy toy, drawn by one camera under one light.
 *   dish   on its plate, as it stands on the home page's table
 *   hero   alone, large (a game's card, the TV)
 *   thumb  alone, small (boards, lists)
 *   mascot 骰子团子's moods; table: the lazy Susan's parts
 * They are cached for a year (public/_headers), so a redrawn picture goes into a new v<n>, never over an old one.
 */
export type ArtSet = "dish" | "hero" | "thumb" | "mascot";
export const ART = "/art/v1";
export const art = (set: ArtSet, name: string) => `${ART}/${set}/${name}.webp`;
