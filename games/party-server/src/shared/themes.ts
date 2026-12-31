// Each song's own colours and weather: the TV's stage takes them (client/stage/world.ts), and so do
// the song's cover on the phones and the card people share. So have the practice dances; the lobby and
// the real steps one by one have the game's own (HOUSE).
export type Weather = "confetti" | "petals" | "bubbles" | "stars" | "snow" | "gold" | "hearts" | "sparks";

export interface Theme {
  /** the glow behind the coach, what it fades to, and the neon's colour on top */
  a: string;
  b: string;
  neon: string;
  weather: Weather;
  /** lanterns hang over the stage */
  lanterns?: true;
}

export const HOUSE: Theme = { a: "#8f7bff", b: "#3a1f8f", neon: "#ff9cc5", weather: "sparks" };

const THEMES: Record<string, Theme> = {
  "song-gangnam-style": { a: "#ff5fa2", b: "#7a1f9e", neon: "#7ff0ff", weather: "confetti" },
  "song-apt": { a: "#ff7ab0", b: "#b3123f", neon: "#ffe14a", weather: "hearts" },
  "song-ai-ni": { a: "#7fd8ff", b: "#4a5bd8", neon: "#ff9ec9", weather: "hearts" },
  "song-cupid-shuffle": { a: "#2ec3d9", b: "#1f3fa8", neon: "#ffb82e", weather: "sparks" },
  "song-cha-cha-slide": { a: "#ff9a3d", b: "#c2284f", neon: "#ffe14a", weather: "confetti" },
  "song-ymca": { a: "#ffb347", b: "#d8401f", neon: "#7ff0ff", weather: "stars" },
  "song-watch-me": { a: "#9be03a", b: "#0f7d6b", neon: "#ffe14a", weather: "sparks" },
  "song-ketchup": { a: "#ff7a4d", b: "#a3123a", neon: "#ffd23d", weather: "petals" },
  "song-gee": { a: "#6fe8b6", b: "#1d7fc0", neon: "#ff5fa2", weather: "confetti" },
  "song-hai-cao-wu": { a: "#2ed3d9", b: "#0f4fb8", neon: "#b6e83a", weather: "bubbles" },
  "song-gokuraku-jodo": { a: "#ff4f6d", b: "#5a1078", neon: "#ffc83d", weather: "petals" },
  "song-dynamite": { a: "#5fb4ff", b: "#5a2fd0", neon: "#ffd23d", weather: "stars" },
  "song-gentleman": { a: "#5b7bff", b: "#24126b", neon: "#ff5fa2", weather: "sparks" },
  "song-levitating": { a: "#b072ff", b: "#1f1a78", neon: "#2ed3d9", weather: "stars" },
  "song-zui-xuan-min-zu-feng": { a: "#2fd08f", b: "#0f5c7a", neon: "#ffc83d", weather: "petals" },
  "song-yi-xiao-jiang-hu": { a: "#ff6a3d", b: "#8f1030", neon: "#ffe14a", weather: "gold" },
  "song-macarena": { a: "#22c9c0", b: "#6a2fb8", neon: "#ffd23d", weather: "confetti" },
  "song-waka-waka": { a: "#ff8a3d", b: "#a81f4f", neon: "#b6e83a", weather: "petals" },
  "song-uptown-funk": { a: "#ffc04a", b: "#b0286a", neon: "#7ff0ff", weather: "gold" },
  "song-cant-stop-the-feeling": { a: "#5fc8ff", b: "#2a4fd8", neon: "#ffd23d", weather: "confetti" },
  "song-gong-xi-fa-cai": { a: "#ff8a3d", b: "#b3101f", neon: "#ffd24a", weather: "gold", lanterns: true },
  "song-hao-yun-lai": { a: "#ffa24a", b: "#c21a3a", neon: "#ffe08a", weather: "petals", lanterns: true },
  "song-bai-xin-nian": { a: "#ff7a6d", b: "#a3123f", neon: "#ffd24a", weather: "snow", lanterns: true },
  "song-huan-le-zhong-guo-nian": { a: "#ff6d5a", b: "#8f1450", neon: "#ffc83d", weather: "confetti", lanterns: true },
  "song-celebration": { a: "#ff8fb8", b: "#5a2fd0", neon: "#ffd24a", weather: "confetti" },
  // the school playground on a clear morning
  "song-qi-cai-yang-guang": { a: "#7cc4ff", b: "#2a7a4f", neon: "#ffd84a", weather: "bubbles" },
  // the running track in the afternoon sun; the first light, before the first lesson
  "song-wu-dong-qing-chun": { a: "#ffc65c", b: "#c9472f", neon: "#8dffb0", weather: "confetti" },
  "song-fang-fei-li-xiang": { a: "#ffb1a3", b: "#4650bd", neon: "#fff0a8", weather: "stars" },
  // the practice dances: a morning in the square, a sunny chair, a yangge fair, a pop class, the square at
  // night, a trip through the years, and 花鼓灯
  "square-easy": { a: "#54d8c4", b: "#1c5fa8", neon: "#ffe14a", weather: "petals" },
  "pop-easy": { a: "#ffcf4a", b: "#e2553f", neon: "#7ff0ff", weather: "bubbles" },
  "square-medium": { a: "#ff6f61", b: "#7a1050", neon: "#8dff9e", weather: "petals" },
  "pop-medium": { a: "#ff86c8", b: "#4f36d0", neon: "#ffe14a", weather: "confetti" },
  "square-hard": { a: "#37d67a", b: "#0d4a6b", neon: "#d9ff4a", weather: "sparks" },
  "pop-hard": { a: "#ff8f3d", b: "#4a1fa0", neon: "#3dffe0", weather: "stars" },
  // drums and lanterns
  "flash-step": { a: "#ff5a45", b: "#6e0f2a", neon: "#ffc23d", weather: "gold", lanterns: true },
};

/** A dance's (a song's id, or a practice dance's), or the game's own. */
export const themeOf = (songId: string | null | undefined): Theme => (songId ? (THEMES[songId] ?? HOUSE) : HOUSE);
export const themed = (): string[] => Object.keys(THEMES);
