/**
 * What a person agrees to before using MoneyLens (CON-1 to CON-6; assessment 1.22), as both the app and the server
 * know it. The texts are in `legal/`, one file for each item and language, drafts for counsel: the app shows them, and
 * the server, which never sees them, knows each by the SHA-256 of its bytes, so that what is recorded is what was shown.
 * `tests/consent.test.ts` checks the hashes against the files: a text changed without its hash here fails it.
 *
 * Five items, each agreed to on its own (CON-1, unticked boxes): the Terms, the Privacy Notice and the processing it
 * describes, the Financial and AI Disclaimer, the authorization to import (whose accounts, joint ones included: CON-6),
 * and eligibility (lives in British Columbia, 19 or older: CON-5, D4). There are no optional ones yet (CON-2): no AI, and
 * no email but the letters about an erasing, which the Privacy Notice describes (LIM-3; mail.ts).
 *
 * A text's version is raised when it changes in a way that matters (CON-4: "a material change asks for consent again"),
 * and `REQUIRED` with it; a change that does not matter (a typo) keeps the version and adds a hash for it. Old
 * versions and wordings stay in the repository's history, and their hashes here.
 */
export const CONSENT_ITEMS = ["terms", "privacy", "disclaimers", "import", "eligibility"] as const;
export type ConsentItem = (typeof CONSENT_ITEMS)[number];
export const CONSENT_LANGS = ["zh", "en"] as const;
export type ConsentLang = (typeof CONSENT_LANGS)[number];

/** The version of each text shown now. */
// C60: named contacts and aligned optional summary; same-version corrections retain prior hashes.
// (privacy 5, 20 December 2026: receiving statements by email or Share, the inbox, assessment 1.33; and the waiting erase,
// retired by C49, taken out of it; since 24 December 2026 it also says that public exchange rates are kept on the device,
// a wording that does not matter to what was agreed to: the same version; and since 30 December 2026 it calls what a
// person sends to their inbox a statement file, not a PDF, now that it takes the other kinds the app reads: what is done
// with it, where it is kept and for how long are as agreed, and nothing comes but what the person sends)
// (privacy 6, 1 January 2027: notices of payments that a person's iPhone passes on, assessment 1.39)
export const CURRENT: Readonly<Record<ConsentItem, number>> = { terms: 3, privacy: 6, disclaimers: 1, import: 1, eligibility: 1 };
/** The lowest version still counted as agreed to: raised with a change that matters, and everyone is asked again. */
// (privacy 2, 2 December 2026: the letters about an erasing sent through the changle.ca account service, deletion through
// the weekly check, and closing with sixty days' notice; a change that matters, so everyone is asked again)
// (terms 2 and privacy 3, 3 December 2026: the changle.ca sign-in opens the vault and the server keeps its key, D1′
// (docs/moneylens/account-key.md); the operator is able to open a vault, and nothing is lost by forgetting; a change
// that matters, so everyone is asked again)
// (privacy 5, 20 December 2026: statements sent by email or Share reach the server, sealed; a change that matters, so
// everyone is asked again)
// (privacy 6, 1 January 2027: a kind of information that never came before, of every payment as it is made, and what is
// done with a notice that is of none; a change that matters, so everyone is asked again)
export const REQUIRED: Readonly<Record<ConsentItem, number>> = { terms: 3, privacy: 6, disclaimers: 1, import: 1, eligibility: 1 };

/**
 * The SHA-256 of each text, by `item/version/language`, in hex: of every version there has been, and within a version
 * of every wording it has had, the one shown now last. Only ever added to, so that every hash recorded stays one this
 * file names (the review of 1.22, finding 4).
 */
export const HASHES: Readonly<Record<string, readonly string[]>> = {
  "terms/3/en": ["d74408e16b326f74cc4ea629f30809240dd4d339a43276227fce149ae28689e6", "65912f9b9d9d096016ff3fe96d805b493419129910f4c2fd3e5cf0d90c231b25"],
  "terms/3/zh": ["57fcb9d7be3d23ef1eab729728d846ab663718f73640ce7bb5c8422ece13c68e", "5a71b4247931defc2580d4eaa8af7b41021b33d28e8befb3eeb76485624a7677"],
  "privacy/4/en": ["b98726793914c1c8901e8727b6dde39a67304446a858f305c28ca2ead2e51076", "d38f32f118c83a7968dfcaf4a80cb781c9baa3b28dd8189a1e06ed9832a96895"],
  "privacy/4/zh": ["188412a457f5244c019ef8d0b5e3c4ac06e1996fa0809878598742b0d216efe7", "8b28e3eb42ce1810936fe9f9f9914bfd7a8df46c183177ef553b1734366fafd7"],
  "privacy/5/en": ["6b73fcae5be4926e2f19e2b7f71d52edb15807167d2d437b84d3bbeb22edc6ee", "a2787f02420b4117c5e6492ec943ada765b1be7b200fc6f5d094cb4bf71dbe5f", "6b32a6a864faf786b1b33b37eaf3127d72f84873c2b95d2c41db63d14316b29b"],
  "privacy/5/zh": ["f9e4a7a230bdda8e310e1377d54dcdbda6067684ba174b4f501943d2ee218b84", "88efcf4fdb8668fcfd78d9fe5f9aae54ef07fec4e9e518a962aaf374ea0dfb4d", "b1bef06fcf93c3c5b5564091b54027cf580c6a0db2b529dda144c396452c3150"],
  "privacy/6/en": ["73f2b9bb09f48364c96d31d051b378e1e9a62030e4b945cc650b662aca3a1992"],
  "privacy/6/zh": ["48d62aaa781a15cec55d24d2f97db19af0d3bd4f0950d07a57c1f2dd2d3a48de"],

  "terms/1/en": ["96fb2349edb79430d9cfcbed2da95eaaf86ac5f351685eb213450ff853ffeed7"],
  "terms/1/zh": ["f0937d659bc3278cd569975bd7946ff18c3496f987f24d118f15dc57584a2fa9"],
  "terms/2/en": ["d585d02a4f240b2e8d3f91851f346331d1ec06f290474c3c1fe0d8928e1e3193"],
  "terms/2/zh": ["16c17f2be9e114e76a38d1e68c924be28470d9b27c1d1943b69d96b274705c33"],
  "privacy/1/en": ["2c693ef7f6f95bfb6d8f36fd44f6ef8f196fcc46b5b70df0ec2b093ea95404f8"],
  "privacy/1/zh": ["0f95fc2f2818a8798fb8021d9234ad8916ea47667f8772e2f787c70d6bcffc5e"],
  "privacy/2/en": ["5c976f14f1fa59cd1e559ebc2a0a26fc7c03d17466f145dba4fb89e98791c82d"],
  "privacy/2/zh": ["aa2f56dad494dc64ffca259b4f00da097859d168a2c950319c0e0a0b3f41fd36"],
  "privacy/3/en": ["7380c9bcb66b865bebf6fd2ab307cb62422843150a53d60f8982544443f5c738"],
  "privacy/3/zh": ["9b90babb7f06d7d7a0b9a9dc49e7e802f22fd8e8b2a2e23055456f2e09378821"],
  "disclaimers/1/en": ["c197c76609bbea3f89b66d54aea1f2b8dfeba24801c7652fd08eb4020be1b2d9"],
  "disclaimers/1/zh": ["8d94db2b3a7980a530d91fd517ed37fb8607f162a7da8795a1194532e518c54d"],
  "import/1/en": ["0edabe2875ce1399f95932ca253aadb90adf41eade66f71b022a546943503062"],
  "import/1/zh": ["13e54852c119d9315b35124a586597c14c8772d45b2118d6a03bd865e37252fd"],
  "eligibility/1/en": ["f2a3163ca6b831159f5dcdbfd9789e93b2f484ba677694c5f3de3156913b8b26"],
  "eligibility/1/zh": ["04f27ded579b5421c7884f1a24ffd2122782b4914affdd15a828623720a9a841"],
};

export const isConsentItem = (x: unknown): x is ConsentItem => typeof x === "string" && (CONSENT_ITEMS as readonly string[]).includes(x);
export const isConsentLang = (x: unknown): x is ConsentLang => typeof x === "string" && (CONSENT_LANGS as readonly string[]).includes(x);

/** Is this the hash of that version of that item in that language? */
/** Is this the hash of that version of that item in that language, in any wording it has had? */
export const isKnownText = (item: ConsentItem, version: number, lang: ConsentLang, hash: unknown): boolean => typeof hash === "string" && (HASHES[`${item}/${version}/${lang}`] ?? []).includes(hash);
