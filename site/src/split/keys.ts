/**
 * The keyboard's own Enter key (下一项 / 完成 on a phone): it goes to the next field, or puts the
 * keyboard away. While an input method is composing (typing Chinese), Enter picks the words and
 * nothing here happens.
 */
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

/** What of a key press is read here: a React keyboard event has all of it. */
type Press = Pick<ReactKeyboardEvent<HTMLElement>, "key" | "keyCode" | "preventDefault"> & {
  currentTarget: { blur: () => void };
  nativeEvent: { isComposing?: boolean };
};

/** Enter pressed for itself, not to pick an input method's words (229: a key the input method took). */
export const isEnter = (e: Pick<Press, "key" | "keyCode" | "nativeEvent">) => e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229;

/** The keyboard's "done" key puts the keyboard away, so the screen under it is back in view. */
export const doneLeaves = (e: Press) => {
  if (isEnter(e)) e.currentTarget.blur();
};

/** The keyboard's "next" key goes to the field given (read when the key is pressed); none there, it does nothing. */
export const enterGoesTo = (to: () => { focus: () => void } | null | undefined) => (e: Press) => {
  if (!isEnter(e)) return;
  e.preventDefault();
  to()?.focus();
};

/** A finger's caret lands this soon after the field it tapped has the focus. */
const CARET_LANDS = 60;

/**
 * An amount's field, come to with an amount in it: all of it is picked, so what is typed takes its
 * place, as on the keypad (input.ts, keyed). It has its cents already, and a digit typed after them had
 * nowhere to go. (An iPhone picks nothing with select() alone, and puts the finger's caret down after
 * the focus: so it is picked again then, unless something was typed or picked by hand meanwhile.)
 */
export const allPicked = (e: { currentTarget: HTMLInputElement }) => {
  const field = e.currentTarget;
  const was = field.value;
  if (!was) return;
  const all = () => field.setSelectionRange(0, field.value.length);
  all();
  window.setTimeout(() => {
    if (document.activeElement === field && field.value === was && field.selectionStart === field.selectionEnd) all();
  }, CARET_LANDS);
};
