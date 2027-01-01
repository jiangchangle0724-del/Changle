// A change of screen, or of what a screen shows, moved rather than cut where the browser can (the View Transitions
// API): the wallet's cards fan out, a card lifts into its account's transactions, one screen gives way to the next
// (styles.css names what moves and how long it takes). Where the browser cannot, or the person asks for less motion,
// the change is made at once. Nothing waits on it, and nothing depends on it having moved.

type Moved = Partial<Record<"ready" | "finished", Promise<unknown>>> & { skipTransition?: () => void } | undefined;
type Moving = Document & { startViewTransition?: (update: () => Promise<void>) => Moved };

/** After the task that changed the state: Preact has drawn it by then (it draws on the microtasks of that task). */
const drawn = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

/** Whether a change would move here: the browser can, and the person has not asked for less motion. */
export function canMove(): boolean {
  return typeof (document as Moving).startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * `kind`: a name the page carries while this change moves (`html.moving-<kind>`), for a move that takes its own time,
 * as opening the vault does (styles.css).
 */
export function moveTo(change: () => void | Promise<void>, kind?: string): void {
  const page = document as Moving;
  if (!canMove()) return void change();
  const marked = kind ? `moving-${kind}` : null;
  try {
    if (marked) document.documentElement.classList.add(marked);
    const moving = page.startViewTransition!(async () => {
      // (a change may say when what it changes is drawn: the page is held as it was until then)
      await change();
      await drawn();
    });
    // (one move can cut another short, and the browser says so to whoever waits on it: nobody does)
    void Promise.resolve(moving?.ready).catch(() => undefined);
    // (while it moves, pictures of both lie over the page, and a press finds nothing under them: it ends the move, and the tap
    // goes to what stands there. Not one of its own kind: filing line after line, a finger that taps twice must not file the
    // next one unseen)
    const skip = (): void => moving?.skipTransition?.();
    if (!marked) addEventListener("pointerdown", skip, true);
    void Promise.resolve(moving?.finished).catch(() => undefined).finally(() => {
      removeEventListener("pointerdown", skip, true);
      if (marked) document.documentElement.classList.remove(marked);
    });
  } catch {
    // (a transition already under way, or a browser that refuses one: the change is made all the same)
    if (marked) document.documentElement.classList.remove(marked);
    void change();
  }
}
