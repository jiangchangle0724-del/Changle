import type { ComponentChildren, JSX } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { t } from "../i18n";
import { Head, useLang } from "./common";
import { PlaceButton, PLACES, TABS, type Place } from "./Nav";

const phone = () => matchMedia("(max-width: 899px)").matches;

/** More already owns a history step. Keep the heading, keyboard and browser Back on that same step. */
function Sheet({ back, children }: { back: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLElement>(null);
  const off = "translateY(100vh)";
  function settle(sheet: HTMLElement, from: string, close = false) {
    const fade = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (fade && !close && from !== off) return;
    const style = getComputedStyle(sheet);
    const token = (name: string) => style.getPropertyValue("--" + name).trim();
    const frames = fade ? { opacity: close ? [1, 0] : [0, 1] } : { transform: [from, close ? off : "none"] };
    const motion = sheet.animate(frames, {
      duration: parseFloat(token(fade ? "dur-tab" : "dur-push")),
      easing: token(fade ? "ease-out" : "ease-settle"),
      fill: close ? "forwards" : "none",
    });
    if (!close) return;
    sheet.dataset.dismissed = "";
    motion.onfinish = () => {
      if (sheet.isConnected && sheet.hasAttribute("data-dismissed")) back();
    };
  }
  useLayoutEffect(() => {
    if (phone() && ref.current) settle(ref.current, off);
  }, []);

  function escape(event: JSX.TargetedKeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && !event.defaultPrevented && !event.repeat && !event.isComposing &&
        phone() && !event.currentTarget.hasAttribute("data-dismissed") &&
        !document.querySelector('dialog[open], [role="dialog"]')) {
      event.preventDefault();
      back();
    }
  }

  function grab(start: JSX.TargetedPointerEvent<HTMLElement>) {
    const sheet = start.currentTarget;
    const target = start.target;
    if (start.defaultPrevented || !start.isPrimary || start.button || !phone() || !(target instanceof Element) ||
        !target.closest(".sheet-handle, .hero-head") || target.closest("button")) return;

    // Catch the presentation position even while arriving or springing back.
    sheet.setPointerCapture(start.pointerId);
    const transform = getComputedStyle(sheet).transform;
    const held = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const samples: PointerEvent[] = [];
    sheet.getAnimations().forEach((motion) => motion.cancel());
    delete sheet.dataset.dismissed;
    const follow = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      const dy = event.clientY - start.clientY;
      const y = held + dy;
      // Only recent travel contributes to a flick. A fast pull followed by a pause is a hold.
      while (samples.length && event.timeStamp - samples[0]!.timeStamp > 90) samples.shift();
      if (event.type === "pointermove" || event.type === "pointerdown") {
        samples.push(event);
        if (!reduce.matches) sheet.style.transform = `translateY(${y < 0 ? y / (3 - y / 24) : y}px)`;
        return;
      }
      sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = null;
      const last = samples[0] ?? event;
      const flick = dy > 24 && event.clientY - last.clientY > (event.timeStamp - last.timeStamp) * 0.5;
      const close = event.type === "pointerup" && dy > Math.abs(event.clientX - start.clientX) &&
        (dy > sheet.offsetHeight * 0.3 || flick);
      const from = sheet.style.transform || "none";
      sheet.style.transform = "";
      settle(sheet, from, close);
    };
    follow(start);
    sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = follow;
  }

  return (
    <section class="hero sheet" ref={ref} onPointerDown={grab} onKeyDown={escape}>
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
