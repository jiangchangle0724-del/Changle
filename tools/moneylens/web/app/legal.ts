// The texts a person agrees to before using MoneyLens (CON-1 to CON-6; assessment 1.22), as the app shows them: the
// files in legal/, taken into the app's script whole by the build, so that what is shown is the file, byte for byte,
// and its hash is the one the server knows (src/core/consent.ts; tests/consent.test.ts checks the files).
import disclaimersEn from "../../legal/disclaimers.en.md";
import disclaimersZh from "../../legal/disclaimers.zh.md";
import eligibilityEn from "../../legal/eligibility.en.md";
import eligibilityZh from "../../legal/eligibility.zh.md";
import importEn from "../../legal/import.en.md";
import importZh from "../../legal/import.zh.md";
import privacyEn from "../../legal/privacy.en.md";
import privacyZh from "../../legal/privacy.zh.md";
import termsEn from "../../legal/terms.en.md";
import termsZh from "../../legal/terms.zh.md";
import type { ConsentItem, ConsentLang } from "../../src/core/consent";

/** The version of the app, as the build names it: kept with each consent (CON-4). */
declare const APP_VERSION: string;
export const appVersion = (): string => (typeof APP_VERSION === "string" && /^[A-Za-z0-9.-]{1,40}$/.test(APP_VERSION) ? APP_VERSION : "dev");

export const TEXTS: Readonly<Record<ConsentItem, Readonly<Record<ConsentLang, string>>>> = {
  terms: { en: termsEn, zh: termsZh },
  privacy: { en: privacyEn, zh: privacyZh },
  disclaimers: { en: disclaimersEn, zh: disclaimersZh },
  import: { en: importEn, zh: importZh },
  eligibility: { en: eligibilityEn, zh: eligibilityZh },
};

/** The three that are documents to read; the other two are one sentence each, which is the box the person ticks. */
export const DOCUMENTS = ["terms", "privacy", "disclaimers"] as const;
export type Document = (typeof DOCUMENTS)[number];

/** A document's parts, for showing it: its title (the first line), and each line after it as a heading, a point or a paragraph. */
export type Part = { kind: "heading" | "point" | "paragraph"; text: string };
export function partsOf(text: string): { title: string; parts: Part[] } {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const title = (lines[0] ?? "").replace(/^#\s+/, "");
  const parts = lines.slice(1).map((line): Part => (line.startsWith("## ") ? { kind: "heading", text: line.slice(3) } : line.startsWith("- ") ? { kind: "point", text: line.slice(2) } : { kind: "paragraph", text: line }));
  return { title, parts };
}
