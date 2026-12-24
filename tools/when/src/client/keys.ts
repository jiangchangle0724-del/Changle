// A phone's keyboard comes up over the page, not under it: the page keeps its size, and what stands at
// its foot is behind the keys. (Seen in a real iPhone's Safari, 2026-12-22: the sheet that asks who you
// are, the last step for every friend, was asking from behind the keyboard.) The browser says how much
// of the page can still be seen, and the page's root passes it on (styles.css):
//   --keys   how much of the page's foot is covered       data-keys   there is a keyboard
//   --seen   the height that's left                       data-low    little height is left, for whatever reason
//   --above  how far down what's seen begins (the browser moves what it shows, to have the field in it)
// Android's browsers do the same; some apps (WeChat's among them) make the whole page smaller instead,
// and then there's only data-low to say.

/** Less than this of the page gone is one of the browser's own bars, or a row of keys under a real keyboard. */
const LEAST = 80;
/** With no more height than this, a sheet draws itself together; with no more than that (a phone on its side, typing), its title goes too. */
const LOW = 400;
const LOWEST = 220;

const heard = new Set<() => () => void>();
/** `before` is called as the keyboard comes or goes, with everything still where it was, and what it returns once the page has made room. Returns how to stop. */
export const onKeys = (before: () => () => void): (() => void) => (heard.add(before), () => void heard.delete(before));

export function watchKeys() {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement;
  // what fills the page is as large as a sheet has it, whatever innerHeight says while there's a keyboard
  const page = document.body.appendChild(document.createElement("i"));
  page.className = "whole-page";
  page.ariaHidden = "true";
  let was = "";
  const look = () => {
    // (drawn larger with two fingers, less of the page is seen as well)
    if (view.scale > 1.01) return;
    const { bottom, height } = page.getBoundingClientRect();
    const keys = height - view.height > LEAST;
    const low = view.height <= LOWEST ? "lowest" : view.height <= LOW ? "low" : "";
    const px = keys ? [Math.max(0, bottom - view.offsetTop - view.height), view.height, view.offsetTop].map(Math.round) : null;
    const is = `${px} ${low}`;
    if (is === was) return;
    was = is;
    const after = [...heard].map((before) => before());
    ["--keys", "--seen", "--above"].forEach((name, i) => (px ? root.style.setProperty(name, `${px[i]}px`) : root.style.removeProperty(name)));
    root.toggleAttribute("data-keys", keys);
    if (low) root.dataset.low = low;
    else delete root.dataset.low;
    for (const then of after) then();
  };
  look();
  for (const what of ["resize", "scroll"]) view.addEventListener(what, look);
}

/** The field being typed in (or just sent) and what follows it in its form are where they can be seen in `body`, which scrolls; its label too, if there's room. */
export function showField(body: HTMLElement) {
  const on = document.activeElement;
  const at = on?.matches("input, textarea") ? on : on?.closest("form")?.querySelector("input, textarea");
  if (!at || !body.contains(at)) return;
  const edges = (el: Element) => el.getBoundingClientRect();
  const view = edges(body);
  const field = at.closest(".field") ?? at;
  // (a sheet can stand in a page that is a form itself)
  const form = at.closest("form");
  const under = edges(form && body.contains(form) ? form : field).bottom + parseFloat(getComputedStyle(body).paddingBottom) - view.bottom;
  const [label, itself] = [field, at].map((el) => edges(el).top - view.top);
  // no further than it takes, and never past the field itself
  body.scrollTop += under > label ? Math.min(under, itself) : Math.min(Math.max(under, 0), label);
}
