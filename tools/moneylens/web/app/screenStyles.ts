// Consent can be the landing page. All insights expands the existing home cards, and
// the net worth details (C78) open inside the home, so both use the first stylesheet.
// Erase and Privacy share the stored-record summary, and Erase otherwise uses
// only the common fields, buttons and notices.
export function screenStyles(file: string): string[] {
  if (file === "Consent" || file === "Insights" || file === "WorthDetails") return [];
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
