import type { Plugin } from "esbuild";
import type { DictionaryEntry } from "../src/core/classify";

export function pack(entries: readonly DictionaryEntry[]): string;
export const packed: Plugin;
