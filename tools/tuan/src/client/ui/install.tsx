// The tool as an app on a phone's home screen (manifest.webmanifest, src/client/sw.js). As the page
// starts (main.tsx): the service worker, once the page is up; and where the browser offers to
// install the app (Chrome on Android, and on computers), its offer, kept for the button on 我的
// rather than the browser's own bar over the page. An iPhone makes no such offer: its taps are taught
// instead (T116: InstallSheet.tsx, which comes when it's wanted), from 我的's card and from every bell
// (push.tsx). The card isn't there in WeChat, nor once it's on the home screen, nor once turned down
// (kept on the phone).
import { useLayoutEffect, useState } from "preact/hooks";
import { BASE } from "../../base";
import { fetched } from "../again";
import { declineInstall, installDeclined } from "../api";
import { getLang, inWeChat, onLang, t } from "../i18n";
import { IconClose } from "./common";
import type { Why } from "./InstallSheet";
import { onBody } from "./onbody";
import { useSoon } from "./soon";

type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let offer: Offer | null = null;
const told = new Set<() => void>();
const tell = () => told.forEach((one) => one());

/**
 * An iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot
 * (site/src/lib/still.ts, the whole site's). Only an iPhone or an iPad has a word for "opened from the home screen", and
 * only there is it fetched: a page's first download has a budget (tests/e2e/checkout-upgrade.spec.ts).
 */
export function holdStill(): void {
  if ("standalone" in navigator) void fetched(() => import("../../../../../site/src/lib/still"), true).then((still) => still.keepStill(), () => undefined);
}

/** Once, as the page starts. `office`: the back office, which is an app of its own (its name, its icon, 今天 as it opens: my.webmanifest). */
export function startApp(office = false): void {
  // (an iPhone's app has its name in the page's language, and all of changle.ca in it: scripts/build.mjs)
  const about = onIPhone() && document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const named = () => {
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", t(office ? "brandShop" : "brand"));
    if (about) about.href = about.href.replace(/(-ios(-en)?)?\.webmanifest$/, getLang() === "en" ? "-ios-en.webmanifest" : "-ios.webmanifest");
  };
  named();
  onLang(named);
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

/** How to put it on this phone's home screen: `teach` opens it, over the page `guide` is drawn in. `likely`: a button for it is on the page. */
export function useGuide(why: Why, say: (text: string) => void, likely: boolean) {
  const [sheet, setSheet] = useState<typeof import("./InstallSheet") | null>(null);
  const { coming, get } = useSoon(() => import("./InstallSheet"), likely);
  return {
    coming,
    teach: () => get(setSheet, () => say(t("netDown"))),
    guide: sheet && onBody(<sheet.InstallSheet why={why} onClose={() => setSheet(null)} />),
  };
}

/** On 我的: put the app on the home screen (a button where the browser offers it; the taps taught, on an iPhone), or not. */
export function InstallCard({ say }: { say: (text: string) => void }) {
  const [, redraw] = useState(0);
  const [no, setNo] = useState(installDeclined);
  const { guide, teach, coming } = useGuide("app", say, !no && !offer && onIPhone() && !onHomeScreen() && !inWeChat());
  useLayoutEffect(() => {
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
        <p class="hint">{t("installLine")}</p>
        <button type="button" class="btn btn-primary btn-sm" aria-busy={coming ? "true" : undefined} onClick={iphone ? teach : () => void install()}>
          {t(iphone ? "installShow" : "installGo")}
        </button>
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
      {guide}
    </section>
  );
}
