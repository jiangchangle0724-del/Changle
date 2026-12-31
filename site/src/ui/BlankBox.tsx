import type { Ref } from "react";
import "./base.css";

/**
 * A box in a form that nobody sees, and that Tab, a screen reader and a password manager pass by. A robot that fills in
 * whatever it finds fills it in, and the server knows it by that (worker/traps.ts, `BOX`). Left empty, nothing is sent.
 */
export function BlankBox({ box }: { box: Ref<HTMLInputElement> }) {
  return (
    <div className="ui-visually-hidden" aria-hidden="true">
      <input ref={box} type="text" name="subject" tabIndex={-1} autoComplete="off" data-1p-ignore="" data-bwignore="" data-lpignore="true" data-form-type="other" />
    </div>
  );
}
/** What it adds to what a form sends: nothing, from a person. (Emptied as it goes, so a phone that filled it in by itself gets through the second time.) */
export function boxed(box: { current: HTMLInputElement | null }): { subject?: string } {
  const subject = box.current?.value;
  if (!box.current || !subject) return {};
  box.current.value = "";
  return { subject };
}
