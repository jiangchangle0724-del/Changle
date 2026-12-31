// What each song shows of itself: the two moves that say which song it is (the coach does them in the
// lobby, in the song's costume, while people scan) and the pose on its cover (scripts/covers.cjs draws
// the covers with the TV's own dancer: assets/covers).
import { ROUTINES } from "./catalog";
import { SONGS } from "./songs";

export interface Signature {
  moves: readonly [string, string];
  /** the cover: a move, and where in its 8-count (0 is count 1) */
  pose: readonly [move: string, at: number];
}

const OF: Record<string, Signature> = {
  "song-gangnam-style": { moves: ["horse-ride", "horse-lasso"], pose: ["horse-lasso", 2] },
  "song-apt": { moves: ["apt-monkey", "apt-stack"], pose: ["apt-monkey", 0] },
  "song-ai-ni": { moves: ["aini-heart", "aini-wings"], pose: ["aini-heart", 2] },
  "song-cupid-shuffle": { moves: ["cupid-kick", "cupid-walk"], pose: ["cupid-kick", 0] },
  "song-cha-cha-slide": { moves: ["cha-funky", "cha-clap"], pose: ["cha-top", 5] },
  "song-ymca": { moves: ["ymca-letters", "ymca-pump"], pose: ["ymca-letters", 0] },
  "song-watch-me": { moves: ["wm-whip", "wm-stanky"], pose: ["wm-whip", 2] },
  "song-ketchup": { moves: ["ketchup-hands", "ketchup-head"], pose: ["ketchup-hands", 5] },
  "song-gee": { moves: ["gee-sparkle", "gee-crab"], pose: ["gee-sparkle", 2] },
  "song-hai-cao-wu": { moves: ["hc-seaweed", "hc-hero"], pose: ["hc-seaweed", 2] },
  "song-gokuraku-jodo": { moves: ["gj-butterfly", "gj-bloom"], pose: ["gj-dance", 0] },
  "song-dynamite": { moves: ["dyn-fire", "dyn-head"], pose: ["dyn-fire", 4] },
  "song-gentleman": { moves: ["gm-arrogant", "gm-snap"], pose: ["gm-arrogant", 0] },
  "song-levitating": { moves: ["lev-moon", "lev-need"], pose: ["lev-moon", 7] },
  "song-zui-xuan-min-zu-feng": { moves: ["zx-swing", "zx-wave-high"], pose: ["zx-wave-high", 2] },
  "song-yi-xiao-jiang-hu": { moves: ["kms-swing", "kms-open-up"], pose: ["kms-roll-throw", 0.3] },
  "song-qi-cai-yang-guang": { moves: ["gb-stretch-1", "gb-chest-1"], pose: ["gb-stretch-1", 4.5] },
  "song-wu-dong-qing-chun": { moves: ["wd-stretch-1", "wd-kick-2"], pose: ["wd-side-2", 2.3] },
  "song-fang-fei-li-xiang": { moves: ["ff-stretch-1", "ff-jump-1"], pose: ["ff-stretch-1", 4.3] },
  "song-macarena": { moves: ["macarena-arms", "macarena-hips"], pose: ["macarena-arms", 2] },
  "song-waka-waka": { moves: ["waka-eh", "waka-hips"], pose: ["waka-eh", 4] },
  "song-uptown-funk": { moves: ["uf-hot", "uf-watch"], pose: ["uf-watch", 6] },
  "song-cant-stop-the-feeling": { moves: ["cs-tube", "shopping-cart"], pose: ["cs-tube", 0] },
  "song-gong-xi-fa-cai": { moves: ["ny-gongxi", "ny-zhaocai"], pose: ["ny-gongxi", 2] },
  "song-hao-yun-lai": { moves: ["ny-scoop", "ny-lantern"], pose: ["ny-scoop", 4] },
  "song-bai-xin-nian": { moves: ["ny-gongxi", "ny-dumpling"], pose: ["ny-lantern", 1] },
  "song-huan-le-zhong-guo-nian": { moves: ["ny-drum", "ny-firework"], pose: ["ny-drum", 3] },
  "song-celebration": { moves: ["ny-toast", "disco-point"], pose: ["disco-point", 0] },
  "square-easy": { moves: ["side-step-touch", "wipe"], pose: ["wipe", 1.2] },
  "pop-easy": { moves: ["hand-jive-2", "disco-roll"], pose: ["disco-roll", 4] },
  "square-medium": { moves: ["cross-step", "handkerchief-flower"], pose: ["handkerchief-flower", 2] },
  "pop-medium": { moves: ["disco-fever", "grapevine"], pose: ["disco-fever", 0] },
  "square-hard": { moves: ["eight-step-sway", "jianzi"], pose: ["jianzi", 0] },
  "pop-hard": { moves: ["twist", "running-man"], pose: ["charleston", 1] },
  "flash-step": { moves: ["hg-flash", "hg-kick"], pose: ["hg-kick", 4.4] },
};

export const signatureOf = (id: string): Signature | null => OF[id] ?? null;

/** Everything with a cover: the songs, then the practice dances. */
export const COVERED: readonly string[] = [...SONGS.map((s) => s.id), ...ROUTINES.map((r) => r.id)];
