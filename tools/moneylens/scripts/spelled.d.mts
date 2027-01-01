/** PDF.js's worker (its minified script), with what a PDF spells out for a glyph sent along with it. */
export function spelled(worker: string): string;
/** The same as a plugin of esbuild's, for a build that takes the worker in. */
export const spelling: import("esbuild").Plugin;
/** The same worker with what opens a scan's pictures asked for on `globalThis.MoneyLensScans`, in place of fetching it. */
export function unpacked(worker: string): string;
