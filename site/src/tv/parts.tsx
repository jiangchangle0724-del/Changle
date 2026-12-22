export { useQr } from "../online/qr";

/** The site's name in lights, top left of every big screen. */
export function Wordmark() {
  return (
    <span className="tv-wordmark" aria-label="changle">
      changle<span className="tv-wordmark-dot">.</span>
    </span>
  );
}

/** Where a phone sits down at a table. */
export const joinLink = (code: string) => `${window.location.origin}/t/${code}`;
export const siteHost = () => window.location.host.replace(/^www\./, "");
