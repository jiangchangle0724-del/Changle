import type { Metafile } from "esbuild";

export function firstScripts(metafile: Metafile, entry?: string): string[];
export function checkBudget(metafile: Metafile, cssPath: string, options?: {
  limits?: { js: number; css: number };
  read?: (path: string) => Uint8Array;
  log?: (line: string) => void;
}): void;
