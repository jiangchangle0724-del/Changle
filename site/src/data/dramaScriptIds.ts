import type { T } from "../i18n";

/**
 * 戏精大赏 · which scenes come with lines (`dramaScripts.ts` has them), and the two things everyone
 * innocent gets. Kept apart, because the lines are the biggest text the game has and a phone can do
 * without them until the curtain goes up. A test keeps this list and the book the same.
 */
export const SCRIPTED: ReadonlySet<string> = new Set([
  "crime-open-house-cookie", "office-printer-cats", "family-group-vote", "family-new-year-dumplings",
  "family-cake-floor", "show-livestream-sales", "family-camp-snacks", "office-raffle-rigged", "solo-job-interview",
  "solo-weather-report", "love-proposal-subtitles", "love-noodle-review", "office-party-speech",
  "office-fridge-label", "crime-museum-squeak", "palace-dragon-robe", "palace-lantern-wish", "show-talent-mute",
  "show-pet-finalist", "family-banquet-lobster", "show-magic-rabbit", "love-three-blind-dates",
  "palace-dowager-cricket", "solo-best-man-speech", "solo-live-workout", "solo-royal-decree", "solo-parents-evening",
  "solo-night-guard", "love-wedding-rings", "office-potluck-chili", "show-karaoke-skip", "family-building-blackout",
  "show-final-envelope", "love-anniversary-gift", "family-ex-seating", "love-key-under-pot",
  "office-secret-reference", "crime-chalet-ransom", "palace-cold-palace-menu", "show-secret-sponsor",
  "family-lipstick-collar", "office-boardroom-earring", "show-final-night-texts", "love-ktv-dedication",
  "family-envelope-old-flame", "office-secret-santa-mugs", "show-couple-account-single", "palace-portrait-mole",
  "solo-ex-wedding-toast", "solo-dating-show", "love-reunion-letter", "cn-family-chat-photo",
  "cn-singles-day-parcels", "cn-square-dance-speaker", "ca-cottage-canoe", "ca-hockey-pool", "ca-snow-day-driveway",
  "sa-diwali-sweets-box", "sa-sangeet-song", "sa-cricket-final-password", "ph-noche-buena-flan", "ph-balikbayan-box",
  "ph-debut-eighteen-roses", "kr-chuseok-jeon", "kr-hoesik-card", "kr-drama-finale-spoiler", "jp-hanami-bento",
  "jp-omiyage-box", "jp-otoshidama-envelopes", "ir-nowruz-haft-sin", "ir-yalda-watermelon", "ir-khastegari-tea",
  "eu-christmas-market-cashbox", "eu-eurovision-scores", "eu-nonna-sauce", "family-paternity-at-the-party",
  "love-knock-on-the-brides-door", "palace-left-handed-consort", "love-two-boyfriends-one-birthday",
  "family-two-lost-heiresses", "show-the-top-tipper", "solo-paternity-results", "solo-ceo-surprise-wedding",
  // the second book (dramaScripts2.ts): the rest of the scenes everyone can play
  "office-missing-bonus", "family-heirloom-receipt", "love-rainy-umbrella", "office-remote-beach",
  "crime-library-last-page", "show-cooking-score", "office-hot-pot-both-spicy", "crime-night-market-recipe",
  "palace-silent-firecrackers", "crime-costco-massage-chair", "palace-mooncake-crescent", "office-money-tree",
  "office-skytrain-laptop", "family-mom-phone-locked", "family-new-car-scratch", "show-rehearsal-leak",
  "love-library-letter", "crime-porch-package", "palace-decree-extra-stroke", "crime-escape-room-key",
  "family-parents-chat", "crime-cruise-necklace", "palace-banquet-seal", "crime-mansion-wine",
  "palace-exam-blank-scroll", "office-recalled-message", "crime-halloween-ballot-box",
  "family-mahjong-red-dragon", "show-ktv-perfect-score", "love-secret-santa-letter", "solo-birthday-call",
  "solo-museum-guide", "solo-palace-audition", "solo-livestream-shampoo", "solo-restaurant-proposal",
  // the third (dramaScripts3.ts): the spicy ones, so every scene in the game has its lines
  "palace-poisoned-soup", "family-downpayment-envelope", "family-will-parking", "love-wedding-plus-one",
  "love-honeymoon-refund", "office-promotion-toast", "office-expense-yacht", "crime-auction-empty-frame",
  "crime-manor-recording", "palace-jade-betrothal", "palace-vault-echo", "show-reunion-cue", "show-awards-envelope",
  "love-wedding-eve-photo", "palace-garden-love-letter", "family-surprise-heir", "family-will-last-page",
  "office-raffle-hotel-receipt", "love-whistler-toothbrush", "family-red-envelope-double", "love-valentine-lunch",
  "palace-hairpin-guardroom", "family-designer-bag", "show-charity-stream", "love-hotel-welcome-back",
  "office-shared-screen-babe", "crime-poker-night-ring", "love-time-capsule-letter", "office-salary-sheet-leak",
  "palace-lantern-masked-dancer", "show-villa-two-kisses", "love-who-objected", "show-wrap-party-leak",
  "solo-ceo-press", "solo-eulogy", "solo-bachelorette-speech", "solo-splitting-the-assets",
]);

/** This scene has a 新手 script. */
export const hasScript = (id: string | null | undefined): boolean => !!id && SCRIPTED.has(id);

const t = (zh: string, en: string): T => ({ zh, en });

/** Where a scene's page of the book is on the site (dramaPages.ts writes it, party/drama/book.ts fetches it). */
export const pagePath = (id: string) => `drama/lines/${id}.json`;

/**
 * Everyone innocent gets two things too, in the same box and at the same steps as the culprit's, so
 * a script that turns over looks the same for everyone: only the words say who the culprit is.
 */
export const INNOCENT: T[] = [
  t("盯住一个可疑的人，追问一句：「你刚才说的，再说一遍？」", "Pick whoever looks shifty and press them: “Say that again?”"),
  t("有人问到你的小秘密，别慌，反问他：「你怎么这么关心我？」", "If anyone gets near your secret, turn it round: “Why so interested in me?”"),
];
