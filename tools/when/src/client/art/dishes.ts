// The table's pictures, seen from straight above: what lies on a plate for each kind of gathering
// (engine/activity.ts), and the small dishes that join it on the turntable as people say they can
// come. Plain SVG in a box of 96 with the plate's middle at 48,48, kept as text so the page, the
// pictures people share (../picture.ts) and the link previews (scripts/og.mjs) all draw the same one.
import type { Activity } from "../../engine/activity";

/** The drawing's own colors: changle.ca's gels, and the browns and creams food needs. */
export const INKS = {
  ink: "#0e0c22",
  paper: "#ffffff",
  rim: "#f3e8d8",
  cream: "#fff3dd",
  coral: "#ff6b5e",
  chili: "#c9372c",
  tangerine: "#ff8c42",
  amber: "#ffb82e",
  honey: "#ffd676",
  lemon: "#f5df3b",
  lime: "#b6e83a",
  leaf: "#6fa51d",
  mint: "#4be38f",
  jade: "#22d3a6",
  pine: "#157a5f",
  aqua: "#2ed3d9",
  cyan: "#31b9ff",
  sky: "#bfe9ff",
  blue: "#5b9bff",
  deep: "#3f7fe8",
  violet: "#b072ff",
  lilac: "#cfa6ff",
  pink: "#ff5fa2",
  rose: "#ff9cc5",
  blush: "#ffc7de",
  roast: "#6d3f22",
  latte: "#9a6238",
  bun: "#f2c28b",
  skewer: "#caa06a",
  meat: "#c4562f",
  sear: "#a9452a",
  steel: "#c9c4de",
  shine: "#e9e6f4",
} as const;
const c = INKS;

/** The table itself, from the wood outwards: its top, the light on its edge, the turntable, its lip, and the shade things cast on it. */
export const WOOD = { top: "#ffb82e", edge: "#ffcb63", susan: "#ffe3ab", lip: "#fff3d8", shade: "#c77f05" } as const;

const around = (n: number, r: number, from = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((from + (i * 360) / n) * Math.PI) / 180;
    return [Math.round((48 + r * Math.cos(a)) * 10) / 10, Math.round((48 + r * Math.sin(a)) * 10) / 10];
  });
const dots = (at: readonly (readonly [number, number, number?])[], r: number, fill: string) => at.map(([x, y, own]) => `<circle cx="${x}" cy="${y}" r="${own ?? r}" fill="${fill}"/>`).join("");
const segment = `<path d="M0-1.500l-4.800-8.300a9.600 9.600 0 0 1 9.600 0z"/>`;

const DISHES: Record<Activity | "cloche", string> = {
  hotpot: `<rect x="7" y="41" width="12" height="14" rx="6" fill="${c.ink}"/><rect x="77" y="41" width="12" height="14" rx="6" fill="${c.ink}"/><circle cx="48" cy="48" r="34" fill="${c.ink}"/><circle cx="48" cy="48" r="29" fill="${c.coral}"/><path d="M48 19a29 29 0 0 1 0 58a14.500 14.500 0 0 1 0-29a14.500 14.500 0 0 0 0-29z" fill="${c.cream}"/>${dots([[30, 40, 2.6], [37, 62, 2.2], [28, 54, 1.8]], 2, c.chili)}<path d="M31 47c4-5 10-4 12 1s-2 9-7 8-8-5-5-9z" fill="#ffb3a8"/><circle cx="47" cy="31" r="5.500" fill="#e2483c"/><circle cx="47" cy="31" r="2.200" fill="#ffd9a8"/><circle cx="63" cy="40" r="6.500" fill="${c.bun}"/><path d="M59.500 40h7M63 36.500v7" stroke="#a9713b" stroke-width="1.800" stroke-linecap="round"/><path d="M55 63c2-6 9-8 13-5-1 5-7 9-13 5z" fill="${c.lime}"/><path d="M57 62l8-3" stroke="${c.leaf}" stroke-width="1.500" stroke-linecap="round"/><circle cx="70" cy="51" r="2" fill="${c.honey}"/>`,
  meal: `<circle cx="44" cy="50" r="30" fill="${c.blue}"/><circle cx="44" cy="50" r="25" fill="${c.cream}"/><path d="M26 46c2-10 14-16 24-11s12 17 4 23-22 5-26-1-3-7-2-11z" fill="${c.paper}"/><g fill="#efe2cb"><rect x="34" y="42" width="5" height="2.400" rx="1.200" transform="rotate(20 36 43)"/><rect x="44" y="46" width="5" height="2.400" rx="1.200" transform="rotate(-30 46 47)"/><rect x="35" y="53" width="5" height="2.400" rx="1.200" transform="rotate(-10 37 54)"/><rect x="47" y="55" width="5" height="2.400" rx="1.200" transform="rotate(30 49 56)"/></g><circle cx="53" cy="39" r="8" fill="#fff"/><circle cx="53" cy="39" r="4.600" fill="${c.amber}"/><path d="M28 60c5-4 12-3 14 2-4 4-11 4-14-2z" fill="${c.mint}"/><path d="M34 63c5-3 11-1 12 3-4 3-10 2-12-3z" fill="${c.jade}"/><g stroke="${c.coral}" stroke-linecap="round" stroke-width="4"><path d="M74 14L62 84"/><path d="M83 17L70 85"/></g><g stroke="${c.ink}" stroke-linecap="round" stroke-width="4"><path d="M74 14l-2.400 14"/><path d="M83 17l-2.500 13"/></g>`,
  bbq: `<g transform="rotate(-38 48 48)"><g stroke="${c.skewer}" stroke-width="3" stroke-linecap="round"><path d="M10 36h76"/><path d="M8 50h78"/><path d="M12 64h72"/></g><rect x="26" y="29" width="13" height="14" rx="5" fill="${c.meat}"/><rect x="41" y="29" width="9" height="14" rx="4.500" fill="${c.lime}"/><rect x="52" y="29" width="13" height="14" rx="5" fill="${c.meat}"/><rect x="67" y="30" width="9" height="12" rx="4.500" fill="${c.lemon}"/><rect x="22" y="43" width="12" height="14" rx="5" fill="${c.coral}"/><rect x="36" y="43" width="13" height="14" rx="5" fill="${c.sear}"/><rect x="51" y="43" width="9" height="14" rx="4.500" fill="${c.amber}"/><rect x="62" y="43" width="13" height="14" rx="5" fill="${c.sear}"/><rect x="28" y="57" width="9" height="14" rx="4.500" fill="${c.mint}"/><rect x="39" y="57" width="13" height="14" rx="5" fill="#d9683a"/><rect x="54" y="57" width="13" height="14" rx="5" fill="#d9683a"/></g>`,
  coffee: `<rect x="70" y="40" width="20" height="16" rx="8" fill="none" stroke="${c.aqua}" stroke-width="6"/><circle cx="46" cy="48" r="29" fill="${c.aqua}"/><circle cx="46" cy="48" r="23.500" fill="${c.roast}"/><circle cx="46" cy="48" r="20" fill="${c.latte}"/><path d="M46 61c-9-6-13-11-11-17 2-5 8-5 11 0 3-5 9-5 11 0 2 6-2 11-11 17z" fill="${c.cream}"/><path d="M46 55c-5-3.500-7-6.500-6-9.500 1.200-2.700 4.500-2.500 6 .4 1.500-2.900 4.800-3.100 6-.4 1 3-1 6-6 9.500z" fill="${c.latte}"/><path d="M46 51.500c-2.600-1.900-3.600-3.400-3-5 .6-1.300 2.200-1.200 3 .3.800-1.500 2.400-1.600 3-.3.600 1.600-.4 3.100-3 5z" fill="${c.cream}"/>`,
  drinks: `<circle cx="47" cy="50" r="29" fill="#ffd9ea"/><circle cx="47" cy="50" r="24" fill="${c.pink}"/>${dots([[38, 58, 4], [55, 62, 2.6], [35, 45, 2.2]], 3, "#ff8dbd")}<rect x="42" y="49" width="13" height="13" rx="3.500" fill="#fff" opacity=".55" transform="rotate(18 48 55)"/><g transform="translate(64 32)"><circle r="15" fill="${c.lime}"/><circle r="12" fill="#f3ffd0"/><g fill="#cdee6a">${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">${segment}</g>`).join("")}</g></g><path d="M15 20L44 52" stroke="${c.ink}" stroke-width="5" stroke-linecap="round"/><path d="M15 20l8 9" stroke="${c.coral}" stroke-width="5" stroke-linecap="round"/>`,
  games: `<g transform="rotate(-14 34 44)"><rect x="17" y="24" width="30" height="40" rx="6" fill="${c.violet}"/><rect x="21" y="28" width="22" height="32" rx="3.500" fill="${c.lilac}"/><path d="M32 36l7 8-7 8-7-8z" fill="${c.violet}"/></g><g transform="rotate(12 58 40)"><rect x="42" y="20" width="30" height="40" rx="6" fill="#fff" stroke="#eadfcd" stroke-width="2"/><path d="M57 50c-8-5-11-9-9.500-13.500 1.500-3.800 7-4 9.500.3 2.500-4.300 8-4.100 9.500-.3C68 41 65 45 57 50z" fill="${c.coral}"/></g><g transform="rotate(-10 60 68)"><rect x="48" y="56" width="23" height="23" rx="6.500" fill="${c.ink}"/>${dots([[54.5, 62.5], [64.5, 62.5], [59.5, 67.5], [54.5, 72.5], [64.5, 72.5]], 2.2, "#fff")}</g><g transform="translate(31 73)" fill="${c.jade}"><circle cy="-7" r="5"/><path d="M-10 6c0-6 5-8 10-8s10 2 10 8c0 2-2 2.500-4 2.500H-6c-2 0-4-.5-4-2.500z"/></g>`,
  karaoke: `<g transform="rotate(42 48 48)"><path d="M41 42h14l-3 38a4 4 0 0 1-8 0z" fill="${c.ink}"/><rect x="44.500" y="50" width="7" height="9" rx="3.500" fill="${c.pink}"/><rect x="37" y="36" width="22" height="9" rx="4" fill="${c.amber}"/><circle cx="48" cy="24" r="15" fill="#b9b4d6"/><path d="M34 24h28M36 17.500h24M36 30.500h24M48 9v30M41 11v26M55 11v26" stroke="#8f89b5" stroke-width="1.800"/></g><g fill="${c.cyan}"><ellipse cx="24" cy="62" rx="5" ry="4" transform="rotate(-18 24 62)"/><path d="M27 61V44l10-2.500v5L30 48.500V61z"/></g><circle cx="70" cy="70" r="3.500" fill="${c.pink}"/><circle cx="60" cy="78" r="2.300" fill="${c.amber}"/>`,
  hike: `<circle cx="48" cy="48" r="34" fill="${c.sky}"/><circle cx="66" cy="31" r="7" fill="${c.amber}"/><path d="M17 62l19-31 19 31z" fill="${c.blue}"/><path d="M36 31l-8 13 5 3.500 3.500-4 4.500 4.500 4-3.500z" fill="#fff"/><path d="M42 62l17-22 19 22z" fill="${c.deep}"/><path d="M59 40l-6.500 8.500 4 2.500 3-3 3.500 3 2-3z" fill="#fff"/><path d="M16.200 60c10-7 20 1 32-1s20-7 31.600 1A34 34 0 0 1 16.200 60z" fill="${c.mint}"/><path d="M21.300 69c10-6 22 3 32 0s15-4 21.400 0A34 34 0 0 1 21.300 69z" fill="${c.jade}"/><path d="M50 81c-3-5 5-7 2-12" stroke="${c.cream}" stroke-width="3.600" fill="none" stroke-linecap="round"/><path d="M27 70l4.500-10 4.500 10zM62 70l4-9 4 9z" fill="${c.pine}"/>`,
  movie: `<circle cx="48" cy="48" r="34" fill="#fff"/><g fill="${c.coral}">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M48 48L41.300 14.700a34 34 0 0 1 13.400 0z" transform="rotate(${a} 48 48)"/>`).join("")}</g><circle cx="48" cy="48" r="25.500" fill="${c.honey}"/>${[[38, 38, 8], [52, 34, 8], [62, 45, 8], [58, 58, 8.5], [44, 62, 8], [34, 52, 8], [48, 47, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff4cf"/><circle cx="${x + 4}" cy="${y - 3}" r="${r * 0.6}" fill="#fffaf0"/>`).join("")}${dots([[40, 41], [55, 38], [63, 49], [57, 61], [43, 64], [35, 55], [49, 50]], 2.2, "#ffc24a")}`,
  birthday: `<circle cx="48" cy="48" r="32" fill="${c.rose}"/><circle cx="48" cy="48" r="25" fill="${c.blush}"/>${dots(around(10, 28.5), 5, "#fff")}${[[40, 42, c.cyan], [56, 42, c.mint], [48, 56, c.violet]].map(([x, y, fill]) => `<circle cx="${x}" cy="${y}" r="5" fill="${fill}"/><circle cx="${x}" cy="${y}" r="2.400" fill="${c.lemon}"/>`).join("")}${dots([[35.5, 54], [60.5, 54], [48, 33.5]], 3, c.coral)}`,
  ball: `<circle cx="48" cy="48" r="30" fill="${c.tangerine}"/><g fill="none" stroke="${c.ink}" stroke-width="3" stroke-linecap="round"><path d="M19.500 48h57M48 19.500v57"/><path d="M27.500 28c10.500 11 10.500 29 0 40M68.500 28c-10.500 11-10.500 29 0 40"/></g>`,
  own: `<g transform="rotate(40 48 48)"><path d="M41 18h14v48l-7 13-7-13z" fill="${c.amber}"/><path d="M41 66h14l-7 13z" fill="${c.bun}"/><path d="M45.300 74h5.400L48 79z" fill="${c.ink}"/><rect x="41" y="22" width="14" height="6" fill="#fff"/><path d="M41 18a7 7 0 0 1 14 0v4H41z" fill="${c.pink}"/><path d="M48 28v38" stroke="#e39d15" stroke-width="2"/></g><path d="M22 70c6-5 9 4 15 0" stroke="${c.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // a call between places: a phone with somebody in each half of it, and the button that starts it
  call: `<g transform="rotate(-10 47 48)"><rect x="27" y="14" width="40" height="68" rx="10" fill="${c.ink}"/><path d="M36 18h22a5 5 0 0 1 5 5v24H31V23a5 5 0 0 1 5-5z" fill="${c.cyan}"/><path d="M31 49h32v24a5 5 0 0 1-5 5H36a5 5 0 0 1-5-5z" fill="${c.rose}"/><path d="M34 47c.5-6 6-8.500 13-8.500S59.500 41 60 47z" fill="${c.paper}"/><path d="M34 78c.5-6 6-8.500 13-8.500S59.500 72 60 78z" fill="${c.violet}"/><circle cx="47" cy="32.500" r="8.500" fill="${c.honey}"/><circle cx="47" cy="63.500" r="8.500" fill="${c.cream}"/><g fill="${c.ink}">${dots([[44, 31.5], [50, 31.5], [44, 62.5], [50, 62.5]], 1.3, c.ink)}</g><g fill="none" stroke="${c.ink}" stroke-width="1.700" stroke-linecap="round"><path d="M44 35.300c1.600 2 4.400 2 6 0M44 66.300c1.600 2 4.400 2 6 0"/></g></g><g transform="translate(72 67)"><circle r="12" fill="${c.paper}"/><circle r="10" fill="${c.mint}"/><rect x="-6" y="-4" width="8.500" height="8" rx="2.400" fill="${c.ink}"/><path d="M3.600-.800L6.800-3v6L3.600.800z" fill="${c.ink}" stroke="${c.ink}" stroke-width="1" stroke-linejoin="round"/></g>`,
  // a dish under its cover: a gathering whose title says nothing the table knows
  cloche: `<circle cx="48" cy="48" r="34" fill="${c.steel}"/><circle cx="48" cy="48" r="30" fill="${c.shine}"/><path d="M24.500 40a25 25 0 0 1 20-17.500" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="48" cy="48" r="15" fill="#d8d3ea"/><circle cx="48" cy="49.500" r="8.500" fill="#a9a2c8"/><circle cx="48" cy="48" r="8.500" fill="${c.amber}"/><circle cx="45.500" cy="45.500" r="2.600" fill="#ffe3a8"/>`,
};

/** What lies on the plate. A gathering of no known kind keeps its cover on; the home page's own dish is a pencil. */
export const dishArt = (activity: Activity, covered = true): string => DISHES[activity === "own" && covered ? "cloche" : activity];
/** The plate under it. */
export const PLATE = `<circle cx="48" cy="48" r="47" fill="${c.paper}"/><circle cx="48" cy="48" r="38.500" fill="none" stroke="${c.rim}" stroke-width="2"/>`;

/** Over the table of a call between places: it's day for some of them and night for the others. Each in a box of 48. */
export const SUN = `<path d="M41.500 24h4M36.400 36.400l2.800 2.800M24 41.500v4M11.600 36.400l-2.800 2.800M6.500 24h-4M11.600 11.600L8.800 8.800M24 6.500v-4M36.400 11.600l2.800-2.800" stroke="${c.tangerine}" stroke-width="3.600" stroke-linecap="round"/><circle cx="24" cy="24" r="12.500" fill="${c.tangerine}"/>`;
export const MOON = `<path d="M20.100 10.100a15 15 0 1 0 16.300 19.300a12.600 12.600 0 0 1-16.300-19.300z" fill="${c.violet}"/><g fill="${c.lilac}"><path d="M35 8c.700 3 1.500 3.800 4.500 4.500-3 .700-3.800 1.500-4.500 4.500-.700-3-1.500-3.800-4.500-4.500 3-.700 3.800-1.500 4.500-4.500z"/><circle cx="29" cy="20.500" r="1.700"/></g>`;

/** The small dishes, each round 0,0 and 10 across from the middle to the edge of its saucer. */
export const SIDES: readonly string[] = [
  `<circle r="7" fill="${c.lime}"/><path d="M-4 1c3-5 6-3 8-1" stroke="${c.leaf}" stroke-width="1.600" fill="none" stroke-linecap="round"/>`,
  `<circle r="7" fill="${c.roast}"/><circle cx="-2" cy="-2" r="1.700" fill="#c98d5b"/>`,
  `<circle cx="-3" cy="-2" r="3.200" fill="${c.coral}"/><circle cx="3" cy="-2" r="3.200" fill="#ff8c7f"/><circle cy="3.500" r="3.200" fill="${c.coral}"/>`,
  `<circle r="7" fill="${c.cream}"/><circle r="3.200" fill="${c.amber}"/>`,
  `<rect x="-6" y="-4" width="5" height="8" rx="1.600" fill="#ffc98a"/><rect x="1" y="-4" width="5" height="8" rx="1.600" fill="#ffc98a"/>`,
  `<circle r="7" fill="${c.rose}"/><circle cx="2" cy="-1.500" r="2.300" fill="#fff"/>`,
  `<circle r="7" fill="${c.aqua}"/><circle r="3.600" fill="#fff"/>`,
  `<path d="M-6 3c0-6 4-9 6-9s6 3 6 9c-3 2-9 2-12 0z" fill="${c.paper}" stroke="#eadfcd" stroke-width="1.200"/><path d="M-3 0c1-2 5-2 6 0" stroke="#eadfcd" stroke-width="1.200" fill="none"/>`,
].map((dish) => `<circle r="10" fill="${c.paper}"/>${dish}`);
