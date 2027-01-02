// The door and Consent can be the landing page; the pull (PullSync), what may be the same (Same) and the invitation (HomeNotices) belong to the home: all use the first stylesheet.
// Erase and Privacy share the stored-record summary, and Erase otherwise uses
// only the common fields, buttons and notices.
export function screenStyles(file: string): string[] {
  if (["Door", "Consent", "PullSync", "Same", "HomeNotices"].includes(file)) return [];
  // (the month day by day is drawn on both)
  if (file === "Overview") return ["Pace", "Overview"];
  if (file === "Review") return ["Pace", "Review"];
  if (file === "WorthDetails" || file === "Coming") return ["Pace", file];
  // (the category tiles are chosen from on both)
  if (file === "Ledger") return ["CategoryPick", "Snack", file];
  if (file === "Sort") return ["CategoryPick", file];
  if (file === "Ask") return ["Sheet", "TripMap", file];
  // (what was saved is said as the transactions say it)
  if (file === "Enter") return ["Sheet", "CategoryPick", "Snack", "Say", file];
  if (file === "Heard") return ["Sheet", "Snack", file];
  // (a picture while it is read)
  if (file === "Import") return ["Shots", file];
  if (file === "Receipt") return ["Shots"];
  if (file === "Budgets") return ["Snack", "Stepper", file];
  if (file === "RulesNames") return ["CategoryPick", "Snack", file];
  if (file === "Goals") return ["Stepper", file];
  if (file === "Trips") return ["Snack", "TripMap", file];
  // (the picture of a flower: a sheet over a month told, the last scene of a year's story)
  if (file === "Keep") return ["Sheet", file];
  if (file === "TripKeep") return ["Sheet", "Keep"];
  if (file === "Year") return ["Keep", "TripMap", file];
  if (file === "Erase") return ["Stored"];
  if (file === "Privacy") return ["Stored", "Privacy"];
  if (file === "Owner") return ["Stored", "Owner"];
  return [file];
}

/**
 * When the page's own styles are in. Safari starts a page's script before that (other browsers wait): the first screen
 * would be measured with no styles at all, and its title, a page and more down by then, scrolled to. (Five seconds at most:
 * one that failed before anybody listened says nothing more.)
 */
export const styled = (): Promise<unknown> => Promise.race([
  new Promise((late) => setTimeout(late, 5000)),
  Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((link) => link.sheet || new Promise((done) => { link.onload = link.onerror = done; }))),
]);

const sheets = new Map<string, Promise<void>>();
/**
 * A file of styles for a screen. Safari draws nothing new on a page while a style sheet of the page's is on its way: on
 * a slow line, whatever was to appear meanwhile (a notice, the rest of the home) would be missing until it had come. So
 * the file is fetched first and goes in, in the same place, once it is here. A browser that cannot do that adds it at once.
 */
export function stylesheet(path: string): Promise<void> {
  const pending = sheets.get(path);
  if (pending) return pending;
  const loaded = new Promise<void>((resolve, reject) => {
    const ahead = document.createElement("link"), sheet = document.createElement("link");
    ahead.rel = "preload";
    ahead.as = "style";
    sheet.rel = "stylesheet";
    ahead.href = sheet.href = "/assets/" + path;
    ahead.onload = ahead.onerror = () => ahead.before(sheet);
    sheet.onload = () => { ahead.remove(); resolve(); };
    sheet.onerror = () => {
      ahead.remove();
      sheet.remove();
      sheets.delete(path);
      reject(new Error("Screen stylesheet unavailable"));
    };
    document.head.append(ahead.relList.supports("preload") ? ahead : sheet);
  });
  sheets.set(path, loaded);
  return loaded;
}
