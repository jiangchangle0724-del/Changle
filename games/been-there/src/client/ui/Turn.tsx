// Held upright, a phone gives the table its width and the question half its height; held sideways the board
// is bigger, with the question beside it (Steve, 12-24: one of the three games that want the phone on its
// side). It plays either way, so this only says so, as a game starts on an upright phone, once a visit: it
// goes as the phone turns, at a tap, or by itself.
import { useEffect, useState } from "preact/hooks";
import { canGoSideways, goSideways } from "../fullscreen";
import { t } from "../i18n";
import { CloseIcon } from "./icons";

/** A phone held upright. (A tablet has room enough either way; a computer's narrow window is left alone.) */
const UPRIGHT = "(orientation: portrait) and (pointer: coarse) and (max-width: 599px)";
/** Long enough to be read, and for a phone locked upright to be unlocked (ms). */
const STAY_MS = 10_000;

const KEY = "bt.turn.said";
let here = false;
/** Said on this visit already, a reload in the middle of a game counted in. (A browser driven by a test isn't
 * told, unless the test asks for it: it covers a part of the table for a while.) */
const said = () => {
  if (here || (navigator.webdriver && !(window as unknown as { __turnHint?: boolean }).__turnHint)) return true;
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const saying = () => {
  here = true;
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // (nothing kept: once until the page is loaded again)
  }
};

/** Whether to say it now, and putting it away. */
export function useTurn(): [boolean, () => void] {
  const [up, setUp] = useState(() => typeof matchMedia === "function" && matchMedia(UPRIGHT).matches && !said());
  useEffect(() => {
    if (!up) return;
    saying();
    const list = matchMedia(UPRIGHT);
    const turned = () => !list.matches && setUp(false);
    list.addEventListener("change", turned);
    const timer = window.setTimeout(() => setUp(false), STAY_MS);
    return () => {
      list.removeEventListener("change", turned);
      window.clearTimeout(timer);
    };
  }, [up]);
  return [up, () => setUp(false)];
}

export function Turn({ onClose }: { onClose: () => void }) {
  // (where the browser lets a page turn itself, Android, a tap does it, locked upright or not)
  const can = canGoSideways();
  const words = (
    <>
      <span class="turn-phone" aria-hidden="true" />
      <span class="turn-words">
        <b>{t("turn")}</b>
        <small>{t(can ? "turnTap" : "turnLocked")}</small>
      </span>
    </>
  );
  return (
    <div class="turn-hint" role="status">
      {can ? (
        <button type="button" class="turn-go" onClick={() => (onClose(), void goSideways())}>
          {words}
        </button>
      ) : (
        <span class="turn-go">{words}</span>
      )}
      <button type="button" class="turn-x" aria-label={t("close")} onClick={onClose}>
        <CloseIcon size={18} />
      </button>
    </div>
  );
}
