// A page's clock for the tests that run a room in the page (client practice.ts): the test moves it on, its
// timers fire at their own moments and in order, and its beat (the one interval) when the test says so.
export interface Page {
  now: number;
  /** what the page takes for its window */
  readonly window: Record<"setInterval" | "clearInterval" | "setTimeout" | "clearTimeout", unknown>;
  /** On by this much: whatever is due by then has gone off, each at its own moment. */
  pass(ms: number): void;
  /** The beat, now. */
  beat(): void;
}

export function pageClock(start: number): Page {
  let beat: () => void = () => undefined;
  let timers: { id: number; at: number; run: () => void }[] = [];
  let ids = 1;
  const page: Page = {
    now: start,
    window: {
      setInterval: (run: () => void) => ((beat = run), ids++),
      clearInterval: () => undefined,
      setTimeout: (run: () => void, ms: number) => {
        timers.push({ id: ids, at: page.now + Math.max(0, ms), run });
        return ids++;
      },
      clearTimeout: (id: number | undefined) => {
        timers = timers.filter((timer) => timer.id !== id);
      }
    },
    pass(ms) {
      const until = page.now + ms;
      for (;;) {
        const due = timers.filter((timer) => timer.at <= until).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        timers = timers.filter((timer) => timer !== due);
        page.now = Math.max(page.now, due.at);
        due.run();
      }
      page.now = until;
    },
    beat: () => beat()
  };
  return page;
}
