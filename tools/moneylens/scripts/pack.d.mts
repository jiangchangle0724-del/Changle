import type { Plugin } from "esbuild";
import type { DictionaryEntry, Hint } from "../src/core/classify";

export function pack(entries: readonly DictionaryEntry[], names?: Readonly<Record<string, string>>, words?: readonly Hint[]): string;
export function shops(): Promise<string>;
export const later: Plugin;
