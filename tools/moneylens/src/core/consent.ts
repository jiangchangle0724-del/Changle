/**
 * What a person agrees to before using MoneyLens (CON-1 to CON-6; assessment 1.22), as both the app and the server
 * know it. The texts are in `legal/`, one file for each item and language, drafts for counsel: the app shows them, and
 * the server, which never sees them, knows each by the SHA-256 of its bytes, so that what is recorded is what was shown.
 * `tests/consent.test.ts` checks the hashes against the files: a text changed without its hash here fails it.
 *
 * Five items, each agreed to on its own (CON-1, unticked boxes): the Terms, the Privacy Notice and the processing it
 * describes, the Financial and AI Disclaimer, the authorization to import (whose accounts, joint ones included: CON-6),
 * and eligibility (lives in British Columbia, 19 or older: CON-5, D4). There are no optional ones yet (CON-2): no AI and
 * no email (LIM-3).
 *
 * A text's version is raised when it changes in a way that matters (CON-4: "a material change asks for consent again"),
 * and `REQUIRED` with it; a change that does not matter (a typo) keeps the version and changes only the hash. Old
 * versions stay in the repository's history, and their hashes here.
 */
export const CONSENT_ITEMS = ["terms", "privacy", "disclaimers", "import", "eligibility"] as const;
export type ConsentItem = (typeof CONSENT_ITEMS)[number];
export const CONSENT_LANGS = ["zh", "en"] as const;
export type ConsentLang = (typeof CONSENT_LANGS)[number];

/** The version of each text shown now. */
export const CURRENT: Readonly<Record<ConsentItem, number>> = { terms: 1, privacy: 1, disclaimers: 1, import: 1, eligibility: 1 };
/** The lowest version still counted as agreed to: raised with a change that matters, and everyone is asked again. */
export const REQUIRED: Readonly<Record<ConsentItem, number>> = { terms: 1, privacy: 1, disclaimers: 1, import: 1, eligibility: 1 };

/** The SHA-256 of each text, by `item/version/language`, in hex: of every version there has been. */
export const HASHES: Readonly<Record<string, string>> = {
  "terms/1/en": "53017ff0f13edd1d64712fe673bd8f6077a1a273b1f4b2daa79b1bc1a7c028f9",
  "terms/1/zh": "c2ac5d784f2a636f680fc22b4c76596f0103eeb9f7b540c93269156224ebdd98",
  "privacy/1/en": "06cdc04995124d93273b5819fcb1e91779a38de5c5737d12320405a426d7d806",
  "privacy/1/zh": "2e53037e3a895c208640f4d070e0c8177d19e81e18f8400f476c369c9851027d",
  "disclaimers/1/en": "c197c76609bbea3f89b66d54aea1f2b8dfeba24801c7652fd08eb4020be1b2d9",
  "disclaimers/1/zh": "8d94db2b3a7980a530d91fd517ed37fb8607f162a7da8795a1194532e518c54d",
  "import/1/en": "0edabe2875ce1399f95932ca253aadb90adf41eade66f71b022a546943503062",
  "import/1/zh": "13e54852c119d9315b35124a586597c14c8772d45b2118d6a03bd865e37252fd",
  "eligibility/1/en": "f2a3163ca6b831159f5dcdbfd9789e93b2f484ba677694c5f3de3156913b8b26",
  "eligibility/1/zh": "04f27ded579b5421c7884f1a24ffd2122782b4914affdd15a828623720a9a841",
};

export const isConsentItem = (x: unknown): x is ConsentItem => typeof x === "string" && (CONSENT_ITEMS as readonly string[]).includes(x);
export const isConsentLang = (x: unknown): x is ConsentLang => typeof x === "string" && (CONSENT_LANGS as readonly string[]).includes(x);

/** Is this the hash of that version of that item in that language? */
export const isKnownText = (item: ConsentItem, version: number, lang: ConsentLang, hash: unknown): boolean => typeof hash === "string" && HASHES[`${item}/${version}/${lang}`] === hash;
