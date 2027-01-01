// The songs whose dances are written move by move from their videos: each move in one place (dances/), turned here
// into what the rest of the game asks for (spread.ts). How they're danced: client/coach/dances/.
import { AINI } from "./dances/aini";
import { APT } from "./dances/apt";
import { BAINIAN } from "./dances/bainian";
import { CANTSTOP } from "./dances/cantstop";
import { CELEBRATION } from "./dances/celebration";
import { GANGNAM } from "./dances/gangnam";
import { GEE } from "./dances/gee";
import { DYNAMITE } from "./dances/dynamite";
import { GENTLEMAN } from "./dances/gentleman";
import { GOKURAKU } from "./dances/gokuraku";
import { GONGXI } from "./dances/gongxi";
import { HAICAOWU } from "./dances/haicaowu";
import { HAOYUN } from "./dances/haoyun";
import { HUANLE } from "./dances/huanle";
import { KETCHUP } from "./dances/ketchup";
import { LEVITATING } from "./dances/levitating";
import { MINZUFENG } from "./dances/minzufeng";
import { UPTOWN } from "./dances/uptown";
import { WAKA } from "./dances/waka";
import { WATCHME } from "./dances/watchme";
import { YMCA } from "./dances/ymca";
import type { Figure } from "./figure";
import { spread } from "./spread";

const of = (figures: Readonly<Record<string, Figure>>, bpm: number) => Object.entries(figures).map(([id, f]) => ({ id, f, bpm }));
const ALL = spread([...of(GANGNAM, 132), ...of(APT, 149), ...of(GEE, 100), ...of(AINI, 100), ...of(UPTOWN, 115), ...of(DYNAMITE, 114), ...of(GOKURAKU, 131), ...of(GENTLEMAN, 126), ...of(WAKA, 127), ...of(LEVITATING, 103), ...of(YMCA, 127), ...of(HAICAOWU, 128), ...of(MINZUFENG, 127), ...of(KETCHUP, 92.5), ...of(CANTSTOP, 113), ...of(CELEBRATION, 121), ...of(HUANLE, 129), ...of(WATCHME, 140), ...of(HAOYUN, 112), ...of(BAINIAN, 106), ...of(GONGXI, 132)]);
export const DANCE_MOVES = ALL.moves;
export const DANCE_STEPS = ALL.steps;
export const DANCE_HALVES = ALL.halves;
export const DANCE_HOW = ALL.how;
