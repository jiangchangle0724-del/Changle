// Every press counts. When something that can be pressed comes into sight while a finger is down (a panel that fades in, a list
// that arrives), a phone's Safari takes the tap for a mouse that only passes over, as it would for a menu that opens under one
// (WebKit's ContentChangeObserver): what was pressed feels the pointer come, and never a click. That tap is given to what it
// was on. Found and measured with a real finger: scripts/ios/plays/first.mjs.

const PRESSED = "button, a[href], label, summary";

export function everyPress(): void {
  let on: HTMLElement | null = null, up = false, given: HTMLElement | null = null;
  const under = (e: Event): HTMLElement | null => (e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSED) : null);
  const listen = <K extends keyof WindowEventMap>(what: K, heed: (e: WindowEventMap[K]) => void): void => addEventListener(what, heed, true);
  listen("pointerdown", (e) => { on = e.isPrimary && e.pointerType !== "mouse" ? under(e) : null; given = null; up = false; });
  listen("pointerup", () => { up = true; });
  listen("pointercancel", () => { on = null; });
  // (a tap that goes on as it should: pressed, and let go)
  listen("mousedown", () => { on = null; });
  listen("mousemove", (e) => {
    const was = on;
    if (!up || !was || under(e) !== was) return;
    // (the press itself follows in the same breath, or not at all. No timer here: Safari would wait for it with every tap)
    requestAnimationFrame(() => {
      if (on !== was) return;
      on = null;
      if (was.isConnected) (given = was).click();
    });
  });
  // (should its own come after all, once is enough)
  listen("click", (e) => { if (e.isTrusted && given && under(e) === given) e.preventDefault(), e.stopImmediatePropagation(); });
}
