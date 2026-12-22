/** 木头人蹦迪 · the songs as the settings name them: by the kind of dancing they are. */
import { FREEZE_SONGS, songBpm } from "../../shared/engine/games/freezeRound";
import type { T } from "../../i18n";

const NAMES: Record<string, T> = {
  rooftop: { zh: "浩室", en: "House" },
  "mirror-ball": { zh: "迪斯科", en: "Disco" },
  neon: { zh: "电音", en: "Electro" },
  "groove-machine": { zh: "放克", en: "Funk" },
  "east-wind": { zh: "国风", en: "East Wind" },
  "lagos-nights": { zh: "非洲鼓点", en: "Afrobeats" },
  fiesta: { zh: "拉丁", en: "Latin" },
  "night-bus": { zh: "车库", en: "Garage" },
  hiphop: { zh: "嘻哈", en: "Hip-hop" },
};

export const TRACKS = FREEZE_SONGS.map((s) => ({ id: s.id, name: NAMES[s.id] }));
export { songBpm };
