// Consent can be the landing page, and the pull (PullSync) belongs to the home, so both use the first stylesheet.
// Erase and Privacy share the stored-record summary, and Erase otherwise uses
// only the common fields, buttons and notices.
export function screenStyles(file: string): string[] {
  if (file === "Consent" || file === "PullSync") return [];
  // (the month day by day is drawn on both)
  if (file === "Overview") return ["Pace", "Overview"];
  if (file === "Review") return ["Pace", "Review"];
  if (file === "WorthDetails" || file === "Coming") return ["Pace", file];
  // (the category tiles are chosen from on both)
  if (file === "Ledger") return ["CategoryPick", "Snack", file];
  if (file === "Sort") return ["CategoryPick", file];
  if (file === "Ask") return ["Sheet", file];
  // (what was saved is said as the transactions say it)
  if (file === "Enter") return ["Sheet", "CategoryPick", "Snack", file];
  if (file === "Budgets") return ["Snack", "Stepper", file];
  if (file === "RulesNames") return ["CategoryPick", "Snack", file];
  if (file === "Goals") return ["Stepper", file];
  // (the picture of a flower: a sheet over a month told, the last scene of a year's story)
  if (file === "Keep") return ["Sheet", file];
  if (file === "Year") return ["Keep", file];
  if (file === "Erase") return ["Stored"];
  if (file === "Privacy") return ["Stored", "Privacy"];
  if (file === "Owner") return ["Stored", "Owner"];
  return [file];
}

const sheets = new Map<string, Promise<void>>();
export function stylesheet(path: string): Promise<void> {
  const pending = sheets.get(path);
  if (pending) return pending;
  const loaded = new Promise<void>((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/assets/" + path;
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      sheets.delete(path);
      reject(new Error("Screen stylesheet unavailable"));
    };
    document.head.append(link);
  });
  sheets.set(path, loaded);
  return loaded;
}
