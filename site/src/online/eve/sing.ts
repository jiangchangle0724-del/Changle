import type { EveSong } from "../../shared/eve";

/**
 * 大合唱 (Steve, 2026-12-30: 「大家干一杯，然后一起大合唱we are young」): the song on YouTube, in YouTube's own player, with its words on
 * the picture. Nothing of it is on this site. The ones after the first are for a video its owner has taken away meanwhile.
 */
export const SONG = { name: "We Are Young", by: "fun." };
export const VIDEOS: Record<EveSong, readonly string[]> = {
  voice: ["nAzRHjreg6w", "sLq4kLWqCT4", "Sv6dMFF_yts"],
  music: ["oE8TQXzk6eA", "nRlMlOnAVL8", "j9wA1OJ4e7I"],
};
