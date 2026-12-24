// Saved feeds, read as text by the tests.
declare module "*?raw" {
  const text: string;
  export default text;
}

/** Vite's: every file a pattern finds, by its path (tests/lists.test.ts reads its saved pages so). */
interface ImportMeta {
  glob<T>(pattern: string, options: { query?: string; import?: string; eager: true }): Record<string, T>;
}
