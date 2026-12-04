// The tool as an app on a phone's home screen (manifest.webmanifest, src/client/sw.js). As the page
// starts (main.tsx): the service worker, once the page is up; and where the browser offers to
// install the app (Chrome on Android, and on computers), its offer, kept for the button on 我的
// rather than the browser's own bar over the page. An iPhone makes no such offer: 我的 says the two
// taps there instead. Not in WeChat (it can't), not once it's on the home screen, not once turned
// down here (kept on the phone).
import { useEffect, useState } from "preact/hooks";
import { BASE } from "../../base";
import { declineInstall, installDeclined } from "../api";
import { inWeChat, t } from "../i18n";
import { IconClose } from "./common";

type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let offer: Offer | null = null;
const told = new Set<() => void>();
const tell = () => told.forEach((one) => one());

/** Once, as the page starts. */
export function startApp(): void {
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as Offer;
    tell();
  });
  addEventListener("appinstalled", () => {
    offer = null;
    tell();
  });
  if ("serviceWorker" in navigator) addEventListener("load", () => void navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => undefined));
}

export const onHomeScreen = (): boolean => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const onIPhone = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** On 我的: put the app on the home screen (a button where the browser offers it, the taps on an iPhone), or not. */
export function InstallCard() {
  const [, redraw] = useState(0);
  const [no, setNo] = useState(installDeclined);
  useEffect(() => {
    const again = () => redraw((n) => n + 1);
    told.add(again);
    return () => void told.delete(again);
  }, []);
  if (no || onHomeScreen() || inWeChat()) return null;
  const iphone = !offer && onIPhone();
  if (!offer && !iphone) return null;
  async function install() {
    const asked = offer;
    if (!asked) return;
    // (an offer is good for one ask: the card goes until the browser makes another)
    offer = null;
    await asked.prompt().catch(() => undefined);
    redraw((n) => n + 1);
  }
  return (
    <section class="install" aria-labelledby="install-title">
      <img class="install-icon" src={`${BASE}/icons/icon-192.png`} alt="" width={48} height={48} />
      <div class="install-what">
        <h2 class="install-title" id="install-title">
          {t("installTitle")}
        </h2>
        <p class="hint">{t(iphone ? "installIphone" : "installLine")}</p>
        {!iphone && (
          <button type="button" class="btn btn-primary btn-sm" onClick={() => void install()}>
            {t("installGo")}
          </button>
        )}
      </div>
      <button
        type="button"
        class="install-close"
        aria-label={t("installNo")}
        onClick={() => {
          declineInstall();
          setNo(true);
        }}
      >
        <IconClose />
      </button>
    </section>
  );
}
