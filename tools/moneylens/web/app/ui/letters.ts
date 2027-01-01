// How large the person has set their letters. A computer's browser and Android hand that to the page as the size of its
// root letters, and every size here follows it (tokens.css, in rem). An iPhone keeps it behind a font of its own
// (Settings, Display and Brightness, Text Size), so the page asks how large that font's letters are and sets its root
// letters in the same proportion.

/** An iPhone's body letters at its usual setting. */
const USUAL = 17;
/** As large as the screens have been drawn and looked at: past it a phone's width holds too little of a line to read on. */
const MOST = 1.65;

/** The page's letters for a phone's, as a share of their usual size: never smaller than usual, 12 being the least size here. */
export const lettersFor = (px: number): number => (px > USUAL ? Math.min(MOST, px / USUAL) : 1);

/** Letters a fifth larger than usual or more: a name takes a second line then, rather than dots (styles, `[data-large]`). */
const large = (): void => void document.documentElement.toggleAttribute("data-large", parseFloat(getComputedStyle(document.documentElement).fontSize) >= 19);

export function followLetters(): void {
  large();
  // (a Mac knows the font too, at a size that says nothing of the person; only a phone or a tablet knows the second)
  if (!CSS.supports("font", "-apple-system-body") || !CSS.supports("-webkit-touch-callout", "none")) return;
  const follow = (): void => {
    if (document.visibilityState !== "visible") return;
    const line = document.body.appendChild(document.createElement("span"));
    line.style.font = "-apple-system-body";
    const share = lettersFor(parseFloat(getComputedStyle(line).fontSize));
    line.remove();
    document.documentElement.style.fontSize = share === 1 ? "" : `${Math.round(share * 100)}%`;
    large();
  };
  follow();
  // (changed in Settings and come back to)
  document.addEventListener("visibilitychange", follow);
}
