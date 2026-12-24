import { way } from "../lib/install";
import { canShareFile, inWeChat } from "../split/share";

/**
 * Whether a film can leave this browser: by the phone's own share sheet, or as a download. WeChat's own takes
 * neither, and nor do most other apps' (小红书, Instagram: a tap on 保存 does nothing at all there); a picture
 * can at least be pressed and held.
 */
const handsOver = () => !inWeChat() && (canShareFile(new File(["-"], "film.mp4", { type: "video/mp4" })) || way() !== "app");

/**
 * Whether this phone could make a film at all (no film code comes with this file): it takes a browser that
 * encodes video itself (iPhones since iOS 16.4, Chrome), and one that can hand a film over. Whether it
 * really does, filming.ts finds out by doing it. (As limbo's film/can.ts, with nothing of limbo in it.)
 */
export const canFilm = () => typeof window !== "undefined" && typeof VideoEncoder === "function" && typeof OfflineAudioContext === "function" && handsOver();
