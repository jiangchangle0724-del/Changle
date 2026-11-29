// A change of screen, or of what a screen shows, moved rather than cut where the browser can (the View Transitions
// API): the wallet's cards fan out, a card lifts into its account's transactions, one screen gives way to the next
// (styles.css names what moves and how long it takes). Where the browser cannot, or the person asks for less motion,
// the change is made at once. Nothing waits on it, and nothing depends on it having moved.

type Moving = Document & { startViewTransition?: (update: () => Promise<void>) => unknown };

/** After the task that changed the state: Preact has drawn it by then (it draws on the microtasks of that task). */
const drawn = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

export function moveTo(change: () => void): void {
  const page = document as Moving;
  if (typeof page.startViewTransition !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  try {
    page.startViewTransition(async () => {
      change();
      await drawn();
    });
  } catch {
    // (a transition already under way, or a browser that refuses one: the change is made all the same)
    change();
  }
}
