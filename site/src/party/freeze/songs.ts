/** 木头人蹦迪 · the songs as they're shown: their names, the kinds they're sorted into, and what a choice of music is called. */
import { FREEZE_SONGS, SONG_KINDS, type SongKind } from "../../shared/engine/games/freezeRound";
import type { T } from "../../i18n";

const NAMES: Record<string, T> = {
  turkish: { zh: "土耳其进行曲", en: "Turkish March" },
  cancan: { zh: "康康舞", en: "Can-can" },
  swans: { zh: "四小天鹅", en: "Little Swans" },
  carmen: { zh: "卡门", en: "Carmen" },
  king: { zh: "山魔王的宫殿", en: "Mountain King" },
  gallop: { zh: "威廉·退尔", en: "William Tell" },
  bumblebee: { zh: "野蜂飞舞", en: "Bumblebee" },
  joy: { zh: "欢乐颂", en: "Ode to Joy" },
  jasmine: { zh: "茉莉花", en: "Jasmine Flower" },
  tigers: { zh: "两只老虎", en: "Frère Jacques" },
  square: { zh: "广场舞", en: "Plaza Dance" },
  jig: { zh: "爱尔兰踢踏", en: "Irish Jig" },
  shanty: { zh: "醉水手", en: "Drunken Sailor" },
  bhangra: { zh: "旁遮普鼓", en: "Bhangra" },
  samba: { zh: "桑巴", en: "Samba" },
  phonk: { zh: "漂移", en: "Phonk" },
  pixel: { zh: "像素", en: "8-bit" },
  rooftop: { zh: "浩室", en: "House" },
  "mirror-ball": { zh: "迪斯科", en: "Disco" },
  neon: { zh: "电音", en: "Electro" },
  "groove-machine": { zh: "放克", en: "Funk" },
  "east-wind": { zh: "东风", en: "East Wind" },
  "lagos-nights": { zh: "非洲鼓点", en: "Afrobeats" },
  fiesta: { zh: "拉丁", en: "Latin" },
  "night-bus": { zh: "车库", en: "Garage" },
  hiphop: { zh: "嘻哈", en: "Hip-hop" },
  jingle: { zh: "铃儿响叮当", en: "Jingle Bells" },
  bells: { zh: "钟声颂歌", en: "Carol of the Bells" },
  newyear: { zh: "新年好", en: "Happy New Year" },
};

export const MUSIC_KINDS: Record<SongKind, T> = {
  classic: { zh: "名曲", en: "Classics" },
  guofeng: { zh: "国风", en: "Chinese" },
  party: { zh: "派对", en: "Party" },
  club: { zh: "夜店", en: "Club" },
  holiday: { zh: "过节", en: "Holiday" },
};

export const songName = (id: string | null | undefined): T | null => NAMES[id ?? ""] ?? null;
export const kindOf = (music: string): SongKind | null => (SONG_KINDS as readonly string[]).includes(music) ? (music as SongKind) : (FREEZE_SONGS.find((s) => s.id === music)?.kind ?? null);
export const songsOf = (kind: SongKind) => FREEZE_SONGS.filter((s) => s.kind === kind).map((s) => ({ id: s.id, name: NAMES[s.id] }));

/** What was asked for, in a word or two: 随机换歌, 国风, 土耳其进行曲. */
export const musicSays = (music: string, zh: boolean): string => {
  const t = music === "mix" ? { zh: "随机换歌", en: "Mixed music" } : (songName(music) ?? MUSIC_KINDS[music as SongKind]);
  return zh ? t.zh : t.en;
};
