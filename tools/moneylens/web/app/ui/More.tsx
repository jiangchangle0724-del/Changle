import type { ComponentChildren } from "preact";
import { t } from "../i18n";
import { Shell, useLang } from "./common";
import { PlaceButton, PLACES, TABS, type Place } from "./Nav";

/** A phone's "more": the places that are not in its bar, then locking, signing out and erasing. */
export function More({ back, go, places = PLACES, signOut, erase, feedback, owner, survey }: { back: () => void; go: (place: Place) => void; places?: readonly Place[]; signOut?: () => ComponentChildren; erase?: () => void; feedback?: () => void; owner?: () => void; survey?: () => void }) {
  useLang();
  return (
    <Shell back={back} heading="navMore">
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
    </Shell>
  );
}
