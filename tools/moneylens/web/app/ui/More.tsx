import type { ComponentChildren, JSX } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { t } from "../i18n";
import { attachSheet } from "./sheet";
import { Head, useLang } from "./common";
import { Language, PlaceButton, PLACES, TABS, type Place } from "./Nav";

const phone = () => matchMedia("(max-width: 899px)").matches;

/** More already owns a history step. Keep the heading, keyboard and browser Back on that same step. */
function Sheet({ back, children }: { back: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => attachSheet(ref.current!, back), []);

  function escape(event: JSX.TargetedKeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && !event.defaultPrevented && !event.repeat && !event.isComposing &&
        phone() && !event.currentTarget.hasAttribute("data-dismissed") &&
        !document.querySelector('dialog[open], [role="dialog"]')) {
      event.preventDefault();
      back();
    }
  }

  return (
    <section class="hero sheet" ref={ref} onKeyDown={escape}>
      <svg class="sheet-handle nav-only-bar" width="100%" height="16" viewBox="0 0 32 16" fill="currentColor" pointer-events="all" aria-hidden="true">
        <rect y="6" width="32" height="4" rx="2" />
      </svg>
      <Head back={back}>{t("navMore")}</Head>
      {children}
    </section>
  );
}

/** A phone's "more": the places that are not in its bar, then locking, signing out and erasing. */
export function More({ back, go, places = PLACES, signOut, erase, feedback, owner, survey }: { back: () => void; go: (place: Place) => void; places?: readonly Place[]; signOut?: () => ComponentChildren; erase?: () => void; feedback?: () => void; owner?: () => void; survey?: () => void }) {
  useLang();
  return (
    <Sheet back={back}>
      <Language />
      <ul class="more-list">
        {places
          .filter((place) => !TABS.has(place))
          .map((place) => (
            <li key={place}>
              <PlaceButton place={place} at="more" go={go} about />
            </li>
          ))}
      </ul>
      {(feedback || owner) && <div class="more-ways">
        {survey && <button type="button" class="btn btn-quiet" onClick={survey}>{t("surveyLink")}</button>}
        {feedback && <button type="button" class="btn btn-quiet" onClick={feedback}>{t("feedbackTitle")}</button>}
        {owner && <button type="button" class="btn btn-quiet" onClick={owner}>{t("ownerTitle")}</button>}
      </div>}
      {signOut && (
        <div class="more-ways">
          {signOut?.()}
        </div>
      )}
      {erase && (
        <button type="button" class="link-btn" onClick={erase}>
          {t("eraseLink")}
        </button>
      )}
    </Sheet>
  );
}
