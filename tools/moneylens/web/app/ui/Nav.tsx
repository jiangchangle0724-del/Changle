// The ways around an open vault: on a phone, a bar along the bottom with the four places used most and "more"; on a
// computer, a rail down the side with all of them, and locking and signing out at its foot. One list, laid out by the
// width (styles.css: `.nav`). Each place is the home or a screen laid over it (App.tsx, `LAID`; the demo's own list).
import type { ComponentChildren } from "preact";
import { useContext } from "preact/hooks";
import { setLang, t, type Key } from "../first-words";
import { useLang, WaysTo } from "./common";

export type Place = "home" | "ledger" | "import" | "budgets" | "goals" | "trips" | "rules" | "overview" | "report" | "privacy" | "devices" | "more";

const icon = (children: ComponentChildren) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={1.9} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
const ICONS: Record<Place, ComponentChildren> = {
  home: <path d="M4 11.2 12 4.8l8 6.4V19a1.6 1.6 0 0 1-1.6 1.6h-3.9V15h-5v5.6H5.6A1.6 1.6 0 0 1 4 19z" />,
  ledger: <><path d="M9 7h11M9 12h11M9 17h11" /><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" /></>,
  import: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19.5h14" /></>,
  budgets: <><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z" /><path d="M15 3.9a8.5 8.5 0 0 1 5.1 5.1H15z" /></>,
  rules: <path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1" />,
  trips: <><rect x="4" y="8" width="16" height="11.5" rx="2" /><path d="M9 8V5.6A1.6 1.6 0 0 1 10.6 4h2.8A1.6 1.6 0 0 1 15 5.6V8M8.5 8v11.5M15.5 8v11.5" /></>,
  goals: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12h.01" /></>,
  overview: <><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="4.5" rx="1.6" /><rect x="13" y="10.5" width="7" height="9.5" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /></>,
  report: <><path d="M6 3.8h8l4 4v12.4H6z" /><path d="M14 3.8v4h4M9 13h6M9 16.5h6" /></>,
  privacy: <><path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  devices: <><rect x="3.5" y="5" width="12" height="9.5" rx="1.6" /><path d="M7 19h5" /><rect x="15.5" y="9" width="5" height="11" rx="1.4" /></>,
  more: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" />,
};
const LABEL: Record<Place, Key> = {
  home: "navHome",
  ledger: "ledgerLink",
  import: "navImport",
  budgets: "budgetsTitle",
  goals: "goalsTitle",
  trips: "tripsTitle",
  rules: "rulesTitle",
  overview: "overviewLink",
  report: "reportTitle",
  privacy: "privacyLink",
  devices: "devices",
  more: "navMore",
};
/** A phone has this row in More. The desktop rail already shows everything in More. */
export function Language() {
  const lang = useLang();
  return (
    <div class="language" role="group" aria-label={t("language")}>
      <span>{t("language")}</span>
      <div>
        <button type="button" lang="zh-CN" aria-pressed={lang === "zh"} onClick={() => setLang("zh")}>{t("chinese")}</button>
        <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>{t("english")}</button>
      </div>
    </div>
  );
}

/** On a phone, these are in the bar; the rest are behind "more", which a computer's rail does without. */
export const TABS = new Set<Place>(["home", "ledger", "import", "budgets", "more"]);
/** Every place an open vault has, in the rail's order. */
export const PLACES: readonly Place[] = ["home", "ledger", "import", "budgets", "goals", "trips", "rules", "overview", "report", "privacy", "devices"];

/**
 * The button of one place, as the bar, the rail and the "more" screen all draw it. `about`: on the "more" screen, with
 * what it is for under its name and a sign that it leads on. That line is the button's description, kept out of its
 * name (hidden from the name's reading, pointed to as the description): its name stays the place's name alone.
 */
export function PlaceButton({ place, at, go, about: said }: { place: Place; at: Place; go: (place: Place) => void; about?: string | undefined }) {
  // (on a phone's bar, "more" stands for the places it opens: while one of them is open, it is the current one there)
  const current = at === place ? "page" : place === "more" && !TABS.has(at) ? "true" : undefined;
  return (
    <button type="button" class={`nav-item nav-${place}`} aria-current={current} onClick={() => go(place)} aria-describedby={said && `place-${place}-about`}>
      <span class="nav-icon">{icon(ICONS[place])}</span>
      {said ? (
        <span class="nav-text">
          <span class="nav-label">{t(LABEL[place])}</span>
          <span class="nav-about" id={`place-${place}-about`} aria-hidden="true">
            {said}
          </span>
        </span>
      ) : (
        <span class="nav-label">{t(LABEL[place])}</span>
      )}
      {said && <span class="nav-on" aria-hidden="true">{icon(<path d="M9.5 6 15.5 12l-6 6" />)}</span>}
    </button>
  );
}

/**
 * The navigation of an open vault. `places`: the ones there are (the demo has no devices); "more" is added for a phone.
 * `lock` and `signOut` (drawn by its caller, once for each place it is in): at the foot of a computer's rail (a phone
 * reaches them through "more").
 */
export function Nav({ at, go, places = PLACES, signOut, feedback, owner, survey }: { at: Place; go: (place: Place) => void; places?: readonly Place[]; signOut?: () => ComponentChildren; feedback?: () => void; owner?: () => void; survey?: () => void }) {
  useLang();
  const to = useContext(WaysTo), all = [...places, "more" as const];
  return (
    <nav class="nav" aria-label={t("navLabel")}>
      <ul class="nav-list">
        {all.map((place) => (
          <li key={place} class={place === "more" ? "nav-only-bar" : TABS.has(place) ? undefined : "nav-only-rail"}>
            <PlaceButton place={place} at={at} go={go} />
          </li>
        ))}
      </ul>
      <div class="nav-foot nav-only-rail"><Language /></div>
      <div class="nav-foot nav-only-rail">
        <button type="button" class="link-btn" onClick={() => to("tour")}>{t("tourName")}</button>
        {survey && <button type="button" class="link-btn" onClick={survey}>{t("surveyTitle")}</button>}
        {feedback && <button type="button" class="link-btn" onClick={feedback}>{t("feedbackTitle")}</button>}
        {owner && <button type="button" class="link-btn" onClick={owner}>{t("ownerTitle")}</button>}
      </div>
      {signOut && (
        <div class="nav-foot nav-only-rail">
          {signOut?.()}
        </div>
      )}
    </nav>
  );
}
