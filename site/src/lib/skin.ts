import type { Skin } from "../shared/season";

/** What the site wears tonight, if anything: index.html decides as the page opens (styles/skin.css says how it's worn). */
export const skin = () => (typeof document === "undefined" ? undefined : (document.documentElement.dataset.skin as Skin | undefined));
