// Every song's own dance that's written from its video, by its moves' ids.
import type { MoveAnim } from "../kit";
import { AINI_ANIMS } from "./aini";
import { APT_ANIMS } from "./apt";
import { GANGNAM_ANIMS } from "./gangnam";
import { BAINIAN_ANIMS } from "./bainian";
import { CANTSTOP_ANIMS } from "./cantstop";
import { CELEBRATION_ANIMS } from "./celebration";
import { DYNAMITE_ANIMS } from "./dynamite";
import { GEE_ANIMS } from "./gee";
import { GENTLEMAN_ANIMS } from "./gentleman";
import { GOKURAKU_ANIMS } from "./gokuraku";
import { GONGXI_ANIMS } from "./gongxi";
import { HAICAOWU_ANIMS } from "./haicaowu";
import { HAOYUN_ANIMS } from "./haoyun";
import { HUANLE_ANIMS } from "./huanle";
import { KETCHUP_ANIMS } from "./ketchup";
import { LEVITATING_ANIMS } from "./levitating";
import { MINZUFENG_ANIMS } from "./minzufeng";
import { NEWYEAR_ANIMS } from "./newyear";
import { UPTOWN_ANIMS } from "./uptown";
import { WAKA_ANIMS } from "./waka";
import { WATCHME_ANIMS } from "./watchme";
import { YMCA_ANIMS } from "./ymca";

export const DANCE_ANIMS: Readonly<Record<string, MoveAnim>> = { ...GANGNAM_ANIMS, ...APT_ANIMS, ...GEE_ANIMS, ...AINI_ANIMS, ...UPTOWN_ANIMS, ...DYNAMITE_ANIMS, ...GOKURAKU_ANIMS, ...GENTLEMAN_ANIMS, ...WAKA_ANIMS, ...LEVITATING_ANIMS, ...YMCA_ANIMS, ...HAICAOWU_ANIMS, ...MINZUFENG_ANIMS, ...KETCHUP_ANIMS, ...CANTSTOP_ANIMS, ...CELEBRATION_ANIMS, ...HUANLE_ANIMS, ...WATCHME_ANIMS, ...HAOYUN_ANIMS, ...BAINIAN_ANIMS, ...GONGXI_ANIMS, ...NEWYEAR_ANIMS };
