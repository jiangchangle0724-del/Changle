import type { Plugin } from "esbuild";
import type { DictionaryEntry } from "../src/core/classify";

export function pack(entries: readonly DictionaryEntry[], names?: Readonly<Record<string, string>>): string;
export function shops(): Promise<string>;
export const later: Plugin;
