// Every press counts, in the two places where a browser lets one go by. Found and measured with a real finger on an iPhone:
// scripts/ios/plays (first.mjs, touch.mjs).
//
// 1. When something that can be pressed comes into sight while a finger is down (a panel that fades in, a list that arrives),
//    a phone's Safari takes the tap for a mouse that only passes over, as it would for a menu that opens under one (WebKit's
//    ContentChangeObserver): what was pressed feels the pointer come, and never a click. That tap is given to what it was on.
//    Safari says so itself: a tap that will be a click moves the pointer there once, one that is kept moves it twice (every
//    one of some seventy presses). Until then it may only be thinking, a tenth of a second on a slow phone, and its own click
//    is the better one: no other opens the phone's list of files.
// 2. While one screen gives way to the next, pictures of both lie over the page, and a press finds only <html> under it. It
//    ends the move (motion.ts, move.ts), and is given to what it was meant for once the finger lifts: a place in the bar or the
//    rail, which stand on every screen. Nothing else: what has just come in there was not what the finger was after.

const PRESSED = "button, a[href], label, summary";

export function everyPress(): void {
  let on: HTMLElement | null = null, over: PointerEvent | null = null, moves = -1, given: HTMLElement | null = null;
  const near = (at: EventTarget | null, what = PRESSED): HTMLElement | null => (at instanceof Element ? at.closest<HTMLElement>(what) : null);
  const listen = <K extends keyof WindowEventMap>(what: K, heed: (e: WindowEventMap[K]) => void): void => addEventListener(what, heed, true);
  listen("pointerdown", (e) => {
    on = e.isPrimary && e.pointerType !== "mouse" ? near(e.target) : null;
    over = e.isPrimary && !e.button && e.target === document.documentElement ? e : null;
    given = null;
    moves = -1;
  });
  listen("pointerup", (e) => {
    const press = over;
    moves = 0;
    if (press && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 10) setTimeout(() => {
      if (over !== press) return;
      const place = near(document.elementFromPoint(press.clientX, press.clientY), ".nav button, .nav a[href]");
      if (place) (given = place).click();
    }, 120);
  });
  listen("pointercancel", () => { on = over = null; });
  // (a mouse beside the finger, on a laptop one can touch: what it passes over is no tap. And a key is a press of its own)
  listen("pointermove", (e) => { if (e.pointerType === "mouse") on = null; });
  listen("keydown", () => { given = null; });
  // (a tap that goes on as it should: pressed, and let go. Its own after all, when it has been given already: see below)
  listen("mousedown", (e) => {
    if (given && near(e.target) === given) e.preventDefault();
    else if (e.target !== document.documentElement) on = over = null;
  });
  // (no timer here, whatever it is for: Safari would wait for it with every tap)
  listen("mousemove", (e) => {
    const was = on;
    if (moves < 0 || !was || near(e.target) !== was || ++moves < 2) return;
    on = null;
    (given = was).click();
  });
  // (should its own come after all, once is enough; nor does that one take the focus from what the press has opened)
  listen("click", (e) => { if (e.isTrusted && given && near(e.target) === given) e.preventDefault(), e.stopImmediatePropagation(); });
}
