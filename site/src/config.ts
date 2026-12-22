/** Site-wide settings Steve may change. */

/** Interac e-Transfer address shown in the tip jar. Empty shows "being set up". */
export const TIP_EMAIL = "jiangchangle0724@hotmail.com";

/** Google at the top of signing in: once 随便's Worker, which holds the key with Google, hands people over (worker/googleIn.ts). */
export const GOOGLE_SIGN_IN = false;

/** The API and table server (Cloudflare Worker). Set VITE_ROOMS_URL for a local server. */
const ENV = ((import.meta.env.VITE_ROOMS_URL as string | undefined) ?? "").trim();
export const SERVER = (ENV || "wss://rooms.changle.ca").replace(/\/$/, "");
export const API = `${SERVER.replace(/^ws/, "http")}/api`;
