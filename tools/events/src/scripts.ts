// The scripts the pages carry in themselves. The pages' policy (src/safety.ts) lets in these exact
// texts, each by its fingerprint, and no other: a source's words that slipped through as markup can't
// run. So every script is made here, as its module loads, never while a page is drawn.
const known: string[] = [];

/** One of our scripts: a page may carry exactly this text between <script> and </script>. */
export function ourScript(text: string): string {
  known.push(text);
  return text;
}

let prints: Promise<string> | null = null;

/** What the policy says of them: 'sha256-…' for each. Worked out once. */
export const fingerprints = (): Promise<string> =>
  (prints ??= Promise.all(
    known.map(async (text) => {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
    }),
  ).then((all) => all.join(" ")));
