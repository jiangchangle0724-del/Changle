/**
 * The site's own 3D pictures (docs/ART.md): every game and tool as a glossy toy, drawn by one camera under one light.
 *   dish   on its plate, as it stands on the home page's table
 *   hero   alone, large (a game's card, the TV)
 *   thumb  alone, small (boards, lists)
 *   mascot 骰子团子's moods; table: the lazy Susan's parts
 *   guest  the people at an online table, in layers: body-<colour>, arm-<colour>, face-<mood>, hat-<name>
 *   (tv, the big screen's room and its winners' steps, has its own files: tv/Room.tsx, styles/tv-show.css)
 * They are cached for a year (public/_headers), so a redrawn picture goes into a new v<n>, never over an old one.
 */
export type ArtSet = "dish" | "hero" | "thumb" | "mascot" | "guest";
export const ART = "/art/v1";
/** drawn again since: 木头人蹦迪 was a mirror ball in ice until everything in it turned to wood (Dec 22) */
const REDRAWN: Record<string, string> = { freeze: "/art/v2" };
export const art = (set: ArtSet, name: string) => `${REDRAWN[name] ?? ART}/${set}/${name}.webp`;
