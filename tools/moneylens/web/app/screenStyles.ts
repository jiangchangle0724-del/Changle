// Consent can be the landing page, and the pull (PullSync) belongs to the home, so both use the first stylesheet.
// Erase and Privacy share the stored-record summary, and Erase otherwise uses
// only the common fields, buttons and notices.
export function screenStyles(file: string): string[] {
  if (file === "Consent" || file === "PullSync") return [];
  // (the month day by day, and the findings' cards, are drawn on two screens each)
  if (file === "Overview") return ["Pace", "Overview"];
  if (file === "Review") return ["Pace", "Insights", "Review"];
  if (file === "Erase") return ["Stored"];
  if (file === "Privacy") return ["Stored", "Privacy"];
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
