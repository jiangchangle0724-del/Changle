import type { ComponentChildren, JSX } from "preact";
import { useContext, useId, useLayoutEffect, useRef } from "preact/hooks";
import { t, type Key } from "../i18n";
import { attachSheet } from "./sheet";
import { Head, useLang, WaysTo } from "./common";
import { Chevron } from "./glyphs";
import { MARK } from "./marks";
import { Language, PlaceButton, PLACES, TABS, type Place } from "./Nav";

/** What each place behind "more" is for, in a line under its name. */
const ABOUT: Partial<Record<Place, Key>> = { goals: "moreGoals", trips: "moreTrips", rules: "moreRules", overview: "moreOverview", report: "moreReport", privacy: "morePrivacy", devices: "moreDevices" };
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

const Icon = ({ d }: { d: string }) => <span class="nav-icon"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg></span>;

/** A row like a place's own (Nav.tsx), for what is none: what is it for is its description, not its name. */
function Way({ sign, name, about, go, danger = false }: { sign: string; name: string; about: string; go: () => void; danger?: boolean }) {
  const id = useId();
  return <li><button type="button" class={danger ? "nav-item is-danger" : "nav-item"} onClick={go} aria-describedby={id}>
    <Icon d={sign} />
    <span class="nav-text"><span class="nav-label">{name}</span><span class="nav-about" id={id} aria-hidden="true">{about}</span></span>
    <Chevron />
  </button></li>;
}

/** A phone's "more": the places that are not in its bar, then what helps us make it better, then the ways out. */
export function More({ back, go, places = PLACES, signOut, erase, feedback, owner, survey }: { back: () => void; go: (place: Place) => void; places?: readonly Place[]; signOut?: () => ComponentChildren; erase?: () => void; feedback?: () => void; owner?: () => void; survey?: () => void }) {
  useLang();
  const to = useContext(WaysTo);
  return (
    <Sheet back={back}>
      <Language />
      <ul class="more-list">
        {places
          .filter((place) => !TABS.has(place))
          .map((place) => (
            <li key={place}>
              <PlaceButton place={place} at="more" go={go} about={ABOUT[place] && t(ABOUT[place])} />
            </li>
          ))}
      </ul>
      <ul class="more-list">
        <Way sign={MARK.look} name={t("tourName")} about={t("moreTour")} go={() => to("tour")} />
      </ul>
      {(feedback || owner) && <ul class="more-list">
        {feedback && <Way sign={MARK.words} name={t("feedbackTitle")} about={t("moreFeedback")} go={feedback} />}
        {survey && <Way sign={MARK.agreed} name={t("surveyTitle")} about={t("moreSurvey")} go={survey} />}
        {owner && <Way sign={MARK.look} name={t("ownerTitle")} about={t("moreOwner")} go={owner} />}
      </ul>}
      {(signOut || erase) && <ul class="more-list">
        {/* (its own button, which says when it did not work: the whole row is that button's to press) */}
        {signOut && <li class="more-out"><Icon d={MARK.out} />{signOut()}</li>}
        {erase && <Way sign={MARK.erase} name={t("eraseLink")} about={t("moreErase")} go={erase} danger />}
      </ul>}
    </Sheet>
  );
}
