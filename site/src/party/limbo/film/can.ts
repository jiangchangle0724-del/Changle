import { inWeChat } from "../../../split/share";

/**
 * Whether this phone could make 回放视频 at all (no film code comes with this file): it takes a browser
 * that encodes video itself (iPhones since iOS 16.4, Chrome), and one that can hand a film over, which
 * WeChat's own can't. Whether it really does, film.ts finds out by doing it.
 */
export const canFilm = () => typeof window !== "undefined" && typeof VideoEncoder === "function" && typeof OfflineAudioContext === "function" && !inWeChat();
