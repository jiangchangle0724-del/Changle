// A song's short turn for another of changle.ca's games: a dare in 真心话大冒险 has everybody up for Gangnam
// Style, and then the bottle goes on (Steve, 2026-12-26: "短暂的切过来教玩家跳，结束后还能继续真心话大冒险").
// Two moves are taught, each watched once and then danced slowly with the teacher, and the song plays from
// just before the part everybody knows: a minute to a minute and a half in all. The page is /party/bit
// (client/tv/bit.ts); show.ts lays it out (mode "bit").
// Another song here needs its card there: site/src/data/truthGuests.ts has the same list, with each song's
// colours and speed (tests/bit.test.ts here and tests/guests.test.ts there hold the two together).

export interface Bit {
  /** the beat of its dance (songs.ts) its part starts on, where a move starts, and how many beats it lasts */
  from: number;
  beats: number;
  /** what's taught first: two moves its part is made of */
  teach: readonly [string, string];
}

const BITS: Readonly<Record<string, Bit>> = {
  // the first chorus, from "Oppan"
  "song-gangnam-style": { from: 148, beats: 64, teach: ["horse-ride", "horse-lasso"] },
  // once through its steps
  "song-yi-xiao-jiang-hu": { from: 8, beats: 64, teach: ["kms-guai", "kms-roll-throw"] },
  "song-macarena": { from: 0, beats: 64, teach: ["macarena-arms", "macarena-hips"] },
  "song-zui-xuan-min-zu-feng": { from: 104, beats: 64, teach: ["zx-flower", "zx-wave-high"] },
  // (danced at half its tempo: 32 seconds)
  "song-apt": { from: 0, beats: 40, teach: ["apt-stack", "apt-drum"] },
  "song-ai-ni": { from: 112, beats: 48, teach: ["aini-jianzi", "heel-tap"] },
  "song-ymca": { from: 88, beats: 64, teach: ["ymca-letters", "ymca-groove"] },
  "song-watch-me": { from: 32, beats: 64, teach: ["wm-whip", "wm-whip2"] },
  "song-hai-cao-wu": { from: 0, beats: 64, teach: ["hc-seaweed", "hc-look"] },
  "song-gokuraku-jodo": { from: 96, beats: 64, teach: ["gj-dance", "gj-bloom"] },
  "song-gee": { from: 252, beats: 64, teach: ["gee-sparkle", "gee-surprise"] },
  "song-cupid-shuffle": { from: 128, beats: 64, teach: ["cupid-right", "cupid-kick"] },
  // (its lines run 12 beats)
  "song-ketchup": { from: 40, beats: 36, teach: ["ketchup-hands", "ketchup-head"] },
  "song-dynamite": { from: 128, beats: 64, teach: ["dyn-fire", "disco-fever"] },
  "song-gentleman": { from: 104, beats: 48, teach: ["gm-arrogant", "gm-snap"] },
  "song-levitating": { from: 160, beats: 64, teach: ["lev-moon", "lev-need"] },
  "song-waka-waka": { from: 184, beats: 64, teach: ["waka-eh", "waka-hips"] },
  "song-uptown-funk": { from: 96, beats: 64, teach: ["uf-watch", "walk-kick"] },
  "song-cant-stop-the-feeling": { from: 240, beats: 64, teach: ["grapevine", "raise-roof"] },
  // New Year's
  "song-gong-xi-fa-cai": { from: 344, beats: 68, teach: ["ny-gongxi", "ny-come-go"] },
  "song-hao-yun-lai": { from: 320, beats: 48, teach: ["ny-scoop", "aini-heart"] },
  "song-bai-xin-nian": { from: 280, beats: 64, teach: ["ny-gongxi", "ny-firework"] },
  "song-huan-le-zhong-guo-nian": { from: 328, beats: 64, teach: ["ny-gongxi", "ny-firework"] },
};

export const bitOf = (song: string): Bit | null => (Object.hasOwn(BITS, song) ? BITS[song]! : null);
/** The songs that have one. */
export const BIT_SONGS: readonly string[] = Object.keys(BITS);
