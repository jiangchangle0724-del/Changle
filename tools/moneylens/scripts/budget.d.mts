import type { Metafile } from "esbuild";

export const DEMO_BUDGET: { js: number; css: number };
export function firstScripts(metafile: Metafile, entry?: string): string[];
export function checkBudget(metafile: Metafile, styles: string | readonly string[], options?: {
  limits?: { js: number; css: number };
  entry?: string;
  name?: string;
  read?: (path: string) => Uint8Array;
  log?: (line: string) => void;
}): void;
