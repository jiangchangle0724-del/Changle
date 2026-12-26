// 帮人开店 (T122): a shop's page as whoever it was got ready for sees it, by their link (Shop.tsx GivenShop): what it is, over
// it; the whole of it, as buyers will see it; and the way to take it, along the bottom. Nothing on it can be bought yet,
// so a tap on its goods says so instead of going to a page that isn't there. Where it's taken: ui/TakeShop.tsx.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { BASE } from "../../base";
import "../i18n-give";
import { t } from "../i18n";
import { Toast, TopBar, useLang, useTitle } from "./common";

/** What leads off the page into the shop: a good, or putting it in the cart; a group buy, booking, asking for something to be made. */
const INTO = `a[href^="${BASE}/t/"], a[href^="${BASE}/s/"], .good-buy`;

export function Take({ given, children }: { given: string; children: ComponentChildren }) {
  useLang();
  const key = new URLSearchParams(given).get("take") ?? "";
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 3000);
    return () => clearTimeout(timer);
  }, [said]);
  useEffect(() => {
    const hold = (event: MouseEvent) => {
      const hit = event.target instanceof Element && event.target.closest(INTO);
      if (!hit) return;
      event.preventDefault();
      event.stopPropagation();
      setSaid(t("takeHold"));
    };
    document.addEventListener("click", hold, true);
    return () => document.removeEventListener("click", hold, true);
  }, []);
  return (
    <>
      <div class="demo-banner" role="status">
        <p>{t("takeBanner")}</p>
      </div>
      {children}
      <div class="dock take-dock">
        <p class="hint center">{t("takeFree")}</p>
        <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my/take/${key}`}>
          {t("takeGo")}
        </a>
      </div>
      <Toast text={said} />
    </>
  );
}

/** Its link's time is over, or a newer one took its place. */
export function Over() {
  useLang();
  useTitle(t("takeOver"));
  return (
    <div class="page page-room page-mid">
      <TopBar />
      <div class="empty">
        <h1>{t("takeOver")}</h1>
        <p>{t("takeOverLine")}</p>
        <a class="btn btn-quiet" href={`${BASE}/`}>
          {t("toLook")}
        </a>
      </div>
    </div>
  );
}
